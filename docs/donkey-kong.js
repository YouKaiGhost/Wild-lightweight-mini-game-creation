(function () {
  const Core = window.DonkeyKongCore;
  if (!Core) return;
  const canvas = document.getElementById('donkey-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('donkey-journey'), journeyTitle = $('donkey-journey-title'), journeyText = $('donkey-journey-text'), journeyNext = $('donkey-journey-next');
  const logEl = $('donkey-log'), statusDot = $('donkey-status-dot'), statusText = $('donkey-status-text');
  const scoreEl = $('donkey-score'), towerEl = $('donkey-tower'), floorEl = $('donkey-floor'), livesEl = $('donkey-lives'), bestEl = $('donkey-best');
  const newButton = $('donkey-new'), jumpButton = $('donkey-jump');
  const moveButtons = Array.from(document.querySelectorAll('[data-donkey-move]'));
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-donkey-kong-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, keys: new Set(), touchDir: null, face: 1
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
  function jumpLift(game) { if (!game.jumpTimer || game.jumpTimer <= 0) return 0; const p = Math.max(0, Math.min(1, 1 - game.jumpTimer / Core.JUMP_TIME)); return Math.sin(Math.PI * p) * 40; }
  function drawBackground(game) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H);
    bg.addColorStop(0, '#0a1028'); bg.addColorStop(0.5, '#18224a'); bg.addColorStop(1, '#080c1a');
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    for (let i = 0; i < 32; i += 1) {
      const x = (i * 97 + 31) % W, y = HEADER_H + 18 + (i * 53) % 180, a = 0.35 + 0.35 * Math.sin(game.time * 1.5 + i);
      ctx.fillStyle = `rgba(254, 243, 199, ${a})`; ctx.beginPath(); ctx.arc(x, y, i % 5 === 0 ? 2 : 1.2, 0, Math.PI * 2); ctx.fill();
    }
    // distant city blocks
    ctx.fillStyle = 'rgba(11, 18, 40, 0.72)';
    for (let i = 0; i < 12; i += 1) { const w = 48 + (i * 17) % 34, h = 90 + (i * 41) % 140, x = i * 64 - 12, y = H - h - 14; ctx.fillRect(x, y, w, h); }
    ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
    for (let i = 0; i < 36; i += 1) { const x = 20 + (i * 67) % 690, y = 426 + (i * 31) % 150; ctx.fillRect(x, y, 4, 6); }
    // ladders behind girders
    Core.LADDERS.forEach((ladder) => {
      const yTop = Core.LEVEL_Y[ladder.high], yBottom = Core.LEVEL_Y[ladder.low];
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(ladder.x - 12, yTop); ctx.lineTo(ladder.x - 12, yBottom); ctx.moveTo(ladder.x + 12, yTop); ctx.lineTo(ladder.x + 12, yBottom); ctx.stroke();
      ctx.strokeStyle = '#d97706'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(ladder.x - 12, yTop); ctx.lineTo(ladder.x - 12, yBottom); ctx.moveTo(ladder.x + 12, yTop); ctx.lineTo(ladder.x + 12, yBottom); ctx.stroke();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.5;
      for (let y = yTop + 12; y < yBottom - 4; y += 17) { ctx.beginPath(); ctx.moveTo(ladder.x - 12, y); ctx.lineTo(ladder.x + 12, y); ctx.stroke(); }
    });
    // girders
    Core.LEVEL_Y.forEach((y, i) => {
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; rr(50, y + 16, 620, 8, 4); ctx.fill();
      const g = ctx.createLinearGradient(0, y, 0, y + 18); g.addColorStop(0, i === 3 ? '#ef7a55' : '#dd6848'); g.addColorStop(1, '#8b2f22');
      rr(46, y, 628, 18, 6); ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(255, 214, 170, 0.32)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255, 229, 194, 0.42)';
      for (let x = 64; x < 660; x += 38) { ctx.beginPath(); ctx.arc(x, y + 9, 2, 0, Math.PI * 2); ctx.fill(); }
    });
    // side scaffolding
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)'; ctx.lineWidth = 3;
    for (let x = 24; x <= 696; x += 648) { ctx.beginPath(); ctx.moveTo(x, HEADER_H + 12); ctx.lineTo(x, H - 18); ctx.stroke(); }
    for (let y = HEADER_H + 52; y < H; y += 74) { ctx.beginPath(); ctx.moveTo(22, y); ctx.lineTo(56, y); ctx.moveTo(664, y); ctx.lineTo(698, y); ctx.stroke(); }
    const vig = ctx.createRadialGradient(360, 330, 220, 360, 330, 575);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawGorilla(game) {
    const x = Core.DK_X, y = Core.LEVEL_Y[3], bob = Math.sin(game.time * 2.2) * 2;
    ctx.save(); ctx.translate(x, y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 2, 45, 9, 0, 0, Math.PI * 2); ctx.fill();
    // legs
    ctx.fillStyle = '#6b3414'; rr(-32, -24, 25, 26, 11); ctx.fill(); rr(7, -24, 25, 26, 11); ctx.fill();
    // arms
    const wave = Math.sin(game.time * 4) * 6;
    ctx.strokeStyle = '#7c3f16'; ctx.lineWidth = 17; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-30, -58); ctx.lineTo(-47, -22 + wave * 0.2); ctx.moveTo(30, -58); ctx.lineTo(48, -34 - wave * 0.5); ctx.stroke();
    ctx.fillStyle = '#7c3f16'; ctx.beginPath(); ctx.arc(-48, -19 + wave * 0.2, 11, 0, Math.PI * 2); ctx.arc(49, -31 - wave * 0.5, 11, 0, Math.PI * 2); ctx.fill();
    // body
    ctx.fillStyle = '#8b4513'; ctx.beginPath(); ctx.ellipse(0, -48, 36, 38, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d6a35c'; ctx.beginPath(); ctx.ellipse(0, -41, 19, 23, 0, 0, Math.PI * 2); ctx.fill();
    // tie
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.moveTo(-5, -60); ctx.lineTo(5, -60); ctx.lineTo(8, -38); ctx.lineTo(0, -29); ctx.lineTo(-8, -38); ctx.closePath(); ctx.fill();
    // head
    ctx.fillStyle = '#8b4513'; ctx.beginPath(); ctx.arc(0, -92, 26, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-27, -98, 10, 0, Math.PI * 2); ctx.arc(27, -98, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d6a35c'; ctx.beginPath(); ctx.ellipse(0, -85, 18, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(-8, -98, 5, 4, 0, 0, Math.PI * 2); ctx.ellipse(8, -98, 5, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-8, -98, 2, 0, Math.PI * 2); ctx.arc(8, -98, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a2410'; ctx.beginPath(); ctx.arc(-3, -88, 2, 0, Math.PI * 2); ctx.arc(3, -88, 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4a2410'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-10, -80); ctx.quadraticCurveTo(0, -73, 10, -80); ctx.stroke();
    ctx.restore();
  }
  function drawPauline(game) {
    const x = Core.PAULINE_X, y = Core.LEVEL_Y[3], wave = Math.sin(game.time * 5) * 5, bob = Math.sin(game.time * 3) * 1.5;
    ctx.save(); ctx.translate(x, y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 2, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
    // legs
    ctx.strokeStyle = '#f5c18b'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-7, -20); ctx.lineTo(-8, -3); ctx.moveTo(7, -20); ctx.lineTo(8, -3); ctx.stroke();
    ctx.fillStyle = '#dc2626'; rr(-14, -5, 12, 5, 2); ctx.fill(); rr(2, -5, 12, 5, 2); ctx.fill();
    // dress
    ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.moveTo(-13, -48); ctx.lineTo(13, -48); ctx.lineTo(24, -19); ctx.lineTo(-24, -19); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(-8, -46); ctx.lineTo(-1, -46); ctx.lineTo(-8, -22); ctx.lineTo(-17, -22); ctx.closePath(); ctx.fill();
    // arms
    ctx.strokeStyle = '#f5c18b'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-11, -45); ctx.lineTo(-24, -58 + wave); ctx.moveTo(11, -45); ctx.lineTo(24, -59 - wave); ctx.stroke();
    // head and hair
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -61, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -64, 13, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(14, -54); ctx.lineTo(20, -40 + wave * 0.3); ctx.lineTo(9, -52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-4, -61, 1.7, 0, Math.PI * 2); ctx.arc(4, -61, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(0, -54, 3, 0, Math.PI * 2); ctx.fill();
    // little heart above
    ctx.save(); ctx.translate(0, -86 - Math.abs(Math.sin(game.time * 3)) * 5); ctx.scale(0.8, 0.8);
    ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.moveTo(0, 4); ctx.bezierCurveTo(-10, -4, -6, -13, 0, -7); ctx.bezierCurveTo(6, -13, 10, -4, 0, 4); ctx.fill(); ctx.restore();
    ctx.restore();
  }
  function drawBarrel(b, game) {
    const y = Core.LEVEL_Y[b.level] - 17;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.24)'; ctx.beginPath(); ctx.ellipse(b.x, y + 21, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(b.x, y); ctx.rotate((game.time * 5 * b.dir + (b.phase || 0)) * 0.8);
    ctx.fillStyle = '#b45309'; rr(-14, -16, 28, 32, 8); ctx.fill();
    ctx.strokeStyle = '#5b2b0a'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#92400e'; ctx.fillRect(-14, -9, 28, 4); ctx.fillRect(-14, 5, 28, 4);
    ctx.fillStyle = 'rgba(254, 215, 170, 0.5)'; rr(-8, -13, 4, 11, 2); ctx.fill();
    ctx.restore();
  }
  function drawPlayer(game) {
    const y = Core.LEVEL_Y[game.level], lift = jumpLift(game), moving = Math.abs(game.inputX || 0) > 0.01;
    const bob = moving && lift === 0 ? Math.sin(game.time * 14) * 1.5 : 0;
    const blink = game.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    const jumping = game.jumpTimer > 0, climbing = game.climbTimer > 0;
    if (game.inputX < -0.01) state.face = -1; else if (game.inputX > 0.01) state.face = 1;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(game.x, y + 1, 17 * Math.max(0.55, 1 - lift / 90), 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = blink ? 0.42 : 1; ctx.translate(game.x, y - lift + bob); ctx.scale(state.face, 1);
    // legs
    ctx.fillStyle = '#1d4ed8'; rr(-12, -15, 10, 16, 4); ctx.fill(); rr(2, -15, 10, 16, 4); ctx.fill();
    ctx.fillStyle = '#78350f'; rr(-15, -2, 14, 6, 3); ctx.fill(); rr(1, -2, 14, 6, 3); ctx.fill();
    // body overalls and red shirt shoulders
    ctx.fillStyle = '#2563eb'; rr(-14, -34, 28, 23, 8); ctx.fill();
    ctx.fillStyle = '#dc2626'; rr(-17, -43, 34, 14, 7); ctx.fill();
    ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-7, -40); ctx.lineTo(-6, -29); ctx.moveTo(7, -40); ctx.lineTo(6, -29); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(-6, -29, 1.7, 0, Math.PI * 2); ctx.arc(6, -29, 1.7, 0, Math.PI * 2); ctx.fill();
    // arms
    const armY = jumping || climbing ? -44 : -8;
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-15, -38); ctx.lineTo(-22, armY); ctx.moveTo(15, -38); ctx.lineTo(22, armY); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(-22, armY, 4, 0, Math.PI * 2); ctx.arc(22, armY, 4, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -55, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(0, -60, 14, Math.PI, 0); ctx.lineTo(14, -58); ctx.lineTo(-14, -58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b91c1c'; rr(0, -63, 24, 6, 3); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(5, -54, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3f2a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(1, -47); ctx.quadraticCurveTo(8, -43, 15, -49); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(-6, -50, 2.5, 0, Math.PI * 2); ctx.fill();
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
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#2a1730'); header.addColorStop(1, '#100c1c');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.45)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffedd5'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('dkong.logo'), 26, 24);
    ctx.fillStyle = 'rgba(255, 237, 213, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('dkong.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffedd5'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('dkong.headerTower'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('dkong.headerFloor'), { floor: g.level + 1, max: Core.LEVEL_Y.length }), W - 26, 32);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('dkong.headerLives'), { lives: g.lives }), W - 26, 48);
    const progress = g.level / (Core.LEVEL_Y.length - 1);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#fb923c'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * progress), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 480, height = 80, x = (W - width) / 2, y = 246;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(16, 10, 26, 0.94)'; ctx.fill(); ctx.strokeStyle = 'rgba(251, 146, 60, 0.72)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#ffedd5'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(255, 237, 213, 0.82)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.save();
    if (now < state.shakeUntil) { const strength = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength); }
    drawBackground(g); drawGorilla(g); drawPauline(g); g.barrels.forEach((b) => drawBarrel(b, g)); drawPlayer(g); drawEffects(); ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('dkong.readyStatus');
    if (g.phase === 'won') return t('dkong.wonStatus');
    if (g.phase === 'lost') return t('dkong.lostStatus');
    return format(t('dkong.playingStatus'), { stage: g.stage, floor: g.level + 1, barrels: g.barrels.length });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `kangaroo-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); towerEl.textContent = format(t('dkong.towerValue'), { tower: g.stage, max: g.maxStage });
    floorEl.textContent = format(t('dkong.floorValue'), { floor: g.level + 1, max: Core.LEVEL_Y.length }); livesEl.textContent = String(g.lives);
    bestEl.textContent = state.best === null ? t('dkong.bestNone') : format(t('dkong.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((b) => { const dir = b.dataset.donkeyMove; b.disabled = !playing; b.classList.toggle('is-active', playing && ((dir === 'left' && (state.keys.has('left') || state.touchDir === 'left')) || (dir === 'right' && (state.keys.has('right') || state.touchDir === 'right')))); });
    jumpButton.disabled = !playing;
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'kangaroo-line is-system'; p.textContent = t('dkong.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `kangaroo-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('dkong.readyTitle'); journeyText.textContent = t('dkong.readyText'); journeyNext.textContent = t('dkong.startClimb'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('dkong.wonTitle'); journeyText.textContent = format(t('dkong.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('dkong.playAgain'); }
    else { journeyTitle.textContent = t('dkong.lostTitle'); journeyText.textContent = format(t('dkong.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('dkong.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.8 }); } }
  function popup(x, y, text, color) { state.popups.push({ x, y, text, color: color || '#fde68a', life: 1, maxLife: 1 }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 70 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 130 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }
  function syncMove() {
    if (state.game.phase === 'playing') { const move = computeMove(); Core.setMove(state.game, move); }
    renderActions();
  }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      const ey = event.level !== undefined ? Core.LEVEL_Y[event.level] - 26 : 330;
      if (event.type === 'hop') { burst(event.x, ey, '#fde047', 14, 130); ring(event.x, ey, 'rgba(253, 224, 71, ALPHA)', 0.55); popup(event.x, ey - 28, `+${event.points}`, '#fde047'); }
      else if (event.type === 'hit') { burst(event.x, ey, '#fb7185', 24, 170); ring(event.x, ey, 'rgba(251, 113, 133, ALPHA)', 0.65); popup(event.x, ey - 32, t('dkong.hitPopup'), '#fda4af'); state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320; state.keys.clear(); state.touchDir = null; syncMove(); }
      else if (event.type === 'stageClear') { burst(360, 330, '#86efac', 26, 190); popup(360, 298, `+${event.bonus}`, '#86efac'); }
      else if (event.type === 'stageStart') { state.keys.clear(); state.touchDir = null; syncMove(); state.banner = { title: format(t('dkong.stageBanner'), { stage: state.game.stage }), sub: t('dkong.stageBannerSub'), until: now + 1400 }; }
      else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) { burst(360, 330, '#fbbf24', 42, 220); state.banner = { title: t('dkong.wonBanner'), sub: format(t('dkong.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 }; }
        else { state.banner = { title: t('dkong.lostBanner'), sub: format(t('dkong.lostBannerSub'), { score: event.score }), until: now + 1500 }; }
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
  function computeMove() { let dx = 0; if (state.keys.has('left')) dx -= 1; if (state.keys.has('right')) dx += 1; if (dx === 0 && state.touchDir) dx = state.touchDir === 'left' ? -1 : 1; return dx; }
  function startGame() {
    state.keys.clear(); state.touchDir = null; state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.face = 1;
    state.banner = { title: format(t('dkong.stageBanner'), { stage: 1 }), sub: t('dkong.stageBannerSub'), until: performance.now() + 1400 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; Core.setMove(state.game, 0); renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function climb(dir) { if (state.game.phase !== 'playing') return; if (Core.climb(state.game, dir)) renderAll(); canvas.focus({ preventScroll: true }); }
  function doJump() { if (state.game.phase !== 'playing') return; Core.jump(state.game); canvas.focus({ preventScroll: true }); }
  moveButtons.forEach((button) => {
    const dir = button.dataset.donkeyMove;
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
  jumpButton.addEventListener('pointerdown', (event) => { event.preventDefault(); doJump(); });
  jumpButton.addEventListener('click', (event) => { if (event.detail === 0) doJump(); });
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
    if (raw === 'ArrowUp' || key === 'w') { event.preventDefault(); if (!event.repeat) climb(1); return; }
    if (raw === 'ArrowDown' || key === 's') { event.preventDefault(); if (!event.repeat) climb(-1); return; }
    if (key === ' ' || key === 'Enter') { event.preventDefault(); if (!event.repeat) doJump(); }
  });
  document.addEventListener('keyup', (event) => { const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if ((raw === 'ArrowLeft' || key === 'a') && state.keys.delete('left')) syncMove(); if ((raw === 'ArrowRight' || key === 'd') && state.keys.delete('right')) syncMove(); });
  window.addEventListener('blur', () => { if (state.keys.size || state.touchDir) { state.keys.clear(); state.touchDir = null; syncMove(); } });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.DonkeyKongGame = { getState: () => state.game, getBest: () => state.best };
})();
