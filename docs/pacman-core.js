(function () {
  // Pac-Man rules v0.1: 19x20 maze, four ghosts, pellets, power mode. No DOM.
  const COLS = 19;
  const ROWS = 20;
  const CELL = 32;
  const W = COLS * CELL;
  const H = ROWS * CELL;
  const PLAYER_START = { row: 18, col: 9 };
  const GHOST_STARTS = [
    { row: 9, col: 9, type: 'red' },
    { row: 9, col: 11, type: 'pink' },
    { row: 11, col: 9, type: 'cyan' },
    { row: 11, col: 11, type: 'orange' },
    { row: 9, col: 7, type: 'green' },
    { row: 9, col: 13, type: 'purple' },
    { row: 11, col: 7, type: 'silver' }
  ];
  const DIRS = {
    up: { r: -1, c: 0 },
    down: { r: 1, c: 0 },
    left: { r: 0, c: -1 },
    right: { r: 0, c: 1 }
  };
  const MAZE = [
    '###################',
    '#........#........#',
    '#o##.###.#.###.##o#',
    '#.................#',
    '#.##.#.#####.#.##.#',
    '#....#...#...#....#',
    '####.###.#.###.####',
    '#....#.......#....#',
    '#.##.#.#####.#.##.#',
    '#.#.....#.#.....#.#',
    '#.#.###.#.#.###.#.#',
    '#....#.......#....#',
    '####.#.#####.#.####',
    '#....#...#...#....#',
    '#.##.###.#.###.##.#',
    '#.................#',
    '#o##.###.#.###.##o#',
    '#........#........#',
    '#.................#',
    '###################'
  ];
  const GHOST_COLORS = {
    red: '#ff5b5b',
    pink: '#ff9dce',
    cyan: '#65e5ef',
    orange: '#ffb45c',
    green: '#7ef29a',
    purple: '#c48cff',
    silver: '#d9e6f2'
  };

  function createEntity(row, col, dir) {
    return {
      row,
      col,
      dir: dir ? { ...dir } : null,
      desiredDir: dir ? { ...dir } : null,
      stepDir: null,
      stepPending: false,
      progress: 0,
      moving: false
    };
  }

  function isWall(state, row, col) {
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) {
      return true;
    }
    return state.grid[row][col] === '#';
  }

  function canMove(state, entity, dir) {
    return !isWall(state, entity.row + dir.r, entity.col + dir.c);
  }

  function legalDirs(state, entity) {
    return Object.keys(DIRS)
      .map((name) => ({ name, ...DIRS[name] }))
      .filter((dir) => canMove(state, entity, dir));
  }

  function countPellets(grid) {
    let count = 0;
    grid.forEach((row) => {
      row.forEach((cell) => {
        if (cell === '.' || cell === 'o') {
          count += 1;
        }
      });
    });
    return count;
  }

  function makeGrid() {
    return MAZE.map((row) => row.split(''));
  }

  function resetPositions(state) {
    state.player = createEntity(PLAYER_START.row, PLAYER_START.col, DIRS.left);
    state.player.desiredDir = { ...DIRS.left };
    state.ghosts = GHOST_STARTS.slice(0, state.ghostCount).map((start) => ({
      ...createEntity(start.row, start.col, null),
      type: start.type,
      startRow: start.row,
      startCol: start.col,
      active: true,
      respawnTimer: 0
    }));
    state.powerTimer = 0;
    state.ghostChain = 0;
  }

  function create(options) {
    const settings = options || {};
    const ghostCount = Math.max(
      0,
      Math.min(GHOST_STARTS.length, Number.isInteger(settings.ghostCount) ? settings.ghostCount : 4)
    );
    const controlMode = settings.controlMode === 'step' ? 'step' : 'continuous';
    const grid = makeGrid();
    if (grid[PLAYER_START.row][PLAYER_START.col] === '.'
      || grid[PLAYER_START.row][PLAYER_START.col] === 'o') {
      grid[PLAYER_START.row][PLAYER_START.col] = ' ';
    }
    const state = {
      phase: 'ready',
      time: 0,
      level: 1,
      score: 0,
      lives: 3,
      ghostCount,
      controlMode,
      grid,
      pelletCount: countPellets(grid),
      player: null,
      ghosts: [],
      powerTimer: 0,
      ghostChain: 0,
      respawnTimer: 0,
      clearTimer: 0
    };
    resetPositions(state);
    return state;
  }

  function start(state) {
    if (state.phase !== 'ready') {
      return;
    }
    state.phase = 'running';
    state.player.moving = false;
    if (!state.player.desiredDir) {
      state.player.desiredDir = { ...DIRS.left };
    }
  }

  function setDirection(state, name) {
    if (state.phase === 'over') {
      return;
    }
    if (state.phase === 'ready') {
      start(state);
    }
    if (state.phase !== 'running') {
      return;
    }
    const dir = DIRS[name];
    if (!dir) {
      return;
    }
    state.player.desiredDir = { ...dir };
    if (state.controlMode === 'step') {
      state.player.stepDir = { ...dir };
      state.player.stepPending = true;
    }
  }

  function setControlMode(state, mode) {
    state.controlMode = mode === 'step' ? 'step' : 'continuous';
    if (state.controlMode !== 'step') {
      state.player.stepPending = false;
    }
  }

  function choosePlayerDir(state) {
    const player = state.player;
    if (player.desiredDir && canMove(state, player, player.desiredDir)) {
      player.dir = { ...player.desiredDir };
      player.moving = true;
      return true;
    }
    if (player.dir && canMove(state, player, player.dir)) {
      player.moving = true;
      return true;
    }
    player.moving = false;
    return false;
  }

  function chooseGhostDir(state, ghost) {
    const options = legalDirs(state, ghost);
    if (options.length === 0) {
      ghost.moving = false;
      return false;
    }

    let dirs = options;
    if (ghost.dir) {
      const reverse = { r: -ghost.dir.r, c: -ghost.dir.c };
      const nonReverse = options.filter((dir) => dir.r !== reverse.r || dir.c !== reverse.c);
      if (nonReverse.length > 0) {
        dirs = nonReverse;
      }
    }

    if (state.powerTimer > 0) {
      const pick = dirs[Math.floor(Math.random() * dirs.length)];
      ghost.dir = { r: pick.r, c: pick.c };
      ghost.moving = true;
      return true;
    }

    const player = state.player;
    const pd = player.dir || DIRS.left;
    let target;

    if (ghost.type === 'red') {
      target = { row: player.row, col: player.col };
    } else if (ghost.type === 'pink') {
      target = { row: player.row + pd.r * 3, col: player.col + pd.c * 3 };
    } else if (ghost.type === 'cyan') {
      target = { row: player.row + pd.r * 2 + 2, col: player.col + pd.c * 2 - 2 };
    } else if (ghost.type === 'green') {
      target = { row: player.row + pd.c * 3, col: player.col - pd.r * 3 };
    } else if (ghost.type === 'purple') {
      target = { row: player.row - pd.r * 3, col: player.col - pd.c * 3 };
    } else if (ghost.type === 'silver') {
      target = { row: player.row + pd.r * 5, col: player.col + pd.c * 5 };
    } else {
      const distance = Math.abs(ghost.row - player.row) + Math.abs(ghost.col - player.col);
      target = distance > 8 ? { row: player.row, col: player.col } : { row: ROWS - 2, col: 1 };
    }

    let best = dirs[0];
    let bestDistance = Infinity;
    dirs.forEach((dir) => {
      const nextRow = ghost.row + dir.r;
      const nextCol = ghost.col + dir.c;
      const distance = Math.abs(nextRow - target.row) + Math.abs(nextCol - target.col);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = dir;
      }
    });

    ghost.dir = { r: best.r, c: best.c };
    ghost.moving = true;
    return true;
  }

  function consumePellet(state, row, col) {
    const cell = state.grid[row][col];
    if (cell !== '.' && cell !== 'o') {
      return;
    }
    state.grid[row][col] = ' ';
    if (cell === '.') {
      state.score += 10;
      state.pelletCount -= 1;
    } else {
      state.score += 50;
      state.pelletCount -= 1;
      state.powerTimer = 7;
      state.ghostChain = 0;
    }
    if (state.pelletCount <= 0) {
      state.phase = 'levelclear';
      state.clearTimer = 1.4;
    }
  }

  function advancePlayer(state, dt) {
    const player = state.player;
    const speed = 5.9 + (state.level - 1) * 0.12;
    let remaining = speed * dt;
    let guard = 0;

    const stepMode = state.controlMode === 'step';
    while (remaining > 0 && guard < 24) {
      guard += 1;
      if (player.progress === 0) {
        if (stepMode) {
          if (!player.stepPending) {
            player.moving = false;
            break;
          }
          const dir = player.stepDir || player.desiredDir;
          player.stepPending = false;
          if (!dir || !canMove(state, player, dir)) {
            player.moving = false;
            break;
          }
          player.dir = { ...dir };
          player.moving = true;
        } else if (!choosePlayerDir(state)) {
          break;
        }
      }
      const step = Math.min(remaining, 1 - player.progress);
      player.progress += step;
      remaining -= step;
      if (player.progress >= 1 - 1e-9) {
        player.row += player.dir.r;
        player.col += player.dir.c;
        player.progress = 0;
        consumePellet(state, player.row, player.col);
        if (state.phase !== 'running') {
          break;
        }
        if (stepMode) {
          player.moving = false;
          break;
        }
      }
    }
  }

  function advanceGhost(state, ghost, dt) {
    if (!ghost.active) {
      return;
    }
    const base = state.powerTimer > 0 ? 2.9 : (4.45 + (state.level - 1) * 0.12);
    let remaining = base * dt;
    let guard = 0;

    while (remaining > 0 && guard < 24) {
      guard += 1;
      if (ghost.progress === 0) {
        if (!chooseGhostDir(state, ghost)) {
          break;
        }
      }
      const step = Math.min(remaining, 1 - ghost.progress);
      ghost.progress += step;
      remaining -= step;
      if (ghost.progress >= 1 - 1e-9) {
        ghost.row += ghost.dir.r;
        ghost.col += ghost.dir.c;
        ghost.progress = 0;
      }
    }
  }

  function entityPosition(entity) {
    const dir = entity.dir || { r: 0, c: 0 };
    return {
      row: entity.row + dir.r * entity.progress,
      col: entity.col + dir.c * entity.progress
    };
  }

  function distanceBetween(a, b) {
    return Math.hypot(a.row - b.row, a.col - b.col);
  }

  function loseLife(state) {
    state.lives -= 1;
    state.powerTimer = 0;
    state.ghostChain = 0;
    if (state.lives <= 0) {
      state.phase = 'over';
      return;
    }
    state.phase = 'respawning';
    state.respawnTimer = 1.4;
  }

  function checkCollisions(state) {
    const playerPos = entityPosition(state.player);
    let ateGhost = false;
    let lostLife = false;

    state.ghosts.forEach((ghost) => {
      if (!ghost.active || ateGhost || lostLife || state.phase !== 'running') {
        return;
      }
      const ghostPos = entityPosition(ghost);
      if (distanceBetween(playerPos, ghostPos) > 0.62) {
        return;
      }
      if (state.powerTimer > 0) {
        const points = 200 * (2 ** Math.min(state.ghostChain, 3));
        state.score += points;
        state.ghostChain += 1;
        ghost.active = false;
        ghost.respawnTimer = 2;
        ateGhost = true;
      } else {
        loseLife(state);
        lostLife = true;
      }
    });
  }

  function respawnGhosts(state, dt) {
    state.ghosts.forEach((ghost) => {
      if (ghost.active) {
        return;
      }
      ghost.respawnTimer -= dt;
      if (ghost.respawnTimer <= 0) {
        ghost.active = true;
        ghost.row = ghost.startRow;
        ghost.col = ghost.startCol;
        ghost.progress = 0;
        ghost.dir = null;
        ghost.moving = false;
      }
    });
  }

  function nextLevel(state) {
    state.level += 1;
    state.grid = makeGrid();
    state.grid[PLAYER_START.row][PLAYER_START.col] = ' ';
    state.pelletCount = countPellets(state.grid);
    state.phase = 'running';
    state.clearTimer = 0;
    resetPositions(state);
    state.player.desiredDir = { ...DIRS.left };
  }

  function update(state, dt) {
    if (state.phase === 'respawning') {
      state.respawnTimer -= dt;
      if (state.respawnTimer <= 0) {
        resetPositions(state);
        state.phase = 'running';
      }
      return { gameOver: false, levelClear: false, ateGhost: false };
    }
    if (state.phase === 'levelclear') {
      state.clearTimer -= dt;
      if (state.clearTimer <= 0) {
        nextLevel(state);
      }
      return { gameOver: false, levelClear: true, ateGhost: false };
    }
    if (state.phase !== 'running') {
      return { gameOver: false, levelClear: false, ateGhost: false };
    }

    state.time += dt;
    state.powerTimer = Math.max(0, state.powerTimer - dt);
    if (state.powerTimer === 0) {
      state.ghostChain = 0;
    }

    advancePlayer(state, dt);
    if (state.phase !== 'running') {
      return {
        gameOver: false,
        levelClear: state.phase === 'levelclear',
        ateGhost: false
      };
    }

    state.ghosts.forEach((ghost) => advanceGhost(state, ghost, dt));
    respawnGhosts(state, dt);
    checkCollisions(state);

    return {
      gameOver: state.phase === 'over',
      levelClear: state.phase === 'levelclear',
      ateGhost: false
    };
  }

  window.PacmanCore = {
    COLS,
    ROWS,
    CELL,
    W,
    H,
    MAZE,
    PLAYER_START,
    GHOST_STARTS,
    GHOST_COLORS,
    DIRS,
    create,
    start,
    setDirection,
    setControlMode,
    update,
    isWall,
    entityPosition
  };
})();
