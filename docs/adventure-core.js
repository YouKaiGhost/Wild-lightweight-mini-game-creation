(function () {
  const W = 720, H = 640, HH = 58, COLS = 15, ROWS = 11, TILE = 40, OX = 60, OY = 124;
  const MAP = [
    '###############',
    '#P....#.......#',
    '#.....#.....T.#',
    '#.....#.......#',
    '#.....D.......#',
    '#..W..#....R..#',
    '#.....#.......#',
    '#.....#.###G###',
    '#H...B#.#.....#',
    '#H....#.#..C..#',
    '###############'
  ];
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const MOVE_TIME = 0.115, DRAGON_STEP = [0.48, 0.52, 0.45], INVULN = 1.4, START_LIVES = 3;
  const POINTS = { blueKey: 50, redKey: 50, idol: 150, sword: 50, dragon: 200, chalice: 500, win: 1000, life: 300 };
  const MAX_LOG = 24;
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function isPassableChar(ch, s) { if (ch === '#' || ch === 'D' || ch === 'G') return false; return true; }
  function tileAt(s, x, y) { if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#'; return s.grid[y][x]; }
  function passable(s, x, y) { const ch = tileAt(s, x, y); if (ch === '#') return false; if (ch === 'D') return false; if (ch === 'G') return false; return true; }
  function create() {
    const s = { phase: 'ready', log: [], score: 0, lives: START_LIVES, time: 0, won: false, reason: null, grid: MAP.map(r => r.split('')), player: { x: 1, y: 1, cooldown: 0, invuln: 0 }, hasSword: false, hasChalice: false, keys: { blue: false, red: false }, dragons: [], seq: 0, rng: 0x1234abcd, pendingEvents: [] };
    spawnDragons(s); return s;
  }
  function spawnDragons(s) {
    s.dragons = [
      { id: 1, color: 'orange', x: 4, y: 2, timer: 0.2, home: { x: 4, y: 2 }, dead: false },
      { id: 2, color: 'green', x: 9, y: 3, timer: 0.35, home: { x: 9, y: 3 }, dead: false },
      { id: 3, color: 'red', x: 12, y: 9, timer: 0.15, home: { x: 12, y: 9 }, dead: false }
    ];
    s.dragons.forEach((d, i) => { d.timer = DRAGON_STEP[i] * 0.5; });
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.grid = MAP.map(r => r.split('')); s.player = { x: 1, y: 1, cooldown: 0, invuln: 0 }; s.hasSword = false; s.hasChalice = false; s.keys = { blue: false, red: false }; s.pendingEvents = []; s.seq = 0; spawnDragons(s);
    addLog(s, 'adventure.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function dragonAt(s, x, y, skipId) { return s.dragons.find(d => !d.dead && d.id !== skipId && d.x === x && d.y === y) || null; }
  function hitDragon(s, ev, d, px, py) {
    if (s.hasSword) {
      d.dead = true; s.score += POINTS.dragon; addLog(s, 'adventure.dragon', { points: POINTS.dragon }, 'good');
      ev.push({ type: 'dragonKill', id: d.id, color: d.color, points: POINTS.dragon, x: d.x, y: d.y });
      return true;
    }
    if (s.player.invuln > 0) return false;
    s.lives -= 1; s.player.invuln = INVULN; addLog(s, 'adventure.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason: 'dragon', color: d.color, lives: s.lives, x: px, y: py });
    if (s.lives <= 0) { s.lives = 0; s.phase = 'lost'; s.won = false; s.reason = 'dragon'; addLog(s, 'adventure.runEnd', { score: s.score }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason: 'dragon', score: s.score }); return false; }
    s.player.x = 1; s.player.y = 1; s.player.cooldown = 0; ev.push({ type: 'respawn', x: 1, y: 1, lives: s.lives, invuln: INVULN }); return true;
  }
  function resolveTile(s, ev, px, py) {
    const p = s.player, ch = tileAt(s, p.x, p.y);
    if (ch === 'B') { s.grid[p.y][p.x] = '.'; s.keys.blue = true; s.score += POINTS.blueKey; addLog(s, 'adventure.keyBlue', { points: POINTS.blueKey }, 'good'); ev.push({ type: 'pickup', item: 'blueKey', points: POINTS.blueKey, x: p.x, y: p.y }); }
    else if (ch === 'R') { s.grid[p.y][p.x] = '.'; s.keys.red = true; s.score += POINTS.redKey; addLog(s, 'adventure.keyRed', { points: POINTS.redKey }, 'good'); ev.push({ type: 'pickup', item: 'redKey', points: POINTS.redKey, x: p.x, y: p.y }); }
    else if (ch === 'T') { s.grid[p.y][p.x] = '.'; s.score += POINTS.idol; addLog(s, 'adventure.idol', { points: POINTS.idol }, 'good'); ev.push({ type: 'pickup', item: 'idol', points: POINTS.idol, x: p.x, y: p.y }); }
    else if (ch === 'W') { s.grid[p.y][p.x] = '.'; s.hasSword = true; s.score += POINTS.sword; addLog(s, 'adventure.sword', { points: POINTS.sword }, 'good'); ev.push({ type: 'pickup', item: 'sword', points: POINTS.sword, x: p.x, y: p.y }); }
    else if (ch === 'C') { s.grid[p.y][p.x] = '.'; s.hasChalice = true; s.score += POINTS.chalice; addLog(s, 'adventure.chalice', { points: POINTS.chalice }, 'good'); ev.push({ type: 'pickup', item: 'chalice', points: POINTS.chalice, x: p.x, y: p.y }); }
    else if (ch === 'H' && s.hasChalice && s.phase === 'playing') {
      const bonus = POINTS.win + s.lives * POINTS.life; s.score += bonus; s.phase = 'won'; s.won = true; s.reason = 'clear'; addLog(s, 'adventure.win', { score: s.score, bonus }, 'good'); ev.push({ type: 'win', score: s.score, bonus, x: p.x, y: p.y }); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus }); return;
    }
    const d = dragonAt(s, p.x, p.y); if (d && s.phase === 'playing') hitDragon(s, ev, d, p.x, p.y);
  }
  function move(s, dir) {
    if (s.phase !== 'playing') return false; const p = s.player; if (p.cooldown > 0) return false; const dv = DIRS[dir]; if (!dv) return false;
    const nx = p.x + dv[0], ny = p.y + dv[1], ch = tileAt(s, nx, ny), ev = s.pendingEvents || (s.pendingEvents = []);
    if (ch === '#') return false;
    if (ch === 'D') { if (!s.keys.blue) return false; s.grid[ny][nx] = '.'; s.keys.blue = false; addLog(s, 'adventure.gateBlue', {}, 'system'); ev.push({ type: 'gate', color: 'blue', x: nx, y: ny }); }
    else if (ch === 'G') { if (!s.keys.red) return false; s.grid[ny][nx] = '.'; s.keys.red = false; addLog(s, 'adventure.gateRed', {}, 'system'); ev.push({ type: 'gate', color: 'red', x: nx, y: ny }); }
    p.x = nx; p.y = ny; p.cooldown = MOVE_TIME; resolveTile(s, ev, nx, ny); return true;
  }
  function bfsNext(s, d) {
    const startKey = d.y * COLS + d.x, p = s.player, targetKey = p.y * COLS + p.x; if (startKey === targetKey) return null;
    const q = [[d.x, d.y]], prev = new Map([[startKey, null]]); let found = false;
    while (q.length) { const [x, y] = q.shift(); if (x === p.x && y === p.y) { found = true; break; } for (const dv of Object.values(DIRS)) { const nx = x + dv[0], ny = y + dv[1], k = ny * COLS + nx; if (prev.has(k) || !passable(s, nx, ny)) continue; if (dragonAt(s, nx, ny, d.id)) continue; prev.set(k, y * COLS + x); q.push([nx, ny]); } }
    if (!found) return null; let k = targetKey; while (prev.get(k) !== null && prev.get(k) !== startKey) k = prev.get(k); return [k % COLS, Math.floor(k / COLS)];
  }
  function wander(s, d, ev) {
    const opts = []; for (const dv of Object.values(DIRS)) { const nx = d.x + dv[0], ny = d.y + dv[1]; if (passable(s, nx, ny) && !dragonAt(s, nx, ny, d.id)) opts.push([nx, ny]); }
    if (!opts.length) return; s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0; const pick = opts[Math.floor((s.rng / 4294967296) * opts.length)]; d.x = pick[0]; d.y = pick[1];
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return [];
    const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev;
    const step = Math.min(dt, 0.05);
    s.time += step; if (s.player.cooldown > 0) s.player.cooldown = Math.max(0, s.player.cooldown - step); if (s.player.invuln > 0) s.player.invuln = Math.max(0, s.player.invuln - step);
    for (let i = 0; i < s.dragons.length; i += 1) {
      const d = s.dragons[i]; if (d.dead || s.phase !== 'playing') continue; d.timer -= step; if (d.timer > 0) continue; d.timer = DRAGON_STEP[i];
      const next = bfsNext(s, d); if (next) { d.x = next[0]; d.y = next[1]; } else wander(s, d, ev);
      const p = s.player; if (s.phase === 'playing' && d.x === p.x && d.y === p.y) { hitDragon(s, ev, d, p.x, p.y); if (s.phase !== 'playing') break; }
    }
    return ev;
  }
  function counts(s) {
    return { phase: s.phase, score: s.score, lives: s.lives, time: s.time, won: s.won, reason: s.reason, player: Object.assign({}, s.player), hasSword: s.hasSword, hasChalice: s.hasChalice, keys: Object.assign({}, s.keys), dragons: s.dragons.map(d => Object.assign({}, d)), grid: s.grid.map(r => r.join('')), log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.AdventureCore = { W, H, HH, COLS, ROWS, TILE, OX, OY, MAP, MOVE_TIME, DRAGON_STEP, INVULN, START_LIVES, POINTS, create, start, update, move, counts };
})();
