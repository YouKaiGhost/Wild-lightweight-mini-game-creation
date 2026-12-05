(function () {
  // Track & Field v0.1: a 100m dash with a start timing window and alternating run keys. No DOM.
  const DISTANCE = 100;
  const MAX_SPEED = 12;
  const FRICTION = 1.1;
  const STEP_IMPULSE = 1.15;
  const COUNTDOWN = 3.2;
  const MIN_STEP_GAP = 0.075;

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function create(seed) {
    return {
      seed: Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0),
      phase: 'ready',
      distance: 0,
      speed: 0,
      time: 0,
      countdown: 0,
      lastSide: '',
      lastStepTime: 0,
      strides: 0,
      finishTime: 0,
      rng: makeRng(Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0))
    };
  }

  function start(state) {
    state.phase = 'countdown';
    state.distance = 0;
    state.speed = 0;
    state.time = 0;
    state.countdown = COUNTDOWN;
    state.lastSide = '';
    state.lastStepTime = 0;
    state.strides = 0;
    state.finishTime = 0;
    return { ok: true, events: [{ type: 'start' }] };
  }

  function step(state, side) {
    if (side !== 'left' && side !== 'right') {
      return { ok: false, error: 'side', events: [] };
    }
    if (state.phase === 'countdown') {
      state.phase = 'falseStart';
      return { ok: false, error: 'falseStart', events: [{ type: 'falseStart' }] };
    }
    if (state.phase !== 'racing') {
      return { ok: false, error: 'phase', events: [] };
    }
    if (side === state.lastSide) {
      return { ok: false, error: 'alternate', events: [] };
    }
    const gap = state.strides === 0 ? 1 : state.time - state.lastStepTime;
    if (gap < MIN_STEP_GAP) {
      return { ok: false, error: 'tooFast', events: [] };
    }
    let impulse = STEP_IMPULSE;
    if (gap > 0.7) {
      impulse *= 0.7;
    }
    state.speed = Math.min(MAX_SPEED, state.speed + impulse);
    state.lastSide = side;
    state.lastStepTime = state.time;
    state.strides += 1;
    return {
      ok: true,
      events: [{
        type: 'step',
        side,
        speed: state.speed,
        strides: state.strides
      }]
    };
  }

  function update(state, dt) {
    const events = [];
    if (state.phase === 'countdown') {
      const stepTime = Math.min(dt, 0.05);
      state.countdown = Math.max(0, state.countdown - stepTime);
      if (state.countdown <= 0) {
        state.phase = 'racing';
        state.time = 0;
        state.lastStepTime = 0;
        events.push({ type: 'go' });
      }
      return { events, phase: state.phase };
    }
    if (state.phase !== 'racing') {
      return { events, phase: state.phase };
    }
    const stepTime = Math.min(dt, 0.05);
    state.time += stepTime;
    state.speed = Math.max(0, state.speed - FRICTION * stepTime);
    state.distance = Math.min(DISTANCE, state.distance + state.speed * stepTime);
    if (state.distance >= DISTANCE) {
      state.phase = 'finished';
      state.finishTime = state.time;
      events.push({ type: 'finish', time: state.finishTime });
    }
    return { events, phase: state.phase };
  }

  function counts(state) {
    return {
      distance: state.distance,
      speed: state.speed,
      time: state.time,
      countdown: state.countdown,
      strides: state.strides,
      phase: state.phase,
      finishTime: state.finishTime,
      target: DISTANCE
    };
  }

  window.TrackCore = {
    DISTANCE,
    MAX_SPEED,
    FRICTION,
    STEP_IMPULSE,
    COUNTDOWN,
    create,
    start,
    step,
    update,
    counts
  };
})();
