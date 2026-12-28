(function () {
  const Core = window.IceHockeyCore; if (!Core) return;
  const canvas = document.getElementById('icehockey-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('icehockey-journey'), journeyTitle = $('icehockey-journey-title'), journeyText = $('icehockey-journey-text'), journeyNext = $('icehockey-journey-next');
  const logEl = $('icehockey-log'), statusDot = $('icehockey-status-dot'), statusText = $('icehockey-status-text');
  const scoreEl = $('icehockey-score'), youEl = $('icehockey-you'), rivalEl = $('icehockey-rival'), timeEl = $('icehockey-time');
  const puckEl = $('icehockey-puck-status'), aimEl = $('icehockey-aim-status'), shotEl = $('icehockey-shot-status'), bestEl = $('icehockey-best');
  const btnUp = $('icehockey-btn-up'), btnLeft = $('icehockey-btn-left'), btnDown = $('icehockey-btn-down'), btnRight = $('icehockey-btn-right'), shootBtn = $('icehockey-shoot'), newButton = $('icehockey-new');
  const W = Core.W, H = Core.H, HH = Core.HH, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-ice-hockey-best', VO = Core.VIEW_OFFSET_Y;
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, camX: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.22)', shakeUntil: 0, logSig: null, goalFlashUntil: 0, pointerWorld: null };
  const keysDown = new Set(), ptrUp = new Set(), ptrDown = new Set(), ptrLeft = new Set(), ptrRight = new Set(), ptrShoot = new Set(); let keyShoot = false;
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest(value) { if (value > 0 && (state.best === null || value > state.best)) { state.best = value; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function active(token) { if (token === 'up') return keysDown.has('ArrowUp') || keysDown.has('w') || ptrUp.size > 0; if (token === 'down') return keysDown.has('ArrowDown') || keysDown.has('s') || ptrDown.size > 0; if (token === 'left') return keysDown.has('ArrowLeft') || keysDown.has('a') || ptrLeft.size > 0; if (token === 'right') return keysDown.has('ArrowRight') || keysDown.has('d') || ptrRight.size > 0; return false; }
  function cameraTarget(s) { return clamp(s.puck.x - W * 0.45, 0, Core.WORLD_W - W); }
  function cameraStep(dt) { const target = cameraTarget(state.game); state.camX += (target - state.camX) * Math.min(1, dt * 7); if (Math.abs(target - state.camX) < 0.4) state.camX = target; }

  function drawArenaBg(now) { const bg = ctx.createLinearGradient(0, HH, 0, H); bg.addColorStop(0, '#0b1c31'); bg.addColorStop(0.5, '#122c4a'); bg.addColorStop(1, '#0a182b'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(148, 197, 255, 0.07)'; for (let i = 0; i < 60; i += 1) { const x = (i * 173 + 37 - state.camX * 0.4) % (W + 40), y = HH + 8 + ((i * 67) % 24); ctx.beginPath(); ctx.arc(x < -20 ? x + W + 40 : x, y, 1.6 + (i % 2), 0, TAU); ctx.fill(); } const b = ctx.createLinearGradient(0, H - 44, 0, H); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(1, 'rgba(0,0,0,0.45)'); ctx.fillStyle = b; ctx.fillRect(0, H - 44, W, 44); }
  function drawRink(now, c) {
    const R = c.world.rink, cx = c.world.centerX, cy = c.world.centerY, iceW = R.right - R.left, iceH = R.bottom - R.top;
    // ice shadow + surface
    ctx.save(); ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8; rr(R.left, R.top, iceW, iceH, 30); const ig = ctx.createLinearGradient(0, R.top, 0, R.bottom); ig.addColorStop(0, '#dcefff'); ig.addColorStop(0.35, '#f8fcff'); ig.addColorStop(0.7, '#ffffff'); ig.addColorStop(1, '#d5ebfc'); ctx.fillStyle = ig; ctx.fill(); ctx.restore();
    ctx.save(); rr(R.left, R.top, iceW, iceH, 30); ctx.clip();
    // skate scratches
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.10)'; ctx.lineWidth = 2; for (let i = 0; i < 24; i += 1) { const sx = R.left + 40 + ((i * 137 + 53) % (iceW - 80)), sy = R.top + 30 + ((i * 89 + 17) % (iceH - 60)), sw = 26 + (i % 4) * 12; ctx.beginPath(); ctx.arc(sx, sy, sw, 0.2 + i * 0.39, 1.15 + i * 0.39); ctx.stroke(); }
    // blue lines
    ctx.fillStyle = 'rgba(37, 99, 235, 0.62)'; ctx.fillRect(cx - 302, R.top, 12, iceH); ctx.fillRect(cx + 290, R.top, 12, iceH);
    // center red line and circle
    ctx.fillStyle = 'rgba(220, 38, 38, 0.8)'; ctx.fillRect(cx - 4, R.top, 8, iceH); ctx.strokeStyle = 'rgba(220, 38, 38, 0.72)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 80, 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(37, 99, 235, 0.8)'; ctx.beginPath(); ctx.arc(cx, cy, 7, 0, TAU); ctx.fill();
    // faceoff circles
    for (const fx of [cx - 370, cx + 370]) for (const fy of [cy - 122, cy + 122]) { ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(fx, fy, 52, 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(220, 38, 38, 0.65)'; ctx.beginPath(); ctx.arc(fx, fy, 5, 0, TAU); ctx.fill(); }
    // goal creases
    for (const side of [0, 1]) { const gx = side === 0 ? c.world.goalLeftX : c.world.goalRightX, a0 = side === 0 ? -Math.PI / 2 : Math.PI / 2, a1 = side === 0 ? Math.PI / 2 : Math.PI * 1.5; ctx.beginPath(); ctx.moveTo(gx, cy); ctx.arc(gx, side === 0 ? cy : cy, 66, a0, a1, side === 1); ctx.closePath(); ctx.fillStyle = 'rgba(56, 189, 248, 0.23)'; ctx.fill(); ctx.strokeStyle = 'rgba(220, 38, 38, 0.7)'; ctx.lineWidth = 3; ctx.stroke(); }
    // subtle blue tint at both ends
    const lt = ctx.createLinearGradient(R.left, 0, R.left + 110, 0); lt.addColorStop(0, 'rgba(125, 211, 252, 0.2)'); lt.addColorStop(1, 'rgba(125, 211, 252, 0)'); ctx.fillStyle = lt; ctx.fillRect(R.left, R.top, 110, iceH); ctx.save(); ctx.translate(R.right, 0); ctx.scale(-1, 1); ctx.fillStyle = lt; ctx.fillRect(0, R.top, 110, iceH); ctx.restore();
    ctx.restore();
    // boards
    rr(R.left, R.top, iceW, iceH, 30); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 13; ctx.stroke(); rr(R.left, R.top, iceW, iceH, 30); ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 7; ctx.stroke(); rr(R.left + 3, R.top + 3, iceW - 6, iceH - 6, 27); ctx.strokeStyle = 'rgba(37, 99, 235, 0.75)'; ctx.lineWidth = 2; ctx.stroke();
    // nets behind goal lines (drawn over boards margin)
    drawNet(c.world.goalLeftX, cy, c.world.mouthTop, c.world.mouthBottom, -1, state.goalFlashUntil > now && state.lastGoalSide === 'left'); drawNet(c.world.goalRightX, cy, c.world.mouthTop, c.world.mouthBottom, 1, state.goalFlashUntil > now && state.lastGoalSide === 'right');
  }
  function drawNet(gx, cy, top, bottom, dir, glow) {
    ctx.save(); const depth = 24, x0 = dir < 0 ? gx - depth : gx + dir, w = depth; ctx.fillStyle = 'rgba(15, 23, 42, 0.35)'; ctx.fillRect(Math.min(gx, x0), top + 4, w + 4, bottom - top);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.28)'; ctx.fillRect(Math.min(gx, x0), top, w, bottom - top); ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)'; ctx.lineWidth = 1.2; for (let y = top + 8; y < bottom; y += 9) { ctx.beginPath(); ctx.moveTo(Math.min(gx, x0), y); ctx.lineTo(Math.max(gx, x0), y + 6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(Math.max(gx, x0), y); ctx.lineTo(Math.min(gx, x0), y + 6); ctx.stroke(); } for (let x = Math.min(gx, x0) + 5; x < Math.max(gx, x0); x += 7) { ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke(); }
    ctx.strokeStyle = glow ? '#fef08a' : '#dc2626'; ctx.lineWidth = glow ? 6 : 4.5; ctx.shadowColor = glow ? '#fde047' : '#ef4444'; ctx.shadowBlur = glow ? 16 : 4; ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx, bottom); ctx.stroke(); ctx.shadowBlur = 0; ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(x0, top); ctx.lineTo(x0, bottom); ctx.lineTo(gx, bottom); ctx.stroke(); ctx.restore();
  }
  function drawGoalie(g, c) {
    const leftSide = g.side === 'left', col = leftSide ? '#38bdf8' : '#fb7185', dark = leftSide ? '#075985' : '#7f1d1d', light = leftSide ? '#e0f2fe' : '#ffe4e6', faceDir = leftSide ? 1 : -1;
    ctx.save(); ctx.translate(g.x, g.y); ctx.fillStyle = 'rgba(15, 23, 42, 0.3)'; ctx.beginPath(); ctx.ellipse(3, 6, 20, 25, 0, 0, TAU); ctx.fill();
    // leg pads
    for (const px of [-12, 4]) { rr(px, -24, 9, 46, 4); ctx.fillStyle = '#f8fafc'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 1.4; for (let py = -16; py < 18; py += 8) { ctx.beginPath(); ctx.moveTo(px + 1.5, py); ctx.lineTo(px + 7.5, py); ctx.stroke(); } }
    // torso
    const g1 = ctx.createLinearGradient(-14, 0, 14, 0); g1.addColorStop(0, dark); g1.addColorStop(0.5, col); g1.addColorStop(1, dark); rr(-14, -17, 28, 28, 9); ctx.fillStyle = g1; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = light; ctx.fillRect(-2, -15, 4, 24);
    // glove + blocker
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(faceDir * 17, -2, 7, 0, TAU); ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.6; ctx.stroke(); rr(faceDir * 10 - 4, 4, 12, 9, 3); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.stroke();
    // mask
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(0, -15, 10, 0, TAU); ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-3.5, -17, 1.8, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(3.5, -17, 1.8, 0, TAU); ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-4, -12); ctx.lineTo(4, -12); ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, -24, 3.5, Math.PI, TAU); ctx.fill();
    // stick
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(faceDir * 16, -6); ctx.lineTo(faceDir * 24, 22); ctx.lineTo(faceDir * 32, 24); ctx.stroke(); ctx.restore();
  }
  function drawSkater(sk, isPlayer, now) {
    const col = isPlayer ? '#0ea5e9' : '#ef4444', dark = isPlayer ? '#075985' : '#991b1b', light = isPlayer ? '#e0f2fe' : '#fee2e2', stripe = isPlayer ? '#fef08a' : '#fecaca', ang = Math.atan2(sk.diry, sk.dirx);
    ctx.save(); ctx.translate(sk.x, sk.y); ctx.fillStyle = 'rgba(15, 23, 42, 0.32)'; ctx.beginPath(); ctx.ellipse(3, 5, 17, 13, 0, 0, TAU); ctx.fill(); ctx.save(); ctx.rotate(ang);
    // skates
    ctx.fillStyle = '#0f172a'; rr(-18, -10, 18, 6, 3); ctx.fill(); rr(-18, 4, 18, 6, 3); ctx.fill(); ctx.fillStyle = '#cbd5e1'; rr(-23, -9, 4, 4, 2); ctx.fill(); rr(-23, 5, 4, 4, 2); ctx.fill();
    // stick
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(4, 6); ctx.lineTo(25, 5); ctx.lineTo(34, 10); ctx.stroke(); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(25, 5); ctx.lineTo(34, 10); ctx.stroke();
    // body
    const g = ctx.createRadialGradient(-4, -5, 2, 0, 0, 16); g.addColorStop(0, light); g.addColorStop(0.35, col); g.addColorStop(0.85, dark); g.addColorStop(1, dark); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 15, 13, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = stripe; ctx.beginPath(); ctx.ellipse(-3, 0, 6.5, 3.2, 0, 0, TAU); ctx.fill(); if (isPlayer) { ctx.fillStyle = '#0f172a'; ctx.font = '900 8px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.save(); ctx.translate(-3, 0); ctx.rotate(-ang); ctx.fillText('9', 0, 0.5); ctx.restore(); }
    // shoulders/arms
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(2, -11, 5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(2, 11, 5, 0, TAU); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(2, -11, 3.2, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(2, 11, 3.2, 0, TAU); ctx.fill();
    // helmet
    ctx.fillStyle = isPlayer ? '#f8fafc' : '#1e293b'; ctx.beginPath(); ctx.arc(2, 0, 8, 0, TAU); ctx.fill(); ctx.strokeStyle = isPlayer ? '#0369a1' : '#7f1d1d'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = isPlayer ? '#0ea5e9' : '#ef4444'; ctx.beginPath(); ctx.arc(2, 0, 3.2, 0, TAU); ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(6, 0, 6, -0.8, 0.8); ctx.stroke(); ctx.restore(); ctx.restore();
  }
  function drawPuck(now, c) {
    const p = c.puck; ctx.save();
    if (Math.hypot(p.vx, p.vy) > 80) { ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x - p.vx * 0.07, p.y - p.vy * 0.07); ctx.lineTo(p.x, p.y); ctx.stroke(); }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)'; ctx.beginPath(); ctx.ellipse(p.x + 2, p.y + 4, 9.5, 6.5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, TAU); ctx.fill(); ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.8; ctx.stroke(); ctx.fillStyle = 'rgba(148, 163, 184, 0.65)'; ctx.beginPath(); ctx.arc(p.x - 2.4, p.y - 2.8, 2.2, 0, TAU); ctx.fill();
    if (c.possessor === 'player') { ctx.strokeStyle = `rgba(56, 189, 248, ${(0.55 + 0.3 * Math.sin(now / 120)).toFixed(3)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, TAU); ctx.stroke(); } else if (c.possessor === 'rival') { ctx.strokeStyle = `rgba(251, 113, 133, ${(0.55 + 0.3 * Math.sin(now / 120)).toFixed(3)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }
  function drawAimGuide(now, c) {
    if (c.possessor !== 'player' || c.phase !== 'playing') return; const p = c.puck, ax = c.aim.x, ay = c.aim.y, col = c.autoAim ? 'rgba(253, 224, 71, 0.9)' : 'rgba(255, 255, 255, 0.95)';
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.setLineDash([7, 7]); ctx.beginPath(); ctx.moveTo(p.x + ax * 14, p.y + ay * 14); ctx.lineTo(p.x + ax * 120, p.y + ay * 120); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x + ax * 124, p.y + ay * 124, 4.5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(p.x + ax * 124, p.y + ay * 124, 10 + Math.sin(now / 160) * 2, 0, TAU); ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.stroke();
    if (c.autoAim) { const tx = c.world.goalRightX + 12, ty = c.goalies[1].y <= c.world.centerY ? c.world.mouthBottom - Core.AUTO_CORNER_INSET : c.world.mouthTop + Core.AUTO_CORNER_INSET; ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(tx, ty, 9, 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(253, 224, 71, 0.85)'; ctx.beginPath(); ctx.moveTo(tx - 14, ty); ctx.lineTo(tx - 6, ty - 4); ctx.lineTo(tx - 6, ty + 4); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  function drawHeader(c) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#081a30'); hd.addColorStop(0.55, '#173e63'); hd.addColorStop(1, '#081a30'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#38bdf8'); line.addColorStop(0.5, '#fde047'); line.addColorStop(1, '#fb7185'); ctx.fillStyle = line; ctx.fillRect(0, HH - 3, W, 3);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.transform(1, 0, -0.08, 1, 0, 0); ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 12; ctx.fillStyle = '#f0f9ff'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('icehockey.logo'), 24, 22); ctx.restore(); ctx.fillStyle = 'rgba(186, 230, 253, 0.95)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('icehockey.logoSub'), 24, 44);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('icehockey.headerGoal'), { player: c.playerGoals, rival: c.rivalGoals }), 360, 16);
    for (let i = 0; i < c.goalsToWin; i += 1) { const px = 360 - 26 - i * 13, rx = 360 + 26 + i * 13; ctx.fillStyle = i < c.playerGoals ? '#38bdf8' : 'rgba(186, 230, 253, 0.18)'; ctx.beginPath(); ctx.arc(px, 38, 4.6, 0, TAU); ctx.fill(); if (i < c.playerGoals) { ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1.2; ctx.stroke(); } ctx.fillStyle = i < c.rivalGoals ? '#fb7185' : 'rgba(254, 202, 202, 0.18)'; ctx.beginPath(); ctx.arc(rx, 38, 4.6, 0, TAU); ctx.fill(); if (i < c.rivalGoals) { ctx.strokeStyle = '#ffe4e6'; ctx.lineWidth = 1.2; ctx.stroke(); } }
    ctx.textAlign = 'right'; const low = (c.suddenDeath || (c.timeLeft < 8 && c.phase === 'playing')); ctx.fillStyle = c.suddenDeath ? '#fde047' : low ? '#fca5a5' : '#fef3c7'; ctx.font = '800 14px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('icehockey.headerTime'), { time: c.timeLeft.toFixed(1) }), W - 20, 20); ctx.fillStyle = 'rgba(186, 230, 253, 0.9)'; ctx.font = '800 9px "Trebuchet MS", sans-serif'; ctx.fillText(c.suddenDeath ? 'SUDDEN DEATH' : '40s MATCH', W - 20, 40);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.7); ctx.font = `${p.big ? '900 25px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(8, 26, 48, 0.96)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 220); const w = 560, h = 86, x = (W - w) / 2, y = 250; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(8, 26, 48, 0.94)'; ctx.fill(); const col = state.banner.style === 'lost' ? 'rgba(248, 113, 113, 0.95)' : state.banner.style === 'win' ? 'rgba(134, 239, 172, 0.95)' : 'rgba(125, 211, 252, 0.95)'; ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.style === 'lost' ? '#ef4444' : state.banner.style === 'win' ? '#4ade80' : '#38bdf8'; ctx.shadowBlur = 15; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f8fafc'; ctx.font = '900 25px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(186, 230, 253, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game, c = Core.counts(g); ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); drawArenaBg(now);
    ctx.save(); ctx.beginPath(); ctx.rect(0, HH, W, H - HH); ctx.clip();
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 230) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    ctx.translate(-state.camX, VO);
    drawRink(now, c); drawAimGuide(now, c);
    for (const gl of c.goalies) drawGoalie(gl, c);
    drawSkater(c.rival, false, now); drawSkater(c.player, true, now); drawPuck(now, c); drawEffects();
    ctx.restore(); ctx.restore(); drawHeader(c); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.34, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function statusMessage() { const g = state.game, c = Core.counts(g); if (g.phase === 'ready') return t('icehockey.readyStatus'); if (g.phase === 'won') return format(t('icehockey.wonStatus'), { player: c.playerGoals, rival: c.rivalGoals, score: c.score }); if (g.phase === 'lost') return format(t('icehockey.lostStatus'), { player: c.playerGoals, rival: c.rivalGoals, score: c.score }); if (g.goalPause > 0) return format(t('icehockey.goalStatus'), { player: c.playerGoals, rival: c.rivalGoals }); if (c.suddenDeath) return format(t('icehockey.suddenStatus'), { player: c.playerGoals, rival: c.rivalGoals }); return format(t('icehockey.playingStatus'), { player: c.playerGoals, rival: c.rivalGoals, time: c.timeLeft.toFixed(1), score: c.score }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing'; [[btnUp, active('up')], [btnDown, active('down')], [btnLeft, active('left')], [btnRight, active('right')]].forEach(([b, act]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', playing && act); } }); if (shootBtn) { shootBtn.disabled = !playing; shootBtn.classList.toggle('is-active', playing && (keyShoot || ptrShoot.size > 0)); } }
  function renderStats() {
    const g = state.game, c = Core.counts(g); updateButtons(); scoreEl.textContent = String(c.score); youEl.textContent = String(c.playerGoals); rivalEl.textContent = String(c.rivalGoals); timeEl.textContent = format(t('icehockey.timeValue'), { time: c.timeLeft.toFixed(1) });
    if (c.possessor === 'player') { puckEl.textContent = t('icehockey.puckPlayer'); puckEl.className = 'is-calm'; } else if (c.possessor === 'rival') { puckEl.textContent = t('icehockey.puckRival'); puckEl.className = 'is-warn'; } else { puckEl.textContent = t('icehockey.puckLoose'); puckEl.className = ''; }
    aimEl.textContent = t(c.autoAim ? 'icehockey.aimAuto' : 'icehockey.aimManual'); aimEl.className = c.autoAim ? 'is-calm' : 'is-warn';
    if (c.possessor === 'player') { if (c.shootCooldown > 0) { shotEl.textContent = t('icehockey.shotCooling'); shotEl.className = 'is-warn'; } else { shotEl.textContent = t('icehockey.shotReady'); shotEl.className = 'is-calm'; } } else { shotEl.textContent = t('icehockey.shotNone'); shotEl.className = ''; }
    bestEl.textContent = state.best === null ? t('icehockey.bestNone') : format(t('icehockey.bestLine'), { best: state.best });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', log = state.game.log, len = log.length, last = log[len - 1], sig = lang + '|' + len + '|' + (last ? last.key + JSON.stringify(last.values || {}) : ''); if (state.logSig === sig) return; state.logSig = sig; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('icehockey.logReady'); logEl.appendChild(p); return; }
    log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('icehockey.readyTitle'); journeyText.textContent = t('icehockey.readyText'); journeyNext.textContent = t('icehockey.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('icehockey.readyTitle'); journeyText.textContent = t('icehockey.readyText'); journeyNext.textContent = t('icehockey.startRun'); }
    else { const won = g.phase === 'won'; journeyTitle.textContent = t(won ? 'icehockey.wonTitle' : 'icehockey.lostTitle'); journeyText.textContent = format(t(won ? 'icehockey.wonText' : 'icehockey.lostText'), { player: g.playerGoals, rival: g.rivalGoals, score: g.score, best }); journeyNext.textContent = t('icehockey.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(wx, wy, color, n, speed, gravity, size) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 150) * (0.35 + Math.random()); state.particles.push({ x: wx, y: wy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 * (0.5 + Math.random() * 0.6), maxLife: 0.5, color, size: (size || 2.6) * (0.6 + Math.random()), gravity: gravity === undefined ? 60 : gravity }); } }
  function popup(wx, wy, text, color, big, life) { state.popups.push({ x: wx, y: wy, text, color: color || '#fef08a', life: life || 0.95, maxLife: life || 0.95, big: !!big }); }
  function ring(wx, wy, color, maxLife, radius, speed) { state.rings.push({ x: wx, y: wy, color, life: maxLife || 0.42, maxLife: maxLife || 0.42, radius: radius || 12, speed: speed || 170 }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 170) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 24 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((ev) => {
      if (ev.type === 'shot') { burst(ev.x, ev.y, ev.by === 'player' ? '#fef08a' : '#fecaca', 5, 90, 30, 2.2); ring(ev.x, ev.y, ev.by === 'player' ? 'rgba(253, 224, 71, ALPHA)' : 'rgba(251, 113, 133, ALPHA)', 0.25, 8, 130); }
      else if (ev.type === 'pickup') { ring(ev.x, ev.y, 'rgba(226, 232, 240, ALPHA)', 0.3, 10, 120); burst(ev.x, ev.y, '#e2e8f0', 5, 80, 30, 2); }
      else if (ev.type === 'steal') { ring(ev.x, ev.y, 'rgba(253, 224, 71, ALPHA)', 0.38, 14, 170); burst(ev.x, ev.y, '#fde047', 12, 150, 40, 2.6); popup(ev.x, ev.y - 34, t('icehockey.popupSteal'), '#fef08a', false, 0.75); state.shakeUntil = now + 70; }
      else if (ev.type === 'save') { burst(ev.x, ev.y, '#bae6fd', 12, 170, 60, 2.8); burst(ev.x, ev.y, '#ffffff', 8, 110, 50, 2); ring(ev.x, ev.y, 'rgba(125, 211, 252, ALPHA)', 0.4, 16, 170); popup(ev.x, ev.y - 34, t('icehockey.popupSave'), '#bae6fd', false, 0.8); state.shakeUntil = now + 60; }
      else if (ev.type === 'goal') { const byPlayer = ev.by === 'player', col = byPlayer ? '#38bdf8' : '#fb7185'; state.lastGoalSide = byPlayer ? 'right' : 'left'; state.goalFlashUntil = now + 1300; for (let i = 0; i < 3; i += 1) { burst(ev.x + (byPlayer ? -20 : 20), ev.y, col, 26, 240, 90, 3.4); burst(ev.x + (byPlayer ? -20 : 20), ev.y, '#fef08a', 14, 190, 80, 2.8); burst(ev.x + (byPlayer ? -20 : 20), ev.y, '#ffffff', 12, 150, 70, 2.2); } ring(ev.x, ev.y, byPlayer ? 'rgba(56, 189, 248, ALPHA)' : 'rgba(251, 113, 133, ALPHA)', 0.65, 20, 260); popup(clamp(ev.x, 60, Core.WORLD_W - 60), ev.y - 58, t(byPlayer ? 'icehockey.popupGoal' : 'icehockey.popupRivalGoal'), byPlayer ? '#fef08a' : '#fecaca', true, 1.1); state.banner = { title: t(byPlayer ? 'icehockey.bannerGoalPlayer' : 'icehockey.bannerGoalRival'), sub: format(t(byPlayer ? 'icehockey.bannerGoalPlayerSub' : 'icehockey.bannerGoalRivalSub'), { player: ev.player, rival: ev.rival }), until: now + 1080, style: byPlayer ? 'win' : 'lost' }; state.flashUntil = now + 210; state.flashColor = byPlayer ? 'rgba(253, 224, 71, 0.22)' : 'rgba(248, 113, 113, 0.28)'; state.shakeUntil = now + 230; }
      else if (ev.type === 'faceoff') { ring(Core.PUCK_START.x, Core.PUCK_START.y, 'rgba(226, 232, 240, ALPHA)', 0.35, 16, 160); }
      else if (ev.type === 'suddenDeath') { state.banner = { title: t('icehockey.bannerSudden'), sub: t('icehockey.bannerSuddenSub'), until: now + 2100, style: 'normal' }; }
      else if (ev.type === 'matchEnd') { syncBest(ev.score); state.banner = { title: t(ev.won ? 'icehockey.bannerWon' : 'icehockey.bannerLost'), sub: format(t('icehockey.bannerEndSub'), { player: ev.playerGoals, rival: ev.rivalGoals, score: ev.score }), until: now + 4200, style: ev.won ? 'win' : 'lost' }; state.flashUntil = now + 230; state.flashColor = ev.won ? 'rgba(134, 239, 172, 0.23)' : 'rgba(248, 113, 113, 0.28)'; renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { keysDown.clear(); ptrUp.clear(); ptrDown.clear(); ptrLeft.clear(); ptrRight.clear(); ptrShoot.clear(); keyShoot = false; state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setInput(state.game, { left: false, right: false, up: false, down: false }); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game; cameraStep(delta);
    if (g.phase === 'playing') { Core.setInput(g, { left: active('left'), right: active('right'), up: active('up'), down: active('down') }); if (keyShoot || ptrShoot.size > 0) Core.fire(state.game); state.acc += delta; let steps = 0; while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; } if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; updateButtons(); } else { state.acc = 0; updateButtons(); }
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.logSig = null; state.goalFlashUntil = 0; state.pointerWorld = null; state.camX = cameraTarget(state.game); state.banner = { title: t('icehockey.bannerStart'), sub: t('icehockey.bannerStartSub'), until: now + 1500, style: 'normal' }; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  const DIR_KEYS = { ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; if (key === ' ') { event.preventDefault(); keyShoot = true; Core.fire(state.game); updateButtons(); return; } if (DIR_KEYS[key]) { event.preventDefault(); keysDown.add(key); updateButtons(); }
  });
  document.addEventListener('keyup', (event) => { const key = keyName(event.key); if (key === ' ') { keyShoot = false; updateButtons(); } else if (DIR_KEYS[key]) { keysDown.delete(key); updateButtons(); } });
  window.addEventListener('blur', () => { clearInput(); updateButtons(); });
  function bindHold(btn, set, afterDown) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; set.add(event.pointerId); if (afterDown) afterDown(); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (set.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); }
  bindHold(btnUp, ptrUp); bindHold(btnDown, ptrDown); bindHold(btnLeft, ptrLeft); bindHold(btnRight, ptrRight); bindHold(shootBtn, ptrShoot, () => { Core.fire(state.game); });
  function aimFromPointer(event) { const rect = canvas.getBoundingClientRect(), sx = (event.clientX - rect.left) * W / rect.width, sy = (event.clientY - rect.top) * H / rect.height, wx = sx + state.camX, wy = sy - VO, s = state.game, origin = s.possessor === 'player' ? s.puck : s.player; state.pointerWorld = { x: wx, y: wy }; return Core.setAim(s, wx - origin.x, wy - origin.y); }
  canvas.addEventListener('pointermove', (event) => { if (state.game.phase === 'playing') aimFromPointer(event); });
  canvas.addEventListener('pointerdown', (event) => { canvas.focus({ preventScroll: true }); if (state.game.phase !== 'playing') return; event.preventDefault(); if (aimFromPointer(event)) Core.fire(state.game); updateButtons(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  document.addEventListener('languagechange', () => { state.logSig = null; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); state.camX = cameraTarget(state.game); renderAll(); window.requestAnimationFrame(frame);
  window.IceHockeyGame = { getState: () => state.game, getBest: () => state.best };
})();
