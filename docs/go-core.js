(function () {
  // Go rules v0.1: board, groups, captures, simple ko, passes, area score. No DOM.
  const EMPTY = 0;
  const BLACK = 1;
  const WHITE = 2;
  const KOMI = 7.5;
  const SIZES = [9, 13, 19];
  const LETTERS = 'ABCDEFGHJKLMNOPQRST';

  function other(color) {
    return color === BLACK ? WHITE : BLACK;
  }

  function create(size) {
    const boardSize = SIZES.includes(size) ? size : 9;
    return {
      size: boardSize,
      board: new Array(boardSize * boardSize).fill(EMPTY),
      turn: BLACK,
      passes: 0,
      ko: null,
      captures: { [BLACK]: 0, [WHITE]: 0 },
      moves: 0,
      lastMove: null,
      phase: 'playing',
      score: null
    };
  }

  function clone(state) {
    return {
      ...state,
      board: state.board.slice(),
      captures: { ...state.captures },
      lastMove: state.lastMove ? { ...state.lastMove } : null,
      score: state.score ? { ...state.score } : null
    };
  }

  function indexOf(size, row, column) {
    return row * size + column;
  }

  function inBounds(size, row, column) {
    return row >= 0 && row < size && column >= 0 && column < size;
  }

  function neighborsOf(size, index) {
    const row = Math.floor(index / size);
    const column = index % size;
    const result = [];
    if (row > 0) result.push(index - size);
    if (row < size - 1) result.push(index + size);
    if (column > 0) result.push(index - 1);
    if (column < size - 1) result.push(index + 1);
    return result;
  }

  function groupAt(board, size, start) {
    const color = board[start];
    const stones = [];
    const liberties = new Set();
    const seen = new Set([start]);
    const queue = [start];

    while (queue.length > 0) {
      const current = queue.pop();
      stones.push(current);
      neighborsOf(size, current).forEach((neighbor) => {
        if (board[neighbor] === EMPTY) {
          liberties.add(neighbor);
        } else if (board[neighbor] === color && !seen.has(neighbor)) {
          seen.add(neighbor);
          queue.push(neighbor);
        }
      });
    }

    return { color, stones, liberties };
  }

  function play(state, row, column) {
    if (state.phase !== 'playing') {
      return { ok: false, reason: 'over' };
    }
    if (!inBounds(state.size, row, column)) {
      return { ok: false, reason: 'outside' };
    }

    const point = indexOf(state.size, row, column);
    if (state.board[point] !== EMPTY) {
      return { ok: false, reason: 'occupied' };
    }
    if (state.ko === point) {
      return { ok: false, reason: 'ko' };
    }

    const color = state.turn;
    const opponent = other(color);
    const board = state.board.slice();
    board[point] = color;

    const capturedPoints = [];
    const checked = new Set();
    neighborsOf(state.size, point).forEach((neighbor) => {
      if (board[neighbor] !== opponent || checked.has(neighbor)) {
        return;
      }
      const group = groupAt(board, state.size, neighbor);
      group.stones.forEach((stone) => checked.add(stone));
      if (group.liberties.size === 0) {
        group.stones.forEach((stone) => {
          board[stone] = EMPTY;
          capturedPoints.push(stone);
        });
      }
    });

    const own = groupAt(board, state.size, point);
    if (own.liberties.size === 0) {
      return { ok: false, reason: 'suicide' };
    }

    let ko = null;
    if (capturedPoints.length === 1 && own.stones.length === 1 && own.liberties.size === 1) {
      ko = capturedPoints[0];
    }

    const next = clone(state);
    next.board = board;
    next.turn = opponent;
    next.passes = 0;
    next.ko = ko;
    next.captures[color] += capturedPoints.length;
    next.moves += 1;
    next.lastMove = { row, column, color, point };

    return {
      ok: true,
      state: next,
      captured: capturedPoints.length,
      capturedPoints,
      ko
    };
  }

  function pass(state) {
    const next = clone(state);
    next.turn = other(state.turn);
    next.passes = state.passes + 1;
    next.ko = null;
    next.moves += 1;
    next.lastMove = null;

    if (next.passes >= 2) {
      next.phase = 'over';
      next.score = score(next);
    }

    return next;
  }

  function score(state) {
    const { size, board } = state;
    let blackArea = 0;
    let whiteArea = 0;
    const visited = new Array(board.length).fill(false);

    for (let start = 0; start < board.length; start += 1) {
      if (board[start] === BLACK) {
        blackArea += 1;
        continue;
      }
      if (board[start] === WHITE) {
        whiteArea += 1;
        continue;
      }
      if (visited[start]) {
        continue;
      }

      const region = [];
      const border = new Set();
      const queue = [start];
      visited[start] = true;

      while (queue.length > 0) {
        const current = queue.pop();
        region.push(current);
        neighborsOf(size, current).forEach((neighbor) => {
          if (board[neighbor] === EMPTY && !visited[neighbor]) {
            visited[neighbor] = true;
            queue.push(neighbor);
          } else if (board[neighbor] !== EMPTY) {
            border.add(board[neighbor]);
          }
        });
      }

      if (border.size === 1 && border.has(BLACK)) {
        blackArea += region.length;
      } else if (border.size === 1 && border.has(WHITE)) {
        whiteArea += region.length;
      }
    }

    const whiteTotal = whiteArea + KOMI;
    let winner = 0;
    let margin = 0;
    if (blackArea > whiteTotal + 1e-9) {
      winner = BLACK;
      margin = blackArea - whiteTotal;
    } else if (whiteTotal > blackArea + 1e-9) {
      winner = WHITE;
      margin = whiteTotal - blackArea;
    }

    return {
      blackArea,
      whiteArea,
      komi: KOMI,
      whiteTotal,
      winner,
      margin: Math.round(margin * 10) / 10
    };
  }

  function isEye(state, row, column, color) {
    const point = indexOf(state.size, row, column);
    if (state.board[point] !== EMPTY) {
      return false;
    }

    const neighbors = neighborsOf(state.size, point);
    if (neighbors.some((neighbor) => state.board[neighbor] !== color)) {
      return false;
    }

    let opponentCorners = 0;
    for (let dr = -1; dr <= 1; dr += 2) {
      for (let dc = -1; dc <= 1; dc += 2) {
        const r = row + dr;
        const c = column + dc;
        if (inBounds(state.size, r, c)
          && state.board[indexOf(state.size, r, c)] === other(color)) {
          opponentCorners += 1;
        }
      }
    }
    return opponentCorners <= 1;
  }

  function coord(row, column, size) {
    return `${LETTERS[column]}${size - row}`;
  }

  function starPoints(size) {
    const lines = size === 9 ? [2, 4, 6] : (size === 13 ? [3, 6, 9] : [3, 9, 15]);
    if (size === 19) {
      const points = [];
      lines.forEach((row) => {
        lines.forEach((column) => {
          points.push({ row, column });
        });
      });
      return points;
    }
    return [
      { row: lines[0], column: lines[0] },
      { row: lines[0], column: lines[2] },
      { row: lines[1], column: lines[1] },
      { row: lines[2], column: lines[0] },
      { row: lines[2], column: lines[2] }
    ];
  }

  window.GoCore = {
    EMPTY,
    BLACK,
    WHITE,
    KOMI,
    SIZES,
    create,
    clone,
    play,
    pass,
    score,
    groupAt,
    neighborsOf,
    isEye,
    coord,
    starPoints,
    indexOf,
    other,
    inBounds
  };
})();
