(function () {
  // Centipede v0.1: mushrooms, a following centipede, a bottom-row shooter, and three waves. No DOM.
  const COLS = 20;
  const ROWS = 20;
  const CELL = 32;
  const W = COLS * CELL;
  const H = ROWS * CELL;
  const PLAYER_ROW = ROWS - 1;
  const STEP_DELAY = 0.15;
  const MOVE_DELAY = 0.12;
  const FIRE_DELAY = 0.24;
  const BULLET_SPEED = 560;
  const MAX_BULLETS = 2;
  const WAVES = [
    { segments: 8, mushrooms: 22 },
    { segments: 10, mushrooms: 28 },
    { segments: 12, mushrooms: 34 }
  ];
  const PLAYER_COL = Math.floor(COLS / 2);

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function emptyMushrooms() {
    return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
  }

  function setupWave(state, waveIndex, score, lives) {
    const wave = WAVES[waveIndex];
    state.waveIndex = waveIndex;
    state.phase = 'playing';
    state.score = score;
    state.lives = lives;
    state.levelStartScore = score;
    state.mushrooms = emptyMushrooms();
    const spots = new Set();
    while (spots.size < wave.mushrooms) {
      const row = 3 + Math.floor(state.rng() * (ROWS - 7));
      const col = Math.floor(state.rng() * COLS);
      const key = `${row},${col}`;
      if (!spots.has(key)) {
        spots.add(key);
        state.mushrooms[row][col] = 2;
      }
    }
    state.segments = [];
    for (let index = 0; index < wave.segments; index += 1) {
      state.segments.push({ row: 1, col: index });
    }
    state.headDir = 1;
    state.player = {
      col: PLAYER_COL,
      moveCooldown: 0,
      fireCooldown: 0,
      invuln: 1.2
    };
    state.bullets = [];
    state.stepTimer = 0.6;
    state.time = 0;
    state.lastDeath = '';
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      phase: 'playing',
      waveIndex: 0,
      score: 0,
      lives: 3,
      levelStartScore: 0,
      mushrooms: emptyMushrooms(),
      segments: [],
      headDir: 1,
      player: { col: PLAYER_COL, moveCooldown: 0, fireCooldown: 0, invuln: 1.2 },
      bullets: [],
      stepTimer: 0,
      time: 0,
      lastDeath: '',
      rng: makeRng(actualSeed)
    };
    setupWave(state, 0, 0, 3);
    return state;
  }

  function mushroomAt(state, row, col) {
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) {
      return 0;
    }
    return state.mushrooms[row][col];
  }

  function loseLife(state, cause, events) {
    state.lives -= 1;
    state.lastDeath = cause;
    events.push({ type: 'death', cause, lives: state.lives });
    state.score = state.levelStartScore;
    if (state.lives <= 0) {
      state.phase = 'over';
      events.push({ type: 'gameOver' });
      return;
    }
    setupWave(state, state.waveIndex, state.score, state.lives);
    events.push({ type: 'respawn' });
  }

  function playerCollides(state) {
    return state.segments.some((segment) => (
      segment.row === PLAYER_ROW && segment.col === state.player.col
    ));
  }

  function movePlayer(state, direction) {
    const next = Math.max(0, Math.min(COLS - 1, state.player.col + direction));
    if (next === state.player.col) {
      return false;
    }
    state.player.col = next;
    state.player.moveCooldown = MOVE_DELAY;
    return true;
  }

  function fire(state) {
    if (state.bullets.length >= MAX_BULLETS) {
      return false;
    }
    state.bullets.push({
      x: state.player.col * CELL + CELL / 2,
      y: H - CELL * 1.5
    });
    state.player.fireCooldown = FIRE_DELAY;
    return true;
  }

  function stepCentipede(state, events) {
    if (state.segments.length === 0) {
      return;
    }
    const head = state.segments[state.segments.length - 1];
    let direction = state.headDir;
    let next = { row: head.row, col: head.col + direction };
    if (next.col < 0 || next.col >= COLS || mushroomAt(state, next.row, next.col) > 0) {
      next = { row: head.row + 1, col: head.col };
      direction = -direction;
    }
    if (next.row >= ROWS) {
      loseLife(state, 'bottom', events);
      return;
    }
    state.headDir = direction;
    for (let index = 0; index < state.segments.length - 1; index += 1) {
      state.segments[index] = { ...state.segments[index + 1] };
    }
    state.segments[state.segments.length - 1] = next;
    if (next.row === PLAYER_ROW && next.col === state.player.col) {
      loseLife(state, 'bite', events);
    }
  }

  function updateBullets(state, dt, events) {
    const survivors = [];
    state.bullets.forEach((bullet) => {
      bullet.y -= BULLET_SPEED * dt;
      if (bullet.y < 0) {
        return;
      }
      const row = Math.floor(bullet.y / CELL);
      const col = Math.floor(bullet.x / CELL);
      const segmentIndex = state.segments.findIndex((segment) => (
        segment.row === row && segment.col === col
      ));
      if (segmentIndex >= 0) {
        state.segments.splice(segmentIndex, 1);
        state.score += 25;
        events.push({ type: 'segmentDown', score: state.score });
        return;
      }
      if (mushroomAt(state, row, col) > 0) {
        state.mushrooms[row][col] -= 1;
        if (state.mushrooms[row][col] === 0) {
          state.score += 5;
          events.push({ type: 'mushroomDown', score: state.score });
        }
        return;
      }
      survivors.push(bullet);
    });
    state.bullets = survivors;
  }

  function update(state, dt, input) {
    const events = [];
    if (state.phase !== 'playing') {
      return { events, phase: state.phase };
    }
    state.time += dt;
    state.player.invuln = Math.max(0, state.player.invuln - dt);
    state.player.moveCooldown = Math.max(0, state.player.moveCooldown - dt);
    state.player.fireCooldown = Math.max(0, state.player.fireCooldown - dt);

    if (input && input.left && state.player.moveCooldown <= 0) {
      movePlayer(state, -1);
    }
    if (input && input.right && state.player.moveCooldown <= 0) {
      movePlayer(state, 1);
    }
    if (input && input.fire && state.player.fireCooldown <= 0) {
      fire(state);
    }

    updateBullets(state, dt, events);
    if (state.phase !== 'playing') {
      return { events, phase: state.phase };
    }

    state.stepTimer -= dt;
    if (state.stepTimer <= 0) {
      state.stepTimer += STEP_DELAY;
      stepCentipede(state, events);
    }

    if (state.phase !== 'playing') {
      return { events, phase: state.phase };
    }

    if (state.player.invuln <= 0 && playerCollides(state)) {
      loseLife(state, 'bite', events);
      return { events, phase: state.phase };
    }

    if (state.segments.length === 0) {
      state.score += 100;
      if (state.waveIndex >= WAVES.length - 1) {
        state.phase = 'won';
        state.score += 250;
        events.push({ type: 'win', score: state.score });
      } else {
        state.phase = 'waveclear';
        events.push({ type: 'waveClear', wave: state.waveIndex + 1, score: state.score });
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
    setupWave(state, state.waveIndex + 1, state.score, state.lives);
    return true;
  }

  function counts(state) {
    return {
      wave: state.waveIndex + 1,
      totalWaves: WAVES.length,
      segments: state.segments.length,
      mushrooms: state.mushrooms.reduce((sum, row) => sum + row.filter((hp) => hp > 0).length, 0),
      bullets: state.bullets.length,
      lives: state.lives
    };
  }

  window.CentipedeCore = {
    COLS,
    ROWS,
    CELL,
    W,
    H,
    PLAYER_ROW,
    WAVES,
    create,
    update,
    nextWave,
    counts,
    mushroomAt
  };
})();
