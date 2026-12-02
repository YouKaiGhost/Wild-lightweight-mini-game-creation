(function () {
  // Dr. Mario v0.1: an 8x16 bottle, two-color capsules, virus matching, gravity, and chains. No DOM.
  const COLS = 8;
  const ROWS = 16;
  const CELLS = COLS * ROWS;
  const COLORS = 3;
  const VIRUSES = 12;
  const GRAVITY_INTERVAL = 0.8;
  const WIN_BONUS = 500;
  const RED = 1;
  const YELLOW = 2;
  const BLUE = 3;

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function boardIndex(row, col) {
    return row * COLS + col;
  }

  function findMatches(board) {
    const matched = new Set();
    for (let row = 0; row < ROWS; row += 1) {
      let start = 0;
      while (start < COLS) {
        const color = board[boardIndex(row, start)];
        if (color === 0) {
          start += 1;
          continue;
        }
        let end = start + 1;
        while (end < COLS && board[boardIndex(row, end)] === color) {
          end += 1;
        }
        if (end - start >= 4) {
          for (let col = start; col < end; col += 1) {
            matched.add(boardIndex(row, col));
          }
        }
        start = end;
      }
    }
    for (let col = 0; col < COLS; col += 1) {
      let start = 0;
      while (start < ROWS) {
        const color = board[boardIndex(start, col)];
        if (color === 0) {
          start += 1;
          continue;
        }
        let end = start + 1;
        while (end < ROWS && board[boardIndex(end, col)] === color) {
          end += 1;
        }
        if (end - start >= 4) {
          for (let row = start; row < end; row += 1) {
            matched.add(boardIndex(row, col));
          }
        }
        start = end;
      }
    }
    return matched;
  }

  function applyGravity(state) {
    const nextViruses = new Set();
    for (let col = 0; col < COLS; col += 1) {
      const stack = [];
      const virusFlags = [];
      for (let row = ROWS - 1; row >= 0; row -= 1) {
        const index = boardIndex(row, col);
        const value = state.board[index];
        if (value !== 0) {
          stack.push(value);
          virusFlags.push(state.viruses.has(index));
        }
      }
      for (let row = ROWS - 1; row >= 0; row -= 1) {
        const offset = ROWS - 1 - row;
        const index = boardIndex(row, col);
        if (offset < stack.length) {
          state.board[index] = stack[offset];
          if (virusFlags[offset]) {
            nextViruses.add(index);
          }
        } else {
          state.board[index] = 0;
        }
      }
    }
    state.viruses = nextViruses;
  }

  function pieceCells(piece) {
    if (!piece) {
      return [];
    }
    if (piece.orientation === 'h') {
      return [
        { row: piece.row, col: piece.col, color: piece.colors[0] },
        { row: piece.row, col: piece.col + 1, color: piece.colors[1] }
      ];
    }
    return [
      { row: piece.row, col: piece.col, color: piece.colors[0] },
      { row: piece.row + 1, col: piece.col, color: piece.colors[1] }
    ];
  }

  function occupiedByBoard(state, row, col) {
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) {
      return true;
    }
    return state.board[boardIndex(row, col)] !== 0;
  }

  function canPlace(state, row, col, orientation) {
    const cells = pieceCells({ row, col, orientation, colors: [1, 1] });
    return cells.every((cell) => !occupiedByBoard(state, cell.row, cell.col));
  }

  function randomColors(rng) {
    return [
      1 + Math.floor(rng() * COLORS),
      1 + Math.floor(rng() * COLORS)
    ];
  }

  function spawn(state, events) {
    const colors = state.next.colors.slice();
    state.piece = {
      row: 0,
      col: 3,
      orientation: 'h',
      colors
    };
    state.next = { colors: randomColors(state.rng) };
    state.gravityTimer = 0;
    if (!canPlace(state, 0, 3, 'h')) {
      state.piece = null;
      state.phase = 'over';
      events.push({ type: 'gameOver' });
      return false;
    }
    return true;
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const rng = makeRng(actualSeed);
    let board = new Array(CELLS).fill(0);
    let viruses = new Set();
    let guard = 0;
    do {
      board = new Array(CELLS).fill(0);
      viruses = new Set();
      const spots = new Set();
      while (spots.size < VIRUSES) {
        spots.add(6 * COLS + Math.floor(rng() * (10 * COLS)));
      }
      spots.forEach((index) => {
        const color = 1 + Math.floor(rng() * COLORS);
        board[index] = color;
        viruses.add(index);
      });
      guard += 1;
    } while (findMatches(board).size > 0 && guard < 80);

    const state = {
      seed: actualSeed,
      phase: 'ready',
      board,
      viruses,
      virusesRemaining: viruses.size,
      totalViruses: viruses.size,
      piece: null,
      next: { colors: randomColors(rng) },
      score: 0,
      chain: 0,
      lastChain: 0,
      gravityTimer: 0,
      gravityInterval: GRAVITY_INTERVAL,
      time: 0,
      rng
    };
    const events = [];
    spawn(state, events);
    return state;
  }

  function start(state) {
    if (state.phase === 'ready') {
      state.phase = 'playing';
    }
  }

  function move(state, direction) {
    if (state.phase === 'ready') {
      start(state);
    }
    if (state.phase !== 'playing' || !state.piece || (direction !== -1 && direction !== 1)) {
      return { ok: false, events: [] };
    }
    const nextCol = state.piece.col + direction;
    if (canPlace(state, state.piece.row, nextCol, state.piece.orientation)) {
      state.piece.col = nextCol;
      return { ok: true, events: [] };
    }
    return { ok: false, events: [] };
  }

  function rotate(state) {
    if (state.phase === 'ready') {
      start(state);
    }
    if (state.phase !== 'playing' || !state.piece) {
      return { ok: false, events: [] };
    }
    const orientation = state.piece.orientation === 'h' ? 'v' : 'h';
    const origins = [];
    for (const dr of [0, -1]) {
      for (const dc of [0, -1, 1]) {
        origins.push({ row: state.piece.row + dr, col: state.piece.col + dc });
      }
    }
    const found = origins.find((origin) => canPlace(state, origin.row, origin.col, orientation));
    if (!found) {
      return { ok: false, events: [] };
    }
    state.piece.row = found.row;
    state.piece.col = found.col;
    state.piece.orientation = orientation;
    return { ok: true, events: [] };
  }

  function resolve(state, events) {
    let chain = 0;
    let clearedAny = false;
    let guard = 0;
    while (guard < 24) {
      guard += 1;
      const matched = findMatches(state.board);
      if (matched.size === 0) {
        break;
      }
      clearedAny = true;
      chain += 1;
      let virusCount = 0;
      const cells = [];
      matched.forEach((index) => {
        const virus = state.viruses.has(index);
        cells.push({ index, color: state.board[index], virus });
        if (virus) {
          virusCount += 1;
          state.viruses.delete(index);
        }
        state.board[index] = 0;
      });
      const blockCount = matched.size - virusCount;
      const gain = (virusCount * 100 + blockCount * 10) * chain;
      state.score += gain;
      state.chain = chain;
      state.lastChain = chain;
      state.virusesRemaining = state.viruses.size;
      events.push({
        type: 'clear',
        cells,
        chain,
        viruses: virusCount,
        blocks: blockCount,
        gain
      });
      applyGravity(state);
      events.push({ type: 'gravity' });
    }
    if (!clearedAny) {
      state.chain = 0;
    }
    return chain;
  }

  function lockPiece(state, events) {
    if (!state.piece) {
      return;
    }
    const cells = pieceCells(state.piece);
    cells.forEach((cell) => {
      state.board[boardIndex(cell.row, cell.col)] = cell.color;
    });
    state.piece = null;
    events.push({ type: 'lock' });
    resolve(state, events);
    if (state.virusesRemaining <= 0) {
      state.phase = 'won';
      state.score += WIN_BONUS;
      state.lastChain = Math.max(1, state.lastChain);
      events.push({ type: 'won', score: state.score });
      return;
    }
    spawn(state, events);
  }

  function stepDown(state, events) {
    if (!state.piece) {
      return;
    }
    if (canPlace(state, state.piece.row + 1, state.piece.col, state.piece.orientation)) {
      state.piece.row += 1;
      state.gravityTimer = 0;
      return;
    }
    lockPiece(state, events);
  }

  function softDrop(state) {
    if (state.phase === 'ready') {
      start(state);
    }
    if (state.phase !== 'playing' || !state.piece) {
      return { ok: false, events: [] };
    }
    const events = [];
    stepDown(state, events);
    return { ok: true, events };
  }

  function hardDrop(state) {
    if (state.phase === 'ready') {
      start(state);
    }
    if (state.phase !== 'playing' || !state.piece) {
      return { ok: false, events: [] };
    }
    const events = [];
    let guard = 0;
    while (state.piece && canPlace(state, state.piece.row + 1, state.piece.col, state.piece.orientation) && guard < ROWS) {
      state.piece.row += 1;
      guard += 1;
    }
    lockPiece(state, events);
    return { ok: true, events };
  }

  function update(state, dt) {
    const events = [];
    if (state.phase !== 'playing' || !state.piece) {
      return {
        events,
        won: state.phase === 'won',
        over: state.phase === 'over'
      };
    }
    state.time += dt;
    state.gravityTimer += dt;
    if (state.gravityTimer >= state.gravityInterval) {
      state.gravityTimer -= state.gravityInterval;
      stepDown(state, events);
    }
    return {
      events,
      won: state.phase === 'won',
      over: state.phase === 'over'
    };
  }

  window.DrMarioCore = {
    COLS,
    ROWS,
    CELLS,
    COLORS,
    VIRUSES,
    GRAVITY_INTERVAL,
    RED,
    YELLOW,
    BLUE,
    create,
    move,
    rotate,
    softDrop,
    hardDrop,
    update,
    findMatches,
    applyGravity,
    pieceCells,
    boardIndex
  };
})();
