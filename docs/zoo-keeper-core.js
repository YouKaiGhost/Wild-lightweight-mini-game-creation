(function () {
  // Zoo Keeper v0.1: collect a train of animals and lead them back to the gate.
  const COLS = 17;
  const ROWS = 13;
  const CELL = 36;
  const BOARD_X = 54;
  const BOARD_Y = 80;
  const BOARD_W = COLS * CELL;
  const BOARD_H = ROWS * CELL;
  const START = { col: 8, row: 10 };
  const EXIT = { col: 8, row: 11 };
  const RIVAL_START = { col: 8, row: 1 };
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const BASE_STEP = 0.12;
  const CHAIN_STEP = 0.012;
  const MAX_STEP = 0.2;
  const RESCUE_SCORE = 50;
  const DELIVER_SCORE = 200;
  const STAGE_BONUS = 400;
  const WIN_BONUS = 1800;
  const RIVAL_BASE_STEP = 0.46;
  const RIVAL_STAGE_STEP = 0.03;
  const LION_STEP = 0.55;
  const RESET_INVULNERABLE = 2.2;
  const MAX_LOG = 30;

  const LAYOUT = [
    '#################',
    '#...............#',
    '#.###.#####.###.#',
    '#...............#',
    '#.###.#####.###.#',
    '#...............#',
    '#.###.#####.###.#',
    '#...............#',
    '#...............#',
    '#.###.#####.###.#',
    '#...............#',
    '########G########',
    '#################'
  ];

  const ANIMALS = [
    { id: 'a1', col: 2, row: 1, kind: 0 },
    { id: 'a2', col: 14, row: 1, kind: 1 },
    { id: 'a3', col: 2, row: 3, kind: 2 },
    { id: 'a4', col: 14, row: 3, kind: 3 },
    { id: 'a5', col: 2, row: 7, kind: 4 },
    { id: 'a6', col: 14, row: 7, kind: 5 }
  ];

  const LIONS = [
    { col: 8, row: 5 },
    { col: 2, row: 5 },
    { col: 14, row: 5 }
  ];

  const DIRS = [
    { dx: 0, dy: -1 }, { dx: -1, dy: 0 }, { dx: 1, dy: 0 }, { dx: 0, dy: 1 }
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

  function passable(col, row) {
    const cell = cellAt(col, row);
    return cell === '.' || cell === 'G';
  }

  function cellCenter(col, row) {
    return {
      x: BOARD_X + col * CELL + CELL / 2,
      y: BOARD_Y + row * CELL + CELL / 2
    };
  }

  function resetPlayer(state) {
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.dirX = 0;
    state.player.dirY = 0;
    state.player.moveTimer = 0;
    state.player.invulnerable = RESET_INVULNERABLE;
    state.trail = [];
  }

  function setupStage(state, stage) {
    state.stage = stage;
    state.animals = ANIMALS.map((animal) => ({ ...animal, homeCol: animal.col, homeRow: animal.row, rescued: false, delivered: false }));
    state.chain = [];
    state.trail = [];
    state.delivered = 0;
    state.enemies = [];
    state.enemies.push({ id: `rival-${stage}`, type: 'rival', homeCol: RIVAL_START.col, homeRow: RIVAL_START.row, col: RIVAL_START.col, row: RIVAL_START.row, moveTimer: 0.6 });
    const lionCount = stage === 1 ? 1 : stage === 2 ? 2 : 2;
    for (let index = 0; index < lionCount; index += 1) {
      const spawn = LIONS[index];
      state.enemies.push({ id: `lion-${stage}-${index}`, type: 'lion', homeCol: spawn.col, homeRow: spawn.row, col: spawn.col, row: spawn.row, moveTimer: 0.8 + index * 0.2 });
    }
    resetPlayer(state);
    state.player.invulnerable = 1.8;
    pushLog(state, 'zoo.stageStart', { stage }, 'system');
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
      animals: [],
      chain: [],
      trail: [],
      delivered: 0,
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
    pushLog(state, 'zoo.intro', {}, 'system');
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

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'zoo.hit', { lives: state.lives }, 'bad');
    const center = cellCenter(state.player.col, state.player.row);
    const events = [{
      type: 'hit', x: center.x, y: center.y, lives: state.lives, source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'zoo.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    const hadChain = state.chain.length > 0;
    state.chain.forEach((id) => {
      const animal = state.animals.find((entry) => entry.id === id);
      if (animal) {
        animal.rescued = false;
        animal.col = animal.homeCol;
        animal.row = animal.homeRow;
      }
    });
    state.chain = [];
    resetPlayer(state);
    state.enemies.forEach((enemy) => {
      enemy.col = enemy.homeCol;
      enemy.row = enemy.homeRow;
      enemy.moveTimer = 0.9;
    });
    if (hadChain) {
      pushLog(state, 'zoo.scatter', {}, 'bad');
    }
    return events;
  }

  function finishStage(state) {
    const bonus = STAGE_BONUS * state.stage;
    state.score += bonus;
    pushLog(state, 'zoo.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{
      type: 'stageClear', stage: state.stage, bonus,
      nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null
    }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 250;
      state.score += winBonus;
      pushLog(state, 'zoo.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    setupStage(state, state.stage + 1);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function deliver(state) {
    if (state.chain.length === 0) {
      return [];
    }
    const count = state.chain.length;
    state.chain.forEach((id) => {
      const animal = state.animals.find((entry) => entry.id === id);
      if (animal) {
        animal.delivered = true;
        animal.rescued = false;
      }
    });
    state.delivered += count;
    state.score += DELIVER_SCORE * count;
    state.chain = [];
    state.trail = [];
    pushLog(state, 'zoo.deliver', { count }, 'good');
    const events = [{ type: 'deliver', count, delivered: state.delivered, points: DELIVER_SCORE * count }];
    if (state.delivered >= ANIMALS.length) {
      events.push(...finishStage(state));
    }
    return events;
  }

  function movePlayer(state, step) {
    const events = [];
    if (!state.player.dirX && !state.player.dirY) {
      state.player.moveTimer = 0;
      return events;
    }
    const pace = Math.min(MAX_STEP, BASE_STEP + state.chain.length * CHAIN_STEP);
    state.player.moveTimer -= step;
    if (state.player.moveTimer > 0) {
      return events;
    }
    const nextCol = state.player.col + state.player.dirX;
    const nextRow = state.player.row + state.player.dirY;
    if (!passable(nextCol, nextRow)) {
      state.player.moveTimer = 0;
      return events;
    }
    const old = { col: state.player.col, row: state.player.row };
    state.player.col = nextCol;
    state.player.row = nextRow;
    state.player.moveTimer = pace;
    state.trail.unshift(old);
    if (state.trail.length > 12) {
      state.trail.length = 12;
    }
    state.chain.forEach((id, index) => {
      const animal = state.animals.find((entry) => entry.id === id);
      const target = state.trail[index];
      if (animal && target) {
        animal.col = target.col;
        animal.row = target.row;
      }
    });
    const found = state.animals.find((animal) => (
      !animal.rescued && !animal.delivered
      && animal.col === nextCol && animal.row === nextRow
    ));
    if (found) {
      found.rescued = true;
      state.chain.push(found.id);
      state.score += RESCUE_SCORE;
      const center = cellCenter(found.col, found.row);
      events.push({ type: 'rescue', x: center.x, y: center.y, points: RESCUE_SCORE, animal: found.kind });
    }
    if (nextCol === EXIT.col && nextRow === EXIT.row) {
      events.push(...deliver(state));
      if (state.phase !== 'playing') {
        return events;
      }
    }
    const caught = state.enemies.some((enemy) => enemy.col === nextCol && enemy.row === nextRow);
    if (caught) {
      events.push(...loseLife(state, 'enemy'));
    }
    return events;
  }

  function nextEnemyStep(state, enemy) {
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
      for (const dir of DIRS) {
        const col = current.col + dir.dx;
        const row = current.row + dir.dy;
        const cellKey = key(col, row);
        if (visited.has(cellKey) || !passable(col, row)) {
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
      if (previous.col === enemy.col && previous.row === enemy.row) {
        return node;
      }
      node = previous;
    }
    return null;
  }

  function moveEnemies(state, step) {
    const events = [];
    const rivalPace = Math.max(0.3, RIVAL_BASE_STEP - (state.stage - 1) * RIVAL_STAGE_STEP);
    for (const enemy of state.enemies) {
      if (state.phase !== 'playing') {
        break;
      }
      enemy.moveTimer -= step;
      if (enemy.moveTimer > 0) {
        continue;
      }
      enemy.moveTimer = enemy.type === 'rival' ? rivalPace : LION_STEP;
      const next = nextEnemyStep(state, enemy);
      if (!next) {
        continue;
      }
      if (next.col === state.player.col && next.row === state.player.row) {
        events.push(...loseLife(state, enemy.type));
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
      chain: state.chain.slice(),
      chainSize: state.chain.length,
      delivered: state.delivered,
      totalAnimals: ANIMALS.length,
      animals: state.animals.map((animal) => ({ ...animal })),
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      exit: { ...EXIT },
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.ZooKeeperCore = {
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
    LAYOUT,
    ANIMALS,
    LIONS,
    cellAt,
    cellCenter,
    create,
    start,
    setDirection,
    clearDirection,
    update,
    counts
  };
})();
