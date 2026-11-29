(function () {
  // Xiangqi AI v0.1: pure alpha-beta search, no DOM and no opening book.
  // Positive scores always favour the AI's colour.
  const Rules = window.XiangqiRules;
  if (!Rules) {
    return;
  }

  const DEPTH = 3;
  const MATE = 1000000;
  const VALUES = {
    K: 100000,
    R: 900,
    C: 450,
    H: 400,
    A: 200,
    E: 200,
    P: 100
  };

  function otherColor(color) {
    return color === Rules.RED ? Rules.BLACK : Rules.RED;
  }

  function inBounds(row, column) {
    return row >= 0 && row < Rules.ROWS && column >= 0 && column < Rules.COLS;
  }

  function inPalace(color, row, column) {
    if (column < 3 || column > 5) {
      return false;
    }
    return color === Rules.RED ? row >= 7 : row <= 2;
  }

  function crossedRiver(color, row) {
    return color === Rules.RED ? row <= 4 : row >= 5;
  }

  function onOwnSide(color, row) {
    return color === Rules.RED ? row >= 5 : row <= 4;
  }

  function pawnValue(row, color) {
    const advance = color === Rules.RED
      ? Math.max(0, 6 - row) * 10 + (row <= 4 ? 40 : 0)
      : Math.max(0, row - 3) * 10 + (row >= 5 ? 40 : 0);
    return VALUES.P + advance;
  }

  function canLand(board, row, column, color) {
    if (!inBounds(row, column)) {
      return false;
    }
    const target = board[row][column];
    return !target || target.color !== color;
  }

  // Count pseudo-legal destinations without allocating move objects. Mobility
  // is a heuristic here, so this mirrors the rules but stays local and cheap.
  function pseudoMoveCount(board, row, column, color) {
    const type = board[row][column].type;
    let count = 0;

    if (type === 'K') {
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => {
        const nextRow = row + dr;
        const nextColumn = column + dc;
        if (inPalace(color, nextRow, nextColumn) && canLand(board, nextRow, nextColumn, color)) {
          count += 1;
        }
      });
    } else if (type === 'A') {
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([dr, dc]) => {
        const nextRow = row + dr;
        const nextColumn = column + dc;
        if (inPalace(color, nextRow, nextColumn) && canLand(board, nextRow, nextColumn, color)) {
          count += 1;
        }
      });
    } else if (type === 'E') {
      [[-2, -2], [-2, 2], [2, -2], [2, 2]].forEach(([dr, dc]) => {
        const nextRow = row + dr;
        const nextColumn = column + dc;
        if (!onOwnSide(color, nextRow) || !canLand(board, nextRow, nextColumn, color)) {
          return;
        }
        if (!board[row + dr / 2][column + dc / 2]) {
          count += 1;
        }
      });
    } else if (type === 'H') {
      [[-2, -1], [-2, 1], [2, -1], [2, 1], [-1, -2], [1, -2], [-1, 2], [1, 2]].forEach(([dr, dc]) => {
        const legRow = row + (Math.abs(dr) === 2 ? dr / 2 : 0);
        const legColumn = column + (Math.abs(dc) === 2 ? dc / 2 : 0);
        if (!canLand(board, row + dr, column + dc, color)) {
          return;
        }
        if (!board[legRow][legColumn]) {
          count += 1;
        }
      });
    } else if (type === 'R') {
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => {
        let nextRow = row + dr;
        let nextColumn = column + dc;
        while (inBounds(nextRow, nextColumn)) {
          const target = board[nextRow][nextColumn];
          if (!target) {
            count += 1;
          } else {
            if (target.color !== color) {
              count += 1;
            }
            break;
          }
          nextRow += dr;
          nextColumn += dc;
        }
      });
    } else if (type === 'C') {
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => {
        let nextRow = row + dr;
        let nextColumn = column + dc;
        let screen = false;
        while (inBounds(nextRow, nextColumn)) {
          const target = board[nextRow][nextColumn];
          if (!screen) {
            if (!target) {
              count += 1;
            } else {
              screen = true;
            }
          } else if (target) {
            if (target.color !== color) {
              count += 1;
            }
            break;
          }
          nextRow += dr;
          nextColumn += dc;
        }
      });
    } else if (type === 'P') {
      const forward = color === Rules.RED ? -1 : 1;
      if (canLand(board, row + forward, column, color)) {
        count += 1;
      }
      if (crossedRiver(color, row)) {
        [-1, 1].forEach((dc) => {
          if (canLand(board, row, column + dc, color)) {
            count += 1;
          }
        });
      }
    }

    return count;
  }

  function positionScore(board, color) {
    let material = 0;
    let guards = 0;
    let palaceDefenders = 0;
    let mobility = 0;
    let hasGeneral = false;

    for (let row = 0; row < Rules.ROWS; row += 1) {
      for (let column = 0; column < Rules.COLS; column += 1) {
        const piece = board[row][column];
        if (!piece || piece.color !== color) {
          continue;
        }

        if (piece.type === 'K') {
          hasGeneral = true;
        }
        material += piece.type === 'P' ? pawnValue(row, color) : VALUES[piece.type];
        if (piece.type === 'A' || piece.type === 'E') {
          guards += 1;
        }
        if (piece.type !== 'K' && inPalace(color, row, column)) {
          palaceDefenders += 1;
        }
        mobility += pseudoMoveCount(board, row, column, color);
      }
    }

    if (!hasGeneral) {
      return -MATE;
    }

    const safety = guards * 18 + palaceDefenders * 10 - (guards === 0 ? 45 : 0);
    return material + safety + mobility * 2;
  }

  function evaluate(board, perspective) {
    return positionScore(board, perspective) - positionScore(board, otherColor(perspective));
  }

  function moveOrderScore(board, move) {
    const attacker = board[move.from.row][move.from.column];
    const target = board[move.to.row][move.to.column];
    if (!attacker || !target) {
      return 0;
    }
    return VALUES[target.type] * 10 - VALUES[attacker.type];
  }

  function orderedMoves(board, turn) {
    const moves = Rules.allLegalMoves(board, turn);
    return moves
      .map((move) => ({ move, score: moveOrderScore(board, move) }))
      .sort((left, right) => right.score - left.score)
      .map((entry) => entry.move);
  }

  function search(board, turn, depth, alpha, beta, aiColor, ply, stats) {
    stats.nodes += 1;

    if (depth === 0) {
      return evaluate(board, aiColor);
    }

    const moves = orderedMoves(board, turn);
    if (moves.length === 0) {
      return turn === aiColor ? -MATE + ply : MATE - ply;
    }

    if (turn === aiColor) {
      let best = -Infinity;
      for (let index = 0; index < moves.length; index += 1) {
        const next = Rules.applyMove(board, moves[index]);
        const score = search(next, otherColor(turn), depth - 1, alpha, beta, aiColor, ply + 1, stats);
        if (score > best) {
          best = score;
        }
        if (best > alpha) {
          alpha = best;
        }
        if (alpha >= beta) {
          break;
        }
      }
      return best;
    }

    let best = Infinity;
    for (let index = 0; index < moves.length; index += 1) {
      const next = Rules.applyMove(board, moves[index]);
      const score = search(next, otherColor(turn), depth - 1, alpha, beta, aiColor, ply + 1, stats);
      if (score < best) {
        best = score;
      }
      if (best < beta) {
        beta = best;
      }
      if (alpha >= beta) {
        break;
      }
    }
    return best;
  }

  function chooseMove(board, color, options) {
    const settings = options || {};
    const depth = Number.isInteger(settings.depth) && settings.depth > 0
      ? settings.depth
      : DEPTH;
    const started = Date.now();
    const stats = { nodes: 0, depth, score: 0 };
    const moves = orderedMoves(board, color);

    if (moves.length === 0) {
      return {
        move: null,
        score: -MATE,
        nodes: stats.nodes,
        depth,
        timeMs: Date.now() - started
      };
    }

    let bestScore = -Infinity;
    let bestMoves = [];
    for (let index = 0; index < moves.length; index += 1) {
      const next = Rules.applyMove(board, moves[index]);
      const score = search(
        next,
        otherColor(color),
        depth - 1,
        -Infinity,
        Infinity,
        color,
        1,
        stats
      );
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [moves[index]];
      } else if (score === bestScore) {
        bestMoves.push(moves[index]);
      }
    }

    const move = bestMoves[Math.floor(Math.random() * bestMoves.length)];
    stats.score = bestScore;
    stats.timeMs = Date.now() - started;
    return {
      move,
      score: bestScore,
      nodes: stats.nodes,
      depth,
      timeMs: stats.timeMs
    };
  }

  window.XiangqiAI = {
    DEPTH,
    MATE,
    VALUES,
    evaluate,
    chooseMove
  };
})();
