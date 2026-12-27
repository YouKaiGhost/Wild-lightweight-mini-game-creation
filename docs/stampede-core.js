(function () {
  const W = 720, H = 640, HH = 58, LANES = [232, 344, 456, 568], PLAYER_X = 136, LASSO_MIN = 150, LASSO_MAX = 330, ESCAPE_X = 58;
  const START_LIVES = 3, CALF_POINTS = 100, GOLD_POINTS = 300, START_SPEED = 132, MAX_SPEED = 268, START_SPAWN = 1.22, MIN_SPAWN = 0.62, LASSO_TIME = 0.24, LASSO_COOLDOWN = 0.34, INVULN = 1.0, MAX_LOG = 24;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function create() {
    return { phase: 'ready', log: [], score: 0, lives: START_LIVES, roped: 0, escaped: 0, hits: 0, lane: 2, time: 0, speed: START_SPEED, spawnTimer: 0.9, seq: 0, herd: [], lassoCooldown: 0, lassoActive: 0, invuln: 0, reason: null, rng: 0x9e3779b9, pendingEvents: [] };
  }
  function nextRand(s) { s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0; return s.rng / 4294967296; }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.score = 0; s.lives = START_LIVES; s.roped = 0; s.escaped = 0; s.hits = 0; s.lane = 2; s.time = 0; s.speed = START_SPEED; s.spawnTimer = 0.85; s.seq = 0; s.herd = []; s.lassoCooldown = 0; s.lassoActive = 0; s.invuln = 0; s.reason = null; s.pendingEvents = [];
    if (s.rng === 0x9e3779b9) s.rng = 0x51f15e1;
    addLog(s, 'stampede.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function move(s, dir) {
    if (s.phase !== 'playing') return false;
    const d = dir === 'up' || dir === -1 ? -1 : dir === 'down' || dir === 1 ? 1 : 0; if (!d) return false;
    const n = clamp(s.lane + d, 0, LANES.length - 1); if (n === s.lane) return false; s.lane = n; return true;
  }
  function spawn(s) {
    const roll = nextRand(s); const kind = roll < 0.22 ? 'bull' : roll < 0.35 ? 'golden' : 'calf';
    const free = []; for (let i = 0; i < LANES.length; i += 1) { if (i === s.lane && s.time < 3.2) continue; if (!s.herd.some(e => e.lane === i && e.x > 590)) free.push(i); }
    if (!free.length) return;
    const lane = free[Math.floor(nextRand(s) * free.length)]; s.seq += 1;
    const base = s.speed * (kind === 'bull' ? 1.22 : kind === 'golden' ? 1.18 : 1);
    s.herd.push({ id: s.seq, kind, lane, x: W + 42, y: LANES[lane], speed: base, bob: nextRand(s) * 6.28 });
  }
  function loseLife(s, ev, reason, x, y) {
    if (s.invuln > 0 || s.phase !== 'playing') return;
    s.lives -= 1; s.invuln = INVULN; s.lassoActive = 0;
    if (reason === 'bull') s.hits += 1; else if (reason === 'escape') s.escaped += 1;
    const key = reason === 'escape' ? 'stampede.escape' : 'stampede.hit';
    addLog(s, key, { lives: s.lives }, 'bad'); ev.push({ type: reason === 'escape' ? 'escape' : 'hit', reason, lives: s.lives, x, y });
    if (s.lives <= 0) { s.lives = 0; s.phase = 'lost'; s.reason = reason; addLog(s, 'stampede.runEnd', { score: s.score, roped: s.roped }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason, score: s.score, roped: s.roped }); }
  }
  function lasso(s) {
    if (s.phase !== 'playing' || s.lassoCooldown > 0) return false;
    s.lassoCooldown = LASSO_COOLDOWN; s.lassoActive = LASSO_TIME; const ev = s.pendingEvents || (s.pendingEvents = []);
    ev.push({ type: 'lasso', lane: s.lane, x: PLAYER_X });
    let hitIdx = -1;
    for (let i = 0; i < s.herd.length; i += 1) { const e = s.herd[i]; if (e.lane === s.lane && e.x >= LASSO_MIN && e.x <= LASSO_MAX) { if (hitIdx < 0 || e.x < s.herd[hitIdx].x) hitIdx = i; } }
    if (hitIdx >= 0) {
      const e = s.herd[hitIdx]; s.herd.splice(hitIdx, 1);
      if (e.kind === 'bull') { loseLife(s, ev, 'bull', e.x, e.y); }
      else {
        const pts = e.kind === 'golden' ? GOLD_POINTS : CALF_POINTS; s.score += pts; s.roped += 1; s.speed = Math.min(MAX_SPEED, START_SPEED + Math.floor(s.roped / 4) * 16);
        addLog(s, 'stampede.rope', { points: pts, golden: e.kind === 'golden' ? 1 : 0, roped: s.roped }, 'good'); ev.push({ type: 'rope', kind: e.kind, points: pts, x: e.x, y: e.y, lane: e.lane, roped: s.roped });
      }
    }
    return true;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.05); const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    s.time += step; if (s.lassoCooldown > 0) s.lassoCooldown = Math.max(0, s.lassoCooldown - step); if (s.lassoActive > 0) s.lassoActive = Math.max(0, s.lassoActive - step); if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - step);
    s.spawnTimer -= step;
    if (s.spawnTimer <= 0) { spawn(s); const base = Math.max(MIN_SPAWN, START_SPAWN - s.roped * 0.028); s.spawnTimer = base * (0.82 + nextRand(s) * 0.36); }
    for (let i = s.herd.length - 1; i >= 0; i -= 1) {
      const e = s.herd[i]; e.x -= e.speed * step; e.bob += step * 6;
      if (e.kind === 'bull' && s.invuln <= 0 && e.lane === s.lane && Math.abs(e.x - PLAYER_X) < 36) { s.herd.splice(i, 1); loseLife(s, ev, 'bull', PLAYER_X + 24, e.y); if (s.phase !== 'playing') break; continue; }
      if (e.kind !== 'bull' && e.x < ESCAPE_X) { s.herd.splice(i, 1); loseLife(s, ev, 'escape', 70, e.y); if (s.phase !== 'playing') break; }
    }
    return ev;
  }
  function counts(s) {
    return { phase: s.phase, score: s.score, lives: s.lives, roped: s.roped, escaped: s.escaped, hits: s.hits, lane: s.lane, time: s.time, speed: s.speed, lassoCooldown: s.lassoCooldown, lassoActive: s.lassoActive, invuln: s.invuln, reason: s.reason, herd: s.herd.map(e => Object.assign({}, e)), log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.StampedeCore = { W, H, HH, LANES, PLAYER_X, LASSO_MIN, LASSO_MAX, ESCAPE_X, START_LIVES, CALF_POINTS, GOLD_POINTS, START_SPEED, MAX_SPEED, START_SPAWN, MIN_SPAWN, LASSO_TIME, LASSO_COOLDOWN, INVULN, create, start, update, move, lasso, counts };
})();
