(function () {
  // Tapper v0.1: slide along four lanes, serve mugs, refill at the tap.
  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const LANES = 4;
  const MAX_WAVE = 3;
  const START_LIVES = 3;
  const REFILL_TIME = 0.36;
  const MOVE_COOLDOWN = 0.1;
  const SERVE_COOLDOWN = 0.14;
  const MAX_VISIBLE = 2;
  const MAX_LOG = 24;
  const PUSH_BACK_ON_HIT = 22;

  const WAVES = [
    { customers: 6, rowdyChance: 0.16, speed: 9.5, rowdySpeed: 14, spawnBase: 1.8 },
    { customers: 8, rowdyChance: 0.28, speed: 12, rowdySpeed: 17.5, spawnBase: 1.55 },
    { customers: 10, rowdyChance: 0.38, speed: 14.5, rowdySpeed: 21, spawnBase: 1.35 }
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

  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

  function pushLog(state, key, values, kind) {
    state.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) state.log.shift();
  }

  function setupWave(state, wave, logIt) {
    const def = WAVES[Math.min(wave - 1, WAVES.length - 1)];
    state.wave = wave;
    state.waveSpeed = def.speed;
    state.spawnBase = def.spawnBase;
    state.lanes = [[], [], [], []];
    state.pending = [[], [], [], []];
    state.laneTimers = [0, 0, 0, 0];
    state.customersLeft = def.customers;
    state.totalCustomers = def.customers;
    state.lane = 0;
    state.full = true;
    state.refillTimer = 0;
    state.invuln = 0;
    state.moveTimer = 0;
    state.actTimer = 0;
    state.nextId = 1;
    const startLane = Math.floor(state.rng() * LANES) % LANES;
    let rowdyCount = 0;
    for (let i = 0; i < def.customers; i += 1) {
      const lane = (startLane + i) % LANES;
      const rowdy = state.rng() < def.rowdyChance;
      if (rowdy) rowdyCount += 1;
      state.pending[lane].push({ kind: rowdy ? 'rowdy' : 'regular' });
    }
    for (let l = 0; l < LANES; l += 1) state.laneTimers[l] = 0.4 + state.rng() * 0.75;
    if (logIt) pushLog(state, 'tapper.waveStart', { wave, customers: def.customers, rowdy: rowdyCount }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed, rng: makeRng(actualSeed), phase: 'ready',
      wave: 1, maxWave: MAX_WAVE, score: 0, lives: START_LIVES,
      lane: 0, full: true, refillTimer: 0, invuln: 0,
      moveTimer: 0, actTimer: 0, time: 0,
      lanes: [[], [], [], []], pending: [[], [], [], []], laneTimers: [0, 0, 0, 0],
      customersLeft: 6, totalCustomers: 6, nextId: 1, log: []
    };
    setupWave(state, 1, false);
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
    state.log = [];
    pushLog(state, 'tapper.intro', {}, 'system');
    setupWave(state, 1, true);
    return state.log.slice();
  }

  function move(state, dir) {
    if (state.phase !== 'playing' || state.moveTimer > 0 || !dir) return false;
    const next = clamp(state.lane + Math.sign(dir), 0, LANES - 1);
    if (next === state.lane) return false;
    state.lane = next;
    state.moveTimer = MOVE_COOLDOWN;
    state.refillTimer = 0;
    return true;
  }

  function loseLife(state, laneIndex) {
    if (state.phase !== 'playing') return [];
    state.lives -= 1;
    pushLog(state, 'tapper.hit', { lives: state.lives }, 'bad');
    const events = [{ type: 'hit', lives: state.lives, lane: laneIndex }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'tapper.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    state.invuln = 1.4;
    for (let l = 0; l < LANES; l += 1) {
      state.lanes[l].forEach((c) => { c.dist += PUSH_BACK_ON_HIT; });
    }
    return events;
  }

  function finishWave(state) {
    const bonus = 500 * state.wave;
    state.score += bonus;
    pushLog(state, 'tapper.waveClear', { wave: state.wave, bonus }, 'good');
    const events = [{ type: 'waveClear', wave: state.wave, bonus, nextWave: state.wave < MAX_WAVE ? state.wave + 1 : null }];
    if (state.wave >= MAX_WAVE) {
      state.phase = 'won';
      const winBonus = 1500 + state.lives * 250;
      state.score += winBonus;
      pushLog(state, 'tapper.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    setupWave(state, state.wave + 1, true);
    events.push({ type: 'waveStart', wave: state.wave });
    return events;
  }

  function serve(state) {
    if (state.phase !== 'playing' || state.actTimer > 0 || !state.full) return [];
    const laneCustomers = state.lanes[state.lane];
    if (!laneCustomers || !laneCustomers.length) return [];
    let target = laneCustomers[0];
    for (let i = 1; i < laneCustomers.length; i += 1) {
      if (laneCustomers[i].dist < target.dist) target = laneCustomers[i];
    }
    state.full = false;
    state.refillTimer = 0;
    state.actTimer = SERVE_COOLDOWN;
    target.drinksLeft -= 1;
    const events = [];
    if (target.drinksLeft <= 0) {
      const points = target.kind === 'rowdy' ? 150 : 100;
      state.score += points;
      state.lanes[state.lane] = laneCustomers.filter((c) => c !== target);
      state.customersLeft -= 1;
      pushLog(state, 'tapper.servedLog', {
        kind: 'tapper.' + target.kind, lane: state.lane + 1, points
      }, 'good');
      events.push({ type: 'serve', lane: state.lane, customerId: target.id, kind: target.kind, points, finished: true, drinksLeft: 0 });
      if (state.customersLeft <= 0) events.push(...finishWave(state));
    } else {
      const points = 50;
      state.score += points;
      target.dist += 26;
      pushLog(state, 'tapper.again', {
        kind: 'tapper.' + target.kind, lane: state.lane + 1, points
      }, 'good');
      events.push({ type: 'serve', lane: state.lane, customerId: target.id, kind: target.kind, points, finished: false, drinksLeft: target.drinksLeft });
    }
    return events;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.1);
    const events = [];
    state.time += step;
    state.moveTimer = Math.max(0, state.moveTimer - step);
    state.actTimer = Math.max(0, state.actTimer - step);
    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - step);

    // refill when waiting at the tap lane with an empty mug
    if (!state.full && state.lane === 0) {
      state.refillTimer += step;
      if (state.refillTimer >= REFILL_TIME) {
        state.refillTimer = 0;
        state.full = true;
        pushLog(state, 'tapper.refill', {}, 'system');
        events.push({ type: 'refill', lane: 0 });
      }
    } else {
      state.refillTimer = 0;
    }

    const def = WAVES[Math.min(state.wave - 1, WAVES.length - 1)];
    // spawn new customers up to MAX_VISIBLE per lane
    for (let l = 0; l < LANES; l += 1) {
      if (state.pending[l].length === 0) continue;
      if (state.lanes[l].length >= MAX_VISIBLE) { state.laneTimers[l] = Math.max(state.laneTimers[l], 0.2); continue; }
      state.laneTimers[l] -= step;
      if (state.laneTimers[l] <= 0) {
        const next = state.pending[l].shift();
        const back = state.lanes[l].reduce((max, c) => Math.max(max, c.dist), 0);
        const dist = Math.max(136, back + 38);
        const speed = (next.kind === 'rowdy' ? def.rowdySpeed : def.speed) + state.rng() * 1.2;
        state.lanes[l].push({
          id: state.nextId++, kind: next.kind, dist, speed,
          drinksLeft: next.kind === 'rowdy' ? 2 : 1, phase: state.rng() * Math.PI * 2
        });
        state.laneTimers[l] = def.spawnBase + state.rng() * 0.8;
      }
    }

    // advance customers toward the bar and keep them in a queue
    for (let l = 0; l < LANES; l += 1) {
      const list = state.lanes[l];
      list.forEach((c) => { c.dist -= c.speed * step; });
      list.sort((a, b) => a.dist - b.dist);
      for (let i = 1; i < list.length; i += 1) {
        if (list[i].dist < list[i - 1].dist + 38) list[i].dist = list[i - 1].dist + 38;
      }
      if (list.length && list[0].dist <= 0) {
        list[0].dist = 0;
        if (state.invuln <= 0) {
          events.push(...loseLife(state, l));
          if (state.phase !== 'playing') return events;
        }
      }
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase, wave: state.wave, maxWave: state.maxWave,
      score: state.score, lives: state.lives, lane: state.lane,
      full: state.full, refillTimer: state.refillTimer, invuln: state.invuln,
      moveTimer: state.moveTimer, actTimer: state.actTimer, time: state.time,
      customersLeft: state.customersLeft, totalCustomers: state.totalCustomers,
      lanes: state.lanes.map((list) => list.map((c) => ({ id: c.id, kind: c.kind, dist: c.dist, speed: c.speed, drinksLeft: c.drinksLeft, phase: c.phase }))),
      pending: state.pending.map((list) => list.map((c) => ({ kind: c.kind }))),
      log: state.log.map((entry) => ({ key: entry.key, values: entry.values ? { ...entry.values } : {}, kind: entry.kind }))
    };
  }

  window.TapperCore = {
    W, H, HEADER_H, LANES, MAX_WAVE, START_LIVES, REFILL_TIME, MOVE_COOLDOWN, SERVE_COOLDOWN, WAVES,
    create, start, move, serve, update, counts
  };
})();
