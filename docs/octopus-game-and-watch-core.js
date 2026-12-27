(function () {
  const W = 720, H = 640, HH = 58, MIN_X = 70, MAX_X = 650, MIN_Y = 142, MAX_Y = 562, SURFACE_Y = 160, DIVER_R = 13, DIVER_SPEED = 215, CHEST = { x: 360, y: 538 }, CHEST_R = 46, CAPACITY = 3, PICK_COOLDOWN = 0.55, PEARL_POINTS = 100, START_LIVES = 3, INVULN = 1.6, TENT_Y = [214, 332, 456], TENT_LEN = 250, TENT_HALF = 14, TENT_AMP = 190, BASE_SPEED = 1.15, MAX_LOG = 24;
  const START = { x: 120, y: 160 };
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function create() {
    return { phase: 'ready', log: [], score: 0, lives: START_LIVES, carried: 0, banked: 0, time: 0, diver: { x: START.x, y: START.y, invuln: 0 }, input: { left: false, right: false, up: false, down: false }, pickCooldown: 0, tentPhase: 0, reason: null, pendingEvents: [] };
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.score = 0; s.lives = START_LIVES; s.carried = 0; s.banked = 0; s.time = 0; s.diver = { x: START.x, y: START.y, invuln: 0.7 }; s.input = { left: false, right: false, up: false, down: false }; s.pickCooldown = 0; s.tentPhase = 0; s.reason = null; s.pendingEvents = [];
    addLog(s, 'octopus.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, input) {
    if (s.phase !== 'playing') return false; const v = { left: false, right: false, up: false, down: false };
    if (typeof input === 'string') { if (v[input] !== undefined) v[input] = true; } else if (input && typeof input === 'object') { for (const k of ['left', 'right', 'up', 'down']) v[k] = !!input[k]; }
    s.input = v; return true;
  }
  function tentacles(s) {
    const spd = Math.min(2.35, BASE_SPEED + s.banked * 0.035); const out = [];
    for (let i = 0; i < TENT_Y.length; i += 1) { const dir = i % 2 === 0 ? 1 : -1, ph = i * 2.1 + 0.4; const cx = 360 + dir * Math.sin(s.tentPhase * spd + ph) * TENT_AMP; out.push({ i, y: TENT_Y[i], cx: cx - dir * 40, half: TENT_LEN / 2, len: TENT_LEN, thick: TENT_HALF }); }
    return out;
  }
  function hit(s, ev, tent) {
    if (s.diver.invuln > 0 || s.phase !== 'playing') return; const dropped = s.carried; s.lives -= 1; s.carried = 0; s.diver.x = START.x; s.diver.y = START.y; s.diver.invuln = INVULN;
    addLog(s, 'octopus.hit', { lives: s.lives, dropped }, 'bad'); ev.push({ type: 'hit', lives: s.lives, dropped, x: s.diver.x, y: s.diver.y, tent: tent.i });
    if (s.lives <= 0) { s.lives = 0; s.phase = 'lost'; s.reason = 'tentacle'; s.input = { left: false, right: false, up: false, down: false }; addLog(s, 'octopus.runEnd', { score: s.score, banked: s.banked }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason: 'tentacle', score: s.score, banked: s.banked }); }
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05), n = Math.max(1, Math.ceil(step / 0.0167));
    for (let k = 0; k < n && s.phase === 'playing'; k += 1) {
      const h = step / n; s.time += h; s.tentPhase += h; if (s.pickCooldown > 0) s.pickCooldown = Math.max(0, s.pickCooldown - h); if (s.diver.invuln > 0) s.diver.invuln = Math.max(0, s.diver.invuln - h);
      const d = s.diver, inp = s.input; d.x = clamp(d.x + ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * DIVER_SPEED * h, MIN_X, MAX_X); d.y = clamp(d.y + ((inp.down ? 1 : 0) - (inp.up ? 1 : 0)) * DIVER_SPEED * h, MIN_Y, MAX_Y);
      // bank at surface
      if (d.y <= SURFACE_Y + 2 && s.carried > 0) { const count = s.carried, pts = count * PEARL_POINTS; s.score += pts; s.banked += count; s.carried = 0; addLog(s, 'octopus.bank', { count, points: pts }, 'good'); ev.push({ type: 'bank', count, points: pts, score: s.score, x: d.x, y: d.y }); }
      // collect at chest
      if (s.pickCooldown <= 0 && s.carried < CAPACITY && Math.hypot(d.x - CHEST.x, d.y - CHEST.y) <= CHEST_R + DIVER_R) { s.carried += 1; s.pickCooldown = PICK_COOLDOWN; addLog(s, 'octopus.pickup', { carried: s.carried, capacity: CAPACITY }, 'system'); ev.push({ type: 'pickup', carried: s.carried, capacity: CAPACITY, x: d.x, y: d.y }); }
      // tentacle collision
      if (d.invuln <= 0) { for (const tent of tentacles(s)) { if (Math.abs(d.x - tent.cx) <= tent.half + DIVER_R - 2 && Math.abs(d.y - tent.y) <= tent.thick + DIVER_R - 2) { hit(s, ev, tent); break; } } if (s.phase !== 'playing') break; }
    }
    return ev;
  }
  function counts(s) {
    return { phase: s.phase, score: s.score, lives: s.lives, carried: s.carried, capacity: CAPACITY, banked: s.banked, time: s.time, diver: Object.assign({}, s.diver), input: Object.assign({}, s.input), pickCooldown: s.pickCooldown, tentPhase: s.tentPhase, chest: { x: CHEST.x, y: CHEST.y, r: CHEST_R }, surfaceY: SURFACE_Y, tentacles: tentacles(s), reason: s.reason, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.OctopusCore = { W, H, HH, MIN_X, MAX_X, MIN_Y, MAX_Y, SURFACE_Y, DIVER_R, DIVER_SPEED, CHEST, CHEST_R, CAPACITY, PICK_COOLDOWN, PEARL_POINTS, START_LIVES, INVULN, TENT_Y, TENT_LEN, TENT_HALF, TENT_AMP, BASE_SPEED, START, tentacles, create, start, update, setMove, counts };
})();
