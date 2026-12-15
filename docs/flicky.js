(function () {
  const Core = window.FlickyCore;
  if (!Core) return;
  const canvas = document.getElementById('flicky-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('flicky-journey'), journeyTitle = $('flicky-journey-title'), journeyText = $('flicky-journey-text'), journeyNext = $('flicky-journey-next');
  const logEl = $('flicky-log'), statusDot = $('flicky-status-dot'), statusText = $('flicky-status-text');
  const scoreEl = $('flicky-score'), stageEl = $('flicky-stage'), chicksEl = $('flicky-chicks'), livesEl = $('flicky-lives'), exitEl = $('flicky-exit'), bestEl = $('flicky-best');
  const newButton = $('flicky-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-flicky-move]'));
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, PLAY = Core.PLAY, EXIT = Core.EXIT;
  const FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-flicky-best';
  const KEY_DIRS = {
    ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right',
    ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down'
  };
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
  function chicksLeft(game) { return game.chicks.filter((c) => !c.collected).length; }
  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function drawBackground(game) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H);
    bg.addColorStop(0, '#173b22'); bg.addColorStop(0.55, '#0d2617'); bg.addColorStop(1, '#07130c');
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    ctx.fillStyle = 'rgba(134, 239, 172, 0.08)'; ctx.beginPath(); ctx.arc(620, 112, 120, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.13)'; ctx.beginPath(); ctx.arc(620, 112, 54, 0, Math.PI * 2); ctx.fill();
    const lawnX = PLAY.left - 24, lawnY = PLAY.top - 24, lawnW = PLAY.right - PLAY.left + 48, lawnH = PLAY.bottom - PLAY.top + 48;
    const lawn = ctx.createLinearGradient(0, lawnY, 0, lawnY + lawnH);
    lawn.addColorStop(0, '#2f8552'); lawn.addColorStop(1, '#1b5b36');
    rr(lawnX, lawnY, lawnW, lawnH, 26); ctx.fillStyle = lawn; ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.22)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.save(); rr(lawnX + 2, lawnY + 2, lawnW - 4, lawnH - 4, 24); ctx.clip();
    for (let x = lawnX + 20; x < lawnX + lawnW; x += 72) { ctx.fillStyle = 'rgba(255, 255, 255, 0.035)'; ctx.fillRect(x, lawnY, 36, lawnH); }
    [[360, 522], [404, 506], [450, 515], [496, 500], [542, 512], [584, 509]].forEach(([x, y]) => {
      ctx.fillStyle = 'rgba(254, 243, 199, 0.09)'; ctx.beginPath(); ctx.ellipse(x, y, 24, 12, 0, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
    // little border flowers on the lawn margin
    [[lawnX + 12, lawnY + 96, '#fde68a'], [lawnX + 12, lawnY + 246, '#fda4af'], [lawnX + 12, lawnY + 376, '#fef3c7'], [lawnX + lawnW - 12, lawnY + 142, '#fda4af'], [lawnX + lawnW - 12, lawnY + 292, '#fde68a'], [lawnX + lawnW - 12, lawnY + 404, '#fef3c7']].forEach(([x, y, color]) => {
      ctx.fillStyle = color; for (let i = 0; i < 5; i += 1) { const a = i * Math.PI * 0.4; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 3.5, y + Math.sin(a) * 3.5, 2.4, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
    });
    // fence rails and posts
    ctx.fillStyle = 'rgba(254, 243, 199, 0.5)';
    for (let x = lawnX + 14; x < lawnX + lawnW - 8; x += 34) { ctx.fillRect(x - 2.5, lawnY + 4, 5, 18); ctx.fillRect(x - 2.5, lawnY + lawnH - 22, 5, 18); }
    ctx.fillStyle = 'rgba(254, 243, 199, 0.45)';
    for (let y = lawnY + 30; y < lawnY + lawnH - 24; y += 34) { ctx.fillRect(lawnX + 6, y, 14, 5); ctx.fillRect(lawnX + lawnW - 20, y, 14, 5); }
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.34)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(lawnX + 10, lawnY + 12); ctx.lineTo(lawnX + lawnW - 10, lawnY + 12); ctx.moveTo(lawnX + 10, lawnY + lawnH - 12); ctx.lineTo(lawnX + lawnW - 10, lawnY + lawnH - 12); ctx.stroke();
    // hedge silhouettes outside the corners
    ctx.fillStyle = 'rgba(20, 83, 45, 0.62)';
    [[38, 128, 42, 26], [682, 128, 42, 26], [38, 592, 42, 26], [682, 592, 42, 26]].forEach(([x, y, rx, ry]) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); });
    const vig = ctx.createRadialGradient(360, 340, 230, 360, 340, 560);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawExit(game) {
    const x = EXIT.x, y = EXIT.y, open = game.exitOpen;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(x, y + 16, 34, 10, 0, 0, Math.PI * 2); ctx.fill();
    if (open) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 160);
      ctx.fillStyle = 'rgba(134, 239, 172, 0.12)'; ctx.beginPath(); ctx.arc(x, y - 10, 44, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(134, 239, 172, ${0.25 + pulse * 0.4})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y - 10, 40 + pulse * 5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = open ? '#15803d' : '#475569'; rr(x - 26, y - 38, 52, 48, 10); ctx.fill();
    ctx.strokeStyle = open ? '#86efac' : '#94a3b8'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = open ? '#22c55e' : '#64748b'; ctx.beginPath(); ctx.moveTo(x - 35, y - 32); ctx.lineTo(x, y - 58); ctx.lineTo(x + 35, y - 32); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.moveTo(x - 35, y - 32); ctx.lineTo(x, y - 58); ctx.lineTo(x, y - 32); ctx.closePath(); ctx.fill();
    ctx.fillStyle = open ? '#052e16' : '#1e293b';
    ctx.beginPath(); ctx.moveTo(x - 13, y + 10); ctx.lineTo(x - 13, y - 12); ctx.arc(x, y - 12, 13, Math.PI, 0); ctx.lineTo(x + 13, y + 10); ctx.closePath(); ctx.fill();
    if (open) {
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(x - 1, y - 8, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(x + 3, y - 8); ctx.lineTo(x + 10, y - 6); ctx.lineTo(x + 3, y - 4); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = open ? '#bbf7d0' : '#cbd5e1'; ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(t(open ? 'flicky.exitReady' : 'flicky.exitClosed'), x, y + 24);
    ctx.restore();
  }
  function drawChick(c, game) {
    const bob = Math.sin(game.time * 5 + (c.phase || 0)) * 1.6;
    ctx.save(); ctx.translate(c.x, c.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(0, 13 - bob, 10, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.ellipse(0, 0, 11, 9, 0, 0, Math.PI * 2); ctx.fill();
    const flap = Math.sin(game.time * 12 + (c.phase || 0)) * 3;
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.ellipse(-4, -2, 5.5, 3.6, -0.5 + flap * 0.04, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(6, -7, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(9, -9, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(12, -6.5); ctx.lineTo(19, -4.5); ctx.lineTo(12, -2.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-3, 8); ctx.lineTo(-3, 13); ctx.moveTo(3, 8); ctx.lineTo(3, 13); ctx.stroke();
    ctx.restore();
  }
  function drawCat(cat, game) {
    const face = game.x >= cat.x ? 1 : -1;
    const bob = cat.pause > 0 ? 0 : Math.sin(game.time * 9 + (cat.phase || 0)) * 1.5;
    ctx.save(); ctx.translate(cat.x, cat.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.24)'; ctx.beginPath(); ctx.ellipse(0, 14 - bob, 19, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c2410c'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-face * 14, -4); ctx.quadraticCurveTo(-face * 34, -18, -face * 30, -34 + Math.sin(game.time * 6 + (cat.phase || 0)) * 4); ctx.stroke();
    ctx.fillStyle = '#ea580c'; ctx.beginPath(); ctx.ellipse(0, 0, 17, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fdba74'; ctx.beginPath(); ctx.ellipse(face * 2, 5, 9, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(-6, -2); ctx.moveTo(-1, -10); ctx.lineTo(0, -4); ctx.moveTo(6, -8); ctx.lineTo(6, -3); ctx.stroke();
    const fx = face * 9;
    ctx.fillStyle = '#ea580c'; ctx.beginPath(); ctx.arc(fx, -12, 12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(fx - 10, -20); ctx.lineTo(fx - 7, -31); ctx.lineTo(fx + 1, -22); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(fx + 10, -20); ctx.lineTo(fx + 7, -31); ctx.lineTo(fx - 1, -22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fda4af'; ctx.beginPath(); ctx.moveTo(fx - 7, -22); ctx.lineTo(fx - 6, -27); ctx.lineTo(fx - 2, -22); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(fx + 7, -22); ctx.lineTo(fx + 6, -27); ctx.lineTo(fx + 2, -22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(fx - 4, -14, 3, 0, Math.PI * 2); ctx.arc(fx + 4, -14, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.ellipse(fx - 4, -14, 1.2, 2.2, 0, 0, Math.PI * 2); ctx.ellipse(fx + 4, -14, 1.2, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.moveTo(fx - 2.5, -9.5); ctx.lineTo(fx + 2.5, -9.5); ctx.lineTo(fx, -7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,247,237,0.72)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(fx - 6, -8); ctx.lineTo(fx - 17, -9); ctx.moveTo(fx - 6, -6.5); ctx.lineTo(fx - 16, -3); ctx.moveTo(fx + 6, -8); ctx.lineTo(fx + 17, -9); ctx.moveTo(fx + 6, -6.5); ctx.lineTo(fx + 16, -3); ctx.stroke();
    ctx.restore();
  }
  function drawPlayer(game) {
    const moving = Math.hypot(game.moveX || 0, game.moveY || 0) > 0.03;
    const face = (game.moveX || 0) < -0.02 ? -1 : 1;
    const bob = moving ? Math.sin(game.time * 16) * 2 : Math.sin(game.time * 3) * 1.2;
    const blink = game.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    ctx.save(); ctx.globalAlpha = blink ? 0.4 : 1; ctx.translate(game.x, game.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 17 - bob, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.scale(face, 1);
    ctx.fillStyle = '#0284c7'; ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(-34, -14); ctx.lineTo(-28, 0); ctx.lineTo(-36, 8); ctx.lineTo(-14, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.ellipse(0, 0, 19, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#bae6fd'; ctx.beginPath(); ctx.ellipse(4, 7, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
    const flap = moving ? Math.sin(game.time * 18) * 0.55 : Math.sin(game.time * 3) * 0.12;
    ctx.save(); ctx.translate(-4, -2); ctx.rotate(-0.25 + flap);
    ctx.fillStyle = '#0ea5e9'; ctx.beginPath(); ctx.ellipse(-8, 0, 12, 7, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(8, -15, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0284c7'; ctx.beginPath(); ctx.moveTo(2, -25); ctx.lineTo(6, -38); ctx.lineTo(10, -26); ctx.lineTo(16, -34); ctx.lineTo(16, -21); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(12, -18, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(13.5, -18, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(19, -14); ctx.lineTo(31, -10); ctx.lineTo(19, -7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-4, 14); ctx.lineTo(-4, 20); ctx.moveTo(6, 14); ctx.lineTo(6, 20); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(6, -10, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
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
    const g = state.game, got = g.chicksTotal - chicksLeft(g);
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#21452a'); header.addColorStop(1, '#0b1b10');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.4)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('flicky.logo'), 26, 24);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('flicky.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fef3c7'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('flicky.headerGarden'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('flicky.headerChicks'), { got, total: g.chicksTotal }), W - 26, 32);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('flicky.headerLives'), { lives: g.lives }), W - 26, 48);
    const progress = g.chicksTotal ? got / g.chicksTotal : 0;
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
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.save();
    if (now < state.shakeUntil) { const strength = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength); }
    drawBackground(g); drawExit(g); g.chicks.forEach((c) => drawChick(c, g)); g.cats.forEach((cat) => drawCat(cat, g)); drawPlayer(g); drawEffects(); ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('flicky.readyStatus');
    if (g.phase === 'won') return t('flicky.wonStatus');
    if (g.phase === 'lost') return t('flicky.lostStatus');
    if (g.exitOpen) return t('flicky.exitStatus');
    return format(t('flicky.playingStatus'), { left: chicksLeft(g), total: g.chicksTotal });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `kangaroo-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, got = g.chicksTotal - chicksLeft(g);
    scoreEl.textContent = String(g.score); stageEl.textContent = format(t('flicky.gardenValue'), { garden: g.stage, max: g.maxStage });
    chicksEl.textContent = `${got}/${g.chicksTotal}`; livesEl.textContent = String(g.lives);
    exitEl.textContent = t(g.exitOpen ? 'flicky.exitReady' : 'flicky.exitClosed'); exitEl.classList.toggle('flicky-open', g.exitOpen);
    bestEl.textContent = state.best === null ? t('flicky.bestNone') : format(t('flicky.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((b) => { const dir = b.dataset.flickyMove; b.disabled = !playing; b.classList.toggle('is-active', playing && (state.keys.has(dir) || state.touchDir === dir)); });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'kangaroo-line is-system'; p.textContent = t('flicky.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `kangaroo-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('flicky.readyTitle'); journeyText.textContent = t('flicky.readyText'); journeyNext.textContent = t('flicky.startGarden'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('flicky.wonTitle'); journeyText.textContent = format(t('flicky.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('flicky.playAgain'); }
    else { journeyTitle.textContent = t('flicky.lostTitle'); journeyText.textContent = format(t('flicky.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('flicky.playAgain'); }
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
  function syncMove() {
    if (state.game.phase === 'playing') { const move = computeMove(); Core.setMove(state.game, move.dx, move.dy); }
    renderActions();
  }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'chick') { burst(event.x, event.y, '#fde047', 14, 130); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.55); popup(event.x, event.y - 28, `+${event.points}`, '#fde047'); }
      else if (event.type === 'exitOpen') { state.banner = { title: t('flicky.exitBanner'), sub: t('flicky.exitBannerSub'), until: now + 1200 }; burst(event.x, event.y - 10, '#86efac', 22, 150); ring(event.x, event.y - 10, 'rgba(134, 239, 172, ALPHA)', 0.7); }
      else if (event.type === 'hit') { burst(event.x, event.y, '#fb7185', 24, 170); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.65); popup(event.x, event.y - 34, t('flicky.hitPopup'), '#fda4af'); state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320; state.keys.clear(); state.touchDir = null; syncMove(); }
      else if (event.type === 'stageClear') { burst(360, 340, '#86efac', 26, 190); popup(360, 308, `+${event.bonus}`, '#86efac'); }
      else if (event.type === 'stageStart') { state.keys.clear(); state.touchDir = null; syncMove(); state.banner = { title: format(t('flicky.stageBanner'), { stage: state.game.stage }), sub: format(t('flicky.stageBannerSub'), { chicks: state.game.chicksTotal, cats: state.game.catsTotal }), until: now + 1400 }; }
      else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) { burst(360, 340, '#fbbf24', 42, 220); state.banner = { title: t('flicky.wonBanner'), sub: format(t('flicky.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 }; }
        else { state.banner = { title: t('flicky.lostBanner'), sub: format(t('flicky.lostBannerSub'), { score: event.score }), until: now + 1500 }; }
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
  function computeMove() {
    let dx = 0, dy = 0;
    if (state.keys.has('left')) dx -= 1; if (state.keys.has('right')) dx += 1;
    if (state.keys.has('up')) dy -= 1; if (state.keys.has('down')) dy += 1;
    if (dx === 0 && dy === 0 && state.touchDir) { if (state.touchDir === 'left') dx = -1; else if (state.touchDir === 'right') dx = 1; else if (state.touchDir === 'up') dy = -1; else if (state.touchDir === 'down') dy = 1; }
    return { dx, dy };
  }
  function startGame() {
    state.keys.clear(); state.touchDir = null; state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('flicky.stageBanner'), { stage: 1 }), sub: format(t('flicky.stageBannerSub'), { chicks: state.game.chicksTotal, cats: state.game.catsTotal }), until: performance.now() + 1400 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; Core.setMove(state.game, 0, 0); renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  moveButtons.forEach((button) => {
    const dir = button.dataset.flickyMove;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault(); if (state.game.phase !== 'playing') return;
      state.touchDir = dir; syncMove(); canvas.focus({ preventScroll: true });
    });
    const stop = () => { if (state.touchDir === dir) { state.touchDir = null; syncMove(); } };
    button.addEventListener('pointerup', stop); button.addEventListener('pointercancel', stop); button.addEventListener('pointerleave', stop);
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
    const dir = KEY_DIRS[raw] || KEY_DIRS[key];
    if (dir) { event.preventDefault(); if (!event.repeat && !state.keys.has(dir)) { state.keys.add(dir); syncMove(); } }
  });
  document.addEventListener('keyup', (event) => {
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    const dir = KEY_DIRS[raw] || KEY_DIRS[key];
    if (dir && state.keys.delete(dir)) syncMove();
  });
  window.addEventListener('blur', () => { if (state.keys.size || state.touchDir) { state.keys.clear(); state.touchDir = null; syncMove(); } });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.FlickyGame = { getState: () => state.game, getBest: () => state.best };
})();
