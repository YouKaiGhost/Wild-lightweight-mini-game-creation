(function () {
  // 2048 core v0.1: pure board logic, no DOM.
  const SIZE = 4;
  const WIN = 2048;

  function emptyBoard() {
    return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  }

  function cloneBoard(board) {
    return board.map((row) => row.slice());
  }

  function spawnTile(board, random) {
    const nextRandom = random || Math.random;
    const empty = [];

    for (let row = 0; row < SIZE; row += 1) {
      for (let column = 0; column < SIZE; column += 1) {
        if (board[row][column] === 0) {
          empty.push({ row, column });
        }
      }
    }

    if (empty.length === 0) {
      return null;
    }

    const cell = empty[Math.floor(nextRandom() * empty.length)];
    const value = nextRandom() < 0.9 ? 2 : 4;
    board[cell.row][cell.column] = value;
    return { row: cell.row, column: cell.column, value };
  }

  function slideLine(line) {
    const values = line.filter((value) => value !== 0);
    let gained = 0;

    for (let index = 0; index < values.length - 1; index += 1) {
      if (values[index] === values[index + 1]) {
        values[index] *= 2;
        gained += values[index];
        values.splice(index + 1, 1);
      }
    }

    while (values.length < SIZE) {
      values.push(0);
    }

    return {
      line: values,
      gained,
      moved: values.some((value, index) => value !== line[index])
    };
  }

  function extractLine(board, direction, index) {
    if (direction === 'left') {
      return board[index].slice();
    }
    if (direction === 'right') {
      return board[index].slice().reverse();
    }
    if (direction === 'up') {
      return board.map((row) => row[index]);
    }
    return board.map((row) => row[index]).reverse();
  }

  function writeLine(board, direction, index, line) {
    if (direction === 'left') {
      board[index] = line.slice();
      return;
    }
    if (direction === 'right') {
      board[index] = line.slice().reverse();
      return;
    }
    for (let row = 0; row < SIZE; row += 1) {
      const source = direction === 'up' ? row : SIZE - 1 - row;
      board[source][index] = line[row];
    }
  }

  function move(board, direction) {
    const next = cloneBoard(board);
    let gained = 0;
    let moved = false;

    for (let index = 0; index < SIZE; index += 1) {
      const result = slideLine(extractLine(next, direction, index));
      writeLine(next, direction, index, result.line);
      gained += result.gained;
      moved = moved || result.moved;
    }

    return { board: next, gained, moved };
  }

  function canMove(board) {
    for (let row = 0; row < SIZE; row += 1) {
      for (let column = 0; column < SIZE; column += 1) {
        if (board[row][column] === 0) {
          return true;
        }
        if (column + 1 < SIZE && board[row][column] === board[row][column + 1]) {
          return true;
        }
        if (row + 1 < SIZE && board[row][column] === board[row + 1][column]) {
          return true;
        }
      }
    }
    return false;
  }

  function hasWon(board) {
    return board.some((row) => row.some((value) => value >= WIN));
  }

  function maxTile(board) {
    return board.reduce((max, row) => Math.max(max, ...row), 0);
  }

  window.Game2048 = {
    SIZE,
    WIN,
    emptyBoard,
    cloneBoard,
    spawnTile,
    slideLine,
    move,
    canMove,
    hasWon,
    maxTile
  };
})();
