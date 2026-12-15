(function () {
  // Bank Panic v0.1: watch three doors and pick bandit or customer.
  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const LANES = [180, 360, 540];
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const MOVE_COOLDOWN = 0.16;
  const FIRE_COOLDOWN = 0.2;
  const MAX_LOG = 24;

  const NAMES = ['left', 'center', 'right'];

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
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function doorState() {
    return { open: false, type: null, timer: 0, shootTimer: 0, shot: false };
  }

  function setupStage(state, stage) {
    state.stage = stage;
    state.doors = [doorState(), doorState(), doorState()];
    state.banditsKilled = 0;
    state.banditsTarget = 6 + stage * 2;
    state.spawnTimer = 0.6;
    state.moveTimer = 0;
    state.fireTimer = 0;
    pushLog(state, 'bank.stageStart', { stage, target: state.banditsTarget }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      stage: 1,
      maxStage: MAX_STAGE,
      score: 0,
      lives: START_LIVES,
      lane: 1,
      doors: [doorState(), doorState(), doorState()],
      banditsKilled: 0,
      banditsTarget: 8,
      spawnTimer: 0.6,
      moveTimer: 0,
      fireTimer: 0,
      time: 0,
      log: []
    };
    state.log = [];
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.stage = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.lane = 1;
    state.time = 0;
    state.log = [];
    pushLog(state, 'bank.intro', {}, 'system');
    setupStage(state, 1);
    return state.log.slice();
  }

  function move(state, dir) {
    if (state.phase !== 'playing' || state.moveTimer > 0 || !dir) {
      return false;
    }
    state.lane = Math.max(0, Math.min(2, state.lane + dir));
    state.moveTimer = MOVE_COOLDOWN;
    return true;
  }

  function shoot(state) {
    if (state.phase !== 'playing' || state.fireTimer > 0) {
      return [];
    }
    state.fireTimer = FIRE_COOLDOWN;
    const door = state.doors[state.lane];
    const events = [{ type: 'shot', lane: state.lane }];
    if (!door.open) {
      events.push({ type: 'miss', lane: state.lane });
      return events;
    }
    if (door.type === 'bandit') {
      door.open = false;
      state.banditsKilled += 1;
      state.score += 100;
      pushLog(state, 'bank.banditDown', { lane: NAMES[state.lane] }, 'good');
      events.push({ type: 'banditDown', lane: state.lane, points: 100, target: state.banditsTarget, killed: state.banditsKilled });
      if (state.banditsKilled >= state.banditsTarget) {
        events.push(...finishStage(state));
      }
    } else if (door.type === 'customer') {
      door.open = false;
      events.push(...loseLife(state, 'customer'));
    }
    return events;
  }

  function loseLife(state, source) {
    if (state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'bank.hit', { lives: state.lives }, 'bad');
    const events = [{ type: 'hit', lives: state.lives, source }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'bank.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    state.doors.forEach((door) => {
      door.open = false;
      door.type = null;
      door.timer = 0;
    });
    state.spawnTimer = 1.2;
    return events;
  }

  function finishStage(state) {
    const bonus = 400 * state.stage;
    state.score += bonus;
    pushLog(state, 'bank.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{ type: 'stageClear', stage: state.stage, bonus, nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = 1800 + state.lives * 250;
      state.score += winBonus;
      pushLog(state, 'bank.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    setupStage(state, state.stage + 1);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function openDoor(state) {
    if (state.doors.filter((door) => door.open).length >= 2) {
      return false;
    }
    const closed = state.doors
      .map((door, index) => (door.open ? null : index))
      .filter((index) => index !== null);
    if (!closed.length) {
      return false;
    }
    const lane = closed[Math.floor(state.rng() * closed.length)];
    const door = state.doors[lane];
    const isBandit = state.rng() < 0.72;
    door.open = true;
    door.type = isBandit ? 'bandit' : 'customer';
    door.timer = isBandit ? 2.1 - state.stage * 0.2 : 1.7;
    door.shootTimer = isBandit ? 1.35 - state.stage * 0.15 : 0;
    door.lane = lane;
    return { lane, type: door.type };
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    const events = [];
    state.time += step;
    state.moveTimer = Math.max(0, state.moveTimer - step);
    state.fireTimer = Math.max(0, state.fireTimer - step);
    state.spawnTimer -= step;
    if (state.spawnTimer <= 0) {
      const opened = openDoor(state);
      if (opened) {
        events.push({ type: 'open', lane: opened.lane, kind: opened.type });
      }
      state.spawnTimer = 1.15 - state.stage * 0.1 + state.rng() * 0.4;
    }
    state.doors.forEach((door, lane) => {
      if (!door.open) {
        return;
      }
      door.timer -= step;
      if (door.type === 'bandit') {
        door.shootTimer -= step;
        if (door.shootTimer <= 0 && !door.shot) {
          door.shot = true;
          events.push(...loseLife(state, 'bandit'));
          door.open = false;
          door.type = null;
        }
      } else if (door.timer <= 0) {
        state.score += 25;
        events.push({ type: 'customerLeft', lane, points: 25 });
        door.open = false;
        door.type = null;
      }
    });
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      stage: state.stage,
      maxStage: state.maxStage,
      score: state.score,
      lives: state.lives,
      lane: state.lane,
      lanes: LANES.slice(),
      doors: state.doors.map((door) => ({
        open: door.open, type: door.type, timer: door.timer, shootTimer: door.shootTimer
      })),
      banditsKilled: state.banditsKilled,
      banditsTarget: state.banditsTarget,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.BankPanicCore = {
    W, H, HEADER_H, LANES, MAX_STAGE, START_LIVES,
    create, start, move, shoot, update, counts
  };
})();
