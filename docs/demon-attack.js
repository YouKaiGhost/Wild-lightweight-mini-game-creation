(function () {
  const Core = window.DemonAttackCore; if (!Core) return;
  const canvas = document.getElementById('demon-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('demon-journey'), journeyTitle = $('demon-journey-title'), journeyText = $('demon-journey-text'), journeyNext = $('demon-journey-next');
  const logEl = $('demon-log'), statusDot = $('demon-status-dot'), statusText = $('demon-status-text');
  const scoreEl = $('demon-score'), livesEl = $('demon-lives'), waveEl = $('demon-wave'), leftEl = $('demon-left');
  const waveNameEl = $('demon-wave-name'), enemiesEl = $('demon-enemies'), splitEl = $('demon-split-status'), bestEl = $('demon-best'), newButton = $('demon-new');
  const leftBtn = $('demon-btn-left'), rightBtn = $('demon-btn-right'), fireBtn = $('demon-fire');
  const W = Core.W, H = Core.H, HH = Core.HEADER_H, GY = Core.GROUND_Y, PX = Core.PLAYER_Y, MAXW = Core.MAX_WAVE, BMAX = Core.MAX_PLAYER_BULLETS;
  const TAU = Math.PI * 2, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-demon-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hudTimer: 0, particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1 };
  const keyDirs = new Map(), pointerDirs = new Map(), fireKeys = new Set(), pointerFiring = new Set(); let pulseFireUntil = 0;
  const STARS = []; (function () { let s = 77; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; for (let i = 0; i < 80; i += 1) STARS.push({ x: r() * W, y: HH + 6 + r() * 450, r: 0.5 + r() * 1.6, p: r() * TAU }); })();
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function dirFromKey(raw) { const k = keyName(raw); if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function isFireKey(raw) { const k = keyName(raw); return k === ' ' || k === 'x' || k === 'k'; }
  function activeDir() { if (pointerDirs.size) { let last = null; for (const v of pointerDirs.values()) last = v; return last; } if (keyDirs.size) { let last = null; for (const v of keyDirs.values()) last = v; return last; } return null; }
  function fireActive() { return fireKeys.size > 0 || pointerFiring.size > 0 || performance.now() < pulseFireUntil; }
  function waveName(g) { return t('demon.wave' + g.wave); }
  function enemiesLeft(g) { return g.enemies ? g.enemies.length : 0; }

  function drawBackground(now, g) {
    const sky = ctx.createLinearGradient(0, HH, 0, GY); sky.addColorStop(0, '#07112e'); sky.addColorStop(0.45, '#161044'); sky.addColorStop(0.8, '#0c254e'); sky.addColorStop(1, '#123a63'); ctx.fillStyle = sky; ctx.fillRect(0, HH, W, GY - HH);
    for (const s of STARS) { const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(now / 900 + s.p)); ctx.fillStyle = `rgba(224, 242, 254, ${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill(); }
    // aurora
    for (let k = 0; k < 3; k += 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); for (let x = 0; x <= W; x += 20) { const y = 118 + k * 26 + Math.sin(x / 130 + now / 1800 + k * 1.3) * 20; if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.lineTo(W, 260); ctx.lineTo(0, 260); ctx.closePath(); const ag = ctx.createLinearGradient(0, 100, 0, 270); ag.addColorStop(0, k === 0 ? 'rgba(45, 212, 191, 0.16)' : k === 1 ? 'rgba(129, 140, 248, 0.13)' : 'rgba(244, 114, 182, 0.10)'); ag.addColorStop(1, 'rgba(15, 23, 42, 0)'); ctx.fillStyle = ag; ctx.fill(); ctx.restore(); }
    // distant ice mountains
    ctx.fillStyle = '#0e2749'; ctx.beginPath(); ctx.moveTo(0, GY); for (let x = 0; x <= W; x += 48) { const h = 42 + Math.sin(x / 90) * 24 + Math.sin(x / 37 + 1) * 12; ctx.lineTo(x, GY - 34 - h); } ctx.lineTo(W, GY); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.22)'; ctx.beginPath(); ctx.moveTo(60, GY - 56); ctx.lineTo(150, GY - 112); ctx.lineTo(196, GY - 70); ctx.lineTo(178, GY - 82); ctx.lineTo(150, GY - 66); ctx.lineTo(120, GY - 82); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(460, GY - 60); ctx.lineTo(560, GY - 122); ctx.lineTo(616, GY - 68); ctx.lineTo(588, GY - 84); ctx.lineTo(560, GY - 66); ctx.lineTo(530, GY - 86); ctx.closePath(); ctx.fill();
    // ice ground
    const ice = ctx.createLinearGradient(0, GY - 6, 0, H); ice.addColorStop(0, '#bae6fd'); ice.addColorStop(0.18, '#7dd3fc'); ice.addColorStop(0.45, '#1d4ed8'); ice.addColorStop(1, '#0b1a44'); ctx.beginPath(); ctx.moveTo(0, GY + 4); for (let x = 0; x <= W; x += 24) ctx.lineTo(x, GY + Math.sin(x / 70 + now / 1600) * 3); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fillStyle = ice; ctx.fill();
    ctx.strokeStyle = 'rgba(8, 47, 73, 0.35)'; ctx.lineWidth = 1.4; for (const [sx, ex, ey] of [[120, 210, 624], [330, 390, 612], [480, 610, 630], [560, 660, 604]]) { ctx.beginPath(); ctx.moveTo(sx, GY + 8); ctx.lineTo(ex, ey); ctx.lineTo(ex + 26, ey + 10); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'; for (let x = 14; x < W; x += 56) { ctx.beginPath(); ctx.arc(x + (x % 7) * 3, GY + 14 + (x % 5) * 6, 1.6, 0, TAU); ctx.fill(); }
  }
  function drawCannon(g, now) {
    const p = g.player, x = p.x, blink = p.invuln > 0 && Math.floor(now / 80) % 2 === 0;
    ctx.save(); ctx.translate(x, GY + 2);
    const gl = ctx.createRadialGradient(0, -18, 2, 0, -18, 46); gl.addColorStop(0, 'rgba(103, 232, 249, 0.28)'); gl.addColorStop(1, 'rgba(103, 232, 249, 0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, -18, 46, 0, TAU); ctx.fill();
    if (blink) ctx.globalAlpha = 0.5;
    // treads/base
    const bg = ctx.createLinearGradient(-32, -16, 32, 0); bg.addColorStop(0, '#94a3b8'); bg.addColorStop(0.5, '#e2e8f0'); bg.addColorStop(1, '#475569'); rr(-32, -14, 64, 16, 7); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#1e293b'; for (let i = -24; i <= 24; i += 12) { ctx.beginPath(); ctx.arc(i, -3, 4.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#7dd3fc'; ctx.beginPath(); ctx.arc(i, -3, 1.8, 0, TAU); ctx.fill(); ctx.fillStyle = '#1e293b'; }
    // turret mount
    const tg = ctx.createLinearGradient(-16, -34, 16, -10); tg.addColorStop(0, '#fef08a'); tg.addColorStop(0.5, '#f59e0b'); tg.addColorStop(1, '#92400e'); rr(-16, -28, 32, 18, 8); ctx.fillStyle = tg; ctx.fill(); ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2; ctx.stroke();
    // twin barrel
    const rg = ctx.createLinearGradient(-7, -62, 7, -24); rg.addColorStop(0, '#e0f2fe'); rg.addColorStop(0.5, '#38bdf8'); rg.addColorStop(1, '#0c4a6e'); rr(-6, -62, 12, 38, 5); ctx.fillStyle = rg; ctx.fill(); ctx.strokeStyle = '#082f49'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f0f9ff'; rr(-4, -60, 3, 30, 1.5); ctx.fill(); ctx.fillStyle = '#fde047'; rr(-7, -64, 14, 5, 2); ctx.fill();
    if (p.cooldown > Core.BULLET_COOLDOWN - 0.06) { const mg = ctx.createRadialGradient(0, -66, 1, 0, -66, 16); mg.addColorStop(0, 'rgba(255,255,255,0.95)'); mg.addColorStop(0.5, 'rgba(103,232,249,0.75)'); mg.addColorStop(1, 'rgba(103,232,249,0)'); ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, -66, 16, 0, TAU); ctx.fill(); }
    ctx.restore();
    if (p.invuln > 0) { ctx.save(); ctx.strokeStyle = 'rgba(103, 232, 249, 0.9)'; ctx.setLineDash([6, 5]); ctx.lineWidth = 2; ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.ellipse(x, GY - 26, 42, 42, 0, now / 250, now / 250 + TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
  }
  function drawDemon(e, now) {
    if (e.type === 'large') {
      const bank = e.state === 'diving' ? Math.atan2(e.vy, e.vx) + Math.PI / 2 : Math.sin(now / 260 + e.phase) * 0.08, flap = Math.sin(now / 130 + e.phase) * 0.55;
      ctx.save(); ctx.translate(e.x, e.y);
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 40); glow.addColorStop(0, e.state === 'diving' ? 'rgba(251, 113, 133, 0.32)' : 'rgba(251, 113, 133, 0.16)'); glow.addColorStop(1, 'rgba(251, 113, 133, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 40, 0, TAU); ctx.fill();
      ctx.rotate(bank);
      // wings
      for (const sx of [-1, 1]) { ctx.save(); ctx.scale(sx, 1); ctx.rotate(-0.15 + flap * 0.5); const wg = ctx.createLinearGradient(8, -4, 48, 4); wg.addColorStop(0, '#fbbf24'); wg.addColorStop(0.6, '#fb923c'); wg.addColorStop(1, '#b91c1c'); ctx.fillStyle = wg; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(9, -5); ctx.quadraticCurveTo(26, -24, 44, -16); ctx.quadraticCurveTo(38, -5, 46, 8); ctx.quadraticCurveTo(28, 10, 9, 7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(42, -14); ctx.moveTo(24, 3); ctx.lineTo(44, 6); ctx.stroke(); ctx.restore(); }
      // body
      const bg = ctx.createLinearGradient(0, -20, 0, 20); bg.addColorStop(0, '#fecdd3'); bg.addColorStop(0.45, '#fb7185'); bg.addColorStop(1, '#9f1239'); ctx.fillStyle = bg; ctx.strokeStyle = '#4c0519'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(0, 0, 15, 19, 0, 0, TAU); ctx.fill(); ctx.stroke();
      // horns
      ctx.fillStyle = '#fde68a'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.6; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 8, -15); ctx.quadraticCurveTo(sx * 15, -26, sx * 12, -30); ctx.quadraticCurveTo(sx * 5, -25, sx * 4, -17); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      // face
      ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.ellipse(-5.5, -3, 4.2, 5, 0, 0, TAU); ctx.ellipse(5.5, -3, 4.2, 5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(-5.5, -2, 2.1, 0, TAU); ctx.arc(5.5, -2, 2.1, 0, TAU); ctx.fill(); ctx.strokeStyle = '#4c0519'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-7, 7); ctx.quadraticCurveTo(0, 12, 7, 7); ctx.stroke(); ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(-2, 11); ctx.lineTo(0, 8); ctx.lineTo(2, 11); ctx.lineTo(4, 8); ctx.closePath(); ctx.fill();
      if (e.state === 'diving') { ctx.fillStyle = '#fef08a'; ctx.font = '900 9px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', 0, 28); }
      ctx.restore();
    } else {
      const tilt = clamp(e.vx / 130, -0.8, 0.8);
      ctx.save(); ctx.translate(e.x, e.y); const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 26); glow.addColorStop(0, 'rgba(192, 132, 252, 0.3)'); glow.addColorStop(1, 'rgba(192, 132, 252, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill(); ctx.rotate(tilt * 0.5);
      for (const sx of [-1, 1]) { ctx.save(); ctx.scale(sx, 1); ctx.fillStyle = '#22d3ee'; ctx.strokeStyle = '#0e7490'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(6, -3); ctx.quadraticCurveTo(18, -16 + Math.sin(now / 100 + e.phase) * 4, 28, -6); ctx.quadraticCurveTo(18, 2, 7, 5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
      ctx.fillStyle = '#c084fc'; ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, 9, 12, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#f5f3ff'; ctx.beginPath(); ctx.arc(-3, -2, 2.4, 0, TAU); ctx.arc(3, -2, 2.4, 0, TAU); ctx.fill(); ctx.fillStyle = '#3b0764'; ctx.beginPath(); ctx.arc(-3, -2, 1.2, 0, TAU); ctx.arc(3, -2, 1.2, 0, TAU); ctx.fill(); ctx.restore();
    }
  }
  function drawHeader(g) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#0a1230'); hd.addColorStop(0.55, '#31104a'); hd.addColorStop(1, '#070b1f'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH);
    const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#22d3ee'); line.addColorStop(0.5, '#fb7185'); line.addColorStop(1, '#fbbf24'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.save(); ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 12; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fecdd3'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('demon.logo'), 20, 21); ctx.restore();
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(103, 232, 249, 0.92)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('demon.logoSub'), 21, 43);
    const bx = 242, bw = 248, by = 39, bh = 10, seg = (bw - 8) / 3;
    ctx.fillStyle = 'rgba(253, 224, 71, 0.92)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('demon.headerGoal'), { wave: g.wave, max: MAXW, name: waveName(g), left: enemiesLeft(g) }), bx, 26);
    for (let i = 0; i < 3; i += 1) { const x = bx + i * (seg + 4); rr(x, by, seg, bh, 4); ctx.fillStyle = i < g.wave - 1 ? '#fbbf24' : i === g.wave - 1 ? (g.phase === 'ready' ? 'rgba(103, 232, 249, 0.45)' : '#fb7185') : 'rgba(226, 232, 240, 0.14)'; ctx.fill(); }
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('demon.headerScore'), { score: g.score }), W - 20, 12);
    ctx.fillStyle = '#fbcfe8'; ctx.fillText(format(t('demon.headerLives'), { lives: g.lives }), W - 20, 26);
    ctx.fillStyle = '#a5f3fc'; ctx.fillText(format(t('demon.headerWave'), { wave: g.wave, max: MAXW }), W - 20, 40);
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 610, h = 86, x = (W - w) / 2, y = 266;
    rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(8, 10, 30, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(251, 113, 133, 0.95)' : 'rgba(103, 232, 249, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#fb7185' : '#22d3ee'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color; ctx.font = `${p.big ? '900 24px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(now, g);
    g.enemies.forEach((e) => drawDemon(e, now));
    // player bullets
    g.bullets.forEach((b) => { ctx.save(); const gr = ctx.createLinearGradient(b.x, b.y - 8, b.x, b.y + 24); gr.addColorStop(0, 'rgba(103, 232, 249, 0)'); gr.addColorStop(0.6, 'rgba(103, 232, 249, 0.75)'); gr.addColorStop(1, '#fffbeb'); ctx.strokeStyle = gr; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(b.x, b.y + 22); ctx.lineTo(b.x, b.y - 8); ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(b.x, b.y - 6, 3.2, 0, TAU); ctx.fill(); ctx.restore(); });
    // enemy bullets
    g.enemyBullets.forEach((b) => { ctx.save(); const gl = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, 16); gl.addColorStop(0, 'rgba(255, 251, 235, 0.95)'); gl.addColorStop(0.4, 'rgba(251, 146, 60, 0.9)'); gl.addColorStop(1, 'rgba(239, 68, 68, 0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(b.x, b.y, 16, 0, TAU); ctx.fill(); ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(b.x, b.y, 4.2, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(251, 113, 133, 0.65)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.06, b.y - b.vy * 0.06); ctx.stroke(); ctx.restore(); });
    drawCannon(g, now); drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.5, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('demon.readyStatus');
    if (g.phase === 'won') return t('demon.wonStatus');
    if (g.phase === 'lost') return t('demon.lostStatus');
    return format(t('demon.playingStatus'), { wave: g.wave, max: MAXW, name: waveName(g), left: enemiesLeft(g), lives: g.lives });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); waveEl.textContent = `${g.wave} / ${MAXW}`; leftEl.textContent = String(enemiesLeft(g));
    waveNameEl.textContent = waveName(g); enemiesEl.textContent = String(enemiesLeft(g)); splitEl.textContent = t(g.def.splits ? 'demon.splitYes' : 'demon.splitNo'); splitEl.className = g.def.splits ? 'is-danger' : 'is-calm';
    bestEl.textContent = state.best === null ? t('demon.bestNone') : format(t('demon.bestLine'), { best: state.best });
  }
  function updateButtons() { const playing = state.game.phase === 'playing', dir = activeDir(); [[leftBtn, 'left'], [rightBtn, 'right']].forEach(([b, k]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', dir === k); } }); if (fireBtn) { fireBtn.disabled = !playing; fireBtn.classList.toggle('is-active', fireActive()); } }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', len = state.game.log.length; if (state.logLang === lang && state.logLength === len) return;
    state.logLang = lang; state.logLength = len; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('demon.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; const vals = Object.assign({}, en.values || {}); if (vals.wave) vals.name = waveName({ wave: vals.wave }); p.textContent = format(t(en.key), vals); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('demon.readyTitle'); journeyText.textContent = t('demon.readyText'); journeyNext.textContent = t('demon.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('demon.readyTitle'); journeyText.textContent = t('demon.readyText'); journeyNext.textContent = t('demon.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('demon.wonTitle'); journeyText.textContent = format(t('demon.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('demon.playAgain'); }
    else { journeyTitle.textContent = t('demon.lostTitle'); journeyText.textContent = format(t('demon.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('demon.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); updateButtons(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, n, speed, opts) { const o = opts || {}; for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift === undefined ? 14 : o.lift), life: (o.life || 0.6) * (0.5 + Math.random() * 0.6), maxLife: o.life || 0.6, color, size: (o.size || 2.5) * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 120, W - 120), y: clamp(y, HH + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.45, maxLife: maxLife || 0.45, radius: radius || 12, speed: speed || 130 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 100 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += (r.speed || 130) * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 24 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function hitReasonKey(reason) { return reason === 'bullet' ? 'hitShotPopup' : 'hitDemonPopup'; }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'shoot') { burst(ev.x, ev.y, '#a5f3fc', 5, 70, { lift: 2, size: 2.1, life: 0.3 }); }
      else if (ev.type === 'demonKilled') { const col = ev.enemyType === 'large' ? '#fb7185' : '#c084fc'; burst(ev.x, ev.y, col, ev.enemyType === 'large' ? 18 : 10, 180, { lift: 14, size: ev.enemyType === 'large' ? 2.8 : 2.2 }); burst(ev.x, ev.y, '#fef08a', 8, 140, { lift: 10, size: 2.2 }); ring(ev.x, ev.y, ev.enemyType === 'large' ? 'rgba(251, 113, 133, ALPHA)' : 'rgba(192, 132, 252, ALPHA)', 0.42, 10, 140); popup(ev.x, ev.y - 24, format(t('demon.killPopup'), { points: ev.points }), '#fef08a', false, 0.9); state.shakeUntil = Math.max(state.shakeUntil, now + 90); }
      else if (ev.type === 'demonSplit') { ring(ev.x, ev.y, 'rgba(103, 232, 249, ALPHA)', 0.4, 8, 110); burst(ev.x, ev.y, '#67e8f9', 6, 100, { lift: 8, size: 2 }); }
      else if (ev.type === 'demonDive') { ring(ev.x, ev.y, 'rgba(251, 113, 133, ALPHA)', 0.45, 12, 110); }
      else if (ev.type === 'enemyShoot') { burst(ev.x, ev.y, '#fb923c', 5, 90, { lift: 0, size: 2.2, life: 0.3 }); }
      else if (ev.type === 'hit') { burst(ev.x, ev.y, '#fb7185', 24, 210, { lift: 16, size: 2.9 }); burst(ev.x, ev.y, '#fde68a', 10, 150, { lift: 12 }); ring(ev.x, ev.y, 'rgba(251, 113, 133, ALPHA)', 0.55, 15, 170); popup(W / 2, 190, t('demon.' + hitReasonKey(ev.reason)), '#fecaca', true, 1.1); popup(W / 2, 218, t('demon.hitPopup'), '#fde68a', false, 1.0); state.flashUntil = now + 230; state.flashColor = 'rgba(251, 113, 133, 0.25)'; state.shakeUntil = now + 340; clearInputState(); }
      else if (ev.type === 'respawn') { burst(ev.x, ev.y, '#a5f3fc', 12, 110, { lift: 8 }); ring(ev.x, ev.y, 'rgba(103, 232, 249, ALPHA)', 0.55, 16, 140); }
      else if (ev.type === 'waveClear') { burst(W / 2, 300, '#fde047', 26, 230, { lift: 20, size: 2.9 }); burst(W / 2, 300, '#c084fc', 16, 180, { lift: 16, size: 2.5 }); popup(W / 2, 188, format(t('demon.clearPopup'), { bonus: ev.bonus }), '#fef08a', true, 1.2); state.flashUntil = now + 140; state.flashColor = 'rgba(254, 240, 138, 0.20)'; clearInputState(); }
      else if (ev.type === 'waveStart') { state.banner = { title: format(t('demon.waveBanner'), { wave: ev.wave, name: waveName({ wave: ev.wave }) }), sub: format(t('demon.waveBannerSub'), { enemies: ev.enemies }), until: now + 1600, lost: false }; state.logLang = null; state.logLength = -1; renderLog(); clearInputState(); }
      else if (ev.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (ev.won) { burst(W / 2, 300, '#fde047', 42, 250, { lift: 22, size: 3 }); burst(W / 2, 300, '#22d3ee', 26, 200, { lift: 16, size: 2.6 }); state.banner = { title: t('demon.wonBanner'), sub: format(t('demon.wonBannerSub'), { bonus: ev.bonus }), until: now + 2100, lost: false }; }
        else { burst(W / 2, 300, '#fb7185', 32, 230, { lift: 18, size: 2.8 }); burst(W / 2, 300, '#fde68a', 18, 180, { lift: 14, size: 2.4 }); state.banner = { title: t('demon.lostBanner'), sub: format(t('demon.lostBannerSub'), { score: ev.score }), until: now + 1800, lost: true }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }
  function clearInputState() { keyDirs.clear(); pointerDirs.clear(); fireKeys.clear(); pointerFiring.clear(); pulseFireUntil = 0; state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setMove(state.game, 0); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); Core.setMove(g, dir === 'right' ? 1 : dir === 'left' ? -1 : 0); if (fireActive()) Core.fire(g);
      state.acc += delta; let steps = 0;
      while (state.acc >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev); state.acc -= FIXED_STEP; steps += 1; }
      if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; updateButtons();
    } else state.acc = 0;
    state.hudTimer += delta; if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); updateButtons(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInputState(); const now = performance.now(); state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.acc = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0;
    state.banner = { title: t('demon.bannerTitle'), sub: t('demon.bannerSub'), until: now + 1500, lost: false };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return; const dir = dirFromKey(event.key); if (dir) { event.preventDefault(); keyDirs.set(key, dir); updateButtons(); return; }
    if (isFireKey(event.key)) { event.preventDefault(); fireKeys.add(event.key === ' ' ? 'Space' : key); updateButtons(); }
  });
  document.addEventListener('keyup', (event) => { const key = keyName(event.key); if (dirFromKey(event.key)) keyDirs.delete(key); if (isFireKey(event.key)) fireKeys.delete(event.key === ' ' ? 'Space' : key); updateButtons(); });
  window.addEventListener('blur', () => { clearInputState(); updateButtons(); });
  function bindDir(btn, dir) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerDirs.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (pointerDirs.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); }
  bindDir(leftBtn, 'left'); bindDir(rightBtn, 'right');
  if (fireBtn) { fireBtn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { fireBtn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerFiring.add(event.pointerId); Core.fire(state.game); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (pointerFiring.delete(event.pointerId)) updateButtons(); }; fireBtn.addEventListener('pointerup', rel); fireBtn.addEventListener('pointercancel', rel); fireBtn.addEventListener('lostpointercapture', rel); fireBtn.addEventListener('click', (event) => { if (event.detail === 0 && state.game.phase === 'playing') { pulseFireUntil = performance.now() + 300; updateButtons(); } }); }
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.DemonGame = { getState: () => state.game, getBest: () => state.best };
})();
