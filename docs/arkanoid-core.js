(function () {
  // Arkanoid v0.1: a wall of bricks, power-up drops, and a boss every third stage.
  const W = 800;
  const H = 600;
  const PADDLE_Y = 548;
  const PADDLE_H = 14;
  const PADDLE_BASE = 110;
  const PADDLE_WIDE = 160;
  const PADDLE_SPEED = 620;
  const BALL_R = 8;
  const BASE_SPEED = 330;
  const MAX_SPEED = 520;
  const START_LIVES = 3;
  const MAX_LIVES = 5;
  const BRICK_COLS = 10;
  const BRICK_W = 64;
  const BRICK_H = 26;
  const BRICK_GAP = 8;
  const BRICK_SIDE = (W - (BRICK_COLS * BRICK_W + (BRICK_COLS - 1) * BRICK_GAP)) / 2;
  const BRICK_TOP = 118;
  const BOSS_Y = 50;
  const BOSS_W = 180;
  const BOSS_H = 40;
  const POD_R = 9;
  const POWERUP_R = 12;
  const WIDE_TIME = 14;
  const LASER_TIME = 12;
  const SLOW_TIME = 10;
  const CONTROLS = ['left', 'right'];
  const BRICK_COLORS = ['#ff6b6b', '#ffd166', '#8ce99a', '#65e5ef', '#b197fc', '#f4a261'];
  const POWERUPS = ['wide', 'multi', 'slow', 'laser', 'life'];

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function emptyControls() {
    return { left: false, right: false };
  }

  function bossStage(stage) {
    return stage % 3 === 0;
  }

  function brickCount(stage) {
    return (4 + Math.min(2, Math.floor((stage - 1) / 2))) * BRICK_COLS;
  }

  function paddleWidth(state) {
    return state.time < state.wideUntil ? PADDLE_WIDE : PADDLE_BASE;
  }

  function ballSpeed(state) {
    let speed = BASE_SPEED + (state.stage - 1) * 18 + (bossStage(state.stage) ? 20 : 0);
    if (state.time < state.slowUntil) {
      speed *= 0.75;
    }
    return Math.min(MAX_SPEED, speed);
  }

  function makeBricks(stage) {
    const rows = 4 + Math.min(2, Math.floor((stage - 1) / 2));
    const bricks = [];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < BRICK_COLS; col += 1) {
        const x = BRICK_SIDE + col * (BRICK_W + BRICK_GAP);
        const y = BRICK_TOP + row * (BRICK_H + BRICK_GAP);
        bricks.push({
          x,
          y,
          w: BRICK_W,
          h: BRICK_H,
          hp: stage >= 5 && row === 0 && col % 3 === 0 ? 2 : 1,
          color: BRICK_COLORS[row % BRICK_COLORS.length],
          row,
          col
        });
      }
    }
    return bricks;
  }

  function centerBallOnPaddle(state) {
    const width = paddleWidth(state);
    return {
      x: state.paddleX + width / 2,
      y: PADDLE_Y - BALL_R - 2,
      vx: 0,
      vy: 0,
      attached: true
    };
  }

  function resetBall(state) {
    state.balls = [centerBallOnPaddle(state)];
    state.attached = true;
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    return {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      time: 0,
      stage: 1,
      score: 0,
      lives: START_LIVES,
      paddleX: (W - PADDLE_BASE) / 2,
      balls: [],
      bricks: [],
      boss: null,
      pods: [],
      lasers: [],
      powerups: [],
      controls: emptyControls(),
      launchQueued: false,
      wideUntil: 0,
      laserUntil: 0,
      slowUntil: 0,
      laserCooldown: 0,
      bossHitCooldown: 0,
      lossReason: ''
    };
  }

  function spawnBricks(state) {
    state.bricks = makeBricks(state.stage);
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.time = 0;
    state.stage = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.paddleX = (W - PADDLE_BASE) / 2;
    state.boss = null;
    state.pods = [];
    state.lasers = [];
    state.powerups = [];
    state.controls = emptyControls();
    state.launchQueued = false;
    state.wideUntil = 0;
    state.laserUntil = 0;
    state.slowUntil = 0;
    state.laserCooldown = 0;
    state.bossHitCooldown = 0;
    state.lossReason = '';
    spawnBricks(state);
    resetBall(state);
    return [{ type: 'start', stage: state.stage }];
  }

  function setControl(state, control, active) {
    if (!CONTROLS.includes(control)) {
      return false;
    }
    if (state.phase !== 'playing' && active) {
      return false;
    }
    state.controls[control] = Boolean(active);
    return true;
  }

  function setPaddleX(state, x) {
    if (state.phase !== 'playing') {
      return false;
    }
    const width = paddleWidth(state);
    state.paddleX = clamp(x - width / 2, 0, W - width);
    return true;
  }

  function launch(state) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'phase', events: [] };
    }
    const attached = state.balls.filter((ball) => ball.attached);
    if (!attached.length) {
      return { ok: false, error: 'moving', events: [] };
    }
    const speed = ballSpeed(state);
    attached.forEach((ball) => {
      ball.attached = false;
      ball.vx = speed * 0.42;
      ball.vy = -speed * 0.91;
    });
    state.attached = false;
    return { ok: true, events: [{ type: 'launch' }] };
  }

  function circleRectHit(ball, rect) {
    const closestX = clamp(ball.x, rect.x, rect.x + rect.w);
    const closestY = clamp(ball.y, rect.y, rect.y + rect.h);
    const dx = ball.x - closestX;
    const dy = ball.y - closestY;
    return dx * dx + dy * dy <= BALL_R * BALL_R;
  }

  function bounceOffRect(ball, rect) {
    const overlapLeft = ball.x + BALL_R - rect.x;
    const overlapRight = rect.x + rect.w - (ball.x - BALL_R);
    const overlapTop = ball.y + BALL_R - rect.y;
    const overlapBottom = rect.y + rect.h - (ball.y - BALL_R);
    const minimum = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
    if (minimum === overlapLeft) {
      ball.x = rect.x - BALL_R;
      ball.vx = -Math.abs(ball.vx);
    } else if (minimum === overlapRight) {
      ball.x = rect.x + rect.w + BALL_R;
      ball.vx = Math.abs(ball.vx);
    } else if (minimum === overlapTop) {
      ball.y = rect.y - BALL_R;
      ball.vy = -Math.abs(ball.vy);
    } else {
      ball.y = rect.y + rect.h + BALL_R;
      ball.vy = Math.abs(ball.vy);
    }
  }

  function normalizeBall(state, ball) {
    const speed = ballSpeed(state);
    const length = Math.hypot(ball.vx, ball.vy);
    if (length > 0) {
      ball.vx = (ball.vx / length) * speed;
      ball.vy = (ball.vy / length) * speed;
    }
  }

  function dropPowerup(state, brick, events) {
    if (state.rng() > Math.min(0.3, 0.16 + state.stage * 0.01)) {
      return;
    }
    const roll = state.rng();
    let type = 'wide';
    if (roll >= 0.9) {
      type = 'life';
    } else if (roll >= 0.7) {
      type = 'slow';
    } else if (roll >= 0.45) {
      type = 'laser';
    } else if (roll >= 0.25) {
      type = 'multi';
    }
    state.powerups.push({
      x: brick.x + brick.w / 2,
      y: brick.y + brick.h / 2,
      type,
      vy: 90
    });
    events.push({ type: 'drop', kind: type, x: brick.x + brick.w / 2, y: brick.y + brick.h / 2 });
  }

  function removeBrick(state, brick, events) {
    const index = state.bricks.indexOf(brick);
    if (index < 0) {
      return;
    }
    state.bricks.splice(index, 1);
    state.score += 10 + state.stage * 2;
    dropPowerup(state, brick, events);
    events.push({ type: 'brick', x: brick.x + brick.w / 2, y: brick.y + brick.h / 2, color: brick.color });
  }

  function hitBrick(state, brick, events) {
    brick.hp -= 1;
    if (brick.hp <= 0) {
      removeBrick(state, brick, events);
    } else {
      events.push({ type: 'chip', x: brick.x + brick.w / 2, y: brick.y + brick.h / 2, color: brick.color });
    }
  }

  function spawnBoss(state, events) {
    state.boss = {
      x: (W - BOSS_W) / 2,
      y: BOSS_Y,
      w: BOSS_W,
      h: BOSS_H,
      hp: 6 + state.stage * 2,
      maxHp: 6 + state.stage * 2,
      dir: state.rng() < 0.5 ? -1 : 1,
      speed: 46 + state.stage * 4,
      podTimer: 2.6,
      flashUntil: 0
    };
    events.push({ type: 'bossIn', hp: state.boss.hp });
  }

  function clearBoss(state, events) {
    if (!state.boss) {
      return;
    }
    state.boss = null;
    state.pods = [];
    events.push({ type: 'bossDown' });
    advanceStage(state, events);
  }

  function damageBoss(state, amount, events) {
    if (!state.boss) {
      return;
    }
    state.boss.hp -= amount;
    state.boss.flashUntil = state.time + 0.12;
    if (state.boss.hp <= 0) {
      clearBoss(state, events);
    } else {
      events.push({ type: 'bossHit', hp: state.boss.hp });
    }
  }

  function advanceStage(state, events) {
    const bonus = 100 * state.stage;
    state.score += bonus;
    state.stage += 1;
    state.boss = null;
    state.pods = [];
    state.lasers = [];
    state.powerups = [];
    state.wideUntil = 0;
    state.laserUntil = 0;
    state.slowUntil = 0;
    state.laserCooldown = 0;
    spawnBricks(state);
    resetBall(state);
    state.paddleX = (W - paddleWidth(state)) / 2;
    events.push({
      type: 'stage',
      stage: state.stage,
      bonus,
      boss: bossStage(state.stage)
    });
  }

  function loseLife(state, events) {
    state.lives -= 1;
    events.push({ type: 'lifeLost', lives: state.lives });
    if (state.lives <= 0) {
      state.phase = 'lost';
      state.lossReason = 'balls';
      events.push({ type: 'lost', score: state.score });
      return;
    }
    state.pods = [];
    state.powerups = [];
    state.lasers = [];
    state.wideUntil = 0;
    state.laserUntil = 0;
    state.slowUntil = 0;
    state.paddleX = (W - paddleWidth(state)) / 2;
    resetBall(state);
    events.push({ type: 'respawn' });
  }

  function applyPowerup(state, type, events) {
    if (type === 'wide') {
      state.wideUntil = state.time + WIDE_TIME;
    } else if (type === 'laser') {
      state.laserUntil = state.time + LASER_TIME;
    } else if (type === 'slow') {
      state.slowUntil = state.time + SLOW_TIME;
    } else if (type === 'life') {
      state.lives = Math.min(MAX_LIVES, state.lives + 1);
    } else if (type === 'multi') {
      const source = state.balls[0];
      if (source) {
        if (source.attached) {
          source.attached = false;
          state.attached = false;
          const speed = ballSpeed(state);
          source.vx = speed * 0.42;
          source.vy = -speed * 0.91;
        }
        const speed = ballSpeed(state);
        const angle = Math.atan2(source.vy, source.vx);
        for (let index = 0; index < 2; index += 1) {
          const offset = (index === 0 ? -1 : 1) * 0.38;
          state.balls.push({
            x: source.x,
            y: source.y,
            vx: Math.cos(angle + offset) * speed,
            vy: Math.sin(angle + offset) * speed,
            attached: false
          });
        }
        if (state.balls.length > 5) {
          state.balls = state.balls.slice(0, 5);
        }
      }
    }
    state.score += 25;
    events.push({ type: 'powerup', kind: type });
  }

  function hitPaddle(state, ball) {
    const width = paddleWidth(state);
    const paddle = { x: state.paddleX, y: PADDLE_Y, w: width, h: PADDLE_H };
    if (ball.vy <= 0 || !circleRectHit(ball, paddle)) {
      return false;
    }
    ball.y = PADDLE_Y - BALL_R - 1;
    const relative = clamp((ball.x - (state.paddleX + width / 2)) / (width / 2), -1, 1);
    const angle = relative * (Math.PI / 3);
    const speed = ballSpeed(state);
    ball.vx = Math.sin(angle) * speed;
    ball.vy = -Math.cos(angle) * speed;
    return true;
  }

  function updateBalls(state, dt, events) {
    if (state.attached) {
      const attached = state.balls.find((ball) => ball.attached);
      if (attached) {
        attached.x = state.paddleX + paddleWidth(state) / 2;
        attached.y = PADDLE_Y - BALL_R - 2;
      }
    }

    for (let index = state.balls.length - 1; index >= 0; index -= 1) {
      const ball = state.balls[index];
      if (ball.attached) {
        continue;
      }
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      if (ball.x - BALL_R < 0) {
        ball.x = BALL_R;
        ball.vx = Math.abs(ball.vx);
      } else if (ball.x + BALL_R > W) {
        ball.x = W - BALL_R;
        ball.vx = -Math.abs(ball.vx);
      }
      if (ball.y - BALL_R < 0) {
        ball.y = BALL_R;
        ball.vy = Math.abs(ball.vy);
      }

      hitPaddle(state, ball);

      for (const brick of state.bricks) {
        if (!circleRectHit(ball, brick)) {
          continue;
        }
        bounceOffRect(ball, brick);
        hitBrick(state, brick, events);
        break;
      }

      if (state.boss && circleRectHit(ball, state.boss) && state.time >= state.bossHitCooldown) {
        bounceOffRect(ball, state.boss);
        state.bossHitCooldown = state.time + 0.16;
        state.score += 25;
        damageBoss(state, 1, events);
        if (!state.boss) {
          return;
        }
      }

      normalizeBall(state, ball);

      if (ball.y - BALL_R > H) {
        state.balls.splice(index, 1);
      }
    }

    if (state.balls.length === 0 && state.phase === 'playing') {
      loseLife(state, events);
    }
  }

  function updatePods(state, dt, events) {
    const paddle = { x: state.paddleX, y: PADDLE_Y, w: paddleWidth(state), h: PADDLE_H };
    for (let index = state.pods.length - 1; index >= 0; index -= 1) {
      const pod = state.pods[index];
      pod.y += pod.vy * dt;
      if (pod.y - POD_R > H) {
        state.pods.splice(index, 1);
        continue;
      }
      if (pod.x + POD_R > paddle.x && pod.x - POD_R < paddle.x + paddle.w &&
        pod.y + POD_R > paddle.y && pod.y - POD_R < paddle.y + paddle.h) {
        state.pods.splice(index, 1);
        loseLife(state, events);
        return;
      }
    }
  }

  function updateBoss(state, dt, events) {
    if (!state.boss) {
      return;
    }
    const boss = state.boss;
    boss.x += boss.dir * boss.speed * dt;
    if (boss.x < 60) {
      boss.x = 60;
      boss.dir = 1;
    } else if (boss.x + boss.w > W - 60) {
      boss.x = W - 60 - boss.w;
      boss.dir = -1;
    }
    boss.podTimer -= dt;
    if (boss.podTimer <= 0) {
      boss.podTimer = Math.max(1.7, 3.1 - state.stage * 0.1);
      state.pods.push({
        x: boss.x + boss.w / 2,
        y: boss.y + boss.h,
        vy: 72 + state.stage * 2
      });
      events.push({ type: 'pod', x: boss.x + boss.w / 2, y: boss.y + boss.h });
    }
  }

  function updateLasers(state, dt, events) {
    if (state.time < state.laserUntil && state.time >= state.laserCooldown) {
      state.laserCooldown = state.time + 0.42;
      const width = paddleWidth(state);
      const center = state.paddleX + width / 2;
      state.lasers.push({ x: center - width * 0.36, y: PADDLE_Y - 8 });
      state.lasers.push({ x: center + width * 0.36, y: PADDLE_Y - 8 });
      events.push({ type: 'laser' });
    }

    for (let index = state.lasers.length - 1; index >= 0; index -= 1) {
      const laser = state.lasers[index];
      laser.y -= 560 * dt;
      if (laser.y < -12) {
        state.lasers.splice(index, 1);
        continue;
      }

      let hit = false;
      for (const brick of state.bricks) {
        if (laser.x >= brick.x && laser.x <= brick.x + brick.w &&
          laser.y <= brick.y + brick.h && laser.y >= brick.y) {
          hitBrick(state, brick, events);
          hit = true;
          break;
        }
      }
      if (hit) {
        state.lasers.splice(index, 1);
        continue;
      }

      if (state.boss && laser.x >= state.boss.x && laser.x <= state.boss.x + state.boss.w &&
        laser.y <= state.boss.y + state.boss.h && laser.y >= state.boss.y) {
        damageBoss(state, 1, events);
        state.lasers.splice(index, 1);
        if (!state.boss) {
          return;
        }
        continue;
      }

      for (let podIndex = state.pods.length - 1; podIndex >= 0; podIndex -= 1) {
        const pod = state.pods[podIndex];
        if (Math.hypot(laser.x - pod.x, laser.y - pod.y) < POD_R + 6) {
          state.pods.splice(podIndex, 1);
          state.lasers.splice(index, 1);
          state.score += 15;
          events.push({ type: 'podDown', x: pod.x, y: pod.y });
          break;
        }
      }
    }
  }

  function updatePowerups(state, dt, events) {
    const width = paddleWidth(state);
    const paddle = { x: state.paddleX, y: PADDLE_Y, w: width, h: PADDLE_H };
    for (let index = state.powerups.length - 1; index >= 0; index -= 1) {
      const powerup = state.powerups[index];
      powerup.y += powerup.vy * dt;
      if (powerup.y - POWERUP_R > H) {
        state.powerups.splice(index, 1);
        continue;
      }
      if (powerup.x + POWERUP_R > paddle.x && powerup.x - POWERUP_R < paddle.x + paddle.w &&
        powerup.y + POWERUP_R > paddle.y && powerup.y - POWERUP_R < paddle.y + paddle.h) {
        state.powerups.splice(index, 1);
        applyPowerup(state, powerup.type, events);
      }
    }
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.25);
    const events = [];
    state.time += step;
    state.launchQueued = false;

    const direction = (state.controls.right ? 1 : 0) - (state.controls.left ? 1 : 0);
    if (direction !== 0) {
      const width = paddleWidth(state);
      state.paddleX = clamp(state.paddleX + direction * PADDLE_SPEED * step, 0, W - width);
    }

    updateBalls(state, step, events);
    if (state.phase !== 'playing') {
      return events;
    }
    updateBoss(state, step, events);
    updatePods(state, step, events);
    if (state.phase !== 'playing') {
      return events;
    }
    updatePowerups(state, step, events);
    updateLasers(state, step, events);

    if (state.bricks.length === 0 && !state.boss) {
      if (bossStage(state.stage)) {
        spawnBoss(state, events);
      } else {
        advanceStage(state, events);
      }
    }

    return events;
  }

  function counts(state) {
    const activePowerups = [];
    if (state.time < state.wideUntil) activePowerups.push('wide');
    if (state.time < state.laserUntil) activePowerups.push('laser');
    if (state.time < state.slowUntil) activePowerups.push('slow');
    return {
      phase: state.phase,
      time: state.time,
      stage: state.stage,
      score: state.score,
      lives: state.lives,
      paddleX: state.paddleX,
      paddleWidth: paddleWidth(state),
      balls: state.balls.map((ball) => ({ ...ball })),
      bricksLeft: state.bricks.length,
      boss: state.boss ? { ...state.boss } : null,
      pods: state.pods.map((pod) => ({ ...pod })),
      lasers: state.lasers.map((laser) => ({ ...laser })),
      powerups: state.powerups.map((powerup) => ({ ...powerup })),
      activePowerups,
      bossStage: bossStage(state.stage),
      attached: state.balls.some((ball) => ball.attached),
      lossReason: state.lossReason
    };
  }

  window.ArkanoidCore = {
    W,
    H,
    PADDLE_Y,
    PADDLE_H,
    PADDLE_BASE,
    PADDLE_WIDE,
    BALL_R,
    BRICK_COLS,
    BRICK_TOP,
    BRICK_SIDE,
    POD_R,
    POWERUP_R,
    START_LIVES,
    MAX_LIVES,
    WIDE_TIME,
    LASER_TIME,
    SLOW_TIME,
    POWERUPS,
    BRICK_COLORS,
    CONTROLS,
    create,
    start,
    setControl,
    setPaddleX,
    launch,
    update,
    counts,
    bossStage,
    brickCount,
    ballSpeed
  };
})();
