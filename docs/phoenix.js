(function () {
  const Core = window.PhoenixCore;
  if (!Core) return;
  const canvas = document.getElementById('phoenix-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('phoenix-journey'), journeyTitle = $('phoenix-journey-title'), journeyText = $('phoenix-journey-text'), journeyNext = $('phoenix-journey-next');
  const logEl = $('phoenix-log'), statusDot = $('phoenix-status-dot'), statusText = $('phoenix-status-text');
  const scoreEl = $('phoenix-score'), stageEl = $('phoenix-stage'), waveEl = $('phoenix-wave'), livesEl = $('phoenix-lives'), shieldEl = $('phoenix-shield'), bestEl = $('phoenix-best');
  const newButton = $('phoenix-new'), leftButton = $('phoenix-left'), rightButton = $('phoenix-right'), fireButton = $('phoenix-fire'), shieldButton = $('phoenix-shield-btn');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-phoenix-best';
  const BIRD_COLORS = [
    { main: '#fb923c', light: '#fde047', dark: '#9a3412' },
    { main: '#f472b6', light: '#fbcfe8', dark: '#831843' },
    { main: '#a78bfa', light: '#ddd6fe', dark: '#4c1d95' }
  ];
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1,
    firing: false, touchFiring: false, touchSteer: null, muzzleUntil: 0
  };
  const heldDirs = [], fireKeys = new Set();
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function drawBackground(game, now) {
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, H); sky.addColorStop(0, '#070b24'); sky.addColorStop(0.45, '#191044'); sky.addColorStop(0.8, '#3b1550'); sky.addColorStop(1, '#160b24'); ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // nebula glows
    const neb = ctx.createRadialGradient(150, 230, 10, 150, 230, 240); neb.addColorStop(0, 'rgba(244, 114, 182, 0.14)'); neb.addColorStop(1, 'rgba(244, 114, 182, 0)'); ctx.fillStyle = neb; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    const neb2 = ctx.createRadialGradient(590, 360, 10, 590, 360, 260); neb2.addColorStop(0, 'rgba(56, 189, 248, 0.12)'); neb2.addColorStop(1, 'rgba(56, 189, 248, 0)'); ctx.fillStyle = neb2; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    for (let i = 0; i < 54; i += 1) { const x = (i * 113 + 17) % W, y = HEADER_H + 14 + (i * 71) % (H - HEADER_H - 20); const tw = 0.25 + 0.45 * Math.abs(Math.sin(now / 700 + i * 0.7)); ctx.fillStyle = `rgba(224, 242, 254, ${tw})`; ctx.beginPath(); ctx.arc(x, y, i % 7 === 0 ? 2.2 : 1.2, 0, Math.PI * 2); ctx.fill(); }
    // moon / planet
    ctx.fillStyle = 'rgba(253, 230, 138, 0.16)'; ctx.beginPath(); ctx.arc(604, 118, 46, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(604, 118, 28, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(180, 120, 60, 0.4)'; ctx.beginPath(); ctx.arc(594, 112, 6, 0, Math.PI * 2); ctx.arc(612, 128, 8, 0, Math.PI * 2); ctx.arc(608, 106, 4, 0, Math.PI * 2); ctx.fill();
    // distant horizon silhouette
    ctx.fillStyle = 'rgba(8, 7, 24, 0.72)'; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 40) { ctx.lineTo(x, H - 40 - Math.sin(x * 0.013) * 22 - Math.sin(x * 0.031 + 1.2) * 9); } ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    const vig = ctx.createRadialGradient(360, 340, 250, 360, 340, 540); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.5)'); ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawBird(b, now) {
    const col = BIRD_COLORS[b.variant % BIRD_COLORS.length]; const flap = Math.sin(now / 85 + b.id * 1.3) * 9;
    ctx.save(); ctx.translate(b.x, b.y);
    ctx.shadowColor = col.main; ctx.shadowBlur = 14;
    // wings
    ctx.fillStyle = col.main; ctx.beginPath(); ctx.moveTo(-6, -2); ctx.quadraticCurveTo(-28, -14 - flap, -38, 2 - flap * 0.5); ctx.quadraticCurveTo(-24, 8, -8, 9); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(6, -2); ctx.quadraticCurveTo(28, -14 - flap, 38, 2 - flap * 0.5); ctx.quadraticCurveTo(24, 8, 8, 9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = col.light; ctx.lineWidth = 2; ctx.stroke();
    // body + head
    ctx.fillStyle = col.main; ctx.beginPath(); ctx.ellipse(0, 2, 11, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = col.light; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = col.dark; ctx.beginPath(); ctx.moveTo(-8, 13); ctx.lineTo(-13, 27 + flap * 0.3); ctx.lineTo(-2, 16); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(8, 13); ctx.lineTo(13, 27 + flap * 0.3); ctx.lineTo(2, 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = col.light; ctx.beginPath(); ctx.arc(-4, -1, 2.6, 0, Math.PI * 2); ctx.arc(4, -1, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(-3.5, 0, 1.3, 0, Math.PI * 2); ctx.arc(4.5, 0, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.moveTo(-3, -11); ctx.lineTo(0, -20); ctx.lineTo(3, -11); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawBoss(b, now) {
    ctx.save(); ctx.translate(b.x, b.y);
    const pulse = 0.85 + 0.15 * Math.sin(now / 160);
    // glow
    const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 120); glow.addColorStop(0, 'rgba(168, 85, 247, 0.26)'); glow.addColorStop(1, 'rgba(168, 85, 247, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 120, 0, Math.PI * 2); ctx.fill();
    // side pods
    ctx.fillStyle = '#312e81'; rr(-98, -12, 36, 30, 10); ctx.fill(); rr(62, -12, 36, 30, 10); ctx.fill(); ctx.strokeStyle = '#818cf8'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.arc(-80, 4, 6 * pulse, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(80, 4, 6 * pulse, 0, Math.PI * 2); ctx.fill();
    // hull
    const hull = ctx.createLinearGradient(0, -46, 0, 46); hull.addColorStop(0, '#4c1d95'); hull.addColorStop(0.45, '#6d28d9'); hull.addColorStop(1, '#1e1b4b'); ctx.fillStyle = hull; ctx.beginPath(); ctx.moveTo(-66, 6); ctx.quadraticCurveTo(-56, -42, 0, -50); ctx.quadraticCurveTo(56, -42, 66, 6); ctx.quadraticCurveTo(40, 36, 0, 34); ctx.quadraticCurveTo(-40, 36, -66, 6); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = 3; ctx.stroke();
    // armor panels
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-42, -18); ctx.lineTo(-18, -30); ctx.moveTo(42, -18); ctx.lineTo(18, -30); ctx.moveTo(-46, 12); ctx.lineTo(-20, 22); ctx.moveTo(46, 12); ctx.lineTo(20, 22); ctx.stroke();
    // core
    const core = ctx.createRadialGradient(0, -4, 2, 0, -4, 22 * pulse); core.addColorStop(0, '#fff7ed'); core.addColorStop(0.4, '#fde047'); core.addColorStop(0.8, '#fb7185'); core.addColorStop(1, 'rgba(251, 113, 133, 0)'); ctx.fillStyle = core; ctx.beginPath(); ctx.arc(0, -4, 24 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fda4af'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, -4, 14, 0, Math.PI * 2); ctx.stroke();
    // gun ports
    ctx.fillStyle = '#f0abfc'; ctx.beginPath(); ctx.arc(-24, 24, 5, 0, Math.PI * 2); ctx.arc(24, 24, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // hp bar above boss
    const frac = clamp(b.hp / b.maxHp, 0, 1); const bx = b.x - 95, by = b.y - 82;
    ctx.fillStyle = 'rgba(8, 10, 30, 0.82)'; rr(bx, by, 190, 15, 6); ctx.fill(); ctx.strokeStyle = 'rgba(196, 181, 253, 0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
    const hg = ctx.createLinearGradient(bx, 0, bx + 190, 0); hg.addColorStop(0, '#fb7185'); hg.addColorStop(1, '#fde047'); const fill = Math.max(0, 184 * frac); if (fill > 0) { ctx.fillStyle = hg; rr(bx + 3, by + 3, fill, 9, 3); ctx.fill(); }
    ctx.fillStyle = 'rgba(224, 231, 255, 0.86)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(t('phoenix.bossHpLabel'), b.x, by - 3);
  }
  function drawPlayer(game, now) {
    const p = game.player, x = p.x, y = Core.PLAYER_Y;
    const inv = p.invuln > 0 && Math.floor(now / 80) % 2 === 0;
    ctx.save(); ctx.globalAlpha = inv ? 0.45 : 1;
    // shield bubble
    if (p.shieldTimer > 0) {
      const a = 0.55 + 0.25 * Math.sin(now / 60); const sg = ctx.createRadialGradient(x, y, 12, x, y, 42); sg.addColorStop(0, 'rgba(125, 211, 252, 0)'); sg.addColorStop(0.72, `rgba(56, 189, 248, ${a * 0.35})`); sg.addColorStop(1, `rgba(186, 230, 253, ${a})`); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x, y, 42, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 41, 0, Math.PI * 2); ctx.stroke();
    } else if (p.shieldCd > 0) {
      const frac = 1 - p.shieldCd / Core.SHIELD_COOLDOWN; ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(frac, 0, 1)); ctx.stroke();
    }
    ctx.translate(x, y);
    // engine flame
    const fl = 10 + Math.abs(Math.sin(now / 45)) * 7; ctx.fillStyle = 'rgba(56, 189, 248, 0.85)'; ctx.beginPath(); ctx.moveTo(-6, 22); ctx.lineTo(0, 24 + fl); ctx.lineTo(6, 22); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(254, 240, 138, 0.9)'; ctx.beginPath(); ctx.moveTo(-3, 22); ctx.lineTo(0, 20 + fl * 0.6); ctx.lineTo(3, 22); ctx.closePath(); ctx.fill();
    // wings
    const wing = ctx.createLinearGradient(-30, 0, 30, 0); wing.addColorStop(0, '#0284c7'); wing.addColorStop(0.5, '#7dd3fc'); wing.addColorStop(1, '#0369a1'); ctx.fillStyle = wing; ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(12, -4); ctx.lineTo(31, 12); ctx.lineTo(11, 16); ctx.lineTo(6, 24); ctx.lineTo(-6, 24); ctx.lineTo(-11, 16); ctx.lineTo(-31, 12); ctx.lineTo(-12, -4); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.2; ctx.stroke();
    // body
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(0, -27); ctx.lineTo(8, -4); ctx.lineTo(5, 18); ctx.lineTo(-5, 18); ctx.lineTo(-8, -4); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.8; ctx.stroke();
    // cockpit
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(0, -7, 5, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#bae6fd'; ctx.beginPath(); ctx.ellipse(-1, -9, 2.2, 3, 0, 0, Math.PI * 2); ctx.fill();
    // wing tips
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(-27, 10, 3.2, 0, Math.PI * 2); ctx.arc(27, 10, 3.2, 0, Math.PI * 2); ctx.fill();
    if (performance.now() < state.muzzleUntil) { ctx.fillStyle = 'rgba(254, 240, 138, 0.9)'; ctx.beginPath(); ctx.arc(0, -32, 6 + Math.random() * 2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.arc(0, -32, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; if (p.star) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size; const ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); ctx.restore(); } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); } }); ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 25px' : '900 18px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); }); ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, pct = g.waves.length ? Math.min(1, (g.waveIndex + 1) / g.waves.length) : 0;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#24103f'); header.addColorStop(1, '#0a0618'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fdba74'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('phoenix.logo'), 26, 23);
    ctx.fillStyle = 'rgba(253, 186, 116, 0.65)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('phoenix.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#e0f2fe'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('phoenix.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('phoenix.headerWave'), { wave: g.waveIndex + 1, total: g.waves.length }), W - 26, 32); ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('phoenix.headerLives'), { lives: g.lives }), W - 26, 48);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.16)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill(); ctx.fillStyle = '#fb923c'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * pct), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const remaining = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 510, height = 80, x = (W - width) / 2, y = 238; rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(9, 6, 22, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(251, 146, 60, 0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#ffedd5'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29); ctx.fillStyle = 'rgba(253, 186, 116, 0.86)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(g, now);
    if (g.boss) drawBoss(g.boss, now);
    g.birds.forEach((b) => drawBird(b, now));
    // enemy bullets
    g.enemyBullets.forEach((b) => { ctx.save(); ctx.shadowColor = 'rgba(251, 113, 133, 0.95)'; ctx.shadowBlur = 14; ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff1f2'; ctx.beginPath(); ctx.arc(b.x - 1, b.y - 1, 3, 0, Math.PI * 2); ctx.fill(); ctx.restore(); });
    // player bullets
    g.bullets.forEach((b) => { ctx.save(); ctx.shadowColor = 'rgba(253, 224, 71, 0.95)'; ctx.shadowBlur = 12; ctx.strokeStyle = '#fde047'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x, b.y + 14); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.strokeStyle = '#fff7ed'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b.x, b.y + 12); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore(); });
    drawPlayer(g, now); drawEffects(); ctx.restore(); drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('phoenix.readyStatus'); if (g.phase === 'won') return t('phoenix.wonStatus'); if (g.phase === 'lost') return t('phoenix.lostStatus'); return format(t('phoenix.playingStatus'), { stage: g.stage, wave: g.waveIndex + 1, total: g.waves.length }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, p = g.player; scoreEl.textContent = String(g.score); stageEl.textContent = format(t('phoenix.stageValue'), { stage: g.stage, max: g.maxStage }); waveEl.textContent = format(t('phoenix.waveValue'), { wave: g.waveIndex + 1, total: g.waves.length }); livesEl.textContent = String(g.lives);
    if (p.shieldTimer > 0) shieldEl.textContent = format(t('phoenix.shieldActive'), { time: p.shieldTimer.toFixed(1) }); else if (p.shieldCd > 0) shieldEl.textContent = format(t('phoenix.shieldCooling'), { time: p.shieldCd.toFixed(1) }); else shieldEl.textContent = t('phoenix.shieldReady');
    shieldEl.classList.toggle('phoenix-shield-active', p.shieldTimer > 0); shieldEl.classList.toggle('phoenix-shield-cooling', p.shieldTimer <= 0 && p.shieldCd > 0);
    bestEl.textContent = state.best === null ? t('phoenix.bestNone') : format(t('phoenix.bestLine'), { best: state.best });
  }
  function renderActions() { const playing = state.game.phase === 'playing'; leftButton.disabled = !playing; rightButton.disabled = !playing; fireButton.disabled = !playing; shieldButton.disabled = !playing || state.game.player.shieldCd > 0; }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length; if (state.logLang === lang && state.logLength === length) return; state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('phoenix.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; } journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('phoenix.readyTitle'); journeyText.textContent = t('phoenix.readyText'); journeyNext.textContent = t('phoenix.startFight'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('phoenix.wonTitle'); journeyText.textContent = format(t('phoenix.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('phoenix.playAgain'); }
    else { journeyTitle.textContent = t('phoenix.lostTitle'); journeyText.textContent = format(t('phoenix.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('phoenix.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x, y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 45 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += 150 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function applySteer() {
    const dir = state.touchSteer || (heldDirs.length ? heldDirs[heldDirs.length - 1] : null);
    Core.setMove(state.game, dir);
    leftButton.classList.toggle('is-active', dir === 'left'); rightButton.classList.toggle('is-active', dir === 'right');
  }
  function clearInputs() { heldDirs.length = 0; fireKeys.clear(); state.firing = false; state.touchFiring = false; state.touchSteer = null; Core.setMove(state.game, null); [leftButton, rightButton, fireButton].forEach((b) => b.classList.remove('is-active')); }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'shoot') { state.muzzleUntil = now + 80; }
      else if (event.type === 'shield') { ring(event.x, event.y, 'rgba(125, 211, 252, ALPHA)', 0.55); burst(event.x, event.y, '#7dd3fc', 16, 130); popup(event.x, event.y - 52, t('phoenix.shieldPopup'), '#bae6fd'); state.flashUntil = now + 130; state.flashColor = 'rgba(56, 189, 248, 0.12)'; }
      else if (event.type === 'shieldBlock') { burst(event.x, event.y, '#7dd3fc', 10, 110); ring(event.x, event.y, 'rgba(186, 230, 253, ALPHA)', 0.32); popup(event.x, event.y - 20, t('phoenix.blockPopup'), '#bae6fd'); }
      else if (event.type === 'kill') { burst(event.x, event.y, '#fdba74', 18, 160, true); burst(event.x, event.y, '#fde047', 8, 120, true); ring(event.x, event.y, 'rgba(251, 146, 60, ALPHA)', 0.46); popup(event.x, event.y - 24, `+${event.points}`, '#fde047'); }
      else if (event.type === 'bossHit') { burst(event.x, event.y, '#fde047', 12, 130, true); burst(event.x, event.y, '#fb7185', 6, 100); popup(event.x + 10, event.y - 18, `+${event.points}`, '#fef08a'); state.shakeUntil = now + 60; }
      else if (event.type === 'bossKill') { burst(event.x, event.y, '#fde047', 36, 230, true); burst(event.x, event.y, '#fb7185', 24, 190); burst(event.x, event.y, '#a855f7', 18, 160, true); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.85); popup(event.x, event.y - 56, `+${event.points}`, '#fde047', true); state.flashUntil = now + 280; state.flashColor = 'rgba(253, 224, 71, 0.22)'; state.shakeUntil = now + 420; }
      else if (event.type === 'hit') { clearInputs(); burst(event.x, event.y, '#fb7185', 26, 190); popup(event.x, event.y - 38, t('phoenix.hitPopup'), '#fda4af', true); state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.25)'; state.shakeUntil = now + 340; }
      else if (event.type === 'waveStart') { const boss = event.kind === 'boss'; state.popups = []; state.banner = { title: boss ? t('phoenix.bossBanner') : format(t('phoenix.waveBanner'), { wave: event.index + 1 }), sub: boss ? t('phoenix.bossBannerSub') : t('phoenix.waveBannerSub'), until: now + 1100 }; }
      else if (event.type === 'stageClear') { burst(360, 330, '#fde047', 34, 220, true); ring(360, 330, 'rgba(253, 224, 71, ALPHA)', 0.7); popup(360, 300, `+${event.bonus}`, '#fde047', true); }
      else if (event.type === 'stageStart') { clearInputs(); state.popups = []; state.banner = { title: format(t('phoenix.stageBanner'), { stage: state.game.stage }), sub: format(t('phoenix.stageBannerSub'), { waves: state.game.waves.length }), until: now + 1450 }; }
      else if (event.type === 'matchEnd') {
        syncBest(); if (event.won) { burst(360, 330, '#fbbf24', 46, 250, true); state.banner = { title: t('phoenix.wonBanner'), sub: format(t('phoenix.wonBannerSub'), { bonus: event.bonus }), until: now + 1750 }; }
        else { state.banner = { title: t('phoenix.lostBanner'), sub: format(t('phoenix.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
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
  function startGame() {
    state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.muzzleUntil = 0;
    clearInputs();
    state.banner = { title: format(t('phoenix.stageBanner'), { stage: 1 }), sub: format(t('phoenix.stageBannerSub'), { waves: state.game.waves.length }), until: performance.now() + 1450 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doFire() { if (state.game.phase !== 'playing') return; const shot = Core.fire(state.game); if (shot) handleEvents([shot]); canvas.focus({ preventScroll: true }); }
  function doShield() { if (state.game.phase !== 'playing') return; const sh = Core.activateShield(state.game); if (sh) handleEvents([sh]); renderAll(); canvas.focus({ preventScroll: true }); }
  function bindHold(btn, onDown, onUp) {
    let active = false;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; active = true; btn.classList.add('is-active'); onDown(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (!active) return; if (event) event.preventDefault(); active = false; btn.classList.remove('is-active'); onUp(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('pointerleave', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0) onDown(); });
  }
  bindHold(leftButton, () => { state.touchSteer = 'left'; applySteer(); }, () => { if (state.touchSteer === 'left') state.touchSteer = null; applySteer(); });
  bindHold(rightButton, () => { state.touchSteer = 'right'; applySteer(); }, () => { if (state.touchSteer === 'right') state.touchSteer = null; applySteer(); });
  bindHold(fireButton, () => { state.touchFiring = true; state.firing = true; doFire(); }, () => { state.touchFiring = false; state.firing = fireKeys.size > 0; });
  shieldButton.addEventListener('pointerdown', (event) => { event.preventDefault(); doShield(); });
  shieldButton.addEventListener('click', (event) => { if (event.detail === 0) doShield(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  function dirFromKey(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'ArrowLeft' || key === 'a') return 'left'; if (key === 'ArrowRight' || key === 'd') return 'right'; return null; }
  function fireKeyName(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === ' ' || key === 'Enter' || key === 'f' || key === 'x') return key; return null; }
  function shieldKeyName(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'Shift' || key === 'z' || key === 'e') return key; return null; }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return; if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'r') { event.preventDefault(); startGame(); return; } if (state.game.phase !== 'playing') return; if (target && target.closest && target.closest('button, a')) return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); applySteer(); return; }
    const fk = fireKeyName(raw);
    if (fk) { event.preventDefault(); fireKeys.add(fk); state.firing = true; if (!event.repeat) doFire(); return; }
    const sk = shieldKeyName(raw);
    if (sk) { event.preventDefault(); if (!event.repeat) doShield(); }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key);
    if (dir) { const idx = heldDirs.indexOf(dir); if (idx >= 0) heldDirs.splice(idx, 1); applySteer(); return; }
    const fk = fireKeyName(event.key); if (fk) { fireKeys.delete(fk); state.firing = fireKeys.size > 0 || state.touchFiring; }
  });
  window.addEventListener('blur', () => { clearInputs(); });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); }); window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame); window.PhoenixGame = { getState: () => state.game, getBest: () => state.best };
})();
