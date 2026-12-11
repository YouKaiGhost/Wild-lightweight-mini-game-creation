(function () {
  // Mousetrap v0.1: steal the cheese and snap the gates shut on the cats.
  const COLS = 17;
  const ROWS = 11;
  const CELL = 36;
  const BOARD_X = 54;
  const BOARD_Y = 88;
  const START = { col: 8, row: 9 };
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const CHEESE_SCORE = 50;
  const TRAP_SCORE = 150;
  const STAGE_BONUS = 300;
  const WIN_BONUS = 1200;
  const PLAYER_STEP = 0.15;
  const CAT_BASE_STEP = 0.4;
  const CAT_STAGE_STEP = 0.035;
  const GATE_CLOSED_TIME = 3.2;
  const GATE_RECHARGE = 5;
  const GATE_MAX = 3;
  const GATE_COOLDOWN = 0.45;
  const RESPAWN_TIME = 4;
  const MAX_LOG = 30;

  const LAYOUT = [
    '#################',
    '#...............#',
    '#G###G#####G###G#',
    '#...............#',
    '#G###G#####G###G#',
    '#...............#',
    '#G###G#####G###G#',
    '#...............#',
    '#G###G#####G###G#',
    '#...............#',
    '#################'
  ];

  const CORNERS = [
    { col: 1, row: 1 },
    { col: 15, row: 1 },
    { col: 1, row: 9 },
    { col: 15, row: 9 }
  ];

  const CHEESES = [
    [
      { col: 3, row: 1 }, { col: 8, row: 1 }, { col: 13, row: 1 },
      { col: 3, row: 3 }, { col: 13, row: 3 },
      { col: 3, row: 7 }, { col: 13, row: 7 }, { col: 8, row: 7 }
    ],
    [
      { col: 2, row: 1 }, { col: 6, row: 1 }, { col: 10, row: 1 }, { col: 14, row: 1 },
      { col: 5, row: 3 }, { col: 11, row: 3 },
      { col: 5, row: 7 }, { col: 11, row: 7 }, { col: 8, row: 5 }
    ],
    [
      { col: 8, row: 1 },
      { col: 3, row: 3 }, { col: 8, row: 3 }, { col: 13, row: 3 },
      { col: 1, row: 5 }, { col: 5, row: 5 }, { col: 11, row: 5 }, { col: 15, row: 5 },
      { col: 3, row: 7 }, { col: 13, row: 7 }
    ]
  ];

  const DIRS = [
    { dx: 0, dy: -1 },
    { dx: -1, dy: 0 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 }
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

  function key(col, row) {
    return `${col},${row}`;
  }

  function pushLog(state, logKey, values, kind) {
    state.log.push({ key: logKey, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function cellAt(col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
      return '#';
    }
    return LAYOUT[row][col];
  }

  function isGate(col, row) {
    return cellAt(col, row) === 'G';
  }

  function passable(state, col, row, forCat) {
    const cell = cellAt(col, row);
    if (cell === '#') {
      return false;
    }
    if (forCat && state.gates.closed && state.gateSet.has(key(col, row))) {
      return false;
    }
    return true;
  }

  function cellCenter(col, row) {
    return {
      x: BOARD_X + col * CELL + CELL / 2,
      y: BOARD_Y + row * CELL + CELL / 2
    };
  }

  function buildGateSet() {
    const gates = [];
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        if (isGate(col, row)) {
          gates.push({ col, row });
        }
      }
    }
    return gates;
  }

  function resetPlayer(state) {
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.dirX = 0;
    state.player.dirY = -1;
    state.player.moveTimer = 0;
    state.player.invulnerable = 2;
  }

  function spawnCats(state, count) {
    state.cats = [];
    state.respawns = [];
    state.catSerial = 0;
    for (let index = 0; index < count; index += 1) {
      const corner = CORNERS[index % CORNERS.length];
      state.catSerial += 1;
      state.cats.push({
        id: `cat-${state.catSerial}`,
        col: corner.col,
        row: corner.row,
        home: index % CORNERS.length,
        moveTimer: 0.6 + index * 0.18
      });
    }
    state.maxCats = count;
  }

  function setupStage(state, stage) {
    state.stage = stage;
    state.cheeses = new Set(CHEESES[stage - 1].map((cell) => key(cell.col, cell.row)));
    state.gates.closed = false;
    state.gates.closedTimer = 0;
    state.gates.cooldown = 0;
    state.gates.charges = GATE_MAX;
    state.gates.rechargeTimer = 0;
    resetPlayer(state);
    spawnCats(state, 1 + stage);
    pushLog(state, 'mousetrap.stageStart', { stage }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const gates = buildGateSet();
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      stage: 1,
      maxStage: MAX_STAGE,
      score: 0,
      lives: START_LIVES,
      time: 0,
      player: {
        col: START.col,
        row: START.row,
        dirX: 0,
        dirY: -1,
        moveTimer: 0,
        invulnerable: 0
      },
      cats: [],
      respawns: [],
      maxCats: 2,
      catSerial: 0,
      cheeses: new Set(),
      gates: {
        cells: gates,
        closed: false,
        closedTimer: 0,
        charges: GATE_MAX,
        rechargeTimer: 0,
        cooldown: 0
      },
      gateSet: new Set(gates.map((cell) => key(cell.col, cell.row))),
      log: []
    };
    setupStage(state, 1);
    state.phase = 'ready';
    state.player.invulnerable = 0;
    state.gates.charges = GATE_MAX;
    state.log = [];
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.stage = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.catSerial = 0;
    state.log = [];
    pushLog(state, 'mousetrap.intro', {}, 'system');
    setupStage(state, 1);
    return state.log.slice();
  }

  function setDirection(state, dx, dy) {
    if (state.phase !== 'playing' || (dx && dy)) {
      return false;
    }
    if (!dx && !dy) {
      return true;
    }
    state.player.dirX = Math.sign(dx);
    state.player.dirY = Math.sign(dy);
    return true;
  }

  function clearDirection(state) {
    state.player.dirX = 0;
    state.player.dirY = 0;
  }

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'mousetrap.hit', { lives: state.lives }, 'bad');
    const events = [{
      type: 'hit',
      col: state.player.col,
      row: state.player.row,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'mousetrap.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPlayer(state);
    spawnCats(state, state.maxCats);
    state.gates.closed = false;
    state.gates.closedTimer = 0;
    state.gates.charges = GATE_MAX;
    state.gates.rechargeTimer = 0;
    state.gates.cooldown = 0;
    return events;
  }

  function finishStage(state) {
    const bonus = STAGE_BONUS * state.stage;
    state.score += bonus;
    pushLog(state, 'mousetrap.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{
      type: 'stageClear',
      stage: state.stage,
      bonus,
      nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null
    }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 200;
      state.score += winBonus;
      pushLog(state, 'mousetrap.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    setupStage(state, state.stage + 1);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function collectCheese(state) {
    const cellKey = key(state.player.col, state.player.row);
    if (!state.cheeses.has(cellKey)) {
      return null;
    }
    state.cheeses.delete(cellKey);
    state.score += CHEESE_SCORE;
    return {
      type: 'cheese',
      col: state.player.col,
      row: state.player.row,
      points: CHEESE_SCORE,
      left: state.cheeses.size
    };
  }

  function movePlayer(state, step) {
    const events = [];
    if (!state.player.dirX && !state.player.dirY) {
      state.player.moveTimer = 0;
      return events;
    }
    state.player.moveTimer -= step;
    if (state.player.moveTimer > 0) {
      return events;
    }
    const nextCol = state.player.col + state.player.dirX;
    const nextRow = state.player.row + state.player.dirY;
    if (!passable(state, nextCol, nextRow, false)) {
      state.player.moveTimer = 0;
      return events;
    }
    state.player.col = nextCol;
    state.player.row = nextRow;
    state.player.moveTimer = PLAYER_STEP;
    const cheeseEvent = collectCheese(state);
    if (cheeseEvent) {
      events.push(cheeseEvent);
    }
    const caught = state.cats.some((cat) => cat.col === nextCol && cat.row === nextRow);
    if (caught) {
      events.push(...loseLife(state, 'cat'));
      return events;
    }
    if (state.cheeses.size === 0 && state.phase === 'playing') {
      events.push(...finishStage(state));
    }
    return events;
  }

  function nextCatStep(state, cat) {
    const targetKey = key(state.player.col, state.player.row);
    if (key(cat.col, cat.row) === targetKey) {
      return null;
    }
    const startKey = key(cat.col, cat.row);
    const queue = [{ col: cat.col, row: cat.row }];
    const visited = new Set([startKey]);
    const parent = new Map();
    let found = false;
    while (queue.length && !found) {
      const current = queue.shift();
      for (const dir of DIRS) {
        const col = current.col + dir.dx;
        const row = current.row + dir.dy;
        const cellKey = key(col, row);
        if (visited.has(cellKey) || !passable(state, col, row, true)) {
          continue;
        }
        visited.add(cellKey);
        parent.set(cellKey, current);
        if (cellKey === targetKey) {
          found = true;
          break;
        }
        queue.push({ col, row });
      }
    }
    if (!found) {
      return null;
    }
    let node = { col: state.player.col, row: state.player.row };
    while (parent.has(key(node.col, node.row))) {
      const previous = parent.get(key(node.col, node.row));
      if (previous.col === cat.col && previous.row === cat.row) {
        return node;
      }
      node = previous;
    }
    return null;
  }

  function moveCats(state, step) {
    const events = [];
    const pace = Math.max(0.2, CAT_BASE_STEP - (state.stage - 1) * CAT_STAGE_STEP);
    for (const cat of state.cats) {
      if (state.phase !== 'playing') {
        break;
      }
      cat.moveTimer -= step;
      if (cat.moveTimer > 0) {
        continue;
      }
      cat.moveTimer = pace;
      const next = nextCatStep(state, cat);
      if (!next) {
        continue;
      }
      if (next.col === state.player.col && next.row === state.player.row) {
        events.push(...loseLife(state, 'cat'));
        return events;
      }
      cat.col = next.col;
      cat.row = next.row;
    }
    return events;
  }

  function updateRespawns(state, step) {
    const events = [];
    state.respawns.forEach((respawn) => {
      respawn.timer -= step;
    });
    const ready = state.respawns.filter((respawn) => respawn.timer <= 0);
    state.respawns = state.respawns.filter((respawn) => respawn.timer > 0);
    ready.forEach((respawn) => {
      const corner = CORNERS[respawn.home % CORNERS.length];
      if (corner.col === state.player.col && corner.row === state.player.row) {
        state.respawns.push({ home: respawn.home, timer: 1 });
        return;
      }
      state.catSerial += 1;
      state.cats.push({
        id: `cat-${state.catSerial}`,
        col: corner.col,
        row: corner.row,
        home: respawn.home,
        moveTimer: 0.5
      });
      events.push({ type: 'respawn', col: corner.col, row: corner.row });
    });
    return events;
  }

  function updateGates(state, step) {
    const events = [];
    if (state.gates.closedTimer > 0) {
      state.gates.closedTimer -= step;
      if (state.gates.closedTimer <= 0) {
        state.gates.closed = false;
        state.gates.closedTimer = 0;
        state.gates.cooldown = GATE_COOLDOWN * 0.6;
        events.push({ type: 'gateOpen' });
      }
    }
    state.gates.cooldown = Math.max(0, state.gates.cooldown - step);
    if (state.gates.charges < GATE_MAX) {
      state.gates.rechargeTimer += step;
      if (state.gates.rechargeTimer >= GATE_RECHARGE) {
        state.gates.rechargeTimer = 0;
        state.gates.charges += 1;
        events.push({ type: 'gateCharge', charges: state.gates.charges });
      }
    } else {
      state.gates.rechargeTimer = 0;
    }
    return events;
  }

  function toggleGates(state) {
    if (state.phase !== 'playing' || state.gates.cooldown > 0) {
      return [];
    }
    if (state.gates.closed) {
      state.gates.closed = false;
      state.gates.closedTimer = 0;
      state.gates.cooldown = GATE_COOLDOWN * 0.7;
      return [{ type: 'gateOpen' }];
    }
    if (state.gates.charges <= 0) {
      return [{ type: 'gateEmpty' }];
    }
    state.gates.charges -= 1;
    state.gates.closed = true;
    state.gates.closedTimer = GATE_CLOSED_TIME;
    state.gates.cooldown = GATE_COOLDOWN;
    const events = [{
      type: 'gateClose',
      trapped: 0,
      charges: state.gates.charges
    }];
    const caught = state.cats.filter((cat) => state.gateSet.has(key(cat.col, cat.row)));
    caught.forEach((cat) => {
      state.cats = state.cats.filter((entry) => entry !== cat);
      state.score += TRAP_SCORE;
      state.respawns.push({ home: cat.home, timer: RESPAWN_TIME });
      events.push({ type: 'trap', col: cat.col, row: cat.row, points: TRAP_SCORE });
    });
    events[0].trapped = caught.length;
    if (caught.length > 0) {
      pushLog(state, 'mousetrap.gateTrap', { count: caught.length }, 'good');
    }
    return events;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    const events = [];
    state.time += step;
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    events.push(...updateGates(state, step));
    events.push(...movePlayer(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...moveCats(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateRespawns(state, step));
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
      cats: state.cats.map((cat) => ({ ...cat })),
      respawns: state.respawns.map((respawn) => ({ ...respawn })),
      maxCats: state.maxCats,
      cheeses: Array.from(state.cheeses),
      gates: {
        cells: state.gates.cells.map((cell) => ({ ...cell })),
        closed: state.gates.closed,
        closedTimer: state.gates.closedTimer,
        charges: state.gates.charges,
        rechargeTimer: state.gates.rechargeTimer,
        cooldown: state.gates.cooldown
      },
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.MousetrapCore = {
    COLS,
    LAYOUT,
    ROWS,
    CELL,
    BOARD_X,
    BOARD_Y,
    START,
    MAX_STAGE,
    START_LIVES,
    GATE_MAX,
    GATE_CLOSED_TIME,
    CHEESE_SCORE,
    TRAP_SCORE,
    cellCenter,
    isGate,
    create,
    start,
    setDirection,
    clearDirection,
    toggleGates,
    update,
    counts
  };
})();
