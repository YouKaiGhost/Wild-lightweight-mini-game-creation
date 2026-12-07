(function () {
  // Zork v0.1: a seven-room cave, a tiny parser, one locked door, and one cave-in.
  const CAVE_IN_TURNS = 8;
  const MAX_LOG = 80;
  const DARK_ROOMS = new Set(['cleft', 'door', 'vault']);

  const DIRECTIONS = {
    north: 'north',
    south: 'south',
    east: 'east',
    west: 'west',
    up: 'up',
    down: 'down'
  };

  const DIRECTION_ALIASES = {
    n: 'north',
    north: 'north',
    s: 'south',
    south: 'south',
    e: 'east',
    east: 'east',
    w: 'west',
    west: 'west',
    u: 'up',
    up: 'up',
    d: 'down',
    down: 'down'
  };

  const ROOMS = {
    trailhead: {
      titleKey: 'zork.room.trailhead.title',
      descKey: 'zork.room.trailhead.desc',
      x: 0.12,
      y: 0.12,
      exits: { north: 'echo' }
    },
    echo: {
      titleKey: 'zork.room.echo.title',
      descKey: 'zork.room.echo.desc',
      x: 0.12,
      y: 0.34,
      exits: { south: 'trailhead', east: 'stream', down: 'cleft' }
    },
    stream: {
      titleKey: 'zork.room.stream.title',
      descKey: 'zork.room.stream.desc',
      x: 0.56,
      y: 0.34,
      exits: { west: 'echo', north: 'gallery' }
    },
    gallery: {
      titleKey: 'zork.room.gallery.title',
      descKey: 'zork.room.gallery.desc',
      x: 0.56,
      y: 0.12,
      exits: { south: 'stream' }
    },
    cleft: {
      titleKey: 'zork.room.cleft.title',
      descKey: 'zork.room.cleft.desc',
      x: 0.12,
      y: 0.56,
      exits: { up: 'echo', north: 'door' }
    },
    door: {
      titleKey: 'zork.room.door.title',
      descKey: 'zork.room.door.desc',
      x: 0.12,
      y: 0.76,
      exits: { south: 'cleft', north: 'vault' }
    },
    vault: {
      titleKey: 'zork.room.vault.title',
      descKey: 'zork.room.vault.desc',
      x: 0.12,
      y: 0.94,
      exits: { south: 'door' }
    }
  };

  const ITEMS = {
    lamp: { nameKey: 'zork.item.lamp' },
    key: { nameKey: 'zork.item.key' },
    jewel: { nameKey: 'zork.item.jewel' }
  };

  function emptyRoomItems() {
    return { gallery: ['key'], vault: ['jewel'] };
  }

  function create() {
    return {
      phase: 'ready',
      room: 'trailhead',
      visited: { trailhead: true },
      inventory: ['lamp'],
      roomItems: emptyRoomItems(),
      lampLit: false,
      vaultUnlocked: false,
      hasTreasure: false,
      turns: 0,
      caveIn: 0,
      score: 0,
      lossReason: '',
      log: []
    };
  }

  function pushLog(state, key, values, kind) {
    state.log.push({
      key,
      values: values || {},
      kind: kind || 'narration'
    });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function describeRoom(state) {
    const room = ROOMS[state.room];
    if (!room) {
      return;
    }
    pushLog(state, room.titleKey, {}, 'room');
    let descKey = room.descKey;
    if (state.room === 'gallery' && !state.roomItems.gallery.includes('key')) {
      descKey = 'zork.room.gallery.descEmpty';
    } else if (state.room === 'door' && state.vaultUnlocked) {
      descKey = 'zork.room.door.descOpen';
    } else if (state.room === 'vault' && !state.roomItems.vault.includes('jewel')) {
      descKey = 'zork.room.vault.descEmpty';
    }
    pushLog(state, descKey, {}, 'narration');
    const exits = Object.keys(room.exits);
    if (exits.length) {
      pushLog(state, 'zork.exits', {
        exits: exits.map((direction) => `zork.dir.${direction}`)
      }, 'detail');
    }
    const items = state.roomItems[state.room] || [];
    if (items.length) {
      pushLog(state, 'zork.itemsHere', {
        items: items.map((item) => ITEMS[item].nameKey)
      }, 'detail');
    }
  }

  function start(state) {
    state.phase = 'playing';
    state.room = 'trailhead';
    state.visited = { trailhead: true };
    state.inventory = ['lamp'];
    state.roomItems = emptyRoomItems();
    state.lampLit = false;
    state.vaultUnlocked = false;
    state.hasTreasure = false;
    state.turns = 0;
    state.caveIn = 0;
    state.score = 0;
    state.lossReason = '';
    state.log = [];
    pushLog(state, 'zork.intro', {}, 'system');
    pushLog(state, 'zork.introHint', {}, 'system');
    describeRoom(state);
  }

  function hasItem(state, item) {
    return state.inventory.includes(item);
  }

  function itemFrom(input) {
    if (!input) {
      return null;
    }
    if (input.includes('lamp')) {
      return 'lamp';
    }
    if (input.includes('key')) {
      return 'key';
    }
    if (input.includes('jewel') || input.includes('treasure') || input.includes('gem')) {
      return 'jewel';
    }
    return null;
  }

  function directionFrom(input) {
    if (!input) {
      return null;
    }
    return DIRECTION_ALIASES[input] || null;
  }

  function checkWin(state) {
    if (state.phase === 'playing' && state.hasTreasure && state.room === 'trailhead') {
      state.phase = 'won';
      state.score = Math.max(100, 1000 + state.caveIn * 100 - state.turns * 5);
      pushLog(state, 'zork.won', {}, 'good');
      return true;
    }
    return false;
  }

  function tickCaveIn(state) {
    if (state.phase !== 'playing' || !state.hasTreasure) {
      return;
    }
    state.caveIn -= 1;
    if (state.caveIn <= 0) {
      state.phase = 'lost';
      state.lossReason = 'caveIn';
      state.score = 0;
      pushLog(state, 'zork.lostCaveIn', {}, 'bad');
      return;
    }
    pushLog(state, 'zork.caveInTick', { turns: state.caveIn }, 'bad');
  }

  function move(state, direction) {
    const room = ROOMS[state.room];
    const target = room.exits[direction];
    if (!target) {
      pushLog(state, 'zork.blocked', {}, 'error');
      return;
    }
    if (state.room === 'echo' && direction === 'down' && !state.lampLit) {
      pushLog(state, 'zork.tooDark', {}, 'error');
      return;
    }
    if (state.room === 'door' && direction === 'north' && !state.vaultUnlocked) {
      pushLog(state, 'zork.locked', {}, 'error');
      return;
    }
    state.visited[target] = true;
    state.room = target;
    state.turns += 1;
    pushLog(state, 'zork.youGo', { direction: `zork.dir.${direction}` }, 'system');
    describeRoom(state);
    if (checkWin(state)) {
      return;
    }
    tickCaveIn(state);
  }

  function take(state, item) {
    const items = state.roomItems[state.room] || [];
    let target = item;
    if (!target) {
      if (items.length === 1) {
        target = items[0];
      } else if (items.length === 0) {
        pushLog(state, 'zork.nothingHere', {}, 'error');
        return;
      } else {
        pushLog(state, 'zork.takeWhich', {}, 'error');
        return;
      }
    }
    if (!items.includes(target)) {
      pushLog(state, 'zork.notHere', { item: ITEMS[target] ? ITEMS[target].nameKey : target }, 'error');
      return;
    }
    state.roomItems[state.room] = items.filter((entry) => entry !== target);
    state.inventory.push(target);
    state.turns += 1;
    if (target === 'jewel') {
      state.hasTreasure = true;
      state.caveIn = CAVE_IN_TURNS;
      pushLog(state, 'zork.treasure', {}, 'good');
      pushLog(state, 'zork.caveInStart', { turns: state.caveIn }, 'bad');
    } else {
      pushLog(state, 'zork.taken', { item: ITEMS[target].nameKey }, 'good');
      tickCaveIn(state);
    }
  }

  function drop(state, item) {
    if (!item || !hasItem(state, item)) {
      pushLog(state, 'zork.notCarrying', {
        item: item && ITEMS[item] ? ITEMS[item].nameKey : item || ''
      }, 'error');
      return;
    }
    if (item === 'jewel') {
      pushLog(state, 'zork.keepJewel', {}, 'error');
      return;
    }
    if (item === 'lamp' && DARK_ROOMS.has(state.room)) {
      pushLog(state, 'zork.lampStay', {}, 'error');
      return;
    }
    state.inventory = state.inventory.filter((entry) => entry !== item);
    state.roomItems[state.room] = state.roomItems[state.room] || [];
    state.roomItems[state.room].push(item);
    if (item === 'lamp') {
      state.lampLit = false;
    }
    state.turns += 1;
    pushLog(state, 'zork.dropped', { item: ITEMS[item].nameKey }, 'system');
    tickCaveIn(state);
  }

  function unlockDoor(state) {
    if (state.vaultUnlocked) {
      pushLog(state, 'zork.doorOpen', {}, 'system');
      return;
    }
    if (!hasItem(state, 'key')) {
      pushLog(state, 'zork.locked', {}, 'error');
      return;
    }
    state.vaultUnlocked = true;
    state.turns += 1;
    pushLog(state, 'zork.unlocked', {}, 'good');
    tickCaveIn(state);
  }

  function use(state, item) {
    let target = item;
    if (!target) {
      if (state.room === 'door' && hasItem(state, 'key') && !state.vaultUnlocked) {
        target = 'key';
      } else if (hasItem(state, 'lamp')) {
        target = 'lamp';
      }
    }
    if (!target) {
      pushLog(state, 'zork.useWhat', {}, 'error');
      return;
    }
    if (target === 'lamp') {
      if (!hasItem(state, 'lamp')) {
        pushLog(state, 'zork.notCarrying', { item: ITEMS.lamp.nameKey }, 'error');
        return;
      }
      if (state.lampLit) {
        pushLog(state, 'zork.lampAlready', {}, 'system');
        return;
      }
      state.lampLit = true;
      state.turns += 1;
      pushLog(state, 'zork.lampLit', {}, 'good');
      tickCaveIn(state);
      return;
    }
    if (target === 'key') {
      if (!hasItem(state, 'key')) {
        pushLog(state, 'zork.notCarrying', { item: ITEMS.key.nameKey }, 'error');
        return;
      }
      if (state.room !== 'door') {
        pushLog(state, 'zork.noLock', {}, 'error');
        return;
      }
      unlockDoor(state);
      return;
    }
    if (target === 'jewel') {
      pushLog(state, 'zork.jewelSafe', {}, 'system');
      return;
    }
    pushLog(state, 'zork.useWhat', {}, 'error');
  }

  function inventory(state) {
    if (!state.inventory.length) {
      pushLog(state, 'zork.inventoryEmpty', {}, 'detail');
      return;
    }
    pushLog(state, 'zork.inventory', {
      items: state.inventory.map((item) => ITEMS[item].nameKey)
    }, 'detail');
  }

  function help(state) {
    pushLog(state, 'zork.helpText', {}, 'system');
  }

  function command(state, raw) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'phase', messages: [] };
    }
    const input = String(raw || '').trim().toLowerCase();
    if (!input) {
      return { ok: false, error: 'empty', messages: [] };
    }
    const tokens = input.split(/\s+/);
    const verb = tokens[0];
    const rest = tokens.slice(1).join(' ');

    if (verb === 'look' || verb === 'l') {
      describeRoom(state);
      return { ok: true, messages: state.log.slice(-6) };
    }
    if (verb === 'help' || verb === '?') {
      help(state);
      return { ok: true, messages: state.log.slice(-1) };
    }
    if (verb === 'inventory' || verb === 'i' || verb === 'pack') {
      inventory(state);
      return { ok: true, messages: state.log.slice(-1) };
    }
    if (verb === 'restart') {
      return { ok: true, restart: true, messages: [] };
    }
    if (verb === 'go' || verb === 'walk' || verb === 'move') {
      const direction = directionFrom(rest);
      if (!direction) {
        pushLog(state, 'zork.goWhere', {}, 'error');
        return { ok: false, error: 'direction', messages: state.log.slice(-1) };
      }
      move(state, direction);
      return { ok: true, messages: state.log.slice(-8) };
    }
    const direction = directionFrom(verb);
    if (direction) {
      move(state, direction);
      return { ok: true, messages: state.log.slice(-8) };
    }
    if (verb === 'take' || verb === 'get' || verb === 'grab') {
      const item = itemFrom(rest);
      if (rest && !item) {
        pushLog(state, 'zork.notHere', { item: rest }, 'error');
        return { ok: false, error: 'item', messages: state.log.slice(-1) };
      }
      take(state, item);
      return { ok: true, messages: state.log.slice(-3) };
    }
    if (verb === 'drop') {
      if (!rest) {
        pushLog(state, 'zork.dropWhat', {}, 'error');
        return { ok: false, error: 'item', messages: state.log.slice(-1) };
      }
      const item = itemFrom(rest);
      if (!item) {
        pushLog(state, 'zork.notCarrying', { item: rest }, 'error');
        return { ok: false, error: 'item', messages: state.log.slice(-1) };
      }
      drop(state, item);
      return { ok: true, messages: state.log.slice(-2) };
    }
    if (verb === 'use' || verb === 'light') {
      const item = itemFrom(rest);
      if (rest && !item) {
        pushLog(state, 'zork.useWhat', {}, 'error');
        return { ok: false, error: 'item', messages: state.log.slice(-1) };
      }
      use(state, item);
      return { ok: true, messages: state.log.slice(-3) };
    }
    if (verb === 'open' || verb === 'unlock') {
      if (state.room === 'door') {
        unlockDoor(state);
      } else {
        pushLog(state, 'zork.noLock', {}, 'error');
      }
      return { ok: true, messages: state.log.slice(-2) };
    }
    pushLog(state, 'zork.unknown', { command: input }, 'error');
    return { ok: false, error: 'unknown', messages: state.log.slice(-1) };
  }

  function counts(state) {
    return {
      phase: state.phase,
      room: state.room,
      visited: Object.keys(state.visited),
      inventory: state.inventory.slice(),
      roomItems: Object.fromEntries(
        Object.entries(state.roomItems).map(([room, items]) => [room, items.slice()])
      ),
      lampLit: state.lampLit,
      vaultUnlocked: state.vaultUnlocked,
      hasTreasure: state.hasTreasure,
      turns: state.turns,
      caveIn: state.caveIn,
      score: state.score,
      lossReason: state.lossReason,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.ZorkCore = {
    CAVE_IN_TURNS,
    ROOMS,
    ITEMS,
    DIRECTIONS,
    create,
    start,
    command,
    counts,
    describeRoom
  };
})();
