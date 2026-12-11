(function () {
  // Tutankham v0.1: strip the tomb, unlock the door, and escape chamber by chamber.
  const COLS = 15;
  const ROWS = 11;
  const CELL = 40;
  const BOARD_X = 60;
  const BOARD_Y = 110;
  const START = { col: 7, row: 9 };
  const DOOR = { col: 7, row: 1 };
  const EXIT = { col: 7, row: 0 };
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const MOVE_STEP = 0.1;
  const FIRE_COOLDOWN = 0.26;
  const KEY_SCORE = 50;
  const TREASURE_SCORE = 250;
  const ENEMY_SCORE = 100;
  const WIN_BONUS = 1500;
  const MAX_LOG = 30;
  const MAZE = [
    '#######E#######',
    '#......D......#',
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
  const KEY_CELLS = [{ col: 1, row: 1 }, { col: 13, row: 1 }, { col: 1, row: 5 }];
  const TREASURE_CELLS = [{ col: 13, row: 5 }, { col: 1, row: 9 }, { col: 13, row: 9 }];
  const SPAWNS = [{ col: 1, row: 7 }, { col: 13, row: 7 }, { col: 1, row: 3 }, { col: 13, row: 3 }];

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

  function isWall(state, col, row) {
    return state.walls.has(cellKey(col, row));
  }

  function isDoor(state, col, row) {
    return col === DOOR.col && row === DOOR.row;
  }

  function isOpen(state, col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
      return false;
    }
    if (isWall(state, col, row)) {
      return false;
    }
    if (isDoor(state, col, row) && !state.doorOpen) {
      return false;
    }
    return true;
  }

  function enemyAt(state, col, row, except) {
    return state.enemies.find((enemy) => (
      enemy !== except && enemy.col === col && enemy.row === row
    )) || null;
  }

  function resetPlayer(state) {
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.dirX = 0;
    state.player.dirY = -1;
    state.player.invulnerable = 2.2;
    state.player.moveTimer = 0;
    state.moveCol = 0;
    state.moveRow = 0;
  }

  function spawnEnemy(state) {
    const spawn = SPAWNS[Math.floor(state.rng() * SPAWNS.length)];
    state.enemySerial += 1;
    state.enemies.push({
      id: `enemy-${state.enemySerial}`,
      col: spawn.col,
      row: spawn.row,
      moveTimer: 0.3 + state.rng() * 0.3
    });
  }

  function startChamber(state, stage) {
    state.stage = stage;
    state.keys = new Set(KEY_CELLS.map((cell) => cellKey(cell.col, cell.row)));
    state.treasures = new Set(TREASURE_CELLS.map((cell) => cellKey(cell.col, cell.row)));
    state.doorOpen = false;
    state.enemies = [];
    state.enemySerial = 0;
    state.respawnTimer = 0;
    resetPlayer(state);
    for (let index = 0; index < 1 + stage; index += 1) {
      spawnEnemy(state);
    }
    pushLog(state, 'tutankham.chamberStart', { stage }, 'system');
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
      walls: makeWalls(),
      keys: new Set(KEY_CELLS.map((cell) => cellKey(cell.col, cell.row))),
      treasures: new Set(TREASURE_CELLS.map((cell) => cellKey(cell.col, cell.row))),
      doorOpen: false,
      player: {
        col: START.col,
        row: START.row,
        dirX: 0,
        dirY: -1,
        invulnerable: 0,
        moveTimer: 0
      },
      enemies: [],
      enemySerial: 0,
      respawnTimer: 0,
      moveCol: 0,
      moveRow: 0,
      firing: false,
      fireCooldown: 0,
      log: []
    };
    for (let index = 0; index < 2; index += 1) {
      spawnEnemy(state);
    }
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.stage = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.fireCooldown = 0;
    state.log = [];
    pushLog(state, 'tutankham.intro', {}, 'system');
    startChamber(state, 1);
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

  function setFiring(state, on) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.firing = Boolean(on);
    return true;
  }

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'tutankham.hit', { lives: state.lives }, 'bad');
    const events = [{
      type: 'hit',
      x: state.player.col,
      y: state.player.row,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'tutankham.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPlayer(state);
    state.enemies.forEach((enemy) => {
      const spawn = SPAWNS[Math.floor(state.rng() * SPAWNS.length)];
      enemy.col = spawn.col;
      enemy.row = spawn.row;
      enemy.moveTimer = 0.7;
    });
    return events;
  }

  function stageClear(state) {
    const bonus = 500 * state.stage;
    state.score += bonus;
    pushLog(state, 'tutankham.stageClear', { stage: state.stage, bonus }, 'good');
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
      pushLog(state, 'tutankham.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    startChamber(state, state.stage + 1);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function maybeOpenDoor(state, events) {
    if (!state.doorOpen && state.keys.size === 0 && state.treasures.size === 0) {
      state.doorOpen = true;
      pushLog(state, 'tutankham.doorOpen', {}, 'good');
      events.push({ type: 'doorOpen', col: DOOR.col, row: DOOR.row });
    }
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
      if (!isOpen(state, col, row)) {
        state.player.moveTimer = 0;
        break;
      }
      if (enemyAt(state, col, row)) {
        events.push(...loseLife(state, 'enemy'));
        break;
      }
      state.player.col = col;
      state.player.row = row;
      const key = cellKey(col, row);
      if (state.keys.has(key)) {
        state.keys.delete(key);
        state.score += KEY_SCORE;
        events.push({ type: 'key', col, row, points: KEY_SCORE });
      }
      if (state.treasures.has(key)) {
        state.treasures.delete(key);
        state.score += TREASURE_SCORE;
        events.push({ type: 'treasure', col, row, points: TREASURE_SCORE });
      }
      maybeOpenDoor(state, events);
      if (col === EXIT.col && row === EXIT.row && state.doorOpen) {
        events.push(...stageClear(state));
        return events;
      }
      guard += 1;
    }
    return events;
  }

  function firePlayer(state) {
    const dirX = state.player.dirX;
    const dirY = state.player.dirY;
    const path = [];
    let col = state.player.col + dirX;
    let row = state.player.row + dirY;
    while (isOpen(state, col, row)) {
      path.push({ col, row });
      col += dirX;
      row += dirY;
    }
    const events = [{
      type: 'fire',
      from: { col: state.player.col, row: state.player.row },
      dir: { dx: dirX, dy: dirY },
      path: path.slice()
    }];
    for (const cell of path) {
      const enemy = enemyAt(state, cell.col, cell.row);
      if (enemy) {
        events[0].hit = true;
        state.enemies = state.enemies.filter((entry) => entry !== enemy);
        state.score += ENEMY_SCORE;
        state.respawnTimer = 3.5;
        events.push({ type: 'enemyKill', col: cell.col, row: cell.row, points: ENEMY_SCORE });
        break;
      }
    }
    state.fireCooldown = FIRE_COOLDOWN;
    return events;
  }

  function bfsStep(state, enemy) {
    const queue = [{ col: enemy.col, row: enemy.row, first: null }];
    const seen = new Set([cellKey(enemy.col, enemy.row)]);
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

  function moveEnemies(state, step) {
    const events = [];
    const interval = Math.max(0.36, 0.58 - state.stage * 0.05);
    state.enemies.forEach((enemy) => {
      if (state.phase !== 'playing') {
        return;
      }
      enemy.moveTimer -= step;
      if (enemy.moveTimer > 0) {
        return;
      }
      enemy.moveTimer = interval;
      const next = bfsStep(state, enemy);
      if (!next || enemyAt(state, next.col, next.row, enemy)) {
        return;
      }
      enemy.col = next.col;
      enemy.row = next.row;
      if (enemy.col === state.player.col && enemy.row === state.player.row && state.player.invulnerable <= 0) {
        events.push(...loseLife(state, 'enemy'));
      }
    });
    return events;
  }

  function checkContact(state) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    const touch = state.enemies.some((enemy) => (
      enemy.col === state.player.col && enemy.row === state.player.row
    ));
    return touch ? loseLife(state, 'enemy') : [];
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    state.time += step;
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    state.fireCooldown = Math.max(0, state.fireCooldown - step);
    state.respawnTimer = Math.max(0, state.respawnTimer - step);
    const events = [];
    events.push(...movePlayer(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.firing && state.fireCooldown <= 0) {
      events.push(...firePlayer(state));
    }
    events.push(...moveEnemies(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...checkContact(state));
    if (state.phase !== 'playing') {
      return events;
    }
    const maxEnemies = 1 + state.stage;
    if (state.enemies.length < maxEnemies && state.respawnTimer <= 0) {
      spawnEnemy(state);
      events.push({ type: 'spawn' });
    }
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
      walls: Array.from(state.walls).map(cellFromKey),
      keys: Array.from(state.keys).map(cellFromKey),
      treasures: Array.from(state.treasures).map(cellFromKey),
      doorOpen: state.doorOpen,
      exit: { ...EXIT },
      door: { ...DOOR },
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.TutankhamCore = {
    COLS,
    ROWS,
    CELL,
    BOARD_X,
    BOARD_Y,
    START,
    DOOR,
    EXIT,
    MAX_STAGE,
    START_LIVES,
    KEY_SCORE,
    TREASURE_SCORE,
    ENEMY_SCORE,
    WIN_BONUS,
    cellCenter: (col, row) => ({
      x: BOARD_X + col * CELL + CELL / 2,
      y: BOARD_Y + row * CELL + CELL / 2
    }),
    create,
    start,
    setDirection,
    clearDirection,
    setFiring,
    update,
    counts
  };
})();
