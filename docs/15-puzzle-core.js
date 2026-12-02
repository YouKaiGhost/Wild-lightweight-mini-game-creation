(function () {
  // 15-puzzle v0.1: a 4x4 sliding grid with a shuffled solvable start and a move counter. No DOM.
  const SIZE = 4;
  const CELLS = SIZE * SIZE;
  const MIN_SCORE = 100;

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function solvedTiles() {
    const tiles = [];
    for (let value = 1; value < CELLS; value += 1) {
      tiles.push(value);
    }
    tiles.push(0);
    return tiles;
  }

  function isSolved(state) {
    for (let index = 0; index < CELLS - 1; index += 1) {
      if (state.tiles[index] !== index + 1) {
        return false;
      }
    }
    return state.tiles[CELLS - 1] === 0;
  }

  function slide(state, direction) {
    if (state.phase === 'won') {
      return { moved: false, won: true };
    }
    const deltas = {
      up: { row: -1, column: 0 },
      down: { row: 1, column: 0 },
      left: { row: 0, column: -1 },
      right: { row: 0, column: 1 }
    };
    const delta = deltas[direction];
    if (!delta) {
      return { moved: false, won: false };
    }
    const blank = state.tiles.indexOf(0);
    const row = Math.floor(blank / SIZE);
    const column = blank % SIZE;
    const nextRow = row + delta.row;
    const nextColumn = column + delta.column;
    if (nextRow < 0 || nextRow >= SIZE || nextColumn < 0 || nextColumn >= SIZE) {
      return { moved: false, won: false };
    }
    const target = nextRow * SIZE + nextColumn;
    state.tiles[blank] = state.tiles[target];
    state.tiles[target] = 0;
    return registerMove(state);
  }

  function moveTile(state, index) {
    if (state.phase === 'won') {
      return { moved: false, won: true };
    }
    if (!Number.isInteger(index) || index < 0 || index >= CELLS) {
      return { moved: false, won: false };
    }
    const value = state.tiles[index];
    if (value === 0) {
      return { moved: false, won: false };
    }
    const blank = state.tiles.indexOf(0);
    const row = Math.floor(index / SIZE);
    const column = index % SIZE;
    const blankRow = Math.floor(blank / SIZE);
    const blankColumn = blank % SIZE;
    if (Math.abs(row - blankRow) + Math.abs(column - blankColumn) !== 1) {
      return { moved: false, won: false };
    }
    state.tiles[blank] = value;
    state.tiles[index] = 0;
    return registerMove(state);
  }

  function registerMove(state) {
    if (state.phase === 'ready') {
      state.phase = 'playing';
    }
    state.moves += 1;
    if (isSolved(state)) {
      state.phase = 'won';
      state.score = scoreFor(state);
      return { moved: true, won: true, score: state.score };
    }
    return { moved: true, won: false };
  }

  function scoreFor(state) {
    const seconds = Math.round(state.elapsed);
    return Math.max(MIN_SCORE, 2400 - state.moves * 6 - seconds * 4);
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const rng = makeRng(actualSeed);
    const state = {
      seed: actualSeed,
      phase: 'ready',
      tiles: solvedTiles(),
      moves: 0,
      elapsed: 0,
      score: 0,
      rng
    };
    do {
      state.tiles = solvedTiles();
      let previous = '';
      for (let step = 0; step < 240; step += 1) {
        const blank = state.tiles.indexOf(0);
        const row = Math.floor(blank / SIZE);
        const column = blank % SIZE;
        const options = [];
        if (row > 0) {
          options.push('up');
        }
        if (row < SIZE - 1) {
          options.push('down');
        }
        if (column > 0) {
          options.push('left');
        }
        if (column < SIZE - 1) {
          options.push('right');
        }
        const filtered = options.filter((direction) => direction !== previous);
        const direction = filtered[Math.floor(rng() * filtered.length)];
        const opposite = { up: 'down', down: 'up', left: 'right', right: 'left' };
        const delta = {
          up: [-1, 0],
          down: [1, 0],
          left: [0, -1],
          right: [0, 1]
        }[direction];
        const targetRow = row + delta[0];
        const targetColumn = column + delta[1];
        const target = targetRow * SIZE + targetColumn;
        state.tiles[blank] = state.tiles[target];
        state.tiles[target] = 0;
        previous = opposite[direction];
      }
    } while (isSolved(state));
    return state;
  }

  function update(state, dt) {
    if (state.phase === 'playing') {
      state.elapsed += dt;
    }
  }

  window.Puzzle15Core = {
    SIZE,
    CELLS,
    MIN_SCORE,
    create,
    slide,
    moveTile,
    update,
    isSolved,
    scoreFor
  };
})();
