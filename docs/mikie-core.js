(function () {
  // Mikie v0.1: collect hearts, bump bullies, and reach the door.
  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const PLAY = { left: 48, right: 672, top: 96, bottom: 584 };
  const PLAYER_R = 14;
  const ENEMY_R = 15;
  const HEART_R = 9;
  const PLAYER_SPEED = 190;
  const MAX_ENERGY = 3;
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const DOOR_X = 360;
  const MAX_LOG = 24;

  const STAGES = [
    {
      place: 'classroom', hearts: 4, start: { x: 360, y: 548 }, palette: 0,
      enemies: [
        { kind: 'teacher', x: 150, y: 172, speed: 84 },
        { kind: 'rival', x: 570, y: 172, speed: 112 }
      ]
    },
    {
      place: 'hallway', hearts: 5, start: { x: 360, y: 548 }, palette: 1,
      enemies: [
        { kind: 'teacher', x: 140, y: 166, speed: 92 },
        { kind: 'rival', x: 580, y: 166, speed: 120 },
        { kind: 'rival', x: 360, y: 218, speed: 112 }
      ]
    },
    {
      place: 'rooftop', hearts: 6, start: { x: 360, y: 548 }, palette: 2,
      enemies: [
        { kind: 'teacher', x: 140, y: 162, speed: 98 },
        { kind: 'rival', x: 580, y: 162, speed: 128 },
        { kind: 'rival', x: 140, y: 360, speed: 122 },
        { kind: 'rival', x: 580, y: 360, speed: 118 }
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

  function heartsLeft(state) {
    let count = 0;
    for (let i = 0; i < state.hearts.length; i += 1) if (!state.hearts[i].collected) count += 1;
    return count;
  }

  function makeHearts(state, count, enemies) {
    const spots = [];
    let guard = 0;
    while (spots.length < count && guard < 600) {
      guard += 1;
      const x = PLAY.left + 62 + state.rng() * (PLAY.right - PLAY.left - 124);
      const y = PLAY.top + 72 + state.rng() * (PLAY.bottom - PLAY.top - 144);
      if (Math.hypot(x - state.x, y - state.y) < 155) continue;
      if (Math.abs(x - DOOR_X) < 84 && y < PLAY.top + 108) continue;
      if (enemies.some((e) => Math.hypot(x - e.x, y - e.y) < 82)) continue;
      if (spots.some((h) => Math.hypot(x - h.x, y - h.y) < 88)) continue;
      spots.push({ x, y, collected: false, phase: state.rng() * Math.PI * 2 });
    }
    let fallback = 0;
    while (spots.length < count) {
      fallback += 1;
      const x = PLAY.left + 90 + ((spots.length * 113 + fallback * 17) % 470);
      const y = PLAY.top + 150 + ((spots.length * 83 + fallback * 11) % 300);
      spots.push({ x, y, collected: false, phase: fallback });
    }
    return spots;
  }

  function buildStage(state, stage, logIt) {
    const def = STAGES[Math.min(stage - 1, STAGES.length - 1)];
    state.stage = stage;
    state.place = def.place;
    state.palette = def.palette;
    state.startX = def.start.x;
    state.startY = def.start.y;
    state.x = def.start.x;
    state.y = def.start.y;
    state.inputX = 0;
    state.inputY = 0;
    state.invuln = 0;
    state.energy = 0;
    state.totalHearts = def.hearts;
    state.enemies = def.enemies.map((e, index) => ({
      id: index, kind: e.kind, x: e.x, y: e.y, speed: e.speed,
      stun: 0, phase: state.rng() * Math.PI * 2, homeX: e.x, homeY: e.y
    }));
    state.hearts = makeHearts(state, def.hearts, state.enemies);
    if (logIt) {
      pushLog(state, 'mikie.stageStart', {
        stage, place: 'mikie.place.' + def.place, hearts: def.hearts, enemies: def.enemies.length
      }, 'system');
    }
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed, rng: makeRng(actualSeed), phase: 'ready',
      stage: 1, maxStage: MAX_STAGE, place: 'classroom', palette: 0,
      score: 0, lives: START_LIVES, energy: 0, maxEnergy: MAX_ENERGY,
      x: 360, y: 548, startX: 360, startY: 548, inputX: 0, inputY: 0,
      invuln: 0, enemies: [], hearts: [], totalHearts: 4, time: 0, log: []
    };
    buildStage(state, 1, false);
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
    pushLog(state, 'mikie.intro', {}, 'system');
    buildStage(state, 1, true);
    return state.log.slice();
  }

  function setInput(state, dx, dy) {
    if (state.phase !== 'playing') { state.inputX = 0; state.inputY = 0; return; }
    let ix = Number.isFinite(dx) ? dx : 0;
    let iy = Number.isFinite(dy) ? dy : 0;
    const length = Math.hypot(ix, iy);
    if (length > 1) { ix /= length; iy /= length; }
    state.inputX = ix;
    state.inputY = iy;
  }

  function loseLife(state, source) {
    if (state.phase !== 'playing') return [];
    const hitX = clamp(state.x, PLAY.left + 12, PLAY.right - 12);
    const hitY = clamp(state.y, PLAY.top + 12, PLAY.bottom - 12);
    state.lives -= 1;
    pushLog(state, 'mikie.hit', { lives: state.lives }, 'bad');
    const events = [{ type: 'hit', lives: state.lives, source, x: hitX, y: hitY }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'mikie.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    state.x = state.startX;
    state.y = state.startY;
    state.inputX = 0;
    state.inputY = 0;
    state.invuln = 1.8;
    state.enemies.forEach((enemy) => { enemy.stun = Math.max(enemy.stun, 1.1); });
    return events;
  }

  function finishStage(state) {
    const bonus = 500 * state.stage;
    state.score += bonus;
    pushLog(state, 'mikie.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{ type: 'stageClear', stage: state.stage, bonus, nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = 2000 + state.lives * 250 + state.energy * 100;
      state.score += winBonus;
      pushLog(state, 'mikie.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    buildStage(state, state.stage + 1, true);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.1);
    const events = [];
    state.time += step;
    state.x = clamp(state.x + state.inputX * PLAYER_SPEED * step, PLAY.left + PLAYER_R, PLAY.right - PLAYER_R);
    state.y = clamp(state.y + state.inputY * PLAYER_SPEED * step, PLAY.top + PLAYER_R, PLAY.bottom - PLAYER_R);
    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - step);

    // collect hearts
    for (let i = 0; i < state.hearts.length; i += 1) {
      const heart = state.hearts[i];
      if (heart.collected) continue;
      if (Math.hypot(state.x - heart.x, state.y - heart.y) < PLAYER_R + HEART_R + 4) {
        heart.collected = true;
        state.energy = Math.min(MAX_ENERGY, state.energy + 1);
        state.score += 100;
        pushLog(state, 'mikie.heart', { energy: state.energy }, 'good');
        events.push({ type: 'heart', x: heart.x, y: heart.y, points: 100, energy: state.energy, heartsLeft: heartsLeft(state) });
        if (heartsLeft(state) === 0) {
          pushLog(state, 'mikie.exitOpen', {}, 'good');
          events.push({ type: 'exitOpen' });
        }
      }
    }

    // chase and collisions
    for (let i = 0; i < state.enemies.length; i += 1) {
      const enemy = state.enemies[i];
      if (enemy.stun > 0) {
        enemy.stun = Math.max(0, enemy.stun - step);
        continue;
      }
      let dx = state.x - enemy.x;
      let dy = state.y - enemy.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001) {
        dx /= dist; dy /= dist;
        enemy.x = clamp(enemy.x + dx * enemy.speed * step, PLAY.left + ENEMY_R, PLAY.right - ENEMY_R);
        enemy.y = clamp(enemy.y + dy * enemy.speed * step, PLAY.top + ENEMY_R, PLAY.bottom - ENEMY_R);
      }
      if (state.invuln <= 0 && Math.hypot(state.x - enemy.x, state.y - enemy.y) < PLAYER_R + ENEMY_R) {
        if (state.energy > 0) {
          state.energy -= 1;
          state.score += 250;
          enemy.stun = 3.0;
          const angle = Math.atan2(enemy.y - state.y, enemy.x - state.x);
          enemy.x = clamp(enemy.x + Math.cos(angle) * 38, PLAY.left + ENEMY_R, PLAY.right - ENEMY_R);
          enemy.y = clamp(enemy.y + Math.sin(angle) * 38, PLAY.top + ENEMY_R, PLAY.bottom - ENEMY_R);
          pushLog(state, 'mikie.bump', { kind: 'mikie.' + enemy.kind, energy: state.energy }, 'good');
          events.push({ type: 'bump', x: enemy.x, y: enemy.y, enemy: enemy.id, kind: enemy.kind, points: 250, energy: state.energy });
        } else {
          events.push(...loseLife(state, 'enemy'));
          if (state.phase !== 'playing') return events;
        }
      }
    }

    // exit door
    if (heartsLeft(state) === 0 && Math.abs(state.x - DOOR_X) < 48 && state.y < PLAY.top + 52) {
      events.push(...finishStage(state));
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase, stage: state.stage, maxStage: state.maxStage,
      place: state.place, palette: state.palette, score: state.score, lives: state.lives,
      energy: state.energy, maxEnergy: state.maxEnergy, x: state.x, y: state.y,
      inputX: state.inputX, inputY: state.inputY, invuln: state.invuln,
      heartsLeft: heartsLeft(state), totalHearts: state.totalHearts,
      hearts: state.hearts.map((h) => ({ x: h.x, y: h.y, collected: h.collected, phase: h.phase })),
      enemies: state.enemies.map((e) => ({ id: e.id, kind: e.kind, x: e.x, y: e.y, speed: e.speed, stun: e.stun, phase: e.phase })),
      time: state.time,
      log: state.log.map((entry) => ({ key: entry.key, values: entry.values ? { ...entry.values } : {}, kind: entry.kind }))
    };
  }

  window.MikieCore = {
    W, H, HEADER_H, PLAY, PLAYER_R, ENEMY_R, HEART_R, PLAYER_SPEED, MAX_ENERGY, MAX_STAGE, START_LIVES, DOOR_X,
    create, start, setInput, update, counts, heartsLeft
  };
})();
