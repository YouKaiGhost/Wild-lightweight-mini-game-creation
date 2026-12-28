(function () {
  const Core = window.MysteryHouseCore; if (!Core) return;
  const canvas = document.getElementById('mystery-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('mystery-journey'), journeyTitle = $('mystery-journey-title'), journeyText = $('mystery-journey-text'), journeyNext = $('mystery-journey-next');
  const logEl = $('mystery-log'), statusDot = $('mystery-status-dot'), statusText = $('mystery-status-text');
  const scoreEl = $('mystery-score'), turnsEl = $('mystery-turns'), movesEl = $('mystery-moves'), cluesEl = $('mystery-clues');
  const roomEl = $('mystery-room-status'), exitsEl = $('mystery-exits-status'), carryEl = $('mystery-carry-status'), bestEl = $('mystery-best');
  const inputEl = $('mystery-input'), goBtn = $('mystery-go'), lookBtn = $('mystery-look'), invBtn = $('mystery-inventory'), mapBtn = $('mystery-map');
  const quickEl = $('mystery-quick'), accuseMiles = $('mystery-accuse-miles'), accuseClara = $('mystery-accuse-clara'), accuseFinch = $('mystery-accuse-finch'), newButton = $('mystery-new');
  const W = Core.W, H = Core.H, HH = Core.HH, TAU = Math.PI * 2, KEY = 'wlmg-mystery-house-best', CLUE_TOTAL = Object.keys(Core.ITEMS).filter(id => Core.ITEMS[id].clue).length;
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.22)', shakeUntil: 0, logSig: null, quickSig: null };
  const PALETTES = {
    foyer: ['#1d3d3b', '#0f2726', '#2b5550', '#d4a24c'], parlor: ['#4a1f2a', '#291018', '#5e2935', '#e0a458'], kitchen: ['#4b3a22', '#2a2013', '#5c492b', '#e0b45c'], dining: ['#1f2f4f', '#111b30', '#2b3f66', '#d0ab62'], bedroom: ['#3d2b4f', '#221631', '#4e3864', '#d8b4fe'], study: ['#3c2b1d', '#20150e', '#4d3724', '#d4a24c'], library: ['#1e3a2b', '#102319', '#2a4c37', '#d4a24c'], cellar: ['#20252d', '#0c1016', '#2b323c', '#94a3b8']
  };
  const WINDOWS = { foyer: [38, 104, 82, 132], parlor: [566, 98, 92, 140], kitchen: [305, 92, 100, 116], dining: [46, 102, 82, 132], bedroom: [462, 98, 100, 130], study: [562, 98, 92, 130] };
  const SPARK = { foyer: { coatrack: [190, 248] }, parlor: { portrait: [222, 170] }, kitchen: { drawer: [555, 362], cupboard: [650, 322] }, dining: { sideboard: [626, 378] }, bedroom: { desk: [498, 378], wardrobe: [658, 330] }, study: { desk: [398, 384], bookshelf: [146, 250] }, library: { shelves: [162, 208] }, cellar: { crate: [458, 344] } };
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function hasKey(k) { return !!k && t(k) !== k; }
  function tr(prefix, id, fallback) { const k = prefix + id; return hasKey(k) ? t(k) : (fallback === undefined ? id : fallback); }
  function itemName(id) { return tr('mystery.item.', id); } function furnName(id) { return tr('mystery.furn.', id); } function dirName(id) { return tr('mystery.dir.', id); } function roomName(id) { return tr('mystery.roomName.', id); }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest(value) { if (value > 0 && (state.best === null || value > state.best)) { state.best = value; saveBest(); } }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(performance.now()); }

  // ---------- painting helpers ----------
  function drawWindow(x, y, w, h, now) {
    ctx.save(); rr(x - 8, y - 8, w + 16, h + 16, 8); ctx.fillStyle = '#2b170c'; ctx.fill(); ctx.strokeStyle = '#d4a24c'; ctx.lineWidth = 2; ctx.stroke();
    rr(x, y, w, h, 10); const sky = ctx.createLinearGradient(0, y, 0, y + h); sky.addColorStop(0, '#0b1430'); sky.addColorStop(0.65, '#1b2a5e'); sky.addColorStop(1, '#31456f'); ctx.fillStyle = sky; ctx.fill(); ctx.strokeStyle = '#4a2812'; ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); rr(x, y, w, h, 10); ctx.clip(); ctx.fillStyle = '#fef9c3'; ctx.shadowColor = '#fef08a'; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(x + w * 0.68, y + h * 0.3, Math.min(w, h) * 0.14, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(254, 249, 195, 0.85)'; for (let i = 0; i < 9; i += 1) { ctx.beginPath(); ctx.arc(x + 8 + ((i * 37 + 13) % (w - 16)), y + 10 + ((i * 53 + 7) % (h * 0.55)), 1 + (i % 2) * 0.7, 0, TAU); ctx.fill(); }
    // bare tree silhouette
    ctx.strokeStyle = 'rgba(10, 16, 38, 0.85)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + w * 0.22, y + h); ctx.lineTo(x + w * 0.26, y + h * 0.55); ctx.lineTo(x + w * 0.12, y + h * 0.38); ctx.moveTo(x + w * 0.26, y + h * 0.55); ctx.lineTo(x + w * 0.4, y + h * 0.38); ctx.moveTo(x + w * 0.24, y + h * 0.72); ctx.lineTo(x + w * 0.08, y + h * 0.64); ctx.stroke();
    ctx.restore();
    // mullions & curtains
    ctx.fillStyle = '#4a2812'; ctx.fillRect(x + w / 2 - 3, y, 6, h); ctx.fillRect(x, y + h / 2 - 3, w, 6);
    for (const side of [0, 1]) { const cx = side === 0 ? x - 10 : x + w + 10; ctx.fillStyle = side === 0 ? '#7f1d1d' : '#991b1b'; ctx.beginPath(); ctx.moveTo(cx, y - 14); ctx.quadraticCurveTo(cx + (side === 0 ? 24 : -24), y + h * 0.45, cx + (side === 0 ? 10 : -10), y + h + 20); ctx.lineTo(cx + (side === 0 ? -16 : 16), y + h + 20); ctx.lineTo(cx + (side === 0 ? -12 : 12), y - 14); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#d4a24c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx + (side === 0 ? 2 : -2), y + h * 0.42); ctx.lineTo(cx + (side === 0 ? 16 : -16), y + h * 0.42); ctx.stroke(); }
    void now; ctx.restore();
  }
  function drawCandle(x, y, now, scale) { scale = scale || 1; const f = 0.8 + 0.2 * Math.sin(now / 120 + x); const gl = ctx.createRadialGradient(x, y - 8 * scale, 2, x, y - 8 * scale, 58 * scale); gl.addColorStop(0, `rgba(253, 224, 71, ${(0.32 * f).toFixed(3)})`); gl.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y - 8 * scale, 58 * scale, 0, TAU); ctx.fill(); ctx.fillStyle = '#fef3c7'; ctx.fillRect(x - 3 * scale, y - 8 * scale, 6 * scale, 18 * scale); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.ellipse(x, y - 8 * scale, 9 * scale, 4 * scale, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(x, y - 30 * scale * f); ctx.quadraticCurveTo(x + 7 * scale, y - 10 * scale, x, y - 6 * scale); ctx.quadraticCurveTo(x - 7 * scale, y - 12 * scale, x, y - 30 * scale * f); ctx.fill(); ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.ellipse(x, y - 12 * scale, 3 * scale, 5 * scale * f, 0, 0, TAU); ctx.fill(); }
  function drawBooks(x, y, w, h, rows, seed) { const cols = ['#7f1d1d', '#1e3a8a', '#166534', '#92400e', '#5b21b6', '#9f1239', '#0f766e', '#a16207', '#374151', '#b45309']; const shelfH = h / rows; for (let r = 0; r < rows; r += 1) { const sy = y + r * shelfH + shelfH - 6; ctx.fillStyle = '#2b160b'; ctx.fillRect(x, sy, w, 6); ctx.fillStyle = 'rgba(212, 162, 76, 0.25)'; ctx.fillRect(x, sy, w, 2); let bx = x + 5; let i = 0; while (bx < x + w - 10) { const bw = 6 + ((i * 7 + seed + r * 3) % 6), bh = shelfH * (0.55 + ((i * 5 + r * 11 + seed) % 30) / 100); const lean = (i + r) % 9 === 0; ctx.save(); if (lean) { ctx.translate(bx + bw / 2, sy); ctx.rotate(0.18); ctx.translate(-bx - bw / 2, -sy); } ctx.fillStyle = cols[(i * 3 + r * 5 + seed) % cols.length]; ctx.fillRect(bx, sy - bh, bw, bh); ctx.fillStyle = 'rgba(253, 230, 138, 0.5)'; ctx.fillRect(bx + 1, sy - bh + 5, bw - 2, 2); ctx.restore(); bx += bw + 1.5; i += 1; } } }
  function drawSparkle(x, y, now, big, color) { const p = 0.65 + 0.35 * Math.sin(now / 190 + x * 0.05); ctx.save(); ctx.translate(x, y); ctx.rotate(now / 1100); ctx.fillStyle = color || 'rgba(253, 224, 71, ' + (0.75 + p * 0.25).toFixed(2) + ')'; ctx.shadowColor = color || '#fde047'; ctx.shadowBlur = big ? 18 : 10; const R = (big ? 13 : 9) * (0.75 + p * 0.3), r = R * 0.34; ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const a = i * Math.PI / 4, rad = i % 2 === 0 ? R : r; ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); } ctx.closePath(); ctx.fill(); ctx.restore(); }
  function drawDoorway(x, y, w, h, col) { ctx.save(); rr(x, y, w, h, 6); ctx.fillStyle = col || '#3b1f10'; ctx.fill(); ctx.strokeStyle = '#d4a24c'; ctx.lineWidth = 3; ctx.stroke(); rr(x + 8, y + 10, w - 16, h * 0.42, 4); ctx.strokeStyle = 'rgba(212, 162, 76, 0.55)'; ctx.lineWidth = 2; ctx.stroke(); rr(x + 8, y + h * 0.52, w - 16, h * 0.4, 4); ctx.stroke(); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(x + w - 16, y + h * 0.56, 5, 0, TAU); ctx.fill(); ctx.restore(); }

  function drawFoyer(now, c) {
    // door
    drawDoorway(262, 150, 150, 262, '#3d2111'); ctx.fillStyle = '#fbbf24'; ctx.fillRect(266, 246, 142, 10); ctx.fillStyle = '#fef3c7'; ctx.font = '900 10px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('LOCKED', 337, 286);
    // staircase right
    for (let i = 0; i < 8; i += 1) { const sx = 446 + i * 25, sy = 402 - i * 22, sw = 246 - i * 25; ctx.fillStyle = i % 2 === 0 ? '#5b3218' : '#6b3d1e'; ctx.fillRect(sx, sy, sw, 24); ctx.fillStyle = 'rgba(253, 230, 138, 0.35)'; ctx.fillRect(sx, sy, sw, 3); ctx.fillStyle = 'rgba(20, 10, 5, 0.4)'; ctx.fillRect(sx, sy + 21, sw, 3); }
    ctx.strokeStyle = '#3f1d0c'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(446, 366); ctx.lineTo(660, 190); ctx.stroke(); ctx.strokeStyle = '#8b4a24'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(446, 364); ctx.lineTo(660, 188); ctx.stroke(); for (let i = 0; i < 6; i += 1) { const px = 458 + i * 38, py = 354 - i * 30; ctx.strokeStyle = '#4a2511'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + 34); ctx.stroke(); }
    // coat rack
    ctx.strokeStyle = '#5b3218'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(190, 158); ctx.lineTo(190, 404); ctx.stroke(); ctx.fillStyle = '#d4a24c'; ctx.beginPath(); ctx.arc(190, 150, 8, 0, TAU); ctx.fill(); ctx.strokeStyle = '#5b3218'; ctx.lineWidth = 5; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(190, 178); ctx.quadraticCurveTo(190 + d * 26, 172, 190 + d * 28, 190); ctx.stroke(); }
    ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.moveTo(160, 196); ctx.quadraticCurveTo(176, 178, 190, 196); ctx.lineTo(200, 330); ctx.quadraticCurveTo(176, 346, 152, 328); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.moveTo(198, 190); ctx.quadraticCurveTo(226, 184, 232, 214); ctx.lineTo(226, 330); ctx.lineTo(198, 324); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.ellipse(212, 184, 23, 6, -0.15, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(212, 172, 14, 12, 0, 0, TAU); ctx.fill();
    // rug
    ctx.save(); ctx.fillStyle = 'rgba(127, 29, 29, 0.8)'; ctx.beginPath(); ctx.ellipse(360, 520, 250, 62, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#d4a24c'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(360, 520, 230, 53, 0, 0, TAU); ctx.stroke(); ctx.restore(); void c;
  }
  function drawParlor(now, c) {
    // fireplace
    ctx.fillStyle = '#4b2a24'; rr(96, 244, 238, 170, 6); ctx.fill(); ctx.fillStyle = '#5c352c'; for (let row = 0; row < 6; row += 1) for (let col = 0; col < 7; col += 1) { const bx = 100 + col * 33 + (row % 2) * 16, by = 254 + row * 26; ctx.fillStyle = (row + col) % 3 === 0 ? '#6b3e33' : '#57312a'; ctx.fillRect(bx, by, 30, 22); }
    ctx.fillStyle = '#2b160c'; ctx.fillRect(160, 314, 110, 100); rr(196, 304, 38, 112, 19); ctx.fillStyle = '#1a0d07'; ctx.fill();
    const fg = ctx.createRadialGradient(215, 394, 4, 215, 390, 70); fg.addColorStop(0, 'rgba(253, 224, 71, 0.45)'); fg.addColorStop(1, 'rgba(249, 115, 22, 0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(215, 394, 70, 0, TAU); ctx.fill();
    for (let i = 0; i < 5; i += 1) { const fx = 182 + i * 16, fh = 22 + (i % 3) * 10 + Math.sin(now / 130 + i * 1.7) * 5; ctx.fillStyle = i % 2 === 0 ? '#fb923c' : '#fde047'; ctx.beginPath(); ctx.moveTo(fx - 8, 398); ctx.quadraticCurveTo(fx - 2, 398 - fh * 0.5, fx + Math.sin(now / 150 + i) * 4, 398 - fh); ctx.quadraticCurveTo(fx + 8, 398 - fh * 0.4, fx + 8, 398); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#5b3218'; rr(84, 234, 262, 16, 4); ctx.fill(); ctx.fillStyle = 'rgba(253, 230, 138, 0.35)'; ctx.fillRect(88, 236, 254, 2);
    // portrait
    ctx.fillStyle = '#8a5a1e'; rr(166, 122, 112, 100, 6); ctx.fill(); ctx.strokeStyle = '#d4a24c'; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = '#1b2a4a'; rr(176, 132, 92, 80, 2); ctx.fill(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.moveTo(190, 212); ctx.quadraticCurveTo(186, 176, 222, 168); ctx.quadraticCurveTo(258, 176, 254, 212); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(222, 162, 15, 0, TAU); ctx.fill(); ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.moveTo(212, 168); ctx.lineTo(222, 158); ctx.lineTo(232, 168); ctx.closePath(); ctx.fill();
    // armchair
    ctx.fillStyle = '#5b1a22'; rr(432, 322, 128, 80, 24); ctx.fill(); rr(424, 390, 144, 52, 16); ctx.fill(); rr(410, 360, 30, 88, 12); ctx.fill(); rr(548, 360, 30, 88, 12); ctx.fill(); ctx.fillStyle = '#3d0f16'; ctx.fillRect(436, 440, 14, 20); ctx.fillRect(544, 440, 14, 20); ctx.fillStyle = 'rgba(253, 230, 138, 0.25)'; for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.arc(484 + i * 22, 350, 2.5, 0, TAU); ctx.fill(); }
    // grandfather clock
    ctx.fillStyle = '#3b2112'; rr(592, 250, 62, 200, 8); ctx.fill(); rr(582, 242, 82, 28, 6); ctx.fill(); ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(623, 302, 21, 0, TAU); ctx.fill(); ctx.strokeStyle = '#b45309'; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(623, 302); ctx.lineTo(623 + Math.cos(now / 1800) * 12, 302 + Math.sin(now / 1800) * 12); ctx.moveTo(623, 302); ctx.lineTo(623 - 8, 302 - 5); ctx.stroke(); ctx.fillStyle = '#1b2a4a'; rr(606, 340, 34, 82, 4); ctx.fill(); ctx.strokeStyle = '#d4a24c'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(623 + Math.sin(now / 640) * 12, 348); ctx.lineTo(623 + Math.sin(now / 640) * 12, 408); ctx.stroke(); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(623 + Math.sin(now / 640) * 12, 410, 6, 0, TAU); ctx.fill();
    ctx.save(); ctx.fillStyle = 'rgba(74, 31, 42, 0.75)'; ctx.beginPath(); ctx.ellipse(340, 530, 260, 52, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#d4a24c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(340, 530, 240, 45, 0, 0, TAU); ctx.stroke(); ctx.restore(); void c;
  }
  function drawKitchen(now, c) {
    // hanging pots
    ctx.fillStyle = '#3f2612'; ctx.fillRect(56, 92, 176, 6); for (let i = 0; i < 4; i += 1) { const px = 78 + i * 40, py = 114 + (i % 2) * 8; ctx.strokeStyle = '#3f2612'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px, 98); ctx.lineTo(px, py - 14); ctx.stroke(); ctx.fillStyle = i % 2 === 0 ? '#b45309' : '#c2410c'; ctx.beginPath(); ctx.arc(px, py, 16, 0, TAU); ctx.fill(); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 11, 0, TAU); ctx.stroke(); }
    // hearth stove left
    ctx.fillStyle = '#4b3a2a'; rr(62, 300, 184, 140, 6); ctx.fill(); ctx.fillStyle = '#2b160c'; ctx.beginPath(); ctx.moveTo(116, 436); ctx.lineTo(116, 360); ctx.quadraticCurveTo(154, 300, 192, 360); ctx.lineTo(192, 436); ctx.closePath(); ctx.fill(); const fg = ctx.createRadialGradient(154, 402, 4, 154, 400, 56); fg.addColorStop(0, 'rgba(253, 224, 71, 0.45)'); fg.addColorStop(1, 'rgba(249, 115, 22, 0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(154, 402, 56, 0, TAU); ctx.fill(); for (let i = 0; i < 3; i += 1) { const fh = 20 + Math.sin(now / 140 + i) * 5; ctx.fillStyle = i % 2 ? '#fb923c' : '#fde047'; ctx.beginPath(); ctx.moveTo(132 + i * 18, 426); ctx.quadraticCurveTo(136 + i * 18, 426 - fh * 0.5, 140 + i * 18, 426 - fh); ctx.quadraticCurveTo(146 + i * 18, 426 - fh * 0.3, 148 + i * 18, 426); ctx.closePath(); ctx.fill(); } ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.ellipse(154, 388, 32, 13, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#374151'; ctx.beginPath(); ctx.ellipse(154, 384, 30, 8, 0, 0, TAU); ctx.fill();
    // table
    ctx.fillStyle = '#7a4a24'; rr(268, 386, 234, 34, 8); ctx.fill(); ctx.fillStyle = '#5b3218'; ctx.fillRect(286, 420, 14, 48); ctx.fillRect(470, 420, 14, 48); ctx.fillStyle = 'rgba(253, 230, 138, 0.3)'; ctx.fillRect(274, 390, 222, 3); ctx.fillStyle = '#e7e5e4'; ctx.beginPath(); ctx.ellipse(366, 398, 30, 11, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#a16207'; ctx.beginPath(); ctx.ellipse(366, 395, 22, 7, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#d6d3d1'; rr(420, 388, 44, 12, 6); ctx.fill();
    // chest of drawers
    ctx.fillStyle = '#6b3f1d'; rr(500, 322, 108, 116, 5); ctx.fill(); ctx.fillStyle = 'rgba(253, 230, 138, 0.25)'; ctx.fillRect(504, 326, 100, 3); for (let i = 0; i < 3; i += 1) { const dy = 334 + i * 33; ctx.strokeStyle = '#3f2110'; ctx.lineWidth = 2; ctx.strokeRect(510, dy, 88, 26); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(554, dy + 13, 3.5, 0, TAU); ctx.fill(); }
    // cupboard
    ctx.fillStyle = '#7a4a24'; rr(608, 240, 88, 198, 5); ctx.fill(); ctx.fillStyle = 'rgba(253, 230, 138, 0.22)'; ctx.fillRect(612, 244, 80, 3); ctx.strokeStyle = '#3f2110'; ctx.lineWidth = 2.5; for (const dx of [614, 654]) { ctx.strokeRect(dx, 252, 34, 174); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(dx + (dx < 630 ? 29 : 5), 340, 3.5, 0, TAU); ctx.fill(); } for (let i = 0; i < 3; i += 1) { ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(631, 276 + i * 34, 10, 0, TAU); ctx.fill(); ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 1.5; ctx.stroke(); } void c;
  }
  function drawDining(now, c) {
    // sideboard + mirror
    ctx.fillStyle = '#5b3218'; rr(560, 322, 132, 132, 6); ctx.fill(); ctx.fillStyle = 'rgba(253, 230, 138, 0.25)'; ctx.fillRect(564, 326, 124, 3); for (let i = 0; i < 2; i += 1) { ctx.strokeStyle = '#2f180b'; ctx.lineWidth = 2.5; ctx.strokeRect(570 + i * 58, 336, 50, 100); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(596 + i * 58 + (i === 0 ? 40 : -40), 386, 3.5, 0, TAU); ctx.fill(); } ctx.fillStyle = '#8a5a1e'; rr(586, 150, 80, 132, 8); ctx.fill(); ctx.strokeStyle = '#d4a24c'; ctx.lineWidth = 5; ctx.stroke(); const mg = ctx.createLinearGradient(594, 158, 658, 274); mg.addColorStop(0, '#1e3a5f'); mg.addColorStop(0.5, '#94a3b8'); mg.addColorStop(1, '#1e293b'); ctx.fillStyle = mg; rr(594, 158, 64, 116, 4); ctx.fill();
    // chairs behind table
    for (let i = 0; i < 5; i += 1) { const cx = 175 + i * 76; ctx.fillStyle = '#4a2812'; rr(cx - 16, 316, 32, 78, 10); ctx.fill(); ctx.fillStyle = '#6b3d1e'; rr(cx - 11, 326, 22, 50, 8); ctx.fill(); }
    // table
    ctx.fillStyle = '#3f2110'; rr(150, 386, 370, 26, 8); ctx.fill(); ctx.fillStyle = '#f1e6d0'; rr(140, 392, 390, 34, 10); ctx.fill(); ctx.fillStyle = 'rgba(120, 53, 15, 0.22)'; for (let i = 0; i < 8; i += 1) ctx.fillRect(152 + i * 48, 398, 2, 24); ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'; ctx.fillRect(160, 426, 350, 8); ctx.fillStyle = '#4a2812'; ctx.fillRect(170, 432, 16, 56); ctx.fillRect(494, 432, 16, 56); ctx.fillRect(330, 432, 16, 56);
    // table setting
    for (let i = 0; i < 4; i += 1) { const px = 190 + i * 84; ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.ellipse(px, 402, 19, 6, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(px, 391, 4.5, 0, TAU); ctx.fill(); ctx.fillRect(px - 1, 391, 2, 12); }
    // candelabra center
    ctx.fillStyle = '#d4a24c'; ctx.fillRect(354, 368, 6, 34); ctx.beginPath(); ctx.ellipse(357, 402, 20, 5, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#d4a24c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(332, 372); ctx.quadraticCurveTo(357, 386, 382, 372); ctx.stroke(); drawCandle(332, 368, now, 0.65); drawCandle(357, 362, now, 0.7); drawCandle(382, 368, now, 0.65);
    ctx.save(); ctx.fillStyle = 'rgba(31, 47, 79, 0.75)'; ctx.beginPath(); ctx.ellipse(345, 535, 270, 50, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#d4a24c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(345, 535, 248, 43, 0, 0, TAU); ctx.stroke(); ctx.restore(); void c;
  }
  function drawBedroom(now, c) {
    // bed
    ctx.fillStyle = '#4a2812'; rr(66, 180, 16, 250, 5); ctx.fill(); ctx.fillStyle = '#5b3218'; rr(70, 166, 286, 16, 6); ctx.fill(); ctx.fillStyle = '#7f1d1d'; ctx.beginPath(); ctx.moveTo(84, 182); ctx.quadraticCurveTo(120, 250, 92, 408); ctx.lineTo(130, 408); ctx.quadraticCurveTo(142, 260, 104, 182); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(346, 182); ctx.quadraticCurveTo(310, 250, 338, 408); ctx.lineTo(300, 408); ctx.quadraticCurveTo(288, 260, 326, 182); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#3f2110'; rr(76, 392, 276, 26, 6); ctx.fill(); ctx.fillStyle = '#f8fafc'; rr(88, 384, 252, 26, 10); ctx.fill(); ctx.fillStyle = '#e2e8f0'; rr(104, 372, 64, 20, 9); ctx.fill(); rr(180, 374, 64, 20, 9); ctx.fill(); const bg = ctx.createLinearGradient(0, 408, 0, 468); bg.addColorStop(0, '#6d28d9'); bg.addColorStop(1, '#3b0764'); ctx.fillStyle = bg; rr(86, 408, 256, 62, 10); ctx.fill(); ctx.fillStyle = 'rgba(253, 230, 138, 0.45)'; ctx.fillRect(86, 426, 256, 4); ctx.fillStyle = '#fbbf24'; for (let i = 0; i < 6; i += 1) { ctx.beginPath(); ctx.arc(120 + i * 38, 448 + (i % 2) * 8, 4, 0, TAU); ctx.fill(); } ctx.fillStyle = '#2f180b'; ctx.fillRect(90, 468, 12, 20); ctx.fillRect(326, 468, 12, 20);
    // desk
    ctx.fillStyle = '#6b3f1d'; rr(426, 364, 150, 18, 5); ctx.fill(); ctx.fillRect(436, 382, 12, 60); ctx.fillRect(554, 382, 12, 60); ctx.fillStyle = '#5b3218'; rr(520, 376, 48, 42, 4); ctx.fill(); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(544, 392, 3, 0, TAU); ctx.fill(); ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.moveTo(450, 362); ctx.lineTo(494, 352); ctx.lineTo(500, 362); ctx.lineTo(456, 372); ctx.closePath(); ctx.fill(); drawCandle(470, 360, now, 0.55); ctx.fillStyle = '#4a2812'; rr(444, 364, 54, 28, 6); ctx.fill();
    // wardrobe
    ctx.fillStyle = '#5b3218'; rr(614, 246, 86, 190, 6); ctx.fill(); ctx.fillStyle = 'rgba(253, 230, 138, 0.25)'; ctx.fillRect(618, 250, 78, 3); ctx.strokeStyle = '#2f180b'; ctx.lineWidth = 2.5; ctx.strokeRect(622, 260, 33, 158); ctx.strokeRect(659, 260, 33, 158); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(650, 340, 3.5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(664, 340, 3.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#3f2110'; rr(612, 436, 90, 10, 3); ctx.fill();
    // oval rug
    ctx.save(); ctx.fillStyle = 'rgba(124, 58, 237, 0.35)'; ctx.beginPath(); ctx.ellipse(330, 545, 220, 46, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#d8b4fe'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(330, 545, 200, 39, 0, 0, TAU); ctx.stroke(); ctx.restore(); void c;
  }
  function drawStudy(now, c) {
    // bookshelf left
    ctx.fillStyle = '#3f2110'; rr(58, 120, 172, 314, 5); ctx.fill(); ctx.fillStyle = '#5b2f16'; rr(64, 126, 160, 302, 3); ctx.fill(); ctx.save(); rr(64, 126, 160, 302, 3); ctx.clip(); drawBooks(68, 130, 152, 290, 5, 3); ctx.restore();
    // desk
    ctx.fillStyle = '#3f2110'; rr(250, 362, 294, 22, 8); ctx.fill(); ctx.fillStyle = '#5b3218'; rr(260, 384, 274, 72, 8); ctx.fill(); ctx.fillStyle = '#7a4522'; ctx.fillRect(270, 392, 120, 54); ctx.fillRect(400, 392, 120, 54); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(330, 420, 4.5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(460, 420, 4.5, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(253, 230, 138, 0.3)'; ctx.fillRect(254, 366, 286, 3);
    // green banker lamp glow
    const lg = ctx.createRadialGradient(322, 340, 4, 322, 344, 92); lg.addColorStop(0, 'rgba(134, 239, 172, 0.42)'); lg.addColorStop(1, 'rgba(134, 239, 172, 0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(322, 344, 92, 0, TAU); ctx.fill(); ctx.fillStyle = '#d4a24c'; rr(318, 342, 8, 26, 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(322, 368, 18, 5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.moveTo(290, 346); ctx.quadraticCurveTo(322, 310, 354, 346); ctx.lineTo(350, 352); ctx.lineTo(294, 352); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#86efac'; ctx.beginPath(); ctx.ellipse(322, 350, 28, 5, 0, 0, TAU); ctx.fill();
    // ledger / papers & inkwell
    ctx.fillStyle = '#f1e6d0'; ctx.beginPath(); ctx.moveTo(384, 356); ctx.lineTo(444, 350); ctx.lineTo(452, 360); ctx.lineTo(392, 368); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#7f1d1d'; ctx.beginPath(); ctx.moveTo(376, 358); ctx.lineTo(392, 354); ctx.lineTo(396, 368); ctx.lineTo(380, 372); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.ellipse(478, 362, 9, 6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#cbd5e1'; ctx.fillRect(476, 344, 4, 14);
    // chair silhouette
    ctx.fillStyle = '#3d1f0f'; rr(362, 424, 74, 14, 6); ctx.fill(); rr(366, 438, 10, 38, 3); ctx.fill(); rr(422, 438, 10, 38, 3); ctx.fill();
    // globe
    ctx.fillStyle = '#5b3218'; ctx.fillRect(618, 400, 8, 40); ctx.beginPath(); ctx.ellipse(622, 442, 28, 7, 0, 0, TAU); ctx.fill(); const gg = ctx.createRadialGradient(612, 350, 4, 622, 360, 32); gg.addColorStop(0, '#93c5fd'); gg.addColorStop(0.6, '#1d4ed8'); gg.addColorStop(1, '#172554'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(622, 360, 30, 0, TAU); ctx.fill(); ctx.strokeStyle = '#d4a24c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(622, 360, 40, 14, -0.35, 0, TAU); ctx.stroke(); ctx.fillStyle = '#86efac'; ctx.beginPath(); ctx.ellipse(616, 352, 9, 6, 0.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(630, 370, 7, 5, -0.3, 0, TAU); ctx.fill(); void c;
  }
  function drawLibrary(now, c) {
    // shelf units
    for (const [sx, seed] of [[46, 1], [372, 5]]) { ctx.fillStyle = '#3b1f10'; rr(sx, 100, 302, 336, 5); ctx.fill(); ctx.fillStyle = '#573016'; rr(sx + 6, 106, 290, 324, 3); ctx.fill(); ctx.save(); rr(sx + 6, 106, 290, 324, 3); ctx.clip(); drawBooks(sx + 10, 110, 282, 312, 6, seed); ctx.restore(); }
    // rolling ladder
    ctx.strokeStyle = '#7a4a24'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(300, 448); ctx.lineTo(240, 128); ctx.moveTo(342, 448); ctx.lineTo(282, 128); ctx.stroke(); for (let i = 0; i < 8; i += 1) { const t = i / 7, y = 144 + t * 290, x1 = 240 + t * 60, x2 = 282 + t * 60; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke(); }
    // reading table
    ctx.fillStyle = '#4a2812'; rr(350, 466, 236, 22, 8); ctx.fill(); ctx.fillStyle = '#6b3d1e'; rr(358, 488, 220, 54, 8); ctx.fill(); ctx.fillStyle = '#3b1f10'; ctx.fillRect(372, 542, 14, 50); ctx.fillRect(552, 542, 14, 50); ctx.fillStyle = 'rgba(253, 230, 138, 0.3)'; ctx.fillRect(352, 470, 232, 3);
    const lg = ctx.createRadialGradient(400, 448, 3, 400, 452, 78); lg.addColorStop(0, 'rgba(253, 224, 71, 0.4)'); lg.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(400, 452, 78, 0, TAU); ctx.fill(); ctx.fillStyle = '#b45309'; ctx.fillRect(395, 444, 10, 26); ctx.beginPath(); ctx.ellipse(400, 470, 20, 5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(388, 418); ctx.lineTo(424, 416); ctx.lineTo(414, 452); ctx.lineTo(378, 458); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#f1f5f9'; ctx.beginPath(); ctx.moveTo(464, 454); ctx.lineTo(510, 450); ctx.lineTo(516, 462); ctx.lineTo(470, 468); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)'; ctx.lineWidth = 1.2; for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.moveTo(470, 456 + i * 3); ctx.lineTo(506, 453 + i * 3); ctx.stroke(); }
    // armchair right
    ctx.fillStyle = '#166534'; rr(598, 434, 86, 70, 20); ctx.fill(); rr(588, 488, 100, 40, 12); ctx.fill(); ctx.fillStyle = '#14532d'; ctx.fillRect(606, 526, 12, 20); ctx.fillRect(656, 526, 12, 20); void c;
  }
  function drawCellar(now, c) {
    // stone arch background
    ctx.fillStyle = '#2a303a'; for (let i = 0; i < 3; i += 1) { const ax = 80 + i * 200, aw = 150; ctx.beginPath(); ctx.moveTo(ax, 400); ctx.lineTo(ax, 250); ctx.arc(ax + aw / 2, 250, aw / 2, Math.PI, 0); ctx.lineTo(ax + aw, 400); ctx.closePath(); ctx.fillStyle = i === 1 ? '#11161d' : '#161c24'; ctx.fill(); ctx.strokeStyle = '#3f4754'; ctx.lineWidth = 6; ctx.stroke(); }
    for (let i = 0; i < 14; i += 1) { const bx = 30 + ((i * 97 + 23) % 660), by = 120 + ((i * 61 + 11) % 230); ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)'; ctx.lineWidth = 2; ctx.strokeRect(bx, by, 30, 16); }
    // wine racks left
    ctx.fillStyle = '#3b2112'; rr(58, 240, 164, 196, 5); ctx.fill(); ctx.strokeStyle = '#6b3d1e'; ctx.lineWidth = 4; for (let i = 0; i <= 5; i += 1) { ctx.beginPath(); ctx.moveTo(64 + i * 30, 246); ctx.lineTo(64 + i * 30, 430); ctx.stroke(); } for (let j = 0; j <= 6; j += 1) { ctx.beginPath(); ctx.moveTo(64, 246 + j * 30); ctx.lineTo(216, 246 + j * 30); ctx.stroke(); }
    for (let i = 0; i < 12; i += 1) { const cx = 80 + (i % 5) * 31, cy = 262 + Math.floor(i / 5) * 58; if ((i + 1) % 3 !== 0) { ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(cx, cy, 10, 0, TAU); ctx.fill(); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, TAU); ctx.fill(); } }
    // barrels
    for (const [bx, by] of [[264, 404], [322, 430]]) { ctx.fillStyle = '#6b3d1e'; ctx.beginPath(); ctx.ellipse(bx, by, 34, 44, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#3f2110'; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(bx, by - 16, 31, 8, 0, 0, Math.PI); ctx.stroke(); ctx.beginPath(); ctx.ellipse(bx, by + 16, 31, 8, 0, 0, Math.PI); ctx.stroke(); ctx.fillStyle = '#4a2812'; ctx.beginPath(); ctx.ellipse(bx, by - 34, 22, 9, 0, 0, TAU); ctx.fill(); }
    // crates
    const crate = (x, y, w, h) => { ctx.fillStyle = '#8b5a2b'; rr(x, y, w, h, 5); ctx.fill(); ctx.strokeStyle = '#4a2812'; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = '#6b3f1d'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 6, y + 6); ctx.lineTo(x + w - 6, y + h - 6); ctx.moveTo(x + w - 6, y + 6); ctx.lineTo(x + 6, y + h - 6); ctx.stroke(); ctx.fillStyle = 'rgba(253, 230, 138, 0.3)'; ctx.fillRect(x + 6, y + 3, w - 12, 3); };
    crate(392, 376, 124, 92); crate(430, 328, 76, 48); crate(522, 404, 72, 64);
    // lantern glow
    const lg = ctx.createRadialGradient(368, 210, 10, 368, 290, 310); lg.addColorStop(0, 'rgba(253, 200, 90, 0.35)'); lg.addColorStop(0.55, 'rgba(253, 180, 70, 0.12)'); lg.addColorStop(1, 'rgba(0, 0, 0, 0)'); ctx.fillStyle = lg; ctx.fillRect(46, 58, 628, 582); ctx.strokeStyle = '#3f2110'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(368, 104); ctx.lineTo(368, 148); ctx.stroke(); ctx.fillStyle = '#fbbf24'; rr(352, 148, 32, 46, 8); ctx.fill(); ctx.fillStyle = '#fef3c7'; rr(358, 154, 20, 34, 5); ctx.fill(); ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.ellipse(368, 172, 6 + Math.sin(now / 130) * 1.5, 11, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3; rr(350, 146, 36, 50, 8); ctx.stroke(); void c;
  }
  function drawRoomBase(now, c) {
    const pal = PALETTES[c.room] || PALETTES.foyer, top = pal[0], bottom = pal[1], paper = pal[2], accent = pal[3], FLOOR = 412;
    const wg = ctx.createLinearGradient(0, HH, 0, FLOOR); wg.addColorStop(0, top); wg.addColorStop(1, bottom); ctx.fillStyle = wg; ctx.fillRect(0, HH, W, FLOOR - HH);
    // wallpaper stripes and motif
    if (c.room === 'cellar') { ctx.fillStyle = 'rgba(148, 163, 184, 0.08)'; for (let i = 0; i < 12; i += 1) ctx.fillRect(i * 66, HH, 3, FLOOR - HH); }
    else { for (let x = 10; x < W; x += 36) { ctx.fillStyle = 'rgba(255, 255, 255, 0.035)'; ctx.fillRect(x, HH, 16, FLOOR - HH); } ctx.fillStyle = 'rgba(212, 162, 76, 0.10)'; for (let yy = 104; yy < 310; yy += 56) for (let xx = 28; xx < W; xx += 72) { ctx.save(); ctx.translate(xx + ((yy / 56) % 2) * 36, yy); ctx.rotate(Math.PI / 4); ctx.fillRect(-5, -5, 10, 10); ctx.restore(); } }
    // window
    if (WINDOWS[c.room]) { const w = WINDOWS[c.room]; drawWindow(w[0], w[1], w[2], w[3], now); }
    // ambient light flicker
    const amb = ctx.createRadialGradient(360, 250, 40, 360, 330, 430); amb.addColorStop(0, 'rgba(253, 224, 150, 0.10)'); amb.addColorStop(1, 'rgba(0, 0, 0, 0)'); ctx.fillStyle = amb; ctx.fillRect(0, HH, W, H - HH);
    // wainscoting
    const wg2 = ctx.createLinearGradient(0, 326, 0, FLOOR); wg2.addColorStop(0, 'rgba(60, 32, 16, 0.88)'); wg2.addColorStop(1, 'rgba(36, 18, 9, 0.95)'); ctx.fillStyle = wg2; ctx.fillRect(0, 326, W, FLOOR - 326); ctx.fillStyle = accent; ctx.globalAlpha = 0.55; ctx.fillRect(0, 324, W, 4); ctx.globalAlpha = 1; for (let x = 20; x < W; x += 54) { ctx.strokeStyle = 'rgba(212, 162, 76, 0.18)'; ctx.lineWidth = 2; ctx.strokeRect(x, 338, 40, 62); }
    // floor
    const fg = ctx.createLinearGradient(0, FLOOR, 0, H); fg.addColorStop(0, c.room === 'cellar' ? '#343a44' : '#6f4524'); fg.addColorStop(0.55, c.room === 'cellar' ? '#272c35' : '#553219'); fg.addColorStop(1, c.room === 'cellar' ? '#181c22' : '#351d0d'); ctx.fillStyle = fg; ctx.fillRect(0, FLOOR, W, H - FLOOR); ctx.fillStyle = 'rgba(15, 8, 4, 0.55)'; ctx.fillRect(0, FLOOR - 2, W, 6);
    ctx.save(); ctx.strokeStyle = c.room === 'cellar' ? 'rgba(148, 163, 184, 0.16)' : 'rgba(20, 10, 5, 0.38)'; ctx.lineWidth = 2; if (c.room === 'cellar') { for (let y = FLOOR + 26; y < H; y += 42) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } for (let i = 0; i <= 8; i += 1) { ctx.beginPath(); ctx.moveTo(i * 90 - 30, FLOOR); ctx.lineTo(i * 120 - 100, H); ctx.stroke(); } } else { for (let i = 0; i <= 10; i += 1) { ctx.beginPath(); ctx.moveTo(130 + i * 46, FLOOR); ctx.lineTo(-100 + i * 92, H); ctx.stroke(); } for (let i = 0; i < 5; i += 1) { const y = FLOOR + 32 + i * i * 7 + i * 14; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } } ctx.restore();
    // room plaque
    rr(254, 70, 212, 44, 10); ctx.fillStyle = 'rgba(22, 12, 28, 0.9)'; ctx.fill(); ctx.strokeStyle = accent; ctx.lineWidth = 2.5; ctx.shadowColor = accent; ctx.shadowBlur = 10; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fef3c7'; ctx.font = '900 21px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(roomName(c.room), 360, 93);
  }
  function drawSparkles(now, c) {
    const sparks = SPARK[c.room] || {}; if (!state.sparksFor) state.sparksFor = {};
    for (const s of c.searchables) { if (!s.searched && sparks[s.id]) { const p = sparks[s.id]; drawSparkle(p[0], p[1], now, false); ctx.save(); ctx.strokeStyle = 'rgba(253, 224, 71, 0.32)'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(p[0], p[1], 17 + Math.sin(now / 220) * 2, 0, TAU); ctx.stroke(); ctx.restore(); } }
    c.items.forEach((id, i) => { const p = sparks[id] || [360, 480]; const x = p[0] + (i % 2 === 0 ? -22 : 22), y = p[1] + 18 + i * 4; drawSparkle(x, y, now + 300, true, '#fef08a'); ctx.save(); ctx.fillStyle = 'rgba(254, 240, 138, 0.95)'; ctx.shadowColor = '#fde047'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill(); ctx.restore(); });
  }
  function drawVignette(c) { if (c.room === 'cellar') { const vg = ctx.createRadialGradient(368, 260, 120, 368, 320, 470); vg.addColorStop(0, 'rgba(0, 0, 0, 0)'); vg.addColorStop(0.7, 'rgba(0, 0, 0, 0.28)'); vg.addColorStop(1, 'rgba(0, 0, 0, 0.78)'); ctx.fillStyle = vg; ctx.fillRect(0, HH, W, H - HH); } else { const vg = ctx.createRadialGradient(360, 320, 180, 360, 350, 500); vg.addColorStop(0, 'rgba(0, 0, 0, 0)'); vg.addColorStop(1, 'rgba(4, 2, 10, 0.62)'); ctx.fillStyle = vg; ctx.fillRect(0, HH, W, H - HH); } }
  function drawHeader(c) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#180d2c'); hd.addColorStop(0.55, '#3b1d5e'); hd.addColorStop(1, '#180d2c'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#a78bfa'); line.addColorStop(0.5, '#fde047'); line.addColorStop(1, '#fb923c'); ctx.fillStyle = line; ctx.fillRect(0, HH - 3, W, 3);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#a78bfa'; ctx.shadowBlur = 12; ctx.fillStyle = '#fde68a'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('mystery.logo'), 20, 22); ctx.restore(); ctx.fillStyle = 'rgba(221, 214, 254, 0.95)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('mystery.logoSub'), 21, 44);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('mystery.headerGoal'), { room: c.roomNumber, turns: c.turnsLeft }), 360, 19);
    for (let i = 0; i < c.totalRooms; i += 1) { const visited = c.visited.indexOf(Core.ROOM_ORDER[i]) !== -1, px = 360 - (c.totalRooms - 1) * 8 + i * 16; ctx.fillStyle = visited ? '#fde047' : 'rgba(221, 214, 254, 0.22)'; ctx.beginPath(); ctx.arc(px, 38, i + 1 === c.roomNumber ? 4.5 : 3.4, 0, TAU); ctx.fill(); if (i + 1 === c.roomNumber) { ctx.strokeStyle = '#fff7ed'; ctx.lineWidth = 1.5; ctx.stroke(); } }
    ctx.textAlign = 'right'; ctx.fillStyle = '#fef3c7'; ctx.font = '800 13px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('mystery.headerScore'), { score: c.score }), W - 20, 22); ctx.fillStyle = '#fca5a5'; ctx.font = '800 9px "Trebuchet MS", sans-serif'; ctx.fillText('✦ ✦ ✦', W - 20, 42);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.7); ctx.font = `${p.big ? '900 22px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(18, 10, 28, 0.96)'; ctx.lineWidth = 4.5; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 220); const w = 560, h = 86, x = (W - w) / 2, y = 236; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(18, 10, 28, 0.94)'; ctx.fill(); const col = state.banner.style === 'lost' ? 'rgba(248, 113, 113, 0.95)' : state.banner.style === 'win' ? 'rgba(134, 239, 172, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.style === 'lost' ? '#ef4444' : state.banner.style === 'win' ? '#4ade80' : '#fbbf24'; ctx.shadowBlur = 15; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 25px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 230, 138, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw(now) {
    const c = Core.counts(state.game); ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); drawRoomBase(now, c);
    ctx.save(); ctx.beginPath(); ctx.rect(0, HH, W, H - HH); ctx.clip();
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    const rooms = { foyer: drawFoyer, parlor: drawParlor, kitchen: drawKitchen, dining: drawDining, bedroom: drawBedroom, study: drawStudy, library: drawLibrary, cellar: drawCellar }; (rooms[c.room] || drawFoyer)(now, c); drawSparkles(now, c); drawEffects(); ctx.restore(); drawVignette(c); ctx.restore(); drawHeader(c); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.34, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }

  // ---------- HUD, log, quick picks ----------
  function localizeLog(values) {
    const v = Object.assign({}, values || {});
    if (v.item && hasKey('mystery.item.' + v.item)) v.item = itemName(v.item);
    if (Array.isArray(v.items)) v.items = v.items.length ? v.items.map(id => hasKey('mystery.item.' + id) ? itemName(id) : id).join(', ') : t('mystery.none');
    if (v.target && hasKey('mystery.furn.' + v.target)) v.target = furnName(v.target);
    if (v.room && hasKey('mystery.roomName.' + v.room)) v.room = roomName(v.room);
    if (v.dir && hasKey('mystery.dir.' + v.dir)) v.dir = dirName(v.dir);
    if (Array.isArray(v.exits)) v.exits = v.exits.length ? v.exits.map(d => hasKey('mystery.dir.' + d) ? dirName(d) : d).join(', ') : t('mystery.exitsNone');
    if (Array.isArray(v.visited)) v.visited = v.visited.map(id => hasKey('mystery.roomName.' + id) ? roomName(id) : id).join(', ');
    return v;
  }
  function statusMessage() { const g = state.game, c = Core.counts(g); if (g.phase === 'ready') return t('mystery.readyStatus'); if (g.phase === 'won') return format(t('mystery.wonStatus'), { turns: c.turnsLeft, score: c.score }); if (g.phase === 'lost') return format(t('mystery.lostStatus'), { score: c.score }); return format(t('mystery.playingStatus'), { room: roomName(c.room), turns: c.turnsLeft, score: c.score }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateControls() { const playing = state.game.phase === 'playing'; [inputEl, goBtn, lookBtn, invBtn, mapBtn, accuseMiles, accuseClara, accuseFinch].forEach(el => { if (el) el.disabled = !playing; }); }
  function renderStats() {
    const g = state.game, c = Core.counts(g); scoreEl.textContent = String(c.score); turnsEl.textContent = String(c.turnsLeft); movesEl.textContent = String(c.moves); cluesEl.textContent = format(t('mystery.cluesValue'), { clues: c.clues, total: CLUE_TOTAL });
    roomEl.textContent = roomName(c.room); roomEl.className = 'is-calm';
    exitsEl.textContent = c.exits.length ? c.exits.map(d => hasKey('mystery.dir.' + d) ? dirName(d) : d).join(', ') : t('mystery.exitsNone'); exitsEl.className = '';
    carryEl.textContent = c.inventory.length ? c.inventory.map(id => hasKey('mystery.item.' + id) ? itemName(id) : id).join(', ') : t('mystery.carryEmpty'); carryEl.className = c.inventory.length ? 'is-calm' : '';
    bestEl.textContent = state.best === null ? t('mystery.bestNone') : format(t('mystery.bestLine'), { best: state.best });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', log = state.game.log, len = log.length, last = log[len - 1], sig = lang + '|' + len + '|' + (last ? last.key + JSON.stringify(last.values || {}) : ''); if (state.logSig === sig) return; state.logSig = sig; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('mystery.logReady'); logEl.appendChild(p); return; }
    log.slice(-6).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), localizeLog(en.values)); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('mystery.readyTitle'); journeyText.textContent = t('mystery.readyText'); journeyNext.textContent = t('mystery.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const c = Core.counts(g), best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('mystery.readyTitle'); journeyText.textContent = t('mystery.readyText'); journeyNext.textContent = t('mystery.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('mystery.wonTitle'); journeyText.textContent = format(t('mystery.wonText'), { score: c.score, turns: c.turnsLeft, moves: c.moves, clues: c.clues, cluesTotal: CLUE_TOTAL, best }); journeyNext.textContent = t('mystery.playAgain'); }
    else { journeyTitle.textContent = t('mystery.lostTitle'); journeyText.textContent = format(t('mystery.lostText'), { score: c.score, moves: c.moves, clues: c.clues, cluesTotal: CLUE_TOTAL, best }); journeyNext.textContent = t('mystery.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderQuick() {
    const g = state.game, c = Core.counts(g), playing = g.phase === 'playing'; const sig = [window.I18N ? window.I18N.lang : 'en', playing, c.room, c.exits.join(','), c.lockedDirs.join(','), c.searchables.map(s => (s.searched ? '1' : '0')).join(''), c.items.join(',')].join('|'); if (state.quickSig === sig) return; state.quickSig = sig; quickEl.innerHTML = ''; if (!playing) return;
    const add = (cmd, label, kind) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'mystery-quick-btn'; b.dataset.cmd = cmd; b.dataset.kind = kind; b.textContent = label; quickEl.appendChild(b); };
    c.exits.forEach(d => add('go ' + d, format(t('mystery.goPrefix'), { dir: dirName(d) }), 'exit'));
    c.searchables.forEach(s => { if (!s.searched) add('search ' + s.id, format(t('mystery.searchPrefix'), { target: furnName(s.id) }), 'search'); });
    c.items.forEach(id => add('take ' + id, format(t('mystery.takePrefix'), { item: itemName(id) }), 'take'));
    if (!quickEl.children.length) { const sp = document.createElement('span'); sp.className = 'mystery-quick-empty'; sp.textContent = '—'; quickEl.appendChild(sp); }
  }
  function renderAll() { renderStatus(); renderStats(); updateControls(); renderLog(); renderJourney(); renderQuick(); draw(performance.now()); }

  // ---------- events and flow ----------
  function burst(x, y, color, n, speed, size) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 130) * (0.35 + Math.random()); state.particles.push({ x: clamp(x, 20, W - 20), y: clamp(y, HH + 10, H - 10), vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.55 * (0.5 + Math.random() * 0.6), maxLife: 0.55, color, size: (size || 2.6) * (0.6 + Math.random()), gravity: 70 }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 100, W - 100), y: clamp(y, HH + 34, H - 40), text, color: color || '#fef08a', life: life || 0.95, maxLife: life || 0.95, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.44, maxLife: maxLife || 0.44, radius: radius || 14, speed: speed || 170 }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 170) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 22 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function sparkPos(room, id) { const s = SPARK[room] || {}; const p = s[id] || [360, 360]; return { x: p[0], y: p[1] }; }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'found') { const p = sparkPos(g.room, ev.target); ring(p.x, p.y, 'rgba(253, 224, 71, ALPHA)', 0.45, 14, 170); burst(p.x, p.y, '#fde047', 14, 140, 2.6); burst(p.x, p.y, '#fff7ed', 8, 100, 2); popup(p.x, p.y - 30, t('mystery.popupFound'), '#fef08a', true, 0.9); }
      else if (ev.type === 'take') { const p = sparkPos(g.room, ev.item); ring(p.x, p.y, 'rgba(134, 239, 172, ALPHA)', 0.45, 16, 180); burst(p.x, p.y, '#fde047', 14, 150, 2.6); burst(p.x, p.y, '#86efac', 8, 110, 2.2); popup(p.x, p.y - 30, format(t('mystery.popupTake'), { points: Core.ITEMS[ev.item].points }), '#bbf7d0', false, 0.9); }
      else if (ev.type === 'clue') { ring(360, 93, 'rgba(253, 224, 71, ALPHA)', 0.4, 12, 130); }
      else if (ev.type === 'locked') { popup(360, 176, t('mystery.popupLocked'), '#fecaca', false, 0.85); state.shakeUntil = now + 110; }
      else if (ev.type === 'dark') { popup(360, 176, t('mystery.popupDark'), '#e2e8f0', false, 0.85); state.shakeUntil = now + 90; }
      else if (ev.type === 'noProof') { popup(360, 176, t('mystery.popupNoProof'), '#fecaca', false, 0.85); state.shakeUntil = now + 90; }
      else if (ev.type === 'wrongAccuse') { popup(360, 176, t('mystery.popupAlibi'), '#fef08a', false, 0.9); state.shakeUntil = now + 110; }
      else if (ev.type === 'matchEnd') { syncBest(ev.score); if (ev.won) { state.banner = { title: t('mystery.bannerWon'), sub: format(t('mystery.bannerWonSub'), { score: ev.score }), until: now + 4500, style: 'win' }; state.flashUntil = now + 240; state.flashColor = 'rgba(253, 224, 71, 0.22)'; burst(360, 300, '#fde047', 36, 240, 3.2); burst(360, 300, '#86efac', 22, 190, 2.8); } else { state.banner = { title: t('mystery.bannerLost'), sub: format(t('mystery.bannerLostSub'), { score: ev.score }), until: now + 4500, style: 'lost' }; state.flashUntil = now + 240; state.flashColor = 'rgba(248, 113, 113, 0.28)'; } renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function execute(raw) { if (state.game.phase !== 'playing') return; const ev = Core.command(state.game, raw); if (ev.length) handleEvents(ev); renderAll(); }
  function submitCommand() { const raw = inputEl.value.trim(); if (!raw) return; execute(raw); inputEl.value = ''; inputEl.focus({ preventScroll: true }); }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    const now = performance.now(); Core.start(state.game); state.lastPhase = 'playing'; state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.logSig = null; state.quickSig = null; state.banner = { title: t('mystery.bannerStart'), sub: t('mystery.bannerStartSub'), until: now + 1600, style: 'normal' }; inputEl.value = ''; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  goBtn.addEventListener('click', submitCommand); inputEl.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); submitCommand(); } });
  lookBtn.addEventListener('click', () => execute('look')); invBtn.addEventListener('click', () => execute('inventory')); mapBtn.addEventListener('click', () => execute('map')); accuseMiles.addEventListener('click', () => execute('accuse miles')); accuseClara.addEventListener('click', () => execute('accuse clara')); accuseFinch.addEventListener('click', () => execute('accuse finch'));
  quickEl.addEventListener('click', (event) => { const btn = event.target.closest('button[data-cmd]'); if (btn && state.game.phase === 'playing') { execute(btn.dataset.cmd); canvas.focus({ preventScroll: true }); } });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  document.addEventListener('keydown', (event) => { const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return; if (String(event.key).toLowerCase() === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); } });
  document.addEventListener('languagechange', () => { state.logSig = null; state.quickSig = null; renderAll(); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll();
  (function frame(now) { const dt = Math.min(0.05, Math.max(0, (now - state.lastTime) / 1000)); state.lastTime = now; effects(dt); draw(now); window.requestAnimationFrame(frame); })(performance.now());
  window.MysteryHouseGame = { getState: () => state.game, getBest: () => state.best };
})();
