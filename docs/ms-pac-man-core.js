(function () {
  const COLS = 15, ROWS = 13, CELL = 36, OX = 90, OY = 94, W = 720, H = 640, HEADER_H = 58;
  const MAZE = [
    '###############',
    '#......#......#',
    '#o##.#.#.#.##o#',
    '#.............#',
    '#.##.#.#.#.##.#',
    '#....#...#....#',
    '###.#.....#.###',
    '#....#...#....#',
    '#.##.#.#.#.##.#',
    '#.............#',
    '#o##.#.#.#.##o#',
    '#......#......#',
    '###############'
  ];
  const DIRS = { up: { r: -1, c: 0, name: 'up' }, down: { r: 1, c: 0, name: 'down' }, left: { r: 0, c: -1, name: 'left' }, right: { r: 0, c: 1, name: 'right' } };
  const DIR_ORDER = ['up', 'left', 'down', 'right'];
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const GHOST_STARTS = [{ row: 3, col: 7, type: 'red' }, { row: 5, col: 4, type: 'pink' }, { row: 5, col: 10, type: 'cyan' }, { row: 7, col: 10, type: 'orange' }];
  const PLAYER_START = { row: 9, col: 7 };
  const START_LIVES = 3, MAX_LEVEL = 3, PLAYER_SPEED = 132, POWER_TIME = 7.0, INVULN_TIME = 1.5, GHOST_RESPAWN = 2.2, FRUIT_LIFE = 9.0, FRUIT_SPEED = 58;
  const LEVELS = [{ id: 1, key: 'Cherry Course', playerSpeed: 132, ghostSpeed: 106, scaredSpeed: 72, fruit: 'cherry', fruitValue: 100 }, { id: 2, key: 'Strawberry Course', playerSpeed: 136, ghostSpeed: 114, scaredSpeed: 78, fruit: 'strawberry', fruitValue: 300 }, { id: 3, key: 'Orange Course', playerSpeed: 140, ghostSpeed: 122, scaredSpeed: 84, fruit: 'orange', fruitValue: 500 }];
  const GHOST_COLORS = { red: '#ff5b5b', pink: '#ff9dce', cyan: '#65e5ef', orange: '#ffb45c' };
  const DOT_POINTS = 10, POWER_POINTS = 50, LEVEL_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300, MAX_LOG = 26;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function cx(c) { return OX + c * CELL + CELL / 2; }
  function cy(r) { return OY + r * CELL + CELL / 2; }
  function inGrid(r, c) { return r >= 0 && r < ROWS && c >= 0 && c < COLS; }
  function isWall(s, r, c) { return !inGrid(r, c) || s.grid[r][c] === '#'; }
  function legalDirs(s, r, c) { return DIR_ORDER.map((n) => DIRS[n]).filter((d) => !isWall(s, r + d.r, c + d.c)); }
  function makeGrid() { const g = MAZE.map((r) => r.split('')); g[PLAYER_START.row][PLAYER_START.col] = ' '; return g; }
  function countPellets(grid) { let n = 0; for (const row of grid) for (const ch of row) if (ch === '.' || ch === 'o') n += 1; return n; }
  function makeGhost(start) { return { id: start.type, type: start.type, startRow: start.row, startCol: start.col, row: start.row, col: start.col, dir: null, progress: 0, active: true, respawnTimer: 0, color: GHOST_COLORS[start.type] }; }
  function resetActors(s) {
    s.player = { row: PLAYER_START.row, col: PLAYER_START.col, dir: null, wantDir: 'left', progress: 0 };
    s.ghosts = GHOST_STARTS.map((g) => makeGhost(g));
    s.powerTimer = 0; s.ghostChain = 0; s.invuln = 0;
  }
  function resetFruit(s) { s.fruitsSpawned = 0; s.fruitsEaten = 0; s.fruit = { active: false, col: 13, dir: -1, age: 0, kind: s.def.fruit, value: s.def.fruitValue, index: 0 }; }
  function loadLevel(s, n, invuln) {
    s.level = n; s.def = LEVELS[n - 1]; s.grid = makeGrid(); s.pelletsTotal = countPellets(s.grid); s.pelletsEaten = 0; s.pelletsLeft = s.pelletsTotal; s.fruitThresholds = [Math.max(1, Math.round(s.pelletsTotal * 0.3)), Math.max(2, Math.round(s.pelletsTotal * 0.65))];
    resetActors(s); resetFruit(s); s.invuln = invuln || 0;
  }
  function resetRun(s) { s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.pendingEvents = []; loadLevel(s, 1, 0); }
  function create() { const s = { phase: 'ready', log: [] }; resetRun(s); s.phase = 'ready'; s.log = []; return s; }
  function start(s) {
    resetRun(s); s.phase = 'running'; s.invuln = 1.0; s.log = [];
    addLog(s, 'mspac.intro', {}, 'system'); addLog(s, 'mspac.levelStart', { level: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setDirection(s, dir) {
    if (s.phase !== 'running' && s.phase !== 'ready') return false;
    let name = null;
    if (typeof dir === 'string' && DIRS[dir]) name = dir;
    else if (dir && typeof dir === 'object') { for (const k of Object.keys(DIRS)) if (dir.r === DIRS[k].r && dir.c === DIRS[k].c) name = k; }
    if (!name) return false;
    s.player.wantDir = name;
    if (!s.player.dir) s.player.dir = name;
    return true;
  }
  function entityPos(e) { const d = e.dir ? DIRS[e.dir] : { r: 0, c: 0 }; return { row: e.row + d.r * e.progress, col: e.col + d.c * e.progress }; }
  function dist(a, b) { return Math.hypot(a.row - b.row, a.col - b.col); }
  function tileOf(pos) { return { row: clamp(Math.round(pos.row), 0, ROWS - 1), col: clamp(Math.round(pos.col), 0, COLS - 1) }; }
  function chooseGhostDir(s, g, target) {
    const opts = legalDirs(s, g.row, g.col);
    if (!opts.length) return null;
    const rev = g.dir ? OPP[g.dir] : null;
    let pool = opts.filter((d) => d.name !== rev);
    if (!pool.length) pool = opts;
    if (s.powerTimer > 0 || g.type === 'scared') {
      const pp = entityPos(s.player);
      let best = pool[0], bd = -1e9;
      for (const d of pool) { const nx = g.col + d.c, ny = g.row + d.r, dd = Math.abs(nx - pp.col) + Math.abs(ny - pp.row); if (dd > bd) { bd = dd; best = d; } }
      return best.name;
    }
    let tr = target.row, tc = target.col;
    const p = entityPos(s.player), pd = s.player.dir ? DIRS[s.player.dir] : { r: 0, c: 0 };
    if (g.type === 'red') { tr = p.row; tc = p.col; }
    else if (g.type === 'pink') { tr = p.row + pd.r * 3; tc = p.col + pd.c * 3; }
    else if (g.type === 'cyan') { const red = s.ghosts.find(x => x.type === 'red'); const rp = red ? entityPos(red) : p; const ar = p.row + pd.r * 2, ac = p.col + pd.c * 2; tr = 2 * ar - rp.row; tc = 2 * ac - rp.col; }
    else { const dd = Math.abs(p.row - g.row) + Math.abs(p.col - g.col); if (dd > 4) { tr = p.row; tc = p.col; } else { tr = 1; tc = 13; } }
    let best = pool[0], bd = 1e9;
    for (const d of pool) { const nx = g.col + d.c, ny = g.row + d.r, dd = Math.abs(nx - tc) + Math.abs(ny - tr); if (dd < bd) { bd = dd; best = d; } }
    return best.name;
  }
  function movePlayer(s, step, ev) {
    const p = s.player, speed = s.def.playerSpeed;
    if (!p.dir) { if (legalDirs(s, p.row, p.col).some(d => d.name === p.wantDir)) p.dir = p.wantDir; }
    if (!p.dir) return;
    // try turn at tile center
    if (p.progress === 0) {
      if (legalDirs(s, p.row, p.col).some(d => d.name === p.wantDir)) p.dir = p.wantDir;
      else if (!legalDirs(s, p.row, p.col).some(d => d.name === p.dir)) { p.dir = null; return; }
    }
    let remain = (speed * step) / CELL;
    while (remain > 0 && p.dir) {
      const need = 1 - p.progress;
      if (remain < need) { p.progress += remain; remain = 0; break; }
      remain -= need;
      const d = DIRS[p.dir]; p.row += d.r; p.col += d.c; p.progress = 0;
      eatAt(s, p.row, p.col, ev);
      if (s.phase !== 'running' || s.player !== p) return;
      // choose next direction at the new tile
      if (legalDirs(s, p.row, p.col).some(x => x.name === p.wantDir)) p.dir = p.wantDir;
      else if (!legalDirs(s, p.row, p.col).some(x => x.name === p.dir)) { p.dir = null; break; }
    }
  }
  function eatAt(s, r, c, ev) {
    const ch = s.grid[r][c];
    if (ch !== '.' && ch !== 'o') return;
    s.grid[r][c] = ' '; s.pelletsEaten += 1; s.pelletsLeft -= 1;
    if (ch === 'o') { s.score += POWER_POINTS; s.powerTimer = POWER_TIME; s.ghostChain = 0; ev.push({ type: 'powerPellet', x: cx(c), y: cy(r) }); }
    else s.score += DOT_POINTS;
    // fruit spawn thresholds
    const fi = s.fruitsSpawned;
    if (fi < 2 && s.pelletsEaten >= s.fruitThresholds[fi] && !s.fruit.active) {
      s.fruitsSpawned += 1; s.fruit = { active: true, col: 13, dir: -1, age: 0, kind: s.def.fruit, value: s.def.fruitValue, index: fi + 1 };
      ev.push({ type: 'fruitSpawn', index: fi + 1, kind: s.def.fruit, value: s.def.fruitValue, x: cx(13), y: cy(9) });
    }
    if (s.pelletsLeft <= 0) finishLevel(s, ev);
  }
  function finishLevel(s, ev) {
    const cleared = s.level; s.score += LEVEL_BONUS; addLog(s, 'mspac.levelClear', { level: cleared, bonus: LEVEL_BONUS }, 'good');
    if (cleared < MAX_LEVEL) {
      ev.push({ type: 'levelClear', level: cleared, bonus: LEVEL_BONUS, nextLevel: cleared + 1 });
      loadLevel(s, cleared + 1, 0.8);
      addLog(s, 'mspac.levelStart', { level: s.level }, 'system'); ev.push({ type: 'levelStart', level: s.level, pellets: s.pelletsTotal });
    } else {
      const bonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += bonus; s.phase = 'won'; s.won = true; s.reason = 'clear';
      addLog(s, 'mspac.matchWon', { score: s.score }, 'good'); ev.push({ type: 'levelClear', level: cleared, bonus: LEVEL_BONUS, nextLevel: null }); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus });
    }
  }
  function moveGhost(s, g, step, ev) {
    if (!g.active) return;
    const speed = s.powerTimer > 0 ? s.def.scaredSpeed : s.def.ghostSpeed;
    if (!g.dir) { const pp = entityPos(s.player); g.dir = chooseGhostDir(s, g, tileOf(pp)); }
    let remain = (speed * step) / CELL;
    while (remain > 0 && g.dir) {
      const need = 1 - g.progress;
      if (remain < need) { g.progress += remain; remain = 0; break; }
      remain -= need;
      const d = DIRS[g.dir]; g.row += d.r; g.col += d.c; g.progress = 0;
      const pp = entityPos(s.player);
      g.dir = chooseGhostDir(s, g, tileOf(pp));
      if (!g.dir) break;
    }
  }
  function hitPlayer(s, ev, gx, gy) {
    s.lives -= 1; s.invuln = 0;
    if (s.lives <= 0) {
      s.lives = 0; s.phase = 'lost'; s.won = false; s.reason = 'ghost';
      addLog(s, 'mspac.hit', { lives: 0 }, 'bad'); addLog(s, 'mspac.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', lives: 0, x: gx, y: gy }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason: 'ghost' });
      return false;
    }
    addLog(s, 'mspac.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', lives: s.lives, x: gx, y: gy });
    const keepFruit = s.fruit; resetActors(s); s.fruit = keepFruit; s.invuln = INVULN_TIME;
    ev.push({ type: 'respawn', x: cx(PLAYER_START.col), y: cy(PLAYER_START.row), lives: s.lives, invuln: INVULN_TIME });
    return true;
  }
  function update(s, dt) {
    if (s.phase !== 'running' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.05), ev = [];
    if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    s.time += step;
    if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - step);
    if (s.powerTimer > 0) { s.powerTimer = Math.max(0, s.powerTimer - step); if (s.powerTimer === 0) s.ghostChain = 0; }
    movePlayer(s, step, ev);
    if (s.phase !== 'running') return ev;
    // fruit moves along row 9
    if (s.fruit.active) {
      s.fruit.age += step; s.fruit.col += s.fruit.dir * (FRUIT_SPEED / CELL) * step;
      if (s.fruit.col <= 1) { s.fruit.col = 1; s.fruit.dir = 1; } else if (s.fruit.col >= 13) { s.fruit.col = 13; s.fruit.dir = -1; }
      if (s.fruit.age >= FRUIT_LIFE) { s.fruit.active = false; ev.push({ type: 'fruitEnd', index: s.fruit.index }); }
      else { const pp = entityPos(s.player); if (Math.abs(pp.row - 9) < 0.7 && Math.abs(pp.col - s.fruit.col) < 0.72) { const val = s.fruit.value; s.score += val; s.fruitsEaten += 1; s.fruit.active = false; ev.push({ type: 'fruitEaten', index: s.fruit.index, kind: s.fruit.kind, value: val, points: val, x: cx(s.fruit.col), y: cy(9) }); } }
    }
    for (const g of s.ghosts) {
      if (!g.active) { g.respawnTimer -= step; if (g.respawnTimer <= 0) { g.active = true; g.row = g.startRow; g.col = g.startCol; g.progress = 0; g.dir = null; } continue; }
      moveGhost(s, g, step, ev);
    }
    // collisions
    if (s.phase === 'running') {
      const pp = entityPos(s.player);
      for (const g of s.ghosts) {
        if (!g.active) continue; const gp = entityPos(g);
        if (dist(pp, gp) > 0.6) continue;
        if (s.powerTimer > 0) {
          const pts = 200 * (2 ** Math.min(s.ghostChain, 3)); s.score += pts; s.ghostChain += 1;
          g.active = false; g.respawnTimer = GHOST_RESPAWN; ev.push({ type: 'ghostEaten', id: g.id, ghostType: g.type, points: pts, chain: s.ghostChain, x: cx(gp.col), y: cy(gp.row) });
        } else if (s.invuln <= 0) {
          const alive = hitPlayer(s, ev, cx(gp.col), cy(gp.row));
          if (!alive) return ev;
          break;
        }
      }
    }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, score: s.score, lives: s.lives, level: s.level, maxLevel: MAX_LEVEL, name: s.def.key, time: s.time, won: s.won, reason: s.reason,
      pelletsTotal: s.pelletsTotal, pelletsEaten: s.pelletsEaten, pelletsLeft: s.pelletsLeft, powerTimer: s.powerTimer, ghostChain: s.ghostChain, invuln: s.invuln,
      fruitsSpawned: s.fruitsSpawned, fruitsEaten: s.fruitsEaten, fruit: Object.assign({}, s.fruit),
      player: { row: s.player.row, col: s.player.col, dir: s.player.dir, wantDir: s.player.wantDir, progress: s.player.progress, pos: entityPos(s.player) },
      ghosts: s.ghosts.map(g => Object.assign({}, g, { pos: entityPos(g) })),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.MsPacmanCore = {
    W, H, HEADER_H, COLS, ROWS, CELL, OX, OY, MAZE, DIRS, DIR_ORDER, GHOST_STARTS, PLAYER_START, GHOST_COLORS, LEVELS, START_LIVES, MAX_LEVEL,
    PLAYER_SPEED, POWER_TIME, INVULN_TIME, GHOST_RESPAWN, FRUIT_LIFE, FRUIT_SPEED, DOT_POINTS, POWER_POINTS, LEVEL_BONUS, WIN_BONUS, LIFE_BONUS,
    cx, cy, create, start, update, setDirection, counts
  };
})();
