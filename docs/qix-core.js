(function () {
  // Qix v0.1: draw a trail, close it on claimed ground, and fill the region without the Qix.
  const COLS = 14;
  const ROWS = 10;
  const CELL = 40;
  const BOARD_X = 80;
  const BOARD_Y = 140;
  const START = { col: 0, row: 5 };
  const MAX_ROUND = 3;
  const START_LIVES = 3;
  const MOVE_STEP = 0.085;
  const TARGET = 0.8;
  const CELL_SCORE = 10;
  const WIN_BONUS = 1500;
  const INTERIOR_TOTAL = (COLS - 2) * (ROWS - 2);
  const TARGET_COUNT = Math.ceil(INTERIOR_TOTAL * TARGET);
  const MAX_LOG = 30;
  const QIX_ANGLES = [0.7, 2.3, 3.9, 5.5];

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function cellKey(col, row) {
    return `${col},${row}`;
  }

  function cellFromKey(key) {
    const [col, row] = key.split(',').map(Number);
    return { col, row };
  }

  function cellCenter(col, row) {
    return {
      x: BOARD_X + col * CELL + CELL / 2,
      y: BOARD_Y + row * CELL + CELL / 2
    };
  }

  function isInterior(col, row) {
    return col > 0 && col < COLS - 1 && row > 0 && row < ROWS - 1;
  }

  function pushLog(state, key, values, kind) {
    state.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function borderSet() {
    const cells = new Set();
    for (let col = 0; col < COLS; col += 1) {
      for (let row = 0; row < ROWS; row += 1) {
        if (!isInterior(col, row)) {
          cells.add(cellKey(col, row));
        }
      }
    }
    return cells;
  }

  function openCellNearCenter(state) {
    const centerCol = Math.floor(COLS / 2);
    const centerRow = Math.floor(ROWS / 2);
    let best = null;
    let bestDistance = Infinity;
    for (let col = 1; col < COLS - 1; col += 1) {
      for (let row = 1; row < ROWS - 1; row += 1) {
        if (state.claimed.has(cellKey(col, row))) {
          continue;
        }
        const distance = Math.abs(col - centerCol) + Math.abs(row - centerRow);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = { col, row };
        }
      }
    }
    return best || { col: centerCol, row: centerRow };
  }

  function resetQix(state) {
    const cell = openCellNearCenter(state);
    const point = cellCenter(cell.col, cell.row);
    const angle = QIX_ANGLES[Math.floor(state.rng() * QIX_ANGLES.length)] + state.round * 0.15;
    state.qix = {
      x: point.x,
      y: point.y,
      vx: Math.cos(angle),
      vy: Math.sin(angle),
      speed: 95 + state.round * 22
    };
  }

  function resetPlayer(state) {
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.dirX = 1;
    state.player.dirY = 0;
    state.player.invulnerable = 2.2;
    state.player.moveTimer = 0;
    state.moveX = 0;
    state.moveY = 0;
  }

  function makeRound(state, round) {
    state.round = round;
    state.claimed = borderSet();
    state.trail = [];
    state.trailSet = new Set();
    resetPlayer(state);
    resetQix(state);
    pushLog(state, 'qix.roundStart', { round }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      round: 1,
      maxRound: MAX_ROUND,
      score: 0,
      lives: START_LIVES,
      time: 0,
      claimed: borderSet(),
      trail: [],
      trailSet: new Set(),
      player: {
        col: START.col,
        row: START.row,
        dirX: 1,
        dirY: 0,
        invulnerable: 0,
        moveTimer: 0
      },
      qix: null,
      moveX: 0,
      moveY: 0,
      log: []
    };
    resetQix(state);
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.round = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.log = [];
    pushLog(state, 'qix.intro', {}, 'system');
    makeRound(state, 1);
    return state.log.slice();
  }

  function setDirection(state, dx, dy) {
    if (state.phase !== 'playing' || (dx && dy)) {
      return false;
    }
    if (dx || dy) {
      state.player.dirX = Math.sign(dx);
      state.player.dirY = Math.sign(dy);
    }
    state.moveX = Math.sign(dx);
    state.moveY = Math.sign(dy);
    if ((state.moveX || state.moveY) && state.player.moveTimer <= 0) {
      state.player.moveTimer = MOVE_STEP;
    }
    return true;
  }

  function clearDirection(state) {
    state.moveX = 0;
    state.moveY = 0;
  }

  function claimedCount(state) {
    let count = 0;
    state.claimed.forEach((key) => {
      const cell = cellFromKey(key);
      if (isInterior(cell.col, cell.row)) {
        count += 1;
      }
    });
    return count;
  }

  function claimPercent(state) {
    return Math.min(100, Math.floor((claimedCount(state) / INTERIOR_TOTAL) * 100));
  }

  function adjacentKeys(cell) {
    return [
      { col: cell.col + 1, row: cell.row },
      { col: cell.col - 1, row: cell.row },
      { col: cell.col, row: cell.row + 1 },
      { col: cell.col, row: cell.row - 1 }
    ];
  }

  function floodUnclaimed(state, fromCol, fromRow) {
    const seen = new Set();
    const startKey = cellKey(fromCol, fromRow);
    if (state.claimed.has(startKey)) {
      return seen;
    }
    const queue = [{ col: fromCol, row: fromRow }];
    seen.add(startKey);
    while (queue.length) {
      const cell = queue.shift();
      adjacentKeys(cell).forEach((next) => {
        if (next.col < 0 || next.col >= COLS || next.row < 0 || next.row >= ROWS) {
          return;
        }
        const key = cellKey(next.col, next.row);
        if (state.claimed.has(key) || seen.has(key)) {
          return;
        }
        seen.add(key);
        queue.push(next);
      });
    }
    return seen;
  }

  function closeTrail(state) {
    if (!state.trail.length) {
      return null;
    }
    const before = state.claimed.size;
    const qixCell = {
      col: Math.max(0, Math.min(COLS - 1, Math.floor((state.qix.x - BOARD_X) / CELL))),
      row: Math.max(0, Math.min(ROWS - 1, Math.floor((state.qix.y - BOARD_Y) / CELL)))
    };
    state.trail.forEach((cell) => {
      state.claimed.add(cellKey(cell.col, cell.row));
    });
    const reachable = floodUnclaimed(state, qixCell.col, qixCell.row);
    const filled = [];
    for (let col = 1; col < COLS - 1; col += 1) {
      for (let row = 1; row < ROWS - 1; row += 1) {
        const key = cellKey(col, row);
        if (state.claimed.has(key) || reachable.has(key)) {
          continue;
        }
        state.claimed.add(key);
        filled.push({ col, row });
      }
    }
    const gained = state.claimed.size - before;
    const cells = state.trail.concat(filled);
    const points = gained * CELL_SCORE;
    state.score += points;
    state.trail = [];
    state.trailSet = new Set();
    return {
      type: 'claim',
      cells,
      gained,
      points,
      percent: claimPercent(state),
      count: claimedCount(state)
    };
  }

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'qix.hit', { lives: state.lives }, 'bad');
    const qixPoint = state.qix ? { x: state.qix.x, y: state.qix.y } : cellCenter(2, 2);
    state.trail = [];
    state.trailSet = new Set();
    const events = [{
      type: 'hit',
      x: qixPoint.x,
      y: qixPoint.y,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'qix.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPlayer(state);
    resetQix(state);
    return events;
  }

  function clearRound(state) {
    const bonus = 300 * state.round;
    state.score += bonus;
    pushLog(state, 'qix.roundClear', { round: state.round, bonus }, 'good');
    const events = [{
      type: 'roundClear',
      round: state.round,
      bonus,
      nextRound: state.round < MAX_ROUND ? state.round + 1 : null
    }];
    if (state.round >= MAX_ROUND) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'qix.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    state.round += 1;
    makeRound(state, state.round);
    events.push({ type: 'roundStart', round: state.round });
    return events;
  }

  function qixCell(state) {
    return {
      col: Math.max(0, Math.min(COLS - 1, Math.floor((state.qix.x - BOARD_X) / CELL))),
      row: Math.max(0, Math.min(ROWS - 1, Math.floor((state.qix.y - BOARD_Y) / CELL)))
    };
  }

  function claimedAt(state, x, y) {
    if (x < BOARD_X || x > BOARD_X + COLS * CELL || y < BOARD_Y || y > BOARD_Y + ROWS * CELL) {
      return true;
    }
    const col = Math.max(0, Math.min(COLS - 1, Math.floor((x - BOARD_X) / CELL)));
    const row = Math.max(0, Math.min(ROWS - 1, Math.floor((y - BOARD_Y) / CELL)));
    return state.claimed.has(cellKey(col, row));
  }

  function qixTouch(state) {
    const cell = qixCell(state);
    if (state.trailSet.has(cellKey(cell.col, cell.row))) {
      return loseLife(state, 'trail');
    }
    const point = cellCenter(state.player.col, state.player.row);
    if (Math.hypot(state.qix.x - point.x, state.qix.y - point.y) < 25 && state.player.invulnerable <= 0) {
      return loseLife(state, 'qix');
    }
    return [];
  }

  function moveQix(state, step) {
    const touch = qixTouch(state);
    if (touch.length) {
      return touch;
    }
    const qix = state.qix;
    let remaining = qix.speed * step;
    let guard = 0;
    while (remaining > 0 && guard < 20) {
      const distance = Math.min(4, remaining);
      remaining -= distance;
      guard += 1;
      let nx = qix.x + qix.vx * distance;
      let ny = qix.y + qix.vy * distance;
      if (claimedAt(state, nx, qix.y)) {
        qix.vx *= -1;
        nx = qix.x + qix.vx * distance;
      }
      if (claimedAt(state, qix.x, ny)) {
        qix.vy *= -1;
        ny = qix.y + qix.vy * distance;
      }
      if (!claimedAt(state, nx, ny)) {
        qix.x = nx;
        qix.y = ny;
      } else {
        qix.vx *= -1;
        qix.vy *= -1;
      }
      const hit = qixTouch(state);
      if (hit.length) {
        return hit;
      }
    }
    return qixTouch(state);
  }

  function movePlayer(state, step) {
    const events = [];
    if (!state.moveX && !state.moveY) {
      state.player.moveTimer = 0;
      return events;
    }
    state.player.moveTimer += step;
    let guard = 0;
    while (state.player.moveTimer >= MOVE_STEP && guard < 2) {
      state.player.moveTimer -= MOVE_STEP;
      const col = state.player.col + state.moveX;
      const row = state.player.row + state.moveY;
      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
        state.player.moveTimer = 0;
        break;
      }
      const key = cellKey(col, row);
      if (state.qix) {
        const current = qixCell(state);
        const qixDistance = Math.hypot(
          state.qix.x - cellCenter(col, row).x,
          state.qix.y - cellCenter(col, row).y
        );
        if ((current.col === col && current.row === row) || qixDistance < 24) {
          events.push(...loseLife(state, 'qix'));
          break;
        }
      }
      const wasTrail = state.trailSet.has(key);
      const claimed = state.claimed.has(key);
      state.player.col = col;
      state.player.row = row;
      if (claimed || wasTrail) {
        if (state.trail.length) {
          const claim = closeTrail(state);
          if (claim) {
            events.push(claim);
            pushLog(state, 'qix.claim', {
              gained: claim.gained,
              percent: claim.percent
            }, 'good');
            if (claimedCount(state) >= TARGET_COUNT) {
              events.push(...clearRound(state));
              return events;
            }
          }
        }
      } else if (isInterior(col, row)) {
        state.trail.push({ col, row });
        state.trailSet.add(key);
      }
      guard += 1;
    }
    return events;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    state.time += step;
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    const events = [];
    events.push(...movePlayer(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...moveQix(state, step));
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      round: state.round,
      maxRound: state.maxRound,
      score: state.score,
      lives: state.lives,
      time: state.time,
      player: { ...state.player },
      qix: state.qix ? { ...state.qix } : null,
      claimed: Array.from(state.claimed).map(cellFromKey),
      trail: state.trail.map((cell) => ({ ...cell })),
      claimedCount: claimedCount(state),
      targetCount: TARGET_COUNT,
      interiorTotal: INTERIOR_TOTAL,
      percent: claimPercent(state),
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.QixCore = {
    COLS,
    ROWS,
    CELL,
    BOARD_X,
    BOARD_Y,
    START,
    MAX_ROUND,
    START_LIVES,
    MOVE_STEP,
    TARGET,
    TARGET_COUNT,
    INTERIOR_TOTAL,
    CELL_SCORE,
    WIN_BONUS,
    cellCenter,
    create,
    start,
    setDirection,
    clearDirection,
    update,
    counts
  };
})();
