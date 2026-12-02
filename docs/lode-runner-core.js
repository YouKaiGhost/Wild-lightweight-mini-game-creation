(function () {
  // Lode Runner v0.1: turn-based interpretation with ladders, gold, one guard, and diggable walls. No DOM.
  const COLS = 15;
  const ROWS = 11;
  const CELL = 48;
  const TOP = 96;
  const LEVELS = [
    [
      '###############',
      '#P...=......$.#',
      '#.$..=........#',
      '#....=........#',
      '#....=......$.#',
      '#....=....#...#',
      '#..G.=....#.$.#',
      '#....=....#...#',
      '#....=........#',
      '#....=......E.#',
      '###############'
    ],
    [
      '###############',
      '#P...-....$...#',
      '#.$..-....#...#',
      '#....-....#...#',
      '#..G.-....#.$.#',
      '#....-....#...#',
      '#....-....#...#',
      '#....-....#...#',
      '#....-........#',
      '#....-......E.#',
      '###############'
    ],
    [
      '###############',
      '#P...=....$...#',
      '#.$..=....#...#',
      '#....=....#.$.#',
      '#....=....#...#',
      '#..G.=....#...#',
      '#....=....#...#',
      '#....=..$.#.$.#',
      '#....=....#...#',
      '#....=......E.#',
      '###############'
    ]
  ];
  const DIRECTIONS = [
    { key: 'up', row: -1, col: 0 },
    { key: 'down', row: 1, col: 0 },
    { key: 'left', row: 0, col: -1 },
    { key: 'right', row: 0, col: 1 }
  ];

  function key(row, col) {
    return `${row},${col}`;
  }

  function parse(level) {
    const tiles = level.map((line) => line.split(''));
    let player = { row: 1, col: 1 };
    let guard = { row: 1, col: 1 };
    let exit = { row: 1, col: 1 };
    const golds = new Set();
    tiles.forEach((row, rowIndex) => {
      row.forEach((tile, colIndex) => {
        if (tile === 'P') {
          player = { row: rowIndex, col: colIndex };
          tiles[rowIndex][colIndex] = '.';
        } else if (tile === 'G') {
          guard = { row: rowIndex, col: colIndex };
          tiles[rowIndex][colIndex] = '.';
        } else if (tile === '$') {
          golds.add(key(rowIndex, colIndex));
        } else if (tile === 'E') {
          exit = { row: rowIndex, col: colIndex };
        }
      });
    });
    return {
      tiles,
      player,
      guard,
      startPlayer: { ...player },
      startGuard: { ...guard },
      exit,
      golds
    };
  }

  function create(levelIndex) {
    const level = Math.max(0, Math.min(LEVELS.length - 1, Number.isInteger(levelIndex) ? levelIndex : 0));
    const parsed = parse(LEVELS[level]);
    return {
      levelIndex: level,
      phase: 'ready',
      score: 0,
      lives: 3,
      moves: 0,
      digs: 0,
      turn: 0,
      tiles: parsed.tiles,
      player: parsed.player,
      guard: parsed.guard,
      startPlayer: parsed.startPlayer,
      startGuard: parsed.startGuard,
      exit: parsed.exit,
      golds: parsed.golds,
      holes: new Map(),
      lastEvent: ''
    };
  }

  function tileAt(state, row, col) {
    if (state.holes.has(key(row, col))) {
      return 'H';
    }
    return state.tiles[row][col];
  }

  function climbable(tile) {
    return tile === '=' || tile === '-';
  }

  function inBounds(row, col) {
    return row >= 0 && row < ROWS && col >= 0 && col < COLS;
  }

  function canEnter(state, row, col, isGuard, from) {
    if (!inBounds(row, col)) {
      return false;
    }
    const tile = tileAt(state, row, col);
    if (tile === '#' || (tile === 'H' && isGuard)) {
      return false;
    }
    if (!isGuard && tile === 'E' && state.golds.size > 0) {
      return false;
    }
    const actor = from || (isGuard ? state.guard : state.player);
    if (row !== actor.row && col === actor.col) {
      const current = tileAt(state, actor.row, actor.col);
      if (!climbable(current) && !climbable(tile)) {
        return false;
      }
    }
    return true;
  }

  function findPath(state, from, to) {
    const queue = [from];
    const previous = new Map();
    const seen = new Set([key(from.row, from.col)]);
    let found = false;
    while (queue.length > 0 && !found) {
      const current = queue.shift();
      for (let index = 0; index < DIRECTIONS.length; index += 1) {
        const dir = DIRECTIONS[index];
        const next = { row: current.row + dir.row, col: current.col + dir.col };
        const nextKey = key(next.row, next.col);
        if (seen.has(nextKey) || !canEnter(state, next.row, next.col, true, current)) {
          continue;
        }
        seen.add(nextKey);
        previous.set(nextKey, key(current.row, current.col));
        if (next.row === to.row && next.col === to.col) {
          found = true;
          break;
        }
        queue.push(next);
      }
    }
    if (!found) {
      return [];
    }
    const path = [to];
    let cursor = key(to.row, to.col);
    while (cursor !== key(from.row, from.col)) {
      const prev = previous.get(cursor);
      if (!prev) {
        return [];
      }
      const parts = prev.split(',').map(Number);
      path.push({ row: parts[0], col: parts[1] });
      cursor = prev;
    }
    path.reverse();
    return path;
  }

  function loseLife(state) {
    state.lives -= 1;
    state.lastEvent = 'caught';
    if (state.lives <= 0) {
      state.phase = 'over';
      return;
    }
    state.player = { ...state.startPlayer };
    state.guard = { ...state.startGuard };
    state.holes.clear();
    state.phase = 'playing';
  }

  function guardTurn(state) {
    if (state.golds.size === 0 && state.player.row === state.exit.row
      && state.player.col === state.exit.col) {
      return;
    }
    const path = findPath(state, state.guard, state.player);
    if (path.length > 1) {
      state.guard = path[1];
      if (state.guard.row === state.player.row && state.guard.col === state.player.col) {
        loseLife(state);
      }
    }
  }

  function decrementHoles(state) {
    Array.from(state.holes.keys()).forEach((holeKey) => {
      const ttl = state.holes.get(holeKey);
      const parts = holeKey.split(',').map(Number);
      const playerHere = state.player.row === parts[0] && state.player.col === parts[1];
      if (ttl <= 1 && !playerHere) {
        state.holes.delete(holeKey);
      } else {
        state.holes.set(holeKey, ttl - 1);
      }
    });
  }

  function afterPlayerAction(state) {
    state.turn += 1;
    if (state.turn % 2 === 0) {
      guardTurn(state);
    }
    if (state.phase === 'playing') {
      decrementHoles(state);
    }
  }

  function move(state, direction) {
    if (state.phase !== 'ready' && state.phase !== 'playing') {
      return { moved: false, won: false, lost: false };
    }
    const delta = DIRECTIONS.find((dir) => dir.key === direction);
    if (!delta) {
      return { moved: false, won: false, lost: false };
    }
    const next = {
      row: state.player.row + delta.row,
      col: state.player.col + delta.col
    };
    if (!canEnter(state, next.row, next.col, false)) {
      return { moved: false, won: false, lost: false };
    }

    if (state.phase === 'ready') {
      state.phase = 'playing';
    }
    state.player = next;
    state.moves += 1;

    const goldKey = key(next.row, next.col);
    if (state.golds.has(goldKey)) {
      state.golds.delete(goldKey);
      state.score += 50;
      state.lastEvent = 'gold';
    }

    if (next.row === state.exit.row && next.col === state.exit.col && state.golds.size === 0) {
      state.score += 100;
      state.phase = state.levelIndex >= LEVELS.length - 1 ? 'won' : 'levelclear';
      return { moved: true, won: state.phase === 'won', lost: false };
    }

    if (state.player.row === state.guard.row && state.player.col === state.guard.col) {
      loseLife(state);
      return { moved: true, won: false, lost: true };
    }

    afterPlayerAction(state);
    return {
      moved: true,
      won: state.phase === 'won',
      lost: state.phase === 'over',
      levelClear: state.phase === 'levelclear'
    };
  }

  function dig(state, side) {
    if (state.phase !== 'ready' && state.phase !== 'playing') {
      return { dug: false, won: false, lost: false };
    }
    const dir = DIRECTIONS.find((item) => item.key === side);
    if (!dir) {
      return { dug: false, won: false, lost: false };
    }
    const target = {
      row: state.player.row + dir.row,
      col: state.player.col + dir.col
    };
    if (!inBounds(target.row, target.col) || state.tiles[target.row][target.col] !== '#') {
      return { dug: false, won: false, lost: false };
    }
    if (state.phase === 'ready') {
      state.phase = 'playing';
    }
    state.holes.set(key(target.row, target.col), 4);
    state.digs += 1;
    state.moves += 1;
    state.lastEvent = 'dig';
    afterPlayerAction(state);
    return {
      dug: true,
      won: state.phase === 'won',
      lost: state.phase === 'over',
      levelClear: state.phase === 'levelclear'
    };
  }

  function nextLevel(state) {
    if (state.phase !== 'levelclear') {
      return false;
    }
    const levelIndex = state.levelIndex + 1;
    const parsed = parse(LEVELS[levelIndex]);
    state.levelIndex = levelIndex;
    state.tiles = parsed.tiles;
    state.player = { ...parsed.player };
    state.guard = { ...parsed.guard };
    state.startPlayer = { ...parsed.startPlayer };
    state.startGuard = { ...parsed.startGuard };
    state.exit = parsed.exit;
    state.golds = parsed.golds;
    state.holes.clear();
    state.phase = 'playing';
    state.lastEvent = '';
    return true;
  }

  function goldLeft(state) {
    return state.golds.size;
  }

  window.LodeRunnerCore = {
    COLS,
    ROWS,
    CELL,
    TOP,
    LEVELS,
    create,
    move,
    dig,
    nextLevel,
    canEnter,
    findPath,
    goldLeft,
    tileAt,
    key
  };
})();
