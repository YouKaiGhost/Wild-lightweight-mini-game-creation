(function () {
  // Joust v0.1: flap physics, one-way platforms, above/below collisions, and three waves. No DOM.
  const W = 800;
  const H = 600;
  const GROUND = 560;
  const RADIUS = 18;
  const ENEMY_RADIUS = 18;
  const GRAVITY = 520;
  const FLAP = -320;
  const ACCEL = 560;
  const MAX_VX = 320;
  const FLAP_COOLDOWN = 0.18;
  const WAVE_COUNTS = [2, 3, 4];
  const PLATFORMS = [
    { x: 95, y: 390, w: 180 },
    { x: 525, y: 330, w: 180 },
    { x: 310, y: 220, w: 180 }
  ];

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function spawnWave(state) {
    const count = WAVE_COUNTS[state.waveIndex];
    state.enemies = [];
    for (let index = 0; index < count; index += 1) {
      const x = count === 1 ? W / 2 : 90 + index * ((W - 180) / (count - 1));
      state.enemies.push({
        x,
        y: 70 + index * 34,
        vx: index % 2 === 0 ? 55 : -55,
        vy: 0,
        flapCooldown: 0.45 + index * 0.12,
        phase: state.rng() * Math.PI * 2
      });
    }
  }

  function resetPlayer(state) {
    state.player = {
      x: W / 2,
      y: GROUND - RADIUS,
      vx: 0,
      vy: 0,
      flapCooldown: 0,
      invuln: 1.4
    };
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      phase: 'playing',
      waveIndex: 0,
      score: 0,
      lives: 3,
      time: 0,
      player: null,
      enemies: [],
      rng: makeRng(actualSeed)
    };
    resetPlayer(state);
    spawnWave(state);
    return state;
  }

  function landPlayer(state, previousBottom) {
    const player = state.player;
    if (player.vy < 0) {
      return false;
    }
    const bottom = player.y + RADIUS;
    if (previousBottom <= GROUND && bottom >= GROUND) {
      player.y = GROUND - RADIUS;
      player.vy = 0;
      return true;
    }
    for (let index = 0; index < PLATFORMS.length; index += 1) {
      const platform = PLATFORMS[index];
      if (player.x + RADIUS > platform.x && player.x - RADIUS < platform.x + platform.w
        && previousBottom <= platform.y && bottom >= platform.y) {
        player.y = platform.y - RADIUS;
        player.vy = 0;
        return true;
      }
    }
    return false;
  }

  function updatePlayer(state, dt, input) {
    const player = state.player;
    player.invuln = Math.max(0, player.invuln - dt);
    player.flapCooldown = Math.max(0, player.flapCooldown - dt);

    const direction = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    player.vx += direction * ACCEL * dt;
    player.vx *= Math.pow(0.6, dt);
    player.vx = Math.max(-MAX_VX, Math.min(MAX_VX, player.vx));

    if (input.flap && player.flapCooldown <= 0) {
      player.vy = FLAP;
      player.flapCooldown = FLAP_COOLDOWN;
    }

    player.vy += GRAVITY * dt;
    player.vy = Math.min(520, player.vy);

    const previousBottom = player.y + RADIUS;
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    if (player.x < 24) {
      player.x = 24;
      if (player.vx < 0) {
        player.vx = 0;
      }
    } else if (player.x > W - 24) {
      player.x = W - 24;
      if (player.vx > 0) {
        player.vx = 0;
      }
    }
    if (player.y < 24) {
      player.y = 24;
      if (player.vy < 0) {
        player.vy = 0;
      }
    }
    landPlayer(state, previousBottom);
  }

  function updateEnemy(state, enemy, dt) {
    enemy.flapCooldown = Math.max(0, enemy.flapCooldown - dt);
    const direction = state.player.x > enemy.x ? 1 : -1;
    enemy.vx += direction * 380 * dt;
    enemy.vx *= Math.pow(0.6, dt);
    enemy.vx = Math.max(-250, Math.min(250, enemy.vx));

    if (enemy.y > state.player.y - 30 && enemy.flapCooldown <= 0) {
      enemy.vy = FLAP * 0.92;
      enemy.flapCooldown = 0.5 + state.rng() * 0.25;
    }
    enemy.vy += GRAVITY * 0.9 * dt;
    enemy.vy = Math.min(460, Math.max(-360, enemy.vy));

    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    if (enemy.x < 30) {
      enemy.x = 30;
      enemy.vx = Math.abs(enemy.vx) * 0.5;
    } else if (enemy.x > W - 30) {
      enemy.x = W - 30;
      enemy.vx = -Math.abs(enemy.vx) * 0.5;
    }
    if (enemy.y < 40) {
      enemy.y = 40;
      if (enemy.vy < 0) {
        enemy.vy = 0;
      }
    } else if (enemy.y > GROUND - 60) {
      enemy.y = GROUND - 60;
      if (enemy.vy > 0) {
        enemy.vy = 0;
      }
    }
  }

  function loseLife(state, events) {
    state.lives -= 1;
    events.push({ type: 'death', lives: state.lives });
    if (state.lives <= 0) {
      state.phase = 'over';
      events.push({ type: 'gameOver' });
      return;
    }
    resetPlayer(state);
    state.player.invuln = 2;
    events.push({ type: 'respawn', lives: state.lives });
  }

  function update(state, dt, input) {
    const events = [];
    if (state.phase !== 'playing') {
      return { events, phase: state.phase };
    }
    state.time += dt;
    updatePlayer(state, dt, input || {});

    state.enemies.forEach((enemy) => {
      updateEnemy(state, enemy, dt);
    });

    if (state.player.invuln <= 0) {
      let hit = false;
      for (let index = 0; index < state.enemies.length; index += 1) {
        const enemy = state.enemies[index];
        if (Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y) >= RADIUS + ENEMY_RADIUS) {
          continue;
        }
        if (state.player.y < enemy.y - 4) {
          state.enemies.splice(index, 1);
          state.score += 100;
          state.player.vy = Math.min(state.player.vy, -140);
          events.push({ type: 'enemyDown', score: state.score });
          index -= 1;
        } else {
          loseLife(state, events);
          hit = true;
          break;
        }
      }
      if (hit && state.phase !== 'playing') {
        return { events, phase: state.phase };
      }
    }

    if (state.enemies.length === 0 && state.phase === 'playing') {
      state.score += 100;
      if (state.waveIndex >= WAVE_COUNTS.length - 1) {
        state.phase = 'won';
        state.score += 250;
        events.push({ type: 'win', score: state.score });
      } else {
        state.phase = 'waveclear';
        events.push({ type: 'waveClear', score: state.score });
      }
    }

    return {
      events,
      phase: state.phase,
      won: state.phase === 'won',
      over: state.phase === 'over'
    };
  }

  function nextWave(state) {
    if (state.phase !== 'waveclear') {
      return false;
    }
    state.waveIndex += 1;
    spawnWave(state);
    resetPlayer(state);
    state.phase = 'playing';
    return true;
  }

  function counts(state) {
    return {
      lives: state.lives,
      wave: state.waveIndex + 1,
      totalWaves: WAVE_COUNTS.length,
      enemies: state.enemies.length
    };
  }

  window.JoustCore = {
    W,
    H,
    GROUND,
    RADIUS,
    PLATFORMS,
    WAVE_COUNTS,
    create,
    update,
    nextWave,
    counts
  };
})();
