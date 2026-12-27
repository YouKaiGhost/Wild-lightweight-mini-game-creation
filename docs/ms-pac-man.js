(function () {
  const Core = window.MsPacmanCore; if (!Core) return;
  const canvas = document.getElementById('mspac-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('mspac-journey'), journeyTitle = $('mspac-journey-title'), journeyText = $('mspac-journey-text'), journeyNext = $('mspac-journey-next');
  const logEl = $('mspac-log'), statusDot = $('mspac-status-dot'), statusText = $('mspac-status-text');
  const scoreEl = $('mspac-score'), livesEl = $('mspac-lives'), levelEl = $('mspac-level'), pelletsEl = $('mspac-pellets');
  const powerEl = $('mspac-power-status'), fruitEl = $('mspac-fruit-status'), chainEl = $('mspac-chain-status'), bestEl = $('mspac-best'), newButton = $('mspac-new');
  const dirButtons = { up: $('mspac-up'), down: $('mspac-down'), left: $('mspac-left'), right: $('mspac-right') };
  const W = Core.W, H = Core.H, HH = Core.HEADER_H, COLS = Core.COLS, ROWS = Core.ROWS, CELL = Core.CELL, OX = Core.OX, OY = Core.OY, DIRS = Core.DIRS;
  const TAU = Math.PI * 2, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-mspac-best', FRUIT_COLORS = { cherry: '#ef4444', strawberry: '#f43f5e', orange: '#fb923c' };
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hudTimer: 0, particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1 };
  const pointerDirs = new Map(), keyQueue = [];
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function dirFromKey(raw) { const k = keyName(raw); if (k === 'ArrowUp' || k === 'w') return 'up'; if (k === 'ArrowDown' || k === 's') return 'down'; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function activeDirs() { if (pointerDirs.size) { const last = [...pointerDirs.values()].pop(); return new Set([last]); } return new Set(keyQueue.slice(-1)); }
  function levelName(g) { return t('mspac.level' + g.level); }
  function fruitName(kind) { return t('mspac.fruit_' + kind); }
  function tilePos(e) { return Core.cx(e.col); }

  function drawGhostShape(x, y, color, dirName, scared, flash, now) {
    const r = 13, eyeDx = dirName === 'left' ? -2 : dirName === 'right' ? 2 : 0, eyeDy = dirName === 'up' ? -2 : dirName === 'down' ? 2 : 0;
    ctx.save(); ctx.translate(x, y);
    const col = scared ? (flash ? '#f8fafc' : '#2563eb') : color;
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, -2, r, Math.PI, 0); ctx.lineTo(r, 9); for (let i = 0; i < 3; i += 1) { ctx.quadraticCurveTo(r - (i * 2 + 1) * (r / 3), 13, r - (i + 1) * (2 * r / 3), 9); } ctx.lineTo(-r, 9); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(2, 6, 23, 0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
    if (scared) { ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(-4, -2, 2.2, 0, TAU); ctx.arc(4, -2, 2.2, 0, TAU); ctx.fill(); ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 5; i += 1) { ctx.lineTo(-7 + i * 3.5, 4 + (i % 2 === 0 ? 0 : 2)); } ctx.stroke(); }
    else { ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(-4.5, -3, 4, 5, 0, 0, TAU); ctx.ellipse(4.5, -3, 4, 5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#1d4ed8'; ctx.beginPath(); ctx.arc(-4.5 + eyeDx, -3 + eyeDy, 2.1, 0, TAU); ctx.arc(4.5 + eyeDx, -3 + eyeDy, 2.1, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function drawFruit(kind, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s || 1, s || 1);
    if (kind === 'cherry') { ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-2, -14, 7, -13); ctx.moveTo(6, 0); ctx.quadraticCurveTo(5, -9, 7, -13); ctx.stroke(); ctx.fillStyle = '#ef4444'; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(-7, 4, 6.5, 0, TAU); ctx.arc(7, 4, 6.5, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(-9, 1.5, 1.8, 0, TAU); ctx.arc(5, 1.5, 1.8, 0, TAU); ctx.fill(); }
    else if (kind === 'strawberry') { ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(-2, -11); ctx.lineTo(0, -7); ctx.lineTo(2, -11); ctx.lineTo(8, -6); ctx.lineTo(0, -4); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#f43f5e'; ctx.strokeStyle = '#881337'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-10, -5); ctx.quadraticCurveTo(0, -8, 10, -5); ctx.quadraticCurveTo(8, 5, 0, 13); ctx.quadraticCurveTo(-8, 5, -10, -5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fde68a'; for (const [sx, sy] of [[-4, -1], [3, 0], [0, 5], [5, 5], [-5, 5]]) { ctx.beginPath(); ctx.ellipse(sx, sy, 1.1, 1.6, 0, 0, TAU); ctx.fill(); } }
    else { ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.ellipse(5, -9, 5.5, 2.8, -0.5, 0, TAU); ctx.fill(); const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, 12); g.addColorStop(0, '#fed7aa'); g.addColorStop(0.5, '#fb923c'); g.addColorStop(1, '#c2410c'); ctx.fillStyle = g; ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 1, 10.5, 0, TAU); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(124,45,18,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 1, 7.5, -0.6, 0.8); ctx.stroke(); }
    ctx.restore();
  }
  function drawBackground() {
    const bg = ctx.createLinearGradient(0, HH, 0, H); bg.addColorStop(0, '#070b1c'); bg.addColorStop(0.5, '#0d1330'); bg.addColorStop(1, '#050814'); ctx.fillStyle = bg; ctx.fillRect(0, HH, W, H - HH);
    for (let i = 0; i < 34; i += 1) { const x = (i * 137 + 41) % W, y = HH + ((i * 71 + 23) % (H - HH)); ctx.fillStyle = `rgba(147, 197, 253, ${0.10 + (i % 4) * 0.04})`; ctx.beginPath(); ctx.arc(x, y, 1 + (i % 2), 0, TAU); ctx.fill(); }
    // side panel backgrounds
    for (const px of [10, W - 80]) { rr(px, 98, 70, 468, 12); ctx.fillStyle = 'rgba(10, 16, 42, 0.82)'; ctx.fill(); ctx.strokeStyle = 'rgba(96, 165, 250, 0.3)'; ctx.lineWidth = 1.4; ctx.stroke(); }
  }
  function drawPanels(g, now) {
    // left bonus panel
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(253, 224, 71, 0.92)'; ctx.font = '900 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('mspac.panelBonus'), 45, 116);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.32)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(22, 128); ctx.lineTo(68, 128); ctx.stroke();
    const bob = Math.sin(now / 220) * 2; drawFruit(g.def.fruit, 45, 166 + bob, 1.7);
    ctx.fillStyle = '#fef08a'; ctx.font = '900 12px "Trebuchet MS", sans-serif'; ctx.fillText(String(g.def.fruitValue), 45, 202);
    ctx.fillStyle = 'rgba(253, 186, 116, 0.85)'; ctx.font = '900 7px "Trebuchet MS", sans-serif'; ctx.fillText(t('mspac.panelEaten'), 45, 232);
    for (let i = 0; i < 2; i += 1) { ctx.beginPath(); ctx.arc(33 + i * 24, 252, 6, 0, TAU); ctx.fillStyle = i < g.fruitsEaten ? '#fde047' : 'rgba(148, 163, 184, 0.25)'; ctx.fill(); ctx.strokeStyle = 'rgba(253, 224, 71, 0.6)'; ctx.lineWidth = 1.2; ctx.stroke(); }
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.25)'; ctx.beginPath(); ctx.moveTo(22, 280); ctx.lineTo(68, 280); ctx.stroke();
    ctx.fillStyle = 'rgba(147, 197, 253, 0.8)'; ctx.font = '800 7px "Trebuchet MS", sans-serif'; ctx.fillText(t('mspac.panelFruit'), 45, 298);
    if (g.fruit.active) drawFruit(g.fruit.kind, 45, 336 + bob, 1.25); else { ctx.fillStyle = 'rgba(148, 163, 184, 0.45)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('mspac.fruitWaiting'), 45, 336); }
    ctx.fillStyle = g.powerTimer > 0 ? '#93c5fd' : 'rgba(148, 163, 184, 0.6)'; ctx.font = '900 9px "Trebuchet MS", sans-serif'; ctx.fillText(g.powerTimer > 0 ? format(t('mspac.panelPowerTime'), { secs: Math.ceil(g.powerTimer) }) : t('mspac.panelPowerOff'), 45, 404);
    // right ghosts panel
    ctx.fillStyle = 'rgba(251, 113, 133, 0.92)'; ctx.font = '900 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('mspac.panelGhosts'), 683, 116);
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.32)'; ctx.beginPath(); ctx.moveTo(660, 128); ctx.lineTo(706, 128); ctx.stroke();
    const scared = g.powerTimer > 0, flash = g.powerTimer > 0 && g.powerTimer < 2 && Math.floor(now / 150) % 2 === 0;
    g.ghosts.forEach((gh, i) => { ctx.save(); if (!gh.active) ctx.globalAlpha = 0.25; drawGhostShape(683, 162 + i * 38, gh.color, gh.dir || 'left', scared, flash, now); ctx.restore(); });
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.25)'; ctx.beginPath(); ctx.moveTo(660, 318); ctx.lineTo(706, 318); ctx.stroke();
    ctx.fillStyle = 'rgba(147, 197, 253, 0.82)'; ctx.font = '800 7px "Trebuchet MS", sans-serif'; ctx.fillText(t('mspac.panelPowerPellets'), 683, 336);
    const powers = g.grid.flat().filter((c) => c === 'o').length;
    for (let i = 0; i < 4; i += 1) { ctx.beginPath(); ctx.arc(671 + (i % 2) * 24, 362 + Math.floor(i / 2) * 26, 6.5, 0, TAU); ctx.fillStyle = i < powers ? '#fbbf24' : 'rgba(148, 163, 184, 0.22)'; ctx.fill(); ctx.strokeStyle = 'rgba(253, 230, 138, 0.7)'; ctx.lineWidth = 1.4; ctx.stroke(); }
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.25)'; ctx.beginPath(); ctx.moveTo(660, 420); ctx.lineTo(706, 420); ctx.stroke();
    ctx.fillStyle = 'rgba(147, 197, 253, 0.82)'; ctx.font = '800 7px "Trebuchet MS", sans-serif'; ctx.fillText(t('mspac.panelChain'), 683, 438);
    ctx.fillStyle = '#fde68a'; ctx.font = '900 14px "Trebuchet MS", sans-serif'; ctx.fillText('×' + g.ghostChain, 683, 462);
  }
  function drawMaze(g, now) {
    // frame
    rr(OX - 8, OY - 8, COLS * CELL + 16, ROWS * CELL + 16, 16); ctx.fillStyle = 'rgba(2, 6, 23, 0.55)'; ctx.fill(); ctx.strokeStyle = 'rgba(96, 165, 250, 0.35)'; ctx.lineWidth = 2; ctx.stroke();
    for (let r = 0; r < ROWS; r += 1) for (let c = 0; c < COLS; c += 1) {
      const ch = g.grid[r][c], x = OX + c * CELL, y = OY + r * CELL;
      if (ch === '#') { ctx.save(); ctx.shadowColor = '#3b82f6'; ctx.shadowBlur = 6; rr(x + 2, y + 2, CELL - 4, CELL - 4, 8); const wg = ctx.createLinearGradient(x, y, x, y + CELL); wg.addColorStop(0, '#1d4ed8'); wg.addColorStop(1, '#172554'); ctx.fillStyle = wg; ctx.fill(); ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 1.7; ctx.stroke(); ctx.restore(); }
      else if (ch === '.') { ctx.fillStyle = 'rgba(253, 230, 138, 0.92)'; ctx.beginPath(); ctx.arc(x + CELL / 2, y + CELL / 2, 3, 0, TAU); ctx.fill(); }
      else if (ch === 'o') { const pulse = 0.75 + 0.25 * Math.sin(now / 180); ctx.save(); ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 12; ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(x + CELL / 2, y + CELL / 2, 6.5 * pulse, 0, TAU); ctx.fill(); ctx.restore(); }
    }
  }
  function drawMsPac(g, now) {
    const p = g.player, pos = Core.counts(g).player.pos, x = OX + pos.col * CELL + CELL / 2, y = OY + pos.row * CELL + CELL / 2;
    const dir = p.dir || p.wantDir || 'left', ang = dir === 'right' ? 0 : dir === 'down' ? Math.PI / 2 : dir === 'left' ? Math.PI : -Math.PI / 2;
    const moving = !!p.dir, mouth = 0.08 + 0.22 * (moving ? Math.abs(Math.sin(now / 85)) : 0.35), blink = g.invuln > 0 && Math.floor(now / 80) % 2 === 0;
    ctx.save(); ctx.translate(x, y); if (blink) ctx.globalAlpha = 0.45;
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 26); glow.addColorStop(0, 'rgba(253, 224, 71, 0.35)'); glow.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
    ctx.save(); ctx.rotate(ang); ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#a16207'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 13.5, mouth * Math.PI, TAU - mouth * Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    // eye, bow, lips
    const ex = dir === 'left' ? -4 : dir === 'right' ? 4 : 0, ey = dir === 'up' ? -7 : dir === 'down' ? 3 : -5;
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(ex + 2, ey, 1.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fb7185'; ctx.strokeStyle = '#881337'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(4, -13); ctx.lineTo(11, -18); ctx.lineTo(10, -11); ctx.lineTo(17, -13); ctx.lineTo(12, -6); ctx.lineTo(4, -9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(8, -12, 2.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.ellipse(8, 3, 3.2, 1.8, 0.3, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawHeader(g) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#0b1030'); hd.addColorStop(0.55, '#1e1b4b'); hd.addColorStop(1, '#070b1f'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH);
    const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#fde047'); line.addColorStop(0.5, '#f472b6'); line.addColorStop(1, '#60a5fa'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.save(); ctx.shadowColor = '#fde047'; ctx.shadowBlur = 12; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fef08a'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('mspac.logo'), 20, 21); ctx.restore();
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(244, 114, 182, 0.95)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('mspac.logoSub'), 21, 43);
    const bx = 246, bw = 244, by = 39, bh = 10, ratio = clamp(g.pelletsEaten / Math.max(1, g.pelletsTotal), 0, 1);
    ctx.fillStyle = 'rgba(196, 181, 253, 0.92)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('mspac.headerGoal'), { level: g.level, max: Core.MAX_LEVEL, left: g.pelletsLeft, total: g.pelletsTotal }), bx, 26);
    rr(bx, by, bw, bh, 5); ctx.fillStyle = 'rgba(226, 232, 240, 0.14)'; ctx.fill();
    if (ratio > 0) { rr(bx, by, Math.max(5, bw * ratio), bh, 5); const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, '#f472b6'); pg.addColorStop(0.55, '#fbbf24'); pg.addColorStop(1, '#fde047'); ctx.fillStyle = pg; ctx.fill(); }
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('mspac.headerScore'), { score: g.score }), W - 20, 12);
    ctx.fillStyle = '#fbcfe8'; ctx.fillText(format(t('mspac.headerLives'), { lives: g.lives }), W - 20, 26);
    ctx.fillStyle = '#93c5fd'; ctx.fillText(format(t('mspac.headerCourse'), { level: g.level, max: Core.MAX_LEVEL }), W - 20, 40);
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 600, h = 86, x = (W - w) / 2, y = 258;
    rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(8, 10, 30, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(251, 113, 133, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#fb7185' : '#fde047'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(244, 114, 182, 0.95)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color; ctx.font = `${p.big ? '900 24px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(); drawMaze(g, now); drawPanels(g, now);
    // fruit
    if (g.fruit && g.fruit.active) { const fx = OX + g.fruit.col * CELL + CELL / 2, fy = OY + 9 * CELL + CELL / 2, bob = Math.sin(now / 180) * 3; const gl = ctx.createRadialGradient(fx, fy + bob, 2, fx, fy + bob, 24); gl.addColorStop(0, 'rgba(253, 224, 71, 0.35)'); gl.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(fx, fy + bob, 24, 0, TAU); ctx.fill(); drawFruit(g.fruit.kind, fx, fy + bob, 1.1); }
    // ghosts
    const scared = g.powerTimer > 0, flash = g.powerTimer > 0 && g.powerTimer < 2 && Math.floor(now / 150) % 2 === 0;
    g.ghosts.forEach((gh) => { if (!gh.active) return; const pos = Core.counts(g).ghosts.find((x) => x.id === gh.id).pos; const gx = OX + pos.col * CELL + CELL / 2, gy = OY + pos.row * CELL + CELL / 2; drawGhostShape(gx, gy, gh.color, gh.dir || 'left', scared, flash, now); });
    drawMsPac(g, now); drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.5, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('mspac.readyStatus');
    if (g.phase === 'won') return t('mspac.wonStatus');
    if (g.phase === 'lost') return t('mspac.lostStatus');
    return format(t('mspac.playingStatus'), { level: g.level, max: Core.MAX_LEVEL, name: levelName(g), left: g.pelletsLeft, lives: g.lives });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); levelEl.textContent = `${g.level} / ${Core.MAX_LEVEL}`; pelletsEl.textContent = String(g.pelletsLeft);
    if (g.powerTimer > 0) { powerEl.textContent = format(t('mspac.powerLine'), { secs: (Math.ceil(g.powerTimer * 10) / 10).toFixed(1) }); powerEl.className = 'is-power'; } else { powerEl.textContent = '—'; powerEl.className = ''; }
    fruitEl.textContent = format(t('mspac.fruitLine'), { fruit: fruitName(g.def.fruit), value: g.def.fruitValue }); chainEl.textContent = g.ghostChain > 0 ? '×' + g.ghostChain : '0';
    bestEl.textContent = state.best === null ? t('mspac.bestNone') : format(t('mspac.bestLine'), { best: state.best });
  }
  function updateButtons() { const playing = state.game.phase === 'running', dirs = activeDirs(); Object.keys(dirButtons).forEach((k) => { if (dirButtons[k]) { dirButtons[k].disabled = !playing; dirButtons[k].classList.toggle('is-active', dirs.has(k)); } }); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', len = state.game.log.length; if (state.logLang === lang && state.logLength === len) return;
    state.logLang = lang; state.logLength = len; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('mspac.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; const vals = en.key === 'mspac.levelStart' ? Object.assign({}, en.values, { name: t('mspac.level' + en.values.level) }) : (en.values || {}); p.textContent = format(t(en.key), vals); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'running') { journeyTitle.textContent = t('mspac.readyTitle'); journeyText.textContent = t('mspac.readyText'); journeyNext.textContent = t('mspac.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'running'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('mspac.readyTitle'); journeyText.textContent = t('mspac.readyText'); journeyNext.textContent = t('mspac.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('mspac.wonTitle'); journeyText.textContent = format(t('mspac.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('mspac.playAgain'); }
    else { journeyTitle.textContent = t('mspac.lostTitle'); journeyText.textContent = format(t('mspac.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('mspac.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); updateButtons(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, n, speed, opts) { const o = opts || {}; for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift === undefined ? 16 : o.lift), life: (o.life || 0.6) * (0.5 + Math.random() * 0.6), maxLife: o.life || 0.6, color, size: (o.size || 2.5) * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 120, W - 120), y: clamp(y, HH + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.45, maxLife: maxLife || 0.45, radius: radius || 12, speed: speed || 130 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 100 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += (r.speed || 130) * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 24 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  let popupRun = 0;
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'powerPellet') { burst(ev.x, ev.y, '#fde047', 16, 170, { lift: 14, size: 2.7 }); burst(ev.x, ev.y, '#93c5fd', 8, 130, { lift: 10, size: 2.4 }); ring(ev.x, ev.y, 'rgba(253, 224, 71, ALPHA)', 0.45, 10, 150); popup(W / 2, 180, t('mspac.powerPopup'), '#fef08a', true, 1.05); state.flashUntil = now + 120; state.flashColor = 'rgba(147, 197, 253, 0.16)'; }
      else if (ev.type === 'ghostEaten') { burst(ev.x, ev.y, '#93c5fd', 18, 190, { lift: 18, size: 2.7 }); burst(ev.x, ev.y, '#f8fafc', 8, 140, { lift: 12, size: 2.3 }); ring(ev.x, ev.y, 'rgba(147, 197, 253, ALPHA)', 0.45, 10, 150); popup(ev.x, ev.y - 26, format(t('mspac.ghostPopup'), { points: ev.points }), '#bfdbfe', false, 0.95); state.shakeUntil = now + 110; }
      else if (ev.type === 'fruitSpawn') { ring(ev.x, ev.y, 'rgba(253, 224, 71, ALPHA)', 0.55, 12, 130); popup(W / 2, 184, format(t('mspac.fruitSpawnPopup'), { fruit: fruitName(ev.kind) }), '#fde68a', false, 1.15); }
      else if (ev.type === 'fruitEaten') { burst(ev.x, ev.y, FRUIT_COLORS[ev.kind] || '#fde047', 20, 190, { lift: 22, size: 2.8 }); burst(ev.x, ev.y, '#fef08a', 10, 140, { lift: 16, size: 2.4 }); ring(ev.x, ev.y, 'rgba(253, 224, 71, ALPHA)', 0.5, 12, 150); popup(W / 2, 184, format(t('mspac.fruitPopup'), { points: ev.points, fruit: fruitName(ev.kind) }), '#fef08a', true, 1.2); state.flashUntil = now + 130; state.flashColor = 'rgba(254, 240, 138, 0.18)'; }
      else if (ev.type === 'hit') { burst(ev.x, ev.y, '#fb7185', 24, 210, { lift: 18, size: 2.9 }); burst(ev.x, ev.y, '#fde68a', 10, 150, { lift: 14 }); ring(ev.x, ev.y, 'rgba(251, 113, 133, ALPHA)', 0.55, 14, 170); popup(W / 2, 190, t('mspac.hitPopup'), '#fecaca', true, 1.15); state.flashUntil = now + 230; state.flashColor = 'rgba(251, 113, 133, 0.25)'; state.shakeUntil = now + 320; clearInputs(); }
      else if (ev.type === 'respawn') { burst(ev.x, ev.y, '#a5f3fc', 12, 110, { lift: 10 }); ring(ev.x, ev.y, 'rgba(103, 232, 249, ALPHA)', 0.55, 14, 140); }
      else if (ev.type === 'levelClear') { burst(W / 2, 320, '#fde047', 26, 230, { lift: 24, size: 2.9 }); burst(W / 2, 320, '#f472b6', 16, 180, { lift: 18, size: 2.6 }); popup(W / 2, 190, format(t('mspac.clearPopup'), { bonus: ev.bonus }), '#fef08a', true, 1.25); state.flashUntil = now + 140; state.flashColor = 'rgba(254, 240, 138, 0.20)'; clearInputs(); }
      else if (ev.type === 'levelStart') { state.banner = { title: format(t('mspac.levelBanner'), { level: ev.level, name: nameForLevel(ev.level) }), sub: format(t('mspac.levelBannerSub'), { pellets: ev.pellets }), until: now + 1600, lost: false }; state.logLang = null; state.logLength = -1; renderLog(); clearInputs(); }
      else if (ev.type === 'matchEnd') {
        clearInputs(); syncBest();
        if (ev.won) { burst(W / 2, 320, '#fde047', 42, 250, { lift: 24, size: 3 }); burst(W / 2, 320, '#f472b6', 26, 200, { lift: 18, size: 2.6 }); state.banner = { title: t('mspac.wonBanner'), sub: format(t('mspac.wonBannerSub'), { bonus: ev.bonus }), until: now + 2100, lost: false }; }
        else { burst(W / 2, 320, '#fb7185', 32, 230, { lift: 20, size: 2.8 }); burst(W / 2, 320, '#fde68a', 18, 180, { lift: 14, size: 2.4 }); state.banner = { title: t('mspac.lostBanner'), sub: format(t('mspac.lostBannerSub'), { score: ev.score }), until: now + 1800, lost: true }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }
  function nameForLevel(level) { return t('mspac.level' + level); }
  function clearInputs() { pointerDirs.clear(); keyQueue.length = 0; state.acc = 0; }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'running') {
      if (keyQueue.length) Core.setDirection(state.game, keyQueue[keyQueue.length - 1]);
      if (pointerDirs.size) Core.setDirection(state.game, [...pointerDirs.values()].pop());
      state.acc += delta; let steps = 0;
      while (state.acc >= FIXED_STEP && steps < 12 && state.game.phase === 'running') { const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev); state.acc -= FIXED_STEP; steps += 1; }
      if (steps >= 12 || state.game.phase !== 'running') state.acc = 0; updateButtons();
    } else state.acc = 0;
    state.hudTimer += delta; if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); updateButtons(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInputs(); const now = performance.now(); state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'running'; state.acc = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0;
    state.banner = { title: t('mspac.bannerTitle'), sub: t('mspac.bannerSub'), until: now + 1500, lost: false };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'running') return; const dir = dirFromKey(event.key); if (dir) { event.preventDefault(); const i = keyQueue.lastIndexOf(dir); if (i >= 0) keyQueue.splice(i, 1); keyQueue.push(dir); Core.setDirection(state.game, dir); updateButtons(); }
  });
  document.addEventListener('keyup', (event) => { const dir = dirFromKey(event.key); if (dir) { const i = keyQueue.lastIndexOf(dir); if (i >= 0) keyQueue.splice(i, 1); updateButtons(); } });
  window.addEventListener('blur', () => { clearInputs(); updateButtons(); });
  Object.keys(dirButtons).forEach((dir) => { const btn = dirButtons[dir]; if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'running') return; pointerDirs.set(event.pointerId, dir); Core.setDirection(state.game, dir); canvas.focus({ preventScroll: true }); updateButtons(); }); const release = (event) => { if (pointerDirs.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'running') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.MsPacmanGame = { getState: () => state.game, getBest: () => state.best };
})();
