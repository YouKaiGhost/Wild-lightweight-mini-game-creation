(function () {
  const W = 720, H = 640, HH = 58, MAP = [
    '###########', '#P.......b#', '#.###.###.#', '#.#b...b#.#', '#.#.#.#.#.#', '#....E....#', '#.#.#.#.#.#', '#.#b...b#.#', '#.###.###.#', '#b...b...b#', '###########'
  ];
  const COLS = 11, ROWS = 11, TILE = 44, OX = 118, OY = 106, START = { x: 1, y: 1 }, EXIT = { x: 5, y: 5 }, ENEMY_STARTS = [[5, 1, 1.35], [3, 5, 1.5], [7, 5, 1.25]];
  const MOVE_TIME = 0.125, START_LIVES = 3, CAPACITY = 4, BABY_POINTS = 150, WIN_BONUS = 1000, LIFE_BONUS = 300, INVULN = 1.4, MAX_LOG = 24;
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function wallAt(x, y) { if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return true; return MAP[y][x] === '#'; }
  function fill(s) {
    s.player = { x: START.x, y: START.y, cooldown: 0, invuln: 0 }; s.babies = []; let id = 0;
    for (let y = 0; y < ROWS; y += 1) for (let x = 0; x < COLS; x += 1) if (MAP[y][x] === 'b') { id += 1; s.babies.push({ id, homeX: x, homeY: y, x, y, state: 'field' }); }
    s.enemies = ENEMY_STARTS.map(([x, y, timer], i) => ({ id: i + 1, x, y, timer, stepTime: timer, color: ['#f97316', '#22d3ee', '#f472b6'][i] })); s.delivered = 0;
  }
  function create() {
    const s = { phase: 'ready', log: [], score: 0, lives: START_LIVES, time: 0, won: false, reason: null, player: { x: START.x, y: START.y, cooldown: 0, invuln: 0 }, babies: [], enemies: [], delivered: 0, pendingEvents: [] };
    fill(s); return s;
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.pendingEvents = []; fill(s); s.player.invuln = 0.7;
    addLog(s, 'turtles.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function carriedCount(s) { return s.babies.filter(b => b.state === 'carried').length; }
  function babyAt(s, x, y) { return s.babies.find(b => b.state === 'field' && b.x === x && b.y === y) || null; }
  function enemyAt(s, x, y, skip) { return s.enemies.find(e => e.id !== skip && e.x === x && e.y === y) || null; }
  function scatter(s) { let n = 0; for (const b of s.babies) if (b.state === 'carried') { b.state = 'field'; b.x = b.homeX; b.y = b.homeY; n += 1; } return n; }
  function hitPlayer(s, ev, ex, ey) {
    if (s.player.invuln > 0 || s.phase !== 'playing') return; s.lives -= 1; const scattered = scatter(s); s.player.x = START.x; s.player.y = START.y; s.player.cooldown = 0; s.player.invuln = INVULN;
    addLog(s, 'turtles.hit', { lives: s.lives, scattered }, 'bad'); ev.push({ type: 'hit', lives: s.lives, scattered, x: ex, y: ey });
    if (s.lives <= 0) { s.lives = 0; s.phase = 'lost'; s.won = false; s.reason = 'caught'; addLog(s, 'turtles.runEnd', { score: s.score, delivered: s.delivered }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason: 'caught', score: s.score }); return; }
    ev.push({ type: 'respawn', x: START.x, y: START.y, lives: s.lives, invuln: INVULN });
  }
  function resolveTile(s, ev) {
    const p = s.player, b = babyAt(s, p.x, p.y);
    if (b && carriedCount(s) < CAPACITY) { b.state = 'carried'; b.x = -1; b.y = -1; const c = carriedCount(s); addLog(s, 'turtles.pickup', { carried: c }, 'good'); ev.push({ type: 'pickup', id: b.id, carried: c, capacity: CAPACITY, x: p.x, y: p.y }); }
    if (p.x === EXIT.x && p.y === EXIT.y) {
      const carried = s.babies.filter(x => x.state === 'carried'); if (carried.length) { carried.forEach(x => { x.state = 'delivered'; }); s.delivered += carried.length; const pts = carried.length * BABY_POINTS; s.score += pts; addLog(s, 'turtles.dropoff', { count: carried.length, points: pts, delivered: s.delivered, total: s.babies.length }, 'good'); ev.push({ type: 'dropoff', count: carried.length, points: pts, delivered: s.delivered, total: s.babies.length, x: p.x, y: p.y });
        if (s.delivered === s.babies.length) { const bonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += bonus; s.phase = 'won'; s.won = true; s.reason = 'allSafe'; addLog(s, 'turtles.matchWon', { score: s.score, bonus }, 'good'); ev.push({ type: 'win', score: s.score, bonus }); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus }); return; }
      }
    }
    const e = enemyAt(s, p.x, p.y); if (e && s.phase === 'playing') hitPlayer(s, ev, e.x, e.y);
  }
  function move(s, dir) {
    if (s.phase !== 'playing') return false; const p = s.player; if (p.cooldown > 0) return false; const d = DIRS[dir]; if (!d) return false; const nx = p.x + d[0], ny = p.y + d[1]; if (wallAt(nx, ny)) return false;
    p.x = nx; p.y = ny; p.cooldown = MOVE_TIME; resolveTile(s, s.pendingEvents || (s.pendingEvents = [])); return true;
  }
  function bfsNext(s, e) {
    const sk = e.y * COLS + e.x, tk = s.player.y * COLS + s.player.x; if (sk === tk) return null; const q = [[e.x, e.y]], prev = new Map([[sk, null]]); let found = false;
    while (q.length) { const [x, y] = q.shift(); if (x === s.player.x && y === s.player.y) { found = true; break; } for (const dv of Object.values(DIRS)) { const nx = x + dv[0], ny = y + dv[1], k = ny * COLS + nx; if (prev.has(k) || wallAt(nx, ny) || enemyAt(s, nx, ny, e.id)) continue; prev.set(k, y * COLS + x); q.push([nx, ny]); } }
    if (!found) return null; let k = tk; while (prev.get(k) !== null && prev.get(k) !== sk) k = prev.get(k); return [k % COLS, Math.floor(k / COLS)];
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05), t0 = s.time; s.time += step; if (s.player.cooldown > 0) s.player.cooldown = Math.max(0, s.player.cooldown - step); if (s.player.invuln > 0) s.player.invuln = Math.max(0, s.player.invuln - step);
    for (const e of s.enemies) { const before = Math.floor((t0 + 1e-9) / e.stepTime), after = Math.floor((s.time + 1e-9) / e.stepTime); if (after > before) { const next = bfsNext(s, e); if (next) { e.x = next[0]; e.y = next[1]; } if (s.phase === 'playing' && e.x === s.player.x && e.y === s.player.y) { hitPlayer(s, ev, e.x, e.y); if (s.phase !== 'playing') return ev; } } }
    return ev;
  }
  function counts(s) {
    return { phase: s.phase, score: s.score, lives: s.lives, time: s.time, won: s.won, reason: s.reason, player: Object.assign({}, s.player), babies: s.babies.map(b => Object.assign({}, b)), carried: carriedCount(s), delivered: s.delivered, total: s.babies.length, remainingField: s.babies.filter(b => b.state === 'field').length, capacity: CAPACITY, enemies: s.enemies.map(e => Object.assign({}, e)), log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.TurtlesCore = { W, H, HH, MAP, COLS, ROWS, TILE, OX, OY, START, EXIT, ENEMY_STARTS, MOVE_TIME, START_LIVES, CAPACITY, BABY_POINTS, WIN_BONUS, LIFE_BONUS, INVULN, DIRS, create, start, update, move, counts };
})();
