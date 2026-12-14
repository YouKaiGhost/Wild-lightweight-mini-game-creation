(function () {
  // Pepper II v0.1: two stacked mazes, shaft holes, peppers, and wall-spawned swarms.
  const COLS = 15;
  const ROWS = 13;
  const CELL = 36;
  const BOARD_X = 90;
  const BOARD_Y = 80;
  const BOARD_W = COLS * CELL;
  const BOARD_H = ROWS * CELL;
  const START = { col: 7, row: 3 };
  const EXIT = { col: 7, row: 1 };
  const HOLES = [3, 6, 9];
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const PLAYER_STEP = 0.12;
  const FIRE_COOLDOWN = 0.18;
  const BULLET_SPEED = 560;
  const BULLET_LIFE = 0.8;
  const PEPPER_SCORE = 100;
  const ENEMY_SCORE = 150;
  const STAGE_BONUS = 400;
  const WIN_BONUS = 1800;
  const ENEMY_BASE_STEP = 0.46;
  const ENEMY_STAGE_STEP = 0.03;
  const SPAWN_BASE = 2.2;
  const RESET_INVULNERABLE = 2.2;
  const MAX_LOG = 30;

  const LAYOUT = [
    '###############',
    '#.............#',
    '#.###.###.###.#',
    '#.............#',
    '#.###.###.###.#',
    '#..H..H..H....#',
    '###############',
    '#..H..H..H....#',
    '#.###.###.###.#',
    '#.............#',
    '#.###.###.###.#',
    '#.............#',
    '###############'
  ];

  const PEPPERS = [
    { col: 1, row: 1 }, { col: 13, row: 1 }, { col: 7, row: 3 },
    { col: 1, row: 11 }, { col: 13, row: 11 }, { col: 7, row: 9 }
  ];

  const HATCHES = [
    { col: 1, row: 5, level: 'upper' },
    { col: 13, row: 5, level: 'upper' },
    { col: 1, row: 7, level: 'lower' },
    { col: 13, row: 7, level: 'lower' }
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

  function isHole(col, row) {
    return cellAt(col, row) === 'H';
  }

  function levelRows(level) {
    return level === 'upper' ? [1, 5] : [7, 11];
  }

  function inLevel(row, level) {
    const range = levelRows(level);
    return row >= range[0] && row <= range[1];
  }

  function passable(col, row, level) {
    if (!inLevel(row, level)) {
      return false;
    }
    return cellAt(col, row) !== '#';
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
    state.player.facingX = 0;
    state.player.facingY = -1;
    state.player.moveTimer = 0;
    state.player.level = 'upper';
    state.player.invulnerable = RESET_INVULNERABLE;
  }

  function spawnEnemy(state) {
    const occupied = new Set(state.enemies.map((enemy) => `${enemy.level}:${enemy.col},${enemy.row}`));
    const candidates = HATCHES.filter((hatch) => (
      !occupied.has(`${hatch.level}:${hatch.col},${hatch.row}`)
      && !(state.player.level === hatch.level
        && state.player.col === hatch.col
        && state.player.row === hatch.row)
    ));
    const pool = candidates.length ? candidates : HATCHES;
    const hatch = pool[Math.floor(state.rng() * pool.length)];
    state.enemySerial += 1;
    state.enemies.push({
      id: `swarm-${state.enemySerial}`,
      col: hatch.col,
      row: hatch.row,
      level: hatch.level,
      moveTimer: 0.7 + state.rng() * 0.4,
      grace: 0.5
    });
  }

  function setupStage(state, stage) {
    state.stage = stage;
    state.peppers = new Set(PEPPERS.map((pepper) => `${pepper.col},${pepper.row}`));
    state.exitOpen = false;
    state.enemies = [];
    state.bullets = [];
    state.firing = false;
    state.fireCooldown = 0;
    state.enemySerial = 0;
    state.spawnTimer = 1.5;
    resetPlayer(state);
    state.player.invulnerable = 1.8;
    for (let index = 0; index < Math.min(2, 1 + stage); index += 1) {
      spawnEnemy(state);
    }
    pushLog(state, 'pepper.stageStart', { stage }, 'system');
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
        facingX: 0,
        facingY: -1,
        moveTimer: 0,
        level: 'upper',
        invulnerable: 0
      },
      peppers: new Set(),
      exitOpen: false,
      enemies: [],
      bullets: [],
      enemySerial: 0,
      spawnTimer: 0,
      fireCooldown: 0,
      firing: false,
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
    state.enemySerial = 0;
    state.log = [];
    pushLog(state, 'pepper.intro', {}, 'system');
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
    if (dx) {
      state.player.dirX = Math.sign(dx);
      state.player.dirY = 0;
      state.player.facingX = Math.sign(dx);
      state.player.facingY = 0;
    } else {
      state.player.dirX = 0;
      state.player.dirY = Math.sign(dy);
      state.player.facingX = 0;
      state.player.facingY = Math.sign(dy);
    }
    return true;
  }

  function clearDirection(state) {
    state.player.dirX = 0;
    state.player.dirY = 0;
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
    pushLog(state, 'pepper.hit', { lives: state.lives }, 'bad');
    const center = cellCenter(state.player.col, state.player.row);
    const events = [{
      type: 'hit', x: center.x, y: center.y, lives: state.lives, source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'pepper.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPlayer(state);
    state.bullets = [];
    state.firing = false;
    state.fireCooldown = 0;
    return events;
  }

  function finishStage(state) {
    const bonus = STAGE_BONUS * state.stage;
    state.score += bonus;
    pushLog(state, 'pepper.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{
      type: 'stageClear', stage: state.stage, bonus,
      nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null
    }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 250;
      state.score += winBonus;
      pushLog(state, 'pepper.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    setupStage(state, state.stage + 1);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function takePepper(state) {
    const pepperKey = key(state.player.col, state.player.row);
    if (!state.peppers.has(pepperKey)) {
      return [];
    }
    state.peppers.delete(pepperKey);
    state.score += PEPPER_SCORE;
    const events = [{
      type: 'pepper', col: state.player.col, row: state.player.row,
      points: PEPPER_SCORE, left: state.peppers.size, level: state.player.level
    }];
    if (state.peppers.size === 0 && !state.exitOpen) {
      state.exitOpen = true;
      pushLog(state, 'pepper.exitOpen', {}, 'good');
      events.push({ type: 'exitOpen', col: EXIT.col, row: EXIT.row });
    }
    return events;
  }

  function firePlayer(state) {
    let dx = state.player.facingX;
    let dy = state.player.facingY;
    if (!dx && !dy) {
      dx = 0;
      dy = -1;
    }
    const center = cellCenter(state.player.col, state.player.row);
    state.bullets.push({
      x: center.x + dx * 17,
      y: center.y + dy * 17,
      vx: dx * BULLET_SPEED,
      vy: dy * BULLET_SPEED,
      life: BULLET_LIFE,
      level: state.player.level
    });
    state.fireCooldown = FIRE_COOLDOWN;
    return [{ type: 'fire', x: center.x, y: center.y, dirX: dx, dirY: dy }];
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
    if (state.player.dirY) {
      const onHole = isHole(state.player.col, state.player.row);
      if (onHole && state.player.dirY > 0 && state.player.level === 'upper') {
        state.player.level = 'lower';
        state.player.row = 7;
        state.player.moveTimer = PLAYER_STEP;
        events.push({ type: 'shaft', direction: 'down', col: state.player.col, row: 7 });
        return events;
      }
      if (onHole && state.player.dirY < 0 && state.player.level === 'lower') {
        state.player.level = 'upper';
        state.player.row = 5;
        state.player.moveTimer = PLAYER_STEP;
        events.push({ type: 'shaft', direction: 'up', col: state.player.col, row: 5 });
        return events;
      }
    }
    if (!passable(nextCol, nextRow, state.player.level)) {
      state.player.moveTimer = 0;
      return events;
    }
    state.player.col = nextCol;
    state.player.row = nextRow;
    state.player.moveTimer = PLAYER_STEP;
    if (state.player.dirX) {
      state.player.facingX = Math.sign(state.player.dirX);
      state.player.facingY = 0;
    } else {
      state.player.facingX = 0;
      state.player.facingY = Math.sign(state.player.dirY);
    }
    events.push(...takePepper(state));
    if (state.exitOpen && state.player.level === 'upper'
      && state.player.col === EXIT.col && state.player.row === EXIT.row) {
      events.push(...finishStage(state));
      return events;
    }
    const caught = state.enemies.some((enemy) => (
      enemy.level === state.player.level
      && enemy.col === state.player.col
      && enemy.row === state.player.row
    ));
    if (caught) {
      events.push(...loseLife(state, 'swarm'));
    }
    return events;
  }

  function nextEnemyStep(state, enemy) {
    if (state.player.level !== enemy.level) {
      return null;
    }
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
        if (visited.has(cellKey) || !passable(col, row, enemy.level)) {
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
    const pace = Math.max(0.3, ENEMY_BASE_STEP - (state.stage - 1) * ENEMY_STAGE_STEP);
    for (const enemy of state.enemies) {
      if (state.phase !== 'playing') {
        break;
      }
      enemy.grace = Math.max(0, enemy.grace - step);
      if (enemy.grace > 0) {
        continue;
      }
      enemy.moveTimer -= step;
      if (enemy.moveTimer > 0) {
        continue;
      }
      enemy.moveTimer = pace;
      const next = nextEnemyStep(state, enemy);
      if (!next) {
        continue;
      }
      if (next.col === state.player.col && next.row === state.player.row) {
        events.push(...loseLife(state, 'swarm'));
        return events;
      }
      enemy.col = next.col;
      enemy.row = next.row;
    }
    return events;
  }

  function updateBullets(state, step) {
    const events = [];
    const alive = [];
    for (const bullet of state.bullets) {
      if (state.phase !== 'playing') {
        break;
      }
      bullet.x += bullet.vx * step;
      bullet.y += bullet.vy * step;
      bullet.life -= step;
      if (bullet.life <= 0) {
        continue;
      }
      const col = Math.floor((bullet.x - BOARD_X) / CELL);
      const row = Math.floor((bullet.y - BOARD_Y) / CELL);
      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
        continue;
      }
      if (cellAt(col, row) === '#') {
        continue;
      }
      let hit = null;
      for (const enemy of state.enemies) {
        if (enemy.level !== bullet.level) {
          continue;
        }
        const center = cellCenter(enemy.col, enemy.row);
        if (Math.hypot(bullet.x - center.x, bullet.y - center.y) < 16) {
          hit = enemy;
          break;
        }
      }
      if (hit) {
        state.enemies = state.enemies.filter((enemy) => enemy !== hit);
        state.score += ENEMY_SCORE;
        const center = cellCenter(hit.col, hit.row);
        events.push({ type: 'enemyKill', x: center.x, y: center.y, points: ENEMY_SCORE, level: hit.level });
        continue;
      }
      alive.push(bullet);
    }
    state.bullets = alive;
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
    state.fireCooldown = Math.max(0, state.fireCooldown - step);
    events.push(...movePlayer(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.firing && state.fireCooldown <= 0) {
      events.push(...firePlayer(state));
    }
    events.push(...updateBullets(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...moveEnemies(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    state.spawnTimer -= step;
    const maxEnemies = 2 + state.stage;
    if (state.spawnTimer <= 0 && state.enemies.length < maxEnemies) {
      spawnEnemy(state);
      state.spawnTimer = SPAWN_BASE - state.stage * 0.15;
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
      level: state.player.level,
      peppers: Array.from(state.peppers),
      exitOpen: state.exitOpen,
      exit: { ...EXIT },
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      bullets: state.bullets.map((bullet) => ({ ...bullet })),
      firing: state.firing,
      fireCooldown: state.fireCooldown,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.PepperCore = {
    COLS,
    ROWS,
    CELL,
    BOARD_X,
    BOARD_Y,
    BOARD_W,
    BOARD_H,
    START,
    EXIT,
    HOLES,
    MAX_STAGE,
    START_LIVES,
    FIRE_COOLDOWN,
    LAYOUT,
    HATCHES,
    cellAt,
    isHole,
    cellCenter,
    create,
    start,
    setDirection,
    clearDirection,
    setFiring,
    update,
    counts
  };
})();
