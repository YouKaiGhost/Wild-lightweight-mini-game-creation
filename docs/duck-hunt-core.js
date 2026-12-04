(function () {
  // Duck Hunt v0.1: ten ducks, three shells each, and a local best score. No DOM.
  const W = 900;
  const H = 500;
  const GROUND_Y = 410;
  const DUCKS = 10;
  const SHELLS = 3;
  const HIT_RADIUS = 48;
  const DUCK_LIFE = 6.2;
  const WAIT_FIRST = 0.45;
  const WAIT_NEXT = 0.9;

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function create(seed) {
    return {
      seed: Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0),
      phase: 'ready',
      score: 0,
      hits: 0,
      resolved: 0,
      shells: 0,
      duck: null,
      waitTimer: 0,
      time: 0,
      rng: makeRng(Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0))
    };
  }

  function start(state) {
    state.phase = 'playing';
    state.score = 0;
    state.hits = 0;
    state.resolved = 0;
    state.shells = 0;
    state.duck = null;
    state.waitTimer = WAIT_FIRST;
    state.time = 0;
    return { ok: true, events: [{ type: 'start' }] };
  }

  function spawnDuck(state) {
    const rng = state.rng;
    const direction = rng() < 0.5 ? 1 : -1;
    const duck = {
      x: direction === 1 ? 90 : W - 90,
      baseY: 130 + rng() * 170,
      y: 220,
      vx: direction * (105 + rng() * 55),
      amplitude: 26 + rng() * 34,
      frequency: 0.8 + rng() * 0.8,
      phase: rng() * Math.PI * 2,
      age: 0,
      life: DUCK_LIFE,
      active: true
    };
    duck.y = clamp(duck.baseY + Math.sin(duck.phase) * duck.amplitude, 60, 355);
    state.duck = duck;
    state.shells = SHELLS;
    return {
      type: 'spawn',
      number: state.resolved + 1,
      duck: { x: duck.x, y: duck.y }
    };
  }

  function finish(state, events) {
    state.phase = 'finished';
    state.duck = null;
    state.shells = 0;
    state.waitTimer = 0;
    events.push({
      type: 'finish',
      score: state.score,
      hits: state.hits,
      total: DUCKS
    });
  }

  function resolveDuck(state, cause, events) {
    const duck = state.duck;
    if (!duck) {
      return;
    }
    duck.active = false;
    state.resolved += 1;
    state.duck = null;
    state.shells = 0;
    events.push({
      type: 'duckGone',
      cause,
      x: duck.x,
      y: duck.y,
      resolved: state.resolved
    });
    if (state.resolved >= DUCKS) {
      finish(state, events);
    } else {
      state.waitTimer = WAIT_NEXT;
    }
  }

  function update(state, dt) {
    const events = [];
    if (state.phase !== 'playing') {
      return { events, phase: state.phase };
    }
    const step = Math.min(dt, 0.05);
    state.time += step;

    if (state.duck && state.duck.active) {
      const duck = state.duck;
      duck.age += step;
      duck.x += duck.vx * step;
      if (duck.x < 60) {
        duck.x = 60;
        duck.vx = Math.abs(duck.vx);
      } else if (duck.x > W - 60) {
        duck.x = W - 60;
        duck.vx = -Math.abs(duck.vx);
      }
      duck.y = clamp(
        duck.baseY + Math.sin(duck.age * duck.frequency * Math.PI * 2 + duck.phase) * duck.amplitude,
        60,
        355
      );
      if (duck.age >= duck.life) {
        resolveDuck(state, 'time', events);
      }
    } else if (state.waitTimer > 0) {
      state.waitTimer -= step;
      if (state.waitTimer <= 0) {
        state.waitTimer = 0;
        if (state.resolved >= DUCKS) {
          finish(state, events);
        } else {
          events.push(spawnDuck(state));
        }
      }
    }

    return { events, phase: state.phase, waiting: !state.duck };
  }

  function shoot(state, x, y) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'notPlaying', events: [] };
    }
    if (!state.duck || !state.duck.active) {
      return { ok: false, error: 'waiting', events: [] };
    }
    const duck = state.duck;
    state.shells -= 1;
    const dx = x - duck.x;
    const dy = y - duck.y;
    const hit = dx * dx + dy * dy <= HIT_RADIUS * HIT_RADIUS;
    const events = [{
      type: 'shot',
      x,
      y,
      duckX: duck.x,
      duckY: duck.y,
      hit,
      shells: state.shells
    }];
    let points = 0;
    if (hit) {
      points = 100 + state.shells * 40;
      state.score += points;
      state.hits += 1;
      events.push({ type: 'hit', points, x: duck.x, y: duck.y, shell: SHELLS - state.shells });
      resolveDuck(state, 'hit', events);
    } else {
      events.push({ type: 'miss', x, y, shells: state.shells });
      if (state.shells <= 0) {
        events.push({ type: 'outOfShells' });
        resolveDuck(state, 'shells', events);
      }
    }
    return {
      ok: true,
      hit,
      points,
      events,
      phase: state.phase
    };
  }

  function counts(state) {
    return {
      score: state.score,
      hits: state.hits,
      resolved: state.resolved,
      duckNumber: Math.min(DUCKS, state.resolved + 1),
      total: DUCKS,
      shells: state.duck ? state.shells : 0,
      maxShells: SHELLS,
      duck: state.duck ? {
        x: state.duck.x,
        y: state.duck.y,
        vx: state.duck.vx,
        age: state.duck.age,
        life: state.duck.life
      } : null,
      phase: state.phase
    };
  }

  window.DuckHuntCore = {
    W,
    H,
    GROUND_Y,
    DUCKS,
    SHELLS,
    HIT_RADIUS,
    DUCK_LIFE,
    WAIT_FIRST,
    WAIT_NEXT,
    create,
    start,
    update,
    shoot,
    counts
  };
})();
