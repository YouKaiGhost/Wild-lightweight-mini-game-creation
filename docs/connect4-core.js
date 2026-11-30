(function () {
  // Connect Four core v0.1: pure board logic, no DOM and no search.
  const ROWS = 6;
  const COLS = 7;
  const RED = 'red';
  const YELLOW = 'yellow';
  const DIRECTIONS = [[0, 1], [1, 0], [1, 1], [1, -1]];

  function emptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function cloneBoard(board) {
    return board.map((row) => row.slice());
  }

  function otherColor(color) {
    return color === RED ? YELLOW : RED;
  }

  function inBounds(row, column) {
    return row >= 0 && row < ROWS && column >= 0 && column < COLS;
  }

  function dropRow(board, column) {
    if (column < 0 || column >= COLS) {
      return -1;
    }
    for (let row = ROWS - 1; row >= 0; row -= 1) {
      if (!board[row][column]) {
        return row;
      }
    }
    return -1;
  }

  function drop(board, column, color) {
    const row = dropRow(board, column);
    if (row < 0) {
      return null;
    }
    const next = cloneBoard(board);
    next[row][column] = color;
    return { board: next, row, column };
  }

  function winningCells(board, row, column) {
    const color = board[row][column];
    if (!color) {
      return null;
    }

    for (let index = 0; index < DIRECTIONS.length; index += 1) {
      const [dr, dc] = DIRECTIONS[index];
      const cells = [{ row, column }];
      let stepRow = row + dr;
      let stepColumn = column + dc;

      while (inBounds(stepRow, stepColumn) && board[stepRow][stepColumn] === color) {
        cells.push({ row: stepRow, column: stepColumn });
        stepRow += dr;
        stepColumn += dc;
      }

      stepRow = row - dr;
      stepColumn = column - dc;
      while (inBounds(stepRow, stepColumn) && board[stepRow][stepColumn] === color) {
        cells.unshift({ row: stepRow, column: stepColumn });
        stepRow -= dr;
        stepColumn -= dc;
      }

      if (cells.length >= 4) {
        return cells;
      }
    }

    return null;
  }

  function isFull(board) {
    for (let row = 0; row < ROWS; row += 1) {
      for (let column = 0; column < COLS; column += 1) {
        if (!board[row][column]) {
          return false;
        }
      }
    }
    return true;
  }

  function legalColumns(board) {
    const columns = [];
    for (let column = 0; column < COLS; column += 1) {
      if (dropRow(board, column) >= 0) {
        columns.push(column);
      }
    }
    return columns;
  }

  window.Connect4Core = {
    ROWS,
    COLS,
    RED,
    YELLOW,
    emptyBoard,
    cloneBoard,
    otherColor,
    dropRow,
    drop,
    winningCells,
    isFull,
    legalColumns
  };
})();
