(function () {
  const W = 720, H = 640, HH = 58, HORIZON = 310, AIM_X = 360, PX_PER_RAD = 520, TIME_LIMIT = 60, MAX_YAW = 0.72, MAX_PITCH = 0.36, YAW_SPEED = 1.1, PITCH_SPEED = 0.78;
  const FIRE_COOLDOWN = 0.22, START_SPAWN = 0.72, MIN_SPAWN = 0.6, PLANE_POINTS = 200, BALLOON_POINTS = 100, PLANE_CLOSE = 300, BALLOON_CLOSE = 210, PASS_RANGE = 100, MAX_LOG = 24;
  const BIAS_CLOSURE = 0.9;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function wrapAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function nextRand(s) { s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0; return s.rng / 4294967296; }
  function create() {
    return { phase: 'ready', log: [], score: 0, planes: 0, balloons: 0, shots: 0, hits: 0, timeLeft: TIME_LIMIT, time: 0, yaw: 0, pitch: 0, bank: 0, input: { left: false, right: false, up: false, down: false }, fireCooldown: 0, spawnTimer: START_SPAWN, seq: 0, targets: [], rng: 0x51a7b0b, reason: null, won: false, pendingEvents: [] };
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.score = 0; s.planes = 0; s.balloons = 0; s.shots = 0; s.hits = 0; s.timeLeft = TIME_LIMIT; s.time = 0; s.yaw = 0; s.pitch = 0; s.bank = 0; s.input = { left: false, right: false, up: false, down: false }; s.fireCooldown = 0; s.spawnTimer = START_SPAWN; s.seq = 0; s.targets = []; s.reason = null; s.won = false; s.pendingEvents = [];
    addLog(s, 'baron.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setAim(s, input) {
    if (s.phase !== 'playing') return false; const v = { left: false, right: false, up: false, down: false };
    if (typeof input === 'string') { if (v[input] !== undefined) v[input] = true; } else if (input && typeof input === 'object') { for (const k of ['left', 'right', 'up', 'down']) v[k] = !!input[k]; }
    s.input = v; return true;
  }
  function radiusOf(kind, range) { return Math.min(64, (kind === 'balloon' ? 15600 : 14000) / range); }
  function screenOf(s, t) { const relAz = wrapAngle(t.az - s.yaw), relEl = t.el - s.pitch; return { x: AIM_X + relAz * PX_PER_RAD, y: HORIZON - relEl * PX_PER_RAD, dx: AIM_X + relAz * PX_PER_RAD - AIM_X, dy: HORIZON - relEl * PX_PER_RAD - HORIZON }; }
  function spawn(s) {
    const r = nextRand(s); const kind = r < 0.34 ? 'balloon' : 'plane'; s.seq += 1;
    const az = (nextRand(s) * 2 - 1) * 0.56, el = (nextRand(s) * 2 - 1) * 0.27; const range = kind === 'plane' ? 760 + nextRand(s) * 240 : 800 + nextRand(s) * 240;
    s.targets.push({ id: s.seq, kind, az, el, range, size: 0, wobble: nextRand(s) * 6.28 });
  }
  function fire(s) {
    if (s.phase !== 'playing' || s.fireCooldown > 0) return false; s.fireCooldown = FIRE_COOLDOWN; s.shots += 1; const ev = s.pendingEvents || (s.pendingEvents = []);
    ev.push({ type: 'shot', x: AIM_X, y: HORIZON });
    let bestIdx = -1, bestDist = 1e9, bestRange = 1e9;
    for (let i = 0; i < s.targets.length; i += 1) { const t = s.targets[i]; const p = screenOf(s, t); const r = radiusOf(t.kind, t.range) + 18; const d = Math.hypot(p.x - AIM_X, p.y - HORIZON); if (d <= r && (t.range < bestRange - 0.001)) { bestIdx = i; bestRange = t.range; bestDist = d; } }
    if (bestIdx >= 0) {
      const t = s.targets[bestIdx], p = screenOf(s, t), r = radiusOf(t.kind, t.range); s.targets.splice(bestIdx, 1); const pts = t.kind === 'plane' ? PLANE_POINTS : BALLOON_POINTS; s.score += pts; s.hits += 1; if (t.kind === 'plane') s.planes += 1; else s.balloons += 1;
      addLog(s, t.kind === 'plane' ? 'baron.hitPlane' : 'baron.hitBalloon', { points: pts }, 'good'); ev.push({ type: 'hit', kind: t.kind, points: pts, id: t.id, x: p.x, y: p.y, radius: r, range: t.range, aimDist: bestDist });
    } else ev.push({ type: 'miss', x: AIM_X, y: HORIZON });
    return true;
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05);
    s.timeLeft = Math.max(0, s.timeLeft - step); s.time += step; if (s.fireCooldown > 0) s.fireCooldown = Math.max(0, s.fireCooldown - step);
    const inp = s.input, yawDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), pitchDir = (inp.up ? 1 : 0) - (inp.down ? 1 : 0);
    s.yaw = clamp(s.yaw + yawDir * YAW_SPEED * step, -MAX_YAW, MAX_YAW); s.pitch = clamp(s.pitch + pitchDir * PITCH_SPEED * step, -MAX_PITCH, MAX_PITCH); s.bank += (yawDir * 0.34 - s.bank) * Math.min(1, step * 6);
    s.spawnTimer -= step; if (s.spawnTimer <= 0) { spawn(s); const base = Math.max(MIN_SPAWN, START_SPAWN - s.score / 8000); s.spawnTimer = base * (0.85 + nextRand(s) * 0.3); }
    for (let i = s.targets.length - 1; i >= 0; i -= 1) { const t = s.targets[i]; t.range -= (t.kind === 'plane' ? PLANE_CLOSE : BALLOON_CLOSE) * step; if (t.range <= PASS_RANGE) { const p = screenOf(s, t); s.targets.splice(i, 1); ev.push({ type: 'pass', kind: t.kind, x: p.x, y: p.y }); } }
    if (s.timeLeft <= 0) { s.timeLeft = 0; s.phase = 'lost'; s.reason = 'time'; s.won = false; s.input = { left: false, right: false, up: false, down: false }; addLog(s, 'baron.runEnd', { score: s.score, planes: s.planes, balloons: s.balloons }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason: 'time', score: s.score, planes: s.planes, balloons: s.balloons }); }
    return ev;
  }
  function counts(s) {
    return { phase: s.phase, score: s.score, planes: s.planes, balloons: s.balloons, shots: s.shots, hits: s.hits, timeLeft: s.timeLeft, time: s.time, yaw: s.yaw, pitch: s.pitch, bank: s.bank, input: Object.assign({}, s.input), fireCooldown: s.fireCooldown, spawnTimer: s.spawnTimer, reason: s.reason, won: s.won, targets: s.targets.map(t => { const p = screenOf(s, t); return { id: t.id, kind: t.kind, az: t.az, el: t.el, range: t.range, x: p.x, y: p.y, r: radiusOf(t.kind, t.range), wobble: t.wobble }; }), log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.RedBaronCore = { W, H, HH, HORIZON, AIM_X, PX_PER_RAD, TIME_LIMIT, MAX_YAW, MAX_PITCH, YAW_SPEED, PITCH_SPEED, FIRE_COOLDOWN, START_SPAWN, MIN_SPAWN, PLANE_POINTS, BALLOON_POINTS, PLANE_CLOSE, BALLOON_CLOSE, PASS_RANGE, radiusOf, screenOf, create, start, update, setAim, fire, counts };
})();
