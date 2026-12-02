(function () {
  // Marble Madness v0.1: one marble, tilt-style acceleration, walls, holes, and three timed courses. No DOM.
  const W = 720;
  const H = 720;
  const RADIUS = 15;
  const ACCEL = 620;
  const DRAG = 0.991;
  const MAX_SPEED = 340;
  const WALL_RESTITUTION = 0.48;

  const BOUNDS = [
    { x: 30, y: 30, w: 660, h: 20 },
    { x: 30, y: 670, w: 660, h: 20 },
    { x: 30, y: 30, w: 20, h: 660 },
    { x: 670, y: 30, w: 20, h: 660 }
  ];

  const LEVELS = [
    {
      time: 60,
      start: { x: 120, y: 600 },
      goal: { x: 600, y: 120 },
      walls: [
        { x: 240, y: 300, w: 260, h: 24 },
        { x: 500, y: 350, w: 24, h: 250 },
        { x: 150, y: 430, w: 24, h: 170 }
      ],
      holes: [
        { x: 400, y: 500, r: 26 },
        { x: 580, y: 240, r: 26 }
      ],
      slopes: [
        { x: 240, y: 600, w: 160, h: 70, ax: 90, ay: -45 }
      ]
    },
    {
      time: 55,
      start: { x: 100, y: 620 },
      goal: { x: 620, y: 100 },
      walls: [
        { x: 220, y: 200, w: 280, h: 24 },
        { x: 220, y: 200, w: 24, h: 250 },
        { x: 450, y: 380, w: 200, h: 24 },
        { x: 380, y: 450, w: 24, h: 190 }
      ],
      holes: [
        { x: 300, y: 500, r: 27 },
        { x: 560, y: 300, r: 27 },
        { x: 160, y: 300, r: 27 }
      ],
      slopes: [
        { x: 60, y: 150, w: 130, h: 90, ax: 55, ay: 85 },
        { x: 530, y: 560, w: 130, h: 90, ax: -55, ay: -35 }
      ]
    },
    {
      time: 50,
      start: { x: 620, y: 620 },
      goal: { x: 100, y: 100 },
      walls: [
        { x: 300, y: 140, w: 300, h: 24 },
        { x: 300, y: 140, w: 24, h: 260 },
        { x: 120, y: 360, w: 220, h: 24 },
        { x: 460, y: 360, w: 220, h: 24 },
        { x: 460, y: 360, w: 24, h: 220 }
      ],
      holes: [
        { x: 220, y: 500, r: 28 },
        { x: 600, y: 380, r: 28 },
        { x: 360, y: 560, r: 28 },
        { x: 180, y: 220, r: 28 }
      ],
      slopes: [
        { x: 530, y: 60, w: 130, h: 60, ax: -70, ay: 45 },
        { x: 80, y: 550, w: 150, h: 90, ax: 65, ay: -55 }
      ]
    }
  ];

  function create(levelIndex) {
    const level = Math.max(0, Math.min(LEVELS.length - 1, Number.isInteger(levelIndex) ? levelIndex : 0));
    const data = LEVELS[level];
    return {
      levelIndex: level,
      phase: 'ready',
      score: 0,
      lives: 3,
      timeLeft: data.time,
      ball: {
        x: data.start.x,
        y: data.start.y,
        vx: 0,
        vy: 0
      },
      walls: BOUNDS.concat(data.walls).map((wall) => ({ ...wall })),
      holes: data.holes.map((hole) => ({ ...hole })),
      slopes: data.slopes.map((slope) => ({ ...slope })),
      start: { ...data.start },
      goal: { ...data.goal },
      levelTime: data.time
    };
  }

  function resetBall(state) {
    state.ball.x = state.start.x;
    state.ball.y = state.start.y;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.timeLeft = state.levelTime;
  }

  function loseLife(state) {
    state.lives -= 1;
    if (state.lives <= 0) {
      state.phase = 'over';
      return;
    }
    resetBall(state);
    state.phase = 'playing';
  }

  function circleWallCollision(ball, wall) {
    const closestX = Math.max(wall.x, Math.min(ball.x, wall.x + wall.w));
    const closestY = Math.max(wall.y, Math.min(ball.y, wall.y + wall.h));
    let dx = ball.x - closestX;
    let dy = ball.y - closestY;
    let distance = Math.hypot(dx, dy);
    if (distance >= RADIUS) {
      return false;
    }
    if (distance === 0) {
      const left = ball.x - wall.x;
      const right = wall.x + wall.w - ball.x;
      const top = ball.y - wall.y;
      const bottom = wall.y + wall.h - ball.y;
      const min = Math.min(left, right, top, bottom);
      if (min === left) {
        dx = -1;
      } else if (min === right) {
        dx = 1;
      } else if (min === top) {
        dy = -1;
      } else {
        dy = 1;
      }
      distance = 1;
    }
    const nx = dx / distance;
    const ny = dy / distance;
    ball.x += nx * (RADIUS - distance);
    ball.y += ny * (RADIUS - distance);
    const normalVelocity = ball.vx * nx + ball.vy * ny;
    if (normalVelocity < 0) {
      ball.vx -= (1 + WALL_RESTITUTION) * normalVelocity * nx;
      ball.vy -= (1 + WALL_RESTITUTION) * normalVelocity * ny;
    }
    return true;
  }

  function update(state, dt, input) {
    if (state.phase === 'ready') {
      if (input && (input.left || input.right || input.up || input.down)) {
        state.phase = 'playing';
      } else {
        return { won: false, lost: false, levelClear: false };
      }
    }
    if (state.phase !== 'playing') {
      return {
        won: state.phase === 'won',
        lost: state.phase === 'over',
        levelClear: state.phase === 'levelclear'
      };
    }

    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.timeLeft <= 0) {
      loseLife(state);
      return { won: false, lost: state.phase === 'over', levelClear: false, timer: true };
    }

    const ball = state.ball;
    let ax = 0;
    let ay = 0;
    if (input.left) ax -= ACCEL;
    if (input.right) ax += ACCEL;
    if (input.up) ay -= ACCEL;
    if (input.down) ay += ACCEL;

    state.slopes.forEach((slope) => {
      if (ball.x >= slope.x && ball.x <= slope.x + slope.w
        && ball.y >= slope.y && ball.y <= slope.y + slope.h) {
        ax += slope.ax;
        ay += slope.ay;
      }
    });

    ball.vx += ax * dt;
    ball.vy += ay * dt;
    ball.vx *= DRAG;
    ball.vy *= DRAG;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > MAX_SPEED) {
      ball.vx = (ball.vx / speed) * MAX_SPEED;
      ball.vy = (ball.vy / speed) * MAX_SPEED;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    state.walls.forEach((wall) => {
      circleWallCollision(ball, wall);
    });

    const fell = state.holes.some((hole) => (
      Math.hypot(ball.x - hole.x, ball.y - hole.y) < hole.r * 0.85
    ));
    if (fell) {
      loseLife(state);
      return { won: false, lost: state.phase === 'over', levelClear: false, fell: true };
    }

    if (Math.hypot(ball.x - state.goal.x, ball.y - state.goal.y) < 24) {
      state.score += 100 + Math.round(state.timeLeft) * 5;
      state.phase = state.levelIndex >= LEVELS.length - 1 ? 'won' : 'levelclear';
      return {
        won: state.phase === 'won',
        lost: false,
        levelClear: state.phase === 'levelclear'
      };
    }

    return { won: false, lost: false, levelClear: false };
  }

  function nextLevel(state) {
    if (state.phase !== 'levelclear') {
      return false;
    }
    const next = create(state.levelIndex + 1);
    next.score = state.score;
    next.lives = state.lives;
    next.phase = 'playing';
    Object.assign(state, next);
    return true;
  }

  window.MarbleCore = {
    W,
    H,
    RADIUS,
    ACCEL,
    MAX_SPEED,
    LEVELS,
    create,
    update,
    nextLevel
  };
})();
