(function () {
  const W = 720, H = 640, HH = 58, CX = 360, CY = 332, ARENA_R = 236, PARTICLE_R = 8, CURSOR_R = 20, CURSOR_SPEED = 330, ROD_ORBIT = 176, ROD_R = 14, RODS = 5, MAX_WAVE = 3;
  const START_LIVES = 3, TIME_LIMIT = 60, FIELD_ACCEL = 780, MAX_SPEED = 500, DRAG = 0.045, WALL_BOUNCE = 0.86, CORE_BASE_R = 44, CORE_STEP = 12, ROD_POINTS = 250, WAVE_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300, INVULN = 0.9, MAX_LOG = 24;
  const CURSOR_START = { x: CX, y: CY + 118 }, PARTICLE_START = { x: CX, y: CY + 184, vx: -122, vy: -126 };
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function makeRods(s, wave) { s.rods = []; for (let i = 0; i < RODS; i += 1) s.rods.push({ id: i + 1, active: true, flash: 0 }); void wave; }
  function rodPos(s, i, wave) { const a = s.rodAngle + 0.943 + (i / RODS) * Math.PI * 2 + ((wave || s.wave) - 1) * 0.15; return { x: CX + Math.cos(a) * ROD_ORBIT, y: CY + Math.sin(a) * ROD_ORBIT, angle: a }; }
  function resetParticle(s, invuln) { s.particle = { x: PARTICLE_START.x, y: PARTICLE_START.y, vx: PARTICLE_START.vx, vy: PARTICLE_START.vy, invuln: invuln || 0 }; s.cursor = { x: CURSOR_START.x, y: CURSOR_START.y }; }
  function create() {
    const s = { phase: 'ready', log: [], score: 0, lives: START_LIVES, wave: 1, maxWave: MAX_WAVE, timeLeft: TIME_LIMIT, time: 0, won: false, reason: null, cursor: { x: CURSOR_START.x, y: CURSOR_START.y }, polarity: 'attract', input: { left: false, right: false, up: false, down: false }, coreR: CORE_BASE_R, rodAngle: 0, rodSpeed: 0.34, rods: [], particle: { x: PARTICLE_START.x, y: PARTICLE_START.y, vx: PARTICLE_START.vx, vy: PARTICLE_START.vy, invuln: 0 }, pendingEvents: [] };
    makeRods(s, 1); return s;
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.score = 0; s.lives = START_LIVES; s.wave = 1; s.timeLeft = TIME_LIMIT; s.time = 0; s.won = false; s.reason = null; s.polarity = 'attract'; s.input = { left: false, right: false, up: false, down: false }; s.coreR = CORE_BASE_R; s.rodAngle = 0; s.rodSpeed = 0.34; makeRods(s, 1); resetParticle(s, 0.8);
    addLog(s, 'reactor.intro', {}, 'system'); addLog(s, 'reactor.waveStart', { wave: 1, rods: RODS }, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, input) {
    if (s.phase !== 'playing') return false; const v = { left: false, right: false, up: false, down: false };
    if (typeof input === 'string') { if (v[input] !== undefined) v[input] = true; } else if (input && typeof input === 'object') { for (const k of ['left', 'right', 'up', 'down']) v[k] = !!input[k]; }
    s.input = v; return true;
  }
  function togglePolarity(s) { if (s.phase !== 'playing') return null; s.polarity = s.polarity === 'attract' ? 'repel' : 'attract'; return s.polarity; }
  function hitCore(s, ev) {
    if (s.particle.invuln > 0 || s.phase !== 'playing') return; s.lives -= 1; addLog(s, 'reactor.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', lives: s.lives, x: s.particle.x, y: s.particle.y });
    if (s.lives <= 0) { s.lives = 0; s.phase = 'lost'; s.won = false; s.reason = 'core'; s.input = { left: false, right: false, up: false, down: false }; addLog(s, 'reactor.runEnd', { score: s.score, wave: s.wave }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason: 'core', score: s.score }); return; }
    resetParticle(s, INVULN); ev.push({ type: 'respawn', x: s.particle.x, y: s.particle.y, lives: s.lives, invuln: INVULN });
  }
  function finishWave(s, ev) {
    const cleared = s.wave, bonus = WAVE_BONUS; s.score += bonus; addLog(s, 'reactor.waveClear', { wave: cleared, bonus }, 'good'); ev.push({ type: 'waveClear', wave: cleared, bonus, next: cleared < MAX_WAVE ? cleared + 1 : null });
    if (cleared < MAX_WAVE) { s.wave = cleared + 1; s.coreR = CORE_BASE_R + (s.wave - 1) * CORE_STEP; s.rodSpeed = 0.34 + (s.wave - 1) * 0.18; makeRods(s, s.wave); resetParticle(s, 0.75); s.rodAngle = 0; addLog(s, 'reactor.waveStart', { wave: s.wave, rods: RODS }, 'system'); ev.push({ type: 'waveStart', wave: s.wave, rods: RODS, coreR: s.coreR }); }
    else { const winBonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += winBonus; s.phase = 'won'; s.won = true; s.reason = 'clear'; s.input = { left: false, right: false, up: false, down: false }; addLog(s, 'reactor.matchWon', { score: s.score, bonus: winBonus }, 'good'); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus }); }
  }
  function substep(s, dt, ev) {
    s.time += dt; s.timeLeft = Math.max(0, s.timeLeft - dt); s.rodAngle += s.rodSpeed * dt;
    const c = s.cursor, inp = s.input; c.x += ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * CURSOR_SPEED * dt; c.y += ((inp.down ? 1 : 0) - (inp.up ? 1 : 0)) * CURSOR_SPEED * dt;
    const cox = c.x - CX, coy = c.y - CY, cod = Math.hypot(cox, coy), maxC = ARENA_R - CURSOR_R - 6; if (cod > maxC) { c.x = CX + cox / cod * maxC; c.y = CY + coy / cod * maxC; }
    const p = s.particle; if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    for (const r of s.rods) if (r.flash > 0) r.flash = Math.max(0, r.flash - dt);
    let dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1; const sign = s.polarity === 'attract' ? 1 : -1; const gain = FIELD_ACCEL * (0.5 + 0.5 * Math.min(1, d / 110)); p.vx += sign * (dx / d) * gain * dt; p.vy += sign * (dy / d) * gain * dt;
    const drag = Math.max(0, 1 - DRAG * dt); p.vx *= drag; p.vy *= drag; const sp = Math.hypot(p.vx, p.vy); if (sp > MAX_SPEED) { p.vx = p.vx / sp * MAX_SPEED; p.vy = p.vy / sp * MAX_SPEED; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    const ox = p.x - CX, oy = p.y - CY, od = Math.hypot(ox, oy), maxD = ARENA_R - PARTICLE_R; if (od > maxD) { const nx = ox / od, ny = oy / od; p.x = CX + nx * maxD; p.y = CY + ny * maxD; const vn = p.vx * nx + p.vy * ny; if (vn > 0) { p.vx -= (1 + WALL_BOUNCE) * vn * nx; p.vy -= (1 + WALL_BOUNCE) * vn * ny; } }
    for (let i = 0; i < s.rods.length; i += 1) { const r = s.rods[i]; if (!r.active) continue; const rp = rodPos(s, i, s.wave); if (Math.hypot(p.x - rp.x, p.y - rp.y) <= PARTICLE_R + ROD_R) { r.active = false; r.flash = 0.25; s.score += ROD_POINTS; const left = s.rods.filter(x => x.active).length; addLog(s, 'reactor.rod', { points: ROD_POINTS, left }, 'good'); ev.push({ type: 'rod', id: r.id, points: ROD_POINTS, left, x: rp.x, y: rp.y }); } }
    if (s.rods.every(r => !r.active)) { finishWave(s, ev); return; }
    if (Math.hypot(p.x - CX, p.y - CY) < s.coreR + PARTICLE_R - 2) { hitCore(s, ev); if (s.phase !== 'playing') return; }
    if (s.timeLeft <= 0) { s.timeLeft = 0; s.phase = 'lost'; s.won = false; s.reason = 'time'; s.input = { left: false, right: false, up: false, down: false }; addLog(s, 'reactor.runEnd', { score: s.score, wave: s.wave }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason: 'time', score: s.score }); }
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05), n = Math.max(1, Math.ceil(step / 0.0167)); for (let i = 0; i < n && s.phase === 'playing'; i += 1) { substep(s, step / n, ev); if (s.phase !== 'playing') break; } return ev;
  }
  function counts(s) {
    return { phase: s.phase, score: s.score, lives: s.lives, wave: s.wave, maxWave: MAX_WAVE, timeLeft: s.timeLeft, time: s.time, won: s.won, reason: s.reason, cursor: Object.assign({}, s.cursor), polarity: s.polarity, input: Object.assign({}, s.input), coreR: s.coreR, rodAngle: s.rodAngle, rodSpeed: s.rodSpeed, rods: s.rods.map((r, i) => { const rp = rodPos(s, i, s.wave); return { id: r.id, active: r.active, flash: r.flash, x: rp.x, y: rp.y, angle: rp.angle }; }), rodsLeft: s.rods.filter(r => r.active).length, particle: Object.assign({}, s.particle), log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.ReactorCore = { W, H, HH, CX, CY, ARENA_R, PARTICLE_R, CURSOR_R, CURSOR_SPEED, ROD_ORBIT, ROD_R, RODS, MAX_WAVE, START_LIVES, TIME_LIMIT, FIELD_ACCEL, MAX_SPEED, DRAG, WALL_BOUNCE, CORE_BASE_R, CORE_STEP, ROD_POINTS, WAVE_BONUS, WIN_BONUS, LIFE_BONUS, INVULN, CURSOR_START, PARTICLE_START, create, start, update, setMove, togglePolarity, counts };
})();
