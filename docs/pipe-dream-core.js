(function () {
  // Pipe Dream v0.1: queue of pipe pieces, timed flow, and three hand-built paths. No DOM.
  const SIZE = 7;
  const N = 1;
  const E = 2;
  const S = 4;
  const W = 8;
  const SOURCE_MASK = W | E;
  const SINK_MASK = W;
  const SOURCE = { row: 3, col: 0 };
  const SINK = { row: 3, col: 6 };
  const DELTAS = {
    [N]: { row: -1, col: 0 },
    [E]: { row: 0, col: 1 },
    [S]: { row: 1, col: 0 },
    [W]: { row: 0, col: -1 }
  };
  const OPPOSITE = { [N]: S, [E]: W, [S]: N, [W]: E };
  const DIRECTIONS = [N, E, S, W];

  const LEVELS = [
    {
      time: 75,
      decoys: 2,
      path: [
        { row: 3, col: 1, mask: W | E },
        { row: 3, col: 2, mask: W | N },
        { row: 2, col: 2, mask: S | E },
        { row: 2, col: 3, mask: W | E },
        { row: 2, col: 4, mask: W | S },
        { row: 3, col: 4, mask: N | E },
        { row: 3, col: 5, mask: W | E }
      ]
    },
    {
      time: 90,
      decoys: 2,
      path: [
        { row: 3, col: 1, mask: W | S },
        { row: 4, col: 1, mask: N | E },
        { row: 4, col: 2, mask: W | S },
        { row: 5, col: 2, mask: N | E },
        { row: 5, col: 3, mask: W | E },
        { row: 5, col: 4, mask: W | N },
        { row: 4, col: 4, mask: S | E },
        { row: 4, col: 5, mask: W | N },
        { row: 3, col: 5, mask: S | E }
      ]
    },
    {
      time: 90,
      decoys: 2,
      path: [
        { row: 3, col: 1, mask: W | N },
        { row: 2, col: 1, mask: S | E },
        { row: 2, col: 2, mask: W | N },
        { row: 1, col: 2, mask: S | E },
        { row: 1, col: 3, mask: W | E },
        { row: 1, col: 4, mask: W | S },
        { row: 2, col: 4, mask: N | E },
        { row: 2, col: 5, mask: W | S },
        { row: 3, col: 5, mask: N | E }
      ]
    }
  ];

  const DECOY_MASKS = [W | E, N | S, W | N, W | S, E | N, E | S];

  function createGrid() {
    return Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => null));
  }

  function clampLevel(index) {
    return Math.max(0, Math.min(LEVELS.length - 1, Number.isInteger(index) ? index : 0));
  }

  function shuffle(items) {
    for (let index = items.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      const value = items[index];
      items[index] = items[swap];
      items[swap] = value;
    }
    return items;
  }

  function create(levelIndex, shuffleQueue) {
    const index = clampLevel(levelIndex);
    const level = LEVELS[index];
    const queue = level.path.map((cell) => cell.mask);
    for (let count = 0; count < level.decoys; count += 1) {
      queue.push(DECOY_MASKS[Math.floor(Math.random() * DECOY_MASKS.length)]);
    }
    if (shuffleQueue !== false) {
      shuffle(queue);
    }
    return {
      levelIndex: index,
      level,
      grid: createGrid(),
      queue,
      nextIndex: 0,
      history: [],
      phase: 'ready',
      timeLeft: level.time,
      flow: null,
      flowIndex: 0,
      flowTimer: 0,
      flowSuccess: false
    };
  }

  function sameCell(a, b) {
    return a.row === b.row && a.col === b.col;
  }

  function isSource(row, col) {
    return row === SOURCE.row && col === SOURCE.col;
  }

  function isSink(row, col) {
    return row === SINK.row && col === SINK.col;
  }

  function inBounds(row, col) {
    return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
  }

  function rotateMask(mask) {
    return ((mask & N) ? E : 0)
      | ((mask & E) ? S : 0)
      | ((mask & S) ? W : 0)
      | ((mask & W) ? N : 0);
  }

  function currentMask(state) {
    return state.nextIndex < state.queue.length ? state.queue[state.nextIndex] : null;
  }

  function rotateCurrent(state) {
    if ((state.phase !== 'ready' && state.phase !== 'playing') || state.nextIndex >= state.queue.length) {
      return false;
    }
    state.queue[state.nextIndex] = rotateMask(state.queue[state.nextIndex]);
    return true;
  }

  function place(state, row, col) {
    if (state.phase !== 'ready' && state.phase !== 'playing') {
      return false;
    }
    if (!inBounds(row, col) || isSource(row, col) || isSink(row, col)) {
      return false;
    }
    if (state.grid[row][col] !== null) {
      return false;
    }
    const mask = currentMask(state);
    if (mask === null) {
      return false;
    }
    state.grid[row][col] = mask;
    state.history.push({
      row,
      col,
      index: state.nextIndex,
      mask
    });
    state.nextIndex += 1;
    state.phase = 'playing';
    return true;
  }

  function undo(state) {
    if ((state.phase !== 'ready' && state.phase !== 'playing') || state.history.length === 0) {
      return false;
    }
    const last = state.history.pop();
    state.grid[last.row][last.col] = null;
    state.nextIndex = last.index;
    state.queue[last.index] = last.mask;
    if (state.history.length === 0) {
      state.phase = 'ready';
      state.timeLeft = state.level.time;
    }
    return true;
  }

  function computeFlow(state) {
    const path = [{ row: SOURCE.row, col: SOURCE.col }];
    const seen = new Set([`${SOURCE.row},${SOURCE.col}`]);
    let current = { row: SOURCE.row, col: SOURCE.col };
    let entry = W;
    let mask = SOURCE_MASK;
    let success = false;
    let guard = 0;

    while (guard < 100) {
      guard += 1;
      if (!mask || !(mask & entry)) {
        break;
      }
      const exits = DIRECTIONS.filter((direction) => direction !== entry && (mask & direction));
      if (exits.length !== 1) {
        break;
      }
      const direction = exits[0];
      const delta = DELTAS[direction];
      const next = {
        row: current.row + delta.row,
        col: current.col + delta.col
      };
      if (!inBounds(next.row, next.col)) {
        break;
      }
      const nextKey = `${next.row},${next.col}`;
      if (seen.has(nextKey)) {
        break;
      }
      seen.add(nextKey);
      if (isSink(next.row, next.col)) {
        path.push({ row: next.row, col: next.col });
        success = Boolean(SINK_MASK & OPPOSITE[direction]);
        break;
      }
      const nextMask = state.grid[next.row][next.col];
      if (!nextMask) {
        break;
      }
      path.push({ row: next.row, col: next.col });
      current = next;
      entry = OPPOSITE[direction];
      mask = nextMask;
    }

    return { path, success };
  }

  function startFlow(state) {
    if (state.phase !== 'ready' && state.phase !== 'playing') {
      return false;
    }
    const result = computeFlow(state);
    state.flow = result.path;
    state.flowIndex = 0;
    state.flowTimer = 0;
    state.flowSuccess = result.success;
    state.phase = 'flowing';
    return true;
  }

  function update(state, dt) {
    if (state.phase === 'playing') {
      state.timeLeft = Math.max(0, state.timeLeft - dt);
      if (state.timeLeft <= 0) {
        startFlow(state);
        return { won: false, lost: false, flowStarted: true };
      }
    } else if (state.phase === 'flowing') {
      if (state.flowIndex < state.flow.length - 1) {
        state.flowTimer += dt;
        if (state.flowTimer >= 0.16) {
          state.flowTimer = 0;
          state.flowIndex += 1;
        }
      } else {
        state.flowTimer += dt;
        if (state.flowTimer >= 0.35) {
          state.phase = state.flowSuccess ? 'won' : 'lost';
          return {
            won: state.phase === 'won',
            lost: state.phase === 'lost',
            flowStarted: false
          };
        }
      }
    }
    return {
      won: state.phase === 'won',
      lost: state.phase === 'lost',
      flowStarted: false
    };
  }

  function piecesPlaced(state) {
    return state.history.length;
  }

  function piecesLeft(state) {
    return Math.max(0, state.queue.length - state.nextIndex);
  }

  window.PipeDreamCore = {
    SIZE,
    N,
    E,
    S,
    W,
    SOURCE,
    SINK,
    SOURCE_MASK,
    SINK_MASK,
    LEVELS,
    create,
    computeFlow,
    place,
    undo,
    rotateCurrent,
    rotateMask,
    currentMask,
    startFlow,
    update,
    piecesPlaced,
    piecesLeft,
    sameCell,
    isSource,
    isSink
  };
})();
