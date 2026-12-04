(function () {
  // Game of Life v0.1: a 30x20 bounded cellular automaton with B3/S23. No DOM.
  const COLS = 30;
  const ROWS = 20;
  const CELLS = COLS * ROWS;
  const DENSITY = 0.28;
  const MIN_POPULATION = 60;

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
    return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
  }

  function populationOf(grid) {
    return grid.reduce((sum, row) => sum + row.filter((age) => age > 0).length, 0);
  }

  function fillRandom(grid, rng) {
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        grid[row][col] = rng() < DENSITY ? 1 : 0;
      }
    }
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const rng = makeRng(actualSeed);
    const grid = emptyGrid();
    for (let attempt = 0; attempt < 40; attempt += 1) {
      fillRandom(grid, rng);
      if (populationOf(grid) >= MIN_POPULATION) {
        break;
      }
    }
    return {
      seed: actualSeed,
      grid,
      generation: 0,
      population: populationOf(grid),
      rng
    };
  }

  function aliveAt(grid, row, col) {
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) {
      return false;
    }
    return grid[row][col] > 0;
  }

  function neighborCount(grid, row, col) {
    let count = 0;
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) {
          continue;
        }
        if (aliveAt(grid, row + dr, col + dc)) {
          count += 1;
        }
      }
    }
    return count;
  }

  function step(state) {
    const next = emptyGrid();
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const age = state.grid[row][col];
        const alive = age > 0;
        const neighbors = neighborCount(state.grid, row, col);
        if (alive && (neighbors === 2 || neighbors === 3)) {
          next[row][col] = age + 1;
        } else if (!alive && neighbors === 3) {
          next[row][col] = 1;
        }
      }
    }
    state.grid = next;
    state.generation += 1;
    state.population = populationOf(next);
    return {
      ok: true,
      events: [{
        type: 'step',
        generation: state.generation,
        population: state.population
      }]
    };
  }

  function setCell(state, row, col, alive) {
    if (!Number.isInteger(row) || !Number.isInteger(col)
      || row < 0 || row >= ROWS || col < 0 || col >= COLS) {
      return { ok: false, error: 'cell' };
    }
    const wasAlive = state.grid[row][col] > 0;
    const nextAlive = Boolean(alive);
    if (wasAlive !== nextAlive) {
      state.grid[row][col] = nextAlive ? 1 : 0;
      state.population = populationOf(state.grid);
    }
    return { ok: true, alive: nextAlive, changed: wasAlive !== nextAlive };
  }

  function toggleCell(state, row, col) {
    const alive = state.grid[row] && state.grid[row][col] > 0;
    return setCell(state, row, col, !alive);
  }

  function clear(state) {
    state.grid = emptyGrid();
    state.generation = 0;
    state.population = 0;
    return { ok: true, events: [{ type: 'clear' }] };
  }

  function randomize(state) {
    const grid = emptyGrid();
    for (let attempt = 0; attempt < 40; attempt += 1) {
      fillRandom(grid, state.rng);
      if (populationOf(grid) >= MIN_POPULATION) {
        break;
      }
    }
    state.grid = grid;
    state.generation = 0;
    state.population = populationOf(grid);
    return { ok: true, events: [{ type: 'randomize' }] };
  }

  function counts(state) {
    return {
      generation: state.generation,
      population: state.population,
      cols: COLS,
      rows: ROWS,
      cells: CELLS,
      alive: state.population > 0
    };
  }

  window.LifeCore = {
    COLS,
    ROWS,
    CELLS,
    DENSITY,
    create,
    step,
    setCell,
    toggleCell,
    clear,
    randomize,
    neighborCount,
    counts
  };
})();
