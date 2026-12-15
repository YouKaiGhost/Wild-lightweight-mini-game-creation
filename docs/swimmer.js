(function () {
  const Core = window.SwimmerCore;
  if (!Core) return;
  const canvas = document.getElementById('swim-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('swim-journey'), journeyTitle = $('swim-journey-title'), journeyText = $('swim-journey-text'), journeyNext = $('swim-journey-next');
  const logEl = $('swim-log'), statusDot = $('swim-status-dot'), statusText = $('swim-status-text');
  const scoreEl = $('swim-score'), stageEl = $('swim-stage'), fruitEl = $('swim-fruit'), livesEl = $('swim-lives'), currentEl = $('swim-current'), bestEl = $('swim-best');
  const newButton = $('swim-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-swim-move]'));
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-swimmer-best';
  const KEY_DIRS = {
    ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right',
    ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down'
  };
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, keys: new Set(), touchDir: null, latchDir: null, latchUntil: 0, trackActive: false, latchBase: null, lastActiveDir: { dx: 0, dy: 0 }
  };
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function laneY(lane) { return Core.RIVER_TOP + (lane + 0.5) * Core.LANE_H; }
  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function laneCurrentLabel(value) { return value < 60 ? 'calm' : value < 105 ? 'steady' : 'fast'; }
  function laneColor(current, index) {
    const calm = current < 60, fast = current >= 105;
    const stops = calm ? ['#0f766e', '#0e7490'] : fast ? ['#0c4a6e', '#0b2f57'] : ['#0e5f86', '#0b4a70'];
    const g = ctx.createLinearGradient(0, Core.RIVER_TOP + index * Core.LANE_H, 0, Core.RIVER_TOP + (index + 1) * Core.LANE_H);
    g.addColorStop(0, stops[0]); g.addColorStop(1, stops[1]); return g;
  }
  function drawBackground(game) {
    // sky and far hills
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, Core.RIVER_TOP);
    sky.addColorStop(0, '#0f3559'); sky.addColorStop(0.65, '#2a7fa6'); sky.addColorStop(1, '#f3a25c');
    ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, Core.RIVER_TOP - HEADER_H);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.75)'; ctx.beginPath(); ctx.arc(598, 126, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(253, 230, 138, 0.18)'; ctx.beginPath(); ctx.arc(598, 126, 50, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d5a52';
    ctx.beginPath(); ctx.moveTo(0, Core.RIVER_TOP); ctx.quadraticCurveTo(110, 112, 250, Core.RIVER_TOP); ctx.fill();
    ctx.beginPath(); ctx.moveTo(190, Core.RIVER_TOP); ctx.quadraticCurveTo(360, 98, 540, Core.RIVER_TOP); ctx.fill();
    ctx.beginPath(); ctx.moveTo(500, Core.RIVER_TOP); ctx.quadraticCurveTo(626, 128, 720, Core.RIVER_TOP); ctx.fill();
    // palm fronds in the corners
    ctx.strokeStyle = '#0f3d2e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    [[34, 88, 1], [686, 88, -1]].forEach(([x, y, dir]) => { for (let i = 0; i < 4; i += 1) { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + dir * (28 + i * 8), y - 18 + i * 8, x + dir * (56 + i * 10), y + 4 + i * 14); ctx.stroke(); } });
    // river surface with lane currents
    for (let i = 0; i < Core.LANES; i += 1) {
      const y = Core.RIVER_TOP + i * Core.LANE_H;
      ctx.fillStyle = laneColor(game.currents[i], i); ctx.fillRect(0, y, W, Core.LANE_H);
      // water streaks moving past at swimmer speed
      for (let k = 0; k < 4; k += 1) {
        const span = 180;
        const sx = W + 90 - ((game.time * Core.SCROLL_SPEED + k * 137 + i * 61) % (W + 180));
        const sy = y + 18 + k * 20 + Math.sin(game.time * 3 + k + i) * 2;
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.16)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + 26, sy - 4, sx + 52, sy); ctx.stroke();
      }
      // lane divider
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.28)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 18) { const wy = y + Math.sin((x + game.time * 90) / 34 + i) * 2.4; if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy); }
      ctx.stroke();
    }
    // lane current arrows on the left bank margin
    for (let i = 0; i < Core.LANES; i += 1) {
      const cur = game.currents[i], cy = laneY(i), pips = cur < 60 ? 1 : cur < 105 ? 2 : 3;
      const col = cur < 60 ? '#86efac' : cur < 105 ? '#fde047' : '#fda4af';
      ctx.save(); ctx.globalAlpha = 0.9;
      for (let p = 0; p < pips; p += 1) {
        const px = 66 + p * 16;
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(px, cy); ctx.lineTo(px + 10, cy - 7); ctx.lineTo(px + 10, cy - 2.5); ctx.lineTo(px + 17, cy - 2.5); ctx.lineTo(px + 17, cy + 2.5); ctx.lineTo(px + 10, cy + 2.5); ctx.lineTo(px + 10, cy + 7); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    // top and bottom banks over the water edge
    const topBank = ctx.createLinearGradient(0, Core.RIVER_TOP - 14, 0, Core.RIVER_TOP + 4);
    topBank.addColorStop(0, '#2f6b3f'); topBank.addColorStop(1, '#1c4429');
    ctx.fillStyle = topBank; ctx.fillRect(0, Core.RIVER_TOP - 14, W, 16);
    ctx.fillStyle = '#d6a35c'; ctx.fillRect(0, Core.RIVER_TOP - 3, W, 5);
    const botBank = ctx.createLinearGradient(0, Core.RIVER_BOTTOM, 0, H);
    botBank.addColorStop(0, '#1c4429'); botBank.addColorStop(0.35, '#2f6b3f'); botBank.addColorStop(1, '#122a1a');
    ctx.fillStyle = botBank; ctx.fillRect(0, Core.RIVER_BOTTOM, W, H - Core.RIVER_BOTTOM);
    ctx.fillStyle = '#d6a35c'; ctx.fillRect(0, Core.RIVER_BOTTOM - 3, W, 5);
    // bank markers move with camera speed (distance) to show ground progress
    const offset = game.distance % 150;
    for (let x = -120; x < W + 150; x += 150) {
      const bx = x - offset;
      // top bank reed clump
      ctx.strokeStyle = '#65a30d'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx, Core.RIVER_TOP - 6); ctx.quadraticCurveTo(bx - 5, Core.RIVER_TOP - 24, bx - 9, Core.RIVER_TOP - 30); ctx.moveTo(bx + 4, Core.RIVER_TOP - 6); ctx.quadraticCurveTo(bx + 8, Core.RIVER_TOP - 22, bx + 13, Core.RIVER_TOP - 28); ctx.stroke();
      // bottom bank lily pad and flower
      const ly = Core.RIVER_BOTTOM + 34;
      ctx.fillStyle = '#0f5132'; ctx.beginPath(); ctx.ellipse(bx + 40, ly, 20, 9, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f9a8d4'; ctx.beginPath(); ctx.arc(bx + 42, ly - 6, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(bx + 42, ly - 6, 1.5, 0, Math.PI * 2); ctx.fill();
    }
    // river edge vignette
    ctx.fillStyle = 'rgba(2, 6, 23, 0.24)'; ctx.fillRect(0, Core.RIVER_TOP, 8, Core.RIVER_BOTTOM - Core.RIVER_TOP); ctx.fillRect(W - 8, Core.RIVER_TOP, 8, Core.RIVER_BOTTOM - Core.RIVER_TOP);
  }
  function drawItem(item, game) {
    if (!item.spawned || item.done || item.x < -60 || item.x > W + 60) return;
    const y = laneY(item.lane);
    ctx.save(); ctx.translate(item.x, y);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.2)'; ctx.beginPath(); ctx.ellipse(0, 20, 24, 6, 0, 0, Math.PI * 2); ctx.fill();
    if (item.kind === 'fruit') {
      const pulse = 0.5 + 0.5 * Math.sin(game.time * 5 + item.phase);
      ctx.fillStyle = `rgba(253, 186, 116, ${0.15 + pulse * 0.12})`; ctx.beginPath(); ctx.arc(0, 0, 25 + pulse * 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(0, 1, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fdba74'; ctx.beginPath(); ctx.ellipse(-5, -5, 5, 3.5, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#92400e'; ctx.fillRect(-1.5, -21, 3, 8);
      ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.ellipse(8, -19, 10, 4.5, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#166534'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(12, -21); ctx.stroke();
    } else if (item.kind === 'log') {
      ctx.fillStyle = '#7c4a25'; rr(-32, -14, 64, 28, 12); ctx.fill();
      ctx.strokeStyle = '#42210b'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#a16207'; ctx.beginPath(); ctx.ellipse(25, 0, 8, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#42210b'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(25, 0, 4.5, 8, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(66,33,11,0.5)'; ctx.beginPath(); ctx.moveTo(-20, -8); ctx.lineTo(-8, -2); ctx.moveTo(-10, 8); ctx.lineTo(8, 3); ctx.stroke();
      ctx.fillStyle = 'rgba(134, 239, 172, 0.65)'; ctx.beginPath(); ctx.ellipse(-12, -13, 10, 3, -0.2, 0, Math.PI * 2); ctx.fill();
    } else if (item.kind === 'rock') {
      const g = ctx.createRadialGradient(-6, -8, 3, 0, 0, 22); g.addColorStop(0, '#cbd5e1'); g.addColorStop(0.55, '#7b8794'); g.addColorStop(1, '#3f4a56');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.3; ctx.stroke();
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.55)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-8, -5); ctx.lineTo(-2, 0); ctx.lineTo(-5, 8); ctx.moveTo(4, -11); ctx.lineTo(8, -3); ctx.lineTo(3, 4); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(-7, -9, 5, 3, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(134, 239, 172, 0.6)'; ctx.beginPath(); ctx.ellipse(0, 15, 14, 3, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#b45309'; rr(-19, -19, 38, 38, 5); ctx.fill();
      ctx.strokeStyle = '#5b2b0a'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-17, -6); ctx.lineTo(17, -6); ctx.moveTo(-17, 6); ctx.lineTo(17, 6); ctx.moveTo(-8, -17); ctx.lineTo(-8, 17); ctx.moveTo(8, -17); ctx.lineTo(8, 17); ctx.stroke();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(14, 14); ctx.moveTo(14, -14); ctx.lineTo(-14, 14); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.2)'; rr(-14, -15, 28, 3, 1.5); ctx.fill();
    }
    ctx.restore();
  }
  function drawPlayer(game) {
    const p = game.player, moving = p.moveX || p.moveY;
    const bob = Math.sin(game.time * 10) * 2.2;
    const blink = game.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    const face = p.face < 0 ? -1 : 1;
    ctx.save();
    ctx.fillStyle = 'rgba(224, 242, 254, 0.25)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 20, 32, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x - 6, p.y + 20, 26 + Math.sin(game.time * 5) * 2, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.globalAlpha = blink ? 0.42 : 1; ctx.translate(p.x, p.y + bob); ctx.scale(face, 1);
    // kicking legs behind
    const kick = Math.sin(game.time * 11) * 7;
    ctx.strokeStyle = '#0ea5e9'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, 2); ctx.lineTo(-30, 2 + kick); ctx.moveTo(-12, 6); ctx.lineTo(-29, 8 - kick); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.ellipse(-36, 2 + kick, 9, 5, 0.1, 0, Math.PI * 2); ctx.ellipse(-35, 8 - kick, 9, 5, -0.1, 0, Math.PI * 2); ctx.fill();
    // trailing arm
    ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(-22, 5 - kick * 0.5); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(-23, 5 - kick * 0.5, 4, 0, Math.PI * 2); ctx.fill();
    // body wetsuit
    ctx.fillStyle = '#0284c7'; ctx.beginPath(); ctx.ellipse(0, 0, 22, 12.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#075985'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.ellipse(3, 4, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f97316'; rr(-2, -12, 13, 5, 2); ctx.fill();
    // forward paddling arm
    const stroke = Math.sin(game.time * 11 + 0.8) * 0.85;
    ctx.save(); ctx.translate(11, -4); ctx.rotate(-0.35 + stroke);
    ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(22, 0); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(24, 0, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    // head, cap, goggles, snorkel
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(23, -8, 10.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(23, -10, 11, Math.PI, 0); ctx.lineTo(34, -9); ctx.lineTo(12, -9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eab308'; rr(28, -11, 10, 4, 2); ctx.fill();
    ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.ellipse(27, -7, 6.5, 4.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#0ea5e9'; ctx.beginPath(); ctx.ellipse(27.5, -7, 3.4, 2.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(26.5, -8, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(29, -3); ctx.quadraticCurveTo(35, -8, 34, -24); ctx.stroke();
    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(34, -25, 3.2, 0, Math.PI * 2); ctx.fill();
    // bubbles
    for (let i = 0; i < 3; i += 1) { const bx = 39 + i * 7 + Math.sin(game.time * 3 + i) * 2, by = -31 - i * 7 - ((game.time * 22 + i * 9) % 18); ctx.strokeStyle = 'rgba(224, 242, 254, 0.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(bx, by, 2.5 + i * 0.7, 0, Math.PI * 2); ctx.stroke(); }
    if (moving && (p.moveX || p.moveY)) { ctx.fillStyle = 'rgba(224, 242, 254, 0.28)'; ctx.beginPath(); ctx.ellipse(-38, 3, 16, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = '900 19px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); });
    ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#0b4a6f'); header.addColorStop(1, '#06263c');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(45, 212, 191, 0.5)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ecfeff'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('swimmer.logo'), 26, 24);
    ctx.fillStyle = 'rgba(236, 254, 255, 0.58)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('swimmer.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ecfeff'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('swimmer.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fde047'; ctx.fillText(format(t('swimmer.headerDistance'), { dist: Math.round(g.distance), goal: g.goal }), W - 26, 32);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('swimmer.headerLives'), { lives: g.lives }), W - 26, 48);
    const progress = g.goal ? Math.max(0, Math.min(1, g.distance / g.goal)) : 0;
    ctx.fillStyle = 'rgba(253, 224, 71, 0.14)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#2dd4bf'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * progress), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 268;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(4, 24, 38, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(45, 212, 191, 0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#ecfeff'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(236, 254, 255, 0.84)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.save();
    if (now < state.shakeUntil) { const strength = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength); }
    drawBackground(g); g.items.forEach((item) => drawItem(item, g)); drawPlayer(g); drawEffects(); ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('swimmer.readyStatus');
    if (g.phase === 'won') return t('swimmer.wonStatus');
    if (g.phase === 'lost') return t('swimmer.lostStatus');
    return format(t('swimmer.playingStatus'), { dist: Math.round(g.distance), goal: g.goal, lane: g.player.lane + 1 });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, current = g.currents[g.player.lane] || 0, label = laneCurrentLabel(current);
    scoreEl.textContent = String(g.score); stageEl.textContent = format(t('swimmer.stageValue'), { stage: g.stage, max: g.maxStage });
    fruitEl.textContent = `${g.fruitGot}/${g.fruitTotal}`; livesEl.textContent = String(g.lives);
    currentEl.textContent = t(label === 'calm' ? 'swimmer.currentCalm' : label === 'fast' ? 'swimmer.currentFast' : 'swimmer.currentSteady');
    currentEl.className = label === 'calm' ? 'swim-calm' : label === 'fast' ? 'swim-fast' : 'swim-steady';
    bestEl.textContent = state.best === null ? t('swimmer.bestNone') : format(t('swimmer.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((b) => { const dir = b.dataset.swimMove; b.disabled = !playing; b.classList.toggle('is-active', playing && (state.keys.has(dir) || state.touchDir === dir)); });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('swimmer.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('swimmer.readyTitle'); journeyText.textContent = t('swimmer.readyText'); journeyNext.textContent = t('swimmer.startSwim'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('swimmer.wonTitle'); journeyText.textContent = format(t('swimmer.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('swimmer.playAgain'); }
    else { journeyTitle.textContent = t('swimmer.lostTitle'); journeyText.textContent = format(t('swimmer.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('swimmer.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6 }); } }
  function popup(x, y, text, color) { state.popups.push({ x, y, text, color: color || '#fde68a', life: 1, maxLife: 1 }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 70 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 130 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }
  function resetInput() {
    state.keys.clear(); state.touchDir = null; state.latchDir = null; state.latchUntil = 0;
    state.trackActive = false; state.latchBase = null; state.lastActiveDir = { dx: 0, dy: 0 };
  }
  function beginDirection() {
    if (!state.keys.size && !state.touchDir) { state.latchBase = { lane: state.game.player.lane }; state.trackActive = true; }
    state.latchDir = null; state.latchUntil = 0;
  }
  function syncMove() {
    const d = computeMove();
    if (state.game.phase === 'playing') Core.setMove(state.game, d.dx, d.dy);
    if (d.dx || d.dy) state.lastActiveDir = d;
    renderActions();
  }
  function releaseDirection() {
    if (state.keys.size || state.touchDir) { syncMove(); return; }
    const p = state.game.player;
    if (state.game.phase === 'playing' && state.trackActive && state.latchBase && state.lastActiveDir.dy !== 0 && p.lane === state.latchBase.lane) {
      state.latchDir = state.lastActiveDir; state.latchUntil = performance.now() + 220; syncMove();
    } else {
      state.latchDir = null; state.latchUntil = 0; state.trackActive = false; syncMove();
    }
  }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'fruit') { burst(event.x, event.y, '#fbbf24', 16, 140); ring(event.x, event.y, 'rgba(251, 191, 36, ALPHA)', 0.55); popup(event.x, event.y - 28, `+${event.points}`, '#fde047'); }
      else if (event.type === 'hit') { burst(event.x, event.y, '#fb7185', 24, 170); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.65); popup(event.x, event.y - 30, t('swimmer.hitPopup'), '#fda4af'); state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320; resetInput(); syncMove(); }
      else if (event.type === 'stageClear') { burst(360, 340, '#86efac', 26, 190); popup(360, 308, `+${event.bonus}`, '#86efac'); }
      else if (event.type === 'stageStart') { resetInput(); syncMove(); state.banner = { title: format(t('swimmer.stageBanner'), { stage: state.game.stage }), sub: t('swimmer.stageBannerSub'), until: now + 1400 }; }
      else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) { burst(360, 340, '#fbbf24', 42, 220); state.banner = { title: t('swimmer.wonBanner'), sub: format(t('swimmer.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 }; }
        else { state.banner = { title: t('swimmer.lostBanner'), sub: format(t('swimmer.lostBannerSub'), { score: event.score }), until: now + 1500 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    if (state.game.phase === 'playing') { state.accumulator += delta; let steps = 0; while (state.accumulator >= FIXED_STEP && steps < 12) { const e = Core.update(state.game, FIXED_STEP); if (e.length) handleEvents(e); state.accumulator -= FIXED_STEP; steps += 1; } if (steps >= 12) state.accumulator = 0; }
    if (state.latchDir && (now >= state.latchUntil || !state.latchBase || (state.latchDir.dy && state.game.player.lane !== state.latchBase.lane))) { state.latchDir = null; state.latchUntil = 0; state.trackActive = false; syncMove(); }
    state.hudTimer += delta; if (state.hudTimer >= 0.08) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function activeDir() {
    let dx = 0, dy = 0;
    if (state.keys.has('left')) dx -= 1; if (state.keys.has('right')) dx += 1;
    if (state.keys.has('up')) dy -= 1; if (state.keys.has('down')) dy += 1;
    if (dx === 0 && dy === 0 && state.touchDir) { if (state.touchDir === 'left') dx = -1; else if (state.touchDir === 'right') dx = 1; else if (state.touchDir === 'up') dy = -1; else if (state.touchDir === 'down') dy = 1; }
    return { dx, dy };
  }
  function computeMove() {
    const d = activeDir(); if (d.dx || d.dy) return d;
    if (state.latchDir && performance.now() < state.latchUntil) return state.latchDir;
    return { dx: 0, dy: 0 };
  }
  function startGame() {
    resetInput(); state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('swimmer.stageBanner'), { stage: 1 }), sub: t('swimmer.stageBannerSub'), until: performance.now() + 1400 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; Core.setMove(state.game, 0, 0); renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  moveButtons.forEach((button) => {
    const dir = button.dataset.swimMove;
    button.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; beginDirection(); state.touchDir = dir; syncMove(); canvas.focus({ preventScroll: true }); });
    const stop = () => { if (state.touchDir === dir) { state.touchDir = null; releaseDirection(); } };
    button.addEventListener('pointerup', stop); button.addEventListener('pointercancel', stop); button.addEventListener('pointerleave', stop);
  });
  window.addEventListener('pointerup', () => { if (state.touchDir) { state.touchDir = null; releaseDirection(); } });
  window.addEventListener('pointercancel', () => { if (state.touchDir) { state.touchDir = null; releaseDirection(); } });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    if (target && target.closest && target.closest('button, a')) return;
    const dir = KEY_DIRS[raw] || KEY_DIRS[key];
    if (dir) { event.preventDefault(); if (!event.repeat && !state.keys.has(dir)) { beginDirection(); state.keys.add(dir); syncMove(); } }
  });
  document.addEventListener('keyup', (event) => { const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; const dir = KEY_DIRS[raw] || KEY_DIRS[key]; if (dir && state.keys.delete(dir)) releaseDirection(); });
  window.addEventListener('blur', () => { if (state.keys.size || state.touchDir || state.latchDir || state.trackActive) { resetInput(); syncMove(); } });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.SwimmerGame = { getState: () => state.game, getBest: () => state.best };
})();
