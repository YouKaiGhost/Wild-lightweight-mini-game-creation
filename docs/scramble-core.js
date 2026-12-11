(function () {
  // Scramble v0.1: fly a forced-scrolling cave, shoot the cave, bomb fuel tanks, and keep the gauge alive.
  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const PLAYFIELD_TOP = 90;
  const PLAYFIELD_BOTTOM = 600;
  const PLAYER_SCREEN_X = 200;
  const PLAYER_MIN_Y = 120;
  const PLAYER_MAX_Y = 570;
  const PLAYER_SPEED = 240;
  const SCROLL_SPEED = 85;
  const STAGE_LENGTH = 2000;
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const FUEL_MAX = 100;
  const FUEL_DRAIN = 2.3;
  const FUEL_REFILL = 40;
  const FIRE_COOLDOWN = 0.18;
  const BOMB_COOLDOWN = 0.7;
  const BULLET_SPEED = 620;
  const ENEMY_SCORE = 100;
  const TANK_SCORE = 150;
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

  function floorTopAt(state, x) {
    let top = PLAYFIELD_BOTTOM;
    state.obstacles.forEach((rock) => {
      if (rock.type === 'floor' && x >= rock.x && x <= rock.x + rock.w) {
        top = Math.min(top, rock.y);
      }
    });
    return top;
  }

  function generateStage(state, stage) {
    state.stage = stage;
    state.scroll = 0;
    state.obstacles = [];
    state.tanks = [];
    state.enemies = [];
    state.bullets = [];
    state.enemyBullets = [];
    state.bombs = [];
    state.spawnTimer = 0.9;
    state.tankSerial = 0;
    state.enemySerial = 0;
    state.player.y = (PLAYFIELD_TOP + PLAYFIELD_BOTTOM) / 2;
    state.player.invulnerable = 2.2;
    state.player.moveY = 0;
    state.fuel = FUEL_MAX;
    state.fireCooldown = 0;
    state.bombCooldown = 0;

    for (let x = -180; x < STAGE_LENGTH + 900; x += 150) {
      const ceiling = 60 + state.rng() * 100 + stage * 8;
      const floor = 60 + state.rng() * 100 + stage * 8;
      state.obstacles.push({
        type: 'ceiling',
        x,
        y: PLAYFIELD_TOP,
        w: 170,
        h: ceiling
      });
      state.obstacles.push({
        type: 'floor',
        x,
        y: PLAYFIELD_BOTTOM - floor,
        w: 170,
        h: floor
      });
    }
    for (let index = 0; index < 5; index += 1) {
      const x = 280 + index * 350 + state.rng() * 100;
      const top = floorTopAt(state, x);
      state.tankSerial += 1;
      state.tanks.push({
        id: `tank-${state.tankSerial}`,
        x,
        y: top - 22,
        alive: true
      });
    }
    pushLog(state, 'scramble.stageStart', { stage }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      stage: 1,
      maxStage: MAX_STAGE,
      score: 0,
      lives: START_LIVES,
      time: 0,
      scroll: 0,
      fuel: FUEL_MAX,
      player: {
        y: (PLAYFIELD_TOP + PLAYFIELD_BOTTOM) / 2,
        invulnerable: 0,
        moveY: 0
      },
      obstacles: [],
      tanks: [],
      enemies: [],
      bullets: [],
      enemyBullets: [],
      bombs: [],
      spawnTimer: 0,
      enemySerial: 0,
      tankSerial: 0,
      fireCooldown: 0,
      bombCooldown: 0,
      firing: false,
      bombing: false,
      log: []
    };
    generateStage(state, 1);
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
    pushLog(state, 'scramble.intro', {}, 'system');
    generateStage(state, 1);
    return state.log.slice();
  }

  function setMove(state, dy) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.player.moveY = Math.sign(dy);
    return true;
  }

  function clearMove(state) {
    state.player.moveY = 0;
  }

  function setFiring(state, on) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.firing = Boolean(on);
    return true;
  }

  function setBombing(state, on) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.bombing = Boolean(on);
    return true;
  }

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'scramble.hit', { lives: state.lives }, 'bad');
    const events = [{
      type: 'hit',
      x: PLAYER_SCREEN_X,
      y: state.player.y,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'scramble.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    state.player.y = (PLAYFIELD_TOP + PLAYFIELD_BOTTOM) / 2;
    state.player.invulnerable = 2.2;
    state.player.moveY = 0;
    state.enemyBullets = [];
    state.bombs = [];
    return events;
  }

  function stageClear(state) {
    const bonus = 500 * state.stage;
    state.score += bonus;
    pushLog(state, 'scramble.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{
      type: 'stageClear',
      stage: state.stage,
      bonus,
      nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null
    }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'scramble.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    generateStage(state, state.stage + 1);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function playerWorldX(state) {
    return state.scroll + PLAYER_SCREEN_X;
  }

  function playerHitsRock(state) {
    const player = state.player;
    const px = playerWorldX(state);
    const points = [
      { x: px - 12, y: player.y },
      { x: px + 12, y: player.y },
      { x: px, y: player.y - 12 },
      { x: px, y: player.y + 12 }
    ];
    return points.some((point) => state.obstacles.some((rock) => (
      point.x >= rock.x && point.x <= rock.x + rock.w
      && point.y >= rock.y && point.y <= rock.y + rock.h
    )));
  }

  function fireBullet(state) {
    state.bullets.push({
      x: playerWorldX(state) + 24,
      y: state.player.y,
      vx: BULLET_SPEED,
      life: 1.2
    });
    state.fireCooldown = FIRE_COOLDOWN;
    return [{ type: 'fire', x: PLAYER_SCREEN_X, y: state.player.y }];
  }

  function dropBomb(state) {
    state.bombs.push({
      x: playerWorldX(state),
      y: state.player.y + 18,
      vy: 300,
      life: 3
    });
    state.bombCooldown = BOMB_COOLDOWN;
    return [{ type: 'bomb', x: PLAYER_SCREEN_X, y: state.player.y }];
  }

  function refillTank(state, tank, events) {
    tank.alive = false;
    state.fuel = Math.min(FUEL_MAX, state.fuel + FUEL_REFILL);
    state.score += TANK_SCORE;
    events.push({
      type: 'tank',
      x: tank.x,
      y: tank.y,
      points: TANK_SCORE,
      fuel: state.fuel
    });
  }

  function updateBullets(state, step) {
    const events = [];
    const alive = [];
    for (const bullet of state.bullets) {
      if (state.phase !== 'playing') {
        break;
      }
      bullet.x += bullet.vx * step;
      bullet.life -= step;
      if (bullet.life <= 0) {
        continue;
      }
      let hit = false;
      for (const tank of state.tanks) {
        if (tank.alive && Math.abs(tank.x - bullet.x) < 22 && Math.abs(tank.y - bullet.y) < 22) {
          refillTank(state, tank, events);
          hit = true;
          break;
        }
      }
      if (hit) {
        continue;
      }
      for (const enemy of state.enemies.slice()) {
        if (Math.abs(enemy.x - bullet.x) < 24 && Math.abs(enemy.y - bullet.y) < 24) {
          state.enemies = state.enemies.filter((entry) => entry !== enemy);
          state.score += ENEMY_SCORE;
          events.push({ type: 'kill', x: enemy.x, y: enemy.y, points: ENEMY_SCORE });
          hit = true;
          break;
        }
      }
      if (!hit) {
        alive.push(bullet);
      }
    }
    state.bullets = alive;
    return events;
  }

  function explodeBomb(state, bomb, events) {
    const floor = floorTopAt(state, bomb.x);
    const point = { x: bomb.x, y: Math.min(bomb.y, floor) };
    let hitTank = false;
    state.tanks.forEach((tank) => {
      if (tank.alive && Math.abs(tank.x - point.x) < 55 && Math.abs(tank.y - point.y) < 70) {
        refillTank(state, tank, events);
        hitTank = true;
      }
    });
    events.push({
      type: 'explode',
      x: bomb.x,
      y: point.y,
      tank: hitTank
    });
  }

  function updateBombs(state, step) {
    const events = [];
    const alive = [];
    for (const bomb of state.bombs) {
      if (state.phase !== 'playing') {
        break;
      }
      bomb.y += bomb.vy * step;
      bomb.life -= step;
      const floor = floorTopAt(state, bomb.x);
      if (bomb.y >= floor || bomb.life <= 0) {
        explodeBomb(state, bomb, events);
        continue;
      }
      alive.push(bomb);
    }
    state.bombs = alive;
    return events;
  }

  function spawnEnemy(state) {
    state.enemySerial += 1;
    state.enemies.push({
      id: `enemy-${state.enemySerial}`,
      x: state.scroll + W + 50,
      y: 140 + state.rng() * 400,
      baseY: 0,
      phase: state.rng() * Math.PI * 2,
      vx: -(85 + state.stage * 16),
      fireTimer: 1.1 + state.rng() * 1.4
    });
    const enemy = state.enemies[state.enemies.length - 1];
    enemy.baseY = enemy.y;
  }

  function updateEnemies(state, step) {
    const events = [];
    for (const enemy of state.enemies) {
      if (state.phase !== 'playing') {
        break;
      }
      enemy.x += enemy.vx * step;
      enemy.y = enemy.baseY + Math.sin(state.time * 2.2 + enemy.phase) * 34;
      const screenX = enemy.x - state.scroll;
      if (screenX < -60) {
        enemy.x = state.scroll + W + 50;
        enemy.baseY = 140 + state.rng() * 400;
        enemy.phase = state.rng() * Math.PI * 2;
      }
      if (Math.abs(enemy.x - playerWorldX(state)) < 28 && Math.abs(enemy.y - state.player.y) < 24 && state.player.invulnerable <= 0) {
        events.push(...loseLife(state, 'enemy'));
        if (state.phase !== 'playing') {
          return events;
        }
      }
      enemy.fireTimer -= step;
      if (enemy.fireTimer <= 0 && screenX < W - 40 && screenX > 100) {
        const dx = playerWorldX(state) - enemy.x;
        const dy = state.player.y - enemy.y;
        const length = Math.hypot(dx, dy) || 1;
        state.enemyBullets.push({
          x: enemy.x,
          y: enemy.y,
          vx: (dx / length) * (165 + state.stage * 12),
          vy: (dy / length) * (165 + state.stage * 12),
          life: 4
        });
        enemy.fireTimer = 1.6 + state.rng() * 1.2;
        events.push({ type: 'enemyFire', x: enemy.x, y: enemy.y });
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
      if (Math.abs(bullet.x - playerWorldX(state)) < 18 && Math.abs(bullet.y - state.player.y) < 18 && state.player.invulnerable <= 0) {
        const hitEvents = loseLife(state, 'shot');
        events.push(...hitEvents);
        if (hitEvents.length) {
          return events;
        }
      }
      if (bullet.life > 0 && bullet.x - state.scroll > -40 && bullet.x - state.scroll < W + 40) {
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
    state.scroll += SCROLL_SPEED * step;
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    state.fuel = Math.max(0, state.fuel - FUEL_DRAIN * step);
    state.fireCooldown = Math.max(0, state.fireCooldown - step);
    state.bombCooldown = Math.max(0, state.bombCooldown - step);
    state.spawnTimer = Math.max(0, state.spawnTimer - step);
    if (state.player.moveY) {
      state.player.y = clamp(state.player.y + state.player.moveY * PLAYER_SPEED * step, PLAYER_MIN_Y, PLAYER_MAX_Y);
    }
    const events = [];
    if (playerHitsRock(state)) {
      events.push(...loseLife(state, 'rock'));
      if (state.phase !== 'playing') {
        return events;
      }
    }
    if (state.fuel <= 0 && state.player.invulnerable <= 0) {
      events.push(...loseLife(state, 'fuel'));
      if (state.phase !== 'playing') {
        return events;
      }
      state.fuel = FUEL_MAX;
    }
    if (state.firing && state.fireCooldown <= 0) {
      events.push(...fireBullet(state));
    }
    if (state.bombing && state.bombCooldown <= 0) {
      events.push(...dropBomb(state));
    }
    events.push(...updateBullets(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateBombs(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateEnemies(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateEnemyBullets(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.scroll >= STAGE_LENGTH) {
      events.push(...stageClear(state));
      return events;
    }
    if (state.enemies.length < 2 + state.stage && state.spawnTimer <= 0) {
      spawnEnemy(state);
      state.spawnTimer = Math.max(0.8, 1.6 - state.stage * 0.15);
      events.push({ type: 'spawn' });
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      stage: state.stage,
      maxStage: state.maxStage,
      score: state.score,
      lives: state.lives,
      time: state.time,
      scroll: state.scroll,
      stageLength: STAGE_LENGTH,
      fuel: state.fuel,
      player: { ...state.player },
      obstacles: state.obstacles.map((rock) => ({ ...rock })),
      tanks: state.tanks.map((tank) => ({ ...tank })),
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      bullets: state.bullets.map((bullet) => ({ ...bullet })),
      enemyBullets: state.enemyBullets.map((bullet) => ({ ...bullet })),
      bombs: state.bombs.map((bomb) => ({ ...bomb })),
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.ScrambleCore = {
    W,
    H,
    HEADER_H,
    PLAYFIELD_TOP,
    PLAYFIELD_BOTTOM,
    PLAYER_SCREEN_X,
    PLAYER_MIN_Y,
    PLAYER_MAX_Y,
    STAGE_LENGTH,
    MAX_STAGE,
    START_LIVES,
    FUEL_MAX,
    ENEMY_SCORE,
    TANK_SCORE,
    WIN_BONUS,
    create,
    start,
    setMove,
    clearMove,
    setFiring,
    setBombing,
    update,
    counts
  };
})();
