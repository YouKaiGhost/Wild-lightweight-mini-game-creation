(function () {
  // Venture v0.1: enter the treasure rooms, take the loot, and fight your way back out.
  const COLS = 21;
  const ROWS = 15;
  const CELL = 30;
  const BOARD_X = 45;
  const BOARD_Y = 84;
  const BOARD_W = COLS * CELL;
  const BOARD_H = ROWS * CELL;
  const START = { col: 10, row: 8 };
  const STAIRS = { col: 10, row: 6 };
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const PLAYER_STEP = 0.14;
  const FIRE_COOLDOWN = 0.32;
  const ARROW_SPEED = 420;
  const ARROW_LIFE = 0.8;
  const ARROW_RADIUS = 14;
  const TREASURE_SCORE = 250;
  const MONSTER_SCORE = 150;
  const STAGE_BONUS = 400;
  const WIN_BONUS = 2000;
  const MONSTER_BASE_STEP = 0.5;
  const MONSTER_STAGE_STEP = 0.04;
  const RESET_INVULNERABLE = 2.2;
  const MAX_LOG = 30;

  const ROOM_BOUNDS = {
    north: { c1: 7, c2: 13, r1: 1, r2: 4 },
    south: { c1: 7, c2: 13, r1: 10, r2: 13 },
    west: { c1: 1, c2: 5, r1: 6, r2: 8 },
    east: { c1: 15, c2: 19, r1: 6, r2: 8 },
    hub: { c1: 7, c2: 13, r1: 6, r2: 8 }
  };

  const DOORS = {
    north: { col: 10, row: 5 },
    south: { col: 10, row: 9 },
    west: { col: 6, row: 7 },
    east: { col: 14, row: 7 }
  };

  const CHESTS = {
    north: { col: 10, row: 2 },
    south: { col: 10, row: 12 },
    west: { col: 3, row: 7 },
    east: { col: 17, row: 7 }
  };

  const MONSTER_SPAWNS = {
    north: [{ col: 8, row: 2 }, { col: 12, row: 2 }, { col: 10, row: 4 }],
    south: [{ col: 8, row: 12 }, { col: 12, row: 12 }, { col: 10, row: 10 }],
    west: [{ col: 2, row: 6 }, { col: 4, row: 8 }],
    east: [{ col: 16, row: 6 }, { col: 18, row: 8 }]
  };

  const MONSTER_COUNTS = {
    1: { north: 1, south: 1, west: 1, east: 1 },
    2: { north: 2, south: 2, west: 2, east: 2 },
    3: { north: 3, south: 3, west: 2, east: 2 }
  };

  const LAYOUT = Array.from({ length: ROWS }, () => Array(COLS).fill('#'));

  function carve(c1, c2, r1, r2) {
    for (let row = r1; row <= r2; row += 1) {
      for (let col = c1; col <= c2; col += 1) {
        LAYOUT[row][col] = '.';
      }
    }
  }

  carve(7, 13, 1, 4);
  carve(7, 13, 10, 13);
  carve(1, 5, 6, 8);
  carve(15, 19, 6, 8);
  carve(7, 13, 6, 8);
  Object.values(DOORS).forEach((door) => {
    LAYOUT[door.row][door.col] = 'D';
  });

  const DOOR_ROOM = {};
  Object.entries(DOORS).forEach(([room, door]) => {
    DOOR_ROOM[`${door.col},${door.row}`] = room;
  });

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

  function cellAt(col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
      return '#';
    }
    return LAYOUT[row][col];
  }

  function roomOf(col, row) {
    const entries = Object.entries(ROOM_BOUNDS);
    for (const [room, bounds] of entries) {
      if (col >= bounds.c1 && col <= bounds.c2 && row >= bounds.r1 && row <= bounds.r2) {
        return room;
      }
    }
    return null;
  }

  function isDoor(col, row) {
    return cellAt(col, row) === 'D';
  }

  function passable(state, col, row) {
    const cell = cellAt(col, row);
    if (cell === '#') {
      return false;
    }
    if (cell === 'D') {
      const room = DOOR_ROOM[key(col, row)];
      return !state.doors[room].sealed;
    }
    return true;
  }

  function cellCenter(col, row) {
    return {
      x: BOARD_X + col * CELL + CELL / 2,
      y: BOARD_Y + row * CELL + CELL / 2
    };
  }

  function resetPlayer(state) {
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.dirX = 0;
    state.player.dirY = 0;
    state.player.facingX = 0;
    state.player.facingY = -1;
    state.player.moveTimer = 0;
    state.player.invulnerable = RESET_INVULNERABLE;
  }

  function makeDoors() {
    const doors = {};
    Object.entries(DOORS).forEach(([room, door]) => {
      doors[room] = { col: door.col, row: door.row, sealed: false };
    });
    return doors;
  }

  function spawnMonsters(state) {
    const counts = MONSTER_COUNTS[state.stage];
    state.monsters = [];
    state.monsterSerial = 0;
    Object.entries(counts).forEach(([room, count]) => {
      const spawns = MONSTER_SPAWNS[room];
      for (let index = 0; index < count; index += 1) {
        const spawn = spawns[index];
        state.monsterSerial += 1;
        state.monsters.push({
          id: `ghoul-${state.monsterSerial}`,
          room,
          col: spawn.col,
          row: spawn.row,
          moveTimer: 0.4 + index * 0.16
        });
      }
    });
  }

  function setupStage(state, stage) {
    state.stage = stage;
    state.treasures = new Set(Object.values(CHESTS).map((chest) => key(chest.col, chest.row)));
    state.stairsOpen = false;
    state.doors = makeDoors();
    state.arrows = [];
    state.firing = false;
    state.fireCooldown = 0;
    resetPlayer(state);
    spawnMonsters(state);
    pushLog(state, 'venture.stageStart', { stage }, 'system');
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      stage: 1,
      maxStage: MAX_STAGE,
      score: 0,
      lives: START_LIVES,
      time: 0,
      player: {
        col: START.col,
        row: START.row,
        dirX: 0,
        dirY: 0,
        facingX: 0,
        facingY: -1,
        moveTimer: 0,
        invulnerable: 0
      },
      treasures: new Set(),
      stairsOpen: false,
      doors: makeDoors(),
      monsters: [],
      monsterSerial: 0,
      arrows: [],
      firing: false,
      fireCooldown: 0,
      log: []
    };
    setupStage(state, 1);
    state.phase = 'ready';
    state.player.invulnerable = 0;
    state.log = [];
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.stage = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.monsterSerial = 0;
    state.log = [];
    pushLog(state, 'venture.intro', {}, 'system');
    setupStage(state, 1);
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
    pushLog(state, 'venture.hit', { lives: state.lives }, 'bad');
    const center = cellCenter(state.player.col, state.player.row);
    const events = [{
      type: 'hit',
      x: center.x,
      y: center.y,
      lives: state.lives,
      source
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'venture.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    resetPlayer(state);
    state.firing = false;
    state.arrows = [];
    state.fireCooldown = 0;
    Object.values(state.doors).forEach((door) => {
      door.sealed = false;
    });
    return events;
  }

  function finishStage(state) {
    const bonus = STAGE_BONUS * state.stage;
    state.score += bonus;
    pushLog(state, 'venture.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{
      type: 'stageClear',
      stage: state.stage,
      bonus,
      nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null
    }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = WIN_BONUS + state.lives * 300;
      state.score += winBonus;
      pushLog(state, 'venture.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    setupStage(state, state.stage + 1);
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function openStairsIfReady(state) {
    if (state.treasures.size === 0 && !state.stairsOpen) {
      state.stairsOpen = true;
      pushLog(state, 'venture.stairsOpen', {}, 'good');
      return [{ type: 'stairsOpen', col: STAIRS.col, row: STAIRS.row }];
    }
    return [];
  }

  function takeTreasure(state) {
    const chestKey = key(state.player.col, state.player.row);
    if (!state.treasures.has(chestKey)) {
      return [];
    }
    state.treasures.delete(chestKey);
    state.score += TREASURE_SCORE;
    const room = roomOf(state.player.col, state.player.row);
    const events = [{
      type: 'treasure',
      col: state.player.col,
      row: state.player.row,
      points: TREASURE_SCORE,
      left: state.treasures.size,
      room
    }];
    pushLog(state, 'venture.treasure', {}, 'good');
    const roomMonsters = state.monsters.filter((monster) => monster.room === room);
    if (roomMonsters.length > 0 && room) {
      state.doors[room].sealed = true;
      pushLog(state, 'venture.doorSeal', {}, 'bad');
      events.push({ type: 'doorSeal', room });
    }
    events.push(...openStairsIfReady(state));
    return events;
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
    events.push(...takeTreasure(state));
    if (state.stairsOpen && nextCol === STAIRS.col && nextRow === STAIRS.row) {
      events.push(...finishStage(state));
      return events;
    }
    const caught = state.monsters.some((monster) => (
      monster.col === state.player.col && monster.row === state.player.row
    ));
    if (caught) {
      events.push(...loseLife(state, 'ghoul'));
    }
    return events;
  }

  function nextMonsterStep(state, monster) {
    if (roomOf(state.player.col, state.player.row) !== monster.room) {
      return null;
    }
    if (monster.col === state.player.col && monster.row === state.player.row) {
      return null;
    }
    const targetKey = key(state.player.col, state.player.row);
    const startKey = key(monster.col, monster.row);
    const queue = [{ col: monster.col, row: monster.row }];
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
        if (roomOf(col, row) !== monster.room || cellAt(col, row) !== '.') {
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
      if (previous.col === monster.col && previous.row === monster.row) {
        return node;
      }
      node = previous;
    }
    return null;
  }

  function moveMonsters(state, step) {
    const events = [];
    const pace = Math.max(0.32, MONSTER_BASE_STEP - (state.stage - 1) * MONSTER_STAGE_STEP);
    for (const monster of state.monsters) {
      if (state.phase !== 'playing') {
        break;
      }
      if (roomOf(state.player.col, state.player.row) !== monster.room) {
        monster.moveTimer = 0;
        continue;
      }
      monster.moveTimer -= step;
      if (monster.moveTimer > 0) {
        continue;
      }
      monster.moveTimer = pace;
      const next = nextMonsterStep(state, monster);
      if (!next) {
        continue;
      }
      if (next.col === state.player.col && next.row === state.player.row) {
        events.push(...loseLife(state, 'ghoul'));
        return events;
      }
      monster.col = next.col;
      monster.row = next.row;
    }
    return events;
  }

  function checkRoomCleared(state, room) {
    if (!room || !state.doors[room].sealed) {
      return [];
    }
    const remaining = state.monsters.some((monster) => monster.room === room);
    if (remaining) {
      return [];
    }
    state.doors[room].sealed = false;
    pushLog(state, 'venture.doorOpen', {}, 'good');
    return [{ type: 'doorOpen', room }];
  }

  function spawnArrow(state) {
    let dx = state.player.facingX;
    let dy = state.player.facingY;
    if (!dx && !dy) {
      dx = 0;
      dy = -1;
    }
    const center = cellCenter(state.player.col, state.player.row);
    state.arrows.push({
      x: center.x + dx * 16,
      y: center.y + dy * 16,
      vx: dx * ARROW_SPEED,
      vy: dy * ARROW_SPEED,
      life: ARROW_LIFE
    });
    state.fireCooldown = FIRE_COOLDOWN;
    return [{
      type: 'fire',
      x: center.x,
      y: center.y,
      dirX: dx,
      dirY: dy
    }];
  }

  function updateArrows(state, step) {
    const events = [];
    const alive = [];
    for (const arrow of state.arrows) {
      if (state.phase !== 'playing') {
        break;
      }
      arrow.x += arrow.vx * step;
      arrow.y += arrow.vy * step;
      arrow.life -= step;
      if (arrow.life <= 0) {
        continue;
      }
      const col = Math.floor((arrow.x - BOARD_X) / CELL);
      const row = Math.floor((arrow.y - BOARD_Y) / CELL);
      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
        continue;
      }
      const cell = cellAt(col, row);
      if (cell === '#' || (cell === 'D' && state.doors[DOOR_ROOM[key(col, row)]].sealed)) {
        continue;
      }
      let hit = null;
      for (const monster of state.monsters) {
        const center = cellCenter(monster.col, monster.row);
        if (Math.hypot(arrow.x - center.x, arrow.y - center.y) < ARROW_RADIUS) {
          hit = monster;
          break;
        }
      }
      if (hit) {
        state.monsters = state.monsters.filter((monster) => monster !== hit);
        state.score += MONSTER_SCORE;
        const hitCenter = cellCenter(hit.col, hit.row);
        events.push({ type: 'monsterKill', x: hitCenter.x, y: hitCenter.y, col: hit.col, row: hit.row, points: MONSTER_SCORE, room: hit.room });
        events.push(...checkRoomCleared(state, hit.room));
        continue;
      }
      alive.push(arrow);
    }
    state.arrows = alive;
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
      events.push(...spawnArrow(state));
    }
    events.push(...updateArrows(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    events.push(...moveMonsters(state, step));
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      stage: state.stage,
      maxStage: state.maxStage,
      score: state.score,
      lives: state.lives,
      time: state.time,
      player: { ...state.player },
      room: roomOf(state.player.col, state.player.row),
      treasures: Array.from(state.treasures),
      stairsOpen: state.stairsOpen,
      stairs: { ...STAIRS },
      doors: Object.fromEntries(Object.entries(state.doors).map(([room, door]) => [room, { ...door }])),
      monsters: state.monsters.map((monster) => ({ ...monster })),
      arrows: state.arrows.map((arrow) => ({ ...arrow })),
      firing: state.firing,
      fireCooldown: state.fireCooldown,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.VentureCore = {
    COLS,
    ROWS,
    CELL,
    BOARD_X,
    BOARD_Y,
    BOARD_W,
    BOARD_H,
    START,
    STAIRS,
    MAX_STAGE,
    START_LIVES,
    FIRE_COOLDOWN,
    ROOM_BOUNDS,
    DOORS,
    CHESTS,
    LAYOUT,
    cellAt,
    roomOf,
    isDoor,
    cellCenter,
    create,
    start,
    setDirection,
    clearDirection,
    setFiring,
    update,
    counts
  };
})();
