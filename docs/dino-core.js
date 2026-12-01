(function () {
  // Dino core v0.1: endless runner physics, spawning, and collision. No DOM.
  const W = 800;
  const H = 600;
  const GROUND_Y = 474;
  const DINO_X = 96;
  const DINO_W = 54;
  const DINO_H = 62;
  const DUCK_H = 38;
  const GRAVITY = 1900;
  const JUMP_V = 560;
  const BASE_SPEED = 310;
  const MAX_SPEED = 640;

  const TYPES = {
    cactusSmall: { kind: 'cactus', w: 28, h: 44, bottom: 0 },
    cactusLarge: { kind: 'cactus', w: 46, h: 60, bottom: 0 },
    cactusCluster: { kind: 'cactus', w: 78, h: 46, bottom: 0 },
    birdLow: { kind: 'bird', w: 58, h: 34, bottom: 48 },
    birdHigh: { kind: 'bird', w: 58, h: 34, bottom: 108 }
  };

  function create() {
    return {
      phase: 'ready',
      time: 0,
      distance: 0,
      score: 0,
      speed: BASE_SPEED,
      nextSpawn: 520,
      dino: {
        y: 0,
        vy: 0,
        onGround: true,
        ducking: false
      },
      obstacles: []
    };
  }

  function start(state) {
    if (state.phase === 'ready') {
      state.phase = 'running';
      state.nextSpawn = 520;
    }
  }

  function jump(state) {
    if (state.phase === 'over') {
      return false;
    }
    if (state.phase === 'ready') {
      start(state);
    }
    if (!state.dino.onGround) {
      return false;
    }
    state.dino.vy = JUMP_V;
    state.dino.y = 0.01;
    state.dino.onGround = false;
    state.dino.ducking = false;
    return true;
  }

  function setDuck(state, ducking) {
    if (state.phase !== 'running' || !state.dino.onGround) {
      state.dino.ducking = false;
      return;
    }
    state.dino.ducking = Boolean(ducking);
  }

  function chooseType(score) {
    const roll = Math.random();
    if (score > 240 && roll < 0.24) {
      return Math.random() < 0.72 ? 'birdLow' : 'birdHigh';
    }
    if (score > 110 && roll < 0.4) {
      return 'cactusCluster';
    }
    return roll < 0.7 ? 'cactusSmall' : 'cactusLarge';
  }

  function spawn(state) {
    const type = chooseType(state.score);
    const template = TYPES[type];
    state.obstacles.push({
      type,
      kind: template.kind,
      x: W + 50,
      w: template.w,
      h: template.h,
      bottom: template.bottom
    });
    const gap = state.speed * (0.9 + Math.random() * 0.7) + template.w;
    state.nextSpawn = state.distance + gap;
  }

  function dinoBox(state) {
    const height = state.dino.ducking ? DUCK_H : DINO_H;
    return {
      x: DINO_X + 10,
      y: GROUND_Y - state.dino.y - height + 4,
      w: 36,
      h: height - 6
    };
  }

  function obstacleBox(obstacle) {
    return {
      x: obstacle.x + 4,
      y: GROUND_Y - obstacle.bottom - obstacle.h + 3,
      w: obstacle.w - 8,
      h: obstacle.h - 5
    };
  }

  function intersects(a, b) {
    return a.x < b.x + b.w
      && a.x + a.w > b.x
      && a.y < b.y + b.h
      && a.y + a.h > b.y;
  }

  function checkCollision(state) {
    const dino = dinoBox(state);
    return state.obstacles.some((obstacle) => intersects(dino, obstacleBox(obstacle)));
  }

  function update(state, dt) {
    if (state.phase !== 'running') {
      return { gameOver: false };
    }

    state.time += dt;
    state.speed = Math.min(MAX_SPEED, BASE_SPEED + state.score * 0.55);
    state.distance += state.speed * dt;
    state.score = Math.floor(state.distance / 12);

    const dino = state.dino;
    if (!dino.onGround) {
      dino.vy -= GRAVITY * dt;
      dino.y += dino.vy * dt;
      if (dino.y <= 0) {
        dino.y = 0;
        dino.vy = 0;
        dino.onGround = true;
      } else {
        dino.ducking = false;
      }
    }

    state.obstacles.forEach((obstacle) => {
      obstacle.x -= state.speed * dt;
    });
    state.obstacles = state.obstacles.filter((obstacle) => obstacle.x + obstacle.w > -40);

    if (state.distance >= state.nextSpawn) {
      spawn(state);
    }

    if (checkCollision(state)) {
      state.phase = 'over';
      return { gameOver: true };
    }

    return { gameOver: false };
  }

  function reset() {
    return create();
  }

  window.DinoCore = {
    W,
    H,
    GROUND_Y,
    DINO_X,
    DINO_W,
    DINO_H,
    DUCK_H,
    GRAVITY,
    JUMP_V,
    BASE_SPEED,
    MAX_SPEED,
    TYPES,
    create,
    reset,
    start,
    jump,
    setDuck,
    update,
    dinoBox,
    obstacleBox,
    checkCollision
  };
})();
