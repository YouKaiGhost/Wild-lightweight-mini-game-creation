(function () {
  // Pooyan v0.1: ride the elevator, line up the bow, and keep the wolves off the cliff.
  const W = 720;
  const H = 640;
  const PLAYER_X = 190;
  const PLAYER_MIN_Y = 160;
  const PLAYER_MAX_Y = 560;
  const PLAYER_SPEED = 240;
  const ARROW_SPEED = 540;
  const ARROW_LIFE = 1.5;
  const ROCK_SPEED = 200;
  const MAX_WAVE = 3;
  const QUOTAS = [8, 10, 12];
  const START_LIVES = 3;
  const WOLF_SCORE = 100;
  const ROCK_SCORE = 20;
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

  function distance(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  function pushLog(state, key, values, kind) {
    state.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function spawnWolf(state) {
    const x = 380 + state.rng() * 250;
    state.wolfSerial += 1;
    state.wolves.push({
      id: `wolf-${state.wolfSerial}`,
      x,
      baseX: x,
      y: 620,
      vy: -(48 + state.wave * 8) - state.rng() * 12,
      sway: 16 + state.rng() * 20,
      phase: state.rng() * Math.PI * 2,
      throwTimer: 1.4 + state.rng() * 1.8
    });
  }

  function startWave(state, wave) {
    state.wave = wave;
    state.kills = 0;
    state.quota = QUOTAS[wave - 1];
    state.wolves = [];
    state.arrows = [];
    state.rocks = [];
    state.spawnTimer = 0.8;
    state.wolfSerial = 0;
    state.player.y = PLAYER_MAX_Y;
    state.player.invulnerable = 2.2;
    state.player.moveY = 0;
    spawnWolf(state);
    spawnWolf(state);
    pushLog(state, 'pooyan.waveStart', { wave }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      wave: 1,
      maxWave: MAX_WAVE,
      kills: 0,
      quota: QUOTAS[0],
      score: 0,
      lives: START_LIVES,
      time: 0,
      wolfSerial: 0,
      player: {
        y: PLAYER_MAX_Y,
        invulnerable: 0,
        moveY: 0
      },
      wolves: [],
      arrows: [],
      rocks: [],
      spawnTimer: 0,
      fireCooldown: 0,
      firing: false,
      log: []
    };
    spawnWolf(state);
    spawnWolf(state);
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.wave = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.fireCooldown = 0;
    state.log = [];
    pushLog(state, 'pooyan.intro', {}, 'system');
    startWave(state, 1);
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

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'pooyan.hit', { lives: state.lives }, 'bad');
    const events = [{
      type: 'hit',
      x: PLAYER_X,
      y: state.player.y,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'pooyan.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    state.player.y = PLAYER_MAX_Y;
    state.player.invulnerable = 2.2;
    state.rocks = [];
    return events;
  }

  function waveClear(state) {
    const bonus = 300 * state.wave;
    state.score += bonus;
    pushLog(state, 'pooyan.waveClear', { wave: state.wave, bonus }, 'good');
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
      pushLog(state, 'pooyan.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    startWave(state, state.wave + 1);
    events.push({ type: 'waveStart', wave: state.wave });
    return events;
  }

  function fireArrow(state) {
    state.arrows.push({
      x: PLAYER_X + 30,
      y: state.player.y,
      vx: ARROW_SPEED,
      life: ARROW_LIFE
    });
    state.fireCooldown = 0.22;
    return [{ type: 'fire', x: PLAYER_X, y: state.player.y }];
  }

  function updateArrows(state, step) {
    const events = [];
    const alive = [];
    for (const arrow of state.arrows) {
      if (state.phase !== 'playing') {
        break;
      }
      arrow.x += arrow.vx * step;
      arrow.life -= step;
      if (arrow.life <= 0 || arrow.x > W + 20) {
        continue;
      }
      let hit = false;
      for (const rock of state.rocks.slice()) {
        if (distance(rock.x, rock.y, arrow.x, arrow.y) < 12) {
          state.rocks = state.rocks.filter((entry) => entry !== rock);
          state.score += ROCK_SCORE;
          events.push({ type: 'rockCancel', x: arrow.x, y: arrow.y, points: ROCK_SCORE });
          hit = true;
          break;
        }
      }
      if (hit) {
        continue;
      }
      for (const wolf of state.wolves.slice()) {
        if (distance(wolf.x, wolf.y, arrow.x, arrow.y) < 26) {
          state.wolves = state.wolves.filter((entry) => entry !== wolf);
          state.score += WOLF_SCORE;
          state.kills += 1;
          events.push({ type: 'wolfKill', x: wolf.x, y: wolf.y, points: WOLF_SCORE, kills: state.kills });
          hit = true;
          if (state.kills >= state.quota) {
            events.push(...waveClear(state));
            return events;
          }
          break;
        }
      }
      if (!hit) {
        alive.push(arrow);
      }
    }
    state.arrows = alive;
    return events;
  }

  function updateWolves(state, step) {
    const events = [];
    const alive = [];
    for (const wolf of state.wolves) {
      if (state.phase !== 'playing') {
        break;
      }
      wolf.y += wolf.vy * step;
      wolf.x = wolf.baseX + Math.sin(state.time * 1.4 + wolf.phase) * wolf.sway;
      wolf.throwTimer -= step;
      if (wolf.throwTimer <= 0 && wolf.y > 150 && wolf.y < 490) {
        const dx = PLAYER_X - wolf.x;
        const dy = state.player.y - wolf.y;
        const length = Math.hypot(dx, dy) || 1;
        state.rocks.push({
          x: wolf.x,
          y: wolf.y,
          vx: (dx / length) * ROCK_SPEED,
          vy: (dy / length) * ROCK_SPEED,
          life: 4
        });
        wolf.throwTimer = 2.8 + state.rng() * 1.8;
        events.push({ type: 'rockThrow', x: wolf.x, y: wolf.y });
      }
      if (wolf.y < 120) {
        events.push({ type: 'wolfEscape', x: wolf.x, y: wolf.y });
        const lifeEvents = loseLife(state, 'wolf');
        events.push(...lifeEvents);
        if (state.phase !== 'playing') {
          return events;
        }
        continue;
      }
      alive.push(wolf);
    }
    state.wolves = alive;
    return events;
  }

  function updateRocks(state, step) {
    const events = [];
    const alive = [];
    for (const rock of state.rocks) {
      if (state.phase !== 'playing') {
        break;
      }
      rock.x += rock.vx * step;
      rock.y += rock.vy * step;
      rock.life -= step;
      if (distance(rock.x, rock.y, PLAYER_X, state.player.y) < 20 && state.player.invulnerable <= 0) {
        const lifeEvents = loseLife(state, 'rock');
        events.push(...lifeEvents);
        if (lifeEvents.length) {
          return events;
        }
      }
      if (rock.life > 0 && rock.x > -30 && rock.x < W + 30 && rock.y > -30 && rock.y < H + 30) {
        alive.push(rock);
      }
    }
    state.rocks = alive;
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
    if (state.player.moveY) {
      state.player.y = clamp(state.player.y + state.player.moveY * PLAYER_SPEED * step, PLAYER_MIN_Y, PLAYER_MAX_Y);
    }
    if (state.firing && state.fireCooldown <= 0) {
      events.push(...fireArrow(state));
    }
    events.push(...updateArrows(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateWolves(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateRocks(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    const maxWolves = 3 + state.wave;
    if (state.kills + state.wolves.length < state.quota && state.wolves.length < maxWolves && state.spawnTimer <= 0) {
      spawnWolf(state);
      state.spawnTimer = Math.max(0.65, 1.35 - state.wave * 0.12);
      events.push({ type: 'spawn' });
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      wave: state.wave,
      maxWave: state.maxWave,
      kills: state.kills,
      quota: state.quota,
      score: state.score,
      lives: state.lives,
      time: state.time,
      player: { ...state.player },
      wolves: state.wolves.map((wolf) => ({ ...wolf })),
      arrows: state.arrows.map((arrow) => ({ ...arrow })),
      rocks: state.rocks.map((rock) => ({ ...rock })),
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.PooyanCore = {
    W,
    H,
    PLAYER_X,
    PLAYER_MIN_Y,
    PLAYER_MAX_Y,
    MAX_WAVE,
    QUOTAS,
    START_LIVES,
    WOLF_SCORE,
    ROCK_SCORE,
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
