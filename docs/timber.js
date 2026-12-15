(function () {
  const Core = window.TimberCore;
  if (!Core) return;
  const canvas = document.getElementById('timber-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('timber-journey');
  const journeyTitle = document.getElementById('timber-journey-title');
  const journeyText = document.getElementById('timber-journey-text');
  const journeyNext = document.getElementById('timber-journey-next');
  const logEl = document.getElementById('timber-log');
  const statusDot = document.getElementById('timber-status-dot');
  const statusText = document.getElementById('timber-status-text');
  const scoreEl = document.getElementById('timber-score');
  const treeEl = document.getElementById('timber-tree');
  const chopsEl = document.getElementById('timber-chops');
  const livesEl = document.getElementById('timber-lives');
  const nextEl = document.getElementById('timber-next');
  const timeEl = document.getElementById('timber-time');
  const timeFillEl = document.getElementById('timber-time-fill');
  const bestEl = document.getElementById('timber-best');
  const newButton = document.getElementById('timber-new');
  const chopButtons = Array.from(document.querySelectorAll('[data-timber-side]'));

  const W = 720, H = 640, HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-timber-best';
  const GROUND_Y = 520;
  const TRUNK_X = 360;
  const LOGGER_LEFT = 258;
  const LOGGER_RIGHT = 462;
  const THEMES = [
    { skyTop: '#0b2324', skyBottom: '#4f7f6e', far: '#173c30', ground: '#1d3822', groundDark: '#102214', trunk: '#7a4a24', trunkLight: '#a16207', canopy: '#166534', canopy2: '#15803d', sun: '#fde68a' },
    { skyTop: '#2a1811', skyBottom: '#c97b3e', far: '#4a2e1e', ground: '#3a2a14', groundDark: '#1f150a', trunk: '#6b3f1e', trunkLight: '#92400e', canopy: '#3f6212', canopy2: '#4d7c0f', sun: '#fef3c7' },
    { skyTop: '#1c1132', skyBottom: '#a14b6b', far: '#2b1a3a', ground: '#2a1b30', groundDark: '#140d19', trunk: '#5b2e18', trunkLight: '#92400e', canopy: '#14532d', canopy2: '#15803d', sun: '#fde68a' }
  ];

  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null,
    lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null,
    flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, swingLeftUntil: 0, swingRightUntil: 0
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
    Object.entries(entry.values || {}).forEach(([k, v]) => { values[k] = v; });
    return format(t(entry.key), values);
  }
  function treeName(key) { return t('timber.tree.' + (key || state.game.treeKey)); }
  function sideName(side) { return t(side === 'left' ? 'timber.sideLeft' : 'timber.sideRight'); }
  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

  function drawBackground(game) {
    const theme = THEMES[Math.max(0, Math.min(2, game.tree - 1))];
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, GROUND_Y);
    sky.addColorStop(0, theme.skyTop); sky.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, GROUND_Y - HEADER_H);
    // sun
    const sunX = 588, sunY = 152;
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 100);
    glow.addColorStop(0, 'rgba(253, 230, 138, 0.3)'); glow.addColorStop(1, 'rgba(253, 230, 138, 0)');
    ctx.fillStyle = glow; ctx.fillRect(480, 50, 220, 220);
    ctx.fillStyle = theme.sun; ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();
    // clouds
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    [[90, 130, 80, 12], [182, 174, 56, 9], [470, 104, 64, 10]].forEach(([x, y, w, h]) => {
      roundRect(x, y, w, h, h / 2); ctx.fill();
      roundRect(x + 16, y - 8, w * 0.55, h, h / 2); ctx.fill();
    });
    // distant pines
    ctx.fillStyle = theme.far;
    for (let i = 0; i < 12; i += 1) {
      const x = 20 + i * 64, h = 74 + (i % 3) * 24;
      ctx.beginPath(); ctx.moveTo(x, GROUND_Y - 118); ctx.lineTo(x - 34, GROUND_Y - 118 + h); ctx.lineTo(x + 34, GROUND_Y - 118 + h); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(0, GROUND_Y - 44, W, 44);
    // ground
    const ground = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    ground.addColorStop(0, theme.ground); ground.addColorStop(1, theme.groundDark);
    ctx.fillStyle = ground; ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(0, GROUND_Y, W, 4);
    // grass tufts
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.25)'; ctx.lineWidth = 2;
    for (let i = 0; i < 14; i += 1) {
      const gx = 24 + i * 52 + (i % 3) * 7;
      ctx.beginPath(); ctx.moveTo(gx, GROUND_Y + 4); ctx.lineTo(gx - 4, GROUND_Y - 6); ctx.moveTo(gx, GROUND_Y + 4); ctx.lineTo(gx + 2, GROUND_Y - 8); ctx.stroke();
    }
    // vignette
    const vig = ctx.createRadialGradient(W / 2, 320, 220, W / 2, 320, 560);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawTree(game) {
    const theme = THEMES[Math.max(0, Math.min(2, game.tree - 1))];
    const progress = game.target ? game.chopsDone / game.target : 0;
    const sway = Math.sin(game.time * 2.2) * (1 + progress * 3);
    ctx.save(); ctx.translate(TRUNK_X, GROUND_Y);
    // roots
    ctx.fillStyle = theme.trunk;
    ctx.beginPath(); ctx.moveTo(-92, 2); ctx.quadraticCurveTo(-64, -18, -48, -8); ctx.lineTo(-42, -40); ctx.lineTo(42, -40); ctx.lineTo(48, -8); ctx.quadraticCurveTo(64, -18, 92, 2); ctx.closePath(); ctx.fill();
    // trunk polygon with sway at top
    const topW = 34, baseW = 54;
    ctx.save(); ctx.transform(1, 0, sway * 0.008, 1, 0, 0);
    ctx.beginPath();
    ctx.moveTo(-baseW, -16); ctx.lineTo(-topW, -338); ctx.lineTo(topW, -338); ctx.lineTo(baseW, -16); ctx.closePath();
    const grad = ctx.createLinearGradient(-baseW, 0, baseW, 0);
    grad.addColorStop(0, theme.trunk); grad.addColorStop(0.45, theme.trunkLight); grad.addColorStop(1, theme.trunk);
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 3; ctx.stroke();
    // bark strokes
    ctx.strokeStyle = 'rgba(45, 22, 10, 0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const bx = -30 + i * 10, by = -70 - (i % 4) * 55;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + 4, by - 26, bx - 2, by - 52); ctx.stroke();
    }
    // cut notches, alternating sides
    const leftNotches = Math.ceil(game.chopsDone / 2);
    const rightNotches = Math.floor(game.chopsDone / 2);
    const maxRows = 10;
    for (let i = 0; i < Math.min(leftNotches, maxRows); i += 1) {
      const ny = -34 - i * 27, depth = 9 + (i % 3) * 2;
      ctx.fillStyle = '#fde68a';
      ctx.beginPath(); ctx.moveTo(-baseW + 6, ny); ctx.lineTo(-baseW + 6 + depth + 12, ny - 8); ctx.lineTo(-baseW + 6, ny - 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.moveTo(-baseW + 4, ny - 3); ctx.lineTo(-baseW + 4, ny - 12); ctx.lineTo(-baseW + 15, ny - 8); ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < Math.min(rightNotches, maxRows); i += 1) {
      const ny = -34 - i * 27, depth = 9 + (i % 3) * 2;
      ctx.fillStyle = '#fde68a';
      ctx.beginPath(); ctx.moveTo(baseW - 6, ny); ctx.lineTo(baseW - 6 - depth - 12, ny - 8); ctx.lineTo(baseW - 6, ny - 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.moveTo(baseW - 4, ny - 3); ctx.lineTo(baseW - 4, ny - 12); ctx.lineTo(baseW - 15, ny - 8); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // canopy
    ctx.save(); ctx.translate(sway, 0);
    if (game.treeKey === 'pine') {
      const layers = [[-310, 120, 90], [-360, 100, 76], [-406, 78, 60], [-446, 56, 44]];
      layers.forEach(([cy, half, h], i) => {
        ctx.fillStyle = i % 2 === 0 ? theme.canopy : theme.canopy2;
        ctx.beginPath(); ctx.moveTo(0, cy - h); ctx.lineTo(-half, cy + 28); ctx.lineTo(half, cy + 28); ctx.closePath(); ctx.fill();
      });
    } else if (game.treeKey === 'oak') {
      const blobs = [[-72, -290, 80], [70, -292, 84], [0, -348, 94], [-42, -394, 66], [52, -380, 62]];
      blobs.forEach(([bx, by, r], i) => {
        ctx.fillStyle = i % 2 === 0 ? theme.canopy : theme.canopy2;
        ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
      });
    } else {
      const layers = [[-290, 130, 96], [-352, 108, 84], [-408, 84, 70], [-456, 58, 54]];
      layers.forEach(([cy, half, h], i) => {
        ctx.fillStyle = i % 2 === 0 ? theme.canopy : theme.canopy2;
        ctx.beginPath(); ctx.moveTo(0, cy - 24 - h); ctx.lineTo(-half, cy + 34); ctx.lineTo(half, cy + 34); ctx.closePath(); ctx.fill();
      });
    }
    ctx.restore();
    // branches holding hive candidates
    ctx.strokeStyle = theme.trunk; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-30, -214); ctx.quadraticCurveTo(-66, -222, -92, -244); ctx.moveTo(30, -214); ctx.quadraticCurveTo(66, -222, 92, -244); ctx.stroke();
    ctx.restore();
  }

  function drawHazard(game) {
    if (!game.hazard.active) return;
    const side = game.hazard.side;
    const hx = TRUNK_X + (side === 'left' ? -88 : 88);
    const hy = GROUND_Y - 242;
    const now = performance.now();
    ctx.save(); ctx.translate(hx, hy);
    // rope
    ctx.strokeStyle = '#d6a35c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 20); ctx.stroke();
    // hive
    const grad = ctx.createLinearGradient(-20, 0, 20, 0);
    grad.addColorStop(0, '#b45309'); grad.addColorStop(0.5, '#fbbf24'); grad.addColorStop(1, '#b45309');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.ellipse(0, 42, 22, 27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(69, 26, 3, 0.55)';
    for (let i = 0; i < 3; i += 1) { roundRect(-18 + i * 2, 30 + i * 12, 36 - i * 4, 4, 2); ctx.fill(); }
    ctx.fillStyle = '#451a03'; ctx.beginPath(); ctx.arc(0, 64, 7, 0, Math.PI * 2); ctx.fill();
    // bees
    for (let i = 0; i < 6; i += 1) {
      const a = now / 330 + i * 1.05, r = 34 + (i % 2) * 10;
      const bx = Math.cos(a) * r * 1.2, by = 40 + Math.sin(a * 1.3 + i) * 18;
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(bx, by, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111827'; ctx.fillRect(bx - 1, by - 3.4, 2, 6.8);
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.ellipse(bx - 2, by - 5, 4, 2, -0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawLogger(x, y, flip, active, swingUntil, now, shirt, hat) {
    const swinging = now < swingUntil;
    const phase = swinging ? 1 - (swingUntil - now) / 170 : 0;
    const bob = active && !swinging ? Math.sin(now / 140) * 1.5 : 0;
    ctx.save(); ctx.translate(x, y + bob);
    if (flip) ctx.scale(-1, 1);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(0, 3, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
    if (active) {
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.55 + 0.3 * Math.sin(now / 160)})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(0, 3, 36, 12, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // legs
    ctx.fillStyle = '#1e3a8a'; roundRect(-16, -34, 13, 34, 4); ctx.fill(); roundRect(3, -34, 13, 34, 4); ctx.fill();
    ctx.fillStyle = '#1c1917'; roundRect(-21, -9, 19, 9, 3); ctx.fill(); roundRect(2, -9, 19, 9, 3); ctx.fill();
    // torso
    ctx.fillStyle = shirt; roundRect(-22, -72, 44, 42, 12); ctx.fill();
    // suspenders
    ctx.fillStyle = '#facc15'; ctx.fillRect(-12, -72, 6, 42); ctx.fillRect(7, -72, 6, 42);
    // arms + axe
    ctx.save();
    const armY = -58;
    ctx.strokeStyle = shirt; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(12, armY); ctx.lineTo(27, armY + 4); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(29, armY + 5, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // axe rotates around hands
    ctx.save(); ctx.translate(28, -54); ctx.rotate(-0.85 + phase * 1.3);
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(60, -18); ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath(); ctx.moveTo(52, -28); ctx.lineTo(74, -33); ctx.lineTo(78, -12); ctx.lineTo(56, -6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(66, -31); ctx.lineTo(74, -33); ctx.lineTo(78, -12); ctx.lineTo(68, -9); ctx.closePath(); ctx.fill();
    ctx.restore();
    // head
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -88, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5b3a1e'; ctx.beginPath(); ctx.arc(0, -81, 12, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(5, -91, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.moveTo(9, -86); ctx.lineTo(22, -82); ctx.lineTo(10, -78); ctx.closePath(); ctx.fill();
    // cap
    ctx.fillStyle = hat; ctx.beginPath(); ctx.arc(0, -99, 16, Math.PI, Math.PI * 2); ctx.fill();
    roundRect(-16, -102, 32, 8, 4); ctx.fill();
    ctx.fillStyle = '#fde68a'; roundRect(4, -104, 22, 5, 2.5); ctx.fill();
    ctx.restore();
  }

  function drawNextArrow(game) {
    const now = performance.now();
    const bob = Math.sin(now / 180) * 4;
    const left = game.nextSide === 'left';
    const x = left ? 304 : 416, y = 390 + bob;
    const dir = left ? 1 : -1;
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.92)';
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-6, -13); ctx.lineTo(-6, -5); ctx.lineTo(-22, -5); ctx.lineTo(-22, 5); ctx.lineTo(-6, 5); ctx.lineTo(-6, 13); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawTimerBar(game) {
    const ratio = Math.max(0, Math.min(1, game.timeLeft / game.timeLimit));
    const x = 80, y = 588, w = 560, h = 22;
    const danger = ratio <= 0.25;
    const pulse = danger ? 0.55 + 0.45 * Math.sin(performance.now() / 110) : 1;
    ctx.save();
    roundRect(x - 12, y - 16, w + 24, h + 32, 14);
    ctx.fillStyle = 'rgba(5, 14, 9, 0.82)'; ctx.fill();
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.25 + (danger ? pulse * 0.5 : 0)})`; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(254, 243, 199, 0.78)'; ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('timber.timerLabel'), x, y - 6);
    ctx.textAlign = 'right'; ctx.fillStyle = danger ? '#fda4af' : '#fef3c7'; ctx.font = '900 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(`${Math.max(0, game.timeLeft).toFixed(1)}s`, x + w, y - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; roundRect(x, y + 6, w, h, 11); ctx.fill();
    const color = ratio > 0.5 ? '#86efac' : ratio > 0.25 ? '#fbbf24' : '#fb7185';
    ctx.fillStyle = color; roundRect(x, y + 6, Math.max(6, w * ratio), h, 11); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(x + 4, y + 9, Math.max(4, w * ratio - 8), 5, 2.5); ctx.fill();
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const a = Math.max(0, ring.life / ring.maxLife);
      ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4;
      ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate((p.rot || 0) + p.x * 0.01);
      ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size); ctx.restore();
    });
    ctx.globalAlpha = 1;
    state.popups.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5);
      ctx.fillStyle = p.color || '#fde68a'; ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#17301c'); header.addColorStop(1, '#0a160d');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.42)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('timber.logo'), 26, 25);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('timber.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('timber.headerTree'), { tree: game.tree, max: game.maxTree }), W - 26, 17);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('timber.headerChops'), { chops: game.chopsDone, target: game.target }), W - 26, 34);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('timber.headerLives'), { lives: game.lives }), W - 26, 51);
    const progress = game.target ? game.chopsDone / game.target : 0;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'; roundRect(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#fbbf24'; roundRect(26, HEADER_H - 7, Math.max(3, (W - 52) * Math.min(1, progress)), 3, 1.5); ctx.fill();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 480, height = 80, x = (W - width) / 2, y = 250;
    roundRect(x, y, width, height, 20); ctx.fillStyle = 'rgba(6, 18, 10, 0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.82)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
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
    const game = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 240) * 5;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawBackground(game);
    drawTree(game);
    drawHazard(game);
    const leftActive = game.nextSide === 'left';
    drawLogger(LOGGER_LEFT, GROUND_Y + 2, false, leftActive, state.swingLeftUntil, now, '#b91c1c', '#b45309');
    drawLogger(LOGGER_RIGHT, GROUND_Y + 2, true, !leftActive, state.swingRightUntil, now, '#1d4ed8', '#166534');
    drawNextArrow(game);
    drawTimerBar(game);
    drawEffects();
    ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('timber.readyStatus');
    if (g.phase === 'won') return t('timber.wonStatus');
    if (g.phase === 'lost') return t('timber.lostStatus');
    return format(t('timber.playingStatus'), { tree: g.tree, side: sideName(g.nextSide), chops: g.chopsDone, target: g.target });
  }
  function renderStatus() {
    statusText.textContent = statusMessage();
    statusDot.className = `timber-status-dot ${state.game.phase}`;
  }
  function renderStats() {
    const g = state.game;
    const ratio = Math.max(0, Math.min(1, g.timeLeft / g.timeLimit));
    const beesOnNext = g.hazard.active && g.hazard.side === g.nextSide;
    scoreEl.textContent = String(g.score);
    treeEl.textContent = format(t('timber.treeValue'), { tree: g.tree, max: g.maxTree });
    chopsEl.textContent = `${g.chopsDone}/${g.target}`;
    livesEl.textContent = String(g.lives);
    nextEl.textContent = sideName(g.nextSide);
    nextEl.classList.toggle('is-left', g.nextSide === 'left');
    nextEl.classList.toggle('is-right', g.nextSide === 'right');
    nextEl.classList.toggle('is-danger', beesOnNext);
    timeEl.textContent = `${Math.max(0, g.timeLeft).toFixed(1)}s`;
    timeEl.classList.toggle('is-danger', ratio <= 0.25);
    timeFillEl.style.width = `${Math.round(ratio * 100)}%`;
    timeFillEl.classList.toggle('is-warn', ratio <= 0.5 && ratio > 0.25);
    timeFillEl.classList.toggle('is-danger', ratio <= 0.25);
    bestEl.textContent = state.best === null ? t('timber.bestNone') : format(t('timber.bestLine'), { best: state.best });
  }
  function renderActions() {
    const g = state.game;
    const playing = g.phase === 'playing';
    const beesOnNext = g.hazard.active && g.hazard.side === g.nextSide;
    chopButtons.forEach((button) => {
      const side = button.dataset.timberSide;
      button.disabled = !playing;
      button.classList.toggle('is-next', playing && side === g.nextSide);
      button.classList.toggle('is-bees', playing && beesOnNext && side === g.nextSide);
    });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) {
      const line = document.createElement('p'); line.className = 'timber-line is-system'; line.textContent = t('timber.logReady'); logEl.appendChild(line); return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p'); line.className = `timber-line is-${entry.kind || 'narration'}`; line.textContent = formatEntry(entry); logEl.appendChild(line);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') {
      journeyTitle.textContent = t('timber.readyTitle'); journeyText.textContent = t('timber.readyText'); journeyNext.textContent = t('timber.startChopping');
    } else if (g.phase === 'won') {
      journeyTitle.textContent = t('timber.wonTitle');
      journeyText.textContent = format(t('timber.wonText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('timber.playAgain');
    } else {
      journeyTitle.textContent = t('timber.lostTitle');
      journeyText.textContent = format(t('timber.lostText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('timber.playAgain');
    }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function spawnChips(x, y, side, count) {
    for (let i = 0; i < count; i += 1) {
      const a = (Math.random() - 0.5) * Math.PI * 1.4 + (side === 'left' ? -0.4 : Math.PI + 0.4);
      const v = 60 + Math.random() * 140;
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color: i % 2 === 0 ? '#fde68a' : '#d6a35c', size: 2 + Math.random() * 3, rot: Math.random() * 3 });
    }
  }
  function spawnPopup(x, y, text, color) { state.popups.push({ x, y, text, color: color || '#fde68a', life: 1, maxLife: 1 }); }
  function spawnRing(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function updateEffects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 130 * dt; r.life -= dt; });
    state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 26 * dt; p.life -= dt; });
    state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'chop') {
        if (event.side === 'left') state.swingLeftUntil = now + 170; else state.swingRightUntil = now + 170;
        const tx = TRUNK_X + (event.side === 'left' ? -46 : 46);
        spawnChips(tx, GROUND_Y - 120, event.side, 9);
        spawnRing(tx, GROUND_Y - 120, 'rgba(253, 230, 138, ALPHA)', 0.45);
        spawnPopup(tx + (event.side === 'left' ? -26 : 26), GROUND_Y - 160, `+${event.points}`, '#fde68a');
        state.flashUntil = now + 90; state.flashColor = 'rgba(255, 240, 190, 0.12)'; state.shakeUntil = now + 70;
      } else if (event.type === 'slip') {
        const lx = event.side === 'left' ? LOGGER_LEFT : LOGGER_RIGHT;
        spawnPopup(lx, GROUND_Y - 140, format(t('timber.slipPopup'), { penalty: event.penalty }), '#fda4af');
        state.flashUntil = now + 160; state.flashColor = 'rgba(251, 113, 133, 0.16)'; state.shakeUntil = now + 160;
      } else if (event.type === 'sting') {
        const hx = TRUNK_X + (event.side === 'left' ? -88 : 88);
        for (let i = 0; i < 12; i += 1) {
          state.particles.push({ x: hx, y: GROUND_Y - 200, vx: (Math.random() - 0.5) * 200, vy: -40 - Math.random() * 130, life: 0.6, maxLife: 0.6, color: i % 2 === 0 ? '#fde047' : '#111827', size: 3, rot: 0 });
        }
        spawnRing(hx, GROUND_Y - 200, 'rgba(253, 224, 71, ALPHA)', 0.6);
        spawnPopup(hx, GROUND_Y - 250, format(t('timber.stingPopup'), { penalty: event.penalty }), '#fde047');
        state.flashUntil = now + 200; state.flashColor = 'rgba(253, 224, 71, 0.2)'; state.shakeUntil = now + 220;
      } else if (event.type === 'hazard') {
        const hx = TRUNK_X + (event.side === 'left' ? -88 : 88);
        spawnPopup(hx, GROUND_Y - 280, t('timber.hazardPopup'), '#fde047');
      } else if (event.type === 'timeout') {
        spawnPopup(360, 310, t('timber.timeoutPopup'), '#fda4af');
        state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320;
        state.banner = { title: t('timber.timeoutBanner'), sub: format(t('timber.timeoutBannerSub'), { lives: event.lives }), until: now + 1100 };
      } else if (event.type === 'treeClear') {
        spawnChips(TRUNK_X, GROUND_Y - 200, 'left', 16); spawnChips(TRUNK_X, GROUND_Y - 200, 'right', 16);
        spawnPopup(360, 300, `+${event.bonus}`, '#86efac');
        state.flashUntil = now + 200; state.flashColor = 'rgba(255, 255, 255, 0.16)';
      } else if (event.type === 'treeStart') {
        state.banner = { title: format(t('timber.treeBanner'), { tree: state.game.tree, name: treeName() }), sub: format(t('timber.treeBannerSub'), { chops: state.game.target, time: state.game.timeLimit.toFixed(0) }), until: now + 1400 };
      } else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) {
          spawnChips(360, 300, 'left', 18); spawnChips(360, 300, 'right', 18);
          state.banner = { title: t('timber.wonBanner'), sub: format(t('timber.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 };
        } else {
          state.banner = { title: t('timber.lostBanner'), sub: format(t('timber.lostBannerSub'), { score: event.score }), until: now + 1500 };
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
    state.particles = []; state.rings = []; state.popups = [];
    state.swingLeftUntil = 0; state.swingRightUntil = 0;
    state.banner = { title: format(t('timber.treeBanner'), { tree: 1, name: treeName() }), sub: format(t('timber.treeBannerSub'), { chops: state.game.target, time: state.game.timeLimit.toFixed(0) }), until: performance.now() + 1400 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1;
    renderAll(); canvas.focus({ preventScroll: true }); scrollBoardIntoView();
  }

  function doChop(side) {
    if (state.game.phase !== 'playing') return;
    const events = Core.chop(state.game, side);
    if (!events.length) return;
    handleEvents(events); renderAll();
  }

  chopButtons.forEach((button) => {
    const side = button.dataset.timberSide;
    button.addEventListener('pointerdown', (event) => { event.preventDefault(); doChop(side); canvas.focus({ preventScroll: true }); });
    button.addEventListener('click', (event) => { if (event.detail === 0) { doChop(side); canvas.focus({ preventScroll: true }); } });
  });
  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (target && target.isContentEditable) return;
    const raw = event.key;
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    if (key === 'ArrowLeft' || key === 'a') { if (target && target.closest && target.closest('button, a')) return; event.preventDefault(); if (!event.repeat) doChop('left'); return; }
    if (key === 'ArrowRight' || key === 'd') { if (target && target.closest && target.closest('button, a')) return; event.preventDefault(); if (!event.repeat) doChop('right'); return; }
  });

  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);

  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.TimberGame = { getState: () => state.game, getBest: () => state.best };
})();
