(function () {
  const Core = window.StampedeCore; if (!Core) return;
  const canvas = document.getElementById('stampede-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('stampede-journey'), journeyTitle = $('stampede-journey-title'), journeyText = $('stampede-journey-text'), journeyNext = $('stampede-journey-next');
  const logEl = $('stampede-log'), statusDot = $('stampede-status-dot'), statusText = $('stampede-status-text');
  const scoreEl = $('stampede-score'), livesEl = $('stampede-lives'), ropedEl = $('stampede-roped'), escapedEl = $('stampede-escaped'), bestEl = $('stampede-best');
  const laneEl = $('stampede-lane'), herdEl = $('stampede-herd'), lassoEl = $('stampede-lasso-status'), newButton = $('stampede-new');
  const upBtn = $('stampede-btn-up'), downBtn = $('stampede-btn-down'), lassoBtn = $('stampede-lasso');
  const W = Core.W, H = Core.H, HH = Core.HH, LANES = Core.LANES, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-stampede-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, laneY: LANES[2], particles: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.25)', shakeUntil: 0, logLang: null, logLength: -1, lastLaneMove: 0 };
  const lassoHeld = new Set(), lassoPulse = { until: 0 };
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }

  function drawBackdrop(now, g) {
    const sky = ctx.createLinearGradient(0, HH, 0, 264); sky.addColorStop(0, '#fb923c'); sky.addColorStop(0.45, '#fbbf24'); sky.addColorStop(1, '#fef3c7'); ctx.fillStyle = sky; ctx.fillRect(0, HH, W, 210);
    const sx = 555, sy = 150; const sg = ctx.createRadialGradient(sx, sy, 6, sx, sy, 86); sg.addColorStop(0, 'rgba(255, 251, 235, 0.95)'); sg.addColorStop(0.32, 'rgba(253, 224, 71, 0.85)'); sg.addColorStop(1, 'rgba(251, 146, 60, 0)'); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, 86, 0, TAU); ctx.fill(); ctx.fillStyle = '#fffbeb'; ctx.beginPath(); ctx.arc(sx, sy, 27, 0, TAU); ctx.fill();
    // mesa silhouettes
    ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.moveTo(0, 264); ctx.lineTo(0, 218); ctx.lineTo(70, 208); ctx.lineTo(110, 190); ctx.lineTo(170, 190); ctx.lineTo(182, 214); ctx.lineTo(300, 222); ctx.lineTo(360, 238); ctx.lineTo(470, 232); ctx.lineTo(545, 208); ctx.lineTo(640, 210); ctx.lineTo(720, 225); ctx.lineTo(720, 264); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(120, 53, 15, 0.45)'; ctx.fillRect(0, 258, W, 8);
    // field
    const field = ctx.createLinearGradient(0, 264, 0, H); field.addColorStop(0, '#65a30d'); field.addColorStop(0.5, '#4d7c0f'); field.addColorStop(1, '#365314'); ctx.fillStyle = field; ctx.fillRect(0, 264, W, H - 264);
    // dirt trails per lane
    LANES.forEach((y, i) => { const gr = ctx.createLinearGradient(0, y - 37, 0, y + 45); gr.addColorStop(0, 'rgba(161, 98, 7, 0)'); gr.addColorStop(0.25, 'rgba(180, 83, 9, 0.58)'); gr.addColorStop(0.75, 'rgba(146, 64, 14, 0.58)'); gr.addColorStop(1, 'rgba(161, 98, 7, 0)'); ctx.fillStyle = gr; ctx.fillRect(0, y - 37, W, 82); ctx.strokeStyle = 'rgba(254, 240, 138, 0.13)'; ctx.lineWidth = 1.4; ctx.setLineDash([14, 20]); ctx.lineDashOffset = -((g.time * g.speed * 0.5) % 34); ctx.beginPath(); ctx.moveTo(0, y + 34); ctx.lineTo(W, y + 34); ctx.stroke(); ctx.setLineDash([]); });
    // moving fence posts at horizon edge
    const scroll = (g.time * g.speed * 0.55) % 96; ctx.fillStyle = 'rgba(69, 26, 3, 0.55)'; for (let x = -scroll; x < W + 96; x += 96) { ctx.fillRect(x, 266, 5, 25); ctx.fillRect(x + 62, 266, 5, 25); ctx.fillRect(x, 274, 67, 3); } ctx.fillStyle = 'rgba(254, 240, 138, 0.22)'; for (let x = 40 - ((g.time * g.speed * 0.3) % 140); x < W + 140; x += 140) { ctx.beginPath(); ctx.ellipse(x, 305, 26, 5, 0, 0, TAU); ctx.fill(); }
    // speed dust at player
    if (g.phase === 'playing' && g.speed > 140) { for (let i = 0; i < 4; i += 1) { ctx.fillStyle = `rgba(254, 243, 199, ${0.12 + 0.08 * Math.sin(now / 130 + i)})`; ctx.beginPath(); ctx.ellipse(60 + ((g.time * 260 + i * 53) % 80), LANES[i] + 26, 20, 5, 0, 0, TAU); ctx.fill(); } }
  }
  function drawCow(e, now) {
    const x = e.x, y = e.y + Math.sin(e.bob) * 2, amber = e.kind === 'golden', bull = e.kind === 'bull';
    const body = amber ? '#facc15' : bull ? '#1f2937' : '#fefce8', shade = amber ? '#b45309' : bull ? '#0f172a' : '#d6d3d1';
    ctx.save(); ctx.translate(x, y);
    if (amber) { ctx.save(); ctx.shadowColor = '#fde047'; ctx.shadowBlur = 16; ctx.fillStyle = 'rgba(253, 224, 71, 0.22)'; ctx.beginPath(); ctx.arc(0, 0, 39, 0, TAU); ctx.fill(); ctx.restore(); }
    // legs (running)
    const ph = Math.sin(e.bob * 1.8) * 9; ctx.strokeStyle = shade; ctx.lineWidth = 5; ctx.lineCap = 'round'; for (const [lx, dir] of [[-16, 1], [-8, -1], [13, -1], [21, 1]]) { ctx.beginPath(); ctx.moveTo(lx, 10); ctx.lineTo(lx + dir * ph, 30); ctx.stroke(); }
    // tail
    ctx.strokeStyle = shade; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(28, -7); ctx.quadraticCurveTo(42, -16 + Math.sin(now / 190 + e.id) * 5, 37, 4); ctx.stroke();
    // body
    ctx.fillStyle = body; ctx.strokeStyle = bull ? '#475569' : amber ? '#92400e' : '#a8a29e'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(0, 0, 29, 17, 0, 0, TAU); ctx.fill(); ctx.stroke();
    // head (facing left)
    ctx.beginPath(); ctx.ellipse(-32, -5, 14, 11, -0.2, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(-36, -8, 2.2, 0, TAU); ctx.fill(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-35, -8, 1.1, 0, TAU); ctx.fill();
    if (bull) { ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(-39, -14); ctx.quadraticCurveTo(-49, -24, -39, -27); ctx.moveTo(-28, -15); ctx.quadraticCurveTo(-24, -27, -14, -22); ctx.stroke(); ctx.fillStyle = 'rgba(248, 113, 113, 0.45)'; ctx.beginPath(); ctx.arc(-38, -3, 4, 0, TAU); ctx.fill(); }
    else { ctx.fillStyle = shade; ctx.beginPath(); ctx.ellipse(-5, -3, 9, 6, 0.3, 0, TAU); ctx.fill(); }
    // ears
    ctx.fillStyle = body; ctx.strokeStyle = shade; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-25, -14); ctx.lineTo(-19, -23); ctx.lineTo(-16, -13); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function drawPlayer(now, g) {
    const y = state.laneY, x = Core.PLAYER_X, blink = g.invuln > 0 && Math.floor(now / 85) % 2 === 0; ctx.save(); ctx.translate(x, y); if (blink) ctx.globalAlpha = 0.42;
    const bounce = g.phase === 'playing' ? Math.abs(Math.sin(now / 95)) * -5 : 0; ctx.translate(0, bounce);
    // horse legs
    const gallop = Math.sin(now / 72) * 13; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 7; ctx.lineCap = 'round'; for (const [lx, dir] of [[-20, 1], [-11, -1], [17, -1], [28, 1]]) { ctx.beginPath(); ctx.moveTo(lx, 17); ctx.lineTo(lx + dir * gallop, 45); ctx.stroke(); }
    // tail
    ctx.strokeStyle = '#451a03'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(40, -8); ctx.quadraticCurveTo(58, -2 + Math.sin(now / 90) * 7, 52, 17); ctx.stroke();
    // horse body
    ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(4, 0, 39, 23, 0, 0, TAU); ctx.fill(); ctx.stroke();
    // neck + head facing right
    ctx.beginPath(); ctx.moveTo(26, -14); ctx.lineTo(44, -43); ctx.lineTo(62, -38); ctx.lineTo(48, -6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(61, -39, 16, 10, 0.35, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(67, -42, 2.3, 0, TAU); ctx.fill(); ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(67, -42, 1.1, 0, TAU); ctx.fill(); ctx.strokeStyle = '#451a03'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(45, -48); ctx.lineTo(48, -58); ctx.lineTo(54, -49); ctx.closePath(); ctx.fillStyle = '#b45309'; ctx.fill(); ctx.stroke();
    // saddle + cowboy
    ctx.fillStyle = '#7c2d12'; rr(-13, -19, 28, 9, 4); ctx.fill(); ctx.fillStyle = '#1d4ed8'; rr(-8, -44, 13, 28, 5); ctx.fill(); // legs
    ctx.fillStyle = '#dc2626'; rr(-11, -61, 20, 23, 7); ctx.fill(); // torso
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(4, -52); ctx.lineTo(23, -40); ctx.stroke(); // arm
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -68, 10, 0, TAU); ctx.fill(); // head
    ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.ellipse(0, -79, 24, 6, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, -86, 13, 9, 0, 0, TAU); ctx.fill(); // hat
    ctx.restore();
    // lasso rope
    if (g.lassoActive > 0) { const p = 1 - g.lassoActive / Core.LASSO_TIME; const reach = 36 + p * 155; const lx = x + reach, ly = y - 22 - Math.sin(p * Math.PI) * 10; ctx.save(); ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 3.2; ctx.shadowColor = '#fde047'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.moveTo(x + 22, y - 38); ctx.quadraticCurveTo(x + reach * 0.55, y - 66 - Math.sin(p * Math.PI) * 16, lx, ly); ctx.stroke(); ctx.beginPath(); ctx.ellipse(lx, ly, 8 + p * 17, 14 + p * 8, 0.2, 0, TAU); ctx.stroke(); ctx.restore(); }
  }
  function drawHeader(g) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#431407'); hd.addColorStop(0.6, '#7c2d12'); hd.addColorStop(1, '#451a03'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH);
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(0, HH - 2, W, 2); ctx.save(); ctx.shadowColor = '#f59e0b'; ctx.shadowBlur = 10; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('stampede.logo'), 20, 21); ctx.restore();
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(253, 186, 116, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('stampede.logoSub'), 21, 43);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('stampede.headerGoal'), { roped: g.roped, speed: Math.round(g.speed * 1.4) }), 360, 19);
    // lasso meter
    const rw = 180, rx = 270, ry = 36; rr(rx, ry, rw, 8, 4); ctx.fillStyle = 'rgba(254, 243, 199, 0.18)'; ctx.fill(); const cool = clamp(1 - g.lassoCooldown / Core.LASSO_COOLDOWN, 0, 1); rr(rx, ry, rw * cool, 8, 4); ctx.fillStyle = g.lassoActive > 0 ? '#fef08a' : '#fb923c'; ctx.fill();
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fef3c7'; ctx.fillText(format(t('stampede.headerScore'), { score: g.score }), W - 20, 13); ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('stampede.headerLives'), { lives: g.lives }), W - 20, 27); ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('stampede.headerRoped'), { roped: g.roped }), W - 20, 41);
  }
  function drawEffects() {
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.7); ctx.font = `${p.big ? '900 24px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(28, 12, 4, 0.92)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 240); const w = 600, h = 84, x = (W - w) / 2, y = 270; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(40, 18, 6, 0.94)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(248, 113, 113, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#ef4444' : '#fbbf24'; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fffbeb'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 31); ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 58); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now, g); g.herd.forEach(e => drawCow(e, now)); drawPlayer(now, g); drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.45, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function laneText(g) { return format(t('stampede.laneValue'), { lane: g.lane + 1 }); }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('stampede.readyStatus'); if (g.phase === 'lost') return t('stampede.lostStatus'); return format(t('stampede.playingStatus'), { score: g.score, lives: g.lives, roped: g.roped }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing'; [upBtn, downBtn, lassoBtn].forEach((b) => { if (b) b.disabled = !playing; }); }
  function renderStats() {
    const g = state.game; updateButtons(); scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); ropedEl.textContent = String(g.roped); escapedEl.textContent = String(g.escaped);
    laneEl.textContent = laneText(g); laneEl.className = g.lane === 0 || g.lane === 3 ? 'is-warn' : 'is-calm'; herdEl.textContent = String(g.herd.length);
    lassoEl.textContent = g.phase === 'playing' && g.lassoCooldown > 0 ? t('stampede.lassoWait') : t('stampede.lassoReady'); lassoEl.className = g.phase === 'playing' && g.lassoCooldown > 0 ? '' : 'is-calm';
    bestEl.textContent = state.best === null ? t('stampede.bestNone') : format(t('stampede.bestLine'), { best: state.best });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', len = state.game.log.length; if (state.logLang === lang && state.logLength === len) return; state.logLang = lang; state.logLength = len; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('stampede.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; const k = en.key === 'stampede.rope' && en.values && en.values.golden ? 'stampede.ropeGolden' : en.key; p.textContent = format(t(k), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('stampede.readyTitle'); journeyText.textContent = t('stampede.readyText'); journeyNext.textContent = t('stampede.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('stampede.readyTitle'); journeyText.textContent = t('stampede.readyText'); journeyNext.textContent = t('stampede.startRun'); }
    else { journeyTitle.textContent = t('stampede.lostTitle'); journeyText.textContent = format(t('stampede.lostText'), { score: g.score, best: state.best === null ? '—' : state.best, roped: g.roped }); journeyNext.textContent = t('stampede.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 120) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 28, life: 0.55 * (0.5 + Math.random() * 0.6), maxLife: 0.55, color, size: 2.4 * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big) { state.popups.push({ x: clamp(x, 110, W - 110), y: clamp(y, HH + 26, H - 26), text, color: color || '#fef08a', life: 1, maxLife: 1, big: !!big }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.popups.forEach(p => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'lasso') { burst(Core.PLAYER_X + 40, state.laneY - 24, '#fef3c7', 5, 70); }
      else if (ev.type === 'rope') { const gold = ev.kind === 'golden'; burst(ev.x, ev.y, gold ? '#fde047' : '#fefce8', gold ? 24 : 16, gold ? 220 : 170); burst(ev.x, ev.y, '#fbbf24', 8, 130); popup(ev.x, ev.y - 34, format(t('stampede.ropePopup'), { points: ev.points }), gold ? '#fde047' : '#fefce8', gold); state.shakeUntil = Math.max(state.shakeUntil, now + (gold ? 150 : 80)); }
      else if (ev.type === 'hit') { burst(ev.x, ev.y, '#fca5a5', 26, 220); burst(ev.x, ev.y, '#fde68a', 12, 160); popup(W / 2, 470, t('stampede.hitPopup'), '#fecaca', true); state.flashUntil = now + 240; state.flashColor = 'rgba(248, 113, 113, 0.28)'; state.shakeUntil = now + 360; }
      else if (ev.type === 'escape') { popup(ev.x + 90, ev.y - 30, t('stampede.escapePopup'), '#fecaca', false); state.flashUntil = now + 200; state.flashColor = 'rgba(248, 113, 113, 0.22)'; state.shakeUntil = now + 240; }
      else if (ev.type === 'matchEnd') { syncBest(); burst(Core.PLAYER_X, state.laneY, '#fca5a5', 30, 220); state.banner = { title: t('stampede.lostBanner'), sub: format(t('stampede.lostBannerSub'), { score: ev.score, roped: ev.roped }), until: now + 1900, lost: true }; renderAll(); window.setTimeout(() => { if (state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { lassoHeld.clear(); lassoPulse.until = 0; state.acc = 0; }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    state.laneY += (LANES[g.lane] - state.laneY) * Math.min(1, delta * 18);
    if (g.phase === 'playing') {
      if (lassoHeld.size > 0 || performance.now() < lassoPulse.until) Core.lasso(g);
      state.acc += delta; let steps = 0;
      while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; }
      if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0;
    } else state.acc = 0;
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.laneY = LANES[state.game.lane]; state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.banner = { title: t('stampede.bannerTitle'), sub: t('stampede.bannerSub'), until: now + 1500, lost: false }; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function moveLane(dir) { const now = performance.now(); if (now - state.lastLaneMove < 120) return; if (Core.move(state.game, dir)) { state.lastLaneMove = now; burst(Core.PLAYER_X - 24, state.laneY + 28, '#fde68a', 4, 60); renderStats(); } }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; if (key === 'ArrowUp' || key === 'w') { event.preventDefault(); if (!event.repeat || performance.now() - state.lastLaneMove >= 140) moveLane('up'); return; }
    if (key === 'ArrowDown' || key === 's') { event.preventDefault(); if (!event.repeat || performance.now() - state.lastLaneMove >= 140) moveLane('down'); return; }
    if (key === ' ' || key === 'x' || key === 'k') { event.preventDefault(); lassoHeld.add(event.key === ' ' ? 'Space' : key); }
  });
  document.addEventListener('keyup', (event) => { const key = keyName(event.key); if (key === ' ' || key === 'x' || key === 'k') lassoHeld.delete(event.key === ' ' ? 'Space' : key); });
  window.addEventListener('blur', () => { clearInput(); });
  function pressButton(btn, action) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; btn.classList.add('is-active'); window.setTimeout(() => btn.classList.remove('is-active'), 130); canvas.focus({ preventScroll: true }); action(); }); btn.addEventListener('click', (event) => { if (event.detail === 0 && state.game.phase === 'playing') action(); }); }
  pressButton(upBtn, () => moveLane('up')); pressButton(downBtn, () => moveLane('down')); pressButton(lassoBtn, () => { lassoPulse.until = performance.now() + 120; });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.StampedeGame = { getState: () => state.game, getBest: () => state.best };
})();
