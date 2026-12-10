(function () {
  // Lady Bug v0.1: collect flowers in a maze with rotating gates and chasing bugs.
  const COLS = 13;
  const ROWS = 9;
  const CELL = 44;
  const BOARD_X = 74;
  const BOARD_Y = 150;
  const START = { col: 1, row: 7 };
  const MAX_ROUND = 3;
  const START_LIVES = 3;
  const MOVE_STEP = 0.11;
  const GATE_PERIOD = 4;
  const GATE_OPEN = 2.1;
  const FLOWER_SCORE = 10;
  const WIN_BONUS = 1500;
  const MAX_LOG = 30;
  const MAZE = [
    '#############',
    '#...........#',
    '#.###.#.###.#',
    '#.#.......#.#',
    '#.#.##.##.#.#',
    '#.#.......#.#',
    '#.###.#.###.#',
    '#...........#',
    '#############'
  ];
  const GATE_CELLS = [
    { col: 5, row: 2, phase: 0 },
    { col: 6, row: 4, phase: 1.3 },
    { col: 7, row: 6, phase: 2.6 }
  ];
  const BUG_SPAWNS = [
    { col: 6, row: 1 },
    { col: 11, row: 3 },
    { col: 1, row: 5 },
    { col: 6, row: 7 }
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

  function pushLog(state, key, values, kind) {
    state.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function makeWalls() {
    const walls = new Set();
    MAZE.forEach((line, row) => {
      line.split('').forEach((char, col) => {
        if (char === '#') {
          walls.add(cellKey(col, row));
        }
      });
    });
    return walls;
  }

  function makeFlowers() {
    const flowers = new Set();
    for (let row = 1; row < ROWS - 1; row += 1) {
      for (let col = 1; col < COLS - 1; col += 1) {
        if (MAZE[row][col] === '.' && !(col === START.col && row === START.row)) {
          flowers.add(cellKey(col, row));
        }
      }
    }
    return flowers;
  }

  function isFloor(state, col, row) {
    return col >= 0 && col < COLS && row >= 0 && row < ROWS
      && !state.walls.has(cellKey(col, row));
  }

  function gateOpen(state, gate) {
    const turn = ((state.time + gate.phase) % GATE_PERIOD + GATE_PERIOD) % GATE_PERIOD;
    return turn < GATE_OPEN;
  }

  function cellOpen(state, col, row) {
    if (!isFloor(state, col, row)) {
      return false;
    }
    for (let index = 0; index < state.gates.length; index += 1) {
      const gate = state.gates[index];
      if (gate.col === col && gate.row === row && !gateOpen(state, gate)) {
        return false;
      }
    }
    return true;
  }

  function bugAt(state, col, row) {
    return state.bugs.find((bug) => bug.col === col && bug.row === row) || null;
  }

  function resetPlayer(state) {
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.dirX = 0;
    state.player.dirY = 0;
    state.player.invulnerable = 2.2;
    state.player.moveTimer = 0;
    state.moveX = 0;
    state.moveY = 0;
  }

  function resetBugs(state) {
    const count = 1 + state.round;
    state.bugs = [];
    for (let index = 0; index < count; index += 1) {
      const spawn = BUG_SPAWNS[index % BUG_SPAWNS.length];
      state.bugs.push({
        id: `bug-${state.round}-${index}`,
        col: spawn.col,
        row: spawn.row,
        moveTimer: 0.25 + index * 0.1
      });
    }
  }

  function startRound(state, round) {
    state.round = round;
    state.flowers = makeFlowers();
    resetPlayer(state);
    resetBugs(state);
    pushLog(state, 'ladybug.roundStart', { round }, 'system');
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
      walls: makeWalls(),
      gates: GATE_CELLS.map((gate) => ({ ...gate })),
      flowers: makeFlowers(),
      player: {
        col: START.col,
        row: START.row,
        dirX: 0,
        dirY: 0,
        invulnerable: 0,
        moveTimer: 0
      },
      bugs: [],
      moveX: 0,
      moveY: 0,
      log: []
    };
    resetBugs(state);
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
    pushLog(state, 'ladybug.intro', {}, 'system');
    startRound(state, 1);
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

  function collectFlower(state, col, row, events) {
    const key = cellKey(col, row);
    if (!state.flowers.has(key)) {
      return;
    }
    state.flowers.delete(key);
    state.score += FLOWER_SCORE;
    events.push({
      type: 'flower',
      col,
      row,
      left: state.flowers.size,
      points: FLOWER_SCORE
    });
  }

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'ladybug.hit', { lives: state.lives }, 'bad');
    const point = cellCenter(state.player.col, state.player.row);
    const events = [{
      type: 'hit',
      x: point.x,
      y: point.y,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'ladybug.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPlayer(state);
    resetBugs(state);
    return events;
  }

  function clearRound(state) {
    const bonus = 200 * state.round;
    state.score += bonus;
    pushLog(state, 'ladybug.roundClear', { round: state.round, bonus }, 'good');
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
      pushLog(state, 'ladybug.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    startRound(state, state.round + 1);
    events.push({ type: 'roundStart', round: state.round });
    return events;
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
      if (!cellOpen(state, col, row) || bugAt(state, col, row)) {
        state.player.moveTimer = 0;
        if (bugAt(state, col, row) && state.player.invulnerable <= 0) {
          events.push(...loseLife(state, 'bug'));
        }
        break;
      }
      state.player.col = col;
      state.player.row = row;
      collectFlower(state, col, row, events);
      if (state.flowers.size === 0) {
        events.push(...clearRound(state));
        return events;
      }
      guard += 1;
    }
    return events;
  }

  function randomBugStep(state, bug) {
    const options = [
      { col: bug.col + 1, row: bug.row },
      { col: bug.col - 1, row: bug.row },
      { col: bug.col, row: bug.row + 1 },
      { col: bug.col, row: bug.row - 1 }
    ].filter((cell) => cellOpen(state, cell.col, cell.row));
    if (!options.length) {
      return null;
    }
    return options[Math.floor(state.rng() * options.length)];
  }

  function bfsBugStep(state, bug) {
    const queue = [{ col: bug.col, row: bug.row, first: null }];
    const seen = new Set([cellKey(bug.col, bug.row)]);
    while (queue.length) {
      const current = queue.shift();
      if (current.col === state.player.col && current.row === state.player.row) {
        return current.first;
      }
      const neighbors = [
        { col: current.col + 1, row: current.row },
        { col: current.col - 1, row: current.row },
        { col: current.col, row: current.row + 1 },
        { col: current.col, row: current.row - 1 }
      ];
      neighbors.forEach((next) => {
        const key = cellKey(next.col, next.row);
        if (!cellOpen(state, next.col, next.row) || seen.has(key)) {
          return;
        }
        seen.add(key);
        queue.push({
          col: next.col,
          row: next.row,
          first: current.first || { col: next.col, row: next.row }
        });
      });
    }
    return null;
  }

  function moveBugs(state, step) {
    const events = [];
    const interval = Math.max(0.34, 0.62 - state.round * 0.06);
    state.bugs.forEach((bug) => {
      if (state.phase !== 'playing') {
        return;
      }
      bug.moveTimer -= step;
      if (bug.moveTimer > 0) {
        return;
      }
      bug.moveTimer = interval;
      const next = bfsBugStep(state, bug) || randomBugStep(state, bug);
      if (!next) {
        return;
      }
      bug.col = next.col;
      bug.row = next.row;
      if (bug.col === state.player.col && bug.row === state.player.row && state.player.invulnerable <= 0) {
        events.push(...loseLife(state, 'bug'));
      }
    });
    return events;
  }

  function checkContact(state) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    const touch = state.bugs.some((bug) => (
      bug.col === state.player.col && bug.row === state.player.row
    ));
    return touch ? loseLife(state, 'bug') : [];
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
    events.push(...moveBugs(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...checkContact(state));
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
      walls: Array.from(state.walls).map(cellFromKey),
      gates: state.gates.map((gate) => ({
        col: gate.col,
        row: gate.row,
        phase: gate.phase,
        open: gateOpen(state, gate)
      })),
      flowers: Array.from(state.flowers).map(cellFromKey),
      flowersLeft: state.flowers.size,
      bugs: state.bugs.map((bug) => ({ ...bug })),
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.LadyBugCore = {
    COLS,
    ROWS,
    CELL,
    BOARD_X,
    BOARD_Y,
    START,
    MAX_ROUND,
    START_LIVES,
    MOVE_STEP,
    GATE_PERIOD,
    GATE_OPEN,
    FLOWER_SCORE,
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
