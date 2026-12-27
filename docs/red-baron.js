(function () {
  const Core = window.RedBaronCore; if (!Core) return;
  const canvas = document.getElementById('baron-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('baron-journey'), journeyTitle = $('baron-journey-title'), journeyText = $('baron-journey-text'), journeyNext = $('baron-journey-next');
  const logEl = $('baron-log'), statusDot = $('baron-status-dot'), statusText = $('baron-status-text');
  const scoreEl = $('baron-score'), timeEl = $('baron-time'), planesEl = $('baron-planes'), balloonsEl = $('baron-balloons'), bestEl = $('baron-best');
  const targetsEl = $('baron-targets-ahead'), aimEl = $('baron-aim-status'), accuracyEl = $('baron-accuracy'), newButton = $('baron-new');
  const btns = { left: $('baron-btn-left'), right: $('baron-btn-right'), up: $('baron-btn-up'), down: $('baron-btn-down') }, fireBtn = $('baron-fire');
  const W = Core.W, H = Core.H, HH = Core.HH, HORIZON = Core.HORIZON, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-red-baron-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.25)', shakeUntil: 0, logLang: null, logLength: -1, bankDraw: 0 };
  const keyDirs = new Map(), ptrDirs = new Map();
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function activeDirs() { const d = { left: false, right: false, up: false, down: false }; for (const v of keyDirs.values()) d[v] = true; for (const v of ptrDirs.values()) d[v] = true; return d; }

  function drawBiplane(x, y, s, wobble, now) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(Math.sin(now / 600 + wobble) * 0.08);
    ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 8;
    // lower wing
    ctx.fillStyle = '#b91c1c'; ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 2; rr(-38, -2, 76, 11, 5); ctx.fill(); ctx.stroke();
    // tail
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(-30, 24); ctx.lineTo(-12, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
    // fuselage
    const fg = ctx.createLinearGradient(-30, -8, 30, 10); fg.addColorStop(0, '#7f1d1d'); fg.addColorStop(0.5, '#f97316'); fg.addColorStop(1, '#fde68a'); ctx.fillStyle = fg; rr(-32, -8, 62, 16, 8); ctx.fill(); ctx.stroke();
    // upper wing
    ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 2; rr(-26, -19, 58, 10, 5); ctx.fill(); ctx.stroke();
    // struts
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-18, -10); ctx.lineTo(-18, 2); ctx.moveTo(22, -10); ctx.lineTo(22, 2); ctx.stroke();
    // cockpit & pilot
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(2, -9, 8, 5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(2, -13, 4, 0, TAU); ctx.fill();
    // roundel
    ctx.fillStyle = '#1d4ed8'; ctx.beginPath(); ctx.arc(12, 4, 4.2, 0, TAU); ctx.fill(); ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(12, 4, 2.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(12, 4, 1.1, 0, TAU); ctx.fill();
    // propeller disc
    ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(32, 0, 3.5, 17, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  function drawBalloon(x, y, s, wobble, now) {
    ctx.save(); ctx.translate(x, y + Math.sin(now / 900 + wobble) * 2); ctx.scale(s, s);
    ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 8;
    const eg = ctx.createLinearGradient(-28, -30, 28, 20); eg.addColorStop(0, '#fef3c7'); eg.addColorStop(0.5, '#f59e0b'); eg.addColorStop(1, '#b45309'); ctx.fillStyle = eg; ctx.beginPath(); ctx.moveTo(0, -36); ctx.bezierCurveTo(32, -36, 33, 4, 10, 18); ctx.lineTo(-10, 18); ctx.bezierCurveTo(-33, 4, -32, -36, 0, -36); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(127, 29, 29, 0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -35); ctx.quadraticCurveTo(-8, -8, 0, 18); ctx.moveTo(10, -32); ctx.quadraticCurveTo(18, -8, 8, 18); ctx.moveTo(-10, -32); ctx.quadraticCurveTo(-18, -8, -8, 18); ctx.stroke();
    ctx.shadowBlur = 0; ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-7, 18); ctx.lineTo(-5, 28); ctx.moveTo(7, 18); ctx.lineTo(5, 28); ctx.stroke(); ctx.fillStyle = '#78350f'; ctx.strokeStyle = '#fde68a'; rr(-8, 28, 16, 11, 3); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function drawBackdrop(now, g) {
    ctx.save(); ctx.translate(360, HORIZON); ctx.rotate(state.bankDraw * 0.55); ctx.translate(-360, -HORIZON);
    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON + 10); sky.addColorStop(0, '#0f172a'); sky.addColorStop(0.45, '#1e3a8a'); sky.addColorStop(0.8, '#c2410c'); sky.addColorStop(1, '#fbbf24'); ctx.fillStyle = sky; ctx.fillRect(-220, -180, W + 440, HORIZON + 190);
    for (let i = 0; i < 60; i += 1) { const x = ((i * 197 + 31) % (W + 200)) - 100, y = 12 + ((i * 83) % 210); ctx.fillStyle = `rgba(226, 232, 240, ${0.18 + 0.25 * Math.sin(now / 700 + i)})`; ctx.beginPath(); ctx.arc(x, y, 1.1, 0, TAU); ctx.fill(); }
    // sun low on horizon
    const sunY = HORIZON - 24, sg = ctx.createRadialGradient(510, sunY, 4, 510, sunY, 84); sg.addColorStop(0, 'rgba(255, 251, 235, 0.95)'); sg.addColorStop(0.3, 'rgba(253, 224, 71, 0.75)'); sg.addColorStop(1, 'rgba(249, 115, 22, 0)'); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(510, sunY, 84, 0, TAU); ctx.fill();
    // clouds drifting with yaw
    const cloudShift = -g.yaw * 320; for (let i = 0; i < 5; i += 1) { const cx = ((i * 190 - cloudShift) % (W + 260) + (W + 260)) % (W + 260) - 130, cy = 150 + (i % 3) * 44, cw = 58 + (i % 2) * 22; ctx.fillStyle = 'rgba(224, 231, 255, 0.2)'; ctx.beginPath(); ctx.ellipse(cx, cy, cw, 17, 0, 0, TAU); ctx.ellipse(cx + cw * 0.5, cy - 9, cw * 0.55, 15, 0, 0, TAU); ctx.ellipse(cx - cw * 0.5, cy - 5, cw * 0.5, 13, 0, 0, TAU); ctx.fill(); }
    // ground fields
    const ground = ctx.createLinearGradient(0, HORIZON, 0, H + 180); ground.addColorStop(0, '#713f12'); ground.addColorStop(0.28, '#3f6212'); ground.addColorStop(1, '#1a2e05'); ctx.fillStyle = ground; ctx.fillRect(-220, HORIZON, W + 440, H + 240);
    // scrolling perspective stripes
    const scroll = (g.time * 0.55) % 1; for (let i = 0; i < 12; i += 1) { const p = (i + scroll) / 12, e = p * p; const y = HORIZON + e * (H - HORIZON + 80); const half = 80 + e * 760; ctx.strokeStyle = 'rgba(254, 240, 138, 0.16)'; ctx.lineWidth = 1 + e * 2.5; ctx.beginPath(); ctx.moveTo(360 - half, y); ctx.lineTo(360 + half, y); ctx.stroke(); }
    for (let i = -5; i <= 5; i += 1) { ctx.strokeStyle = 'rgba(254, 240, 138, 0.12)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(360 + i * 14, HORIZON); ctx.lineTo(360 + i * 180, H + 90); ctx.stroke(); }
    // horizon haze + hills
    ctx.fillStyle = 'rgba(120, 53, 15, 0.85)'; ctx.beginPath(); ctx.moveTo(-220, HORIZON + 4); for (let x = -220; x <= W + 220; x += 60) { const h = 10 + 14 * Math.abs(Math.sin(x * 0.013 + 1.2)); ctx.lineTo(x, HORIZON - h); } ctx.lineTo(W + 220, HORIZON + 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-220, HORIZON + 4); ctx.lineTo(W + 220, HORIZON + 4); ctx.stroke();
    ctx.restore();
    // horizon glow stays visible near bank
    const hz = ctx.createLinearGradient(0, HORIZON - 20, 0, HORIZON + 22); hz.addColorStop(0, 'rgba(251, 191, 36, 0)'); hz.addColorStop(0.5, 'rgba(253, 224, 71, 0.16)'); hz.addColorStop(1, 'rgba(251, 191, 36, 0)'); ctx.fillStyle = hz; ctx.fillRect(0, HORIZON - 20, W, 42);
  }
  function drawTargets(now, g) {
    const ts = Core.counts(g).targets.slice().sort((a, b) => b.range - a.range); // far first
    for (const tg of ts) { if (tg.x < -140 || tg.x > W + 140 || tg.y < HH - 100 || tg.y > H + 80) continue; const s = tg.r / 24; if (tg.kind === 'plane') drawBiplane(tg.x, tg.y, s, tg.wobble, now); else drawBalloon(tg.x, tg.y, s, tg.wobble, now); }
  }
  function drawCrosshair(g) {
    const cx = Core.AIM_X, cy = HORIZON, pulse = 0.7 + 0.3 * Math.sin(performance.now() / 180);
    ctx.save(); ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.4; ctx.shadowColor = '#fde047'; ctx.shadowBlur = 8; ctx.globalAlpha = pulse;
    ctx.beginPath(); ctx.arc(cx, cy, 22, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - 38, cy); ctx.lineTo(cx - 12, cy); ctx.moveTo(cx + 12, cy); ctx.lineTo(cx + 38, cy); ctx.moveTo(cx, cy - 38); ctx.lineTo(cx, cy - 12); ctx.moveTo(cx, cy + 12); ctx.lineTo(cx, cy + 38); ctx.stroke();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, TAU); ctx.fill(); ctx.restore();
    // target lock arcs when any target inside aim assist radius
    const c = Core.counts(g); const near = c.targets.filter(tg => Math.hypot(tg.x - cx, tg.y - cy) <= tg.r + 18).sort((a, b) => a.range - b.range)[0];
    if (near && g.phase === 'playing') { ctx.save(); ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 2.5; ctx.setLineDash([7, 6]); ctx.beginPath(); ctx.arc(cx, cy, 32, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.font = `${p.big ? '900 24px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawHeader(g) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#172554'); hd.addColorStop(0.55, '#1e3a8a'); hd.addColorStop(1, '#0f172a'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#fbbf24'); line.addColorStop(0.5, '#f97316'); line.addColorStop(1, '#fef08a'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#f97316'; ctx.shadowBlur = 10; ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('baron.logo'), 20, 21); ctx.restore(); ctx.fillStyle = 'rgba(147, 197, 253, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('baron.logoSub'), 21, 43);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('baron.headerGoal'), { planes: g.planes, balloons: g.balloons }), 360, 19);
    // time bar
    const bw = 190, bx = 360 - bw / 2, by = 34; rr(bx, by, bw, 8, 4); ctx.fillStyle = 'rgba(254, 243, 199, 0.18)'; ctx.fill(); rr(bx, by, bw * clamp(g.timeLeft / Core.TIME_LIMIT, 0, 1), 8, 4); ctx.fillStyle = g.timeLeft < 10 ? '#fb7185' : '#fbbf24'; ctx.fill();
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fef3c7'; ctx.fillText(format(t('baron.headerScore'), { score: g.score }), W - 20, 13); ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('baron.headerTime'), { time: Math.ceil(g.timeLeft) }), W - 20, 27); ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('baron.headerKills'), { planes: g.planes, balloons: g.balloons }), W - 20, 41);
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 600, h = 86, x = (W - w) / 2, y = 258; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(12, 18, 40, 0.94)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(248, 113, 113, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#ef4444' : '#fbbf24'; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    state.bankDraw += (g.bank - state.bankDraw) * 0.2;
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now, g);
    // cockpit struts / frame corners for first-person feel
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(170, 505); ctx.moveTo(W, H); ctx.lineTo(550, 505); ctx.stroke();
    drawTargets(now, g); drawEffects(); ctx.restore(); drawCrosshair(g); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.4, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('baron.readyStatus'); if (g.phase === 'lost') return t('baron.lostStatus'); return format(t('baron.playingStatus'), { score: g.score, time: Math.ceil(g.timeLeft), planes: g.planes, balloons: g.balloons }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing', dirs = activeDirs(); Object.entries(btns).forEach(([k, b]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', playing && dirs[k]); } }); if (fireBtn) { fireBtn.disabled = !playing; } }
  function renderStats() {
    const g = state.game; updateButtons(); scoreEl.textContent = String(g.score); timeEl.textContent = `${Math.ceil(g.timeLeft)}s`; planesEl.textContent = String(g.planes); balloonsEl.textContent = String(g.balloons); bestEl.textContent = state.best === null ? t('baron.bestNone') : format(t('baron.bestLine'), { best: state.best });
    targetsEl.textContent = String(g.targets.length); aimEl.textContent = format(t('baron.aimFormat'), { yaw: Math.round(g.yaw * 57.3), pitch: Math.round(g.pitch * 57.3) }); accuracyEl.textContent = `${g.hits} / ${g.shots}`; accuracyEl.className = g.shots > 0 && g.hits === g.shots ? 'is-calm' : '';
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', len = state.game.log.length; if (state.logLang === lang && state.logLength === len) return; state.logLang = lang; state.logLength = len; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('baron.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('baron.readyTitle'); journeyText.textContent = t('baron.readyText'); journeyNext.textContent = t('baron.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('baron.readyTitle'); journeyText.textContent = t('baron.readyText'); journeyNext.textContent = t('baron.startRun'); }
    else { journeyTitle.textContent = t('baron.lostTitle'); journeyText.textContent = format(t('baron.lostText'), { score: g.score, best: state.best === null ? '—' : state.best, planes: g.planes, balloons: g.balloons }); journeyNext.textContent = t('baron.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 140) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.55 * (0.5 + Math.random() * 0.6), maxLife: 0.55, color, size: 2.6 * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big) { state.popups.push({ x: clamp(x, 100, W - 100), y: clamp(y, HH + 26, H - 26), text, color: color || '#fef08a', life: 0.95, maxLife: 0.95, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.4, maxLife: maxLife || 0.4, radius: radius || 10, speed: speed || 150 }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 150) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((ev) => {
      if (ev.type === 'shot') { burst(ev.x, ev.y, '#fef08a', 4, 80); }
      else if (ev.type === 'hit') { const plane = ev.kind === 'plane'; const col = plane ? '#fb7185' : '#fbbf24'; burst(ev.x, ev.y, col, plane ? 24 : 18, plane ? 230 : 180); burst(ev.x, ev.y, '#fef3c7', 10, 150); ring(ev.x, ev.y, plane ? 'rgba(251, 113, 133, ALPHA)' : 'rgba(251, 191, 36, ALPHA)', 0.48, Math.max(14, ev.radius * 0.7), 170); popup(ev.x, ev.y - 34, format(t(plane ? 'baron.hitPlanePopup' : 'baron.hitBalloonPopup'), { points: ev.points }), plane ? '#fecaca' : '#fef08a', plane); state.shakeUntil = Math.max(state.shakeUntil, now + (plane ? 160 : 90)); }
      else if (ev.type === 'pass') { if (ev.x > 40 && ev.x < W - 40 && ev.y > HH + 20 && ev.y < H - 30) popup(ev.x, ev.y - 20, t('baron.passPopup'), '#cbd5e1', false); }
      else if (ev.type === 'matchEnd') { syncBest(); burst(360, 330, '#fbbf24', 32, 220); state.banner = { title: t('baron.lostBanner'), sub: format(t('baron.lostBannerSub'), { score: ev.score }), until: now + 1900, lost: true }; renderAll(); window.setTimeout(() => { if (state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { keyDirs.clear(); ptrDirs.clear(); state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setAim(state.game, { left: false, right: false, up: false, down: false }); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') {
      Core.setAim(g, activeDirs()); state.acc += delta; let steps = 0;
      while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; }
      if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0;
    } else state.acc = 0;
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.bankDraw = 0; state.banner = { title: t('baron.bannerTitle'), sub: t('baron.bannerSub'), until: now + 1500, lost: false }; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doFire() { if (state.game.phase !== 'playing') return; Core.fire(state.game); renderStats(); }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; let dir = null; if (key === 'ArrowLeft' || key === 'a') dir = 'left'; else if (key === 'ArrowRight' || key === 'd') dir = 'right'; else if (key === 'ArrowUp' || key === 'w') dir = 'up'; else if (key === 'ArrowDown' || key === 's') dir = 'down';
    if (dir) { event.preventDefault(); keyDirs.set(key, dir); updateButtons(); return; }
    if (key === ' ' || key === 'x' || key === 'k') { event.preventDefault(); if (!event.repeat) doFire(); }
  });
  document.addEventListener('keyup', (event) => { keyDirs.delete(keyName(event.key)); updateButtons(); });
  window.addEventListener('blur', () => { clearInput(); updateButtons(); });
  Object.entries(btns).forEach(([dir, btn]) => { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; ptrDirs.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (ptrDirs.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); });
  if (fireBtn) { fireBtn.addEventListener('pointerdown', (event) => { event.preventDefault(); doFire(); }); fireBtn.addEventListener('click', (event) => { if (event.detail === 0) doFire(); }); }
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.RedBaronGame = { getState: () => state.game, getBest: () => state.best };
})();
