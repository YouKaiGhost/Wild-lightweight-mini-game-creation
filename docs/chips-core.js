(function () {
  // Chip's Challenge v0.1: turn-based tiles, chips, keys, doors, hazards, and three levels. No DOM.
  const COLS = 15;
  const ROWS = 11;
  const CELL = 44;
  const KEY_COLORS = ['r', 'b', 'y'];
  const DOORS = { R: 'r', B: 'b', Y: 'y' };
  const LEVELS = [
    {
      map: [
        '###############',
        '#P....#.......#',
        '#.###.#.#####.#',
        '#.#c..#.....#.#',
        '#.#.###.###.#.#',
        '#.#...c...#.#.#',
        '#.#####.#.#.#.#',
        '#.....#.#...#.#',
        '#.###.#.###.#.#',
        '#...r.#Rc.c.E.#',
        '###############'
      ]
    },
    {
      map: [
        '###############',
        '#P.c#.....#...#',
        '#.#.#.###.#.#.#',
        '#.#...#c#...#.#',
        '#.#####.#.###.#',
        '#..r....#.c.b.#',
        '#.###.###.###.#',
        '#...#..~...c..#',
        '#.#.#.#######.#',
        '#...#..R.B.c.E#',
        '###############'
      ]
    },
    {
      map: [
        '###############',
        '#P..c....c....#',
        '#.##.##.###.#.#',
        '#....c....c...#',
        '#.##.###.##...#',
        '#..r...b...y..#',
        '#.............#',
        '#..^..c.~..c..#',
        '#.###########.#',
        '#....R.B.Y...E#',
        '###############'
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
    let chips = 0;
    const board = map.map((line, row) => line.split('').map((tile, col) => {
      if (tile === 'P') {
        player = { row, col };
        return '.';
      }
      if (tile === 'E') {
        exit = { row, col };
        return 'E';
      }
      if (tile === 'c') {
        chips += 1;
      }
      return tile;
    }));
    return { board, player, exit, chips };
  }

  function loadLevel(state, levelIndex, score, lives) {
    const parsed = parseMap(LEVELS[levelIndex].map);
    state.levelIndex = levelIndex;
    state.board = parsed.board;
    state.player = parsed.player;
    state.exit = parsed.exit;
    state.chipsTotal = parsed.chips;
    state.chipsRemaining = parsed.chips;
    state.keys = { r: 0, b: 0, y: 0 };
    state.score = score;
    state.lives = lives;
    state.levelStartScore = score;
    state.phase = 'playing';
    state.lastMove = null;
  }

  function create() {
    const state = {
      phase: 'ready',
      levelIndex: 0,
      board: [],
      player: { row: 1, col: 1 },
      exit: { row: ROWS - 2, col: COLS - 2 },
      chipsTotal: 0,
      chipsRemaining: 0,
      keys: { r: 0, b: 0, y: 0 },
      score: 0,
      lives: 3,
      levelStartScore: 0,
      lastMove: null
    };
    loadLevel(state, 0, 0, 3);
    state.phase = 'ready';
    return state;
  }

  function loseLife(state, cause, events) {
    state.lives -= 1;
    events.push({ type: 'death', cause, lives: state.lives });
    state.score = state.levelStartScore;
    if (state.lives <= 0) {
      state.phase = 'over';
      events.push({ type: 'gameOver' });
      return;
    }
    const levelIndex = state.levelIndex;
    const lives = state.lives;
    loadLevel(state, levelIndex, state.score, lives);
    events.push({ type: 'respawn' });
  }

  function move(state, direction) {
    const delta = DIRECTIONS[direction];
    if (!delta) {
      return { ok: false, error: 'direction', events: [] };
    }
    if (state.phase === 'ready') {
      state.phase = 'playing';
    }
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }

    const target = {
      row: state.player.row + delta.row,
      col: state.player.col + delta.col
    };
    if (target.row < 0 || target.row >= ROWS || target.col < 0 || target.col >= COLS) {
      return { ok: false, error: 'wall', events: [] };
    }
    const tile = state.board[target.row][target.col];
    const previous = { ...state.player };
    const events = [];

    if (tile === '#') {
      return { ok: false, error: 'wall', events: [] };
    }
    if (tile === 'R' || tile === 'B' || tile === 'Y') {
      const color = DOORS[tile];
      if (state.keys[color] <= 0) {
        return { ok: false, error: 'locked', events: [] };
      }
      state.keys[color] -= 1;
      state.board[target.row][target.col] = '.';
    } else if (tile === 'r' || tile === 'b' || tile === 'y') {
      state.keys[tile] += 1;
      state.score += 10;
      state.board[target.row][target.col] = '.';
      events.push({ type: 'key', color: tile, keys: { ...state.keys }, score: state.score });
    } else if (tile === 'c') {
      state.chipsRemaining -= 1;
      state.score += 10;
      state.board[target.row][target.col] = '.';
      events.push({ type: 'chip', remaining: state.chipsRemaining, score: state.score });
      if (state.chipsRemaining === 0) {
        events.push({ type: 'exitOpen' });
      }
    } else if (tile === '~') {
      loseLife(state, 'water', events);
      return { ok: true, events, phase: state.phase, died: true };
    } else if (tile === '^') {
      loseLife(state, 'fire', events);
      return { ok: true, events, phase: state.phase, died: true };
    } else if (tile === 'E') {
      if (state.chipsRemaining > 0) {
        return { ok: false, error: 'chips', events: [] };
      }
      state.player = target;
      state.score += 100;
      state.phase = state.levelIndex >= LEVELS.length - 1 ? 'won' : 'levelclear';
      events.push({
        type: state.phase === 'won' ? 'win' : 'levelClear',
        score: state.score
      });
      state.lastMove = { from: previous, to: target };
      return { ok: true, events, phase: state.phase };
    }

    state.player = target;
    state.lastMove = { from: previous, to: { ...target } };
    return { ok: true, events, phase: state.phase };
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
      chips: state.chipsTotal - state.chipsRemaining,
      total: state.chipsTotal,
      chipsLeft: state.chipsRemaining,
      keys: { ...state.keys }
    };
  }

  window.ChipsCore = {
    COLS,
    ROWS,
    CELL,
    LEVELS,
    KEY_COLORS,
    create,
    move,
    nextLevel,
    counts
  };
})();
