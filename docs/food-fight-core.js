(function () {
  // Food Fight v0.1: grab food, throw it at chefs, then reach the ice cream.
  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const PLAY = { left: 60, right: 660, top: 170, bottom: 570 };
  const PLAYER_R = 15;
  const CHEF_R = 17;
  const PROJECTILE_R = 7;
  const PLAYER_SPEED = 250;
  const PROJECTILE_SPEED = 560;
  const MAX_AMMO = 3;
  const PICKUP_TIME = 0.26;
  const THROW_COOLDOWN = 0.3;
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const MAX_LOG = 24;
  const BUFFET = { x: 360, y: 176, halfW: 150 };

  const STAGES = [
    {
      chefs: [ { x: 150, y: 250, speed: 84 }, { x: 570, y: 250, speed: 84 }, { x: 360, y: 220, speed: 80 } ],
      cone: { x: 590, y: 500 }, melt: 7
    },
    {
      chefs: [ { x: 120, y: 240, speed: 96 }, { x: 600, y: 240, speed: 96 }, { x: 240, y: 220, speed: 92 }, { x: 480, y: 220, speed: 92 } ],
      cone: { x: 130, y: 500 }, melt: 6
    },
    {
      chefs: [ { x: 120, y: 230, speed: 108 }, { x: 600, y: 230, speed: 108 }, { x: 360, y: 210, speed: 104 }, { x: 200, y: 300, speed: 100 }, { x: 520, y: 300, speed: 100 } ],
      cone: { x: 360, y: 530 }, melt: 5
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

  function aliveChefs(state) {
    let count = 0;
    for (let i = 0; i < state.chefs.length; i += 1) if (!state.chefs[i].out) count += 1;
    return count;
  }

  function setupStage(state, stage, logIt) {
    const def = STAGES[Math.min(stage - 1, STAGES.length - 1)];
    state.stage = stage;
    state.startX = 360;
    state.startY = 520;
    state.x = state.startX;
    state.y = state.startY;
    state.aimX = 1;
    state.aimY = 0;
    state.invuln = 0;
    state.ammo = 1;
    state.pickupTimer = 0;
    state.throwTimer = 0;
    state.coneActive = false;
    state.coneTimer = 0;
    state.coneMelt = def.melt;
    state.coneX = def.cone.x;
    state.coneY = def.cone.y;
    state.chefs = def.chefs.map((c, i) => ({
      id: i + 1, x: c.x, y: c.y, startX: c.x, startY: c.y,
      speed: c.speed, out: false, pause: 0, phase: state.rng() * Math.PI * 2
    }));
    state.chefsTotal = def.chefs.length;
    state.projectiles = [];
    state.nextProjectileId = 1;
    if (logIt) pushLog(state, 'foodfight.stageStart', { stage, chefs: def.chefs.length }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed, rng: makeRng(actualSeed), phase: 'ready',
      stage: 1, maxStage: MAX_STAGE, score: 0, lives: START_LIVES,
      x: 360, y: 520, startX: 360, startY: 520, aimX: 1, aimY: 0,
      invuln: 0, ammo: 1, pickupTimer: 0, throwTimer: 0,
      chefs: [], chefsTotal: 3, coneActive: false, coneTimer: 0, coneMelt: 7,
      coneX: 590, coneY: 500, projectiles: [], nextProjectileId: 1,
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
    pushLog(state, 'foodfight.intro', {}, 'system');
    setupStage(state, 1, true);
    return state.log.slice();
  }

  function setMove(state, dx, dy) {
    if (state.phase !== 'playing') return;
    let ix = Number.isFinite(dx) ? dx : 0;
    let iy = Number.isFinite(dy) ? dy : 0;
    const len = Math.hypot(ix, iy);
    if (len > 1) { ix /= len; iy /= len; }
    state.inputX = ix;
    state.inputY = iy;
    if (Math.abs(ix) + Math.abs(iy) > 0.01) {
      const aimLen = Math.hypot(ix, iy) || 1;
      state.aimX = ix / aimLen;
      state.aimY = iy / aimLen;
    }
  }

  function throwFood(state) {
    if (state.phase !== 'playing' || state.throwTimer > 0 || state.ammo <= 0) return [];
    state.ammo -= 1;
    state.throwTimer = THROW_COOLDOWN;
    const px = state.x + state.aimX * 22;
    const py = state.y + state.aimY * 22;
    const projectile = {
      id: state.nextProjectileId++,
      x: px, y: py,
      vx: state.aimX * PROJECTILE_SPEED,
      vy: state.aimY * PROJECTILE_SPEED,
      life: 1.5,
      kind: (state.nextProjectileId % 3)
    };
    state.projectiles.push(projectile);
    return [{ type: 'throw', x: px, y: py, dx: state.aimX, dy: state.aimY, ammo: state.ammo }];
  }

  function loseLife(state, source) {
    if (state.phase !== 'playing') return [];
    const hitX = state.x;
    const hitY = state.y;
    state.lives -= 1;
    pushLog(state, 'foodfight.hit', { lives: state.lives }, 'bad');
    const events = [{ type: 'hit', lives: state.lives, source, x: hitX, y: hitY }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'foodfight.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    if (source === 'chef') {
      state.x = state.startX;
      state.y = state.startY;
      state.invuln = 1.8;
      state.chefs.forEach((chef) => {
        if (!chef.out) {
          chef.x = chef.startX;
          chef.y = chef.startY;
          chef.pause = 1.1;
        }
      });
    } else {
      setupStage(state, state.stage, false);
      state.invuln = 1.6;
      pushLog(state, 'foodfight.retry', { stage: state.stage }, 'system');
      events.push({ type: 'stageRetry', stage: state.stage });
    }
    return events;
  }

  function finishStage(state) {
    const coneBonus = Math.round(state.coneTimer * 50);
    const bonus = 500 * state.stage + coneBonus;
    state.score += bonus;
    pushLog(state, 'foodfight.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{ type: 'stageClear', stage: state.stage, bonus, coneBonus, nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = 1500 + state.lives * 250;
      state.score += winBonus;
      pushLog(state, 'foodfight.matchWon', { score: state.score }, 'good');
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
    state.invuln = Math.max(0, state.invuln - step);
    state.throwTimer = Math.max(0, state.throwTimer - step);

    // player movement
    state.x = clamp(state.x + (state.inputX || 0) * PLAYER_SPEED * step, PLAY.left + PLAYER_R, PLAY.right - PLAYER_R);
    state.y = clamp(state.y + (state.inputY || 0) * PLAYER_SPEED * step, PLAY.top + PLAYER_R, PLAY.bottom - PLAYER_R);

    // buffet pickup
    const nearBuffet = state.y <= PLAY.top + 52 && Math.abs(state.x - BUFFET.x) <= BUFFET.halfW;
    if (nearBuffet && state.ammo < MAX_AMMO) {
      state.pickupTimer += step;
      if (state.pickupTimer >= PICKUP_TIME) {
        state.pickupTimer = 0;
        state.ammo += 1;
        pushLog(state, 'foodfight.pickup', { ammo: state.ammo }, 'system');
        events.push({ type: 'pickup', x: state.x, y: state.y, ammo: state.ammo });
      }
    } else {
      state.pickupTimer = 0;
    }

    // projectiles
    const liveProjectiles = [];
    for (let i = 0; i < state.projectiles.length; i += 1) {
      const p = state.projectiles[i];
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.life -= step;
      if (p.life <= 0 || p.x < PLAY.left - 20 || p.x > PLAY.right + 20 || p.y < PLAY.top - 30 || p.y > PLAY.bottom + 20) continue;
      let hit = false;
      for (let j = 0; j < state.chefs.length; j += 1) {
        const chef = state.chefs[j];
        if (chef.out) continue;
        if (Math.hypot(p.x - chef.x, p.y - chef.y) < PROJECTILE_R + CHEF_R) {
          chef.out = true;
          state.score += 250;
          pushLog(state, 'foodfight.chefDown', { left: aliveChefs(state), total: state.chefsTotal }, 'good');
          events.push({ type: 'chefDown', x: chef.x, y: chef.y, points: 250, left: aliveChefs(state), total: state.chefsTotal, kind: p.kind });
          hit = true;
          break;
        }
      }
      if (!hit) liveProjectiles.push(p);
    }
    state.projectiles = liveProjectiles;

    // chefs chase
    for (let i = 0; i < state.chefs.length; i += 1) {
      const chef = state.chefs[i];
      if (chef.out) continue;
      if (chef.pause > 0) { chef.pause = Math.max(0, chef.pause - step); continue; }
      const dx = state.x - chef.x;
      const dy = state.y - chef.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001) {
        chef.x = clamp(chef.x + (dx / dist) * chef.speed * step, PLAY.left + CHEF_R, PLAY.right - CHEF_R);
        chef.y = clamp(chef.y + (dy / dist) * chef.speed * step, PLAY.top + CHEF_R, PLAY.bottom - CHEF_R);
      }
      if (state.invuln <= 0 && Math.hypot(state.x - chef.x, state.y - chef.y) < PLAYER_R + CHEF_R) {
        events.push(...loseLife(state, 'chef'));
        if (state.phase !== 'playing') return events;
        return events;
      }
    }

    // all chefs down opens the cone
    if (!state.coneActive && aliveChefs(state) === 0) {
      state.coneActive = true;
      state.coneTimer = state.coneMelt;
      pushLog(state, 'foodfight.coneAppears', { seconds: state.coneMelt }, 'good');
      events.push({ type: 'coneAppears', x: state.coneX, y: state.coneY, seconds: state.coneMelt });
    }
    if (state.coneActive) {
      state.coneTimer -= step;
      if (state.coneTimer <= 0) {
        state.coneTimer = 0;
        events.push(...loseLife(state, 'melt'));
        return events;
      }
      if (Math.hypot(state.x - state.coneX, state.y - state.coneY) < PLAYER_R + 18) {
        events.push(...finishStage(state));
      }
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase, stage: state.stage, maxStage: state.maxStage,
      score: state.score, lives: state.lives, x: state.x, y: state.y,
      inputX: state.inputX || 0, inputY: state.inputY || 0, aimX: state.aimX, aimY: state.aimY,
      invuln: state.invuln, ammo: state.ammo, maxAmmo: MAX_AMMO,
      pickupTimer: state.pickupTimer, throwTimer: state.throwTimer,
      chefs: state.chefs.map((c) => ({ id: c.id, x: c.x, y: c.y, speed: c.speed, out: c.out, pause: c.pause, phase: c.phase })),
      chefsLeft: aliveChefs(state), chefsTotal: state.chefsTotal,
      coneActive: state.coneActive, coneTimer: state.coneTimer, coneMelt: state.coneMelt,
      coneX: state.coneX, coneY: state.coneY,
      projectiles: state.projectiles.map((p) => ({ id: p.id, x: p.x, y: p.y, vx: p.vx, vy: p.vy, life: p.life, kind: p.kind })),
      time: state.time,
      log: state.log.map((entry) => ({ key: entry.key, values: entry.values ? { ...entry.values } : {}, kind: entry.kind }))
    };
  }

  window.FoodFightCore = {
    W, H, HEADER_H, PLAY, PLAYER_R, CHEF_R, PLAYER_SPEED, PROJECTILE_SPEED, MAX_AMMO, MAX_STAGE, START_LIVES, BUFFET, STAGES,
    create, start, setMove, throwFood, update, counts
  };
})();
