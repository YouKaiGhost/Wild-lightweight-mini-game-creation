(function () {
  // Asteroids v0.1: wrap-around vector ship, splitting rocks, waves. No DOM.
  const W = 800;
  const H = 600;
  const SHIP_RADIUS = 15;
  const SHIP_TURN = 4.1;
  const SHIP_THRUST = 250;
  const SHIP_DRAG = 0.992;
  const BULLET_SPEED = 540;
  const BULLET_LIFE = 1.05;
  const BULLET_COOLDOWN = 0.2;
  const MAX_BULLETS = 4;
  const ASTEROID_RADII = { 3: 54, 2: 31, 1: 18 };
  const ASTEROID_SCORES = { 3: 20, 2: 50, 1: 100 };

  function wrap(value, limit) {
    if (value < 0) {
      return value + limit;
    }
    if (value > limit) {
      return value - limit;
    }
    return value;
  }

  function wrapDistance(a, b) {
    let dx = Math.abs(a.x - b.x);
    let dy = Math.abs(a.y - b.y);
    dx = Math.min(dx, W - dx);
    dy = Math.min(dy, H - dy);
    return Math.hypot(dx, dy);
  }

  function makeShape(rngSeed) {
    const shape = [];
    let seed = rngSeed;
    for (let index = 0; index < 12; index += 1) {
      seed = (seed * 16807) % 2147483647;
      shape.push(0.76 + (seed / 2147483647) * 0.34);
    }
    return shape;
  }

  function makeAsteroid(size, x, y, speedAngle, speed, seed) {
    const radius = ASTEROID_RADII[size];
    return {
      size,
      x,
      y,
      vx: Math.cos(speedAngle) * speed,
      vy: Math.sin(speedAngle) * speed,
      radius,
      angle: speedAngle,
      spin: (Math.random() - 0.5) * 1.4,
      shape: makeShape(seed || Math.floor(Math.random() * 2147483000) + 1)
    };
  }

  function spawnWave(state, count) {
    const rocks = [];
    for (let index = 0; index < count; index += 1) {
      let x = 0;
      let y = 0;
      let attempts = 0;
      do {
        x = 60 + Math.random() * (W - 120);
        y = 60 + Math.random() * (H - 120);
        attempts += 1;
      } while (Math.hypot(x - W / 2, y - H / 2) < 190 && attempts < 40);
      const angle = Math.random() * Math.PI * 2;
      const speed = 18 + Math.random() * 38 + state.wave * 4;
      rocks.push(makeAsteroid(3, x, y, angle, speed, Math.floor(Math.random() * 2147483000) + 1));
    }
    return rocks;
  }

  function create() {
    const state = {
      phase: 'ready',
      time: 0,
      wave: 1,
      score: 0,
      lives: 3,
      ship: {
        x: W / 2,
        y: H / 2,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        cooldown: 0,
        invuln: 1.5
      },
      asteroids: [],
      bullets: [],
      waveTimer: 0,
      hitFlash: 0
    };
    state.asteroids = spawnWave(state, 4);
    return state;
  }

  function start(state) {
    if (state.phase === 'ready') {
      state.phase = 'running';
      if (state.asteroids.length === 0) {
        state.asteroids = spawnWave(state, 4);
      }
      state.ship.invuln = 1.5;
    }
  }

  function fire(state) {
    if (state.phase === 'ready') {
      start(state);
    }
    const ship = state.ship;
    if (state.phase !== 'running' || ship.cooldown > 0 || state.bullets.length >= MAX_BULLETS) {
      return false;
    }
    state.bullets.push({
      x: ship.x + Math.cos(ship.angle) * (SHIP_RADIUS + 4),
      y: ship.y + Math.sin(ship.angle) * (SHIP_RADIUS + 4),
      vx: Math.cos(ship.angle) * BULLET_SPEED + ship.vx * 0.35,
      vy: Math.sin(ship.angle) * BULLET_SPEED + ship.vy * 0.35,
      life: BULLET_LIFE
    });
    ship.cooldown = BULLET_COOLDOWN;
    return true;
  }

  function splitAsteroid(state, asteroid) {
    if (asteroid.size <= 1) {
      return;
    }
    const childSize = asteroid.size - 1;
    const baseAngle = Math.atan2(asteroid.vy, asteroid.vx);
    const speed = Math.hypot(asteroid.vx, asteroid.vy) + 18;
    for (let index = 0; index < 2; index += 1) {
      const angle = baseAngle + (index === 0 ? -0.8 : 0.8) + (Math.random() - 0.5) * 0.5;
      state.asteroids.push(makeAsteroid(
        childSize,
        wrap(asteroid.x + Math.cos(angle) * 8, W),
        wrap(asteroid.y + Math.sin(angle) * 8, H),
        angle,
        speed,
        Math.floor(Math.random() * 2147483000) + 1
      ));
    }
  }

  function resetShip(state) {
    state.ship.x = W / 2;
    state.ship.y = H / 2;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = -Math.PI / 2;
    state.ship.invuln = 2.4;
    state.ship.cooldown = 0;
  }

  function update(state, dt, input) {
    if (state.phase === 'ready') {
      if (input && (input.left || input.right || input.thrust || input.fire)) {
        start(state);
      } else {
        return { gameOver: false, waveClear: false };
      }
    }

    if (state.phase === 'waveclear') {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        state.wave += 1;
        state.asteroids = spawnWave(state, Math.min(8, 4 + state.wave - 1));
        state.bullets = [];
        state.phase = 'running';
        state.ship.invuln = Math.max(state.ship.invuln, 1.2);
      }
      return { gameOver: false, waveClear: true };
    }

    if (state.phase !== 'running') {
      return { gameOver: state.phase === 'over', waveClear: false };
    }

    state.time += dt;
    state.hitFlash = Math.max(0, state.hitFlash - dt);
    const ship = state.ship;
    ship.cooldown = Math.max(0, ship.cooldown - dt);
    ship.invuln = Math.max(0, ship.invuln - dt);

    if (input.left) {
      ship.angle -= SHIP_TURN * dt;
    }
    if (input.right) {
      ship.angle += SHIP_TURN * dt;
    }
    if (input.thrust) {
      ship.vx += Math.cos(ship.angle) * SHIP_THRUST * dt;
      ship.vy += Math.sin(ship.angle) * SHIP_THRUST * dt;
    }

    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 330) {
      ship.vx = (ship.vx / speed) * 330;
      ship.vy = (ship.vy / speed) * 330;
    }
    ship.vx *= SHIP_DRAG;
    ship.vy *= SHIP_DRAG;
    ship.x = wrap(ship.x + ship.vx * dt, W);
    ship.y = wrap(ship.y + ship.vy * dt, H);

    if (input.fire) {
      fire(state);
    }

    state.bullets.forEach((bullet) => {
      bullet.x = wrap(bullet.x + bullet.vx * dt, W);
      bullet.y = wrap(bullet.y + bullet.vy * dt, H);
      bullet.life -= dt;
    });
    state.bullets = state.bullets.filter((bullet) => bullet.life > 0);

    state.asteroids.forEach((asteroid) => {
      asteroid.x = wrap(asteroid.x + asteroid.vx * dt, W);
      asteroid.y = wrap(asteroid.y + asteroid.vy * dt, H);
      asteroid.angle += asteroid.spin * dt;
    });

    state.bullets.forEach((bullet) => {
      if (bullet.gone) {
        return;
      }
      const hit = state.asteroids.find((asteroid) => (
        !asteroid.gone && wrapDistance(bullet, asteroid) < asteroid.radius + 2
      ));
      if (!hit) {
        return;
      }
      bullet.gone = true;
      hit.gone = true;
      state.score += ASTEROID_SCORES[hit.size];
      splitAsteroid(state, hit);
    });
    state.bullets = state.bullets.filter((bullet) => !bullet.gone && bullet.life > 0);
    state.asteroids = state.asteroids.filter((asteroid) => !asteroid.gone);

    if (ship.invuln <= 0) {
      const hit = state.asteroids.find((asteroid) => (
        wrapDistance(ship, asteroid) < asteroid.radius + SHIP_RADIUS
      ));
      if (hit) {
        state.lives -= 1;
        state.hitFlash = 0.4;
        state.bullets = [];
        if (state.lives <= 0) {
          state.phase = 'over';
        } else {
          resetShip(state);
        }
      }
    }

    if (state.phase === 'over') {
      return { gameOver: true, waveClear: false };
    }

    if (state.asteroids.length === 0) {
      state.phase = 'waveclear';
      state.waveTimer = 1.8;
      state.bullets = [];
      return { gameOver: false, waveClear: true };
    }

    return { gameOver: false, waveClear: false };
  }

  function activeAsteroids(state) {
    return state.asteroids.filter((asteroid) => !asteroid.gone);
  }

  window.AsteroidsCore = {
    W,
    H,
    SHIP_RADIUS,
    ASTEROID_RADII,
    ASTEROID_SCORES,
    create,
    start,
    fire,
    update,
    activeAsteroids,
    wrapDistance
  };
})();
