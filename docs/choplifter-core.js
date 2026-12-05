(function () {
  // Choplifter v0.1: a side-view rescue loop with capacity, tanks, and a best time. No DOM.
  const W = 900;
  const H = 500;
  const GROUND = 430;
  const HELI_RADIUS = 20;
  const BASE_X = 110;
  const CAPACITY = 4;
  const TOTAL = 8;
  const ACCEL = 520;
  const MAX_SPEED = 225;
  const TANK_RANGE = 520;
  const BULLET_SPEED = 160;
  const BULLET_DAMAGE = 18;

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeClusters() {
    return [
      { id: 'north', x: 620, count: 4 },
      { id: 'south', x: 780, count: 4 }
    ];
  }

  function makeTanks() {
    return [
      { id: 'west', x: 500, cooldown: 1.8 },
      { id: 'east', x: 840, cooldown: 2.6 }
    ];
  }

  function create(seed) {
    return {
      seed: Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0),
      phase: 'ready',
      x: BASE_X,
      y: GROUND - HELI_RADIUS,
      vx: 0,
      vy: 0,
      landed: true,
      health: 100,
      rescued: 0,
      carrying: 0,
      clusters: makeClusters(),
      tanks: makeTanks(),
      bullets: [],
      time: 0,
      finishTime: 0,
      rng: makeRng(Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0))
    };
  }

  function start(state) {
    state.phase = 'playing';
    state.x = BASE_X;
    state.y = GROUND - HELI_RADIUS;
    state.vx = 0;
    state.vy = 0;
    state.landed = true;
    state.health = 100;
    state.rescued = 0;
    state.carrying = 0;
    state.clusters = makeClusters();
    state.tanks = makeTanks();
    state.bullets = [];
    state.time = 0;
    state.finishTime = 0;
    return { ok: true, events: [{ type: 'start' }] };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function distance(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  function tryRescue(state, events) {
    if (!state.landed) {
      return;
    }
    if (Math.abs(state.x - BASE_X) < 60 && state.carrying > 0) {
      state.rescued += state.carrying;
      const dropped = state.carrying;
      state.carrying = 0;
      events.push({
        type: 'drop',
        count: dropped,
        rescued: state.rescued,
        x: BASE_X
      });
      if (state.rescued >= TOTAL) {
        state.phase = 'won';
        state.finishTime = state.time;
        events.push({
          type: 'win',
          rescued: state.rescued,
          time: state.finishTime
        });
      }
      return;
    }
    if (state.carrying >= CAPACITY) {
      return;
    }
    for (let index = 0; index < state.clusters.length; index += 1) {
      const cluster = state.clusters[index];
      if (cluster.count <= 0) {
        continue;
      }
      if (distance(state.x, state.y, cluster.x, GROUND - HELI_RADIUS) < 58) {
        const take = Math.min(cluster.count, CAPACITY - state.carrying);
        if (take > 0) {
          cluster.count -= take;
          state.carrying += take;
          events.push({
            type: 'pickup',
            count: take,
            cluster: cluster.id,
            carrying: state.carrying,
            x: cluster.x
          });
        }
        return;
      }
    }
  }

  function update(state, dt, input) {
    const events = [];
    if (state.phase !== 'playing') {
      return { events, phase: state.phase };
    }
    const step = Math.min(dt, 0.05);
    state.time += step;

    const ax = (input && input.right ? 1 : 0) - (input && input.left ? 1 : 0);
    const ay = (input && input.down ? 1 : 0) - (input && input.up ? 1 : 0);
    state.vx += ax * ACCEL * step;
    state.vy += ay * ACCEL * step;
    const drag = Math.pow(0.08, step);
    state.vx *= drag;
    state.vy *= drag;
    state.vx = clamp(state.vx, -MAX_SPEED, MAX_SPEED);
    state.vy = clamp(state.vy, -MAX_SPEED, MAX_SPEED);
    state.x = clamp(state.x + state.vx * step, 30, W - 30);
    state.y = clamp(state.y + state.vy * step, 45, GROUND - HELI_RADIUS);

    if (state.y >= GROUND - HELI_RADIUS && state.vy >= 0) {
      state.y = GROUND - HELI_RADIUS;
      state.vy = 0;
      state.landed = true;
    } else {
      state.landed = false;
    }

    tryRescue(state, events);
    if (state.phase !== 'playing') {
      return { events, phase: state.phase };
    }

    state.tanks.forEach((tank) => {
      tank.cooldown -= step;
      if (tank.cooldown > 0) {
        return;
      }
      const dist = distance(state.x, state.y, tank.x, GROUND - 30);
      if (state.x > 200 && dist < TANK_RANGE) {
        const angle = Math.atan2((GROUND - 30) - state.y, tank.x - state.x);
        state.bullets.push({
          x: tank.x,
          y: GROUND - 30,
          vx: Math.cos(angle) * BULLET_SPEED,
          vy: Math.sin(angle) * BULLET_SPEED,
          life: 4.5,
          tank: tank.id
        });
        events.push({ type: 'shot', x: tank.x, y: GROUND - 30, tank: tank.id });
        tank.cooldown = 2.2 + state.rng() * 0.8;
      } else {
        tank.cooldown = 0.5;
      }
    });

    const survivors = [];
    state.bullets.forEach((bullet) => {
      bullet.life -= step;
      if (bullet.life <= 0) {
        return;
      }
      bullet.x += bullet.vx * step;
      bullet.y += bullet.vy * step;
      if (bullet.x < -30 || bullet.x > W + 30 || bullet.y < -30 || bullet.y > H + 30) {
        return;
      }
      if (distance(bullet.x, bullet.y, state.x, state.y) < HELI_RADIUS + 4) {
        state.health = Math.max(0, state.health - BULLET_DAMAGE);
        events.push({ type: 'hit', health: state.health, x: state.x, y: state.y });
        if (state.health <= 0) {
          state.phase = 'lost';
          events.push({ type: 'lose', rescued: state.rescued });
        }
        return;
      }
      survivors.push(bullet);
    });
    state.bullets = survivors;

    return { events, phase: state.phase, landed: state.landed };
  }

  function counts(state) {
    return {
      phase: state.phase,
      x: state.x,
      y: state.y,
      vx: state.vx,
      vy: state.vy,
      landed: state.landed,
      health: state.health,
      rescued: state.rescued,
      carrying: state.carrying,
      capacity: CAPACITY,
      total: TOTAL,
      time: state.time,
      finishTime: state.finishTime,
      clusters: state.clusters.map((cluster) => ({
        id: cluster.id,
        x: cluster.x,
        count: cluster.count
      })),
      bullets: state.bullets.length,
      baseX: BASE_X
    };
  }

  window.ChoplifterCore = {
    W,
    H,
    GROUND,
    HELI_RADIUS,
    BASE_X,
    CAPACITY,
    TOTAL,
    TANK_RANGE,
    BULLET_SPEED,
    BULLET_DAMAGE,
    create,
    start,
    update,
    counts
  };
})();
