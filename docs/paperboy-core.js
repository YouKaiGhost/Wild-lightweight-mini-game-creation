(function () {
  // Paperboy v0.1: a scrolling route, timed throws, and three days of deliveries.
  const MAX_DAYS = 3;
  const PLAYER_Y = 520;
  const PLAYER_MIN_X = 130;
  const PLAYER_MAX_X = 590;
  const PLAYER_SPEED = 260;
  const START_LIVES = 3;
  const THROW_COOLDOWN = 0.24;
  const THROW_RANGE = 95;
  const INVULNERABLE = 2;
  const MAX_LOG = 60;

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    return {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      day: 1,
      maxDays: MAX_DAYS,
      score: 0,
      lives: START_LIVES,
      deliveries: 0,
      time: 0,
      dayDistance: 0,
      routeLength: 2300,
      scrollSpeed: 140,
      player: {
        x: 360,
        y: PLAYER_Y,
        moveDir: 0,
        invulnerable: 0
      },
      throwCooldown: 0,
      houses: [],
      hazards: [],
      log: []
    };
  }

  function pushLog(state, key, values, kind) {
    state.log.push({
      key,
      values: values || {},
      kind: kind || 'narration'
    });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function screenY(state, at) {
    return PLAYER_Y + (state.dayDistance - at);
  }

  function visible(state, entity) {
    const y = screenY(state, entity.at);
    return y > -90 && y < 760;
  }

  function generateDay(state, day) {
    state.day = day;
    state.dayDistance = 0;
    state.routeLength = 2000 + day * 300;
    state.scrollSpeed = 128 + day * 12;
    state.player.x = 360;
    state.player.moveDir = 0;
    state.player.invulnerable = 1.4;
    state.throwCooldown = 0;
    state.houses = [];
    state.hazards = [];

    let at = 300;
    let side = day % 2 === 0 ? -1 : 1;
    let index = 0;
    while (at < state.routeLength - 120) {
      state.houses.push({
        id: `house-${day}-${index}`,
        side,
        at,
        subscriber: state.rng() < 0.64,
        delivered: false,
        broken: false
      });
      at += 145 + Math.floor(state.rng() * 55);
      side *= -1;
      index += 1;
    }

    const carCount = 2 + day;
    for (let carIndex = 0; carIndex < carCount; carIndex += 1) {
      state.hazards.push({
        id: `car-${day}-${carIndex}`,
        type: 'car',
        x: [280, 360, 440][Math.floor(state.rng() * 3)],
        at: 420 + Math.floor(state.rng() * (state.routeLength - 650)),
        hit: false
      });
    }
    const dogCount = 2 + day;
    for (let dogIndex = 0; dogIndex < dogCount; dogIndex += 1) {
      state.hazards.push({
        id: `dog-${day}-${dogIndex}`,
        type: 'dog',
        x: state.rng() < 0.5 ? 170 : 550,
        at: 460 + Math.floor(state.rng() * (state.routeLength - 700)),
        hit: false
      });
    }

    pushLog(state, 'paper.dayStart', {
      day,
      houses: state.houses.length
    }, 'system');
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.day = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.deliveries = 0;
    state.time = 0;
    state.log = [];
    pushLog(state, 'paper.intro', {}, 'system');
    generateDay(state, 1);
    return state.log.slice();
  }

  function setMove(state, direction) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.player.moveDir = Math.sign(direction);
    return true;
  }

  function throwPaper(state, side) {
    const direction = side < 0 ? -1 : 1;
    if (state.phase !== 'playing' || state.throwCooldown > 0) {
      return { ok: false, hit: false };
    }
    state.throwCooldown = THROW_COOLDOWN;
    const sideName = direction < 0 ? 'left' : 'right';
    const candidates = state.houses
      .filter((house) => house.side === direction && !house.delivered && !house.broken)
      .map((house) => ({ house, y: screenY(state, house.at) }))
      .filter(({ y }) => Math.abs(y - PLAYER_Y) <= THROW_RANGE)
      .sort((a, b) => Math.abs(a.y - PLAYER_Y) - Math.abs(b.y - PLAYER_Y));
    if (!candidates.length) {
      return { ok: true, hit: false, side: direction };
    }
    const house = candidates[0].house;
    if (house.subscriber) {
      house.delivered = true;
      state.deliveries += 1;
      state.score += 100;
      pushLog(state, 'paper.deliver', { points: 100 }, 'good');
      return { ok: true, hit: true, delivered: true, points: 100, house };
    }
    house.broken = true;
    const penalty = 50;
    state.score = Math.max(0, state.score - penalty);
    pushLog(state, 'paper.break', { points: penalty }, 'bad');
    return { ok: true, hit: true, delivered: false, points: -penalty, house };
  }

  function loseLife(state, hazard) {
    if (state.player.invulnerable > 0) {
      return;
    }
    state.lives -= 1;
    state.player.invulnerable = INVULNERABLE;
    pushLog(state, 'paper.hit', { hazard: `paper.hazard.${hazard.type}` }, 'bad');
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'paper.matchLost', { score: state.score }, 'bad');
    }
  }

  function completeDay(state) {
    const bonus = 300 * state.day;
    state.score += bonus;
    pushLog(state, 'paper.dayClear', { day: state.day, bonus }, 'good');
    if (state.day >= MAX_DAYS) {
      state.phase = 'won';
      state.score += 1000 + state.lives * 200;
      pushLog(state, 'paper.matchWon', { score: state.score }, 'good');
      return [{ type: 'matchEnd', won: true, score: state.score }];
    }
    generateDay(state, state.day + 1);
    return [
      { type: 'dayClear', day: state.day - 1, bonus },
      { type: 'dayStart', day: state.day }
    ];
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    state.time += step;
    state.throwCooldown = Math.max(0, state.throwCooldown - step);
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    state.player.x += state.player.moveDir * PLAYER_SPEED * step;
    state.player.x = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, state.player.x));
    state.dayDistance += state.scrollSpeed * step;

    state.hazards.forEach((hazard) => {
      if (hazard.hit || !visible(state, hazard)) {
        return;
      }
      const y = screenY(state, hazard.at);
      if (hazard.type === 'car') {
        if (Math.abs(y - PLAYER_Y) < 42 && Math.abs(hazard.x - state.player.x) < 26) {
          hazard.hit = true;
          loseLife(state, hazard);
        }
      } else if (Math.abs(y - PLAYER_Y) < 26 && Math.abs(hazard.x - state.player.x) < 22) {
        hazard.hit = true;
        loseLife(state, hazard);
      }
    });

    if (state.phase === 'lost') {
      return [{ type: 'matchEnd', won: false, score: state.score }];
    }
    if (state.dayDistance >= state.routeLength) {
      return completeDay(state);
    }
    return [];
  }

  function counts(state) {
    return {
      phase: state.phase,
      day: state.day,
      maxDays: state.maxDays,
      score: state.score,
      lives: state.lives,
      deliveries: state.deliveries,
      time: state.time,
      dayDistance: state.dayDistance,
      routeLength: state.routeLength,
      scrollSpeed: state.scrollSpeed,
      player: { ...state.player },
      throwCooldown: state.throwCooldown,
      houses: state.houses.map((house) => ({
        ...house,
        y: screenY(state, house.at)
      })),
      hazards: state.hazards.map((hazard) => ({
        ...hazard,
        y: screenY(state, hazard.at)
      })),
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.PaperboyCore = {
    MAX_DAYS,
    PLAYER_Y,
    PLAYER_MIN_X,
    PLAYER_MAX_X,
    PLAYER_SPEED,
    START_LIVES,
    THROW_COOLDOWN,
    THROW_RANGE,
    create,
    start,
    setMove,
    throwPaper,
    update,
    counts,
    screenY
  };
})();
