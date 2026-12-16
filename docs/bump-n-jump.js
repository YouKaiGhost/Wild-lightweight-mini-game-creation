(function () {
  const Core = window.BumpNJumpCore;
  if (!Core) return;
  const canvas = document.getElementById('bump-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('bump-journey'), journeyTitle = $('bump-journey-title'), journeyText = $('bump-journey-text'), journeyNext = $('bump-journey-next');
  const logEl = $('bump-log'), statusDot = $('bump-status-dot'), statusText = $('bump-status-text');
  const scoreEl = $('bump-score'), stageEl = $('bump-stage'), crushesEl = $('bump-crushes'), livesEl = $('bump-lives'), distanceEl = $('bump-distance'), bestEl = $('bump-best');
  const newButton = $('bump-new'), leftButton = $('bump-left'), rightButton = $('bump-right'), jumpButton = $('bump-jump');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-bump-n-jump-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1, activeDir: null
  };
  const heldDirs = [];
  const RIVAL_COLORS = [['#3b82f6', '#dbeafe'], ['#f59e0b', '#fef3c7'], ['#22c55e', '#dcfce7'], ['#a855f7', '#f3e8ff']];
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function drawWorld(game, now) {
    const dist = game.distance;
    const grass = ctx.createLinearGradient(0, HEADER_H, 0, H); grass.addColorStop(0, '#1c7a47'); grass.addColorStop(1, '#0c4227'); ctx.fillStyle = grass; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // scrolling grass bands
    for (let i = 0; i < 9; i += 1) { const y = ((i * 90 + dist) % (H + 120)) - 60; if (i % 2 === 0) { ctx.fillStyle = 'rgba(255, 255, 255, 0.045)'; ctx.fillRect(0, y, ROAD_LEFT(), 45); ctx.fillRect(ROAD_RIGHT(), y, W - ROAD_RIGHT(), 45); } }
    // roadside trees and rocks
    const sides = [1, -1];
    for (let i = 0; i < 8; i += 1) {
      const side = sides[i % 2]; const x = side > 0 ? 48 + ((i * 37) % 34) : W - 48 - ((i * 41) % 34); const y = ((i * 160 + dist * 0.98) % (H + 180)) - 80; const scale = 0.8 + (i % 3) * 0.15;
      ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(0, 24, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b3f1d'; rr(-5, 2, 10, 22, 3); ctx.fill();
      ctx.fillStyle = i % 3 === 0 ? '#166534' : '#15803d'; ctx.beginPath(); ctx.arc(0, -14, 22, 0, Math.PI * 2); ctx.arc(-16, 2, 15, 0, Math.PI * 2); ctx.arc(16, 2, 15, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(187, 247, 208, 0.22)'; ctx.beginPath(); ctx.arc(-7, -20, 8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // asphalt
    const road = ctx.createLinearGradient(ROAD_LEFT(), 0, ROAD_RIGHT(), 0); road.addColorStop(0, '#374151'); road.addColorStop(0.5, '#4b5563'); road.addColorStop(1, '#374151'); ctx.fillStyle = road; ctx.fillRect(ROAD_LEFT(), HEADER_H, Core.ROAD_WIDTH, H - HEADER_H);
    // scrolling road bands
    for (let i = 0; i < 12; i += 1) { const y = ((i * 120 + dist * 1.0) % (H + 160)) - 80; ctx.fillStyle = 'rgba(255, 255, 255, 0.035)'; ctx.fillRect(ROAD_LEFT() + 14, y, Core.ROAD_WIDTH - 28, 60); }
    // edge lines
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)'; ctx.fillRect(ROAD_LEFT() + 20, HEADER_H, 5, H - HEADER_H); ctx.fillRect(ROAD_RIGHT() - 25, HEADER_H, 5, H - HEADER_H);
    // lane dashes
    [ROAD_LEFT() + Core.ROAD_WIDTH / 4, ROAD_LEFT() + Core.ROAD_WIDTH / 2, ROAD_LEFT() + (Core.ROAD_WIDTH * 3) / 4].forEach((lx) => { for (let i = 0; i < 8; i += 1) { const y = ((i * 120 + dist) % (H + 160)) - 80; ctx.fillStyle = 'rgba(248, 250, 252, 0.72)'; rr(lx - 4, y, 8, 58, 3); ctx.fill(); } });
    // red/white curbs
    for (let i = 0; i < 12; i += 1) { const y = ((i * 70 + dist) % (H + 160)) - 80; ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#ef4444'; ctx.fillRect(ROAD_LEFT(), y, 16, 70); ctx.fillRect(ROAD_RIGHT() - 16, y, 16, 70); }
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)'; ctx.lineWidth = 3; ctx.strokeRect(ROAD_LEFT() + 1.5, HEADER_H, Core.ROAD_WIDTH - 3, H - HEADER_H);
    // top shade near header
    const shade = ctx.createLinearGradient(0, HEADER_H, 0, HEADER_H + 50); shade.addColorStop(0, 'rgba(4, 10, 20, 0.55)'); shade.addColorStop(1, 'rgba(4, 10, 20, 0)'); ctx.fillStyle = shade; ctx.fillRect(0, HEADER_H, W, 50);
  }
  function ROAD_LEFT() { return Core.ROAD_LEFT; }
  function ROAD_RIGHT() { return Core.ROAD_RIGHT; }
  function drawGap(h, now) {
    const x = ROAD_LEFT(), w = Core.ROAD_WIDTH, top = h.y - h.height / 2, height = h.height;
    if (h.y < -80 || h.y > H + 80) return;
    ctx.save(); ctx.beginPath(); ctx.rect(x, top, w, height); ctx.clip();
    const wg = ctx.createLinearGradient(0, top, 0, top + height); wg.addColorStop(0, '#0c4a6e'); wg.addColorStop(0.3, '#0284c7'); wg.addColorStop(0.65, '#38bdf8'); wg.addColorStop(1, '#075985'); ctx.fillStyle = wg; ctx.fillRect(x, top, w, height);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.75)'; ctx.lineWidth = 2.5;
    for (let row = 0; row < 3; row += 1) { const wy = top + 10 + row * 13; ctx.beginPath(); for (let wx = x - 10; wx <= x + w + 10; wx += 14) { const yy = wy + Math.sin(wx / 26 + now / 150 + row * 1.7 + h.phase) * 4; if (wx === x - 10) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy); } ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, top + 1.5, w - 3, height - 3); ctx.fillStyle = 'rgba(248, 250, 252, 0.65)'; ctx.fillRect(x, top - 2, w, 3); ctx.fillRect(x, top + height - 1, w, 3);
  }
  function drawBarrier(h) {
    if (h.y < -80 || h.y > H + 80) return;
    ctx.save(); ctx.translate(h.x, h.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)'; ctx.beginPath(); ctx.ellipse(0, 14, h.width / 2 + 4, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f97316'; rr(-h.width / 2, -h.height / 2, h.width, h.height, 7); ctx.fill(); ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.save(); rr(-h.width / 2 + 4, -h.height / 2 + 4, h.width - 8, h.height - 8, 4); ctx.clip(); ctx.fillStyle = '#fef3c7'; for (let x = -h.width / 2 - 20; x < h.width / 2 + 20; x += 30) { ctx.beginPath(); ctx.moveTo(x, -h.height / 2); ctx.lineTo(x + 14, -h.height / 2); ctx.lineTo(x + 2, h.height / 2); ctx.lineTo(x - 12, h.height / 2); ctx.closePath(); ctx.fill(); } ctx.restore();
    ctx.fillStyle = '#1e293b'; rr(-h.width / 2 - 5, -3, 10, 18, 3); ctx.fill(); rr(h.width / 2 - 5, -3, 10, 18, 3); ctx.fill(); ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -h.height / 2 - 5, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }
  function drawRivalCar(r) {
    if (r.y < -90 || r.y > H + 90) return;
    const col = RIVAL_COLORS[r.color % RIVAL_COLORS.length];
    ctx.save(); ctx.translate(r.x, r.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)'; ctx.beginPath(); ctx.ellipse(0, 6, 27, 32, 0, 0, Math.PI * 2); ctx.fill();
    // wheels
    ctx.fillStyle = '#0b1120'; rr(-27, -25, 10, 17, 3); ctx.fill(); rr(17, -25, 10, 17, 3); ctx.fill(); rr(-27, 9, 10, 17, 3); ctx.fill(); rr(17, 9, 10, 17, 3); ctx.fill();
    // body facing down
    const body = ctx.createLinearGradient(-20, 0, 20, 0); body.addColorStop(0, '#1f2937'); body.addColorStop(0.3, col[0]); body.addColorStop(0.75, col[0]); body.addColorStop(1, '#111827'); ctx.fillStyle = body; rr(-20, -27, 40, 54, 12); ctx.fill(); ctx.strokeStyle = col[1]; ctx.lineWidth = 2; ctx.stroke();
    // hood stripe
    ctx.fillStyle = col[1]; rr(-5, 4, 10, 18, 3); ctx.fill();
    // rear window (top)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'; rr(-13, -22, 26, 9, 4); ctx.fill();
    // windshield (bottom, facing down)
    ctx.fillStyle = '#0f172a'; rr(-15, 9, 30, 11, 5); ctx.fill(); ctx.fillStyle = 'rgba(147, 197, 253, 0.35)'; rr(-12, 11, 24, 4, 2); ctx.fill();
    // headlights at bottom
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(-13, 25, 3.6, 0, Math.PI * 2); ctx.arc(13, 25, 3.6, 0, Math.PI * 2); ctx.fill();
    // tail lights top
    ctx.fillStyle = '#ef4444'; rr(-16, -29, 9, 3, 1.5); ctx.fill(); rr(7, -29, 9, 3, 1.5); ctx.fill();
    ctx.restore();
  }
  function drawPlayer(game, now) {
    const p = game.player, air = p.z > 0.5 || p.vz > 0;
    const inv = p.invuln > 0 && Math.floor(now / 80) % 2 === 0;
    // shadow at ground
    const shrink = clamp(1 - p.z / 260, 0.45, 1);
    ctx.save(); ctx.fillStyle = `rgba(0, 0, 0, ${0.32 * shrink})`; ctx.beginPath(); ctx.ellipse(p.x, Core.PLAYER_Y + 12, 26 * shrink, 11 * shrink, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    const scale = 1 + p.z / 340;
    const drawY = Core.PLAYER_Y - p.z * 0.78;
    ctx.save(); ctx.globalAlpha = inv ? 0.45 : 1; ctx.translate(p.x, drawY); ctx.scale(scale, scale); ctx.rotate(p.move * 0.055);
    // wheels
    ctx.fillStyle = '#0b1120'; rr(-27, -24, 11, 18, 3); ctx.fill(); rr(16, -24, 11, 18, 3); ctx.fill(); rr(-27, 10, 11, 18, 3); ctx.fill(); rr(16, 10, 11, 18, 3); ctx.fill();
    ctx.fillStyle = '#475569'; ctx.fillRect(-25, -16, 7, 2); ctx.fillRect(18, -16, 7, 2); ctx.fillRect(-25, 18, 7, 2); ctx.fillRect(18, 18, 7, 2);
    // rear wing
    ctx.fillStyle = '#111827'; rr(-26, 22, 52, 8, 3); ctx.fill(); ctx.fillStyle = '#fde047'; rr(-23, 23, 46, 3, 1.5); ctx.fill(); ctx.fillStyle = '#111827'; ctx.fillRect(-16, 18, 5, 7); ctx.fillRect(11, 18, 5, 7);
    // body
    const body = ctx.createLinearGradient(-19, 0, 19, 0); body.addColorStop(0, '#991b1b'); body.addColorStop(0.28, '#ef4444'); body.addColorStop(0.72, '#ef4444'); body.addColorStop(1, '#7f1d1d'); ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(0, -33); ctx.lineTo(17, -19); ctx.lineTo(20, 22); ctx.lineTo(-20, 22); ctx.lineTo(-17, -19); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fef2f2'; ctx.lineWidth = 2; ctx.stroke();
    // front wing
    ctx.fillStyle = '#f8fafc'; rr(-25, -35, 50, 8, 3); ctx.fill(); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.5; ctx.stroke();
    // stripe
    ctx.fillStyle = '#fef3c7'; rr(-4, -18, 8, 34, 4); ctx.fill();
    // cockpit
    ctx.fillStyle = '#0f172a'; rr(-12, -14, 24, 18, 7); ctx.fill(); ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -5, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1e293b'; rr(-4, -7, 8, 2.4, 1.2); ctx.fill();
    // nose highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'; ctx.beginPath(); ctx.moveTo(0, -29); ctx.lineTo(8, -20); ctx.lineTo(-8, -20); ctx.closePath(); ctx.fill();
    // exhaust flames
    const fl = 5 + Math.abs(Math.sin(now / 40)) * 4; ctx.fillStyle = 'rgba(251, 146, 60, 0.85)'; ctx.beginPath(); ctx.moveTo(-6, 29); ctx.lineTo(-9, 29 + fl); ctx.lineTo(-3, 29); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(6, 29); ctx.lineTo(9, 29 + fl); ctx.lineTo(3, 29); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; if (p.star) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size; const ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); ctx.restore(); } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); } }); ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 25px' : '900 19px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); }); ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, pct = g.goal ? Math.min(1, g.distance / g.goal) : 0;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#1a2c52'); header.addColorStop(1, '#081120'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fde047'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('bump.logo'), 26, 23);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.65)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('bump.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#e0f2fe'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('bump.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('bump.headerDistance'), { distance: Math.floor(g.distance), goal: g.goal }), W - 26, 32); ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('bump.headerLives'), { lives: g.lives }), W - 26, 48);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.16)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill(); ctx.fillStyle = '#fde047'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * pct), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const remaining = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 238; rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(8, 12, 26, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29); ctx.fillStyle = 'rgba(253, 230, 138, 0.85)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(0, HEADER_H, W, H - HEADER_H); ctx.clip();
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawWorld(g, now); g.hazards.forEach((h) => { if (h.type === 'gap') drawGap(h, now); else drawBarrier(h); }); g.rivals.forEach(drawRivalCar); drawPlayer(g, now); drawEffects(); ctx.restore();
    ctx.restore(); drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('bump.readyStatus'); if (g.phase === 'won') return t('bump.wonStatus'); if (g.phase === 'lost') return t('bump.lostStatus'); return format(t('bump.playingStatus'), { stage: g.stage, distance: Math.floor(g.distance), goal: g.goal }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game; scoreEl.textContent = String(g.score); stageEl.textContent = format(t('bump.stageValue'), { stage: g.stage, max: g.maxStage }); crushesEl.textContent = String(g.crushes); livesEl.textContent = String(g.lives);
    distanceEl.textContent = format(t('bump.distanceValue'), { distance: Math.floor(g.distance), goal: g.goal }); bestEl.textContent = state.best === null ? t('bump.bestNone') : format(t('bump.bestLine'), { best: state.best });
  }
  function renderActions() { const playing = state.game.phase === 'playing'; leftButton.disabled = !playing; rightButton.disabled = !playing; jumpButton.disabled = !playing; }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length; if (state.logLang === lang && state.logLength === length) return; state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('bump.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; } journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('bump.readyTitle'); journeyText.textContent = t('bump.readyText'); journeyNext.textContent = t('bump.startDrive'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('bump.wonTitle'); journeyText.textContent = format(t('bump.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('bump.playAgain'); }
    else { journeyTitle.textContent = t('bump.lostTitle'); journeyText.textContent = format(t('bump.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('bump.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x, y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 80 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += 150 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function clearInputs() {
    heldDirs.length = 0; state.activeDir = null; Core.setMove(state.game, null);
    [leftButton, rightButton].forEach((b) => b.classList.remove('is-active'));
  }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'crush') { burst(event.x, event.y, '#fde047', 18, 170, true); burst(event.x, event.y, '#fb923c', 10, 130, true); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.55); popup(event.x, event.y - 26, `+${event.points}`, '#fde047', true); state.shakeUntil = now + 120; }
      else if (event.type === 'hit') { burst(360, Core.PLAYER_Y, '#fb7185', 28, 190); burst(360, Core.PLAYER_Y, '#fde047', 10, 140, true); popup(360, Core.PLAYER_Y - 56, t('bump.hitPopup'), '#fda4af', true); state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.25)'; state.shakeUntil = now + 340; }
      else if (event.type === 'stageClear') { burst(360, 330, '#fde047', 34, 210, true); ring(360, 330, 'rgba(253, 224, 71, ALPHA)', 0.65); popup(360, 300, `+${event.bonus}`, '#fde047', true); }
      else if (event.type === 'stageStart') { clearInputs(); state.popups = []; state.banner = { title: format(t('bump.stageBanner'), { stage: state.game.stage }), sub: format(t('bump.stageBannerSub'), { goal: state.game.goal }), until: now + 1450 }; }
      else if (event.type === 'matchEnd') {
        syncBest(); if (event.won) { burst(360, 330, '#fbbf24', 46, 240, true); state.banner = { title: t('bump.wonBanner'), sub: format(t('bump.wonBannerSub'), { bonus: event.bonus }), until: now + 1750 }; }
        else { state.banner = { title: t('bump.lostBanner'), sub: format(t('bump.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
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
    }
    state.hudTimer += delta; if (state.hudTimer >= 0.08) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function setMoveInput(dir) {
    state.activeDir = dir; Core.setMove(state.game, dir);
    leftButton.classList.toggle('is-active', dir === 'left'); rightButton.classList.toggle('is-active', dir === 'right');
  }
  function startGame() {
    state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = [];
    clearInputs();
    state.banner = { title: format(t('bump.stageBanner'), { stage: 1 }), sub: format(t('bump.stageBannerSub'), { goal: state.game.goal }), until: performance.now() + 1450 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doJump() { if (state.game.phase !== 'playing') return; if (Core.jump(state.game)) { ring(state.game.player.x, Core.PLAYER_Y + 8, 'rgba(125, 211, 252, ALPHA)', 0.34); burst(state.game.player.x, Core.PLAYER_Y + 10, '#cbd5e1', 5, 60); } canvas.focus({ preventScroll: true }); }
  function bindSteer(btn, dir) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; setMoveInput(dir); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (state.activeDir !== dir) return; if (event) event.preventDefault(); setMoveInput(null); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('pointerleave', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail !== 0 || state.game.phase !== 'playing') return; Core.setMove(state.game, dir); window.setTimeout(() => { if (state.activeDir === null) Core.setMove(state.game, null); }, 150); });
  }
  bindSteer(leftButton, 'left'); bindSteer(rightButton, 'right');
  jumpButton.addEventListener('pointerdown', (event) => { event.preventDefault(); doJump(); });
  jumpButton.addEventListener('click', (event) => { if (event.detail === 0) doJump(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  function dirFromKey(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'ArrowLeft' || key === 'a') return 'left'; if (key === 'ArrowRight' || key === 'd') return 'right'; return null; }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return; if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'r') { event.preventDefault(); startGame(); return; } if (state.game.phase !== 'playing') return; if (target && target.closest && target.closest('button, a')) return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); setMoveInput(dir); return; }
    if (key === ' ' || key === 'Enter' || key === 'j' || key === 'x') { event.preventDefault(); if (!event.repeat) doJump(); }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key); if (!dir) return;
    const idx = heldDirs.indexOf(dir); if (idx >= 0) heldDirs.splice(idx, 1);
    if (heldDirs.length) setMoveInput(heldDirs[heldDirs.length - 1]); else setMoveInput(null);
  });
  window.addEventListener('blur', () => { clearInputs(); });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); }); window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame); window.BumpNJumpGame = { getState: () => state.game, getBest: () => state.best };
})();
