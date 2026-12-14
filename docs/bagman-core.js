(function () {
  // Bagman v0.1: haul money bags up the mine ladders while guards give chase.
  const COLS = 15;
  const ROWS = 11;
  const CELL = 40;
  const BOARD_X = 60;
  const BOARD_Y = 84;
  const BOARD_W = COLS * CELL;
  const BOARD_H = ROWS * CELL;
  const START = { col: 7, row: 10 };
  const EXIT = { col: 7, row: 2 };
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const PLAYER_STEP = 0.14;
  const CARRY_STEP = 0.19;
  const GUARD_BASE_STEP = 0.46;
  const GUARD_STAGE_STEP = 0.035;
  const BAG_SCORE = 250;
  const STAGE_BONUS = 400;
  const WIN_BONUS = 1800;
  const RESET_INVULNERABLE = 2.2;
  const MAX_LOG = 30;

  const PLATFORM_ROWS = [2, 4, 6, 8, 10];
  const LADDERS = [
    { col: 3, top: 2, bottom: 4 }, { col: 11, top: 2, bottom: 4 },
    { col: 7, top: 4, bottom: 6 },
    { col: 2, top: 6, bottom: 8 }, { col: 12, top: 6, bottom: 8 },
    { col: 5, top: 8, bottom: 10 }, { col: 10, top: 8, bottom: 10 }
  ];

  const LAYOUT = Array.from({ length: ROWS }, () => Array(COLS).fill(' '));
  PLATFORM_ROWS.forEach((row) => {
    for (let col = 1; col < COLS - 1; col += 1) {
      LAYOUT[row][col] = '=';
    }
  });
  LADDERS.forEach((ladder) => {
    for (let row = ladder.top; row <= ladder.bottom; row += 1) {
      LAYOUT[row][ladder.col] = 'H';
    }
  });

  const BAGS = [
    [
      { col: 2, row: 10 }, { col: 12, row: 10 },
      { col: 3, row: 8 }, { col: 11, row: 8 }, { col: 4, row: 6 }
    ],
    [
      { col: 3, row: 10 }, { col: 11, row: 10 },
      { col: 6, row: 8 }, { col: 9, row: 8 },
      { col: 4, row: 6 }, { col: 10, row: 4 }
    ],
    [
      { col: 2, row: 10 }, { col: 12, row: 10 },
      { col: 3, row: 8 }, { col: 11, row: 8 },
      { col: 4, row: 6 }, { col: 9, row: 4 }
    ]
  ];

  const GUARD_SPAWNS = [
    { col: 6, row: 2 }, { col: 8, row: 2 }, { col: 3, row: 4 }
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

  function cellType(col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
      return ' ';
    }
    return LAYOUT[row][col];
  }

  function standable(col, row) {
    const cell = cellType(col, row);
    return cell === '=' || cell === 'H';
  }

  function isLadderCell(col, row) {
    return cellType(col, row) === 'H';
  }

  function cellCenter(col, row) {
    return {
      x: BOARD_X + col * CELL + CELL / 2,
      y: BOARD_Y + row * CELL + CELL / 2
    };
  }

  function canMove(col, row, nextCol, nextRow) {
    if (nextRow === row) {
      return Math.abs(nextCol - col) === 1 && standable(nextCol, nextRow);
    }
    if (nextCol === col) {
      return Math.abs(nextRow - row) === 1
        && isLadderCell(col, row) && isLadderCell(nextCol, nextRow);
    }
    return false;
  }

  function neighbors(col, row) {
    const list = [
      { col: col - 1, row },
      { col: col + 1, row },
      { col, row: row - 1 },
      { col, row: row + 1 }
    ];
    return list.filter((cell) => canMove(col, row, cell.col, cell.row));
  }

  function resetPlayer(state) {
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.dirX = 0;
    state.player.dirY = 0;
    state.player.moveTimer = 0;
    state.player.invulnerable = RESET_INVULNERABLE;
  }

  function setupStage(state, stage) {
    state.stage = stage;
    state.bags = BAGS[stage - 1].map((bag, index) => ({
      id: `bag-${stage}-${index}`, col: bag.col, row: bag.row
    }));
    state.bagsTotal = state.bags.length;
    state.delivered = 0;
    state.carrying = null;
    state.enemies = [];
    const count = stage === 1 ? 2 : 3;
    for (let index = 0; index < count; index += 1) {
      const spawn = GUARD_SPAWNS[index];
      state.enemies.push({
        id: `guard-${stage}-${index}`,
        homeCol: spawn.col,
        homeRow: spawn.row,
        col: spawn.col,
        row: spawn.row,
        moveTimer: 0.6 + index * 0.18
      });
    }
    resetPlayer(state);
    state.player.invulnerable = 1.8;
    pushLog(state, 'bagman.stageStart', { stage }, 'system');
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
      player: {
        col: START.col,
        row: START.row,
        dirX: 0,
        dirY: 0,
        moveTimer: 0,
        invulnerable: 0
      },
      bags: [],
      bagsTotal: 0,
      delivered: 0,
      carrying: null,
      enemies: [],
      log: []
    };
    setupStage(state, 1);
    state.phase = 'ready';
    state.player.invulnerable = 0;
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
    state.log = [];
    pushLog(state, 'bagman.intro', {}, 'system');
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
    state.player.dirY = dy ? Math.sign(dy) : 0;
    if (dx) {
      state.player.dirY = 0;
    }
    return true;
  }

  function clearDirection(state) {
    state.player.dirX = 0;
    state.player.dirY = 0;
  }

  function dropCarried(state, col, row) {
    if (!state.carrying) {
      return [];
    }
    const id = state.carrying;
    state.carrying = null;
    if (col === EXIT.col && row === EXIT.row) {
      return [];
    }
    state.bags.push({ id, col, row });
    return [{ type: 'drop', col, row }];
  }

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    const carried = state.carrying;
    pushLog(state, 'bagman.hit', { lives: state.lives }, 'bad');
    const center = cellCenter(state.player.col, state.player.row);
    const events = [{
      type: 'hit', x: center.x, y: center.y, lives: state.lives, source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'bagman.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    const dropEvents = dropCarried(state, state.player.col, state.player.row);
    events.push(...dropEvents);
    if (carried && dropEvents.length) {
      pushLog(state, 'bagman.drop', {}, 'bad');
    }
    resetPlayer(state);
    state.enemies.forEach((enemy) => {
      enemy.col = enemy.homeCol;
      enemy.row = enemy.homeRow;
      enemy.moveTimer = 0.9;
    });
    return events;
  }

  function finishStage(state) {
    const bonus = STAGE_BONUS * state.stage;
    state.score += bonus;
    pushLog(state, 'bagman.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{
      type: 'stageClear', stage: state.stage, bonus,
      nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null
    }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 250;
      state.score += winBonus;
      pushLog(state, 'bagman.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    setupStage(state, state.stage + 1);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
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
    if (!canMove(state.player.col, state.player.row, nextCol, nextRow)) {
      state.player.moveTimer = 0;
      return events;
    }
    state.player.col = nextCol;
    state.player.row = nextRow;
    state.player.moveTimer = state.carrying ? CARRY_STEP : PLAYER_STEP;
    if (!state.carrying) {
      const index = state.bags.findIndex((bag) => bag.col === nextCol && bag.row === nextRow);
      if (index !== -1) {
        const bag = state.bags[index];
        state.bags.splice(index, 1);
        state.carrying = bag.id;
        const center = cellCenter(nextCol, nextRow);
        pushLog(state, 'bagman.pickup', {}, 'good');
        events.push({ type: 'pickup', x: center.x, y: center.y });
      }
    }
    if (state.carrying && nextCol === EXIT.col && nextRow === EXIT.row) {
      state.carrying = null;
      state.delivered += 1;
      state.score += BAG_SCORE;
      pushLog(state, 'bagman.deliver', { delivered: state.delivered, total: state.bagsTotal }, 'good');
      const center = cellCenter(EXIT.col, EXIT.row);
      events.push({
        type: 'deliver', x: center.x, y: center.y, points: BAG_SCORE,
        delivered: state.delivered, total: state.bagsTotal
      });
      if (state.delivered >= state.bagsTotal) {
        events.push(...finishStage(state));
        return events;
      }
    }
    const caught = state.enemies.some((enemy) => enemy.col === nextCol && enemy.row === nextRow);
    if (caught) {
      events.push(...loseLife(state, 'guard'));
    }
    return events;
  }

  function nextGuardStep(state, enemy) {
    if (enemy.col === state.player.col && enemy.row === state.player.row) {
      return null;
    }
    const targetKey = key(state.player.col, state.player.row);
    const startKey = key(enemy.col, enemy.row);
    const queue = [{ col: enemy.col, row: enemy.row }];
    const visited = new Set([startKey]);
    const parent = new Map();
    let found = false;
    while (queue.length && !found) {
      const current = queue.shift();
      for (const next of neighbors(current.col, current.row)) {
        const cellKey = key(next.col, next.row);
        if (visited.has(cellKey)) {
          continue;
        }
        visited.add(cellKey);
        parent.set(cellKey, current);
        if (cellKey === targetKey) {
          found = true;
          break;
        }
        queue.push(next);
      }
    }
    if (!found) {
      return null;
    }
    let node = { col: state.player.col, row: state.player.row };
    while (parent.has(key(node.col, node.row))) {
      const previous = parent.get(key(node.col, node.row));
      if (previous.col === enemy.col && previous.row === enemy.row) {
        return node;
      }
      node = previous;
    }
    return null;
  }

  function moveEnemies(state, step) {
    const events = [];
    const pace = Math.max(0.3, GUARD_BASE_STEP - (state.stage - 1) * GUARD_STAGE_STEP);
    for (const enemy of state.enemies) {
      if (state.phase !== 'playing') {
        break;
      }
      enemy.moveTimer -= step;
      if (enemy.moveTimer > 0) {
        continue;
      }
      enemy.moveTimer = pace;
      const next = nextGuardStep(state, enemy);
      if (!next) {
        continue;
      }
      if (next.col === state.player.col && next.row === state.player.row) {
        events.push(...loseLife(state, 'guard'));
        return events;
      }
      enemy.col = next.col;
      enemy.row = next.row;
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
    events.push(...movePlayer(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...moveEnemies(state, step));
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
      carrying: state.carrying,
      bags: state.bags.map((bag) => ({ ...bag })),
      bagsTotal: state.bagsTotal,
      delivered: state.delivered,
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      exit: { ...EXIT },
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.BagmanCore = {
    COLS,
    ROWS,
    CELL,
    BOARD_X,
    BOARD_Y,
    BOARD_W,
    BOARD_H,
    START,
    EXIT,
    MAX_STAGE,
    START_LIVES,
    PLATFORM_ROWS,
    LADDERS,
    LAYOUT,
    cellType,
    isLadder: isLadderCell,
    standable,
    cellCenter,
    create,
    start,
    setDirection,
    clearDirection,
    update,
    counts
  };
})();
