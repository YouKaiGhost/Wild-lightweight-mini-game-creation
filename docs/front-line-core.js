(function () {
  // Front Line v0.1: assault a fortress with a rifle, grenades, and a borrowed tank.
  const COLS = 17;
  const ROWS = 13;
  const CELL = 36;
  const BOARD_X = 54;
  const BOARD_Y = 80;
  const BOARD_W = COLS * CELL;
  const BOARD_H = ROWS * CELL;
  const START = { col: 8, row: 11 };
  const EXIT = { col: 8, row: 1 };
  const TANK = { col: 7, row: 10 };
  const BUNKER = [{ col: 7, row: 2 }, { col: 8, row: 2 }, { col: 9, row: 2 }];
  const HATCHES = [
    { col: 2, row: 3 }, { col: 14, row: 3 },
    { col: 2, row: 9 }, { col: 14, row: 9 }
  ];
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const PLAYER_STEP = 0.12;
  const TANK_STEP = 0.2;
  const FIRE_COOLDOWN = 0.16;
  const TANK_FIRE_COOLDOWN = 0.3;
  const BULLET_SPEED = 540;
  const TANK_SHELL_SPEED = 480;
  const ENEMY_BULLET_SPEED = 240;
  const BULLET_LIFE = 0.9;
  const GRENADE_TIME = 0.7;
  const GRENADE_COOLDOWN = 0.55;
  const GRENADE_RADIUS = 1.25;
  const START_GRENADES = 4;
  const TANK_TIME = 7;
  const TANK_ARMOR = 2;
  const SOLDIER_SCORE = 100;
  const BUNKER_SCORE = 200;
  const STAGE_BONUS = 500;
  const WIN_BONUS = 2000;
  const ENEMY_BASE_STEP = 0.5;
  const ENEMY_STAGE_STEP = 0.04;
  const ENEMY_BULLET_SPEED_BASE = 230;
  const RESET_INVULNERABLE = 2.2;
  const MAX_LOG = 30;

  const LAYOUT = [
    '#################',
    '########.########',
    '#######BBB#######',
    '#...............#',
    '#..SS.....SS....#',
    '#...............#',
    '#....SS.SS......#',
    '#...............#',
    '#..SS.....SS....#',
    '#...............#',
    '#......T........#',
    '#...............#',
    '#################'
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

  function baseCell(col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
      return '#';
    }
    return LAYOUT[row][col];
  }

  function tile(state, col, row) {
    const cell = baseCell(col, row);
    if (cell === 'B' && state.brokenBunker.has(key(col, row))) {
      return '.';
    }
    if (cell === 'S' && state.brokenSand.has(key(col, row))) {
      return '.';
    }
    return cell;
  }

  function passable(state, col, row) {
    const cell = tile(state, col, row);
    return cell === '.' || cell === 'D' || cell === 'T';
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
    state.player.invulnerable = RESET_INVULNERABLE;
    state.tank = false;
    state.tankTimer = 0;
    state.tankArmor = 0;
  }

  function spawnEnemy(state) {
    const occupied = new Set(state.enemies.map((enemy) => key(enemy.col, enemy.row)));
    const candidates = HATCHES.filter((hatch) => (
      !occupied.has(key(hatch.col, hatch.row))
      && !(state.player.col === hatch.col && state.player.row === hatch.row)
    ));
    const pool = candidates.length ? candidates : HATCHES;
    const hatch = pool[Math.floor(state.rng() * pool.length)];
    state.enemySerial += 1;
    state.enemies.push({
      id: `soldier-${state.enemySerial}`,
      col: hatch.col,
      row: hatch.row,
      moveTimer: 0.5 + state.rng() * 0.4,
      fireTimer: 1 + state.rng() * 1.2,
      grace: 0.5
    });
  }

  function setupStage(state, stage) {
    state.stage = stage;
    state.brokenBunker = new Set();
    state.brokenSand = new Set();
    state.exitOpen = false;
    state.enemies = [];
    state.bullets = [];
    state.enemyBullets = [];
    state.grenades = [];
    state.firing = false;
    state.fireCooldown = 0;
    state.grenadeCooldown = 0;
    state.grenadeCount = START_GRENADES;
    state.grenadeTimer = 0;
    state.enemySerial = 0;
    state.spawnTimer = 1.4;
    resetPlayer(state);
    state.player.invulnerable = 1.8;
    for (let index = 0; index < 2 + (stage - 1); index += 1) {
      spawnEnemy(state);
    }
    pushLog(state, 'front.stageStart', { stage }, 'system');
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
        invulnerable: 0
      },
      tank: false,
      tankTimer: 0,
      tankArmor: 0,
      enemies: [],
      bullets: [],
      enemyBullets: [],
      grenades: [],
      grenadeCount: START_GRENADES,
      grenadeCooldown: 0,
      grenadeTimer: 0,
      brokenBunker: new Set(),
      brokenSand: new Set(),
      exitOpen: false,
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
    pushLog(state, 'front.intro', {}, 'system');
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
    pushLog(state, 'front.hit', { lives: state.lives }, 'bad');
    const center = cellCenter(state.player.col, state.player.row);
    const events = [{
      type: 'hit', x: center.x, y: center.y, lives: state.lives, source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'front.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPlayer(state);
    state.bullets = [];
    state.enemyBullets = [];
    state.grenades = [];
    state.firing = false;
    state.fireCooldown = 0;
    return events;
  }

  function finishStage(state) {
    const bonus = STAGE_BONUS * state.stage;
    state.score += bonus;
    pushLog(state, 'front.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{
      type: 'stageClear', stage: state.stage, bonus,
      nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null
    }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'front.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    setupStage(state, state.stage + 1);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function openExitIfReady(state) {
    if (!state.exitOpen && state.brokenBunker.size === BUNKER.length) {
      state.exitOpen = true;
      pushLog(state, 'front.exitOpen', {}, 'good');
      return [{ type: 'exitOpen', col: EXIT.col, row: EXIT.row }];
    }
    return [];
  }

  function pickTank(state) {
    if (state.tank || state.player.col !== TANK.col || state.player.row !== TANK.row) {
      return [];
    }
    state.tank = true;
    state.tankTimer = TANK_TIME;
    state.tankArmor = TANK_ARMOR;
    pushLog(state, 'front.tank', {}, 'good');
    return [{ type: 'tank', col: TANK.col, row: TANK.row }];
  }

  function firePlayer(state) {
    let dx = state.player.facingX;
    let dy = state.player.facingY;
    if (!dx && !dy) {
      dy = -1;
    }
    const center = cellCenter(state.player.col, state.player.row);
    const tank = state.tank;
    state.bullets.push({
      x: center.x + dx * 18,
      y: center.y + dy * 18,
      vx: dx * (tank ? TANK_SHELL_SPEED : BULLET_SPEED),
      vy: dy * (tank ? TANK_SHELL_SPEED : BULLET_SPEED),
      life: BULLET_LIFE,
      tank
    });
    state.fireCooldown = tank ? TANK_FIRE_COOLDOWN : FIRE_COOLDOWN;
    return [{ type: 'fire', x: center.x, y: center.y, dirX: dx, dirY: dy, tank }];
  }

  function throwGrenade(state) {
    if (state.phase !== 'playing' || state.grenadeCount <= 0 || state.grenadeCooldown > 0) {
      return [];
    }
    let dx = state.player.facingX;
    let dy = state.player.facingY;
    if (!dx && !dy) {
      dy = -1;
    }
    const targetCol = Math.max(0, Math.min(COLS - 1, state.player.col + dx * 3));
    const targetRow = Math.max(0, Math.min(ROWS - 1, state.player.row + dy * 3));
    const target = cellCenter(targetCol, targetRow);
    state.grenadeCount -= 1;
    state.grenadeCooldown = GRENADE_COOLDOWN;
    state.grenades.push({
      targetCol, targetRow, x: target.x, y: target.y,
      timer: GRENADE_TIME
    });
    return [{ type: 'grenadeThrow', x: target.x, y: target.y, col: targetCol, row: targetRow, left: state.grenadeCount }];
  }

  function explodeGrenade(state, grenade) {
    const events = [{ type: 'explosion', x: grenade.x, y: grenade.y }];
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        if (Math.hypot(col - grenade.targetCol, row - grenade.targetRow) > GRENADE_RADIUS) {
          continue;
        }
        const cell = tile(state, col, row);
        if (cell === 'B') {
          state.brokenBunker.add(key(col, row));
          state.score += BUNKER_SCORE;
          const center = cellCenter(col, row);
          events.push({ type: 'bunkerBreak', x: center.x, y: center.y, points: BUNKER_SCORE });
        } else if (cell === 'S') {
          state.brokenSand.add(key(col, row));
          const center = cellCenter(col, row);
          events.push({ type: 'sandBreak', x: center.x, y: center.y });
        }
      }
    }
    state.enemies = state.enemies.filter((enemy) => {
      if (Math.hypot(enemy.col - grenade.targetCol, enemy.row - grenade.targetRow) <= GRENADE_RADIUS) {
        state.score += SOLDIER_SCORE;
        const center = cellCenter(enemy.col, enemy.row);
        events.push({ type: 'enemyKill', x: center.x, y: center.y, points: SOLDIER_SCORE });
        return false;
      }
      return true;
    });
    events.push(...openExitIfReady(state));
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
    if (!passable(state, nextCol, nextRow)) {
      state.player.moveTimer = 0;
      return events;
    }
    state.player.col = nextCol;
    state.player.row = nextRow;
    state.player.moveTimer = state.tank ? TANK_STEP : PLAYER_STEP;
    if (state.player.dirX) {
      state.player.facingX = Math.sign(state.player.dirX);
      state.player.facingY = 0;
    } else {
      state.player.facingX = 0;
      state.player.facingY = Math.sign(state.player.dirY);
    }
    events.push(...pickTank(state));
    if (state.exitOpen && nextCol === EXIT.col && nextRow === EXIT.row) {
      events.push(...finishStage(state));
      return events;
    }
    const caught = state.enemies.find((enemy) => enemy.col === nextCol && enemy.row === nextRow);
    if (caught) {
      if (state.tank) {
        state.enemies = state.enemies.filter((enemy) => enemy !== caught);
        state.score += SOLDIER_SCORE;
        const center = cellCenter(caught.col, caught.row);
        events.push({ type: 'enemyKill', x: center.x, y: center.y, points: SOLDIER_SCORE });
      } else {
        events.push(...loseLife(state, 'soldier'));
      }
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
        if (visited.has(cellKey) || !passable(state, col, row)) {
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

  function hasLine(state, enemy) {
    if (enemy.col !== state.player.col && enemy.row !== state.player.row) {
      return false;
    }
    const dx = Math.sign(state.player.col - enemy.col);
    const dy = Math.sign(state.player.row - enemy.row);
    let col = enemy.col + dx;
    let row = enemy.row + dy;
    while (col !== state.player.col || row !== state.player.row) {
      const cell = tile(state, col, row);
      if (cell !== '.') {
        return false;
      }
      col += dx;
      row += dy;
    }
    return true;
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
      enemy.fireTimer -= step;
      if (enemy.fireTimer <= 0 && hasLine(state, enemy)) {
        const center = cellCenter(enemy.col, enemy.row);
        const dx = Math.sign(state.player.col - enemy.col);
        const dy = Math.sign(state.player.row - enemy.row);
        state.enemyBullets.push({
          x: center.x + dx * 14,
          y: center.y + dy * 14,
          vx: dx * (ENEMY_BULLET_SPEED_BASE + state.stage * 10),
          vy: dy * (ENEMY_BULLET_SPEED_BASE + state.stage * 10),
          life: 3
        });
        enemy.fireTimer = 1.5 + state.rng() * 0.8;
        events.push({ type: 'enemyFire', x: center.x, y: center.y });
      }
      if (enemy.moveTimer > 0) {
        continue;
      }
      enemy.moveTimer = pace;
      const next = nextEnemyStep(state, enemy);
      if (!next) {
        continue;
      }
      if (next.col === state.player.col && next.row === state.player.row) {
        if (state.tank) {
          state.enemies = state.enemies.filter((entry) => entry !== enemy);
          state.score += SOLDIER_SCORE;
          const center = cellCenter(enemy.col, enemy.row);
          events.push({ type: 'enemyKill', x: center.x, y: center.y, points: SOLDIER_SCORE });
        } else {
          events.push(...loseLife(state, 'soldier'));
          return events;
        }
        continue;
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
      const cell = tile(state, col, row);
      if (cell === '#') {
        continue;
      }
      if (cell === 'B' || cell === 'S') {
        if (bullet.tank) {
          if (cell === 'B') {
            state.brokenBunker.add(key(col, row));
            state.score += BUNKER_SCORE;
            const center = cellCenter(col, row);
            events.push({ type: 'bunkerBreak', x: center.x, y: center.y, points: BUNKER_SCORE });
            events.push(...openExitIfReady(state));
          } else {
            state.brokenSand.add(key(col, row));
            const center = cellCenter(col, row);
            events.push({ type: 'sandBreak', x: center.x, y: center.y });
          }
        }
        continue;
      }
      let hit = null;
      for (const enemy of state.enemies) {
        const center = cellCenter(enemy.col, enemy.row);
        if (Math.hypot(bullet.x - center.x, bullet.y - center.y) < 17) {
          hit = enemy;
          break;
        }
      }
      if (hit) {
        state.enemies = state.enemies.filter((enemy) => enemy !== hit);
        state.score += SOLDIER_SCORE;
        const center = cellCenter(hit.col, hit.row);
        events.push({ type: 'enemyKill', x: center.x, y: center.y, points: SOLDIER_SCORE });
        continue;
      }
      alive.push(bullet);
    }
    state.bullets = alive;
    return events;
  }

  function updateEnemyBullets(state, step) {
    const events = [];
    const alive = [];
    for (const bullet of state.enemyBullets) {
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
      const cell = col >= 0 && col < COLS && row >= 0 && row < ROWS ? tile(state, col, row) : '#';
      if (cell === '#' || cell === 'B' || cell === 'S') {
        continue;
      }
      const center = cellCenter(state.player.col, state.player.row);
      if (Math.hypot(bullet.x - center.x, bullet.y - center.y) < 15) {
        if (state.tank) {
          state.tankArmor -= 1;
          if (state.tankArmor <= 0) {
            state.tank = false;
            state.tankTimer = 0;
            state.tankArmor = 0;
            events.push({ type: 'tankBreak', x: center.x, y: center.y });
          }
          continue;
        }
        const lifeEvents = loseLife(state, 'shot');
        if (lifeEvents.length) {
          events.push(...lifeEvents);
          return events;
        }
        continue;
      }
      alive.push(bullet);
    }
    state.enemyBullets = alive;
    return events;
  }

  function updateGrenades(state, step) {
    const events = [];
    state.grenades.forEach((grenade) => {
      grenade.timer -= step;
    });
    const ready = state.grenades.filter((grenade) => grenade.timer <= 0);
    state.grenades = state.grenades.filter((grenade) => grenade.timer > 0);
    ready.forEach((grenade) => {
      events.push(...explodeGrenade(state, grenade));
    });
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
    state.grenadeCooldown = Math.max(0, state.grenadeCooldown - step);
    if (state.grenadeCount < START_GRENADES) {
      state.grenadeTimer += step;
      if (state.grenadeTimer >= 5) {
        state.grenadeTimer = 0;
        state.grenadeCount += 1;
        events.push({ type: 'grenadeRecharge', count: state.grenadeCount });
      }
    } else {
      state.grenadeTimer = 0;
    }
    if (state.tank) {
      state.tankTimer = Math.max(0, state.tankTimer - step);
      if (state.tankTimer <= 0) {
        state.tank = false;
        state.tankArmor = 0;
        events.push({ type: 'tankEnd', x: cellCenter(state.player.col, state.player.row).x, y: cellCenter(state.player.col, state.player.row).y });
      }
    }
    events.push(...movePlayer(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.firing && state.fireCooldown <= 0) {
      events.push(...firePlayer(state));
    }
    events.push(...updateGrenades(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateBullets(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...moveEnemies(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateEnemyBullets(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    state.spawnTimer -= step;
    const maxEnemies = 2 + state.stage;
    if (state.spawnTimer <= 0 && state.enemies.length < maxEnemies) {
      spawnEnemy(state);
      state.spawnTimer = 1.8 + state.rng() * 0.8;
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
      tank: state.tank,
      tankTimer: state.tankTimer,
      tankArmor: state.tankArmor,
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      bullets: state.bullets.map((bullet) => ({ ...bullet })),
      enemyBullets: state.enemyBullets.map((bullet) => ({ ...bullet })),
      grenades: state.grenades.map((grenade) => ({ ...grenade })),
      grenadeCount: state.grenadeCount,
      grenadeCooldown: state.grenadeCooldown,
      grenadeTimer: state.grenadeTimer,
      bunkerLeft: BUNKER.length - state.brokenBunker.size,
      sandLeft: LAYOUT.join('').split('S').length - 1 - state.brokenSand.size,
      exitOpen: state.exitOpen,
      exit: { ...EXIT },
      tankSpot: { ...TANK },
      firing: state.firing,
      fireCooldown: state.fireCooldown,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.FrontLineCore = {
    COLS,
    ROWS,
    CELL,
    BOARD_X,
    BOARD_Y,
    BOARD_W,
    BOARD_H,
    START,
    EXIT,
    TANK,
    BUNKER,
    HATCHES,
    MAX_STAGE,
    START_LIVES,
    START_GRENADES,
    TANK_TIME,
    FIRE_COOLDOWN,
    LAYOUT,
    cellAt: baseCell,
    tile,
    cellCenter,
    create,
    start,
    setDirection,
    clearDirection,
    setFiring,
    throwGrenade,
    update,
    counts
  };
})();
