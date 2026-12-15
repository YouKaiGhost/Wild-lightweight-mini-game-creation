(function () {
  const Core = window.CarnivalCore;
  if (!Core) return;
  const canvas = document.getElementById('carnival-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('carnival-journey'), journeyTitle = $('carnival-journey-title'), journeyText = $('carnival-journey-text'), journeyNext = $('carnival-journey-next');
  const logEl = $('carnival-log'), statusDot = $('carnival-status-dot'), statusText = $('carnival-status-text');
  const scoreEl = $('carnival-score'), stageEl = $('carnival-stage'), hitsEl = $('carnival-hits'), livesEl = $('carnival-lives'), ammoEl = $('carnival-ammo'), bestEl = $('carnival-best');
  const newButton = $('carnival-new'), leftButton = $('carnival-left'), rightButton = $('carnival-right'), fireButton = $('carnival-fire');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-carnival-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1,
    firing: false, touchFiring: false, activeDir: null, muzzleUntil: 0
  };
  const heldDirs = [], fireKeys = new Set();
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function starPath(cx, cy, outer, inner, points, rot) { ctx.beginPath(); for (let i = 0; i < points * 2; i += 1) { const r = i % 2 === 0 ? outer : inner, a = rot + (i * Math.PI) / points - Math.PI / 2; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.closePath(); }
  function drawBackground(game, now) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H); bg.addColorStop(0, '#26113f'); bg.addColorStop(0.55, '#170b2b'); bg.addColorStop(1, '#0c0618'); ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // spotlights
    [90, W - 90].forEach((sx, i) => { const g = ctx.createRadialGradient(sx, HEADER_H, 10, sx + (i === 0 ? 140 : -140), 430, 380); g.addColorStop(0, 'rgba(253, 224, 71, 0.12)'); g.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = g; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); });
    // bunting
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 84); ctx.quadraticCurveTo(W / 2, 112, W, 84); ctx.stroke();
    const colors = ['#fb7185', '#fbbf24', '#38bdf8', '#a78bfa', '#34d399'];
    for (let i = 0; i < 16; i += 1) { const u = (i + 0.5) / 16, x = u * W, y = 84 + 4 * 28 * u * (1 - u) * 1.15 + Math.sin(now / 420 + i) * 1.5; ctx.fillStyle = colors[i % colors.length]; ctx.beginPath(); ctx.moveTo(x - 14, y + 2); ctx.lineTo(x + 14, y + 2); ctx.lineTo(x, y + 28); ctx.closePath(); ctx.fill(); }
    // curtains left and right
    [0, W - 34].forEach((cx) => { for (let s = 0; s < 3; s += 1) { ctx.fillStyle = s % 2 === 0 ? 'rgba(136, 19, 55, 0.65)' : 'rgba(76, 5, 25, 0.72)'; ctx.fillRect(cx + s * 12, HEADER_H, 12, H - HEADER_H); } });
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(34, HEADER_H, 2, H - HEADER_H); ctx.fillRect(W - 36, HEADER_H, 2, H - HEADER_H);
    // target row rails
    Core.ROWS.forEach((r) => { ctx.strokeStyle = 'rgba(253, 230, 138, 0.1)'; ctx.lineWidth = 2; ctx.setLineDash([8, 14]); ctx.beginPath(); ctx.moveTo(42, r.y); ctx.lineTo(W - 42, r.y); ctx.stroke(); ctx.setLineDash([]); });
    // stage floor
    const floor = ctx.createLinearGradient(0, 588, 0, H); floor.addColorStop(0, '#32163f'); floor.addColorStop(1, '#120819'); ctx.fillStyle = floor; ctx.fillRect(0, 588, W, H - 588);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.34)'; ctx.fillRect(0, 588, W, 3);
    // audience silhouettes
    for (let i = 0; i < 11; i += 1) { const x = 34 + i * 66, y = 618 + (i % 2) * 5; ctx.fillStyle = 'rgba(8, 4, 16, 0.65)'; ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(x, y + 26, 20, 18, 0, Math.PI, 0); ctx.fill(); }
    const vig = ctx.createRadialGradient(360, 340, 260, 360, 340, 600); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.42)'); ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawTarget(t, now) {
    const bob = Math.sin(now / 240 + t.phase) * 3;
    ctx.save(); ctx.translate(t.x, t.y + bob); ctx.scale(t.dir, 1);
    if (t.kind === 'duck') {
      ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(-17, -3); ctx.lineTo(-29, -9); ctx.lineTo(-16, 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.ellipse(0, 2, 19, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.ellipse(-2, 4, 10, 6, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(13, -11, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.stroke();
      ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(21, -12); ctx.lineTo(32, -8); ctx.lineTo(21, -5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(15, -13, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(16, -13, 1.7, 0, Math.PI * 2); ctx.fill();
    } else if (t.kind === 'rabbit') {
      ctx.fillStyle = '#f5f5f4'; ctx.beginPath(); ctx.ellipse(-11, -13, 5, 11, -0.25, 0, Math.PI * 2); ctx.ellipse(-3, -15, 5, 11, 0.12, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#a8a29e'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#fbcfe8'; ctx.beginPath(); ctx.ellipse(-11, -13, 2.4, 7, -0.25, 0, Math.PI * 2); ctx.ellipse(-3, -15, 2.4, 7, 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5f5f4'; ctx.beginPath(); ctx.ellipse(0, 3, 16, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#a8a29e'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-15, 3, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#d6d3d1'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#f5f5f4'; ctx.beginPath(); ctx.arc(10, -8, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#a8a29e'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(13, -10, 2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.arc(20, -6, 2.2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#7c3aed'; ctx.beginPath(); ctx.moveTo(-13, -12); ctx.lineTo(-9, -24); ctx.lineTo(-2, -15); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(13, -12); ctx.lineTo(9, -24); ctx.lineTo(2, -15); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a78bfa'; ctx.beginPath(); ctx.ellipse(-14, 2, 7, 13, 0.25, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(14, 2, 7, 13, -0.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a78bfa'; ctx.beginPath(); ctx.ellipse(0, 0, 16, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ede9fe'; ctx.beginPath(); ctx.ellipse(0, 5, 10, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(-6, -4, 5.5, 0, Math.PI * 2); ctx.arc(6, -4, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(-6, -4, 2.4, 0, Math.PI * 2); ctx.arc(6, -4, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(0, 1); ctx.lineTo(-4, 7); ctx.lineTo(4, 7); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function drawPrize(p, now) {
    ctx.save(); ctx.translate(p.x, p.y);
    const pulse = 1 + Math.sin(now / 160) * 0.07; ctx.scale(pulse, pulse);
    ctx.shadowColor = 'rgba(253, 224, 71, 0.9)'; ctx.shadowBlur = 20; ctx.fillStyle = '#fde047'; starPath(0, 0, 21, 9.5, 5, Math.sin(now / 600) * 0.25); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#fff7ed'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#78350f'; ctx.font = '900 11px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+2', 0, 1);
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)'; ctx.lineWidth = 2; for (let i = 0; i < 4; i += 1) { const a = (i / 4) * Math.PI * 2 + now / 700; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 26, Math.sin(a) * 26); ctx.lineTo(Math.cos(a) * 32, Math.sin(a) * 32); ctx.stroke(); }
    ctx.restore();
  }
  function drawCannon(game, now) {
    const p = game.player, x = p.x, y = Core.PLAYER_Y;
    // carriage wheels
    [-25, 25].forEach((wx) => { ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(x + wx, y + 12, 14, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#64748b'; ctx.beginPath(); ctx.arc(x + wx, y + 12, 4.5, 0, Math.PI * 2); ctx.fill(); });
    // base
    const base = ctx.createLinearGradient(x, y - 8, x, y + 18); base.addColorStop(0, '#b45309'); base.addColorStop(1, '#5c2109'); ctx.fillStyle = base; rr(x - 38, y - 8, 76, 24, 9); ctx.fill(); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.2; ctx.stroke();
    // barrel
    const barrel = ctx.createLinearGradient(x - 13, y - 50, x + 13, y - 50); barrel.addColorStop(0, '#0284c7'); barrel.addColorStop(0.45, '#bae6fd'); barrel.addColorStop(1, '#0369a1'); ctx.fillStyle = barrel; rr(x - 12, y - 50, 24, 50, 9); ctx.fill(); ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#fbbf24'; rr(x - 17, y - 54, 34, 10, 5); ctx.fill(); ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; rr(x - 6, y - 42, 4, 31, 2); ctx.fill();
    // pivot
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#92400e'; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
    if (now < state.muzzleUntil) {
      ctx.save(); ctx.translate(x, y - 58); ctx.fillStyle = 'rgba(254, 240, 138, 0.92)'; starPath(0, 0, 17 + Math.random() * 4, 6, 6, Math.random()); ctx.fill(); ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }
  function drawBullets(game) {
    game.bullets.forEach((b) => { ctx.save(); ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x, b.y + 14); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.shadowColor = 'rgba(253, 224, 71, 0.9)'; ctx.shadowBlur = 12; ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.arc(b.x, b.y, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.restore(); });
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; if (p.star) { starPath(p.x, p.y, p.size * 2.2, p.size, 4, p.rot || 0); ctx.fill(); } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); } }); ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 25px' : '900 19px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); }); ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, pct = g.goal ? Math.min(1, g.hits / g.goal) : 0;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#421434'); header.addColorStop(1, '#140816'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fde68a'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('carnival.logo'), 26, 23);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.65)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('carnival.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.font = '800 10.5px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fbcfe8'; ctx.fillText(format(t('carnival.headerShow'), { stage: g.stage, max: g.maxStage }), W - 26, 11);
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('carnival.headerTargets'), { hits: g.hits, goal: g.goal }), W - 26, 25);
    ctx.fillStyle = g.ammo <= 3 ? '#fda4af' : '#7dd3fc'; ctx.fillText(format(t('carnival.headerAmmo'), { ammo: g.ammo }), W - 26, 39);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('carnival.headerLives'), { lives: g.lives }), W - 26, 53);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill(); ctx.fillStyle = '#fb7185'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * pct), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const remaining = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 238; rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(16, 6, 20, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29); ctx.fillStyle = 'rgba(253, 230, 138, 0.86)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(g, now); g.targets.forEach((tr) => { if (tr.active) drawTarget(tr, now); }); if (g.prize.active) drawPrize(g.prize, now); drawBullets(g); drawCannon(g, now); drawEffects(); ctx.restore(); drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('carnival.readyStatus'); if (g.phase === 'won') return t('carnival.wonStatus'); if (g.phase === 'lost') return t('carnival.lostStatus'); return format(t('carnival.playingStatus'), { stage: g.stage, hits: g.hits, goal: g.goal, ammo: g.ammo }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game; scoreEl.textContent = String(g.score); stageEl.textContent = format(t('carnival.stageValue'), { stage: g.stage, max: g.maxStage }); hitsEl.textContent = format(t('carnival.hitsValue'), { hits: g.hits, goal: g.goal }); livesEl.textContent = String(g.lives);
    ammoEl.textContent = String(g.ammo); ammoEl.classList.toggle('carnival-ammo-low', g.ammo <= 3); bestEl.textContent = state.best === null ? t('carnival.bestNone') : format(t('carnival.bestLine'), { best: state.best });
  }
  function renderActions() { const playing = state.game.phase === 'playing'; leftButton.disabled = !playing; rightButton.disabled = !playing; fireButton.disabled = !playing || state.game.ammo <= 0; }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length; if (state.logLang === lang && state.logLength === length) return; state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('carnival.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; } journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('carnival.readyTitle'); journeyText.textContent = t('carnival.readyText'); journeyNext.textContent = t('carnival.startShow'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('carnival.wonTitle'); journeyText.textContent = format(t('carnival.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('carnival.playAgain'); }
    else { journeyTitle.textContent = t('carnival.lostTitle'); journeyText.textContent = format(t('carnival.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('carnival.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x, y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 70 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += 140 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function clearInputs() {
    heldDirs.length = 0; fireKeys.clear(); state.firing = false; state.touchFiring = false; state.activeDir = null; Core.setMove(state.game, null);
    [leftButton, rightButton, fireButton].forEach((b) => b.classList.remove('is-active'));
  }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'shoot') { state.muzzleUntil = now + 90; burst(event.x, event.y - 8, '#fef08a', 4, 75); }
      else if (event.type === 'hit') { const color = event.kind === 'duck' ? '#fbbf24' : event.kind === 'rabbit' ? '#f5f5f4' : '#a78bfa'; burst(event.x, event.y, color, 16, 150); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.46); popup(event.x, event.y - 26, `+${event.points}`, '#fde047'); }
      else if (event.type === 'prize') { burst(event.x, event.y, '#fde047', 26, 190, true); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.65); popup(event.x, event.y - 30, format(t('carnival.prizePopup'), { points: event.points, ammo: event.ammo }), '#fef08a', true); state.flashUntil = now + 200; state.flashColor = 'rgba(253, 224, 71, 0.16)'; }
      else if (event.type === 'miss') { burst(event.x, event.y, '#fb7185', 24, 160); popup(event.x, event.y - 44, t('carnival.missPopup'), '#fda4af', true); state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 330; }
      else if (event.type === 'stageClear') { burst(360, 330, '#fde047', 30, 200, true); ring(360, 330, 'rgba(253, 224, 71, ALPHA)', 0.65); popup(360, 300, `+${event.bonus}`, '#fde047', true); }
      else if (event.type === 'stageStart') { clearInputs(); state.popups = state.popups.filter((p) => p.text === t('carnival.missPopup')); state.banner = { title: format(t('carnival.stageBanner'), { stage: state.game.stage }), sub: format(t('carnival.stageBannerSub'), { goal: state.game.goal, ammo: state.game.ammo }), until: now + 1450 }; }
      else if (event.type === 'matchEnd') {
        syncBest(); if (event.won) { burst(360, 330, '#fbbf24', 46, 230, true); state.banner = { title: t('carnival.wonBanner'), sub: format(t('carnival.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 }; }
        else { state.banner = { title: t('carnival.lostBanner'), sub: format(t('carnival.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    if (state.game.phase === 'playing') {
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12) {
        const ev = [];
        if (state.firing || state.touchFiring) { const shot = Core.fire(state.game); if (shot) ev.push(shot); }
        const up = Core.update(state.game, FIXED_STEP); if (up.length) ev.push(...up);
        if (ev.length) handleEvents(ev);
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
    state.muzzleUntil = 0; clearInputs();
    state.banner = { title: format(t('carnival.stageBanner'), { stage: 1 }), sub: format(t('carnival.stageBannerSub'), { goal: state.game.goal, ammo: state.game.ammo }), until: performance.now() + 1450 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doFire() { if (state.game.phase !== 'playing') return; const shot = Core.fire(state.game); if (shot) handleEvents([shot]); canvas.focus({ preventScroll: true }); }
  function bindHold(btn, onDown, onUp) {
    let active = false;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; active = true; btn.classList.add('is-active'); onDown(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (!active) return; if (event) event.preventDefault(); active = false; btn.classList.remove('is-active'); onUp(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('pointerleave', release); btn.addEventListener('lostpointercapture', release);
  }
  bindHold(leftButton, () => { setMoveInput('left'); }, () => { if (state.activeDir === 'left') setMoveInput(null); });
  bindHold(rightButton, () => { setMoveInput('right'); }, () => { if (state.activeDir === 'right') setMoveInput(null); });
  bindHold(fireButton, () => { state.touchFiring = true; state.firing = true; doFire(); }, () => { state.touchFiring = false; state.firing = fireKeys.size > 0; });
  leftButton.addEventListener('click', (event) => { if (event.detail !== 0 || state.game.phase !== 'playing') return; Core.setMove(state.game, 'left'); window.setTimeout(() => { if (state.activeDir === null) Core.setMove(state.game, null); }, 160); });
  rightButton.addEventListener('click', (event) => { if (event.detail !== 0 || state.game.phase !== 'playing') return; Core.setMove(state.game, 'right'); window.setTimeout(() => { if (state.activeDir === null) Core.setMove(state.game, null); }, 160); });
  fireButton.addEventListener('click', (event) => { if (event.detail === 0) doFire(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  function dirFromKey(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'ArrowLeft' || key === 'a') return 'left'; if (key === 'ArrowRight' || key === 'd') return 'right'; return null; }
  function fireKeyName(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === ' ' || key === 'Enter' || key === 'f' || key === 'x') return key; return null; }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return; if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'r') { event.preventDefault(); startGame(); return; } if (state.game.phase !== 'playing') return; if (target && target.closest && target.closest('button, a')) return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); setMoveInput(dir); return; }
    const fk = fireKeyName(raw);
    if (fk) { event.preventDefault(); fireKeys.add(fk); state.firing = true; if (!event.repeat) doFire(); }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key);
    if (dir) { const i = heldDirs.indexOf(dir); if (i >= 0) heldDirs.splice(i, 1); setMoveInput(heldDirs.length ? heldDirs[heldDirs.length - 1] : null); return; }
    const fk = fireKeyName(event.key); if (fk) { fireKeys.delete(fk); state.firing = fireKeys.size > 0 || state.touchFiring; }
  });
  window.addEventListener('blur', () => { clearInputs(); });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); }); window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame); window.CarnivalGame = { getState: () => state.game, getBest: () => state.best };
})();
