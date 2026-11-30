(function () {
  // Go AI v0.1: local heuristic search over captures, liberties, and shape. No DOM.
  const Core = window.GoCore;
  if (!Core) {
    return;
  }

  function uniqueGroups(state, index, color) {
    const groups = [];
    const seen = new Set();
    Core.neighborsOf(state.size, index).forEach((neighbor) => {
      if (state.board[neighbor] !== color || seen.has(neighbor)) {
        return;
      }
      const group = Core.groupAt(state.board, state.size, neighbor);
      group.stones.forEach((stone) => seen.add(stone));
      groups.push(group);
    });
    return groups;
  }

  function candidatePoints(state) {
    const size = state.size;
    const points = new Set();
    let hasStone = false;

    for (let index = 0; index < state.board.length; index += 1) {
      if (state.board[index] === Core.EMPTY) {
        continue;
      }
      hasStone = true;
      const row = Math.floor(index / size);
      const column = index % size;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const r = row + dr;
          const c = column + dc;
          if (!Core.inBounds(size, r, c)) {
            continue;
          }
          const point = Core.indexOf(size, r, c);
          if (state.board[point] === Core.EMPTY) {
            points.add(point);
          }
        }
      }
    }

    if (!hasStone) {
      return [Core.indexOf(size, Math.floor(size / 2), Math.floor(size / 2))];
    }

    if (state.moves < size * 2) {
      Core.starPoints(size).forEach((point) => {
        const index = Core.indexOf(size, point.row, point.column);
        if (state.board[index] === Core.EMPTY) {
          points.add(index);
        }
      });
    }

    return Array.from(points);
  }

  function chooseMove(state) {
    if (!state || state.phase !== 'playing') {
      return null;
    }

    const size = state.size;
    const color = state.turn;
    const opponent = Core.other(color);
    const candidates = candidatePoints(state);
    if (candidates.length === 0) {
      return null;
    }

    const center = (size - 1) / 2;
    const early = state.moves < size * 2;
    const stars = new Set(
      Core.starPoints(size).map((point) => Core.indexOf(size, point.row, point.column))
    );
    const scored = [];

    candidates.forEach((point) => {
      const row = Math.floor(point / size);
      const column = point % size;

      if (Core.isEye(state, row, column, color)) {
        return;
      }

      const result = Core.play(state, row, column);
      if (!result.ok) {
        return;
      }

      let score = 0;
      const own = Core.groupAt(result.state.board, size, point);
      const liberties = own.liberties.size;

      score += Math.min(liberties, 5) * 4;
      if (liberties === 1 && result.captured === 0) {
        score -= 30;
      }
      if (result.captured > 0) {
        score += 55 * result.captured;
      }

      uniqueGroups(state, point, color).forEach((group) => {
        if (group.liberties.size === 1) {
          const after = Core.groupAt(result.state.board, size, group.stones[0]);
          if (after.liberties.size > 1) {
            score += 26;
          }
        }
      });

      uniqueGroups(result.state, point, opponent).forEach((group) => {
        if (group.liberties.size === 1) {
          score += 20;
        } else if (group.liberties.size === 2) {
          score += 6;
        }
      });

      Core.neighborsOf(size, point).forEach((neighbor) => {
        if (state.board[neighbor] === color) {
          score += 5;
        } else if (state.board[neighbor] === opponent) {
          score += 2;
        }
      });

      const distance = Math.abs(row - center) + Math.abs(column - center);
      score += Math.max(0, size - distance) * 0.6;

      if (early) {
        if (stars.has(point)) {
          score += 9;
        }
        if (row === 0 || column === 0 || row === size - 1 || column === size - 1) {
          score -= 7;
        }
      }

      score += Math.random() * 1.5;
      scored.push({ row, column, score });
    });

    if (scored.length === 0) {
      return null;
    }

    scored.sort((a, b) => b.score - a.score);
    const best = scored[0];
    const fill = state.moves / (size * size);

    if (state.passes > 0 && best.score < 10) {
      return null;
    }
    if (fill > 0.8 && best.score < 20) {
      return null;
    }

    return {
      row: best.row,
      column: best.column,
      pass: false
    };
  }

  window.GoAI = {
    chooseMove
  };
})();
