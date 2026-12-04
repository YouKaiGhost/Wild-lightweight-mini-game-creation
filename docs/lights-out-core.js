(function () {
  // Lights Out v0.1: a 5x5 toggle puzzle generated backwards from a solved board. No DOM.
  const SIZE = 5;
  const CELLS = SIZE * SIZE;
  const MIN_LIGHTS = 6;

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function indexOf(row, col) {
    return row * SIZE + col;
  }

  function applyToggle(grid, row, col) {
    const offsets = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
    offsets.forEach(([dr, dc]) => {
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) {
        const index = indexOf(r, c);
        grid[index] = !grid[index];
      }
    });
  }

  function isSolved(grid) {
    return grid.every((lit) => !lit);
  }

  function litCount(grid) {
    return grid.reduce((sum, lit) => sum + (lit ? 1 : 0), 0);
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const rng = makeRng(actualSeed);
    let grid = new Array(CELLS).fill(false);
    let scramble = [];
    for (let attempt = 0; attempt < 80; attempt += 1) {
      grid = new Array(CELLS).fill(false);
      scramble = [];
      const count = 8 + Math.floor(rng() * 5);
      const used = new Set();
      let guard = 0;
      while (used.size < count && guard < 200) {
        guard += 1;
        const cell = Math.floor(rng() * CELLS);
        if (used.has(cell)) {
          continue;
        }
        used.add(cell);
        const row = Math.floor(cell / SIZE);
        const col = cell % SIZE;
        applyToggle(grid, row, col);
        scramble.push(cell);
      }
      const lit = litCount(grid);
      if (!isSolved(grid) && lit >= MIN_LIGHTS && lit < CELLS) {
        break;
      }
    }
    return {
      seed: actualSeed,
      phase: 'playing',
      grid,
      initial: grid.slice(),
      scramble,
      moves: 0,
      size: SIZE
    };
  }

  function press(state, row, col) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (!Number.isInteger(row) || !Number.isInteger(col)
      || row < 0 || row >= SIZE || col < 0 || col >= SIZE) {
      return { ok: false, error: 'cell', events: [] };
    }
    applyToggle(state.grid, row, col);
    state.moves += 1;
    if (isSolved(state.grid)) {
      state.phase = 'won';
      return {
        ok: true,
        events: [{ type: 'win', moves: state.moves }]
      };
    }
    return {
      ok: true,
      events: [{ type: 'toggle', moves: state.moves, lit: litCount(state.grid) }]
    };
  }

  function resetPuzzle(state) {
    state.grid = state.initial.slice();
    state.phase = 'playing';
    state.moves = 0;
    return { ok: true, events: [{ type: 'reset' }] };
  }

  function counts(state) {
    return {
      lit: litCount(state.grid),
      moves: state.moves,
      size: SIZE,
      cells: CELLS,
      solved: state.phase === 'won'
    };
  }

  window.LightsOutCore = {
    SIZE,
    CELLS,
    MIN_LIGHTS,
    create,
    press,
    resetPuzzle,
    isSolved,
    litCount,
    counts,
    applyToggle
  };
})();
