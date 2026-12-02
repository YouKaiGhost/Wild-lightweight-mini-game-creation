(function () {
  // Hunt the Wumpus v0.1: a 12-room cave, a command loop, warnings, bats, pits, and a bow. No DOM.
  const ROOMS = 12;
  const MAX_ARROWS = 3;
  const MAX_LIVES = 3;
  const MAX_PATH = 3;
  const ADJ = [
    [1, 4, 7],
    [0, 2, 9],
    [1, 3, 11],
    [2, 4, 6],
    [0, 3, 5],
    [4, 6, 8],
    [3, 5, 10],
    [0, 8, 11],
    [5, 7, 9],
    [1, 8, 10],
    [6, 9, 11],
    [2, 7, 10]
  ];

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(items, rng) {
    for (let index = items.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(rng() * (index + 1));
      const temp = items[index];
      items[index] = items[swap];
      items[swap] = temp;
    }
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const rng = makeRng(actualSeed);
    const rooms = [];
    for (let room = 1; room < ROOMS; room += 1) {
      rooms.push(room);
    }
    shuffle(rooms, rng);
    const visited = new Array(ROOMS).fill(false);
    visited[0] = true;
    return {
      seed: actualSeed,
      phase: 'playing',
      player: 0,
      wumpus: rooms[0],
      pits: [rooms[1], rooms[2]],
      bats: [rooms[3], rooms[4]],
      arrows: MAX_ARROWS,
      lives: MAX_LIVES,
      score: 0,
      mode: 'move',
      path: [],
      visited,
      turn: 0,
      rng
    };
  }

  function neighbors(room) {
    return ADJ[room].slice();
  }

  function warningKinds(state) {
    const kinds = [];
    ADJ[state.player].forEach((room) => {
      if (room === state.wumpus && !kinds.includes('wumpus')) {
        kinds.push('wumpus');
      }
      if (state.pits.includes(room) && !kinds.includes('pit')) {
        kinds.push('pit');
      }
      if (state.bats.includes(room) && !kinds.includes('bats')) {
        kinds.push('bats');
      }
    });
    return kinds;
  }

  function pushWarnings(state, events) {
    const kinds = warningKinds(state);
    kinds.forEach((kind) => {
      events.push({ type: `warn:${kind}` });
    });
  }

  function loseLife(state, events) {
    state.lives -= 1;
    if (state.lives <= 0) {
      state.phase = 'over';
      events.push({ type: 'dead' });
      return;
    }
    state.player = 0;
    state.visited[0] = true;
    state.arrows = MAX_ARROWS;
    state.mode = 'move';
    state.path = [];
    events.push({ type: 'respawn', lives: state.lives });
    pushWarnings(state, events);
  }

  function resolveCave(state, room, events, depth) {
    if (state.phase !== 'playing') {
      return;
    }
    if (room === state.wumpus) {
      events.push({ type: 'wumpus', room });
      loseLife(state, events);
      return;
    }
    if (state.pits.includes(room)) {
      events.push({ type: 'pit', room });
      loseLife(state, events);
      return;
    }
    if (state.bats.includes(room) && depth < 3) {
      let destination = room;
      while (destination === room) {
        destination = Math.floor(state.rng() * ROOMS);
      }
      state.player = destination;
      state.visited[destination] = true;
      events.push({ type: 'bats', from: room, to: destination });
      resolveCave(state, destination, events, depth + 1);
      return;
    }
    pushWarnings(state, events);
  }

  function moveTo(state, room) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.mode === 'shoot') {
      return { ok: false, error: 'aiming', events: [] };
    }
    if (!Number.isInteger(room) || room < 0 || room >= ROOMS || room === state.player) {
      return { ok: false, error: 'badRoom', events: [] };
    }
    if (!ADJ[state.player].includes(room)) {
      return { ok: false, error: 'notAdjacent', events: [] };
    }
    state.mode = 'move';
    state.path = [];
    state.player = room;
    state.visited[room] = true;
    state.turn += 1;
    const events = [{ type: 'enter', room }];
    resolveCave(state, room, events, 0);
    return { ok: true, events };
  }

  function beginShoot(state) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.mode === 'shoot') {
      return { ok: true, events: [] };
    }
    state.mode = 'shoot';
    state.path = [];
    return { ok: true, events: [{ type: 'aim' }] };
  }

  function shootAt(state, room) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.mode !== 'shoot') {
      return { ok: false, error: 'notAiming', events: [] };
    }
    if (state.path.length >= MAX_PATH) {
      return { ok: false, error: 'pathFull', events: [] };
    }
    if (!Number.isInteger(room) || room < 0 || room >= ROOMS) {
      return { ok: false, error: 'badRoom', events: [] };
    }
    const origin = state.path.length > 0 ? state.path[state.path.length - 1] : state.player;
    if (room === origin || !ADJ[origin].includes(room)) {
      return { ok: false, error: 'notAdjacent', events: [] };
    }
    state.path.push(room);
    return { ok: true, events: [{ type: 'aimAt', room }] };
  }

  function fire(state) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.mode !== 'shoot' || state.path.length === 0) {
      return { ok: false, error: 'emptyPath', events: [] };
    }
    const events = [];
    state.arrows -= 1;
    state.mode = 'move';
    if (state.path.includes(state.wumpus)) {
      const score = 200 + state.arrows * 50 + state.lives * 50;
      state.score = score;
      state.phase = 'won';
      events.push({ type: 'shotHit', score });
      state.path = [];
      return { ok: true, events, won: true };
    }
    if (state.path.slice(1).includes(state.player)) {
      events.push({ type: 'shotSelf' });
      state.path = [];
      loseLife(state, events);
      return { ok: true, events, lost: state.phase === 'over' };
    }
    events.push({ type: 'shotMiss', arrows: state.arrows });
    state.path = [];
    if (state.arrows <= 0) {
      state.phase = 'over';
      events.push({ type: 'outOfArrows' });
      return { ok: true, events, lost: true };
    }
    return { ok: true, events };
  }

  function cancelShoot(state) {
    if (state.mode !== 'shoot') {
      return { ok: false, error: 'notAiming', events: [] };
    }
    state.mode = 'move';
    state.path = [];
    return { ok: true, events: [{ type: 'cancel' }] };
  }

  function shootChoices(state) {
    if (state.mode !== 'shoot') {
      return [];
    }
    const origin = state.path.length > 0 ? state.path[state.path.length - 1] : state.player;
    return ADJ[origin].filter((room) => !state.path.includes(room) || room === state.player);
  }

  function parseRoom(token) {
    const value = Number.parseInt(token, 10);
    if (!Number.isFinite(value) || value < 1 || value > ROOMS) {
      return null;
    }
    return value - 1;
  }

  function command(state, input) {
    const text = String(input || '').trim().toLowerCase();
    if (!text) {
      return { ok: false, error: 'empty', events: [] };
    }
    const parts = text.split(/\s+/);
    const verb = parts[0];
    if (verb === 'help' || verb === '?') {
      return { ok: true, action: 'help', events: [] };
    }
    if (verb === 'new') {
      return { ok: true, action: 'new', events: [] };
    }
    if (verb === 'look' || verb === 'listen') {
      const events = [];
      pushWarnings(state, events);
      if (events.length === 0) {
        events.push({ type: 'silence' });
      }
      return { ok: true, events };
    }
    if (verb === 'go' || verb === 'move' || verb === 'm') {
      if (state.mode === 'shoot') {
        return { ok: false, error: 'aiming', events: [] };
      }
      const room = parseRoom(parts[1]);
      if (room === null) {
        return { ok: false, error: 'badRoom', events: [] };
      }
      return moveTo(state, room);
    }
    if (verb === 'shoot' || verb === 's') {
      const rooms = parts.slice(1).map(parseRoom);
      if (rooms.some((room) => room === null)) {
        return { ok: false, error: 'badRoom', events: [] };
      }
      if (rooms.length > MAX_PATH) {
        return { ok: false, error: 'pathFull', events: [] };
      }
      let origin = state.player;
      for (let index = 0; index < rooms.length; index += 1) {
        if (rooms[index] === origin || !ADJ[origin].includes(rooms[index])) {
          return { ok: false, error: 'badPath', events: [] };
        }
        origin = rooms[index];
      }
      if (state.mode !== 'shoot') {
        beginShoot(state);
      }
      state.path = [];
      const events = [{ type: 'aim' }];
      rooms.forEach((room) => {
        state.path.push(room);
        events.push({ type: 'aimAt', room });
      });
      return { ok: true, events };
    }
    if (verb === 'fire' || verb === 'f') {
      return fire(state);
    }
    if (verb === 'cancel' || verb === 'c') {
      return cancelShoot(state);
    }
    return { ok: false, error: 'unknown', events: [] };
  }

  window.WumpusCore = {
    ROOMS,
    MAX_ARROWS,
    MAX_LIVES,
    MAX_PATH,
    ADJ,
    create,
    neighbors,
    warningKinds,
    moveTo,
    beginShoot,
    shootAt,
    fire,
    cancelShoot,
    shootChoices,
    command
  };
})();
