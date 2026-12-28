(function () {
  const Core = window.GunFightCore; if (!Core) return;
  const canvas = document.getElementById('gunfight-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('gunfight-journey'), journeyTitle = $('gunfight-journey-title'), journeyText = $('gunfight-journey-text'), journeyNext = $('gunfight-journey-next');
  const logEl = $('gunfight-log'), statusDot = $('gunfight-status-dot'), statusText = $('gunfight-status-text');
  const scoreEl = $('gunfight-score'), youEl = $('gunfight-you'), rivalEl = $('gunfight-rival'), targetEl = $('gunfight-target');
  const aimEl = $('gunfight-aim-status'), duelEl = $('gunfight-duel-status'), fireEl = $('gunfight-fire-status'), bestEl = $('gunfight-best');
  const btnUp = $('gunfight-btn-up'), btnLeft = $('gunfight-btn-left'), btnDown = $('gunfight-btn-down'), btnRight = $('gunfight-btn-right'), fireBtn = $('gunfight-fire'), newButton = $('gunfight-new');
  const W = Core.W, H = Core.H, HH = Core.HH, A = Core.ARENA, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-gun-fight-best', ARENA_W = A.right - A.left, ARENA_H = A.bottom - A.top;
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.22)', shakeUntil: 0, logSig: null, muzzle: { player: 0, rival: 0 }, pointerWorld: null };
  const keysDown = new Set(), ptrUp = new Set(), ptrDown = new Set(), ptrLeft = new Set(), ptrRight = new Set(), ptrFire = new Set(); let keyFire = false;
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest(value) { if (value > 0 && (state.best === null || value > state.best)) { state.best = value; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function keyActive(dir) { if (dir === 'up') return keysDown.has('ArrowUp') || keysDown.has('w') || ptrUp.size > 0; if (dir === 'down') return keysDown.has('ArrowDown') || keysDown.has('s') || ptrDown.size > 0; if (dir === 'left') return keysDown.has('ArrowLeft') || keysDown.has('a') || ptrLeft.size > 0; return keysDown.has('ArrowRight') || keysDown.has('d') || ptrRight.size > 0; }
  function moveVector() { return { x: (keyActive('right') ? 1 : 0) - (keyActive('left') ? 1 : 0), y: (keyActive('down') ? 1 : 0) - (keyActive('up') ? 1 : 0) }; }

  function drawBackdrop() {
    const outer = ctx.createLinearGradient(0, HH, 0, H); outer.addColorStop(0, '#3b1d10'); outer.addColorStop(0.5, '#5a2e16'); outer.addColorStop(1, '#2b140b'); ctx.fillStyle = outer; ctx.fillRect(0, HH, W, H - HH);
    // sandy arena
    const g = ctx.createLinearGradient(A.left, A.top, A.right, A.bottom); g.addColorStop(0, '#f0cf8d'); g.addColorStop(0.45, '#e4b96e'); g.addColorStop(1, '#d39d52'); ctx.fillStyle = g; ctx.fillRect(A.left - 4, A.top - 4, ARENA_W + 8, ARENA_H + 8);
    // sun-bleached streaks and texture
    ctx.save(); ctx.beginPath(); ctx.rect(A.left, A.top, ARENA_W, ARENA_H); ctx.clip(); ctx.fillStyle = 'rgba(255, 247, 214, 0.12)'; for (let i = 0; i < 9; i += 1) { ctx.save(); ctx.translate(A.left + 40 + i * 78, A.top + 30); ctx.rotate(-0.28); ctx.fillRect(0, 0, 26, 640); ctx.restore(); } ctx.fillStyle = 'rgba(92, 52, 20, 0.16)'; for (let i = 0; i < 90; i += 1) { const x = A.left + ((i * 113 + 29) % ARENA_W), y = A.top + ((i * 71 + 17) % ARENA_H); ctx.beginPath(); ctx.ellipse(x, y, 1.2 + (i % 3), 0.8 + (i % 2) * 0.6, i, 0, TAU); ctx.fill(); }
    // grass tufts
    ctx.strokeStyle = 'rgba(91, 122, 44, 0.55)'; ctx.lineWidth = 1.5; for (let i = 0; i < 16; i += 1) { const x = A.left + 24 + ((i * 149 + 53) % (ARENA_W - 48)), y = A.top + 24 + ((i * 97 + 31) % (ARENA_H - 48)); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y - 8); ctx.moveTo(x, y); ctx.lineTo(x + 1, y - 10); ctx.moveTo(x, y); ctx.lineTo(x + 6, y - 7); ctx.stroke(); }
    // hoof / boot prints
    ctx.fillStyle = 'rgba(110, 66, 28, 0.13)'; for (let i = 0; i < 12; i += 1) { const x = 180 + i * 27, y = 540 - i * 11; ctx.beginPath(); ctx.ellipse(x, y, 5, 2.4, -0.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + 11, y - 3, 5, 2.4, -0.4, 0, TAU); ctx.fill(); }
    ctx.restore();
    // wooden fence around arena
    const fenceY1 = A.top - 14, fenceY2 = A.bottom + 14, fenceX1 = A.left - 14, fenceX2 = A.right + 14; ctx.save(); ctx.lineCap = 'round';
    const rails = [[fenceX1, fenceY1, fenceX2, fenceY1], [fenceX1, fenceY2, fenceX2, fenceY2], [fenceX1, fenceY1, fenceX1, fenceY2], [fenceX2, fenceY1, fenceX2, fenceY2]];
    for (const [x1, y1, x2, y2] of rails) { ctx.strokeStyle = '#5b3214'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.strokeStyle = '#b97836'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.strokeStyle = 'rgba(253, 230, 138, 0.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x1, y1 - 1.5); ctx.lineTo(x2, y2 - 1.5); ctx.stroke(); }
    const post = (x, y) => { ctx.fillStyle = '#4a2810'; ctx.beginPath(); ctx.arc(x + 1, y + 2, 7.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#a86a2d'; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#d99a54'; ctx.beginPath(); ctx.arc(x - 1.5, y - 2, 3, 0, TAU); ctx.fill(); };
    for (let x = fenceX1; x <= fenceX2 + 1; x += 50) { post(x, fenceY1); post(x, fenceY2); } for (let y = fenceY1 + 42; y < fenceY2; y += 50) { post(fenceX1, y); post(fenceX2, y); }
    // corner sign-like knots
    ctx.restore();
  }
  function drawCactus(c, now) {
    const sway = Math.sin(now / 700 + c.x) * 0.03; ctx.save(); ctx.translate(c.x, c.y);
    ctx.fillStyle = 'rgba(44, 24, 10, 0.28)'; ctx.beginPath(); ctx.ellipse(4, 6, c.r + 4, c.r * 0.82, 0, 0, TAU); ctx.fill();
    // arms
    for (const side of [-1, 1]) { const ax = side * c.r * 0.72, ay = -c.r * 0.25 + side * 3; ctx.fillStyle = '#2f7d32'; ctx.beginPath(); ctx.arc(ax, ay, c.r * 0.4, 0, TAU); ctx.fill(); ctx.strokeStyle = '#1d4d20'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(ax - 2, ay - 3, c.r * 0.16, 0, TAU); ctx.fill(); }
    // body
    const g = ctx.createRadialGradient(-c.r * 0.35, -c.r * 0.4, 2, 0, 0, c.r); g.addColorStop(0, '#86efac'); g.addColorStop(0.4, '#4ade80'); g.addColorStop(0.8, '#15803d'); g.addColorStop(1, '#0f4c24'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, c.r, 0, TAU); ctx.fill(); ctx.strokeStyle = '#14532d'; ctx.lineWidth = 2.5; ctx.stroke();
    // ribs
    ctx.save(); ctx.rotate(sway); ctx.strokeStyle = 'rgba(21, 83, 45, 0.55)'; ctx.lineWidth = 1.6; for (let i = -1; i <= 1; i += 1) { ctx.beginPath(); ctx.moveTo(i * c.r * 0.38, -c.r * 0.8); ctx.quadraticCurveTo(i * c.r * 0.5, 0, i * c.r * 0.38, c.r * 0.8); ctx.stroke(); } ctx.restore();
    // flower + spines
    ctx.fillStyle = '#f472b6'; for (let i = 0; i < 5; i += 1) { const a = i * TAU / 5; ctx.beginPath(); ctx.arc(Math.cos(a) * 4.2, -c.r * 0.52 + Math.sin(a) * 4.2, 3, 0, TAU); ctx.fill(); } ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -c.r * 0.52, 2.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#dcfce7'; ctx.lineWidth = 1.1; for (let i = 0; i < 8; i += 1) { const a = i * TAU / 8 + 0.2, r1 = c.r - 1, r2 = c.r + 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); ctx.stroke(); }
    ctx.restore();
  }
  function drawCrate(c) {
    const s = c.r * 1.58; ctx.save(); ctx.translate(c.x, c.y);
    ctx.fillStyle = 'rgba(44, 24, 10, 0.3)'; ctx.beginPath(); ctx.ellipse(4, 6, s * 0.64, s * 0.52, 0.05, 0, TAU); ctx.fill();
    const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2); g.addColorStop(0, '#f2c078'); g.addColorStop(0.5, '#c9843c'); g.addColorStop(1, '#8b4f1d'); rr(-s / 2, -s / 2, s, s, 5); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#5c3111'; ctx.lineWidth = 3; ctx.stroke();
    // inner planks
    ctx.strokeStyle = 'rgba(92, 49, 17, 0.55)'; ctx.lineWidth = 1.3; for (let i = 1; i <= 3; i += 1) { const y = -s / 2 + i * s / 4; ctx.beginPath(); ctx.moveTo(-s / 2 + 2, y); ctx.lineTo(s / 2 - 2, y); ctx.stroke(); }
    // diagonal braces
    ctx.strokeStyle = '#7a4218'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-s / 2 + 4, -s / 2 + 4); ctx.lineTo(s / 2 - 4, s / 2 - 4); ctx.moveTo(s / 2 - 4, -s / 2 + 4); ctx.lineTo(-s / 2 + 4, s / 2 - 4); ctx.stroke(); ctx.strokeStyle = 'rgba(254, 240, 138, 0.42)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-s / 2 + 5, -s / 2 + 4); ctx.lineTo(s / 2 - 5, -s / 2 + 4); ctx.stroke();
    // metal corners
    ctx.fillStyle = '#fbbf24'; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * (s / 2 - 5), sy * (s / 2 - 5), 2.6, 0, TAU); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.restore();
  }
  function drawGunslinger(e, isPlayer, angle, now) {
    const color = isPlayer ? '#0ea5e9' : '#dc2626', dark = isPlayer ? '#075985' : '#7f1d1d', light = isPlayer ? '#bae6fd' : '#fecaca';
    ctx.save(); ctx.translate(e.x, e.y);
    ctx.fillStyle = 'rgba(44, 24, 10, 0.32)'; ctx.beginPath(); ctx.ellipse(3, 5, 16, 12, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.rotate(angle);
    // rifle / revolver barrel
    ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 5.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(27, 0); ctx.stroke(); ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(10, -1); ctx.lineTo(25, -1); ctx.stroke(); ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.ellipse(10, 0, 5.5, 4, 0, 0, TAU); ctx.fill();
    if (now < state.muzzle[isPlayer ? 'player' : 'rival']) { const mf = Math.max(0, state.muzzle[isPlayer ? 'player' : 'rival'] - now) / 70; ctx.fillStyle = `rgba(253, 224, 71, ${(0.85 * mf).toFixed(3)})`; ctx.beginPath(); ctx.moveTo(28, -7 * mf - 1); ctx.lineTo(44 + 8 * mf, 0); ctx.lineTo(28, 7 * mf + 1); ctx.closePath(); ctx.fill(); ctx.fillStyle = `rgba(255, 255, 255, ${(0.9 * mf).toFixed(3)})`; ctx.beginPath(); ctx.arc(31, 0, 3 + 2 * mf, 0, TAU); ctx.fill(); }
    ctx.restore();
    // hat brim
    const brim = ctx.createRadialGradient(-4, -5, 2, 0, 0, 17); brim.addColorStop(0, light); brim.addColorStop(0.35, color); brim.addColorStop(1, dark); ctx.fillStyle = brim; ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill(); ctx.strokeStyle = isPlayer ? '#fef3c7' : '#450a0a'; ctx.lineWidth = 2.2; ctx.stroke();
    // crown
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, TAU); ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = light; ctx.beginPath(); ctx.arc(-2.4, -2.8, 3.2, 0, TAU); ctx.fill();
    // hat band and badge
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 10.6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, 0, 2.1, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawBullets(c) {
    for (const b of c.bullets) { const col = b.owner === 'player' ? '#38bdf8' : '#fb7185', core = b.owner === 'player' ? '#fef9c3' : '#fff7ed'; const tx = b.x - b.vx * 0.05, ty = b.y - b.vy * 0.05; ctx.save(); const tg = ctx.createLinearGradient(tx, ty, b.x, b.y); tg.addColorStop(0, 'rgba(255,255,255,0)'); tg.addColorStop(1, col); ctx.strokeStyle = tg; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.shadowColor = col; ctx.shadowBlur = 9; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = core; ctx.beginPath(); ctx.arc(b.x - b.vx * 0.003, b.y - b.vy * 0.003, 2.2, 0, TAU); ctx.fill(); ctx.restore(); }
  }
  function drawReticle(c) {
    const p = c.player, aim = c.aim; if (c.phase !== 'playing' || c.roundDelay > 0) return;
    if (c.autoAim) { ctx.save(); ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.moveTo(p.x + aim.x * 22, p.y + aim.y * 22); ctx.lineTo(p.x + aim.x * 74, p.y + aim.y * 74); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = 'rgba(186, 230, 253, 0.8)'; ctx.beginPath(); ctx.arc(p.x + aim.x * 78, p.y + aim.y * 78, 2.6, 0, TAU); ctx.fill(); ctx.restore(); }
    else if (state.pointerWorld) { const ptr = state.pointerWorld, x = clamp(ptr.x, A.left + 6, A.right - 6), y = clamp(ptr.y, A.top + 6, A.bottom - 6); ctx.save(); ctx.strokeStyle = 'rgba(254, 240, 138, 0.95)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x - 5, y); ctx.moveTo(x + 5, y); ctx.lineTo(x + 14, y); ctx.moveTo(x, y - 14); ctx.lineTo(x, y - 5); ctx.moveTo(x, y + 5); ctx.lineTo(x, y + 14); ctx.stroke(); ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, TAU); ctx.fill(); ctx.restore(); }
  }
  function drawHeader(c) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#2f1206'); hd.addColorStop(0.55, '#7c2d12'); hd.addColorStop(1, '#2f1206'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#f59e0b'); line.addColorStop(0.5, '#fde047'); line.addColorStop(1, '#f59e0b'); ctx.fillStyle = line; ctx.fillRect(0, HH - 3, W, 3);
    // rope-like top edge
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([7, 6]); ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(W, 4); ctx.stroke(); ctx.setLineDash([]);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#f59e0b'; ctx.shadowBlur = 12; ctx.fillStyle = '#fef08a'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('gunfight.logo'), 20, 22); ctx.restore(); ctx.fillStyle = 'rgba(254, 215, 170, 0.95)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('gunfight.logoSub'), 21, 44);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('gunfight.headerGoal'), { target: c.pointsToWin, player: c.playerPoints, rival: c.rivalPoints }), 360, 16);
    for (let i = 0; i < c.pointsToWin; i += 1) { const px = 360 - 26 - i * 13, rx = 360 + 26 + i * 13; ctx.fillStyle = i < c.playerPoints ? '#38bdf8' : 'rgba(186, 230, 253, 0.16)'; ctx.beginPath(); ctx.arc(px, 38, 4.6, 0, TAU); ctx.fill(); if (i < c.playerPoints) { ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1.2; ctx.stroke(); } ctx.fillStyle = i < c.rivalPoints ? '#fb7185' : 'rgba(254, 202, 202, 0.16)'; ctx.beginPath(); ctx.arc(rx, 38, 4.6, 0, TAU); ctx.fill(); if (i < c.rivalPoints) { ctx.strokeStyle = '#ffe4e6'; ctx.lineWidth = 1.2; ctx.stroke(); } }
    ctx.textAlign = 'right'; ctx.fillStyle = '#fef3c7'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('gunfight.headerScore'), { score: c.score }), W - 20, 18); ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 9px "Trebuchet MS", sans-serif'; ctx.fillText('★', W - 20, 38);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.7); ctx.font = `${p.big ? '900 24px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(44, 24, 10, 0.96)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 220); const w = 540, h = 86, x = (W - w) / 2, y = 244; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(44, 24, 10, 0.94)'; ctx.fill(); ctx.strokeStyle = state.banner.style === 'lost' ? 'rgba(248, 113, 113, 0.95)' : state.banner.style === 'win' ? 'rgba(134, 239, 172, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.style === 'lost' ? '#ef4444' : state.banner.style === 'win' ? '#4ade80' : '#fbbf24'; ctx.shadowBlur = 15; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 25px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 230, 138, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game, c = Core.counts(g); ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); drawBackdrop();
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    for (const cov of c.covers) { if (cov.type === 'cactus') drawCactus(cov, now); else drawCrate(cov); }
    const rivalAngle = Math.atan2(c.player.y - c.rival.y, c.player.x - c.rival.x); const playerAngle = Math.atan2(c.aim.y, c.aim.x);
    drawReticle(c); drawGunslinger(c.rival, false, rivalAngle, now); drawGunslinger(c.player, true, playerAngle, now); drawBullets(c); drawEffects(); ctx.restore(); drawHeader(c); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.36, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function statusMessage() { const g = state.game, c = Core.counts(g); if (g.phase === 'ready') return t('gunfight.readyStatus'); if (g.phase === 'won') return format(t('gunfight.wonStatus'), { player: g.playerPoints, rival: g.rivalPoints, score: g.score }); if (g.phase === 'lost') return format(t('gunfight.lostStatus'), { player: g.playerPoints, rival: g.rivalPoints, score: g.score }); if (g.roundDelay > 0) return format(t('gunfight.pointStatus'), { player: g.playerPoints, rival: g.rivalPoints }); return format(t('gunfight.playingStatus'), { target: g.pointsToWin, player: g.playerPoints, rival: g.rivalPoints, score: g.score }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing'; [[btnUp, ptrUp.size > 0], [btnDown, ptrDown.size > 0], [btnLeft, ptrLeft.size > 0], [btnRight, ptrRight.size > 0]].forEach(([b, act]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', playing && act); } }); if (fireBtn) { fireBtn.disabled = !playing; fireBtn.classList.toggle('is-active', playing && (keyFire || ptrFire.size > 0)); } }
  function renderStats() {
    const g = state.game, c = Core.counts(g); updateButtons(); scoreEl.textContent = String(c.score); youEl.textContent = String(c.playerPoints); rivalEl.textContent = String(c.rivalPoints); targetEl.textContent = String(c.pointsToWin);
    aimEl.textContent = t(c.autoAim ? 'gunfight.aimAuto' : 'gunfight.aimManual'); aimEl.className = c.autoAim ? 'is-calm' : 'is-warn';
    if (g.phase === 'ready') { duelEl.textContent = t('gunfight.duelReady'); duelEl.className = 'is-calm'; } else if (g.phase === 'playing') { if (g.roundDelay > 0) { duelEl.textContent = t('gunfight.duelPoint'); duelEl.className = 'is-warn'; } else { duelEl.textContent = t('gunfight.duelLive'); duelEl.className = 'is-calm'; } } else { duelEl.textContent = t('gunfight.duelOver'); duelEl.className = 'is-warn'; }
    const cooling = g.phase === 'playing' && (g.roundDelay > 0 || g.cooldown > 0); if (g.phase === 'playing') { fireEl.textContent = t(cooling ? 'gunfight.fireCooling' : 'gunfight.fireReady'); fireEl.className = cooling ? 'is-warn' : 'is-calm'; } else if (g.phase === 'ready') { fireEl.textContent = t('gunfight.fireReady'); fireEl.className = 'is-calm'; } else { fireEl.textContent = t('gunfight.fireOff'); fireEl.className = ''; }
    bestEl.textContent = state.best === null ? t('gunfight.bestNone') : format(t('gunfight.bestLine'), { best: state.best });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', log = state.game.log, len = log.length, last = log[len - 1], sig = lang + '|' + len + '|' + (last ? last.key + JSON.stringify(last.values || {}) : ''); if (state.logSig === sig) return; state.logSig = sig; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('gunfight.logReady'); logEl.appendChild(p); return; }
    log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('gunfight.readyTitle'); journeyText.textContent = t('gunfight.readyText'); journeyNext.textContent = t('gunfight.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('gunfight.readyTitle'); journeyText.textContent = t('gunfight.readyText'); journeyNext.textContent = t('gunfight.startRun'); }
    else { const won = g.phase === 'won'; journeyTitle.textContent = t(won ? 'gunfight.wonTitle' : 'gunfight.lostTitle'); journeyText.textContent = format(t(won ? 'gunfight.wonText' : 'gunfight.lostText'), { player: g.playerPoints, rival: g.rivalPoints, score: g.score, best }); journeyNext.textContent = t('gunfight.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed, gravity, size) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 150) * (0.35 + Math.random()); state.particles.push({ x: clamp(x, A.left, A.right), y: clamp(y, A.top, A.bottom), vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 * (0.5 + Math.random() * 0.6), maxLife: 0.5, color, size: (size || 2.6) * (0.6 + Math.random()), gravity: gravity === undefined ? 140 : gravity }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 120, W - 120), y: clamp(y, HH + 34, H - 28), text, color: color || '#fef08a', life: life || 0.95, maxLife: life || 0.95, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.42, maxLife: maxLife || 0.42, radius: radius || 10, speed: speed || 160 }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 160) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 24 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'shot') { state.muzzle[ev.owner] = now + 70; burst(ev.x, ev.y, ev.owner === 'player' ? '#fef08a' : '#fecaca', 4, 80, 20, 2.2); }
      else if (ev.type === 'coverHit') { const col = ev.cover === 'crate' ? '#fbbf24' : '#4ade80'; burst(ev.x, ev.y, col, 8, 130, 120, 2.6); burst(ev.x, ev.y, '#fff7ed', 4, 90, 90, 1.8); ring(ev.x, ev.y, 'rgba(253, 230, 138, ALPHA)', 0.3, 8, 120); }
      else if (ev.type === 'hit') { const byPlayer = ev.by === 'player', col = byPlayer ? '#38bdf8' : '#fb7185', x = clamp(ev.x, 90, W - 90), y = clamp(ev.y, HH + 40, H - 40); burst(x, y, col, 24, 220, 140, 3.2); burst(x, y, '#fff7ed', 10, 150, 100, 2.2); ring(x, y, byPlayer ? 'rgba(56, 189, 248, ALPHA)' : 'rgba(251, 113, 133, ALPHA)', 0.5, 16, 200); popup(x, y - 36, t(byPlayer ? 'gunfight.popupPlayerPoint' : 'gunfight.popupRivalPoint'), byPlayer ? '#fde047' : '#fecaca', true, 1.0); state.banner = { title: t(byPlayer ? 'gunfight.roundBannerPlayer' : 'gunfight.roundBannerRival'), sub: format(t('gunfight.roundBannerSub'), { player: ev.player, rival: ev.rival }), until: now + 1080, style: byPlayer ? 'win' : 'lost' }; state.flashUntil = now + 190; state.flashColor = byPlayer ? 'rgba(253, 224, 71, 0.22)' : 'rgba(248, 113, 113, 0.28)'; state.shakeUntil = now + 220; }
      else if (ev.type === 'roundStart') { state.muzzle.player = 0; state.muzzle.rival = 0; }
      else if (ev.type === 'matchEnd') { syncBest(ev.score); state.banner = { title: t(ev.won ? 'gunfight.winBanner' : 'gunfight.loseBanner'), sub: format(t('gunfight.endBannerSub'), { player: ev.playerPoints, rival: ev.rivalPoints, score: ev.score }), until: now + 4200, style: ev.won ? 'win' : 'lost' }; state.flashUntil = now + 240; state.flashColor = ev.won ? 'rgba(134, 239, 172, 0.24)' : 'rgba(248, 113, 113, 0.3)'; renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { keysDown.clear(); ptrUp.clear(); ptrDown.clear(); ptrLeft.clear(); ptrRight.clear(); ptrFire.clear(); keyFire = false; state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setMove(state.game, 0, 0); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') { const mv = moveVector(); Core.setMove(g, mv.x, mv.y); if (keyFire || ptrFire.size > 0) Core.fire(g); state.acc += delta; let steps = 0; while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; } if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; updateButtons(); } else { state.acc = 0; updateButtons(); }
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.muzzle = { player: 0, rival: 0 }; state.logSig = null; state.pointerWorld = null; state.banner = { title: t('gunfight.duelBanner'), sub: t('gunfight.duelBannerSub'), until: now + 1500, style: 'normal' }; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  const DIR_KEYS = { ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    if (key === ' ') { event.preventDefault(); keyFire = true; Core.fire(state.game); updateButtons(); return; }
    if (DIR_KEYS[key]) { event.preventDefault(); keysDown.add(key); }
  });
  document.addEventListener('keyup', (event) => { const key = keyName(event.key); if (key === ' ') { keyFire = false; updateButtons(); } else if (DIR_KEYS[key]) keysDown.delete(key); });
  window.addEventListener('blur', () => { clearInput(); updateButtons(); });
  function bindHold(btn, set, afterDown) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; set.add(event.pointerId); if (afterDown) afterDown(); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (set.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); }
  bindHold(btnUp, ptrUp); bindHold(btnDown, ptrDown); bindHold(btnLeft, ptrLeft); bindHold(btnRight, ptrRight); bindHold(fireBtn, ptrFire, () => { Core.fire(state.game); });
  function worldPoint(event) { const rect = canvas.getBoundingClientRect(); return { x: (event.clientX - rect.left) * W / rect.width, y: (event.clientY - rect.top) * H / rect.height }; }
  function aimFromPointer(event) { const pt = worldPoint(event), s = state.game; state.pointerWorld = pt; return Core.setAim(s, pt.x - s.player.x, pt.y - s.player.y); }
  canvas.addEventListener('pointermove', (event) => { if (state.game.phase === 'playing') aimFromPointer(event); });
  canvas.addEventListener('pointerdown', (event) => { canvas.focus({ preventScroll: true }); if (state.game.phase !== 'playing') return; event.preventDefault(); if (aimFromPointer(event)) Core.fire(state.game); updateButtons(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  document.addEventListener('languagechange', () => { state.logSig = null; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.GunFightGame = { getState: () => state.game, getBest: () => state.best };
})();
