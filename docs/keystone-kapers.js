(function () {
  const Core = window.KeystoneKapersCore;
  if (!Core) return;
  const canvas = document.getElementById('keystone-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('keystone-journey'), journeyTitle = $('keystone-journey-title'), journeyText = $('keystone-journey-text'), journeyNext = $('keystone-journey-next');
  const logEl = $('keystone-log'), statusDot = $('keystone-status-dot'), statusText = $('keystone-status-text');
  const scoreEl = $('keystone-score'), stageEl = $('keystone-stage'), timeEl = $('keystone-time'), livesEl = $('keystone-lives'), floorEl = $('keystone-floor'), bestEl = $('keystone-best');
  const newButton = $('keystone-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-keystone-move]'));
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-keystone-kapers-best';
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
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H); bg.addColorStop(0, '#1b1530'); bg.addColorStop(0.55, '#241a3d'); bg.addColorStop(1, '#0d1020');
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // store wall panels and shelves
    ctx.fillStyle = 'rgba(71, 85, 105, 0.28)'; for (let x = 40; x < W; x += 110) { ctx.fillRect(x, HEADER_H + 10, 84, 480); }
    const shelfColors = ['#f472b6', '#38bdf8', '#fbbf24', '#4ade80', '#c084fc'];
    for (let f = 0; f < 4; f += 1) { const sy = Core.LEVEL_Y[f] - 82; for (let i = 0; i < 9; i += 1) { if ((i + f) % 3 === 0) continue; ctx.fillStyle = shelfColors[(i + f) % shelfColors.length]; rr(78 + i * 64, sy + (i % 2) * 7, 28, 16, 4); ctx.fill(); } ctx.fillStyle = 'rgba(226, 232, 240, 0.18)'; ctx.fillRect(62, sy + 28, 596, 4); }
    // escalators
    Core.ESCALATORS.forEach((ex) => {
      const yTop = Core.LEVEL_Y[3] - 12, yBot = Core.LEVEL_Y[0] + 8;
      rr(ex - 27, yTop, 54, yBot - yTop, 6); ctx.fillStyle = '#0f172a'; ctx.fill(); ctx.strokeStyle = '#2dd4bf'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.6)'; ctx.lineWidth = 2;
      for (let y = yTop + 14; y < yBot - 6; y += 13) { ctx.beginPath(); ctx.moveTo(ex - 21, y + 5); ctx.lineTo(ex + 21, y); ctx.stroke(); }
      ctx.fillStyle = '#5eead4'; ctx.beginPath(); ctx.moveTo(ex - 7, yTop + 8); ctx.lineTo(ex + 7, yTop + 8); ctx.lineTo(ex, yTop + 1); ctx.closePath(); ctx.fill();
    });
    // floors
    Core.LEVEL_Y.forEach((y, i) => {
      ctx.fillStyle = 'rgba(0,0,0,0.32)'; rr(54, y + 11, 612, 8, 4); ctx.fill();
      const g = ctx.createLinearGradient(0, y - 4, 0, y + 12); g.addColorStop(0, i === 3 ? '#f472b6' : i === 2 ? '#fbbf24' : i === 1 ? '#38bdf8' : '#fb923c'); g.addColorStop(1, '#1e293b');
      rr(52, y - 4, 616, 17, 6); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(15,23,42,0.5)'; for (let x = 76; x < 652; x += 48) { ctx.beginPath(); ctx.arc(x, y + 4, 2, 0, Math.PI * 2); ctx.fill(); }
    });
    // store sign
    ctx.fillStyle = 'rgba(253, 224, 71, 0.22)'; rr(255, 76, 210, 24, 8); ctx.fill(); ctx.fillStyle = 'rgba(254, 243, 199, 0.65)'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('KEYSTONE DEPARTMENT STORE', 360, 88);
    const vig = ctx.createRadialGradient(360, 330, 230, 360, 330, 575); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.38)'); ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawObstacle(o, game) {
    const y = Core.LEVEL_Y[o.floor] - (o.kind === 'cart' ? 24 : 18), x = o.x;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 20, o.half + 4, 5, 0, 0, Math.PI * 2); ctx.fill();
    if (o.kind === 'ball') {
      ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#881337'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.ellipse(0, 0, 16, 6, game.time * 3 * o.dir, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    } else if (o.kind === 'cart') {
      ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.moveTo(-24, -14); ctx.lineTo(24, -14); ctx.lineTo(18, 8); ctx.lineTo(-18, 8); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#475569'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-24, -14); ctx.lineTo(-30, -22); ctx.lineTo(-20, -22); ctx.moveTo(-14, -8); ctx.lineTo(-11, 4); ctx.moveTo(0, -8); ctx.lineTo(0, 4); ctx.moveTo(14, -8); ctx.lineTo(11, 4); ctx.stroke();
      ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(-11, 13, 5, 0, Math.PI * 2); ctx.arc(11, 13, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24'; rr(-8, -10, 16, 10, 2); ctx.fill();
    } else {
      ctx.fillStyle = '#fbbf24'; rr(-17, -14, 34, 28, 4); ctx.fill(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(17, 0); ctx.moveTo(0, -14); ctx.lineTo(0, 14); ctx.stroke();
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function drawRobber(game) {
    const rb = game.robber, y = Core.LEVEL_Y[rb.floor], bob = Math.sin(game.time * 11) * 1.5, face = rb.face < 0 ? -1 : 1;
    ctx.save(); ctx.translate(rb.x, y - 22 + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.26)'; ctx.beginPath(); ctx.ellipse(0, 23 - bob, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.scale(face, 1);
    ctx.fillStyle = '#1f2937'; rr(-11, -6, 9, 16, 4); ctx.fill(); rr(2, -6, 9, 16, 4); ctx.fill(); ctx.fillStyle = '#111827'; rr(-14, 7, 13, 5, 2); ctx.fill(); rr(1, 7, 13, 5, 2); ctx.fill();
    ctx.fillStyle = '#f8fafc'; rr(-15, -29, 30, 25, 7); ctx.fill(); ctx.strokeStyle = '#111827'; ctx.lineWidth = 3; ctx.stroke();
    ctx.save(); rr(-15, -29, 30, 25, 7); ctx.clip(); ctx.strokeStyle = '#111827'; ctx.lineWidth = 4; for (let x = -24; x < 24; x += 10) { ctx.beginPath(); ctx.moveTo(x, -30); ctx.lineTo(x + 24, -2); ctx.stroke(); } ctx.restore();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-13, -22); ctx.lineTo(-22, -10); ctx.moveTo(13, -22); ctx.lineTo(22, -14); ctx.stroke();
    ctx.fillStyle = '#a16207'; ctx.beginPath(); ctx.arc(27, -10, 10, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#713f12'; ctx.lineWidth = 2; ctx.stroke(); ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(27, -10, 4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -43, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; rr(-13, -50, 26, 10, 4); ctx.fill(); ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(-4, -44, 4, 3, 0, 0, Math.PI * 2); ctx.ellipse(5, -44, 4, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-3, -44, 1.6, 0, Math.PI * 2); ctx.arc(6, -44, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawPlayer(game) {
    const p = game.player, y = Core.LEVEL_Y[p.floor], moving = Math.abs(p.moveX || 0) > 0.01, bob = moving ? Math.sin(game.time * 15) * 1.6 : Math.sin(game.time * 3) * 0.7;
    const blink = game.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.27)'; ctx.beginPath(); ctx.ellipse(p.x, y - 1, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = blink ? 0.42 : 1; ctx.translate(p.x, y - 22 + bob); ctx.scale(p.face < 0 ? -1 : 1, 1);
    ctx.fillStyle = '#1e3a8a'; rr(-12, -6, 10, 17, 4); ctx.fill(); rr(2, -6, 10, 17, 4); ctx.fill(); ctx.fillStyle = '#111827'; rr(-15, 8, 14, 5, 2); ctx.fill(); rr(1, 8, 14, 5, 2); ctx.fill();
    ctx.fillStyle = '#2563eb'; rr(-15, -30, 30, 25, 7); ctx.fill(); ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(-7, -21, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8, -29); ctx.lineTo(8, -7); ctx.stroke();
    const swing = moving ? Math.sin(game.time * 15) * 5 : 0;
    ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-13, -24); ctx.lineTo(-20, -12 + swing); ctx.moveTo(13, -24); ctx.lineTo(20, -12 - swing); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(-20, -11 + swing, 4, 0, Math.PI * 2); ctx.arc(20, -11 - swing, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -44, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e3a8a'; ctx.beginPath(); ctx.arc(0, -49, 13, Math.PI, 0); ctx.lineTo(13, -46); ctx.lineTo(-13, -46); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0f172a'; rr(0, -50, 21, 5, 2); ctx.fill(); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -53, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(4, -44, 1.8, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-1, -38); ctx.lineTo(8, -38); ctx.stroke();
    ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1; state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = '900 19px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); }); ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, frac = g.chaseLimit ? Math.max(0, Math.min(1, g.chaseTimer / g.chaseLimit)) : 0;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#2c2250'); header.addColorStop(1, '#100e22'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.5)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fef3c7'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('keystone.logo'), 26, 24);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('keystone.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fef3c7'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('keystone.headerStore'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('keystone.headerTime'), { time: Math.max(0, Math.ceil(g.chaseTimer)) }), W - 26, 32); ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('keystone.headerLives'), { lives: g.lives }), W - 26, 48);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.15)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill(); ctx.fillStyle = frac < 0.25 ? '#fb7185' : '#2dd4bf'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * frac), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 246; rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(14, 10, 30, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.84)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.save();
    if (now < state.shakeUntil) { const strength = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength); }
    drawBackground(g); g.obstacles.forEach((o) => drawObstacle(o, g)); drawRobber(g); drawPlayer(g); drawEffects(); ctx.restore(); drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('keystone.readyStatus'); if (g.phase === 'won') return t('keystone.wonStatus'); if (g.phase === 'lost') return t('keystone.lostStatus'); return format(t('keystone.playingStatus'), { floor: g.player.floor + 1, time: Math.max(0, Math.ceil(g.chaseTimer)) }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `kangaroo-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game; scoreEl.textContent = String(g.score); stageEl.textContent = format(t('keystone.stageValue'), { stage: g.stage, max: g.maxStage });
    timeEl.textContent = format(t('keystone.timeValue'), { time: Math.max(0, Math.ceil(g.chaseTimer)) }); livesEl.textContent = String(g.lives); floorEl.textContent = format(t('keystone.floorValue'), { floor: g.player.floor + 1, max: 4 });
    bestEl.textContent = state.best === null ? t('keystone.bestNone') : format(t('keystone.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((b) => { const dir = b.dataset.keystoneMove; b.disabled = !playing; b.classList.toggle('is-active', playing && dir !== 'up' && dir !== 'down' && (state.keys.has(dir) || state.touchDir === dir)); });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length; if (state.logLang === lang && state.logLength === length) return; state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'kangaroo-line is-system'; p.textContent = t('keystone.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `kangaroo-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; } journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('keystone.readyTitle'); journeyText.textContent = t('keystone.readyText'); journeyNext.textContent = t('keystone.startChase'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('keystone.wonTitle'); journeyText.textContent = format(t('keystone.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('keystone.playAgain'); }
    else { journeyTitle.textContent = t('keystone.lostTitle'); journeyText.textContent = format(t('keystone.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('keystone.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6 }); } }
  function popup(x, y, text, color) { state.popups.push({ x, y, text, color: color || '#fde68a', life: 1, maxLife: 1 }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 70 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += 130 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function resetInput() { state.keys.clear(); state.touchDir = null; }
  function syncMove() {
    let dx = 0; if (state.keys.has('left')) dx -= 1; if (state.keys.has('right')) dx += 1; if (dx === 0 && state.touchDir) dx = state.touchDir === 'left' ? -1 : 1;
    if (state.game.phase === 'playing') Core.setMove(state.game, dx); renderActions();
  }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'hit') { burst(event.x, event.y - 24, '#fb7185', 24, 170); popup(event.x, event.y - 56, t('keystone.hitPopup'), '#fda4af'); state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320; resetInput(); syncMove(); }
      else if (event.type === 'escape') { burst(360, 300, '#fbbf24', 20, 160); popup(360, 280, t('keystone.escapePopup'), '#fde047'); state.flashUntil = now + 220; state.flashColor = 'rgba(251, 191, 36, 0.2)'; state.shakeUntil = now + 260; resetInput(); syncMove(); }
      else if (event.type === 'stageClear') { burst(360, 330, '#86efac', 26, 190); popup(360, 298, `+${event.bonus}`, '#86efac'); }
      else if (event.type === 'stageStart') { resetInput(); syncMove(); state.banner = { title: format(t('keystone.stageBanner'), { stage: state.game.stage }), sub: t('keystone.stageBannerSub'), until: now + 1400 }; }
      else if (event.type === 'matchEnd') {
        syncBest(); if (event.won) { burst(360, 330, '#fbbf24', 42, 220); state.banner = { title: t('keystone.wonBanner'), sub: format(t('keystone.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 }; }
        else { state.banner = { title: t('keystone.lostBanner'), sub: format(t('keystone.lostBannerSub'), { score: event.score }), until: now + 1500 }; }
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
    resetInput(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('keystone.stageBanner'), { stage: 1 }), sub: t('keystone.stageBannerSub'), until: performance.now() + 1400 }; state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; Core.setMove(state.game, 0); renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doClimb(dir) { if (state.game.phase !== 'playing') return; Core.climb(state.game, dir); renderAll(); canvas.focus({ preventScroll: true }); }
  moveButtons.forEach((button) => {
    const dir = button.dataset.keystoneMove;
    button.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; if (dir === 'up' || dir === 'down') { doClimb(dir === 'up' ? 1 : -1); return; } state.touchDir = dir; syncMove(); canvas.focus({ preventScroll: true }); });
    if (dir === 'left' || dir === 'right') { const stop = () => { if (state.touchDir === dir) { state.touchDir = null; syncMove(); } }; button.addEventListener('pointerup', stop); button.addEventListener('pointercancel', stop); button.addEventListener('pointerleave', stop); }
  });
  window.addEventListener('pointerup', () => { if (state.touchDir) { state.touchDir = null; syncMove(); } }); window.addEventListener('pointercancel', () => { if (state.touchDir) { state.touchDir = null; syncMove(); } });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return; if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'r') { event.preventDefault(); startGame(); return; } if (state.game.phase !== 'playing') return; if (target && target.closest && target.closest('button, a')) return;
    if (raw === 'ArrowLeft' || key === 'a') { event.preventDefault(); if (!event.repeat && !state.keys.has('left')) { state.keys.add('left'); syncMove(); } return; }
    if (raw === 'ArrowRight' || key === 'd') { event.preventDefault(); if (!event.repeat && !state.keys.has('right')) { state.keys.add('right'); syncMove(); } return; }
    if (raw === 'ArrowUp' || key === 'w') { event.preventDefault(); if (!event.repeat) doClimb(1); return; }
    if (raw === 'ArrowDown' || key === 's') { event.preventDefault(); if (!event.repeat) doClimb(-1); }
  });
  document.addEventListener('keyup', (event) => { const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if ((raw === 'ArrowLeft' || key === 'a') && state.keys.delete('left')) syncMove(); if ((raw === 'ArrowRight' || key === 'd') && state.keys.delete('right')) syncMove(); });
  window.addEventListener('blur', () => { if (state.keys.size || state.touchDir) { resetInput(); syncMove(); } });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); }); window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame); window.KeystoneKapersGame = { getState: () => state.game, getBest: () => state.best };
})();
