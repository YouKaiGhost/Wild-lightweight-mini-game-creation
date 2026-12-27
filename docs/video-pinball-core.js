(function () {
  const W = 720, H = 640, HH = 58, TABLE = { x: 90, y: 88, w: 540, h: 536 }, DRAIN_Y = 622, BALL_R = 10, FLIPPER_LEN = 72, FLIPPER_R = 8, FLIPPER_SPEED = 18;
  const GRAVITY = 620, DRAG = 0.08, MAX_SPEED = 1050, WALL_BOUNCE = 0.82, FLIPPER_BOUNCE = 0.55, BUMPER_BOUNCE = 1.08, TARGET_BOUNCE = 0.75;
  const START_LIVES = 3, BUMPER_POINTS = 100, TARGET_POINTS = 250, ALL_TARGETS_BONUS = 500, TARGET_RESET = 0.9, LAUNCH_X = 360, LAUNCH_Y = 566, LAUNCH_VX = -55, LAUNCH_VY = -900, BUMPER_COOLDOWN = 0.1, MAX_LOG = 24;
  const BUMPERS = [{ id: 1, x: 360, y: 198, r: 36 }, { id: 2, x: 212, y: 292, r: 28 }, { id: 3, x: 508, y: 292, r: 28 }];
  const TARGET_DEFS = [{ id: 1, x: 256, y: 130, w: 34, h: 11 }, { id: 2, x: 314, y: 130, w: 34, h: 11 }, { id: 3, x: 372, y: 130, w: 34, h: 11 }, { id: 4, x: 430, y: 130, w: 34, h: 11 }];
  const GUIDES = [{ ax: 90, ay: 446, bx: 236, by: 566 }, { ax: 630, ay: 446, bx: 484, by: 566 }];
  const FLIPPERS = { left: { px: 270, py: 552, rest: 0.42, active: -0.42 }, right: { px: 450, py: 552, rest: Math.PI - 0.42, active: Math.PI + 0.42 } };
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function create() {
    return { phase: 'ready', log: [], score: 0, lives: START_LIVES, time: 0, won: false, reason: null, input: { left: false, right: false }, ball: { x: LAUNCH_X, y: LAUNCH_Y, vx: 0, vy: 0, waiting: true }, flippers: { left: { angle: FLIPPERS.left.rest }, right: { angle: FLIPPERS.right.rest } }, bumpers: BUMPERS.map(b => ({ id: b.id, x: b.x, y: b.y, r: b.r, cooldown: 0, flash: 0 })), targets: TARGET_DEFS.map(t => ({ id: t.id, x: t.x, y: t.y, w: t.w, h: t.h, down: false })), targetResetTimer: 0, pendingEvents: [] };
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.input = { left: false, right: false }; s.ball = { x: LAUNCH_X, y: LAUNCH_Y, vx: 0, vy: 0, waiting: true }; s.flippers = { left: { angle: FLIPPERS.left.rest }, right: { angle: FLIPPERS.right.rest } }; s.bumpers = BUMPERS.map(b => ({ id: b.id, x: b.x, y: b.y, r: b.r, cooldown: 0, flash: 0 })); s.targets = TARGET_DEFS.map(t => ({ id: t.id, x: t.x, y: t.y, w: t.w, h: t.h, down: false })); s.targetResetTimer = 0; s.pendingEvents = [];
    addLog(s, 'pinball.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setFlippers(s, input) {
    if (s.phase !== 'playing') return false; const v = { left: false, right: false };
    if (input && typeof input === 'object') { v.left = !!input.left; v.right = !!input.right; } s.input = v; return true;
  }
  function launch(s) {
    if (s.phase !== 'playing' || !s.ball.waiting) return false; s.ball.waiting = false; s.ball.x = LAUNCH_X; s.ball.y = LAUNCH_Y; s.ball.vx = LAUNCH_VX; s.ball.vy = LAUNCH_VY; addLog(s, 'pinball.serve', {}, 'system'); addEvent(s, { type: 'launch', x: LAUNCH_X, y: LAUNCH_Y }); return true;
  }
  function updateFlipper(f, def, active, dt, ev) {
    const target = active ? def.active : def.rest; const diff = target - f.angle; const maxStep = FLIPPER_SPEED * dt; const step = clamp(diff, -maxStep, maxStep); const old = f.angle; f.angle += step; return step / dt;
  }
  function collideGuide(s, g) {
    const b = s.ball; if (b.waiting) return; const dx = g.bx - g.ax, dy = g.by - g.ay, l2 = dx * dx + dy * dy; const t = clamp(((b.x - g.ax) * dx + (b.y - g.ay) * dy) / l2, 0, 1); const qx = g.ax + dx * t, qy = g.ay + dy * t; let nx = b.x - qx, ny = b.y - qy; let dist = Math.hypot(nx, ny); const minDist = BALL_R + 7; if (dist >= minDist) return;
    if (dist < 1e-4) { nx = dy > 0 ? 1 : -1; ny = 0; dist = 1; } else { nx /= dist; ny /= dist; } b.x = qx + nx * minDist; b.y = qy + ny * minDist; const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.55 * vn * nx; b.vy -= 1.55 * vn * ny; }
  }
  function collideFlipper(s, side, omega, ev) {
    const def = FLIPPERS[side], f = s.flippers[side], b = s.ball; if (b.waiting) return;
    const dx = Math.cos(f.angle) * FLIPPER_LEN, dy = Math.sin(f.angle) * FLIPPER_LEN; const t = clamp(((b.x - def.px) * dx + (b.y - def.py) * dy) / (FLIPPER_LEN * FLIPPER_LEN), 0, 1); const qx = def.px + dx * t, qy = def.py + dy * t; let nx = b.x - qx, ny = b.y - qy; let dist = Math.hypot(nx, ny); const minDist = BALL_R + FLIPPER_R; if (dist >= minDist) return;
    if (dist < 1e-4) { nx = 0; ny = -1; dist = 1; } else { nx /= dist; ny /= dist; }
    b.x = qx + nx * minDist; b.y = qy + ny * minDist;
    const rx = qx - def.px, ry = qy - def.py, pvx = -omega * ry, pvy = omega * rx; const vrel = (b.vx - pvx) * nx + (b.vy - pvy) * ny;
    if (vrel < 0) { const j = -(1 + FLIPPER_BOUNCE) * vrel; b.vx += j * nx; b.vy += j * ny; }
    if (s.input[side]) { const boost = 80; b.vx += nx * boost; b.vy += ny * boost; }
  }
  function collideBumper(s, bump, ev) {
    const b = s.ball; if (b.waiting) return; const dx = b.x - bump.x, dy = b.y - bump.y, dist = Math.hypot(dx, dy), minDist = bump.r + BALL_R; if (dist >= minDist) return;
    let nx = dx, ny = dy; if (dist < 1e-4) { nx = 0; ny = -1; } else { nx /= dist; ny /= dist; } b.x = bump.x + nx * minDist; b.y = bump.y + ny * minDist; const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= (1 + BUMPER_BOUNCE) * vn * nx; b.vy -= (1 + BUMPER_BOUNCE) * vn * ny; }
    if (Math.hypot(b.vx, b.vy) < 260) { b.vx += nx * 180; b.vy += ny * 180; }
    if (bump.cooldown <= 0) { bump.cooldown = BUMPER_COOLDOWN; bump.flash = 0.18; s.score += BUMPER_POINTS; addLog(s, 'pinball.bumper', { points: BUMPER_POINTS }, 'good'); ev.push({ type: 'bumper', id: bump.id, points: BUMPER_POINTS, x: bump.x, y: bump.y }); }
  }
  function collideTarget(s, t, ev) {
    const b = s.ball; if (b.waiting || t.down) return; const cx = clamp(b.x, t.x, t.x + t.w), cy = clamp(b.y, t.y, t.y + t.h); const dx = b.x - cx, dy = b.y - cy, dist = Math.hypot(dx, dy); if (dist >= BALL_R) return;
    let nx = dx, ny = dy; if (dist < 1e-4) { nx = 0; ny = 1; } else { nx /= dist; ny /= dist; } t.down = true; s.score += TARGET_POINTS; const remaining = s.targets.filter(x => !x.down).length; addLog(s, 'pinball.target', { points: TARGET_POINTS, left: remaining }, 'good'); ev.push({ type: 'target', id: t.id, points: TARGET_POINTS, remaining, x: t.x + t.w / 2, y: t.y + t.h / 2 });
    if (nx === 0 && ny === 0) ny = 1; const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= (1 + TARGET_BOUNCE) * vn * nx; b.vy -= (1 + TARGET_BOUNCE) * vn * ny; } else { b.vy = Math.abs(b.vy) * TARGET_BOUNCE + 40; }
    if (remaining === 0) { s.score += ALL_TARGETS_BONUS; s.targetResetTimer = TARGET_RESET; addLog(s, 'pinball.bonus', { bonus: ALL_TARGETS_BONUS }, 'good'); ev.push({ type: 'bonus', bonus: ALL_TARGETS_BONUS }); }
  }
  function drainBall(s, ev) {
    s.lives -= 1; addLog(s, 'pinball.drain', { lives: s.lives }, 'bad'); ev.push({ type: 'drain', x: s.ball.x, y: DRAIN_Y, lives: s.lives });
    if (s.lives <= 0) { s.lives = 0; s.phase = 'lost'; s.won = false; s.reason = 'drain'; s.input = { left: false, right: false }; addLog(s, 'pinball.runEnd', { score: s.score }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason: 'drain', score: s.score }); return; }
    s.ball = { x: LAUNCH_X, y: LAUNCH_Y, vx: 0, vy: 0, waiting: true }; ev.push({ type: 'wait', lives: s.lives });
  }
  function substep(s, dt, ev) {
    s.time += dt;
    for (const bump of s.bumpers) { if (bump.cooldown > 0) bump.cooldown = Math.max(0, bump.cooldown - dt); if (bump.flash > 0) bump.flash = Math.max(0, bump.flash - dt); }
    if (s.targetResetTimer > 0) { s.targetResetTimer -= dt; if (s.targetResetTimer <= 0) { s.targetResetTimer = 0; s.targets.forEach(t => { t.down = false; }); ev.push({ type: 'targetsReset' }); } }
    const omegaL = updateFlipper(s.flippers.left, FLIPPERS.left, s.input.left, dt, ev); const omegaR = updateFlipper(s.flippers.right, FLIPPERS.right, s.input.right, dt, ev);
    const b = s.ball; if (b.waiting) return;
    b.vy += GRAVITY * dt; const drag = Math.max(0, 1 - DRAG * dt); b.vx *= drag; b.vy *= drag;
    const sp = Math.hypot(b.vx, b.vy); if (sp > MAX_SPEED) { b.vx = b.vx / sp * MAX_SPEED; b.vy = b.vy / sp * MAX_SPEED; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    // outer walls (rectangle table, open bottom)
    const minX = TABLE.x + BALL_R, maxX = TABLE.x + TABLE.w - BALL_R, minY = TABLE.y + BALL_R;
    if (b.x < minX) { b.x = minX; b.vx = Math.abs(b.vx) * WALL_BOUNCE; } else if (b.x > maxX) { b.x = maxX; b.vx = -Math.abs(b.vx) * WALL_BOUNCE; }
    if (b.y < minY) { b.y = minY; b.vy = Math.abs(b.vy) * WALL_BOUNCE; }
    if (b.y > DRAIN_Y) { drainBall(s, ev); return; }
    for (const guide of GUIDES) collideGuide(s, guide);
    collideFlipper(s, 'left', omegaL, ev); collideFlipper(s, 'right', omegaR, ev);
    for (const bump of s.bumpers) collideBumper(s, bump, ev);
    for (const t of s.targets) collideTarget(s, t, ev);
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return [];
    const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev;
    const step = Math.min(dt, 0.05), n = Math.max(1, Math.ceil(step / 0.008)); for (let i = 0; i < n && s.phase === 'playing'; i += 1) substep(s, step / n, ev);
    return ev;
  }
  function counts(s) {
    return { phase: s.phase, score: s.score, lives: s.lives, time: s.time, won: s.won, reason: s.reason, input: Object.assign({}, s.input), ball: Object.assign({}, s.ball), waiting: s.ball.waiting, flippers: { left: { angle: s.flippers.left.angle }, right: { angle: s.flippers.right.angle } }, bumpers: s.bumpers.map(b => Object.assign({}, b)), targets: s.targets.map(t => Object.assign({}, t)), targetsDown: s.targets.filter(t => t.down).length, targetResetTimer: s.targetResetTimer, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.VideoPinballCore = { W, H, HH, TABLE, DRAIN_Y, BALL_R, FLIPPER_LEN, FLIPPER_R, FLIPPER_SPEED, GRAVITY, DRAG, MAX_SPEED, WALL_BOUNCE, FLIPPER_BOUNCE, BUMPER_BOUNCE, TARGET_BOUNCE, START_LIVES, BUMPER_POINTS, TARGET_POINTS, ALL_TARGETS_BONUS, TARGET_RESET, LAUNCH_X, LAUNCH_Y, LAUNCH_VX, LAUNCH_VY, BUMPERS, TARGET_DEFS, GUIDES, FLIPPERS, create, start, update, setFlippers, launch, counts };
})();
