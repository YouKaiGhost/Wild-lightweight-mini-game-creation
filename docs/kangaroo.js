(function () {
  const Core = window.KangarooCore;
  if (!Core) return;
  const canvas = document.getElementById('kangaroo-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('kangaroo-journey'), journeyTitle = $('kangaroo-journey-title'), journeyText = $('kangaroo-journey-text'), journeyNext = $('kangaroo-journey-next');
  const logEl = $('kangaroo-log'), statusDot = $('kangaroo-status-dot'), statusText = $('kangaroo-status-text');
  const scoreEl = $('kangaroo-score'), levelEl = $('kangaroo-level'), fruitEl = $('kangaroo-fruit'), livesEl = $('kangaroo-lives'), monkeysEl = $('kangaroo-monkeys'), bestEl = $('kangaroo-best');
  const newButton = $('kangaroo-new'), punchButton = $('kangaroo-punch');
  const moveButtons = Array.from(document.querySelectorAll('[data-kangaroo-move]'));
  const W = 720, H = 640, HEADER_H = 64, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-kangaroo-best';
  const KEY_LEFT = { ArrowLeft: true, a: true, A: true }, KEY_RIGHT = { ArrowRight: true, d: true, D: true };
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, keys: new Set(), touchDir: null, punchUntil: 0
  };
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function formatEntry(entry) { return format(t(entry.key), entry.values || {}); }
  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function drawBackground(game) {
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, H);
    sky.addColorStop(0, '#102d22'); sky.addColorStop(0.5, '#1f5735'); sky.addColorStop(1, '#0b1c12');
    ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.2)'; ctx.beginPath(); ctx.arc(600, 136, 120, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(600, 136, 26, 0, Math.PI * 2); ctx.fill();
    // distant jungle
    ctx.fillStyle = '#143d2a';
    for (let i = 0; i < 9; i += 1) {
      const x = 40 + i * 86, h = 120 + (i % 3) * 40;
      ctx.beginPath(); ctx.ellipse(x, 300, 46, h, 0.15, 0, Math.PI * 2); ctx.fill();
    }
    // vines
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.16)'; ctx.lineWidth = 5;
    for (let x = 100; x < W; x += 140) { ctx.beginPath(); ctx.moveTo(x, HEADER_H); ctx.quadraticCurveTo(x + 30, 260, x - 10, 430); ctx.stroke(); }
    // platforms
    Core.LEVEL_Y.forEach((y, level) => {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; rr(38, y + 12, 644, 18, 8); ctx.fill();
      const grad = ctx.createLinearGradient(0, y, 0, y + 26);
      grad.addColorStop(0, level === 2 ? '#8d6434' : '#7d522c'); grad.addColorStop(1, '#3f2513');
      rr(36, y, 648, 24, 9); ctx.fillStyle = grad; ctx.fill();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.25)'; ctx.lineWidth = 2; ctx.stroke();
      for (let x = 56; x < 670; x += 76) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x, y + 7, 3, 12); }
    });
    // ladders
    Core.LADDERS.forEach((x) => {
      ctx.strokeStyle = '#d6a35c'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x - 12, Core.LEVEL_Y[0]); ctx.lineTo(x - 12, Core.LEVEL_Y[2]); ctx.moveTo(x + 12, Core.LEVEL_Y[0]); ctx.lineTo(x + 12, Core.LEVEL_Y[2]); ctx.stroke();
      for (let y = Core.LEVEL_Y[0] + 14; y < Core.LEVEL_Y[2] + 12; y += 26) { ctx.beginPath(); ctx.moveTo(x - 12, y); ctx.lineTo(x + 12, y); ctx.stroke(); }
    });
    // top nest
    ctx.fillStyle = '#5b3218'; rr(296, Core.LEVEL_Y[2] - 26, 128, 15, 7); ctx.fill();
    ctx.fillStyle = '#fde68a'; rr(302, Core.LEVEL_Y[2] - 29, 116, 4, 2); ctx.fill();
    // foliage side
    ctx.fillStyle = 'rgba(20, 80, 45, 0.45)';
    ctx.beginPath(); ctx.ellipse(18, 360, 62, 170, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(704, 300, 54, 200, 0, 0, Math.PI * 2); ctx.fill();
    const vig = ctx.createRadialGradient(360, 340, 240, 360, 340, 590);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.36)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawKangaroo(game) {
    const y = Core.LEVEL_Y[game.level], x = game.x;
    const blink = game.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    const punching = performance.now() < state.punchUntil;
    const moving = Math.abs(game.inputX || 0) > 0.01;
    const bob = moving ? Math.sin(game.time * 14) * 1.8 : 0;
    ctx.save(); ctx.globalAlpha = blink ? 0.42 : 1; ctx.translate(x, y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 2, 26, 6, 0, 0, Math.PI * 2); ctx.fill();
    // tail
    ctx.strokeStyle = '#9a5b2a'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-18, -14); ctx.quadraticCurveTo(-48, -10, -42, 8); ctx.stroke();
    // legs
    ctx.fillStyle = '#8b5a2b'; rr(-22, -30, 15, 30, 7); ctx.fill(); rr(7, -30, 15, 30, 7); ctx.fill();
    ctx.fillStyle = '#5b3218'; rr(-29, -7, 22, 8, 4); ctx.fill(); rr(7, -7, 22, 8, 4); ctx.fill();
    // body
    ctx.fillStyle = '#a16207'; ctx.beginPath(); ctx.ellipse(0, -46, 24, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.ellipse(0, -40, 14, 20, 0, 0, Math.PI * 2); ctx.fill();
    // arms / gloves
    ctx.strokeStyle = '#a16207'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(-18, -52); ctx.lineTo(-26, punching ? -36 : -26); ctx.stroke();
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(-28, punching ? -34 : -24, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#a16207'; ctx.beginPath(); ctx.moveTo(18, -52); ctx.lineTo(26, punching ? -48 : -30); ctx.stroke();
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(28, punching ? -46 : -28, 8, 0, Math.PI * 2); ctx.fill();
    // head / ears
    ctx.fillStyle = '#a16207'; ctx.beginPath(); ctx.arc(0, -77, 19, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-13, -95, 7, 14, -0.3, 0, Math.PI * 2); ctx.ellipse(13, -95, 7, 14, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.ellipse(0, -71, 12, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-6, -81, 2.1, 0, Math.PI * 2); ctx.arc(6, -81, 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.ellipse(0, -72, 4, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -66, 5, 0.1, Math.PI - 0.1); ctx.stroke();
    ctx.restore();
    if (punching) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x + 42, y - 44, 12, 0, Math.PI * 2); ctx.stroke();
    }
  }
  function drawJoey(game) {
    const x = Core.JOEY_X, y = Core.LEVEL_Y[2] - 34;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(0, 10, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c68642'; ctx.beginPath(); ctx.ellipse(0, -2, 14, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a16207'; ctx.beginPath(); ctx.ellipse(-7, -22, 4, 10, -0.3, 0, Math.PI * 2); ctx.ellipse(7, -22, 4, 10, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a16207'; ctx.beginPath(); ctx.arc(0, -18, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.ellipse(0, -16, 7, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-4, -21, 1.6, 0, Math.PI * 2); ctx.arc(4, -21, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawMonkey(m, game) {
    if (m.out) {
      ctx.save(); ctx.globalAlpha = 0.55; ctx.translate(m.x, Core.LEVEL_Y[m.level] - 8); ctx.rotate(-1.3);
      ctx.fillStyle = '#8b5a2b'; ctx.beginPath(); ctx.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(12, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(9, -3); ctx.lineTo(15, 3); ctx.moveTo(15, -3); ctx.lineTo(9, 3); ctx.stroke();
      ctx.restore(); return;
    }
    let y = Core.LEVEL_Y[m.level];
    if (m.state === 'climb' && m.level < 2) {
      const climbTime = game.climbTime || 0.8;
      const progress = Math.max(0, Math.min(1, 1 - m.climbTimer / climbTime));
      y = Core.LEVEL_Y[m.level] + (Core.LEVEL_Y[m.level + 1] - Core.LEVEL_Y[m.level]) * progress;
    }
    ctx.save(); ctx.translate(m.x, y);
    const bob = m.state === 'walk' ? Math.sin(game.time * 9 + m.phase) * 1.5 : 0;
    ctx.translate(0, bob);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 2, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b3f1e'; ctx.beginPath(); ctx.ellipse(0, -20, 14, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8b5a2b'; ctx.beginPath(); ctx.arc(0, -40, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.ellipse(0, -37, 8, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-4, -42, 1.7, 0, Math.PI * 2); ctx.arc(4, -42, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b3f1e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-10, -26); ctx.lineTo(-19, -10); ctx.moveTo(10, -26); ctx.lineTo(19, -12); ctx.stroke();
    ctx.fillStyle = '#8b5a2b'; ctx.beginPath(); ctx.arc(-20, -8, 4, 0, Math.PI * 2); ctx.arc(20, -10, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b3f1e'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(18, 2, 14, 14); ctx.stroke();
    if (m.state === 'climb') { ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, -52); ctx.lineTo(-12, -60); ctx.moveTo(6, -52); ctx.lineTo(12, -60); ctx.stroke(); }
    ctx.restore();
  }
  function drawFruit(f, game) {
    if (f.collected) return;
    const y = Core.LEVEL_Y[f.level] - 22 + Math.sin(game.time * 3 + f.phase) * 3;
    ctx.save(); ctx.translate(f.x, y);
    ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(-3, -3, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.ellipse(5, -9, 6, 3, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); });
    ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game;
    const fruits = g.fruitsTotal - g.fruits.filter((f) => !f.collected).length;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#21452a'); header.addColorStop(1, '#0b1b10');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.4)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('kangaroo.logo'), 26, 24);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('kangaroo.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fef3c7'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('kangaroo.headerLevel'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('kangaroo.headerFruit'), { fruits, total: g.fruitsTotal }), W - 26, 32);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('kangaroo.headerLives'), { lives: g.lives }), W - 26, 48);
    const progress = g.fruitsTotal ? fruits / g.fruitsTotal : 0;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#fbbf24'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * progress), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 480, height = 80, x = (W - width) / 2, y = 248;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(8, 22, 12, 0.94)'; ctx.fill(); ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.82)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(); const g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.save();
    if (now < state.shakeUntil) { const strength = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength); }
    drawBackground(g); g.fruits.forEach((f) => drawFruit(f, g)); drawJoey(g); g.monkeys.forEach((m) => drawMonkey(m, g)); drawKangaroo(g); drawEffects(); ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('kangaroo.readyStatus');
    if (g.phase === 'won') return t('kangaroo.wonStatus');
    if (g.phase === 'lost') return t('kangaroo.lostStatus');
    const monkeys = g.monkeys.filter((m) => !m.out).length;
    const fruits = g.fruits.filter((f) => !f.collected).length;
    return format(t('kangaroo.playingStatus'), { level: g.level + 1, fruits, monkeys });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `kangaroo-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game; const fruits = g.fruitsTotal - g.fruits.filter((f) => !f.collected).length;
    scoreEl.textContent = String(g.score); levelEl.textContent = format(t('kangaroo.levelValue'), { level: g.stage, max: g.maxStage });
    fruitEl.textContent = `${fruits}/${g.fruitsTotal}`; livesEl.textContent = String(g.lives); monkeysEl.textContent = String(g.monkeys.filter((m) => !m.out).length);
    bestEl.textContent = state.best === null ? t('kangaroo.bestNone') : format(t('kangaroo.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((b) => { const dir = b.dataset.kangarooMove; b.disabled = !playing; b.classList.toggle('is-active', playing && ((dir === 'left' && state.keys.has('left')) || (dir === 'right' && state.keys.has('right')))); });
    punchButton.disabled = !playing;
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'kangaroo-line is-system'; p.textContent = t('kangaroo.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `kangaroo-line is-${entry.kind || 'narration'}`; p.textContent = formatEntry(entry); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('kangaroo.readyTitle'); journeyText.textContent = t('kangaroo.readyText'); journeyNext.textContent = t('kangaroo.startRescue'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('kangaroo.wonTitle'); journeyText.textContent = format(t('kangaroo.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('kangaroo.playAgain'); }
    else { journeyTitle.textContent = t('kangaroo.lostTitle'); journeyText.textContent = format(t('kangaroo.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('kangaroo.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6 }); } }
  function popup(x, y, text, color) { state.popups.push({ x, y, text, color: color || '#fde68a', life: 1, maxLife: 1 }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 70 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 130 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      const y = event.level !== undefined ? Core.LEVEL_Y[event.level] - 30 : 330;
      if (event.type === 'fruit') { burst(event.x, y, '#f97316', 14, 130); ring(event.x, y, 'rgba(249, 115, 22, ALPHA)', 0.55); popup(event.x, y - 28, `+${event.points}`, '#fdba74'); }
      else if (event.type === 'punch') { state.punchUntil = now + 170; burst(event.x, y, '#fde047', 18, 150); ring(event.x, y, 'rgba(253, 224, 71, ALPHA)', 0.6); popup(event.x, y - 32, `+${event.points}`, '#fde047'); state.shakeUntil = now + 110; }
      else if (event.type === 'whiff') { /* no effect */ }
      else if (event.type === 'hit') { burst(360, 440, '#fb7185', 24, 170); ring(360, 440, 'rgba(251, 113, 133, ALPHA)', 0.65); popup(360, 410, t('kangaroo.hitPopup'), '#fda4af'); state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320; state.keys.clear(); state.touchDir = null; syncMove(); }
      else if (event.type === 'joeyHit') { state.banner = { title: t('kangaroo.joeyBanner'), sub: t('kangaroo.joeyBannerSub'), until: now + 1000 }; burst(Core.JOEY_X, 210, '#fda4af', 18, 150); state.flashUntil = now + 200; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.keys.clear(); state.touchDir = null; syncMove(); }
      else if (event.type === 'stageClear') { burst(360, 320, '#86efac', 26, 190); popup(360, 292, `+${event.bonus}`, '#86efac'); }
      else if (event.type === 'stageStart') { state.keys.clear(); state.touchDir = null; syncMove(); state.banner = { title: format(t('kangaroo.stageBanner'), { stage: state.game.stage }), sub: format(t('kangaroo.stageBannerSub'), { fruits: state.game.fruitsTotal, monkeys: state.game.monkeysTotal }), until: now + 1400 }; }
      else if (event.type === 'matchEnd') { syncBest(); if (event.won) { burst(360, 320, '#fbbf24', 42, 220); state.banner = { title: t('kangaroo.wonBanner'), sub: format(t('kangaroo.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 }; } else { state.banner = { title: t('kangaroo.lostBanner'), sub: format(t('kangaroo.lostBannerSub'), { score: event.score }), until: now + 1500 }; } renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    if (state.game.phase === 'playing') { state.accumulator += delta; let steps = 0; while (state.accumulator >= FIXED_STEP && steps < 12) { const e = Core.update(state.game, FIXED_STEP); if (e.length) handleEvents(e); state.accumulator -= FIXED_STEP; steps += 1; } if (steps >= 12) state.accumulator = 0; }
    state.hudTimer += delta; if (state.hudTimer >= 0.08) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function computeMove() { let dx = 0; if (state.keys.has('left')) dx -= 1; if (state.keys.has('right')) dx += 1; if (dx === 0 && state.touchDir) dx = state.touchDir === 'left' ? -1 : 1; return dx; }
  function syncMove() { if (state.game.phase === 'playing') Core.setMove(state.game, computeMove()); renderActions(); }
  function startGame() {
    state.keys.clear(); state.touchDir = null; state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('kangaroo.stageBanner'), { stage: 1 }), sub: format(t('kangaroo.stageBannerSub'), { fruits: state.game.fruitsTotal, monkeys: state.game.monkeysTotal }), until: performance.now() + 1400 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; state.punchUntil = 0; Core.setMove(state.game, 0); renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doPunch() { if (state.game.phase !== 'playing') return; const e = Core.punch(state.game); if (!e.length) return; handleEvents(e); renderAll(); }
  function climb(dir) { if (state.game.phase !== 'playing') return; Core.climb(state.game, dir); renderAll(); canvas.focus({ preventScroll: true }); }
  moveButtons.forEach((button) => {
    const dir = button.dataset.kangarooMove;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault(); if (state.game.phase !== 'playing') return;
      if (dir === 'up' || dir === 'down') { climb(dir === 'up' ? 1 : -1); return; }
      state.touchDir = dir; syncMove(); canvas.focus({ preventScroll: true });
    });
    if (dir === 'left' || dir === 'right') {
      const stop = () => { if (state.touchDir === dir) { state.touchDir = null; syncMove(); } };
      button.addEventListener('pointerup', stop); button.addEventListener('pointercancel', stop); button.addEventListener('pointerleave', stop);
    }
  });
  window.addEventListener('pointerup', () => { if (state.touchDir) { state.touchDir = null; syncMove(); } });
  window.addEventListener('pointercancel', () => { if (state.touchDir) { state.touchDir = null; syncMove(); } });
  punchButton.addEventListener('pointerdown', (event) => { event.preventDefault(); doPunch(); canvas.focus({ preventScroll: true }); });
  punchButton.addEventListener('click', (event) => { if (event.detail === 0) { doPunch(); canvas.focus({ preventScroll: true }); } });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    if (target && target.closest && target.closest('button, a')) return;
    if (KEY_LEFT[raw]) { event.preventDefault(); if (!state.keys.has('left')) { state.keys.add('left'); syncMove(); } return; }
    if (KEY_RIGHT[raw]) { event.preventDefault(); if (!state.keys.has('right')) { state.keys.add('right'); syncMove(); } return; }
    if (key === 'ArrowUp' || key === 'w') { event.preventDefault(); if (!event.repeat) climb(1); return; }
    if (key === 'ArrowDown' || key === 's') { event.preventDefault(); if (!event.repeat) climb(-1); return; }
    if (key === ' ' || key === 'Enter') { event.preventDefault(); if (!event.repeat) doPunch(); return; }
  });
  document.addEventListener('keyup', (event) => { const raw = event.key; if (KEY_LEFT[raw] && state.keys.delete('left')) syncMove(); if (KEY_RIGHT[raw] && state.keys.delete('right')) syncMove(); });
  window.addEventListener('blur', () => { if (state.keys.size || state.touchDir) { state.keys.clear(); state.touchDir = null; syncMove(); } });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.KangarooGame = { getState: () => state.game, getBest: () => state.best };
})();
