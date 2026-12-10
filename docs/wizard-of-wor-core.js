(function () {
  // Wizard of Wor v0.1: clear arena waves, read the radar, and hunt the hidden wizard.
  const COLS = 15;
  const ROWS = 9;
  const CELL = 40;
  const BOARD_X = 60;
  const BOARD_Y = 110;
  const RADAR_Y = 496;
  const RADAR_H = 48;
  const START = { col: 7, row: 7 };
  const MAX_WAVE = 3;
  const QUOTAS = [6, 8, 8];
  const START_LIVES = 3;
  const MOVE_STEP = 0.1;
  const FIRE_COOLDOWN = 0.24;
  const MONSTER_SCORE = 100;
  const WORLUK_SCORE = 300;
  const WIZARD_SCORE = 1000;
  const WIN_BONUS = 1500;
  const MAX_LOG = 30;
  const MAZE = [
    '###############',
    '#.............#',
    '#.###.###.###.#',
    '#.............#',
    '#.#.###.###.#.#',
    '#.............#',
    '#.###.###.###.#',
    '#.............#',
    '###############'
  ];
  const SPAWNS = [
    { col: 1, row: 1 }, { col: 13, row: 1 },
    { col: 1, row: 7 }, { col: 13, row: 7 },
    { col: 7, row: 1 }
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
    state.moveX = 0;
    state.moveY = 0;
  }

  function freeSpawn(state) {
    const offset = Math.floor(state.rng() * SPAWNS.length);
    for (let index = 0; index < SPAWNS.length; index += 1) {
      const spawn = SPAWNS[(offset + index) % SPAWNS.length];
      if (!enemyAt(state, spawn.col, spawn.row)) {
        return spawn;
      }
    }
    return SPAWNS[0];
  }

  function makeEnemy(state, type) {
    const spawn = freeSpawn(state);
    return {
      id: `${type}-${state.enemySerial}`,
      type,
      col: spawn.col,
      row: spawn.row,
      hp: type === 'wizard' ? 3 : 1,
      moveTimer: 0.3 + state.rng() * 0.25,
      hidden: type === 'worluk' || type === 'wizard'
    };
  }

  function spawnMonster(state) {
    state.enemySerial += 1;
    const enemy = makeEnemy(state, 'monster');
    state.enemies.push(enemy);
    return enemy;
  }

  function spawnWorluk(state) {
    state.enemySerial += 1;
    const enemy = makeEnemy(state, 'worluk');
    state.enemies.push(enemy);
    state.worlukSpawned = true;
    return enemy;
  }

  function spawnWizard(state) {
    state.enemySerial += 1;
    const enemy = makeEnemy(state, 'wizard');
    state.enemies.push(enemy);
    state.wizardSpawned = true;
    pushLog(state, 'wizardofwor.wizardSpawn', {}, 'bad');
    return enemy;
  }

  function startWave(state, wave) {
    state.wave = wave;
    state.kills = 0;
    state.quota = QUOTAS[wave - 1];
    state.enemies = [];
    state.enemySerial = 0;
    state.worlukSpawned = false;
    state.wizardSpawned = false;
    state.spawnTimer = 0.6;
    resetPlayer(state);
    const initial = 3 + wave;
    for (let index = 0; index < initial; index += 1) {
      spawnMonster(state);
    }
    pushLog(state, 'wizardofwor.waveStart', { wave }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      wave: 1,
      maxWave: MAX_WAVE,
      quota: QUOTAS[0],
      kills: 0,
      score: 0,
      lives: START_LIVES,
      time: 0,
      enemySerial: 0,
      walls: makeWalls(),
      player: {
        col: START.col,
        row: START.row,
        dirX: 0,
        dirY: -1,
        invulnerable: 0,
        moveTimer: 0
      },
      enemies: [],
      worlukSpawned: false,
      wizardSpawned: false,
      spawnTimer: 0,
      fireCooldown: 0,
      moveX: 0,
      moveY: 0,
      firing: false,
      log: []
    };
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.wave = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.fireCooldown = 0;
    state.log = [];
    pushLog(state, 'wizardofwor.intro', {}, 'system');
    startWave(state, 1);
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
    pushLog(state, 'wizardofwor.hit', { lives: state.lives }, 'bad');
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
      pushLog(state, 'wizardofwor.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    state.enemies = state.enemies.filter((enemy) => enemy.type === 'wizard');
    state.enemies.forEach((enemy) => {
      const spawn = freeSpawn(state);
      enemy.col = spawn.col;
      enemy.row = spawn.row;
      enemy.moveTimer = 0.8;
    });
    state.spawnTimer = 0.9;
    resetPlayer(state);
    return events;
  }

  function clearWave(state) {
    const bonus = 250 * state.wave;
    state.score += bonus;
    pushLog(state, 'wizardofwor.waveClear', { wave: state.wave, bonus }, 'good');
    const events = [{
      type: 'waveClear',
      wave: state.wave,
      bonus,
      nextWave: state.wave < MAX_WAVE ? state.wave + 1 : null
    }];
    if (state.wave >= MAX_WAVE) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'wizardofwor.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    startWave(state, state.wave + 1);
    events.push({ type: 'waveStart', wave: state.wave });
    return events;
  }

  function afterKill(state, events) {
    if (state.wave === MAX_WAVE && state.kills >= state.quota && !state.wizardSpawned) {
      spawnWizard(state);
      events.push({ type: 'wizardSpawn' });
    } else if (state.wave < MAX_WAVE && state.kills >= state.quota) {
      events.push(...clearWave(state));
    }
    if (!state.worlukSpawned && state.kills >= 3) {
      spawnWorluk(state);
      events.push({ type: 'worlukSpawn' });
    }
  }

  function killEnemy(state, enemy, events) {
    if (enemy.type === 'wizard') {
      enemy.hp -= 1;
      if (enemy.hp > 0) {
        events.push({
          type: 'wizardHit',
          x: cellCenter(enemy.col, enemy.row).x,
          y: cellCenter(enemy.col, enemy.row).y,
          hp: enemy.hp
        });
        return;
      }
      state.enemies = state.enemies.filter((entry) => entry !== enemy);
      state.score += WIZARD_SCORE;
      events.push({ type: 'wizardKill', x: cellCenter(enemy.col, enemy.row).x, y: cellCenter(enemy.col, enemy.row).y, points: WIZARD_SCORE });
      events.push(...clearWave(state));
      return;
    }
    state.enemies = state.enemies.filter((entry) => entry !== enemy);
    const points = enemy.type === 'worluk' ? WORLUK_SCORE : MONSTER_SCORE;
    state.score += points;
    if (enemy.type === 'worluk') {
      events.push({ type: 'worlukKill', x: cellCenter(enemy.col, enemy.row).x, y: cellCenter(enemy.col, enemy.row).y, points });
    } else {
      state.kills += 1;
      events.push({ type: 'kill', x: cellCenter(enemy.col, enemy.row).x, y: cellCenter(enemy.col, enemy.row).y, points, kills: state.kills });
      afterKill(state, events);
    }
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
        killEnemy(state, enemy, events);
        break;
      }
    }
    state.fireCooldown = FIRE_COOLDOWN;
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
      const occupant = enemyAt(state, col, row);
      if (occupant) {
        if (occupant.type !== 'worluk' && state.player.invulnerable <= 0) {
          events.push(...loseLife(state, occupant.type));
        }
        state.player.moveTimer = 0;
        break;
      }
      state.player.col = col;
      state.player.row = row;
      guard += 1;
    }
    return events;
  }

  function bfsStep(state, enemy, flee) {
    const queue = [{ col: enemy.col, row: enemy.row, first: null, distance: 0 }];
    const seen = new Set([cellKey(enemy.col, enemy.row)]);
    let best = null;
    let bestDistance = -1;
    while (queue.length) {
      const current = queue.shift();
      if (flee) {
        const distance = Math.abs(current.col - state.player.col) + Math.abs(current.row - state.player.row);
        if (distance > bestDistance) {
          bestDistance = distance;
          best = current.first;
        }
      } else if (current.col === state.player.col && current.row === state.player.row) {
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
          first: current.first || { col: next.col, row: next.row },
          distance: current.distance + 1
        });
      });
    }
    return best;
  }

  function moveEnemies(state, step) {
    const events = [];
    state.enemies.forEach((enemy) => {
      if (state.phase !== 'playing') {
        return;
      }
      enemy.moveTimer -= step;
      if (enemy.moveTimer > 0) {
        return;
      }
      const interval = enemy.type === 'wizard' ? 0.62 : 0.55 - state.wave * 0.04;
      enemy.moveTimer = interval;
      let next = null;
      if (enemy.type === 'worluk') {
        next = bfsStep(state, enemy, true);
      } else {
        next = bfsStep(state, enemy, false);
      }
      if (!next) {
        return;
      }
      if (enemy.type !== 'worluk' && enemyAt(state, next.col, next.row, enemy)) {
        return;
      }
      enemy.col = next.col;
      enemy.row = next.row;
    });
    const contact = state.enemies.find((enemy) => (
      enemy.type !== 'worluk'
      && enemy.col === state.player.col
      && enemy.row === state.player.row
    ));
    if (contact && state.player.invulnerable <= 0) {
      events.push(...loseLife(state, contact.type));
    }
    return events;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    state.time += step;
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    state.fireCooldown = Math.max(0, state.fireCooldown - step);
    state.spawnTimer = Math.max(0, state.spawnTimer - step);
    const events = [];
    events.push(...movePlayer(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.firing && state.fireCooldown <= 0) {
      events.push(...firePlayer(state));
    }
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...moveEnemies(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    const regularAlive = state.enemies.filter((enemy) => enemy.type === 'monster').length;
    const stopSpawning = state.wave === MAX_WAVE
      ? state.kills >= state.quota || state.wizardSpawned
      : state.kills >= state.quota;
    if (!stopSpawning && regularAlive < 3 + state.wave && state.kills + regularAlive < state.quota && state.spawnTimer <= 0) {
      spawnMonster(state);
      state.spawnTimer = Math.max(0.65, 1.15 - state.wave * 0.08);
      events.push({ type: 'spawn' });
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      wave: state.wave,
      maxWave: state.maxWave,
      quota: state.quota,
      kills: state.kills,
      score: state.score,
      lives: state.lives,
      time: state.time,
      player: { ...state.player },
      walls: Array.from(state.walls).map(cellFromKey),
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      radar: { x: BOARD_X, y: RADAR_Y, width: COLS * CELL, height: RADAR_H },
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.WizardOfWorCore = {
    COLS,
    ROWS,
    CELL,
    BOARD_X,
    BOARD_Y,
    RADAR_Y,
    RADAR_H,
    START,
    MAX_WAVE,
    QUOTAS,
    START_LIVES,
    MOVE_STEP,
    FIRE_COOLDOWN,
    MONSTER_SCORE,
    WORLUK_SCORE,
    WIZARD_SCORE,
    WIN_BONUS,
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
