(function () {
  // Circus Charlie v0.1: six quick circus acts, one timing bar.
  const ACTS = [
    { key: 'lion', speed: 0.85, half: 0.12 },
    { key: 'rope', speed: 1.05, half: 0.1 },
    { key: 'trampoline', speed: 1.25, half: 0.13 },
    { key: 'juggling', speed: 1.45, half: 0.09 },
    { key: 'fire', speed: 1.65, half: 0.1 },
    { key: 'cannon', speed: 1.9, half: 0.08 }
  ];
  const MAX_ACTS = ACTS.length;
  const START_LIVES = 3;
  const BASE_SCORE = 300;
  const PERFECT_BONUS = 200;
  const WIN_BONUS = 1500;
  const MAX_LOG = 24;

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pushLog(state, key, values, kind) {
    state.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) state.log.shift();
  }

  function setupAct(state, act) {
    const def = ACTS[act];
    state.act = act;
    state.marker = 0.5;
    state.dir = 1;
    state.speed = def.speed;
    state.zone = { start: 0.5 - def.half, end: 0.5 + def.half };
    pushLog(state, 'circus.actStart', { act: act + 1, name: 'circus.act.' + def.key }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed, rng: makeRng(actualSeed), phase: 'ready',
      act: 0, maxActs: MAX_ACTS, score: 0, lives: START_LIVES,
      marker: 0.5, dir: 1, speed: ACTS[0].speed,
      zone: { start: 0.38, end: 0.62 }, time: 0, log: []
    };
    state.log = [];
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.act = 0; state.score = 0; state.lives = START_LIVES; state.time = 0; state.log = [];
    pushLog(state, 'circus.intro', {}, 'system');
    setupAct(state, 0);
    return state.log.slice();
  }

  function tap(state) {
    if (state.phase !== 'playing') return [];
    const inZone = state.marker >= state.zone.start && state.marker <= state.zone.end;
    if (!inZone) {
      state.lives -= 1;
      pushLog(state, 'circus.miss', { lives: state.lives }, 'bad');
      const events = [{ type: 'miss', marker: state.marker, lives: state.lives }];
      if (state.lives <= 0) {
        state.phase = 'lost';
        pushLog(state, 'circus.matchLost', { score: state.score }, 'bad');
        events.push({ type: 'matchEnd', won: false, score: state.score });
      }
      return events;
    }
    const center = (state.zone.start + state.zone.end) / 2;
    const half = (state.zone.end - state.zone.start) / 2;
    const accuracy = Math.max(0, 1 - Math.abs(state.marker - center) / Math.max(half, 0.001));
    const perfect = accuracy > 0.72;
    const points = BASE_SCORE + Math.round(PERFECT_BONUS * accuracy);
    state.score += points;
    pushLog(state, 'circus.actClear', { act: state.act + 1, points }, 'good');
    const events = [{ type: 'success', act: state.act, points, perfect, marker: state.marker }];
    state.act += 1;
    if (state.act >= MAX_ACTS) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'circus.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    setupAct(state, state.act);
    events.push({ type: 'actStart', act: state.act });
    return events;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.1);
    state.time += step;
    state.marker += state.dir * state.speed * step;
    if (state.marker >= 1) { state.marker = 1; state.dir = -1; }
    if (state.marker <= 0) { state.marker = 0; state.dir = 1; }
    return [];
  }

  function counts(state) {
    return {
      phase: state.phase, act: state.act, maxActs: state.maxActs,
      actKey: 'circus.act.' + ACTS[Math.min(state.act, MAX_ACTS - 1)].key,
      score: state.score, lives: state.lives, marker: state.marker,
      zone: { ...state.zone }, time: state.time,
      log: state.log.map((entry) => ({ key: entry.key, values: entry.values ? { ...entry.values } : {}, kind: entry.kind }))
    };
  }

  window.CircusCharlieCore = {
    ACTS, MAX_ACTS, START_LIVES, create, start, tap, update, counts
  };
})();
