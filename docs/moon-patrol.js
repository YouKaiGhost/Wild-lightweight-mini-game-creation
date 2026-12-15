(function () {
  const Core = window.MoonPatrolCore;
  if (!Core) return;
  const canvas = document.getElementById('moon-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('moon-journey'), journeyTitle = $('moon-journey-title'), journeyText = $('moon-journey-text'), journeyNext = $('moon-journey-next');
  const logEl = $('moon-log'), statusDot = $('moon-status-dot'), statusText = $('moon-status-text');
  const scoreEl = $('moon-score'), stageEl = $('moon-stage'), checksEl = $('moon-checks'), livesEl = $('moon-lives'), distanceEl = $('moon-distance'), bestEl = $('moon-best');
  const newButton = $('moon-new'), jumpButton = $('moon-jump'), fireButton = $('moon-fire');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-moon-patrol-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1, muzzleUntil: 0
  };
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function drawBackground(game) {
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, H); sky.addColorStop(0, '#080b1f'); sky.addColorStop(0.55, '#171338'); sky.addColorStop(1, '#070710'); ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    for (let i = 0; i < 46; i += 1) { const x = (i * 97 + 41) % W, y = HEADER_H + 14 + (i * 53) % 280, a = 0.35 + 0.35 * Math.sin(game.time * 1.4 + i); ctx.fillStyle = `rgba(224, 242, 254, ${a})`; ctx.beginPath(); ctx.arc(x, y, i % 7 === 0 ? 2 : 1.2, 0, Math.PI * 2); ctx.fill(); }
    // Earth
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)'; ctx.beginPath(); ctx.arc(600, 128, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(600, 128, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.ellipse(594, 120, 10, 6, -0.4, 0, Math.PI * 2); ctx.ellipse(608, 134, 8, 5, 0.3, 0, Math.PI * 2); ctx.fill();
    // far lunar hills parallax
    const off = (game.distance * 0.12) % 240;
    ctx.fillStyle = '#1b1a3a'; for (let x = -240 - off; x < W + 240; x += 240) { ctx.beginPath(); ctx.moveTo(x, Core.GROUND_Y); ctx.quadraticCurveTo(x + 120, 280, x + 240, Core.GROUND_Y); ctx.fill(); }
    // ground
    const g = ctx.createLinearGradient(0, Core.GROUND_Y, 0, H); g.addColorStop(0, '#8b8fa3'); g.addColorStop(0.2, '#4b4f66'); g.addColorStop(1, '#191a2b'); ctx.fillStyle = g; ctx.fillRect(0, Core.GROUND_Y, W, H - Core.GROUND_Y);
    ctx.fillStyle = '#cbd5e1'; ctx.fillRect(0, Core.GROUND_Y, W, 3);
    // scrolling ground details
    const gOff = (game.distance * 0.55) % 120;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)'; for (let x = -120 - gOff; x < W + 120; x += 120) { ctx.beginPath(); ctx.ellipse(x + 30, Core.GROUND_Y + 28, 26, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + 86, Core.GROUND_Y + 64, 20, 6, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.18)'; ctx.lineWidth = 2; ctx.beginPath(); for (let x = 0; x <= W; x += 12) { const y = Core.GROUND_Y + 88 + Math.sin((x + game.distance * 0.55) / 36) * 8; if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke();
    // checkpoints
    game.checkpoints.forEach((cp) => { const sx = Core.BUGGY_X + (cp.worldX - game.distance); if (sx < -50 || sx > W + 60) return; ctx.save(); ctx.translate(sx, Core.GROUND_Y); ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -62); ctx.stroke(); ctx.fillStyle = cp.done ? '#86efac' : '#fbbf24'; ctx.beginPath(); ctx.moveTo(0, -62); ctx.lineTo(34, -52); ctx.lineTo(0, -40); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(15, 23, 42, 0.6)'; rr(-16, -2, 32, 10, 3); ctx.fill(); ctx.restore(); });
    // obstacles
    game.obstacles.forEach((o) => {
      const sx = Core.BUGGY_X + (o.worldX - game.distance); if (sx < -80 || sx > W + 80) return;
      if (o.kind === 'crater') {
        ctx.save(); const cg = ctx.createRadialGradient(sx, Core.GROUND_Y + 9, 4, sx, Core.GROUND_Y + 9, 36); cg.addColorStop(0, '#020617'); cg.addColorStop(0.75, '#111827'); cg.addColorStop(1, '#334155');
        ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(sx, Core.GROUND_Y + 9, 36, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(203, 213, 225, 0.5)'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
      } else if (!o.done) {
        ctx.save(); ctx.translate(sx, Core.GROUND_Y - 15); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 18, 22, 5, 0, 0, Math.PI * 2); ctx.fill();
        const rg = ctx.createRadialGradient(-6, -7, 3, 0, 0, 22); rg.addColorStop(0, '#d6d3d1'); rg.addColorStop(0.55, '#78716c'); rg.addColorStop(1, '#44403c'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#292524'; ctx.lineWidth = 2.3; ctx.stroke();
        ctx.strokeStyle = 'rgba(41, 37, 36, 0.6)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-7, -5); ctx.lineTo(-1, 0); ctx.lineTo(-5, 7); ctx.moveTo(5, -10); ctx.lineTo(8, -2); ctx.lineTo(3, 5); ctx.stroke(); ctx.restore();
      }
    });
    // bullets
    game.bullets.forEach((b) => { ctx.fillStyle = 'rgba(253, 224, 71, 0.35)'; ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2); ctx.fill(); });
    const vig = ctx.createRadialGradient(360, 340, 240, 360, 340, 590); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.42)'); ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawBuggy(game) {
    const p = game.player, x = Core.BUGGY_X, y = Core.GROUND_Y - p.height, inv = p.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    // shadow
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.1, 0.3 - p.height / 260)})`; ctx.beginPath(); ctx.ellipse(x, Core.GROUND_Y + 5, 34 - p.height * 0.08, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.globalAlpha = inv ? 0.45 : 1; ctx.translate(x, y);
    const bounce = p.grounded ? Math.sin(game.time * 22) * 1.2 : 0; ctx.translate(0, bounce);
    // antenna and flag
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-12, -30); ctx.lineTo(-20, -52); ctx.stroke(); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(-20, -53, 3.5, 0, Math.PI * 2); ctx.fill();
    // chassis
    ctx.fillStyle = '#f8fafc'; rr(-32, -26, 66, 20, 8); ctx.fill(); ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#f97316'; rr(-28, -22, 58, 7, 3); ctx.fill(); ctx.fillStyle = '#0ea5e9'; rr(-28, -12, 26, 4, 2); ctx.fill();
    // driver
    ctx.fillStyle = '#1e293b'; rr(-12, -42, 22, 18, 6); ctx.fill(); ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(4, -45, 9, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(4, -46, 10, Math.PI, 0); ctx.lineTo(14, -44); ctx.lineTo(-6, -44); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#0ea5e9'; rr(5, -49, 8, 4, 2); ctx.fill();
    // headlight
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(34, -18, 5, 0, Math.PI * 2); ctx.fill();
    // wheels
    [-20, 20].forEach((wx) => { ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(wx, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#64748b'; ctx.beginPath(); ctx.arc(wx, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(wx - 9, 0); ctx.lineTo(wx + 9, 0); ctx.moveTo(wx, -9); ctx.lineTo(wx, 9); ctx.stroke(); });
    if (performance.now() < state.muzzleUntil) { ctx.fillStyle = 'rgba(253, 224, 71, 0.85)'; ctx.beginPath(); ctx.arc(42, -18, 9, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.arc(42, -18, 4.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }); ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = '900 19px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); }); ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, pct = g.goal ? Math.max(0, Math.min(1, g.distance / g.goal)) : 0;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#24204a'); header.addColorStop(1, '#0b0c1d'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(129, 140, 248, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e0e7ff'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('moon.logo'), 26, 24);
    ctx.fillStyle = 'rgba(224, 231, 255, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('moon.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#e0e7ff'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('moon.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('moon.headerDistance'), { dist: Math.floor(g.distance), goal: g.goal }), W - 26, 32); ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('moon.headerLives'), { lives: g.lives }), W - 26, 48);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill(); ctx.fillStyle = '#818cf8'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * pct), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const remaining = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 240; rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(10, 10, 28, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(129, 140, 248, 0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#e0e7ff'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29); ctx.fillStyle = 'rgba(224, 231, 255, 0.84)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() { const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.save(); if (now < state.shakeUntil) { const strength = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength); } drawBackground(g); drawBuggy(g); drawEffects(); ctx.restore(); drawHeader(); drawBanner(); drawFlash(); }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('moon.readyStatus'); if (g.phase === 'won') return t('moon.wonStatus'); if (g.phase === 'lost') return t('moon.lostStatus'); return format(t('moon.playingStatus'), { dist: Math.floor(g.distance), goal: g.goal }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, checks = g.checkpoints.filter((c) => c.done).length; scoreEl.textContent = String(g.score); stageEl.textContent = format(t('moon.stageValue'), { stage: g.stage, max: g.maxStage });
    checksEl.textContent = `${checks}/${g.checkpoints.length}`; livesEl.textContent = String(g.lives); distanceEl.textContent = `${Math.floor(g.distance)} / ${g.goal}`;
    bestEl.textContent = state.best === null ? t('moon.bestNone') : format(t('moon.bestLine'), { best: state.best });
  }
  function renderActions() { const playing = state.game.phase === 'playing'; jumpButton.disabled = !playing; fireButton.disabled = !playing; }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length; if (state.logLang === lang && state.logLength === length) return; state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('moon.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; } journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('moon.readyTitle'); journeyText.textContent = t('moon.readyText'); journeyNext.textContent = t('moon.startPatrol'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('moon.wonTitle'); journeyText.textContent = format(t('moon.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('moon.playAgain'); }
    else { journeyTitle.textContent = t('moon.lostTitle'); journeyText.textContent = format(t('moon.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('moon.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6 }); } }
  function popup(x, y, text, color) { state.popups.push({ x, y, text, color: color || '#fde68a', life: 1, maxLife: 1 }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 70 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += 130 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'shoot') { state.muzzleUntil = now + 90; }
      else if (event.type === 'rock') { burst(event.x, event.y, '#fbbf24', 18, 160); ring(event.x, event.y, 'rgba(251, 191, 36, ALPHA)', 0.55); popup(event.x, event.y - 26, `+${event.points}`, '#fde047'); state.shakeUntil = now + 90; }
      else if (event.type === 'checkpoint') { burst(event.x, event.y, '#86efac', 20, 160); ring(event.x, event.y, 'rgba(134, 239, 172, ALPHA)', 0.6); popup(event.x, event.y - 20, `+${event.points}`, '#86efac'); }
      else if (event.type === 'hit') { burst(event.x, event.y, '#fb7185', 24, 170); popup(event.x, event.y - 48, t('moon.hitPopup'), '#fda4af'); state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320; }
      else if (event.type === 'stageClear') { burst(360, 330, '#86efac', 26, 190); popup(360, 298, `+${event.bonus}`, '#86efac'); }
      else if (event.type === 'stageStart') { state.banner = { title: format(t('moon.stageBanner'), { stage: state.game.stage }), sub: t('moon.stageBannerSub'), until: now + 1400 }; }
      else if (event.type === 'matchEnd') {
        syncBest(); if (event.won) { burst(360, 330, '#fbbf24', 42, 220); state.banner = { title: t('moon.wonBanner'), sub: format(t('moon.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 }; }
        else { state.banner = { title: t('moon.lostBanner'), sub: format(t('moon.lostBannerSub'), { score: event.score }), until: now + 1500 }; }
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
    state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('moon.stageBanner'), { stage: 1 }), sub: t('moon.stageBannerSub'), until: performance.now() + 1400 }; state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doJump() { if (state.game.phase !== 'playing') return; Core.jump(state.game); canvas.focus({ preventScroll: true }); }
  function doFire() { if (state.game.phase !== 'playing') return; const e = Core.fire(state.game); if (e.length) handleEvents(e); renderAll(); canvas.focus({ preventScroll: true }); }
  jumpButton.addEventListener('pointerdown', (event) => { event.preventDefault(); doJump(); }); jumpButton.addEventListener('click', (event) => { if (event.detail === 0) doJump(); });
  fireButton.addEventListener('pointerdown', (event) => { event.preventDefault(); doFire(); }); fireButton.addEventListener('click', (event) => { if (event.detail === 0) doFire(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return; if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'r') { event.preventDefault(); startGame(); return; } if (state.game.phase !== 'playing') return; if (target && target.closest && target.closest('button, a')) return;
    if (key === ' ' || raw === 'ArrowUp' || key === 'w') { event.preventDefault(); if (!event.repeat) doJump(); return; }
    if (key === 'enter' || key === 'f' || key === 'x') { event.preventDefault(); if (!event.repeat) doFire(); }
  });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); }); window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame); window.MoonPatrolGame = { getState: () => state.game, getBest: () => state.best };
})();
