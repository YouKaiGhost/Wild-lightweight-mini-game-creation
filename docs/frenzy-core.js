(function () {
  // Frenzy v0.1: shoot the robots, shoot the walls, and escape through the doors.
  const COLS = 19;
  const ROWS = 13;
  const CELL = 32;
  const BOARD_X = 56;
  const BOARD_Y = 84;
  const BOARD_W = COLS * CELL;
  const BOARD_H = ROWS * CELL;
  const START = { col: 9, row: 6 };
  const DOORS = [
    { col: 0, row: 6, side: 'west' },
    { col: 18, row: 6, side: 'east' }
  ];
  const MAX_ROOM = 5;
  const START_LIVES = 3;
  const PLAYER_STEP = 0.13;
  const FIRE_COOLDOWN = 0.22;
  const PLAYER_BULLET_SPEED = 520;
  const ENEMY_BULLET_SPEED = 250;
  const BULLET_LIFE = 1.2;
  const ROBOT_SCORE = 100;
  const EXIT_BONUS = 100;
  const CLEAR_BONUS = 200;
  const WIN_BONUS = 1500;
  const ROBOT_BASE_STEP = 0.5;
  const ROBOT_STAGE_STEP = 0.03;
  const RESET_INVULNERABLE = 2.2;
  const MAX_LOG = 30;

  const LAYOUT = [
    '###################',
    '#.................#',
    '#....BB.....BB....#',
    '#....BB.....BB....#',
    '#.................#',
    '#...B...B...B.....#',
    'D.................D',
    '#...B...B...B.....#',
    '#.................#',
    '#....BB.....BB....#',
    '#....BB.....BB....#',
    '#.................#',
    '###################'
  ];

  const ROBOT_SPAWNS = [
    { col: 3, row: 2 }, { col: 15, row: 2 },
    { col: 3, row: 10 }, { col: 15, row: 10 },
    { col: 9, row: 3 }, { col: 9, row: 9 },
    { col: 5, row: 6 }, { col: 13, row: 6 }
  ];

  const DIRS = [
    { dx: 0, dy: -1 },
    { dx: -1, dy: 0 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 }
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

  function key(col, row) {
    return `${col},${row}`;
  }

  function pushLog(state, logKey, values, kind) {
    state.log.push({ key: logKey, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function baseCell(col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
      return '#';
    }
    return LAYOUT[row][col];
  }

  function tile(state, col, row) {
    const cell = baseCell(col, row);
    if (cell === 'B' && state.brokenWalls.has(key(col, row))) {
      return '.';
    }
    return cell;
  }

  function isDoor(state, col, row) {
    return baseCell(col, row) === 'D';
  }

  function passable(state, col, row) {
    const cell = tile(state, col, row);
    return cell === '.' || cell === 'D';
  }

  function cellCenter(col, row) {
    return {
      x: BOARD_X + col * CELL + CELL / 2,
      y: BOARD_Y + row * CELL + CELL / 2
    };
  }

  function resetPlayer(state, col, row, invulnerable) {
    state.player.col = col;
    state.player.row = row;
    state.player.dirX = 0;
    state.player.dirY = 0;
    state.player.facingX = 1;
    state.player.facingY = 0;
    state.player.moveTimer = 0;
    state.player.invulnerable = invulnerable;
  }

  function spawnRobots(state) {
    const count = 3 + Math.floor((state.room - 1) / 2);
    state.robots = [];
    for (let index = 0; index < count; index += 1) {
      const spawn = ROBOT_SPAWNS[index];
      state.robots.push({
        id: `robot-${state.room}-${index}`,
        col: spawn.col,
        row: spawn.row,
        moveTimer: 0.4 + index * 0.12,
        fireTimer: 1.1 + index * 0.2,
        color: index % 3
      });
    }
  }

  function setupRoom(state, room, entryCol, entryRow) {
    state.room = room;
    state.brokenWalls = new Set();
    state.bullets = [];
    state.enemyBullets = [];
    state.firing = false;
    state.fireCooldown = 0;
    resetPlayer(state, entryCol, entryRow, 1.8);
    spawnRobots(state);
    pushLog(state, 'frenzy.roomStart', { room }, 'system');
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
      player: {
        col: START.col,
        row: START.row,
        dirX: 0,
        dirY: 0,
        facingX: 1,
        facingY: 0,
        moveTimer: 0,
        invulnerable: 0
      },
      robots: [],
      bullets: [],
      enemyBullets: [],
      brokenWalls: new Set(),
      fireCooldown: 0,
      firing: false,
      log: []
    };
    setupRoom(state, 1, START.col, START.row);
    state.phase = 'ready';
    state.player.invulnerable = 0;
    state.log = [];
    return state;
  }

  function start(state) {
    state.phase = 'playing';
    state.room = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.log = [];
    pushLog(state, 'frenzy.intro', {}, 'system');
    setupRoom(state, 1, START.col, START.row);
    return state.log.slice();
  }

  function setDirection(state, dx, dy) {
    if (state.phase !== 'playing' || (dx && dy)) {
      return false;
    }
    if (!dx && !dy) {
      return true;
    }
    if (dx) {
      state.player.dirX = Math.sign(dx);
      state.player.dirY = 0;
      state.player.facingX = Math.sign(dx);
      state.player.facingY = 0;
    } else {
      state.player.dirX = 0;
      state.player.dirY = Math.sign(dy);
      state.player.facingX = 0;
      state.player.facingY = Math.sign(dy);
    }
    return true;
  }

  function clearDirection(state) {
    state.player.dirX = 0;
    state.player.dirY = 0;
  }

  function setFiring(state, on) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.firing = Boolean(on);
    return true;
  }

  function loseLife(state, source) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'frenzy.hit', { lives: state.lives }, 'bad');
    const center = cellCenter(state.player.col, state.player.row);
    const events = [{
      type: 'hit', x: center.x, y: center.y, lives: state.lives, source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'frenzy.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPlayer(state, START.col, START.row, RESET_INVULNERABLE);
    state.firing = false;
    state.bullets = [];
    state.enemyBullets = [];
    state.fireCooldown = 0;
    return events;
  }

  function finishRoom(state) {
    const cleared = state.robots.length === 0;
    const bonus = EXIT_BONUS * state.room + (cleared ? CLEAR_BONUS * state.room : 0);
    state.score += bonus;
    pushLog(state, 'frenzy.roomClear', { room: state.room, bonus, cleared }, 'good');
    const events = [{
      type: 'roomClear',
      room: state.room,
      bonus,
      cleared,
      nextRoom: state.room < MAX_ROOM ? state.room + 1 : null
    }];
    if (state.room >= MAX_ROOM) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 250;
      state.score += winBonus;
      pushLog(state, 'frenzy.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    state.room += 1;
    setupRoom(state, state.room, START.col, START.row);
    events.push({ type: 'roomStart', room: state.room });
    return events;
  }

  function firePlayer(state) {
    let dx = state.player.facingX;
    let dy = state.player.facingY;
    if (!dx && !dy) {
      dx = 1;
    }
    const center = cellCenter(state.player.col, state.player.row);
    state.bullets.push({
      x: center.x + dx * 18,
      y: center.y + dy * 18,
      vx: dx * PLAYER_BULLET_SPEED,
      vy: dy * PLAYER_BULLET_SPEED,
      life: BULLET_LIFE
    });
    state.fireCooldown = FIRE_COOLDOWN;
    return [{
      type: 'fire', x: center.x, y: center.y, dirX: dx, dirY: dy
    }];
  }

  function movePlayer(state, step) {
    const events = [];
    if (!state.player.dirX && !state.player.dirY) {
      state.player.moveTimer = 0;
      return events;
    }
    state.player.moveTimer -= step;
    if (state.player.moveTimer > 0) {
      return events;
    }
    const nextCol = state.player.col + state.player.dirX;
    const nextRow = state.player.row + state.player.dirY;
    if (!passable(state, nextCol, nextRow)) {
      state.player.moveTimer = 0;
      return events;
    }
    state.player.col = nextCol;
    state.player.row = nextRow;
    state.player.moveTimer = PLAYER_STEP;
    if (state.player.dirX) {
      state.player.facingX = Math.sign(state.player.dirX);
      state.player.facingY = 0;
    } else {
      state.player.facingX = 0;
      state.player.facingY = Math.sign(state.player.dirY);
    }
    if (isDoor(state, nextCol, nextRow)) {
      events.push(...finishRoom(state));
      return events;
    }
    const caught = state.robots.some((robot) => (
      robot.col === nextCol && robot.row === nextRow
    ));
    if (caught) {
      events.push(...loseLife(state, 'robot'));
    }
    return events;
  }

  function hasLine(state, robot) {
    if (robot.col !== state.player.col && robot.row !== state.player.row) {
      return false;
    }
    const dx = Math.sign(state.player.col - robot.col);
    const dy = Math.sign(state.player.row - robot.row);
    let col = robot.col + dx;
    let row = robot.row + dy;
    while (col !== state.player.col || row !== state.player.row) {
      const cell = tile(state, col, row);
      if (cell === '#' || cell === 'B') {
        return false;
      }
      col += dx;
      row += dy;
    }
    return true;
  }

  function nextRobotStep(state, robot) {
    if (robot.col === state.player.col && robot.row === state.player.row) {
      return null;
    }
    const targetKey = key(state.player.col, state.player.row);
    const startKey = key(robot.col, robot.row);
    const queue = [{ col: robot.col, row: robot.row }];
    const visited = new Set([startKey]);
    const parent = new Map();
    let found = false;
    while (queue.length && !found) {
      const current = queue.shift();
      for (const dir of DIRS) {
        const col = current.col + dir.dx;
        const row = current.row + dir.dy;
        const cellKey = key(col, row);
        if (visited.has(cellKey)) {
          continue;
        }
        const cell = tile(state, col, row);
        if (cell !== '.') {
          continue;
        }
        visited.add(cellKey);
        parent.set(cellKey, current);
        if (cellKey === targetKey) {
          found = true;
          break;
        }
        queue.push({ col, row });
      }
    }
    if (!found) {
      return null;
    }
    let node = { col: state.player.col, row: state.player.row };
    while (parent.has(key(node.col, node.row))) {
      const previous = parent.get(key(node.col, node.row));
      if (previous.col === robot.col && previous.row === robot.row) {
        return node;
      }
      node = previous;
    }
    return null;
  }

  function moveRobots(state, step) {
    const events = [];
    const pace = Math.max(0.3, ROBOT_BASE_STEP - (state.room - 1) * ROBOT_STAGE_STEP);
    state.robots.forEach((robot) => {
      if (state.phase !== 'playing') {
        return;
      }
      robot.moveTimer -= step;
      robot.fireTimer -= step;
      if (robot.fireTimer <= 0 && hasLine(state, robot)) {
        const center = cellCenter(robot.col, robot.row);
        const dx = Math.sign(state.player.col - robot.col);
        const dy = Math.sign(state.player.row - robot.row);
        state.enemyBullets.push({
          x: center.x + dx * 14,
          y: center.y + dy * 14,
          vx: dx * ENEMY_BULLET_SPEED,
          vy: dy * ENEMY_BULLET_SPEED,
          life: BULLET_LIFE * 1.4
        });
        robot.fireTimer = 1.4 + (robot.color * 0.18);
        events.push({ type: 'enemyFire', x: center.x, y: center.y });
      }
      if (robot.moveTimer > 0) {
        return;
      }
      robot.moveTimer = pace;
      const next = nextRobotStep(state, robot);
      if (!next) {
        return;
      }
      if (next.col === state.player.col && next.row === state.player.row) {
        events.push(...loseLife(state, 'robot'));
        return;
      }
      robot.col = next.col;
      robot.row = next.row;
    });
    return events;
  }

  function updateBullets(state, step) {
    const events = [];
    const alive = [];
    for (const bullet of state.bullets) {
      if (state.phase !== 'playing') {
        break;
      }
      bullet.x += bullet.vx * step;
      bullet.y += bullet.vy * step;
      bullet.life -= step;
      if (bullet.life <= 0) {
        continue;
      }
      const col = Math.floor((bullet.x - BOARD_X) / CELL);
      const row = Math.floor((bullet.y - BOARD_Y) / CELL);
      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
        continue;
      }
      const cell = tile(state, col, row);
      if (cell === '#') {
        continue;
      }
      if (cell === 'B') {
        state.brokenWalls.add(key(col, row));
        const center = cellCenter(col, row);
        events.push({ type: 'wallBreak', col, row, x: center.x, y: center.y });
        continue;
      }
      let hit = null;
      for (const robot of state.robots) {
        const center = cellCenter(robot.col, robot.row);
        if (Math.hypot(bullet.x - center.x, bullet.y - center.y) < 17) {
          hit = robot;
          break;
        }
      }
      if (hit) {
        state.robots = state.robots.filter((robot) => robot !== hit);
        state.score += ROBOT_SCORE;
        const center = cellCenter(hit.col, hit.row);
        events.push({ type: 'robotKill', x: center.x, y: center.y, points: ROBOT_SCORE });
        continue;
      }
      alive.push(bullet);
    }
    state.bullets = alive;
    return events;
  }

  function updateEnemyBullets(state, step) {
    const events = [];
    const alive = [];
    for (const bullet of state.enemyBullets) {
      if (state.phase !== 'playing') {
        break;
      }
      bullet.x += bullet.vx * step;
      bullet.y += bullet.vy * step;
      bullet.life -= step;
      if (bullet.life <= 0) {
        continue;
      }
      const col = Math.floor((bullet.x - BOARD_X) / CELL);
      const row = Math.floor((bullet.y - BOARD_Y) / CELL);
      const cell = tile(state, col, row);
      if (cell === '#' || cell === 'B') {
        continue;
      }
      const center = cellCenter(state.player.col, state.player.row);
      if (Math.hypot(bullet.x - center.x, bullet.y - center.y) < 15) {
        const lifeEvents = loseLife(state, 'shot');
        if (lifeEvents.length) {
          events.push(...lifeEvents);
          return events;
        }
        continue;
      }
      alive.push(bullet);
    }
    state.enemyBullets = alive;
    return events;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    const events = [];
    state.time += step;
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    state.fireCooldown = Math.max(0, state.fireCooldown - step);
    events.push(...movePlayer(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.firing && state.fireCooldown <= 0) {
      events.push(...firePlayer(state));
    }
    events.push(...updateBullets(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...moveRobots(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...updateEnemyBullets(state, step));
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
      player: { ...state.player },
      robots: state.robots.map((robot) => ({ ...robot })),
      bullets: state.bullets.map((bullet) => ({ ...bullet })),
      enemyBullets: state.enemyBullets.map((bullet) => ({ ...bullet })),
      brokenWalls: Array.from(state.brokenWalls),
      firing: state.firing,
      fireCooldown: state.fireCooldown,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.FrenzyCore = {
    COLS,
    ROWS,
    CELL,
    BOARD_X,
    BOARD_Y,
    BOARD_W,
    BOARD_H,
    START,
    DOORS,
    MAX_ROOM,
    START_LIVES,
    FIRE_COOLDOWN,
    LAYOUT,
    cellCenter,
    tile,
    isDoor,
    roomOf: (col, row) => (col >= 1 && col <= COLS - 2 && row >= 1 && row <= ROWS - 2 ? 'room' : null),
    create,
    start,
    setDirection,
    clearDirection,
    setFiring,
    update,
    counts
  };
})();
