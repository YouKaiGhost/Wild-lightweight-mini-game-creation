(function () {
  // Excitebike v0.1: a two-lap side-view time trial with ramps, pitch control, and engine heat. No DOM.
  const W = 900;
  const H = 500;
  const LAPS = 2;
  const LAP_LENGTH = 1800;
  const TOTAL_LENGTH = LAP_LENGTH * LAPS;
  const START_X = 60;
  const MAX_SPEED = 260;
  const GRAVITY = 620;
  const WHEEL_RADIUS = 11;
  const LAUNCH_MIN_SPEED = 110;
  const LANDING_TOLERANCE = 0.55;
  const POINTS = [
    { x: 0, y: 470 },
    { x: 160, y: 470 },
    { x: 260, y: 450 },
    { x: 340, y: 410 },
    { x: 400, y: 370 },
    { x: 470, y: 470 },
    { x: 620, y: 470 },
    { x: 680, y: 440 },
    { x: 740, y: 440 },
    { x: 790, y: 400 },
    { x: 850, y: 470 },
    { x: 1000, y: 470 },
    { x: 1060, y: 440 },
    { x: 1120, y: 440 },
    { x: 1180, y: 395 },
    { x: 1250, y: 470 },
    { x: 1400, y: 470 },
    { x: 1470, y: 430 },
    { x: 1530, y: 430 },
    { x: 1590, y: 380 },
    { x: 1650, y: 470 },
    { x: 1800, y: 470 }
  ];

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function localX(x) {
    const wrapped = ((x % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
    return wrapped;
  }

  function pointIndexAt(x) {
    const lx = localX(x);
    for (let index = 0; index < POINTS.length - 1; index += 1) {
      if (lx <= POINTS[index + 1].x) {
        return index;
      }
    }
    return POINTS.length - 2;
  }

  function groundAt(x) {
    const lx = localX(x);
    const index = pointIndexAt(lx);
    const a = POINTS[index];
    const b = POINTS[index + 1];
    const span = b.x - a.x;
    if (span <= 0) {
      return b.y;
    }
    const t = clamp((lx - a.x) / span, 0, 1);
    return a.y + (b.y - a.y) * t;
  }

  function slopeAt(x) {
    const index = pointIndexAt(x);
    const a = POINTS[index];
    const b = POINTS[index + 1];
    return (b.y - a.y) / (b.x - a.x);
  }

  function angleAt(x) {
    return Math.atan(slopeAt(x));
  }

  function normalizeAngle(angle) {
    let value = angle;
    while (value > Math.PI) {
      value -= Math.PI * 2;
    }
    while (value < -Math.PI) {
      value += Math.PI * 2;
    }
    return value;
  }

  function create(seed) {
    return {
      seed: Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0),
      phase: 'ready',
      time: 0,
      x: START_X,
      y: groundAt(START_X),
      speed: 0,
      vy: 0,
      pitch: 0,
      grounded: true,
      airTime: 0,
      heat: 0,
      overheated: false,
      overheatTimer: 0,
      crashTimer: 0,
      crashes: 0,
      lap: 1,
      finishTime: 0
    };
  }

  function start(state) {
    state.phase = 'racing';
    state.time = 0;
    state.x = START_X;
    state.y = groundAt(START_X);
    state.speed = 0;
    state.vy = 0;
    state.pitch = 0;
    state.grounded = true;
    state.airTime = 0;
    state.heat = 0;
    state.overheated = false;
    state.overheatTimer = 0;
    state.crashTimer = 0;
    state.crashes = 0;
    state.lap = 1;
    state.finishTime = 0;
    return { ok: true, events: [{ type: 'start' }] };
  }

  function findLaunch(state, fromX, toX) {
    if (!state.grounded || state.speed < LAUNCH_MIN_SPEED) {
      return null;
    }
    const from = localX(fromX);
    const to = localX(toX);
    if (to < from) {
      return null;
    }
    for (let index = 1; index < POINTS.length - 1; index += 1) {
      const point = POINTS[index];
      if (from < point.x && point.x <= to) {
        const incoming = (point.y - POINTS[index - 1].y) / (point.x - POINTS[index - 1].x);
        const outgoing = (POINTS[index + 1].y - point.y) / (POINTS[index + 1].x - point.x);
        if (incoming < -0.3 && outgoing - incoming > 0.7) {
          return {
            y: point.y,
            vy: state.speed * incoming * 1.6,
            pitch: Math.atan(incoming)
          };
        }
      }
    }
    return null;
  }

  function update(state, dt, input) {
    const events = [];
    if (state.phase !== 'racing') {
      return { events, phase: state.phase };
    }
    const step = Math.min(dt, 0.05);
    state.time += step;

    const throttle = Boolean(input && input.throttle);
    const brake = Boolean(input && input.brake);
    const leanLeft = Boolean(input && input.leanLeft);
    const leanRight = Boolean(input && input.leanRight);
    const lean = (leanRight ? 1 : 0) - (leanLeft ? 1 : 0);
    const wasAirborne = !state.grounded;

    if (state.crashTimer > 0) {
      state.crashTimer = Math.max(0, state.crashTimer - step);
      state.speed = Math.max(0, state.speed - 170 * step);
      state.pitch += (0 - state.pitch) * Math.min(1, 7 * step);
    } else if (state.overheated) {
      state.overheatTimer = Math.max(0, state.overheatTimer - step);
      state.speed = Math.max(0, state.speed - 75 * step);
      state.heat = Math.max(0, state.heat - 34 * step);
      if (state.overheatTimer <= 0) {
        state.overheated = false;
        state.heat = Math.min(state.heat, 35);
        events.push({ type: 'cooled' });
      }
    } else {
      if (throttle) {
        const power = state.heat > 78 ? 0.5 : 1;
        state.speed += (wasAirborne ? 70 : 150) * power * step;
        state.heat += (wasAirborne ? 9 : 22) * step;
      } else {
        state.heat = Math.max(0, state.heat - 18 * step);
        state.speed -= 16 * step;
      }
      if (brake) {
        state.speed -= 240 * step;
        state.heat = Math.max(0, state.heat - 6 * step);
      }
      if (state.heat >= 100) {
        state.heat = 100;
        state.overheated = true;
        state.overheatTimer = 1.5;
        events.push({ type: 'overheat' });
      }
    }

    if (state.grounded && state.crashTimer <= 0) {
      state.speed += slopeAt(state.x) * 50 * step;
    }
    const speedCap = MAX_SPEED * (state.overheated || state.crashTimer > 0 ? 0.55 : 1);
    state.speed = clamp(state.speed, 0, speedCap);

    if (state.grounded) {
      if (state.crashTimer <= 0) {
        state.pitch = angleAt(state.x);
      }
    } else if (lean !== 0) {
      state.pitch += lean * 2.8 * step;
    }
    state.pitch = normalizeAngle(state.pitch);

    const previousX = state.x;
    state.x = Math.min(TOTAL_LENGTH, state.x + state.speed * step);
    const ground = groundAt(state.x);

    if (state.grounded) {
      const launch = findLaunch(state, previousX, state.x);
      if (launch) {
        state.grounded = false;
        state.y = launch.y;
        state.vy = launch.vy;
        state.pitch = launch.pitch;
        state.airTime = 0;
        events.push({ type: 'launch', speed: state.speed });
      } else {
        state.y = ground;
        state.vy = 0;
        if (state.crashTimer <= 0) {
          state.pitch = angleAt(state.x);
        }
      }
    }

    if (!state.grounded) {
      state.vy += GRAVITY * step;
      state.y += state.vy * step;
      state.airTime += step;
      if (state.y >= ground) {
        const landingAngle = angleAt(state.x);
        const difference = Math.abs(normalizeAngle(state.pitch - landingAngle));
        state.y = ground;
        state.vy = 0;
        state.grounded = true;
        state.pitch = landingAngle;
        if (state.crashTimer <= 0) {
          if (difference > LANDING_TOLERANCE) {
            state.crashTimer = 0.9;
            state.crashes += 1;
            state.speed *= 0.2;
            events.push({ type: 'crash', cause: 'landing', difference });
          } else {
            events.push({ type: 'land', clean: true });
          }
        }
        state.airTime = 0;
      }
    }

    if (state.speed > 0 && state.x > previousX) {
      const lapNow = Math.min(LAPS, Math.floor(state.x / LAP_LENGTH) + 1);
      if (lapNow !== state.lap) {
        state.lap = lapNow;
        events.push({ type: 'lap', lap: lapNow });
      }
    }

    if (state.x >= TOTAL_LENGTH) {
      state.phase = 'finished';
      state.finishTime = state.time;
      state.speed = 0;
      events.push({ type: 'finish', time: state.finishTime, crashes: state.crashes });
    }

    return {
      events,
      phase: state.phase,
      finished: state.phase === 'finished',
      airborne: !state.grounded
    };
  }

  function counts(state) {
    return {
      time: state.time,
      speed: state.speed,
      heat: state.heat,
      lap: Math.min(LAPS, Math.floor(state.x / LAP_LENGTH) + 1),
      totalLaps: LAPS,
      progress: state.x / TOTAL_LENGTH,
      grounded: state.grounded,
      overheated: state.overheated,
      crashes: state.crashes,
      finishTime: state.finishTime
    };
  }

  window.ExcitebikeCore = {
    W,
    H,
    LAPS,
    LAP_LENGTH,
    TOTAL_LENGTH,
    START_X,
    MAX_SPEED,
    GRAVITY,
    WHEEL_RADIUS,
    LANDING_TOLERANCE,
    POINTS,
    create,
    start,
    update,
    counts,
    groundAt,
    slopeAt,
    angleAt
  };
})();
