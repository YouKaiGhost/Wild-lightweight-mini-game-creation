(function () {
  const Core = window.CircusAtariCore; if (!Core) return;
  const canvas = document.getElementById('circusatari-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('circusatari-journey'), journeyTitle = $('circusatari-journey-title'), journeyText = $('circusatari-journey-text'), journeyNext = $('circusatari-journey-next');
  const logEl = $('circusatari-log'), statusDot = $('circusatari-status-dot'), statusText = $('circusatari-status-text');
  const scoreEl = $('circusatari-score'), livesEl = $('circusatari-lives'), waveEl = $('circusatari-wave'), balloonsEl = $('circusatari-balloons');
  const seesawEl = $('circusatari-seesaw-status'), clownEl = $('circusatari-clown-status'), comboEl = $('circusatari-combo-status'), bestEl = $('circusatari-best');
  const leftBtn = $('circusatari-btn-left'), rightBtn = $('circusatari-btn-right'), newButton = $('circusatari-new');
  const W = Core.W, H = Core.H, HH = Core.HH, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-circus-atari-best';
  const PALETTE = { '#fb7185': ['#ffe4e6', '#fb7185', '#9f1239'], '#facc15': ['#fef9c3', '#facc15', '#a16207'], '#38bdf8': ['#e0f2fe', '#38bdf8', '#075985'], '#c084fc': ['#f3e8ff', '#c084fc', '#6b21a8'] };
  const CONFETTI_COLORS = ['#fde047', '#fb7185', '#38bdf8', '#c084fc', '#4ade80', '#fb923c', '#fff7ed'];
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], confetti: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.22)', shakeUntil: 0, logSig: null, bouncePulseUntil: 0 };
  const keyLeft = new Set(), keyRight = new Set(), ptrLeft = new Set(), ptrRight = new Set();
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest(value) { if (value > 0 && (state.best === null || value > state.best)) { state.best = value; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function leftActive() { return keyLeft.size > 0 || ptrLeft.size > 0; }
  function rightActive() { return keyRight.size > 0 || ptrRight.size > 0; }
  function inputDir() { return (rightActive() ? 1 : 0) - (leftActive() ? 1 : 0); }

  function drawBackdrop(now) {
    const bg = ctx.createLinearGradient(0, HH, 0, H); bg.addColorStop(0, '#2e1065'); bg.addColorStop(0.45, '#3b0764'); bg.addColorStop(1, '#1e1b4b'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // stars
    for (let i = 0; i < 46; i += 1) { const x = (i * 173 + 31) % W, y = HH + 16 + ((i * 97 + 13) % 360), a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(now / 700 + i)); ctx.fillStyle = `rgba(254, 249, 195, ${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, i % 5 === 0 ? 1.6 : 1, 0, TAU); ctx.fill(); }
    // spotlights
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const sx of [190, 360, 530]) { const g = ctx.createLinearGradient(sx, HH, sx, 470); g.addColorStop(0, 'rgba(253, 224, 71, 0.16)'); g.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx - 12, HH); ctx.lineTo(sx + 12, HH); ctx.lineTo(sx + 150, 500); ctx.lineTo(sx - 150, 500); ctx.closePath(); ctx.fill(); } ctx.restore();
    // tent curtains at the sides
    for (const side of [0, 1]) { ctx.save(); if (side === 1) { ctx.translate(W, 0); ctx.scale(-1, 1); } rr(0, HH, 64, H - HH, 0); ctx.clip(); ctx.fillStyle = '#7f1d1d'; ctx.fillRect(0, HH, 64, H - HH); for (let s = 0; s < 4; s += 1) { ctx.fillStyle = s % 2 === 0 ? '#be123c' : '#fde68a'; ctx.beginPath(); ctx.moveTo(s * 18, HH); ctx.lineTo(s * 18 + 19, HH); ctx.lineTo(s * 18 + 15, H); ctx.lineTo(s * 18 - 4, H); ctx.closePath(); ctx.fill(); } ctx.fillStyle = 'rgba(30, 27, 75, 0.25)'; for (let f = 0; f < 4; f += 1) { ctx.beginPath(); ctx.ellipse(f * 22 + 8, HH + 80 + (f % 2) * 30, 9, 80, 0.08, 0, TAU); ctx.fill(); } ctx.fillStyle = '#facc15'; ctx.fillRect(0, 336, 64, 16); ctx.fillStyle = '#b45309'; ctx.fillRect(0, 350, 64, 5); ctx.restore(); }
    // ring floor
    ctx.save(); ctx.fillStyle = 'rgba(2, 6, 23, 0.35)'; ctx.beginPath(); ctx.ellipse(360, 568, 318, 58, 0, 0, TAU); ctx.fill(); const ring = ctx.createRadialGradient(360, 560, 20, 360, 560, 320); ring.addColorStop(0, '#991b1b'); ring.addColorStop(0.7, '#7f1d1d'); ring.addColorStop(1, '#450a0a'); ctx.fillStyle = ring; ctx.beginPath(); ctx.ellipse(360, 560, 306, 52, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(360, 560, 306, 52, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)'; ctx.lineWidth = 2; ctx.setLineDash([14, 12]); ctx.beginPath(); ctx.ellipse(360, 560, 270, 42, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = 'rgba(254, 240, 138, 0.10)'; for (let i = 0; i < 10; i += 1) { const x = 360 + Math.cos(i * 1.9) * (130 + (i % 3) * 55), y = 562 + Math.sin(i * 2.3) * 24; ctx.beginPath(); ctx.ellipse(x, y, 26, 6, -0.1, 0, TAU); ctx.fill(); } ctx.restore();
    // bunting flags
    ctx.save(); ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(54, 66); ctx.quadraticCurveTo(360, 112, 666, 66); ctx.stroke(); const cols = ['#fb7185', '#facc15', '#38bdf8', '#c084fc', '#4ade80', '#fb923c']; for (let i = 0; i < 17; i += 1) { const u = (i + 0.5) / 17; const x = (1 - u) * (1 - u) * 54 + 2 * (1 - u) * u * 360 + u * u * 666; const y = (1 - u) * (1 - u) * 66 + 2 * (1 - u) * u * 112 + u * u * 66; ctx.fillStyle = cols[i % cols.length]; ctx.beginPath(); ctx.moveTo(x - 8, y + 1); ctx.lineTo(x + 8, y + 1); ctx.lineTo(x + Math.sin(now / 900 + i) * 2, y + 18); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(30, 27, 75, 0.35)'; ctx.lineWidth = 1; ctx.stroke(); } ctx.restore();
  }
  function drawBalloon(b, now) {
    if (!b.alive) return; const pal = PALETTE[b.color] || PALETTE['#fb7185'], bob = Math.sin(now / 420 + b.id * 1.9) * 3, x = b.x, y = b.y + bob, rx = 18, ry = 22;
    ctx.save(); ctx.strokeStyle = 'rgba(253, 230, 138, 0.5)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x, y + ry + 2); ctx.bezierCurveTo(x + 8, y + ry + 14, x - 7, y + ry + 28, x + 2, y + ry + 42); ctx.stroke();
    ctx.fillStyle = pal[2]; ctx.beginPath(); ctx.moveTo(x - 4, y + ry - 1); ctx.lineTo(x + 4, y + ry - 1); ctx.lineTo(x, y + ry + 7); ctx.closePath(); ctx.fill();
    const g = ctx.createRadialGradient(x - 7, y - 9, 2, x, y, ry + 5); g.addColorStop(0, pal[0]); g.addColorStop(0.45, pal[1]); g.addColorStop(1, pal[2]); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(15, 23, 42, 0.3)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)'; ctx.beginPath(); ctx.ellipse(x - 6, y - 9, 4.5, 7.5, -0.45, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255, 255, 255, 0.22)'; ctx.beginPath(); ctx.ellipse(x + 6, y + 8, 3, 4.5, -0.5, 0, TAU); ctx.fill(); ctx.restore();
  }
  function drawSeesaw(c, now) {
    const sx = c.seesaw.x, y = Core.SEESAW_Y, hw = c.seesaw.half, falling = c.clown.state === 'flying' && c.clown.vy > 0, aligned = falling && Math.abs(c.clown.x - sx) <= c.seesaw.reach;
    ctx.save();
    // floor shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.4)'; ctx.beginPath(); ctx.ellipse(sx, 558, hw + 28, 11, 0, 0, TAU); ctx.fill();
    // fulcrum
    const fg = ctx.createLinearGradient(sx, 500, sx, 556); fg.addColorStop(0, '#fde047'); fg.addColorStop(0.55, '#f59e0b'); fg.addColorStop(1, '#92400e'); ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(sx, y + 8); ctx.lineTo(sx + 24, 556); ctx.lineTo(sx - 24, 556); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = 'rgba(255, 251, 235, 0.35)'; ctx.beginPath(); ctx.moveTo(sx, y + 12); ctx.lineTo(sx - 4, 548); ctx.lineTo(sx - 10, 548); ctx.closePath(); ctx.fill();
    // plank (tilts with movement and pulses on a bounce)
    const pulse = Math.max(0, state.bouncePulseUntil - now) / 180; const tilt = clamp(c.seesaw.vx / Core.SEESAW_SPEED, -1, 1) * 0.10 + Math.sin((1 - pulse) * Math.PI) * 0.035 * pulse;
    ctx.translate(sx, y - 1); ctx.rotate(tilt); const left = -hw - 14, top = -8, w = hw * 2 + 28, h = 16;
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4; rr(left, top, w, h, 8); const pg = ctx.createLinearGradient(0, top, 0, top + h); pg.addColorStop(0, '#f87171'); pg.addColorStop(0.5, '#dc2626'); pg.addColorStop(1, '#991b1b'); ctx.fillStyle = pg; ctx.fill(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    // stripes clipped to plank
    ctx.save(); rr(left, top, w, h, 8); ctx.clip(); for (let s = left + 6; s < left + w; s += 24) { ctx.fillStyle = 'rgba(253, 230, 138, 0.9)'; ctx.beginPath(); ctx.moveTo(s, top); ctx.lineTo(s + 9, top); ctx.lineTo(s + 3, top + h); ctx.lineTo(s - 6, top + h); ctx.closePath(); ctx.fill(); } ctx.restore();
    rr(left, top, w, h, 8); ctx.strokeStyle = aligned ? '#fef08a' : '#fde68a'; ctx.lineWidth = aligned ? 3 : 2; if (aligned) { ctx.shadowColor = '#facc15'; ctx.shadowBlur = 12; } ctx.stroke(); ctx.shadowBlur = 0;
    // center notch
    ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.moveTo(-5, top + 3); ctx.lineTo(5, top + 3); ctx.lineTo(0, top + 11); ctx.closePath(); ctx.fill();
    // end knobs
    for (const kx of [left, left + w]) { ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(kx, 0, 6, 0, TAU); ctx.fill(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.restore();
  }
  function drawClown(c, now) {
    const cl = c.clown; if (cl.state === 'gone' || cl.state === 'waiting') return; const isReady = cl.state === 'ready', bob = isReady ? Math.sin(now / 190) * 2 : 0; const tilt = isReady ? 0 : clamp(cl.vx / 440, -1, 1) * 0.26;
    ctx.save(); ctx.translate(cl.x, cl.y + bob); ctx.rotate(tilt);
    // body and feet
    ctx.fillStyle = '#1d4ed8'; ctx.beginPath(); ctx.moveTo(-8, 9); ctx.lineTo(8, 9); ctx.lineTo(12, 27); ctx.lineTo(-12, 27); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(0, 17, 2.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(0, 23, 2.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.ellipse(-8, 29, 7, 4, -0.2, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(8, 29, 7, 4, 0.2, 0, TAU); ctx.fill();
    // ruff collar
    ctx.fillStyle = '#fff7ed'; ctx.strokeStyle = '#be123c'; ctx.lineWidth = 1.3; for (const rx of [-8, 0, 8]) { ctx.beginPath(); ctx.arc(rx, 9, 5.2, 0, TAU); ctx.fill(); ctx.stroke(); }
    // face
    ctx.fillStyle = '#fff7ed'; ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, TAU); ctx.fill(); ctx.stroke();
    // hair tufts
    ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(-12, -1, 4.5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(12, -1, 4.5, 0, TAU); ctx.fill();
    // eyes, nose, smile, cheeks
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(-4.2, -3, 1.6, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(4.2, -3, 1.6, 0, TAU); ctx.fill(); ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, 1.5, 3.4, 0, TAU); ctx.fill(); ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 3.5, 5.2, 0.18 * Math.PI, 0.82 * Math.PI); ctx.stroke(); ctx.fillStyle = 'rgba(251, 113, 133, 0.4)'; ctx.beginPath(); ctx.arc(-7.2, 3, 2.3, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(7.2, 3, 2.3, 0, TAU); ctx.fill();
    // hat
    ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(8, -9); ctx.lineTo(0, -27); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = '#fde047'; ctx.fillRect(-8, -12, 16, 3.5); ctx.beginPath(); ctx.arc(0, -28, 3.4, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function predictedLanding(c) {
    const cl = c.clown; if (cl.state !== 'flying' || cl.vy <= 0) return null; const plane = Core.SEESAW_Y - Core.R - 1, dy = plane - cl.y, disc = cl.vy * cl.vy + 2 * Core.GRAVITY * dy; if (disc < 0) return null; const time = (-cl.vy + Math.sqrt(disc)) / Core.GRAVITY; if (time <= 0.02 || time > 3) return null; return { x: clamp(cl.x + cl.vx * time, Core.FIELD_LEFT + Core.R, Core.FIELD_RIGHT - Core.R), y: plane };
  }
  function drawGuide(c) { const land = predictedLanding(c); if (!land) return; const cl = c.clown; ctx.save(); ctx.strokeStyle = 'rgba(254, 240, 138, 0.35)'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 7]); ctx.beginPath(); ctx.moveTo(cl.x, cl.y + 16); ctx.lineTo(land.x, land.y - 2); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = 'rgba(254, 240, 138, 0.7)'; ctx.beginPath(); ctx.moveTo(land.x - 6, land.y - 18); ctx.lineTo(land.x + 6, land.y - 18); ctx.lineTo(land.x, land.y - 9); ctx.closePath(); ctx.fill(); ctx.restore(); }
  function drawHeader(c) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#4c0519'); hd.addColorStop(0.55, '#9f1239'); hd.addColorStop(1, '#4c0519'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH);
    const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#fb7185'); line.addColorStop(0.5, '#fde047'); line.addColorStop(1, '#38bdf8'); ctx.fillStyle = line; ctx.fillRect(0, HH - 3, W, 3);
    // marquee bulbs
    for (let i = 0; i < 24; i += 1) { const x = 19 + i * 29.7, on = Math.sin(performance.now() / 260 + i * 1.3) > -0.2; ctx.fillStyle = on ? '#fef08a' : 'rgba(254, 240, 138, 0.28)'; ctx.beginPath(); ctx.arc(x, 4, 1.8, 0, TAU); ctx.fill(); }
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#f59e0b'; ctx.shadowBlur = 12; ctx.fillStyle = '#fef08a'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('circusatari.logo'), 20, 22); ctx.restore(); ctx.fillStyle = 'rgba(254, 205, 211, 0.95)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('circusatari.logoSub'), 21, 44);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('circusatari.headerGoal'), { wave: c.wave, left: c.balloonsLeft }), 360, 19);
    const pct = c.balloonsTotal > 0 ? c.balloonsLeft / c.balloonsTotal : 0; rr(276, 34, 168, 8, 4); ctx.fillStyle = 'rgba(2, 6, 23, 0.55)'; ctx.fill(); if (pct > 0) { rr(276, 34, Math.max(8, 168 * pct), 8, 4); const pg = ctx.createLinearGradient(276, 0, 444, 0); pg.addColorStop(0, '#fb7185'); pg.addColorStop(0.5, '#fde047'); pg.addColorStop(1, '#4ade80'); ctx.fillStyle = pg; ctx.fill(); } ctx.strokeStyle = 'rgba(254, 240, 138, 0.4)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = 'right'; ctx.fillStyle = '#fef3c7'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('circusatari.headerScore'), { score: c.score }), W - 20, 15); ctx.fillStyle = '#fda4af'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('circusatari.headerLives'), { lives: c.lives }), W - 20, 32);
    for (let i = 0; i < 3; i += 1) { const hx = W - 26 - i * 14, on = i < c.lives; ctx.fillStyle = on ? '#fb7185' : 'rgba(254, 205, 211, 0.2)'; ctx.beginPath(); ctx.arc(hx, 46, 4.2, 0, TAU); ctx.fill(); if (on) { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(hx - 1.2, 44.8, 1.3, 0, TAU); ctx.fill(); } }
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.confetti.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.7); ctx.font = `${p.big ? '900 23px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(30, 27, 75, 0.96)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 220); const w = 560, h = 86, x = (W - w) / 2, y = 252; rr(x, y, w, h, 18); ctx.fillStyle = 'rgba(46, 16, 101, 0.94)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(248, 113, 113, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#ef4444' : '#fbbf24'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = state.banner.lost ? 'rgba(254, 202, 202, 0.95)' : 'rgba(253, 230, 138, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game, c = Core.counts(g); ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); drawBackdrop(now);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    for (const b of c.balloons) drawBalloon(b, now);
    drawSeesaw(c, now); drawGuide(c); drawClown(c, now); drawEffects(); ctx.restore(); drawHeader(c); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.36, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function statusMessage() { const g = state.game, c = Core.counts(g); if (g.phase === 'ready') return t('circusatari.readyStatus'); if (g.phase === 'lost') return format(t('circusatari.lostStatus'), { wave: g.wave, score: g.score }); return format(t('circusatari.playingStatus'), { wave: g.wave, score: g.score, lives: g.lives, left: c.balloonsLeft }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing'; [[leftBtn, leftActive()], [rightBtn, rightActive()]].forEach(([b, act]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', playing && act); } }); }
  function renderStats() {
    const g = state.game, c = Core.counts(g); updateButtons(); scoreEl.textContent = String(c.score); livesEl.textContent = String(c.lives); waveEl.textContent = String(c.wave); balloonsEl.textContent = `${c.balloonsLeft}/${c.balloonsTotal}`;
    if (Math.abs(c.seesaw.vx) > 5) { seesawEl.textContent = t(c.seesaw.vx < 0 ? 'circusatari.seesawLeft' : 'circusatari.seesawRight'); seesawEl.className = 'is-warn'; } else { seesawEl.textContent = t('circusatari.seesawStill'); seesawEl.className = 'is-calm'; }
    const st = c.clown.state; if (st === 'ready') { clownEl.textContent = t('circusatari.clownReady'); clownEl.className = 'is-calm'; } else if (st === 'flying') { const rising = c.clown.vy < 0; clownEl.textContent = t(rising ? 'circusatari.clownRising' : 'circusatari.clownFalling'); clownEl.className = rising ? 'is-calm' : 'is-warn'; } else { clownEl.textContent = t('circusatari.clownWaiting'); clownEl.className = ''; }
    if (c.combo >= 1) { comboEl.textContent = format(t('circusatari.comboValue'), { mult: c.comboMultiplier }); comboEl.className = c.comboMultiplier >= 2 ? 'is-warn' : 'is-calm'; } else { comboEl.textContent = t('circusatari.comboNone'); comboEl.className = ''; }
    bestEl.textContent = state.best === null ? t('circusatari.bestNone') : format(t('circusatari.bestLine'), { best: state.best });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', log = state.game.log, len = log.length, last = log[len - 1], sig = lang + '|' + len + '|' + (last ? last.key + JSON.stringify(last.values || {}) : ''); if (state.logSig === sig) return; state.logSig = sig; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('circusatari.logReady'); logEl.appendChild(p); return; }
    log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('circusatari.readyTitle'); journeyText.textContent = t('circusatari.readyText'); journeyNext.textContent = t('circusatari.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('circusatari.readyTitle'); journeyText.textContent = t('circusatari.readyText'); journeyNext.textContent = t('circusatari.startRun'); }
    else { journeyTitle.textContent = t('circusatari.lostTitle'); journeyText.textContent = format(t('circusatari.lostText'), { score: g.score, wave: g.wave, best }); journeyNext.textContent = t('circusatari.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed, gravity, size) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 150) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.55 * (0.5 + Math.random() * 0.6), maxLife: 0.55, color, size: (size || 2.6) * (0.6 + Math.random()), gravity: gravity === undefined ? 180 : gravity }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 110, W - 110), y: clamp(y, HH + 30, H - 30), text, color: color || '#fef08a', life: life || 0.95, maxLife: life || 0.95, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.45, maxLife: maxLife || 0.45, radius: radius || 10, speed: speed || 150 }); }
  function confettiBurst(n) { for (let i = 0; i < n; i += 1) { state.confetti.push({ x: 80 + Math.random() * (W - 160), y: HH + 8 + Math.random() * 60, vx: (Math.random() - 0.5) * 150, vy: 40 + Math.random() * 120, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 8, size: 7 + Math.random() * 5, color: CONFETTI_COLORS[i % CONFETTI_COLORS.length], life: 1.2 + Math.random() * 0.7, maxLife: 1.9 }); } }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 150) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); state.confetti.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 170 * dt; p.rot += p.vr * dt; p.life -= dt; }); state.confetti = state.confetti.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((ev) => {
      if (ev.type === 'launch') { ring(ev.x, ev.y, 'rgba(253, 224, 71, ALPHA)', 0.3, 14, 150); burst(ev.x, ev.y + 6, '#fde68a', 6, 80, 40, 2.2); }
      else if (ev.type === 'bounce') { state.bouncePulseUntil = now + 180; ring(ev.x, Core.SEESAW_Y, 'rgba(253, 224, 71, ALPHA)', 0.36, 14, 180); burst(ev.x, Core.SEESAW_Y, '#fde68a', 8, 95, 30, 2.4); popup(clamp(ev.x, 90, W - 90), Core.SEESAW_Y - 42, t('circusatari.bouncePopup'), '#fef08a', false, 0.5); }
      else if (ev.type === 'pop') { const x = clamp(ev.x, 40, W - 40), y = clamp(ev.y, HH + 30, H - 30); burst(x, y, ev.color, 18 + ev.multiplier * 2, 190, 160, 3); burst(x, y, '#fff7ed', 7, 130, 120, 2); ring(x, y, 'rgba(253, 224, 71, ALPHA)', 0.42, 16, 165); popup(x, y - 30, format(t('circusatari.popup'), { mult: ev.multiplier, points: ev.points }), ev.color === '#facc15' ? '#fef08a' : '#fff7ed', ev.multiplier >= 3, 0.95); if (ev.multiplier >= 3) { state.flashUntil = now + 130; state.flashColor = 'rgba(253, 224, 71, 0.2)'; state.shakeUntil = now + 130; } }
      else if (ev.type === 'miss') { state.flashUntil = now + 220; state.flashColor = 'rgba(248, 113, 113, 0.34)'; state.shakeUntil = now + 240; burst(ev.x, 560, '#f87171', 18, 190, 180, 3); ring(ev.x, 552, 'rgba(248, 113, 113, ALPHA)', 0.42, 16, 170); }
      else if (ev.type === 'respawn') { ring(ev.x, ev.y, 'rgba(134, 239, 172, ALPHA)', 0.45, 12, 140); burst(ev.x, ev.y, '#86efac', 8, 90, 80, 2.4); }
      else if (ev.type === 'waveClear') { state.banner = { title: format(t('circusatari.clearBanner'), { wave: ev.wave }), sub: format(t('circusatari.clearBannerSub'), { bonus: ev.bonus }), until: now + 1650, lost: false }; confettiBurst(46); state.flashUntil = now + 230; state.flashColor = 'rgba(253, 224, 71, 0.22)'; }
      else if (ev.type === 'waveStart') { state.banner = { title: format(t('circusatari.bannerTitle'), { wave: ev.wave }), sub: format(t('circusatari.bannerSub'), { rows: ev.rows, speed: ev.speed }), until: now + 1550, lost: false }; }
      else if (ev.type === 'matchEnd') { syncBest(ev.score); state.banner = { title: t('circusatari.gameOverBanner'), sub: format(t('circusatari.gameOverBannerSub'), { score: ev.score, wave: ev.wave }), until: now + 4200, lost: true }; state.flashUntil = now + 260; state.flashColor = 'rgba(248, 113, 113, 0.3)'; renderAll(); window.setTimeout(() => { if (state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { keyLeft.clear(); keyRight.clear(); ptrLeft.clear(); ptrRight.clear(); state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setMove(state.game, 0); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') { Core.setMove(g, inputDir()); state.acc += delta; let steps = 0; while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; } if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; updateButtons(); } else { state.acc = 0; updateButtons(); }
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.confetti = []; state.flashUntil = 0; state.shakeUntil = 0; state.logSig = null; state.banner = { title: format(t('circusatari.bannerTitle'), { wave: 1 }), sub: format(t('circusatari.bannerSub'), { rows: state.game.rows, speed: state.game.speed }), until: now + 1550, lost: false }; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; if (key === 'ArrowLeft' || key === 'a') { event.preventDefault(); keyLeft.add(key); updateButtons(); return; } if (key === 'ArrowRight' || key === 'd') { event.preventDefault(); keyRight.add(key); updateButtons(); }
  });
  document.addEventListener('keyup', (event) => { const key = keyName(event.key); if (key === 'ArrowLeft' || key === 'a') keyLeft.delete(key); else if (key === 'ArrowRight' || key === 'd') keyRight.delete(key); updateButtons(); });
  window.addEventListener('blur', () => { clearInput(); updateButtons(); });
  function bindMove(btn, set) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; set.add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (set.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); }
  bindMove(leftBtn, ptrLeft); bindMove(rightBtn, ptrRight);
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logSig = null; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.CircusAtariGame = { getState: () => state.game, getBest: () => state.best };
})();
