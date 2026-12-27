(function () {
  const Core = window.ChuckieCore; if (!Core) return;
  const canvas = document.getElementById('chuckie-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('chuckie-journey'), journeyTitle = $('chuckie-journey-title'), journeyText = $('chuckie-journey-text'), journeyNext = $('chuckie-journey-next');
  const logEl = $('chuckie-log'), statusDot = $('chuckie-status-dot'), statusText = $('chuckie-status-text');
  const scoreEl = $('chuckie-score'), livesEl = $('chuckie-lives'), levelEl = $('chuckie-level'), eggsEl = $('chuckie-eggs');
  const coopEl = $('chuckie-coop'), henEl = $('chuckie-hen-status'), liftEl = $('chuckie-lift-status'), bestEl = $('chuckie-best'), newButton = $('chuckie-new');
  const dirButtons = { up: $('chuckie-up'), down: $('chuckie-down'), left: $('chuckie-left'), right: $('chuckie-right') };
  const W = Core.W, H = Core.H, HH = Core.HEADER_H, FLOORS = Core.FLOORS, LADDERS = Core.LADDERS, LX = Core.LIFT_X, EGG_TOTAL = Core.EGG_TOTAL, MAX_LEVEL = Core.MAX_LEVEL;
  const TAU = Math.PI * 2, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-chuckie-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hudTimer: 0, particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1 };
  const keyDirs = new Map(), pointerDirs = new Map();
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
  function activeDirs() { const out = new Set(); keyDirs.forEach((d) => out.add(d)); pointerDirs.forEach((d) => out.add(d)); return out; }
  function currentInput() { const d = activeDirs(); return { left: d.has('left'), right: d.has('right'), up: d.has('up'), down: d.has('down') }; }
  function coopName(g) { return t('chuckie.coop' + g.level); }
  function henStatus(g) { const h = g.hen; return h.returning ? ['henReturning', 'is-warn'] : h.active ? ['henAwake', 'is-bad'] : ['henAsleep', 'is-calm']; }

  function drawBackground(now) {
    const bg = ctx.createLinearGradient(0, HH, 0, H); bg.addColorStop(0, '#3b1e12'); bg.addColorStop(0.55, '#2a150e'); bg.addColorStop(1, '#190d09'); ctx.fillStyle = bg; ctx.fillRect(0, HH, W, H - HH);
    // vertical planks
    for (let x = 0; x < W; x += 48) { ctx.fillStyle = (x / 48) % 2 === 0 ? 'rgba(255, 214, 165, 0.035)' : 'rgba(0, 0, 0, 0.08)'; ctx.fillRect(x, HH, 46, H - HH); ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 47, HH); ctx.lineTo(x + 47, H); ctx.stroke(); }
    // warm lantern glows
    for (const [gx, gy] of [[120, 96], [600, 96]]) { const gl = ctx.createRadialGradient(gx, gy, 3, gx, gy, 120); gl.addColorStop(0, 'rgba(253, 224, 71, 0.20)'); gl.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(gx, gy, 120, 0, TAU); ctx.fill(); }
    // straw scatter on bottom floor
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.25)'; ctx.lineWidth = 1.6; for (let i = 0; i < 26; i += 1) { const sx = (i * 97 + 31) % (W - 20) + 10, sy = FLOORS[6] + 12 + (i * 13) % 16; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 8 + (i % 4) * 2, sy - 2); ctx.stroke(); }
  }
  function drawLadder(l, now) {
    const y1 = FLOORS[l.upper], y2 = FLOORS[l.lower]; ctx.save(); ctx.lineCap = 'round';
    for (const dx of [-8, 8]) { ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 5.5; ctx.beginPath(); ctx.moveTo(l.x + dx, y1); ctx.lineTo(l.x + dx, y2); ctx.stroke(); ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(l.x + dx, y1); ctx.lineTo(l.x + dx, y2); ctx.stroke(); }
    for (let y = y1 + 9; y < y2 - 4; y += 11) { ctx.strokeStyle = '#78350f'; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(l.x - 9, y); ctx.lineTo(l.x + 9, y); ctx.stroke(); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(l.x - 8, y - 0.6); ctx.lineTo(l.x + 8, y - 0.6); ctx.stroke(); }
    ctx.restore();
  }
  function drawFloors() {
    FLOORS.forEach((fy, i) => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'; ctx.fillRect(18, fy + 10, W - 36, 8);
      const g = ctx.createLinearGradient(0, fy, 0, fy + 12); g.addColorStop(0, '#fbbf24'); g.addColorStop(0.35, '#b45309'); g.addColorStop(1, '#5b250d'); rr(16, fy, W - 32, 12, 4); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#3b1a0c'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = 'rgba(59, 26, 12, 0.5)'; ctx.lineWidth = 1; for (let x = 42 + (i % 2) * 14; x < W - 36; x += 38) { ctx.beginPath(); ctx.moveTo(x, fy + 1); ctx.lineTo(x, fy + 11); ctx.stroke(); }
      ctx.fillStyle = '#fde68a'; for (const [rx, ry] of [[26, fy + 3], [W - 26, fy + 3]]) { ctx.beginPath(); ctx.arc(rx, ry, 2, 0, TAU); ctx.fill(); }
    });
  }
  function drawNest(now) {
    const nx = Core.NEST_X, ny = FLOORS[0]; ctx.save(); ctx.translate(nx, ny);
    ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.ellipse(0, 4, 44, 13, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.ellipse(0, -1, 38, 11, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; for (let i = 0; i < 11; i += 1) { const a = Math.PI + (i / 10) * Math.PI; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 34, -1 + Math.sin(a) * 10); ctx.lineTo(Math.cos(a) * 43, 2 + Math.sin(a) * 11); ctx.stroke(); }
    ctx.fillStyle = 'rgba(253, 230, 138, 0.22)'; ctx.beginPath(); ctx.ellipse(0, -2, 30, 7, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  function drawLift(g, now) {
    const l = g.lift, x = l.x, y = l.y;
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, HH + 8); ctx.lineTo(x, y - 6); ctx.stroke();
    ctx.fillStyle = '#64748b'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, HH + 16, 8, 0, TAU); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(x - 4, HH + 16); ctx.lineTo(x + 4, HH + 16); ctx.moveTo(x, HH + 12); ctx.lineTo(x, HH + 20); ctx.stroke();
    ctx.save(); ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 10; const lg = ctx.createLinearGradient(0, y - 7, 0, y + 10); lg.addColorStop(0, '#bae6fd'); lg.addColorStop(0.45, '#38bdf8'); lg.addColorStop(1, '#0369a1'); rr(x - 24, y - 6, 48, 15, 5); ctx.fillStyle = lg; ctx.fill(); ctx.strokeStyle = '#082f49'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#0c4a6e'; for (const ox of [-15, -5, 5, 15]) { ctx.beginPath(); ctx.arc(x + ox, y + 1.5, 2, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#e0f2fe'; ctx.font = '900 8px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(l.dir < 0 ? '▲' : '▼', x, y + 22);
    // cable carriage arrow glow
    ctx.fillStyle = 'rgba(125, 211, 252, 0.18)'; ctx.beginPath(); ctx.arc(x, y + 1, 32 + Math.sin(now / 300) * 2, 0, TAU); ctx.fill();
  }
  function drawEgg(x, y, squash) {
    ctx.save(); ctx.translate(x, y); ctx.scale(squash || 1, 1);
    const g = ctx.createRadialGradient(-2, -3, 1, 0, 0, 10); g.addColorStop(0, '#fffbeb'); g.addColorStop(0.55, '#fef3c7'); g.addColorStop(1, '#d6b77a'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 7, 9.5, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'; ctx.beginPath(); ctx.ellipse(-2.2, -3.4, 1.5, 2.4, -0.5, 0, TAU); ctx.fill(); ctx.restore();
  }
  function drawFarmer(g, now) {
    const p = g.player, blink = p.invuln > 0 && Math.floor(now / 80) % 2 === 0;
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 1, 14, 4, 0, 0, TAU); ctx.fill();
    if (blink) ctx.globalAlpha = 0.5;
    if (p.state === 'ladder') { ctx.fillStyle = '#fbbf24'; ctx.fillRect(-10, -8, 5, 10); ctx.fillRect(5, -8, 5, 10); }
    ctx.fillStyle = '#1e3a8a'; ctx.fillRect(-9, -12, 7, 12); ctx.fillRect(2, -12, 7, 12);
    ctx.fillStyle = '#78350f'; ctx.fillRect(-10, -2, 9, 4); ctx.fillRect(1, -2, 9, 4);
    const body = ctx.createLinearGradient(0, -34, 0, -10); body.addColorStop(0, '#4ade80'); body.addColorStop(1, '#15803d'); rr(-11, -33, 22, 23, 6); ctx.fillStyle = body; ctx.fill(); ctx.strokeStyle = '#052e16'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-2, -32, 4, 12);
    ctx.fillStyle = '#86efac'; rr(-8, -30, 5, 4, 1.5); ctx.fill(); rr(3, -30, 5, 4, 1.5); ctx.fill();
    ctx.fillStyle = '#fcd34d'; ctx.beginPath(); ctx.arc(0, -42, 9.5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(p.facing * 2, -45, 7.5, Math.PI, TAU); ctx.fill(); ctx.fillStyle = '#16a34a'; rr(-9.5, -50, 19, 5, 2.5); ctx.fill(); ctx.strokeStyle = '#052e16'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillRect(p.facing * 4 - 2, -47, 8, 2.5);
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(p.facing * 3 - 2, -41, 1.4, 0, TAU); ctx.arc(p.facing * 3 + 3, -41, 1.4, 0, TAU); ctx.fill(); ctx.fillStyle = '#fca5a5'; ctx.beginPath(); ctx.arc(-5, -38.5, 2, 0, TAU); ctx.arc(5, -38.5, 2, 0, TAU); ctx.fill();
    ctx.restore();
    if (p.invuln > 0) { ctx.save(); ctx.strokeStyle = 'rgba(103, 232, 249, 0.9)'; ctx.setLineDash([6, 5]); ctx.lineWidth = 2; ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.ellipse(p.x, p.y - 22, 24, 32, 0, now / 250, now / 250 + TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
  }
  function drawDuck(g, now) {
    const d = g.duck, x = d.x, y = d.y, dir = d.facing || 1, walk = Math.sin(now / 110) * 2 + (d.state === 'ladder' ? -2 : 0);
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(0, 1, 22, 5, 0, 0, TAU); ctx.fill();
    ctx.scale(dir, 1);
    ctx.fillStyle = '#f97316'; ctx.fillRect(-8, -3, 6, 4); ctx.fillRect(5, -3, 6, 4);
    const bg = ctx.createLinearGradient(0, -36, 0, -6); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.65, '#f8fafc'); bg.addColorStop(1, '#cbd5e1'); ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(-2, -20, 24, 15, -0.08, 0, TAU); ctx.fill(); ctx.strokeStyle = '#334155'; ctx.lineWidth = 2; ctx.stroke();
    // wing
    ctx.save(); ctx.translate(-6, -21); ctx.rotate(Math.sin(now / 130) * 0.18); ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(4, -6); ctx.quadraticCurveTo(-18, -12, -21, 2); ctx.quadraticCurveTo(-7, 10, 9, 5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    // tail
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(-20, -24); ctx.lineTo(-36, -30 + walk); ctx.lineTo(-24, -15); ctx.closePath(); ctx.fill(); ctx.stroke();
    // neck & head
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(10, -29); ctx.quadraticCurveTo(22, -44, 18, -52); ctx.lineTo(32, -52); ctx.quadraticCurveTo(28, -35, 24, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(25, -55, 11, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(34, -57); ctx.lineTo(49, -52); ctx.lineTo(34, -48); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(29, -59, 2, 0, TAU); ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(25, -64); ctx.lineTo(34, -61); ctx.stroke();
    ctx.restore();
  }
  function drawHen(g, now) {
    const h = g.hen, x = h.x, y = h.y, resting = !h.active && !h.returning, dir = resting ? -1 : (h.facing || -1);
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 1, 14, 4, 0, 0, TAU); ctx.fill();
    ctx.scale(dir, 1);
    if (resting) ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(-5, -2, 4, 3); ctx.fillRect(3, -2, 4, 3);
    const bg = ctx.createLinearGradient(0, -24, 0, -4); bg.addColorStop(0, '#d97706'); bg.addColorStop(1, '#7c2d12'); ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(-1, -13, 16, 10, -0.08, 0, TAU); ctx.fill(); ctx.strokeStyle = '#431407'; ctx.lineWidth = 1.7; ctx.stroke();
    ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.moveTo(-14, -16); ctx.lineTo(-25, -21 + Math.sin(now / 140) * 2); ctx.lineTo(-17, -9); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.moveTo(7, -19); ctx.quadraticCurveTo(15, -29, 12, -34); ctx.lineTo(20, -34); ctx.quadraticCurveTo(18, -24, 15, -13); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(16, -36, 7, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(14, -43, 2.2, 0, TAU); ctx.arc(18, -44, 2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.moveTo(22, -37); ctx.lineTo(30, -34); ctx.lineTo(22, -32); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(18, -38, 1.3, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawHeader(g) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#2a1208'); hd.addColorStop(0.55, '#6b2c12'); hd.addColorStop(1, '#2a1208'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH);
    const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#fbbf24'); line.addColorStop(0.5, '#fde68a'); line.addColorStop(1, '#fb923c'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.save(); ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 10; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fef3c7'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('chuckie.logo'), 20, 21); ctx.restore();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(253, 186, 116, 0.92)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('chuckie.logoSub'), 21, 43);
    const bx = 226, bw = 270, by = 39, bh = 10, ratio = clamp(g.collected / EGG_TOTAL, 0, 1);
    ctx.fillStyle = '#fde68a'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'left'; ctx.fillText(format(t('chuckie.headerGoal'), { coop: g.level, max: MAX_LEVEL, collected: g.collected, total: EGG_TOTAL }), bx, 26);
    rr(bx, by, bw, bh, 5); ctx.fillStyle = 'rgba(255, 237, 213, 0.16)'; ctx.fill();
    if (ratio > 0) { rr(bx, by, Math.max(5, bw * ratio), bh, 5); const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, '#fbbf24'); pg.addColorStop(1, '#fef3c7'); ctx.fillStyle = pg; ctx.fill(); }
    for (let i = 0; i < EGG_TOTAL; i += 1) { ctx.fillStyle = i < g.collected ? '#fef3c7' : 'rgba(255, 237, 213, 0.22)'; ctx.beginPath(); ctx.ellipse(bx + 8 + i * ((bw - 16) / (EGG_TOTAL - 1)), 32.5, 2.2, 2.8, 0, 0, TAU); ctx.fill(); }
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('chuckie.headerScore'), { score: g.score }), W - 20, 12);
    ctx.fillStyle = '#fbcfe8'; ctx.fillText(format(t('chuckie.headerCoop'), { coop: g.level, max: MAX_LEVEL }), W - 20, 26);
    ctx.fillStyle = '#bbf7d0'; ctx.fillText(format(t('chuckie.headerLives'), { lives: g.lives }), W - 20, 40);
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 590, h = 86, x = (W - w) / 2, y = 258;
    rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(31, 15, 8, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(251, 113, 133, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#fb7185' : '#fbbf24'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color; ctx.font = `${p.big ? '900 24px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(20, 8, 4, 0.95)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(now);
    LADDERS.forEach((l) => drawLadder(l, now));
    drawNest(now); drawLift(g, now); drawFloors();
    g.eggs.forEach((e) => { if (!e.collected) drawEgg(e.x, e.y, 1); });
    drawHen(g, now); drawDuck(g, now); drawFarmer(g, now);
    drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.5, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('chuckie.readyStatus');
    if (g.phase === 'won') return t('chuckie.wonStatus');
    if (g.phase === 'lost') return t('chuckie.lostStatus');
    return format(t('chuckie.playingStatus'), { level: g.level, max: MAX_LEVEL, name: coopName(g), left: EGG_TOTAL - g.collected, lives: g.lives });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, hs = henStatus(g);
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); levelEl.textContent = `${g.level} / ${MAX_LEVEL}`; eggsEl.textContent = `${g.collected} / ${EGG_TOTAL}`;
    coopEl.textContent = coopName(g); henEl.textContent = t('chuckie.' + hs[0]); henEl.className = hs[1]; liftEl.textContent = t(g.lift.dir < 0 ? 'chuckie.liftUp' : 'chuckie.liftDown');
    bestEl.textContent = state.best === null ? t('chuckie.bestNone') : format(t('chuckie.bestLine'), { best: state.best });
  }
  function updateButtons() { const playing = state.game.phase === 'playing', dirs = activeDirs(); Object.keys(dirButtons).forEach((k) => { if (dirButtons[k]) { dirButtons[k].disabled = !playing; dirButtons[k].classList.toggle('is-active', dirs.has(k)); } }); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', len = state.game.log.length; if (state.logLang === lang && state.logLength === len) return;
    state.logLang = lang; state.logLength = len; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('chuckie.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; const vals = en.key === 'chuckie.levelStart' ? Object.assign({}, en.values, { name: t('chuckie.coop' + en.values.level) }) : (en.values || {}); p.textContent = format(t(en.key), vals); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('chuckie.readyTitle'); journeyText.textContent = t('chuckie.readyText'); journeyNext.textContent = t('chuckie.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('chuckie.readyTitle'); journeyText.textContent = t('chuckie.readyText'); journeyNext.textContent = t('chuckie.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('chuckie.wonTitle'); journeyText.textContent = format(t('chuckie.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('chuckie.playAgain'); }
    else { journeyTitle.textContent = t('chuckie.lostTitle'); journeyText.textContent = format(t('chuckie.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('chuckie.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); updateButtons(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, n, speed, opts) { const o = opts || {}; for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift === undefined ? 18 : o.lift), life: (o.life || 0.6) * (0.5 + Math.random() * 0.6), maxLife: o.life || 0.6, color, size: (o.size || 2.5) * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 110, W - 110), y: clamp(y, HH + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.45, maxLife: maxLife || 0.45, radius: radius || 12, speed: speed || 130 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += (r.speed || 130) * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 24 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'eggPickup') { burst(ev.x, ev.y, '#fef3c7', 12, 140, { lift: 26, size: 2.4 }); burst(ev.x, ev.y, '#fbbf24', 6, 110, { lift: 20, size: 2.2 }); ring(ev.x, ev.y, 'rgba(253, 224, 71, ALPHA)', 0.4, 8, 120); popup(ev.x, ev.y - 26, t('chuckie.eggPopup'), '#fef08a', false, 0.9); }
      else if (ev.type === 'eggStolen') { burst(ev.x, ev.y, '#fb923c', 16, 150, { lift: 20 }); ring(ev.x, ev.y, 'rgba(251, 146, 60, ALPHA)', 0.5, 14, 160); popup(W / 2, 190, t('chuckie.stolenPopup'), '#fdba74', true, 1.15); state.shakeUntil = now + 200; state.flashUntil = now + 120; state.flashColor = 'rgba(251, 146, 60, 0.16)'; }
      else if (ev.type === 'henWake') { ring(ev.x, ev.y - 12, 'rgba(251, 191, 36, ALPHA)', 0.6, 22, 150); popup(clamp(ev.x, 200, W - 200), 176, t('chuckie.wakePopup'), '#fde047', true, 1.2); }
      else if (ev.type === 'henSleep') { ring(ev.x, ev.y - 12, 'rgba(186, 230, 253, ALPHA)', 0.5, 16, 100); popup(clamp(ev.x, 200, W - 200), 176, t('chuckie.sleepPopup'), '#bae6fd', false, 1.0); }
      else if (ev.type === 'hit') { burst(ev.x, ev.y - 18, '#fb7185', 24, 200, { lift: 20, size: 2.9 }); burst(ev.x, ev.y - 18, '#fde68a', 10, 150, { lift: 16 }); ring(ev.x, ev.y - 18, 'rgba(251, 113, 133, ALPHA)', 0.55, 14, 170); popup(W / 2, 194, t('chuckie.hitPopup'), '#fecaca', true, 1.1); state.flashUntil = now + 220; state.flashColor = 'rgba(251, 113, 133, 0.25)'; state.shakeUntil = now + 320; clearInputState(); }
      else if (ev.type === 'respawn') { burst(ev.x, ev.y - 20, '#a5f3fc', 12, 110, { lift: 10 }); ring(ev.x, ev.y - 20, 'rgba(103, 232, 249, ALPHA)', 0.55, 14, 130); }
      else if (ev.type === 'levelClear') { burst(W / 2, 320, '#fde047', 24, 220, { star: false, lift: 24, size: 2.8 }); popup(W / 2, 190, format(t('chuckie.clearPopup'), { bonus: ev.bonus }), '#fef08a', true, 1.25); state.flashUntil = now + 140; state.flashColor = 'rgba(254, 240, 138, 0.20)'; clearInputState(); }
      else if (ev.type === 'levelStart') { state.banner = { title: format(t('chuckie.levelBanner'), { level: ev.level, name: coopName(g) }), sub: format(t('chuckie.levelBannerSub'), { eggs: ev.eggs }), until: now + 1600, lost: false }; state.logLang = null; state.logLength = -1; renderLog(); clearInputState(); }
      else if (ev.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (ev.won) { burst(W / 2, 320, '#fde047', 42, 250, { lift: 24, size: 3 }); burst(W / 2, 320, '#86efac', 26, 200, { lift: 18, size: 2.6 }); state.banner = { title: t('chuckie.wonBanner'), sub: format(t('chuckie.wonBannerSub'), { bonus: ev.bonus }), until: now + 2100, lost: false }; }
        else { burst(W / 2, 320, '#fb7185', 32, 230, { lift: 20, size: 2.8 }); burst(W / 2, 320, '#fde68a', 18, 180, { lift: 14, size: 2.4 }); state.banner = { title: t('chuckie.lostBanner'), sub: format(t('chuckie.lostBannerSub'), { score: ev.score }), until: now + 1800, lost: true }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }
  function clearInputState() { keyDirs.clear(); pointerDirs.clear(); state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setMove(state.game, { left: false, right: false, up: false, down: false }); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') {
      Core.setMove(g, currentInput()); state.acc += delta; let steps = 0;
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
    state.banner = { title: t('chuckie.bannerTitle'), sub: t('chuckie.bannerSub'), until: now + 1500, lost: false };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return; const dir = dirFromKey(event.key); if (dir) { event.preventDefault(); keyDirs.set(key, dir); updateButtons(); }
  });
  document.addEventListener('keyup', (event) => { const key = keyName(event.key); if (dirFromKey(event.key)) keyDirs.delete(key); updateButtons(); });
  window.addEventListener('blur', () => { clearInputState(); updateButtons(); });
  Object.keys(dirButtons).forEach((dir) => { const btn = dirButtons[dir]; if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerDirs.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); updateButtons(); }); const release = (event) => { if (pointerDirs.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.ChuckieGame = { getState: () => state.game, getBest: () => state.best };
})();
