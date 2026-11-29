(function () {
  // Xiangqi rules v0.2: pure board logic, no DOM and no search.
  // Board rows run top (0) to bottom (9); red starts at the bottom.
  const ROWS = 10;
  const COLS = 9;
  const RED = 'red';
  const BLACK = 'black';

  const BACK_RANK = ['R', 'H', 'E', 'A', 'K', 'A', 'E', 'H', 'R'];

  function piece(type, color) {
    return { type, color };
  }

  function emptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function initialBoard() {
    const board = emptyBoard();

    BACK_RANK.forEach((type, column) => {
      board[0][column] = piece(type, BLACK);
      board[9][column] = piece(type, RED);
    });

    board[2][1] = piece('C', BLACK);
    board[2][7] = piece('C', BLACK);
    board[7][1] = piece('C', RED);
    board[7][7] = piece('C', RED);

    [0, 2, 4, 6, 8].forEach((column) => {
      board[3][column] = piece('P', BLACK);
      board[6][column] = piece('P', RED);
    });

    return board;
  }

  function cloneBoard(board) {
    return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
  }

  function inBounds(row, column) {
    return row >= 0 && row < ROWS && column >= 0 && column < COLS;
  }

  function otherColor(color) {
    return color === RED ? BLACK : RED;
  }

  function inPalace(color, row, column) {
    if (column < 3 || column > 5) {
      return false;
    }
    return color === RED ? row >= 7 : row <= 2;
  }

  function crossedRiver(color, row) {
    return color === RED ? row <= 4 : row >= 5;
  }

  function onOwnSide(color, row) {
    return color === RED ? row >= 5 : row <= 4;
  }

  function findGeneral(board, color) {
    for (let row = 0; row < ROWS; row += 1) {
      for (let column = 0; column < COLS; column += 1) {
        const current = board[row][column];
        if (current && current.type === 'K' && current.color === color) {
          return { row, column };
        }
      }
    }
    return null;
  }

  function pseudoMoves(board, row, column) {
    const current = board[row][column];
    if (!current) {
      return [];
    }

    const moves = [];
    const add = (targetRow, targetColumn) => {
      if (!inBounds(targetRow, targetColumn)) {
        return false;
      }
      const target = board[targetRow][targetColumn];
      if (target && target.color === current.color) {
        return false;
      }
      moves.push({
        from: { row, column },
        to: { row: targetRow, column: targetColumn }
      });
      return !target;
    };

    if (current.type === 'K') {
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => {
        const nextRow = row + dr;
        const nextColumn = column + dc;
        if (inPalace(current.color, nextRow, nextColumn)) {
          add(nextRow, nextColumn);
        }
      });
    } else if (current.type === 'A') {
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([dr, dc]) => {
        const nextRow = row + dr;
        const nextColumn = column + dc;
        if (inPalace(current.color, nextRow, nextColumn)) {
          add(nextRow, nextColumn);
        }
      });
    } else if (current.type === 'E') {
      [[-2, -2], [-2, 2], [2, -2], [2, 2]].forEach(([dr, dc]) => {
        const nextRow = row + dr;
        const nextColumn = column + dc;
        if (!inBounds(nextRow, nextColumn) || !onOwnSide(current.color, nextRow)) {
          return;
        }
        const eyeRow = row + dr / 2;
        const eyeColumn = column + dc / 2;
        if (!board[eyeRow][eyeColumn]) {
          add(nextRow, nextColumn);
        }
      });
    } else if (current.type === 'H') {
      [[-2, -1], [-2, 1], [2, -1], [2, 1], [-1, -2], [1, -2], [-1, 2], [1, 2]].forEach(([dr, dc]) => {
        const legRow = row + (Math.abs(dr) === 2 ? dr / 2 : 0);
        const legColumn = column + (Math.abs(dc) === 2 ? dc / 2 : 0);
        if (inBounds(row + dr, column + dc) && !board[legRow][legColumn]) {
          add(row + dr, column + dc);
        }
      });
    } else if (current.type === 'R') {
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => {
        let nextRow = row + dr;
        let nextColumn = column + dc;
        while (inBounds(nextRow, nextColumn)) {
          const target = board[nextRow][nextColumn];
          if (!target) {
            add(nextRow, nextColumn);
          } else {
            if (target.color !== current.color) {
              add(nextRow, nextColumn);
            }
            break;
          }
          nextRow += dr;
          nextColumn += dc;
        }
      });
    } else if (current.type === 'C') {
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => {
        let nextRow = row + dr;
        let nextColumn = column + dc;
        let screen = false;

        while (inBounds(nextRow, nextColumn)) {
          const target = board[nextRow][nextColumn];

          if (!screen) {
            if (!target) {
              add(nextRow, nextColumn);
            } else {
              screen = true;
            }
          } else if (target) {
            if (target.color !== current.color) {
              add(nextRow, nextColumn);
            }
            break;
          }

          nextRow += dr;
          nextColumn += dc;
        }
      });
    } else if (current.type === 'P') {
      const forward = current.color === RED ? -1 : 1;
      add(row + forward, column);
      if (crossedRiver(current.color, row)) {
        add(row, column - 1);
        add(row, column + 1);
      }
    }

    return moves;
  }

  function isGeneralsFacing(board) {
    const red = findGeneral(board, RED);
    const black = findGeneral(board, BLACK);
    if (!red || !black || red.column !== black.column) {
      return false;
    }

    const start = Math.min(red.row, black.row) + 1;
    const end = Math.max(red.row, black.row);
    for (let row = start; row < end; row += 1) {
      if (board[row][red.column]) {
        return false;
      }
    }
    return true;
  }

  // Directed attack scan. This is much cheaper than generating every enemy
  // move just to ask whether one square is attacked.
  function isAttacked(board, row, column, byColor) {
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];

    for (let index = 0; index < directions.length; index += 1) {
      const dr = directions[index][0];
      const dc = directions[index][1];
      let nextRow = row + dr;
      let nextColumn = column + dc;
      let screens = 0;

      while (inBounds(nextRow, nextColumn)) {
        const current = board[nextRow][nextColumn];
        if (current) {
          if (screens === 0) {
            if (current.color === byColor && current.type === 'R') {
              return true;
            }
            screens = 1;
          } else {
            if (current.color === byColor && current.type === 'C') {
              return true;
            }
            break;
          }
        }
        nextRow += dr;
        nextColumn += dc;
      }
    }

    const horseJumps = [
      [-2, -1, 1, 0], [-2, 1, 1, 0], [2, -1, -1, 0], [2, 1, -1, 0],
      [-1, -2, 0, 1], [1, -2, 0, 1], [-1, 2, 0, -1], [1, 2, 0, -1]
    ];
    for (let index = 0; index < horseJumps.length; index += 1) {
      const jump = horseJumps[index];
      const horseRow = row + jump[0];
      const horseColumn = column + jump[1];
      if (!inBounds(horseRow, horseColumn)) {
        continue;
      }
      const current = board[horseRow][horseColumn];
      if (current && current.color === byColor && current.type === 'H') {
        const legRow = horseRow + jump[2];
        const legColumn = horseColumn + jump[3];
        if (!board[legRow][legColumn]) {
          return true;
        }
      }
    }

    const forward = byColor === RED ? 1 : -1;
    const forwardRow = row + forward;
    if (inBounds(forwardRow, column)) {
      const current = board[forwardRow][column];
      if (current && current.color === byColor && current.type === 'P') {
        return true;
      }
    }
    if (crossedRiver(byColor, row)) {
      [-1, 1].forEach((dc) => {
        const sideColumn = column + dc;
        if (inBounds(row, sideColumn)) {
          const current = board[row][sideColumn];
          if (current && current.color === byColor && current.type === 'P') {
            return true;
          }
        }
      });
    }

    for (let index = 0; index < directions.length; index += 1) {
      const dr = directions[index][0];
      const dc = directions[index][1];
      const kingRow = row + dr;
      const kingColumn = column + dc;
      if (inBounds(kingRow, kingColumn)) {
        const current = board[kingRow][kingColumn];
        if (current && current.color === byColor && current.type === 'K') {
          return true;
        }
      }
    }

    if (inPalace(byColor, row, column)) {
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([dr, dc]) => {
        const advisorRow = row + dr;
        const advisorColumn = column + dc;
        if (inBounds(advisorRow, advisorColumn)) {
          const current = board[advisorRow][advisorColumn];
          if (current && current.color === byColor && current.type === 'A') {
            return true;
          }
        }
      });
    }

    if (onOwnSide(byColor, row)) {
      [[-2, -2], [-2, 2], [2, -2], [2, 2]].forEach(([dr, dc]) => {
        const elephantRow = row + dr;
        const elephantColumn = column + dc;
        if (!inBounds(elephantRow, elephantColumn)) {
          return;
        }
        const current = board[elephantRow][elephantColumn];
        if (current && current.color === byColor && current.type === 'E') {
          const eyeRow = row + dr / 2;
          const eyeColumn = column + dc / 2;
          if (!board[eyeRow][eyeColumn]) {
            return true;
          }
        }
      });
    }

    return false;
  }

  function isInCheck(board, color) {
    const general = findGeneral(board, color);
    if (!general) {
      return true;
    }
    if (isGeneralsFacing(board)) {
      return true;
    }

    return isAttacked(board, general.row, general.column, otherColor(color));
  }

  function applyMove(board, move) {
    const next = cloneBoard(board);
    next[move.to.row][move.to.column] = next[move.from.row][move.from.column];
    next[move.from.row][move.from.column] = null;
    return next;
  }

  function legalMovesForPiece(board, row, column) {
    const current = board[row][column];
    if (!current) {
      return [];
    }
    return pseudoMoves(board, row, column).filter((move) => (
      !isInCheck(applyMove(board, move), current.color)
    ));
  }

  function allLegalMoves(board, color) {
    const moves = [];
    for (let row = 0; row < ROWS; row += 1) {
      for (let column = 0; column < COLS; column += 1) {
        const current = board[row][column];
        if (current && current.color === color) {
          moves.push(...legalMovesForPiece(board, row, column));
        }
      }
    }
    return moves;
  }

  function hasLegalMoves(board, color) {
    for (let row = 0; row < ROWS; row += 1) {
      for (let column = 0; column < COLS; column += 1) {
        const current = board[row][column];
        if (!current || current.color !== color) {
          continue;
        }
        if (pseudoMoves(board, row, column).some((move) => (
          !isInCheck(applyMove(board, move), color)
        ))) {
          return true;
        }
      }
    }
    return false;
  }

  function perft(board, color, depth) {
    if (depth === 0) {
      return 1;
    }
    let nodes = 0;
    for (let row = 0; row < ROWS; row += 1) {
      for (let column = 0; column < COLS; column += 1) {
        const current = board[row][column];
        if (!current || current.color !== color) {
          continue;
        }
        pseudoMoves(board, row, column).forEach((move) => {
          const next = applyMove(board, move);
          if (!isInCheck(next, color)) {
            nodes += depth === 1 ? 1 : perft(next, otherColor(color), depth - 1);
          }
        });
      }
    }
    return nodes;
  }

  window.XiangqiRules = {
    ROWS,
    COLS,
    RED,
    BLACK,
    initialBoard,
    cloneBoard,
    pseudoMoves,
    legalMovesForPiece,
    allLegalMoves,
    hasLegalMoves,
    isInCheck,
    isGeneralsFacing,
    applyMove,
    findGeneral,
    perft
  };
})();
