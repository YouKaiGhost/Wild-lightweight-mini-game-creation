(function () {
  // Sinistar v0.1: mine crystals while a boss assembles, then break it before it breaks you.
  const W = 720;
  const H = 640;
  const MIN_X = 36;
  const MAX_X = 684;
  const MIN_Y = 96;
  const MAX_Y = 600;
  const START = { x: 360, y: 560 };
  const PLAYER_SPEED = 220;
  const PLAYER_RADIUS = 13;
  const FIRE_COOLDOWN = 0.19;
  const SHOT_SPEED = 600;
  const SHOT_LIFE = 1.2;
  const MAX_SECTOR = 3;
  const START_LIVES = 3;
  const CRYSTALS = 4;
  const CRYSTAL_SCORE = 100;
  const WARRIOR_SCORE = 150;
  const BOSS_SCORE = 1000;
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

  function pushLog(state, key, values, kind) {
    state.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function distance(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  function turnToward(angle, target, amount) {
    let diff = target - angle;
    while (diff > Math.PI) {
      diff -= Math.PI * 2;
    }
    while (diff < -Math.PI) {
      diff += Math.PI * 2;
    }
    return angle + Math.max(-amount, Math.min(amount, diff));
  }

  function buildTime(wave) {
    return 22 - wave * 2;
  }

  function crystalPoint(state) {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const x = MIN_X + 40 + state.rng() * (MAX_X - MIN_X - 80);
      const y = MIN_Y + 30 + state.rng() * (MAX_Y - MIN_Y - 90);
      if (distance(x, y, state.player.x, state.player.y) < 90) {
        continue;
      }
      if (state.crystals.some((crystal) => distance(x, y, crystal.x, crystal.y) < 70)) {
        continue;
      }
      return { x, y };
    }
    return { x: MIN_X + state.rng() * (MAX_X - MIN_X), y: MIN_Y + state.rng() * (MAX_Y - MIN_Y) };
  }

  function spawnCrystal(state) {
    const point = crystalPoint(state);
    state.crystalSerial += 1;
    state.crystals.push({ id: `crystal-${state.crystalSerial}`, x: point.x, y: point.y });
  }

  function spawnWarrior(state) {
    const edge = Math.floor(state.rng() * 4);
    let x = MIN_X + 30;
    let y = MIN_Y + 30;
    if (edge === 0) {
      x = MIN_X + 30 + state.rng() * (MAX_X - MIN_X - 60);
      y = MIN_Y + 20;
    } else if (edge === 1) {
      x = MIN_X + 30 + state.rng() * (MAX_X - MIN_X - 60);
      y = MAX_Y - 20;
    } else if (edge === 2) {
      x = MIN_X + 20;
      y = MIN_Y + 30 + state.rng() * (MAX_Y - MIN_Y - 60);
    } else {
      x = MAX_X - 20;
      y = MIN_Y + 30 + state.rng() * (MAX_Y - MIN_Y - 60);
    }
    const angle = Math.atan2(state.player.y - y, state.player.x - x);
    state.warriorSerial += 1;
    state.warriors.push({
      id: `warrior-${state.warriorSerial}`,
      x,
      y,
      angle,
      speed: 85 + state.wave * 14,
      fireTimer: 1.2 + state.rng() * 1.5
    });
  }

  function resetPlayer(state) {
    state.player.x = START.x;
    state.player.y = START.y;
    state.player.dirX = 0;
    state.player.dirY = -1;
    state.player.invulnerable = 2.2;
    state.moveX = 0;
    state.moveY = 0;
    state.fireCooldown = 0;
  }

  function startSector(state, wave) {
    state.wave = wave;
    state.build = 0;
    state.crystals = [];
    state.warriors = [];
    state.boss = null;
    state.shots = [];
    state.enemyBullets = [];
    state.crystalSerial = 0;
    state.warriorSerial = 0;
    state.spawnTimer = 1.2;
    state.collected = 0;
    resetPlayer(state);
    for (let index = 0; index < CRYSTALS; index += 1) {
      spawnCrystal(state);
    }
    for (let index = 0; index < 2 + wave; index += 1) {
      spawnWarrior(state);
    }
    pushLog(state, 'sinistar.sectorStart', { wave }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      wave: 1,
      maxWave: MAX_SECTOR,
      score: 0,
      lives: START_LIVES,
      time: 0,
      build: 0,
      collected: 0,
      crystalSerial: 0,
      warriorSerial: 0,
      player: {
        x: START.x,
        y: START.y,
        dirX: 0,
        dirY: -1,
        invulnerable: 0
      },
      crystals: [],
      warriors: [],
      boss: null,
      shots: [],
      enemyBullets: [],
      spawnTimer: 0,
      fireCooldown: 0,
      moveX: 0,
      moveY: 0,
      firing: false,
      log: []
    };
    for (let index = 0; index < CRYSTALS; index += 1) {
      spawnCrystal(state);
    }
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.wave = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.build = 0;
    state.collected = 0;
    state.log = [];
    pushLog(state, 'sinistar.intro', {}, 'system');
    startSector(state, 1);
    return state.log.slice();
  }

  function setDirection(state, dx, dy) {
    if (state.phase !== 'playing' || (dx && dy)) {
      return false;
    }
    if (dx || dy) {
      state.player.dirX = Math.sign(dx);
      state.player.dirY = Math.sign(dy);
    }
    state.moveX = Math.sign(dx);
    state.moveY = Math.sign(dy);
    return true;
  }

  function clearDirection(state) {
    state.moveX = 0;
    state.moveY = 0;
  }

  function setFiring(state, on) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.firing = Boolean(on);
    return true;
  }

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'sinistar.hit', { lives: state.lives }, 'bad');
    const events = [{
      type: 'hit',
      x: state.player.x,
      y: state.player.y,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'sinistar.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    state.enemyBullets = [];
    resetPlayer(state);
    return events;
  }

  function spawnBoss(state) {
    state.boss = {
      x: 360,
      y: 320,
      angle: Math.PI / 2,
      speed: 55 + state.wave * 10,
      hp: 8 + state.wave * 3,
      maxHp: 8 + state.wave * 3,
      fireTimer: 1.4
    };
    state.build = 1;
    pushLog(state, 'sinistar.bossSpawn', {}, 'bad');
    return [{ type: 'bossSpawn', x: state.boss.x, y: state.boss.y }];
  }

  function sectorClear(state) {
    const bonus = 300 * state.wave;
    state.score += bonus + BOSS_SCORE;
    pushLog(state, 'sinistar.sectorClear', { wave: state.wave, bonus }, 'good');
    const events = [{
      type: 'sectorClear',
      wave: state.wave,
      bonus,
      nextSector: state.wave < MAX_SECTOR ? state.wave + 1 : null
    }];
    if (state.wave >= MAX_SECTOR) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'sinistar.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    startSector(state, state.wave + 1);
    events.push({ type: 'sectorStart', wave: state.wave });
    return events;
  }

  function firePlayer(state) {
    let dx = state.player.dirX;
    let dy = state.player.dirY;
    if (!dx && !dy) {
      dx = 0;
      dy = -1;
    }
    state.shots.push({
      x: state.player.x + dx * 18,
      y: state.player.y + dy * 18,
      vx: dx * SHOT_SPEED,
      vy: dy * SHOT_SPEED,
      life: SHOT_LIFE
    });
    state.fireCooldown = FIRE_COOLDOWN;
    return [{ type: 'fire', x: state.player.x, y: state.player.y, dir: { dx, dy } }];
  }

  function updateShots(state, step) {
    const events = [];
    const alive = [];
    for (const shot of state.shots) {
      if (state.phase !== 'playing') {
        break;
      }
      shot.x += shot.vx * step;
      shot.y += shot.vy * step;
      shot.life -= step;
      if (shot.life <= 0 || shot.x < MIN_X - 10 || shot.x > MAX_X + 10 || shot.y < MIN_Y - 10 || shot.y > MAX_Y + 10) {
        continue;
      }
      let hit = false;
      for (let index = 0; index < state.enemyBullets.length; index += 1) {
        const bullet = state.enemyBullets[index];
        if (distance(bullet.x, bullet.y, shot.x, shot.y) < 10) {
          state.enemyBullets.splice(index, 1);
          state.score += 5;
          events.push({ type: 'cancel', x: shot.x, y: shot.y, points: 5 });
          hit = true;
          break;
        }
      }
      if (hit) {
        continue;
      }
      for (const warrior of state.warriors.slice()) {
        if (distance(warrior.x, warrior.y, shot.x, shot.y) < 23) {
          state.warriors = state.warriors.filter((entry) => entry !== warrior);
          state.score += WARRIOR_SCORE;
          events.push({ type: 'warriorKill', x: warrior.x, y: warrior.y, points: WARRIOR_SCORE });
          hit = true;
          break;
        }
      }
      if (hit) {
        continue;
      }
      if (state.boss && distance(state.boss.x, state.boss.y, shot.x, shot.y) < 44) {
        state.boss.hp -= 1;
        events.push({ type: 'bossHit', x: state.boss.x, y: state.boss.y, hp: state.boss.hp });
        if (state.boss.hp <= 0) {
          events.push({
            type: 'bossKill',
            x: state.boss.x,
            y: state.boss.y,
            points: BOSS_SCORE
          });
          events.push(...sectorClear(state));
          return events;
        }
        continue;
      }
      alive.push(shot);
    }
    state.shots = alive;
    return events;
  }

  function updateWarriors(state, step) {
    const events = [];
    for (const warrior of state.warriors) {
      if (state.phase !== 'playing') {
        break;
      }
      const target = Math.atan2(state.player.y - warrior.y, state.player.x - warrior.x);
      warrior.angle = turnToward(warrior.angle, target, 1.4 * step);
      warrior.x = clamp(warrior.x + Math.cos(warrior.angle) * warrior.speed * step, MIN_X, MAX_X);
      warrior.y = clamp(warrior.y + Math.sin(warrior.angle) * warrior.speed * step, MIN_Y, MAX_Y);
      if (distance(warrior.x, warrior.y, state.player.x, state.player.y) < 24 && state.player.invulnerable <= 0) {
        events.push(...loseLife(state, 'warrior'));
        return events;
      }
      warrior.fireTimer -= step;
      if (warrior.fireTimer <= 0) {
        const aim = Math.atan2(state.player.y - warrior.y, state.player.x - warrior.x);
        state.enemyBullets.push({
          x: warrior.x,
          y: warrior.y,
          vx: Math.cos(aim) * (170 + state.wave * 10),
          vy: Math.sin(aim) * (170 + state.wave * 10),
          life: 3.5
        });
        warrior.fireTimer = Math.max(1.2, 2.4 - state.wave * 0.15) + state.rng() * 0.7;
        events.push({ type: 'enemyFire', x: warrior.x, y: warrior.y });
      }
    }
    return events;
  }

  function updateBoss(state, step) {
    const boss = state.boss;
    if (!boss) {
      return [];
    }
    const events = [];
    const target = Math.atan2(state.player.y - boss.y, state.player.x - boss.x);
    boss.angle = turnToward(boss.angle, target, 0.75 * step);
    boss.x = clamp(boss.x + Math.cos(boss.angle) * boss.speed * step, MIN_X + 20, MAX_X - 20);
    boss.y = clamp(boss.y + Math.sin(boss.angle) * boss.speed * step, MIN_Y + 20, MAX_Y - 20);
    if (distance(boss.x, boss.y, state.player.x, state.player.y) < 46 && state.player.invulnerable <= 0) {
      events.push(...loseLife(state, 'boss'));
      return events;
    }
    boss.fireTimer -= step;
    if (boss.fireTimer <= 0) {
      for (let offset = -1; offset <= 1; offset += 1) {
        const aim = Math.atan2(state.player.y - boss.y, state.player.x - boss.x) + offset * 0.22;
        state.enemyBullets.push({
          x: boss.x + Math.cos(aim) * 30,
          y: boss.y + Math.sin(aim) * 30,
          vx: Math.cos(aim) * 155,
          vy: Math.sin(aim) * 155,
          life: 4
        });
      }
      boss.fireTimer = 1.9;
      events.push({ type: 'bossFire', x: boss.x, y: boss.y });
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
      if (distance(bullet.x, bullet.y, state.player.x, state.player.y) < PLAYER_RADIUS + 5 && state.player.invulnerable <= 0) {
        const lifeEvents = loseLife(state, 'shot');
        events.push(...lifeEvents);
        if (lifeEvents.length) {
          return events;
        }
      }
      if (bullet.life > 0 && bullet.x > MIN_X - 20 && bullet.x < MAX_X + 20 && bullet.y > MIN_Y - 20 && bullet.y < MAX_Y + 20) {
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
    state.spawnTimer = Math.max(0, state.spawnTimer - step);
    const events = [];
    if (state.moveX || state.moveY) {
      const length = Math.hypot(state.moveX, state.moveY);
      state.player.x = clamp(state.player.x + (state.moveX / length) * PLAYER_SPEED * step, MIN_X + PLAYER_RADIUS, MAX_X - PLAYER_RADIUS);
      state.player.y = clamp(state.player.y + (state.moveY / length) * PLAYER_SPEED * step, MIN_Y + PLAYER_RADIUS, MAX_Y - PLAYER_RADIUS);
    }
    for (const crystal of state.crystals.slice()) {
      if (distance(crystal.x, crystal.y, state.player.x, state.player.y) < 26) {
        state.crystals = state.crystals.filter((entry) => entry !== crystal);
        state.score += CRYSTAL_SCORE;
        state.collected += 1;
        events.push({ type: 'crystal', x: crystal.x, y: crystal.y, points: CRYSTAL_SCORE });
        spawnCrystal(state);
      }
    }
    if (state.firing && state.fireCooldown <= 0) {
      events.push(...firePlayer(state));
    }
    events.push(...updateShots(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (!state.boss) {
      state.build = Math.min(1, state.build + step / buildTime(state.wave));
      if (state.build >= 1) {
        events.push(...spawnBoss(state));
      }
    }
    events.push(...updateWarriors(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateBoss(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateEnemyBullets(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    const maxWarriors = 2 + state.wave;
    if (state.warriors.length < maxWarriors && state.spawnTimer <= 0) {
      spawnWarrior(state);
      state.spawnTimer = Math.max(1.1, 2.2 - state.wave * 0.15);
      events.push({ type: 'warriorSpawn' });
    }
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
      build: state.build,
      collected: state.collected,
      player: { ...state.player },
      crystals: state.crystals.map((crystal) => ({ ...crystal })),
      warriors: state.warriors.map((warrior) => ({ ...warrior })),
      boss: state.boss ? { ...state.boss } : null,
      shots: state.shots.map((shot) => ({ ...shot })),
      enemyBullets: state.enemyBullets.map((bullet) => ({ ...bullet })),
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.SinistarCore = {
    W,
    H,
    MIN_X,
    MAX_X,
    MIN_Y,
    MAX_Y,
    START,
    MAX_SECTOR,
    START_LIVES,
    CRYSTALS,
    CRYSTAL_SCORE,
    WARRIOR_SCORE,
    BOSS_SCORE,
    WIN_BONUS,
    create,
    start,
    setDirection,
    clearDirection,
    setFiring,
    update,
    counts
  };
})();
