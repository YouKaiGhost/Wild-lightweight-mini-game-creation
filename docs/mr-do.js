(function () {
  const Core = window.MrDoCore;
  if (!Core) return;
  const canvas = document.getElementById('mrdo-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('mrdo-journey'), journeyTitle = $('mrdo-journey-title'), journeyText = $('mrdo-journey-text'), journeyNext = $('mrdo-journey-next');
  const logEl = $('mrdo-log'), statusDot = $('mrdo-status-dot'), statusText = $('mrdo-status-text');
  const scoreEl = $('mrdo-score'), stageEl = $('mrdo-stage'), cherriesEl = $('mrdo-cherries'), livesEl = $('mrdo-lives'), applesEl = $('mrdo-apples'), bestEl = $('mrdo-best');
  const newButton = $('mrdo-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-mrdo-move]'));
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-mr-do-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1, activeDir: null, dustTimer: 0
  };
  const heldDirs = [];
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function cellKey(c, r) { return c + ',' + r; }
  function cellX(c) { return Core.GRID_X0 + c * Core.TILE; }
  function cellY(r) { return Core.GRID_Y0 + r * Core.TILE; }
  function drawBackground(game, now) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H); bg.addColorStop(0, '#13203b'); bg.addColorStop(0.6, '#0d162b'); bg.addColorStop(1, '#070c18'); ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // faint stars / dust outside the board
    for (let i = 0; i < 26; i += 1) { const x = (i * 97 + 31) % W, y = HEADER_H + 10 + (i * 53) % 520; ctx.fillStyle = `rgba(253, 230, 138, ${0.08 + 0.07 * ((i * 3) % 4)})`; ctx.beginPath(); ctx.arc(x, y, i % 6 === 0 ? 2 : 1.2, 0, Math.PI * 2); ctx.fill(); }
    // soil frame
    ctx.fillStyle = '#4a2a11'; rr(Core.GRID_X0 - 6, Core.GRID_Y0 - 6, Core.COLS * Core.TILE + 12, Core.ROWS * Core.TILE + 12, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)'; ctx.lineWidth = 2; ctx.stroke();
    // bottom floor strip
    const floor = ctx.createLinearGradient(0, 588, 0, H); floor.addColorStop(0, '#2a1a10'); floor.addColorStop(1, '#0e0a07'); ctx.fillStyle = floor; ctx.fillRect(0, 592, W, H - 592);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.35)'; ctx.fillRect(0, 592, W, 2);
    for (let i = 0; i < 10; i += 1) { const x = 44 + i * 70; ctx.fillStyle = 'rgba(251, 146, 60, 0.14)'; ctx.beginPath(); ctx.ellipse(x, 616, 24, 7, 0, 0, Math.PI * 2); ctx.fill(); }
    // cells
    const tunnels = game.tunnels;
    for (let r = 0; r < Core.ROWS; r += 1) for (let c = 0; c < Core.COLS; c += 1) {
      const x = cellX(c), y = cellY(r), key = cellKey(c, r);
      if (tunnels.has(key)) {
        const tg = ctx.createLinearGradient(x, y, x, y + Core.TILE); tg.addColorStop(0, '#0a1120'); tg.addColorStop(1, '#111c30'); ctx.fillStyle = tg; ctx.fillRect(x, y, Core.TILE, Core.TILE);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, Core.TILE - 1, Core.TILE - 1);
      } else {
        const shade = ((c * 7 + r * 5) % 3); const dirt = shade === 0 ? '#7b4a1f' : shade === 1 ? '#845224' : '#74431a'; ctx.fillStyle = dirt; ctx.fillRect(x, y, Core.TILE, Core.TILE);
        ctx.fillStyle = 'rgba(120, 66, 18, 0.55)'; ctx.beginPath(); ctx.arc(x + 12 + ((c * 13 + r * 7) % 28), y + 14 + ((c * 5 + r * 11) % 26), 3.2, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(x + 36 - ((c * 3 + r * 9) % 18), y + 38 - ((c * 7 + r * 3) % 14), 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(214, 158, 92, 0.28)'; ctx.beginPath(); ctx.arc(x + 36, y + 12, 2, 0, Math.PI * 2); ctx.arc(x + 14, y + 44, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(40, 20, 6, 0.26)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, Core.TILE - 1, Core.TILE - 1);
      }
    }
    // grid frame inner highlight
    ctx.strokeStyle = 'rgba(253, 186, 116, 0.2)'; ctx.lineWidth = 2; ctx.strokeRect(Core.GRID_X0, Core.GRID_Y0, Core.COLS * Core.TILE, Core.ROWS * Core.TILE);
  }
  function drawCherries(game, now) {
    game.cherries.forEach((ch) => {
      if (ch.collected) return; const x = Core.cx(ch.col), y = Core.cy(ch.row), bob = Math.sin(now / 300 + ch.id) * 1.4;
      ctx.save(); ctx.translate(x, y + bob); ctx.shadowColor = 'rgba(244, 114, 182, 0.8)'; ctx.shadowBlur = 10;
      ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-4, -2); ctx.quadraticCurveTo(2, -12, 7, -10); ctx.moveTo(3, 0); ctx.quadraticCurveTo(7, -9, 11, -7); ctx.stroke();
      ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(-5, 4, 6.2, 0, Math.PI * 2); ctx.arc(4, 5, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'; ctx.beginPath(); ctx.arc(-7, 2, 1.8, 0, Math.PI * 2); ctx.arc(2, 3, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }
  function drawAppleShape(x, y, squash, shadow) {
    ctx.save(); ctx.translate(x, y); if (squash) ctx.scale(1.35, 0.45);
    if (shadow) { ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 15, 16, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#e11d48'; ctx.beginPath(); ctx.ellipse(0, 2, 15, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#9f1239'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.ellipse(-5, -3, 4, 5.5, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(2, -18, 6, -19); ctx.stroke();
    ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.ellipse(10, -16, 8, 4, -0.5, 0, Math.PI * 2); ctx.fill();
    if (!squash) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(-5, -4, 2, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  function drawApples(game, now) {
    game.apples.forEach((a) => {
      const x = Core.cx(a.col);
      if (a.state === 'sitting') {
        // little dark socket so the apple reads while resting in dirt
        const y = Core.cy(a.row); ctx.fillStyle = 'rgba(30, 15, 5, 0.35)'; ctx.beginPath(); ctx.arc(x, y + 2, 21, 0, Math.PI * 2); ctx.fill();
        const wobble = Math.sin(now / 420 + a.id) * 0.8; drawAppleShape(x, y + wobble, false, false);
      } else if (a.state === 'falling') {
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.35)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, a.y - 24); ctx.lineTo(x, a.y - 6); ctx.stroke();
        drawAppleShape(x, a.y, false, true);
      } else if (a.state === 'landed') {
        drawAppleShape(x, a.y + 8, true, false);
      }
    });
  }
  function drawEnemy(e, now) {
    ctx.save(); ctx.translate(e.x, e.y);
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(0, 18, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    const bob = Math.sin(now / 130 + e.id * 1.7) * 1.6; ctx.translate(0, bob);
    // horns
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.moveTo(-12, -12); ctx.lineTo(-15, -25); ctx.lineTo(-4, -15); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(12, -12); ctx.lineTo(15, -25); ctx.lineTo(4, -15); ctx.closePath(); ctx.fill();
    // body
    const body = ctx.createLinearGradient(0, -18, 0, 18); body.addColorStop(0, '#f87171'); body.addColorStop(1, '#b91c1c'); ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, 1, 18, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2.4; ctx.stroke();
    // eyes
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-6.5, -4, 5.4, 0, Math.PI * 2); ctx.arc(6.5, -4, 5.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(-5.5, -3, 2.4, 0, Math.PI * 2); ctx.arc(7.5, -3, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-12, -10); ctx.lineTo(-3, -7); ctx.moveTo(12, -10); ctx.lineTo(3, -7); ctx.stroke();
    // mouth + teeth
    ctx.fillStyle = '#450a0a'; ctx.beginPath(); ctx.ellipse(0, 8, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-5, 5); ctx.lineTo(-2, 9); ctx.lineTo(1, 5); ctx.lineTo(4, 9); ctx.lineTo(6, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawDo(game, now) {
    const p = game.player, inv = p.invuln > 0 && Math.floor(now / 80) % 2 === 0;
    ctx.save(); ctx.globalAlpha = inv ? 0.45 : 1; ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(0, 21, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
    const bob = p.moving ? Math.sin(now / 60) * 1.6 : Math.sin(now / 320) * 0.8; ctx.translate(0, bob);
    // feet
    ctx.fillStyle = '#1d4ed8'; ctx.beginPath(); ctx.ellipse(-8, 18, 7, 4, 0, 0, Math.PI * 2); ctx.ellipse(8, 18, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
    // body
    ctx.fillStyle = '#2563eb'; rr(-12, 2, 24, 15, 7); ctx.fill(); ctx.strokeStyle = '#bfdbfe'; ctx.lineWidth = 1.8; ctx.stroke();
    // collar
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.moveTo(-10, 2); ctx.lineTo(-4, 8); ctx.lineTo(0, 2); ctx.lineTo(4, 8); ctx.lineTo(10, 2); ctx.lineTo(8, -2); ctx.lineTo(-8, -2); ctx.closePath(); ctx.fill();
    // head
    ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.arc(0, -10, 12, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#fdba74'; ctx.lineWidth = 1.8; ctx.stroke();
    // hat
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.moveTo(-12, -17); ctx.quadraticCurveTo(0, -33, 12, -17); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -29, 4.4, 0, Math.PI * 2); ctx.fill();
    // face
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, -8, 3.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(-4.6, -13, 1.7, 0, Math.PI * 2); ctx.arc(4.6, -13, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, -5, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; if (p.square) ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); } }); ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 25px' : '900 19px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); }); ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, pct = g.goal ? Math.min(1, g.collected / g.goal) : 0;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#3a1c3f'); header.addColorStop(1, '#140b1c'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.5)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fbbf24'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('mrdo.logo'), 26, 23);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.62)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('mrdo.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('mrdo.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('mrdo.headerCherries'), { collected: g.collected, goal: g.goal }), W - 26, 32); ctx.fillStyle = '#7dd3fc'; ctx.fillText(format(t('mrdo.headerLives'), { lives: g.lives }), W - 26, 48);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.16)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill(); ctx.fillStyle = '#fb7185'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * pct), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const remaining = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 490, height = 80, x = (W - width) / 2, y = 238; rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(18, 9, 18, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(251, 146, 60, 0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29); ctx.fillStyle = 'rgba(253, 230, 138, 0.85)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(g, now); drawCherries(g, now); drawApples(g, now); g.enemies.forEach((e) => drawEnemy(e, now)); drawDo(g, now); drawEffects(); ctx.restore(); drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('mrdo.readyStatus'); if (g.phase === 'won') return t('mrdo.wonStatus'); if (g.phase === 'lost') return t('mrdo.lostStatus'); return format(t('mrdo.playingStatus'), { stage: g.stage, collected: g.collected, goal: g.goal }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `kangaroo-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, sitting = g.apples.filter((a) => a.state === 'sitting').length;
    scoreEl.textContent = String(g.score); stageEl.textContent = format(t('mrdo.stageValue'), { stage: g.stage, max: g.maxStage }); cherriesEl.textContent = format(t('mrdo.cherriesValue'), { collected: g.collected, goal: g.goal }); livesEl.textContent = String(g.lives);
    applesEl.textContent = `${sitting} / ${g.apples.length}`; bestEl.textContent = state.best === null ? t('mrdo.bestNone') : format(t('mrdo.bestLine'), { best: state.best });
  }
  function renderActions() { const playing = state.game.phase === 'playing'; moveButtons.forEach((b) => { b.disabled = !playing; }); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length; if (state.logLang === lang && state.logLength === length) return; state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'kangaroo-line is-system'; p.textContent = t('mrdo.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `kangaroo-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; } journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('mrdo.readyTitle'); journeyText.textContent = t('mrdo.readyText'); journeyNext.textContent = t('mrdo.startDigging'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('mrdo.wonTitle'); journeyText.textContent = format(t('mrdo.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('mrdo.playAgain'); }
    else { journeyTitle.textContent = t('mrdo.lostTitle'); journeyText.textContent = format(t('mrdo.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('mrdo.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed, square) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6, square: !!square }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x, y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 80 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += 140 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function clearInputs() {
    heldDirs.length = 0; state.activeDir = null; Core.setMove(state.game, null);
    moveButtons.forEach((b) => b.classList.remove('is-active'));
  }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'cherry') { burst(event.x, event.y, '#f472b6', 18, 150); burst(event.x, event.y, '#fda4af', 8, 120); ring(event.x, event.y, 'rgba(244, 114, 182, ALPHA)', 0.46); popup(event.x, event.y - 30, `+${event.points}`, '#fda4af'); }
      else if (event.type === 'appleFall') { burst(event.x, event.y, '#a16207', 12, 90, true); }
      else if (event.type === 'squash') { burst(event.x, event.y, '#f87171', 20, 160, true); burst(event.x, event.y, '#a16207', 10, 120, true); ring(event.x, event.y, 'rgba(251, 146, 60, ALPHA)', 0.55); popup(event.x, event.y - 34, `+${event.points}`, '#fde047', true); state.shakeUntil = now + 160; }
      else if (event.type === 'appleLand') { burst(event.x, event.y, '#d6a05c', 12, 90, true); ring(event.x, event.y, 'rgba(214, 160, 92, ALPHA)', 0.4); }
      else if (event.type === 'hit') { burst(event.x, event.y, '#fb7185', 26, 180); popup(event.x, event.y - 36, t('mrdo.hitPopup'), '#fda4af'); state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 330; }
      else if (event.type === 'stageClear') { burst(360, 330, '#fbbf24', 32, 200, true); ring(360, 330, 'rgba(251, 191, 36, ALPHA)', 0.65); popup(360, 300, `+${event.bonus}`, '#fde047', true); }
      else if (event.type === 'stageStart') { clearInputs(); state.popups = []; state.banner = { title: format(t('mrdo.stageBanner'), { stage: state.game.stage }), sub: format(t('mrdo.stageBannerSub'), { cherries: state.game.goal }), until: now + 1450 }; }
      else if (event.type === 'matchEnd') {
        syncBest(); if (event.won) { burst(360, 330, '#fbbf24', 46, 240, true); state.banner = { title: t('mrdo.wonBanner'), sub: format(t('mrdo.wonBannerSub'), { bonus: event.bonus }), until: now + 1750 }; }
        else { state.banner = { title: t('mrdo.lostBanner'), sub: format(t('mrdo.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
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
      if (p.moving && p.digging) { state.dustTimer += delta; if (state.dustTimer >= 0.05) { state.dustTimer = 0; burst(p.x + (Math.random() - 0.5) * 12, p.y + 10, Math.random() < 0.5 ? '#a16207' : '#d6a05c', 2, 45, true); } }
    }
    state.hudTimer += delta; if (state.hudTimer >= 0.08) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.dustTimer = 0;
    clearInputs();
    state.banner = { title: format(t('mrdo.stageBanner'), { stage: 1 }), sub: format(t('mrdo.stageBannerSub'), { cherries: state.game.goal }), until: performance.now() + 1450 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function releaseDir() { state.activeDir = null; moveButtons.forEach((b) => b.classList.remove('is-active')); Core.setMove(state.game, null); }
  moveButtons.forEach((btn) => {
    const dir = btn.dataset.mrdoMove;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; state.activeDir = dir; moveButtons.forEach((b) => b.classList.toggle('is-active', b === btn)); Core.setMove(state.game, dir); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (state.activeDir !== dir) return; if (event) event.preventDefault(); releaseDir(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('pointerleave', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail !== 0 || state.game.phase !== 'playing') return; Core.setMove(state.game, dir); window.setTimeout(() => { if (state.activeDir === null) Core.setMove(state.game, null); }, 160); });
  });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  function dirFromKey(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'ArrowUp' || key === 'w') return 'up'; if (key === 'ArrowDown' || key === 's') return 'down'; if (key === 'ArrowLeft' || key === 'a') return 'left'; if (key === 'ArrowRight' || key === 'd') return 'right'; return null; }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return; if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'r') { event.preventDefault(); startGame(); return; } if (state.game.phase !== 'playing') return; if (target && target.closest && target.closest('button, a')) return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); state.activeDir = dir; Core.setMove(state.game, dir); }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key); if (!dir) return;
    const idx = heldDirs.indexOf(dir); if (idx >= 0) heldDirs.splice(idx, 1);
    if (heldDirs.length) { const next = heldDirs[heldDirs.length - 1]; state.activeDir = next; Core.setMove(state.game, next); } else releaseDir();
  });
  window.addEventListener('blur', () => { clearInputs(); });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); }); window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame); window.MrDoGame = { getState: () => state.game, getBest: () => state.best };
})();
