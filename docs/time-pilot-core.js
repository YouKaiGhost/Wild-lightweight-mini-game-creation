(function () {
  // Time Pilot v0.1: a wrapped sky, five eras of enemies, and parachute rescues.
  const WORLD_W = 1200;
  const WORLD_H = 900;
  const PLAYER_SPEED = 235;
  const PLAYER_RADIUS = 14;
  const FIRE_COOLDOWN = 0.18;
  const SHOT_SPEED = 620;
  const SHOT_LIFE = 1.05;
  const ENEMY_BULLET_SPEED = 185;
  const MAX_ERA = 5;
  const KILL_QUOTA = 8;
  const START_LIVES = 3;
  const ENEMY_SCORE = 100;
  const RESCUE_SCORE = 250;
  const WIN_BONUS = 1500;
  const MAX_LOG = 30;
  const ERA_COLORS = ['#ffd166', '#ff9f43', '#8ce99a', '#7fe7ff', '#d8a7ff'];

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function wrap(value, max) {
    return ((value % max) + max) % max;
  }

  function wrapDelta(a, b, max) {
    let delta = a - b;
    if (delta > max / 2) {
      delta -= max;
    } else if (delta < -max / 2) {
      delta += max;
    }
    return delta;
  }

  function pushLog(state, key, values, kind) {
    state.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function eraSpeed(era) {
    return 75 + era * 22;
  }

  function spawnAngleToPlayer(state, x, y) {
    const dx = wrapDelta(state.player.x, x, WORLD_W);
    const dy = wrapDelta(state.player.y, y, WORLD_H);
    return Math.atan2(dy, dx);
  }

  function spawnEnemy(state) {
    const angle = state.rng() * Math.PI * 2;
    const distance = 540 + state.rng() * 70;
    const x = wrap(state.player.x + Math.cos(angle) * distance, WORLD_W);
    const y = wrap(state.player.y + Math.sin(angle) * distance, WORLD_H);
    const target = spawnAngleToPlayer(state, x, y);
    const spread = state.era === 1 ? 0.55 : 0.35;
    return {
      id: `enemy-${state.enemySerial}`,
      x,
      y,
      angle: target + (state.rng() * 2 - 1) * spread,
      speed: eraSpeed(state.era) + state.rng() * 20,
      turn: state.era >= 4 ? 1.1 : state.era === 3 ? 0.5 : 0,
      weave: state.era === 2 ? 1.1 : state.era === 5 ? 0.6 : 0,
      phase: state.rng() * Math.PI * 2,
      fireTimer: 1.2 + state.rng() * 1.8
    };
  }

  function resetPlayer(state) {
    state.player.x = WORLD_W / 2;
    state.player.y = WORLD_H / 2;
    state.player.dirX = 0;
    state.player.dirY = -1;
    state.player.invulnerable = 2.2;
    state.moveX = 0;
    state.moveY = 0;
  }

  function startEra(state, era) {
    state.era = era;
    state.kills = 0;
    state.enemies = [];
    state.enemyBullets = [];
    state.shots = [];
    state.parachute = null;
    state.spawnTimer = 1;
    state.enemySerial = 0;
    state.parachuteAfter = 3;
    state.player.invulnerable = Math.max(state.player.invulnerable, 1.6);
    const maxEnemies = 2 + era;
    for (let index = 0; index < maxEnemies; index += 1) {
      state.enemySerial += 1;
      state.enemies.push(spawnEnemy(state));
    }
    pushLog(state, 'timepilot.eraStart', { era }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      era: 1,
      maxEra: MAX_ERA,
      quota: KILL_QUOTA,
      kills: 0,
      score: 0,
      lives: START_LIVES,
      time: 0,
      enemySerial: 0,
      player: {
        x: WORLD_W / 2,
        y: WORLD_H / 2,
        dirX: 0,
        dirY: -1,
        invulnerable: 0
      },
      enemies: [],
      shots: [],
      enemyBullets: [],
      parachute: null,
      parachuteAfter: 3,
      spawnTimer: 0,
      fireCooldown: 0,
      moveX: 0,
      moveY: 0,
      firing: false,
      log: []
    };
    state.enemies = [spawnEnemy(state), spawnEnemy(state), spawnEnemy(state)];
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.era = 1;
    state.kills = 0;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.enemySerial = 0;
    state.fireCooldown = 0;
    state.log = [];
    pushLog(state, 'timepilot.intro', {}, 'system');
    startEra(state, 1);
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
    pushLog(state, 'timepilot.hit', { lives: state.lives }, 'bad');
    const events = [{
      type: 'hit',
      x: state.player.x,
      y: state.player.y,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'timepilot.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    state.enemies = [];
    state.enemyBullets = [];
    state.parachute = null;
    state.spawnTimer = 1.1;
    state.player.invulnerable = 2.4;
    state.moveX = 0;
    state.moveY = 0;
    return events;
  }

  function firePlayer(state) {
    const player = state.player;
    let dx = player.dirX;
    let dy = player.dirY;
    if (!dx && !dy) {
      dx = 0;
      dy = -1;
    }
    state.shots.push({
      x: wrap(player.x + dx * 18, WORLD_W),
      y: wrap(player.y + dy * 18, WORLD_H),
      vx: dx * SHOT_SPEED,
      vy: dy * SHOT_SPEED,
      life: SHOT_LIFE
    });
    state.fireCooldown = FIRE_COOLDOWN;
    return [{ type: 'fire', x: player.x, y: player.y, dir: { dx, dy } }];
  }

  function spawnParachute(state) {
    const angle = state.rng() * Math.PI * 2;
    const distance = 220 + state.rng() * 160;
    state.parachute = {
      x: wrap(state.player.x + Math.cos(angle) * distance, WORLD_W),
      y: wrap(state.player.y + Math.sin(angle) * distance, WORLD_H),
      vx: (state.rng() * 2 - 1) * 14,
      vy: 18 + state.rng() * 10,
      life: 14
    };
    return [{ type: 'parachuteSpawn', x: state.parachute.x, y: state.parachute.y }];
  }

  function clearEra(state) {
    const bonus = 200 * state.era;
    state.score += bonus;
    pushLog(state, 'timepilot.eraClear', { era: state.era, bonus }, 'good');
    const events = [{
      type: 'eraClear',
      era: state.era,
      bonus,
      nextEra: state.era < MAX_ERA ? state.era + 1 : null
    }];
    if (state.era >= MAX_ERA) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'timepilot.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    startEra(state, state.era + 1);
    events.push({ type: 'eraStart', era: state.era });
    return events;
  }

  function updateShots(state, step) {
    const events = [];
    const alive = [];
    for (const shot of state.shots) {
      if (state.phase !== 'playing') {
        break;
      }
      shot.x = wrap(shot.x + shot.vx * step, WORLD_W);
      shot.y = wrap(shot.y + shot.vy * step, WORLD_H);
      shot.life -= step;
      if (shot.life <= 0) {
        continue;
      }
      let hit = false;
      for (let index = 0; index < state.enemyBullets.length; index += 1) {
        const bullet = state.enemyBullets[index];
        if (Math.hypot(wrapDelta(bullet.x, shot.x, WORLD_W), wrapDelta(bullet.y, shot.y, WORLD_H)) < 11) {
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
      for (const enemy of state.enemies.slice()) {
        if (Math.hypot(wrapDelta(enemy.x, shot.x, WORLD_W), wrapDelta(enemy.y, shot.y, WORLD_H)) < 24) {
          state.enemies = state.enemies.filter((entry) => entry !== enemy);
          state.score += ENEMY_SCORE;
          state.kills += 1;
          events.push({ type: 'enemyKill', x: enemy.x, y: enemy.y, points: ENEMY_SCORE, kills: state.kills });
          state.parachuteAfter -= 1;
          if (state.parachuteAfter <= 0 && !state.parachute) {
            state.parachuteAfter = 3;
            events.push(...spawnParachute(state));
          }
          hit = true;
          if (state.kills >= state.quota) {
            events.push(...clearEra(state));
            return events;
          }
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

  function turnToward(angle, target, amount) {
    let diff = target - angle;
    while (diff > Math.PI) {
      diff -= Math.PI * 2;
    }
    while (diff < -Math.PI) {
      diff += Math.PI * 2;
    }
    const change = Math.max(-amount, Math.min(amount, diff));
    return angle + change;
  }

  function updateEnemies(state, step) {
    const events = [];
    const player = state.player;
    for (const enemy of state.enemies) {
      if (state.phase !== 'playing') {
        break;
      }
      const target = spawnAngleToPlayer(state, enemy.x, enemy.y);
      if (enemy.turn > 0) {
        enemy.angle = turnToward(enemy.angle, target, enemy.turn * step);
      }
      if (enemy.weave > 0) {
        enemy.angle += Math.sin(state.time * 3 + enemy.phase) * enemy.weave * step;
      }
      enemy.x = wrap(enemy.x + Math.cos(enemy.angle) * enemy.speed * step, WORLD_W);
      enemy.y = wrap(enemy.y + Math.sin(enemy.angle) * enemy.speed * step, WORLD_H);
      const distance = Math.hypot(wrapDelta(enemy.x, player.x, WORLD_W), wrapDelta(enemy.y, player.y, WORLD_H));
      if (distance > 650) {
        const respawn = spawnEnemy(state);
        enemy.x = respawn.x;
        enemy.y = respawn.y;
        enemy.angle = respawn.angle;
        enemy.phase = respawn.phase;
      }
      if (distance < 30 && player.invulnerable <= 0) {
        events.push(...loseLife(state, 'enemy'));
        return events;
      }
      enemy.fireTimer -= step;
      if (enemy.fireTimer <= 0) {
        const aim = spawnAngleToPlayer(state, enemy.x, enemy.y);
        state.enemyBullets.push({
          x: enemy.x,
          y: enemy.y,
          vx: Math.cos(aim) * (ENEMY_BULLET_SPEED + state.era * 8),
          vy: Math.sin(aim) * (ENEMY_BULLET_SPEED + state.era * 8),
          life: 4
        });
        enemy.fireTimer = Math.max(1.1, 2.4 - state.era * 0.18) + state.rng() * 0.8;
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
      bullet.x = wrap(bullet.x + bullet.vx * step, WORLD_W);
      bullet.y = wrap(bullet.y + bullet.vy * step, WORLD_H);
      bullet.life -= step;
      const dx = wrapDelta(bullet.x, state.player.x, WORLD_W);
      const dy = wrapDelta(bullet.y, state.player.y, WORLD_H);
      if (Math.hypot(dx, dy) < PLAYER_RADIUS + 5 && state.player.invulnerable <= 0) {
        const lifeEvents = loseLife(state, 'shot');
        events.push(...lifeEvents);
        return events;
      }
      if (bullet.life > 0) {
        alive.push(bullet);
      }
    }
    state.enemyBullets = alive;
    return events;
  }

  function updateParachute(state, step) {
    const events = [];
    const parachute = state.parachute;
    if (!parachute) {
      return events;
    }
    parachute.x = wrap(parachute.x + parachute.vx * step, WORLD_W);
    parachute.y = wrap(parachute.y + parachute.vy * step, WORLD_H);
    parachute.life -= step;
    const dx = wrapDelta(parachute.x, state.player.x, WORLD_W);
    const dy = wrapDelta(parachute.y, state.player.y, WORLD_H);
    if (Math.hypot(dx, dy) < 28) {
      state.score += RESCUE_SCORE;
      pushLog(state, 'timepilot.rescue', { points: RESCUE_SCORE }, 'good');
      events.push({ type: 'rescue', x: parachute.x, y: parachute.y, points: RESCUE_SCORE });
      state.parachute = null;
      return events;
    }
    if (parachute.life <= 0) {
      state.parachute = null;
    }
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
      state.player.x = wrap(state.player.x + (state.moveX / length) * PLAYER_SPEED * step, WORLD_W);
      state.player.y = wrap(state.player.y + (state.moveY / length) * PLAYER_SPEED * step, WORLD_H);
    }
    if (state.firing && state.fireCooldown <= 0) {
      events.push(...firePlayer(state));
    }
    events.push(...updateShots(state, step));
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
    events.push(...updateParachute(state, step));
    const maxEnemies = 2 + state.era;
    if (state.enemies.length < maxEnemies && state.spawnTimer <= 0) {
      state.enemySerial += 1;
      state.enemies.push(spawnEnemy(state));
      state.spawnTimer = 0.9;
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      era: state.era,
      maxEra: state.maxEra,
      quota: state.quota,
      kills: state.kills,
      score: state.score,
      lives: state.lives,
      time: state.time,
      player: { ...state.player },
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      shots: state.shots.map((shot) => ({ ...shot })),
      enemyBullets: state.enemyBullets.map((bullet) => ({ ...bullet })),
      parachute: state.parachute ? { ...state.parachute } : null,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.TimePilotCore = {
    WORLD_W,
    WORLD_H,
    PLAYER_SPEED,
    PLAYER_RADIUS,
    MAX_ERA,
    KILL_QUOTA,
    START_LIVES,
    ENEMY_SCORE,
    RESCUE_SCORE,
    WIN_BONUS,
    ERA_COLORS,
    wrap,
    wrapDelta,
    create,
    start,
    setDirection,
    clearDirection,
    setFiring,
    update,
    counts
  };
})();
