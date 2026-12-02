(function () {
  // Boulder Dash v0.1: dig dirt, collect every diamond, dodge falling rocks, and reach the exit. No DOM.
  const COLS = 20;
  const ROWS = 13;
  const CELL = 36;
  const MOVE_DELAY = 0.13;
  const ROCK_DELAY = 0.32;
  const DIAMOND_SCORE = 10;
  const LEVELS = [
    {
      time: 100,
      map: [
        '####################',
        '#P====$====O======$#',
        '#=###=====###=====##',
        '#====O====$========#',
        '#=##====###====O===#',
        '#====$=======$=====#',
        '#==###====O========#',
        '#====$====###===$==#',
        '#=O===========O====#',
        '#====$====$========#',
        '#=###====###====$==#',
        '#=============$===E#',
        '####################'
      ]
    },
    {
      time: 110,
      map: [
        '####################',
        '#P===O====$====O===#',
        '#=##==###====###===#',
        '#====$====O====$===#',
        '#==###====###======#',
        '#====$====$====O===#',
        '#=O====###====$====#',
        '#====$====O========#',
        '#==###====###===$==#',
        '#====$====$====O===#',
        '#=O====###=========#',
        '#====$====$====E===#',
        '####################'
      ]
    },
    {
      time: 120,
      map: [
        '####################',
        '#P==O====$====O====#',
        '#=##===###===###===#',
        '#====$====O====$===#',
        '#==###====###======#',
        '#====$=========O===#',
        '#=O====###====$====#',
        '#====$====O===$====#',
        '#==###====###===$==#',
        '#====$====$====O===#',
        '#=O====###====$====#',
        '#====$====$====E===#',
        '####################'
      ]
    }
  ];
  const DIRECTIONS = {
    up: { row: -1, col: 0 },
    down: { row: 1, col: 0 },
    left: { row: 0, col: -1 },
    right: { row: 0, col: 1 }
  };

  function parseMap(map) {
    let player = { row: 1, col: 1 };
    let exit = { row: ROWS - 2, col: COLS - 2 };
    let diamonds = 0;
    const board = map.map((line, row) => line.split('').map((tile, col) => {
      if (tile === 'P') {
        player = { row, col };
        return '.';
      }
      if (tile === 'E') {
        exit = { row, col };
        return 'E';
      }
      if (tile === '$') {
        diamonds += 1;
      }
      return tile;
    }));
    return { board, player, exit, diamonds };
  }

  function loadLevel(state, levelIndex, score, lives) {
    const level = LEVELS[levelIndex];
    const parsed = parseMap(level.map);
    state.levelIndex = levelIndex;
    state.board = parsed.board;
    state.player = parsed.player;
    state.exit = parsed.exit;
    state.totalDiamonds = parsed.diamonds;
    state.diamondsRemaining = parsed.diamonds;
    state.timeLeft = level.time;
    state.score = score;
    state.lives = lives;
    state.levelStartScore = score;
    state.playerCooldown = 0;
    state.rockTimer = 0;
    state.phase = 'playing';
  }

  function create() {
    const state = {
      phase: 'ready',
      levelIndex: 0,
      board: [],
      player: { row: 1, col: 1 },
      exit: { row: 11, col: 18 },
      totalDiamonds: 0,
      diamondsRemaining: 0,
      timeLeft: 0,
      score: 0,
      lives: 3,
      levelStartScore: 0,
      playerCooldown: 0,
      rockTimer: 0
    };
    loadLevel(state, 0, 0, 3);
    state.phase = 'ready';
    return state;
  }

  function tileAt(state, row, col) {
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) {
      return '#';
    }
    return state.board[row][col];
  }

  function start(state) {
    if (state.phase === 'ready') {
      state.phase = 'playing';
    }
  }

  function loseLife(state, cause, events) {
    state.lives -= 1;
    events.push({ type: 'death', cause, lives: state.lives });
    const score = state.levelStartScore;
    if (state.lives <= 0) {
      state.score = score;
      state.phase = 'over';
      events.push({ type: 'gameOver' });
      return;
    }
    const levelIndex = state.levelIndex;
    const lives = state.lives;
    loadLevel(state, levelIndex, score, lives);
    events.push({ type: 'respawn' });
  }

  function movePlayer(state, direction, events) {
    const delta = DIRECTIONS[direction];
    if (!delta) {
      return false;
    }
    if (state.phase === 'ready') {
      start(state);
    }
    if (state.phase !== 'playing') {
      return false;
    }
    const row = state.player.row + delta.row;
    const col = state.player.col + delta.col;
    const tile = tileAt(state, row, col);
    if (tile === '#' || tile === 'O') {
      return false;
    }
    if (tile === 'E') {
      if (state.diamondsRemaining > 0) {
        return false;
      }
      state.player = { row, col };
      state.score += 100 + Math.floor(state.timeLeft) * 5;
      state.phase = state.levelIndex >= LEVELS.length - 1 ? 'won' : 'levelclear';
      events.push({
        type: state.phase === 'won' ? 'win' : 'levelClear',
        score: state.score,
        timeLeft: state.timeLeft
      });
      return true;
    }
    if (tile === '$') {
      state.diamondsRemaining -= 1;
      state.score += DIAMOND_SCORE;
      state.board[row][col] = '.';
      events.push({ type: 'diamond', remaining: state.diamondsRemaining, score: state.score });
      if (state.diamondsRemaining === 0) {
        events.push({ type: 'exitOpen' });
      }
    } else if (tile === '=') {
      state.board[row][col] = '.';
    }
    state.player = { row, col };
    return true;
  }

  function objectAt(state, row, col) {
    const tile = tileAt(state, row, col);
    return tile === 'O' || tile === '$';
  }

  function canFallInto(state, row, col) {
    return tileAt(state, row, col) === '.';
  }

  function moveObject(state, row, col, nextRow, nextCol, events) {
    const object = state.board[row][col];
    state.board[row][col] = '.';
    state.board[nextRow][nextCol] = object;
    if (state.player.row === nextRow && state.player.col === nextCol) {
      loseLife(state, 'rock', events);
      return false;
    }
    return true;
  }

  function gravityStep(state, events) {
    for (let row = ROWS - 2; row >= 0; row -= 1) {
      for (let col = 1; col < COLS - 1; col += 1) {
        if (!objectAt(state, row, col)) {
          continue;
        }
        if (canFallInto(state, row + 1, col)) {
          if (!moveObject(state, row, col, row + 1, col, events)) {
            return;
          }
          continue;
        }
        const below = tileAt(state, row + 1, col);
        if (below === '.' || below === '=') {
          continue;
        }
        const sides = [-1, 1];
        for (let index = 0; index < sides.length; index += 1) {
          const side = sides[index];
          if (tileAt(state, row, col + side) === '.' && tileAt(state, row + 1, col + side) === '.') {
            if (!moveObject(state, row, col, row + 1, col + side, events)) {
              return;
            }
            break;
          }
        }
      }
    }
  }

  function update(state, dt, input) {
    const events = [];
    const direction = input && input.direction ? input.direction : '';
    if (state.phase === 'ready') {
      if (!direction) {
        return { events, phase: state.phase };
      }
      start(state);
    }
    if (state.phase !== 'playing') {
      return { events, phase: state.phase };
    }

    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      loseLife(state, 'time', events);
      return { events, phase: state.phase, died: true };
    }

    state.playerCooldown = Math.max(0, state.playerCooldown - dt);
    if (direction && state.playerCooldown <= 0) {
      if (movePlayer(state, direction, events)) {
        state.playerCooldown = MOVE_DELAY;
      }
      if (state.phase !== 'playing') {
        return { events, phase: state.phase, levelClear: state.phase === 'levelclear', won: state.phase === 'won' };
      }
    }

    state.rockTimer -= dt;
    if (state.rockTimer <= 0) {
      state.rockTimer += ROCK_DELAY;
      gravityStep(state, events);
    }
    return {
      events,
      phase: state.phase,
      levelClear: state.phase === 'levelclear',
      won: state.phase === 'won',
      over: state.phase === 'over'
    };
  }

  function move(state, direction) {
    const events = [];
    const moved = movePlayer(state, direction, events);
    return { ok: moved, events, phase: state.phase };
  }

  function nextLevel(state) {
    if (state.phase !== 'levelclear') {
      return false;
    }
    loadLevel(state, state.levelIndex + 1, state.score, state.lives);
    return true;
  }

  function counts(state) {
    return {
      collected: state.totalDiamonds - state.diamondsRemaining,
      total: state.totalDiamonds
    };
  }

  window.BoulderCore = {
    COLS,
    ROWS,
    CELL,
    LEVELS,
    DIAMOND_SCORE,
    create,
    update,
    move,
    nextLevel,
    tileAt,
    counts
  };
})();
