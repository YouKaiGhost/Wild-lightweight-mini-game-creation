(function () {
  // Popeye v0.1: catch Olive's falling items, grab spinach, and punch Bluto.
  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const PLAY_LEFT = 64;
  const PLAY_RIGHT = 656;
  const DOCK_Y = 540;
  const PLAYER_SPEED = 238;
  const JUMP_V = 440;
  const GRAVITY = 1000;
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const SPINACH_TIME = 10;
  const MAX_LOG = 24;
  const ITEM_KINDS = ['heart', 'letter', 'music'];

  const STAGES = [
    { target: 4, itemGap: 1.35, itemSpeed: 108, spinachGap: 6.6, spinachSpeed: 96, hagSpeed: 62, blutoSpeed: 78 },
    { target: 5, itemGap: 1.22, itemSpeed: 122, spinachGap: 6.2, spinachSpeed: 104, hagSpeed: 74, blutoSpeed: 92 },
    { target: 6, itemGap: 1.1, itemSpeed: 136, spinachGap: 5.8, spinachSpeed: 112, hagSpeed: 86, blutoSpeed: 106 }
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

  function resetPopeye(state) {
    state.x = 360;
    state.jumpOffset = 0;
    state.vy = 0;
    state.grounded = true;
    state.inputX = 0;
  }

  function buildStage(state, stage, logIt) {
    const def = STAGES[Math.min(stage - 1, STAGES.length - 1)];
    state.stage = stage;
    state.target = def.target;
    state.quota = def.target;
    state.caught = 0;
    state.pickups = [];
    state.nextId = 1;
    state.time = 0;
    state.invuln = 0;
    state.spinach = false;
    state.spinachTimer = 0;
    state.itemTimer = 0.75;
    state.spinachTimerSpawn = 2.8;
    state.punchFlash = 0;
    state.enemies = {
      hag: { x: 590, startX: 590, speed: def.hagSpeed, radius: 22, clearHeight: 56, pause: 0 },
      bluto: { x: 110, startX: 110, speed: def.blutoSpeed, radius: 26, clearHeight: 84, pause: 0, knocked: false, respawnTimer: 0 }
    };
    resetPopeye(state);
    if (logIt) pushLog(state, 'popeye.stageStart', { stage, target: def.target }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed, rng: makeRng(actualSeed), phase: 'ready',
      stage: 1, maxStage: MAX_STAGE, score: 0, lives: START_LIVES,
      x: 360, jumpOffset: 0, vy: 0, grounded: true, inputX: 0,
      caught: 0, target: 4, quota: 4, spinach: false, spinachTimer: 0,
      invuln: 0, itemTimer: 0.75, spinachTimerSpawn: 2.8, punchFlash: 0,
      pickups: [], nextId: 1,
      enemies: {
        hag: { x: 590, startX: 590, speed: 62, radius: 22, clearHeight: 56, pause: 0 },
        bluto: { x: 110, startX: 110, speed: 78, radius: 26, clearHeight: 84, pause: 0, knocked: false, respawnTimer: 0 }
      },
      time: 0, log: []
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
    state.log = [];
    pushLog(state, 'popeye.intro', {}, 'system');
    buildStage(state, 1, true);
    return state.log.slice();
  }

  function setInput(state, dx) {
    if (state.phase !== 'playing') { state.inputX = 0; return; }
    const value = Number.isFinite(dx) ? dx : 0;
    state.inputX = clamp(value, -1, 1);
  }

  function jump(state) {
    if (state.phase !== 'playing' || !state.grounded) return false;
    state.grounded = false;
    state.vy = -JUMP_V;
    return true;
  }

  function pickX(state) {
    return PLAY_LEFT + 28 + state.rng() * (PLAY_RIGHT - PLAY_LEFT - 56);
  }

  function spawnPickup(state, type) {
    const def = STAGES[Math.min(state.stage - 1, STAGES.length - 1)];
    const kind = type === 'spinach' ? 'spinach' : ITEM_KINDS[(state.nextId - 1) % ITEM_KINDS.length];
    const pickup = {
      id: state.nextId++,
      type,
      kind,
      x: pickX(state),
      y: 150,
      speed: (type === 'spinach' ? def.spinachSpeed : def.itemSpeed) + state.rng() * 14,
      phase: state.rng() * Math.PI * 2
    };
    state.pickups.push(pickup);
    return pickup;
  }

  function loseLife(state, source) {
    if (state.phase !== 'playing') return [];
    const hitX = state.x;
    const hitY = DOCK_Y - 52 - state.jumpOffset;
    state.lives -= 1;
    pushLog(state, 'popeye.hit', { lives: state.lives }, 'bad');
    const events = [{ type: 'hit', lives: state.lives, source, x: hitX, y: hitY }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'popeye.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPopeye(state);
    state.invuln = 1.8;
    state.enemies.hag.pause = 1.1;
    state.enemies.bluto.pause = 1.1;
    return events;
  }

  function finishStage(state) {
    const bonus = 500 * state.stage;
    state.score += bonus;
    pushLog(state, 'popeye.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{ type: 'stageClear', stage: state.stage, bonus, nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = 1500 + state.lives * 250;
      state.score += winBonus;
      pushLog(state, 'popeye.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    buildStage(state, state.stage + 1, true);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function punchBluto(state, events) {
    const bluto = state.enemies.bluto;
    state.spinach = false;
    state.spinachTimer = 0;
    state.score += 300;
    state.punchFlash = 0.35;
    bluto.knocked = true;
    bluto.respawnTimer = 2.6;
    pushLog(state, 'popeye.punch', { points: 300 }, 'good');
    events.push({ type: 'punch', x: bluto.x, y: DOCK_Y - 50, points: 300 });
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.1);
    const events = [];
    const def = STAGES[Math.min(state.stage - 1, STAGES.length - 1)];
    state.time += step;
    state.invuln = Math.max(0, state.invuln - step);
    state.punchFlash = Math.max(0, state.punchFlash - step);

    // Popeye movement and jump
    state.x = clamp(state.x + state.inputX * PLAYER_SPEED * step, PLAY_LEFT, PLAY_RIGHT);
    if (!state.grounded) {
      state.vy += GRAVITY * step;
      state.jumpOffset -= state.vy * step;
      if (state.jumpOffset <= 0) {
        state.jumpOffset = 0;
        state.vy = 0;
        state.grounded = true;
      }
    }

    // spinach power timer
    if (state.spinach) {
      state.spinachTimer -= step;
      if (state.spinachTimer <= 0) {
        state.spinach = false;
        state.spinachTimer = 0;
        pushLog(state, 'popeye.spinachOut', {}, 'system');
      }
    }

    // spawn pickups
    state.itemTimer -= step;
    if (state.itemTimer <= 0) {
      spawnPickup(state, 'item');
      state.itemTimer = def.itemGap + state.rng() * 0.45;
    }
    state.spinachTimerSpawn -= step;
    if (state.spinachTimerSpawn <= 0) {
      spawnPickup(state, 'spinach');
      state.spinachTimerSpawn = def.spinachGap + state.rng() * 1.4;
    }

    // move pickups, check catch and misses
    const bodyTop = DOCK_Y - 80 - state.jumpOffset;
    const bodyBottom = DOCK_Y + 2;
    const remaining = [];
    for (let i = 0; i < state.pickups.length; i += 1) {
      const p = state.pickups[i];
      p.y += p.speed * step;
      const inBand = p.y >= bodyTop && p.y <= bodyBottom;
      const inReach = Math.abs(p.x - state.x) < (p.type === 'spinach' ? 38 : 34);
      if (inBand && inReach) {
        if (p.type === 'spinach') {
          state.spinach = true;
          state.spinachTimer = SPINACH_TIME;
          pushLog(state, 'popeye.spinach', {}, 'good');
          events.push({ type: 'spinach', x: p.x, y: p.y, points: 0, seconds: SPINACH_TIME });
        } else {
          state.caught += 1;
          state.score += 100;
          pushLog(state, 'popeye.catch', { caught: state.caught, target: state.target }, 'good');
          events.push({ type: 'catch', x: p.x, y: p.y, points: 100, kind: p.kind, caught: state.caught, target: state.target });
          if (state.caught >= state.target) {
            remaining.push(...state.pickups.slice(i + 1));
            state.pickups = remaining;
            events.push(...finishStage(state));
            return events;
          }
        }
      } else if (p.y >= DOCK_Y - 4) {
        if (p.type === 'spinach') {
          events.push({ type: 'spinachMiss', x: p.x, y: DOCK_Y - 8 });
        } else {
          events.push({ type: 'miss', x: p.x, y: DOCK_Y - 8, kind: p.kind });
        }
      } else {
        remaining.push(p);
      }
    }
    state.pickups = remaining;

    // Sea Hag
    const hag = state.enemies.hag;
    if (hag.pause > 0) hag.pause = Math.max(0, hag.pause - step);
    else {
      const dir = Math.sign(state.x - hag.x);
      if (dir !== 0) hag.x = clamp(hag.x + dir * hag.speed * step, PLAY_LEFT + 20, PLAY_RIGHT - 20);
      if (state.invuln <= 0 && Math.abs(hag.x - state.x) < hag.radius + 18 && state.jumpOffset < hag.clearHeight) {
        events.push(...loseLife(state, 'hag'));
        if (state.phase !== 'playing') return events;
        return events;
      }
    }

    // Bluto
    const bluto = state.enemies.bluto;
    if (bluto.knocked) {
      bluto.respawnTimer -= step;
      if (bluto.respawnTimer <= 0) {
        bluto.knocked = false;
        bluto.respawnTimer = 0;
        bluto.x = state.x > 360 ? PLAY_LEFT + 10 : PLAY_RIGHT - 10;
        bluto.pause = 0.9;
        events.push({ type: 'blutoBack', x: bluto.x, y: DOCK_Y - 50 });
      }
    } else if (bluto.pause > 0) {
      bluto.pause = Math.max(0, bluto.pause - step);
    } else {
      const dir = Math.sign(state.x - bluto.x);
      if (dir !== 0) bluto.x = clamp(bluto.x + dir * bluto.speed * step, PLAY_LEFT + 20, PLAY_RIGHT - 20);
      if (state.invuln <= 0 && Math.abs(bluto.x - state.x) < bluto.radius + 18 && state.jumpOffset < bluto.clearHeight) {
        if (state.spinach) {
          punchBluto(state, events);
        } else {
          events.push(...loseLife(state, 'bluto'));
          if (state.phase !== 'playing') return events;
          return events;
        }
      }
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase, stage: state.stage, maxStage: state.maxStage,
      score: state.score, lives: state.lives, x: state.x,
      jumpOffset: state.jumpOffset, vy: state.vy, grounded: state.grounded, inputX: state.inputX,
      caught: state.caught, target: state.target, quota: state.quota,
      spinach: state.spinach, spinachTimer: state.spinachTimer, invuln: state.invuln,
      pickups: state.pickups.map((p) => ({ id: p.id, type: p.type, kind: p.kind, x: p.x, y: p.y, speed: p.speed, phase: p.phase })),
      enemies: {
        hag: { x: state.enemies.hag.x, speed: state.enemies.hag.speed, pause: state.enemies.hag.pause },
        bluto: { x: state.enemies.bluto.x, speed: state.enemies.bluto.speed, pause: state.enemies.bluto.pause, knocked: state.enemies.bluto.knocked, respawnTimer: state.enemies.bluto.respawnTimer }
      },
      time: state.time,
      log: state.log.map((entry) => ({ key: entry.key, values: entry.values ? { ...entry.values } : {}, kind: entry.kind }))
    };
  }

  window.PopeyeCore = {
    W, H, HEADER_H, PLAY_LEFT, PLAY_RIGHT, DOCK_Y, PLAYER_SPEED, JUMP_V, GRAVITY, MAX_STAGE, START_LIVES, SPINACH_TIME, STAGES,
    create, start, setInput, jump, update, counts
  };
})();
