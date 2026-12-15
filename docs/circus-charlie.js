(function () {
  const Core = window.CircusCharlieCore;
  if (!Core) return;
  const canvas = document.getElementById('circus-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('circus-journey');
  const journeyTitle = document.getElementById('circus-journey-title');
  const journeyText = document.getElementById('circus-journey-text');
  const journeyNext = document.getElementById('circus-journey-next');
  const logEl = document.getElementById('circus-log');
  const statusDot = document.getElementById('circus-status-dot');
  const statusText = document.getElementById('circus-status-text');
  const scoreEl = document.getElementById('circus-score');
  const actEl = document.getElementById('circus-act');
  const livesEl = document.getElementById('circus-lives');
  const perfectEl = document.getElementById('circus-perfect');
  const bestEl = document.getElementById('circus-best');
  const newButton = document.getElementById('circus-new');
  const tapButton = document.getElementById('circus-tap');

  const W = 720, H = 640, HEADER_H = 64, FOOTER_Y = 520, FOOTER_H = 104;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-circus-charlie-best';
  const ACT_NAMES = ['lion', 'rope', 'trampoline', 'juggling', 'fire', 'cannon'];

  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null,
    lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    perfects: 0, particles: [], rings: [], popups: [], banner: null,
    flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1
  };

  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m));
  }
  function loadBest() {
    try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; }
  }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() {
    if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) {
      state.best = state.game.score; saveBest();
    }
  }
  function formatEntry(entry) {
    const values = {};
    Object.entries(entry.values || {}).forEach(([k, v]) => { values[k] = typeof v === 'string' && v.startsWith('circus.') ? t(v) : v; });
    return format(t(entry.key), values);
  }
  function actName(index) { return t('circus.act.' + ACT_NAMES[Math.max(0, Math.min(ACT_NAMES.length - 1, index))]); }
  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H);
    bg.addColorStop(0, '#240d1c'); bg.addColorStop(0.6, '#160914'); bg.addColorStop(1, '#09040b');
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // tent stripes
    const stripeW = 64;
    for (let i = 0; i < W / stripeW; i += 1) {
      if (i % 2 === 0) continue;
      ctx.fillStyle = 'rgba(190, 24, 93, 0.16)';
      ctx.beginPath();
      ctx.moveTo(i * stripeW, HEADER_H);
      ctx.lineTo((i + 1) * stripeW, HEADER_H);
      ctx.lineTo(((i + 1) * stripeW) + 38, FOOTER_Y);
      ctx.lineTo((i * stripeW) + 38, FOOTER_Y);
      ctx.closePath(); ctx.fill();
    }
    // valance
    for (let x = 0; x <= W; x += 60) {
      ctx.fillStyle = '#9f1239';
      ctx.beginPath(); ctx.arc(x + 30, HEADER_H, 30, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(x, HEADER_H + 2, 4, 0, Math.PI * 2); ctx.fill();
    }
    // spotlights
    const glow = ctx.createRadialGradient(360, 300, 20, 360, 300, 350);
    glow.addColorStop(0, 'rgba(253, 230, 138, 0.22)'); glow.addColorStop(0.55, 'rgba(253, 230, 138, 0.06)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, HEADER_H, W, 460);
    ctx.save();
    ctx.globalAlpha = 0.18; ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.moveTo(150, HEADER_H); ctx.lineTo(255, HEADER_H); ctx.lineTo(420, 470); ctx.lineTo(240, 470); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(465, HEADER_H); ctx.lineTo(570, HEADER_H); ctx.lineTo(480, 470); ctx.lineTo(300, 470); ctx.closePath(); ctx.fill();
    ctx.restore();
    // ring floor
    const floor = ctx.createLinearGradient(0, 420, 0, FOOTER_Y);
    floor.addColorStop(0, 'rgba(120, 53, 15, 0.18)'); floor.addColorStop(1, 'rgba(120, 53, 15, 0.55)');
    ctx.fillStyle = floor; ctx.fillRect(0, 420, W, FOOTER_Y - 420);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.33)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(360, 432, 290, 52, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.16)'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.ellipse(360, 440, 220, 30, 0, 0, Math.PI * 2); ctx.stroke();
    // audience silhouettes
    ctx.fillStyle = 'rgba(4, 2, 6, 0.7)';
    for (let i = 0; i < 11; i += 1) {
      const x = 34 + i * 66, r = 18 + (i % 3) * 3;
      ctx.beginPath(); ctx.arc(x, FOOTER_Y - 6, r, Math.PI, Math.PI * 2); ctx.fill();
    }
  }

  function drawCharlie(x, y, pose, scale) {
    const s = scale || 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 70, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
    // legs
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath();
    if (pose === 'jump') { ctx.moveTo(-9, 22); ctx.lineTo(-28, 48); ctx.moveTo(9, 22); ctx.lineTo(30, 42); }
    else if (pose === 'balance') { ctx.moveTo(-8, 22); ctx.lineTo(-18, 64); ctx.moveTo(8, 22); ctx.lineTo(18, 64); }
    else if (pose === 'ride') { ctx.moveTo(-8, 22); ctx.lineTo(-20, 50); ctx.moveTo(8, 22); ctx.lineTo(25, 48); }
    else { ctx.moveTo(-9, 22); ctx.lineTo(-14, 64); ctx.moveTo(9, 22); ctx.lineTo(16, 64); }
    ctx.stroke();
    // boots
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.ellipse(pose === 'balance' ? -20 : pose === 'jump' ? -30 : -15, 66, 12, 6, pose === 'balance' ? 0 : 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(pose === 'balance' ? 20 : pose === 'jump' ? 32 : 17, 65, 12, 6, 0, 0, Math.PI * 2); ctx.fill();
    // torso
    ctx.fillStyle = '#facc15'; roundRect(-22, -20, 44, 50, 14); ctx.fill();
    ctx.fillStyle = '#dc2626'; ctx.fillRect(-22, 4, 44, 9);
    for (let i = -14; i <= 14; i += 14) { ctx.fillStyle = i % 28 === 0 ? '#1d4ed8' : '#f8fafc'; ctx.beginPath(); ctx.arc(i, -3, 4, 0, Math.PI * 2); ctx.fill(); }
    // arms
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath();
    if (pose === 'balance' || pose === 'jump') { ctx.moveTo(-19, -8); ctx.lineTo(-52, -22); ctx.moveTo(19, -8); ctx.lineTo(52, -22); }
    else if (pose === 'juggle') { ctx.moveTo(-19, -8); ctx.lineTo(-40, -34); ctx.moveTo(19, -8); ctx.lineTo(40, -34); }
    else if (pose === 'ride') { ctx.moveTo(-19, -8); ctx.lineTo(-44, -30); ctx.moveTo(19, -8); ctx.lineTo(40, 8); }
    else { ctx.moveTo(-19, -8); ctx.lineTo(-34, 20); ctx.moveTo(19, -8); ctx.lineTo(36, 18); }
    ctx.stroke();
    // head
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -45, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.arc(0, -48, 19, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-7, -43, 2.3, 0, Math.PI * 2); ctx.arc(7, -43, 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, -37, 6, 0.15, Math.PI - 0.15); ctx.stroke();
    // ringmaster hat
    ctx.fillStyle = '#dc2626'; roundRect(-18, -74, 36, 17, 4); ctx.fill();
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(-18, -61, 36, 4);
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(-21, -79, 42, 6);
    ctx.restore();
  }

  function drawLion(x, y) {
    ctx.save(); ctx.translate(x, y);
    // pedestal
    ctx.fillStyle = '#7f1d1d'; roundRect(-84, 44, 168, 34, 10); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-84, 44, 168, 6);
    ctx.fillStyle = '#fde68a'; ctx.font = '900 11px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★ ★ ★', 0, 66);
    // body
    ctx.fillStyle = '#d97706'; roundRect(-58, -8, 118, 62, 26); ctx.fill();
    // mane
    ctx.fillStyle = '#92400e';
    for (let i = 0; i < 12; i += 1) { const a = (i / 12) * Math.PI * 2; ctx.beginPath(); ctx.arc(44 + Math.cos(a) * 29, -20 + Math.sin(a) * 29, 16, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(44, -20, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.ellipse(53, -10, 15, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.arc(48, -26, 3, 0, Math.PI * 2); ctx.arc(61, -26, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(54, -18); ctx.lineTo(61, -14); ctx.lineTo(54, -11); ctx.closePath(); ctx.fill();
    // tail
    ctx.strokeStyle = '#d97706'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-54, 6); ctx.quadraticCurveTo(-92, -8, -78, -36); ctx.stroke();
    ctx.fillStyle = '#92400e'; ctx.beginPath(); ctx.arc(-78, -40, 10, 0, Math.PI * 2); ctx.fill();
    // hoop
    ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(44, -20, 46, 0.55, Math.PI * 2 - 0.55); ctx.stroke();
    ctx.restore();
    drawCharlie(x - 72, y - 44, 'stand', 0.78);
  }

  function drawRope(x, y) {
    ctx.save(); ctx.translate(x, y);
    // posts
    ctx.fillStyle = '#475569'; ctx.fillRect(-258, -20, 14, 110); ctx.fillRect(244, -20, 14, 110);
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(-251, -26, 12, 0, Math.PI * 2); ctx.arc(251, -26, 12, 0, Math.PI * 2); ctx.fill();
    // wire
    ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-244, -10); ctx.quadraticCurveTo(0, 18, 244, -10); ctx.stroke();
    ctx.strokeStyle = 'rgba(254,243,199,0.3)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(-244, -10); ctx.quadraticCurveTo(0, 18, 244, -10); ctx.stroke();
    // flags
    for (let i = -3; i <= 3; i += 1) {
      const fx = i * 68, fy = 4 - Math.abs(i) * 1.5;
      ctx.fillStyle = i % 2 === 0 ? '#fb7185' : '#38bdf8';
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 20, fy + 9); ctx.lineTo(fx, fy + 18); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // balancing pole
    ctx.save(); ctx.translate(x, y + 10); ctx.rotate(-0.08);
    ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-128, -42); ctx.lineTo(128, -42); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(-130, -42, 8, 0, Math.PI * 2); ctx.arc(130, -42, 8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    drawCharlie(x, y + 12, 'balance', 0.95);
  }

  function drawTrampoline(x, y) {
    ctx.save(); ctx.translate(x, y);
    // legs
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-142, 72); ctx.lineTo(-160, 112); ctx.moveTo(142, 72); ctx.lineTo(160, 112); ctx.moveTo(-78, 78); ctx.lineTo(-88, 112); ctx.moveTo(78, 78); ctx.lineTo(88, 112); ctx.stroke();
    // mat
    ctx.fillStyle = '#0e7490'; ctx.beginPath(); ctx.ellipse(0, 72, 150, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(0, 66, 150, 24, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)'; ctx.beginPath(); ctx.ellipse(0, 66, 120, 14, 0, 0, Math.PI * 2); ctx.fill();
    // spring arcs
    ctx.strokeStyle = 'rgba(254,243,199,0.35)'; ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) { ctx.beginPath(); ctx.moveTo(i * 48, 60); ctx.lineTo(i * 60, 24); ctx.stroke(); }
    // stars around charlie
    ctx.fillStyle = '#fde68a';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2, sx = Math.cos(a) * 104, sy = -54 + Math.sin(a) * 44;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(a); ctx.beginPath();
      for (let k = 0; k < 8; k += 1) { const r = k % 2 === 0 ? 10 : 4; const ang = (k / 8) * Math.PI * 2; ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.restore();
    drawCharlie(x, y - 66, 'jump', 0.98);
  }

  function drawJuggling(x, y) {
    for (let i = 0; i < 5; i += 1) {
      ctx.save(); ctx.translate(x - 180 + i * 90, y + 86);
      ctx.fillStyle = i % 2 === 0 ? '#fb7185' : '#38bdf8';
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.arc(-7, -8, 7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const colors = ['#fb7185', '#38bdf8', '#fbbf24'];
    for (let i = 0; i < 3; i += 1) {
      const bx = x - 84 + i * 84;
      const by = y - 88 - Math.abs(Math.sin((i + 0.5) * 1.05)) * 40;
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.4)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx, y - 154); ctx.quadraticCurveTo(bx + (i - 1) * 30, by - 28, bx, by); ctx.stroke();
      ctx.fillStyle = colors[i]; ctx.beginPath(); ctx.arc(bx, by, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(bx - 5, by - 5, 4, 0, Math.PI * 2); ctx.fill();
    }
    drawCharlie(x, y + 6, 'juggle', 1.02);
  }

  function drawFire(x, y) {
    ctx.save(); ctx.translate(x, y);
    // ring
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 12; ctx.beginPath(); ctx.ellipse(0, 0, 170, 118, 0, 0, Math.PI * 2); ctx.stroke();
    // flames
    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * Math.PI * 2;
      const fx = Math.cos(a) * 170, fy = Math.sin(a) * 118;
      const flick = 1 + 0.25 * Math.sin(performance.now() / 110 + i * 1.7);
      ctx.save(); ctx.translate(fx, fy); ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = i % 2 === 0 ? '#f97316' : '#fbbf24';
      ctx.beginPath(); ctx.moveTo(0, -20 * flick); ctx.quadraticCurveTo(13, 0, 0, 16); ctx.quadraticCurveTo(-13, 0, 0, -20 * flick); ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, 152, 102, 0, 0, Math.PI * 2); ctx.stroke();
    // platform
    ctx.fillStyle = '#7f1d1d'; roundRect(-130, 124, 260, 22, 8); ctx.fill();
    ctx.restore();
    drawCharlie(x - 18, y - 22, 'jump', 0.82);
    ctx.save(); ctx.translate(x + 46, y - 100);
    ctx.fillStyle = '#f97316';
    for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.arc(-14 + i * 14, 0, 15 - i * 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(-8, 2, 8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawCannon(x, y) {
    ctx.save(); ctx.translate(x, y);
    // base
    ctx.fillStyle = '#7f1d1d'; roundRect(-174, 86, 180, 28, 8); ctx.fill();
    // wheel
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(-92, 80, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f1d0b'; ctx.beginPath(); ctx.arc(-92, 80, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(-92, 80, 8, 0, Math.PI * 2); ctx.fill();
    // barrel
    ctx.save(); ctx.translate(-92, 44); ctx.rotate(-0.55);
    ctx.fillStyle = '#334155'; roundRect(-34, -24, 158, 48, 18); ctx.fill();
    ctx.fillStyle = '#64748b'; roundRect(-24, -15, 136, 12, 6); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(120, 0, 27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(120, 0, 18, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // smoke puffs
    const colors = ['rgba(253,230,138,0.45)', 'rgba(251,113,133,0.35)', 'rgba(125,211,252,0.35)'];
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = colors[i % 3];
      ctx.beginPath(); ctx.arc(-20 + i * 46, -54 - i * 24, 18 + i * 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // charlie flying out
    ctx.save(); ctx.translate(x + 150, y - 118); ctx.rotate(0.55);
    drawCharlie(0, 0, 'jump', 0.82);
    ctx.restore();
    // stars
    ctx.fillStyle = '#fef08a';
    [ [x + 66, y - 180], [x + 196, y - 62], [x + 236, y - 142] ].forEach(([sx, sy], i) => {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(i * 0.7 + performance.now() / 900);
      ctx.beginPath(); for (let k = 0; k < 8; k += 1) { const r = k % 2 === 0 ? 12 : 5, a = (k / 8) * Math.PI * 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    });
  }

  function drawAct() {
    const act = Math.min(state.game.act, Core.MAX_ACTS - 1);
    const cx = 360, cy = 300;
    if (act === 0) drawLion(cx, cy);
    else if (act === 1) drawRope(cx, cy);
    else if (act === 2) drawTrampoline(cx, cy);
    else if (act === 3) drawJuggling(cx, cy);
    else if (act === 4) drawFire(cx, cy);
    else drawCannon(cx, cy - 10);
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const a = Math.max(0, ring.life / ring.maxLife);
      ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4;
      ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    state.popups.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.4);
      ctx.fillStyle = p.color || '#fde68a'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawFooter() {
    const game = state.game;
    ctx.save();
    roundRect(44, FOOTER_Y + 4, 632, FOOTER_H - 12, 18);
    ctx.fillStyle = 'rgba(9, 4, 11, 0.86)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.3)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(254, 243, 199, 0.65)'; ctx.font = '800 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('circus.timerLabel'), 68, FOOTER_Y + 24);
    ctx.textAlign = 'right';
    ctx.fillText(format(t('circus.actLabel'), { act: Math.min(Core.MAX_ACTS, game.act + 1), name: actName(game.act) }), 652, FOOTER_Y + 24);
    // track
    const bx = 68, by = FOOTER_Y + 48, bw = 584, bh = 26;
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; roundRect(bx, by, bw, bh, 13); ctx.fill();
    // target zone
    const zx = bx + bw * game.zone.start, zw = bw * (game.zone.end - game.zone.start);
    const zoneGrad = ctx.createLinearGradient(zx, 0, zx + zw, 0);
    zoneGrad.addColorStop(0, 'rgba(74, 222, 128, 0.55)'); zoneGrad.addColorStop(0.5, 'rgba(134, 239, 172, 0.95)'); zoneGrad.addColorStop(1, 'rgba(74, 222, 128, 0.55)');
    ctx.fillStyle = zoneGrad; roundRect(zx, by + 3, zw, bh - 6, 10); ctx.fill();
    ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(zx + zw / 2, by - 4); ctx.lineTo(zx + zw / 2, by + bh + 4); ctx.stroke();
    // ticks
    for (let i = 1; i < 10; i += 1) { ctx.fillStyle = 'rgba(254,243,199,0.16)'; ctx.fillRect(bx + (bw * i) / 10, by + 4, 1, bh - 8); }
    // marker
    const mx = bx + bw * game.marker;
    ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 16;
    ctx.fillStyle = '#fef3c7'; roundRect(mx - 6, by - 8, 12, bh + 16, 6); ctx.fill();
    ctx.fillStyle = '#fb7185'; roundRect(mx - 3, by - 4, 6, bh + 8, 3); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(mx, by - 11, 6, 0, Math.PI * 2); ctx.stroke();
    // bottom hint strip
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(254, 243, 199, 0.56)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('circus.footerHint'), 360, FOOTER_Y + 88);
    ctx.restore();
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#3b1026'); header.addColorStop(1, '#170912');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.35)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('circus.logo'), 26, 25);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('circus.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('circus.headerAct'), { act: Math.min(Core.MAX_ACTS, game.act + 1), max: Core.MAX_ACTS }), W - 26, 21);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('circus.headerLives'), { lives: game.lives }), W - 26, 38);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('circus.headerScore'), { score: game.score }), W - 26, 55);
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 470, height = 92, x = (W - width) / 2, y = 78;
    roundRect(x, y, width, height, 20); ctx.fillStyle = 'rgba(12, 5, 14, 0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 25px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 34);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.82)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 64); ctx.restore();
  }

  function drawFlash() {
    const now = performance.now();
    if (now >= state.flashUntil) return;
    const remaining = state.flashUntil - now;
    ctx.save(); ctx.globalAlpha = Math.min(0.6, remaining / 320);
    ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore();
  }

  function draw() {
    const now = performance.now();
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 240) * 6;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawBackground();
    drawAct();
    drawEffects();
    ctx.restore();
    drawFooter(); drawHeader(); drawBanner(); drawFlash();
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 560);
    vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,0,0.56)');
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('circus.readyStatus');
    if (g.phase === 'won') return t('circus.wonStatus');
    if (g.phase === 'lost') return t('circus.lostStatus');
    return format(t('circus.playingStatus'), { act: g.act + 1, name: actName(g.act) });
  }
  function renderStatus() {
    statusText.textContent = statusMessage();
    statusDot.className = `circus-status-dot ${state.game.phase}`;
  }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score);
    const shownAct = g.phase === 'won' ? Core.MAX_ACTS : Math.min(Core.MAX_ACTS, g.act + 1);
    actEl.textContent = format(t('circus.actValue'), { act: shownAct, max: Core.MAX_ACTS });
    livesEl.textContent = String(g.lives);
    perfectEl.textContent = String(state.perfects);
    bestEl.textContent = state.best === null ? t('circus.bestNone') : format(t('circus.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    tapButton.disabled = !playing;
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) {
      const line = document.createElement('p'); line.className = 'circus-line is-system'; line.textContent = t('circus.logReady'); logEl.appendChild(line); return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p'); line.className = `circus-line is-${entry.kind || 'narration'}`; line.textContent = formatEntry(entry); logEl.appendChild(line);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') {
      journeyTitle.textContent = t('circus.readyTitle'); journeyText.textContent = t('circus.readyText'); journeyNext.textContent = t('circus.startShow');
    } else if (g.phase === 'won') {
      journeyTitle.textContent = t('circus.wonTitle');
      journeyText.textContent = format(t('circus.wonText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('circus.playAgain');
    } else {
      journeyTitle.textContent = t('circus.lostTitle');
      journeyText.textContent = format(t('circus.lostText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('circus.playAgain');
    }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function spawnBurst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random());
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6 });
    }
  }
  function spawnPopup(x, y, text, color) { state.popups.push({ x, y, text, color: color || '#fde68a', life: 1, maxLife: 1 }); }
  function spawnRing(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 18 }); }
  function updateEffects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 40 * dt; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 140 * dt; r.life -= dt; });
    state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 26 * dt; p.life -= dt; });
    state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'success') {
        spawnBurst(360, 310, '#fde68a', event.perfect ? 30 : 18, 170);
        spawnRing(360, 310, event.perfect ? 'rgba(134, 239, 172, ALPHA)' : 'rgba(251, 191, 36, ALPHA)', 0.65);
        spawnPopup(360, 258, `+${event.points}${event.perfect ? ' ★' : ''}`, event.perfect ? '#86efac' : '#fde68a');
        if (event.perfect) state.perfects += 1;
        state.flashUntil = now + 180; state.flashColor = 'rgba(255, 240, 180, 0.16)';
      } else if (event.type === 'actStart') {
        state.banner = { title: format(t('circus.actBanner'), { act: event.act + 1, name: actName(event.act) }), sub: t('circus.actBannerSub'), until: now + 1100 };
      } else if (event.type === 'miss') {
        spawnBurst(360, 340, '#fb7185', 24, 170);
        spawnRing(360, 340, 'rgba(251, 113, 133, ALPHA)', 0.65);
        spawnPopup(360, 268, t('circus.missPopup'), '#fda4af');
        state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320;
        if (state.game.phase === 'playing') {
          state.banner = { title: t('circus.missBanner'), sub: format(t('circus.missBannerSub'), { act: state.game.act + 1 }), until: now + 900 };
        }
      } else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) {
          spawnBurst(360, 300, '#fbbf24', 42, 210);
          state.banner = { title: t('circus.wonBanner'), sub: format(t('circus.wonBannerSub'), { bonus: event.bonus }), until: now + 1600 };
        } else {
          state.banner = { title: t('circus.lostBanner'), sub: format(t('circus.lostBannerSub'), { score: event.score }), until: now + 1400 };
        }
        renderAll();
        window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourneyIntoView(); }, 40);
      }
    });
  }

  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1);
    state.lastTime = now;
    if (state.game.phase === 'playing') {
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12) {
        const events = Core.update(state.game, FIXED_STEP);
        if (events.length) handleEvents(events);
        state.accumulator -= FIXED_STEP; steps += 1;
      }
      if (steps >= 12) state.accumulator = 0;
    }
    state.hudTimer += delta;
    if (state.hudTimer >= 0.08) {
      state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney();
    }
    updateEffects(delta); draw(); window.requestAnimationFrame(frame);
  }

  function scrollBoardIntoView() {
    const header = document.querySelector('.site-header');
    const offset = (header ? header.offsetHeight : 0) + 8;
    const top = canvas.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }
  function scrollJourneyIntoView() {
    const header = document.querySelector('.site-header');
    const offset = (header ? header.offsetHeight : 0) + 8;
    const top = journey.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }
  function startGame() {
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.perfects = 0; state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('circus.actBanner'), { act: 1, name: actName(0) }), sub: t('circus.actBannerSub'), until: performance.now() + 1100 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1;
    renderAll(); canvas.focus({ preventScroll: true }); scrollBoardIntoView();
  }

  function tap() {
    if (state.game.phase !== 'playing') return;
    const events = Core.tap(state.game);
    handleEvents(events); renderAll();
  }

  tapButton.addEventListener('pointerdown', (event) => { event.preventDefault(); tap(); canvas.focus({ preventScroll: true }); });
  tapButton.addEventListener('click', (event) => { if (event.detail === 0) { tap(); canvas.focus({ preventScroll: true }); } });
  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (target && target.isContentEditable) return;
    if (event.key === 'r' || event.key === 'R') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      if (target && target.closest && target.closest('button, a')) return;
      event.preventDefault(); if (!event.repeat) tap(); return;
    }
  });

  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);

  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.CircusCharlieGame = { getState: () => state.game, getBest: () => state.best, getPerfects: () => state.perfects };
})();
