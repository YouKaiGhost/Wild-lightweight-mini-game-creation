(function () {
  // Puzzle Bobble v0.1: aim, bounce, stick, match three, and drop the ceiling.
  const COLS = 12;
  const ROWS = 12;
  const COLORS = 5;
  const CELL = 40;
  const ROW_H = 34.641;
  const BOARD_X = 120;
  const BOARD_TOP = 60;
  const BOARD_W = COLS * CELL;
  const BUBBLE_R = 18;
  const SHOOTER_X = 360;
  const SHOOTER_Y = 570;
  const SHOT_SPEED = 720;
  const DESCEND_EVERY = 7;
  const INITIAL_ROWS = 4;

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
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function drawColor(state) {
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

  function cellX(row, col) {
    return BOARD_X + col * CELL + (row % 2 ? CELL / 2 : 0);
  }

  function cellY(row) {
    return BOARD_TOP + row * ROW_H;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function neighbors(row, col) {
    const result = [];
    const offsets = row % 2 === 0
      ? [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]]
      : [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]];
    offsets.forEach(([dr, dc]) => {
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
        result.push([r, c]);
      }
    });
    return result;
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
      shots: 0,
      grid: emptyGrid(),
      angle: -Math.PI / 2,
      current: 0,
      next: 0,
      projectile: null,
      shotsSinceDrop: 0,
      lossReason: '',
      lastClear: 0
    };
  }

  function fillInitial(state) {
    state.grid = emptyGrid();
    for (let row = 0; row < INITIAL_ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        state.grid[row][col] = drawColor(state);
      }
    }
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.bag = [];
    state.phase = 'playing';
    state.time = 0;
    state.score = 0;
    state.shots = 0;
    state.angle = -Math.PI / 2;
    state.projectile = null;
    state.shotsSinceDrop = 0;
    state.lossReason = '';
    state.lastClear = 0;
    fillInitial(state);
    state.current = drawColor(state);
    state.next = drawColor(state);
    return [{ type: 'start' }];
  }

  function setAim(state, angle) {
    state.angle = clamp(angle, -Math.PI + 0.14, -0.14);
  }

  function aimBy(state, delta) {
    setAim(state, state.angle + delta);
  }

  function shoot(state) {
    if (state.phase !== 'playing' || state.projectile) {
      return { ok: false, error: state.projectile ? 'flight' : 'phase', events: [] };
    }
    const color = state.current;
    state.current = state.next;
    state.next = drawColor(state);
    state.projectile = {
      x: SHOOTER_X + Math.cos(state.angle) * (BUBBLE_R + 8),
      y: SHOOTER_Y + Math.sin(state.angle) * (BUBBLE_R + 8),
      vx: Math.cos(state.angle) * SHOT_SPEED,
      vy: Math.sin(state.angle) * SHOT_SPEED,
      color
    };
    state.shots += 1;
    return {
      ok: true,
      events: [{ type: 'shoot', color, current: state.current, next: state.next }]
    };
  }

  function groupAt(grid, row, col, color, visited) {
    const stack = [[row, col]];
    const group = [];
    visited.add(`${row},${col}`);
    while (stack.length) {
      const [r, c] = stack.pop();
      group.push([r, c]);
      neighbors(r, c).forEach(([nr, nc]) => {
        const key = `${nr},${nc}`;
        if (grid[nr][nc] === color && !visited.has(key)) {
          visited.add(key);
          stack.push([nr, nc]);
        }
      });
    }
    return group;
  }

  function floatingBubbles(grid) {
    const visited = new Set();
    const queue = [];
    for (let col = 0; col < COLS; col += 1) {
      if (grid[0][col] !== null) {
        visited.add(`0,${col}`);
        queue.push([0, col]);
      }
    }
    while (queue.length) {
      const [row, col] = queue.pop();
      neighbors(row, col).forEach(([nr, nc]) => {
        const key = `${nr},${nc}`;
        if (grid[nr][nc] !== null && !visited.has(key)) {
          visited.add(key);
          queue.push([nr, nc]);
        }
      });
    }
    const floating = [];
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        if (grid[row][col] !== null && !visited.has(`${row},${col}`)) {
          floating.push([row, col]);
        }
      }
    }
    return floating;
  }

  function findSnapCell(state, hitRow, hitCol, x, y) {
    const candidates = [];
    if (hitRow === null) {
      for (let col = 0; col < COLS; col += 1) {
        if (state.grid[0][col] === null) {
          candidates.push([0, col]);
        }
      }
    } else {
      neighbors(hitRow, hitCol).forEach(([row, col]) => {
        if (state.grid[row][col] === null) {
          candidates.push([row, col]);
        }
      });
    }
    if (!candidates.length) {
      return null;
    }
    candidates.sort((a, b) => {
      const da = Math.hypot(cellX(a[0], a[1]) - x, cellY(a[0]) - y);
      const db = Math.hypot(cellX(b[0], b[1]) - x, cellY(b[0]) - y);
      return da - db;
    });
    return candidates[0];
  }

  function resolveStick(state, row, col, events) {
    const color = state.projectile.color;
    state.grid[row][col] = color;
    state.projectile = null;
    state.shotsSinceDrop += 1;
    events.push({ type: 'stick', row, col, color });

    const visited = new Set();
    const group = groupAt(state.grid, row, col, color, visited);
    if (group.length >= 3) {
      const points = group.length * 10;
      group.forEach(([r, c]) => {
        state.grid[r][c] = null;
      });
      state.score += points;
      state.lastClear = points;
      events.push({ type: 'pop', cells: group, points, color });

      const floating = floatingBubbles(state.grid);
      if (floating.length) {
        const dropPoints = floating.length * 20;
        floating.forEach(([r, c]) => {
          state.grid[r][c] = null;
        });
        state.score += dropPoints;
        events.push({ type: 'drop', cells: floating, points: dropPoints });
      }
    }

    if (state.grid[ROWS - 1].some((color) => color !== null)) {
      state.phase = 'lost';
      state.lossReason = 'line';
      events.push({ type: 'lost', score: state.score });
      return;
    }

    if (state.shotsSinceDrop >= DESCEND_EVERY) {
      descend(state, events);
    }
  }

  function descend(state, events) {
    state.shotsSinceDrop = 0;
    for (let row = ROWS - 1; row > 0; row -= 1) {
      state.grid[row] = state.grid[row - 1].slice();
    }
    state.grid[0] = Array(COLS).fill(null).map(() => drawColor(state));
    events.push({ type: 'descend', rows: 1 });
    const bottomFilled = state.grid[ROWS - 1].some((color) => color !== null);
    if (bottomFilled) {
      state.phase = 'lost';
      state.lossReason = 'line';
      events.push({ type: 'lost', score: state.score });
    }
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.25);
    const events = [];
    state.time += step;
    if (!state.projectile) {
      return events;
    }

    const projectile = state.projectile;
    projectile.x += projectile.vx * step;
    projectile.y += projectile.vy * step;

    if (projectile.x - BUBBLE_R < BOARD_X) {
      projectile.x = BOARD_X + BUBBLE_R;
      projectile.vx = Math.abs(projectile.vx);
      events.push({ type: 'bounce', x: projectile.x, y: projectile.y });
    } else if (projectile.x + BUBBLE_R > BOARD_X + BOARD_W) {
      projectile.x = BOARD_X + BOARD_W - BUBBLE_R;
      projectile.vx = -Math.abs(projectile.vx);
      events.push({ type: 'bounce', x: projectile.x, y: projectile.y });
    }

    if (projectile.y - BUBBLE_R <= BOARD_TOP) {
      const snap = findSnapCell(state, null, null, projectile.x, projectile.y);
      if (!snap) {
        state.projectile = null;
        state.phase = 'lost';
        state.lossReason = 'line';
        events.push({ type: 'lost', score: state.score });
        return events;
      }
      resolveStick(state, snap[0], snap[1], events);
      return events;
    }

    let hit = null;
    let hitDistance = Infinity;
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        if (state.grid[row][col] === null) {
          continue;
        }
        const distance = Math.hypot(
          projectile.x - cellX(row, col),
          projectile.y - cellY(row)
        );
        if (distance < BUBBLE_R * 2 - 2 && distance < hitDistance) {
          hit = [row, col];
          hitDistance = distance;
        }
      }
    }

    if (hit) {
      const snap = findSnapCell(state, hit[0], hit[1], projectile.x, projectile.y);
      if (!snap) {
        state.projectile = null;
        state.phase = 'lost';
        state.lossReason = 'line';
        events.push({ type: 'lost', score: state.score });
        return events;
      }
      resolveStick(state, snap[0], snap[1], events);
    }

    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      time: state.time,
      score: state.score,
      shots: state.shots,
      shotsSinceDrop: state.shotsSinceDrop,
      shotsUntilDrop: Math.max(1, DESCEND_EVERY - state.shotsSinceDrop),
      angle: state.angle,
      current: state.current,
      next: state.next,
      grid: state.grid.map((row) => row.slice()),
      projectile: state.projectile ? { ...state.projectile } : null,
      lossReason: state.lossReason
    };
  }

  window.PuzzleBobbleCore = {
    COLS,
    ROWS,
    COLORS,
    CELL,
    ROW_H,
    BOARD_X,
    BOARD_TOP,
    BOARD_W,
    BUBBLE_R,
    SHOOTER_X,
    SHOOTER_Y,
    SHOT_SPEED,
    DESCEND_EVERY,
    INITIAL_ROWS,
    cellX,
    cellY,
    neighbors,
    create,
    start,
    setAim,
    aimBy,
    shoot,
    update,
    counts,
    floatingBubbles,
    resolveStick,
    descend
  };
})();
