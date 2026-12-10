(function () {
  // Solar Fox v0.1: clear a grid of stars while smooth-moving foxes fire back.
  const COLS = 9;
  const ROWS = 6;
  const CELL = 62;
  const BOARD_X = 81;
  const BOARD_Y = 160;
  const START = { col: 0, row: ROWS - 1 };
  const MAX_WAVE = 3;
  const START_LIVES = 3;
  const MOVE_STEP = 0.105;
  const FIRE_COOLDOWN = 0.2;
  const SHOT_SPEED = 520;
  const SHOT_LIFE = 1.1;
  const STAR_SCORE = 10;
  const FOX_SCORE = 120;
  const CANCEL_SCORE = 5;
  const WIN_BONUS = 1500;
  const MAX_LOG = 30;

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

  function makeStars() {
    const stars = new Set();
    for (let col = 0; col < COLS; col += 1) {
      for (let row = 0; row < ROWS; row += 1) {
        if (col === START.col && row === START.row) {
          continue;
        }
        stars.add(cellKey(col, row));
      }
    }
    return stars;
  }

  function resetPlayer(state) {
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.dirX = 0;
    state.player.dirY = -1;
    state.player.invulnerable = 2.4;
    state.player.moveTimer = 0;
    state.moveX = 0;
    state.moveY = 0;
    state.fireCooldown = 0;
  }

  function spawnFox(state) {
    const horizontal = state.rng() < 0.5;
    const speed = 95 + state.wave * 18;
    const shift = state.rng() * 2 - 1;
    if (horizontal) {
      const row = Math.floor(state.rng() * ROWS);
      const fromLeft = state.rng() < 0.5;
      return {
        id: `fox-${state.foxSerial}`,
        axis: 'h',
        x: fromLeft ? BOARD_X - 26 : BOARD_X + COLS * CELL + 26,
        y: cellCenter(0, row).y,
        vx: fromLeft ? speed : -speed,
        vy: 0,
        fireTimer: 1.1 + state.rng() * 1.6,
        wobble: shift
      };
    }
    const col = Math.floor(state.rng() * COLS);
    const fromTop = state.rng() < 0.5;
    return {
      id: `fox-${state.foxSerial}`,
      axis: 'v',
      x: cellCenter(col, 0).x,
      y: fromTop ? BOARD_Y - 26 : BOARD_Y + ROWS * CELL + 26,
      vx: 0,
      vy: fromTop ? speed : -speed,
      fireTimer: 1.1 + state.rng() * 1.6,
      wobble: shift
    };
  }

  function spawnFoxes(state) {
    const count = 1 + state.wave;
    state.foxes = [];
    for (let index = 0; index < count; index += 1) {
      state.foxSerial += 1;
      state.foxes.push(spawnFox(state));
    }
    state.foxRespawn = 2.2;
  }

  function startWave(state, wave) {
    state.wave = wave;
    state.stars = makeStars();
    state.shots = [];
    state.foxShots = [];
    state.waveSerial = 0;
    state.foxSerial = 0;
    resetPlayer(state);
    spawnFoxes(state);
    pushLog(state, 'solarfox.waveStart', { wave }, 'system');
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
      foxSerial: 0,
      stars: makeStars(),
      player: {
        col: START.col,
        row: START.row,
        dirX: 0,
        dirY: -1,
        invulnerable: 0,
        moveTimer: 0
      },
      foxes: [],
      shots: [],
      foxShots: [],
      moveX: 0,
      moveY: 0,
      firing: false,
      fireCooldown: 0,
      foxRespawn: 0,
      log: []
    };
    state.foxes = [spawnFox(state)];
    state.foxes.push(spawnFox(state));
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.wave = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.foxSerial = 0;
    state.fireCooldown = 0;
    state.log = [];
    pushLog(state, 'solarfox.intro', {}, 'system');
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
    pushLog(state, 'solarfox.hit', { lives: state.lives }, 'bad');
    const events = [{
      type: 'hit',
      x: cellCenter(state.player.col, state.player.row).x,
      y: cellCenter(state.player.col, state.player.row).y,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'solarfox.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    state.foxShots = [];
    resetPlayer(state);
    return events;
  }

  function collectStar(state, col, row, events) {
    const key = cellKey(col, row);
    if (!state.stars.has(key)) {
      return;
    }
    state.stars.delete(key);
    state.score += STAR_SCORE;
    events.push({
      type: 'star',
      col,
      row,
      left: state.stars.size,
      points: STAR_SCORE
    });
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
      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
        state.player.moveTimer = 0;
        break;
      }
      state.player.col = col;
      state.player.row = row;
      collectStar(state, col, row, events);
      const point = cellCenter(col, row);
      const foxHit = state.foxes.some((fox) => (
        Math.hypot(fox.x - point.x, fox.y - point.y) < 26
      ));
      if (foxHit && state.player.invulnerable <= 0) {
        events.push(...loseLife(state, 'fox'));
        break;
      }
      guard += 1;
    }
    return events;
  }

  function firePlayer(state) {
    const point = cellCenter(state.player.col, state.player.row);
    let dx = state.player.dirX;
    let dy = state.player.dirY;
    if (!dx && !dy) {
      dx = 0;
      dy = -1;
    }
    state.shots.push({
      x: point.x + dx * 20,
      y: point.y + dy * 20,
      vx: dx * SHOT_SPEED,
      vy: dy * SHOT_SPEED,
      life: SHOT_LIFE
    });
    state.fireCooldown = FIRE_COOLDOWN;
    return [{ type: 'fire', x: point.x, y: point.y, dir: { dx, dy } }];
  }

  function clearWave(state) {
    const bonus = 200 * state.wave;
    state.score += bonus;
    pushLog(state, 'solarfox.waveClear', { wave: state.wave, bonus }, 'good');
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
      pushLog(state, 'solarfox.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    startWave(state, state.wave + 1);
    events.push({ type: 'waveStart', wave: state.wave });
    return events;
  }

  function updateShots(state, step) {
    const events = [];
    const alive = [];
    for (const shot of state.shots) {
      if (state.phase !== 'playing') {
        break;
      }
      shot.x += shot.vx * step;
      shot.y += shot.vy * step;
      shot.life -= step;
      if (shot.life <= 0
        || shot.x < BOARD_X - 12
        || shot.x > BOARD_X + COLS * CELL + 12
        || shot.y < BOARD_Y - 12
        || shot.y > BOARD_Y + ROWS * CELL + 12) {
        continue;
      }
      let hit = false;
      for (let index = 0; index < state.foxShots.length; index += 1) {
        const enemy = state.foxShots[index];
        if (Math.hypot(enemy.x - shot.x, enemy.y - shot.y) < 11) {
          state.foxShots.splice(index, 1);
          state.score += CANCEL_SCORE;
          events.push({ type: 'cancel', x: shot.x, y: shot.y, points: CANCEL_SCORE });
          hit = true;
          break;
        }
      }
      if (hit) {
        continue;
      }
      for (const fox of state.foxes.slice()) {
        if (Math.hypot(fox.x - shot.x, fox.y - shot.y) < 24) {
          state.foxes = state.foxes.filter((entry) => entry !== fox);
          state.score += FOX_SCORE;
          state.foxRespawn = Math.min(state.foxRespawn, 2.1);
          events.push({ type: 'foxKill', x: fox.x, y: fox.y, points: FOX_SCORE });
          hit = true;
          break;
        }
      }
      if (!hit) {
        alive.push(shot);
      }
    }
    state.shots = alive;
    return events;
  }

  function foxFire(state, fox) {
    const point = cellCenter(state.player.col, state.player.row);
    let dx = point.x - fox.x;
    let dy = point.y - fox.y;
    const length = Math.hypot(dx, dy) || 1;
    dx /= length;
    dy /= length;
    const speed = 165 + state.wave * 12;
    state.foxShots.push({
      x: fox.x + dx * 18,
      y: fox.y + dy * 18,
      vx: dx * speed,
      vy: dy * speed,
      life: 4.2
    });
    return [{ type: 'foxFire', x: fox.x, y: fox.y }];
  }

  function updateFoxes(state, step) {
    const events = [];
    const width = COLS * CELL;
    const height = ROWS * CELL;
    for (const fox of state.foxes) {
      if (state.phase !== 'playing') {
        break;
      }
      fox.x += fox.vx * step;
      fox.y += fox.vy * step;
      if (fox.axis === 'h') {
        if (fox.x < BOARD_X - 34) {
          fox.x = BOARD_X + width + 34;
        } else if (fox.x > BOARD_X + width + 34) {
          fox.x = BOARD_X - 34;
        }
      } else if (fox.y < BOARD_Y - 34) {
        fox.y = BOARD_Y + height + 34;
      } else if (fox.y > BOARD_Y + height + 34) {
        fox.y = BOARD_Y - 34;
      }
      const point = cellCenter(state.player.col, state.player.row);
      if (Math.hypot(fox.x - point.x, fox.y - point.y) < 26 && state.player.invulnerable <= 0) {
        events.push(...loseLife(state, 'fox'));
        break;
      }
      fox.fireTimer -= step;
      if (fox.fireTimer <= 0) {
        events.push(...foxFire(state, fox));
        fox.fireTimer = Math.max(1.4, 2.6 - state.wave * 0.22) + state.rng() * 0.5;
      }
    }
    return events;
  }

  function updateFoxShots(state, step) {
    const events = [];
    const alive = [];
    for (const shot of state.foxShots) {
      if (state.phase !== 'playing') {
        break;
      }
      shot.x += shot.vx * step;
      shot.y += shot.vy * step;
      shot.life -= step;
      const point = cellCenter(state.player.col, state.player.row);
      if (Math.hypot(shot.x - point.x, shot.y - point.y) < 21 && state.player.invulnerable <= 0) {
        const lifeEvents = loseLife(state, 'shot');
        events.push(...lifeEvents);
        if (lifeEvents.length) {
          return events;
        }
      }
      if (shot.life > 0
        && shot.x > BOARD_X - 30
        && shot.x < BOARD_X + COLS * CELL + 30
        && shot.y > BOARD_Y - 30
        && shot.y < BOARD_Y + ROWS * CELL + 30) {
        alive.push(shot);
      }
    }
    state.foxShots = alive;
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
    state.foxRespawn = Math.max(0, state.foxRespawn - step);
    const events = [];
    events.push(...movePlayer(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.stars.size === 0) {
      events.push(...clearWave(state));
      return events;
    }
    if (state.firing && state.fireCooldown <= 0) {
      events.push(...firePlayer(state));
    }
    events.push(...updateShots(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateFoxes(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateFoxShots(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    const maxFoxes = 1 + state.wave;
    if (state.foxes.length < maxFoxes && state.foxRespawn <= 0) {
      state.foxSerial += 1;
      state.foxes.push(spawnFox(state));
      state.foxRespawn = 2.2;
      events.push({ type: 'foxSpawn' });
    }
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
      player: { ...state.player },
      stars: Array.from(state.stars).map((key) => {
        const [col, row] = key.split(',').map(Number);
        return { col, row };
      }),
      foxes: state.foxes.map((fox) => ({ ...fox })),
      shots: state.shots.map((shot) => ({ ...shot })),
      foxShots: state.foxShots.map((shot) => ({ ...shot })),
      starsLeft: state.stars.size,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.SolarFoxCore = {
    COLS,
    ROWS,
    CELL,
    BOARD_X,
    BOARD_Y,
    START,
    MAX_WAVE,
    START_LIVES,
    MOVE_STEP,
    FIRE_COOLDOWN,
    SHOT_SPEED,
    STAR_SCORE,
    FOX_SCORE,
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
