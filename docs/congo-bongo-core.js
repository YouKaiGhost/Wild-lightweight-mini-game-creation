(function () {
  // Congo Bongo v0.1: climb an isometric jungle path while coconuts roll down the lanes.
  const COLS = 7;
  const ROWS = 9;
  const START = { col: 3, row: 8 };
  const GOAL = { col: 3, row: 0 };
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const MOVE_STEP = 0.12;
  const BANANA_SCORE = 100;
  const WIN_BONUS = 1500;
  const MAX_LOG = 30;
  const HOLES = [
    { col: 1, row: 2 }, { col: 5, row: 2 },
    { col: 1, row: 6 }, { col: 5, row: 6 }
  ];
  const BANANAS = [
    { col: 1, row: 1 }, { col: 5, row: 4 }, { col: 1, row: 7 }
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

  function pushLog(state, key, values, kind) {
    state.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function makeHoles() {
    return new Set(HOLES.map((cell) => cellKey(cell.col, cell.row)));
  }

  function makeBananas() {
    return new Set(BANANAS.map((cell) => cellKey(cell.col, cell.row)));
  }

  function isTile(state, col, row) {
    return col >= 0 && col < COLS && row >= 0 && row < ROWS
      && !state.holes.has(cellKey(col, row));
  }

  function hazardAt(state, col, row, except) {
    return state.hazards.find((hazard) => (
      hazard !== except && hazard.col === col && hazard.row === row
    )) || null;
  }

  function resetPlayer(state) {
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.invulnerable = 2.2;
    state.player.moveTimer = 0;
    state.moveCol = 0;
    state.moveRow = 0;
  }

  function resetHazards(state) {
    state.hazards = [];
    const count = 1 + state.stage;
    for (let index = 0; index < count; index += 1) {
      state.hazards.push({
        id: `coconut-${state.stage}-${index}`,
        col: Math.floor(state.rng() * COLS),
        row: 0,
        moveTimer: 0.3 + index * 0.18 + state.rng() * 0.2,
        speed: Math.max(0.34, 0.58 - state.stage * 0.05)
      });
    }
  }

  function startStage(state, stage) {
    state.stage = stage;
    state.holes = makeHoles();
    state.bananas = makeBananas();
    state.hazards = [];
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.invulnerable = 2.2;
    state.player.moveTimer = 0;
    state.moveCol = 0;
    state.moveRow = 0;
    resetHazards(state);
    pushLog(state, 'congobongo.stageStart', { stage }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      stage: 1,
      maxStage: MAX_STAGE,
      score: 0,
      lives: START_LIVES,
      time: 0,
      holes: makeHoles(),
      bananas: makeBananas(),
      player: {
        col: START.col,
        row: START.row,
        invulnerable: 0,
        moveTimer: 0
      },
      hazards: [],
      moveCol: 0,
      moveRow: 0,
      log: []
    };
    resetHazards(state);
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.stage = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.log = [];
    pushLog(state, 'congobongo.intro', {}, 'system');
    startStage(state, 1);
    return state.log.slice();
  }

  function setDirection(state, dx, dy) {
    if (state.phase !== 'playing' || (dx && dy)) {
      return false;
    }
    state.moveCol = Math.sign(dx);
    state.moveRow = Math.sign(dy);
    if ((state.moveCol || state.moveRow) && state.player.moveTimer <= 0) {
      state.player.moveTimer = MOVE_STEP;
    }
    return true;
  }

  function clearDirection(state) {
    state.moveCol = 0;
    state.moveRow = 0;
  }

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'congobongo.hit', { lives: state.lives }, 'bad');
    const events = [{
      type: 'hit',
      x: state.player.col,
      y: state.player.row,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'congobongo.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPlayer(state);
    state.hazards.forEach((hazard) => {
      hazard.row = 0;
      hazard.col = Math.floor(state.rng() * COLS);
      hazard.moveTimer = 0.5 + state.rng() * 0.4;
    });
    return events;
  }

  function stageClear(state) {
    const bonus = 500 * state.stage;
    state.score += bonus;
    pushLog(state, 'congobongo.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{
      type: 'stageClear',
      stage: state.stage,
      bonus,
      nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null
    }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'congobongo.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    startStage(state, state.stage + 1);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function movePlayer(state, step) {
    const events = [];
    if (!state.moveCol && !state.moveRow) {
      state.player.moveTimer = 0;
      return events;
    }
    state.player.moveTimer += step;
    let guard = 0;
    while (state.player.moveTimer >= MOVE_STEP && guard < 2) {
      state.player.moveTimer -= MOVE_STEP;
      const col = state.player.col + state.moveCol;
      const row = state.player.row + state.moveRow;
      if (!isTile(state, col, row)) {
        state.player.moveTimer = 0;
        break;
      }
      if (hazardAt(state, col, row)) {
        events.push(...loseLife(state, 'coconut'));
        break;
      }
      state.player.col = col;
      state.player.row = row;
      const key = cellKey(col, row);
      if (state.bananas.has(key)) {
        state.bananas.delete(key);
        state.score += BANANA_SCORE;
        events.push({ type: 'banana', col, row, points: BANANA_SCORE });
      }
      if (col === GOAL.col && row === GOAL.row) {
        events.push(...stageClear(state));
        return events;
      }
      guard += 1;
    }
    return events;
  }

  function moveHazards(state, step) {
    const events = [];
    state.hazards.forEach((hazard) => {
      if (state.phase !== 'playing') {
        return;
      }
      hazard.moveTimer -= step;
      if (hazard.moveTimer > 0) {
        return;
      }
      hazard.moveTimer = hazard.speed;
      hazard.row += 1;
      if (hazard.row >= ROWS) {
        hazard.row = 0;
        hazard.col = Math.floor(state.rng() * COLS);
      }
      if (hazard.col === state.player.col && hazard.row === state.player.row && state.player.invulnerable <= 0) {
        events.push(...loseLife(state, 'coconut'));
      }
    });
    return events;
  }

  function checkContact(state) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    const touch = state.hazards.some((hazard) => (
      hazard.col === state.player.col && hazard.row === state.player.row
    ));
    return touch ? loseLife(state, 'coconut') : [];
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    state.time += step;
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    const events = [];
    events.push(...movePlayer(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...moveHazards(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...checkContact(state));
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      stage: state.stage,
      maxStage: state.maxStage,
      score: state.score,
      lives: state.lives,
      time: state.time,
      player: { ...state.player },
      holes: Array.from(state.holes).map(cellFromKey),
      bananas: Array.from(state.bananas).map(cellFromKey),
      hazards: state.hazards.map((hazard) => ({ ...hazard })),
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.CongoBongoCore = {
    COLS,
    ROWS,
    START,
    GOAL,
    MAX_STAGE,
    START_LIVES,
    MOVE_STEP,
    BANANA_SCORE,
    WIN_BONUS,
    create,
    start,
    setDirection,
    clearDirection,
    update,
    counts
  };
})();
