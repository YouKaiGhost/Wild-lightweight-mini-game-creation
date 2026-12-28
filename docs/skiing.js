(function () {
  const Core = window.SkiingCore; if (!Core) return;
  const canvas = document.getElementById('skiing-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('skiing-journey'), journeyTitle = $('skiing-journey-title'), journeyText = $('skiing-journey-text'), journeyNext = $('skiing-journey-next');
  const logEl = $('skiing-log'), statusDot = $('skiing-status-dot'), statusText = $('skiing-status-text');
  const scoreEl = $('skiing-score'), timeEl = $('skiing-time'), gatesEl = $('skiing-gates'), missesEl = $('skiing-misses');
  const tuckEl = $('skiing-tuck-status'), edgesEl = $('skiing-edges-status'), lastGateEl = $('skiing-lastgate-status'), bestEl = $('skiing-best');
  const btnLeft = $('skiing-btn-left'), btnRight = $('skiing-btn-right'), tuckBtn = $('skiing-tuck'), brakeBtn = $('skiing-brake'), newButton = $('skiing-new');
  const W = Core.W, H = Core.H, HH = Core.HH, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-skiing-best', SPAN = H - HH + 140;
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.25)', shakeUntil: 0, logSig: null };
  const keysDown = new Set(), ptrLeft = new Set(), ptrRight = new Set(), ptrTuck = new Set(), ptrBrake = new Set();
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest(value) { if (value > 0 && (state.best === null || value > state.best)) { state.best = value; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function active(token) { if (token === 'left') return keysDown.has('a') || keysDown.has('ArrowLeft') || ptrLeft.size > 0; if (token === 'right') return keysDown.has('d') || keysDown.has('ArrowRight') || ptrRight.size > 0; if (token === 'tuck') return keysDown.has('s') || keysDown.has('ArrowDown') || ptrTuck.size > 0; return keysDown.has('w') || keysDown.has('ArrowUp') || ptrBrake.size > 0; }

  function drawTree(x, y, s, now) { ctx.save(); ctx.translate(x, y); const sway = Math.sin(now / 900 + x) * 0.03; ctx.rotate(sway); ctx.fillStyle = 'rgba(30, 64, 110, 0.25)'; ctx.beginPath(); ctx.ellipse(5, 9, s * 0.95, s * 0.5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#7c4a21'; ctx.fillRect(-s * 0.14, 0, s * 0.28, s * 0.55); for (let i = 0; i < 3; i += 1) { const w = s * (1 - i * 0.23), y0 = s * 0.25 - i * s * 0.5; ctx.fillStyle = ['#166534', '#15803d', '#16a34a'][i]; ctx.beginPath(); ctx.moveTo(0, y0 - s * 0.95); ctx.lineTo(w, y0); ctx.lineTo(-w, y0); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(240, 249, 255, 0.9)'; ctx.beginPath(); ctx.moveTo(0, y0 - s * 0.95); ctx.lineTo(w * 0.5, y0 - s * 0.42); ctx.lineTo(w * 0.14, y0 - s * 0.55); ctx.lineTo(0, y0 - s * 0.36); ctx.lineTo(-w * 0.18, y0 - s * 0.54); ctx.lineTo(-w * 0.46, y0 - s * 0.4); ctx.closePath(); ctx.fill(); } ctx.restore(); }
  function drawScene(now, c) {
    const g = ctx.createLinearGradient(0, HH, 0, H); g.addColorStop(0, '#b6d6f4'); g.addColorStop(0.5, '#dbeafe'); g.addColorStop(1, '#eff6ff'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const scroll = c.scroll, bodyH = H - HH;
    ctx.save(); ctx.beginPath(); ctx.rect(0, HH, W, bodyH); ctx.clip();
    // snowy forest outside the course
    for (const side of [0, 1]) { const x0 = side === 0 ? 0 : Core.COURSE_RIGHT; ctx.fillStyle = side === 0 ? 'rgba(148, 197, 235, 0.38)' : 'rgba(148, 197, 235, 0.38)'; ctx.fillRect(x0, HH, side === 0 ? Core.COURSE_LEFT : W - Core.COURSE_RIGHT, bodyH); }
    for (let i = 0; i < 12; i += 1) { const left = i % 2 === 0, x = left ? 8 + ((i * 29 + 11) % 36) : 674 + ((i * 31 + 7) % 34), y = HH - 90 + ((i * 137 + scroll * 1.0) % (SPAN + 30)), sz = 20 + (i % 3) * 5; drawTree(x, y, sz, now); }
    // snow mounds in the trees
    for (let i = 0; i < 10; i += 1) { const left = i % 2 === 0, x = left ? 22 + ((i * 17 + 5) % 30) : 674 + ((i * 23 + 9) % 32), y = HH - 40 + ((i * 113 + scroll * 0.8) % SPAN); ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.beginPath(); ctx.ellipse(x, y, 14 + (i % 3) * 4, 6, 0, 0, TAU); ctx.fill(); }
    // groomed slope
    const sg = ctx.createLinearGradient(Core.COURSE_LEFT, 0, Core.COURSE_RIGHT, 0); sg.addColorStop(0, '#d7e9fb'); sg.addColorStop(0.12, '#f0f7ff'); sg.addColorStop(0.5, '#ffffff'); sg.addColorStop(0.88, '#f0f7ff'); sg.addColorStop(1, '#d7e9fb'); ctx.fillStyle = sg; ctx.fillRect(Core.COURSE_LEFT, HH, Core.COURSE_RIGHT - Core.COURSE_LEFT, bodyH);
    // corduroy groomed lines scrolling down
    ctx.strokeStyle = 'rgba(125, 168, 214, 0.22)'; ctx.lineWidth = 2; const phase = scroll % 30; for (let y = HH - 30 + phase; y < H + 30; y += 30) { ctx.beginPath(); ctx.moveTo(Core.COURSE_LEFT + 6, y); ctx.quadraticCurveTo(W / 2, y + 5, Core.COURSE_RIGHT - 6, y); ctx.stroke(); }
    // sparkles
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'; for (let i = 0; i < 28; i += 1) { const x = Core.COURSE_LEFT + 14 + ((i * 83 + 29) % (Core.COURSE_RIGHT - Core.COURSE_LEFT - 28)), y = HH - 30 + ((i * 149 + scroll * 0.9) % (bodyH + 60)), tw = 0.5 + 0.5 * Math.sin(now / 500 + i); ctx.globalAlpha = 0.25 + tw * 0.65; ctx.beginPath(); ctx.arc(x, y, 1.2 + (i % 3) * 0.6, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
    // soft shadows across slope
    for (let i = 0; i < 4; i += 1) { const y = HH - 120 + ((i * 221 + scroll * 0.65) % (bodyH + 260)); const gr = ctx.createLinearGradient(0, y, 0, y + 90); gr.addColorStop(0, 'rgba(147, 197, 253, 0)'); gr.addColorStop(0.5, 'rgba(147, 197, 253, 0.14)'); gr.addColorStop(1, 'rgba(147, 197, 253, 0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(Core.COURSE_LEFT, y); ctx.lineTo(Core.COURSE_RIGHT, y + 34); ctx.lineTo(Core.COURSE_RIGHT, y + 124); ctx.lineTo(Core.COURSE_LEFT, y + 90); ctx.closePath(); ctx.fill(); }
    // course bank borders
    for (const side of [0, 1]) { const bx = side === 0 ? Core.COURSE_LEFT : Core.COURSE_RIGHT; ctx.fillStyle = 'rgba(56, 130, 196, 0.28)'; ctx.fillRect(side === 0 ? bx - 5 : bx, HH, 5, bodyH); ctx.fillStyle = '#93c5fd'; ctx.fillRect(side === 0 ? bx - 2 : bx, HH, 2, bodyH); }
    // finish line
    const fy = c.finishScreenY; if (fy > -80 && fy < H + 80) { const left = Core.COURSE_LEFT + 4, right = Core.COURSE_RIGHT - 4, d = 26, x0 = left; ctx.save(); ctx.fillStyle = 'rgba(15, 23, 42, 0.25)'; ctx.fillRect(left + 4, fy - d / 2 + 4, right - left, d); const cols = 16; const cw = (right - left) / cols; for (let r = 0; r < 2; r += 1) for (let i = 0; i < cols; i += 1) { ctx.fillStyle = (i + r) % 2 === 0 ? '#0f172a' : '#f8fafc'; ctx.fillRect(left + i * cw, fy - d / 2 + r * (d / 2), cw + 0.5, d / 2 + 0.5); } ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.strokeRect(left, fy - d / 2, right - left, d); for (const px of [left - 8, right + 8]) { ctx.fillStyle = '#1d4ed8'; rr(px - 5, fy - 52, 10, 60, 3); ctx.fill(); ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.moveTo(px + 5, fy - 50); ctx.lineTo(px + 30, fy - 42); ctx.lineTo(px + 5, fy - 33); ctx.closePath(); ctx.fill(); } ctx.restore(); }
    // gates
    for (const gt of c.gates) { if (gt.screenY < HH - 70 || gt.screenY > H + 70) continue; drawGate(gt, c, now); }
    // skier tracks
    drawSkierTracks(c);
    // snow spray particles handled in effects
    ctx.restore();
  }
  function drawGate(gt, c, now) {
    const red = gt.color === 'red', main = red ? '#ef4444' : '#3b82f6', dark = red ? '#991b1b' : '#1d4ed8', light = red ? '#fecaca' : '#bfdbfe', y = gt.screenY, lx = gt.x - gt.half, rx = gt.x + gt.half, next = !gt.judged && c.gates.find(g => !g.judged) === gt;
    ctx.save(); const judged = gt.judged; ctx.globalAlpha = judged ? 0.5 : 1;
    // crossing line
    ctx.strokeStyle = judged ? (gt.result === 'miss' ? 'rgba(248, 113, 113, 0.32)' : 'rgba(74, 222, 128, 0.35)') : (next ? 'rgba(14, 116, 144, 0.55)' : 'rgba(100, 116, 139, 0.3)'); ctx.lineWidth = next ? 2.4 : 1.6; ctx.setLineDash(next ? [8, 7] : [4, 8]); ctx.beginPath(); ctx.moveTo(lx, y); ctx.lineTo(rx, y); ctx.stroke(); ctx.setLineDash([]);
    // glow for next gate
    if (next) { ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'; ctx.beginPath(); ctx.ellipse(gt.x, y, 20, 7, 0, 0, TAU); ctx.fill(); ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(gt.x - 6, y + 12); ctx.lineTo(gt.x + 6, y + 12); ctx.lineTo(gt.x, y + 20); ctx.closePath(); ctx.fill(); }
    for (const px of [lx, rx]) {
      ctx.fillStyle = 'rgba(30, 58, 138, 0.2)'; ctx.beginPath(); ctx.ellipse(px + 3, y + 4, 9, 4, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = dark; rr(px - 3.5, y - 44, 7, 49, 3); ctx.fill(); ctx.fillStyle = main; rr(px - 2.2, y - 42, 4.4, 45, 2); ctx.fill();
      // snow ring at base
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(px, y, 8.5, 0, TAU); ctx.fill(); ctx.fillStyle = main; ctx.beginPath(); ctx.arc(px, y, 5.5, 0, TAU); ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.5; ctx.stroke();
      // pennant
      const dir = px === lx ? 1 : -1; ctx.fillStyle = main; ctx.beginPath(); ctx.moveTo(px, y - 43); ctx.lineTo(px + dir * 17, y - 37); ctx.lineTo(px, y - 31); ctx.closePath(); ctx.fill(); ctx.strokeStyle = light; ctx.lineWidth = 1.2; ctx.stroke();
    }
    if (gt.judged && gt.result === 'miss') { ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(gt.x - 8, y - 8); ctx.lineTo(gt.x + 8, y + 8); ctx.moveTo(gt.x + 8, y - 8); ctx.lineTo(gt.x - 8, y + 8); ctx.stroke(); }
    ctx.restore();
  }
  function drawSkierTracks(c) {
    const p = c.player; if (c.phase !== 'playing') return; const drift = clamp(p.vx / Core.MAX_VX, -1, 1) * 16;
    ctx.save(); ctx.strokeStyle = 'rgba(59, 130, 246, 0.18)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (const off of [-7, 7]) { ctx.beginPath(); ctx.moveTo(p.x + off, p.y + 12); ctx.quadraticCurveTo(p.x + off - drift * 0.4, p.y + 60, p.x + off - drift, p.y + 130); ctx.stroke(); }
    ctx.restore();
  }
  function drawSkier(now, c) {
    const p = c.player, tilt = c.phase === 'playing' ? clamp(p.vx / Core.MAX_VX, -1, 1) * 0.45 : 0, bob = Math.sin(now / 160) * 1.2;
    ctx.save(); ctx.translate(p.x, p.y + bob); ctx.rotate(tilt);
    // shadow
    ctx.fillStyle = 'rgba(30, 64, 110, 0.22)'; ctx.beginPath(); ctx.ellipse(4, 12, 19, 10, 0, 0, TAU); ctx.fill();
    // skis
    for (const sx of [-8, 8]) { rr(sx - 3.2, -22, 6.4, 58, 3.2); ctx.fillStyle = '#f97316'; ctx.fill(); ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 1.2; ctx.stroke(); rr(sx - 3.2, 28, 6.4, 8, 3.2); ctx.fillStyle = '#fde047'; ctx.fill(); }
    // poles
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-23, 18); ctx.moveTo(9, -4); ctx.lineTo(23, 18); ctx.stroke(); ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(-24, 20, 4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(24, 20, 4, 0, TAU); ctx.fill();
    // arms
    ctx.strokeStyle = '#c2410c'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-7, -8); ctx.lineTo(-13, 0); ctx.moveTo(7, -8); ctx.lineTo(13, 0); ctx.stroke();
    // scarf trailing up
    const wave = Math.sin(now / 140) * 5; ctx.strokeStyle = '#0d9488'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(-p.vx * 0.07 + wave, -18, -p.vx * 0.11 - wave * 0.6, -32); ctx.stroke(); ctx.strokeStyle = '#99f6e4'; ctx.lineWidth = 2; ctx.stroke();
    // torso
    rr(-10, -10, 20, 25, 7); const tg = ctx.createLinearGradient(-10, 0, 10, 0); tg.addColorStop(0, '#c2410c'); tg.addColorStop(0.5, '#fb923c'); tg.addColorStop(1, '#c2410c'); ctx.fillStyle = tg; ctx.fill(); ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#fff7ed'; ctx.fillRect(-2, -8, 4, 20);
    // head + hat + goggles
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -16, 8.5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = '#0ea5e9'; ctx.beginPath(); ctx.arc(0, -19, 8.5, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(0, -28, 3.2, 0, TAU); ctx.fill(); ctx.fillStyle = '#0f172a'; rr(-6.5, -18.5, 13, 5, 2.5); ctx.fill(); ctx.fillStyle = '#7dd3fc'; rr(-5, -17.8, 4.2, 2.2, 1); ctx.fill(); rr(0.8, -17.8, 4.2, 2.2, 1); ctx.fill();
    ctx.restore();
  }
  function drawHeader(c) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#082f49'); hd.addColorStop(0.55, '#075985'); hd.addColorStop(1, '#082f49'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#7dd3fc'); line.addColorStop(0.5, '#fde047'); line.addColorStop(1, '#fb923c'); ctx.fillStyle = line; ctx.fillRect(0, HH - 3, W, 3);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.transform(1, 0, -0.08, 1, 0, 0); ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 12; ctx.fillStyle = '#f0f9ff'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('skiing.logo'), 24, 22); ctx.restore(); ctx.fillStyle = 'rgba(186, 230, 253, 0.95)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('skiing.logoSub'), 24, 44);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('skiing.headerGoal'), { cleared: c.gatesCleared, total: c.totalGates, score: c.score }), 360, 19);
    const pct = c.gatesJudged / c.totalGates; rr(276, 34, 168, 8, 4); ctx.fillStyle = 'rgba(2, 6, 23, 0.55)'; ctx.fill(); if (pct > 0.01) { rr(276, 34, Math.max(7, 168 * pct), 8, 4); const pg = ctx.createLinearGradient(276, 0, 444, 0); pg.addColorStop(0, '#38bdf8'); pg.addColorStop(0.55, '#fde047'); pg.addColorStop(1, '#fb923c'); ctx.fillStyle = pg; ctx.fill(); } ctx.strokeStyle = 'rgba(254, 240, 138, 0.4)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = 'right'; const low = c.timeLeft < 5 && c.phase === 'playing'; ctx.fillStyle = low ? '#fca5a5' : '#fef3c7'; ctx.font = '800 14px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('skiing.headerTime'), { time: c.timeLeft.toFixed(1) }), W - 20, 20); ctx.fillStyle = 'rgba(186, 230, 253, 0.9)'; ctx.font = '800 9px "Trebuchet MS", sans-serif'; ctx.fillText('❄ SKI', W - 20, 40);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.7); ctx.font = `${p.big ? '900 23px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(12, 30, 56, 0.96)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 220); const w = 560, h = 86, x = (W - w) / 2, y = 246; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(12, 30, 56, 0.94)'; ctx.fill(); const col = state.banner.style === 'lost' ? 'rgba(248, 113, 113, 0.95)' : state.banner.style === 'win' ? 'rgba(134, 239, 172, 0.95)' : 'rgba(125, 211, 252, 0.95)'; ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.style === 'lost' ? '#ef4444' : state.banner.style === 'win' ? '#4ade80' : '#38bdf8'; ctx.shadowBlur = 15; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f8fafc'; ctx.font = '900 25px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(186, 230, 253, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game, c = Core.counts(g); ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); drawScene(now, c);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    ctx.save(); ctx.beginPath(); ctx.rect(0, HH, W, H - HH); ctx.clip(); drawSkier(now, c); drawEffects(); ctx.restore(); ctx.restore(); drawHeader(c); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.34, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function statusMessage() { const g = state.game, c = Core.counts(g); if (g.phase === 'ready') return t('skiing.readyStatus'); if (g.phase === 'won') return format(t('skiing.wonStatus'), { score: c.score, bonus: c.finishBonus, cleared: c.gatesCleared, total: c.totalGates }); if (g.phase === 'lost') return format(t('skiing.lostStatus'), { cleared: c.gatesCleared, total: c.totalGates, score: c.score }); return format(t('skiing.playingStatus'), { score: c.score, time: c.timeLeft.toFixed(1), cleared: c.gatesCleared, total: c.totalGates, misses: c.misses }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing'; [[btnLeft, 'left'], [btnRight, 'right'], [tuckBtn, 'tuck'], [brakeBtn, 'brake']].forEach(([b, token]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', playing && active(token)); } }); }
  function renderStats() {
    const g = state.game, c = Core.counts(g); updateButtons(); scoreEl.textContent = format(t('skiing.scoreValue'), { score: c.score }); timeEl.textContent = format(t('skiing.timeValue'), { time: c.timeLeft.toFixed(1) }); gatesEl.textContent = format(t('skiing.gatesValue'), { cleared: c.gatesCleared, total: c.totalGates }); missesEl.textContent = String(c.misses);
    const thMap = { tuck: ['skiing.tuckTuck', 'is-calm'], brake: ['skiing.tuckBrake', 'is-warn'], coast: ['skiing.tuckCoast', ''] }; const th = thMap[c.throttle] || thMap.coast; tuckEl.textContent = t(th[0]); tuckEl.className = th[1];
    if (c.steer < 0) { edgesEl.textContent = t('skiing.edgesLeft'); edgesEl.className = 'is-warn'; } else if (c.steer > 0) { edgesEl.textContent = t('skiing.edgesRight'); edgesEl.className = 'is-warn'; } else { edgesEl.textContent = t('skiing.edgesStraight'); edgesEl.className = ''; }
    if (c.lastGate === 'perfect') { lastGateEl.textContent = t('skiing.lastGatePerfect'); lastGateEl.className = 'is-calm'; } else if (c.lastGate === 'clean') { lastGateEl.textContent = t('skiing.lastGateClean'); lastGateEl.className = 'is-calm'; } else if (c.lastGate === 'miss') { lastGateEl.textContent = t('skiing.lastGateMiss'); lastGateEl.className = 'is-warn'; } else { lastGateEl.textContent = t('skiing.lastGateNone'); lastGateEl.className = ''; }
    bestEl.textContent = state.best === null ? t('skiing.bestNone') : format(t('skiing.bestLine'), { best: state.best });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', log = state.game.log, len = log.length, last = log[len - 1], sig = lang + '|' + len + '|' + (last ? last.key + JSON.stringify(last.values || {}) : ''); if (state.logSig === sig) return; state.logSig = sig; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('skiing.logReady'); logEl.appendChild(p); return; }
    log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('skiing.readyTitle'); journeyText.textContent = t('skiing.readyText'); journeyNext.textContent = t('skiing.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('skiing.readyTitle'); journeyText.textContent = t('skiing.readyText'); journeyNext.textContent = t('skiing.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('skiing.wonTitle'); journeyText.textContent = format(t('skiing.wonText'), { score: g.score, cleared: g.gatesCleared, total: Core.GATE_COUNT, misses: g.misses, bonus: g.finishBonus, best }); journeyNext.textContent = t('skiing.playAgain'); }
    else { journeyTitle.textContent = t('skiing.lostTitle'); journeyText.textContent = format(t('skiing.lostText'), { cleared: g.gatesCleared, total: Core.GATE_COUNT, score: g.score, best }); journeyNext.textContent = t('skiing.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed, gravity, size) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 150) * (0.35 + Math.random()); state.particles.push({ x: clamp(x, 20, W - 20), y: clamp(y, HH + 10, H - 10), vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 * (0.5 + Math.random() * 0.6), maxLife: 0.5, color, size: (size || 2.6) * (0.6 + Math.random()), gravity: gravity === undefined ? 80 : gravity }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 100, W - 100), y: clamp(y, HH + 34, H - 34), text, color: color || '#fef08a', life: life || 0.95, maxLife: life || 0.95, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.42, maxLife: maxLife || 0.42, radius: radius || 13, speed: speed || 170 }); }
  function effects(dt) {
    const g = state.game; if (g.phase === 'playing' && Math.random() < 0.55 && state.particles.length < 170) { const p = g.player; state.particles.push({ x: p.x + (Math.random() - 0.5) * 22, y: p.y + 22 + Math.random() * 10, vx: -p.vx * 0.16 + (Math.random() - 0.5) * 70, vy: 40 + Math.random() * 90, life: 0.34 + Math.random() * 0.2, maxLife: 0.5, color: 'rgba(255,255,255,0.9)', size: 2 + Math.random() * 2.6, gravity: 24 }); }
    state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 170) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 25 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0);
  }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((ev) => {
      if (ev.type === 'gate') { const perfect = ev.result === 'perfect', col = ev.color === 'red' ? '#f87171' : '#60a5fa'; burst(ev.x, Core.SKIER_Y, '#ffffff', 14, 160, 60, 2.8); burst(ev.x, Core.SKIER_Y, perfect ? '#fde047' : col, perfect ? 16 : 9, perfect ? 190 : 130, 40, 2.6); ring(ev.x, Core.SKIER_Y, perfect ? 'rgba(253, 224, 71, ALPHA)' : 'rgba(125, 211, 252, ALPHA)', 0.42, 16, 170); popup(ev.center, Core.SKIER_Y - 72, format(t(perfect ? 'skiing.popupPerfect' : 'skiing.popupClean'), { points: ev.points }), perfect ? '#fde047' : '#bae6fd', perfect, 0.95); if (perfect) { state.flashUntil = now + 130; state.flashColor = 'rgba(253, 224, 71, 0.2)'; } }
      else if (ev.type === 'missGate') { state.flashUntil = now + 190; state.flashColor = 'rgba(248, 113, 113, 0.26)'; state.shakeUntil = now + 190; burst(ev.center, Core.SKIER_Y, '#f87171', 16, 180, 80, 3); popup(ev.center, Core.SKIER_Y - 68, t('skiing.popupMiss'), '#fecaca', true, 1.0); }
      else if (ev.type === 'matchEnd') { syncBest(ev.score); if (ev.won) state.banner = { title: t('skiing.bannerFinish'), sub: format(t('skiing.bannerFinishSub'), { bonus: ev.bonus, cleared: ev.gatesCleared, total: Core.GATE_COUNT }), until: now + 4200, style: 'win' }; else state.banner = { title: t('skiing.bannerTimeUp'), sub: format(t('skiing.bannerTimeUpSub'), { cleared: ev.gatesCleared, total: Core.GATE_COUNT, score: ev.score }), until: now + 4200, style: 'lost' }; state.flashUntil = now + 220; state.flashColor = ev.won ? 'rgba(134, 239, 172, 0.22)' : 'rgba(248, 113, 113, 0.28)'; renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { keysDown.clear(); ptrLeft.clear(); ptrRight.clear(); ptrTuck.clear(); ptrBrake.clear(); state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setInput(state.game, { left: false, right: false, tuck: false, brake: false }); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') { Core.setInput(g, { left: active('left'), right: active('right'), tuck: active('tuck'), brake: active('brake') }); state.acc += delta; let steps = 0; while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; } if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; updateButtons(); } else { state.acc = 0; updateButtons(); }
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.logSig = null; state.banner = { title: t('skiing.bannerStart'), sub: t('skiing.bannerStartSub'), until: now + 1500, style: 'normal' }; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  const KEY_DIR = { a: 'left', ArrowLeft: 'left', d: 'right', ArrowRight: 'right', s: 'tuck', ArrowDown: 'tuck', w: 'brake', ArrowUp: 'brake' };
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; if (KEY_DIR[key]) { event.preventDefault(); keysDown.add(key); updateButtons(); }
  });
  document.addEventListener('keyup', (event) => { const key = keyName(event.key); if (keysDown.delete(key)) updateButtons(); });
  window.addEventListener('blur', () => { clearInput(); updateButtons(); });
  function bindHold(btn, set) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; set.add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (set.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); }
  bindHold(btnLeft, ptrLeft); bindHold(btnRight, ptrRight); bindHold(tuckBtn, ptrTuck); bindHold(brakeBtn, ptrBrake);
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logSig = null; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.SkiingGame = { getState: () => state.game, getBest: () => state.best };
})();
