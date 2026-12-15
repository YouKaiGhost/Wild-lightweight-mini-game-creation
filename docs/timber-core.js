(function () {
  // Timber v0.1: alternate left and right chops, beat the clock, avoid bees.
  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const MAX_TREE = 3;
  const START_LIVES = 3;
  const CHOP_COOLDOWN = 0.12;
  const WRONG_COOLDOWN = 0.16;
  const SLIP_PENALTY = 0.8;
  const BEE_PENALTY = 1.25;
  const HAZARD_DURATION = 1.05;
  const HAZARD_EVERY = 4;
  const MAX_LOG = 24;

  const TREES = [
    { key: 'pine', chops: 12, time: 8.0 },
    { key: 'oak', chops: 16, time: 9.0 },
    { key: 'redwood', chops: 20, time: 10.0 }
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

  function pushLog(state, key, values, kind) {
    state.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) state.log.shift();
  }

  function setupTree(state, tree, logIt) {
    const def = TREES[Math.min(tree - 1, TREES.length - 1)];
    state.tree = tree;
    state.treeKey = def.key;
    state.target = def.chops;
    state.timeLimit = def.time;
    state.timeLeft = def.time;
    state.chopsDone = 0;
    state.nextSide = 'left';
    state.cooldown = 0;
    state.hazard = { active: false, side: 'left', timer: 0 };
    if (logIt) pushLog(state, 'timber.treeStart', { tree, chops: def.chops, time: def.time }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed, rng: makeRng(actualSeed), phase: 'ready',
      tree: 1, maxTree: MAX_TREE, treeKey: 'pine', score: 0, lives: START_LIVES,
      target: 12, timeLimit: 8, timeLeft: 8, chopsDone: 0, nextSide: 'left',
      cooldown: 0, hazard: { active: false, side: 'left', timer: 0 }, time: 0, log: []
    };
    state.log = [];
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.log = [];
    pushLog(state, 'timber.intro', {}, 'system');
    setupTree(state, 1, true);
    return state.log.slice();
  }

  function loseLife(state) {
    if (state.phase !== 'playing') return [];
    state.lives -= 1;
    pushLog(state, 'timber.timeout', { lives: state.lives }, 'bad');
    const events = [{ type: 'timeout', lives: state.lives }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'timber.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    setupTree(state, state.tree, false);
    pushLog(state, 'timber.retry', { tree: state.tree }, 'system');
    events.push({ type: 'retry', tree: state.tree });
    return events;
  }

  function finishTree(state) {
    const bonus = 400 * state.tree + Math.round(state.timeLeft * 10);
    state.score += bonus;
    pushLog(state, 'timber.treeClear', { tree: state.tree, bonus }, 'good');
    const events = [{ type: 'treeClear', tree: state.tree, bonus, timeLeft: state.timeLeft, nextTree: state.tree < MAX_TREE ? state.tree + 1 : null }];
    if (state.tree >= MAX_TREE) {
      state.phase = 'won';
      const winBonus = 1500 + state.lives * 250;
      state.score += winBonus;
      pushLog(state, 'timber.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    setupTree(state, state.tree + 1, true);
    events.push({ type: 'treeStart', tree: state.tree });
    return events;
  }

  function chop(state, side) {
    if (state.phase !== 'playing' || state.cooldown > 0) return [];
    if (side !== 'left' && side !== 'right') return [];
    if (side !== state.nextSide) {
      state.cooldown = WRONG_COOLDOWN;
      state.timeLeft = Math.max(0, state.timeLeft - SLIP_PENALTY);
      pushLog(state, 'timber.slip', { penalty: SLIP_PENALTY }, 'bad');
      return [{ type: 'slip', side, penalty: SLIP_PENALTY, timeLeft: state.timeLeft }];
    }
    if (state.hazard.active && state.hazard.side === side) {
      state.cooldown = WRONG_COOLDOWN;
      state.timeLeft = Math.max(0, state.timeLeft - BEE_PENALTY);
      state.hazard.active = false;
      pushLog(state, 'timber.sting', { penalty: BEE_PENALTY }, 'bad');
      return [{ type: 'sting', side, penalty: BEE_PENALTY, timeLeft: state.timeLeft }];
    }
    state.cooldown = CHOP_COOLDOWN;
    state.chopsDone += 1;
    state.score += 25;
    const points = 25;
    const lastSide = side;
    state.nextSide = side === 'left' ? 'right' : 'left';
    pushLog(state, 'timber.chop', { chops: state.chopsDone, target: state.target }, 'good');
    const events = [{ type: 'chop', side: lastSide, chops: state.chopsDone, target: state.target, points, nextSide: state.nextSide }];
    if (state.chopsDone >= state.target) {
      events.push(...finishTree(state));
      return events;
    }
    if (state.chopsDone % HAZARD_EVERY === 0) {
      state.hazard = { active: true, side: state.rng() < 0.5 ? 'left' : 'right', timer: HAZARD_DURATION };
      events.push({ type: 'hazard', side: state.hazard.side });
    }
    return events;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.1);
    state.time += step;
    state.cooldown = Math.max(0, state.cooldown - step);
    if (state.hazard.active) {
      state.hazard.timer -= step;
      if (state.hazard.timer <= 0) state.hazard = { active: false, side: 'left', timer: 0 };
    }
    state.timeLeft -= step;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      return loseLife(state);
    }
    return [];
  }

  function counts(state) {
    return {
      phase: state.phase, tree: state.tree, maxTree: state.maxTree, treeKey: state.treeKey,
      score: state.score, lives: state.lives, target: state.target,
      timeLimit: state.timeLimit, timeLeft: state.timeLeft, chopsDone: state.chopsDone,
      nextSide: state.nextSide, cooldown: state.cooldown,
      hazard: { active: state.hazard.active, side: state.hazard.side, timer: state.hazard.timer },
      time: state.time,
      log: state.log.map((entry) => ({ key: entry.key, values: entry.values ? { ...entry.values } : {}, kind: entry.kind }))
    };
  }

  window.TimberCore = {
    W, H, HEADER_H, MAX_TREE, START_LIVES, CHOP_COOLDOWN, SLIP_PENALTY, BEE_PENALTY, HAZARD_DURATION, TREES,
    create, start, chop, update, counts
  };
})();
