(function () {
  const Core = window.NibblerCore;
  if (!Core) return;
  const canvas = document.getElementById('nibbler-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('nibbler-journey'), journeyTitle = $('nibbler-journey-title'), journeyText = $('nibbler-journey-text'), journeyNext = $('nibbler-journey-next');
  const logEl = $('nibbler-log'), statusDot = $('nibbler-status-dot'), statusText = $('nibbler-status-text');
  const scoreEl = $('nibbler-score'), stageEl = $('nibbler-stage'), lengthEl = $('nibbler-length'), livesEl = $('nibbler-lives'), pelletsEl = $('nibbler-pellets'), bestEl = $('nibbler-best');
  const newButton = $('nibbler-new');
  const dirButtons = Array.from(document.querySelectorAll('[data-nibbler-dir]'));
  const W = 720, H = 640, HEADER_H = 64, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-nibbler-best';
  const DIRV = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1, flashTimers: {}
  };
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function cellX(c) { return Core.GRID_X0 + c * Core.CELL + Core.CELL / 2; }
  function cellY(r) { return Core.GRID_Y0 + r * Core.CELL + Core.CELL / 2; }
  function drawBackground(game, now) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H); bg.addColorStop(0, '#0d1f2d'); bg.addColorStop(0.5, '#0a1622'); bg.addColorStop(1, '#050b12'); ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // garden dots
    for (let i = 0; i < 40; i += 1) { const x = (i * 131 + 21) % W, y = HEADER_H + 12 + (i * 71) % 540; ctx.fillStyle = `rgba(134, 239, 172, ${0.05 + 0.05 * ((i * 3) % 4)})`; ctx.beginPath(); ctx.arc(x, y, i % 5 === 0 ? 2.5 : 1.3, 0, Math.PI * 2); ctx.fill(); }
    // board panel
    const bx = Core.GRID_X0 - 14, by = Core.GRID_Y0 - 14, bw = Core.COLS * Core.CELL + 28, bh = Core.ROWS * Core.CELL + 28;
    ctx.fillStyle = 'rgba(4, 10, 18, 0.72)'; rr(bx, by, bw, bh, 18); ctx.fill(); ctx.strokeStyle = 'rgba(74, 222, 128, 0.32)'; ctx.lineWidth = 2.5; ctx.stroke();
    // cell checker
    for (let r = 0; r < Core.ROWS; r += 1) for (let c = 0; c < Core.COLS; c += 1) { if ((r + c) % 2 === 0) { ctx.fillStyle = 'rgba(148, 163, 184, 0.045)'; ctx.fillRect(Core.GRID_X0 + c * Core.CELL, Core.GRID_Y0 + r * Core.CELL, Core.CELL, Core.CELL); } }
    // walls
    for (const key of game.walls) { const [c, r] = key.split(',').map(Number); const x = Core.GRID_X0 + c * Core.CELL, y = Core.GRID_Y0 + r * Core.CELL; const wg = ctx.createLinearGradient(x, y, x, y + Core.CELL); wg.addColorStop(0, '#64748b'); wg.addColorStop(1, '#334155'); ctx.fillStyle = wg; rr(x + 2, y + 2, Core.CELL - 4, Core.CELL - 4, 6); ctx.fill(); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 4, y + Core.CELL / 2); ctx.lineTo(x + Core.CELL - 4, y + Core.CELL / 2); ctx.moveTo(x + Core.CELL / 2, y + 4); ctx.lineTo(x + Core.CELL / 2, y + Core.CELL / 2); ctx.stroke(); }
    // pellets
    const pulse = 0.8 + 0.2 * Math.sin(now / 180);
    for (const key of game.pellets) { const [c, r] = key.split(',').map(Number); const x = cellX(c), y = cellY(r); ctx.save(); ctx.shadowColor = 'rgba(253, 224, 71, 0.9)'; ctx.shadowBlur = 10; ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(x, y, 5.2 * pulse, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#fffbeb'; ctx.beginPath(); ctx.arc(x - 1.5, y - 1.5, 2, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    // bottom floor strip
    ctx.fillStyle = 'rgba(6, 12, 20, 0.65)'; rr(40, 556, W - 80, 52, 14); ctx.fill(); ctx.strokeStyle = 'rgba(74, 222, 128, 0.2)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = 'rgba(187, 247, 208, 0.65)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t('nibbler.boardHint'), W / 2, 582);
    const vig = ctx.createRadialGradient(360, 330, 260, 360, 330, 580); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.45)'); ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawSnake(game, now) {
    const snake = game.snake; if (!snake.length) return;
    const pts = snake.map((s) => ({ x: cellX(s.c), y: cellY(s.r) }));
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#052e16'; ctx.lineWidth = 24; ctx.beginPath(); pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }); if (pts.length === 1) { ctx.lineTo(pts[0].x + 0.01, pts[0].y); } ctx.stroke();
    const grad = ctx.createLinearGradient(pts[pts.length - 1].x, pts[pts.length - 1].y, pts[0].x, pts[0].y); grad.addColorStop(0, '#15803d'); grad.addColorStop(0.6, '#22c55e'); grad.addColorStop(1, '#86efac'); ctx.strokeStyle = grad; ctx.lineWidth = 18; ctx.beginPath(); pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }); if (pts.length === 1) { ctx.lineTo(pts[0].x + 0.01, pts[0].y); } ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 252, 231, 0.45)'; ctx.lineWidth = 4; ctx.beginPath(); pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y + 2); else ctx.lineTo(p.x, p.y + 2); }); if (pts.length === 1) { ctx.lineTo(pts[0].x + 0.01, pts[0].y + 2); } ctx.stroke();
    // head
    const h = pts[0]; const p = game.player; const v = DIRV[p.dir] || { x: 1, y: 0 }; const tx = -v.y, ty = v.x;
    ctx.save(); ctx.translate(h.x, h.y);
    ctx.fillStyle = '#86efac'; ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#dcfce7'; ctx.lineWidth = 2.2; ctx.stroke();
    // tongue
    const flick = Math.sin(now / 160) > 0.2; if (flick) { ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(v.x * 9, v.y * 9); ctx.lineTo(v.x * 16, v.y * 16); ctx.moveTo(v.x * 16, v.y * 16); ctx.lineTo(v.x * 21 + tx * 4, v.y * 21 + ty * 4); ctx.moveTo(v.x * 16, v.y * 16); ctx.lineTo(v.x * 21 - tx * 4, v.y * 21 - ty * 4); ctx.stroke(); }
    // eyes
    const ex = v.x * 4, ey = v.y * 4; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + tx * 5, ey + ty * 5, 4.2, 0, Math.PI * 2); ctx.arc(ex - tx * 5, ey - ty * 5, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#052e16'; ctx.beginPath(); ctx.arc(ex + tx * 5 + v.x * 1.6, ey + ty * 5 + v.y * 1.6, 2, 0, Math.PI * 2); ctx.arc(ex - tx * 5 + v.x * 1.6, ey - ty * 5 + v.y * 1.6, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; if (p.star) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size; const ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); ctx.restore(); } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); } }); ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 25px' : '900 18px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); }); ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, frac = g.totalPellets ? g.eaten / g.totalPellets : 0;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#122a44'); header.addColorStop(1, '#07111f'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(74, 222, 128, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#86efac'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('nibbler.logo'), 26, 23);
    ctx.fillStyle = 'rgba(187, 247, 208, 0.65)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('nibbler.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#e0f2fe'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('nibbler.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fde047'; ctx.fillText(format(t('nibbler.headerPellets'), { eaten: g.eaten, total: g.totalPellets }), W - 26, 32); ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('nibbler.headerLives'), { lives: g.lives }), W - 26, 48);
    ctx.fillStyle = 'rgba(74, 222, 128, 0.14)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill(); ctx.fillStyle = '#4ade80'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * frac), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const remaining = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 250; rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(5, 10, 20, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(74, 222, 128, 0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#dcfce7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29); ctx.fillStyle = 'rgba(187, 247, 208, 0.86)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(g, now); drawSnake(g, now); drawEffects(); ctx.restore(); drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('nibbler.readyStatus'); if (g.phase === 'won') return t('nibbler.wonStatus'); if (g.phase === 'lost') return t('nibbler.lostStatus'); return format(t('nibbler.playingStatus'), { stage: g.stage, eaten: g.eaten, total: g.totalPellets }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game; scoreEl.textContent = String(g.score); stageEl.textContent = format(t('nibbler.stageValue'), { stage: g.stage, max: g.maxStage }); lengthEl.textContent = String(g.snake.length); livesEl.textContent = String(g.lives); pelletsEl.textContent = format(t('nibbler.pelletsValue'), { eaten: g.eaten, total: g.totalPellets });
    bestEl.textContent = state.best === null ? t('nibbler.bestNone') : format(t('nibbler.bestLine'), { best: state.best });
  }
  function renderActions() { const playing = state.game.phase === 'playing'; dirButtons.forEach((b) => { b.disabled = !playing; }); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length; if (state.logLang === lang && state.logLength === length) return; state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('nibbler.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; } journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('nibbler.readyTitle'); journeyText.textContent = t('nibbler.readyText'); journeyNext.textContent = t('nibbler.startSlither'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('nibbler.wonTitle'); journeyText.textContent = format(t('nibbler.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('nibbler.playAgain'); }
    else { journeyTitle.textContent = t('nibbler.lostTitle'); journeyText.textContent = format(t('nibbler.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('nibbler.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x, y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 45 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += 150 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'eat') { burst(event.x, event.y, '#fde047', 12, 120, true); burst(event.x, event.y, '#86efac', 6, 90); ring(event.x, event.y, 'rgba(74, 222, 128, ALPHA)', 0.4); popup(event.x, event.y - 22, `+${event.points}`, '#fde047'); }
      else if (event.type === 'hit') { burst(event.x, event.y, '#fb7185', 26, 190); burst(event.x, event.y, '#86efac', 12, 150); popup(event.x, event.y - 36, t('nibbler.hitPopup'), '#fda4af', true); state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.25)'; state.shakeUntil = now + 330; }
      else if (event.type === 'stageClear') { burst(360, 330, '#fde047', 34, 220, true); ring(360, 330, 'rgba(253, 224, 71, ALPHA)', 0.7); popup(360, 300, `+${event.bonus}`, '#fde047', true); }
      else if (event.type === 'stageStart') { state.popups = []; state.banner = { title: format(t('nibbler.stageBanner'), { stage: state.game.stage }), sub: format(t('nibbler.stageBannerSub'), { pellets: state.game.totalPellets }), until: now + 1400 }; }
      else if (event.type === 'matchEnd') {
        syncBest(); if (event.won) { burst(360, 330, '#fbbf24', 46, 250, true); state.banner = { title: t('nibbler.wonBanner'), sub: format(t('nibbler.wonBannerSub'), { bonus: event.bonus }), until: now + 1750 }; }
        else { state.banner = { title: t('nibbler.lostBanner'), sub: format(t('nibbler.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    if (state.game.phase === 'playing') {
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12) { const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev); state.accumulator -= FIXED_STEP; steps += 1; }
      if (steps >= 12) state.accumulator = 0;
    }
    state.hudTimer += delta; if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('nibbler.stageBanner'), { stage: 1 }), sub: format(t('nibbler.stageBannerSub'), { pellets: state.game.totalPellets }), until: performance.now() + 1400 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function flashDir(dir) { const btn = dirButtons.find((b) => b.dataset.nibblerDir === dir); if (!btn) return; btn.classList.add('is-active'); window.clearTimeout(state.flashTimers[dir]); state.flashTimers[dir] = window.setTimeout(() => btn.classList.remove('is-active'), 170); }
  function setTurn(dir) { if (state.game.phase !== 'playing') return; Core.setDir(state.game, dir); flashDir(dir); canvas.focus({ preventScroll: true }); }
  dirButtons.forEach((btn) => {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); setTurn(btn.dataset.nibblerDir); });
    btn.addEventListener('click', (event) => { if (event.detail === 0) setTurn(btn.dataset.nibblerDir); });
  });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  function dirFromKey(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'ArrowUp' || key === 'w') return 'up'; if (key === 'ArrowDown' || key === 's') return 'down'; if (key === 'ArrowLeft' || key === 'a') return 'left'; if (key === 'ArrowRight' || key === 'd') return 'right'; return null; }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return; if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'r') { event.preventDefault(); startGame(); return; } if (state.game.phase !== 'playing') return; if (target && target.closest && target.closest('button, a')) return;
    const dir = dirFromKey(raw); if (!dir) return; event.preventDefault(); if (event.repeat) return; setTurn(dir);
  });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); }); window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame); window.NibblerGame = { getState: () => state.game, getBest: () => state.best };
})();
