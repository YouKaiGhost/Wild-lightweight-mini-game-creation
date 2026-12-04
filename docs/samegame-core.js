(function () {
  // SameGame v0.1: a 10x8 color-clearing puzzle with gravity and column collapse. No DOM.
  const COLS = 10;
  const ROWS = 8;
  const CELLS = COLS * ROWS;
  const COLORS = 5;
  const CLEAR_BONUS = 1000;

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function emptyGrid() {
    return Array.from({ length: ROWS }, () => new Array(COLS).fill(-1));
  }

  function indexOf(row, col) {
    return row * COLS + col;
  }

  function rowOf(index) {
    return Math.floor(index / COLS);
  }

  function colOf(index) {
    return index % COLS;
  }

  function remaining(grid) {
    return grid.reduce((sum, row) => sum + row.filter((color) => color >= 0).length, 0);
  }

  function groupAt(state, row, col) {
    const color = state.grid[row] ? state.grid[row][col] : -1;
    if (color < 0) {
      return [];
    }
    const group = [];
    const seen = new Set();
    const stack = [[row, col]];
    while (stack.length > 0) {
      const [r, c] = stack.pop();
      const key = indexOf(r, c);
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) {
        continue;
      }
      if (state.grid[r][c] !== color) {
        continue;
      }
      group.push(key);
      stack.push([r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]);
    }
    return group;
  }

  function hasMoves(grid) {
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const color = grid[row][col];
        if (color < 0) {
          continue;
        }
        if (col + 1 < COLS && grid[row][col + 1] === color) {
          return true;
        }
        if (row + 1 < ROWS && grid[row + 1][col] === color) {
          return true;
        }
      }
    }
    return false;
  }

  function largestGroup(state) {
    let largest = 0;
    const seen = new Set();
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        if (state.grid[row][col] < 0 || seen.has(indexOf(row, col))) {
          continue;
        }
        const group = groupAt(state, row, col);
        group.forEach((index) => seen.add(index));
        largest = Math.max(largest, group.length);
      }
    }
    return largest;
  }

  function fillRandom(grid, rng) {
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        grid[row][col] = Math.floor(rng() * COLORS);
      }
    }
  }

  function applyGravity(grid) {
    for (let col = 0; col < COLS; col += 1) {
      const tiles = [];
      for (let row = ROWS - 1; row >= 0; row -= 1) {
        if (grid[row][col] >= 0) {
          tiles.push(grid[row][col]);
        }
      }
      for (let row = ROWS - 1; row >= 0; row -= 1) {
        const index = ROWS - 1 - row;
        grid[row][col] = index < tiles.length ? tiles[index] : -1;
      }
    }
  }

  function collapseColumns(grid) {
    const columns = [];
    for (let col = 0; col < COLS; col += 1) {
      let hasTile = false;
      for (let row = 0; row < ROWS; row += 1) {
        if (grid[row][col] >= 0) {
          hasTile = true;
          break;
        }
      }
      if (hasTile) {
        columns.push(grid.map((row) => row[col]));
      }
    }
    for (let col = 0; col < COLS; col += 1) {
      const source = columns[col] || new Array(ROWS).fill(-1);
      for (let row = 0; row < ROWS; row += 1) {
        grid[row][col] = source[row];
      }
    }
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const rng = makeRng(actualSeed);
    let grid = emptyGrid();
    for (let attempt = 0; attempt < 80; attempt += 1) {
      fillRandom(grid, rng);
      const test = { grid };
      if (hasMoves(grid) && largestGroup(test) >= 3) {
        break;
      }
    }
    return {
      seed: actualSeed,
      grid,
      score: 0,
      moves: 0,
      removed: 0,
      phase: 'playing',
      lastGroup: [],
      lastPoints: 0,
      rng
    };
  }

  function removeGroup(state, row, col) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (!Number.isInteger(row) || !Number.isInteger(col)
      || row < 0 || row >= ROWS || col < 0 || col >= COLS) {
      return { ok: false, error: 'cell', events: [] };
    }
    const group = groupAt(state, row, col);
    if (group.length < 2) {
      return { ok: false, error: 'small', events: [] };
    }
    const color = state.grid[row][col];
    group.forEach((index) => {
      state.grid[rowOf(index)][colOf(index)] = -1;
    });
    const points = group.length * (group.length - 1);
    state.score += points;
    state.moves += 1;
    state.removed += group.length;
    state.lastGroup = group.slice();
    state.lastPoints = points;
    applyGravity(state.grid);
    collapseColumns(state.grid);
    const events = [{
      type: 'remove',
      size: group.length,
      color,
      points,
      score: state.score
    }];
    if (remaining(state.grid) === 0) {
      state.score += CLEAR_BONUS;
      state.phase = 'won';
      events.push({ type: 'win', score: state.score, bonus: CLEAR_BONUS });
    } else if (!hasMoves(state.grid)) {
      state.phase = 'over';
      events.push({ type: 'gameOver', score: state.score });
    }
    return { ok: true, group, points, events, phase: state.phase };
  }

  function reset(state) {
    const fresh = create(state.seed + state.moves + 1);
    state.grid = fresh.grid;
    state.seed = fresh.seed;
    state.score = 0;
    state.moves = 0;
    state.removed = 0;
    state.phase = 'playing';
    state.lastGroup = [];
    state.lastPoints = 0;
    state.rng = fresh.rng;
    return { ok: true, events: [{ type: 'reset' }] };
  }

  function counts(state) {
    return {
      score: state.score,
      moves: state.moves,
      removed: state.removed,
      remaining: remaining(state.grid),
      phase: state.phase,
      hasMoves: hasMoves(state.grid)
    };
  }

  window.SameGameCore = {
    COLS,
    ROWS,
    CELLS,
    COLORS,
    CLEAR_BONUS,
    create,
    groupAt,
    hasMoves,
    removeGroup,
    reset,
    counts,
    applyGravity,
    collapseColumns
  };
})();
