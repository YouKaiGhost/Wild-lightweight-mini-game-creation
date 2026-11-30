(function () {
  // Gomoku rules v0.1: 15 x 15 freestyle five-in-a-row. No DOM.
  const SIZE = 15;
  const EMPTY = 0;
  const BLACK = 1;
  const WHITE = 2;
  const LETTERS = 'ABCDEFGHJKLMNOP';
  const DIRECTIONS = [
    { dr: 0, dc: 1 },
    { dr: 1, dc: 0 },
    { dr: 1, dc: 1 },
    { dr: 1, dc: -1 }
  ];

  function other(color) {
    return color === BLACK ? WHITE : BLACK;
  }

  function create() {
    return {
      size: SIZE,
      board: new Array(SIZE * SIZE).fill(EMPTY),
      turn: BLACK,
      phase: 'playing',
      winner: 0,
      draw: false,
      winLine: [],
      moves: 0,
      lastMove: null
    };
  }

  function clone(state) {
    return {
      ...state,
      board: state.board.slice(),
      winLine: state.winLine.slice(),
      lastMove: state.lastMove ? { ...state.lastMove } : null
    };
  }

  function indexOf(row, column) {
    return row * SIZE + column;
  }

  function inBounds(row, column) {
    return row >= 0 && row < SIZE && column >= 0 && column < SIZE;
  }

  function winningLineAt(board, size, row, column) {
    const color = board[row * size + column];
    if (color === EMPTY) {
      return [];
    }

    for (let index = 0; index < DIRECTIONS.length; index += 1) {
      const { dr, dc } = DIRECTIONS[index];
      const line = [{ row, column }];

      for (let sign = -1; sign <= 1; sign += 2) {
        let r = row + dr * sign;
        let c = column + dc * sign;
        while (r >= 0 && r < size && c >= 0 && c < size && board[r * size + c] === color) {
          if (sign < 0) {
            line.unshift({ row: r, column: c });
          } else {
            line.push({ row: r, column: c });
          }
          r += dr * sign;
          c += dc * sign;
        }
      }

      if (line.length >= 5) {
        return line;
      }
    }

    return [];
  }

  function wouldWin(board, size, row, column, color) {
    const copy = board.slice();
    copy[row * size + column] = color;
    return winningLineAt(copy, size, row, column).length >= 5;
  }

  function place(state, row, column) {
    if (state.phase !== 'playing') {
      return { ok: false, reason: 'over' };
    }
    if (!inBounds(row, column)) {
      return { ok: false, reason: 'outside' };
    }
    if (state.board[indexOf(row, column)] !== EMPTY) {
      return { ok: false, reason: 'occupied' };
    }

    const color = state.turn;
    const next = clone(state);
    next.board[indexOf(row, column)] = color;
    next.moves += 1;
    next.lastMove = { row, column, color };

    const line = winningLineAt(next.board, SIZE, row, column);
    if (line.length >= 5) {
      next.phase = 'over';
      next.winner = color;
      next.winLine = line;
    } else if (next.moves >= SIZE * SIZE) {
      next.phase = 'over';
      next.winner = 0;
      next.draw = true;
    } else {
      next.turn = other(color);
    }

    return {
      ok: true,
      state: next,
      win: line.length >= 5,
      draw: next.draw,
      line
    };
  }

  function coord(row, column) {
    return `${LETTERS[column]}${SIZE - row}`;
  }

  function starPoints() {
    return [
      { row: 3, column: 3 },
      { row: 3, column: 11 },
      { row: 7, column: 7 },
      { row: 11, column: 3 },
      { row: 11, column: 11 }
    ];
  }

  window.GomokuCore = {
    SIZE,
    EMPTY,
    BLACK,
    WHITE,
    create,
    clone,
    place,
    coord,
    winningLineAt,
    wouldWin,
    starPoints,
    indexOf,
    inBounds,
    other
  };
})();
