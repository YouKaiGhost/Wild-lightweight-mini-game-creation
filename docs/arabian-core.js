(function () {
  // Arabian v0.1: climb the palace, collect the lamps, and kick the falcons away.
  const COLS = 15;
  const ROWS = 11;
  const CELL = 40;
  const BOARD_X = 60;
  const BOARD_Y = 84;
  const BOARD_W = COLS * CELL;
  const BOARD_H = ROWS * CELL;
  const START = { col: 7, row: 10 };
  const EXIT = { col: 9, row: 2 };
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const PLAYER_STEP = 0.16;
  const LAMP_SCORE = 100;
  const BIRD_SCORE = 150;
  const STAGE_BONUS = 500;
  const WIN_BONUS = 1500;
  const KICK_COOLDOWN = 0.5;
  const KICK_RANGE = 95;
  const KICK_HEIGHT = 48;
  const BIRD_RADIUS = 22;
  const RESET_INVULNERABLE = 2.2;
  const MAX_LOG = 30;

  const PLATFORM_ROWS = [2, 4, 6, 8, 10];
  const LADDERS = [
    { col: 7, top: 2, bottom: 4 },
    { col: 2, top: 4, bottom: 6 },
    { col: 12, top: 4, bottom: 6 },
    { col: 5, top: 6, bottom: 8 },
    { col: 10, top: 6, bottom: 8 },
    { col: 2, top: 8, bottom: 10 },
    { col: 12, top: 8, bottom: 10 }
  ];

  const LAYOUT = Array.from({ length: ROWS }, () => Array(COLS).fill(' '));
  PLATFORM_ROWS.forEach((row) => {
    for (let col = 1; col < COLS - 1; col += 1) {
      LAYOUT[row][col] = '=';
    }
  });
  LADDERS.forEach((ladder) => {
    for (let row = ladder.top; row <= ladder.bottom; row += 1) {
      LAYOUT[row][ladder.col] = 'H';
    }
  });

  const LAMPS = [
    [
      { col: 3, row: 10 }, { col: 11, row: 10 },
      { col: 7, row: 8 }, { col: 3, row: 6 },
      { col: 11, row: 4 }, { col: 5, row: 2 }
    ],
    [
      { col: 3, row: 10 }, { col: 11, row: 8 }, { col: 6, row: 8 },
      { col: 10, row: 6 }, { col: 3, row: 4 }, { col: 12, row: 4 },
      { col: 5, row: 2 }
    ],
    [
      { col: 2, row: 10 }, { col: 12, row: 10 }, { col: 5, row: 8 },
      { col: 9, row: 8 }, { col: 4, row: 6 }, { col: 10, row: 6 },
      { col: 3, row: 4 }, { col: 11, row: 2 }
    ]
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

  function key(col, row) {
    return `${col},${row}`;
  }

  function pushLog(state, logKey, values, kind) {
    state.log.push({ key: logKey, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function cellType(col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
      return ' ';
    }
    return LAYOUT[row][col];
  }

  function isPlatform(col, row) {
    return cellType(col, row) === '=';
  }

  function isLadder(col, row) {
    return cellType(col, row) === 'H';
  }

  function standable(col, row) {
    const cell = cellType(col, row);
    return cell === '=' || cell === 'H';
  }

  function cellCenter(col, row) {
    return {
      x: BOARD_X + col * CELL + CELL / 2,
      y: BOARD_Y + row * CELL + CELL / 2
    };
  }

  function resetPlayer(state) {
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.dirX = 0;
    state.player.dirY = 0;
    state.player.facing = 1;
    state.player.moveTimer = 0;
    state.player.kickTimer = 0;
    state.player.invulnerable = RESET_INVULNERABLE;
  }

  function spawnBird(state) {
    const fromLeft = state.rng() < 0.5;
    const baseY = BOARD_Y + 55 + state.rng() * (BOARD_H - 110);
    const speed = 54 + state.stage * 11 + state.rng() * 16;
    state.birdSerial += 1;
    state.birds.push({
      id: `falcon-${state.birdSerial}`,
      x: fromLeft ? BOARD_X - 18 : BOARD_X + BOARD_W + 18,
      y: baseY,
      baseY,
      vx: (fromLeft ? 1 : -1) * speed,
      amp: 14 + state.stage * 5 + state.rng() * 9,
      freq: 1.5 + state.rng() * 1.1,
      phase: state.rng() * Math.PI * 2
    });
  }

  function setupStage(state, stage) {
    state.stage = stage;
    state.lamps = new Set(LAMPS[stage - 1].map((lamp) => key(lamp.col, lamp.row)));
    state.exitOpen = false;
    state.birds = [];
    state.birdTimer = 1;
    state.birdSerial = 0;
    resetPlayer(state);
    for (let index = 0; index < 1 + stage; index += 1) {
      spawnBird(state);
    }
    pushLog(state, 'arabian.stageStart', { stage }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      stage: 1,
      maxStage: MAX_STAGE,
      score: 0,
      lives: START_LIVES,
      time: 0,
      player: {
        col: START.col,
        row: START.row,
        dirX: 0,
        dirY: 0,
        facing: 1,
        moveTimer: 0,
        kickTimer: 0,
        invulnerable: 0
      },
      lamps: new Set(),
      exitOpen: false,
      birds: [],
      birdSerial: 0,
      birdTimer: 0,
      log: []
    };
    setupStage(state, 1);
    state.phase = 'ready';
    state.player.invulnerable = 0;
    state.log = [];
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.stage = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.birdSerial = 0;
    state.log = [];
    pushLog(state, 'arabian.intro', {}, 'system');
    setupStage(state, 1);
    return state.log.slice();
  }

  function setDirection(state, dx, dy) {
    if (state.phase !== 'playing' || (dx && dy)) {
      return false;
    }
    if (!dx && !dy) {
      return true;
    }
    if (dx) {
      state.player.dirX = Math.sign(dx);
      state.player.dirY = 0;
      state.player.facing = Math.sign(dx);
    } else {
      state.player.dirX = 0;
      state.player.dirY = Math.sign(dy);
    }
    return true;
  }

  function clearDirection(state) {
    state.player.dirX = 0;
    state.player.dirY = 0;
  }

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'arabian.hit', { lives: state.lives }, 'bad');
    const events = [{
      type: 'hit',
      x: cellCenter(state.player.col, state.player.row).x,
      y: cellCenter(state.player.col, state.player.row).y,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'arabian.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPlayer(state);
    state.birds = [];
    state.birdTimer = 0.7;
    for (let index = 0; index < 1 + state.stage; index += 1) {
      spawnBird(state);
    }
    return events;
  }

  function finishStage(state) {
    const bonus = STAGE_BONUS * state.stage;
    state.score += bonus;
    pushLog(state, 'arabian.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{
      type: 'stageClear',
      stage: state.stage,
      bonus,
      nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null
    }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 250;
      state.score += winBonus;
      pushLog(state, 'arabian.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    setupStage(state, state.stage + 1);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function collectLamp(state) {
    const lampKey = key(state.player.col, state.player.row);
    if (!state.lamps.has(lampKey)) {
      return [];
    }
    state.lamps.delete(lampKey);
    state.score += LAMP_SCORE;
    const events = [{
      type: 'lamp',
      col: state.player.col,
      row: state.player.row,
      points: LAMP_SCORE,
      left: state.lamps.size
    }];
    if (state.lamps.size === 0 && !state.exitOpen) {
      state.exitOpen = true;
      pushLog(state, 'arabian.doorOpen', {}, 'good');
      events.push({ type: 'doorOpen', col: EXIT.col, row: EXIT.row });
    }
    return events;
  }

  function movePlayer(state, step) {
    const events = [];
    if (!state.player.dirX && !state.player.dirY) {
      state.player.moveTimer = 0;
      return events;
    }
    state.player.moveTimer -= step;
    if (state.player.moveTimer > 0) {
      return events;
    }
    const nextCol = state.player.col + state.player.dirX;
    const nextRow = state.player.row + state.player.dirY;
    let allowed = false;
    if (state.player.dirX) {
      allowed = nextRow === state.player.row && standable(nextCol, nextRow);
    } else if (state.player.dirY) {
      allowed = isLadder(state.player.col, state.player.row)
        && isLadder(nextCol, nextRow);
    }
    if (!allowed) {
      state.player.moveTimer = 0;
      return events;
    }
    state.player.col = nextCol;
    state.player.row = nextRow;
    state.player.moveTimer = PLAYER_STEP;
    if (state.player.dirX) {
      state.player.dirX = Math.sign(state.player.dirX);
      state.player.facing = state.player.dirX;
    }
    events.push(...collectLamp(state));
    if (state.exitOpen && state.player.col === EXIT.col && state.player.row === EXIT.row) {
      events.push(...finishStage(state));
      return events;
    }
    const center = cellCenter(state.player.col, state.player.row);
    const caught = state.birds.some((bird) => (
      Math.hypot(bird.x - center.x, bird.y - center.y) < BIRD_RADIUS
    ));
    if (caught) {
      events.push(...loseLife(state, 'falcon'));
    }
    return events;
  }

  function moveBirds(state, step) {
    const events = [];
    const alive = [];
    state.birds.forEach((bird) => {
      bird.x += bird.vx * step;
      bird.y = bird.baseY + Math.sin(state.time * bird.freq + bird.phase) * bird.amp;
      if (bird.x < BOARD_X - 50 || bird.x > BOARD_X + BOARD_W + 50) {
        state.birdTimer = 0.8 + state.rng() * 0.6;
        return;
      }
      alive.push(bird);
    });
    state.birds = alive;
    state.birdTimer = Math.max(0, state.birdTimer - step);
    const target = 1 + state.stage;
    if (state.birds.length < target && state.birdTimer <= 0) {
      spawnBird(state);
      state.birdTimer = 1.2 + state.rng() * 0.8;
      events.push({ type: 'spawn' });
    }
    return events;
  }

  function kick(state) {
    if (state.phase !== 'playing' || state.player.kickTimer > 0) {
      return [];
    }
    state.player.kickTimer = KICK_COOLDOWN;
    const center = cellCenter(state.player.col, state.player.row);
    const dir = state.player.facing >= 0 ? 1 : -1;
    const events = [{
      type: 'kick',
      x: center.x,
      y: center.y,
      dir
    }];
    const hit = state.birds.filter((bird) => {
      const dx = (bird.x - center.x) * dir;
      const dy = Math.abs(bird.y - center.y);
      return dx > -8 && dx < KICK_RANGE && dy < KICK_HEIGHT;
    });
    hit.forEach((bird) => {
      state.birds = state.birds.filter((entry) => entry !== bird);
      state.score += BIRD_SCORE;
      state.birdTimer = 1.4 + state.rng() * 0.6;
      events.push({ type: 'birdKill', x: bird.x, y: bird.y, points: BIRD_SCORE });
    });
    return events;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    const events = [];
    state.time += step;
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    state.player.kickTimer = Math.max(0, state.player.kickTimer - step);
    events.push(...movePlayer(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...moveBirds(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    const center = cellCenter(state.player.col, state.player.row);
    const caught = state.birds.find((bird) => (
      Math.hypot(bird.x - center.x, bird.y - center.y) < BIRD_RADIUS
    ));
    if (caught) {
      events.push(...loseLife(state, 'falcon'));
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      stage: state.stage,
      maxStage: state.maxStage,
      score: state.score,
      lives: state.lives,
      time: state.time,
      player: { ...state.player },
      lamps: Array.from(state.lamps),
      exitOpen: state.exitOpen,
      exit: { ...EXIT },
      birds: state.birds.map((bird) => ({ ...bird })),
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.ArabianCore = {
    COLS,
    ROWS,
    CELL,
    BOARD_X,
    BOARD_Y,
    BOARD_W,
    BOARD_H,
    START,
    EXIT,
    MAX_STAGE,
    START_LIVES,
    PLATFORM_ROWS,
    LADDERS,
    LAYOUT,
    cellType,
    isPlatform,
    isLadder,
    cellCenter,
    create,
    start,
    setDirection,
    clearDirection,
    kick,
    update,
    counts
  };
})();
