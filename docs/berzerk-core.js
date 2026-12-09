(function () {
  // Berzerk v0.1: clear room after room, shoot the robots, and outrun Evil Otto.
  const COLS = 15;
  const ROWS = 11;
  const START = { col: 2, row: 5 };
  const EXIT = { col: 14, row: 5 };
  const MAX_ROOM = 5;
  const START_LIVES = 3;
  const PLAYER_STEP = 0.14;
  const FIRE_COOLDOWN = 0.28;
  const ROBOT_BASE_MOVE = 0.58;
  const ROBOT_FIRE_COOLDOWN = 1.5;
  const ROBOT_AIM_TIME = 0.5;
  const OTTO_DELAY = 9;
  const OTTO_STEP = 0.42;
  const ROBOT_SCORE = 100;
  const ROOM_BONUS = 200;
  const WIN_BONUS = 1000;
  const MAX_LOG = 30;

  const ROOM_WALLS = [
    [
      [4, 2], [5, 2], [6, 2], [4, 3], [5, 3], [6, 3],
      [9, 2], [10, 2], [11, 2], [9, 3], [10, 3], [11, 3],
      [4, 7], [5, 7], [6, 7], [4, 8], [5, 8], [6, 8],
      [9, 7], [10, 7], [11, 7], [9, 8], [10, 8], [11, 8],
      [7, 3], [7, 4], [7, 6], [7, 7]
    ],
    [
      [3, 2], [4, 2], [5, 2], [3, 3], [5, 3], [3, 4], [4, 4], [5, 4],
      [9, 2], [10, 2], [11, 2], [9, 3], [11, 3], [9, 4], [10, 4], [11, 4],
      [3, 6], [4, 6], [5, 6], [3, 7], [5, 7], [3, 8], [4, 8], [5, 8],
      [9, 6], [10, 6], [11, 6], [9, 7], [11, 7], [9, 8], [10, 8], [11, 8],
      [7, 2], [7, 3], [7, 7], [7, 8]
    ],
    [
      [2, 2], [3, 2], [4, 2], [5, 2], [6, 2],
      [8, 2], [9, 2], [10, 2], [11, 2], [12, 2],
      [2, 8], [3, 8], [4, 8], [5, 8], [6, 8],
      [8, 8], [9, 8], [10, 8], [11, 8], [12, 8],
      [3, 3], [3, 4], [11, 3], [11, 4],
      [3, 6], [3, 7], [11, 6], [11, 7],
      [6, 4], [8, 4], [6, 6], [8, 6]
    ],
    [
      [2, 2], [2, 3], [2, 4], [2, 6], [2, 7], [2, 8],
      [12, 2], [12, 3], [12, 4], [12, 6], [12, 7], [12, 8],
      [5, 2], [5, 3], [7, 2], [7, 3], [9, 2], [9, 3],
      [5, 7], [5, 8], [7, 7], [7, 8], [9, 7], [9, 8],
      [5, 4], [9, 4], [5, 6], [9, 6]
    ],
    [
      [3, 1], [3, 2], [3, 3], [3, 4],
      [6, 1], [6, 2], [6, 3],
      [9, 1], [9, 2], [9, 3],
      [11, 1], [11, 2], [12, 2],
      [3, 6], [3, 7], [3, 8], [3, 9],
      [6, 6], [6, 7], [6, 8],
      [9, 6], [9, 7], [9, 8],
      [11, 6], [12, 6],
      [5, 4], [7, 4], [8, 4], [5, 6], [7, 6], [8, 6]
    ]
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

  function pushLog(state, key, values, kind) {
    state.log.push({
      key,
      values: values || {},
      kind: kind || 'narration'
    });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function makeWalls(room) {
    const walls = new Set();
    for (let col = 0; col < COLS; col += 1) {
      for (let row = 0; row < ROWS; row += 1) {
        if (col === 0 || col === COLS - 1 || row === 0 || row === ROWS - 1) {
          walls.add(cellKey(col, row));
        }
      }
    }
    walls.delete(cellKey(EXIT.col, EXIT.row));
    const list = ROOM_WALLS[(room - 1) % ROOM_WALLS.length] || [];
    list.forEach(([col, row]) => {
      if (col === START.col && row === START.row) {
        return;
      }
      if (col === EXIT.col && row === EXIT.row) {
        return;
      }
      walls.add(cellKey(col, row));
    });
    return walls;
  }

  function isWall(state, col, row) {
    return state.walls.has(cellKey(col, row));
  }

  function isOpen(state, col, row) {
    return col >= 0 && col < COLS && row >= 0 && row < ROWS && !isWall(state, col, row);
  }

  function robotAt(state, col, row) {
    return state.robots.find((robot) => robot.col === col && robot.row === row) || null;
  }

  function makeRobots(state) {
    const count = Math.min(8, 2 + state.room);
    const candidates = [];
    for (let col = 1; col < COLS - 1; col += 1) {
      for (let row = 1; row < ROWS - 1; row += 1) {
        if (!isOpen(state, col, row)) {
          continue;
        }
        if (col === START.col && row === START.row) {
          continue;
        }
        if (col === EXIT.col && row === EXIT.row) {
          continue;
        }
        const distance = Math.abs(col - START.col) + Math.abs(row - START.row);
        if (distance >= 4 && row !== START.row && col !== START.col) {
          candidates.push({ col, row });
        }
      }
    }
    const all = [];
    for (let col = 1; col < COLS - 1; col += 1) {
      for (let row = 1; row < ROWS - 1; row += 1) {
        if (isOpen(state, col, row)
          && !(col === START.col && row === START.row)
          && !(col === EXIT.col && row === EXIT.row)) {
          all.push({ col, row });
        }
      }
    }
    const pool = candidates.length >= count ? candidates : all;
    const shuffled = pool.slice();
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(state.rng() * (index + 1));
      const temp = shuffled[index];
      shuffled[index] = shuffled[swap];
      shuffled[swap] = temp;
    }
    return shuffled.slice(0, count).map((cell, index) => ({
      id: `robot-${state.room}-${index}`,
      col: cell.col,
      row: cell.row,
      moveTimer: state.rng() * (ROBOT_BASE_MOVE - state.room * 0.03),
      fireTimer: 0.5 + state.rng() * 0.9,
      aim: 0,
      aimDir: null
    }));
  }

  function startRoom(state, room) {
    state.room = room;
    state.walls = makeWalls(room);
    state.robots = makeRobots(state);
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.dirX = 1;
    state.player.dirY = 0;
    state.player.moveTimer = 0;
    state.player.invulnerable = 2.2;
    state.ottoTimer = OTTO_DELAY;
    state.otto = null;
    state.fireCooldown = 0;
    state.moveX = 0;
    state.moveY = 0;
    state.firing = false;
    pushLog(state, 'berzerk.roomStart', {
      room,
      robots: state.robots.length
    }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      room: 1,
      maxRoom: MAX_ROOM,
      score: 0,
      lives: START_LIVES,
      time: 0,
      ottoTimer: OTTO_DELAY,
      otto: null,
      fireCooldown: 0,
      moveX: 0,
      moveY: 0,
      firing: false,
      walls: makeWalls(1),
      player: {
        col: START.col,
        row: START.row,
        dirX: 1,
        dirY: 0,
        moveTimer: 0,
        invulnerable: 0
      },
      robots: [],
      log: []
    };
    state.robots = makeRobots(state);
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.room = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.ottoTimer = OTTO_DELAY;
    state.otto = null;
    state.fireCooldown = 0;
    state.moveX = 0;
    state.moveY = 0;
    state.firing = false;
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.dirX = 1;
    state.player.dirY = 0;
    state.player.moveTimer = 0;
    state.player.invulnerable = 0;
    state.walls = makeWalls(1);
    state.robots = [];
    state.log = [];
    pushLog(state, 'berzerk.intro', {}, 'system');
    startRoom(state, 1);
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
    const idle = !state.moveX && !state.moveY;
    state.moveX = Math.sign(dx);
    state.moveY = Math.sign(dy);
    if (idle && (state.moveX || state.moveY)) {
      state.player.moveTimer = PLAYER_STEP;
    }
    return true;
  }

  function clearDirection(state) {
    state.moveX = 0;
    state.moveY = 0;
  }

  function setFiring(state, on) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.firing = Boolean(on);
    return true;
  }

  function beam(state, col, row, dx, dy) {
    const path = [];
    let nextCol = col + dx;
    let nextRow = row + dy;
    while (isOpen(state, nextCol, nextRow)) {
      path.push({ col: nextCol, row: nextRow });
      nextCol += dx;
      nextRow += dy;
    }
    return path;
  }

  function aligned(state, robot) {
    const player = state.player;
    if (robot.col !== player.col && robot.row !== player.row) {
      return null;
    }
    const dx = Math.sign(player.col - robot.col);
    const dy = Math.sign(player.row - robot.row);
    if (!dx && !dy) {
      return null;
    }
    const path = beam(state, robot.col, robot.row, dx, dy);
    const hit = path.some((cell) => cell.col === player.col && cell.row === player.row);
    return hit ? { dx, dy } : null;
  }

  function firePlayer(state) {
    const dx = state.player.dirX;
    const dy = state.player.dirY;
    if (!dx && !dy) {
      return [];
    }
    const path = beam(state, state.player.col, state.player.row, dx, dy);
    let hit = null;
    let hitIndex = -1;
    for (let index = 0; index < path.length; index += 1) {
      const cell = path[index];
      if (robotAt(state, cell.col, cell.row)) {
        hit = cell;
        hitIndex = index;
        break;
      }
    }
    const events = [{
      type: 'fire',
      from: { col: state.player.col, row: state.player.row },
      dir: { dx, dy },
      path: hitIndex >= 0 ? path.slice(0, hitIndex + 1) : path,
      hit: Boolean(hit)
    }];
    if (hit) {
      const robot = robotAt(state, hit.col, hit.row);
      state.robots = state.robots.filter((entry) => entry !== robot);
      state.score += ROBOT_SCORE;
      events.push({
        type: 'kill',
        col: hit.col,
        row: hit.row,
        points: ROBOT_SCORE
      });
    }
    state.fireCooldown = FIRE_COOLDOWN;
    return events;
  }

  function loseLife(state, source, col, row) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'berzerk.hit', {
      lives: state.lives
    }, 'bad');
    const events = [{
      type: 'hit',
      col,
      row,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'berzerk.matchLost', {
        score: state.score
      }, 'bad');
      events.push({
        type: 'matchEnd',
        won: false,
        score: state.score
      });
      return events;
    }
    const room = state.room;
    startRoom(state, room);
    state.player.invulnerable = 2.2;
    return events;
  }

  function movePlayer(state, step) {
    if (!state.moveX && !state.moveY) {
      state.player.moveTimer = 0;
      return [];
    }
    state.player.moveTimer += step;
    const events = [];
    let guard = 0;
    while (state.player.moveTimer >= PLAYER_STEP && guard < 3) {
      state.player.moveTimer -= PLAYER_STEP;
      const col = state.player.col + state.moveX;
      const row = state.player.row + state.moveY;
      const robot = robotAt(state, col, row);
      const otto = state.otto && state.otto.col === col && state.otto.row === row;
      const exitLocked = col === EXIT.col && row === EXIT.row && state.robots.length > 0;
      if (isWall(state, col, row) || robot || otto || exitLocked) {
        if ((robot || otto) && state.player.invulnerable <= 0) {
          events.push(...loseLife(state, robot ? 'robot' : 'otto', state.player.col, state.player.row));
        }
        state.player.moveTimer = 0;
        break;
      }
      state.player.col = col;
      state.player.row = row;
      if (col === EXIT.col && row === EXIT.row) {
        events.push(...exitRoom(state));
        return events;
      }
      guard += 1;
    }
    return events;
  }

  function exitRoom(state) {
    const room = state.room;
    const bonus = state.robots.length === 0 ? ROOM_BONUS + room * 100 : 0;
    if (bonus) {
      state.score += bonus;
      pushLog(state, 'berzerk.roomClear', {
        room,
        bonus
      }, 'good');
    } else {
      pushLog(state, 'berzerk.escape', {
        room
      }, 'system');
    }
    const events = [{
      type: 'exit',
      room,
      bonus,
      nextRoom: room < MAX_ROOM ? room + 1 : null
    }];
    if (room >= MAX_ROOM) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'berzerk.matchWon', {
        score: state.score
      }, 'good');
      events.push({
        type: 'matchEnd',
        won: true,
        score: state.score,
        bonus: winBonus
      });
      return events;
    }
    startRoom(state, room + 1);
    events.push({
      type: 'roomStart',
      room: state.room
    });
    return events;
  }

  function bfsStep(state, fromCol, fromRow, targetCol, targetRow) {
    const queue = [{ col: fromCol, row: fromRow, first: null }];
    const seen = new Set([cellKey(fromCol, fromRow)]);
    const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (queue.length) {
      const current = queue.shift();
      if (current.col === targetCol && current.row === targetRow) {
        return current.first;
      }
      directions.forEach(([dx, dy]) => {
        const col = current.col + dx;
        const row = current.row + dy;
        const key = cellKey(col, row);
        if (isOpen(state, col, row) && !seen.has(key)) {
          seen.add(key);
          queue.push({
            col,
            row,
            first: current.first || { dx, dy }
          });
        }
      });
    }
    return null;
  }

  function randomStep(state, robot) {
    const options = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => (
      isOpen(state, robot.col + dx, robot.row + dy)
    ));
    if (!options.length) {
      return null;
    }
    return options[Math.floor(state.rng() * options.length)];
  }

  function fireRobot(state, robot, dir) {
    const path = beam(state, robot.col, robot.row, dir.dx, dir.dy);
    const hitPlayer = path.some((cell) => (
      cell.col === state.player.col && cell.row === state.player.row
    ));
    const events = [{
      type: 'robotFire',
      from: { col: robot.col, row: robot.row },
      dir,
      path,
      hitPlayer
    }];
    if (hitPlayer) {
      events.push(...loseLife(state, 'laser', state.player.col, state.player.row));
    }
    robot.aim = 0;
    robot.aimDir = null;
    robot.fireTimer = ROBOT_FIRE_COOLDOWN;
    return events;
  }

  function updateRobots(state, step) {
    const events = [];
    const interval = Math.max(0.34, ROBOT_BASE_MOVE - state.room * 0.03);
    state.robots.forEach((robot) => {
      if (state.phase !== 'playing') {
        return;
      }
      robot.fireTimer = Math.max(0, robot.fireTimer - step);
      const line = aligned(state, robot);
      if (line) {
        if (robot.aim > 0) {
          robot.aim = Math.max(0, robot.aim - step);
          if (robot.aim <= 0) {
            events.push(...fireRobot(state, robot, line));
          }
        } else if (robot.fireTimer <= 0) {
          robot.aim = ROBOT_AIM_TIME;
          robot.aimDir = line;
        }
        return;
      }
      robot.aim = 0;
      robot.aimDir = null;
      robot.moveTimer += step;
      if (robot.moveTimer < interval) {
        return;
      }
      robot.moveTimer = 0;
      const next = bfsStep(state, robot.col, robot.row, state.player.col, state.player.row)
        || randomStep(state, robot);
      if (!next) {
        return;
      }
      const col = robot.col + next.dx;
      const row = robot.row + next.dy;
      if (col === state.player.col && row === state.player.row) {
        events.push(...loseLife(state, 'robot', state.player.col, state.player.row));
        return;
      }
      robot.col = col;
      robot.row = row;
    });
    return events;
  }

  function spawnOtto(state) {
    const open = [];
    for (let col = 1; col < COLS - 1; col += 1) {
      for (let row = 1; row < ROWS - 1; row += 1) {
        if (!isOpen(state, col, row)) {
          continue;
        }
        const distance = Math.abs(col - state.player.col) + Math.abs(row - state.player.row);
        if (distance > 5) {
          open.push({ col, row });
        }
      }
    }
    const cell = open[Math.floor(state.rng() * open.length)] || { col: 7, row: 2 };
    state.otto = {
      col: cell.col,
      row: cell.row,
      moveTimer: 0
    };
    pushLog(state, 'berzerk.otto', {}, 'bad');
    return [{
      type: 'otto',
      col: state.otto.col,
      row: state.otto.row
    }];
  }

  function updateOtto(state, step) {
    if (!state.otto) {
      state.ottoTimer = Math.max(0, state.ottoTimer - step);
      if (state.ottoTimer <= 0) {
        return spawnOtto(state);
      }
      return [];
    }
    state.otto.moveTimer += step;
    if (state.otto.moveTimer < OTTO_STEP) {
      return [];
    }
    state.otto.moveTimer = 0;
    const next = bfsStep(state, state.otto.col, state.otto.row, state.player.col, state.player.row);
    if (!next) {
      return [];
    }
    state.otto.col += next.dx;
    state.otto.row += next.dy;
    if (state.otto.col === state.player.col && state.otto.row === state.player.row) {
      return loseLife(state, 'otto', state.player.col, state.player.row);
    }
    return [];
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    state.time += step;
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    state.fireCooldown = Math.max(0, state.fireCooldown - step);
    const events = [];
    events.push(...movePlayer(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.firing && state.fireCooldown <= 0) {
      events.push(...firePlayer(state));
    }
    events.push(...updateRobots(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateOtto(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.otto && state.otto.col === state.player.col && state.otto.row === state.player.row) {
      events.push(...loseLife(state, 'otto', state.player.col, state.player.row));
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      room: state.room,
      maxRoom: state.maxRoom,
      score: state.score,
      lives: state.lives,
      time: state.time,
      ottoTimer: state.ottoTimer,
      otto: state.otto ? { ...state.otto } : null,
      player: { ...state.player },
      walls: Array.from(state.walls).map((key) => {
        const [col, row] = key.split(',').map(Number);
        return { col, row };
      }),
      robots: state.robots.map((robot) => ({ ...robot })),
      robotsLeft: state.robots.length,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.BerzerkCore = {
    COLS,
    ROWS,
    START,
    EXIT,
    MAX_ROOM,
    START_LIVES,
    PLAYER_STEP,
    FIRE_COOLDOWN,
    OTTO_DELAY,
    OTTO_STEP,
    ROBOT_SCORE,
    ROOM_BONUS,
    WIN_BONUS,
    create,
    start,
    setDirection,
    clearDirection,
    setFiring,
    update,
    counts
  };
})();
