(function () {
  // Columns v0.1: falling triplets, rotating columns, and matches in four directions.
  const COLS = 8;
  const ROWS = 14;
  const COLORS = 5;
  const START_COL = 3;
  const SOFT_FACTOR = 10;
  const BASE_INTERVAL = 0.72;
  const MIN_INTERVAL = 0.1;
  const ORIENT_CELLS = {
    vertical: [[0, 0], [0, 1], [0, 2]],
    horizontal: [[0, 0], [1, 0], [2, 0]]
  };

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

  function drawTriplet(state) {
    while (state.bag.length < 3) {
      const bag = Array.from({ length: COLORS }, (_, index) => index);
      for (let index = bag.length - 1; index > 0; index -= 1) {
        const other = Math.floor(state.rng() * (index + 1));
        const value = bag[index];
        bag[index] = bag[other];
        bag[other] = value;
      }
      state.bag.push(...bag);
    }
    return state.bag.splice(0, 3);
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
      lines: 0,
      level: 1,
      grid: emptyGrid(),
      piece: null,
      next: [],
      fallTimer: 0,
      softDrop: false,
      lossReason: ''
    };
  }

  function cellsFor(piece) {
    const shape = ORIENT_CELLS[piece.orientation];
    return shape.map(([dc, dr], index) => ({
      col: piece.col + dc,
      row: piece.row + dr,
      color: piece.colors[index]
    }));
  }

  function canPlace(grid, piece) {
    return cellsFor(piece).every(({ col, row }) => (
      col >= 0 && col < COLS &&
      row >= 0 && row < ROWS &&
      grid[col][row] === null
    ));
  }

  function spawnPiece(state, events) {
    const colors = state.next.length ? state.next : drawTriplet(state);
    state.next = drawTriplet(state);
    const piece = {
      col: START_COL,
      row: 0,
      orientation: 'vertical',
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
    state.lines = 0;
    state.level = 1;
    state.grid = emptyGrid();
    state.piece = null;
    state.next = drawTriplet(state);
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

  function rotatePiece(state) {
    if (state.phase !== 'playing' || !state.piece) {
      return false;
    }
    const orientation = state.piece.orientation === 'vertical' ? 'horizontal' : 'vertical';
    const candidate = { ...state.piece, orientation };
    if (!canPlace(state.grid, candidate)) {
      return false;
    }
    state.piece = candidate;
    return true;
  }

  function setSoftDrop(state, active) {
    state.softDrop = Boolean(active);
  }

  function findLines(grid) {
    const lines = [];

    for (let row = 0; row < ROWS; row += 1) {
      let start = 0;
      while (start < COLS) {
        const color = grid[start][row];
        if (color === null) {
          start += 1;
          continue;
        }
        let end = start;
        while (end + 1 < COLS && grid[end + 1][row] === color) {
          end += 1;
        }
        const length = end - start + 1;
        if (length >= 3) {
          const cells = [];
          for (let col = start; col <= end; col += 1) {
            cells.push([col, row]);
          }
          lines.push({ orientation: 'horizontal', color, cells, length });
        }
        start = end + 1;
      }
    }

    for (let col = 0; col < COLS; col += 1) {
      let start = 0;
      while (start < ROWS) {
        const color = grid[col][start];
        if (color === null) {
          start += 1;
          continue;
        }
        let end = start;
        while (end + 1 < ROWS && grid[col][end + 1] === color) {
          end += 1;
        }
        const length = end - start + 1;
        if (length >= 3) {
          const cells = [];
          for (let row = start; row <= end; row += 1) {
            cells.push([col, row]);
          }
          lines.push({ orientation: 'vertical', color, cells, length });
        }
        start = end + 1;
      }
    }

    const directions = [[1, 1], [1, -1]];
    directions.forEach(([dc, dr]) => {
      for (let col = 0; col < COLS; col += 1) {
        for (let row = 0; row < ROWS; row += 1) {
          const color = grid[col][row];
          if (color === null) {
            continue;
          }
          const prevCol = col - dc;
          const prevRow = row - dr;
          if (
            prevCol >= 0 && prevCol < COLS &&
            prevRow >= 0 && prevRow < ROWS &&
            grid[prevCol][prevRow] === color
          ) {
            continue;
          }
          let length = 1;
          let nextCol = col + dc;
          let nextRow = row + dr;
          while (
            nextCol >= 0 && nextCol < COLS &&
            nextRow >= 0 && nextRow < ROWS &&
            grid[nextCol][nextRow] === color
          ) {
            length += 1;
            nextCol += dc;
            nextRow += dr;
          }
          if (length >= 3) {
            const cells = [];
            for (let index = 0; index < length; index += 1) {
              cells.push([col + dc * index, row + dr * index]);
            }
            lines.push({ orientation: 'diagonal', color, cells, length });
          }
        }
      }
    });
    return lines;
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

  function resolveBoard(state, events) {
    let chain = 0;
    let totalCleared = 0;
    while (chain < 20) {
      const lines = findLines(state.grid);
      if (!lines.length) {
        break;
      }
      chain += 1;
      const cells = new Map();
      let linePoints = 0;
      lines.forEach((line) => {
        linePoints += 50 + (line.length - 3) * 30;
        line.cells.forEach(([col, row]) => {
          cells.set(`${col},${row}`, { col, row, color: state.grid[col][row] });
        });
      });
      const cleared = Array.from(cells.values());
      const points = cleared.length * 20 * chain + linePoints;
      state.score += points;
      state.lines += lines.length;
      totalCleared += cleared.length;
      cleared.forEach(({ col, row }) => {
        state.grid[col][row] = null;
      });
      applyGravity(state.grid);
      events.push({
        type: 'clear',
        chain,
        points,
        lines: lines.length,
        cells: cleared
      });
    }
    if (chain > 0) {
      const nextLevel = 1 + Math.floor(state.lines / 10);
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
    cellsFor(piece).forEach(({ col, row, color }) => {
      if (row >= 0 && row < ROWS) {
        state.grid[col][row] = color;
      }
    });
    state.piece = null;
    events.push({ type: 'lock' });
    resolveBoard(state, events);
    spawnPiece(state, events);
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
      lines: state.lines,
      level: state.level,
      grid: state.grid.map((column) => column.slice()),
      piece: state.piece ? { ...state.piece } : null,
      next: state.next.slice(),
      ghostRow: ghostRow(state),
      softDrop: state.softDrop,
      lossReason: state.lossReason
    };
  }

  window.ColumnsCore = {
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
    findLines,
    applyGravity,
    resolveBoard,
    cellsFor,
    canPlace,
    ghostRow,
    counts
  };
})();
