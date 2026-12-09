(function () {
  // Defender v0.1: a wrap-around shooter with a radar, abductors, and human rescues.
  const WORLD_WIDTH = 2400;
  const WORLD_HEIGHT = 560;
  const VIEW_WIDTH = 720;
  const GROUND_Y = 528;
  const MAX_WAVE = 5;
  const START_LIVES = 3;
  const START_BOMBS = 2;
  const MAX_BOMBS = 3;
  const HUMAN_COUNT = 4;
  const HUMAN_SPOTS = [300, 900, 1500, 2100];
  const PLAYER_SPEED = 250;
  const LASER_SPEED = 900;
  const LASER_LIFE = 1.4;
  const FIRE_INTERVAL = 0.16;
  const RESCUE_SCORE = 500;
  const MAX_LOG = 30;
  const ENEMY_SCORE = {
    lander: 150,
    mutant: 250,
    raider: 200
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

  function wrapX(value) {
    return ((value % WORLD_WIDTH) + WORLD_WIDTH) % WORLD_WIDTH;
  }

  function wrapDelta(value, origin) {
    const delta = value - origin;
    return ((delta + WORLD_WIDTH / 2) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH - WORLD_WIDTH / 2;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function distance(ax, ay, bx, by) {
    return Math.hypot(wrapDelta(ax, bx), ay - by);
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      wave: 1,
      maxWave: MAX_WAVE,
      score: 0,
      lives: START_LIVES,
      bombs: START_BOMBS,
      time: 0,
      waveDelay: 0,
      waveActive: false,
      humanEpoch: 0,
      nextEnemyId: 1,
      moveX: 0,
      moveY: 0,
      firing: false,
      player: {
        x: WORLD_WIDTH / 2,
        y: WORLD_HEIGHT / 2,
        dir: 1,
        invulnerable: 0,
        fireCooldown: 0
      },
      enemies: [],
      humans: [],
      lasers: [],
      bullets: [],
      log: []
    };
    spawnHumans(state);
    return state;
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

  function spawnHumans(state) {
    state.humanEpoch += 1;
    state.humans = HUMAN_SPOTS.slice(0, HUMAN_COUNT).map((spot, index) => ({
      id: `human-${state.wave}-${state.humanEpoch}-${index}`,
      x: wrapX(spot + (state.rng() - 0.5) * 120),
      y: GROUND_Y - 14,
      state: 'ground',
      carrierId: null,
      vy: 0
    }));
  }

  function groundedHumans(state) {
    return state.humans.filter((human) => human.state === 'ground');
  }

  function safeHumans(state) {
    return state.humans.filter((human) => human.state === 'ground' || human.state === 'rescued').length;
  }

  function humansLeft(state) {
    return state.humans.filter((human) => human.state !== 'lost').length;
  }

  function nextId(state, prefix) {
    const value = `${prefix}-${state.nextEnemyId}`;
    state.nextEnemyId += 1;
    return value;
  }

  function spawnLander(state, index) {
    const targets = groundedHumans(state);
    const target = targets.length
      ? targets[index % targets.length]
      : null;
    const baseX = target ? target.x : state.rng() * WORLD_WIDTH;
    state.enemies.push({
      id: nextId(state, 'lander'),
      type: 'lander',
      x: wrapX(baseX + (state.rng() - 0.5) * 180),
      y: 30 + state.rng() * 55,
      hp: 1,
      speed: 46 + state.wave * 4,
      targetId: target ? target.id : null,
      carrying: false,
      carriedId: null,
      phase: state.rng() * Math.PI * 2,
      fireTimer: 0
    });
  }

  function spawnRaider(state, index) {
    state.enemies.push({
      id: nextId(state, 'raider'),
      type: 'raider',
      x: state.rng() * WORLD_WIDTH,
      y: 120 + state.rng() * 230,
      hp: 1,
      speed: 70 + state.wave * 8,
      vx: state.rng() < 0.5 ? -1 : 1,
      fireTimer: 1 + state.rng() * 1.5,
      phase: state.rng() * Math.PI * 2
    });
  }

  function startWave(state, wave) {
    state.wave = wave;
    state.waveDelay = 0;
    state.waveActive = true;
    state.enemies = [];
    state.lasers = [];
    state.bullets = [];
    spawnHumans(state);
    const landers = 2 + wave;
    for (let index = 0; index < landers; index += 1) {
      spawnLander(state, index);
    }
    const raiders = Math.max(0, wave - 2);
    for (let index = 0; index < raiders; index += 1) {
      spawnRaider(state, index);
    }
    state.player.invulnerable = Math.max(state.player.invulnerable, 1.2);
    pushLog(state, 'defender.waveStart', {
      wave,
      landers,
      raiders
    }, 'system');
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.wave = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.bombs = START_BOMBS;
    state.time = 0;
    state.waveDelay = 0;
    state.waveActive = false;
    state.humanEpoch = 0;
    state.nextEnemyId = 1;
    state.moveX = 0;
    state.moveY = 0;
    state.firing = false;
    state.player.x = WORLD_WIDTH / 2;
    state.player.y = WORLD_HEIGHT / 2;
    state.player.dir = 1;
    state.player.invulnerable = 1.4;
    state.player.fireCooldown = 0;
    state.enemies = [];
    state.humans = [];
    state.lasers = [];
    state.bullets = [];
    state.log = [];
    pushLog(state, 'defender.intro', {}, 'system');
    startWave(state, 1);
    return state.log.slice();
  }

  function setMove(state, dx, dy) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.moveX = Math.sign(dx);
    state.moveY = Math.sign(dy);
    if (state.moveX) {
      state.player.dir = state.moveX;
    }
    return true;
  }

  function setFiring(state, firing) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.firing = Boolean(firing);
    return true;
  }

  function releaseHuman(state, enemy) {
    const human = state.humans.find((entry) => entry.id === enemy.carriedId);
    if (!human || human.state !== 'carried') {
      return [];
    }
    human.state = 'falling';
    human.x = enemy.x;
    human.y = enemy.y + 10;
    human.carrierId = null;
    human.vy = 80;
    pushLog(state, 'defender.release', {}, 'system');
    return [{
      type: 'release',
      x: human.x,
      y: human.y
    }];
  }

  function killEnemy(state, enemy, options) {
    const index = state.enemies.indexOf(enemy);
    if (index === -1) {
      return [];
    }
    const events = [];
    const points = options && options.noScore ? 0 : (ENEMY_SCORE[enemy.type] || 0);
    state.score += points;
    if (enemy.carrying) {
      events.push(...releaseHuman(state, enemy));
    }
    state.enemies.splice(index, 1);
    events.push({
      type: 'kill',
      kind: enemy.type,
      x: enemy.x,
      y: enemy.y,
      points
    });
    return events;
  }

  function rescueHuman(state, human) {
    human.state = 'rescued';
    state.score += RESCUE_SCORE;
    pushLog(state, 'defender.rescue', {
      points: RESCUE_SCORE
    }, 'good');
    return [{
      type: 'rescue',
      x: human.x,
      y: human.y,
      points: RESCUE_SCORE
    }];
  }

  function humanLost(state, human, reason) {
    if (human.state === 'lost') {
      return [];
    }
    human.state = 'lost';
    human.carrierId = null;
    pushLog(state, reason === 'escape' ? 'defender.abduct' : 'defender.humanLost', {}, 'bad');
    return [{
      type: reason === 'escape' ? 'abduct' : 'humanLost',
      x: human.x,
      y: human.y
    }];
  }

  function hitPlayer(state) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    state.player.invulnerable = 2.2;
    state.player.fireCooldown = 0.2;
    state.bullets = [];
    pushLog(state, 'defender.playerHit', {
      lives: state.lives
    }, 'bad');
    const events = [{
      type: 'playerHit',
      x: state.player.x,
      y: state.player.y,
      lives: state.lives
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'defender.matchLost', {
        score: state.score
      }, 'bad');
      events.push({
        type: 'matchEnd',
        won: false,
        score: state.score
      });
    }
    return events;
  }

  function planetLost(state) {
    if (state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'defender.planetLost', {
      lives: state.lives
    }, 'bad');
    const events = [{
      type: 'planetLost',
      x: state.player.x,
      y: state.player.y,
      lives: state.lives
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'defender.matchLost', {
        score: state.score
      }, 'bad');
      events.push({
        type: 'matchEnd',
        won: false,
        score: state.score
      });
      return events;
    }
    spawnHumans(state);
    state.player.invulnerable = Math.max(state.player.invulnerable, 1.8);
    state.bullets = [];
    return events;
  }

  function chooseTarget(state, lander) {
    const current = state.humans.find((human) => (
      human.id === lander.targetId && human.state === 'ground'
    ));
    if (current) {
      return current;
    }
    const targets = groundedHumans(state);
    if (!targets.length) {
      lander.targetId = null;
      return null;
    }
    let best = targets[0];
    let bestDistance = Infinity;
    targets.forEach((human) => {
      const value = Math.abs(wrapDelta(human.x, lander.x)) + Math.abs(human.y - lander.y);
      if (value < bestDistance) {
        best = human;
        bestDistance = value;
      }
    });
    lander.targetId = best.id;
    return best;
  }

  function updatePlayer(state, step) {
    const events = [];
    const player = state.player;
    player.invulnerable = Math.max(0, player.invulnerable - step);
    player.fireCooldown = Math.max(0, player.fireCooldown - step);
    let dx = state.moveX;
    let dy = state.moveY;
    if (dx && dy) {
      dx *= Math.SQRT1_2;
      dy *= Math.SQRT1_2;
    }
    if (dx || dy) {
      player.x = wrapX(player.x + dx * PLAYER_SPEED * step);
      player.y = clamp(player.y + dy * PLAYER_SPEED * step, 22, GROUND_Y - 18);
    }
    if (state.firing && player.fireCooldown <= 0) {
      player.fireCooldown = FIRE_INTERVAL;
      state.lasers.push({
        id: nextId(state, 'laser'),
        x: wrapX(player.x + player.dir * 18),
        y: player.y,
        vx: player.dir * LASER_SPEED,
        life: LASER_LIFE
      });
      events.push({
        type: 'shot',
        x: player.x + player.dir * 18,
        y: player.y,
        dir: player.dir
      });
    }
    return events;
  }

  function updateLasers(state, step) {
    const events = [];
    state.lasers.forEach((laser) => {
      laser.x = wrapX(laser.x + laser.vx * step);
      laser.life -= step;
      if (laser.life <= 0) {
        laser.dead = true;
      }
    });
    state.lasers = state.lasers.filter((laser) => !laser.dead);
    state.lasers.forEach((laser) => {
      if (laser.dead) {
        return;
      }
      for (let index = 0; index < state.enemies.length; index += 1) {
        const enemy = state.enemies[index];
        if (Math.abs(wrapDelta(enemy.x, laser.x)) < 18 && Math.abs(enemy.y - laser.y) < 20) {
          laser.dead = true;
          events.push(...killEnemy(state, enemy));
          break;
        }
      }
    });
    state.lasers = state.lasers.filter((laser) => !laser.dead);
    return events;
  }

  function updateHumans(state, step) {
    const events = [];
    state.humans.forEach((human) => {
      if (human.state === 'carried') {
        const carrier = state.enemies.find((enemy) => enemy.id === human.carrierId);
        if (carrier) {
          human.x = carrier.x;
          human.y = carrier.y + 10;
        } else {
          human.state = 'falling';
          human.carrierId = null;
          human.vy = 80;
        }
        return;
      }
      if (human.state !== 'falling') {
        return;
      }
      human.y += human.vy * step;
      human.vy += 40 * step;
      human.x = wrapX(human.x);
      if (distance(human.x, human.y, state.player.x, state.player.y) < 22) {
        events.push(...rescueHuman(state, human));
      } else if (human.y >= GROUND_Y - 8) {
        events.push(...humanLost(state, human, 'fall'));
      }
    });
    return events;
  }

  function updateLanders(state, step) {
    const events = [];
    const landers = state.enemies.filter((enemy) => enemy.type === 'lander').slice();
    landers.forEach((enemy) => {
      if (enemy.carrying) {
        enemy.y -= enemy.speed * 0.9 * step;
        enemy.x = wrapX(enemy.x + Math.sin(state.time * 2.4 + enemy.phase) * 12 * step);
        const human = state.humans.find((entry) => entry.id === enemy.carriedId);
        if (human && human.state === 'carried') {
          human.x = enemy.x;
          human.y = enemy.y + 10;
        }
        if (enemy.y < -22) {
          if (human && human.state === 'carried') {
            events.push(...humanLost(state, human, 'escape'));
          }
          enemy.type = 'mutant';
          enemy.carrying = false;
          enemy.carriedId = null;
          enemy.y = 20;
          enemy.speed = 125 + state.wave * 8;
          enemy.targetId = null;
          pushLog(state, 'defender.mutant', {}, 'bad');
          events.push({
            type: 'mutant',
            x: enemy.x,
            y: enemy.y
          });
        }
        return;
      }
      const target = chooseTarget(state, enemy);
      if (target) {
        const dx = wrapDelta(target.x, enemy.x);
        const dy = target.y - enemy.y;
        const length = Math.hypot(dx, dy) || 1;
        if (length < 17) {
          enemy.carrying = true;
          enemy.carriedId = target.id;
          target.state = 'carried';
          target.carrierId = enemy.id;
          pushLog(state, 'defender.grab', {}, 'bad');
          events.push({
            type: 'grab',
            x: target.x,
            y: target.y
          });
          return;
        }
        enemy.x = wrapX(enemy.x + (dx / length) * enemy.speed * step);
        enemy.y += (dy / length) * enemy.speed * step;
        return;
      }
      const dx = wrapDelta(state.player.x, enemy.x);
      const dy = state.player.y - enemy.y;
      const length = Math.hypot(dx, dy) || 1;
      if (length > 18) {
        enemy.x = wrapX(enemy.x + (dx / length) * enemy.speed * 0.55 * step);
        enemy.y += (dy / length) * enemy.speed * 0.55 * step;
      }
    });
    return events;
  }

  function updateEnemies(state, step) {
    const events = [];
    events.push(...updateLanders(state, step));
    const others = state.enemies.filter((enemy) => enemy.type !== 'lander').slice();
    others.forEach((enemy) => {
      if (enemy.type === 'mutant') {
        const dx = wrapDelta(state.player.x, enemy.x);
        const dy = state.player.y - enemy.y;
        const length = Math.hypot(dx, dy) || 1;
        if (length > 20) {
          enemy.x = wrapX(enemy.x + (dx / length) * enemy.speed * step);
          enemy.y += (dy / length) * enemy.speed * step;
        }
      } else if (enemy.type === 'raider') {
        enemy.x = wrapX(enemy.x + enemy.speed * enemy.vx * step);
        enemy.fireTimer -= step;
        if (enemy.fireTimer <= 0 && Math.abs(wrapDelta(state.player.x, enemy.x)) < 620) {
          const dx = wrapDelta(state.player.x, enemy.x);
          const dy = state.player.y - enemy.y;
          const length = Math.hypot(dx, dy) || 1;
          state.bullets.push({
            id: nextId(state, 'bullet'),
            x: enemy.x,
            y: enemy.y,
            vx: (dx / length) * 185,
            vy: (dy / length) * 185,
            life: 4
          });
          enemy.fireTimer = 1.7 + state.rng() * 1.1;
        }
      }
    });
    state.bullets.forEach((bullet) => {
      bullet.x = wrapX(bullet.x + bullet.vx * step);
      bullet.y += bullet.vy * step;
      bullet.life -= step;
      if (bullet.life <= 0 || bullet.y < -20 || bullet.y > GROUND_Y + 20) {
        bullet.dead = true;
      }
    });
    state.bullets = state.bullets.filter((bullet) => !bullet.dead);
    return events;
  }

  function resolveCollisions(state) {
    const events = [];
    if (state.player.invulnerable > 0) {
      return events;
    }
    const enemies = state.enemies.slice();
    enemies.forEach((enemy) => {
      if (distance(enemy.x, enemy.y, state.player.x, state.player.y) < 20) {
        events.push(...killEnemy(state, enemy, { noScore: true }));
        events.push(...hitPlayer(state));
      }
    });
    state.bullets.forEach((bullet) => {
      if (bullet.dead) {
        return;
      }
      if (distance(bullet.x, bullet.y, state.player.x, state.player.y) < 14) {
        bullet.dead = true;
        events.push(...hitPlayer(state));
      }
    });
    state.bullets = state.bullets.filter((bullet) => !bullet.dead);
    return events;
  }

  function allHumansLost(state) {
    return state.humans.length > 0 && state.humans.every((human) => human.state === 'lost');
  }

  function completeWave(state) {
    const bonus = 300 * state.wave + 100 * safeHumans(state);
    state.score += bonus;
    state.bombs = Math.min(MAX_BOMBS, state.bombs + 1);
    state.waveActive = false;
    state.waveDelay = 2.2;
    state.lasers = [];
    state.bullets = [];
    pushLog(state, 'defender.waveClear', {
      wave: state.wave,
      bonus
    }, 'good');
    return [{
      type: 'waveClear',
      wave: state.wave,
      bonus,
      humans: safeHumans(state)
    }];
  }

  function finishWaveDelay(state, step) {
    if (state.waveDelay <= 0) {
      return [];
    }
    state.waveDelay = Math.max(0, state.waveDelay - step);
    if (state.waveDelay > 0) {
      return [];
    }
    if (state.wave >= MAX_WAVE) {
      state.phase = 'won';
      const bonus = 1200 + state.lives * 300;
      state.score += bonus;
      pushLog(state, 'defender.matchWon', {
        score: state.score
      }, 'good');
      return [{
        type: 'matchEnd',
        won: true,
        score: state.score,
        bonus
      }];
    }
    startWave(state, state.wave + 1);
    return [{
      type: 'waveStart',
      wave: state.wave
    }];
  }

  function smartBomb(state) {
    if (state.phase !== 'playing') {
      return { ok: false, count: 0, events: [] };
    }
    if (state.bombs <= 0) {
      pushLog(state, 'defender.noBombs', {}, 'error');
      return { ok: false, count: 0, events: [] };
    }
    const visible = state.enemies.filter((enemy) => (
      Math.abs(wrapDelta(enemy.x, state.player.x)) <= VIEW_WIDTH / 2 + 24
    ));
    if (!visible.length) {
      pushLog(state, 'defender.noTargets', {}, 'error');
      return { ok: false, count: 0, events: [] };
    }
    state.bombs -= 1;
    const events = [];
    visible.slice().forEach((enemy) => {
      events.push(...killEnemy(state, enemy));
    });
    state.bullets = [];
    state.score += 100;
    pushLog(state, 'defender.smartBombLog', {
      count: visible.length,
      points: 100
    }, 'good');
    events.push({
      type: 'smartBomb',
      x: state.player.x,
      y: state.player.y,
      count: visible.length,
      points: 100
    });
    return {
      ok: true,
      count: visible.length,
      events
    };
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    state.time += step;
    const events = [];
    events.push(...updatePlayer(state, step));
    if (state.waveDelay > 0) {
      events.push(...updateHumans(state, step));
      events.push(...finishWaveDelay(state, step));
      return events;
    }
    if (state.waveActive) {
      events.push(...updateEnemies(state, step));
      events.push(...updateLasers(state, step));
      events.push(...updateHumans(state, step));
      events.push(...resolveCollisions(state));
    }
    if (state.phase !== 'playing') {
      return events;
    }
    if (allHumansLost(state)) {
      events.push(...planetLost(state));
    }
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.waveActive && state.enemies.length === 0) {
      events.push(...completeWave(state));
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
      bombs: state.bombs,
      time: state.time,
      waveDelay: state.waveDelay,
      waveActive: state.waveActive,
      player: { ...state.player },
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      humans: state.humans.map((human) => ({ ...human })),
      lasers: state.lasers.map((laser) => ({ ...laser })),
      bullets: state.bullets.map((bullet) => ({ ...bullet })),
      humansLeft: humansLeft(state),
      safeHumans: safeHumans(state),
      enemiesLeft: state.enemies.length,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.DefenderCore = {
    WORLD_WIDTH,
    WORLD_HEIGHT,
    VIEW_WIDTH,
    GROUND_Y,
    MAX_WAVE,
    START_LIVES,
    START_BOMBS,
    MAX_BOMBS,
    HUMAN_COUNT,
    PLAYER_SPEED,
    LASER_SPEED,
    FIRE_INTERVAL,
    RESCUE_SCORE,
    ENEMY_SCORE,
    create,
    start,
    setMove,
    setFiring,
    smartBomb,
    update,
    counts,
    wrapX,
    wrapDelta
  };
})();
