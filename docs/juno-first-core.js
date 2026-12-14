(function () {
  // Juno First v0.1: free-flight arena, six waves, and a short-range warp dodge.
  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const ARENA = { left: 26, right: 694, top: 78, bottom: 526 };
  const PLAYER_SPEED = 280;
  const PLAYER_RADIUS = 13;
  const FIRE_COOLDOWN = 0.14;
  const BULLET_SPEED = 620;
  const BULLET_LIFE = 0.75;
  const ENEMY_RADIUS = 16;
  const ENEMY_SCORE = 100;
  const WAVE_BONUS = 200;
  const WIN_BONUS = 2000;
  const MAX_WAVE = 6;
  const START_LIVES = 3;
  const WARP_CHARGES = 3;
  const WARP_INVULN = 1.1;
  const WARP_COOLDOWN = 0.5;
  const WAVE_DELAY = 1.2;
  const RESET_INVULNERABLE = 2.2;
  const MAX_LOG = 30;

  const WARPS = [
    { x: 360, y: 300 }, { x: 120, y: 150 }, { x: 600, y: 150 },
    { x: 120, y: 450 }, { x: 600, y: 450 }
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

  function pushLog(state, logKey, values, kind) {
    state.log.push({ key: logKey, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function spawnEnemy(state, index) {
    let x = 0;
    let y = 0;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const side = Math.floor(state.rng() * 4);
      if (side === 0) {
        x = ARENA.left + 30 + state.rng() * (ARENA.right - ARENA.left - 60);
        y = ARENA.top + 20;
      } else if (side === 1) {
        x = ARENA.left + 20;
        y = ARENA.top + 30 + state.rng() * (ARENA.bottom - ARENA.top - 60);
      } else if (side === 2) {
        x = ARENA.right - 20;
        y = ARENA.top + 30 + state.rng() * (ARENA.bottom - ARENA.top - 60);
      } else {
        x = ARENA.left + 30 + state.rng() * (ARENA.right - ARENA.left - 60);
        y = ARENA.bottom - 20;
      }
      if (Math.hypot(x - state.player.x, y - state.player.y) > 170) {
        break;
      }
    }
    state.enemySerial += 1;
    state.enemies.push({
      id: `diver-${state.enemySerial}`,
      x,
      y,
      speed: 58 + state.wave * 9 + state.rng() * 20,
      amp: 18 + state.rng() * 22,
      freq: 1.4 + state.rng() * 1.4,
      phase: state.rng() * Math.PI * 2,
      wobble: index % 2 === 0 ? 1 : -1
    });
  }

  function spawnWave(state) {
    state.enemies = [];
    const count = 4 + state.wave;
    for (let index = 0; index < count; index += 1) {
      spawnEnemy(state, index);
    }
    state.warpCharges = WARP_CHARGES;
    state.warpTimer = 0;
    state.waveDelay = -1;
    pushLog(state, 'juno.waveStart', { wave: state.wave }, 'system');
  }

  function resetPlayer(state) {
    state.player.x = W / 2;
    state.player.y = ARENA.top + (ARENA.bottom - ARENA.top) / 2;
    state.player.dirX = 0;
    state.player.dirY = 0;
    state.player.facingX = 0;
    state.player.facingY = -1;
    state.player.invulnerable = RESET_INVULNERABLE;
    state.player.warpTimer = 0;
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
      player: {
        x: W / 2,
        y: ARENA.top + (ARENA.bottom - ARENA.top) / 2,
        dirX: 0,
        dirY: 0,
        facingX: 0,
        facingY: -1,
        invulnerable: 0,
        warpTimer: 0
      },
      bullets: [],
      enemies: [],
      enemySerial: 0,
      fireCooldown: 0,
      firing: false,
      warpCharges: WARP_CHARGES,
      warpTimer: 0,
      waveDelay: -1,
      log: []
    };
    spawnWave(state);
    state.phase = 'ready';
    state.player.invulnerable = 0;
    state.log = [];
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.wave = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.bullets = [];
    state.enemySerial = 0;
    state.fireCooldown = 0;
    state.firing = false;
    state.warpCharges = WARP_CHARGES;
    state.warpTimer = 0;
    state.waveDelay = -1;
    state.log = [];
    pushLog(state, 'juno.intro', {}, 'system');
    spawnWave(state);
    return state.log.slice();
  }

  function setDirection(state, dx, dy) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.player.dirX = clamp(Math.sign(dx), -1, 1);
    state.player.dirY = clamp(Math.sign(dy), -1, 1);
    if (dx || dy) {
      const length = Math.hypot(dx, dy) || 1;
      state.player.facingX = dx / length;
      state.player.facingY = dy / length;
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
    pushLog(state, 'juno.hit', { lives: state.lives }, 'bad');
    const events = [{
      type: 'hit',
      x: state.player.x,
      y: state.player.y,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'juno.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPlayer(state);
    state.bullets = [];
    state.firing = false;
    state.fireCooldown = 0;
    return events;
  }

  function warp(state) {
    if (state.phase !== 'playing' || state.warpCharges <= 0 || state.warpTimer > 0) {
      return [];
    }
    const from = { x: state.player.x, y: state.player.y };
    let best = WARPS[0];
    let bestDistance = -1;
    WARPS.forEach((point) => {
      const distance = state.enemies.reduce((minimum, enemy) => (
        Math.min(minimum, Math.hypot(enemy.x - point.x, enemy.y - point.y))
      ), Infinity);
      if (distance > bestDistance) {
        bestDistance = distance;
        best = point;
      }
    });
    state.warpCharges -= 1;
    state.warpTimer = WARP_COOLDOWN;
    state.player.x = best.x;
    state.player.y = best.y;
    state.player.invulnerable = Math.max(state.player.invulnerable, WARP_INVULN);
    pushLog(state, 'juno.warpLog', { left: state.warpCharges }, 'good');
    return [{
      type: 'warp',
      from,
      to: { x: best.x, y: best.y },
      charges: state.warpCharges
    }];
  }

  function spawnBullet(state) {
    let dx = state.player.facingX;
    let dy = state.player.facingY;
    if (!dx && !dy) {
      dy = -1;
    }
    const length = Math.hypot(dx, dy) || 1;
    dx /= length;
    dy /= length;
    state.bullets.push({
      x: state.player.x + dx * 17,
      y: state.player.y + dy * 17,
      vx: dx * BULLET_SPEED,
      vy: dy * BULLET_SPEED,
      life: BULLET_LIFE
    });
    state.fireCooldown = FIRE_COOLDOWN;
    return [{ type: 'fire', x: state.player.x, y: state.player.y, dirX: dx, dirY: dy }];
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
      if (bullet.life <= 0
        || bullet.x < ARENA.left - 20 || bullet.x > ARENA.right + 20
        || bullet.y < ARENA.top - 20 || bullet.y > ARENA.bottom + 20) {
        continue;
      }
      let hit = null;
      for (const enemy of state.enemies) {
        if (Math.hypot(enemy.x - bullet.x, enemy.y - bullet.y) < ENEMY_RADIUS + 4) {
          hit = enemy;
          break;
        }
      }
      if (hit) {
        state.enemies = state.enemies.filter((enemy) => enemy !== hit);
        state.score += ENEMY_SCORE;
        events.push({ type: 'enemyKill', x: hit.x, y: hit.y, points: ENEMY_SCORE });
        continue;
      }
      alive.push(bullet);
    }
    state.bullets = alive;
    return events;
  }

  function updateEnemies(state, step) {
    const events = [];
    state.enemies.forEach((enemy) => {
      if (state.phase !== 'playing') {
        return;
      }
      const dx = state.player.x - enemy.x;
      const dy = state.player.y - enemy.y;
      const distance = Math.hypot(dx, dy) || 1;
      const nx = dx / distance;
      const ny = dy / distance;
      const wobble = Math.sin(state.time * enemy.freq + enemy.phase) * enemy.amp * enemy.wobble;
      enemy.x += (nx * enemy.speed - ny * wobble) * step;
      enemy.y += (ny * enemy.speed + nx * wobble) * step;
      if (enemy.x < ARENA.left - 50) {
        enemy.x = ARENA.right + 40;
      } else if (enemy.x > ARENA.right + 50) {
        enemy.x = ARENA.left - 40;
      }
      if (enemy.y < ARENA.top - 50) {
        enemy.y = ARENA.bottom + 40;
      } else if (enemy.y > ARENA.bottom + 50) {
        enemy.y = ARENA.top - 40;
      }
    });
    const caught = state.enemies.find((enemy) => (
      Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y) < PLAYER_RADIUS + ENEMY_RADIUS
    ));
    if (caught) {
      events.push(...loseLife(state, 'diver'));
    }
    return events;
  }

  function finishWave(state) {
    const bonus = WAVE_BONUS * state.wave;
    state.score += bonus;
    pushLog(state, 'juno.waveClear', { wave: state.wave, bonus }, 'good');
    const events = [{ type: 'waveClear', wave: state.wave, bonus }];
    if (state.wave >= MAX_WAVE) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'juno.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    state.waveDelay = WAVE_DELAY;
    return events;
  }

  function updateWave(state, step) {
    const events = [];
    if (state.waveDelay > 0) {
      state.waveDelay -= step;
      if (state.waveDelay <= 0) {
        state.wave += 1;
        spawnWave(state);
        events.push({ type: 'waveStart', wave: state.wave });
      }
      return events;
    }
    if (state.waveDelay < 0 && state.enemies.length === 0) {
      events.push(...finishWave(state));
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
    state.player.warpTimer = Math.max(0, state.player.warpTimer - step);
    state.warpTimer = Math.max(0, state.warpTimer - step);
    state.fireCooldown = Math.max(0, state.fireCooldown - step);
    if (state.player.dirX || state.player.dirY) {
      const length = Math.hypot(state.player.dirX, state.player.dirY) || 1;
      state.player.x = clamp(
        state.player.x + (state.player.dirX / length) * PLAYER_SPEED * step,
        ARENA.left + PLAYER_RADIUS,
        ARENA.right - PLAYER_RADIUS
      );
      state.player.y = clamp(
        state.player.y + (state.player.dirY / length) * PLAYER_SPEED * step,
        ARENA.top + PLAYER_RADIUS,
        ARENA.bottom - PLAYER_RADIUS
      );
    }
    events.push(...updateWave(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.firing && state.fireCooldown <= 0) {
      events.push(...spawnBullet(state));
    }
    events.push(...updateBullets(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateEnemies(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.waveDelay < 0 && state.enemies.length === 0) {
      events.push(...finishWave(state));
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
      bullets: state.bullets.map((bullet) => ({ ...bullet })),
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      warpCharges: state.warpCharges,
      waveDelay: state.waveDelay,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.JunoFirstCore = {
    W,
    H,
    HEADER_H,
    ARENA,
    MAX_WAVE,
    START_LIVES,
    WARP_CHARGES,
    PLAYER_RADIUS,
    ENEMY_RADIUS,
    create,
    start,
    setDirection,
    clearDirection,
    setFiring,
    warp,
    update,
    counts
  };
})();
