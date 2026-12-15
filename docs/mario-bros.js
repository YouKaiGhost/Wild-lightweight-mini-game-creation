(function () {
  const Core = window.MarioBrosCore;
  if (!Core) return;
  const canvas = document.getElementById('mario-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('mario-journey'), journeyTitle = $('mario-journey-title'), journeyText = $('mario-journey-text'), journeyNext = $('mario-journey-next');
  const logEl = $('mario-log'), statusDot = $('mario-status-dot'), statusText = $('mario-status-text');
  const scoreEl = $('mario-score'), stageEl = $('mario-stage'), enemiesEl = $('mario-enemies'), livesEl = $('mario-lives'), bestEl = $('mario-best');
  const newButton = $('mario-new'), jumpButton = $('mario-jump'), downButton = $('mario-down');
  const moveButtons = Array.from(document.querySelectorAll('[data-mario-move]'));
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-mario-bros-best';
  const ENEMY_COLORS = ['#4ade80', '#fb7185', '#60a5fa', '#fbbf24', '#c084fc'];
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
  function enemiesLeft(game) { return game.enemies.filter((e) => !e.out).length; }
  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function platformBelow(game) { let bestY = Core.LEVEL_Y[0]; for (const y of Core.LEVEL_Y) { if (y >= game.player.y - 1 && y < bestY) bestY = y; } return bestY; }
  function drawBackground(game) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H);
    bg.addColorStop(0, '#0a1024'); bg.addColorStop(0.55, '#111c3a'); bg.addColorStop(1, '#070b16');
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // brick wall
    ctx.fillStyle = 'rgba(30, 48, 86, 0.55)';
    for (let y = HEADER_H + 8; y < H - 8; y += 26) { for (let x = (Math.floor(y / 26) % 2) * 24 - 12; x < W; x += 52) { rr(x + 1, y + 1, 48, 22, 4); ctx.fill(); } }
    // side pipes
    [36, 684].forEach((x, i) => {
      const g = ctx.createLinearGradient(x - 22, 0, x + 22, 0); g.addColorStop(0, '#0f766e'); g.addColorStop(0.5, '#2dd4bf'); g.addColorStop(1, '#115e59');
      ctx.fillStyle = g; ctx.fillRect(x - 20, HEADER_H + 16, 40, H - HEADER_H - 40);
      ctx.strokeStyle = 'rgba(8, 20, 34, 0.6)'; ctx.lineWidth = 3; ctx.strokeRect(x - 20, HEADER_H + 16, 40, H - HEADER_H - 40);
      [190, 350, 470].forEach((y) => { ctx.fillStyle = '#14b8a6'; rr(x - 26, y, 52, 18, 5); ctx.fill(); ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 2.5; ctx.stroke(); });
      ctx.fillStyle = 'rgba(224, 242, 254, 0.18)'; ctx.fillRect(x - 12 - i * 2, HEADER_H + 20, 5, H - HEADER_H - 48);
    });
    // platforms
    Core.LEVEL_Y.forEach((y, i) => {
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; rr(58, y + 13, 610, 9, 4); ctx.fill();
      const g = ctx.createLinearGradient(0, y - 5, 0, y + 14); g.addColorStop(0, i === 2 ? '#8b5cf6' : i === 1 ? '#38bdf8' : '#f97316'); g.addColorStop(1, '#1e293b');
      rr(58, y - 5, 604, 19, 7); ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      for (let x = 82; x < 642; x += 44) { ctx.beginPath(); ctx.arc(x, y + 5, 2.2, 0, Math.PI * 2); ctx.fill(); }
      // support brackets
      [90, 354, 618].forEach((x) => { ctx.fillStyle = 'rgba(15, 23, 42, 0.7)'; ctx.beginPath(); ctx.moveTo(x - 12, y + 14); ctx.lineTo(x + 12, y + 14); ctx.lineTo(x, y + 28); ctx.closePath(); ctx.fill(); });
    });
    // target arrows on the far wall
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    for (let i = 0; i < 5; i += 1) { ctx.beginPath(); ctx.arc(200 + i * 80, 150, 7, 0, Math.PI * 2); ctx.fill(); }
    const vig = ctx.createRadialGradient(360, 350, 220, 360, 350, 580);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.4)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawEnemy(e, game) {
    if (e.out) return;
    const color = ENEMY_COLORS[(e.id - 1) % ENEMY_COLORS.length], y = Core.LEVEL_Y[e.tier];
    const flipped = e.state === 'flipped';
    const bob = flipped ? 0 : Math.sin(game.time * 9 + e.phase) * 1.4;
    ctx.save(); ctx.translate(e.x, y - 22 + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 24 - bob, 20, 5, 0, 0, Math.PI * 2); ctx.fill();
    if (flipped) {
      ctx.save(); ctx.translate(0, 4); ctx.rotate(Math.PI); ctx.translate(0, 2);
      ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, 0, 20, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.ellipse(0, 3, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(-2, -5); ctx.moveTo(8, -10); ctx.lineTo(2, -5); ctx.moveTo(-2, -10); ctx.lineTo(-8, -5); ctx.moveTo(2, -10); ctx.lineTo(8, -5); ctx.stroke();
      ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(-19, -2, 7, 0, Math.PI * 2); ctx.arc(19, -2, 7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      const ratio = Math.max(0, Math.min(1, e.flipTimer / Core.FLIP_TIME));
      ctx.fillStyle = 'rgba(2, 6, 23, 0.75)'; rr(-22, -37, 44, 6, 3); ctx.fill();
      ctx.fillStyle = ratio > 0.35 ? '#fbbf24' : '#fb7185'; rr(-22, -37, 44 * ratio, 6, 3); ctx.fill();
    } else {
      const dir = e.dir >= 0 ? 1 : -1;
      ctx.save(); ctx.scale(dir, 1);
      // feet
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.ellipse(-10, 17, 7, 4, 0, 0, Math.PI * 2); ctx.ellipse(10, 17, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
      // shell/body
      ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, 1, 20, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(-7, -4, 8, 5, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.ellipse(0, 5, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
      // head
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(17, -8, 10, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(20, -10, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(21, -10, 1.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.ellipse(26, -6, 3.5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  function drawPlayer(game) {
    const p = game.player, x = p.x, y = p.y, air = !p.grounded;
    const blink = game.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    const shadowY = platformBelow(game), lift = Math.max(0, shadowY - y);
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.1, 0.3 - lift / 260)})`; ctx.beginPath(); ctx.ellipse(x, shadowY + 1, 18 - lift * 0.04, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = blink ? 0.42 : 1; ctx.translate(x, y); ctx.scale(p.face < 0 ? -1 : 1, 1);
    const armY = air ? -46 : -20;
    // legs and shoes
    ctx.fillStyle = '#1d4ed8'; rr(-12, -19, 10, 17, 4); ctx.fill(); rr(2, -19, 10, 17, 4); ctx.fill();
    ctx.fillStyle = '#78350f'; rr(-15, -4, 14, 6, 3); ctx.fill(); rr(1, -4, 14, 6, 3); ctx.fill();
    // overalls and red shirt
    ctx.fillStyle = '#2563eb'; rr(-15, -37, 30, 22, 8); ctx.fill();
    ctx.fillStyle = '#dc2626'; rr(-18, -46, 36, 14, 7); ctx.fill();
    ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8, -43); ctx.lineTo(-6, -31); ctx.moveTo(8, -43); ctx.lineTo(6, -31); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(-6, -31, 1.8, 0, Math.PI * 2); ctx.arc(6, -31, 1.8, 0, Math.PI * 2); ctx.fill();
    // arms
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-15, -41); ctx.lineTo(-22, armY); ctx.moveTo(15, -41); ctx.lineTo(22, armY); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(-22, armY, 4.2, 0, Math.PI * 2); ctx.arc(22, armY, 4.2, 0, Math.PI * 2); ctx.fill();
    // head and cap
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -58, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(0, -63, 14, Math.PI, 0); ctx.lineTo(14, -61); ctx.lineTo(-14, -61); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b91c1c'; rr(0, -66, 25, 6, 3); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(5, -57, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3f2a1a'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(0, -50); ctx.quadraticCurveTo(8, -45, 16, -52); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(-6, -53, 2.6, 0, Math.PI * 2); ctx.fill();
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
    const g = state.game, left = enemiesLeft(g), done = g.enemiesTotal - left;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#271a3d'); header.addColorStop(1, '#0d1024');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(248, 113, 113, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fee2e2'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('mariobros.logo'), 26, 24);
    ctx.fillStyle = 'rgba(254, 226, 226, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('mariobros.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fee2e2'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('mariobros.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('mariobros.headerEnemies'), { left, total: g.enemiesTotal }), W - 26, 32);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('mariobros.headerLives'), { lives: g.lives }), W - 26, 48);
    const progress = g.enemiesTotal ? done / g.enemiesTotal : 0;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#f87171'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * progress), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 246;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(12, 10, 28, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(248, 113, 113, 0.75)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fee2e2'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(254, 226, 226, 0.84)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.save();
    if (now < state.shakeUntil) { const strength = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength); }
    drawBackground(g); g.enemies.forEach((e) => drawEnemy(e, g)); drawPlayer(g); drawEffects(); ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('mariobros.readyStatus');
    if (g.phase === 'won') return t('mariobros.wonStatus');
    if (g.phase === 'lost') return t('mariobros.lostStatus');
    return format(t('mariobros.playingStatus'), { stage: g.stage, left: enemiesLeft(g), total: g.enemiesTotal });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `kangaroo-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, left = enemiesLeft(g);
    scoreEl.textContent = String(g.score); stageEl.textContent = format(t('mariobros.stageValue'), { stage: g.stage, max: g.maxStage });
    enemiesEl.textContent = `${left}/${g.enemiesTotal}`; livesEl.textContent = String(g.lives);
    bestEl.textContent = state.best === null ? t('mariobros.bestNone') : format(t('mariobros.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((b) => { const dir = b.dataset.marioMove; b.disabled = !playing || dir === 'up' || dir === 'down'; b.classList.toggle('is-active', playing && dir === 'left' && (state.keys.has('left') || state.touchDir === 'left') || playing && dir === 'right' && (state.keys.has('right') || state.touchDir === 'right')); });
    jumpButton.disabled = !playing; downButton.disabled = !playing;
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'kangaroo-line is-system'; p.textContent = t('mariobros.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `kangaroo-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('mariobros.readyTitle'); journeyText.textContent = t('mariobros.readyText'); journeyNext.textContent = t('mariobros.startFloor'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('mariobros.wonTitle'); journeyText.textContent = format(t('mariobros.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('mariobros.playAgain'); }
    else { journeyTitle.textContent = t('mariobros.lostTitle'); journeyText.textContent = format(t('mariobros.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('mariobros.playAgain'); }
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
      const ey = event.y !== undefined ? event.y - 24 : 330;
      if (event.type === 'bump') { burst(event.x, ey, '#fbbf24', 16, 140); ring(event.x, ey, 'rgba(251, 191, 36, ALPHA)', 0.5); popup(event.x, ey - 26, `+${event.points}`, '#fde047'); state.shakeUntil = now + 80; }
      else if (event.type === 'kick') { burst(event.x, ey, '#86efac', 22, 180); ring(event.x, ey, 'rgba(134, 239, 172, ALPHA)', 0.6); popup(event.x, ey - 28, `+${event.points}`, '#86efac'); state.shakeUntil = now + 110; }
      else if (event.type === 'hit') { burst(event.x, event.y - 26, '#fb7185', 24, 170); ring(event.x, event.y - 26, 'rgba(251, 113, 133, ALPHA)', 0.65); popup(event.x, event.y - 58, t('mariobros.hitPopup'), '#fda4af'); state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320; resetInput(); syncMove(); }
      else if (event.type === 'stageClear') { burst(360, 330, '#86efac', 26, 190); popup(360, 298, `+${event.bonus}`, '#86efac'); }
      else if (event.type === 'stageStart') { resetInput(); syncMove(); state.banner = { title: format(t('mariobros.stageBanner'), { stage: state.game.stage }), sub: t('mariobros.stageBannerSub'), until: now + 1400 }; }
      else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) { burst(360, 330, '#fbbf24', 42, 220); state.banner = { title: t('mariobros.wonBanner'), sub: format(t('mariobros.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 }; }
        else { state.banner = { title: t('mariobros.lostBanner'), sub: format(t('mariobros.lostBannerSub'), { score: event.score }), until: now + 1500 }; }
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
    state.banner = { title: format(t('mariobros.stageBanner'), { stage: 1 }), sub: t('mariobros.stageBannerSub'), until: performance.now() + 1400 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; Core.setMove(state.game, 0); renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doJump() { if (state.game.phase !== 'playing') return; Core.jump(state.game); canvas.focus({ preventScroll: true }); }
  function doDrop() { if (state.game.phase !== 'playing') return; Core.drop(state.game); canvas.focus({ preventScroll: true }); }
  moveButtons.forEach((button) => {
    const dir = button.dataset.marioMove;
    button.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing' || dir === 'up') return; state.touchDir = dir; syncMove(); canvas.focus({ preventScroll: true }); });
    const stop = () => { if (state.touchDir === dir) { state.touchDir = null; syncMove(); } };
    button.addEventListener('pointerup', stop); button.addEventListener('pointercancel', stop); button.addEventListener('pointerleave', stop);
  });
  window.addEventListener('pointerup', () => { if (state.touchDir) { state.touchDir = null; syncMove(); } });
  window.addEventListener('pointercancel', () => { if (state.touchDir) { state.touchDir = null; syncMove(); } });
  jumpButton.addEventListener('pointerdown', (event) => { event.preventDefault(); doJump(); });
  jumpButton.addEventListener('click', (event) => { if (event.detail === 0) doJump(); });
  downButton.addEventListener('pointerdown', (event) => { event.preventDefault(); doDrop(); });
  downButton.addEventListener('click', (event) => { if (event.detail === 0) doDrop(); });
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
    if (raw === 'ArrowDown' || key === 's') { event.preventDefault(); if (!event.repeat) doDrop(); return; }
    if (raw === 'ArrowUp' || key === 'w') { event.preventDefault(); return; }
    if (key === ' ' || key === 'Enter') { event.preventDefault(); if (!event.repeat) doJump(); }
  });
  document.addEventListener('keyup', (event) => { const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if ((raw === 'ArrowLeft' || key === 'a') && state.keys.delete('left')) syncMove(); if ((raw === 'ArrowRight' || key === 'd') && state.keys.delete('right')) syncMove(); });
  window.addEventListener('blur', () => { if (state.keys.size || state.touchDir) { resetInput(); syncMove(); } });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.MarioBrosGame = { getState: () => state.game, getBest: () => state.best };
})();
