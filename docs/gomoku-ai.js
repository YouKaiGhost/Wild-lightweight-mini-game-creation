(function () {
  // Gomoku AI v0.1: one-ply pattern scoring with immediate wins and blocks. No DOM.
  const Core = window.GomokuCore;
  if (!Core) {
    return;
  }

  const DIRECTIONS = [
    { dr: 0, dc: 1 },
    { dr: 1, dc: 0 },
    { dr: 1, dc: 1 },
    { dr: 1, dc: -1 }
  ];

  function lineValue(count, openEnds) {
    if (count >= 5) return 10000000;
    if (count === 4) return openEnds === 2 ? 400000 : (openEnds === 1 ? 50000 : 0);
    if (count === 3) return openEnds === 2 ? 12000 : (openEnds === 1 ? 1500 : 0);
    if (count === 2) return openEnds === 2 ? 500 : (openEnds === 1 ? 60 : 0);
    return openEnds === 2 ? 15 : 3;
  }

  function evaluatePlacement(board, size, row, column, color) {
    let total = 0;
    let openThrees = 0;
    let openFours = 0;
    let wins = 0;

    DIRECTIONS.forEach(({ dr, dc }) => {
      let count = 1;
      let openEnds = 0;

      for (let sign = -1; sign <= 1; sign += 2) {
        let r = row + dr * sign;
        let c = column + dc * sign;
        while (r >= 0 && r < size && c >= 0 && c < size && board[r * size + c] === color) {
          count += 1;
          r += dr * sign;
          c += dc * sign;
        }
        if (r >= 0 && r < size && c >= 0 && c < size && board[r * size + c] === Core.EMPTY) {
          openEnds += 1;
        }
      }

      total += lineValue(count, openEnds);
      if (count >= 5) {
        wins += 1;
      }
      if (count === 4 && openEnds > 0) {
        openFours += 1;
      }
      if (count === 3 && openEnds === 2) {
        openThrees += 1;
      }

      // Five-cell windows catch split shapes such as XX_XX and X_XXX.
      for (let offset = -4; offset <= 0; offset += 1) {
        let valid = true;
        let own = 0;
        for (let step = 0; step < 5; step += 1) {
          const r = row + dr * (offset + step);
          const c = column + dc * (offset + step);
          if (r < 0 || r >= size || c < 0 || c >= size) {
            valid = false;
            break;
          }
          const cell = board[r * size + c];
          if (cell !== Core.EMPTY && cell !== color) {
            valid = false;
            break;
          }
          if (cell === color) {
            own += 1;
          }
        }
        if (valid) {
          total += [0, 6, 45, 420, 6500, 120000][own];
          if (own >= 5) {
            wins += 1;
          }
        }
      }
    });

    if (openThrees >= 2) {
      total += 18000;
    }
    if (openFours >= 2) {
      total += 60000;
    }

    return { total, openThrees, openFours, wins };
  }

  function candidatePoints(state) {
    const points = new Set();
    let hasStone = false;

    for (let index = 0; index < state.board.length; index += 1) {
      if (state.board[index] === Core.EMPTY) {
        continue;
      }
      hasStone = true;
      const row = Math.floor(index / state.size);
      const column = index % state.size;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const r = row + dr;
          const c = column + dc;
          if (!Core.inBounds(r, c)) {
            continue;
          }
          if (state.board[r * state.size + c] === Core.EMPTY) {
            points.add(r * state.size + c);
          }
        }
      }
    }

    if (!hasStone) {
      const center = Math.floor(state.size / 2);
      return [{ row: center, column: center }];
    }

    if (points.size === 0) {
      for (let index = 0; index < state.board.length; index += 1) {
        if (state.board[index] === Core.EMPTY) {
          points.add(index);
        }
      }
    }

    return Array.from(points).map((index) => ({
      row: Math.floor(index / state.size),
      column: index % state.size
    }));
  }

  function scoreCandidate(state, move, color, opponent) {
    const size = state.size;
    const board = state.board;
    const ownBoard = board.slice();
    const opponentBoard = board.slice();
    const index = move.row * size + move.column;
    ownBoard[index] = color;
    opponentBoard[index] = opponent;

    const own = evaluatePlacement(ownBoard, size, move.row, move.column, color);
    const threat = evaluatePlacement(opponentBoard, size, move.row, move.column, opponent);

    let score = own.total + threat.total * 1.08;
    if (state.moves < 8) {
      const center = (size - 1) / 2;
      score += (size / 2 - Math.abs(move.row - center) - Math.abs(move.column - center)) * 2;
    }
    score += Math.random() * 2;

    return { score, own, threat };
  }

  function chooseBest(state, moves, color, opponent) {
    let best = null;
    moves.forEach((move) => {
      const scored = scoreCandidate(state, move, color, opponent);
      if (!best || scored.score > best.score) {
        best = {
          row: move.row,
          column: move.column,
          score: scored.score,
          own: scored.own
        };
      }
    });
    return best;
  }

  function chooseMove(state) {
    if (!state || state.phase !== 'playing') {
      return null;
    }

    const color = state.turn;
    const opponent = Core.other(color);
    const candidates = candidatePoints(state);
    if (candidates.length === 0) {
      return null;
    }

    const wins = [];
    const blocks = [];
    candidates.forEach((move) => {
      const index = move.row * state.size + move.column;
      if (Core.wouldWin(state.board, state.size, move.row, move.column, color)) {
        wins.push(move);
      }
      if (Core.wouldWin(state.board, state.size, move.row, move.column, opponent)) {
        blocks.push(move);
      }
    });

    if (wins.length > 0) {
      const best = chooseBest(state, wins, color, opponent);
      return best ? { row: best.row, column: best.column } : null;
    }
    if (blocks.length > 0) {
      const best = chooseBest(state, blocks, color, opponent);
      return best ? { row: best.row, column: best.column } : null;
    }

    const best = chooseBest(state, candidates, color, opponent);
    return best ? { row: best.row, column: best.column } : null;
  }

  window.GomokuAI = {
    chooseMove
  };
})();
