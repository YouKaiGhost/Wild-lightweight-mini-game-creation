(function () {
  // Spacewar! v0.1: two ships, one gravity well, inertia, torpedoes, and a duel.
  const STAR_X = 0.5;
  const STAR_Y = 0.5;
  const STAR_RADIUS = 0.045;
  const SHIP_RADIUS = 0.018;
  const TORPEDO_RADIUS = 0.008;
  const GRAVITY = 0.006;
  const TURN_RATE = 3.2;
  const THRUST = 0.22;
  const MAX_SPEED = 0.5;
  const TORPEDO_SPEED = 0.62;
  const TORPEDO_LIFE = 2.2;
  const PLAYER_COOLDOWN = 0.45;
  const PLAYER_LIVES = 3;
  const RESPAWN_TIME = 1.25;
  const INVULN_TIME = 1.5;
  const AI_THRUST = 0.2;
  const CONTROLS = ['left', 'right', 'thrust', 'fire'];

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
    return { left: false, right: false, thrust: false, fire: false };
  }

  function wrap(value) {
    return ((value % 1) + 1) % 1;
  }

  function wrapDelta(value, origin) {
    let delta = value - origin;
    delta -= Math.round(delta);
    return delta;
  }

  function angleDiff(target, current) {
    let diff = target - current;
    while (diff > Math.PI) {
      diff -= Math.PI * 2;
    }
    while (diff < -Math.PI) {
      diff += Math.PI * 2;
    }
    return diff;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function spawnChoices() {
    return [
      { x: 0.22, y: 0.5, vx: 0, vy: 0.14, angle: Math.PI / 2 },
      { x: 0.78, y: 0.5, vx: 0, vy: -0.14, angle: -Math.PI / 2 },
      { x: 0.5, y: 0.22, vx: -0.14, vy: 0, angle: Math.PI },
      { x: 0.5, y: 0.78, vx: 0.14, vy: 0, angle: 0 }
    ];
  }

  function playerSpawn() {
    return { ...spawnChoices()[0] };
  }

  function aiSpawn() {
    return { ...spawnChoices()[1] };
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const leadRng = makeRng(actualSeed ^ 0x9E3779B9);
    const player = {
      ...playerSpawn(),
      cooldown: 0,
      invulnUntil: 0,
      alive: true,
      respawnAt: 0,
      thrusting: false
    };
    const ai = {
      ...aiSpawn(),
      cooldown: 0,
      invulnUntil: 0,
      alive: true,
      respawnAt: 0,
      thrusting: false,
      lead: 0.1 + leadRng() * 0.18
    };
    return {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      time: 0,
      score: 0,
      lives: PLAYER_LIVES,
      level: 1,
      player,
      ai,
      torpedoes: [],
      controls: emptyControls(),
      nextId: 1,
      lossReason: ''
    };
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.time = 0;
    state.score = 0;
    state.lives = PLAYER_LIVES;
    state.level = 1;
    const player = playerSpawn();
    const ai = aiSpawn();
    Object.assign(state.player, player, {
      cooldown: 0,
      invulnUntil: 1,
      alive: true,
      respawnAt: 0,
      thrusting: false
    });
    Object.assign(state.ai, ai, {
      cooldown: 0,
      invulnUntil: 0,
      alive: true,
      respawnAt: 0,
      thrusting: false,
      lead: 0.1 + state.rng() * 0.18
    });
    state.torpedoes = [];
    state.controls = emptyControls();
    state.nextId = 1;
    state.lossReason = '';
    return [{ type: 'start' }];
  }

  function setControl(state, control, active) {
    if (!CONTROLS.includes(control)) {
      return false;
    }
    if (active && (state.phase !== 'playing' || !state.player.alive)) {
      return false;
    }
    state.controls[control] = Boolean(active);
    return true;
  }

  function farthestSpawn(state, other) {
    const choices = spawnChoices();
    if (!other || !other.alive) {
      return choices[0];
    }
    let best = choices[0];
    let bestDistance = -1;
    choices.forEach((choice) => {
      const dx = wrapDelta(choice.x, other.x);
      const dy = wrapDelta(choice.y, other.y);
      const distance = dx * dx + dy * dy;
      if (distance > bestDistance) {
        bestDistance = distance;
        best = choice;
      }
    });
    return best;
  }

  function respawnShip(state, ship, other) {
    const point = farthestSpawn(state, other);
    ship.x = point.x;
    ship.y = point.y;
    ship.vx = point.vx;
    ship.vy = point.vy;
    ship.angle = point.angle;
    ship.cooldown = state.time + 0.4;
    ship.invulnUntil = state.time + INVULN_TIME;
    ship.alive = true;
    ship.respawnAt = 0;
    ship.thrusting = false;
    if (ship === state.ai) {
      ship.lead = 0.08 + state.rng() * 0.2;
    }
  }

  function fireTorpedo(state, ship, owner) {
    if (!ship.alive || state.time < ship.cooldown) {
      return null;
    }
    const maxActive = owner === 'player' ? 6 : 3;
    const active = state.torpedoes.filter((torpedo) => torpedo.owner === owner).length;
    if (active >= maxActive) {
      return null;
    }
    const nose = SHIP_RADIUS + 0.012;
    const torpedo = {
      id: state.nextId,
      owner,
      x: wrap(ship.x + Math.cos(ship.angle) * nose),
      y: wrap(ship.y + Math.sin(ship.angle) * nose),
      vx: ship.vx + Math.cos(ship.angle) * TORPEDO_SPEED,
      vy: ship.vy + Math.sin(ship.angle) * TORPEDO_SPEED,
      life: TORPEDO_LIFE
    };
    state.nextId += 1;
    state.torpedoes.push(torpedo);
    ship.cooldown = state.time + (owner === 'player'
      ? PLAYER_COOLDOWN
      : aiCooldown(state.level) + state.rng() * 0.2);
    return torpedo;
  }

  function aiCooldown(level) {
    return Math.max(0.55, 1.05 - level * 0.05);
  }

  function updateAI(state, dt) {
    const ai = state.ai;
    if (!ai.alive) {
      ai.thrusting = false;
      return null;
    }
    const starDx = ai.x - STAR_X;
    const starDy = ai.y - STAR_Y;
    const starDistance = Math.hypot(starDx, starDy);
    let desired;
    const player = state.player;
    if (starDistance < 0.2) {
      desired = Math.atan2(starDy, starDx);
    } else if (player.alive) {
      const lead = ai.lead || 0.18;
      const targetX = wrap(player.x + player.vx * lead);
      const targetY = wrap(player.y + player.vy * lead);
      desired = Math.atan2(wrapDelta(targetY, ai.y), wrapDelta(targetX, ai.x));
    } else {
      desired = ai.angle + 0.8;
    }
    const diff = angleDiff(desired, ai.angle);
    const turn = Math.min(3.6, 1.8 + state.level * 0.12);
    ai.angle += clamp(diff, -turn * dt, turn * dt);

    const aligned = Math.abs(diff) < 0.55;
    const emergency = starDistance < 0.12;
    const thrusting = emergency || (aligned && starDistance > 0.14);
    ai.thrusting = thrusting;
    if (thrusting) {
      ai.vx += Math.cos(ai.angle) * AI_THRUST * dt;
      ai.vy += Math.sin(ai.angle) * AI_THRUST * dt;
    }

    if (player.alive) {
      const dx = wrapDelta(player.x, ai.x);
      const dy = wrapDelta(player.y, ai.y);
      const distance = Math.hypot(dx, dy);
      const aim = Math.atan2(dy, dx);
      const aimDiff = Math.abs(angleDiff(aim, ai.angle));
      if (distance < 0.95 && aimDiff < 0.16 && state.time >= ai.cooldown) {
        return fireTorpedo(state, ai, 'ai');
      }
    }
    return null;
  }

  function applyGravityShip(state, ship, dt) {
    if (!ship.alive) {
      return;
    }
    const dx = STAR_X - ship.x;
    const dy = STAR_Y - ship.y;
    const distanceSq = Math.max(0.0004, dx * dx + dy * dy);
    const distance = Math.sqrt(distanceSq);
    const accel = GRAVITY / distanceSq;
    ship.vx += (dx / distance) * accel * dt;
    ship.vy += (dy / distance) * accel * dt;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > MAX_SPEED) {
      ship.vx = (ship.vx / speed) * MAX_SPEED;
      ship.vy = (ship.vy / speed) * MAX_SPEED;
    }
  }

  function moveShip(ship, dt) {
    ship.x = wrap(ship.x + ship.vx * dt);
    ship.y = wrap(ship.y + ship.vy * dt);
  }

  function destroyShip(state, ship, owner, source, events) {
    if (!ship.alive) {
      return;
    }
    ship.alive = false;
    ship.respawnAt = state.time + RESPAWN_TIME;
    if (owner === 'ai') {
      state.score += 100;
      state.level += 1;
      events.push({
        type: 'kill',
        x: ship.x,
        y: ship.y,
        score: state.score,
        level: state.level,
        source
      });
    } else {
      state.lives -= 1;
      state.controls = emptyControls();
      events.push({
        type: 'death',
        x: ship.x,
        y: ship.y,
        lives: state.lives,
        source
      });
      if (state.lives <= 0) {
        state.phase = 'lost';
        state.lossReason = 'destroyed';
        events.push({ type: 'lost', score: state.score });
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

    if (!state.player.alive && state.player.respawnAt && state.time >= state.player.respawnAt && state.lives > 0) {
      respawnShip(state, state.player, state.ai);
      events.push({ type: 'respawn', ship: 'player' });
    }
    if (!state.ai.alive && state.ai.respawnAt && state.time >= state.ai.respawnAt) {
      respawnShip(state, state.ai, state.player);
      events.push({ type: 'respawn', ship: 'ai' });
    }

    const player = state.player;
    if (player.alive) {
      const steer = (state.controls.right ? 1 : 0) - (state.controls.left ? 1 : 0);
      player.angle += steer * TURN_RATE * step;
      if (state.controls.thrust) {
        player.vx += Math.cos(player.angle) * THRUST * step;
        player.vy += Math.sin(player.angle) * THRUST * step;
      }
      if (state.controls.fire && state.time >= player.cooldown) {
        const torpedo = fireTorpedo(state, player, 'player');
        if (torpedo) {
          events.push({ type: 'fire', owner: 'player' });
        }
      }
    }

    const aiShot = updateAI(state, step);
    if (aiShot) {
      events.push({ type: 'fire', owner: 'ai' });
    }

    applyGravityShip(state, state.player, step);
    applyGravityShip(state, state.ai, step);
    moveShip(state.player, step);
    moveShip(state.ai, step);

    state.torpedoes.forEach((torpedo) => {
      torpedo.x = wrap(torpedo.x + torpedo.vx * step);
      torpedo.y = wrap(torpedo.y + torpedo.vy * step);
      torpedo.life -= step;
    });

    const shipStarHit = (ship) => {
      if (!ship.alive) {
        return false;
      }
      const dx = ship.x - STAR_X;
      const dy = ship.y - STAR_Y;
      return Math.hypot(dx, dy) < STAR_RADIUS + SHIP_RADIUS;
    };
    let deathHappened = false;
    if (shipStarHit(state.player)) {
      destroyShip(state, state.player, 'player', 'star', events);
      deathHappened = true;
    }
    if (shipStarHit(state.ai)) {
      destroyShip(state, state.ai, 'ai', 'star', events);
      deathHappened = true;
    }
    for (let index = state.torpedoes.length - 1; index >= 0; index -= 1) {
      const torpedo = state.torpedoes[index];
      const dxStar = torpedo.x - STAR_X;
      const dyStar = torpedo.y - STAR_Y;
      if (torpedo.life <= 0 || Math.hypot(dxStar, dyStar) < STAR_RADIUS) {
        state.torpedoes.splice(index, 1);
        continue;
      }
      const target = torpedo.owner === 'player' ? state.ai : state.player;
      if (!target.alive || state.time < target.invulnUntil) {
        continue;
      }
      const dx = wrapDelta(torpedo.x, target.x);
      const dy = wrapDelta(torpedo.y, target.y);
      if (Math.hypot(dx, dy) < SHIP_RADIUS + TORPEDO_RADIUS) {
        state.torpedoes.splice(index, 1);
        destroyShip(state, target, torpedo.owner === 'player' ? 'ai' : 'player', 'torpedo', events);
        deathHappened = true;
        if (state.phase === 'lost') {
          break;
        }
      }
    }
    if (deathHappened) {
      state.torpedoes = [];
    } else {
      state.torpedoes = state.torpedoes.filter((torpedo) => torpedo.life > 0);
    }

    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      time: state.time,
      score: state.score,
      lives: state.lives,
      level: state.level,
      player: { ...state.player },
      ai: { ...state.ai },
      torpedoes: state.torpedoes.map((torpedo) => ({ ...torpedo })),
      controls: { ...state.controls },
      star: { x: STAR_X, y: STAR_Y, radius: STAR_RADIUS },
      lossReason: state.lossReason
    };
  }

  window.SpacewarCore = {
    STAR_X,
    STAR_Y,
    STAR_RADIUS,
    SHIP_RADIUS,
    TORPEDO_RADIUS,
    GRAVITY,
    TURN_RATE,
    THRUST,
    MAX_SPEED,
    TORPEDO_SPEED,
    TORPEDO_LIFE,
    PLAYER_COOLDOWN,
    PLAYER_LIVES,
    RESPAWN_TIME,
    INVULN_TIME,
    CONTROLS,
    create,
    start,
    setControl,
    update,
    wrap,
    wrapDelta,
    counts
  };
})();
