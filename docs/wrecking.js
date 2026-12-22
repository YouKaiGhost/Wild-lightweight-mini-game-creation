(function () {
  const Core = window.WreckingCore;
  if (!Core) return;
  const canvas = document.getElementById('wrecking-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('wrecking-journey'), journeyTitle = $('wrecking-journey-title'), journeyText = $('wrecking-journey-text'), journeyNext = $('wrecking-journey-next');
  const logEl = $('wrecking-log'), statusDot = $('wrecking-status-dot'), statusText = $('wrecking-status-text');
  const scoreEl = $('wrecking-score'), livesEl = $('wrecking-lives'), stageEl = $('wrecking-stage'), bricksEl = $('wrecking-bricks'), enemiesEl = $('wrecking-enemies'), bestEl = $('wrecking-best');
  const newButton = $('wrecking-new'), upButton = $('wrecking-up'), leftButton = $('wrecking-left'), downButton = $('wrecking-down'), rightButton = $('wrecking-right'), swingButton = $('wrecking-swing');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-wrecking-crew-best';
  const ENEMY_COLORS = ['#60a5fa', '#c084fc', '#fb7185', '#fb923c'];
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, swingActiveUntil: 0
  };
  const heldDirs = [], pointerSteer = new Map();
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function activeDir() { if (pointerSteer.size) { let last = null; for (const v of pointerSteer.values()) last = v; return last; } if (heldDirs.length) return heldDirs[heldDirs.length - 1]; if (state.pulseSteer && performance.now() < state.pulseUntil) return state.pulseSteer; return null; }
  function dirFromKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; if (k === 'ArrowUp' || k === 'w') return 'up'; if (k === 'ArrowDown' || k === 's') return 'down'; return null; }
  function isSwingKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === ' ' || k === 'Spacebar' || k === 'x' || k === 'c' || k === 'k'; }

  function drawSiteBack(now, g) {
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, H); sky.addColorStop(0, '#1e3a8a'); sky.addColorStop(0.4, '#0284c7'); sky.addColorStop(0.75, '#7dd3fc'); sky.addColorStop(1, '#fcd34d');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const sx = 610, sy = 140, halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 90); halo.addColorStop(0, 'rgba(254, 240, 138, 0.55)'); halo.addColorStop(1, 'rgba(254, 240, 138, 0)'); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sx, sy, 90, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(sx, sy, 28, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 4; i += 1) { const cx = ((i * 210 + now / 1000 * (8 + i * 3)) % (W + 160)) - 80, cy = HEADER_H + 46 + (i * 43) % 150; ctx.fillStyle = 'rgba(255, 255, 255, 0.2)'; for (const [ox, oy, r] of [[-30, 8, 22], [0, -4, 28], [32, 8, 22], [58, 16, 16]]) { ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2); ctx.fill(); } }
    // skyline + crane
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)'; for (let i = 0; i < 9; i += 1) { const bx = i * 88 - 20, bh = 70 + (i * 37) % 110; ctx.fillRect(bx, 600 - bh, 58, bh); }
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(90, 560); ctx.lineTo(90, 250); ctx.lineTo(250, 250); ctx.moveTo(90, 250); ctx.lineTo(60, 290); ctx.moveTo(170, 250); ctx.lineTo(170, 310); ctx.stroke(); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(90, 250); ctx.lineTo(150, 280); ctx.lineTo(250, 250); ctx.stroke();
    // side building columns
    for (const px of [14, 706]) { ctx.fillStyle = 'rgba(30, 41, 59, 0.35)'; ctx.fillRect(px - 12, HEADER_H, 24, H - HEADER_H); ctx.fillStyle = 'rgba(148, 163, 184, 0.25)'; for (let y = HEADER_H + 20; y < H; y += 44) ctx.fillRect(px - 12, y, 24, 3); }
    // drifting dust
    for (let i = 0; i < 22; i += 1) { const dx = ((i * 157 + now / 130 * (0.3 + (i % 4) * 0.2)) % W), dy = HEADER_H + ((i * 89 + now / 170 * (0.4 + (i % 3) * 0.2)) % 300); ctx.fillStyle = `rgba(254, 240, 138, ${(0.12 + 0.2 * Math.abs(Math.sin(now / 700 + i))).toFixed(2)})`; ctx.beginPath(); ctx.arc(dx, dy, 1.2 + (i % 2), 0, Math.PI * 2); ctx.fill(); }
  }

  function drawFloors(g) {
    for (const fy of Core.FLOORS) {
      const ground = fy === 600, h = ground ? 26 : 18;
      ctx.fillStyle = 'rgba(8, 18, 40, 0.28)'; ctx.fillRect(0, fy + h, W, 6);
      const fg = ctx.createLinearGradient(0, fy, 0, fy + h); fg.addColorStop(0, '#fbbf24'); fg.addColorStop(0.25, '#b45309'); fg.addColorStop(1, '#5b2d10');
      ctx.fillStyle = fg; ctx.fillRect(0, fy, W, h);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.65)'; ctx.fillRect(0, fy, W, 3);
      ctx.strokeStyle = 'rgba(60, 30, 8, 0.45)'; ctx.lineWidth = 1.5; for (let x = 20; x < W; x += 46) { ctx.beginPath(); ctx.moveTo(x, fy + 4); ctx.lineTo(x + 10, fy + h - 2); ctx.stroke(); }
      // hazard stripe under edges
      for (let x = 0; x < W; x += 28) { ctx.fillStyle = (x / 28) % 2 === 0 ? 'rgba(15, 23, 42, 0.35)' : 'rgba(250, 204, 21, 0.45)'; ctx.fillRect(x, fy + h - 2, 28, 4); }
    }
    // ladders
    for (const l of g.ladders) {
      ctx.save(); ctx.fillStyle = '#92400e'; ctx.fillRect(l.x - 15, l.yTop, 5, l.yBottom - l.yTop); ctx.fillRect(l.x + 10, l.yTop, 5, l.yBottom - l.yTop);
      ctx.fillStyle = '#fcd34d'; ctx.fillRect(l.x - 14, l.yTop, 2, l.yBottom - l.yTop); ctx.fillRect(l.x + 11, l.yTop, 2, l.yBottom - l.yTop);
      ctx.strokeStyle = '#d97706'; ctx.lineWidth = 4; ctx.lineCap = 'round'; for (let y = l.yTop + 10; y < l.yBottom; y += 16) { ctx.beginPath(); ctx.moveTo(l.x - 11, y); ctx.lineTo(l.x + 11, y); ctx.stroke(); }
      ctx.restore();
    }
  }

  function drawBricks(g, now) {
    for (const b of g.bricks) {
      if (b.broken) continue;
      const x = b.x - 18, y = b.y - 18;
      ctx.save(); ctx.shadowColor = 'rgba(15, 23, 42, 0.35)'; ctx.shadowBlur = 6;
      const bg = ctx.createLinearGradient(x, y, x, y + 36); bg.addColorStop(0, '#f87171'); bg.addColorStop(1, '#991b1b'); ctx.fillStyle = bg; rr(x, y, 36, 36, 5); ctx.fill(); ctx.restore();
      ctx.strokeStyle = 'rgba(254, 226, 226, 0.75)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x + 2, y + 12); ctx.lineTo(x + 34, y + 12); ctx.moveTo(x + 2, y + 24); ctx.lineTo(x + 34, y + 24); ctx.moveTo(x + 18, y + 2); ctx.lineTo(x + 18, y + 12); ctx.moveTo(x + 10, y + 12); ctx.lineTo(x + 10, y + 24); ctx.moveTo(x + 27, y + 12); ctx.lineTo(x + 27, y + 24); ctx.moveTo(x + 18, y + 24); ctx.lineTo(x + 18, y + 34); ctx.stroke();
      ctx.strokeStyle = 'rgba(60, 10, 10, 0.5)'; ctx.lineWidth = 1.4; rr(x, y, 36, 36, 5); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)'; rr(x + 4, y + 3, 15, 3, 1.5); ctx.fill();
    }
  }

  function drawEnemies(g, now) {
    for (const e of g.enemies) {
      if (!e.alive) continue; const col = ENEMY_COLORS[(e.id - 1) % ENEMY_COLORS.length], bob = Math.sin(now / 120 + e.id) * 2, dir = e.dir >= 0 ? 1 : -1;
      ctx.save(); ctx.translate(e.x, e.y + bob);
      ctx.fillStyle = 'rgba(8, 18, 40, 0.3)'; ctx.beginPath(); ctx.ellipse(0, 2 - bob, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
      const bg = ctx.createRadialGradient(-5, -20, 2, 0, -16, 19); bg.addColorStop(0, '#fff'); bg.addColorStop(0.35, col); bg.addColorStop(1, '#1e3a8a'); ctx.fillStyle = bg; ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -16, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // hard hat
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -27, 15, Math.PI, 0); ctx.lineTo(15, -23); ctx.lineTo(-15, -23); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = '#fde68a'; ctx.fillRect(-3, -42, 6, 8);
      // feet
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(-7, -2, 6, 4, 0, 0, Math.PI * 2); ctx.ellipse(7, -2, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.scale(dir, 1); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-5, -18, 4.2, 0, Math.PI * 2); ctx.arc(5, -18, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(-4, -18, 2, 0, Math.PI * 2); ctx.arc(6, -18, 2, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, -10, 3.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); ctx.restore(); ctx.restore();
    }
  }

  function drawPlayer(g, now) {
    const p = g.player;
    if (g.phase === 'playing' && p.invuln > 0 && Math.floor(now / 65) % 2 === 0) return;
    const facing = p.facing >= 0 ? 1 : -1, climbing = p.climbing, moving = Math.abs(p.vx) > 20 || (climbing && g.inputDir), bob = climbing ? 0 : Math.abs(Math.sin(now / 95)) * (moving ? 2.5 : 0.8), swinging = p.swing > 0;
    ctx.save(); ctx.translate(p.x, p.y);
    if (!climbing) { ctx.fillStyle = 'rgba(8, 18, 40, 0.3)'; ctx.beginPath(); ctx.ellipse(0, 2, 16, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.translate(0, -bob); ctx.scale(facing, 1);
    const step = moving && !climbing ? Math.sin(now / 70) * 4 : 0;
    if (climbing) { ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-4, -17); ctx.lineTo(-6, -3 + Math.sin(now / 100) * 4); ctx.moveTo(4, -17); ctx.lineTo(6, -3 - Math.sin(now / 100) * 4); ctx.stroke(); }
    else { ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-4, -17); ctx.lineTo(-5 + step, -3); ctx.moveTo(4, -17); ctx.lineTo(5 - step, -3); ctx.stroke(); }
    ctx.fillStyle = '#5b2d10'; rr(-10 + step, -5, 10, 5, 2); ctx.fill(); rr(0 - step, -5, 10, 5, 2); ctx.fill();
    // overalls + shirt
    const og = ctx.createLinearGradient(0, -35, 0, -14); og.addColorStop(0, '#3b82f6'); og.addColorStop(1, '#1e40af'); ctx.fillStyle = og; ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 1.8; rr(-10, -35, 20, 22, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-8, -24, 16, 3); ctx.fillStyle = '#fde68a'; rr(-2.5, -24.5, 5, 4, 1.5); ctx.fill();
    // head + hard hat
    ctx.fillStyle = '#f5cfa0'; ctx.strokeStyle = '#7c4a1e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -43, 8.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(4, -44, 1.7, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#7c4a1e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(3, -39, 3, 0.1 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(0, -50, 10, Math.PI, 0); ctx.lineTo(10, -47); ctx.lineTo(-10, -47); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = '#fde68a'; rr(-2.5, -60, 5, 6, 2); ctx.fill();
    // hammer arm
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(6, -30); ctx.lineTo(12, -24); ctx.stroke();
    ctx.save(); ctx.translate(12, -24); ctx.rotate(swinging ? (-0.5 + (1 - p.swing / Core.SWING_TIME) * 2.4) : -0.7);
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(18, 0); ctx.stroke();
    ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.8; rr(14, -9, 13, 18, 3); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.restore();
    if (p.invuln > 0 && g.phase === 'playing') { ctx.save(); ctx.strokeStyle = 'rgba(254, 240, 138, 0.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(p.x, p.y - 22, 24, now / 300, now / 300 + Math.PI * 1.7); ctx.stroke(); ctx.restore(); }
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color;
      if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fef08a'; ctx.font = `${p.big ? '900 25px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(20, 10, 4, 0.86)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#7c2d12'); header.addColorStop(1, '#3b1306');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.65)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('wrecking.logo'), 26, 23);
    ctx.fillStyle = 'rgba(254, 215, 170, 0.72)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('wrecking.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('wrecking.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 15);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('wrecking.headerLives'), { lives: g.lives }), W - 26, 31);
    ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('wrecking.headerBricks'), { bricks: g.bricksLeft }), W - 26, 47);
    const bw = W - 250, seg = (bw - 8) / g.maxStage;
    for (let i = 0; i < g.maxStage; i += 1) { ctx.fillStyle = i < g.stage - 1 ? '#4ade80' : i === g.stage - 1 ? '#fde047' : 'rgba(254, 215, 170, 0.18)'; rr(26 + i * (seg + 4), HEADER_H - 10, seg, 5, 2.5); ctx.fill(); }
  }
  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 510, height = 78, x = (W - width) / 2, y = 246;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(24, 12, 6, 0.93)'; ctx.fill(); ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(254, 215, 170, 0.92)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawSiteBack(now, g); drawFloors(g); drawBricks(g, now); drawEnemies(g, now); drawPlayer(g, now); drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game, eLeft = g.enemies.filter(e => e.alive).length;
    if (g.phase === 'ready') return t('wrecking.readyStatus');
    if (g.phase === 'won') return t('wrecking.wonStatus');
    if (g.phase === 'lost') return t('wrecking.lostStatus');
    return format(t('wrecking.playingStatus'), { stage: g.stage, max: g.maxStage, bricks: g.bricksLeft, enemies: eLeft });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); stageEl.textContent = `${g.stage} / ${g.maxStage}`; bricksEl.textContent = String(g.bricksLeft); enemiesEl.textContent = String(g.enemies.filter(e => e.alive).length);
    bestEl.textContent = state.best === null ? t('wrecking.bestNone') : format(t('wrecking.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir(), now = performance.now();
    [upButton, leftButton, downButton, rightButton, swingButton].forEach((b) => { b.disabled = !playing; });
    upButton.classList.toggle('is-active', steer === 'up'); downButton.classList.toggle('is-active', steer === 'down'); leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right'); swingButton.classList.toggle('is-active', now < state.swingActiveUntil);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('wrecking.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') {
      journeyTitle.textContent = t('wrecking.readyTitle'); journeyText.textContent = t('wrecking.readyText'); journeyNext.textContent = t('wrecking.startRun');
      journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return;
    }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('wrecking.readyTitle'); journeyText.textContent = t('wrecking.readyText'); journeyNext.textContent = t('wrecking.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('wrecking.wonTitle'); journeyText.textContent = format(t('wrecking.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('wrecking.playAgain'); }
    else { journeyTitle.textContent = t('wrecking.lostTitle'); journeyText.textContent = format(t('wrecking.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('wrecking.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0.3 + Math.random() * 0.4, maxLife: 0.7, color, size: 1.7 + Math.random() * 2.5, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 84, W - 84), y: clamp(y, HEADER_H + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 150 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'hammer') { burst(event.x, event.y, 'rgba(254, 240, 138, 0.8)', 5, 70); ring(event.x, event.y, 'rgba(254, 240, 138, ALPHA)', 0.2); }
      else if (event.type === 'breakBrick') { burst(event.x, event.y, '#f87171', 20, 190, true); burst(event.x, event.y, '#fbbf24', 14, 160); ring(event.x, event.y, 'rgba(248, 113, 113, ALPHA)', 0.45); popup(event.x, event.y - 24, `+${event.points}`, '#fef08a', false, 0.85); state.shakeUntil = now + 110; }
      else if (event.type === 'killEnemy') { burst(event.x, event.y, '#c4b5fd', 22, 200, true); burst(event.x, event.y, '#fde047', 12, 160); ring(event.x, event.y, 'rgba(196, 181, 253, ALPHA)', 0.5); popup(event.x, event.y - 30, `+${event.points}`, '#e9d5ff', false, 0.95); state.shakeUntil = now + 130; }
      else if (event.type === 'stageClear') { burst(W / 2, 320, '#fde047', 26, 220, true); if (event.nextStage) popup(W / 2, 220, format(t('wrecking.stageClearPopup'), { stage: event.stage, bonus: event.bonus }), '#fef08a', true, 1.2); }
      else if (event.type === 'stageStart') { state.banner = { title: format(t('wrecking.stageBanner'), { stage: event.stage }), sub: t('wrecking.stageBannerSub'), until: now + 1300 }; state.logLang = null; state.logLength = -1; renderLog(); }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 24, 200); burst(event.x, event.y, '#fde68a', 12, 140); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55); popup(event.x, event.y - 28, t('wrecking.hitPopup'), '#fda4af', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300;
      }
      else if (event.type === 'respawn') { ring(event.x, event.y - 20, 'rgba(253, 224, 71, ALPHA)', 0.55); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 320, '#fde047', 46, 250, true); burst(W / 2, 320, '#fb923c', 24, 200); state.banner = { title: t('wrecking.wonBanner'), sub: format(t('wrecking.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 }; }
        else { state.banner = { title: t('wrecking.lostBanner'), sub: format(t('wrecking.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; pointerSteer.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; if (state.game) Core.setMove(state.game, null); }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function pressSwing() { if (state.game.phase !== 'playing') return; state.swingActiveUntil = performance.now() + 180; const ev = Core.swing(state.game); if (ev.length) handleEvents(ev); updateButtonStates(); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); if (state.lastSteer !== dir) { Core.setMove(g, dir || null); state.lastSteer = dir; updateButtonStates(); }
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev); state.accumulator -= FIXED_STEP; steps += 1; }
      if (steps >= 12 || state.game.phase !== 'playing') state.accumulator = 0;
      updateButtonStates();
    } else state.accumulator = 0;
    state.hudTimer += delta;
    if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInputState(); state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.swingActiveUntil = 0;
    state.banner = { title: t('wrecking.bannerTitle'), sub: t('wrecking.bannerSub'), until: performance.now() + 1250 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return; }
    if (isSwingKey(raw)) { if (target && target.closest && target.closest('button, a') && key === ' ') return; event.preventDefault(); if (!event.repeat) pressSwing(); }
  });
  document.addEventListener('keyup', (event) => { const dir = dirFromKey(event.key); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); syncMove(); } });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindMove(btn, dir) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerSteer.set(event.pointerId, dir); syncMove(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) syncMove(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseSteer = dir; state.pulseUntil = performance.now() + 190; syncMove(); updateButtonStates(); } });
  }
  bindMove(upButton, 'up'); bindMove(leftButton, 'left'); bindMove(downButton, 'down'); bindMove(rightButton, 'right');
  swingButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase !== 'playing') return; pressSwing(); canvas.focus({ preventScroll: true }); });
  swingButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressSwing(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.WreckingGame = { getState: () => state.game, getBest: () => state.best };
})();
