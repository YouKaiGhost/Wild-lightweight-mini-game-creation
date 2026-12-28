(function () {
  const W = 720, H = 640, HH = 58, GAP_X = 360, LANES = [190, 302, 414, 526], COVER_HALF = 26, COVER_SPEED = 520, START_LIVES = 3, SAVE_POINTS = 100, BASE_SPAWN = 1.35, MIN_SPAWN = 0.55, MAX_LOG = 24;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function nextRand(s) { s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0; return s.rng / 4294967296; }
  function create() {
    return { phase: 'ready', log: [], score: 0, lives: START_LIVES, saved: 0, misses: 0, time: 0, coverY: LANES[1], input: { up: false, down: false }, walkers: [], spawnTimer: 0.8, seq: 0, rng: 0x4d41a401, reason: null, pendingEvents: [] };
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.score = 0; s.lives = START_LIVES; s.saved = 0; s.misses = 0; s.time = 0; s.coverY = LANES[1]; s.input = { up: false, down: false }; s.walkers = []; s.spawnTimer = 0.8; s.seq = 0; s.rng = 0x4d41a401; s.reason = null; s.pendingEvents = [];
    addLog(s, 'manhole.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, input) {
    if (s.phase !== 'playing') return false; const v = { up: false, down: false };
    if (typeof input === 'string') { if (input === 'up') v.up = true; else if (input === 'down') v.down = true; } else if (input && typeof input === 'object') { v.up = !!input.up; v.down = !!input.down; }
    s.input = v; return true;
  }
  function spawn(s) {
    s.seq += 1; const lane = Math.floor(nextRand(s) * LANES.length), dir = nextRand(s) < 0.5 ? 1 : -1; const speed = Math.min(235, 108 + s.saved * 3.1 + nextRand(s) * 28);
    s.walkers.push({ id: s.seq, lane, dir, x: dir === 1 ? -22 : W + 22, y: LANES[lane], speed, wobble: nextRand(s) * 6.28, crossed: false, age: 0 }); addEvent(s, { type: 'spawn', id: s.seq, lane, dir });
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05), n = Math.max(1, Math.ceil(step / 0.0167));
    for (let k = 0; k < n && s.phase === 'playing'; k += 1) {
      const h = step / n; s.time += h; if (s.input.down) s.coverY += COVER_SPEED * h; if (s.input.up) s.coverY -= COVER_SPEED * h; s.coverY = clamp(s.coverY, LANES[0], LANES[LANES.length - 1]);
      s.spawnTimer -= h; if (s.spawnTimer <= 0) { spawn(s); const base = Math.max(MIN_SPAWN, BASE_SPAWN - s.saved * 0.032); s.spawnTimer = base * (0.82 + nextRand(s) * 0.36); }
      for (let i = s.walkers.length - 1; i >= 0; i -= 1) { const w = s.walkers[i], ox = w.x; w.age += h; w.x += w.dir * w.speed * h;
        if (!w.crossed && ((w.dir === 1 && ox < GAP_X && w.x >= GAP_X) || (w.dir === -1 && ox > GAP_X && w.x <= GAP_X))) {
          const covered = Math.abs(s.coverY - LANES[w.lane]) <= COVER_HALF; if (covered) { w.crossed = true; ev.push({ type: 'cover', id: w.id, lane: w.lane, x: GAP_X, y: LANES[w.lane] }); }
          else { s.walkers.splice(i, 1); s.lives -= 1; s.misses += 1; addLog(s, 'manhole.fall', { lives: s.lives, lane: w.lane + 1 }, 'bad'); ev.push({ type: 'fall', id: w.id, lane: w.lane, x: GAP_X, y: LANES[w.lane], lives: s.lives, dir: w.dir });
            if (s.lives <= 0) { s.lives = 0; s.phase = 'lost'; s.reason = 'fall'; s.input = { up: false, down: false }; addLog(s, 'manhole.runEnd', { score: s.score, saved: s.saved }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason: 'fall', score: s.score }); return ev; } continue; }
        }
        if ((w.dir === 1 && w.x > W + 24) || (w.dir === -1 && w.x < -24)) { s.walkers.splice(i, 1); s.score += SAVE_POINTS; s.saved += 1; addLog(s, 'manhole.saved', { points: SAVE_POINTS, lane: w.lane + 1 }, 'good'); ev.push({ type: 'saved', id: w.id, lane: w.lane, dir: w.dir, points: SAVE_POINTS, total: s.saved }); }
      }
    }
    return ev;
  }
  function coverLane(s) { let best = 0, bd = 1e9; for (let i = 0; i < LANES.length; i += 1) { const d = Math.abs(s.coverY - LANES[i]); if (d < bd) { bd = d; best = i; } } return best; }
  function counts(s) {
    return { phase: s.phase, score: s.score, lives: s.lives, saved: s.saved, misses: s.misses, time: s.time, gapX: GAP_X, lanes: LANES.slice(), coverHalf: COVER_HALF, coverY: s.coverY, coverLane: coverLane(s), input: Object.assign({}, s.input), walkers: s.walkers.map(w => Object.assign({}, w)), spawnTimer: s.spawnTimer, reason: s.reason, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.ManholeCore = { W, H, HH, GAP_X, LANES, COVER_HALF, COVER_SPEED, START_LIVES, SAVE_POINTS, BASE_SPAWN, MIN_SPAWN, create, start, update, setMove, counts };
})();
