(function () {
  const W = 720, H = 640, HH = 58, GROUND_Y = 604, TRAMP_Y = 520, TRAMP_HALF = 52, TRAMP_SPEED = 390, MIN_X = 84, MAX_X = 636, START_LIVES = 3, WINDOWS = [116, 204, 292, 428, 516, 604], BASE_SPAWN = 1.5, MIN_SPAWN = 0.68, MAX_LOG = 24;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function nextRand(s) { s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0; return s.rng / 4294967296; }
  function create() {
    return { phase: 'ready', log: [], score: 0, lives: START_LIVES, saves: 0, misses: 0, time: 0, trampoline: { x: 360 }, input: { left: false, right: false }, jumpers: [], spawnTimer: 0.9, seq: 0, rng: 0xf14e2026, reason: null, pendingEvents: [] };
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.score = 0; s.lives = START_LIVES; s.saves = 0; s.misses = 0; s.time = 0; s.trampoline = { x: 360 }; s.input = { left: false, right: false }; s.jumpers = []; s.spawnTimer = 0.85; s.seq = 0; s.rng = 0xf14e2026; s.reason = null; s.pendingEvents = [];
    addLog(s, 'fire.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, input) {
    if (s.phase !== 'playing') return false; const v = { left: false, right: false };
    if (typeof input === 'string') { if (input === 'left') v.left = true; else if (input === 'right') v.right = true; } else if (input && typeof input === 'object') { v.left = !!input.left; v.right = !!input.right; }
    s.input = v; return true;
  }
  function spawn(s) {
    s.seq += 1; const gold = nextRand(s) < 0.12; const x = WINDOWS[Math.floor(nextRand(s) * WINDOWS.length)]; const speed = Math.min(430, 205 + s.saves * 4.2 + nextRand(s) * 26 + (gold ? 22 : 0));
    const vx = s.saves > 4 ? (nextRand(s) * 2 - 1) * 22 : 0; s.jumpers.push({ id: s.seq, kind: gold ? 'gold' : 'person', x, winX: x, y: 128, vy: speed, vx, wobble: nextRand(s) * 6.28, age: 0 }); addEvent(s, { type: 'spawn', id: s.seq, kind: gold ? 'gold' : 'person', x, winX: x });
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05); s.time += step;
    const dir = (s.input.right ? 1 : 0) - (s.input.left ? 1 : 0); s.trampoline.x = clamp(s.trampoline.x + dir * TRAMP_SPEED * step, MIN_X, MAX_X);
    s.spawnTimer -= step; if (s.spawnTimer <= 0) { spawn(s); const base = Math.max(MIN_SPAWN, BASE_SPAWN - s.saves * 0.04); s.spawnTimer = base * (0.86 + nextRand(s) * 0.28); }
    for (let i = s.jumpers.length - 1; i >= 0; i -= 1) {
      const j = s.jumpers[i], oldY = j.y; j.age += step; j.y += j.vy * step; if (j.vx) j.x = clamp(j.x + j.vx * step, 100, 620);
      if (oldY < TRAMP_Y && j.y >= TRAMP_Y) { const dx = Math.abs(j.x - s.trampoline.x); if (dx <= TRAMP_HALF + 2) { const perfect = dx <= 12; const base = j.kind === 'gold' ? 200 : 100; const pts = base + (perfect ? 50 : 0); s.score += pts; s.saves += 1; s.jumpers.splice(i, 1); const key = perfect ? 'fire.perfect' : j.kind === 'gold' ? 'fire.gold' : 'fire.catch'; addLog(s, key, { points: pts }, 'good'); ev.push({ type: 'catch', id: j.id, kind: j.kind, points: pts, perfect, x: j.x, y: TRAMP_Y, trampX: s.trampoline.x }); continue; } }
      if (j.y >= GROUND_Y) { s.lives -= 1; s.misses += 1; s.jumpers.splice(i, 1); addLog(s, 'fire.miss', { lives: s.lives }, 'bad'); ev.push({ type: 'miss', id: j.id, x: j.x, y: GROUND_Y, lives: s.lives });
        if (s.lives <= 0) { s.lives = 0; s.phase = 'lost'; s.reason = 'misses'; s.input = { left: false, right: false }; addLog(s, 'fire.runEnd', { score: s.score, saves: s.saves }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason: 'misses', score: s.score }); return ev; } }
    }
    return ev;
  }
  function counts(s) {
    return { phase: s.phase, score: s.score, lives: s.lives, saves: s.saves, misses: s.misses, time: s.time, trampoline: Object.assign({}, s.trampoline), half: TRAMP_HALF, groundY: GROUND_Y, trampY: TRAMP_Y, input: Object.assign({}, s.input), jumpers: s.jumpers.map(j => Object.assign({}, j)), spawnTimer: s.spawnTimer, reason: s.reason, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.FireCore = { W, H, HH, GROUND_Y, TRAMP_Y, TRAMP_HALF, TRAMP_SPEED, MIN_X, MAX_X, START_LIVES, WINDOWS, BASE_SPAWN, MIN_SPAWN, create, start, update, setMove, counts };
})();
