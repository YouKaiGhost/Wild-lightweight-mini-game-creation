(function () {
  // Robotron 2084 v0.1: twin-stick arena shooting, humans, and wave pressure.
  const W = 800;
  const H = 600;
  const PLAYER_R = 14;
  const PLAYER_SPEED = 230;
  const BULLET_R = 4;
  const BULLET_SPEED = 620;
  const FIRE_COOLDOWN = 0.14;
  const LIVES = 3;
  const INVULN_TIME = 1.6;
  const HUMAN_R = 8;
  const RESCUE_POINTS = 250;
  const CONTROLS = [
    'moveLeft', 'moveRight', 'moveUp', 'moveDown',
    'aimLeft', 'aimRight', 'aimUp', 'aimDown'
  ];
  const ENEMY_TYPES = {
    grunt: { r: 12, speed: 66, hp: 1, points: 100, color: '#ff6b6b' },
    brain: { r: 11, speed: 92, hp: 1, points: 150, color: '#b197fc' },
    tank: { r: 17, speed: 42, hp: 3, points: 300, color: '#f4a261' }
  };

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
    return {
      moveLeft: false, moveRight: false, moveUp: false, moveDown: false,
      aimLeft: false, aimRight: false, aimUp: false, aimDown: false
    };
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    return {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      time: 0,
      wave: 1,
      score: 0,
      lives: LIVES,
      player: {
        x: W / 2,
        y: H / 2,
        invulnUntil: 0
      },
      controls: emptyControls(),
      bullets: [],
      enemies: [],
      humans: [],
      fireCooldown: 0,
      nextId: 1,
      lossReason: ''
    };
  }

  function humanCount(wave) {
    return 3 + Math.min(3, Math.floor(wave / 2));
  }

  function enemyCount(wave) {
    return Math.min(16, 4 + wave * 2);
  }

  function spawnHumans(state, events) {
    const count = humanCount(state.wave);
    state.humans = [];
    for (let index = 0; index < count; index += 1) {
      let x = W / 2;
      let y = H / 2;
      for (let attempt = 0; attempt < 20; attempt += 1) {
        x = 70 + state.rng() * (W - 140);
        y = 70 + state.rng() * (H - 140);
        const farFromPlayer = Math.hypot(x - state.player.x, y - state.player.y) > 130;
        const farFromHumans = state.humans.every((human) => Math.hypot(x - human.x, y - human.y) > 55);
        if (farFromPlayer && farFromHumans) {
          break;
        }
      }
      state.humans.push({
        id: state.nextId,
        x,
        y,
        alive: true
      });
      state.nextId += 1;
    }
  }

  function spawnEnemies(state, events) {
    const count = enemyCount(state.wave);
    state.enemies = [];
    for (let index = 0; index < count; index += 1) {
      let typeName = 'grunt';
      if (index % 7 === 0) {
        typeName = 'tank';
      } else if (index % 3 === 0) {
        typeName = 'brain';
      }
      const type = ENEMY_TYPES[typeName];
      let x = 40;
      let y = 40;
      for (let attempt = 0; attempt < 24; attempt += 1) {
        const side = Math.floor(state.rng() * 4);
        if (side === 0) {
          x = 30;
          y = 40 + state.rng() * (H - 80);
        } else if (side === 1) {
          x = W - 30;
          y = 40 + state.rng() * (H - 80);
        } else if (side === 2) {
          x = 40 + state.rng() * (W - 80);
          y = 30;
        } else {
          x = 40 + state.rng() * (W - 80);
          y = H - 30;
        }
        const farFromPlayer = Math.hypot(x - state.player.x, y - state.player.y) > 150;
        const farFromHumans = state.humans.every((human) => !human.alive || Math.hypot(x - human.x, y - human.y) > 60);
        if (farFromPlayer && farFromHumans) {
          break;
        }
      }
      state.enemies.push({
        id: state.nextId,
        type: typeName,
        x,
        y,
        r: type.r,
        color: type.color,
        points: type.points,
        hp: type.hp,
        maxHp: type.hp,
        speed: type.speed + Math.min(50, state.wave * 3),
        phase: state.rng() * Math.PI * 2
      });
      state.nextId += 1;
    }
  }

  function startWave(state, events, announce) {
    state.bullets = [];
    state.player.x = W / 2;
    state.player.y = H / 2;
    state.player.invulnUntil = state.time + INVULN_TIME;
    state.fireCooldown = 0;
    spawnHumans(state, events);
    spawnEnemies(state, events);
    if (announce) {
      events.push({
        type: 'wave',
        wave: state.wave,
        enemies: state.enemies.length,
        humans: state.humans.filter((human) => human.alive).length
      });
    }
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.time = 0;
    state.wave = 1;
    state.score = 0;
    state.lives = LIVES;
    state.controls = emptyControls();
    state.nextId = 1;
    state.lossReason = '';
    const events = [{ type: 'start' }];
    startWave(state, events, true);
    return events;
  }

  function setControl(state, control, active) {
    if (!CONTROLS.includes(control)) {
      return false;
    }
    if (active && state.phase !== 'playing') {
      return false;
    }
    state.controls[control] = Boolean(active);
    return true;
  }

  function vectorFrom(controls, prefix) {
    let x = 0;
    let y = 0;
    if (controls[`${prefix}Left`]) x -= 1;
    if (controls[`${prefix}Right`]) x += 1;
    if (controls[`${prefix}Up`]) y -= 1;
    if (controls[`${prefix}Down`]) y += 1;
    const length = Math.hypot(x, y);
    if (length > 0) {
      x /= length;
      y /= length;
    }
    return { x, y, length };
  }

  function loseLife(state, events) {
    state.lives -= 1;
    events.push({ type: 'death', lives: state.lives });
    if (state.lives <= 0) {
      state.phase = 'lost';
      state.lossReason = 'enemies';
      events.push({ type: 'lost', score: state.score });
      return;
    }
    startWave(state, events, false);
    state.player.invulnUntil = state.time + 2;
    events.push({ type: 'reset', wave: state.wave });
  }

  function updatePlayer(state, step, events) {
    const move = vectorFrom(state.controls, 'move');
    state.player.x = clamp(state.player.x + move.x * PLAYER_SPEED * step, PLAYER_R, W - PLAYER_R);
    state.player.y = clamp(state.player.y + move.y * PLAYER_SPEED * step, PLAYER_R, H - PLAYER_R);

    const aim = vectorFrom(state.controls, 'aim');
    if (aim.length > 0 && state.time >= state.fireCooldown) {
      state.fireCooldown = state.time + FIRE_COOLDOWN;
      state.bullets.push({
        x: state.player.x + aim.x * (PLAYER_R + 4),
        y: state.player.y + aim.y * (PLAYER_R + 4),
        vx: aim.x * BULLET_SPEED,
        vy: aim.y * BULLET_SPEED
      });
      events.push({ type: 'shot' });
    }
  }

  function updateBullets(state, step) {
    state.bullets.forEach((bullet) => {
      bullet.x += bullet.vx * step;
      bullet.y += bullet.vy * step;
    });
    state.bullets = state.bullets.filter((bullet) => (
      bullet.x > -20 && bullet.x < W + 20 && bullet.y > -20 && bullet.y < H + 20
    ));
  }

  function updateEnemies(state, step, events) {
    state.enemies.forEach((enemy) => {
      const dx = state.player.x - enemy.x;
      const dy = state.player.y - enemy.y;
      const distance = Math.hypot(dx, dy) || 1;
      let vx = (dx / distance) * enemy.speed;
      let vy = (dy / distance) * enemy.speed;
      if (enemy.type === 'brain') {
        const swirl = Math.sin(state.time * 3 + enemy.phase) * 0.45;
        vx += (-dy / distance) * enemy.speed * swirl;
        vy += (dx / distance) * enemy.speed * swirl;
      }
      enemy.x = clamp(enemy.x + vx * step, enemy.r, W - enemy.r);
      enemy.y = clamp(enemy.y + vy * step, enemy.r, H - enemy.r);
    });
  }

  function resolveBulletHits(state, events) {
    for (let bulletIndex = state.bullets.length - 1; bulletIndex >= 0; bulletIndex -= 1) {
      const bullet = state.bullets[bulletIndex];
      for (let enemyIndex = state.enemies.length - 1; enemyIndex >= 0; enemyIndex -= 1) {
        const enemy = state.enemies[enemyIndex];
        if (Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y) > BULLET_R + enemy.r) {
          continue;
        }
        state.bullets.splice(bulletIndex, 1);
        enemy.hp -= 1;
        events.push({
          type: 'hit',
          x: enemy.x,
          y: enemy.y,
          color: enemy.color
        });
        if (enemy.hp <= 0) {
          state.enemies.splice(enemyIndex, 1);
          state.score += enemy.points;
          events.push({
            type: 'enemyDown',
            x: enemy.x,
            y: enemy.y,
            color: enemy.color,
            points: enemy.points,
            enemyType: enemy.type
          });
        }
        break;
      }
    }
  }

  function resolveHumans(state, events) {
    state.humans.forEach((human) => {
      if (!human.alive) {
        return;
      }
      if (Math.hypot(state.player.x - human.x, state.player.y - human.y) < PLAYER_R + HUMAN_R + 4) {
        human.alive = false;
        state.score += RESCUE_POINTS;
        events.push({ type: 'rescue', x: human.x, y: human.y, points: RESCUE_POINTS });
        return;
      }
      const threat = state.enemies.find((enemy) => (
        Math.hypot(enemy.x - human.x, enemy.y - human.y) < enemy.r + HUMAN_R
      ));
      if (threat) {
        human.alive = false;
        events.push({ type: 'humanLost', x: human.x, y: human.y });
      }
    });
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.25);
    const events = [];
    state.time += step;

    updatePlayer(state, step, events);
    updateBullets(state, step);
    updateEnemies(state, step, events);
    resolveHumans(state, events);
    resolveBulletHits(state, events);

    if (state.time >= state.player.invulnUntil) {
      const hit = state.enemies.find((enemy) => (
        Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y) < enemy.r + PLAYER_R
      ));
      if (hit) {
        const index = state.enemies.indexOf(hit);
        if (index >= 0) {
          state.enemies.splice(index, 1);
        }
        loseLife(state, events);
        return events;
      }
    }

    if (state.enemies.length === 0) {
      const bonus = 250 + state.wave * 50;
      state.score += bonus;
      events.push({ type: 'clear', wave: state.wave, bonus });
      state.wave += 1;
      startWave(state, events, true);
    }

    return events;
  }

  function counts(state) {
    const humansAlive = state.humans.filter((human) => human.alive).length;
    return {
      phase: state.phase,
      time: state.time,
      wave: state.wave,
      score: state.score,
      lives: state.lives,
      player: { ...state.player },
      bullets: state.bullets.map((bullet) => ({ ...bullet })),
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      humans: state.humans.map((human) => ({ ...human })),
      humansAlive,
      enemiesLeft: state.enemies.length,
      controls: { ...state.controls },
      lossReason: state.lossReason
    };
  }

  window.RobotronCore = {
    W,
    H,
    PLAYER_R,
    PLAYER_SPEED,
    BULLET_R,
    BULLET_SPEED,
    FIRE_COOLDOWN,
    LIVES,
    INVULN_TIME,
    HUMAN_R,
    RESCUE_POINTS,
    CONTROLS,
    ENEMY_TYPES,
    humanCount,
    enemyCount,
    create,
    start,
    setControl,
    update,
    counts
  };
})();
