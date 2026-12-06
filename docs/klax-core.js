(function () {
  // Klax v0.1: catch falling tiles, stack them on a 5x5 rack, and clear lines of three.
  const COLS = 5;
  const ROWS = 5;
  const COLORS = 5;
  const QUEUE_CAP = 5;
  const MISS_LIMIT = 3;
  const CHUTE_COL = COLS;
  const CATCH_Y = 5.45;
  const GOAL_TYPES = ['any', 'horizontal', 'vertical', 'diagonal'];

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

  function goalFor(wave) {
    return {
      type: GOAL_TYPES[(wave - 1) % GOAL_TYPES.length],
      count: 2 + Math.floor((wave - 1) / 4)
    };
  }

  function speedFor(wave) {
    return Math.min(5.2, 2.2 + (wave - 1) * 0.3);
  }

  function spawnDelayFor(wave) {
    return Math.max(0.4, 0.9 - (wave - 1) * 0.06);
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    return {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      bag: [],
      phase: 'ready',
      time: 0,
      wave: 1,
      goal: goalFor(1),
      goalProgress: 0,
      score: 0,
      misses: 0,
      lossReason: '',
      grid: emptyGrid(),
      paddleCol: CHUTE_COL,
      queue: [],
      falling: null,
      spawnTimer: 0.8,
      fallSpeed: speedFor(1)
    };
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.bag = [];
    state.phase = 'playing';
    state.time = 0;
    state.wave = 1;
    state.goal = goalFor(1);
    state.goalProgress = 0;
    state.score = 0;
    state.misses = 0;
    state.lossReason = '';
    state.grid = emptyGrid();
    state.paddleCol = CHUTE_COL;
    state.queue = [];
    state.falling = null;
    state.spawnTimer = 0.8;
    state.fallSpeed = speedFor(1);
    return [{ type: 'start', wave: state.wave, goal: state.goal }];
  }

  function nextColor(state) {
    if (!state.bag.length) {
      state.bag = Array.from({ length: COLORS }, (_, index) => index);
      for (let index = state.bag.length - 1; index > 0; index -= 1) {
        const other = Math.floor(state.rng() * (index + 1));
        const value = state.bag[index];
        state.bag[index] = state.bag[other];
        state.bag[other] = value;
      }
    }
    return state.bag.pop();
  }

  function spawnTile(state) {
    state.falling = { color: nextColor(state), y: 0 };
    return { type: 'spawn', color: state.falling.color };
  }

  function setPaddle(state, col) {
    if (state.phase !== 'playing') {
      return false;
    }
    const next = Math.max(0, Math.min(CHUTE_COL, Math.trunc(col)));
    if (next === state.paddleCol) {
      return false;
    }
    state.paddleCol = next;
    return true;
  }

  function movePaddle(state, delta) {
    return setPaddle(state, state.paddleCol + Math.trunc(delta));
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
        grid[col][row] = row < stack.length ? stack[row] : null;
      }
    }
  }

  function isBoardFull(grid) {
    for (let col = 0; col < COLS; col += 1) {
      for (let row = 0; row < ROWS; row += 1) {
        if (grid[col][row] === null) {
          return false;
        }
      }
    }
    return true;
  }

  function matchesGoal(goal, line) {
    return goal.type === 'any' || goal.type === line.orientation;
  }

  function advanceWave(state) {
    state.wave += 1;
    state.goal = goalFor(state.wave);
    state.goalProgress = 0;
    state.misses = 0;
    state.grid = emptyGrid();
    state.queue = [];
    state.falling = null;
    state.paddleCol = CHUTE_COL;
    state.spawnTimer = spawnDelayFor(state.wave);
    state.fallSpeed = speedFor(state.wave);
    return { type: 'advance', wave: state.wave, goal: state.goal };
  }

  function resolveBoard(state) {
    const events = [];
    let cascade = 0;
    while (cascade < 20) {
      const lines = findLines(state.grid);
      if (!lines.length) {
        break;
      }
      cascade += 1;
      const cells = new Set();
      let points = 0;
      let matched = 0;
      lines.forEach((line) => {
        points += (50 + (line.length - 3) * 50) * cascade;
        line.cells.forEach(([col, row]) => {
          cells.add(`${col},${row}`);
        });
        if (matchesGoal(state.goal, line)) {
          matched += 1;
        }
      });
      state.goalProgress += matched;
      state.score += points;
      cells.forEach((key) => {
        const [col, row] = key.split(',').map(Number);
        state.grid[col][row] = null;
      });
      applyGravity(state.grid);
      events.push({
        type: 'clear',
        cascade,
        points,
        lines: lines.map((line) => ({
          orientation: line.orientation,
          color: line.color,
          length: line.length,
          cells: line.cells
        })),
        cells: Array.from(cells).map((key) => key.split(',').map(Number))
      });
    }

    if (state.goalProgress >= state.goal.count) {
      const completed = state.wave;
      const bonus = 100 * completed;
      state.score += bonus;
      const advance = advanceWave(state);
      events.push({ type: 'wave', completed, next: advance.wave, bonus });
      events.push(advance);
    } else if (isBoardFull(state.grid)) {
      state.phase = 'lost';
      state.lossReason = 'board';
      events.push({ type: 'lost', reason: 'board' });
    }
    return events;
  }

  function throwTile(state) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'phase', events: [] };
    }
    if (state.paddleCol >= COLS) {
      return { ok: false, error: 'chute', events: [] };
    }
    if (!state.queue.length) {
      return { ok: false, error: 'empty', events: [] };
    }
    const col = state.paddleCol;
    if (state.grid[col][ROWS - 1] !== null) {
      return { ok: false, error: 'full', events: [] };
    }
    let row = 0;
    while (row < ROWS && state.grid[col][row] !== null) {
      row += 1;
    }
    if (row >= ROWS) {
      return { ok: false, error: 'full', events: [] };
    }
    const color = state.queue.shift();
    state.grid[col][row] = color;
    const events = [{ type: 'place', color, col, row }];
    events.push(...resolveBoard(state));
    return { ok: true, events };
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.25);
    const events = [];
    state.time += step;

    if (state.falling) {
      state.falling.y += state.fallSpeed * step;
      if (state.falling.y >= CATCH_Y) {
        const caught = state.paddleCol === CHUTE_COL && state.queue.length < QUEUE_CAP;
        if (caught) {
          state.queue.push(state.falling.color);
          events.push({
            type: 'catch',
            color: state.falling.color,
            count: state.queue.length
          });
        } else {
          state.misses += 1;
          events.push({
            type: 'miss',
            color: state.falling.color,
            misses: state.misses,
            limit: MISS_LIMIT
          });
          if (state.misses >= MISS_LIMIT) {
            state.phase = 'lost';
            state.lossReason = 'misses';
            events.push({ type: 'lost', reason: 'misses' });
          }
        }
        state.falling = null;
        if (state.phase === 'playing') {
          state.spawnTimer = spawnDelayFor(state.wave);
        }
      }
    } else {
      state.spawnTimer -= step;
      if (state.spawnTimer <= 0) {
        events.push(spawnTile(state));
      }
    }

    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      wave: state.wave,
      goal: state.goal,
      goalProgress: state.goalProgress,
      score: state.score,
      misses: state.misses,
      missLimit: MISS_LIMIT,
      grid: state.grid.map((col) => col.slice()),
      paddleCol: state.paddleCol,
      queue: state.queue.slice(),
      falling: state.falling ? { color: state.falling.color, y: state.falling.y } : null,
      fallSpeed: state.fallSpeed,
      queueCap: QUEUE_CAP,
      colors: COLORS,
      chuteCol: CHUTE_COL,
      lossReason: state.lossReason
    };
  }

  window.KlaxCore = {
    COLS,
    ROWS,
    COLORS,
    QUEUE_CAP,
    MISS_LIMIT,
    CHUTE_COL,
    CATCH_Y,
    GOAL_TYPES,
    create,
    start,
    setPaddle,
    movePaddle,
    throwTile,
    update,
    findLines,
    resolveBoard,
    applyGravity,
    isBoardFull,
    goalFor,
    speedFor,
    spawnDelayFor,
    counts
  };
})();
