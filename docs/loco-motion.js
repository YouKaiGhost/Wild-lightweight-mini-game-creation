(function () {
  const Core = window.LocoMotionCore;
  if (!Core) return;
  const canvas = document.getElementById('loco-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('loco-journey'), journeyTitle = $('loco-journey-title'), journeyText = $('loco-journey-text'), journeyNext = $('loco-journey-next');
  const logEl = $('loco-log'), statusDot = $('loco-status-dot'), statusText = $('loco-status-text');
  const scoreEl = $('loco-score'), stageEl = $('loco-stage'), pairsEl = $('loco-pairs'), livesEl = $('loco-lives'), carryEl = $('loco-carry'), bestEl = $('loco-best');
  const newButton = $('loco-new');
  const dirButtons = Array.from(document.querySelectorAll('[data-loco-dir]'));
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-loco-motion-best';
  const COLORS = [
    { main: '#ef4444', light: '#fca5a5', dark: '#7f1d1d' },
    { main: '#3b82f6', light: '#93c5fd', dark: '#1e3a8a' },
    { main: '#22c55e', light: '#86efac', dark: '#14532d' },
    { main: '#facc15', light: '#fef08a', dark: '#713f12' },
    { main: '#a855f7', light: '#d8b4fe', dark: '#4c1d95' }
  ];
  const DIRV = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1, smokeTimer: 0, flashTimers: {}
  };
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function colorOf(i) { return COLORS[((i % COLORS.length) + COLORS.length) % COLORS.length]; }
  function colorName(i) { const keys = ['loco.colorRed', 'loco.colorBlue', 'loco.colorGreen', 'loco.colorYellow', 'loco.colorPurple']; return t(keys[((i % 5) + 5) % 5]); }
  function drawBackground(game, now) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H); bg.addColorStop(0, '#153a2c'); bg.addColorStop(0.6, '#0e2a21'); bg.addColorStop(1, '#071711'); ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // river / park patches
    ctx.fillStyle = 'rgba(14, 116, 144, 0.20)'; ctx.beginPath(); ctx.ellipse(640, 560, 150, 62, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(21, 128, 61, 0.24)'; ctx.beginPath(); ctx.ellipse(90, 610, 150, 60, 0.15, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 28; i += 1) { const x = (i * 131 + 31) % W, y = HEADER_H + 16 + (i * 67) % 540; ctx.fillStyle = 'rgba(134, 239, 172, 0.10)'; ctx.beginPath(); ctx.arc(x, y, i % 4 === 0 ? 4 : 2, 0, Math.PI * 2); ctx.fill(); }
    // all grid tracks
    const edges = [];
    for (let r = 0; r < Core.NODE_ROWS; r += 1) for (let c = 0; c + 1 < Core.NODE_COLS; c += 1) edges.push([Core.nodePx(c, r), Core.nodePx(c + 1, r)]);
    for (let r = 0; r + 1 < Core.NODE_ROWS; r += 1) for (let c = 0; c < Core.NODE_COLS; c += 1) edges.push([Core.nodePx(c, r), Core.nodePx(c, r + 1)]);
    ctx.lineCap = 'round';
    edges.forEach(([a, b]) => { ctx.strokeStyle = '#2a2019'; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); });
    edges.forEach(([a, b]) => {
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, px = -uy, py = ux;
      // sleepers
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 5; const count = Math.floor(len / 20);
      for (let i = 1; i < count; i += 1) { const k = i / count, x = a.x + dx * k, y = a.y + dy * k; ctx.beginPath(); ctx.moveTo(x + px * 10, y + py * 10); ctx.lineTo(x - px * 10, y - py * 10); ctx.stroke(); }
      // twin rails
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.4;
      [-5, 5].forEach((off) => { ctx.beginPath(); ctx.moveTo(a.x + px * off, a.y + py * off); ctx.lineTo(b.x + px * off, b.y + py * off); ctx.stroke(); });
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'; ctx.lineWidth = 1;
      [-5, 5].forEach((off) => { ctx.beginPath(); ctx.moveTo(a.x + px * off, a.y + py * off); ctx.lineTo(b.x + px * off, b.y + py * off); ctx.stroke(); });
    });
    // junctions
    for (let r = 0; r < Core.NODE_ROWS; r += 1) for (let c = 0; c < Core.NODE_COLS; c += 1) { const p = Core.nodePx(c, r); ctx.fillStyle = '#16212f'; ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2); ctx.fill(); }
    // bottom label strip
    ctx.fillStyle = 'rgba(4, 12, 9, 0.5)'; rr(40, 574, W - 80, 40, 12); ctx.fill(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.2)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.65)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t('loco.boardHint'), W / 2, 594);
  }
  function drawWagon(x, y, angle, color, scale, glow) {
    const col = colorOf(color);
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'; ctx.beginPath(); ctx.ellipse(0, 9, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
    if (glow) { ctx.shadowColor = col.main; ctx.shadowBlur = 14; }
    ctx.fillStyle = col.main; rr(-19, -13, 38, 26, 7); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = col.light; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = col.dark; rr(-14, -8, 8, 16, 3); ctx.fill(); rr(6, -8, 8, 16, 3); ctx.fill();
    ctx.fillStyle = col.light; rr(-4, -10, 8, 20, 3); ctx.fill();
    ctx.fillStyle = '#0b1120'; ctx.beginPath(); ctx.arc(-11, 13, 4, 0, Math.PI * 2); ctx.arc(11, 13, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(19, -3, 4, 6); ctx.fillRect(-23, -3, 4, 6);
    ctx.restore();
  }
  function drawExpress(r, now) {
    const v = DIRV[r.dir] || { x: -1, y: 0 }; const ang = Math.atan2(v.y, v.x);
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)'; ctx.beginPath(); ctx.ellipse(0, 9, 25, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowColor = 'rgba(168, 85, 247, 0.8)'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#312e81'; rr(-22, -13, 44, 26, 8); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#a855f7'; ctx.beginPath(); ctx.moveTo(6, -10); ctx.lineTo(24, 0); ctx.lineTo(6, 10); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#f5d0fe'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(19, 0, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fca5a5'; rr(-18, -8, 6, 16, 2); ctx.fill(); ctx.fillStyle = '#1e1b4b'; rr(-10, -7, 12, 14, 3); ctx.fill();
    ctx.fillStyle = '#0b1120'; ctx.beginPath(); ctx.arc(-12, 13, 4.4, 0, Math.PI * 2); ctx.arc(10, 13, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(192, 132, 252, 0.55)'; const fl = 4 + Math.sin(now / 40 + r.id) * 2; ctx.beginPath(); ctx.moveTo(-22, -4); ctx.lineTo(-30 - fl, 0); ctx.lineTo(-22, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawEngine(game, now) {
    const e = game.engine, v = DIRV[e.dir] || { x: 1, y: 0 }, ang = Math.atan2(v.y, v.x);
    const inv = e.invuln > 0 && Math.floor(now / 80) % 2 === 0;
    if (game.carry) drawWagon(e.x - v.x * 46, e.y - v.y * 46, ang, game.carry.color, 0.92, true);
    ctx.save(); ctx.globalAlpha = inv ? 0.45 : 1; ctx.translate(e.x, e.y); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)'; ctx.beginPath(); ctx.ellipse(0, 9, 26, 14, 0, 0, Math.PI * 2); ctx.fill();
    // wheels
    ctx.fillStyle = '#0b1120'; ctx.beginPath(); ctx.arc(-15, 13, 5.2, 0, Math.PI * 2); ctx.arc(2, 13, 5.2, 0, Math.PI * 2); ctx.arc(17, 13, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.arc(-15, 13, 2, 0, Math.PI * 2); ctx.arc(2, 13, 2, 0, Math.PI * 2); ctx.arc(17, 13, 2, 0, Math.PI * 2); ctx.fill();
    // body
    const body = ctx.createLinearGradient(0, -15, 0, 13); body.addColorStop(0, '#fde047'); body.addColorStop(0.55, '#f59e0b'); body.addColorStop(1, '#92400e'); ctx.fillStyle = body; rr(-22, -14, 44, 27, 9); ctx.fill(); ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2.4; ctx.stroke();
    // cab
    ctx.fillStyle = '#b91c1c'; rr(-18, -16, 17, 24, 5); ctx.fill(); ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = '#bae6fd'; rr(-14, -11, 9, 9, 2); ctx.fill();
    // boiler stripe + front
    ctx.fillStyle = '#fef3c7'; rr(2, -9, 16, 6, 3); ctx.fill(); ctx.fillStyle = '#7f1d1d'; rr(14, 4, 8, 5, 2); ctx.fill();
    // chimney
    ctx.fillStyle = '#334155'; rr(9, -24, 9, 12, 3); ctx.fill(); ctx.fillStyle = '#fbbf24'; rr(7, -27, 13, 5, 2.5); ctx.fill();
    // headlight
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(22, 0, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.arc(22, 0, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; if (p.square) ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); } }); ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 25px' : '900 18px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); }); ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, pct = g.goal ? Math.min(1, g.pairsDone / g.goal) : 0;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#2a1638'); header.addColorStop(1, '#0b0716'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.5)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fde047'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('loco.logo'), 26, 23);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.65)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('loco.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#e0f2fe'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('loco.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fde047'; ctx.fillText(format(t('loco.headerPairs'), { pairs: g.pairsDone, goal: g.goal }), W - 26, 32); ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('loco.headerLives'), { lives: g.lives }), W - 26, 48);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill(); ctx.fillStyle = '#fbbf24'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * pct), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const remaining = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 238; rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(9, 6, 18, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29); ctx.fillStyle = 'rgba(253, 230, 138, 0.85)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(g, now);
    g.cars.forEach((c) => { if (c.state === 'waiting') { const p = Core.nodePx(c.col, c.row); drawWagon(p.x, p.y, 0, c.color, 0.92, true); } });
    g.rivals.forEach((r) => drawExpress(r, now)); drawEngine(g, now); drawEffects(); ctx.restore(); drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('loco.readyStatus'); if (g.phase === 'won') return t('loco.wonStatus'); if (g.phase === 'lost') return t('loco.lostStatus'); return format(t('loco.playingStatus'), { stage: g.stage, pairs: g.pairsDone, goal: g.goal }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game; scoreEl.textContent = String(g.score); stageEl.textContent = format(t('loco.stageValue'), { stage: g.stage, max: g.maxStage }); pairsEl.textContent = format(t('loco.pairsValue'), { pairs: g.pairsDone, goal: g.goal }); livesEl.textContent = String(g.lives);
    carryEl.textContent = g.carry ? format(t('loco.carrying'), { color: colorName(g.carry.color) }) : t('loco.carryNone'); carryEl.style.color = g.carry ? colorOf(g.carry.color).light : ''; bestEl.textContent = state.best === null ? t('loco.bestNone') : format(t('loco.bestLine'), { best: state.best });
  }
  function renderActions() { const playing = state.game.phase === 'playing'; dirButtons.forEach((b) => { b.disabled = !playing; }); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length; if (state.logLang === lang && state.logLength === length) return; state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('loco.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; } journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('loco.readyTitle'); journeyText.textContent = t('loco.readyText'); journeyNext.textContent = t('loco.startDispatch'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('loco.wonTitle'); journeyText.textContent = format(t('loco.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('loco.playAgain'); }
    else { journeyTitle.textContent = t('loco.lostTitle'); journeyText.textContent = format(t('loco.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('loco.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed, square) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6, square: !!square }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x, y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 40 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += 150 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function flashDir(dir) { const btn = dirButtons.find((b) => b.dataset.locoDir === dir); if (!btn) return; btn.classList.add('is-active'); window.clearTimeout(state.flashTimers[dir]); state.flashTimers[dir] = window.setTimeout(() => btn.classList.remove('is-active'), 170); }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'pick') { const col = colorOf(event.color); burst(event.x, event.y, col.main, 12, 110); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.35); popup(event.x, event.y - 28, t('loco.pickPopup'), col.light); }
      else if (event.type === 'pair') { const col = colorOf(event.color); burst(event.x, event.y, col.main, 22, 170, true); burst(event.x, event.y, '#fde047', 14, 130, true); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.6); popup(event.x, event.y - 30, `+${event.points}`, '#fde047', true); state.flashUntil = now + 180; state.flashColor = 'rgba(253, 224, 71, 0.14)'; state.shakeUntil = now + 120; }
      else if (event.type === 'hit') { burst(event.x, event.y, '#fb7185', 26, 180); burst(event.x, event.y, '#cbd5e1', 12, 130, true); popup(event.x, event.y - 40, t('loco.hitPopup'), '#fda4af', true); state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 330; }
      else if (event.type === 'stageClear') { burst(360, 330, '#fde047', 34, 210, true); ring(360, 330, 'rgba(253, 224, 71, ALPHA)', 0.65); popup(360, 300, `+${event.bonus}`, '#fde047', true); }
      else if (event.type === 'stageStart') { state.popups = []; state.banner = { title: format(t('loco.stageBanner'), { stage: state.game.stage }), sub: format(t('loco.stageBannerSub'), { pairs: state.game.goal }), until: now + 1450 }; }
      else if (event.type === 'matchEnd') {
        syncBest(); if (event.won) { burst(360, 330, '#fbbf24', 46, 240, true); state.banner = { title: t('loco.wonBanner'), sub: format(t('loco.wonBannerSub'), { bonus: event.bonus }), until: now + 1750 }; }
        else { state.banner = { title: t('loco.lostBanner'), sub: format(t('loco.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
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
      const e = state.game.engine;
      if (e.moving) { state.smokeTimer += delta; if (state.smokeTimer >= 0.075) { state.smokeTimer = 0; const v = DIRV[e.dir] || { x: 1, y: 0 }; const sx = e.x - v.x * 26 + (Math.random() - 0.5) * 6, sy = e.y - v.y * 26 + (Math.random() - 0.5) * 6; state.particles.push({ x: sx, y: sy, vx: -v.x * 22 + (Math.random() - 0.5) * 12, vy: -v.y * 22 - 10 + (Math.random() - 0.5) * 12, life: 0.45, maxLife: 0.45, color: 'rgba(226, 232, 240, 0.55)', size: 3.5 + Math.random() * 2.5 }); } }
    }
    state.hudTimer += delta; if (state.hudTimer >= 0.08) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.smokeTimer = 0;
    state.banner = { title: format(t('loco.stageBanner'), { stage: 1 }), sub: format(t('loco.stageBannerSub'), { pairs: state.game.goal }), until: performance.now() + 1450 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function setTrack(dir) { if (state.game.phase !== 'playing') return; Core.setInput(state.game, dir); flashDir(dir); canvas.focus({ preventScroll: true }); }
  dirButtons.forEach((btn) => {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); setTrack(btn.dataset.locoDir); });
    btn.addEventListener('click', (event) => { if (event.detail === 0) setTrack(btn.dataset.locoDir); });
  });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  function dirFromKey(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'ArrowUp' || key === 'w') return 'up'; if (key === 'ArrowDown' || key === 's') return 'down'; if (key === 'ArrowLeft' || key === 'a') return 'left'; if (key === 'ArrowRight' || key === 'd') return 'right'; return null; }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return; if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'r') { event.preventDefault(); startGame(); return; } if (state.game.phase !== 'playing') return; if (target && target.closest && target.closest('button, a')) return;
    const dir = dirFromKey(raw); if (!dir) return; event.preventDefault(); if (event.repeat) return; setTrack(dir);
  });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); }); window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame); window.LocoMotionGame = { getState: () => state.game, getBest: () => state.best };
})();
