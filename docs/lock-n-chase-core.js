(function () {
  // Lock 'n' Chase v0.1: collect coins, seal doors, and shake the cops.
  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const COLS = 15;
  const ROWS = 11;
  const CELL = 40;
  const OFFSET_X = 60;
  const OFFSET_Y = 120;
  const MAX_STAGE = 3;
  const START_LIVES = 3;
  const PLAYER_STEP = 0.13;
  const COP_STEP = 0.3;
  const SEAL_TIME = 2.6;
  const SEAL_COOLDOWN = 4;
  const MAX_LOG = 24;

  const STAGES = [
    { coins: 20, cops: 3, speed: 0.32, doorX: 7, doorY: 5 },
    { coins: 24, cops: 4, speed: 0.28, doorX: 3, doorY: 7 },
    { coins: 28, cops: 4, speed: 0.25, doorX: 11, doorY: 3 }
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
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pushLog(state, key, values, kind) {
    state.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (state.log.length > MAX_LOG) state.log.shift();
  }
  function idx(x, y) { return y * COLS + x; }

  function buildMaze(state, stage) {
    const rng = state.rng;
    const walls = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
    const stack = [[1, 1]];
    walls[1][1] = 0;
    while (stack.length) {
      const [x, y] = stack[stack.length - 1];
      const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        return nx > 0 && ny > 0 && nx < COLS - 1 && ny < ROWS - 1 && walls[ny][nx] === 1;
      });
      if (!dirs.length) { stack.pop(); continue; }
      const [dx, dy] = dirs[Math.floor(rng() * dirs.length)];
      walls[y + dy / 2][x + dx / 2] = 0;
      walls[y + dy][x + dx] = 0;
      stack.push([x + dx, y + dy]);
    }
    // open a few extra walls to create loops
    let opened = 0;
    let guard = 0;
    while (opened < 10 && guard < 200) {
      guard += 1;
      const x = 1 + Math.floor(rng() * (COLS - 2));
      const y = 1 + Math.floor(rng() * (ROWS - 2));
      if (walls[y][x] !== 1) continue;
      const horizontal = walls[y][x - 1] === 0 && walls[y][x + 1] === 0;
      const vertical = walls[y - 1] && walls[y + 1] && walls[y - 1][x] === 0 && walls[y + 1][x] === 0;
      if (horizontal || vertical) { walls[y][x] = 0; opened += 1; }
    }
    const floors = [];
    for (let y = 1; y < ROWS - 1; y += 1) for (let x = 1; x < COLS - 1; x += 1) if (walls[y][x] === 0) floors.push({ x, y });
    const def = STAGES[Math.min(stage - 1, STAGES.length - 1)];
    const start = floors[Math.floor(floors.length / 2)];
    const copStarts = [];
    const corners = [[1, 1], [COLS - 2, 1], [1, ROWS - 2], [COLS - 2, ROWS - 2]];
    corners.forEach(([cx, cy]) => {
      let best = floors[0], bd = 1e9;
      floors.forEach((f) => { const d = Math.abs(f.x - cx) + Math.abs(f.y - cy); if (d < bd) { bd = d; best = f; } });
      if (!copStarts.some((c) => c.x === best.x && c.y === best.y)) copStarts.push({ x: best.x, y: best.y });
    });
    const forbidden = new Set([start, ...copStarts].map((p) => `${p.x},${p.y}`));
    const door = floors.find((f) => f.x === def.doorX && f.y === def.doorY) || floors[floors.length - 2];
    forbidden.add(`${door.x},${door.y}`);
    const pool = floors.filter((f) => !forbidden.has(`${f.x},${f.y}`));
    // shuffle a copy deterministically
    for (let i = pool.length - 1; i > 0; i -= 1) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const coins = pool.slice(0, Math.min(def.coins, pool.length)).map((p, i) => ({ id: i + 1, x: p.x, y: p.y, collected: false }));
    const cops = [];
    const count = Math.min(def.cops, copStarts.length);
    for (let i = 0; i < count; i += 1) {
      cops.push({ id: i + 1, x: copStarts[i].x, y: copStarts[i].y, startX: copStarts[i].x, startY: copStarts[i].y, stepTimer: 0.2 + i * 0.06, pause: 0 });
    }
    state.walls = walls;
    state.floorCells = floors;
    state.coins = coins;
    state.coinsTotal = coins.length;
    state.doors = [{ x: door.x, y: door.y, timer: 0 }];
    state.player = { x: start.x, y: start.y, dirX: 0, dirY: 0, stepTimer: 0 };
    state.cops = cops;
    state.copStep = def.speed;
    state.sealCooldown = 0;
    state.invuln = 0;
    state.stage = stage;
    state.target = coins.length;
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : Date.now() >>> 0;
    const state = {
      seed: actualSeed, rng: makeRng(actualSeed), phase: 'ready', stage: 1, maxStage: MAX_STAGE,
      score: 0, lives: START_LIVES, walls: [], floorCells: [], coins: [], coinsTotal: 0, doors: [],
      player: { x: 1, y: 1, dirX: 0, dirY: 0, stepTimer: 0 }, cops: [], copStep: 0.3,
      sealCooldown: 0, invuln: 0, time: 0, log: []
    };
    buildMaze(state, 1);
    state.log = [];
    return state;
  }

  function start(state) {
    state.rng = makeRng(state.seed); state.phase = 'playing'; state.stage = 1; state.score = 0; state.lives = START_LIVES; state.time = 0; state.log = [];
    pushLog(state, 'lock.intro', {}, 'system');
    buildMaze(state, 1);
    pushLog(state, 'lock.stageStart', { stage: 1, coins: state.coinsTotal, cops: state.cops.length }, 'system');
    return state.log.slice();
  }

  function coinsLeft(state) { return state.coins.filter((c) => !c.collected).length; }
  function isWall(state, x, y) { return x < 0 || y < 0 || x >= COLS || y >= ROWS || state.walls[y][x] === 1; }
  function doorClosed(state, x, y) { return state.doors.some((d) => d.x === x && d.y === y && d.timer > 0); }

  function setDir(state, dx, dy) {
    if (state.phase !== 'playing') return;
    state.player.dirX = clamp(dx || 0, -1, 1);
    state.player.dirY = clamp(dy || 0, -1, 1);
    if (state.player.dirX && state.player.dirY) state.player.dirY = 0;
  }

  function seal(state) {
    if (state.phase !== 'playing' || state.sealCooldown > 0) return [];
    state.sealCooldown = SEAL_COOLDOWN;
    state.doors.forEach((d) => { d.timer = SEAL_TIME; });
    pushLog(state, 'lock.sealLog', { seconds: SEAL_TIME }, 'good');
    return [{ type: 'seal', seconds: SEAL_TIME }];
  }

  function loseLife(state) {
    if (state.phase !== 'playing') return [];
    state.lives -= 1;
    pushLog(state, 'lock.hit', { lives: state.lives }, 'bad');
    const events = [{ type: 'hit', lives: state.lives, x: state.player.x, y: state.player.y }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'lock.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    state.player.x = Math.floor(COLS / 2); state.player.y = Math.floor(ROWS / 2);
    // snap to nearest floor
    let best = state.floorCells[0], bd = 1e9;
    state.floorCells.forEach((f) => { const d = Math.abs(f.x - state.player.x) + Math.abs(f.y - state.player.y); if (d < bd) { bd = d; best = f; } });
    state.player.x = best.x; state.player.y = best.y; state.player.dirX = 0; state.player.dirY = 0; state.player.stepTimer = 0;
    state.cops.forEach((c) => { c.x = c.startX; c.y = c.startY; c.pause = 1.2; c.stepTimer = state.copStep; });
    state.doors.forEach((d) => { d.timer = 0; });
    state.sealCooldown = 0; state.invuln = 1.5;
    return events;
  }

  function finishStage(state) {
    const bonus = 500 * state.stage;
    state.score += bonus;
    pushLog(state, 'lock.stageClear', { stage: state.stage, bonus }, 'good');
    const events = [{ type: 'stageClear', stage: state.stage, bonus, nextStage: state.stage < MAX_STAGE ? state.stage + 1 : null }];
    if (state.stage >= MAX_STAGE) {
      state.phase = 'won';
      const winBonus = 1500 + state.lives * 250;
      state.score += winBonus;
      pushLog(state, 'lock.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score, bonus: winBonus });
      return events;
    }
    buildMaze(state, state.stage + 1);
    pushLog(state, 'lock.stageStart', { stage: state.stage, coins: state.coinsTotal, cops: state.cops.length }, 'system');
    events.push({ type: 'stageStart', stage: state.stage });
    return events;
  }

  function bfsNext(state, fromX, fromY, toX, toY) {
    if (fromX === toX && fromY === toY) return null;
    const prev = new Int32Array(COLS * ROWS).fill(-1);
    const seen = new Uint8Array(COLS * ROWS);
    const q = [[fromX, fromY]];
    seen[idx(fromX, fromY)] = 1;
    while (q.length) {
      const [x, y] = q.shift();
      if (x === toX && y === toY) {
        let cur = idx(x, y), p = prev[cur], last = cur;
        while (p !== -1) { last = cur; cur = p; p = prev[cur]; }
        return { x: last % COLS, y: Math.floor(last / COLS), start: idx(fromX, fromY) };
      }
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      dirs.forEach(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) return;
        if (state.walls[ny][nx] === 1 || doorClosed(state, nx, ny)) return;
        if (seen[idx(nx, ny)]) return;
        seen[idx(nx, ny)] = 1; prev[idx(nx, ny)] = idx(x, y); q.push([nx, ny]);
      });
    }
    return null;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.1);
    const events = [];
    state.time += step;
    state.sealCooldown = Math.max(0, state.sealCooldown - step);
    state.invuln = Math.max(0, state.invuln - step);
    state.doors.forEach((d) => { d.timer = Math.max(0, d.timer - step); });
    const p = state.player;
    p.stepTimer = Math.max(0, p.stepTimer - step);
    if (p.stepTimer <= 0 && (p.dirX || p.dirY)) {
      const nx = p.x + p.dirX, ny = p.y + p.dirY;
      if (!isWall(state, nx, ny)) {
        p.x = nx; p.y = ny; p.stepTimer = PLAYER_STEP;
        const coin = state.coins.find((c) => !c.collected && c.x === nx && c.y === ny);
        if (coin) {
          coin.collected = true; state.score += 50;
          pushLog(state, 'lock.coin', { left: coinsLeft(state), total: state.coinsTotal }, 'good');
          events.push({ type: 'coin', x: nx, y: ny, points: 50, left: coinsLeft(state), total: state.coinsTotal });
          if (coinsLeft(state) === 0) {
            events.push(...finishStage(state));
            return events;
          }
        }
      } else {
        p.stepTimer = 0;
      }
    }
    // cops
    for (let i = 0; i < state.cops.length; i += 1) {
      const cop = state.cops[i];
      if (cop.pause > 0) { cop.pause = Math.max(0, cop.pause - step); continue; }
      cop.stepTimer -= step;
      if (cop.stepTimer <= 0) {
        const next = bfsNext(state, cop.x, cop.y, p.x, p.y);
        if (next) { cop.x = next.x; cop.y = next.y; }
        cop.stepTimer = state.copStep;
      }
      if (state.invuln <= 0 && cop.x === p.x && cop.y === p.y) {
        events.push(...loseLife(state));
        if (state.phase !== 'playing') return events;
        return events;
      }
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase, stage: state.stage, maxStage: state.maxStage, score: state.score, lives: state.lives,
      cols: COLS, rows: ROWS, walls: state.walls.map((row) => row.slice()),
      coins: state.coins.map((c) => ({ id: c.id, x: c.x, y: c.y, collected: c.collected })),
      coinsLeft: coinsLeft(state), coinsTotal: state.coinsTotal,
      doors: state.doors.map((d) => ({ x: d.x, y: d.y, timer: d.timer })),
      player: { x: state.player.x, y: state.player.y, dirX: state.player.dirX, dirY: state.player.dirY },
      cops: state.cops.map((c) => ({ id: c.id, x: c.x, y: c.y, pause: c.pause })),
      sealCooldown: state.sealCooldown, invuln: state.invuln, time: state.time,
      log: state.log.map((e) => ({ key: e.key, values: e.values ? { ...e.values } : {}, kind: e.kind }))
    };
  }

  window.LockNChaseCore = {
    W, H, HEADER_H, COLS, ROWS, CELL, OFFSET_X, OFFSET_Y, MAX_STAGE, START_LIVES, SEAL_TIME, SEAL_COOLDOWN,
    create, start, setDir, seal, update, counts
  };
})();
