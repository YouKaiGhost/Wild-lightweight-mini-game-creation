(function () {
  // Chess AI v0.1: pure alpha-beta search, no DOM and no opening book.
  // Positive scores always favour the AI's colour.
  const Rules = window.ChessRules;
  if (!Rules) {
    return;
  }

  const DEPTH = 3;
  const MATE = 1000000;
  const VALUES = {
    K: 20000,
    Q: 900,
    R: 500,
    B: 330,
    N: 320,
    P: 100
  };

  function otherColor(color) {
    return color === Rules.WHITE ? Rules.BLACK : Rules.WHITE;
  }

  function inBounds(row, column) {
    return row >= 0 && row < Rules.SIZE && column >= 0 && column < Rules.SIZE;
  }

  function pawnAdvance(row, color) {
    return color === Rules.WHITE ? 6 - row : row - 1;
  }

  function centerBonus(row, column) {
    const distance = Math.abs(row - 3.5) + Math.abs(column - 3.5);
    return Math.max(0, Math.round((6 - distance) * 4));
  }

  function mobilityScore(position, color) {
    let moves = 0;
    for (let row = 0; row < Rules.SIZE; row += 1) {
      for (let column = 0; column < Rules.SIZE; column += 1) {
        const piece = position.board[row][column];
        if (piece && piece.color === color) {
          moves += Rules.pseudoMoves(position, row, column).length;
        }
      }
    }
    return moves;
  }

  function pawnFiles(position, color) {
    const files = Array(Rules.SIZE).fill(0);
    for (let row = 0; row < Rules.SIZE; row += 1) {
      for (let column = 0; column < Rules.SIZE; column += 1) {
        const piece = position.board[row][column];
        if (piece && piece.color === color && piece.type === 'P') {
          files[column] += 1;
        }
      }
    }
    return files;
  }

  function kingSafetyScore(position, color) {
    const king = Rules.findKing(position, color);
    if (!king) {
      return -MATE;
    }

    let safety = 0;
    const rights = color === Rules.WHITE
      ? [position.castling.whiteKing, position.castling.whiteQueen]
      : [position.castling.blackKing, position.castling.blackQueen];
    safety += rights.filter(Boolean).length * 6;

    const homeRow = color === Rules.WHITE ? 7 : 0;
    if (king.row === homeRow) {
      safety += 10;
      const rookColumn = king.column === 6 ? 5 : (king.column === 2 ? 3 : -1);
      if (rookColumn >= 0) {
        const rook = position.board[homeRow][rookColumn];
        if (rook && rook.color === color && rook.type === 'R') {
          safety += 18;
        }
      }
    }

    const shieldRow = king.row + (color === Rules.WHITE ? -1 : 1);
    if (inBounds(shieldRow, king.column)) {
      for (let offset = -1; offset <= 1; offset += 1) {
        const column = king.column + offset;
        if (!inBounds(shieldRow, column)) {
          continue;
        }
        const piece = position.board[shieldRow][column];
        if (piece && piece.color === color && piece.type === 'P') {
          safety += 8;
        }
      }
    }

    const enemyQueen = position.board.some((row) => row.some((piece) => (
      piece && piece.color !== color && piece.type === 'Q'
    )));
    if (enemyQueen && king.row !== homeRow) {
      safety -= 15;
    }

    return safety;
  }

  function positionScore(position, color) {
    const enemy = otherColor(color);
    const ownPawnFiles = pawnFiles(position, color);
    const enemyPawnFiles = pawnFiles(position, enemy);
    let score = 0;
    let bishops = 0;
    let hasKing = false;

    for (let row = 0; row < Rules.SIZE; row += 1) {
      for (let column = 0; column < Rules.SIZE; column += 1) {
        const piece = position.board[row][column];
        if (!piece) {
          continue;
        }

        if (piece.color !== color) {
          continue;
        }

        score += VALUES[piece.type];
        if (piece.type === 'K') {
          hasKing = true;
        } else if (piece.type === 'B') {
          bishops += 1;
          score += centerBonus(row, column);
        } else if (piece.type === 'N') {
          score += centerBonus(row, column);
        } else if (piece.type === 'P') {
          score += pawnAdvance(row, color) * 6;
          if (column >= 3 && column <= 4) {
            score += 10;
          } else if (column >= 2 && column <= 5) {
            score += 5;
          }
        } else if (piece.type === 'R') {
          if (ownPawnFiles[column] === 0) {
            score += enemyPawnFiles[column] === 0 ? 12 : 6;
          }
        }
      }
    }

    if (!hasKing) {
      return -MATE;
    }
    if (bishops >= 2) {
      score += 25;
    }

    score += kingSafetyScore(position, color);
    score += mobilityScore(position, color) * 2;
    return score;
  }

  function evaluate(position, perspective) {
    return positionScore(position, perspective)
      - positionScore(position, otherColor(perspective));
  }

  function moveOrderScore(position, move) {
    const attacker = position.board[move.from.row][move.from.column];
    const target = position.board[move.to.row][move.to.column];
    let score = 0;

    if (target) {
      score += VALUES[target.type] * 10 - VALUES[attacker.type];
    }
    if (move.promotion) {
      score += 800 + VALUES[move.promotion];
    }
    if (move.castle) {
      score += 40;
    }
    if (move.enPassant) {
      score += 90;
    }
    return score;
  }

  function orderedMoves(position) {
    return Rules.legalMoves(position)
      .map((move) => ({ move, score: moveOrderScore(position, move) }))
      .sort((left, right) => right.score - left.score)
      .map((entry) => entry.move);
  }

  function search(position, depth, alpha, beta, aiColor, ply, stats) {
    stats.nodes += 1;

    if (depth === 0) {
      return evaluate(position, aiColor);
    }

    const moves = orderedMoves(position);
    if (moves.length === 0) {
      if (!Rules.isInCheck(position, position.turn)) {
        return 0;
      }
      return position.turn === aiColor ? -MATE + ply : MATE - ply;
    }

    const maximizing = position.turn === aiColor;
    let best = maximizing ? -Infinity : Infinity;

    for (let index = 0; index < moves.length; index += 1) {
      const next = Rules.applyMove(position, moves[index]);
      const score = search(next, depth - 1, alpha, beta, aiColor, ply + 1, stats);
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

    return best;
  }

  function chooseMove(position, color, options) {
    const settings = options || {};
    const depth = Number.isInteger(settings.depth) && settings.depth > 0
      ? settings.depth
      : DEPTH;
    const started = Date.now();
    const stats = { nodes: 0, depth, score: 0 };
    const aiColor = color || position.turn;
    const moves = orderedMoves(position);

    if (moves.length === 0) {
      return {
        move: null,
        score: 0,
        nodes: stats.nodes,
        depth,
        timeMs: Date.now() - started
      };
    }

    let bestScore = -Infinity;
    let bestMoves = [];
    for (let index = 0; index < moves.length; index += 1) {
      const next = Rules.applyMove(position, moves[index]);
      const score = search(next, depth - 1, -Infinity, Infinity, aiColor, 1, stats);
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

  window.ChessAI = {
    DEPTH,
    MATE,
    VALUES,
    evaluate,
    chooseMove
  };
})();
