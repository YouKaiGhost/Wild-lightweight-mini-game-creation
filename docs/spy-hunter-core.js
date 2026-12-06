(function () {
  // Spy Hunter v0.1: a vertical highway run with a car, traffic, guns, oil, and a weapons van.
  const LANES = 4;
  const LANE_CENTERS = [0.125, 0.375, 0.625, 0.875];
  const PLAYER_Y = 0.84;
  const PLAYER_W = 0.08;
  const PLAYER_H = 0.11;
  const ENEMY_W = 0.075;
  const ENEMY_H = 0.11;
  const BULLET_SPEED = 1.9;
  const PLAYER_MIN_SPEED = 0.45;
  const PLAYER_MAX_SPEED = 1.1;
  const BASE_SPEED = 0.7;
  const LIVES = 3;
  const OIL_START = 2;
  const OIL_MAX = 5;
  const TWIN_TIME = 12;
  const OIL_LIFE = 3;
  const INVULN_TIME = 2;
  const ENEMY_POINTS = { sedan: 100, sport: 150, truck: 250, van: 500 };
  const CONTROLS = ['left', 'right', 'up', 'down', 'fire'];

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function emptyControls() {
    return { left: false, right: false, up: false, down: false, fire: false };
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    return {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      time: 0,
      distance: 0,
      distanceScore: 0,
      score: 0,
      lives: LIVES,
      oil: OIL_START,
      twinUntil: 0,
      invulnUntil: 0,
      speed: BASE_SPEED,
      playerX: LANE_CENTERS[2],
      controls: emptyControls(),
      bullets: [],
      enemies: [],
      slicks: [],
      spawnTimer: 0.8,
      vanTimer: 10,
      nextId: 1,
      fireCooldown: 0,
      lossReason: ''
    };
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.time = 0;
    state.distance = 0;
    state.distanceScore = 0;
    state.score = 0;
    state.lives = LIVES;
    state.oil = OIL_START;
    state.twinUntil = 0;
    state.invulnUntil = 0;
    state.speed = BASE_SPEED;
    state.playerX = LANE_CENTERS[2];
    state.controls = emptyControls();
    state.bullets = [];
    state.enemies = [];
    state.slicks = [];
    state.spawnTimer = 0.8;
    state.vanTimer = 10;
    state.nextId = 1;
    state.fireCooldown = 0;
    state.lossReason = '';
    return [{ type: 'start' }];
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

  function levelFor(distance) {
    return 1 + Math.floor(distance / 700);
  }

  function useOil(state) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'phase', events: [] };
    }
    if (state.oil <= 0) {
      return { ok: false, error: 'empty', events: [] };
    }
    state.oil -= 1;
    state.slicks.push({
      x: state.playerX,
      y: PLAYER_Y - 0.14,
      life: OIL_LIFE
    });
    return {
      ok: true,
      events: [{ type: 'oil', oil: state.oil, x: state.playerX, y: PLAYER_Y - 0.14 }]
    };
  }

  function spawnEnemy(state, level) {
    const laneOrder = [0, 1, 2, 3];
    for (let index = laneOrder.length - 1; index > 0; index -= 1) {
      const other = Math.floor(state.rng() * (index + 1));
      const value = laneOrder[index];
      laneOrder[index] = laneOrder[other];
      laneOrder[other] = value;
    }
    let lane = -1;
    for (const candidate of laneOrder) {
      const busy = state.enemies.some((enemy) => (
        enemy.type !== 'van' && enemy.lane === candidate && enemy.y < 0.26
      ));
      if (!busy) {
        lane = candidate;
        break;
      }
    }
    if (lane < 0) {
      state.spawnTimer = 0.25;
      return null;
    }
    const x = LANE_CENTERS[lane];
    const roll = state.rng();
    const sportChance = Math.min(0.45, 0.12 + level * 0.02);
    let type = 'sedan';
    if (roll < sportChance) {
      type = 'sport';
    } else if (roll < sportChance + 0.14) {
      type = 'truck';
    }
    let speed = 0.2 + state.rng() * 0.14;
    if (type === 'sport') {
      speed = 0.3 + state.rng() * 0.1;
    } else if (type === 'truck') {
      speed = 0.16 + state.rng() * 0.1;
    }
    speed = Math.min(0.42, speed + Math.min(0.08, level * 0.006));
    const enemy = {
      id: state.nextId,
      type,
      lane,
      x,
      y: -0.08,
      baseX: x,
      speed,
      phase: state.rng() * Math.PI * 2,
      wobble: 0.04 + state.rng() * 0.04,
      points: ENEMY_POINTS[type]
    };
    state.nextId += 1;
    state.enemies.push(enemy);
    return enemy;
  }

  function spawnVan(state) {
    const lane = Math.floor(state.rng() * LANES);
    const x = LANE_CENTERS[lane];
    const van = {
      id: state.nextId,
      type: 'van',
      lane,
      x,
      y: -0.09,
      baseX: x,
      speed: 0.12,
      phase: 0,
      wobble: 0,
      points: ENEMY_POINTS.van
    };
    state.nextId += 1;
    state.enemies.push(van);
    return van;
  }

  function overlapsPlayer(enemy, playerX) {
    return Math.abs(playerX - enemy.x) < PLAYER_W / 2 + ENEMY_W / 2 &&
      Math.abs(PLAYER_Y - enemy.y) < PLAYER_H / 2 + ENEMY_H / 2;
  }

  function bulletHitsEnemy(bullet, enemy) {
    return Math.abs(bullet.x - enemy.x) < 0.05 &&
      Math.abs(bullet.y - enemy.y) < 0.075;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.25);
    const events = [];
    state.time += step;

    let targetSpeed = BASE_SPEED;
    if (state.controls.up) {
      targetSpeed = PLAYER_MAX_SPEED;
    } else if (state.controls.down) {
      targetSpeed = PLAYER_MIN_SPEED;
    }
    state.speed += (targetSpeed - state.speed) * Math.min(1, step * 3);
    state.speed = Math.max(PLAYER_MIN_SPEED, Math.min(PLAYER_MAX_SPEED, state.speed));

    const steer = (state.controls.right ? 1 : 0) - (state.controls.left ? 1 : 0);
    state.playerX = Math.max(0.08, Math.min(0.92, state.playerX + steer * 0.72 * step));

    state.distance += state.speed * step * 100;
    const distancePoints = Math.floor(state.distance / 10);
    if (distancePoints > state.distanceScore) {
      state.score += distancePoints - state.distanceScore;
      state.distanceScore = distancePoints;
    }
    const level = levelFor(state.distance);
    const twin = state.time < state.twinUntil;

    state.bullets.forEach((bullet) => {
      bullet.y -= BULLET_SPEED * step;
    });
    state.bullets = state.bullets.filter((bullet) => bullet.y > -0.1);

    state.slicks.forEach((slick) => {
      slick.life -= step;
    });
    state.slicks = state.slicks.filter((slick) => slick.life > 0);

    if (state.controls.fire && state.time >= (state.fireCooldown || 0)) {
      const spread = twin ? 0.03 : 0;
      const xs = twin ? [state.playerX - spread, state.playerX + spread] : [state.playerX];
      xs.forEach((x) => {
        state.bullets.push({ x, y: PLAYER_Y - 0.08 });
      });
      state.fireCooldown = state.time + (twin ? 0.14 : 0.2);
      events.push({ type: 'fire', twin });
    }

    state.enemies.forEach((enemy) => {
      enemy.y += (state.speed - enemy.speed) * step;
      if (enemy.type === 'sport') {
        enemy.x = Math.max(0.08, Math.min(0.92,
          enemy.baseX + Math.sin(state.time * 2.2 + enemy.phase) * enemy.wobble));
      }
    });

    for (let bulletIndex = state.bullets.length - 1; bulletIndex >= 0; bulletIndex -= 1) {
      const bullet = state.bullets[bulletIndex];
      for (let enemyIndex = state.enemies.length - 1; enemyIndex >= 0; enemyIndex -= 1) {
        const enemy = state.enemies[enemyIndex];
        if (enemy.type === 'van' || !bulletHitsEnemy(bullet, enemy)) {
          continue;
        }
        state.score += enemy.points;
        state.bullets.splice(bulletIndex, 1);
        state.enemies.splice(enemyIndex, 1);
        events.push({
          type: 'hit',
          enemyType: enemy.type,
          points: enemy.points,
          x: enemy.x,
          y: enemy.y
        });
        break;
      }
    }

    for (let enemyIndex = state.enemies.length - 1; enemyIndex >= 0; enemyIndex -= 1) {
      const enemy = state.enemies[enemyIndex];
      if (enemy.type === 'van') {
        if (overlapsPlayer(enemy, state.playerX)) {
          state.oil = Math.min(OIL_MAX, state.oil + 2);
          state.twinUntil = state.time + TWIN_TIME;
          state.score += ENEMY_POINTS.van;
          state.enemies.splice(enemyIndex, 1);
          events.push({
            type: 'pickup',
            points: ENEMY_POINTS.van,
            oil: state.oil,
            x: enemy.x,
            y: enemy.y
          });
        }
        continue;
      }
      if (state.time >= state.invulnUntil && overlapsPlayer(enemy, state.playerX)) {
        state.lives -= 1;
        state.invulnUntil = state.time + INVULN_TIME;
        state.speed = PLAYER_MIN_SPEED;
        state.enemies.splice(enemyIndex, 1);
        events.push({
          type: 'damage',
          lives: state.lives,
          x: enemy.x,
          y: enemy.y
        });
        if (state.lives <= 0) {
          state.phase = 'lost';
          state.lossReason = 'destroyed';
          events.push({ type: 'lost', reason: 'destroyed' });
          break;
        }
        continue;
      }
      for (let slickIndex = state.slicks.length - 1; slickIndex >= 0; slickIndex -= 1) {
        const slick = state.slicks[slickIndex];
        const inSlick = enemy.y > slick.y - 0.02 && enemy.y < slick.y + 0.12;
        if (inSlick && Math.abs(enemy.x - slick.x) < 0.09) {
          state.score += 50;
          state.enemies.splice(enemyIndex, 1);
          events.push({
            type: 'spin',
            points: 50,
            x: enemy.x,
            y: enemy.y
          });
          break;
        }
      }
    }

    state.enemies = state.enemies.filter((enemy) => enemy.y < 1.12);

    if (state.phase === 'playing') {
      state.spawnTimer -= step;
      if (state.spawnTimer <= 0) {
        spawnEnemy(state, level);
        if (state.spawnTimer <= 0) {
          state.spawnTimer = Math.max(0.45, 1.25 - level * 0.05) + state.rng() * 0.35;
        }
      }
      state.vanTimer -= step;
      if (state.vanTimer <= 0) {
        const van = spawnVan(state);
        state.vanTimer = 14 + state.rng() * 8;
        events.push({ type: 'van', x: van.x, y: van.y });
      }
    }

    return events;
  }

  function counts(state) {
    const twinRemaining = Math.max(0, state.twinUntil - state.time);
    return {
      phase: state.phase,
      time: state.time,
      distance: state.distance,
      level: levelFor(state.distance),
      score: state.score,
      lives: state.lives,
      livesMax: LIVES,
      oil: state.oil,
      oilMax: OIL_MAX,
      twinRemaining,
      speed: state.speed,
      mph: Math.round(state.speed * 100),
      playerX: state.playerX,
      bullets: state.bullets.map((bullet) => ({ ...bullet })),
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      slicks: state.slicks.map((slick) => ({ ...slick })),
      controls: { ...state.controls },
      lossReason: state.lossReason
    };
  }

  window.SpyHunterCore = {
    LANES,
    LANE_CENTERS,
    PLAYER_Y,
    PLAYER_W,
    PLAYER_H,
    ENEMY_W,
    ENEMY_H,
    PLAYER_MIN_SPEED,
    PLAYER_MAX_SPEED,
    BASE_SPEED,
    LIVES,
    OIL_START,
    OIL_MAX,
    TWIN_TIME,
    OIL_LIFE,
    INVULN_TIME,
    ENEMY_POINTS,
    CONTROLS,
    create,
    start,
    setControl,
    useOil,
    update,
    levelFor,
    counts
  };
})();
