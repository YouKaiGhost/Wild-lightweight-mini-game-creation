(function () {
  // Space Invaders v0.1: grid, shots, waves, and lives. No DOM.
  const W = 800;
  const H = 600;
  const PLAYER_Y = 548;
  const PLAYER_W = 46;
  const PLAYER_H = 26;
  const ROWS = 5;
  const COLS = 8;

  function createAlien(row, col) {
    return {
      row,
      col,
      x: 150 + col * 62,
      y: 86 + row * 42,
      w: 38,
      h: 26,
      alive: true,
      type: row % 3
    };
  }

  function create() {
    return {
      phase: 'ready',
      time: 0,
      wave: 1,
      score: 0,
      lives: 3,
      player: {
        x: W / 2 - PLAYER_W / 2,
        y: PLAYER_Y,
        cooldown: 0,
        invuln: 0
      },
      aliens: Array.from({ length: ROWS * COLS }, (unused, index) => (
        createAlien(Math.floor(index / COLS), index % COLS)
      )),
      alienDir: 1,
      alienTimer: 0.8,
      alienStep: 14,
      bullets: [],
      enemyBullets: [],
      enemyTimer: 1.5,
      waveTimer: 0
    };
  }

  function start(state) {
    if (state.phase === 'ready') {
      state.phase = 'running';
    }
  }

  function fire(state) {
    if (state.phase === 'ready') {
      start(state);
    }
    if (state.phase !== 'running' || state.player.cooldown > 0 || state.bullets.length >= 2) {
      return false;
    }
    state.bullets.push({
      x: state.player.x + PLAYER_W / 2,
      y: state.player.y - 2,
      vy: -650
    });
    state.player.cooldown = 0.28;
    return true;
  }

  function aliveAliens(state) {
    return state.aliens.filter((alien) => alien.alive);
  }

  function bottomAlienInColumn(state, col) {
    let bottom = null;
    state.aliens.forEach((alien) => {
      if (!alien.alive || alien.col !== col) {
        return;
      }
      if (!bottom || alien.row > bottom.row) {
        bottom = alien;
      }
    });
    return bottom;
  }

  function spawnEnemyBullet(state) {
    const columns = [];
    for (let col = 0; col < COLS; col += 1) {
      if (bottomAlienInColumn(state, col)) {
        columns.push(col);
      }
    }
    if (columns.length === 0) {
      return;
    }
    const col = columns[Math.floor(Math.random() * columns.length)];
    const alien = bottomAlienInColumn(state, col);
    state.enemyBullets.push({
      x: alien.x + alien.w / 2,
      y: alien.y + alien.h,
      vy: 220 + state.wave * 12
    });
  }

  function intersects(a, b) {
    return a.x < b.x + b.w
      && a.x + a.w > b.x
      && a.y < b.y + b.h
      && a.y + a.h > b.y;
  }

  function alienBox(alien) {
    return { x: alien.x, y: alien.y, w: alien.w, h: alien.h };
  }

  function stepAliens(state) {
    const alive = aliveAliens(state);
    if (alive.length === 0) {
      return;
    }
    const minX = Math.min(...alive.map((alien) => alien.x));
    const maxX = Math.max(...alive.map((alien) => alien.x + alien.w));
    const nextMin = minX + state.alienStep * state.alienDir;
    const nextMax = maxX + state.alienStep * state.alienDir;

    if (nextMin < 24 || nextMax > W - 24) {
      state.aliens.forEach((alien) => {
        if (alien.alive) {
          alien.y += 22;
        }
      });
      state.alienDir *= -1;
    } else {
      state.aliens.forEach((alien) => {
        if (alien.alive) {
          alien.x += state.alienStep * state.alienDir;
        }
      });
    }

    const aliveAfter = aliveAliens(state);
    if (aliveAfter.some((alien) => alien.y + alien.h >= PLAYER_Y - 10)) {
      state.phase = 'over';
      return;
    }
    state.alienTimer = Math.max(
      0.12,
      0.18 + aliveAfter.length * 0.017 - (state.wave - 1) * 0.015
    );
  }

  function update(state, dt, input) {
    if (state.phase === 'waveclear') {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        state.wave += 1;
        state.aliens = Array.from({ length: ROWS * COLS }, (unused, index) => (
          createAlien(Math.floor(index / COLS), index % COLS)
        ));
        state.alienDir = 1;
        state.alienTimer = 0.8;
        state.enemyBullets = [];
        state.bullets = [];
        state.enemyTimer = 1.4;
        state.phase = 'running';
      }
      return { gameOver: false, waveClear: true };
    }
    if (state.phase !== 'running') {
      return { gameOver: state.phase === 'over', waveClear: false };
    }

    state.time += dt;
    const player = state.player;
    player.cooldown = Math.max(0, player.cooldown - dt);
    player.invuln = Math.max(0, player.invuln - dt);

    if (input.left) {
      player.x -= 380 * dt;
    }
    if (input.right) {
      player.x += 380 * dt;
    }
    player.x = Math.max(20, Math.min(W - 20 - PLAYER_W, player.x));

    state.bullets.forEach((bullet) => {
      bullet.y += bullet.vy * dt;
    });
    state.bullets = state.bullets.filter((bullet) => bullet.y > -20);

    state.enemyBullets.forEach((bullet) => {
      bullet.y += bullet.vy * dt;
    });
    state.enemyBullets = state.enemyBullets.filter((bullet) => bullet.y < H + 20);

    state.alienTimer -= dt;
    if (state.alienTimer <= 0) {
      stepAliens(state);
      if (state.phase === 'over') {
        return { gameOver: true, waveClear: false };
      }
    }

    state.enemyTimer -= dt;
    if (state.enemyTimer <= 0 && state.enemyBullets.length < 4) {
      spawnEnemyBullet(state);
      state.enemyTimer = Math.max(0.45, 1.15 - state.wave * 0.06) + Math.random() * 0.7;
    }

    state.bullets.forEach((bullet) => {
      if (bullet.gone) {
        return;
      }
      const box = { x: bullet.x - 2, y: bullet.y - 8, w: 4, h: 16 };
      state.aliens.forEach((alien) => {
        if (!alien.alive || bullet.gone) {
          return;
        }
        if (intersects(box, alienBox(alien))) {
          alien.alive = false;
          bullet.gone = true;
          state.score += 10 + (4 - alien.row) * 5;
        }
      });
    });
    state.bullets = state.bullets.filter((bullet) => !bullet.gone && bullet.y > -20);

    if (player.invuln <= 0) {
      const playerBox = { x: player.x + 5, y: player.y + 4, w: PLAYER_W - 10, h: PLAYER_H - 4 };
      state.enemyBullets.forEach((bullet) => {
        if (bullet.gone || player.invuln > 0) {
          return;
        }
        const box = { x: bullet.x - 2, y: bullet.y - 7, w: 4, h: 14 };
        if (intersects(box, playerBox)) {
          bullet.gone = true;
          player.invuln = 1.6;
          state.lives -= 1;
          state.enemyBullets = [];
          if (state.lives <= 0) {
            state.phase = 'over';
          }
        }
      });
    }
    state.enemyBullets = state.enemyBullets.filter((bullet) => !bullet.gone && bullet.y < H + 20);

    if (state.phase === 'over') {
      return { gameOver: true, waveClear: false };
    }

    if (aliveAliens(state).length === 0) {
      state.phase = 'waveclear';
      state.waveTimer = 1.8;
      state.enemyBullets = [];
      state.bullets = [];
      return { gameOver: false, waveClear: true };
    }

    return { gameOver: false, waveClear: false };
  }

  window.InvadersCore = {
    W,
    H,
    PLAYER_Y,
    PLAYER_W,
    PLAYER_H,
    create,
    start,
    fire,
    update,
    aliveAliens
  };
})();
