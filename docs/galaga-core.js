(function () {
  // Galaga v0.1: hold the bottom lane, break the formation, and rescue a captured ship.
  const W = 720;
  const H = 640;
  const PLAYER_Y = 560;
  const PLAYER_MIN = 40;
  const PLAYER_MAX = 680;
  const PLAYER_SPEED = 320;
  const PLAYER_RADIUS = 13;
  const COLS = 6;
  const ROWS = 3;
  const BASE_X = 180;
  const SPACING = 72;
  const BASE_Y = 140;
  const ROW_SPACING = 58;
  const SWAY = 24;
  const FIRE_COOLDOWN = 0.16;
  const SHOT_SPEED = 620;
  const ENEMY_SHOT_SPEED = 210;
  const MAX_WAVE = 3;
  const START_LIVES = 3;
  const ENEMY_SCORE = 100;
  const BOSS_SCORE = 250;
  const RESCUE_SCORE = 500;
  const WIN_BONUS = 1500;
  const MAX_LOG = 30;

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

  function pushLog(state, key, values, kind) {
    state.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function formationPos(state, enemy) {
    return {
      x: BASE_X + enemy.col * SPACING + Math.sin(state.time * 0.9) * SWAY,
      y: BASE_Y + enemy.row * ROW_SPACING
    };
  }

  function makeFormation(state) {
    state.enemies = [];
    let serial = 0;
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        serial += 1;
        const enemy = {
          id: `enemy-${state.wave}-${serial}`,
          col,
          row,
          boss: row === 0 && col === 3,
          state: 'formation',
          t: 0,
          duration: 1,
          x: 0,
          y: 0,
          startX: 0,
          startY: 0,
          controlX: 0,
          controlY: 0,
          targetX: 0,
          targetY: 0,
          fireTimer: 0
        };
        const point = formationPos(state, enemy);
        enemy.x = point.x;
        enemy.y = point.y;
        state.enemies.push(enemy);
      }
    }
  }

  function resetPlayer(state) {
    state.player.x = 360;
    state.player.invulnerable = 2.2;
    state.player.moveX = 0;
    state.fireCooldown = 0;
  }

  function startWave(state, wave) {
    state.wave = wave;
    state.enemies = [];
    state.enemyBullets = [];
    state.shots = [];
    state.captured = false;
    state.captorId = null;
    state.wingman = false;
    state.diveTimer = 1.4;
    state.bossTimer = Math.max(4.5, 8 - wave * 0.7);
    makeFormation(state);
    resetPlayer(state);
    pushLog(state, 'galaga.waveStart', { wave }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      wave: 1,
      maxWave: MAX_WAVE,
      score: 0,
      lives: START_LIVES,
      time: 0,
      player: {
        x: 360,
        invulnerable: 0,
        moveX: 0
      },
      enemies: [],
      shots: [],
      enemyBullets: [],
      captured: false,
      captorId: null,
      wingman: false,
      diveTimer: 0,
      bossTimer: 0,
      fireCooldown: 0,
      firing: false,
      log: []
    };
    makeFormation(state);
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.wave = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.log = [];
    pushLog(state, 'galaga.intro', {}, 'system');
    startWave(state, 1);
    return state.log.slice();
  }

  function setMove(state, dx) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.player.moveX = Math.sign(dx);
    return true;
  }

  function clearMove(state) {
    state.player.moveX = 0;
  }

  function setFiring(state, on) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.firing = Boolean(on);
    return true;
  }

  function bossOf(state) {
    return state.enemies.find((enemy) => enemy.boss) || null;
  }

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'galaga.hit', { lives: state.lives }, 'bad');
    const events = [{
      type: 'hit',
      x: state.player.x,
      y: PLAYER_Y,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'galaga.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPlayer(state);
    state.enemyBullets = [];
    state.enemies.forEach((enemy) => {
      if (enemy.state === 'dive') {
        enemy.state = 'formation';
        enemy.t = 0;
      }
    });
    return events;
  }

  function capturePlayer(state, boss) {
    if (state.player.invulnerable > 0 || state.captured || state.phase !== 'playing') {
      return [];
    }
    state.captured = true;
    state.captorId = boss.id;
    state.lives -= 1;
    pushLog(state, 'galaga.captured', { lives: state.lives }, 'bad');
    const events = [{
      type: 'capture',
      x: boss.x,
      y: boss.y,
      lives: state.lives,
      captorId: boss.id
    }];
    boss.state = 'formation';
    boss.t = 0;
    const point = formationPos(state, boss);
    boss.x = point.x;
    boss.y = point.y;
    state.enemyBullets = [];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'galaga.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPlayer(state);
    return events;
  }

  function waveClear(state) {
    const bonus = 500 * state.wave;
    state.score += bonus;
    pushLog(state, 'galaga.waveClear', { wave: state.wave, bonus }, 'good');
    const events = [{
      type: 'waveClear',
      wave: state.wave,
      bonus,
      nextWave: state.wave < MAX_WAVE ? state.wave + 1 : null
    }];
    if (state.wave >= MAX_WAVE) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'galaga.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    startWave(state, state.wave + 1);
    events.push({ type: 'waveStart', wave: state.wave });
    return events;
  }

  function firePlayer(state) {
    const offset = state.wingman ? 14 : 0;
    state.shots.push({ x: state.player.x - offset, y: PLAYER_Y - 22, vx: 0, vy: -SHOT_SPEED, life: 1.2 });
    if (state.wingman) {
      state.shots.push({ x: state.player.x + offset, y: PLAYER_Y - 22, vx: 0, vy: -SHOT_SPEED, life: 1.2 });
    }
    state.fireCooldown = FIRE_COOLDOWN;
    return [{ type: 'fire', x: state.player.x, y: PLAYER_Y }];
  }

  function killEnemy(state, enemy, events) {
    state.enemies = state.enemies.filter((entry) => entry !== enemy);
    if (enemy.boss && state.captured && state.captorId === enemy.id) {
      state.captured = false;
      state.captorId = null;
      state.wingman = true;
      state.score += BOSS_SCORE + RESCUE_SCORE;
      events.push({
        type: 'rescue',
        x: enemy.x,
        y: enemy.y,
        points: BOSS_SCORE + RESCUE_SCORE
      });
      pushLog(state, 'galaga.rescued', {}, 'good');
    } else {
      state.score += enemy.boss ? BOSS_SCORE : ENEMY_SCORE;
      events.push({
        type: enemy.boss ? 'bossKill' : 'kill',
        x: enemy.x,
        y: enemy.y,
        points: enemy.boss ? BOSS_SCORE : ENEMY_SCORE
      });
    }
    if (state.enemies.length === 0) {
      events.push(...waveClear(state));
    }
  }

  function updateShots(state, step) {
    const events = [];
    const alive = [];
    for (const shot of state.shots) {
      if (state.phase !== 'playing') {
        break;
      }
      shot.y += shot.vy * step;
      shot.life -= step;
      if (shot.life <= 0 || shot.y < -20) {
        continue;
      }
      let hit = false;
      for (const enemy of state.enemies.slice()) {
        const radius = enemy.boss ? 28 : 21;
        if (Math.hypot(enemy.x - shot.x, enemy.y - shot.y) < radius) {
          killEnemy(state, enemy, events);
          hit = true;
          break;
        }
      }
      if (!hit) {
        alive.push(shot);
      }
    }
    state.shots = alive;
    return events;
  }

  function startDive(state, enemy, bossDive) {
    enemy.state = 'dive';
    enemy.t = 0;
    enemy.duration = bossDive ? 2.8 : 2.4;
    enemy.startX = enemy.x;
    enemy.startY = enemy.y;
    enemy.controlX = (enemy.x + state.player.x) / 2 + (state.rng() * 2 - 1) * (bossDive ? 40 : 110);
    enemy.controlY = enemy.startY + 150;
    enemy.targetX = clamp(state.player.x + (bossDive ? 0 : (state.rng() * 2 - 1) * 150), 60, 660);
    enemy.targetY = 640;
    enemy.fireTimer = 0.8 + state.rng() * 0.8;
  }

  function updateDives(state, step) {
    const events = [];
    state.diveTimer -= step;
    state.bossTimer -= step;
    const boss = bossOf(state);
    if (state.diveTimer <= 0) {
      const candidates = state.enemies.filter((enemy) => !enemy.boss && enemy.state === 'formation');
      if (candidates.length) {
        const choice = candidates[Math.floor(state.rng() * candidates.length)];
        startDive(state, choice, false);
      }
      state.diveTimer = Math.max(0.7, 1.35 - state.wave * 0.12) + state.rng() * 0.4;
    }
    if (boss && state.bossTimer <= 0 && boss.state === 'formation') {
      startDive(state, boss, true);
      state.bossTimer = Math.max(4.5, 8 - state.wave * 0.7);
    }
    for (const enemy of state.enemies) {
      if (state.phase !== 'playing') {
        break;
      }
      if (enemy.state !== 'dive') {
        const point = formationPos(state, enemy);
        enemy.x = point.x;
        enemy.y = point.y;
        continue;
      }
      enemy.t = Math.min(1, enemy.t + step / enemy.duration);
      const t = enemy.t;
      const oneMinus = 1 - t;
      enemy.x = oneMinus * oneMinus * enemy.startX + 2 * oneMinus * t * enemy.controlX + t * t * enemy.targetX;
      enemy.y = oneMinus * oneMinus * enemy.startY + 2 * oneMinus * t * enemy.controlY + t * t * enemy.targetY;
      enemy.fireTimer -= step;
      if (enemy.fireTimer <= 0) {
        const dx = state.player.x - enemy.x;
        const dy = PLAYER_Y - enemy.y;
        const length = Math.hypot(dx, dy) || 1;
        state.enemyBullets.push({
          x: enemy.x,
          y: enemy.y,
          vx: (dx / length) * ENEMY_SHOT_SPEED,
          vy: (dy / length) * ENEMY_SHOT_SPEED,
          life: 3
        });
        enemy.fireTimer = 1.1 + state.rng() * 0.8;
        events.push({ type: 'enemyFire', x: enemy.x, y: enemy.y });
      }
      if (enemy.boss) {
        if (Math.hypot(enemy.x - state.player.x, enemy.y - PLAYER_Y) < 38
          && state.player.invulnerable <= 0) {
          if (!state.captured) {
            events.push(...capturePlayer(state, enemy));
            if (state.phase !== 'playing') {
              return events;
            }
          } else {
            events.push(...loseLife(state, 'boss'));
            if (state.phase !== 'playing') {
              return events;
            }
          }
        }
      } else if (Math.hypot(enemy.x - state.player.x, enemy.y - PLAYER_Y) < 24
        && state.player.invulnerable <= 0) {
        events.push(...loseLife(state, 'enemy'));
        if (state.phase !== 'playing') {
          return events;
        }
      }
      if (enemy.t >= 1) {
        enemy.state = 'formation';
        const point = formationPos(state, enemy);
        enemy.x = point.x;
        enemy.y = point.y;
      }
    }
    return events;
  }

  function updateEnemyBullets(state, step) {
    const events = [];
    const alive = [];
    for (const bullet of state.enemyBullets) {
      if (state.phase !== 'playing') {
        break;
      }
      bullet.x += bullet.vx * step;
      bullet.y += bullet.vy * step;
      bullet.life -= step;
      if (Math.hypot(bullet.x - state.player.x, bullet.y - PLAYER_Y) < PLAYER_RADIUS + 5 && state.player.invulnerable <= 0) {
        const lifeEvents = loseLife(state, 'shot');
        events.push(...lifeEvents);
        if (lifeEvents.length) {
          return events;
        }
      }
      if (bullet.life > 0 && bullet.y < H + 30 && bullet.x > -30 && bullet.x < W + 30) {
        alive.push(bullet);
      }
    }
    state.enemyBullets = alive;
    return events;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    state.time += step;
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    state.fireCooldown = Math.max(0, state.fireCooldown - step);
    if (state.player.moveX) {
      state.player.x = clamp(state.player.x + state.player.moveX * PLAYER_SPEED * step, PLAYER_MIN, PLAYER_MAX);
    }
    const events = [];
    if (state.firing && state.fireCooldown <= 0) {
      events.push(...firePlayer(state));
    }
    events.push(...updateShots(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateDives(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateEnemyBullets(state, step));
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      wave: state.wave,
      maxWave: state.maxWave,
      score: state.score,
      lives: state.lives,
      time: state.time,
      player: { ...state.player },
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      enemiesLeft: state.enemies.length,
      captured: state.captured,
      captorId: state.captorId,
      wingman: state.wingman,
      shots: state.shots.map((shot) => ({ ...shot })),
      enemyBullets: state.enemyBullets.map((bullet) => ({ ...bullet })),
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.GalagaCore = {
    W,
    H,
    PLAYER_Y,
    PLAYER_MIN,
    PLAYER_MAX,
    COLS,
    ROWS,
    BASE_X,
    BASE_Y,
    MAX_WAVE,
    START_LIVES,
    ENEMY_SCORE,
    BOSS_SCORE,
    RESCUE_SCORE,
    WIN_BONUS,
    create,
    start,
    setMove,
    clearMove,
    setFiring,
    update,
    counts
  };
})();
