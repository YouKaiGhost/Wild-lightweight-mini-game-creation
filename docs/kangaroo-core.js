(function () {
  // Kangaroo v0.1: climb the jungle levels, punch monkeys, collect fruit.
  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const LEVEL_Y = [510, 370, 230];
  const LADDERS = [180, 540];
  const PLAY_LEFT = 70;
  const PLAY_RIGHT = 650;
  const JOEY_X = 360;
  const START_X = 360;
  const SPEED = 225;
  const CLIMB_COOLDOWN = 0.2;
  const PUNCH_COOLDOWN = 0.26;
  const PUNCH_RANGE = 54;
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const MAX_LOG = 24;

  const STAGES = [
    {
      fruits: [
        { level: 0, x: 120 }, { level: 0, x: 600 }, { level: 1, x: 300 }, { level: 2, x: 510 }
      ],
      monkeys: [ { x: 100 }, { x: 620 }, { x: 300 } ],
      monkeySpeed: 56, climbTime: 0.85
    },
    {
      fruits: [
        { level: 0, x: 140 }, { level: 0, x: 580 }, { level: 1, x: 110 }, { level: 1, x: 610 }, { level: 2, x: 280 }
      ],
      monkeys: [ { x: 100 }, { x: 620 }, { x: 220 }, { x: 500 } ],
      monkeySpeed: 64, climbTime: 0.75
    },
    {
      fruits: [
        { level: 0, x: 120 }, { level: 0, x: 600 }, { level: 1, x: 280 }, { level: 1, x: 440 }, { level: 2, x: 150 }, { level: 2, x: 570 }
      ],
      monkeys: [ { x: 100 }, { x: 620 }, { x: 210 }, { x: 510 }, { x: 360 } ],
      monkeySpeed: 72, climbTime: 0.65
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

  function fruitsLeft(state) { return state.fruits.filter((f) => !f.collected).length; }
  function monkeysLeft(state) { return state.monkeys.filter((m) => !m.out).length; }

  function setupStage(state, stage, logIt) {
    const def = STAGES[Math.min(stage - 1, STAGES.length - 1)];
    state.stage = stage;
    state.level = 0;
    state.x = START_X;
    state.inputX = 0;
    state.climbTimer = 0;
    state.punchTimer = 0;
    state.invuln = 0;
    state.fruits = def.fruits.map((f, i) => ({ id: i + 1, level: f.level, x: f.x, collected: false, phase: state.rng() * Math.PI * 2 }));
    state.fruitsTotal = def.fruits.length;
    state.monkeys = def.monkeys.map((m, i) => ({
      id: i + 1, level: 0, x: m.x, startX: m.x, state: 'walk',
      climbTimer: 0, ladderX: i % 2 === 0 ? LADDERS[0] : LADDERS[1],
      out: false, pause: 0, phase: state.rng() * Math.PI * 2
    }));
    state.monkeysTotal = def.monkeys.length;
    state.monkeySpeed = def.monkeySpeed;
    state.climbTime = def.climbTime;
    if (logIt) pushLog(state, 'kangaroo.stageStart', { stage, fruits: def.fruits.length, monkeys: def.monkeys.length }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed, rng: makeRng(actualSeed), phase: 'ready',
      stage: 1, maxStage: MAX_STAGE, score: 0, lives: START_LIVES,
      level: 0, x: START_X, inputX: 0, climbTimer: 0, punchTimer: 0, invuln: 0,
      fruits: [], fruitsTotal: 4, monkeys: [], monkeysTotal: 3,
      monkeySpeed: 56, climbTime: 0.85, time: 0, log: []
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
    pushLog(state, 'kangaroo.intro', {}, 'system');
    setupStage(state, 1, true);
    return state.log.slice();
  }

  function setMove(state, dir) {
    if (state.phase !== 'playing') { state.inputX = 0; return; }
    state.inputX = clamp(Number.isFinite(dir) ? dir : 0, -1, 1);
  }

  function climb(state, dir) {
    if (state.phase !== 'playing' || state.climbTimer > 0 || !dir) return false;
    let ladder = null;
    LADDERS.forEach((x) => { if (Math.abs(state.x - x) < 27) ladder = x; });
    if (ladder === null) return false;
    const next = state.level + (dir > 0 ? 1 : -1);
    if (next < 0 || next >= LEVEL_Y.length) return false;
    state.level = next;
    state.x = ladder;
    state.climbTimer = CLIMB_COOLDOWN;
    return true;
  }

  function resetRound(state) {
    state.level = 0;
    state.x = START_X;
    state.inputX = 0;
    state.climbTimer = 0;
    state.punchTimer = 0;
    state.invuln = 1.6;
    state.monkeys.forEach((m) => {
      m.level = 0;
      m.x = m.startX;
      m.state = 'walk';
      m.climbTimer = 0;
      m.pause = 1.1;
      m.ladderX = m.id % 2 === 0 ? LADDERS[1] : LADDERS[0];
    });
  }

  function loseLife(state, source) {
    if (state.phase !== 'playing') return [];
    state.lives -= 1;
    const events = [{ type: source === 'joey' ? 'joeyHit' : 'hit', lives: state.lives, source }];
    pushLog(state, 'kangaroo.hit', { lives: state.lives }, 'bad');
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'kangaroo.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetRound(state);
    return events;
  }

  function punch(state) {
    if (state.phase !== 'playing' || state.punchTimer > 0) return [];
    state.punchTimer = PUNCH_COOLDOWN;
    let target = null;
    for (let i = 0; i < state.monkeys.length; i += 1) {
      const m = state.monkeys[i];
      if (m.out || m.state === 'climb' || m.level !== state.level) continue;
      if (Math.abs(m.x - state.x) <= PUNCH_RANGE) { target = m; break; }
    }
    if (!target) return [{ type: 'whiff' }];
    target.out = true;
    state.score += 250;
    pushLog(state, 'kangaroo.punchLog', { left: monkeysLeft(state), total: state.monkeysTotal }, 'good');
    const events = [{ type: 'punch', x: target.x, level: target.level, points: 250, left: monkeysLeft(state), total: state.monkeysTotal }];
    return events;
  }

  function finishStage(state) {
    const bonus = 500 * state.stage;
    state.score += bonus;
    pushLog(state, 'kangaroo.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{ type: 'stageClear', stage: state.stage, bonus, nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = 1500 + state.lives * 250;
      state.score += winBonus;
      pushLog(state, 'kangaroo.matchWon', { score: state.score }, 'good');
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
    state.climbTimer = Math.max(0, state.climbTimer - step);
    state.punchTimer = Math.max(0, state.punchTimer - step);
    state.invuln = Math.max(0, state.invuln - step);

    state.x = clamp(state.x + (state.inputX || 0) * SPEED * step, PLAY_LEFT, PLAY_RIGHT);

    // fruit
    for (let i = 0; i < state.fruits.length; i += 1) {
      const fruit = state.fruits[i];
      if (fruit.collected) continue;
      if (fruit.level === state.level && Math.abs(fruit.x - state.x) < 26) {
        fruit.collected = true;
        state.score += 100;
        pushLog(state, 'kangaroo.fruit', { left: fruitsLeft(state), total: state.fruitsTotal }, 'good');
        events.push({ type: 'fruit', x: fruit.x, level: fruit.level, points: 100, left: fruitsLeft(state), total: state.fruitsTotal });
        if (fruitsLeft(state) === 0 && monkeysLeft(state) === 0) {
          events.push(...finishStage(state));
          return events;
        }
      }
    }

    // monkeys
    for (let i = 0; i < state.monkeys.length; i += 1) {
      const m = state.monkeys[i];
      if (m.out) continue;
      if (m.pause > 0) { m.pause = Math.max(0, m.pause - step); continue; }
      if (m.state === 'climb') {
        m.climbTimer -= step;
        if (m.climbTimer <= 0) {
          m.level += 1;
          m.state = 'walk';
          m.ladderX = m.level < 2 ? (m.ladderX === LADDERS[0] ? LADDERS[1] : LADDERS[0]) : m.ladderX;
        }
      } else if (m.level >= 2) {
        const dx = JOEY_X - m.x;
        if (Math.abs(dx) < 24) {
          events.push(...loseLife(state, 'joey'));
          if (state.phase !== 'playing') return events;
          return events;
        }
        m.x += Math.sign(dx) * state.monkeySpeed * step;
      } else {
        const dx = m.ladderX - m.x;
        if (Math.abs(dx) < 5) {
          m.state = 'climb';
          m.climbTimer = state.climbTime;
          m.x = m.ladderX;
        } else {
          m.x += Math.sign(dx) * state.monkeySpeed * step;
        }
      }
      // contact with the mother
      if (m.state !== 'climb' && state.invuln <= 0 && m.level === state.level && Math.abs(m.x - state.x) < 34) {
        events.push(...loseLife(state, 'monkey'));
        if (state.phase !== 'playing') return events;
        return events;
      }
    }

    if (fruitsLeft(state) === 0 && monkeysLeft(state) === 0) {
      events.push(...finishStage(state));
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase, stage: state.stage, maxStage: state.maxStage,
      score: state.score, lives: state.lives, level: state.level, x: state.x,
      inputX: state.inputX || 0, climbTimer: state.climbTimer, punchTimer: state.punchTimer, invuln: state.invuln,
      fruits: state.fruits.map((f) => ({ id: f.id, level: f.level, x: f.x, collected: f.collected, phase: f.phase })),
      fruitsLeft: fruitsLeft(state), fruitsTotal: state.fruitsTotal,
      monkeys: state.monkeys.map((m) => ({ id: m.id, level: m.level, x: m.x, state: m.state, climbTimer: m.climbTimer, ladderX: m.ladderX, out: m.out, pause: m.pause, phase: m.phase })),
      monkeysLeft: monkeysLeft(state), monkeysTotal: state.monkeysTotal,
      levelsY: LEVEL_Y.slice(), ladders: LADDERS.slice(), joeyX: JOEY_X,
      time: state.time,
      log: state.log.map((entry) => ({ key: entry.key, values: entry.values ? { ...entry.values } : {}, kind: entry.kind }))
    };
  }

  window.KangarooCore = {
    W, H, HEADER_H, LEVEL_Y, LADDERS, PLAY_LEFT, PLAY_RIGHT, JOEY_X, MAX_STAGE, START_LIVES, STAGES,
    create, start, setMove, climb, punch, update, counts
  };
})();
