(function () {
  // Connect Four AI v0.1: pure alpha-beta search, no DOM and no opening book.
  const Core = window.Connect4Core;
  if (!Core) {
    return;
  }

  const DEPTH = 6;
  const MATE = 1000000;
  const ORDER = [3, 2, 4, 1, 5, 0, 6];

  const WINDOWS = [];

  function buildWindows() {
    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let column = 0; column < Core.COLS; column += 1) {
        if (column + 3 < Core.COLS) {
          WINDOWS.push([
            [row, column], [row, column + 1], [row, column + 2], [row, column + 3]
          ]);
        }
        if (row + 3 < Core.ROWS) {
          WINDOWS.push([
            [row, column], [row + 1, column], [row + 2, column], [row + 3, column]
          ]);
        }
        if (row + 3 < Core.ROWS && column + 3 < Core.COLS) {
          WINDOWS.push([
            [row, column], [row + 1, column + 1], [row + 2, column + 2], [row + 3, column + 3]
          ]);
        }
        if (row + 3 < Core.ROWS && column - 3 >= 0) {
          WINDOWS.push([
            [row, column], [row + 1, column - 1], [row + 2, column - 2], [row + 3, column - 3]
          ]);
        }
      }
    }
  }

  buildWindows();

  function windowScore(board, window, color) {
    let own = 0;
    let enemy = 0;
    let empty = 0;

    for (let index = 0; index < window.length; index += 1) {
      const [row, column] = window[index];
      const cell = board[row][column];
      if (!cell) {
        empty += 1;
      } else if (cell === color) {
        own += 1;
      } else {
        enemy += 1;
      }
    }

    if (own > 0 && enemy > 0) {
      return 0;
    }
    if (own === 4) {
      return 100000;
    }
    if (own === 3 && empty === 1) {
      return 120;
    }
    if (own === 2 && empty === 2) {
      return 15;
    }
    if (own === 1 && empty === 3) {
      return 2;
    }
    if (enemy === 4) {
      return -100000;
    }
    if (enemy === 3 && empty === 1) {
      return -140;
    }
    if (enemy === 2 && empty === 2) {
      return -18;
    }
    if (enemy === 1 && empty === 3) {
      return -2;
    }
    return 0;
  }

  function evaluate(board, color) {
    let score = 0;
    for (let index = 0; index < WINDOWS.length; index += 1) {
      score += windowScore(board, WINDOWS[index], color);
    }

    const center = Math.floor(Core.COLS / 2);
    for (let row = 0; row < Core.ROWS; row += 1) {
      if (board[row][center] === color) {
        score += 8;
      } else if (board[row][center]) {
        score -= 8;
      }
    }

    return score;
  }

  function search(board, turn, depth, alpha, beta, aiColor, ply, stats) {
    stats.nodes += 1;

    if (depth === 0) {
      return evaluate(board, aiColor);
    }

    const maximizing = turn === aiColor;
    let best = maximizing ? -Infinity : Infinity;
    let any = false;

    for (let index = 0; index < ORDER.length; index += 1) {
      const column = ORDER[index];
      const result = Core.drop(board, column, turn);
      if (!result) {
        continue;
      }
      any = true;

      let score;
      if (Core.winningCells(result.board, result.row, column)) {
        score = turn === aiColor ? MATE - ply : -MATE + ply;
      } else if (Core.isFull(result.board)) {
        score = 0;
      } else {
        score = search(
          result.board,
          Core.otherColor(turn),
          depth - 1,
          alpha,
          beta,
          aiColor,
          ply + 1,
          stats
        );
      }

      if (maximizing) {
        if (score > best) {
          best = score;
        }
        if (best > alpha) {
          alpha = best;
        }
      } else {
        if (score < best) {
          best = score;
        }
        if (best < beta) {
          beta = best;
        }
      }

      if (alpha >= beta) {
        break;
      }
    }

    return any ? best : 0;
  }

  function chooseMove(board, color, options) {
    const settings = options || {};
    const depth = Number.isInteger(settings.depth) && settings.depth > 0
      ? settings.depth
      : DEPTH;
    const started = Date.now();
    const stats = { nodes: 0 };

    let bestScore = -Infinity;
    let bestColumn = null;

    for (let index = 0; index < ORDER.length; index += 1) {
      const column = ORDER[index];
      const result = Core.drop(board, column, color);
      if (!result) {
        continue;
      }

      let score;
      if (Core.winningCells(result.board, result.row, column)) {
        score = MATE;
      } else if (Core.isFull(result.board)) {
        score = 0;
      } else {
        score = search(
          result.board,
          Core.otherColor(color),
          depth - 1,
          -Infinity,
          Infinity,
          color,
          1,
          stats
        );
      }

      if (score > bestScore) {
        bestScore = score;
        bestColumn = column;
      }
    }

    return {
      column: bestColumn,
      score: bestScore,
      nodes: stats.nodes,
      depth,
      timeMs: Date.now() - started
    };
  }

  window.Connect4AI = {
    DEPTH,
    MATE,
    evaluate,
    chooseMove
  };
})();
