(function () {
  // Missile Command v0.1: three waves of incoming trails, six cities, three limited batteries. No DOM.
  const W = 720;
  const H = 520;
  const GROUND = 470;
  const SHOT_SPEED = 540;
  const EXPLOSION_TIME = 0.7;
  const EXPLOSION_RADIUS = 64;
  const IMPACT_RADIUS = 30;
  const WAVES = [
    { count: 10, speed: 58, interval: 0.95 },
    { count: 13, speed: 68, interval: 0.85 },
    { count: 16, speed: 78, interval: 0.75 }
  ];
  const CITY_X = [70, 186, 302, 418, 534, 650];
  const BATTERY_X = [128, 360, 592];

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCities() {
    return CITY_X.map((x, index) => ({ x, index, alive: true }));
  }

  function makeBatteries() {
    return BATTERY_X.map((x, index) => ({ x, index, alive: true, ammo: 10 }));
  }

  function startWave(state, index) {
    state.waveIndex = index;
    state.phase = 'playing';
    state.spawnRemaining = WAVES[index].count;
    state.spawnTimer = 1.15;
    state.intermissionTimer = 0;
    state.enemies = [];
    state.interceptors = [];
    state.explosions = [];
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      phase: 'playing',
      waveIndex: 0,
      score: 0,
      cities: makeCities(),
      batteries: makeBatteries(),
      enemies: [],
      interceptors: [],
      explosions: [],
      spawnRemaining: 0,
      spawnTimer: 0,
      intermissionTimer: 0,
      time: 0,
      rng: makeRng(actualSeed)
    };
    startWave(state, 0);
    return state;
  }

  function aliveCities(state) {
    return state.cities.filter((city) => city.alive).length;
  }

  function totalAmmo(state) {
    return state.batteries.reduce((sum, battery) => sum + (battery.alive ? battery.ammo : 0), 0);
  }

  function createExplosion(state, x, y, radius, duration, kind) {
    state.explosions.push({
      x,
      y,
      radius,
      duration,
      kind,
      time: 0
    });
  }

  function nearestBattery(state, x) {
    let best = null;
    let bestDistance = Infinity;
    state.batteries.forEach((battery) => {
      if (!battery.alive || battery.ammo <= 0) {
        return;
      }
      const distance = Math.abs(battery.x - x);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = battery;
      }
    });
    return best;
  }

  function fireAt(state, x, y) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'notPlaying', events: [] };
    }
    const battery = nearestBattery(state, x);
    if (!battery) {
      return { ok: false, error: 'noAmmo', events: [] };
    }
    const targetX = Math.max(8, Math.min(W - 8, x));
    const targetY = Math.max(12, Math.min(GROUND - 8, y));
    battery.ammo -= 1;
    const distance = Math.hypot(targetX - battery.x, targetY - 440);
    const duration = Math.max(0.12, distance / SHOT_SPEED);
    state.interceptors.push({
      x0: battery.x,
      y0: 440,
      x1: targetX,
      y1: targetY,
      t: 0,
      duration
    });
    return {
      ok: true,
      events: [{ type: 'fire', battery: battery.index, x: targetX, y: targetY }]
    };
  }

  function spawnEnemy(state) {
    const targets = [];
    state.cities.forEach((city) => {
      if (city.alive) {
        targets.push({ type: 'city', index: city.index, x: city.x });
      }
    });
    state.batteries.forEach((battery) => {
      if (battery.alive) {
        targets.push({ type: 'battery', index: battery.index, x: battery.x });
      }
    });
    if (targets.length === 0) {
      return;
    }
    const target = targets[Math.floor(state.rng() * targets.length)];
    const x0 = 24 + state.rng() * (W - 48);
    const y0 = 16;
    const speed = WAVES[state.waveIndex].speed * (0.9 + state.rng() * 0.25);
    const distance = Math.hypot(target.x - x0, GROUND - y0);
    state.enemies.push({
      x0,
      y0,
      x1: target.x,
      y1: GROUND,
      targetType: target.type,
      targetIndex: target.index,
      t: 0,
      duration: Math.max(3, distance / speed)
    });
  }

  function impact(state, enemy, events) {
    createExplosion(state, enemy.x1, enemy.y1, IMPACT_RADIUS, 0.55, 'impact');
    if (enemy.targetType === 'city') {
      const city = state.cities[enemy.targetIndex];
      if (city && city.alive) {
        city.alive = false;
        events.push({ type: 'cityLost', index: city.index });
      }
    } else {
      const battery = state.batteries[enemy.targetIndex];
      if (battery && battery.alive) {
        battery.alive = false;
        battery.ammo = 0;
        events.push({ type: 'batteryLost', index: battery.index });
      }
    }
    if (aliveCities(state) === 0) {
      state.phase = 'over';
      events.push({ type: 'gameOver' });
    }
  }

  function explosionRadius(explosion) {
    const progress = Math.min(1, explosion.time / explosion.duration);
    if (progress < 0.35) {
      return explosion.radius * (progress / 0.35);
    }
    return explosion.radius * Math.max(0, 1 - (progress - 0.35) / 0.65);
  }

  function update(state, dt) {
    const events = [];
    if (state.phase === 'intermission') {
      state.intermissionTimer -= dt;
      if (state.intermissionTimer <= 0) {
        if (state.waveIndex + 1 >= WAVES.length) {
          state.phase = 'won';
          state.score += 200 + aliveCities(state) * 50;
          events.push({ type: 'win', score: state.score });
        } else {
          startWave(state, state.waveIndex + 1);
          events.push({ type: 'waveStart', wave: state.waveIndex + 1 });
        }
      }
      return { events, phase: state.phase };
    }
    if (state.phase !== 'playing') {
      return { events, phase: state.phase };
    }

    state.time += dt;
    state.spawnTimer -= dt;
    if (state.spawnRemaining > 0 && state.spawnTimer <= 0) {
      spawnEnemy(state);
      state.spawnRemaining -= 1;
      state.spawnTimer = WAVES[state.waveIndex].interval;
    }

    state.interceptors.forEach((shot) => {
      shot.t += dt / shot.duration;
    });
    const arrived = state.interceptors.filter((shot) => shot.t >= 1);
    state.interceptors = state.interceptors.filter((shot) => shot.t < 1);
    arrived.forEach((shot) => {
      createExplosion(state, shot.x1, shot.y1, EXPLOSION_RADIUS, EXPLOSION_TIME, 'intercept');
    });

    state.explosions.forEach((explosion) => {
      explosion.time += dt;
    });

    const destroyed = new Set();
    state.explosions.forEach((explosion) => {
      const radius = explosionRadius(explosion);
      if (radius <= 0) {
        return;
      }
      state.enemies.forEach((enemy, index) => {
        if (destroyed.has(index)) {
          return;
        }
        const progress = Math.min(1, enemy.t);
        const ex = enemy.x0 + (enemy.x1 - enemy.x0) * progress;
        const ey = enemy.y0 + (enemy.y1 - enemy.y0) * progress;
        if (Math.hypot(ex - explosion.x, ey - explosion.y) <= radius) {
          destroyed.add(index);
          state.score += 25;
          events.push({ type: 'intercept', index });
        }
      });
    });
    if (destroyed.size > 0) {
      state.enemies = state.enemies.filter((enemy, index) => !destroyed.has(index));
    }
    state.explosions = state.explosions.filter((explosion) => explosion.time < explosion.duration);

    state.enemies.forEach((enemy) => {
      enemy.t += dt / enemy.duration;
    });
    const arrivedEnemies = state.enemies.filter((enemy) => enemy.t >= 1);
    state.enemies = state.enemies.filter((enemy) => enemy.t < 1);
    arrivedEnemies.forEach((enemy) => {
      impact(state, enemy, events);
    });

    if (state.phase === 'over') {
      return { events, phase: state.phase };
    }

    if (aliveCities(state) === 0) {
      state.phase = 'over';
      events.push({ type: 'gameOver' });
      return { events, phase: state.phase };
    }

    if (state.spawnRemaining === 0 && state.enemies.length === 0
      && state.interceptors.length === 0 && state.explosions.length === 0) {
      const bonus = aliveCities(state) * 25;
      state.score += bonus;
      events.push({ type: 'waveClear', wave: state.waveIndex, bonus });
      if (state.waveIndex >= WAVES.length - 1) {
        state.phase = 'won';
        state.score += 200 + aliveCities(state) * 50;
        events.push({ type: 'win', score: state.score });
      } else {
        state.phase = 'intermission';
        state.intermissionTimer = 1.6;
      }
    }

    return {
      events,
      phase: state.phase,
      won: state.phase === 'won',
      over: state.phase === 'over'
    };
  }

  function counts(state) {
    return {
      cities: aliveCities(state),
      ammo: totalAmmo(state),
      incoming: state.spawnRemaining + state.enemies.length,
      wave: state.waveIndex + 1,
      totalWaves: WAVES.length
    };
  }

  window.MissileCore = {
    W,
    H,
    GROUND,
    WAVES,
    CITY_X,
    BATTERY_X,
    create,
    update,
    fireAt,
    counts,
    aliveCities,
    totalAmmo,
    explosionRadius
  };
})();
