(function () {
  const Core = window.SpacePanicCore;
  if (!Core) return;
  const canvas = document.getElementById('spanic-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('spanic-journey'), journeyTitle = $('spanic-journey-title'), journeyText = $('spanic-journey-text'), journeyNext = $('spanic-journey-next');
  const logEl = $('spanic-log'), statusDot = $('spanic-status-dot'), statusText = $('spanic-status-text');
  const scoreEl = $('spanic-score'), stageEl = $('spanic-stage'), aliensEl = $('spanic-aliens'), livesEl = $('spanic-lives'), bestEl = $('spanic-best');
  const newButton = $('spanic-new'), digButton = $('spanic-dig');
  const moveButtons = Array.from(document.querySelectorAll('[data-spanic-move]'));
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-space-panic-best';
  const KEY_DIRS = {
    ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right',
    ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down'
  };
  const ALIEN_COLORS = ['#a3e635', '#c084fc', '#fb7185', '#facc15', '#34d399', '#f472b6'];
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, keys: new Set(), touchDir: null, latchDir: null, latchUntil: 0, trackActive: false, latchBase: null, lastActiveDir: { dx: 0, dy: 0 }
  };
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function aliensLeft(game) { return game.aliens.filter((a) => !a.out).length; }
  function cellX(col) { return Core.GRID_LEFT + col * Core.CELL_W + Core.CELL_W / 2; }
  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function holeAt(game, floor, col) { return game.holes.find((h) => h.floor === floor && h.col === col); }
  function drawBackground(game) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H);
    bg.addColorStop(0, '#1a1238'); bg.addColorStop(0.55, '#10162f'); bg.addColorStop(1, '#070b17');
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    for (let i = 0; i < 36; i += 1) {
      const x = (i * 101 + 43) % W, y = HEADER_H + 16 + (i * 59) % 300, a = 0.28 + 0.32 * Math.sin(game.time * 1.3 + i);
      ctx.fillStyle = `rgba(191, 219, 254, ${a})`; ctx.beginPath(); ctx.arc(x, y, i % 6 === 0 ? 2 : 1.2, 0, Math.PI * 2); ctx.fill();
    }
    // distant mine walls and crystals
    ctx.fillStyle = 'rgba(30, 41, 79, 0.55)';
    for (let i = 0; i < 7; i += 1) { const x = i * 112 - 20, w = 74, h = 90 + (i * 37) % 130; ctx.beginPath(); ctx.moveTo(x, H - 12); ctx.lineTo(x + w / 2, H - h - 12); ctx.lineTo(x + w, H - 12); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = 'rgba(192, 132, 252, 0.16)';
    [[100, 116, 11], [228, 88, 7], [486, 108, 9], [612, 94, 8]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.8, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.8, y); ctx.closePath(); ctx.fill(); });
    // ladders behind platforms
    Core.LADDERS.forEach((col) => {
      const x = cellX(col), yTop = Core.FLOOR_Y[Core.FLOORS - 1], yBottom = Core.FLOOR_Y[0] + 12;
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(x - 13, yTop); ctx.lineTo(x - 13, yBottom); ctx.moveTo(x + 13, yTop); ctx.lineTo(x + 13, yBottom); ctx.stroke();
      ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(x - 13, yTop); ctx.lineTo(x - 13, yBottom); ctx.moveTo(x + 13, yTop); ctx.lineTo(x + 13, yBottom); ctx.stroke();
      ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 2.4;
      for (let y = yTop + 10; y < yBottom - 4; y += 18) { ctx.beginPath(); ctx.moveTo(x - 13, y); ctx.lineTo(x + 13, y); ctx.stroke(); }
    });
    // platform tiles
    for (let f = 0; f < Core.FLOORS; f += 1) {
      const y = Core.FLOOR_Y[f];
      for (let c = 0; c < Core.COLS; c += 1) {
        const x = Core.GRID_LEFT + c * Core.CELL_W;
        const hole = holeAt(game, f, c);
        if (hole) {
          const grad = ctx.createLinearGradient(0, y - 2, 0, y + 18); grad.addColorStop(0, '#030712'); grad.addColorStop(1, '#111c3d');
          rr(x + 3, y - 2, 46, 18, 5); ctx.fillStyle = grad; ctx.fill();
          ctx.strokeStyle = hole.alienId !== null ? 'rgba(251, 191, 36, 0.95)' : 'rgba(147, 197, 253, 0.6)'; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = 'rgba(251, 191, 36, 0.55)'; ctx.fillRect(x + 4, y - 1, 4, 4); ctx.fillRect(x + 44, y - 1, 4, 4);
        } else {
          const grad = ctx.createLinearGradient(0, y, 0, y + 13); grad.addColorStop(0, '#5267a8'); grad.addColorStop(1, '#27335f');
          rr(x + 1, y, 50, 13, 5); ctx.fillStyle = grad; ctx.fill();
          ctx.strokeStyle = 'rgba(191, 219, 254, 0.20)'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.fillStyle = 'rgba(224, 242, 254, 0.2)'; rr(x + 8, y + 3, 36, 2, 1); ctx.fill();
        }
      }
    }
    const vig = ctx.createRadialGradient(360, 340, 220, 360, 340, 565);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawAlien(a, game) {
    if (a.out) return;
    const color = ALIEN_COLORS[(a.id - 1) % ALIEN_COLORS.length];
    const baseX = cellX(a.col) + ((a.id % 3) - 1) * 4;
    const trapped = a.state === 'trapped';
    const bob = trapped ? Math.sin(game.time * 26 + a.id) * 1.5 : Math.sin(game.time * 6 + (a.phase || 0)) * 2;
    const baseY = Core.FLOOR_Y[a.floor] + (trapped ? 7 : 0);
    ctx.save(); ctx.translate(baseX, baseY + bob);
    if (!trapped) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 1, 18, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    // tentacle feet
    ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.lineCap = 'round';
    const wiggle = trapped ? Math.sin(game.time * 20) * 2 : 0;
    ctx.beginPath(); ctx.moveTo(-10, -5); ctx.lineTo(-14 + wiggle, 4); ctx.moveTo(0, -4); ctx.lineTo(wiggle, 5); ctx.moveTo(10, -5); ctx.lineTo(14 - wiggle, 4); ctx.stroke();
    // body
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, -22, 20, 23, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(8, 12, 28, 0.55)'; ctx.lineWidth = 2; ctx.stroke();
    // antennae
    ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-9, -41); ctx.lineTo(-14, -52); ctx.moveTo(9, -41); ctx.lineTo(14, -52); ctx.stroke();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(-14, -53, 3, 0, Math.PI * 2); ctx.arc(14, -53, 3, 0, Math.PI * 2); ctx.fill();
    // eyes
    const look = game.player.col < a.col ? -1 : 1;
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(-7, -28, 6, trapped ? 7 : 6, 0, 0, Math.PI * 2); ctx.ellipse(7, -28, 6, trapped ? 7 : 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-7 + look * 1.5, -28, 2.6, 0, Math.PI * 2); ctx.arc(7 + look * 1.5, -28, 2.6, 0, Math.PI * 2); ctx.fill();
    // mouth
    ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.ellipse(0, trapped ? -15 : -16, trapped ? 5 : 7, trapped ? 5 : 3, 0, 0, Math.PI * 2); ctx.fill();
    if (trapped) {
      const hole = holeAt(game, a.floor, a.col);
      const ratio = hole ? Math.max(0, Math.min(1, hole.trapTimer / Core.TRAP_TIME)) : 0;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.75)'; rr(-20, -68, 40, 6, 3); ctx.fill();
      ctx.fillStyle = ratio > 0.4 ? '#fbbf24' : '#fb7185'; rr(-20, -68, 40 * ratio, 6, 3); ctx.fill();
    }
    ctx.restore();
  }
  function drawPlayer(game) {
    const p = game.player, x = cellX(p.col), y = Core.FLOOR_Y[p.floor];
    const moving = p.stepTimer > 0 && (p.dirX || p.dirY);
    const bob = moving ? Math.sin(game.time * 18) * 1.6 : Math.sin(game.time * 3) * 0.8;
    const blink = game.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(x, y + 1, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = blink ? 0.42 : 1; ctx.translate(x, y + bob); ctx.scale(p.face < 0 ? -1 : 1, 1);
    // backpack and legs
    ctx.fillStyle = '#94a3b8'; rr(-17, -34, 9, 20, 4); ctx.fill();
    ctx.fillStyle = '#e2e8f0'; rr(-11, -16, 9, 16, 4); ctx.fill(); rr(2, -16, 9, 16, 4); ctx.fill();
    ctx.fillStyle = '#475569'; rr(-14, -3, 13, 6, 3); ctx.fill(); rr(1, -3, 13, 6, 3); ctx.fill();
    // suit body
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(0, -28, 16, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fb923c'; rr(-13, -29, 26, 4, 2); ctx.fill();
    ctx.fillStyle = '#0ea5e9'; rr(-5, -36, 10, 4, 2); ctx.fill();
    // arms
    ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14, -31); ctx.lineTo(-20, -16); ctx.moveTo(14, -31); ctx.lineTo(20, -18); ctx.stroke();
    // helmet
    ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(0, -50, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#0ea5e9'; ctx.beginPath(); ctx.ellipse(3, -50, 11, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(224, 242, 254, 0.75)'; ctx.beginPath(); ctx.ellipse(-1, -53, 4, 2.5, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-11, -60); ctx.lineTo(-15, -70); ctx.stroke();
    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(-15, -71, 2.5, 0, Math.PI * 2); ctx.fill();
    // little tool when acting recently
    if (game.actionTimer > 0.08) { ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(20, -18); ctx.lineTo(27, -6); ctx.stroke(); ctx.fillStyle = '#fde047'; rr(23, -7, 10, 5, 2); ctx.fill(); }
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
    const g = state.game, left = aliensLeft(g), total = g.aliensTotal, done = total - left;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#2c1d52'); header.addColorStop(1, '#100d25');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(96, 165, 250, 0.45)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e0f2fe'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('spanic.logo'), 26, 24);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('spanic.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#e0f2fe'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('spanic.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('spanic.headerAliens'), { left, total }), W - 26, 32);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('spanic.headerLives'), { lives: g.lives }), W - 26, 48);
    const progress = total ? done / total : 0;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#a3e635'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * progress), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 480, height = 80, x = (W - width) / 2, y = 246;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(9, 10, 28, 0.94)'; ctx.fill(); ctx.strokeStyle = 'rgba(96, 165, 250, 0.7)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#e0f2fe'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.82)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.save();
    if (now < state.shakeUntil) { const strength = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength); }
    drawBackground(g); g.aliens.forEach((a) => drawAlien(a, g)); drawPlayer(g); drawEffects(); ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('spanic.readyStatus');
    if (g.phase === 'won') return t('spanic.wonStatus');
    if (g.phase === 'lost') return t('spanic.lostStatus');
    return format(t('spanic.playingStatus'), { left: aliensLeft(g), total: g.aliensTotal });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, left = aliensLeft(g);
    scoreEl.textContent = String(g.score); stageEl.textContent = format(t('spanic.stageValue'), { stage: g.stage, max: g.maxStage });
    aliensEl.textContent = `${left}/${g.aliensTotal}`; livesEl.textContent = String(g.lives);
    bestEl.textContent = state.best === null ? t('spanic.bestNone') : format(t('spanic.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((b) => { const dir = b.dataset.spanicMove; b.disabled = !playing; b.classList.toggle('is-active', playing && (state.keys.has(dir) || state.touchDir === dir)); });
    digButton.disabled = !playing;
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('spanic.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('spanic.readyTitle'); journeyText.textContent = t('spanic.readyText'); journeyNext.textContent = t('spanic.startDig'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('spanic.wonTitle'); journeyText.textContent = format(t('spanic.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('spanic.playAgain'); }
    else { journeyTitle.textContent = t('spanic.lostTitle'); journeyText.textContent = format(t('spanic.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('spanic.playAgain'); }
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
  function resetInput() {
    state.keys.clear(); state.touchDir = null; state.latchDir = null; state.latchUntil = 0;
    state.trackActive = false; state.latchBase = null; state.lastActiveDir = { dx: 0, dy: 0 };
  }
  function beginDirection() {
    if (!state.keys.size && !state.touchDir) { const p = state.game.player; state.latchBase = { col: p.col, floor: p.floor }; state.trackActive = true; }
    state.latchDir = null; state.latchUntil = 0;
  }
  function syncDir() {
    const d = computeDir();
    if (state.game.phase === 'playing') Core.setDir(state.game, d.dx, d.dy);
    if (d.dx || d.dy) state.lastActiveDir = d;
    renderActions();
  }
  function releaseDirection() {
    if (state.keys.size || state.touchDir) { syncDir(); return; }
    const p = state.game.player;
    if (state.game.phase === 'playing' && state.trackActive && state.latchBase && p.col === state.latchBase.col && p.floor === state.latchBase.floor && (state.lastActiveDir.dx || state.lastActiveDir.dy)) {
      state.latchDir = state.lastActiveDir; state.latchUntil = performance.now() + 220; syncDir();
    } else {
      state.latchDir = null; state.latchUntil = 0; state.trackActive = false; syncDir();
    }
  }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      const ex = event.col !== undefined ? cellX(event.col) : 360;
      const ey = event.floor !== undefined ? Core.FLOOR_Y[event.floor] - 22 : 330;
      if (event.type === 'dig') { burst(ex, Core.FLOOR_Y[event.floor], '#93c5fd', 10, 100); ring(ex, Core.FLOOR_Y[event.floor], 'rgba(147, 197, 253, ALPHA)', 0.4); }
      else if (event.type === 'fill') { burst(ex, Core.FLOOR_Y[event.floor], '#cbd5e1', 10, 90); ring(ex, Core.FLOOR_Y[event.floor], 'rgba(203, 213, 225, ALPHA)', 0.4); }
      else if (event.type === 'close') { burst(ex, Core.FLOOR_Y[event.floor], '#64748b', 8, 70); }
      else if (event.type === 'trap') { burst(ex, ey, '#a3e635', 16, 140); ring(ex, ey, 'rgba(163, 230, 53, ALPHA)', 0.55); popup(ex, ey - 32, t('spanic.trapPopup'), '#bef264'); }
      else if (event.type === 'escape') { burst(ex, ey, '#fb7185', 16, 140); ring(ex, ey, 'rgba(251, 113, 133, ALPHA)', 0.5); popup(ex, ey - 32, t('spanic.escapePopup'), '#fda4af'); }
      else if (event.type === 'squash') { burst(ex, ey, '#fbbf24', 24, 180); ring(ex, ey, 'rgba(251, 191, 36, ALPHA)', 0.65); popup(ex, ey - 34, `+${event.points}`, '#fde047'); state.shakeUntil = now + 110; }
      else if (event.type === 'hit') { burst(ex, ey, '#fb7185', 24, 170); ring(ex, ey, 'rgba(251, 113, 133, ALPHA)', 0.65); popup(ex, ey - 32, t('spanic.hitPopup'), '#fda4af'); state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320; resetInput(); syncDir(); }
      else if (event.type === 'stageClear') { burst(360, 340, '#86efac', 26, 190); popup(360, 308, `+${event.bonus}`, '#86efac'); }
      else if (event.type === 'stageStart') { resetInput(); syncDir(); state.banner = { title: format(t('spanic.stageBanner'), { stage: state.game.stage }), sub: t('spanic.stageBannerSub'), until: now + 1400 }; }
      else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) { burst(360, 340, '#fbbf24', 42, 220); state.banner = { title: t('spanic.wonBanner'), sub: format(t('spanic.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 }; }
        else { state.banner = { title: t('spanic.lostBanner'), sub: format(t('spanic.lostBannerSub'), { score: event.score }), until: now + 1500 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    if (state.game.phase === 'playing') { state.accumulator += delta; let steps = 0; while (state.accumulator >= FIXED_STEP && steps < 12) { const e = Core.update(state.game, FIXED_STEP); if (e.length) handleEvents(e); state.accumulator -= FIXED_STEP; steps += 1; } if (steps >= 12) state.accumulator = 0; }
    if (state.latchDir && (now >= state.latchUntil || !state.latchBase || state.game.player.col !== state.latchBase.col || state.game.player.floor !== state.latchBase.floor)) { state.latchDir = null; state.latchUntil = 0; state.trackActive = false; syncDir(); }
    state.hudTimer += delta; if (state.hudTimer >= 0.08) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function activeDir() {
    let dx = 0, dy = 0;
    if (state.keys.has('left')) dx -= 1; if (state.keys.has('right')) dx += 1;
    if (state.keys.has('up')) dy += 1; if (state.keys.has('down')) dy -= 1;
    if (dx === 0 && dy === 0 && state.touchDir) { if (state.touchDir === 'left') dx = -1; else if (state.touchDir === 'right') dx = 1; else if (state.touchDir === 'up') dy = 1; else if (state.touchDir === 'down') dy = -1; }
    return { dx, dy };
  }
  function computeDir() {
    const d = activeDir(); if (d.dx || d.dy) return d;
    if (state.latchDir && performance.now() < state.latchUntil) return state.latchDir;
    return { dx: 0, dy: 0 };
  }
  function startGame() {
    resetInput(); state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('spanic.stageBanner'), { stage: 1 }), sub: t('spanic.stageBannerSub'), until: performance.now() + 1400 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; Core.setDir(state.game, 0, 0); renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doDig() { if (state.game.phase !== 'playing') return; const e = Core.dig(state.game); if (e.length) handleEvents(e); renderAll(); canvas.focus({ preventScroll: true }); }
  moveButtons.forEach((button) => {
    const dir = button.dataset.spanicMove;
    button.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; beginDirection(); state.touchDir = dir; syncDir(); canvas.focus({ preventScroll: true }); });
    const stop = () => { if (state.touchDir === dir) { state.touchDir = null; releaseDirection(); } };
    button.addEventListener('pointerup', stop); button.addEventListener('pointercancel', stop); button.addEventListener('pointerleave', stop);
  });
  window.addEventListener('pointerup', () => { if (state.touchDir) { state.touchDir = null; releaseDirection(); } });
  window.addEventListener('pointercancel', () => { if (state.touchDir) { state.touchDir = null; releaseDirection(); } });
  digButton.addEventListener('pointerdown', (event) => { event.preventDefault(); doDig(); });
  digButton.addEventListener('click', (event) => { if (event.detail === 0) doDig(); });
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
    if (dir) { event.preventDefault(); if (!event.repeat && !state.keys.has(dir)) { beginDirection(); state.keys.add(dir); syncDir(); } return; }
    if (key === ' ' || key === 'Enter') { event.preventDefault(); if (!event.repeat) doDig(); }
  });
  document.addEventListener('keyup', (event) => { const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; const dir = KEY_DIRS[raw] || KEY_DIRS[key]; if (dir && state.keys.delete(dir)) releaseDirection(); });
  window.addEventListener('blur', () => { if (state.keys.size || state.touchDir || state.latchDir || state.trackActive) { resetInput(); syncDir(); } });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.SpacePanicGame = { getState: () => state.game, getBest: () => state.best };
})();
