(function () {
  const W = 720, H = 640, HEADER_H = 58, CELL = 44, COLS = 15, ROWS = 11, MAZE_X = 30, MAZE_Y = 100;
  const PLAYER_SPEED = 150, START_LIVES = 3, MAX_STAGE = 3, INVULN_TIME = 1.7, PLAYER_RADIUS = 12, ENEMY_RADIUS = 12;
  const PAINT_POINTS = 10, ERASE_COOLDOWN = 1.6, STAGE_BONUS = [500, 1000, 1500], WIN_BONUS = 1500, LIFE_BONUS = 300, MAX_LOG = 30;
  const DIRS = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
  const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const MAZE_A = [
    '###############',
    '#.............#',
    '#.###.###.###.#',
    '#.#.......#...#',
    '#.#.#####.#.#.#',
    '#...#...#...#.#',
    '#.#.#.#.#.###.#',
    '#.#...#...#...#',
    '#.#####.#.#.#.#',
    '#.............#',
    '###############'
  ];
  const MAZE_B = [
    '###############',
    '#.............#',
    '#.#.###.###.#.#',
    '#.#.#...#...#.#',
    '#...#.#.#.#...#',
    '#.###.#.#.###.#',
    '#.....#.#.....#',
    '#.###.#.#.###.#',
    '#...........#.#',
    '#.............#',
    '###############'
  ];
  function flipHorizontal(rows) { return rows.map(r => r.split('').reverse().join('')); }
  function rotate180(rows) { return rows.slice().reverse().map(r => r.split('').reverse().join('')); }
  const MAZES = [
    MAZE_A.map(r => r.split('')),
    MAZE_B.map(r => r.split('')),
    rotate180(MAZE_A).map(r => r.split(''))
  ];
  const START_CELL = [9, 1];
  const STAGES = [
    { stage: 1, fishSpeeds: [84, 78], eraserSpeed: 66 },
    { stage: 2, fishSpeeds: [94, 88, 82], eraserSpeed: 74 },
    { stage: 3, fishSpeeds: [104, 98, 92, 86], eraserSpeed: 82 }
  ];
  const FISH_SPAWNS = [[1, 7], [1, 13], [9, 7], [9, 13]];
  const ERASER_SPAWN = [9, 13];
  function rng(seed) {
    let v = seed >>> 0;
    return function () {
      v += 0x6D2B79F5; let r = Math.imul(v ^ (v >>> 15), 1 | v);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) {
    s.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (s.log.length > MAX_LOG) s.log.shift();
  }
  function cellCenter(col, row) { return { x: MAZE_X + col * CELL + CELL / 2, y: MAZE_Y + row * CELL + CELL / 2 }; }
  function isFloorCell(grid, row, col) { return row >= 0 && row < ROWS && col >= 0 && col < COLS && grid[row][col] !== '#'; }
  function countFloors(grid) { let n = 0; for (let r = 0; r < ROWS; r += 1) for (let c = 0; c < COLS; c += 1) if (grid[r][c] !== '#') n += 1; return n; }
  function makeEntity(col, row, speed, kind) {
    const c = cellCenter(col, row);
    return { id: 0, kind, col, row, x: c.x, y: c.y, dir: null, targetCol: col, targetRow: row, t: 0, speed };
  }
  function makePlayer() {
    const e = makeEntity(START_CELL[1], START_CELL[0], PLAYER_SPEED, 'player');
    e.invuln = 0;
    return e;
  }
  function setupStage(s, stage) {
    const def = STAGES[stage - 1];
    s.stage = stage; s.def = def;
    s.grid = MAZES[stage - 1].map(row => row.slice());
    s.painted = 0; s.floors = countFloors(s.grid);
    const sc = cellCenter(START_CELL[1], START_CELL[0]);
    s.grid[START_CELL[0]][START_CELL[1]] = 'P';
    s.painted = 1;
    s.player = makePlayer();
    s.fish = def.fishSpeeds.map((sp, i) => {
      const cell = FISH_SPAWNS[i];
      const f = makeEntity(cell[1], cell[0], sp, 'fish');
      f.id = i + 1; return f;
    });
    const eCell = ERASER_SPAWN;
    s.eraser = makeEntity(eCell[1], eCell[0], def.eraserSpeed, 'eraser');
    s.eraser.id = 1; s.eraser.eraseCooldown = 0;
  }
  function create(seed) {
    const actual = Number.isFinite(seed) ? seed >>> 0 : Date.now() >>> 0;
    const s = {
      seed: actual, rng: rng(actual), phase: 'ready', stage: 1, maxStage: MAX_STAGE, def: STAGES[0],
      score: 0, lives: START_LIVES, time: 0, painted: 0, floors: 0, grid: [], won: false, reason: null, bonuses: [],
      inputDir: null, paints: 0, erases: 0, player: null, fish: [], eraser: null, log: []
    };
    setupStage(s, 1);
    return s;
  }
  function start(s) {
    s.rng = rng(s.seed); s.phase = 'playing'; s.stage = 1; s.score = 0; s.lives = START_LIVES; s.time = 0;
    s.won = false; s.reason = null; s.bonuses = []; s.inputDir = null; s.paints = 0; s.erases = 0; s.log = [];
    setupStage(s, 1);
    log(s, 'maketrax.intro', {}, 'system');
    log(s, 'maketrax.stageStart', { stage: 1, floors: s.floors }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    if (dir === 'up' || dir === 'down' || dir === 'left' || dir === 'right') { s.inputDir = dir; return true; }
    if (dir === null || dir === undefined) { s.inputDir = null; return true; }
    return false;
  }
  function openNeighbors(s, row, col) {
    const out = [];
    for (const d of ['up', 'down', 'left', 'right']) {
      const [dr, dc] = DIRS[d];
      if (isFloorCell(s.grid, row + dr, col + dc)) out.push(d);
    }
    return out;
  }
  function startMove(s, e, dir) {
    const [dr, dc] = DIRS[dir];
    const nr = e.row + dr, nc = e.col + dc;
    if (!isFloorCell(s.grid, nr, nc)) return false;
    e.dir = dir; e.targetRow = nr; e.targetCol = nc; e.t = 0;
    return true;
  }
  function updateEntityPos(s, e) {
    const a = cellCenter(e.col, e.row);
    if (e.dir) {
      const b = cellCenter(e.targetCol, e.targetRow);
      e.x = a.x + (b.x - a.x) * e.t; e.y = a.y + (b.y - a.y) * e.t;
    } else { e.x = a.x; e.y = a.y; }
  }
  function chooseWanderDir(s, e, prevDir) {
    const opts = openNeighbors(s, e.row, e.col);
    if (!opts.length) return null;
    let choices = opts.filter(d => d !== OPPOSITE[prevDir]);
    if (!choices.length) choices = opts;
    return choices[Math.floor(s.rng() * choices.length) % choices.length];
  }
  function moveEntity(s, e, dt, isPlayer, ev) {
    let remaining = (e.speed * dt) / CELL;
    let guard = 0;
    while (remaining > 0 && guard < 8) {
      guard += 1;
      if (!e.dir) {
        let nextDir = null;
        if (isPlayer) {
          if (s.inputDir && startMove(s, e, s.inputDir)) nextDir = s.inputDir;
        } else {
          nextDir = chooseWanderDir(s, e, null);
          if (nextDir) startMove(s, e, nextDir);
        }
        if (!nextDir) break;
      }
      if (isPlayer && s.inputDir && s.inputDir === OPPOSITE[e.dir]) {
        const oldRow = e.row, oldCol = e.col;
        e.row = e.targetRow; e.col = e.targetCol; e.targetRow = oldRow; e.targetCol = oldCol;
        e.t = 1 - e.t; e.dir = s.inputDir;
      }
      const need = 1 - e.t;
      if (remaining < need) { e.t += remaining; remaining = 0; }
      else {
        remaining -= need; e.t = 1;
        e.row = e.targetRow; e.col = e.targetCol; e.t = 0;
        updateEntityPos(s, e);
        const arrived = { row: e.row, col: e.col };
        if (isPlayer) {
          const ch = s.grid[e.row][e.col];
          if (ch !== 'P') {
            s.grid[e.row][e.col] = 'P'; s.painted += 1; s.paints += 1; s.score += PAINT_POINTS;
            const rem = s.floors - s.painted;
            ev.push({ type: 'paint', col: e.col, row: e.row, points: PAINT_POINTS, painted: s.painted, remaining: rem, pct: Math.round(s.painted / s.floors * 100) });
          }
          e.dir = null;
          if (s.inputDir && startMove(s, e, s.inputDir)) { /* continue next loop iteration */ }
          else break;
        } else {
          if (e.kind === 'eraser' && s.grid[e.row][e.col] === 'P' && e.eraseCooldown <= 0) {
            s.grid[e.row][e.col] = '.'; s.painted -= 1; s.erases += 1; e.eraseCooldown = ERASE_COOLDOWN;
            ev.push({ type: 'erase', col: e.col, row: e.row, painted: s.painted, remaining: s.floors - s.painted, pct: Math.round(s.painted / s.floors * 100) });
          }
          const prevDir = e.dir;
          e.dir = null;
          const nd = chooseWanderDir(s, e, prevDir);
          if (nd && startMove(s, e, nd)) { /* continue */ } else break;
        }
      }
    }
    updateEntityPos(s, e);
  }
  function loseLife(s, ev, reason, x, y) {
    const p = s.player; s.lives -= 1;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, 'maketrax.hit', { lives: 0 }, 'bad');
      log(s, 'maketrax.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y });
      ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'maketrax.hit', { lives: s.lives }, 'bad');
    ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    const freshP = makePlayer(); freshP.invuln = INVULN_TIME;
    s.player = freshP;
    ev.push({ type: 'respawn', x: freshP.x, y: freshP.y, lives: s.lives });
    return true;
  }
  function finishStage(s, ev) {
    const bonus = STAGE_BONUS[s.stage - 1];
    s.score += bonus; s.bonuses.push({ stage: s.stage, bonus, type: 'clear' });
    log(s, 'maketrax.stageClear', { stage: s.stage, bonus }, 'good');
    ev.push({ type: 'stageClear', stage: s.stage, bonus, nextStage: s.stage < MAX_STAGE ? s.stage + 1 : null });
    if (s.stage >= MAX_STAGE) {
      s.phase = 'won'; s.won = true; s.reason = 'clear';
      const winBonus = WIN_BONUS + s.lives * LIFE_BONUS;
      s.score += winBonus; s.bonuses.push({ type: 'win', bonus: winBonus });
      log(s, 'maketrax.matchWon', { score: s.score }, 'good');
      ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
      return;
    }
    setupStage(s, s.stage + 1);
    s.player.invuln = 1.0;
    log(s, 'maketrax.stageStart', { stage: s.stage, floors: s.floors }, 'system');
    ev.push({ type: 'stageStart', stage: s.stage });
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [];
    s.time += step;
    const p = s.player;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (s.eraser.eraseCooldown > 0) s.eraser.eraseCooldown = Math.max(0, s.eraser.eraseCooldown - step);
    moveEntity(s, p, step, true, ev);
    if (p !== s.player) return ev;
    if (s.painted >= s.floors) { finishStage(s, ev); return ev; }
    for (const f of s.fish) moveEntity(s, f, step, false, ev);
    moveEntity(s, s.eraser, step, false, ev);
    const pp = s.player;
    if (pp.invuln <= 0) {
      for (const f of s.fish) {
        if (Math.hypot(f.x - pp.x, f.y - pp.y) <= ENEMY_RADIUS + PLAYER_RADIUS) {
          if (!loseLife(s, ev, 'fish', pp.x, pp.y)) return ev;
          break;
        }
      }
    }
    if (s.player.invuln <= 0) {
      const pe = s.eraser, pp2 = s.player;
      if (Math.hypot(pe.x - pp2.x, pe.y - pp2.y) <= ENEMY_RADIUS + PLAYER_RADIUS) {
        if (!loseLife(s, ev, 'eraser', pp2.x, pp2.y)) return ev;
      }
    }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, stage: s.stage, maxStage: s.maxStage, def: { stage: s.def.stage, fishSpeeds: s.def.fishSpeeds.slice(), eraserSpeed: s.def.eraserSpeed }, score: s.score, lives: s.lives, time: s.time,
      painted: s.painted, floors: s.floors, won: s.won, reason: s.reason, inputDir: s.inputDir, paints: s.paints, erases: s.erases, bonuses: s.bonuses.map(b => Object.assign({}, b)),
      grid: s.grid.map(row => row.slice()), player: Object.assign({}, s.player), fish: s.fish.map(f => Object.assign({}, f)), eraser: Object.assign({}, s.eraser),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.MakeTraxCore = {
    W, H, HEADER_H, CELL, COLS, ROWS, MAZE_X, MAZE_Y, PLAYER_SPEED, START_LIVES, MAX_STAGE, INVULN_TIME, PLAYER_RADIUS, ENEMY_RADIUS,
    PAINT_POINTS, ERASE_COOLDOWN, STAGE_BONUS, WIN_BONUS, LIFE_BONUS, DIRS, OPPOSITE, MAZES, START_CELL, FISH_SPAWNS, ERASER_SPAWN, STAGES,
    create, start, setMove, update, counts, cellCenter, isFloorCell, countFloors, openNeighbors
  };
})();
