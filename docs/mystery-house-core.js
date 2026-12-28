(function () {
  const W = 720, H = 640, HH = 58, TURN_LIMIT = 40, WIN_BONUS = 500, TURN_BONUS = 25, MAX_LOG = 30;
  const ROOM_ORDER = ['foyer', 'parlor', 'kitchen', 'dining', 'bedroom', 'study', 'library', 'cellar'];
  const FREE_VERBS = ['look', 'l', 'inventory', 'inv', 'i', 'help', 'map'];
  const DIR_ALIASES = { n: 'north', north: 'north', s: 'south', south: 'south', e: 'east', east: 'east', w: 'west', west: 'west', u: 'up', up: 'up', d: 'down', down: 'down' };
  const ITEMS = {
    note: { id: 'note', aliases: ['note', 'folded note'], points: 15, clue: true },
    key: { id: 'key', aliases: ['key', 'brass key'], points: 20, clue: false },
    lamp: { id: 'lamp', aliases: ['lamp', 'oil lamp', 'lantern'], points: 20, clue: false },
    letter: { id: 'letter', aliases: ['letter', 'maid letter', 'maids letter'], points: 25, clue: true },
    cufflink: { id: 'cufflink', aliases: ['cufflink', 'cuff link', 'gold cufflink'], points: 25, clue: true },
    ledger: { id: 'ledger', aliases: ['ledger', 'book', 'leather ledger'], points: 50, clue: true },
    newspaper: { id: 'newspaper', aliases: ['newspaper', 'clipping', 'article', 'newspaper clipping'], points: 20, clue: true },
    glove: { id: 'glove', aliases: ['glove', 'stained glove'], points: 30, clue: true }
  };
  const ROOM_DEFS = {
    foyer: { exits: { north: 'parlor', down: 'cellar' }, searchables: [ { id: 'coatrack', aliases: ['coat rack', 'coatrack', 'rack', 'coat', 'coats'], item: 'note' } ] },
    parlor: { exits: { south: 'foyer', west: 'kitchen', east: 'dining', north: 'study' }, searchables: [ { id: 'portrait', aliases: ['portrait', 'picture', 'painting', 'plaque'], flavorKey: 'mystery.cluePortrait' } ] },
    kitchen: { exits: { east: 'parlor', north: 'bedroom' }, searchables: [ { id: 'drawer', aliases: ['drawer', 'drawers'], item: 'key' }, { id: 'cupboard', aliases: ['cupboard', 'cupboards', 'cabinet'], item: 'lamp' } ] },
    dining: { exits: { west: 'parlor', north: 'library' }, searchables: [ { id: 'sideboard', aliases: ['sideboard', 'buffet', 'cabinet'], item: 'cufflink' } ] },
    bedroom: { exits: { south: 'kitchen' }, searchables: [ { id: 'desk', aliases: ['desk', 'writing desk', 'drawer'], item: 'letter' }, { id: 'wardrobe', aliases: ['wardrobe', 'closet', 'armoire'], flavorKey: 'mystery.emptyWardrobe' } ] },
    study: { exits: { south: 'parlor' }, searchables: [ { id: 'desk', aliases: ['desk', 'writing desk', 'drawer'], item: 'ledger' }, { id: 'bookshelf', aliases: ['bookshelf', 'bookcase', 'books'], flavorKey: 'mystery.emptyBookshelf' } ] },
    library: { exits: { south: 'dining' }, searchables: [ { id: 'shelves', aliases: ['shelves', 'shelf', 'bookcase', 'bookshelf', 'books'], item: 'newspaper' } ] },
    cellar: { exits: { up: 'foyer' }, searchables: [ { id: 'crate', aliases: ['crate', 'crates', 'box', 'boxes'], item: 'glove' } ] }
  };
  const KILLER_ALIASES = ['miles', 'butler', 'miles the butler', 'mr miles', 'blackwood'];
  const CLARA_ALIASES = ['clara', 'niece', 'clara the niece', 'miss clara'];
  const FINCH_ALIASES = ['finch', 'professor', 'professor finch', 'tutor', 'the professor'];
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function normalize(raw) { return String(raw === undefined || raw === null ? '' : raw).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60); }
  function matches(aliases, text) { return aliases.some(a => a === text); }
  function itemByAlias(noun) { const ids = Object.keys(ITEMS); for (const id of ids) { if (matches(ITEMS[id].aliases, noun)) return id; } return null; }
  function hasItem(s, id) { return s.inventory.indexOf(id) !== -1; }
  function clueCount(s) { return s.inventory.reduce((n, id) => n + (ITEMS[id].clue ? 1 : 0), 0); }
  function resetRun(s) {
    s.room = 'foyer'; s.visited = ['foyer']; s.inventory = []; s.score = 0; s.turnsLeft = TURN_LIMIT; s.moves = 0; s.flags = { studyUnlocked: false }; s.rooms = {}; for (const id of ROOM_ORDER) { s.rooms[id] = { items: [], searchables: ROOM_DEFS[id].searchables.map(x => ({ id: x.id, aliases: x.aliases.slice(), item: x.item || null, flavorKey: x.flavorKey || null, searched: false })) }; } s.log = []; s.reason = null;
  }
  function create() {
    const s = { phase: 'ready', room: 'foyer', visited: [], inventory: [], score: 0, turnsLeft: TURN_LIMIT, turnLimit: TURN_LIMIT, moves: 0, flags: { studyUnlocked: false }, rooms: {}, log: [], reason: null };
    resetRun(s); return s;
  }
  function start(s) { s.phase = 'playing'; resetRun(s); addLog(s, 'mystery.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })); }
  function finish(s, won, reason, ev) {
    if (won) { s.score += WIN_BONUS + TURN_BONUS * s.turnsLeft; s.phase = 'won'; s.reason = 'unmasked'; addLog(s, 'mystery.win', { bonus: WIN_BONUS + TURN_BONUS * s.turnsLeft, turns: s.turnsLeft }, 'good'); ev.push({ type: 'win', killer: 'miles', score: s.score, turnsLeft: s.turnsLeft, moves: s.moves, clues: clueCount(s) }); }
    else { s.phase = 'lost'; s.reason = reason; addLog(s, 'mystery.turnsOut', { score: s.score }, 'bad'); ev.push({ type: 'turnsOut', score: s.score, turnsLeft: 0, moves: s.moves, clues: clueCount(s) }); }
    const sc = s.score;
    ev.push({ type: 'matchEnd', won, reason: s.reason, score: sc, turnsLeft: s.turnsLeft, moves: s.moves, clues: clueCount(s) });
  }
  function tryMove(s, dir, ev) {
    const room = s.rooms[s.room], exits = ROOM_DEFS[s.room].exits, dest = exits[dir];
    if (!dest) { addLog(s, 'mystery.noExit', { dir }, 'bad'); return; }
    if (s.room === 'parlor' && dir === 'north' && !s.flags.studyUnlocked) { if (hasItem(s, 'key')) { s.flags.studyUnlocked = true; addLog(s, 'mystery.autoUnlock', {}, 'good'); ev.push({ type: 'unlock' }); } else { addLog(s, 'mystery.lockedStudy', {}, 'bad'); ev.push({ type: 'locked' }); return; } }
    if (dest === 'cellar' && !hasItem(s, 'lamp')) { addLog(s, 'mystery.cellarDark', {}, 'bad'); ev.push({ type: 'dark' }); return; }
    s.room = dest; if (s.visited.indexOf(dest) === -1) s.visited.push(dest); addLog(s, 'mystery.move', { room: dest }, 'narration'); ev.push({ type: 'move', room: dest }); void room;
  }
  function doSearch(s, noun, ev) {
    if (!noun) { addLog(s, 'mystery.searchWhat', {}, 'bad'); return; }
    const room = s.rooms[s.room], target = room.searchables.find(x => matches(x.aliases, noun));
    if (!target) { addLog(s, 'mystery.searchNothing', {}, 'bad'); return; }
    if (target.searched) { addLog(s, 'mystery.alreadySearched', {}, 'narration'); return; }
    target.searched = true;
    if (target.item) { room.items.push(target.item); addLog(s, 'mystery.found', { target: target.id, item: target.item }, 'good'); ev.push({ type: 'found', target: target.id, item: target.item }); }
    else { addLog(s, target.flavorKey, {}, 'narration'); ev.push({ type: 'clue' }); }
  }
  function doTake(s, noun, ev) {
    if (!noun) { addLog(s, 'mystery.takeWhat', {}, 'bad'); return; }
    const id = itemByAlias(noun); if (!id) { addLog(s, 'mystery.notHere', {}, 'bad'); return; }
    if (hasItem(s, id)) { addLog(s, 'mystery.alreadyHave', { item: id }, 'narration'); return; }
    const room = s.rooms[s.room], idx = room.items.indexOf(id); if (idx === -1) { addLog(s, 'mystery.notHere', {}, 'bad'); return; }
    room.items.splice(idx, 1); s.inventory.push(id); s.score += ITEMS[id].points; addLog(s, 'mystery.took', { item: id }, 'good'); ev.push({ type: 'take', item: id, score: s.score });
  }
  function doUnlock(s, ev) {
    if (s.room !== 'parlor') { addLog(s, 'mystery.openNothing', {}, 'bad'); return; }
    if (s.flags.studyUnlocked) { addLog(s, 'mystery.openAlready', {}, 'narration'); return; }
    if (hasItem(s, 'key')) { s.flags.studyUnlocked = true; addLog(s, 'mystery.openUnlocked', {}, 'good'); ev.push({ type: 'unlock' }); }
    else { addLog(s, 'mystery.openLocked', {}, 'bad'); ev.push({ type: 'locked' }); }
  }
  function command(s, raw) {
    if (!s || s.phase !== 'playing') return []; const ev = [], cleaned = String(raw === undefined || raw === null ? '' : raw).trim().slice(0, 60), norm = normalize(cleaned);
    if (!norm) { addLog(s, 'mystery.noCommand', {}, 'system'); return ev; }
    const parts = norm.split(' '), verb = parts[0], noun = parts.slice(1).join(' '), free = FREE_VERBS.indexOf(verb) !== -1, cost = free ? 0 : 1;
    let handled = false;
    if (DIR_ALIASES[verb]) { tryMove(s, DIR_ALIASES[verb], ev); handled = true; }
    else if (verb === 'go' || verb === 'walk' || verb === 'move') { const dir = DIR_ALIASES[noun]; if (dir) tryMove(s, dir, ev); else addLog(s, 'mystery.noExit', { dir: noun || 'nowhere' }, 'bad'); handled = true; }
    else if (verb === 'look' || verb === 'l') { addLog(s, 'mystery.room.' + s.room, {}, 'narration'); const exits = Object.keys(ROOM_DEFS[s.room].exits), items = s.rooms[s.room].items.slice(); addLog(s, 'mystery.lookTail', { exits, items }, 'system'); handled = true; }
    else if (verb === 'inventory' || verb === 'inv' || verb === 'i') { if (!s.inventory.length) addLog(s, 'mystery.inventoryEmpty', {}, 'system'); else addLog(s, 'mystery.inventoryList', { items: s.inventory.slice() }, 'system'); handled = true; }
    else if (verb === 'map') { addLog(s, 'mystery.map', { visited: ROOM_ORDER.filter(id => s.visited.indexOf(id) !== -1) }, 'system'); handled = true; }
    else if (verb === 'help' || verb === '?') { addLog(s, 'mystery.help', {}, 'system'); handled = true; }
    else if (verb === 'search' || verb === 'examine' || verb === 'inspect' || verb === 'lookat') { if (noun === 'room' || noun === 'around') { addLog(s, 'mystery.room.' + s.room, {}, 'narration'); addLog(s, 'mystery.lookTail', { exits: Object.keys(ROOM_DEFS[s.room].exits), items: s.rooms[s.room].items.slice() }, 'system'); } else doSearch(s, noun, ev); handled = true; }
    else if (verb === 'take' || verb === 'get' || verb === 'grab' || verb === 'pick') { doTake(s, noun, ev); handled = true; }
    else if (verb === 'open' || verb === 'unlock') { doUnlock(s, ev); handled = true; }
    else if (verb === 'use') { if (noun === 'key' || noun === 'brass key' || noun === 'study key') doUnlock(s, ev); else if (noun === 'lamp' || noun === 'oil lamp') addLog(s, 'mystery.useLamp', {}, 'narration'); else addLog(s, 'mystery.useNothing', {}, 'bad'); handled = true; }
    else if (verb === 'accuse' || verb === 'unmask' || verb === 'reveal') {
      handled = true;
      if (!noun) { addLog(s, 'mystery.accuseWho', {}, 'bad'); }
      else if (!hasItem(s, 'ledger')) { addLog(s, 'mystery.noProof', {}, 'bad'); ev.push({ type: 'noProof' }); }
      else if (matches(KILLER_ALIASES, noun)) { s.turnsLeft = Math.max(0, s.turnsLeft - cost); s.moves += cost; finish(s, true, 'unmasked', ev); return ev; }
      else if (matches(CLARA_ALIASES, noun)) { addLog(s, 'mystery.wrongClara', {}, 'bad'); ev.push({ type: 'wrongAccuse', suspect: 'clara' }); }
      else if (matches(FINCH_ALIASES, noun)) { addLog(s, 'mystery.wrongFinch', {}, 'bad'); ev.push({ type: 'wrongAccuse', suspect: 'finch' }); }
      else { addLog(s, 'mystery.unknownSuspect', {}, 'bad'); ev.push({ type: 'wrongAccuse', suspect: 'unknown' }); }
    }
    else { addLog(s, 'mystery.unknown', { cmd: cleaned }, 'bad'); handled = true; }
    if (!handled) { addLog(s, 'mystery.unknown', { cmd: cleaned }, 'bad'); }
    if (cost > 0 && s.phase === 'playing') { s.turnsLeft = Math.max(0, s.turnsLeft - cost); s.moves += cost; if (s.turnsLeft <= 0) finish(s, false, 'turns', ev); }
    return ev;
  }
  function counts(s) {
    const rd = ROOM_DEFS[s.room], exits = Object.keys(rd.exits), lockedDirs = (s.room === 'parlor' && !s.flags.studyUnlocked) ? ['north'] : [];
    return { phase: s.phase, room: s.room, roomNumber: ROOM_ORDER.indexOf(s.room) + 1, totalRooms: ROOM_ORDER.length, visited: s.visited.slice(), exits, lockedDirs, items: s.rooms[s.room].items.slice(), searchables: s.rooms[s.room].searchables.map(x => ({ id: x.id, searched: x.searched })), inventory: s.inventory.slice(), score: s.score, turnsLeft: s.turnsLeft, turnLimit: s.turnLimit, moves: s.moves, clues: clueCount(s), flags: Object.assign({}, s.flags), reason: s.reason, log: s.log.map(e => ({ key: e.key, values: e.values && Array.isArray(e.values) ? { items: e.values.slice() } : Object.assign({}, e.values), kind: e.kind })) };
  }
  window.MysteryHouseCore = { W, H, HH, TURN_LIMIT, WIN_BONUS, TURN_BONUS, ROOM_ORDER, FREE_VERBS, DIR_ALIASES, ITEMS, ROOM_DEFS, KILLER_ALIASES, CLARA_ALIASES, FINCH_ALIASES, normalize, create, start, command, counts };
})();
