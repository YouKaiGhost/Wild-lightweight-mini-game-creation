(function () {
  // Lunar Lander v0.1: gravity, rotation, fuel, terrain, and three soft-landing pads. No DOM.
  const W = 800;
  const H = 600;
  const SHIP_RADIUS = 12;
  const GRAVITY = 55;
  const THRUST = 155;
  const ROTATION = 2.05;
  const FUEL_BURN = 24;
  const SAFE_VY = 46;
  const SAFE_VX = 34;
  const SAFE_ANGLE = 0.24;

  const LEVELS = [
    {
      fuel: 100,
      start: { x: 120, y: 70, vx: 35, vy: 0, angle: 0 },
      pad: { x1: 540, x2: 640, y: 450 },
      points: [
        [0, 540], [100, 500], [200, 520], [300, 470], [400, 490],
        [500, 460], [600, 480], [700, 510], [800, 540]
      ]
    },
    {
      fuel: 100,
      start: { x: 680, y: 70, vx: -35, vy: 0, angle: 0 },
      pad: { x1: 130, x2: 230, y: 420 },
      points: [
        [0, 530], [100, 470], [200, 450], [300, 480], [380, 430],
        [480, 470], [580, 500], [690, 470], [800, 520]
      ]
    },
    {
      fuel: 90,
      start: { x: 720, y: 65, vx: -30, vy: 0, angle: 0 },
      pad: { x1: 370, x2: 470, y: 375 },
      points: [
        [0, 500], [100, 450], [200, 500], [300, 440], [400, 470],
        [520, 420], [620, 470], [720, 430], [800, 490]
      ]
    }
  ];

  function create(levelIndex) {
    const index = Math.max(0, Math.min(LEVELS.length - 1, Number.isInteger(levelIndex) ? levelIndex : 0));
    const data = LEVELS[index];
    return {
      levelIndex: index,
      phase: 'ready',
      score: 0,
      lives: 3,
      ship: {
        x: data.start.x,
        y: data.start.y,
        vx: data.start.vx,
        vy: data.start.vy,
        angle: data.start.angle,
        fuel: data.fuel
      },
      pad: { ...data.pad },
      points: data.points.map((point) => ({ x: point[0], y: point[1] })),
      levelFuel: data.fuel,
      time: 0
    };
  }

  function heightAt(state, x) {
    if (x >= state.pad.x1 && x <= state.pad.x2) {
      return state.pad.y;
    }
    const points = state.points;
    if (x <= points[0].x) {
      return points[0].y;
    }
    if (x >= points[points.length - 1].x) {
      return points[points.length - 1].y;
    }
    for (let index = 0; index < points.length - 1; index += 1) {
      const left = points[index];
      const right = points[index + 1];
      if (x >= left.x && x <= right.x) {
        const t = (x - left.x) / (right.x - left.x);
        return left.y + (right.y - left.y) * t;
      }
    }
    return H;
  }

  function safeLanding(state) {
    return Math.abs(state.ship.angle) <= SAFE_ANGLE
      && state.ship.vy <= SAFE_VY
      && Math.abs(state.ship.vx) <= SAFE_VX;
  }

  function land(state) {
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.score += 100 + Math.round(state.ship.fuel * 5);
    state.phase = state.levelIndex >= LEVELS.length - 1 ? 'won' : 'landed';
  }

  function crash(state) {
    state.lives -= 1;
    state.phase = state.lives <= 0 ? 'over' : 'crashed';
  }

  function update(state, dt, input) {
    if (state.phase === 'ready') {
      if (input && (input.left || input.right || input.thrust)) {
        state.phase = 'playing';
      } else {
        return { landed: false, crashed: false, won: false };
      }
    }
    if (state.phase !== 'playing') {
      return {
        landed: state.phase === 'landed',
        crashed: state.phase === 'crashed' || state.phase === 'over',
        won: state.phase === 'won'
      };
    }

    state.time += dt;
    const ship = state.ship;
    if (input.left) {
      ship.angle -= ROTATION * dt;
    }
    if (input.right) {
      ship.angle += ROTATION * dt;
    }
    if (input.thrust && ship.fuel > 0) {
      ship.fuel = Math.max(0, ship.fuel - FUEL_BURN * dt);
      ship.vx += Math.sin(ship.angle) * THRUST * dt;
      ship.vy -= Math.cos(ship.angle) * THRUST * dt;
    }
    ship.vy += GRAVITY * dt;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    if (ship.x < -20 || ship.x > W + 20 || ship.y > H + 40) {
      crash(state);
      return { landed: false, crashed: true, won: false };
    }

    const ground = heightAt(state, ship.x);
    if (ship.y + SHIP_RADIUS >= ground) {
      const onPad = ship.x >= state.pad.x1 && ship.x <= state.pad.x2;
      if (onPad && safeLanding(state)) {
        land(state);
        return {
          landed: true,
          crashed: false,
          won: state.phase === 'won'
        };
      }
      crash(state);
      return {
        landed: false,
        crashed: true,
        won: false
      };
    }

    return { landed: false, crashed: false, won: false };
  }

  function retry(state) {
    if (state.phase !== 'crashed') {
      return false;
    }
    const next = create(state.levelIndex);
    next.score = state.score;
    next.lives = state.lives;
    next.phase = 'playing';
    Object.assign(state, next);
    return true;
  }

  function nextLevel(state) {
    if (state.phase !== 'landed') {
      return false;
    }
    const next = create(state.levelIndex + 1);
    next.score = state.score;
    next.lives = state.lives;
    next.phase = 'playing';
    Object.assign(state, next);
    return true;
  }

  window.LunarCore = {
    W,
    H,
    SHIP_RADIUS,
    GRAVITY,
    THRUST,
    SAFE_VY,
    SAFE_VX,
    SAFE_ANGLE,
    LEVELS,
    create,
    update,
    retry,
    nextLevel,
    heightAt,
    safeLanding
  };
})();
