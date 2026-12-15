(function () {
  // Roc'n Rope v0.1: swing from anchors and release at the right angle to climb.
  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const GRAVITY = 60;
  const GRAB_RADIUS = 66;
  const MAX_ANGLE = 1.0;
  const ROPE_LEN = 92;
  const PLAYER_R = 11;
  const BIRD_R = 20;
  const MAX_LOG = 24;

  const STAGES = [
    {
      speed: 2.2,
      anchors: [ { x: 120, y: 480 }, { x: 305, y: 388 }, { x: 120, y: 296 }, { x: 305, y: 204 }, { x: 495, y: 112 } ],
      birds: [ { y: 330, speed: 78 } ]
    },
    {
      speed: 2.4,
      anchors: [ { x: 600, y: 480 }, { x: 410, y: 388 }, { x: 600, y: 296 }, { x: 408, y: 204 }, { x: 218, y: 112 } ],
      birds: [ { y: 330, speed: 86 }, { y: 220, speed: 72 } ]
    },
    {
      speed: 2.6,
      anchors: [ { x: 120, y: 480 }, { x: 310, y: 400 }, { x: 120, y: 322 }, { x: 310, y: 244 }, { x: 500, y: 182 }, { x: 360, y: 104 } ],
      birds: [ { y: 345, speed: 92 }, { y: 260, speed: 78 }, { y: 170, speed: 86 } ]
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

  function pushLog(state, key, values, kind) {
    state.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) state.log.shift();
  }

  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

  function playerOnRope(state) {
    const anchor = state.anchors[state.currentAnchor];
    state.x = anchor.x + Math.sin(state.angle) * ROPE_LEN;
    state.y = anchor.y + Math.cos(state.angle) * ROPE_LEN;
  }

  function resetOnAnchor(state, index, fresh) {
    state.currentAnchor = index;
    state.attached = true;
    state.angle = fresh ? -MAX_ANGLE * 0.6 : clamp(state.angle, -MAX_ANGLE, MAX_ANGLE);
    state.dir = 1;
    state.vx = 0;
    state.vy = 0;
    playerOnRope(state);
  }

  function setupStage(state, stage) {
    const def = STAGES[Math.min(stage - 1, STAGES.length - 1)];
    state.stage = stage;
    state.anchors = def.anchors.map((a) => ({ x: a.x, y: a.y }));
    state.swingSpeed = def.speed;
    state.currentAnchor = 0;
    state.invuln = 0;
    resetOnAnchor(state, 0, true);
    state.birds = [];
    for (let i = 0; i < def.birds.length; i += 1) {
      const b = def.birds[i];
      const fromLeft = (stage + i) % 2 === 0;
      const speed = b.speed + state.rng() * 14;
      state.birds.push({
        x: fromLeft ? 90 + state.rng() * 120 : 510 + state.rng() * 110,
        y: b.y,
        baseY: b.y,
        speed,
        dir: fromLeft ? 1 : -1,
        phase: state.rng() * Math.PI * 2
      });
    }
    pushLog(state, 'roc.stageStart', { stage, anchors: def.anchors.length - 1 }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed, rng: makeRng(actualSeed), phase: 'ready',
      stage: 1, maxStage: MAX_STAGE, score: 0, lives: START_LIVES,
      anchors: [], currentAnchor: 0, swingSpeed: STAGES[0].speed,
      attached: true, angle: -0.5, dir: 1, x: 0, y: 0, vx: 0, vy: 0,
      invuln: 0, birds: [], time: 0, log: []
    };
    state.log = [];
    state.anchors = STAGES[0].anchors.map((a) => ({ x: a.x, y: a.y }));
    playerOnRope(state);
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
    pushLog(state, 'roc.intro', {}, 'system');
    setupStage(state, 1);
    return state.log.slice();
  }

  function release(state) {
    if (state.phase !== 'playing' || !state.attached) return [];
    const omega = state.dir * state.swingSpeed;
    state.vx = Math.cos(state.angle) * ROPE_LEN * omega;
    state.vy = -Math.sin(state.angle) * ROPE_LEN * omega;
    state.attached = false;
    return [{ type: 'release', angle: state.angle }];
  }

  function loseLife(state, source) {
    if (state.phase !== 'playing') return [];
    const hitX = clamp(state.x, 20, W - 20);
    const hitY = clamp(state.y, HEADER_H + 20, H - 20);
    state.lives -= 1;
    pushLog(state, source === 'fall' ? 'roc.fall' : 'roc.hit', { lives: state.lives }, 'bad');
    const events = [{ type: 'hit', lives: state.lives, source, x: hitX, y: hitY }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'roc.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetOnAnchor(state, state.currentAnchor, true);
    state.invuln = 1.4;
    return events;
  }

  function finishStage(state) {
    const bonus = 500 * state.stage;
    state.score += bonus;
    pushLog(state, 'roc.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{ type: 'stageClear', stage: state.stage, bonus, nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = 2000 + state.lives * 250;
      state.score += winBonus;
      pushLog(state, 'roc.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    setupStage(state, state.stage + 1);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function grabAnchor(state, index) {
    const anchor = state.anchors[index];
    const rawAngle = Math.atan2(state.x - anchor.x, state.y - anchor.y);
    state.currentAnchor = index;
    state.attached = true;
    state.angle = clamp(rawAngle, -MAX_ANGLE, MAX_ANGLE);
    state.dir = state.vx >= 0 ? 1 : -1;
    state.vx = 0;
    state.vy = 0;
    playerOnRope(state);
    const points = 100;
    state.score += points;
    pushLog(state, 'roc.grab', { anchor: index + 1, points }, 'good');
    const events = [{ type: 'grab', anchor: index, points, x: anchor.x, y: anchor.y }];
    if (index >= state.anchors.length - 1) {
      events.push(...finishStage(state));
    }
    return events;
  }

  function substep(state, dt) {
    const events = [];
    state.time += dt;
    // move birds
    state.birds.forEach((bird) => {
      bird.x += bird.dir * bird.speed * dt;
      if (bird.x > 660) { bird.x = 660; bird.dir = -1; }
      if (bird.x < 60) { bird.x = 60; bird.dir = 1; }
      bird.y = bird.baseY + Math.sin(state.time * 2.4 + bird.phase) * 11;
    });
    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);

    if (state.attached) {
      const anchor = state.anchors[state.currentAnchor];
      state.angle += state.dir * state.swingSpeed * dt;
      if (state.angle >= MAX_ANGLE) { state.angle = MAX_ANGLE; state.dir = -1; }
      if (state.angle <= -MAX_ANGLE) { state.angle = -MAX_ANGLE; state.dir = 1; }
      state.x = anchor.x + Math.sin(state.angle) * ROPE_LEN;
      state.y = anchor.y + Math.cos(state.angle) * ROPE_LEN;
    } else {
      state.vy += GRAVITY * dt;
      state.x += state.vx * dt;
      state.y += state.vy * dt;
      // grab the nearest higher anchor we pass
      let best = -1;
      let bestDist = GRAB_RADIUS;
      for (let i = state.currentAnchor + 1; i < state.anchors.length; i += 1) {
        const a = state.anchors[i];
        const d = Math.hypot(state.x - a.x, state.y - a.y);
        if (d <= bestDist) { bestDist = d; best = i; }
      }
      if (best >= 0) {
        events.push(...grabAnchor(state, best));
        return events;
      }
      if (state.y > H + 30) {
        events.push(...loseLife(state, 'fall'));
        return events;
      }
    }
    // bird collision
    if (state.phase === 'playing' && state.invuln <= 0) {
      for (let i = 0; i < state.birds.length; i += 1) {
        const bird = state.birds[i];
        if (Math.hypot(state.x - bird.x, state.y - bird.y) < PLAYER_R + BIRD_R) {
          events.push(...loseLife(state, 'roc'));
          break;
        }
      }
    }
    return events;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const total = Math.min(dt, 0.1);
    const steps = Math.max(1, Math.ceil(total / (1 / 120)));
    const step = total / steps;
    const events = [];
    for (let i = 0; i < steps && state.phase === 'playing'; i += 1) {
      const ev = substep(state, step);
      if (ev.length) events.push(...ev);
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase, stage: state.stage, maxStage: state.maxStage,
      score: state.score, lives: state.lives, currentAnchor: state.currentAnchor,
      anchors: state.anchors.map((a) => ({ x: a.x, y: a.y })),
      attachCount: state.anchors.length, nextAnchor: Math.min(state.anchors.length - 1, state.currentAnchor + 1),
      attached: state.attached, angle: state.angle, dir: state.dir,
      x: state.x, y: state.y, vx: state.vx, vy: state.vy,
      invuln: state.invuln, swingSpeed: state.swingSpeed,
      birds: state.birds.map((b) => ({ x: b.x, y: b.y, dir: b.dir, speed: b.speed })),
      log: state.log.map((entry) => ({ key: entry.key, values: entry.values ? { ...entry.values } : {}, kind: entry.kind }))
    };
  }

  window.RocNRopeCore = {
    W, H, HEADER_H, MAX_STAGE, START_LIVES, GRAVITY, GRAB_RADIUS, MAX_ANGLE, ROPE_LEN, STAGES,
    create, start, release, update, counts
  };
})();
