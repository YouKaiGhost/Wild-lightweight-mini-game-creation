(function () {
  // Star Castle v0.1: slip shots through rotating shield rings and break the core.
  const CENTER = { x: 360, y: 352 };
  const MAX_RADIUS = 266;
  const MIN_RADIUS = 154;
  const SPAWN = { x: 360, y: 582 };
  const RING_RADII = [70, 104, 138];
  const SEGMENTS = 30;
  const CORE_RADIUS = 22;
  const PLAYER_RADIUS = 13;
  const CASTLE_COUNT = 3;
  const START_LIVES = 3;
  const PLAYER_SPEED = 200;
  const FIRE_COOLDOWN = 0.18;
  const PLAYER_BULLET_SPEED = 430;
  const CORE_BULLET_SPEED = 235;
  const CORE_HP = 3;
  const SEGMENT_SCORE = 10;
  const CORE_SCORE = 50;
  const WIN_BONUS = 1500;
  const MAX_LOG = 30;
  const GAPS = [[4, 18], [10, 24], [0, 15]];

  function pushLog(state, key, values, kind) {
    state.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function distToCenter(x, y) {
    return Math.hypot(x - CENTER.x, y - CENTER.y);
  }

  function normalizeAngle(angle) {
    const turn = Math.PI * 2;
    return ((angle % turn) + turn) % turn;
  }

  function segmentAngle(ring, index) {
    return ring.angle + (index + 0.5) * (Math.PI * 2 / SEGMENTS);
  }

  function segmentPosition(ring, index) {
    const angle = segmentAngle(ring, index);
    return {
      x: CENTER.x + Math.cos(angle) * ring.radius,
      y: CENTER.y + Math.sin(angle) * ring.radius,
      angle
    };
  }

  function makeRings(castle) {
    return RING_RADII.map((radius, index) => {
      const alive = new Array(SEGMENTS).fill(true);
      GAPS[index].forEach((gap) => {
        alive[(gap + castle * 3) % SEGMENTS] = false;
      });
      return {
        radius,
        angle: index * 0.7 + castle * 0.35,
        speed: (index % 2 === 0 ? 1 : -1) * (0.4 + castle * 0.14 + index * 0.04),
        alive
      };
    });
  }

  function resetPlayer(state, invulnerable) {
    state.player.x = SPAWN.x;
    state.player.y = SPAWN.y;
    state.player.dirX = 0;
    state.player.dirY = -1;
    state.player.invulnerable = invulnerable;
    state.moveX = 0;
    state.moveY = 0;
    state.fireCooldown = 0;
  }

  function startCastle(state, castle) {
    state.castle = castle;
    state.rings = makeRings(castle);
    state.coreHp = CORE_HP;
    state.coreFlash = 0;
    state.playerBullets = [];
    state.coreBullets = [];
    state.fireTimer = Math.max(0.8, 1.5 - castle * 0.18);
    resetPlayer(state, 2.2);
    pushLog(state, 'starcastle.castleStart', { castle }, 'system');
  }

  function create(seed) {
    const state = {
      seed: Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0),
      phase: 'ready',
      castle: 1,
      maxCastle: CASTLE_COUNT,
      score: 0,
      lives: START_LIVES,
      time: 0,
      coreHp: CORE_HP,
      coreFlash: 0,
      rings: makeRings(1),
      player: {
        x: SPAWN.x,
        y: SPAWN.y,
        dirX: 0,
        dirY: -1,
        invulnerable: 0
      },
      playerBullets: [],
      coreBullets: [],
      fireTimer: 1.3,
      fireCooldown: 0,
      moveX: 0,
      moveY: 0,
      firing: false,
      log: []
    };
    return state;
  }

  function start(state) {
    state.phase = 'playing';
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.coreHp = CORE_HP;
    state.coreFlash = 0;
    state.rings = makeRings(1);
    state.playerBullets = [];
    state.coreBullets = [];
    state.fireTimer = 1.3;
    state.fireCooldown = 0;
    state.log = [];
    pushLog(state, 'starcastle.intro', {}, 'system');
    startCastle(state, 1);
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

  function clampPlayer(state) {
    const player = state.player;
    let dx = player.x - CENTER.x;
    let dy = player.y - CENTER.y;
    let distance = Math.hypot(dx, dy);
    if (!distance) {
      dx = 0;
      dy = 1;
      distance = 1;
    }
    if (distance < MIN_RADIUS) {
      player.x = CENTER.x + (dx / distance) * MIN_RADIUS;
      player.y = CENTER.y + (dy / distance) * MIN_RADIUS;
    } else if (distance > MAX_RADIUS) {
      player.x = CENTER.x + (dx / distance) * MAX_RADIUS;
      player.y = CENTER.y + (dy / distance) * MAX_RADIUS;
    }
  }

  function movePlayer(state, step) {
    if (!state.moveX && !state.moveY) {
      return;
    }
    const length = Math.hypot(state.moveX, state.moveY);
    const dx = state.moveX / length;
    const dy = state.moveY / length;
    state.player.x += dx * PLAYER_SPEED * step;
    state.player.y += dy * PLAYER_SPEED * step;
    clampPlayer(state);
  }

  function firePlayer(state) {
    const player = state.player;
    let dx = player.dirX;
    let dy = player.dirY;
    if (!dx && !dy) {
      dx = 0;
      dy = -1;
    }
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
    state.playerBullets.push({
      x: player.x + dx * (PLAYER_RADIUS + 6),
      y: player.y + dy * (PLAYER_RADIUS + 6),
      vx: dx * PLAYER_BULLET_SPEED,
      vy: dy * PLAYER_BULLET_SPEED,
      life: 1.6
    });
    state.fireCooldown = FIRE_COOLDOWN;
    return [{
      type: 'fire',
      x: player.x,
      y: player.y,
      dir: { dx, dy }
    }];
  }

  function hitRing(state, bullet, prevDistance, distance) {
    for (let ringIndex = 0; ringIndex < state.rings.length; ringIndex += 1) {
      const ring = state.rings[ringIndex];
      if (prevDistance > ring.radius && distance <= ring.radius) {
        const angle = Math.atan2(bullet.y - CENTER.y, bullet.x - CENTER.x);
        const index = Math.floor(normalizeAngle(angle - ring.angle) / (Math.PI * 2 / SEGMENTS)) % SEGMENTS;
        if (ring.alive[index]) {
          ring.alive[index] = false;
          const point = segmentPosition(ring, index);
          state.score += SEGMENT_SCORE;
          return {
            ring: ringIndex,
            index,
            x: point.x,
            y: point.y,
            angle: point.angle,
            points: SEGMENT_SCORE
          };
        }
      }
    }
    return null;
  }

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'starcastle.hit', { lives: state.lives }, 'bad');
    const events = [{
      type: 'hit',
      x: state.player.x,
      y: state.player.y,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'starcastle.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    state.coreBullets = [];
    resetPlayer(state, 2.2);
    return events;
  }

  function clearCastle(state) {
    const bonus = 400 + state.castle * 200;
    state.score += bonus;
    pushLog(state, 'starcastle.castleClear', { castle: state.castle, bonus }, 'good');
    const events = [{
      type: 'castleClear',
      castle: state.castle,
      bonus,
      nextCastle: state.castle < CASTLE_COUNT ? state.castle + 1 : null
    }];
    if (state.castle >= CASTLE_COUNT) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'starcastle.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    startCastle(state, state.castle + 1);
    events.push({ type: 'castleStart', castle: state.castle });
    return events;
  }

  function updatePlayerBullets(state, step) {
    const events = [];
    const alive = [];
    for (const bullet of state.playerBullets) {
      if (state.phase !== 'playing') {
        break;
      }
      const prevDistance = distToCenter(bullet.x, bullet.y);
      bullet.x += bullet.vx * step;
      bullet.y += bullet.vy * step;
      bullet.life -= step;
      const distance = distToCenter(bullet.x, bullet.y);
      const ringHit = hitRing(state, bullet, prevDistance, distance);
      if (ringHit) {
        events.push({ type: 'segment', ...ringHit });
        continue;
      }
      if (distance <= CORE_RADIUS + 3) {
        state.coreHp -= 1;
        state.coreFlash = 0.3;
        state.score += CORE_SCORE;
        events.push({
          type: 'core',
          x: CENTER.x,
          y: CENTER.y,
          hp: state.coreHp,
          points: CORE_SCORE
        });
        if (state.coreHp <= 0) {
          events.push(...clearCastle(state));
          return events;
        }
        continue;
      }
      if (bullet.life > 0 && distance < MAX_RADIUS + 30) {
        alive.push(bullet);
      }
    }
    state.playerBullets = alive;
    return events;
  }

  function updateCoreBullets(state, step) {
    const events = [];
    const alive = [];
    for (const bullet of state.coreBullets) {
      if (state.phase !== 'playing') {
        break;
      }
      bullet.x += bullet.vx * step;
      bullet.y += bullet.vy * step;
      bullet.life -= step;
      const hit = Math.hypot(bullet.x - state.player.x, bullet.y - state.player.y) < PLAYER_RADIUS + 5;
      if (hit && state.player.invulnerable <= 0) {
        const lifeEvents = loseLife(state, 'core');
        events.push(...lifeEvents);
        if (lifeEvents.length) {
          return events;
        }
      }
      if (bullet.life > 0 && distToCenter(bullet.x, bullet.y) < MAX_RADIUS + 40) {
        alive.push(bullet);
      }
    }
    state.coreBullets = alive;
    return events;
  }

  function fireCore(state) {
    const player = state.player;
    let dx = player.x - CENTER.x;
    let dy = player.y - CENTER.y;
    const length = Math.hypot(dx, dy) || 1;
    dx /= length;
    dy /= length;
    state.coreBullets.push({
      x: CENTER.x + dx * (CORE_RADIUS + 4),
      y: CENTER.y + dy * (CORE_RADIUS + 4),
      vx: dx * CORE_BULLET_SPEED,
      vy: dy * CORE_BULLET_SPEED,
      life: 4
    });
    return [{
      type: 'coreFire',
      x: CENTER.x,
      y: CENTER.y,
      dir: { dx, dy }
    }];
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    state.time += step;
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    state.fireCooldown = Math.max(0, state.fireCooldown - step);
    state.coreFlash = Math.max(0, state.coreFlash - step);
    const events = [];
    movePlayer(state, step);
    state.rings.forEach((ring) => {
      ring.angle = normalizeAngle(ring.angle + ring.speed * step);
    });
    if (state.firing && state.fireCooldown <= 0) {
      events.push(...firePlayer(state));
    }
    events.push(...updatePlayerBullets(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateCoreBullets(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    state.fireTimer -= step;
    if (state.fireTimer <= 0) {
      events.push(...fireCore(state));
      state.fireTimer = Math.max(0.8, 1.6 - state.castle * 0.2);
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      castle: state.castle,
      maxCastle: state.maxCastle,
      score: state.score,
      lives: state.lives,
      time: state.time,
      coreHp: state.coreHp,
      player: { ...state.player },
      rings: state.rings.map((ring) => ({
        radius: ring.radius,
        angle: ring.angle,
        speed: ring.speed,
        alive: ring.alive.slice()
      })),
      playerBullets: state.playerBullets.map((bullet) => ({ ...bullet })),
      coreBullets: state.coreBullets.map((bullet) => ({ ...bullet })),
      segmentsLeft: state.rings.reduce((total, ring) => (
        total + ring.alive.filter(Boolean).length
      ), 0),
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.StarCastleCore = {
    CENTER,
    MAX_RADIUS,
    MIN_RADIUS,
    SPAWN,
    RING_RADII,
    SEGMENTS,
    CORE_RADIUS,
    PLAYER_RADIUS,
    CASTLE_COUNT,
    START_LIVES,
    PLAYER_SPEED,
    FIRE_COOLDOWN,
    CORE_HP,
    SEGMENT_SCORE,
    CORE_SCORE,
    create,
    start,
    setDirection,
    clearDirection,
    setFiring,
    update,
    counts
  };
})();
