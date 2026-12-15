(function () {
  // Domino Man v0.1: lay every domino in the garden before the clock runs out.
  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const PLAY = { left: 80, right: 640, top: 170, bottom: 560 };
  const PLAYER_R = 14;
  const PLAYER_SPEED = 235;
  const PLACE_RADIUS = 36;
  const PLACE_COOLDOWN = 0.16;
  const HAZARD_PENALTY = 2.5;
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const MAX_LOG = 24;

  const STAGES = [
    {
      spots: [
        { x: 150, y: 250 }, { x: 300, y: 230 }, { x: 450, y: 250 }, { x: 600, y: 280 },
        { x: 570, y: 400 }, { x: 420, y: 380 }, { x: 270, y: 400 }, { x: 140, y: 430 },
        { x: 260, y: 520 }, { x: 460, y: 520 }
      ],
      time: 20,
      bees: [ { x: 220, y: 310, vx: 105 }, { x: 500, y: 450, vx: -115 } ],
      sprinklers: [ { x: 360, y: 310, period: 4.2, phase: 0.4, on: 1.3 } ]
    },
    {
      spots: [
        { x: 140, y: 240 }, { x: 300, y: 240 }, { x: 460, y: 240 }, { x: 600, y: 240 },
        { x: 600, y: 360 }, { x: 460, y: 360 }, { x: 300, y: 360 }, { x: 140, y: 360 },
        { x: 140, y: 500 }, { x: 300, y: 500 }, { x: 460, y: 500 }, { x: 600, y: 500 }
      ],
      time: 22,
      bees: [ { x: 180, y: 300, vx: 120 }, { x: 470, y: 300, vx: -110 }, { x: 330, y: 440, vx: 130 } ],
      sprinklers: [ { x: 220, y: 310, period: 3.8, phase: 0.8, on: 1.2 }, { x: 520, y: 430, period: 4.6, phase: 2.1, on: 1.3 } ]
    },
    {
      spots: [
        { x: 120, y: 230 }, { x: 240, y: 230 }, { x: 360, y: 230 }, { x: 480, y: 230 }, { x: 600, y: 230 },
        { x: 600, y: 360 }, { x: 480, y: 360 }, { x: 360, y: 360 }, { x: 240, y: 360 }, { x: 120, y: 360 },
        { x: 120, y: 500 }, { x: 240, y: 500 }, { x: 360, y: 500 }, { x: 480, y: 500 }, { x: 600, y: 500 }
      ],
      time: 24,
      bees: [ { x: 160, y: 290, vx: 135 }, { x: 500, y: 290, vx: -125 }, { x: 220, y: 430, vx: 140 }, { x: 560, y: 430, vx: -130 } ],
      sprinklers: [ { x: 200, y: 300, period: 3.6, phase: 0.2, on: 1.2 }, { x: 520, y: 300, period: 4.0, phase: 1.6, on: 1.3 }, { x: 360, y: 440, period: 3.4, phase: 2.4, on: 1.1 } ]
    }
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

  function spotsLeft(state) {
    let count = 0;
    for (let i = 0; i < state.spots.length; i += 1) if (!state.spots[i].placed) count += 1;
    return count;
  }

  function setupStage(state, stage, logIt) {
    const def = STAGES[Math.min(stage - 1, STAGES.length - 1)];
    state.stage = stage;
    state.timeLimit = def.time;
    state.timeLeft = def.time;
    state.spots = def.spots.map((s, i) => ({ id: i + 1, x: s.x, y: s.y, placed: false, phase: state.rng() * Math.PI * 2 }));
    state.totalSpots = def.spots.length;
    state.x = 360;
    state.y = 540;
    state.inputX = 0;
    state.inputY = 0;
    state.placeTimer = 0;
    state.invuln = 0;
    state.stun = 0;
    state.bees = def.bees.map((b, i) => ({ id: i + 1, x: b.x, y: b.y, vx: b.vx, phase: state.rng() * Math.PI * 2 }));
    state.sprinklers = def.sprinklers.map((s, i) => ({ id: i + 1, x: s.x, y: s.y, period: s.period, phase: s.phase, on: s.on, active: false, cycle: 0 }));
    state.sprinklers.forEach((s) => { s.cycle = (state.time + s.phase) % s.period; s.active = s.cycle < s.on; });
    if (logIt) pushLog(state, 'domino.stageStart', { stage, spots: def.spots.length, seconds: def.time }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed, rng: makeRng(actualSeed), phase: 'ready',
      stage: 1, maxStage: MAX_STAGE, score: 0, lives: START_LIVES,
      x: 360, y: 540, inputX: 0, inputY: 0, placeTimer: 0, invuln: 0, stun: 0,
      timeLimit: 20, timeLeft: 20, spots: [], totalSpots: 10,
      bees: [], sprinklers: [], time: 0, log: []
    };
    setupStage(state, 1, false);
    state.log = [];
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.stage = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.log = [];
    pushLog(state, 'domino.intro', {}, 'system');
    setupStage(state, 1, true);
    return state.log.slice();
  }

  function setMove(state, dx, dy) {
    if (state.phase !== 'playing') { state.inputX = 0; state.inputY = 0; return; }
    let ix = Number.isFinite(dx) ? dx : 0;
    let iy = Number.isFinite(dy) ? dy : 0;
    const len = Math.hypot(ix, iy);
    if (len > 1) { ix /= len; iy /= len; }
    state.inputX = ix;
    state.inputY = iy;
  }

  function loseLife(state, source) {
    if (state.phase !== 'playing') return [];
    state.lives -= 1;
    pushLog(state, 'domino.timeout', { lives: state.lives }, 'bad');
    const events = [{ type: 'timeout', lives: state.lives, source }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'domino.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    setupStage(state, state.stage, false);
    state.invuln = 1.4;
    pushLog(state, 'domino.retry', { stage: state.stage }, 'system');
    events.push({ type: 'retry', stage: state.stage });
    return events;
  }

  function finishStage(state) {
    const bonus = 500 * state.stage + Math.round(state.timeLeft * 20);
    state.score += bonus;
    pushLog(state, 'domino.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{ type: 'stageClear', stage: state.stage, bonus, nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = 1500 + state.lives * 250;
      state.score += winBonus;
      pushLog(state, 'domino.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    setupStage(state, state.stage + 1, true);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function place(state) {
    if (state.phase !== 'playing' || state.placeTimer > 0) return [];
    let best = null;
    let bestDist = PLACE_RADIUS;
    for (let i = 0; i < state.spots.length; i += 1) {
      const spot = state.spots[i];
      if (spot.placed) continue;
      const d = Math.hypot(spot.x - state.x, spot.y - state.y);
      if (d <= bestDist) { bestDist = d; best = spot; }
    }
    if (!best) return [];
    best.placed = true;
    state.placeTimer = PLACE_COOLDOWN;
    state.score += 100;
    pushLog(state, 'domino.placeLog', { left: spotsLeft(state), total: state.totalSpots }, 'good');
    const events = [{ type: 'place', x: best.x, y: best.y, points: 100, left: spotsLeft(state), total: state.totalSpots }];
    if (spotsLeft(state) === 0) events.push(...finishStage(state));
    return events;
  }

  function hitHazard(state, source, x, y) {
    if (state.phase !== 'playing' || state.invuln > 0) return [];
    state.timeLeft = Math.max(0, state.timeLeft - HAZARD_PENALTY);
    state.invuln = 1.5;
    state.stun = 0.35;
    pushLog(state, 'domino.hit', { penalty: HAZARD_PENALTY }, 'bad');
    return [{ type: 'hit', source, x, y, penalty: HAZARD_PENALTY }];
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.1);
    const events = [];
    state.time += step;
    state.placeTimer = Math.max(0, state.placeTimer - step);
    state.invuln = Math.max(0, state.invuln - step);
    state.stun = Math.max(0, state.stun - step);

    if (state.stun <= 0) {
      state.x = clamp(state.x + (state.inputX || 0) * PLAYER_SPEED * step, PLAY.left + PLAYER_R, PLAY.right - PLAYER_R);
      state.y = clamp(state.y + (state.inputY || 0) * PLAYER_SPEED * step, PLAY.top + PLAYER_R, PLAY.bottom - PLAYER_R);
    }

    // timer
    state.timeLeft -= step;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      return loseLife(state, 'time');
    }

    // bees
    for (let i = 0; i < state.bees.length; i += 1) {
      const bee = state.bees[i];
      bee.x += bee.vx * step;
      if (bee.x > 610) { bee.x = 610; bee.vx = -Math.abs(bee.vx); }
      if (bee.x < 110) { bee.x = 110; bee.vx = Math.abs(bee.vx); }
      if (state.invuln <= 0 && Math.hypot(state.x - bee.x, state.y - bee.y) < PLAYER_R + 20) {
        events.push(...hitHazard(state, 'bee', bee.x, bee.y));
      }
    }

    // sprinklers
    for (let i = 0; i < state.sprinklers.length; i += 1) {
      const s = state.sprinklers[i];
      s.cycle = (state.time + s.phase) % s.period;
      s.active = s.cycle < s.on;
      if (s.active && state.invuln <= 0 && Math.hypot(state.x - s.x, state.y - s.y) < PLAYER_R + 30) {
        events.push(...hitHazard(state, 'sprinkler', s.x, s.y));
      }
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase, stage: state.stage, maxStage: state.maxStage,
      score: state.score, lives: state.lives, x: state.x, y: state.y,
      inputX: state.inputX || 0, inputY: state.inputY || 0,
      placeTimer: state.placeTimer, invuln: state.invuln, stun: state.stun,
      timeLimit: state.timeLimit, timeLeft: state.timeLeft,
      spotsLeft: spotsLeft(state), totalSpots: state.totalSpots,
      spots: state.spots.map((s) => ({ id: s.id, x: s.x, y: s.y, placed: s.placed, phase: s.phase })),
      bees: state.bees.map((b) => ({ id: b.id, x: b.x, y: b.y, vx: b.vx, phase: b.phase })),
      sprinklers: state.sprinklers.map((s) => ({ id: s.id, x: s.x, y: s.y, active: s.active, cycle: s.cycle, period: s.period, on: s.on })),
      time: state.time,
      log: state.log.map((entry) => ({ key: entry.key, values: entry.values ? { ...entry.values } : {}, kind: entry.kind }))
    };
  }

  window.DominoManCore = {
    W, H, HEADER_H, PLAY, PLAYER_R, PLAYER_SPEED, PLACE_RADIUS, HAZARD_PENALTY, MAX_STAGE, START_LIVES, STAGES,
    create, start, setMove, place, update, counts, spotsLeft
  };
})();
