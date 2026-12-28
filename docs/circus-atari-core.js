(function () {
  const W = 720, H = 640, HH = 58, FIELD_LEFT = 34, FIELD_RIGHT = 686, SEESAW_Y = 492, R = 11, BALLOON_R = 20;
  const GRAVITY = 520, BOUNCE_SPEED = 560, BOUNCE_H = 360, MAX_VX = 440, SEESAW_SPEED = 430, SEESAW_START_W = 156, SEESAW_MIN_W = 84, SEESAW_CARRY = 0.22, CATCH_MARGIN = 0.45;
  const LAUNCH_DRIFT = 48, ROW_Y = [198, 266, 334, 402], ROW_COLORS = ['#fb7185', '#facc15', '#38bdf8', '#c084fc'];
  const COLS = 6, COL_STEP = 96, BALLOON_MIN_X = 46, BALLOON_MAX_X = 674, BASE_SPEED = 62, SPEED_STEP = 14, COMBO_CAP = 5, WAVE_DELAY = 1.15, RESPAWN_DELAY = 0.85, READY_DELAY = 0.55, START_LIVES = 3, MAX_LOG = 24;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function rowsForWave(wave) { return 2 + ((wave - 1) % 3); }
  function speedForWave(wave) { return BASE_SPEED + (wave - 1) * SPEED_STEP; }
  function widthForWave(wave) { return Math.max(SEESAW_MIN_W, SEESAW_START_W - (wave - 1) * 9); }
  function loadWave(s, wave) {
    s.wave = wave; s.rows = rowsForWave(wave); s.speed = speedForWave(wave); s.balloons = []; s.seq = (s.seq || 0);
    for (let r = 0; r < s.rows; r += 1) { for (let c = 0; c < COLS; c += 1) { s.seq += 1; const dir = (r + c) % 2 === 0 ? 1 : -1; s.balloons.push({ id: s.seq, row: r, col: c, x: 82 + c * COL_STEP + (r % 2 ? 48 : 0), y: ROW_Y[r], vx: dir * (s.speed + (r % 2 ? 10 : 0)), alive: true, radius: BALLOON_R, color: ROW_COLORS[r] }); } }
    s.seesaw.width = widthForWave(wave); s.seesaw.x = clamp(s.seesaw.x, s.seesaw.width / 2 + 24, W - s.seesaw.width / 2 - 24); s.seesaw.vx = 0;
    s.combo = 0; s.launches = 0; s.waveDelay = 0; s.respawnDelay = 0; s.readyTimer = READY_DELAY;
    s.clown = { x: s.seesaw.x, y: SEESAW_Y - R - 1, vx: 0, vy: 0, state: 'ready' };
  }
  function create() {
    const s = { phase: 'ready', log: [], wave: 1, rows: 2, speed: BASE_SPEED, balloons: [], seq: 0, score: 0, lives: START_LIVES, combo: 0, bestCombo: 0, bounces: 0, balloonsPopped: 0, time: 0, seesaw: { x: W / 2, width: SEESAW_START_W, vx: 0 }, input: 0, clown: { x: W / 2, y: SEESAW_Y - R - 1, vx: 0, vy: 0, state: 'ready' }, launches: 0, readyTimer: READY_DELAY, waveDelay: 0, respawnDelay: 0, reason: null, pendingEvents: [] };
    s.balloons = []; s.rows = rowsForWave(1); s.speed = speedForWave(1);
    for (let r = 0; r < s.rows; r += 1) { for (let c = 0; c < COLS; c += 1) { s.seq += 1; const dir = (r + c) % 2 === 0 ? 1 : -1; s.balloons.push({ id: s.seq, row: r, col: c, x: 82 + c * COL_STEP + (r % 2 ? 48 : 0), y: ROW_Y[r], vx: dir * (s.speed + (r % 2 ? 10 : 0)), alive: true, radius: BALLOON_R, color: ROW_COLORS[r] }); } }
    return s;
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.score = 0; s.lives = START_LIVES; s.combo = 0; s.bestCombo = 0; s.bounces = 0; s.balloonsPopped = 0; s.time = 0; s.reason = null; s.pendingEvents = []; s.input = 0; s.seesaw.x = W / 2; s.seesaw.vx = 0;
    loadWave(s, 1); addLog(s, 'circusatari.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    if (s.phase !== 'playing') return false; const n = typeof dir === 'number' ? (dir < 0 ? -1 : dir > 0 ? 1 : 0) : (dir === 'left' || dir === 'a' ? -1 : dir === 'right' || dir === 'd' ? 1 : 0); s.input = n; return true;
  }
  function launchClown(s, ev) {
    const c = s.clown, drift = (s.launches % 2 === 0 ? 1 : -1) * LAUNCH_DRIFT; s.launches += 1; c.state = 'flying'; c.vx = drift + s.seesaw.vx * SEESAW_CARRY; c.vy = -BOUNCE_SPEED; c.x = s.seesaw.x; c.y = SEESAW_Y - R - 1; if (ev) ev.push({ type: 'launch', x: c.x, y: c.y, vx: c.vx, vy: c.vy, drift });
  }
  function loseLife(s, ev) {
    s.lives -= 1; s.combo = 0; addLog(s, 'circusatari.miss', { lives: s.lives }, 'bad'); ev.push({ type: 'miss', lives: s.lives, x: clamp(s.clown.x, 20, W - 20) });
    if (s.lives <= 0) { s.lives = 0; s.phase = 'lost'; s.reason = 'lives'; s.clown.state = 'gone'; addLog(s, 'circusatari.gameOver', { score: s.score, wave: s.wave }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason: 'lives', score: s.score, wave: s.wave, balloons: s.balloonsPopped }); return; }
    s.clown.state = 'waiting'; s.clown.vx = 0; s.clown.vy = 0; s.respawnDelay = RESPAWN_DELAY;
  }
  function popBalloon(s, b, ev) {
    b.alive = false; s.balloonsPopped += 1; s.combo += 1; if (s.combo > s.bestCombo) s.bestCombo = s.combo; const mult = Math.min(s.combo, COMBO_CAP); const points = 100 * mult; s.score += points; addEvent(s, { type: 'pop', id: b.id, x: b.x, y: b.y, row: b.row, color: b.color, combo: s.combo, multiplier: mult, points, balloonsLeft: s.balloons.filter(x => x.alive).length, source: 'physics' });
  }
  function clearWave(s, ev) {
    const bonus = 500 * s.wave; s.score += bonus; s.combo = 0; s.waveDelay = WAVE_DELAY; s.clown.state = 'waiting'; s.clown.vx = 0; s.clown.vy = 0; addLog(s, 'circusatari.waveClear', { wave: s.wave, bonus }, 'good'); ev.push({ type: 'waveClear', wave: s.wave, bonus, score: s.score });
  }
  function substep(s, dt, ev) {
    s.time += dt;
    if (s.waveDelay > 0) { s.waveDelay = Math.max(0, s.waveDelay - dt); if (s.waveDelay <= 0) { const next = s.wave + 1; loadWave(s, next); addLog(s, 'circusatari.waveStart', { wave: next, rows: s.rows, speed: s.speed }, 'system'); ev.push({ type: 'waveStart', wave: next, rows: s.rows, speed: s.speed, width: s.seesaw.width }); } return; }
    if (s.respawnDelay > 0) { s.respawnDelay = Math.max(0, s.respawnDelay - dt); if (s.respawnDelay <= 0) { s.clown.x = s.seesaw.x; s.clown.y = SEESAW_Y - R - 1; s.clown.vx = 0; s.clown.vy = 0; s.clown.state = 'ready'; s.readyTimer = READY_DELAY; ev.push({ type: 'respawn', x: s.clown.x, y: s.clown.y }); } return; }
    if (s.seesaw.width > 0) { const before = s.seesaw.x; const minX = s.seesaw.width / 2 + 24, maxX = W - s.seesaw.width / 2 - 24; s.seesaw.x = clamp(s.seesaw.x + (s.input || 0) * SEESAW_SPEED * dt, minX, maxX); s.seesaw.vx = (s.seesaw.x - before) / dt; }
    if (s.clown.state === 'ready') { s.clown.x = s.seesaw.x; s.clown.y = SEESAW_Y - R - 1; s.readyTimer = Math.max(0, s.readyTimer - dt); if (s.readyTimer <= 0) launchClown(s, ev); return; }
    if (s.clown.state !== 'flying') return;
    for (const b of s.balloons) { if (!b.alive) continue; b.x += b.vx * dt; if (b.x < BALLOON_MIN_X) { b.x = BALLOON_MIN_X; b.vx = Math.abs(b.vx); } else if (b.x > BALLOON_MAX_X) { b.x = BALLOON_MAX_X; b.vx = -Math.abs(b.vx); } }
    const c = s.clown; c.vy += GRAVITY * dt; c.x += c.vx * dt; c.y += c.vy * dt;
    if (c.x < FIELD_LEFT + R) { c.x = FIELD_LEFT + R; c.vx = Math.abs(c.vx); } else if (c.x > FIELD_RIGHT - R) { c.x = FIELD_RIGHT - R; c.vx = -Math.abs(c.vx); }
    if (c.y < HH + 12 + R && c.vy < 0) { c.y = HH + 12 + R; c.vy = Math.abs(c.vy) * 0.55; }
    for (const b of s.balloons) { if (!b.alive) continue; const dx = c.x - b.x, dy = c.y - b.y, d = Math.hypot(dx, dy); if (d <= R + BALLOON_R) { popBalloon(s, b, ev); if (!s.balloons.some(x => x.alive)) { clearWave(s, ev); return; } } }
    if (c.vy > 0) {
      const half = s.seesaw.width / 2, reach = half + R * CATCH_MARGIN, sx = s.seesaw.x;
      if (c.y + R >= SEESAW_Y && c.y - R <= SEESAW_Y + 16 && Math.abs(c.x - sx) <= reach) {
        const offset = clamp((c.x - sx) / reach, -1, 1); c.y = SEESAW_Y - R - 1; c.vy = -BOUNCE_SPEED; c.vx = clamp(offset * BOUNCE_H + s.seesaw.vx * SEESAW_CARRY, -MAX_VX, MAX_VX); s.bounces += 1; s.combo = 0; ev.push({ type: 'bounce', x: c.x, y: SEESAW_Y, offset, vx: c.vx, vy: c.vy });
      } else if (c.y - R > SEESAW_Y + 46) { loseLife(s, ev); }
    }
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05), n = Math.max(1, Math.ceil(step / 0.006)); for (let i = 0; i < n && s.phase === 'playing'; i += 1) substep(s, step / n, ev); if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; } return ev;
  }
  function counts(s) {
    const alive = s.balloons.filter(b => b.alive);
    return { phase: s.phase, wave: s.wave, rows: s.rows, speed: s.speed, balloonsTotal: s.balloons.length, balloonsLeft: alive.length, balloons: s.balloons.map(b => Object.assign({}, b)), score: s.score, lives: s.lives, combo: s.combo, bestCombo: s.bestCombo, comboMultiplier: Math.min(Math.max(s.combo, 1), COMBO_CAP), bounces: s.bounces, balloonsPopped: s.balloonsPopped, time: s.time, seesaw: { x: s.seesaw.x, width: s.seesaw.width, vx: s.seesaw.vx, y: SEESAW_Y, half: s.seesaw.width / 2, reach: s.seesaw.width / 2 + R * CATCH_MARGIN }, clown: Object.assign({}, s.clown, { radius: R }), input: s.input, launches: s.launches, readyTimer: s.readyTimer, waveDelay: s.waveDelay, respawnDelay: s.respawnDelay, reason: s.reason, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.CircusAtariCore = { W, H, HH, FIELD_LEFT, FIELD_RIGHT, SEESAW_Y, R, BALLOON_R, GRAVITY, BOUNCE_SPEED, BOUNCE_H, MAX_VX, SEESAW_SPEED, SEESAW_START_W, SEESAW_MIN_W, SEESAW_CARRY, CATCH_MARGIN, LAUNCH_DRIFT, ROW_Y, ROW_COLORS, COLS, BASE_SPEED, SPEED_STEP, COMBO_CAP, WAVE_DELAY, RESPAWN_DELAY, READY_DELAY, START_LIVES, create, start, update, setMove, counts };
})();
