(function () {
  // Bosconian v0.1: guard a wrapped sector, read the radar, and break every space station.
  const WORLD_W = 1200;
  const WORLD_H = 900;
  const PLAYER_SPEED = 235;
  const PLAYER_RADIUS = 13;
  const FIRE_COOLDOWN = 0.18;
  const SHOT_SPEED = 620;
  const SHOT_LIFE = 1.1;
  const ENEMY_SHOT_SPEED = 190;
  const STATION_SHOT_SPEED = 155;
  const MAX_SECTOR = 3;
  const START_LIVES = 3;
  const STATIONS = 5;
  const STATION_HP = 3;
  const STATION_SCORE = 500;
  const ENEMY_SCORE = 100;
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

  function resetPlayer(state) {
    state.player.x = WORLD_W / 2;
    state.player.y = WORLD_H / 2;
    state.player.dirX = 0;
    state.player.dirY = -1;
    state.player.invulnerable = 2.2;
    state.moveX = 0;
    state.moveY = 0;
    state.fireCooldown = 0;
  }

  function makeStations(state, sector) {
    state.stations = [];
    for (let index = 0; index < STATIONS; index += 1) {
      const angle = (index / STATIONS) * Math.PI * 2 + sector * 0.25;
      const radius = 250 + sector * 26;
      state.stations.push({
        id: `station-${sector}-${index}`,
        x: wrap(WORLD_W / 2 + Math.cos(angle) * radius, WORLD_W),
        y: wrap(WORLD_H / 2 + Math.sin(angle) * radius, WORLD_H),
        hp: STATION_HP,
        maxHp: STATION_HP,
        fireTimer: 1.2 + state.rng() * 1.6
      });
    }
  }

  function spawnEnemy(state) {
    const angle = state.rng() * Math.PI * 2;
    const distance = 500 + state.rng() * 80;
    const x = wrap(state.player.x + Math.cos(angle) * distance, WORLD_W);
    const y = wrap(state.player.y + Math.sin(angle) * distance, WORLD_H);
    const aim = Math.atan2(
      wrapDelta(state.player.y, y, WORLD_H),
      wrapDelta(state.player.x, x, WORLD_W)
    );
    state.enemySerial += 1;
    state.enemies.push({
      id: `fighter-${state.enemySerial}`,
      x,
      y,
      angle: aim + (state.rng() * 2 - 1) * 0.2,
      speed: 95 + state.sector * 16,
      fireTimer: 1.2 + state.rng() * 1.4
    });
  }

  function startSector(state, sector) {
    state.sector = sector;
    state.stations = [];
    state.enemies = [];
    state.shots = [];
    state.enemyBullets = [];
    state.enemySerial = 0;
    state.spawnTimer = 1;
    resetPlayer(state);
    makeStations(state, sector);
    for (let index = 0; index < 2 + sector; index += 1) {
      spawnEnemy(state);
    }
    pushLog(state, 'bosconian.sectorStart', { sector }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      sector: 1,
      maxSector: MAX_SECTOR,
      score: 0,
      lives: START_LIVES,
      time: 0,
      player: {
        x: WORLD_W / 2,
        y: WORLD_H / 2,
        dirX: 0,
        dirY: -1,
        invulnerable: 0
      },
      stations: [],
      enemies: [],
      shots: [],
      enemyBullets: [],
      enemySerial: 0,
      spawnTimer: 0,
      fireCooldown: 0,
      moveX: 0,
      moveY: 0,
      firing: false,
      log: []
    };
    makeStations(state, 1);
    spawnEnemy(state);
    spawnEnemy(state);
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.sector = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.log = [];
    pushLog(state, 'bosconian.intro', {}, 'system');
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
    pushLog(state, 'bosconian.hit', { lives: state.lives }, 'bad');
    const events = [{
      type: 'hit',
      x: state.player.x,
      y: state.player.y,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'bosconian.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    state.enemyBullets = [];
    resetPlayer(state);
    return events;
  }

  function sectorClear(state) {
    const bonus = 500 * state.sector;
    state.score += bonus;
    pushLog(state, 'bosconian.sectorClear', { sector: state.sector, bonus }, 'good');
    const events = [{
      type: 'sectorClear',
      sector: state.sector,
      bonus,
      nextSector: state.sector < MAX_SECTOR ? state.sector + 1 : null
    }];
    if (state.sector >= MAX_SECTOR) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'bosconian.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    startSector(state, state.sector + 1);
    events.push({ type: 'sectorStart', sector: state.sector });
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
      x: wrap(state.player.x + dx * 18, WORLD_W),
      y: wrap(state.player.y + dy * 18, WORLD_H),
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
      shot.x = wrap(shot.x + shot.vx * step, WORLD_W);
      shot.y = wrap(shot.y + shot.vy * step, WORLD_H);
      shot.life -= step;
      if (shot.life <= 0) {
        continue;
      }
      let hit = false;
      for (const enemy of state.enemies.slice()) {
        if (Math.hypot(
          wrapDelta(enemy.x, shot.x, WORLD_W),
          wrapDelta(enemy.y, shot.y, WORLD_H)
        ) < 23) {
          state.enemies = state.enemies.filter((entry) => entry !== enemy);
          state.score += ENEMY_SCORE;
          events.push({ type: 'enemyKill', x: enemy.x, y: enemy.y, points: ENEMY_SCORE });
          hit = true;
          break;
        }
      }
      if (hit) {
        continue;
      }
      for (const station of state.stations) {
        if (Math.hypot(
          wrapDelta(station.x, shot.x, WORLD_W),
          wrapDelta(station.y, shot.y, WORLD_H)
        ) < 30) {
          station.hp -= 1;
          events.push({ type: 'stationHit', x: station.x, y: station.y, hp: station.hp });
          if (station.hp <= 0) {
            state.stations = state.stations.filter((entry) => entry !== station);
            state.score += STATION_SCORE;
            events.push({ type: 'stationKill', x: station.x, y: station.y, points: STATION_SCORE });
            if (state.stations.length === 0) {
              events.push(...sectorClear(state));
              return events;
            }
          }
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

  function updateEnemies(state, step) {
    const events = [];
    for (const enemy of state.enemies) {
      if (state.phase !== 'playing') {
        break;
      }
      const target = Math.atan2(
        wrapDelta(state.player.y, enemy.y, WORLD_H),
        wrapDelta(state.player.x, enemy.x, WORLD_W)
      );
      let diff = target - enemy.angle;
      while (diff > Math.PI) {
        diff -= Math.PI * 2;
      }
      while (diff < -Math.PI) {
        diff += Math.PI * 2;
      }
      enemy.angle += Math.max(-1.1 * step, Math.min(1.1 * step, diff));
      enemy.x = wrap(enemy.x + Math.cos(enemy.angle) * enemy.speed * step, WORLD_W);
      enemy.y = wrap(enemy.y + Math.sin(enemy.angle) * enemy.speed * step, WORLD_H);
      const distance = Math.hypot(
        wrapDelta(enemy.x, state.player.x, WORLD_W),
        wrapDelta(enemy.y, state.player.y, WORLD_H)
      );
      if (distance > 650) {
        const angle = state.rng() * Math.PI * 2;
        enemy.x = wrap(state.player.x + Math.cos(angle) * 520, WORLD_W);
        enemy.y = wrap(state.player.y + Math.sin(angle) * 520, WORLD_H);
      }
      if (distance < 28 && state.player.invulnerable <= 0) {
        events.push(...loseLife(state, 'fighter'));
        return events;
      }
      enemy.fireTimer -= step;
      if (enemy.fireTimer <= 0) {
        const aim = Math.atan2(
          wrapDelta(state.player.y, enemy.y, WORLD_H),
          wrapDelta(state.player.x, enemy.x, WORLD_W)
        );
        state.enemyBullets.push({
          x: enemy.x,
          y: enemy.y,
          vx: Math.cos(aim) * (ENEMY_SHOT_SPEED + state.sector * 8),
          vy: Math.sin(aim) * (ENEMY_SHOT_SPEED + state.sector * 8),
          life: 3.6
        });
        enemy.fireTimer = 1.8 + state.rng() * 1.1;
        events.push({ type: 'enemyFire', x: enemy.x, y: enemy.y });
      }
    }
    return events;
  }

  function updateStations(state, step) {
    const events = [];
    state.stations.forEach((station) => {
      if (state.phase !== 'playing') {
        return;
      }
      station.fireTimer -= step;
      if (station.fireTimer > 0) {
        return;
      }
      const distance = Math.hypot(
        wrapDelta(station.x, state.player.x, WORLD_W),
        wrapDelta(station.y, state.player.y, WORLD_H)
      );
      station.fireTimer = 2.4 + state.rng() * 1.2;
      if (distance > 430) {
        return;
      }
      const aim = Math.atan2(
        wrapDelta(state.player.y, station.y, WORLD_H),
        wrapDelta(state.player.x, station.x, WORLD_W)
      );
      state.enemyBullets.push({
        x: station.x,
        y: station.y,
        vx: Math.cos(aim) * STATION_SHOT_SPEED,
        vy: Math.sin(aim) * STATION_SHOT_SPEED,
        life: 4
      });
      events.push({ type: 'stationFire', x: station.x, y: station.y });
    });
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
      if (Math.hypot(
        wrapDelta(bullet.x, state.player.x, WORLD_W),
        wrapDelta(bullet.y, state.player.y, WORLD_H)
      ) < PLAYER_RADIUS + 5 && state.player.invulnerable <= 0) {
        const lifeEvents = loseLife(state, 'shot');
        events.push(...lifeEvents);
        if (lifeEvents.length) {
          return events;
        }
      }
      if (bullet.life > 0) {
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
    if (state.moveX || state.moveY) {
      const length = Math.hypot(state.moveX, state.moveY);
      state.player.x = wrap(state.player.x + (state.moveX / length) * PLAYER_SPEED * step, WORLD_W);
      state.player.y = wrap(state.player.y + (state.moveY / length) * PLAYER_SPEED * step, WORLD_H);
    }
    const events = [];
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
    events.push(...updateStations(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateEnemyBullets(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    const maxEnemies = 2 + state.sector;
    if (state.enemies.length < maxEnemies && state.spawnTimer <= 0) {
      spawnEnemy(state);
      state.spawnTimer = 1.4;
      events.push({ type: 'spawn' });
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      sector: state.sector,
      maxSector: state.maxSector,
      score: state.score,
      lives: state.lives,
      time: state.time,
      player: { ...state.player },
      stations: state.stations.map((station) => ({ ...station })),
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      shots: state.shots.map((shot) => ({ ...shot })),
      enemyBullets: state.enemyBullets.map((bullet) => ({ ...bullet })),
      radar: { x: 60, y: 556, width: 600, height: 48 },
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.BosconianCore = {
    WORLD_W,
    WORLD_H,
    PLAYER_RADIUS,
    MAX_SECTOR,
    START_LIVES,
    STATIONS,
    STATION_HP,
    STATION_SCORE,
    ENEMY_SCORE,
    WIN_BONUS,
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
