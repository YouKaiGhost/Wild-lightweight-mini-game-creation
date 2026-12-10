(function () {
  // Rally-X v0.1: grab flags in a maze, watch the fuel gauge, and outrun the chase cars.
  const COLS = 15;
  const ROWS = 11;
  const CELL = 40;
  const BOARD_X = 60;
  const BOARD_Y = 100;
  const RADAR_Y = 552;
  const RADAR_H = 40;
  const START = { col: 1, row: 9 };
  const MAX_WAVE = 3;
  const START_LIVES = 3;
  const MOVE_STEP = 0.09;
  const FUEL_MAX = 100;
  const FUEL_DRAIN = 2.1;
  const FUEL_REFILL = 40;
  const FLAG_SCORE = 100;
  const CAN_SCORE = 50;
  const WIN_BONUS = 1500;
  const MAX_LOG = 30;
  const MAZE = [
    '###############',
    '#.............#',
    '#.###.###.###.#',
    '#.............#',
    '#.#.###.###.#.#',
    '#.............#',
    '#.#.###.###.#.#',
    '#.............#',
    '#.###.###.###.#',
    '#.............#',
    '###############'
  ];
  const FLAG_CELLS = [
    { col: 2, row: 1 }, { col: 6, row: 1 }, { col: 10, row: 1 }, { col: 13, row: 1 },
    { col: 2, row: 3 }, { col: 7, row: 3 }, { col: 11, row: 3 },
    { col: 1, row: 5 }, { col: 4, row: 5 }, { col: 8, row: 5 }, { col: 12, row: 5 },
    { col: 2, row: 7 }, { col: 6, row: 7 }, { col: 10, row: 7 }, { col: 13, row: 7 },
    { col: 4, row: 9 }, { col: 8, row: 9 }, { col: 12, row: 9 }
  ];
  const FUEL_CELLS = [
    { col: 7, row: 1 }, { col: 13, row: 5 }, { col: 3, row: 9 }
  ];
  const RIVAL_SPAWNS = [
    { col: 13, row: 1 }, { col: 13, row: 9 },
    { col: 1, row: 1 }, { col: 7, row: 5 }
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

  function cellKey(col, row) {
    return `${col},${row}`;
  }

  function cellFromKey(key) {
    const [col, row] = key.split(',').map(Number);
    return { col, row };
  }

  function cellCenter(col, row) {
    return {
      x: BOARD_X + col * CELL + CELL / 2,
      y: BOARD_Y + row * CELL + CELL / 2
    };
  }

  function pushLog(state, key, values, kind) {
    state.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function makeWalls() {
    const walls = new Set();
    MAZE.forEach((line, row) => {
      line.split('').forEach((char, col) => {
        if (char === '#') {
          walls.add(cellKey(col, row));
        }
      });
    });
    return walls;
  }

  function isOpen(state, col, row) {
    return col >= 0 && col < COLS && row >= 0 && row < ROWS
      && !state.walls.has(cellKey(col, row));
  }

  function rivalAt(state, col, row, except) {
    return state.rivals.find((rival) => (
      rival !== except && rival.col === col && rival.row === row
    )) || null;
  }

  function resetPlayer(state) {
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.dirX = 1;
    state.player.dirY = 0;
    state.player.invulnerable = 2.2;
    state.player.moveTimer = 0;
    state.moveX = 0;
    state.moveY = 0;
  }

  function resetRivals(state) {
    state.rivals = [];
    const count = 1 + state.wave;
    for (let index = 0; index < count; index += 1) {
      const spawn = RIVAL_SPAWNS[index % RIVAL_SPAWNS.length];
      state.rivals.push({
        id: `rival-${state.wave}-${index}`,
        col: spawn.col,
        row: spawn.row,
        moveTimer: 0.35 + index * 0.12,
        color: index
      });
    }
  }

  function startSector(state, wave) {
    state.wave = wave;
    state.flags = new Set(FLAG_CELLS.map((cell) => cellKey(cell.col, cell.row)));
    state.cans = FUEL_CELLS.map((cell) => ({ ...cell }));
    state.fuel = FUEL_MAX;
    state.rivals = [];
    resetPlayer(state);
    resetRivals(state);
    pushLog(state, 'rallyx.sectorStart', { wave }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      wave: 1,
      maxWave: MAX_WAVE,
      score: 0,
      lives: START_LIVES,
      time: 0,
      fuel: FUEL_MAX,
      walls: makeWalls(),
      flags: new Set(FLAG_CELLS.map((cell) => cellKey(cell.col, cell.row))),
      cans: FUEL_CELLS.map((cell) => ({ ...cell })),
      player: {
        col: START.col,
        row: START.row,
        dirX: 1,
        dirY: 0,
        invulnerable: 0,
        moveTimer: 0
      },
      rivals: [],
      moveX: 0,
      moveY: 0,
      log: []
    };
    resetRivals(state);
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.wave = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.log = [];
    pushLog(state, 'rallyx.intro', {}, 'system');
    startSector(state, 1);
    return state.log.slice();
  }

  function setDirection(state, dx, dy) {
    if (state.phase !== 'playing' || (dx && dy)) {
      return false;
    }
    if (dx || dy) {
      state.player.dirX = Math.sign(dx);
      state.player.dirY = Math.sign(dy);
    }
    state.moveX = Math.sign(dx);
    state.moveY = Math.sign(dy);
    if ((state.moveX || state.moveY) && state.player.moveTimer <= 0) {
      state.player.moveTimer = MOVE_STEP;
    }
    return true;
  }

  function clearDirection(state) {
    state.moveX = 0;
    state.moveY = 0;
  }

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, source === 'fuel' ? 'rallyx.outOfFuel' : 'rallyx.hit', { lives: state.lives }, 'bad');
    const point = cellCenter(state.player.col, state.player.row);
    const events = [{
      type: 'hit',
      x: point.x,
      y: point.y,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'rallyx.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    state.fuel = Math.max(state.fuel, 65);
    resetPlayer(state);
    resetRivals(state);
    return events;
  }

  function clearSector(state) {
    const bonus = 500 * state.wave;
    state.score += bonus;
    pushLog(state, 'rallyx.sectorClear', { wave: state.wave, bonus }, 'good');
    const events = [{
      type: 'sectorClear',
      wave: state.wave,
      bonus,
      nextSector: state.wave < MAX_WAVE ? state.wave + 1 : null
    }];
    if (state.wave >= MAX_WAVE) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'rallyx.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    startSector(state, state.wave + 1);
    events.push({ type: 'sectorStart', wave: state.wave });
    return events;
  }

  function movePlayer(state, step) {
    const events = [];
    if (!state.moveX && !state.moveY) {
      state.player.moveTimer = 0;
      return events;
    }
    state.player.moveTimer += step;
    let guard = 0;
    while (state.player.moveTimer >= MOVE_STEP && guard < 2) {
      state.player.moveTimer -= MOVE_STEP;
      const col = state.player.col + state.moveX;
      const row = state.player.row + state.moveY;
      if (!isOpen(state, col, row)) {
        state.player.moveTimer = 0;
        break;
      }
      if (rivalAt(state, col, row)) {
        events.push(...loseLife(state, 'rival'));
        break;
      }
      state.player.col = col;
      state.player.row = row;
      const key = cellKey(col, row);
      if (state.flags.has(key)) {
        state.flags.delete(key);
        state.score += FLAG_SCORE;
        events.push({ type: 'flag', col, row, points: FLAG_SCORE, left: state.flags.size });
      }
      const canIndex = state.cans.findIndex((can) => can.col === col && can.row === row);
      if (canIndex >= 0) {
        state.cans.splice(canIndex, 1);
        state.fuel = Math.min(FUEL_MAX, state.fuel + FUEL_REFILL);
        state.score += CAN_SCORE;
        events.push({ type: 'fuel', col, row, points: CAN_SCORE, fuel: state.fuel });
      }
      if (state.flags.size === 0) {
        events.push(...clearSector(state));
        return events;
      }
      guard += 1;
    }
    return events;
  }

  function bfsStep(state, rival) {
    const queue = [{ col: rival.col, row: rival.row, first: null }];
    const seen = new Set([cellKey(rival.col, rival.row)]);
    while (queue.length) {
      const current = queue.shift();
      if (current.col === state.player.col && current.row === state.player.row) {
        return current.first;
      }
      const neighbors = [
        { col: current.col + 1, row: current.row },
        { col: current.col - 1, row: current.row },
        { col: current.col, row: current.row + 1 },
        { col: current.col, row: current.row - 1 }
      ];
      neighbors.forEach((next) => {
        const key = cellKey(next.col, next.row);
        if (!isOpen(state, next.col, next.row) || seen.has(key)) {
          return;
        }
        seen.add(key);
        queue.push({
          col: next.col,
          row: next.row,
          first: current.first || { col: next.col, row: next.row }
        });
      });
    }
    return null;
  }

  function moveRivals(state, step) {
    const events = [];
    const interval = Math.max(0.36, 0.58 - state.wave * 0.05);
    state.rivals.forEach((rival) => {
      if (state.phase !== 'playing') {
        return;
      }
      rival.moveTimer -= step;
      if (rival.moveTimer > 0) {
        return;
      }
      rival.moveTimer = interval;
      const next = bfsStep(state, rival);
      if (!next) {
        return;
      }
      if (rivalAt(state, next.col, next.row, rival)) {
        return;
      }
      rival.col = next.col;
      rival.row = next.row;
      if (rival.col === state.player.col && rival.row === state.player.row && state.player.invulnerable <= 0) {
        events.push(...loseLife(state, 'rival'));
      }
    });
    return events;
  }

  function checkContact(state) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    const touch = state.rivals.some((rival) => (
      rival.col === state.player.col && rival.row === state.player.row
    ));
    return touch ? loseLife(state, 'rival') : [];
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    state.time += step;
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    state.fuel = Math.max(0, state.fuel - FUEL_DRAIN * step);
    const events = [];
    events.push(...movePlayer(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.fuel <= 0 && state.player.invulnerable <= 0) {
      events.push(...loseLife(state, 'fuel'));
      if (state.phase !== 'playing') {
        return events;
      }
    }
    events.push(...moveRivals(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...checkContact(state));
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      wave: state.wave,
      maxWave: state.maxWave,
      score: state.score,
      lives: state.lives,
      time: state.time,
      fuel: state.fuel,
      player: { ...state.player },
      walls: Array.from(state.walls).map(cellFromKey),
      flags: Array.from(state.flags).map(cellFromKey),
      flagsLeft: state.flags.size,
      cans: state.cans.map((can) => ({ ...can })),
      rivals: state.rivals.map((rival) => ({ ...rival })),
      radar: { x: BOARD_X, y: RADAR_Y, width: COLS * CELL, height: RADAR_H },
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.RallyXCore = {
    COLS,
    ROWS,
    CELL,
    BOARD_X,
    BOARD_Y,
    RADAR_Y,
    RADAR_H,
    START,
    MAX_WAVE,
    START_LIVES,
    MOVE_STEP,
    FUEL_MAX,
    FUEL_DRAIN,
    FUEL_REFILL,
    FLAG_SCORE,
    CAN_SCORE,
    WIN_BONUS,
    cellCenter,
    create,
    start,
    setDirection,
    clearDirection,
    update,
    counts
  };
})();
