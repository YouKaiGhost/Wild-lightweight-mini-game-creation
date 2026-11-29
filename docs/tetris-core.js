(function () {
  // Tetris core v0.1: pure board, piece, and line logic. No DOM and no timer.
  const COLS = 10;
  const ROWS = 18;
  const TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
  const LINE_SCORES = [0, 100, 300, 500, 800];

  const SHAPES = {
    I: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0]
    ],
    O: [
      [1, 1],
      [1, 1]
    ],
    T: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0]
    ],
    S: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0]
    ],
    Z: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0]
    ],
    J: [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0]
    ],
    L: [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0]
    ]
  };

  function emptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function cloneBoard(board) {
    return board.map((row) => row.slice());
  }

  function cloneMatrix(matrix) {
    return matrix.map((row) => row.slice());
  }

  function createBag(random) {
    const nextRandom = random || Math.random;
    const bag = TYPES.slice();
    for (let index = bag.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(nextRandom() * (index + 1));
      [bag[index], bag[swap]] = [bag[swap], bag[index]];
    }
    return bag;
  }

  function takeType(bag, random) {
    if (bag.length === 0) {
      bag.push(...createBag(random));
    }
    return bag.shift();
  }

  function createPiece(type) {
    const matrix = cloneMatrix(SHAPES[type]);
    return {
      type,
      matrix,
      row: 0,
      col: Math.floor((COLS - matrix[0].length) / 2)
    };
  }

  function rotateMatrix(matrix) {
    const size = matrix.length;
    const rotated = Array.from({ length: size }, () => Array(size).fill(0));
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        rotated[column][size - 1 - row] = matrix[row][column];
      }
    }
    return rotated;
  }

  function collides(board, piece) {
    for (let row = 0; row < piece.matrix.length; row += 1) {
      for (let column = 0; column < piece.matrix[row].length; column += 1) {
        if (!piece.matrix[row][column]) {
          continue;
        }
        const boardRow = piece.row + row;
        const boardColumn = piece.col + column;
        if (boardRow < 0 || boardRow >= ROWS || boardColumn < 0 || boardColumn >= COLS) {
          return true;
        }
        if (board[boardRow][boardColumn]) {
          return true;
        }
      }
    }
    return false;
  }

  function merge(board, piece) {
    const next = cloneBoard(board);
    for (let row = 0; row < piece.matrix.length; row += 1) {
      for (let column = 0; column < piece.matrix[row].length; column += 1) {
        if (piece.matrix[row][column]) {
          next[piece.row + row][piece.col + column] = piece.type;
        }
      }
    }
    return next;
  }

  function clearLines(board) {
    const remaining = board.filter((row) => row.some((cell) => cell === null));
    const cleared = ROWS - remaining.length;
    const empty = Array.from({ length: cleared }, () => Array(COLS).fill(null));
    return {
      board: empty.concat(remaining),
      lines: cleared
    };
  }

  function lineScore(lines, level) {
    return (LINE_SCORES[lines] || 0) * level;
  }

  window.TetrisCore = {
    COLS,
    ROWS,
    TYPES,
    SHAPES,
    LINE_SCORES,
    emptyBoard,
    cloneBoard,
    createBag,
    takeType,
    createPiece,
    rotateMatrix,
    collides,
    merge,
    clearLines,
    lineScore
  };
})();
