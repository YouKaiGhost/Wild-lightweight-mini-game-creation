(function () {
  // Jungle Hunt v0.1: one side-scrolling run through jungle, river, and mountain.
  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const GROUND_Y = 480;
  const LEVEL_END = 2400;
  const RESCUE_X = 2340;
  const PLAYER_SPEED = 235;
  const JUMP_VELOCITY = 540;
  const GRAVITY = 1450;
  const PLAYER_HALF_W = 12;
  const PLAYER_H = 38;
  const START_LIVES = 3;
  const TIME_LIMIT = 90;
  const BANANA_SCORE = 50;
  const CHECKPOINT_SCORE = 300;
  const WIN_BONUS = 2000;
  const RESET_INVULNERABLE = 1.6;
  const MAX_LOG = 30;

  const HAZARDS = [
    { x: 330, type: 'boulder', w: 42, h: 30 },
    { x: 540, type: 'boulder', w: 42, h: 30 },
    { x: 700, type: 'log', w: 58, h: 20 },
    { x: 900, type: 'croc', w: 64, h: 22 },
    { x: 1080, type: 'croc', w: 64, h: 22 },
    { x: 1260, type: 'log', w: 58, h: 20 },
    { x: 1460, type: 'croc', w: 64, h: 22 },
    { x: 1720, type: 'rock', w: 46, h: 34 },
    { x: 1900, type: 'rock', w: 46, h: 34 },
    { x: 2070, type: 'boulder', w: 42, h: 30 },
    { x: 2220, type: 'rock', w: 46, h: 34 }
  ];

  const BANANAS = [
    { x: 240, y: GROUND_Y - 64 }, { x: 430, y: GROUND_Y - 92 },
    { x: 620, y: GROUND_Y - 58 }, { x: 820, y: GROUND_Y - 88 },
    { x: 1000, y: GROUND_Y - 62 }, { x: 1180, y: GROUND_Y - 96 },
    { x: 1380, y: GROUND_Y - 66 }, { x: 1600, y: GROUND_Y - 90 },
    { x: 1810, y: GROUND_Y - 62 }, { x: 2010, y: GROUND_Y - 94 },
    { x: 2180, y: GROUND_Y - 66 }, { x: 2280, y: GROUND_Y - 60 }
  ];

  function pushLog(state, logKey, values, kind) {
    state.log.push({ key: logKey, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function resetPlayer(state, x) {
    state.player.x = clamp(x, 20, LEVEL_END - 30);
    state.player.y = GROUND_Y;
    state.player.vy = 0;
    state.player.dirX = 0;
    state.player.facing = 1;
    state.player.onGround = true;
    state.player.invulnerable = RESET_INVULNERABLE;
  }

  function create() {
    const state = {
      phase: 'ready',
      score: 0,
      lives: START_LIVES,
      timeLeft: TIME_LIMIT,
      time: 0,
      player: {
        x: 60,
        y: GROUND_Y,
        vy: 0,
        dirX: 0,
        facing: 1,
        onGround: true,
        invulnerable: 0
      },
      camera: 0,
      checkpoints: 0,
      bananas: BANANAS.map((banana, index) => ({ id: index, ...banana })),
      hazards: HAZARDS.map((hazard, index) => ({ id: index, ...hazard })),
      log: []
    };
    state.phase = 'ready';
    state.player.invulnerable = 0;
    return state;
  }

  function start(state) {
    state.phase = 'playing';
    state.score = 0;
    state.lives = START_LIVES;
    state.timeLeft = TIME_LIMIT;
    state.time = 0;
    state.checkpoints = 0;
    state.bananas = BANANAS.map((banana, index) => ({ id: index, ...banana }));
    state.hazards = HAZARDS.map((hazard, index) => ({ id: index, ...hazard }));
    state.log = [];
    resetPlayer(state, 60);
    state.player.invulnerable = 1.2;
    pushLog(state, 'jungle.intro', {}, 'system');
    pushLog(state, 'jungle.stageStart', { segment: 1 }, 'system');
    return state.log.slice();
  }

  function setDirection(state, dx) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.player.dirX = clamp(Math.sign(dx), -1, 1);
    if (dx) {
      state.player.facing = Math.sign(dx);
    }
    return true;
  }

  function clearDirection(state) {
    state.player.dirX = 0;
  }

  function jump(state) {
    if (state.phase !== 'playing' || !state.player.onGround) {
      return [];
    }
    state.player.vy = -JUMP_VELOCITY;
    state.player.onGround = false;
    return [{ type: 'jump', x: state.player.x, y: state.player.y }];
  }

  function segmentAt(x) {
    if (x < 800) {
      return 1;
    }
    if (x < 1600) {
      return 2;
    }
    return 3;
  }

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'jungle.hit', { lives: state.lives }, 'bad');
    const events = [{
      type: 'hit',
      x: state.player.x,
      y: state.player.y - PLAYER_H / 2,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'jungle.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPlayer(state, state.player.x - 100);
    return events;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    const events = [];
    state.time += step;
    state.timeLeft = Math.max(0, state.timeLeft - step);
    if (state.timeLeft <= 0) {
      state.phase = 'lost';
      pushLog(state, 'jungle.timeout', {}, 'bad');
      pushLog(state, 'jungle.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score, timeout: true });
      return events;
    }
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    if (state.player.dirX) {
      state.player.x = clamp(
        state.player.x + state.player.dirX * PLAYER_SPEED * step,
        20,
        LEVEL_END - 20
      );
    }
    if (!state.player.onGround) {
      state.player.vy += GRAVITY * step;
      state.player.y += state.player.vy * step;
      if (state.player.y >= GROUND_Y) {
        state.player.y = GROUND_Y;
        state.player.vy = 0;
        state.player.onGround = true;
      }
    }
    state.camera = clamp(state.player.x - 260, 0, LEVEL_END - W);
    state.bananas = state.bananas.filter((banana) => {
      if (Math.abs(banana.x - state.player.x) < 24
        && Math.abs(banana.y - (state.player.y - PLAYER_H / 2)) < 42) {
        state.score += BANANA_SCORE;
        events.push({ type: 'banana', x: banana.x, y: banana.y, points: BANANA_SCORE });
        return false;
      }
      return true;
    });
    const segment = segmentAt(state.player.x);
    if (segment > state.checkpoints + 1) {
      state.checkpoints = segment - 1;
      state.score += CHECKPOINT_SCORE;
      pushLog(state, 'jungle.checkpoint', { segment, points: CHECKPOINT_SCORE }, 'good');
      events.push({ type: 'checkpoint', segment, points: CHECKPOINT_SCORE });
    }
    if (state.player.invulnerable <= 0) {
      const hit = state.hazards.find((hazard) => (
        Math.abs(hazard.x - state.player.x) < hazard.w / 2 + PLAYER_HALF_W
        && state.player.y > GROUND_Y - hazard.h
      ));
      if (hit) {
        events.push(...loseLife(state, hit.type));
        if (state.phase !== 'playing') {
          return events;
        }
      }
    }
    if (state.player.x >= RESCUE_X) {
      state.phase = 'won';
      const timeBonus = Math.ceil(state.timeLeft) * 20;
      const winBonus = WIN_BONUS + state.lives * 300 + timeBonus;
      state.score += winBonus;
      pushLog(state, 'jungle.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus, timeBonus });
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      score: state.score,
      lives: state.lives,
      timeLeft: state.timeLeft,
      time: state.time,
      player: { ...state.player },
      camera: state.camera,
      segment: segmentAt(state.player.x),
      progress: Math.min(1, state.player.x / RESCUE_X),
      checkpoints: state.checkpoints,
      bananas: state.bananas.map((banana) => ({ ...banana })),
      hazards: state.hazards.map((hazard) => ({ ...hazard })),
      rescueX: RESCUE_X,
      groundY: GROUND_Y,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.JungleHuntCore = {
    W,
    H,
    HEADER_H,
    GROUND_Y,
    LEVEL_END,
    RESCUE_X,
    TIME_LIMIT,
    START_LIVES,
    PLAYER_H,
    PLAYER_HALF_W,
    segmentAt,
    create,
    start,
    setDirection,
    clearDirection,
    jump,
    update,
    counts
  };
})();
