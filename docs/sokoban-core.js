(function () {
  // Sokoban v0.1: levels, box pushing, undo snapshots, and win detection. No DOM.
  const LEVELS = [
    [
      '#######',
      '#     #',
      '# .$@ #',
      '#     #',
      '#     #',
      '#######'
    ],
    [
      '########',
      '#      #',
      '# .$@  #',
      '#      #',
      '# .$@  #',
      '#      #',
      '########'
    ],
    [
      '########',
      '#  #   #',
      '# .$   #',
      '# .$@  #',
      '# .$   #',
      '#  #   #',
      '########'
    ],
    [
      '#########',
      '#       #',
      '#  .    #',
      '#       #',
      '#  $    #',
      '#  @    #',
      '#       #',
      '#########'
    ],
    [
      '#########',
      '#       #',
      '#  . .  #',
      '#       #',
      '#  $ $  #',
      '#   @   #',
      '#       #',
      '#########'
    ],
    [
      '##########',
      '#        #',
      '#  .  .  #',
      '#  #  #  #',
      '#  $  $  #',
      '#   @    #',
      '#        #',
      '##########'
    ],
    [
      '##########',
      '#        #',
      '#  . . . #',
      '#        #',
      '#  $ $ $ #',
      '#   @    #',
      '#        #',
      '##########'
    ]
  ];

  function key(row, col) {
    return `${row},${col}`;
  }

  function parse(level) {
    const walls = new Set();
    const goals = new Set();
    const boxes = new Set();
    let player = { row: 1, col: 1 };
    level.forEach((line, row) => {
      line.split('').forEach((cell, col) => {
        if (cell === '#') {
          walls.add(key(row, col));
        } else if (cell === '.') {
          goals.add(key(row, col));
        } else if (cell === '$') {
          boxes.add(key(row, col));
        } else if (cell === '*') {
          boxes.add(key(row, col));
          goals.add(key(row, col));
        } else if (cell === '@') {
          player = { row, col };
        } else if (cell === '+') {
          player = { row, col };
          goals.add(key(row, col));
        }
      });
    });
    return {
      rows: level.length,
      cols: level[0].length,
      walls,
      goals,
      boxes,
      player
    };
  }

  function snapshot(state) {
    return {
      boxes: new Set(state.boxes),
      player: { ...state.player },
      moves: state.moves,
      pushes: state.pushes,
      phase: state.phase
    };
  }

  function create(levelIndex) {
    const index = Math.max(0, Math.min(LEVELS.length - 1, Number.isInteger(levelIndex) ? levelIndex : 0));
    const parsed = parse(LEVELS[index]);
    return {
      levelIndex: index,
      rows: parsed.rows,
      cols: parsed.cols,
      walls: parsed.walls,
      goals: parsed.goals,
      boxes: parsed.boxes,
      player: parsed.player,
      moves: 0,
      pushes: 0,
      history: [],
      phase: 'ready'
    };
  }

  function isWall(state, row, col) {
    if (row < 0 || row >= state.rows || col < 0 || col >= state.cols) {
      return true;
    }
    return state.walls.has(key(row, col));
  }

  function boxAt(state, row, col) {
    return state.boxes.has(key(row, col));
  }

  function move(state, dr, dc) {
    if (state.phase === 'won') {
      return { moved: false, won: true };
    }
    const target = { row: state.player.row + dr, col: state.player.col + dc };
    if (isWall(state, target.row, target.col)) {
      return { moved: false, won: false };
    }

    let pushing = false;
    let pushedTo = null;
    if (boxAt(state, target.row, target.col)) {
      const beyond = { row: target.row + dr, col: target.col + dc };
      if (isWall(state, beyond.row, beyond.col) || boxAt(state, beyond.row, beyond.col)) {
        return { moved: false, won: false };
      }
      pushing = true;
      pushedTo = beyond;
    }

    state.history.push(snapshot(state));
    if (pushing) {
      state.boxes.delete(key(target.row, target.col));
      state.boxes.add(key(pushedTo.row, pushedTo.col));
      state.pushes += 1;
    }
    state.player = target;
    state.moves += 1;
    state.phase = 'playing';

    const won = state.boxes.size === state.goals.size
      && Array.from(state.boxes).every((box) => state.goals.has(box));
    if (won) {
      state.phase = 'won';
    }
    return { moved: true, won };
  }

  function undo(state) {
    if (state.history.length === 0) {
      return false;
    }
    const previous = state.history.pop();
    state.boxes = previous.boxes;
    state.player = previous.player;
    state.moves = previous.moves;
    state.pushes = previous.pushes;
    state.phase = previous.phase;
    return true;
  }

  function reset(state) {
    return create(state.levelIndex);
  }

  function loadLevel(index) {
    return create(index);
  }

  function boxesOnGoals(state) {
    return Array.from(state.boxes).filter((box) => state.goals.has(box)).length;
  }

  window.SokobanCore = {
    LEVELS,
    create,
    reset,
    loadLevel,
    move,
    undo,
    isWall,
    boxAt,
    boxesOnGoals,
    key
  };
})();
