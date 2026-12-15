(function () {
  const Core = window.AmidarCore;
  if (!Core) return;
  const canvas = document.getElementById('amidar-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('amidar-journey'), journeyTitle = $('amidar-journey-title'), journeyText = $('amidar-journey-text'), journeyNext = $('amidar-journey-next');
  const logEl = $('amidar-log'), statusDot = $('amidar-status-dot'), statusText = $('amidar-status-text');
  const scoreEl = $('amidar-score'), stageEl = $('amidar-stage'), paintedEl = $('amidar-painted'), livesEl = $('amidar-lives'), squaresEl = $('amidar-squares'), bestEl = $('amidar-best');
  const newButton = $('amidar-new'), jumpButton = $('amidar-jump');
  const moveButtons = Array.from(document.querySelectorAll('[data-amidar-move]'));
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-amidar-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1, activeDir: null
  };
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function drawBackground() {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H); bg.addColorStop(0, '#0d0922'); bg.addColorStop(0.55, '#160c2e'); bg.addColorStop(1, '#080512'); ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    const glow = ctx.createRadialGradient(360, 350, 120, 360, 350, 430); glow.addColorStop(0, 'rgba(124, 58, 237, 0.2)'); glow.addColorStop(1, 'rgba(0, 0, 0, 0)'); ctx.fillStyle = glow; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    for (let i = 0; i < 26; i += 1) { const x = (i * 131 + 47) % W, y = HEADER_H + 18 + (i * 67) % 430; ctx.fillStyle = `rgba(196, 181, 253, ${0.08 + 0.08 * ((i * 7) % 3)})`; ctx.beginPath(); ctx.arc(x, y, i % 5 === 0 ? 2 : 1.2, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.08)'; ctx.lineWidth = 1; for (let y = 148; y <= 556; y += 34) { ctx.beginPath(); ctx.moveTo(30, y); ctx.lineTo(W - 30, y); ctx.stroke(); }
    const vig = ctx.createRadialGradient(360, 340, 250, 360, 340, 590); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.42)'); ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function edgeEndpoints(key) {
    const p = key.split(':'), n = Number(p[1]), c = Number(p[2]);
    if (p[0] === 'h') return { a: Core.nodePx(c, n), b: Core.nodePx(c + 1, n) };
    return { a: Core.nodePx(c, n), b: Core.nodePx(c, n + 1) };
  }
  function drawGrid(game) {
    // captured squares
    for (const ck of game.captured) {
      const parts = ck.split(','), c = Number(parts[0]), r = Number(parts[1]);
      const x = Core.GRID_X0 + c * Core.COL_W, y = Core.GRID_Y0 + (Core.ROWS - (r + 1)) * Core.ROW_H;
      const fill = ctx.createLinearGradient(x, y, x + Core.COL_W, y + Core.ROW_H); fill.addColorStop(0, 'rgba(251, 191, 36, 0.14)'); fill.addColorStop(1, 'rgba(249, 115, 22, 0.06)'); ctx.fillStyle = fill; rr(x + 7, y + 7, Core.COL_W - 14, Core.ROW_H - 14, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.32)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 6]); ctx.stroke(); ctx.setLineDash([]);
    }
    // base edges
    const edges = [];
    for (let r = 0; r <= Core.ROWS; r += 1) for (let c = 0; c < Core.COLS; c += 1) edges.push('h:' + r + ':' + c);
    for (let r = 0; r < Core.ROWS; r += 1) for (let c = 0; c <= Core.COLS; c += 1) edges.push('v:' + r + ':' + c);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#342957'; ctx.lineWidth = 7; ctx.shadowBlur = 0;
    for (const key of edges) { if (game.painted.has(key)) continue; const { a, b } = edgeEndpoints(key); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    const pulse = 0.75 + 0.25 * Math.sin(game.time * 5);
    ctx.save(); ctx.shadowColor = 'rgba(251, 191, 36, 0.85)'; ctx.shadowBlur = 13;
    ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`; ctx.lineWidth = 7;
    for (const key of game.painted) { const { a, b } = edgeEndpoints(key); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2;
    for (const key of game.painted) { const { a, b } = edgeEndpoints(key); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    // node joints
    for (let r = 0; r <= Core.ROWS; r += 1) for (let c = 0; c <= Core.COLS; c += 1) {
      const p = Core.nodePx(c, r); ctx.fillStyle = '#170f2e'; ctx.beginPath(); ctx.arc(p.x, p.y, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#6d55a8'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  function drawFrozenSign(game) {
    if (game.freeze <= 0) return;
    const a = Math.min(1, game.freeze * 2);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = '#7dd3fc'; ctx.font = '900 15px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(t('amidar.frozenBanner'), 360, 98);
    ctx.restore();
  }
  function drawEnemy(e, game, now) {
    const frozen = game.freeze > 0;
    const shake = frozen ? Math.sin(now / 30 + e.id * 2) * 1.8 : 0;
    ctx.save(); ctx.translate(e.x + shake, e.y);
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(0, 20, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
    const bob = frozen ? 0 : Math.sin(now / 160 + e.id) * 1.3; ctx.translate(0, bob);
    const main = frozen ? '#38bdf8' : (e.kind === 'chaser' ? '#ef4444' : '#a855f7');
    const dark = frozen ? '#0369a1' : (e.kind === 'chaser' ? '#991b1b' : '#6b21a8');
    ctx.fillStyle = dark;
    if (e.kind === 'chaser' && !frozen) {
      ctx.beginPath(); ctx.moveTo(-13, -13); ctx.lineTo(-17, -27); ctx.lineTo(-5, -17); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(13, -13); ctx.lineTo(17, -27); ctx.lineTo(5, -17); ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.ellipse(-13, -13, 7, 9, -0.4, 0, Math.PI * 2); ctx.ellipse(13, -13, 7, 9, 0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = main; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2.4; ctx.stroke();
    // snout
    ctx.fillStyle = frozen ? '#bae6fd' : '#fbcfe8'; ctx.beginPath(); ctx.ellipse(0, 6, 10, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(-3.4, 6, 1.7, 0, Math.PI * 2); ctx.arc(3.4, 6, 1.7, 0, Math.PI * 2); ctx.fill();
    // eyes
    if (frozen) { ctx.strokeStyle = '#0c4a6e'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-9, -7); ctx.lineTo(-3, -4); ctx.moveTo(9, -7); ctx.lineTo(3, -4); ctx.stroke(); }
    else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-6, -7, 5, 0, Math.PI * 2); ctx.arc(6, -7, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(-5, -6, 2.3, 0, Math.PI * 2); ctx.arc(7, -6, 2.3, 0, Math.PI * 2); ctx.fill(); if (e.kind === 'chaser') { ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-11, -13); ctx.lineTo(-3, -10); ctx.moveTo(11, -13); ctx.lineTo(3, -10); ctx.stroke(); } }
    if (frozen) { ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-7, -24); ctx.lineTo(7, -24); ctx.moveTo(0, -29); ctx.lineTo(0, -19); ctx.moveTo(-5, -27); ctx.lineTo(5, -21); ctx.moveTo(5, -27); ctx.lineTo(-5, -21); ctx.stroke(); }
    ctx.restore();
  }
  function drawPlayer(game, now) {
    const p = game.player;
    const inv = p.invuln > 0 && Math.floor(now / 80) % 2 === 0;
    // shadow
    const shrink = 1 - Math.min(0.45, p.z / 150);
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.34 - p.z / 320)})`; ctx.beginPath(); ctx.ellipse(p.x, p.y + 3, 19 * shrink, 6 * shrink, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.globalAlpha = inv ? 0.45 : 1; ctx.translate(p.x, p.y - p.z);
    const wobble = p.moving && p.jump <= 0 ? Math.sin(now / 55) * 1.5 : 0; ctx.rotate(wobble * 0.03);
    // feet
    ctx.fillStyle = '#38bdf8'; rr(-11, 12, 9, 8, 3); ctx.fill(); rr(2, 12, 9, 8, 3); ctx.fill();
    // body
    const body = ctx.createLinearGradient(0, -26, 0, 16); body.addColorStop(0, '#f9a8d4'); body.addColorStop(1, '#db2777'); ctx.fillStyle = body; rr(-16, -24, 32, 36, 11); ctx.fill(); ctx.strokeStyle = '#fdf2f8'; ctx.lineWidth = 2.2; ctx.stroke();
    // face
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-6, -10, 5, 0, Math.PI * 2); ctx.arc(6, -10, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(-5, -9, 2.2, 0, Math.PI * 2); ctx.arc(7, -9, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#831843'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -1, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    // paint roller on top
    ctx.fillStyle = '#38bdf8'; rr(-3.5, -39, 7, 10, 2); ctx.fill();
    ctx.fillStyle = '#fbbf24'; rr(-18, -51, 36, 13, 6); ctx.fill(); ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-6, -50); ctx.lineTo(-6, -39); ctx.moveTo(6, -50); ctx.lineTo(6, -39); ctx.stroke();
    if (p.jump > 0) { ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-24, 2); ctx.lineTo(-18, 2); ctx.moveTo(18, 2); ctx.lineTo(24, 2); ctx.stroke(); }
    ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; if (p.square) { ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); } }); ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 24px' : '900 19px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); }); ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, pct = g.painted.size / Core.TOTAL_EDGES;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#2a1a4f'); header.addColorStop(1, '#0c071c'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.45)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fbbf24'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('amidar.logo'), 26, 23);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.62)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('amidar.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ede9fe'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('amidar.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('amidar.headerPainted'), { pct: Math.floor(pct * 100) }), W - 26, 32); ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('amidar.headerLives'), { lives: g.lives }), W - 26, 48);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill(); ctx.fillStyle = '#fbbf24'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * pct), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const remaining = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 470, height = 80, x = (W - width) / 2, y = 238; rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(12, 7, 28, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29); ctx.fillStyle = 'rgba(253, 230, 138, 0.85)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(); drawGrid(g); drawFrozenSign(g);
    g.enemies.forEach((e) => drawEnemy(e, g, now)); drawPlayer(g, now); drawEffects(); ctx.restore(); drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('amidar.readyStatus'); if (g.phase === 'won') return t('amidar.wonStatus'); if (g.phase === 'lost') return t('amidar.lostStatus'); const pct = Math.floor((g.painted.size / Core.TOTAL_EDGES) * 100); return format(t('amidar.playingStatus'), { pct, stage: g.stage }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `kangaroo-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, pct = Math.floor((g.painted.size / Core.TOTAL_EDGES) * 100);
    scoreEl.textContent = String(g.score); stageEl.textContent = format(t('amidar.stageValue'), { stage: g.stage, max: g.maxStage }); paintedEl.textContent = `${pct}%`; livesEl.textContent = String(g.lives);
    squaresEl.textContent = `${g.captured.size} / ${Core.TOTAL_SQUARES}`; bestEl.textContent = state.best === null ? t('amidar.bestNone') : format(t('amidar.bestLine'), { best: state.best });
  }
  function renderActions() { const playing = state.game.phase === 'playing'; jumpButton.disabled = !playing; moveButtons.forEach((b) => { b.disabled = !playing; }); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length; if (state.logLang === lang && state.logLength === length) return; state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'kangaroo-line is-system'; p.textContent = t('amidar.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `kangaroo-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; } journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('amidar.readyTitle'); journeyText.textContent = t('amidar.readyText'); journeyNext.textContent = t('amidar.startPainting'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('amidar.wonTitle'); journeyText.textContent = format(t('amidar.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('amidar.playAgain'); }
    else { journeyTitle.textContent = t('amidar.lostTitle'); journeyText.textContent = format(t('amidar.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('amidar.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed, square) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6, square: !!square }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x, y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 70 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += 140 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'paint') { burst(event.x, event.y, '#fde68a', 5, 70); }
      else if (event.type === 'square') { burst(event.x, event.y, '#fbbf24', 22, 170, true); ring(event.x, event.y, 'rgba(251, 191, 36, ALPHA)', 0.6); popup(event.x, event.y - 26, format(t('amidar.squarePopup'), { points: event.points }), '#fde047'); popup(360, 100, t('amidar.freezePopup'), '#7dd3fc', false, 1.3); state.flashUntil = now + 220; state.flashColor = 'rgba(56, 189, 248, 0.16)'; }
      else if (event.type === 'leap') { burst(event.x, event.y, '#67e8f9', 16, 150); ring(event.x, event.y, 'rgba(103, 232, 249, ALPHA)', 0.5); popup(event.x, event.y - 34, format(t('amidar.leapPopup'), { points: event.points }), '#67e8f9'); }
      else if (event.type === 'hit') { burst(event.x, event.y, '#fb7185', 24, 170); popup(event.x, event.y - 46, t('amidar.hitPopup'), '#fda4af'); state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320; }
      else if (event.type === 'stageClear') { burst(360, 330, '#fbbf24', 30, 200); popup(360, 300, `+${event.bonus}`, '#fde047', true); }
      else if (event.type === 'stageStart') { state.banner = { title: format(t('amidar.stageBanner'), { stage: state.game.stage }), sub: t('amidar.stageBannerSub'), until: now + 1450 }; }
      else if (event.type === 'matchEnd') {
        syncBest(); if (event.won) { burst(360, 330, '#fbbf24', 46, 230); state.banner = { title: t('amidar.wonBanner'), sub: format(t('amidar.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 }; }
        else { state.banner = { title: t('amidar.lostBanner'), sub: format(t('amidar.lostBannerSub'), { score: event.score }), until: now + 1500 }; }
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
  function releaseDir() { state.activeDir = null; moveButtons.forEach((b) => b.classList.remove('is-active')); Core.setMove(state.game, null); }
  function startGame() {
    state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('amidar.stageBanner'), { stage: 1 }), sub: t('amidar.stageBannerSub'), until: performance.now() + 1450 }; state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; releaseDir(); renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doJump() { if (state.game.phase !== 'playing') return; if (Core.jump(state.game)) { ring(state.game.player.x, state.game.player.y - state.game.player.z, 'rgba(125, 211, 252, ALPHA)', 0.36); } canvas.focus({ preventScroll: true }); }
  moveButtons.forEach((btn) => {
    const dir = btn.dataset.amidarMove;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; state.activeDir = dir; moveButtons.forEach((b) => b.classList.toggle('is-active', b === btn)); Core.setMove(state.game, dir); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (state.activeDir !== dir) return; if (event) event.preventDefault(); releaseDir(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('pointerleave', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail !== 0 || state.game.phase !== 'playing') return; Core.setMove(state.game, dir); window.setTimeout(() => { if (state.activeDir === null) Core.setMove(state.game, null); }, 150); });
  });
  jumpButton.addEventListener('pointerdown', (event) => { event.preventDefault(); doJump(); }); jumpButton.addEventListener('click', (event) => { if (event.detail === 0) doJump(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  const heldDirs = [];
  function dirFromKey(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'ArrowUp' || key === 'w') return 'up'; if (key === 'ArrowDown' || key === 's') return 'down'; if (key === 'ArrowLeft' || key === 'a') return 'left'; if (key === 'ArrowRight' || key === 'd') return 'right'; return null; }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return; if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'r') { event.preventDefault(); startGame(); return; } if (state.game.phase !== 'playing') return; if (target && target.closest && target.closest('button, a')) return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); state.activeDir = dir; Core.setMove(state.game, dir); return; }
    if (key === ' ' || key === 'Enter' || key === 'j' || key === 'x') { event.preventDefault(); if (!event.repeat) doJump(); }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key); if (!dir) return;
    const idx = heldDirs.indexOf(dir); if (idx >= 0) heldDirs.splice(idx, 1);
    if (heldDirs.length) { const next = heldDirs[heldDirs.length - 1]; state.activeDir = next; Core.setMove(state.game, next); } else releaseDir();
  });
  window.addEventListener('blur', () => { heldDirs.length = 0; releaseDir(); });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); }); window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame); window.AmidarGame = { getState: () => state.game, getBest: () => state.best };
})();
