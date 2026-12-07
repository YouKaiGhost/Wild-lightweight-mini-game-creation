(function () {
  // Dig Dug v0.1: dig tunnels, pump enemies, drop rocks, and clear three stages.
  const COLS = 13;
  const ROWS = 11;
  const MAX_STAGE = 3;
  const START_X = Math.floor(COLS / 2);
  const START_Y = 0;
  const PLAYER_SPEED = 5.4;
  const ENEMY_SPEED = 2.1;
  const DIRT_FACTOR = 0.52;
  const PUMP_RANGE = 2;
  const PUMP_COOLDOWN = 0.24;
  const PUMP_STUN = 0.9;
  const INVULNERABLE = 2;
  const MAX_LOG = 24;

  const TILE = {
    DIRT: 0,
    TUNNEL: 1
  };

  const ENEMY_TYPES = {
    pooka: {
      nameKey: 'dug.enemy.pooka',
      color: '#ff6b6b',
      accent: '#ffd166',
      pumps: 3,
      score: 100,
      speed: 2.1
    },
    fygar: {
      nameKey: 'dug.enemy.fygar',
      color: '#8ce99a',
      accent: '#65e5ef',
      pumps: 4,
      score: 200,
      speed: 1.9
    }
  };

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function emptyGrid(value) {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(value));
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    return {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      stage: 1,
      maxStage: MAX_STAGE,
      time: 0,
      score: 0,
      lives: 3,
      grid: emptyGrid(TILE.DIRT),
      player: {
        x: START_X,
        y: START_Y,
        dirX: 0,
        dirY: -1,
        moveTimer: 0,
        invulnerable: 0
      },
      startX: START_X,
      startY: START_Y,
      direction: { dx: 0, dy: 0 },
      enemies: [],
      rocks: [],
      pumpCooldown: 0,
      pumpEffect: null,
      pumpSerial: 0,
      log: []
    };
  }

  function pushLog(state, key, values, kind) {
    state.log.push({
      key,
      values: values || {},
      kind: kind || 'narration'
    });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function inBounds(x, y) {
    return x >= 0 && x < COLS && y >= 0 && y < ROWS;
  }

  function rockAt(state, x, y) {
    return state.rocks.find((rock) => rock.x === x && rock.y === y) || null;
  }

  function enemyAt(state, x, y) {
    return state.enemies.find((enemy) => enemy.x === x && enemy.y === y) || null;
  }

  function generateStage(state, stage) {
    state.stage = stage;
    state.grid = emptyGrid(TILE.DIRT);
    state.enemies = [];
    state.rocks = [];
    state.player.x = START_X;
    state.player.y = START_Y;
    state.player.dirX = 0;
    state.player.dirY = -1;
    state.player.moveTimer = 0;
    state.player.invulnerable = 1.2;
    state.startX = START_X;
    state.startY = START_Y;
    state.direction = { dx: 0, dy: 0 };
    state.pumpCooldown = 0;
    state.pumpEffect = null;

    state.grid[START_Y][START_X] = TILE.TUNNEL;
    if (START_Y + 1 < ROWS) {
      state.grid[START_Y + 1][START_X] = TILE.TUNNEL;
    }

    const cells = [];
    for (let y = 2; y < ROWS - 1; y += 1) {
      for (let x = 1; x < COLS - 1; x += 1) {
        cells.push({ x, y });
      }
    }
    for (let index = cells.length - 1; index > 0; index -= 1) {
      const other = Math.floor(state.rng() * (index + 1));
      const value = cells[index];
      cells[index] = cells[other];
      cells[other] = value;
    }

    const rockCount = stage + 1;
    for (let index = 0; index < rockCount; index += 1) {
      const cell = cells.pop();
      if (!cell) {
        break;
      }
      state.rocks.push({
        id: `rock-${stage}-${index}`,
        x: cell.x,
        y: cell.y,
        state: 'stable',
        timer: 0,
        fallTimer: 0
      });
    }

    const enemyCount = 3 + stage;
    const fygarChance = 0.2 + stage * 0.15;
    for (let index = 0; index < enemyCount; index += 1) {
      let cell = cells.pop();
      while (cell && (state.rocks.some((rock) => rock.x === cell.x && rock.y === cell.y))) {
        cell = cells.pop();
      }
      if (!cell) {
        break;
      }
      const type = state.rng() < fygarChance ? 'fygar' : 'pooka';
      const template = ENEMY_TYPES[type];
      state.enemies.push({
        id: `${type}-${stage}-${index}`,
        type,
        nameKey: template.nameKey,
        color: template.color,
        accent: template.accent,
        x: cell.x,
        y: cell.y,
        hp: template.pumps,
        maxHp: template.pumps,
        inflate: 0,
        stun: 0,
        moveTimer: state.rng(),
        speed: template.speed,
        score: template.score
      });
    }

    pushLog(state, 'dug.stageStart', { stage }, 'system');
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.stage = 1;
    state.time = 0;
    state.score = 0;
    state.lives = 3;
    state.log = [];
    pushLog(state, 'dug.intro', {}, 'system');
    generateStage(state, 1);
    return state.log.slice();
  }

  function setDirection(state, dx, dy) {
    if (state.phase !== 'playing') {
      return false;
    }
    if (!dx && !dy) {
      return false;
    }
    state.direction = { dx, dy };
    state.player.dirX = dx;
    state.player.dirY = dy;
    state.player.moveTimer = Math.max(state.player.moveTimer, 1);
    return true;
  }

  function clearDirection(state) {
    state.direction = { dx: 0, dy: 0 };
  }

  function hitPlayer(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return false;
    }
    state.lives -= 1;
    state.player.invulnerable = INVULNERABLE;
    state.player.x = state.startX;
    state.player.y = state.startY;
    state.player.moveTimer = 0;
    state.direction = { dx: 0, dy: 0 };
    state.pumpEffect = null;
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'dug.lost', { source }, 'bad');
    } else {
      pushLog(state, 'dug.hit', { source }, 'bad');
      pushLog(state, 'dug.respawn', {}, 'system');
    }
    return true;
  }

  function triggerRockWobble(state, x, y) {
    const rock = rockAt(state, x, y);
    if (!rock || rock.state !== 'stable') {
      return;
    }
    rock.state = 'wobble';
    rock.timer = 0.65;
    pushLog(state, 'dug.rockWobble', {}, 'system');
  }

  function tryMovePlayer(state) {
    const dx = state.direction.dx;
    const dy = state.direction.dy;
    if (!dx && !dy) {
      return false;
    }
    const nx = state.player.x + dx;
    const ny = state.player.y + dy;
    if (!inBounds(nx, ny) || rockAt(state, nx, ny)) {
      return false;
    }
    if (enemyAt(state, nx, ny)) {
      hitPlayer(state, 'enemy');
      return false;
    }
    state.player.x = nx;
    state.player.y = ny;
    if (state.grid[ny][nx] === TILE.DIRT) {
      state.grid[ny][nx] = TILE.TUNNEL;
      state.score += 2;
      triggerRockWobble(state, nx, ny - 1);
    }
    return true;
  }

  function chooseEnemyMove(state, enemy) {
    const dx = state.player.x - enemy.x;
    const dy = state.player.y - enemy.y;
    const horizontal = dx === 0 ? 0 : (dx > 0 ? 1 : -1);
    const vertical = dy === 0 ? 0 : (dy > 0 ? 1 : -1);
    const options = [];
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (horizontal) options.push([horizontal, 0]);
      if (vertical) options.push([0, vertical]);
    } else {
      if (vertical) options.push([0, vertical]);
      if (horizontal) options.push([horizontal, 0]);
    }
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([cx, cy]) => {
      if (!options.some(([ox, oy]) => ox === cx && oy === cy)) {
        options.push([cx, cy]);
      }
    });
    return options;
  }

  function tryMoveEnemy(state, enemy) {
    const options = chooseEnemyMove(state, enemy);
    for (const [dx, dy] of options) {
      const nx = enemy.x + dx;
      const ny = enemy.y + dy;
      if (!inBounds(nx, ny) || rockAt(state, nx, ny) || enemyAt(state, nx, ny)) {
        continue;
      }
      enemy.x = nx;
      enemy.y = ny;
      return true;
    }
    return false;
  }

  function popEnemy(state, enemy, reason) {
    state.enemies = state.enemies.filter((entry) => entry !== enemy);
    state.score += enemy.score;
    pushLog(state, reason === 'rock' ? 'dug.crush' : 'dug.pop', {
      enemy: enemy.nameKey,
      score: enemy.score,
      reason,
      x: enemy.x,
      y: enemy.y
    }, 'good');
  }

  function pump(state) {
    if (state.phase !== 'playing' || state.pumpCooldown > 0) {
      return false;
    }
    state.pumpCooldown = PUMP_COOLDOWN;
    state.pumpSerial += 1;
    let dx = state.player.dirX;
    let dy = state.player.dirY;
    if (!dx && !dy) {
      dx = 0;
      dy = -1;
    }
    state.pumpEffect = {
      serial: state.pumpSerial,
      dx,
      dy,
      time: 0.2,
      hit: false,
      target: null
    };
    for (let distance = 1; distance <= PUMP_RANGE; distance += 1) {
      const x = state.player.x + dx * distance;
      const y = state.player.y + dy * distance;
      if (!inBounds(x, y) || rockAt(state, x, y)) {
        break;
      }
      const enemy = enemyAt(state, x, y);
      if (!enemy) {
        continue;
      }
      state.pumpEffect.hit = true;
      state.pumpEffect.target = {
        x: enemy.x,
        y: enemy.y,
        type: enemy.type,
        popped: false
      };
      enemy.inflate += 1;
      enemy.stun = PUMP_STUN;
      if (enemy.inflate >= enemy.maxHp) {
        state.pumpEffect.target.popped = true;
        popEnemy(state, enemy, 'pump');
      }
      break;
    }
    return true;
  }

  function breakRock(state, rock) {
    state.rocks = state.rocks.filter((entry) => entry !== rock);
    pushLog(state, 'dug.rockBreak', { x: rock.x, y: rock.y }, 'system');
  }

  function updateRock(state, rock, dt) {
    if (rock.state === 'wobble') {
      rock.timer -= dt;
      if (rock.timer <= 0) {
        rock.state = 'fall';
        rock.fallTimer = 0;
      }
      return;
    }
    if (rock.state !== 'fall') {
      return;
    }
    rock.fallTimer += dt;
    if (rock.fallTimer < 0.14) {
      return;
    }
    rock.fallTimer = 0;
    const belowY = rock.y + 1;
    if (belowY >= ROWS) {
      breakRock(state, rock);
      return;
    }
    if (state.player.x === rock.x && state.player.y === belowY) {
      hitPlayer(state, 'rock');
    }
    const enemy = enemyAt(state, rock.x, belowY);
    if (enemy) {
      popEnemy(state, enemy, 'rock');
      rock.y = belowY;
      return;
    }
    if (rockAt(state, rock.x, belowY)) {
      breakRock(state, rock);
      return;
    }
    if (state.grid[belowY][rock.x] === TILE.TUNNEL) {
      rock.y = belowY;
      return;
    }
    breakRock(state, rock);
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    const events = [];
    state.time += step;
    state.pumpCooldown = Math.max(0, state.pumpCooldown - step);
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    if (state.pumpEffect) {
      state.pumpEffect.time -= step;
      if (state.pumpEffect.time <= 0) {
        state.pumpEffect = null;
      }
    }

    if (state.direction.dx || state.direction.dy) {
      state.player.moveTimer += step * PLAYER_SPEED;
      let guard = 0;
      while (state.player.moveTimer >= 1 && guard < 6) {
        state.player.moveTimer -= 1;
        if (!tryMovePlayer(state)) {
          state.player.moveTimer = 0;
          break;
        }
        guard += 1;
      }
    } else {
      state.player.moveTimer = 0;
    }

    state.enemies.slice().forEach((enemy) => {
      if (state.phase !== 'playing') {
        return;
      }
      enemy.stun = Math.max(0, enemy.stun - step);
      const tile = state.grid[enemy.y][enemy.x];
      const factor = tile === TILE.TUNNEL ? 1 : DIRT_FACTOR;
      const inflateFactor = enemy.inflate > 0 ? 0.45 : 1;
      enemy.moveTimer += step * enemy.speed * factor * inflateFactor;
      let guard = 0;
      while (enemy.moveTimer >= 1 && guard < 4) {
        enemy.moveTimer -= 1;
        if (!tryMoveEnemy(state, enemy)) {
          enemy.moveTimer = 0;
          break;
        }
        if (enemy.x === state.player.x && enemy.y === state.player.y) {
          hitPlayer(state, 'enemy');
          break;
        }
        guard += 1;
      }
    });

    state.rocks.slice().forEach((rock) => {
      updateRock(state, rock, step);
    });

    if (state.phase !== 'playing') {
      return events;
    }

    if (!state.enemies.length) {
      const bonus = 300 * state.stage;
      state.score += bonus;
      state.lives = Math.min(5, state.lives + 1);
      pushLog(state, 'dug.stageClear', { stage: state.stage, bonus }, 'good');
      events.push({ type: 'stageClear', stage: state.stage, bonus });
      if (state.stage >= MAX_STAGE) {
        state.phase = 'won';
        state.score += 1000 + state.lives * 300;
        pushLog(state, 'dug.won', { score: state.score }, 'good');
        events.push({ type: 'won', score: state.score });
      } else {
        generateStage(state, state.stage + 1);
        events.push({ type: 'stageStart', stage: state.stage });
      }
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      stage: state.stage,
      maxStage: state.maxStage,
      time: state.time,
      score: state.score,
      lives: state.lives,
      grid: state.grid.map((row) => row.slice()),
      player: { ...state.player },
      direction: { ...state.direction },
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      rocks: state.rocks.map((rock) => ({ ...rock })),
      pumpEffect: state.pumpEffect ? { ...state.pumpEffect } : null,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      })),
      enemyCount: state.enemies.length
    };
  }

  window.DigDugCore = {
    COLS,
    ROWS,
    MAX_STAGE,
    START_X,
    START_Y,
    PLAYER_SPEED,
    PUMP_RANGE,
    TILE,
    ENEMY_TYPES,
    create,
    start,
    setDirection,
    clearDirection,
    pump,
    update,
    counts
  };
})();
