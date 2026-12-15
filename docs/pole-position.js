(function () {
  const Core = window.PolePositionCore;
  if (!Core) return;
  const canvas = document.getElementById('pole-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('pole-journey'), journeyTitle = $('pole-journey-title'), journeyText = $('pole-journey-text'), journeyNext = $('pole-journey-next');
  const logEl = $('pole-log'), statusDot = $('pole-status-dot'), statusText = $('pole-status-text');
  const scoreEl = $('pole-score'), stageEl = $('pole-stage'), speedEl = $('pole-speed'), timeEl = $('pole-time'), distanceEl = $('pole-distance'), livesEl = $('pole-lives'), bestEl = $('pole-best');
  const newButton = $('pole-new');
  const btnLeft = $('pole-left'), btnRight = $('pole-right'), btnGas = $('pole-gas'), btnBrake = $('pole-brake');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-pole-position-best';
  const HORIZON = 238, PERSP = 0.0045, BAND = 160, CURVE_BEND = 140, CAR_Y = 548;
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1,
    touchSteer: null, touchPedal: null, dustTimer: 0
  };
  const steerStack = [], pedalStack = [];
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function roadP(y) { return clamp((y - HORIZON) / (H - HORIZON), 0, 1); }
  function roadHalf(y) { return 16 + 312 * Math.pow(roadP(y), 1.25); }
  function roadCenter(y, curve) { const p = roadP(y); return W / 2 + curve * CURVE_BEND * Math.pow(1 - p, 1.6); }
  function screenY(dAhead) { return HORIZON + (H - HORIZON) / (1 + Math.max(0, dAhead) * PERSP); }
  function drawSky(game, now) {
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, HORIZON + 20); sky.addColorStop(0, '#111a44'); sky.addColorStop(0.55, '#3b2a72'); sky.addColorStop(0.85, '#c2417a'); sky.addColorStop(1, '#fb923c'); ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, HORIZON - HEADER_H + 20);
    // sun
    const sunY = HORIZON - 28; const sg = ctx.createRadialGradient(540, sunY, 4, 540, sunY, 62); sg.addColorStop(0, '#fef08a'); sg.addColorStop(0.55, '#fbbf24'); sg.addColorStop(1, 'rgba(251, 146, 60, 0)'); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(540, sunY, 62, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(540, sunY, 26, 0, Math.PI * 2); ctx.fill();
    // clouds
    for (let i = 0; i < 5; i += 1) { const x = ((i * 173 + now / 60) % (W + 180)) - 90, y = HEADER_H + 26 + (i * 31) % 88; ctx.fillStyle = `rgba(253, 224, 171, ${0.12 + (i % 2) * 0.06})`; ctx.beginPath(); ctx.ellipse(x, y, 48, 12, 0, 0, Math.PI * 2); ctx.ellipse(x + 26, y - 8, 30, 10, 0, 0, Math.PI * 2); ctx.fill(); }
    // mountains
    ctx.fillStyle = '#2a1d53'; ctx.beginPath(); ctx.moveTo(0, HORIZON); ctx.lineTo(70, HORIZON - 56); ctx.lineTo(150, HORIZON - 22); ctx.lineTo(250, HORIZON - 78); ctx.lineTo(340, HORIZON - 30); ctx.lineTo(440, HORIZON - 66); ctx.lineTo(540, HORIZON - 20); ctx.lineTo(640, HORIZON - 50); ctx.lineTo(W, HORIZON - 12); ctx.lineTo(W, HORIZON + 4); ctx.lineTo(0, HORIZON + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(251, 146, 60, 0.16)'; ctx.beginPath(); ctx.moveTo(0, HORIZON); ctx.lineTo(0, HORIZON - 16); ctx.lineTo(80, HORIZON - 40); ctx.lineTo(160, HORIZON - 8); ctx.lineTo(250, HORIZON - 36); ctx.lineTo(340, HORIZON - 6); ctx.lineTo(440, HORIZON - 26); ctx.lineTo(560, HORIZON); ctx.closePath(); ctx.fill();
    // grandstands/distant glow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)'; for (let x = 0; x < W; x += 42) { ctx.fillRect(x, HORIZON - 10, 28, 10); } ctx.fillStyle = 'rgba(253, 224, 71, 0.5)'; for (let x = 8; x < W; x += 42) { ctx.fillRect(x, HORIZON - 8, 3, 2); ctx.fillRect(x + 14, HORIZON - 7, 3, 2); }
  }
  function drawRoad(game) {
    const curve = Core.curveAt(game);
    const dist = game.player.distance;
    // grass
    const grass = ctx.createLinearGradient(0, HORIZON, 0, H); grass.addColorStop(0, '#1a6b3c'); grass.addColorStop(0.5, '#14532d'); grass.addColorStop(1, '#08301c'); ctx.fillStyle = grass; ctx.fillRect(0, HORIZON, W, H - HORIZON);
    // grass tonal bands aligned with road bands for speed feel
    const base = Math.floor(dist / BAND);
    for (let k = base + 46; k >= base; k -= 1) {
      const d0 = k * BAND - dist, d1 = (k + 1) * BAND - dist;
      if (d1 <= 0) continue; if (d0 > 2800) continue;
      const yFar = screenY(Math.max(0, d0)), yNear = screenY(Math.max(0, d1));
      if (yNear - yFar < 0.4) continue;
      // grass stripe
      if (k % 2 === 0) { ctx.fillStyle = 'rgba(255, 255, 255, 0.035)'; ctx.fillRect(0, yFar, W, yNear - yFar + 0.5); }
      // road band
      const cFar = roadCenter(yFar, curve), cNear = roadCenter(yNear, curve), hFar = roadHalf(yFar), hNear = roadHalf(yNear);
      ctx.fillStyle = k % 2 === 0 ? '#465368' : '#3d495c';
      ctx.beginPath(); ctx.moveTo(cFar - hFar, yFar); ctx.lineTo(cFar + hFar, yFar); ctx.lineTo(cNear + hNear, yNear); ctx.lineTo(cNear - hNear, yNear); ctx.closePath(); ctx.fill();
      // curbs
      const curbWFar = Math.max(2.5, hFar * 0.075), curbWNear = Math.max(2.5, hNear * 0.075);
      ctx.fillStyle = k % 2 === 0 ? '#f8fafc' : '#ef4444';
      ctx.beginPath(); ctx.moveTo(cFar - hFar - curbWFar, yFar); ctx.lineTo(cFar - hFar, yFar); ctx.lineTo(cNear - hNear, yNear); ctx.lineTo(cNear - hNear - curbWNear, yNear); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cFar + hFar, yFar); ctx.lineTo(cFar + hFar + curbWFar, yFar); ctx.lineTo(cNear + hNear + curbWNear, yNear); ctx.lineTo(cNear + hNear, yNear); ctx.closePath(); ctx.fill();
      // edge lines
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)'; ctx.lineWidth = Math.max(1, hFar * 0.025); ctx.beginPath(); ctx.moveTo(cFar - hFar * 0.93, yFar); ctx.lineTo(cNear - hNear * 0.93, yNear); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cFar + hFar * 0.93, yFar); ctx.lineTo(cNear + hNear * 0.93, yNear); ctx.stroke();
      // lane dashes at lateral -0.42, 0.42
      if (k % 3 === 0) { [-0.42, 0.42].forEach((lat) => { const wFar = Math.max(1.2, hFar * 0.035), wNear = Math.max(1.2, hNear * 0.035); const x1 = cFar + lat * hFar, x2 = cNear + lat * hNear; ctx.fillStyle = 'rgba(248, 250, 252, 0.85)'; ctx.beginPath(); ctx.moveTo(x1 - wFar, yFar); ctx.lineTo(x1 + wFar, yFar); ctx.lineTo(x2 + wNear, yNear); ctx.lineTo(x2 - wNear, yNear); ctx.closePath(); ctx.fill(); }); }
      // roadside posts
      if (k % 4 === 0) { [-1.22, 1.22].forEach((lat) => { const px1 = cFar + lat * hFar, px2 = cNear + lat * hNear; const phNear = Math.max(3, hNear * 0.13), phFar = Math.max(1.5, hFar * 0.13); ctx.fillStyle = '#f8fafc'; ctx.fillRect(px2 - Math.max(1.5, hNear * 0.02), yNear - phNear, Math.max(2.5, hNear * 0.045), phNear); ctx.fillStyle = '#fb923c'; ctx.fillRect(px1 - Math.max(1, hFar * 0.02), yFar - phFar, Math.max(1.8, hFar * 0.04), phFar); }); }
    }
    // horizon glow
    const hz = ctx.createLinearGradient(0, HORIZON - 8, 0, HORIZON + 16); hz.addColorStop(0, 'rgba(251, 146, 60, 0)'); hz.addColorStop(0.5, 'rgba(251, 146, 60, 0.22)'); hz.addColorStop(1, 'rgba(251, 146, 60, 0)'); ctx.fillStyle = hz; ctx.fillRect(0, HORIZON - 8, W, 24);
  }
  function drawCarShape(scale, main, accent, isPlayer, now) {
    ctx.save(); ctx.scale(scale, scale);
    // shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)'; ctx.beginPath(); ctx.ellipse(0, 4, 37, 8, 0, 0, Math.PI * 2); ctx.fill();
    // rear wheels
    ctx.fillStyle = '#0b1120'; rr(-34, -24, 13, 26, 4); ctx.fill(); rr(21, -24, 13, 26, 4); ctx.fill(); ctx.fillStyle = '#334155'; ctx.fillRect(-32, -13, 9, 2); ctx.fillRect(23, -13, 9, 2);
    // front wheels peeking
    ctx.fillStyle = '#111827'; rr(-29, -36, 9, 15, 3); ctx.fill(); rr(20, -36, 9, 15, 3); ctx.fill();
    // body lower
    const body = ctx.createLinearGradient(0, -40, 0, 0); body.addColorStop(0, main); body.addColorStop(1, '#1f2937'); ctx.fillStyle = body; rr(-25, -34, 50, 30, 9); ctx.fill(); ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'; ctx.lineWidth = 2; ctx.stroke();
    // rear deck stripe
    ctx.fillStyle = accent; rr(-17, -29, 34, 6, 3); ctx.fill();
    // rear wing
    ctx.fillStyle = '#111827'; rr(-33, -47, 66, 7, 3); ctx.fill(); ctx.fillStyle = accent; rr(-31, -46, 62, 3, 1.5); ctx.fill(); ctx.fillStyle = '#111827'; ctx.fillRect(-22, -42, 5, 8); ctx.fillRect(17, -42, 5, 8);
    // cockpit / window
    ctx.fillStyle = '#0f172a'; rr(-16, -42, 32, 13, 5); ctx.fill(); if (isPlayer) { ctx.fillStyle = accent; rr(-13, -41, 26, 4, 2); ctx.fill(); ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -36, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1e293b'; rr(-4, -38, 8, 2.4, 1.2); ctx.fill(); }
    // tail lights
    ctx.fillStyle = '#ef4444'; rr(-21, -16, 12, 4, 2); ctx.fill(); rr(9, -16, 12, 4, 2); ctx.fill(); ctx.fillStyle = '#fecaca'; rr(-19, -15, 4, 1.6, 0.8); ctx.fill(); rr(15, -15, 4, 1.6, 0.8); ctx.fill();
    // diffuser & exhaust
    ctx.fillStyle = '#0f172a'; rr(-19, -8, 38, 6, 2); ctx.fill();
    if (isPlayer) { const fl = 4 + Math.abs(Math.sin(now / 40)) * 4; ctx.fillStyle = 'rgba(251, 146, 60, 0.85)'; ctx.beginPath(); ctx.moveTo(-5, -3); ctx.lineTo(0, 8 + fl); ctx.lineTo(5, -3); ctx.closePath(); ctx.fill(); }
    // number roundel
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(0, -20, 8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#0f172a'; ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('7', 0, -19.5);
    ctx.restore();
  }
  function drawTraffic(game, now) {
    const curve = Core.curveAt(game), dist = game.player.distance;
    const palette = [['#3b82f6', '#dbeafe'], ['#f59e0b', '#fef3c7'], ['#22c55e', '#dcfce7'], ['#a855f7', '#f3e8ff']];
    const pPlayer = roadP(CAR_Y);
    const cars = game.traffic.map((c) => ({ c, ahead: c.distance - dist })).filter((o) => o.ahead > 2 && o.ahead < 2600).sort((a, b) => b.ahead - a.ahead);
    cars.forEach(({ c, ahead }) => {
      const p = 1 / (1 + ahead * PERSP); const y = HORIZON + (H - HORIZON) * p; const scale = clamp((p / pPlayer) * 0.92, 0.1, 0.98); if (scale < 0.12) return;
      const half = roadHalf(y), center = roadCenter(y, curve); const x = center + c.x * half;
      const col = palette[c.color % palette.length];
      ctx.save(); ctx.translate(x, y + 10); drawCarShape(scale, col[0], col[1], false, now); ctx.restore();
    });
  }
  function drawPlayer(game, now) {
    const p = game.player, curve = Core.curveAt(game), half = roadHalf(CAR_Y), center = roadCenter(CAR_Y, curve), x = center + p.x * half;
    const inv = p.invuln > 0 && Math.floor(now / 80) % 2 === 0;
    const offroad = Math.abs(p.x) > 1;
    const jitter = offroad && p.speed > 20 ? Math.sin(now / 22) * 2.4 : 0;
    const tilt = p.stun > 0 ? Math.sin(now / 35) * 0.4 : p.steer * 0.065 + curve * 0.03;
    const bounce = p.speed > 20 ? Math.sin(now / (p.speed > 220 ? 32 : 60)) * 1.2 : 0;
    ctx.save(); ctx.globalAlpha = inv ? 0.5 : 1; ctx.translate(x + jitter, CAR_Y + bounce); drawCarShape(1.12, '#ef4444', '#fef3c7', true, now); ctx.restore();
    if (p.stun > 0) { for (let i = 0; i < 5; i += 1) { const a = now / 260 + i * 1.3; ctx.fillStyle = `rgba(226, 232, 240, ${0.28 + 0.12 * Math.sin(now / 80 + i)})`; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 38, CAR_Y - 22 + Math.sin(a) * 16, 9 + (i % 2) * 4, 0, Math.PI * 2); ctx.fill(); } }
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }); ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 25px' : '900 19px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); }); ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, pct = g.goal ? Math.min(1, g.player.distance / g.goal) : 0;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#2a1745'); header.addColorStop(1, '#0b0617'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.5)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fde047'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('pole.logo'), 26, 23);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.65)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('pole.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#e0f2fe'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('pole.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = g.timeLeft < 6 ? '#fda4af' : '#fbbf24'; ctx.fillText(format(t('pole.headerTime'), { time: Math.max(0, g.timeLeft).toFixed(1) }), W - 26, 32); ctx.fillStyle = '#fbcfe8'; ctx.fillText(format(t('pole.headerLives'), { lives: g.lives }), W - 26, 48);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.16)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill(); ctx.fillStyle = '#fb923c'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * pct), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const remaining = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 510, height = 80, x = (W - width) / 2, y = 238; rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(10, 5, 20, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29); ctx.fillStyle = 'rgba(253, 230, 138, 0.86)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawSky(g, now); drawRoad(g); drawTraffic(g, now); drawPlayer(g, now); drawEffects(); ctx.restore(); drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('pole.readyStatus'); if (g.phase === 'won') return t('pole.wonStatus'); if (g.phase === 'lost') return t('pole.lostStatus'); return format(t('pole.playingStatus'), { stage: g.stage, distance: Math.floor(g.player.distance), goal: g.goal }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game; scoreEl.textContent = String(g.score); stageEl.textContent = format(t('pole.stageValue'), { stage: g.stage, max: g.maxStage }); speedEl.textContent = format(t('pole.speedValue'), { speed: Math.round(g.player.speed) }); timeEl.textContent = format(t('pole.timeValue'), { time: Math.max(0, g.timeLeft).toFixed(1) }); timeEl.classList.toggle('pole-time-low', g.timeLeft < 6);
    distanceEl.textContent = format(t('pole.distanceValue'), { distance: Math.floor(g.player.distance), goal: g.goal }); livesEl.textContent = String(g.lives); bestEl.textContent = state.best === null ? t('pole.bestNone') : format(t('pole.bestLine'), { best: state.best });
  }
  function renderActions() { const playing = state.game.phase === 'playing'; [btnLeft, btnRight, btnGas, btnBrake].forEach((b) => { b.disabled = !playing; }); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length; if (state.logLang === lang && state.logLength === length) return; state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('pole.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; } journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('pole.readyTitle'); journeyText.textContent = t('pole.readyText'); journeyNext.textContent = t('pole.startRace'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('pole.wonTitle'); journeyText.textContent = format(t('pole.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('pole.playAgain'); }
    else { journeyTitle.textContent = t('pole.lostTitle'); journeyText.textContent = format(t('pole.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('pole.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6 }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x, y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 40 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += 150 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function applySteer() {
    const dir = state.touchSteer || (steerStack.length ? steerStack[steerStack.length - 1].dir : null);
    Core.setSteer(state.game, dir);
    btnLeft.classList.toggle('is-active', dir === 'left'); btnRight.classList.toggle('is-active', dir === 'right');
  }
  function applyPedal() {
    const pedal = state.touchPedal || (pedalStack.length ? pedalStack[pedalStack.length - 1].pedal : null);
    Core.setPedal(state.game, pedal);
    btnGas.classList.toggle('is-active', pedal === 'gas'); btnBrake.classList.toggle('is-active', pedal === 'brake');
  }
  function clearInputs() {
    steerStack.length = 0; pedalStack.length = 0; state.touchSteer = null; state.touchPedal = null; Core.setSteer(state.game, null); Core.setPedal(state.game, null);
    [btnLeft, btnRight, btnGas, btnBrake].forEach((b) => b.classList.remove('is-active'));
  }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'crash') { burst(360, CAR_Y - 20, '#fb923c', 26, 190); burst(360, CAR_Y - 20, '#fde047', 12, 140); popup(360, CAR_Y - 80, format(t('pole.crashPopup'), { penalty: event.penalty }), '#fda4af', true); state.flashUntil = now + 220; state.flashColor = 'rgba(251, 113, 133, 0.22)'; state.shakeUntil = now + 320; }
      else if (event.type === 'timeout') { burst(360, 340, '#fb7185', 26, 190); popup(360, 310, t('pole.timeoutPopup'), '#fda4af', true); state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 330; }
      else if (event.type === 'stageClear') { burst(360, 330, '#fde047', 34, 220); ring(360, 330, 'rgba(253, 224, 71, ALPHA)', 0.7); popup(360, 298, `+${event.bonus}`, '#fde047', true); }
      else if (event.type === 'stageStart') { clearInputs(); state.popups = []; state.banner = { title: format(t('pole.stageBanner'), { stage: state.game.stage }), sub: format(t('pole.stageBannerSub'), { goal: state.game.goal, time: state.game.def.time }), until: now + 1500 }; }
      else if (event.type === 'matchEnd') {
        syncBest(); if (event.won) { burst(360, 330, '#fbbf24', 46, 240); state.banner = { title: t('pole.wonBanner'), sub: format(t('pole.wonBannerSub'), { bonus: event.bonus }), until: now + 1750 }; }
        else { state.banner = { title: t('pole.lostBanner'), sub: format(t('pole.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    if (state.game.phase === 'playing') {
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12) {
        const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev);
        state.accumulator -= FIXED_STEP; steps += 1;
      }
      if (steps >= 12) state.accumulator = 0;
      const p = state.game.player;
      if (Math.abs(p.x) > 1 && p.speed > 25) { state.dustTimer += delta; if (state.dustTimer >= 0.045) { state.dustTimer = 0; burst(p.x > 0 ? 590 : 130, CAR_Y + 4, Math.random() < 0.5 ? '#86efac' : '#a16207', 2, 65); } }
      if (p.stun > 0) { state.dustTimer += delta; if (state.dustTimer >= 0.07) { state.dustTimer = 0; burst(330 + Math.random() * 60, CAR_Y - 20, '#e2e8f0', 2, 55); } }
    }
    state.hudTimer += delta; if (state.hudTimer >= 0.08) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.dustTimer = 0;
    clearInputs();
    state.banner = { title: format(t('pole.stageBanner'), { stage: 1 }), sub: format(t('pole.stageBannerSub'), { goal: state.game.goal, time: state.game.def.time }), until: performance.now() + 1500 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function bindHold(btn, onDown, onUp) {
    let active = false;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; active = true; onDown(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (!active) return; if (event) event.preventDefault(); active = false; onUp(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('pointerleave', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail !== 0 || state.game.phase !== 'playing') return; const prev = state.touchSteer; if (btn === btnLeft || btn === btnRight) { state.touchSteer = btn === btnLeft ? 'left' : 'right'; applySteer(); window.setTimeout(() => { state.touchSteer = prev; applySteer(); }, 150); } else { state.touchPedal = btn === btnGas ? 'gas' : 'brake'; applyPedal(); window.setTimeout(() => { state.touchPedal = null; applyPedal(); }, 150); } });
  }
  bindHold(btnLeft, () => { state.touchSteer = 'left'; applySteer(); }, () => { if (state.touchSteer === 'left') state.touchSteer = null; applySteer(); });
  bindHold(btnRight, () => { state.touchSteer = 'right'; applySteer(); }, () => { if (state.touchSteer === 'right') state.touchSteer = null; applySteer(); });
  bindHold(btnGas, () => { state.touchPedal = 'gas'; applyPedal(); }, () => { if (state.touchPedal === 'gas') state.touchPedal = null; applyPedal(); });
  bindHold(btnBrake, () => { state.touchPedal = 'brake'; applyPedal(); }, () => { if (state.touchPedal === 'brake') state.touchPedal = null; applyPedal(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  function keyAction(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'ArrowLeft' || key === 'a') return { type: 'steer', dir: 'left' }; if (key === 'ArrowRight' || key === 'd') return { type: 'steer', dir: 'right' }; if (key === 'ArrowUp' || key === 'w') return { type: 'pedal', pedal: 'gas' }; if (key === 'ArrowDown' || key === 's') return { type: 'pedal', pedal: 'brake' }; return null; }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return; if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'r') { event.preventDefault(); startGame(); return; } if (state.game.phase !== 'playing') return; if (target && target.closest && target.closest('button, a')) return;
    const act = keyAction(raw); if (!act) return; event.preventDefault();
    if (act.type === 'steer') { if (!steerStack.some((h) => h.key === raw)) steerStack.push({ key: raw, dir: act.dir }); applySteer(); }
    else { if (!pedalStack.some((h) => h.key === raw)) pedalStack.push({ key: raw, pedal: act.pedal }); applyPedal(); }
  });
  document.addEventListener('keyup', (event) => {
    const raw = event.key; const si = steerStack.findIndex((h) => h.key === raw); if (si >= 0) { steerStack.splice(si, 1); applySteer(); }
    const pi = pedalStack.findIndex((h) => h.key === raw); if (pi >= 0) { pedalStack.splice(pi, 1); applyPedal(); }
  });
  window.addEventListener('blur', () => { clearInputs(); });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); }); window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame); window.PolePositionGame = { getState: () => state.game, getBest: () => state.best };
})();
