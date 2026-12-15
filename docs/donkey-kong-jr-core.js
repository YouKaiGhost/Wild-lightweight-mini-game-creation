(function () {
  // Donkey Kong Jr. v0.1: climb vines, collect keys, and reach the cage.
  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const PLAY_LEFT = 96;
  const PLAY_RIGHT = 624;
  const LANE_X = [150, 300, 450, 600];
  const MIN_Y = 175;
  const MAX_Y = 548;
  const START_LANE = 1;
  const START_Y = 540;
  const CLIMB_SPEED = 175;
  const LANE_COOLDOWN = 0.14;
  const PLAYER_R = 12;
  const CAGE_LANE = 2;
  const CAGE_Y = 150;
  const CAGE_CLEAR_Y = 212;
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const MAX_LOG = 24;

  const STAGES = [
    {
      keys: 3, speed: 82,
      jaws: [
        { y: 462, x: 190, dir: 1, speed: 78 },
        { y: 322, x: 540, dir: -1, speed: 72 }
      ]
    },
    {
      keys: 4, speed: 94,
      jaws: [
        { y: 480, x: 180, dir: 1, speed: 92 },
        { y: 372, x: 530, dir: -1, speed: 84 },
        { y: 262, x: 240, dir: 1, speed: 90 }
      ]
    },
    {
      keys: 5, speed: 108,
      jaws: [
        { y: 500, x: 170, dir: 1, speed: 104 },
        { y: 404, x: 560, dir: -1, speed: 96 },
        { y: 308, x: 210, dir: 1, speed: 108 },
        { y: 218, x: 500, dir: -1, speed: 100 }
      ]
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

  function keysLeft(state) {
    let count = 0;
    for (let i = 0; i < state.keys.length; i += 1) if (!state.keys[i].collected) count += 1;
    return count;
  }

  function makeKeys(state, count, jaws) {
    const keys = [];
    let guard = 0;
    while (keys.length < count && guard < 300) {
      guard += 1;
      const lane = Math.floor(state.rng() * 4) % 4;
      const y = 226 + state.rng() * 276;
      if (Math.hypot(LANE_X[lane] - LANE_X[START_LANE], y - START_Y) < 100) continue;
      if (jaws.some((j) => Math.abs(j.y - y) < 34)) continue;
      if (keys.some((k) => k.lane === lane && Math.abs(k.y - y) < 78)) continue;
      keys.push({ id: keys.length + 1, lane, y, collected: false, phase: state.rng() * Math.PI * 2 });
    }
    let n = 0;
    while (keys.length < count) {
      const lane = n % 4, y = 240 + (n * 73) % 260;
      keys.push({ id: keys.length + 1, lane, y, collected: false, phase: n });
      n += 1;
    }
    return keys;
  }

  function setupStage(state, stage, logIt) {
    const def = STAGES[Math.min(stage - 1, STAGES.length - 1)];
    state.stage = stage;
    state.target = def.keys;
    state.lane = START_LANE;
    state.y = START_Y;
    state.climbDir = 0;
    state.laneTimer = 0;
    state.invuln = 0;
    state.cageOpen = false;
    state.jaws = def.jaws.map((j, i) => ({ id: i, x: j.x, y: j.y, dir: j.dir, speed: j.speed, pause: 0, phase: state.rng() * Math.PI * 2 }));
    state.keys = makeKeys(state, def.keys, state.jaws);
    state.keysTotal = def.keys;
    if (logIt) pushLog(state, 'dkjr.stageStart', { stage, keys: def.keys, jaws: def.jaws.length }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed, rng: makeRng(actualSeed), phase: 'ready',
      stage: 1, maxStage: MAX_STAGE, score: 0, lives: START_LIVES,
      lane: START_LANE, y: START_Y, climbDir: 0, laneTimer: 0, invuln: 0,
      target: 3, keysTotal: 3, keys: [], jaws: [], cageOpen: false,
      time: 0, log: []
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
    pushLog(state, 'dkjr.intro', {}, 'system');
    setupStage(state, 1, true);
    return state.log.slice();
  }

  function setClimb(state, dir) {
    if (state.phase !== 'playing') { state.climbDir = 0; return; }
    state.climbDir = dir > 0 ? 1 : dir < 0 ? -1 : 0;
  }

  function switchLane(state, dir) {
    if (state.phase !== 'playing' || state.laneTimer > 0 || !dir) return false;
    const next = clamp(state.lane + Math.sign(dir), 0, LANE_X.length - 1);
    if (next === state.lane) return false;
    state.lane = next;
    state.laneTimer = LANE_COOLDOWN;
    return true;
  }

  function loseLife(state) {
    if (state.phase !== 'playing') return [];
    state.lives -= 1;
    pushLog(state, 'dkjr.hit', { lives: state.lives }, 'bad');
    const events = [{ type: 'hit', lives: state.lives, x: LANE_X[state.lane], y: state.y }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'dkjr.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    state.lane = START_LANE;
    state.y = START_Y;
    state.climbDir = 0;
    state.invuln = 1.8;
    state.jaws.forEach((j) => { j.pause = 1.1; });
    return events;
  }

  function finishStage(state) {
    const bonus = 500 * state.stage;
    state.score += bonus;
    pushLog(state, 'dkjr.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{ type: 'stageClear', stage: state.stage, bonus, nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = 1500 + state.lives * 250;
      state.score += winBonus;
      pushLog(state, 'dkjr.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    setupStage(state, state.stage + 1, true);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.1);
    const events = [];
    state.time += step;
    state.laneTimer = Math.max(0, state.laneTimer - step);
    state.invuln = Math.max(0, state.invuln - step);
    state.y = clamp(state.y + state.climbDir * CLIMB_SPEED * step, MIN_Y, MAX_Y);

    // keys
    for (let i = 0; i < state.keys.length; i += 1) {
      const key = state.keys[i];
      if (key.collected) continue;
      if (key.lane === state.lane && Math.abs(key.y - state.y) < 25) {
        key.collected = true;
        state.score += 100;
        pushLog(state, 'dkjr.key', { left: keysLeft(state), total: state.keysTotal }, 'good');
        events.push({ type: 'key', x: LANE_X[key.lane], y: key.y, points: 100, left: keysLeft(state), total: state.keysTotal });
        if (keysLeft(state) === 0 && !state.cageOpen) {
          state.cageOpen = true;
          pushLog(state, 'dkjr.cageOpen', {}, 'good');
          events.push({ type: 'cageOpen', x: LANE_X[CAGE_LANE], y: CAGE_Y });
        }
      }
    }

    // jaws
    for (let i = 0; i < state.jaws.length; i += 1) {
      const jaw = state.jaws[i];
      if (jaw.pause > 0) { jaw.pause = Math.max(0, jaw.pause - step); continue; }
      jaw.x += jaw.dir * jaw.speed * step;
      if (jaw.x > PLAY_RIGHT - 24) { jaw.x = PLAY_RIGHT - 24; jaw.dir = -1; }
      if (jaw.x < PLAY_LEFT + 24) { jaw.x = PLAY_LEFT + 24; jaw.dir = 1; }
      if (state.invuln <= 0 && Math.abs(jaw.y - state.y) < 29 && Math.abs(jaw.x - LANE_X[state.lane]) < 34) {
        events.push(...loseLife(state));
        if (state.phase !== 'playing') return events;
        return events;
      }
    }

    // cage
    if (state.cageOpen && state.lane === CAGE_LANE && state.y <= CAGE_CLEAR_Y) {
      events.push(...finishStage(state));
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase, stage: state.stage, maxStage: state.maxStage,
      score: state.score, lives: state.lives, lane: state.lane, laneX: LANE_X[state.lane],
      y: state.y, climbDir: state.climbDir, invuln: state.invuln,
      keysLeft: keysLeft(state), keysTotal: state.keysTotal, cageOpen: state.cageOpen,
      cageLane: CAGE_LANE, cageY: CAGE_Y,
      laneXs: LANE_X.slice(),
      keys: state.keys.map((k) => ({ id: k.id, lane: k.lane, y: k.y, collected: k.collected, phase: k.phase })),
      jaws: state.jaws.map((j) => ({ id: j.id, x: j.x, y: j.y, dir: j.dir, speed: j.speed, pause: j.pause, phase: j.phase })),
      time: state.time,
      log: state.log.map((entry) => ({ key: entry.key, values: entry.values ? { ...entry.values } : {}, kind: entry.kind }))
    };
  }

  window.DonkeyKongJrCore = {
    W, H, HEADER_H, PLAY_LEFT, PLAY_RIGHT, LANE_X, MIN_Y, MAX_Y, START_LANE, START_Y, CLIMB_SPEED, PLAYER_R, CAGE_LANE, CAGE_Y, CAGE_CLEAR_Y, MAX_STAGE, START_LIVES, STAGES,
    create, start, setClimb, switchLane, update, counts, keysLeft
  };
})();
