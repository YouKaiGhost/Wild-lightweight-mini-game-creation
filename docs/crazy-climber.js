(function () {
  const Core = window.CrazyClimberCore; if (!Core) return;
  const canvas = document.getElementById('climber-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('climber-journey'), journeyTitle = $('climber-journey-title'), journeyText = $('climber-journey-text'), journeyNext = $('climber-journey-next');
  const logEl = $('climber-log'), statusDot = $('climber-status-dot'), statusText = $('climber-status-text');
  const scoreEl = $('climber-score'), livesEl = $('climber-lives'), heightEl = $('climber-height'), nextEl = $('climber-next-hand'), bestEl = $('climber-best');
  const progressEl = $('climber-progress'), timeEl = $('climber-time'), newButton = $('climber-new');
  const moveL = $('climber-btn-left'), moveR = $('climber-btn-right'), handL = $('climber-grab-left'), handR = $('climber-grab-right');
  const W = Core.W, H = Core.H, HH = Core.HH, LX = Core.LANE_X, FH = Core.FLOOR_H, GY = Core.GROUND_Y, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-crazy-climber-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.25)', shakeUntil: 0, logLang: null, logLength: -1, lastGrab: 0, lastHand: '' };
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }

  function drawBuilding(now, g) {
    const sc = Core.scrollOf(g.grip), top = sc + 7.5;
    // sky
    const sky = ctx.createLinearGradient(0, HH, 0, H); sky.addColorStop(0, '#0f172a'); sky.addColorStop(0.5, '#1e3a8a'); sky.addColorStop(1, '#7c2d12'); ctx.fillStyle = sky; ctx.fillRect(0, HH, W, H - HH);
    for (let i = 0; i < 40; i += 1) { const sx = (i * 173 + 29) % W, sy = HH + 6 + ((i * 91) % 120); ctx.fillStyle = `rgba(226,232,240,${0.2 + 0.25 * Math.sin(now / 700 + i)})`; ctx.beginPath(); ctx.arc(sx, sy, 1.1, 0, TAU); ctx.fill(); }
    // distant skyline silhouettes
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'; for (let i = 0; i < 9; i += 1) { const bx = i * 86 - 20, bh = 90 + ((i * 53) % 120), by = H - bh - ((sc * 12) % 50); ctx.fillRect(bx, by, 64, bh + 80); }
    // building body
    const bx = 86, bw = 548; ctx.fillStyle = '#1f2937'; ctx.fillRect(bx, HH, bw, H - HH); ctx.fillStyle = 'rgba(255,255,255,0.035)'; for (let i = 0; i < 14; i += 1) ctx.fillRect(bx + 12 + i * 40, HH, 2, H - HH);
    // side walls
    ctx.fillStyle = '#111827'; ctx.fillRect(bx - 22, HH, 22, H - HH); ctx.fillRect(bx + bw, HH, 22, H - HH); ctx.fillStyle = 'rgba(148,163,184,0.25)'; ctx.fillRect(bx - 4, HH, 3, H - HH); ctx.fillRect(bx + bw + 1, HH, 3, H - HH);
    // floors
    const first = Math.floor(sc) - 1, last = Math.ceil(sc) + 7;
    for (let r = first; r <= last; r += 1) {
      if (r < 0 || r > 16) continue; const yFloor = GY - (r - sc) * FH; if (yFloor < HH - FH || yFloor > H + FH) continue;
      if (r === 16) {
        // roof slab & water tower
        ctx.fillStyle = '#475569'; ctx.fillRect(bx - 16, yFloor - 12, bw + 32, 14); ctx.fillStyle = '#94a3b8'; ctx.fillRect(bx - 16, yFloor - 12, bw + 32, 4);
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(495, yFloor - 12); ctx.lineTo(495, yFloor - 88); ctx.stroke(); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(466, yFloor - 66); ctx.lineTo(524, yFloor - 66); ctx.moveTo(474, yFloor - 50); ctx.lineTo(516, yFloor - 50); ctx.stroke(); ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(495, yFloor - 90, 5, 0, TAU); ctx.fill();
        ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = '#fde047'; ctx.shadowBlur = 14; ctx.fillStyle = '#fef08a'; ctx.font = '900 28px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('climber.roofSign'), 300, yFloor - 30); ctx.restore();
        continue;
      }
      if (r === 0) { ctx.fillStyle = '#0f172a'; ctx.fillRect(bx - 16, yFloor, bw + 32, 26); ctx.fillStyle = 'rgba(226,232,240,0.4)'; ctx.fillRect(bx - 16, yFloor, bw + 32, 3); } else { ctx.fillStyle = '#475569'; ctx.fillRect(bx - 8, yFloor - 5, bw + 16, 10); ctx.fillStyle = 'rgba(226,232,240,0.25)'; ctx.fillRect(bx - 8, yFloor - 5, bw + 16, 3); }
      for (let c = 0; c < 4; c += 1) {
        const wx = LX[c] - 32, wy = yFloor - FH + 14, ww = 64, wh = FH - 24; const lit = ((r * 7 + c * 13 + 3) % 5) < 2; rr(wx, wy, ww, wh, 5); ctx.fillStyle = '#0f172a'; ctx.fill(); ctx.fillStyle = lit ? 'rgba(253, 224, 71, 0.75)' : 'rgba(56, 189, 248, 0.18)'; rr(wx + 4, wy + 4, ww - 8, wh - 8, 3); ctx.fill(); ctx.strokeStyle = 'rgba(203,213,225,0.4)'; ctx.lineWidth = 2; ctx.strokeRect(wx + 4, wy + 4, ww - 8, wh - 8); ctx.beginPath(); ctx.moveTo(LX[c], wy + 4); ctx.lineTo(LX[c], wy + wh - 4); ctx.moveTo(wx + 4, wy + wh / 2); ctx.lineTo(wx + ww - 4, wy + wh / 2); ctx.stroke();
      }
    }
    void top;
  }
  function drawHazard(h, now, g) {
    const sc = Core.scrollOf(g.grip); if (h.pos > sc + 7.6 || h.pos < sc - 1.6) return; const x = h.x + Math.sin(now / 260 + h.wobble) * (h.kind === 'bird' ? 14 : 2), y = GY - (h.pos - sc) * FH;
    ctx.save(); ctx.translate(x, y);
    if (h.kind === 'pot') { ctx.rotate(Math.sin(now / 300 + h.wobble) * 0.18); ctx.shadowColor = '#fb923c'; ctx.shadowBlur = 10; ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.moveTo(-17, -4); ctx.lineTo(17, -4); ctx.lineTo(12, 22); ctx.lineTo(-12, 22); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.ellipse(-11, -14, 12, 7, -0.5, 0, TAU); ctx.ellipse(11, -14, 12, 7, 0.5, 0, TAU); ctx.ellipse(0, -20, 9, 7, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(0, -20, 4, 0, TAU); ctx.fill(); }
    else { ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 10; ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.ellipse(0, 0, 22, 11, Math.sin(now / 160 + h.wobble) * 0.3, 0, TAU); ctx.fill(); ctx.fillStyle = '#94a3b8'; const flap = Math.sin(now / 60 + h.wobble) * 14; ctx.beginPath(); ctx.moveTo(-4, -4); ctx.quadraticCurveTo(-26, -12 - flap, -34, -2 - flap); ctx.quadraticCurveTo(-18, 2, -4, 4); ctx.fill(); ctx.beginPath(); ctx.moveTo(4, -4); ctx.quadraticCurveTo(26, -12 - flap, 34, -2 - flap); ctx.quadraticCurveTo(18, 2, 4, 4); ctx.fill(); ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(31, 3); ctx.lineTo(20, 5); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(13, -2, 2.2, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function drawClimber(now, g) {
    const sc = Core.scrollOf(g.grip), x = LX[g.lane], yHold = GY - (g.grip - sc) * FH; const blink = g.invuln > 0 && Math.floor(now / 80) % 2 === 0; const sinceGrab = now - state.lastGrab; const reach = sinceGrab < 230 ? Math.sin((sinceGrab / 230) * Math.PI) : 0; const reachingHand = g.nextHand;
    ctx.save(); ctx.translate(x, yHold); if (blink) ctx.globalAlpha = 0.42;
    // shadow / feet
    ctx.fillStyle = 'rgba(15,23,42,0.35)'; ctx.beginPath(); ctx.ellipse(0, 6, 22, 5, 0, 0, TAU); ctx.fill();
    // legs
    ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 9; ctx.lineCap = 'round'; const step = Math.sin(now / 220) * 4; ctx.beginPath(); ctx.moveTo(-7, -8); ctx.lineTo(-9 + step, 30); ctx.moveTo(7, -8); ctx.lineTo(9 - step, 30); ctx.stroke(); ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-12 + step, 35); ctx.lineTo(-3 + step, 35); ctx.moveTo(3 - step, 35); ctx.lineTo(12 - step, 35); ctx.stroke();
    // torso
    ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2; rr(-14, -36, 28, 32, 9); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fde68a'; rr(-14, -24, 28, 5, 2); ctx.fill();
    // head
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -48, 11, 0, TAU); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(0, -56, 11.5, Math.PI, TAU); ctx.fill(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-4, -48, 1.7, 0, TAU); ctx.arc(4, -48, 1.7, 0, TAU); ctx.fill();
    // arms reaching up toward windows
    const leftUp = reachingHand === 'left' ? 16 + reach * 16 : 20 + Math.sin(now / 190) * 3; const rightUp = reachingHand === 'right' ? 16 + reach * 16 : 20 + Math.sin(now / 190 + 2) * 3; ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-12, -30); ctx.quadraticCurveTo(-30, -44, -25, -52 - leftUp); ctx.stroke(); ctx.beginPath(); ctx.moveTo(12, -30); ctx.quadraticCurveTo(30, -44, 25, -52 - rightUp); ctx.stroke(); ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(-25, -54 - leftUp, 5.5, 0, TAU); ctx.arc(25, -54 - rightUp, 5.5, 0, TAU); ctx.fill();
    // next-hand hint
    ctx.save(); ctx.globalAlpha = 0.85; ctx.fillStyle = reachingHand === 'left' ? '#38bdf8' : '#fb923c'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(t(reachingHand === 'left' ? 'climber.leftHandShort' : 'climber.rightHandShort'), reachingHand === 'left' ? -28 : 28, -74 - reach * 8); ctx.restore();
    ctx.restore();
    if (g.invuln > 0) { ctx.save(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.arc(x, yHold - 20, 42, now / 250, now / 250 + TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
  }
  function drawHeader(g) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#172554'); hd.addColorStop(0.55, '#1e3a8a'); hd.addColorStop(1, '#0f172a'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#38bdf8'); line.addColorStop(0.5, '#f472b6'); line.addColorStop(1, '#fde047'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#f472b6'; ctx.shadowBlur = 10; ctx.fillStyle = '#fdf4ff'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('climber.logo'), 20, 21); ctx.restore(); ctx.fillStyle = 'rgba(147, 197, 253, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('climber.logoSub'), 21, 43);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; const nextName = t(g.nextHand === 'left' ? 'climber.handLeft' : 'climber.handRight'); ctx.fillText(format(t('climber.headerGoal'), { pct: Math.round(Core.counts(g).progress * 100), hand: nextName }), 360, 19);
    const bw = 190, bx = 360 - bw / 2, by = 35; rr(bx, by, bw, 8, 4); ctx.fillStyle = 'rgba(226,232,240,0.18)'; ctx.fill(); rr(bx, by, bw * Core.counts(g).progress, 8, 4); ctx.fillStyle = '#fbbf24'; ctx.fill();
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fef3c7'; ctx.fillText(format(t('climber.headerScore'), { score: g.score }), W - 20, 13); ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('climber.headerLives'), { lives: g.lives }), W - 20, 27); ctx.fillStyle = '#a5f3fc'; ctx.fillText(format(t('climber.headerHeight'), { grip: g.grip }), W - 20, 41);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.font = `${p.big ? '900 24px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 600, h = 86, x = (W - w) / 2, y = 268; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(8, 14, 30, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(251, 113, 133, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#fb7185' : '#fde047'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBuilding(now, g); for (const h of Core.counts(g).hazards) drawHazard(h, now, g); drawClimber(now, g); drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.45, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('climber.readyStatus'); if (g.phase === 'won') return t('climber.wonStatus'); if (g.phase === 'lost') return t('climber.lostStatus'); return format(t('climber.playingStatus'), { grip: g.grip, hand: t(g.nextHand === 'left' ? 'climber.handLeft' : 'climber.handRight'), lives: g.lives }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing'; [moveL, moveR, handL, handR].forEach(b => { if (b) b.disabled = !playing; }); }
  function renderStats() {
    const g = state.game, c = Core.counts(g); updateButtons(); scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); heightEl.textContent = `${g.grip} / 16`; nextEl.textContent = t(g.nextHand === 'left' ? 'climber.handLeft' : 'climber.handRight'); nextEl.className = g.nextHand === 'left' ? 'is-calm' : 'is-warn'; bestEl.textContent = state.best === null ? t('climber.bestNone') : format(t('climber.bestLine'), { best: state.best }); progressEl.textContent = `${Math.round(c.progress * 100)}%`; progressEl.className = c.progress > 0 ? 'is-calm' : ''; timeEl.textContent = `${Math.floor(g.time)}s`;
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', log = state.game.log, len = log.length, lastEntry = log[len - 1], sig = lang + '|' + len + '|' + (lastEntry ? lastEntry.key : ''); if (state.logSig === sig) return; state.logSig = sig; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('climber.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('climber.readyTitle'); journeyText.textContent = t('climber.readyText'); journeyNext.textContent = t('climber.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('climber.readyTitle'); journeyText.textContent = t('climber.readyText'); journeyNext.textContent = t('climber.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('climber.wonTitle'); journeyText.textContent = format(t('climber.wonText'), { score: g.score, best }); journeyNext.textContent = t('climber.playAgain'); }
    else { journeyTitle.textContent = t('climber.lostTitle'); journeyText.textContent = format(t('climber.lostText'), { score: g.score, best, grip: g.grip }); journeyNext.textContent = t('climber.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 130) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 * (0.5 + Math.random() * 0.6), maxLife: 0.5, color, size: 2.4 * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 90, W - 90), y: clamp(y, HH + 26, H - 26), text, color: color || '#fef08a', life: life || 0.85, maxLife: life || 0.85, big: !!big }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 70 * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.popups.forEach(p => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      const c = Core.counts(g), px = LX[ev.lane !== undefined ? ev.lane : g.lane];
      if (ev.type === 'grab') { state.lastGrab = now; state.lastHand = ev.hand; burst(ev.x, ev.y - 62, ev.hand === 'left' ? '#38bdf8' : '#fb923c', 5, 70); popup(ev.x, ev.y - 96, format(t('climber.grabPopup'), { points: Core.GRAB_POINTS }), '#fef08a', false, 0.55); }
      else if (ev.type === 'hit') { const y = GY - (ev.grip - c.scroll) * FH - 30; burst(px, y, '#fb7185', 24, 210); burst(px, y, '#fde68a', 10, 150); popup(W / 2, 470, t('climber.hitPopup'), '#fecaca', true, 1.05); state.flashUntil = now + 230; state.flashColor = 'rgba(251, 113, 133, 0.25)'; state.shakeUntil = now + 340; }
      else if (ev.type === 'matchEnd') { syncBest(); const y = 300; if (ev.won) { burst(px, y, '#fde047', 40, 260); burst(px, y, '#38bdf8', 24, 210); state.banner = { title: t('climber.winBanner'), sub: format(t('climber.winBannerSub'), { score: ev.score }), until: now + 2100, lost: false }; state.flashUntil = now + 240; state.flashColor = 'rgba(253, 224, 71, 0.22)'; } else { burst(px, 520, '#fb7185', 30, 230); state.banner = { title: t('climber.lostBanner'), sub: format(t('climber.lostBannerSub'), { score: ev.score }), until: now + 1900, lost: true }; } renderAll(); window.setTimeout(() => { if (state.game.phase !== 'playing') scrollJourney(); }, 40); }
    });
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') { state.acc += delta; let steps = 0; while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; } if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; } else state.acc = 0;
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.lastGrab = 0; state.lastHand = ''; state.particles = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; state.banner = { title: t('climber.bannerTitle'), sub: t('climber.bannerSub'), until: now + 1500, lost: false }; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doMove(dir) { if (Core.move(state.game, dir)) { const now = performance.now(); const b = dir === 'left' ? moveL : moveR; if (b) { b.classList.add('is-active'); window.setTimeout(() => b.classList.remove('is-active'), 110); } renderStats(); void now; } }
  function doGrab(hand) { const ok = Core.grab(state.game, hand); if (ok) { const ev = Core.update(state.game, 0.0001); if (ev.length) handleEvents(ev); renderStatus(); renderStats(); } return ok; }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; if (key === 'ArrowLeft' || key === 'a') { event.preventDefault(); doMove('left'); return; } if (key === 'ArrowRight' || key === 'd') { event.preventDefault(); doMove('right'); return; }
    if (key === 'q' || key === 'z' || key === 'j') { event.preventDefault(); if (!event.repeat) doGrab('left'); return; } if (key === 'e' || key === 'x' || key === 'l') { event.preventDefault(); if (!event.repeat) doGrab('right'); }
  });
  function bindTap(btn, action) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; btn.classList.add('is-active'); window.setTimeout(() => btn.classList.remove('is-active'), 120); canvas.focus({ preventScroll: true }); action(); }); btn.addEventListener('click', (event) => { if (event.detail === 0 && state.game.phase === 'playing') action(); }); }
  bindTap(moveL, () => doMove('left')); bindTap(moveR, () => doMove('right')); bindTap(handL, () => doGrab('left')); bindTap(handR, () => doGrab('right'));
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.CrazyClimberGame = { getState: () => state.game, getBest: () => state.best };
})();
