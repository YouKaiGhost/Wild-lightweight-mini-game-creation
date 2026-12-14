(function () {
  // Zaxxon v0.1: isometric fortress run with altitude, shadows, turrets, and fuel.
  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const ARENA = { left: 80, right: 640, top: 92, bottom: 528 };
  const PLAYER_BASE_Y = 468;
  const PLAYER_X_MIN = 140;
  const PLAYER_X_MAX = 580;
  const PLAYER_SPEED = 250;
  const ALT_LEVELS = 3;
  const ALT_STEP = 30;
  const ALT_COOLDOWN = 0.16;
  const FIRE_COOLDOWN = 0.18;
  const BULLET_SPEED = 540;
  const TURRET_BULLET_SPEED = 230;
  const FUEL_MAX = 100;
  const FUEL_DRAIN = 1.3;
  const SECTOR_LENGTH = 1200;
  const MAX_SECTOR = 3;
  const START_LIVES = 3;
  const RESET_INVULNERABLE = 2.2;
  const MAX_LOG = 30;

  const TYPES = {
    low: { height: 0, width: 78, score: 50, label: 'low' },
    high: { height: 1, width: 86, score: 80, label: 'high' },
    tower: { height: 2, width: 54, score: 150, label: 'tower' },
    turret: { height: 0, width: 42, score: 100, label: 'turret' },
    fuel: { height: 1, width: 38, score: 50, label: 'fuel' }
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

  function pushLog(state, logKey, values, kind) {
    state.log.push({ key: logKey, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function pickType(state) {
    const roll = state.rng();
    if (roll < 0.28) {
      return 'low';
    }
    if (roll < 0.48) {
      return 'high';
    }
    if (roll < 0.63) {
      return 'tower';
    }
    if (roll < 0.83) {
      return 'turret';
    }
    return 'fuel';
  }

  function spawnObstacle(state) {
    const type = pickType(state);
    const spec = TYPES[type];
    state.obstacleSerial += 1;
    state.obstacles.push({
      id: `target-${state.obstacleSerial}`,
      type,
      x: 160 + state.rng() * 400,
      y: ARENA.top - 70 - state.rng() * 80,
      width: spec.width,
      height: spec.height,
      score: spec.score,
      fireTimer: 0.8 + state.rng() * 1.2
    });
  }

  function resetPlayer(state) {
    state.player.x = W / 2;
    state.player.altitude = 0;
    state.player.dirX = 0;
    state.player.dirY = 0;
    state.player.altTimer = 0;
    state.player.invulnerable = RESET_INVULNERABLE;
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      sector: 1,
      maxSector: MAX_SECTOR,
      distance: 0,
      score: 0,
      lives: START_LIVES,
      fuel: FUEL_MAX,
      time: 0,
      player: {
        x: W / 2,
        altitude: 0,
        dirX: 0,
        dirY: 0,
        altTimer: 0,
        invulnerable: 0
      },
      obstacles: [],
      bullets: [],
      enemyBullets: [],
      obstacleSerial: 0,
      spawnTimer: 1,
      fireCooldown: 0,
      firing: false,
      log: []
    };
    for (let index = 0; index < 3; index += 1) {
      spawnObstacle(state);
      state.obstacles[index].y = 160 + index * 90;
    }
    state.phase = 'ready';
    state.log = [];
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.sector = 1;
    state.distance = 0;
    state.score = 0;
    state.lives = START_LIVES;
    state.fuel = FUEL_MAX;
    state.time = 0;
    state.obstacles = [];
    state.bullets = [];
    state.enemyBullets = [];
    state.obstacleSerial = 0;
    state.spawnTimer = 0.7;
    state.fireCooldown = 0;
    state.firing = false;
    state.log = [];
    resetPlayer(state);
    state.player.invulnerable = 1.5;
    pushLog(state, 'zaxxon.intro', {}, 'system');
    pushLog(state, 'zaxxon.sectorStart', { sector: state.sector }, 'system');
    for (let index = 0; index < 2; index += 1) {
      spawnObstacle(state);
      state.obstacles[state.obstacles.length - 1].y = 170 + index * 100;
    }
    return state.log.slice();
  }

  function setDirection(state, dx, dy) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.player.dirX = clamp(Math.sign(dx), -1, 1);
    state.player.dirY = clamp(Math.sign(dy), -1, 1);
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
    pushLog(state, 'zaxxon.hit', { lives: state.lives }, 'bad');
    const events = [{
      type: 'hit',
      x: state.player.x,
      y: PLAYER_BASE_Y - state.player.altitude * ALT_STEP,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'zaxxon.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPlayer(state);
    state.fuel = Math.max(state.fuel, 55);
    state.obstacles = [];
    state.enemyBullets = [];
    state.spawnTimer = 1.1;
    return events;
  }

  function finishSector(state) {
    const bonus = 500 * state.sector;
    state.score += bonus;
    pushLog(state, 'zaxxon.sectorClear', { sector: state.sector, bonus }, 'good');
    const events = [{
      type: 'sectorClear',
      sector: state.sector,
      bonus,
      nextSector: state.sector < MAX_SECTOR ? state.sector + 1 : null
    }];
    if (state.sector >= MAX_SECTOR) {
      state.phase = 'won';
      const winBonus = 2000 + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'zaxxon.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    state.sector += 1;
    state.distance = 0;
    state.obstacles = [];
    state.enemyBullets = [];
    state.spawnTimer = 1.1;
    state.fuel = Math.min(FUEL_MAX, state.fuel + 25);
    state.player.altitude = 1;
    state.player.invulnerable = 1.6;
    pushLog(state, 'zaxxon.sectorStart', { sector: state.sector }, 'system');
    events.push({ type: 'sectorStart', sector: state.sector });
    return events;
  }

  function firePlayer(state) {
    state.bullets.push({
      x: state.player.x - 13,
      y: PLAYER_BASE_Y - state.player.altitude * ALT_STEP - 12,
      vx: 0,
      vy: -BULLET_SPEED,
      life: 1.1
    });
    state.bullets.push({
      x: state.player.x + 13,
      y: PLAYER_BASE_Y - state.player.altitude * ALT_STEP - 12,
      vx: 0,
      vy: -BULLET_SPEED,
      life: 1.1
    });
    state.fireCooldown = FIRE_COOLDOWN;
    return [{
      type: 'fire',
      x: state.player.x,
      y: PLAYER_BASE_Y - state.player.altitude * ALT_STEP
    }];
  }

  function updatePlayer(state, step) {
    const events = [];
    if (state.player.dirX) {
      state.player.x = clamp(
        state.player.x + state.player.dirX * PLAYER_SPEED * step,
        PLAYER_X_MIN,
        PLAYER_X_MAX
      );
    }
    state.player.altTimer = Math.max(0, state.player.altTimer - step);
    if (state.player.dirY && state.player.altTimer <= 0) {
      const next = clamp(state.player.altitude - state.player.dirY, 0, ALT_LEVELS - 1);
      if (next !== state.player.altitude) {
        state.player.altitude = next;
        state.player.altTimer = ALT_COOLDOWN;
        events.push({ type: 'altitude', altitude: state.player.altitude });
      }
    }
    return events;
  }

  function updateObstacles(state, step) {
    const events = [];
    const speed = 96 + state.sector * 16;
    state.distance += speed * step;
    state.spawnTimer -= step;
    if (state.spawnTimer <= 0) {
      spawnObstacle(state);
      state.spawnTimer = 1.05 - state.sector * 0.08 + state.rng() * 0.3;
    }
    const alive = [];
    state.obstacles.forEach((obstacle) => {
      obstacle.y += speed * step;
      if (obstacle.y > ARENA.bottom + 50) {
        return;
      }
      if (obstacle.type === 'turret') {
        obstacle.fireTimer -= step;
        if (obstacle.fireTimer <= 0 && obstacle.y > ARENA.top && obstacle.y < PLAYER_BASE_Y - 40) {
          const dx = state.player.x - obstacle.x;
          const dy = PLAYER_BASE_Y - obstacle.y;
          const length = Math.hypot(dx, dy) || 1;
          state.enemyBullets.push({
            x: obstacle.x,
            y: obstacle.y + 8,
            vx: (dx / length) * TURRET_BULLET_SPEED,
            vy: (dy / length) * TURRET_BULLET_SPEED,
            life: 4
          });
          obstacle.fireTimer = 1.5 + state.rng() * 0.8;
          events.push({ type: 'turretFire', x: obstacle.x, y: obstacle.y });
        }
      }
      const overlapX = Math.abs(state.player.x - obstacle.x) < obstacle.width / 2 + 12;
      const overlapY = Math.abs(PLAYER_BASE_Y - obstacle.y) < 22;
      if (overlapX && overlapY) {
        if (obstacle.type === 'fuel') {
          if (state.player.altitude === 1) {
            state.fuel = Math.min(FUEL_MAX, state.fuel + 30);
            state.score += obstacle.score;
            events.push({ type: 'fuel', x: obstacle.x, y: obstacle.y, points: obstacle.score });
            return;
          }
        } else if (state.player.altitude <= obstacle.height) {
          events.push(...loseLife(state, obstacle.type));
          return;
        }
      }
      alive.push(obstacle);
    });
    state.obstacles = alive;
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
      if (bullet.life <= 0 || bullet.y < ARENA.top - 20) {
        continue;
      }
      let hit = null;
      for (const obstacle of state.obstacles) {
        if (Math.abs(bullet.x - obstacle.x) < obstacle.width / 2 + 4
          && Math.abs(bullet.y - obstacle.y) < 20) {
          hit = obstacle;
          break;
        }
      }
      if (hit) {
        state.obstacles = state.obstacles.filter((obstacle) => obstacle !== hit);
        state.score += hit.score;
        events.push({
          type: 'targetKill',
          x: hit.x,
          y: hit.y,
          target: hit.type,
          points: hit.score
        });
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
    const shipY = PLAYER_BASE_Y - state.player.altitude * ALT_STEP;
    for (const bullet of state.enemyBullets) {
      if (state.phase !== 'playing') {
        break;
      }
      bullet.x += bullet.vx * step;
      bullet.y += bullet.vy * step;
      bullet.life -= step;
      if (bullet.life <= 0 || bullet.y > ARENA.bottom + 30) {
        continue;
      }
      if (Math.hypot(bullet.x - state.player.x, bullet.y - shipY) < 18) {
        const lifeEvents = loseLife(state, 'turret');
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

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    const events = [];
    state.time += step;
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    state.fireCooldown = Math.max(0, state.fireCooldown - step);
    state.fuel = Math.max(0, state.fuel - FUEL_DRAIN * step);
    if (state.fuel <= 0) {
      events.push(...loseLife(state, 'fuel'));
      state.fuel = 65;
      if (state.phase !== 'playing') {
        return events;
      }
    }
    events.push(...updatePlayer(state, step));
    if (state.firing && state.fireCooldown <= 0) {
      events.push(...firePlayer(state));
    }
    events.push(...updateObstacles(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateBullets(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateEnemyBullets(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.distance >= SECTOR_LENGTH) {
      events.push(...finishSector(state));
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      sector: state.sector,
      maxSector: state.maxSector,
      distance: state.distance,
      sectorProgress: Math.min(1, state.distance / SECTOR_LENGTH),
      score: state.score,
      lives: state.lives,
      fuel: state.fuel,
      maxFuel: FUEL_MAX,
      time: state.time,
      player: { ...state.player },
      shipY: PLAYER_BASE_Y - state.player.altitude * ALT_STEP,
      groundY: PLAYER_BASE_Y,
      obstacles: state.obstacles.map((obstacle) => ({ ...obstacle })),
      bullets: state.bullets.map((bullet) => ({ ...bullet })),
      enemyBullets: state.enemyBullets.map((bullet) => ({ ...bullet })),
      firing: state.firing,
      fireCooldown: state.fireCooldown,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.ZaxxonCore = {
    W,
    H,
    HEADER_H,
    ARENA,
    PLAYER_BASE_Y,
    PLAYER_X_MIN,
    PLAYER_X_MAX,
    ALT_LEVELS,
    ALT_STEP,
    FUEL_MAX,
    SECTOR_LENGTH,
    MAX_SECTOR,
    START_LIVES,
    create,
    start,
    setDirection,
    clearDirection,
    setFiring,
    update,
    counts
  };
})();
