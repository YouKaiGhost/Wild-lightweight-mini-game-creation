(function () {
  const Core = window.YarsRevengeCore;
  if (!Core) return;
  const canvas = document.getElementById('yars-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('yars-journey'), journeyTitle = $('yars-journey-title'), journeyText = $('yars-journey-text'), journeyNext = $('yars-journey-next');
  const logEl = $('yars-log'), statusDot = $('yars-status-dot'), statusText = $('yars-status-text');
  const scoreEl = $('yars-score'), stageEl = $('yars-stage'), coreEl = $('yars-core'), livesEl = $('yars-lives'), bestEl = $('yars-best');
  const chargeEl = $('yars-charge'), shieldEl = $('yars-shield'), chargeFill = $('yars-charge-fill'), shieldFill = $('yars-shield-fill'), shieldMeter = $('yars-shield-meter');
  const newButton = $('yars-new'), leftButton = $('yars-left'), rightButton = $('yars-right'), chargeButton = $('yars-charge-btn'), shieldButton = $('yars-shield-btn');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-yars-revenge-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1,
    touchSteer: null, touchCharging: false, touchShielding: false, chargingActive: false, shieldingActive: false
  };
  const heldDirs = [], chargeKeys = new Set(), shieldKeys = new Set();
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function drawBackground(game, now) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H); bg.addColorStop(0, '#08051c'); bg.addColorStop(0.5, '#170b3d'); bg.addColorStop(1, '#09041a'); ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    const neb1 = ctx.createRadialGradient(130, 240, 10, 130, 240, 230); neb1.addColorStop(0, 'rgba(244, 114, 182, 0.16)'); neb1.addColorStop(1, 'rgba(244, 114, 182, 0)'); ctx.fillStyle = neb1; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    const neb2 = ctx.createRadialGradient(610, 430, 10, 610, 430, 240); neb2.addColorStop(0, 'rgba(56, 189, 248, 0.14)'); neb2.addColorStop(1, 'rgba(56, 189, 248, 0)'); ctx.fillStyle = neb2; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    for (let i = 0; i < 48; i += 1) { const x = (i * 127 + 23) % W, y = HEADER_H + 14 + (i * 67) % (H - HEADER_H - 20); const tw = 0.22 + 0.42 * Math.abs(Math.sin(now / 800 + i)); ctx.fillStyle = `rgba(216, 180, 254, ${tw})`; ctx.beginPath(); ctx.arc(x, y, i % 6 === 0 ? 2 : 1.1, 0, Math.PI * 2); ctx.fill(); }
    // energy grid floor bands
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.14)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i += 1) { const y = 250 + i * 62 + Math.sin(now / 900 + i) * 3; ctx.beginPath(); ctx.moveTo(36, y); ctx.lineTo(W - 36, y); ctx.stroke(); }
    for (let i = 0; i < 9; i += 1) { const x = 60 + i * 75; ctx.beginPath(); ctx.moveTo(x, 250); ctx.lineTo(x + (x - 360) * 0.35, H); ctx.stroke(); }
    // side rails
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.24)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(30, HEADER_H); ctx.lineTo(30, H); ctx.moveTo(W - 30, HEADER_H); ctx.lineTo(W - 30, H); ctx.stroke();
    const vig = ctx.createRadialGradient(360, 340, 240, 360, 340, 540); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.5)'); ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawCore(core, now) {
    const pulse = 0.88 + 0.12 * Math.sin(now / 170);
    ctx.save(); ctx.translate(core.x, core.y);
    // outer glow
    const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 82); glow.addColorStop(0, 'rgba(244, 114, 182, 0.3)'); glow.addColorStop(1, 'rgba(244, 114, 182, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 82, 0, Math.PI * 2); ctx.fill();
    // rotating hex shield
    ctx.save(); ctx.rotate(now / 1100); ctx.strokeStyle = 'rgba(196, 181, 253, 0.65)'; ctx.lineWidth = 3; ctx.setLineDash([12, 8]); ctx.beginPath(); for (let i = 0; i < 6; i += 1) { const a = (i / 6) * Math.PI * 2, x = Math.cos(a) * 44, y = Math.sin(a) * 44; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.closePath(); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    // inner ring & core orb
    ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 3; ctx.stroke();
    const orb = ctx.createRadialGradient(-4, -5, 2, 0, 0, 24 * pulse); orb.addColorStop(0, '#fff1f2'); orb.addColorStop(0.35, '#f472b6'); orb.addColorStop(0.8, '#a855f7'); orb.addColorStop(1, 'rgba(88, 28, 135, 0)'); ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(0, 0, 25 * pulse, 0, Math.PI * 2); ctx.fill();
    // eye
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(Math.sin(now / 300) * 3, 0, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(Math.sin(now / 300) * 3, 0, 2, 0, Math.PI * 2); ctx.fill();
    // orbiting nodes
    for (let i = 0; i < 3; i += 1) { const a = now / 520 + (i / 3) * Math.PI * 2; ctx.fillStyle = '#f0abfc'; ctx.beginPath(); ctx.arc(Math.cos(a) * 44, Math.sin(a) * 44, 3.6, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    // hp bar
    const frac = clamp(core.hp / core.maxHp, 0, 1); const bx = core.x - 88, by = core.y - 68;
    ctx.fillStyle = 'rgba(6, 4, 20, 0.82)'; rr(bx, by, 176, 14, 6); ctx.fill(); ctx.strokeStyle = 'rgba(192, 132, 252, 0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
    const hg = ctx.createLinearGradient(bx, 0, bx + 176, 0); hg.addColorStop(0, '#f472b6'); hg.addColorStop(1, '#38bdf8'); if (frac > 0) { ctx.fillStyle = hg; rr(bx + 3, by + 3, Math.max(2, 170 * frac), 8, 3); ctx.fill(); }
    ctx.fillStyle = 'rgba(224, 231, 255, 0.82)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(t('yars.coreLabel'), core.x, by - 3);
  }
  function drawEnemyBullets(game) {
    game.enemyBullets.forEach((b) => { const len = Math.hypot(b.vx, b.vy) || 1, tx = b.x - (b.vx / len) * 12, ty = b.y - (b.vy / len) * 12; ctx.save(); ctx.shadowColor = 'rgba(244, 114, 182, 0.95)'; ctx.shadowBlur = 12; ctx.strokeStyle = 'rgba(244, 114, 182, 0.65)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.arc(b.x, b.y, b.radius + 1.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fdf2f8'; ctx.beginPath(); ctx.arc(b.x - 1, b.y - 1, b.radius * 0.55, 0, Math.PI * 2); ctx.fill(); ctx.restore(); });
  }
  function drawPlayerBullets(game) {
    game.bullets.forEach((b) => { const col = b.tier === 2 ? '#fbbf24' : b.tier === 1 ? '#38bdf8' : '#7dd3fc'; const h = b.tier === 2 ? 26 : b.tier === 1 ? 19 : 13; ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = b.tier === 2 ? 18 : 11; ctx.strokeStyle = col; ctx.lineWidth = b.radius * 1.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x, b.y + h); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.strokeStyle = '#fffbeb'; ctx.lineWidth = Math.max(1.6, b.radius * 0.55); ctx.beginPath(); ctx.moveTo(b.x, b.y + h * 0.8); ctx.lineTo(b.x, b.y); ctx.stroke(); if (b.tier === 2) { ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(b.x, b.y, 3.4, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); });
  }
  function drawPlayer(game, now) {
    const p = game.player, x = p.x, y = Core.PLAYER_Y; const inv = p.invuln > 0 && Math.floor(now / 80) % 2 === 0;
    ctx.save(); ctx.globalAlpha = inv ? 0.45 : 1;
    // charge aura / meter
    if (!p.shieldActive && (p.cannonHeld || p.charge > 0)) {
      const cw = 46, ch = 7, cx = x - cw / 2, cy = y - 48; ctx.fillStyle = 'rgba(6, 4, 22, 0.82)'; rr(cx - 2, cy - 2, cw + 4, ch + 4, 4); ctx.fill(); ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
      const col = p.charge >= 0.95 ? '#fbbf24' : p.charge >= 0.45 ? '#38bdf8' : '#7dd3fc'; ctx.fillStyle = col; rr(cx, cy, Math.max(2, cw * p.charge), ch, 3); ctx.fill();
      for (let i = 1; i < 3; i += 1) { ctx.fillStyle = 'rgba(6, 4, 22, 0.55)'; ctx.fillRect(cx + (cw * i) / 3, cy, 2, ch); }
      if (p.charge >= 0.95) { ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 34 + Math.sin(now / 70) * 2, 0, Math.PI * 2); ctx.stroke(); }
    }
    // engine flame
    const fl = 9 + Math.abs(Math.sin(now / 45)) * 6; ctx.fillStyle = 'rgba(56, 189, 248, 0.85)'; ctx.beginPath(); ctx.moveTo(x - 5, y + 16); ctx.lineTo(x, y + 18 + fl); ctx.lineTo(x + 5, y + 16); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(254, 240, 138, 0.9)'; ctx.beginPath(); ctx.moveTo(x - 2.5, y + 16); ctx.lineTo(x, y + 15 + fl * 0.6); ctx.lineTo(x + 2.5, y + 16); ctx.closePath(); ctx.fill();
    ctx.translate(x, y);
    // wings
    const wing = ctx.createLinearGradient(-32, 0, 32, 0); wing.addColorStop(0, '#0e7490'); wing.addColorStop(0.5, '#22d3ee'); wing.addColorStop(1, '#0e7490'); ctx.fillStyle = wing; ctx.beginPath(); ctx.moveTo(-5, -8); ctx.lineTo(-32, -2); ctx.lineTo(-20, 14); ctx.lineTo(-7, 12); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(5, -8); ctx.lineTo(32, -2); ctx.lineTo(20, 14); ctx.lineTo(7, 12); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#cffafe'; ctx.lineWidth = 2; ctx.stroke();
    // body
    const body = ctx.createLinearGradient(0, -28, 0, 18); body.addColorStop(0, '#c084fc'); body.addColorStop(0.55, '#7c3aed'); body.addColorStop(1, '#312e81'); ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, 0, 13, 23, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#ede9fe'; ctx.lineWidth = 2.2; ctx.stroke();
    // head and eyes
    ctx.fillStyle = '#a855f7'; ctx.beginPath(); ctx.arc(0, -17, 10, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#f5d0fe'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(-4.2, -19, 3.2, 0, Math.PI * 2); ctx.arc(4.2, -19, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(-4, -19, 1.5, 0, Math.PI * 2); ctx.arc(4, -19, 1.5, 0, Math.PI * 2); ctx.fill();
    // antennae
    ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-5, -25); ctx.lineTo(-11, -34); ctx.moveTo(5, -25); ctx.lineTo(11, -34); ctx.stroke(); ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.arc(-11, -34, 2.4, 0, Math.PI * 2); ctx.arc(11, -34, 2.4, 0, Math.PI * 2); ctx.fill();
    // body stripes
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, -7); ctx.lineTo(8, -7); ctx.moveTo(-9, 2); ctx.lineTo(9, 2); ctx.moveTo(-6, 10); ctx.lineTo(6, 10); ctx.stroke();
    if (performance.now() < state.muzzleUntil) { ctx.fillStyle = 'rgba(254, 240, 138, 0.92)'; ctx.beginPath(); ctx.arc(0, -30, 6 + Math.random() * 2.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.arc(0, -30, 2.8, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    // shield bubble
    if (p.shieldActive) {
      const a = 0.6 + 0.25 * Math.sin(now / 55); const sg = ctx.createRadialGradient(x, y, 16, x, y, 42); sg.addColorStop(0, 'rgba(125, 211, 252, 0)'); sg.addColorStop(0.72, `rgba(56, 189, 248, ${a * 0.35})`); sg.addColorStop(1, `rgba(186, 230, 253, ${a})`); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x, y, 42, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)'; ctx.lineWidth = 2.6; ctx.setLineDash([14, 8]); ctx.lineDashOffset = -now / 45; ctx.beginPath(); ctx.arc(x, y, 40, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    } else if (p.overheated) { ctx.strokeStyle = `rgba(251, 113, 133, ${0.35 + 0.25 * Math.sin(now / 70)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.stroke(); }
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; if (p.star) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size; const ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); ctx.restore(); } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); } }); ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 25px' : '900 18px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); }); ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, frac = g.core ? clamp(g.core.hp / g.core.maxHp, 0, 1) : 0;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#261048'); header.addColorStop(1, '#090417'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(192, 132, 252, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f0abfc'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('yars.logo'), 26, 23);
    ctx.fillStyle = 'rgba(245, 208, 254, 0.65)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('yars.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#e0f2fe'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('yars.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('yars.headerCore'), { hp: g.core ? g.core.hp : 0, maxHp: g.core ? g.core.maxHp : 0 }), W - 26, 32); ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('yars.headerLives'), { lives: g.lives }), W - 26, 48);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill(); const hg = ctx.createLinearGradient(26, 0, W - 26, 0); hg.addColorStop(0, '#f472b6'); hg.addColorStop(1, '#38bdf8'); ctx.fillStyle = hg; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * frac), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const remaining = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 520, height = 80, x = (W - width) / 2, y = 250; rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(8, 4, 20, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(192, 132, 252, 0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#f5d0fe'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29); ctx.fillStyle = 'rgba(245, 208, 254, 0.85)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(g, now); if (g.core) drawCore(g.core, now); drawEnemyBullets(g); drawPlayerBullets(g); drawPlayer(g, now); drawEffects(); ctx.restore(); drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('yars.readyStatus'); if (g.phase === 'won') return t('yars.wonStatus'); if (g.phase === 'lost') return t('yars.lostStatus'); return format(t('yars.playingStatus'), { stage: g.stage, hp: g.core ? g.core.hp : 0, maxHp: g.core ? g.core.maxHp : 0 }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, p = g.player; scoreEl.textContent = String(g.score); stageEl.textContent = format(t('yars.stageValue'), { stage: g.stage, max: g.maxStage }); coreEl.textContent = String(g.core ? g.core.hp : 0); livesEl.textContent = String(g.lives);
    const cpct = Math.round(clamp(p.charge, 0, 1) * 100); chargeEl.textContent = `${cpct}%`; chargeFill.style.width = `${cpct}%`; chargeEl.style.color = p.charge >= 0.95 ? '#fde047' : p.charge >= 0.45 ? '#7dd3fc' : '';
    const epct = Math.round(clamp(p.energy, 0, 100)); shieldEl.textContent = p.overheated ? t('yars.shieldLocked') : `${epct}%`; shieldFill.style.width = `${epct}%`; shieldMeter.classList.toggle('is-active', p.shieldActive); shieldMeter.classList.toggle('is-broken', p.overheated); shieldEl.style.color = p.overheated ? '#fda4af' : p.shieldActive ? '#7dd3fc' : '';
    bestEl.textContent = state.best === null ? t('yars.bestNone') : format(t('yars.bestLine'), { best: state.best });
  }
  function renderActions() { const playing = state.game.phase === 'playing'; [leftButton, rightButton, chargeButton, shieldButton].forEach((b) => { b.disabled = !playing; }); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length; if (state.logLang === lang && state.logLength === length) return; state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('yars.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; } journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('yars.readyTitle'); journeyText.textContent = t('yars.readyText'); journeyNext.textContent = t('yars.startBattle'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('yars.wonTitle'); journeyText.textContent = format(t('yars.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('yars.playAgain'); }
    else { journeyTitle.textContent = t('yars.lostTitle'); journeyText.textContent = format(t('yars.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('yars.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x, y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 45 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += 150 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function applySteer() {
    const dir = state.touchSteer || (heldDirs.length ? heldDirs[heldDirs.length - 1] : null);
    Core.setMove(state.game, dir); leftButton.classList.toggle('is-active', dir === 'left'); rightButton.classList.toggle('is-active', dir === 'right');
  }
  function startCharge() { if (state.chargingActive) return; state.chargingActive = true; Core.setCannon(state.game, true); chargeButton.classList.add('is-active'); }
  function stopCharge() { if (!state.chargingActive) return; state.chargingActive = false; chargeButton.classList.remove('is-active'); const shot = Core.setCannon(state.game, false); if (shot) handleEvents([shot]); }
  function startShield() { if (state.shieldingActive) return; state.shieldingActive = true; Core.setShield(state.game, true); shieldButton.classList.add('is-active'); }
  function stopShield() { if (!state.shieldingActive) return; state.shieldingActive = false; Core.setShield(state.game, false); shieldButton.classList.remove('is-active'); }
  function resetInputState() {
    heldDirs.length = 0; chargeKeys.clear(); shieldKeys.clear(); state.touchSteer = null; state.touchCharging = false; state.touchShielding = false; state.chargingActive = false; state.shieldingActive = false;
    [leftButton, rightButton, chargeButton, shieldButton].forEach((b) => b.classList.remove('is-active'));
  }
  function clearInputs() { resetInputState(); Core.setMove(state.game, null); Core.setCannon(state.game, false); Core.setShield(state.game, false); }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'shoot') { state.muzzleUntil = now + 100; burst(event.x, event.y, '#fde047', 5 + event.tier * 3, 80 + event.tier * 30, event.tier === 2); if (event.tier === 2) ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.32); }
      else if (event.type === 'coreHit') { burst(event.x, event.y, '#7dd3fc', 14 + event.damage * 2, 150, true); burst(event.x, event.y, '#fde047', 8, 120); popup(event.x, event.y - 20, `+${event.points}`, '#fde047'); state.shakeUntil = now + 80; }
      else if (event.type === 'coreKill') { burst(event.x, event.y, '#f472b6', 34, 220, true); burst(event.x, event.y, '#38bdf8', 28, 200, true); burst(event.x, event.y, '#fde047', 20, 170); ring(event.x, event.y, 'rgba(192, 132, 252, ALPHA)', 0.85); popup(event.x, event.y - 48, `+${event.points}`, '#fde047', true); state.flashUntil = now + 280; state.flashColor = 'rgba(244, 114, 182, 0.2)'; state.shakeUntil = now + 420; }
      else if (event.type === 'shieldBlock') { burst(event.x, event.y, '#7dd3fc', 10, 110); ring(event.x, event.y, 'rgba(186, 230, 253, ALPHA)', 0.32); popup(event.x, event.y - 20, t('yars.blockPopup'), '#bae6fd'); }
      else if (event.type === 'hit') { clearInputs(); burst(event.x, event.y, '#fb7185', 26, 190); popup(event.x, event.y - 38, t('yars.hitPopup'), '#fda4af', true); state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.25)'; state.shakeUntil = now + 340; }
      else if (event.type === 'stageClear') { burst(360, 330, '#fde047', 34, 220, true); ring(360, 330, 'rgba(253, 224, 71, ALPHA)', 0.7); popup(360, 300, `+${event.bonus}`, '#fde047', true); }
      else if (event.type === 'stageStart') { clearInputs(); state.popups = []; state.banner = { title: format(t('yars.stageBanner'), { stage: state.game.stage }), sub: format(t('yars.stageBannerSub'), { hp: state.game.core ? state.game.core.maxHp : 0, switch: state.game.def.switchInterval }), until: now + 1450 }; }
      else if (event.type === 'matchEnd') {
        syncBest(); if (event.won) { burst(360, 330, '#fbbf24', 46, 250, true); state.banner = { title: t('yars.wonBanner'), sub: format(t('yars.wonBannerSub'), { bonus: event.bonus }), until: now + 1750 }; }
        else { state.banner = { title: t('yars.lostBanner'), sub: format(t('yars.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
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
    state.hudTimer += delta; if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.muzzleUntil = 0;
    resetInputState();
    state.banner = { title: format(t('yars.stageBanner'), { stage: 1 }), sub: format(t('yars.stageBannerSub'), { hp: state.game.core.maxHp, switch: state.game.def.switchInterval }), until: performance.now() + 1450 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function bindHold(btn, onDown, onUp) {
    let active = false;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; active = true; btn.classList.add('is-active'); onDown(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (!active) return; if (event) event.preventDefault(); active = false; btn.classList.remove('is-active'); onUp(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('pointerleave', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0) { onDown(); window.setTimeout(onUp, 160); } });
  }
  bindHold(leftButton, () => { state.touchSteer = 'left'; applySteer(); }, () => { if (state.touchSteer === 'left') state.touchSteer = null; applySteer(); });
  bindHold(rightButton, () => { state.touchSteer = 'right'; applySteer(); }, () => { if (state.touchSteer === 'right') state.touchSteer = null; applySteer(); });
  bindHold(chargeButton, () => { state.touchCharging = true; startCharge(); }, () => { state.touchCharging = false; if (!chargeKeys.size) stopCharge(); });
  bindHold(shieldButton, () => { state.touchShielding = true; startShield(); }, () => { state.touchShielding = false; if (!shieldKeys.size) stopShield(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  function dirFromKey(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'ArrowLeft' || key === 'a') return 'left'; if (key === 'ArrowRight' || key === 'd') return 'right'; return null; }
  function chargeKey(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === ' ' || key === 'Enter' || key === 'f' || key === 'x') return key; return null; }
  function shieldKey(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'Shift' || key === 'z' || key === 'e') return key; return null; }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return; if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'r') { event.preventDefault(); startGame(); return; } if (state.game.phase !== 'playing') return; if (target && target.closest && target.closest('button, a')) return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); applySteer(); return; }
    const ck = chargeKey(raw);
    if (ck) { event.preventDefault(); if (!chargeKeys.has(ck)) { chargeKeys.add(ck); startCharge(); } return; }
    const sk = shieldKey(raw);
    if (sk) { event.preventDefault(); if (!shieldKeys.has(sk)) { shieldKeys.add(sk); startShield(); } }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key);
    if (dir) { const idx = heldDirs.indexOf(dir); if (idx >= 0) heldDirs.splice(idx, 1); applySteer(); return; }
    const ck = chargeKey(event.key);
    if (ck) { chargeKeys.delete(ck); if (!chargeKeys.size && !state.touchCharging) stopCharge(); return; }
    const sk = shieldKey(event.key);
    if (sk) { shieldKeys.delete(sk); if (!shieldKeys.size && !state.touchShielding) stopShield(); }
  });
  window.addEventListener('blur', () => { clearInputs(); });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); }); window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame); window.YarsRevengeGame = { getState: () => state.game, getBest: () => state.best };
})();
