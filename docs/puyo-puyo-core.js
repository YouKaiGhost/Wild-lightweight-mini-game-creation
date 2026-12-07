(function () {
  // Puyo Puyo v0.1: falling pairs, four-way groups, gravity, and chain scoring.
  const COLS = 8;
  const ROWS = 12;
  const COLORS = 4;
  const START_COL = 3;
  const BASE_INTERVAL = 0.78;
  const MIN_INTERVAL = 0.12;
  const SOFT_FACTOR = 10;
  const OFFSETS = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0]
  ];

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
    return Array.from({ length: COLS }, () => Array(ROWS).fill(null));
  }

  function drawColor(state) {
    if (!state.bag.length) {
      const bag = Array.from({ length: COLORS }, (_, index) => index);
      for (let index = bag.length - 1; index > 0; index -= 1) {
        const other = Math.floor(state.rng() * (index + 1));
        const value = bag[index];
        bag[index] = bag[other];
        bag[other] = value;
      }
      state.bag.push(...bag);
    }
    return state.bag.pop();
  }

  function drawPair(state) {
    return [drawColor(state), drawColor(state)];
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    return {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      bag: [],
      phase: 'ready',
      time: 0,
      score: 0,
      cleared: 0,
      level: 1,
      bestChain: 0,
      grid: emptyGrid(),
      piece: null,
      next: [],
      fallTimer: 0,
      softDrop: false,
      lossReason: ''
    };
  }

  function cellsFor(piece) {
    const [dc, dr] = OFFSETS[piece.orientation];
    return [
      { col: piece.col, row: piece.row, color: piece.colors[0] },
      { col: piece.col + dc, row: piece.row + dr, color: piece.colors[1] }
    ];
  }

  function canPlace(grid, piece) {
    return cellsFor(piece).every(({ col, row }) => (
      col >= 0 && col < COLS &&
      row >= 0 && row < ROWS &&
      grid[col][row] === null
    ));
  }

  function spawnPiece(state, events) {
    const colors = state.next.length ? state.next : drawPair(state);
    state.next = drawPair(state);
    const piece = {
      col: START_COL,
      row: 1,
      orientation: 0,
      colors
    };
    if (!canPlace(state.grid, piece)) {
      state.piece = null;
      state.phase = 'lost';
      state.lossReason = 'top';
      events.push({ type: 'lost', score: state.score });
      return false;
    }
    state.piece = piece;
    state.fallTimer = 0;
    events.push({ type: 'spawn', colors });
    return true;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.bag = [];
    state.phase = 'playing';
    state.time = 0;
    state.score = 0;
    state.cleared = 0;
    state.level = 1;
    state.bestChain = 0;
    state.grid = emptyGrid();
    state.piece = null;
    state.next = drawPair(state);
    state.fallTimer = 0;
    state.softDrop = false;
    state.lossReason = '';
    const events = [{ type: 'start' }];
    spawnPiece(state, events);
    return events;
  }

  function movePiece(state, delta) {
    if (state.phase !== 'playing' || !state.piece) {
      return false;
    }
    const candidate = {
      ...state.piece,
      col: state.piece.col + delta
    };
    if (!canPlace(state.grid, candidate)) {
      return false;
    }
    state.piece = candidate;
    return true;
  }

  function rotatePiece(state, direction) {
    if (state.phase !== 'playing' || !state.piece) {
      return false;
    }
    const step = direction === -1 ? -1 : 1;
    const orientation = (state.piece.orientation + step + 4) % 4;
    const colKicks = [0, -1, 1, -2, 2];
    const rowKicks = [0, -1];
    for (const rowKick of rowKicks) {
      for (const colKick of colKicks) {
        const candidate = {
          ...state.piece,
          orientation,
          col: state.piece.col + colKick,
          row: state.piece.row + rowKick
        };
        if (canPlace(state.grid, candidate)) {
          state.piece = candidate;
          return true;
        }
      }
    }
    return false;
  }

  function setSoftDrop(state, active) {
    state.softDrop = Boolean(active);
  }

  function findGroups(grid) {
    const visited = new Set();
    const groups = [];
    const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let col = 0; col < COLS; col += 1) {
      for (let row = 0; row < ROWS; row += 1) {
        const key = `${col},${row}`;
        const color = grid[col][row];
        if (color === null || visited.has(key)) {
          continue;
        }
        const stack = [[col, row]];
        const cells = [];
        visited.add(key);
        while (stack.length) {
          const [currentCol, currentRow] = stack.pop();
          cells.push({ col: currentCol, row: currentRow, color });
          directions.forEach(([dc, dr]) => {
            const nextCol = currentCol + dc;
            const nextRow = currentRow + dr;
            const nextKey = `${nextCol},${nextRow}`;
            if (
              nextCol >= 0 && nextCol < COLS &&
              nextRow >= 0 && nextRow < ROWS &&
              !visited.has(nextKey) &&
              grid[nextCol][nextRow] === color
            ) {
              visited.add(nextKey);
              stack.push([nextCol, nextRow]);
            }
          });
        }
        if (cells.length >= 4) {
          groups.push({ color, cells });
        }
      }
    }
    return groups;
  }

  function applyGravity(grid) {
    for (let col = 0; col < COLS; col += 1) {
      const stack = [];
      for (let row = 0; row < ROWS; row += 1) {
        if (grid[col][row] !== null) {
          stack.push(grid[col][row]);
        }
      }
      for (let row = 0; row < ROWS; row += 1) {
        grid[col][row] = null;
      }
      let row = ROWS - 1;
      for (let index = stack.length - 1; index >= 0; index -= 1) {
        grid[col][row] = stack[index];
        row -= 1;
      }
    }
  }

  function chainPoints(cleared, groups, chain) {
    const chainPower = Math.min(16, 2 ** (chain - 1));
    return cleared * 10 * chainPower + groups * 20 * chain;
  }

  function resolveBoard(state, events) {
    let chain = 0;
    let totalCleared = 0;
    while (chain < 20) {
      const groups = findGroups(state.grid);
      if (!groups.length) {
        break;
      }
      chain += 1;
      const cells = [];
      groups.forEach((group) => {
        group.cells.forEach((cell) => {
          cells.push(cell);
        });
      });
      const points = chainPoints(cells.length, groups.length, chain);
      state.score += points;
      state.cleared += cells.length;
      state.bestChain = Math.max(state.bestChain, chain);
      totalCleared += cells.length;
      cells.forEach(({ col, row }) => {
        state.grid[col][row] = null;
      });
      applyGravity(state.grid);
      events.push({
        type: 'clear',
        chain,
        points,
        groups: groups.length,
        cells
      });
    }
    if (chain > 0) {
      const nextLevel = 1 + Math.floor(state.cleared / 20);
      if (nextLevel !== state.level) {
        state.level = nextLevel;
        events.push({ type: 'level', level: state.level });
      }
      events.push({ type: 'resolved', chain, cleared: totalCleared });
    }
  }

  function lockPiece(state, events) {
    if (!state.piece) {
      return;
    }
    const piece = state.piece;
    let outside = false;
    cellsFor(piece).forEach(({ col, row, color }) => {
      if (row >= 0 && row < ROWS) {
        state.grid[col][row] = color;
      } else {
        outside = true;
      }
    });
    state.piece = null;
    events.push({ type: 'lock' });
    if (outside) {
      state.phase = 'lost';
      state.lossReason = 'top';
      events.push({ type: 'lost', score: state.score });
      return;
    }
    resolveBoard(state, events);
    if (state.phase === 'playing') {
      spawnPiece(state, events);
    }
  }

  function stepDown(state, events) {
    if (!state.piece) {
      return true;
    }
    const candidate = { ...state.piece, row: state.piece.row + 1 };
    if (canPlace(state.grid, candidate)) {
      state.piece = candidate;
      return false;
    }
    lockPiece(state, events);
    return true;
  }

  function hardDrop(state) {
    if (state.phase !== 'playing' || !state.piece) {
      return { ok: false, error: 'phase', events: [] };
    }
    const events = [];
    while (state.piece) {
      const locked = stepDown(state, events);
      if (locked) {
        break;
      }
    }
    return { ok: true, events };
  }

  function ghostRow(state) {
    if (!state.piece) {
      return null;
    }
    let row = state.piece.row;
    while (true) {
      const candidate = { ...state.piece, row: row + 1 };
      if (!canPlace(state.grid, candidate)) {
        return row;
      }
      row += 1;
    }
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !state.piece || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.25);
    const events = [];
    state.time += step;
    const interval = Math.max(MIN_INTERVAL, BASE_INTERVAL - (state.level - 1) * 0.055);
    state.fallTimer += step * (state.softDrop ? SOFT_FACTOR : 1);
    let guard = 0;
    while (state.fallTimer >= interval && state.piece && guard < 30) {
      state.fallTimer -= interval;
      if (stepDown(state, events)) {
        break;
      }
      guard += 1;
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      time: state.time,
      score: state.score,
      cleared: state.cleared,
      level: state.level,
      bestChain: state.bestChain,
      grid: state.grid.map((column) => column.slice()),
      piece: state.piece ? { ...state.piece, colors: state.piece.colors.slice() } : null,
      next: state.next.slice(),
      ghostRow: ghostRow(state),
      softDrop: state.softDrop,
      lossReason: state.lossReason
    };
  }

  window.PuyoPuyoCore = {
    COLS,
    ROWS,
    COLORS,
    START_COL,
    BASE_INTERVAL,
    MIN_INTERVAL,
    create,
    start,
    movePiece,
    rotatePiece,
    setSoftDrop,
    hardDrop,
    update,
    findGroups,
    applyGravity,
    resolveBoard,
    chainPoints,
    cellsFor,
    canPlace,
    ghostRow,
    counts
  };
})();
