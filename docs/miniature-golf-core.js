(function () {
  const W = 720, H = 640, HH = 58, OX = 80, OY = 112, FW = 560, FH = 420, BALL_R = 8, CUP_R = 17, WALL_T = 21, FRICTION = 150, MAX_SPEED = 720, MIN_POWER = 0.12, WALL_BOUNCE = 0.82, STOP_SPEED = 9, CUP_SPEED = 350, AIM_SPEED = 2.3, CHARGE_SPEED = 1.05, MAX_STROKES = 7, HOLE_DELAY = 0.85, TOTAL_PAR = 30, MAX_LOG = 24;
  const HOLES = [
    { par: 2, tee: { x: 280, y: 372 }, cup: { x: 280, y: 52 }, walls: [] },
    { par: 3, tee: { x: 96, y: 372 }, cup: { x: 464, y: 52 }, walls: [{ x: 160, y: 196, w: 240, h: WALL_T }] },
    { par: 3, tee: { x: 92, y: 364 }, cup: { x: 468, y: 58 }, walls: [{ x: 268, y: 118, w: WALL_T, h: 206 }] },
    { par: 3, tee: { x: 280, y: 376 }, cup: { x: 280, y: 50 }, walls: [{ x: 216, y: 166, w: 128, h: 88 }] },
    { par: 3, tee: { x: 84, y: 368 }, cup: { x: 472, y: 56 }, walls: [{ x: 112, y: 140, w: 260, h: WALL_T }, { x: 252, y: 252, w: 250, h: WALL_T }] },
    { par: 4, tee: { x: 280, y: 382 }, cup: { x: 280, y: 46 }, walls: [{ x: 64, y: 204, w: 190, h: WALL_T }, { x: 306, y: 204, w: 190, h: WALL_T }, { x: 200, y: 98, w: 160, h: WALL_T }] },
    { par: 4, tee: { x: 72, y: 378 }, cup: { x: 486, y: 48 }, walls: [{ x: 156, y: 146, w: WALL_T, h: 146 }, { x: 286, y: 168, w: WALL_T, h: 128 }, { x: 404, y: 196, w: WALL_T, h: 134 }] },
    { par: 4, tee: { x: 472, y: 374 }, cup: { x: 72, y: 50 }, walls: [{ x: 276, y: 136, w: WALL_T, h: 156 }, { x: 140, y: 236, w: 110, h: 54 }] },
    { par: 4, tee: { x: 280, y: 378 }, cup: { x: 280, y: 46 }, walls: [{ x: 160, y: 132, w: 74, h: 30 }, { x: 326, y: 132, w: 74, h: 30 }, { x: 160, y: 256, w: 74, h: 30 }, { x: 326, y: 256, w: 74, h: 30 }, { x: 266, y: 194, w: 28, h: 28 }] }
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function vecFromAim(aim) { return { x: Math.sin(aim), y: -Math.cos(aim) }; }
  function loadHole(s, n) { s.hole = n; const d = HOLES[n - 1]; s.def = d; s.ball = { x: d.tee.x, y: d.tee.y, vx: 0, vy: 0, moving: false, holed: false }; s.strokes = 0; s.aim = Math.atan2(d.cup.x - d.tee.x, -(d.cup.y - d.tee.y)); s.charging = false; s.power = 0; s.chargeDir = 1; s.holeDelay = 0; s.pickedUp = false; s.cupWobble = 0; }
  function create() {
    return { phase: 'ready', log: [], hole: 1, def: HOLES[0], balls: HOLES.map(h => ({ par: h.par, tee: Object.assign({}, h.tee), cup: Object.assign({}, h.cup), walls: h.walls.map(w => Object.assign({}, w)) })), ball: { x: HOLES[0].tee.x, y: HOLES[0].tee.y, vx: 0, vy: 0, moving: false, holed: false }, strokes: 0, totalStrokes: 0, totalPar: TOTAL_PAR, time: 0, aim: 0, input: { left: false, right: false }, charging: false, power: 0, chargeDir: 1, holeDelay: 0, pickedUp: false, cupWobble: 0, won: false, reason: null, pendingEvents: [] };
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.totalStrokes = 0; s.totalPar = TOTAL_PAR; s.time = 0; s.won = false; s.reason = null; s.pendingEvents = []; loadHole(s, 1); addLog(s, 'golf.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setAim(s, input) {
    if (s.phase !== 'playing') return false; const v = { left: false, right: false };
    if (typeof input === 'string') { if (input === 'left') v.left = true; else if (input === 'right') v.right = true; } else if (input && typeof input === 'object') { v.left = !!input.left; v.right = !!input.right; }
    s.input = v; return true;
  }
  function canShoot(s) { return s.phase === 'playing' && s.holeDelay <= 0 && !s.ball.moving && !s.ball.holed; }
  function setCharge(s, on) {
    if (s.phase !== 'playing' || s.holeDelay > 0 || s.ball.moving || s.ball.holed) return false;
    if (on) { if (!s.charging) { s.charging = true; s.power = 0; s.chargeDir = 1; } return true; }
    if (!s.charging) return false; s.charging = false; const p = Math.max(MIN_POWER, s.power); const dir = vecFromAim(s.aim); s.ball.vx = dir.x * MAX_SPEED * p; s.ball.vy = dir.y * MAX_SPEED * p; s.ball.moving = true; s.strokes += 1; s.power = 0; s.chargeDir = 1; addEvent(s, { type: 'putt', stroke: s.strokes, power: p, aim: s.aim, x: s.ball.x, y: s.ball.y }); return true;
  }
  function finishHole(s, ev, pickedUp) {
    s.totalStrokes += s.strokes; s.ball.vx = 0; s.ball.vy = 0; s.ball.moving = false; s.charging = false; s.power = 0; s.holeDelay = HOLE_DELAY; s.pickedUp = !!pickedUp; const def = s.def;
    if (pickedUp) { addLog(s, 'golf.picked', { hole: s.hole, strokes: s.strokes }, 'bad'); ev.push({ type: 'holeEnd', hole: s.hole, strokes: s.strokes, par: def.par, pickedUp: true }); }
    else { addLog(s, 'golf.hole', { hole: s.hole, par: def.par, strokes: s.strokes }, s.strokes <= def.par ? 'good' : 'narration'); ev.push({ type: 'holeEnd', hole: s.hole, strokes: s.strokes, par: def.par, pickedUp: false }); }
  }
  function substep(s, dt, ev) {
    s.time += dt;
    if (s.holeDelay > 0) { s.holeDelay = Math.max(0, s.holeDelay - dt); if (s.holeDelay <= 0) { if (s.hole < HOLES.length) { loadHole(s, s.hole + 1); addEvent(s, { type: 'holeStart', hole: s.hole, par: s.def.par }); } else { s.phase = 'won'; s.won = true; s.reason = 'complete'; addLog(s, 'golf.roundEnd', { strokes: s.totalStrokes, par: s.totalPar }, 'good'); ev.push({ type: 'roundEnd', strokes: s.totalStrokes, par: s.totalPar }); ev.push({ type: 'matchEnd', won: true, reason: 'complete', strokes: s.totalStrokes, par: s.totalPar }); } } return; }
    if (s.charging) { s.power += s.chargeDir * CHARGE_SPEED * dt; if (s.power >= 1) { s.power = 1; s.chargeDir = -1; } else if (s.power <= 0) { s.power = 0; s.chargeDir = 1; } }
    if (!s.ball.moving) { if (!s.charging && canShoot(s)) { const dir = (s.input.right ? 1 : 0) - (s.input.left ? 1 : 0); if (dir) s.aim += dir * AIM_SPEED * dt; } }
    else {
      const b = s.ball; const sp = Math.hypot(b.vx, b.vy); const decel = FRICTION * dt; if (sp <= decel + STOP_SPEED * 0.001) { if (sp <= decel) { b.vx = 0; b.vy = 0; } else { b.vx -= b.vx / sp * decel; b.vy -= b.vy / sp * decel; } } else { b.vx -= b.vx / sp * decel; b.vy -= b.vy / sp * decel; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      // outer walls
      if (b.x < BALL_R) { b.x = BALL_R; b.vx = Math.abs(b.vx) * WALL_BOUNCE; } else if (b.x > FW - BALL_R) { b.x = FW - BALL_R; b.vx = -Math.abs(b.vx) * WALL_BOUNCE; }
      if (b.y < BALL_R) { b.y = BALL_R; b.vy = Math.abs(b.vy) * WALL_BOUNCE; } else if (b.y > FH - BALL_R) { b.y = FH - BALL_R; b.vy = -Math.abs(b.vy) * WALL_BOUNCE; }
      // obstacle walls
      for (const w of s.def.walls) { const cx = clamp(b.x, w.x, w.x + w.w), cy = clamp(b.y, w.y, w.y + w.h); let dx = b.x - cx, dy = b.y - cy; let d = Math.hypot(dx, dy); if (d >= BALL_R) continue; let nx, ny; if (d < 1e-4) { const left = b.x - w.x, right = w.x + w.w - b.x, top = b.y - w.y, bot = w.y + w.h - b.y, m = Math.min(left, right, top, bot); if (m === left) { nx = -1; ny = 0; b.x = w.x - BALL_R; } else if (m === right) { nx = 1; ny = 0; b.x = w.x + w.w + BALL_R; } else if (m === top) { nx = 0; ny = -1; b.y = w.y - BALL_R; } else { nx = 0; ny = 1; b.y = w.y + w.h + BALL_R; } } else { nx = dx / d; ny = dy / d; b.x = cx + nx * BALL_R; b.y = cy + ny * BALL_R; }
        const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= (1 + WALL_BOUNCE) * vn * nx; b.vy -= (1 + WALL_BOUNCE) * vn * ny; } ev.push({ type: 'bounce', x: b.x, y: b.y }); }
      // cup capture
      const cup = s.def.cup, cd = Math.hypot(b.x - cup.x, b.y - cup.y), speed = Math.hypot(b.vx, b.vy);
      if (cd < CUP_R - 1 && speed < CUP_SPEED) { b.holed = true; b.x = cup.x; b.y = cup.y; ev.push({ type: 'holed', hole: s.hole, strokes: s.strokes, par: s.def.par, x: cup.x, y: cup.y }); finishHole(s, ev, false); return; }
      if (speed <= STOP_SPEED) { b.vx = 0; b.vy = 0; b.moving = false; if (s.strokes >= MAX_STROKES) { finishHole(s, ev, true); } else { ev.push({ type: 'stop', strokes: s.strokes, x: b.x, y: b.y }); } }
    }
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05); if (s.holeDelay > 0) { substep(s, step, ev); return ev; } const n = Math.max(1, Math.ceil(step / 0.008)); for (let i = 0; i < n && s.phase === 'playing'; i += 1) substep(s, step / n, ev); return ev;
  }
  function counts(s) {
    return { phase: s.phase, hole: s.hole, totalHoles: HOLES.length, par: s.def ? s.def.par : 2, totalPar: s.totalPar, strokes: s.strokes, totalStrokes: s.totalStrokes, combinedStrokes: s.totalStrokes + (s.ball && !s.ball.holed ? s.strokes : 0), tee: s.def ? Object.assign({}, s.def.tee) : null, cup: s.def ? Object.assign({}, s.def.cup) : null, walls: s.def ? s.def.walls.map(w => Object.assign({}, w)) : [], ball: Object.assign({}, s.ball), aim: s.aim, aimVec: vecFromAim(s.aim), input: Object.assign({}, s.input), charging: s.charging, power: s.power, holeDelay: s.holeDelay, pickedUp: s.pickedUp, maxStrokes: MAX_STROKES, won: s.won, reason: s.reason, time: s.time, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.MiniGolfCore = { W, H, HH, OX, OY, FW, FH, BALL_R, CUP_R, WALL_T, FRICTION, MAX_SPEED, MIN_POWER, WALL_BOUNCE, STOP_SPEED, CUP_SPEED, AIM_SPEED, CHARGE_SPEED, MAX_STROKES, HOLE_DELAY, TOTAL_PAR, HOLES, create, start, update, setAim, setCharge, counts };
})();
