(function () {
  const Core = window.FrostbiteCore;
  if (!Core) return;
  const canvas = document.getElementById('frost-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('frost-journey'), journeyTitle = $('frost-journey-title'), journeyText = $('frost-journey-text'), journeyNext = $('frost-journey-next');
  const logEl = $('frost-log'), statusDot = $('frost-status-dot'), statusText = $('frost-status-text');
  const scoreEl = $('frost-score'), stageEl = $('frost-stage'), iglooEl = $('frost-igloo'), livesEl = $('frost-lives'), tempEl = $('frost-temp'), bestEl = $('frost-best');
  const newButton = $('frost-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-frost-move]'));
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-frostbite-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, keys: new Set(), touchDir: null
  };
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function drawBackground(game) {
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, 150); sky.addColorStop(0, '#0b2a4a'); sky.addColorStop(1, '#4f8fb5');
    ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, 100);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.75)'; ctx.beginPath(); ctx.arc(606, 108, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(224, 242, 254, 0.18)'; ctx.beginPath(); ctx.arc(606, 108, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a5d7c';
    ctx.beginPath(); ctx.moveTo(0, 150); ctx.lineTo(110, 96); ctx.lineTo(220, 150); ctx.lineTo(380, 104); ctx.lineTo(530, 150); ctx.lineTo(660, 114); ctx.lineTo(720, 150); ctx.closePath(); ctx.fill();
    // river bands
    for (let r = 1; r <= 4; r += 1) {
      const y = Core.ROW_Y[r], g = ctx.createLinearGradient(0, y - 43, 0, y + 43);
      g.addColorStop(0, r % 2 ? '#0c4a6e' : '#0f5f82'); g.addColorStop(1, r % 2 ? '#082f49' : '#0b3b57');
      ctx.fillStyle = g; ctx.fillRect(60, y - 43, 600, 86);
      for (let k = 0; k < 4; k += 1) { const sx = W - ((game.time * 60 + k * 173 + r * 55) % (W + 140)); ctx.strokeStyle = 'rgba(186, 230, 253, 0.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, y - 24 + k * 16); ctx.quadraticCurveTo(sx + 18, y - 27 + k * 16, sx + 36, y - 24 + k * 16); ctx.stroke(); }
    }
    // snow banks
    const topG = ctx.createLinearGradient(0, 92, 0, 150); topG.addColorStop(0, '#dbeafe'); topG.addColorStop(1, '#93c5fd');
    ctx.fillStyle = topG; ctx.fillRect(0, 98, W, 52);
    ctx.fillStyle = '#eff6ff'; for (let x = 0; x < W; x += 64) { ctx.beginPath(); ctx.ellipse(x + 20, 100, 42, 10, 0, 0, Math.PI * 2); ctx.fill(); }
    const botG = ctx.createLinearGradient(0, 522, 0, H); botG.addColorStop(0, '#93c5fd'); botG.addColorStop(1, '#dbeafe');
    ctx.fillStyle = botG; ctx.fillRect(0, 522, W, H - 522);
    ctx.fillStyle = '#eff6ff'; for (let x = 20; x < W; x += 70) { ctx.beginPath(); ctx.ellipse(x, 526, 46, 11, 0, 0, Math.PI * 2); ctx.fill(); }
    // pines on bottom bank
    [70, 150, 580, 660].forEach((x, i) => {
      ctx.fillStyle = '#14532d'; ctx.beginPath(); ctx.moveTo(x, 548 + (i % 2) * 8); ctx.lineTo(x + 20, 592 + (i % 2) * 4); ctx.lineTo(x - 20, 592 + (i % 2) * 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#166534'; ctx.beginPath(); ctx.moveTo(x, 562); ctx.lineTo(x + 16, 602); ctx.lineTo(x - 16, 602); ctx.closePath(); ctx.fill();
    });
    // igloo on top bank
    const gx = 360, gy = 130, need = game.blocksNeeded || 1, ratio = Math.max(0, Math.min(1, game.blocksGot / need)), done = ratio >= 1;
    ctx.save();
    if (done) { const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 160); ctx.fillStyle = `rgba(134, 239, 172, ${0.14 + pulse * 0.14})`; ctx.beginPath(); ctx.arc(gx, gy - 12, 48, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.2)'; ctx.beginPath(); ctx.ellipse(gx, gy + 4, 42, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(gx, gy, 36, Math.PI, 0); ctx.lineTo(gx + 36, gy + 4); ctx.lineTo(gx - 36, gy + 4); ctx.closePath(); ctx.fillStyle = '#1e3a5f'; ctx.fill();
    ctx.clip(); ctx.fillStyle = done ? '#bbf7d0' : '#e0f2fe'; const hgt = 40 * ratio; ctx.fillRect(gx - 40, gy + 4 - hgt, 80, hgt); ctx.strokeStyle = 'rgba(56, 74, 110, 0.35)'; ctx.lineWidth = 1.4;
    for (let yy = gy - 34; yy < gy + 6; yy += 10) { ctx.beginPath(); ctx.moveTo(gx - 40, yy); ctx.lineTo(gx + 40, yy); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = done ? '#22c55e' : '#334155'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(gx, gy, 36, Math.PI, 0); ctx.lineTo(gx + 36, gy + 4); ctx.lineTo(gx - 36, gy + 4); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = done ? '#166534' : '#1e293b'; ctx.beginPath(); ctx.moveTo(gx - 11, gy + 4); ctx.lineTo(gx - 11, gy - 10); ctx.arc(gx, gy - 10, 11, Math.PI, 0); ctx.lineTo(gx + 11, gy + 4); ctx.closePath(); ctx.fill();
    ctx.restore();
    const vig = ctx.createRadialGradient(360, 330, 240, 360, 330, 590); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawFloe(f, game) {
    const y = f.y;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(f.x + 52, y + 20, 50, 6, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createLinearGradient(0, y - 20, 0, y + 20); g.addColorStop(0, '#f0f9ff'); g.addColorStop(0.55, '#bae6fd'); g.addColorStop(1, '#38bdf8');
    rr(f.x, y - 18, 104, 36, 12); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(3, 105, 161, 0.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(f.x + 18, y - 8); ctx.lineTo(f.x + 36, y + 2); ctx.lineTo(f.x + 28, y + 12); ctx.moveTo(f.x + 70, y - 12); ctx.lineTo(f.x + 82, y - 2); ctx.lineTo(f.x + 76, y + 9); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; rr(f.x + 10, y - 13, 26, 4, 2); ctx.fill();
    for (const it of f.items) {
      if (it.done) continue;
      const ix = f.x + it.offset, iy = y - 2;
      if (it.kind === 'block') {
        ctx.save(); ctx.translate(ix, iy); const pulse = 0.5 + 0.5 * Math.sin(game.time * 5 + it.id);
        ctx.fillStyle = `rgba(125, 211, 252, ${0.18 + pulse * 0.14})`; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#38bdf8'; rr(-11, -11, 22, 22, 4); ctx.fill(); ctx.strokeStyle = '#075985'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.65)'; rr(-7, -7, 8, 6, 2); ctx.fill(); rr(2, 2, 5, 5, 1.5); ctx.fill(); ctx.restore();
      } else if (it.kind === 'fish') {
        ctx.save(); ctx.translate(ix, iy); ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-23, -7); ctx.lineTo(-23, 7); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(6, -2, 2.3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(6.8, -2, 1.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      } else if (it.kind === 'hazard') {
        ctx.save(); ctx.translate(ix, iy); const bob = Math.sin(game.time * 6 + it.id) * 1.5; ctx.translate(0, bob);
        ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#881337'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#fda4af'; ctx.beginPath(); ctx.moveTo(-12, -8); ctx.lineTo(-16, -3); ctx.lineTo(-9, -4); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(12, -8); ctx.lineTo(16, -3); ctx.lineTo(9, -4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-5, -3, 2, 0, Math.PI * 2); ctx.arc(5, -3, 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    }
    ctx.restore();
  }
  function drawPlayer(game) {
    const p = game.player, blink = game.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    const moving = Math.abs(p.moveX || 0) > 0.01, bob = moving ? Math.sin(game.time * 14) * 1.6 : Math.sin(game.time * 3) * 0.8;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 19, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = blink ? 0.42 : 1; ctx.translate(p.x, p.y + 18 + bob);
    // boots and legs
    ctx.fillStyle = '#1e3a8a'; rr(-11, -16, 9, 14, 4); ctx.fill(); rr(2, -16, 9, 14, 4); ctx.fill();
    ctx.fillStyle = '#3f2312'; rr(-14, -4, 13, 6, 3); ctx.fill(); rr(1, -4, 13, 6, 3); ctx.fill();
    // parka body
    ctx.fillStyle = '#f97316'; rr(-16, -38, 32, 24, 9); ctx.fill(); ctx.strokeStyle = '#c2410c'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; rr(-4, -37, 8, 22, 3); ctx.fill();
    // arms
    ctx.strokeStyle = '#f97316'; ctx.lineWidth = 7; ctx.lineCap = 'round'; const swing = moving ? Math.sin(game.time * 14) * 5 : 0;
    ctx.beginPath(); ctx.moveTo(-14, -32); ctx.lineTo(-20, -18 + swing); ctx.moveTo(14, -32); ctx.lineTo(20, -18 - swing); ctx.stroke();
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(-20, -17 + swing, 4.5, 0, Math.PI * 2); ctx.arc(20, -17 - swing, 4.5, 0, Math.PI * 2); ctx.fill();
    // fur hood and face
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(0, -53, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -52, 11.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(0, -58, 14, Math.PI, 0); ctx.lineTo(14, -55); ctx.lineTo(-14, -55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-4, -53, 1.8, 0, Math.PI * 2); ctx.arc(4, -53, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -47, 4, 0.15, Math.PI - 0.15); ctx.stroke();
    ctx.fillStyle = '#fda4af'; ctx.beginPath(); ctx.arc(-9, -48, 2.4, 0, Math.PI * 2); ctx.arc(9, -48, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = '900 19px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); });
    ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, pct = g.blocksNeeded ? g.blocksGot / g.blocksNeeded : 0;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#123c5e'); header.addColorStop(1, '#071d30');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e0f2fe'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('frostbite.logo'), 26, 24);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('frostbite.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#e0f2fe'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('frostbite.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#7dd3fc'; ctx.fillText(format(t('frostbite.headerIgloo'), { got: g.blocksGot, need: g.blocksNeeded }), W - 26, 32);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('frostbite.headerLives'), { lives: g.lives }), W - 26, 48);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.16)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#38bdf8'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * Math.min(1, pct)), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 246;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(6, 24, 40, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.75)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#e0f2fe'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.84)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.save();
    if (now < state.shakeUntil) { const strength = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength); }
    drawBackground(g); g.floes.forEach((f) => drawFloe(f, g)); drawPlayer(g); drawEffects(); ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('frostbite.readyStatus');
    if (g.phase === 'won') return t('frostbite.wonStatus');
    if (g.phase === 'lost') return t('frostbite.lostStatus');
    return format(t('frostbite.playingStatus'), { temp: Math.max(0, Math.ceil(g.tempTimer)), got: g.blocksGot, need: g.blocksNeeded });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); stageEl.textContent = format(t('frostbite.stageValue'), { stage: g.stage, max: g.maxStage });
    iglooEl.textContent = `${g.blocksGot}/${g.blocksNeeded}`; livesEl.textContent = String(g.lives);
    tempEl.textContent = format(t('frostbite.tempValue'), { temp: Math.max(0, Math.ceil(g.tempTimer)) });
    tempEl.classList.toggle('frost-cold', g.tempTimer <= 10);
    bestEl.textContent = state.best === null ? t('frostbite.bestNone') : format(t('frostbite.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((b) => { const dir = b.dataset.frostMove; b.disabled = !playing; b.classList.toggle('is-active', playing && ((dir === 'left' && (state.keys.has('left') || state.touchDir === 'left')) || (dir === 'right' && (state.keys.has('right') || state.touchDir === 'right')))); });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('frostbite.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('frostbite.readyTitle'); journeyText.textContent = t('frostbite.readyText'); journeyNext.textContent = t('frostbite.startCrossing'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('frostbite.wonTitle'); journeyText.textContent = format(t('frostbite.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('frostbite.playAgain'); }
    else { journeyTitle.textContent = t('frostbite.lostTitle'); journeyText.textContent = format(t('frostbite.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('frostbite.playAgain'); }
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
  function resetInput() { state.keys.clear(); state.touchDir = null; }
  function syncMove() {
    let dx = 0; if (state.keys.has('left')) dx -= 1; if (state.keys.has('right')) dx += 1;
    if (dx === 0 && state.touchDir) dx = state.touchDir === 'left' ? -1 : 1;
    if (state.game.phase === 'playing') Core.setMove(state.game, dx);
    renderActions();
  }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'block') { burst(event.x, event.y, '#7dd3fc', 16, 140); ring(event.x, event.y, 'rgba(125, 211, 252, ALPHA)', 0.55); popup(event.x, event.y - 28, `+${event.points}`, '#bae6fd'); }
      else if (event.type === 'iglooReady') { state.banner = { title: t('frostbite.iglooBanner'), sub: t('frostbite.iglooBannerSub'), until: now + 1400 }; burst(360, 106, '#86efac', 22, 150); }
      else if (event.type === 'fish') { burst(event.x, event.y, '#fb923c', 16, 140); ring(event.x, event.y, 'rgba(251, 146, 60, ALPHA)', 0.55); popup(event.x, event.y - 28, `+${event.points}`, '#fdba74'); }
      else if (event.type === 'coldWarning') { const p = state.game.player; popup(p.x, p.y - 56, t('frostbite.coldPopup'), '#bae6fd'); }
      else if (event.type === 'hit') { burst(event.x, event.y, '#fb7185', 24, 170); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.65); popup(event.x, event.y - 40, t('frostbite.hitPopup'), '#fda4af'); state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320; resetInput(); syncMove(); }
      else if (event.type === 'cold') { burst(event.x, event.y, '#7dd3fc', 26, 170); ring(event.x, event.y, 'rgba(125, 211, 252, ALPHA)', 0.65); popup(event.x, event.y - 40, t('frostbite.coldPopup'), '#bae6fd'); state.flashUntil = now + 250; state.flashColor = 'rgba(125, 211, 252, 0.26)'; state.shakeUntil = now + 300; resetInput(); syncMove(); }
      else if (event.type === 'stageClear') { burst(360, 330, '#86efac', 26, 190); popup(360, 298, `+${event.bonus}`, '#86efac'); }
      else if (event.type === 'stageStart') { resetInput(); syncMove(); state.banner = { title: format(t('frostbite.stageBanner'), { stage: state.game.stage }), sub: t('frostbite.stageBannerSub'), until: now + 1400 }; }
      else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) { burst(360, 330, '#fbbf24', 42, 220); state.banner = { title: t('frostbite.wonBanner'), sub: format(t('frostbite.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 }; }
        else { state.banner = { title: t('frostbite.lostBanner'), sub: format(t('frostbite.lostBannerSub'), { score: event.score }), until: now + 1500 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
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
  function startGame() {
    resetInput(); state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('frostbite.stageBanner'), { stage: 1 }), sub: t('frostbite.stageBannerSub'), until: performance.now() + 1400 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; Core.setMove(state.game, 0); renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doJump(dir) { if (state.game.phase !== 'playing') return; const e = Core.jump(state.game, dir); if (e.length) handleEvents(e); renderAll(); canvas.focus({ preventScroll: true }); }
  moveButtons.forEach((button) => {
    const dir = button.dataset.frostMove;
    button.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; if (dir === 'up' || dir === 'down') { doJump(dir === 'up' ? 1 : -1); return; } state.touchDir = dir; syncMove(); canvas.focus({ preventScroll: true }); });
    if (dir === 'left' || dir === 'right') { const stop = () => { if (state.touchDir === dir) { state.touchDir = null; syncMove(); } }; button.addEventListener('pointerup', stop); button.addEventListener('pointercancel', stop); button.addEventListener('pointerleave', stop); }
  });
  window.addEventListener('pointerup', () => { if (state.touchDir) { state.touchDir = null; syncMove(); } });
  window.addEventListener('pointercancel', () => { if (state.touchDir) { state.touchDir = null; syncMove(); } });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    if (target && target.closest && target.closest('button, a')) return;
    if (raw === 'ArrowLeft' || key === 'a') { event.preventDefault(); if (!event.repeat && !state.keys.has('left')) { state.keys.add('left'); syncMove(); } return; }
    if (raw === 'ArrowRight' || key === 'd') { event.preventDefault(); if (!event.repeat && !state.keys.has('right')) { state.keys.add('right'); syncMove(); } return; }
    if (raw === 'ArrowUp' || key === 'w') { event.preventDefault(); if (!event.repeat) doJump(1); return; }
    if (raw === 'ArrowDown' || key === 's') { event.preventDefault(); if (!event.repeat) doJump(-1); }
  });
  document.addEventListener('keyup', (event) => { const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if ((raw === 'ArrowLeft' || key === 'a') && state.keys.delete('left')) syncMove(); if ((raw === 'ArrowRight' || key === 'd') && state.keys.delete('right')) syncMove(); });
  window.addEventListener('blur', () => { if (state.keys.size || state.touchDir) { resetInput(); syncMove(); } });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.FrostbiteGame = { getState: () => state.game, getBest: () => state.best };
})();
