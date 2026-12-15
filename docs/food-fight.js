(function () {
  const Core = window.FoodFightCore;
  if (!Core) return;
  const canvas = document.getElementById('foodfight-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('foodfight-journey');
  const journeyTitle = document.getElementById('foodfight-journey-title');
  const journeyText = document.getElementById('foodfight-journey-text');
  const journeyNext = document.getElementById('foodfight-journey-next');
  const logEl = document.getElementById('foodfight-log');
  const statusDot = document.getElementById('foodfight-status-dot');
  const statusText = document.getElementById('foodfight-status-text');
  const scoreEl = document.getElementById('foodfight-score');
  const floorEl = document.getElementById('foodfight-floor');
  const ammoEl = document.getElementById('foodfight-ammo');
  const foodLineEl = document.getElementById('foodfight-food-line');
  const livesEl = document.getElementById('foodfight-lives');
  const coneEl = document.getElementById('foodfight-cone');
  const bestEl = document.getElementById('foodfight-best');
  const newButton = document.getElementById('foodfight-new');
  const throwButton = document.getElementById('foodfight-throw');
  const moveButtons = Array.from(document.querySelectorAll('[data-foodfight-move]'));

  const W = 720, H = 640, HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-food-fight-best';
  const KEY_DIR = {
    ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down',
    ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right'
  };

  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null,
    lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null,
    flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, keys: new Set(), touchDir: null, throwUntil: 0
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
  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function chefsLeft(game) { return game.chefs.filter((c) => !c.out).length; }

  function drawFoodIcon(x, y, kind, size) {
    const s = size || 12;
    ctx.save(); ctx.translate(x, y);
    if (kind === 0) {
      // tomato
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, 2, s * 0.85, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22c55e'; ctx.beginPath();
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        ctx.ellipse(Math.cos(a) * s * 0.3, -s * 0.5 + Math.sin(a) * s * 0.15, s * 0.33, s * 0.14, a, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(-s * 0.3, 0, s * 0.2, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 1) {
      // pie
      ctx.fillStyle = '#d6a35c'; ctx.beginPath(); ctx.ellipse(0, 2, s, s * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.ellipse(0, -1, s * 0.7, s * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b91c1c'; ctx.beginPath(); ctx.arc(s * 0.25, -3, s * 0.15, 0, Math.PI * 2); ctx.fill();
    } else {
      // banana
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = s * 0.35; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, s * 0.2, s * 0.75, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.strokeStyle = '#a16207'; ctx.lineWidth = s * 0.12;
      ctx.beginPath(); ctx.moveTo(-s * 0.7, -s * 0.1); ctx.lineTo(-s * 0.85, -s * 0.35); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBackground(game) {
    // wall
    const wall = ctx.createLinearGradient(0, HEADER_H, 0, 210);
    wall.addColorStop(0, '#3c1d12'); wall.addColorStop(1, '#26130c');
    ctx.fillStyle = wall; ctx.fillRect(0, HEADER_H, W, 210 - HEADER_H);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 198); ctx.lineTo(W, 198); ctx.stroke();
    // neon strip
    ctx.fillStyle = 'rgba(251, 191, 36, 0.1)'; ctx.fillRect(0, 200, W, 5);
    ctx.fillStyle = '#fb7185'; ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(t('foodfight.dinerSign'), 24, 94);
    // jukebox / wall decor
    ctx.fillStyle = '#4c1d95'; roundRect(18, 228, 36, 140, 8); ctx.fill();
    ctx.fillStyle = '#fbbf24'; roundRect(24, 244, 24, 34, 4); ctx.fill();
    ctx.fillStyle = '#fde68a'; roundRect(26, 288, 20, 3, 1.5); ctx.fill(); roundRect(26, 296, 20, 3, 1.5); ctx.fill(); roundRect(26, 304, 20, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#581c87'; ctx.beginPath(); ctx.arc(36, 340, 10, 0, Math.PI * 2); ctx.fill();
    // booth
    ctx.fillStyle = '#7f1d1d'; roundRect(668, 252, 42, 150, 10); ctx.fill();
    ctx.fillStyle = '#991b1b'; roundRect(674, 260, 30, 132, 8); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; roundRect(678, 268, 22, 3, 1.5); ctx.fill();
    // checker floor
    const left = Core.PLAY.left, right = Core.PLAY.right, top = Core.PLAY.top, bottom = Core.PLAY.bottom;
    ctx.fillStyle = '#f4e2c8'; ctx.fillRect(left, top, right - left, bottom - top);
    const size = 52;
    for (let row = 0; row * size < bottom - top; row += 1) {
      for (let col = 0; col * size < right - left; col += 1) {
        if ((row + col) % 2 === 0) { ctx.fillStyle = '#c77b5a'; ctx.fillRect(left + col * size, top + row * size, size, size); }
      }
    }
    ctx.strokeStyle = 'rgba(84, 38, 20, 0.16)'; ctx.lineWidth = 1.2;
    for (let x = left; x <= right; x += size) { ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke(); }
    for (let y = top; y <= bottom; y += size) { ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke(); }
    // border
    ctx.strokeStyle = '#4a2415'; ctx.lineWidth = 10;
    ctx.strokeRect(left - 1, top - 1, right - left + 2, bottom - top + 2);
    // bottom kitchen strip
    ctx.fillStyle = '#1d100a'; ctx.fillRect(0, bottom, W, H - bottom);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.12)'; ctx.fillRect(0, bottom, W, 3);
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = '#334155'; roundRect(22 + i * 58, 592, 34, 26, 5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(28 + i * 58, 598, 22, 2);
    }
    // buffet counter
    const bx = 196, by = 120, bw = 328, bh = 54;
    const counter = ctx.createLinearGradient(0, by, 0, by + bh);
    counter.addColorStop(0, '#9a6a3a'); counter.addColorStop(1, '#5b3218');
    roundRect(bx, by, bw, bh, 10); ctx.fillStyle = counter; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255, 246, 220, 0.2)'; roundRect(bx + 8, by + 5, bw - 16, 5, 2.5); ctx.fill();
    // trays
    for (let i = 0; i < 5; i += 1) {
      const tx = bx + 34 + i * 58;
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(tx, by + 30, 24, 13, 0, 0, Math.PI * 2); ctx.fill();
      drawFoodIcon(tx, by + 26, i % 3, 10);
    }
    ctx.fillStyle = '#2a130b'; roundRect(bx + bw / 2 - 42, by - 22, 84, 20, 5); ctx.fill();
    ctx.fillStyle = '#fde68a'; ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(t('foodfight.buffetLabel'), bx + bw / 2, by - 12);
    // steam
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      const sx = bx + 80 + i * 54;
      ctx.moveTo(sx, by + 42);
      ctx.quadraticCurveTo(sx - 5, by + 32, sx + 2, by + 20);
      ctx.stroke();
    }
    // floor vignette
    const vig = ctx.createRadialGradient(360, 360, 220, 360, 360, 560);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = vig; ctx.fillRect(left, top, right - left, bottom - top);
  }

  function drawCharley(game) {
    const x = game.x, y = game.y;
    const blink = game.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    const moving = Math.abs(game.inputX || 0) + Math.abs(game.inputY || 0) > 0.01;
    const bob = moving ? Math.sin(game.time * 14) * 2 : 0;
    ctx.save(); ctx.globalAlpha = blink ? 0.42 : 1; ctx.translate(x, y + bob);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(0, 20, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
    // legs
    const stride = moving ? Math.sin(game.time * 14) * 4 : 0;
    ctx.fillStyle = '#1d4ed8'; roundRect(-11 + stride, 8, 9, 16, 4); ctx.fill(); roundRect(2 - stride, 8, 9, 16, 4); ctx.fill();
    ctx.fillStyle = '#f8fafc'; roundRect(-14 + stride, 19, 13, 6, 3); ctx.fill(); roundRect(0 - stride, 19, 13, 6, 3); ctx.fill();
    // shirt
    ctx.fillStyle = '#f8fafc'; roundRect(-17, -18, 34, 31, 10); ctx.fill();
    ctx.save(); roundRect(-17, -18, 34, 31, 10); ctx.clip();
    ctx.fillStyle = '#dc2626'; ctx.fillRect(-17, -14, 34, 6); ctx.fillRect(-17, -2, 34, 6); ctx.fillRect(-17, 10, 34, 6);
    ctx.restore();
    // arms
    const throwPhase = performance.now() < state.throwUntil;
    ctx.strokeStyle = '#f5c18b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-15, -8); ctx.lineTo(-24, 4); ctx.moveTo(15, -8); ctx.lineTo(throwPhase ? 29 : 23, throwPhase ? -24 : 6); ctx.stroke();
    // head
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -31, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(4, -32, 1.8, 0, Math.PI * 2); ctx.fill(); ctx.arc(-5, -32, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, -26, 4, 0.1, Math.PI - 0.1); ctx.stroke();
    // cap
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(0, -41, 16, Math.PI, Math.PI * 2); ctx.fill();
    roundRect(-16, -42, 32, 7, 3); ctx.fill();
    ctx.fillStyle = '#b91c1c'; roundRect(10, -40, 15, 5, 2); ctx.fill();
    // held food
    if (game.ammo > 0) drawFoodIcon(throwPhase ? 27 : 22, throwPhase ? -25 : 5, (game.ammo - 1) % 3, 10);
    ctx.restore();
    // aim arrow
    const ax = x + game.aimX * 36, ay = y + game.aimY * 36;
    const ang = Math.atan2(game.aimY, game.aimX);
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.8)';
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-5, -6); ctx.lineTo(-2, 0); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawChef(chef, game) {
    ctx.save(); ctx.translate(chef.x, chef.y);
    if (chef.out) {
      ctx.globalAlpha = 0.6; ctx.rotate(-1.57);
      ctx.fillStyle = '#f8fafc'; roundRect(-20, -16, 40, 30, 12); ctx.fill();
      ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(18, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(14, -4); ctx.lineTo(22, 4); ctx.moveTo(22, -4); ctx.lineTo(14, 4); ctx.stroke();
      ctx.restore();
      // stun stars
      ctx.save();
      for (let i = 0; i < 3; i += 1) {
        const a = performance.now() / 380 + i * 2.1;
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(chef.x + Math.cos(a) * 22, chef.y - 30 + Math.sin(a) * 7, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      return;
    }
    const bob = Math.sin(game.time * 8 + chef.phase) * 2;
    ctx.translate(0, bob);
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(0, 21, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
    // legs
    ctx.fillStyle = '#1f2937'; roundRect(-12, 9, 9, 16, 4); ctx.fill(); roundRect(3, 9, 9, 16, 4); ctx.fill();
    // jacket
    ctx.fillStyle = '#f8fafc'; roundRect(-20, -22, 40, 35, 12); ctx.fill();
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, 12); ctx.stroke();
    ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(-10, -5, 1.8, 0, Math.PI * 2); ctx.arc(-10, 3, 1.8, 0, Math.PI * 2); ctx.arc(10, -5, 1.8, 0, Math.PI * 2); ctx.arc(10, 3, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(-7, -14); ctx.lineTo(0, -11); ctx.lineTo(7, -14); ctx.closePath(); ctx.fill();
    // arms
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-18, -14); ctx.lineTo(-27, 4); ctx.moveTo(18, -14); ctx.lineTo(27, -4); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(-28, 6, 4, 0, Math.PI * 2); ctx.arc(28, -2, 4, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -35, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-5, -36, 1.8, 0, Math.PI * 2); ctx.arc(5, -36, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.ellipse(-5, -29, 5, 2, 0.15, 0, Math.PI * 2); ctx.ellipse(5, -29, 5, 2, -0.15, 0, Math.PI * 2); ctx.fill();
    // chef hat
    ctx.fillStyle = '#f8fafc'; roundRect(-13, -54, 26, 15, 6); ctx.fill();
    ctx.beginPath(); ctx.arc(-9, -53, 8, 0, Math.PI * 2); ctx.arc(1, -57, 10, 0, Math.PI * 2); ctx.arc(10, -53, 8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawCone(game) {
    if (!game.coneActive) return;
    const ratio = Math.max(0, Math.min(1, game.coneTimer / game.coneMelt));
    const now = performance.now();
    const pulse = 0.5 + 0.5 * Math.sin(now / 150);
    ctx.save(); ctx.translate(game.coneX, game.coneY);
    // glow
    const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 70);
    glow.addColorStop(0, `rgba(253, 186, 116, ${0.3 + pulse * 0.2})`); glow.addColorStop(1, 'rgba(253, 186, 116, 0)');
    ctx.fillStyle = glow; ctx.fillRect(-70, -70, 140, 140);
    // cone
    ctx.fillStyle = '#d6a35c';
    ctx.beginPath(); ctx.moveTo(-16, 4); ctx.lineTo(16, 4); ctx.lineTo(0, 42); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-13, 11); ctx.lineTo(10, 20); ctx.moveTo(-9, 21); ctx.lineTo(5, 27); ctx.stroke();
    // scoop shrinks as it melts
    const scoop = 18 * (0.5 + ratio * 0.5);
    ctx.fillStyle = '#fda4af'; ctx.beginPath(); ctx.arc(0, -4, scoop, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(-6, -10, scoop * 0.45, 0, Math.PI * 2); ctx.fill();
    // drips
    ctx.fillStyle = '#fda4af';
    for (let i = 0; i < 3; i += 1) {
      const dy = Math.sin(now / 280 + i) * 3;
      ctx.beginPath(); ctx.ellipse(-12 + i * 12, 8 + dy, 3.5, 7, 0, 0, Math.PI * 2); ctx.fill();
    }
    // melt bar
    ctx.fillStyle = 'rgba(18, 8, 5, 0.8)'; roundRect(-40, -55, 80, 8, 4); ctx.fill();
    ctx.fillStyle = ratio > 0.4 ? '#fbbf24' : '#fb7185'; roundRect(-40, -55, 80 * ratio, 8, 4); ctx.fill();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 9px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(t('foodfight.coneLabel'), 0, -67);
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
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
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
    const left = chefsLeft(game);
    const knocked = game.chefsTotal - left;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#402014'); header.addColorStop(1, '#1d0d07');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.4)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('foodfight.logo'), 26, 24);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('foodfight.logoSub'), 27, 43);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('foodfight.headerFloor'), { stage: game.stage, max: game.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fb7185'; ctx.fillText(format(t('foodfight.headerChefs'), { left, total: game.chefsTotal }), W - 26, 32);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('foodfight.headerFood'), { ammo: game.ammo, max: Core.MAX_AMMO }), W - 26, 48);
    const progress = game.chefsTotal ? knocked / game.chefsTotal : 0;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'; roundRect(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#fbbf24'; roundRect(26, HEADER_H - 7, Math.max(3, (W - 52) * Math.min(1, progress)), 3, 1.5); ctx.fill();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 490, height = 80, x = (W - width) / 2, y = 252;
    roundRect(x, y, width, height, 20); ctx.fillStyle = 'rgba(24, 10, 5, 0.94)'; ctx.fill();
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
      const strength = ((state.shakeUntil - now) / 240) * 6;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawBackground(game);
    drawCone(game);
    game.chefs.forEach((chef) => drawChef(chef, game));
    game.projectiles.forEach((p) => drawFoodIcon(p.x, p.y, p.kind, 11));
    drawCharley(game);
    drawEffects();
    ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('foodfight.readyStatus');
    if (g.phase === 'won') return t('foodfight.wonStatus');
    if (g.phase === 'lost') return t('foodfight.lostStatus');
    if (g.coneActive) return format(t('foodfight.coneStatus'), { seconds: Math.max(0, g.coneTimer).toFixed(1) });
    return format(t('foodfight.playingStatus'), { stage: g.stage, left: chefsLeft(g), total: g.chefsTotal });
  }
  function renderStatus() {
    statusText.textContent = statusMessage();
    statusDot.className = `foodfight-status-dot ${state.game.phase}${state.game.phase === 'playing' && state.game.coneActive ? ' danger' : ''}`;
  }
  function renderStats() {
    const g = state.game;
    const left = chefsLeft(g);
    scoreEl.textContent = String(g.score);
    floorEl.textContent = format(t('foodfight.floorValue'), { stage: g.stage, max: g.maxStage });
    ammoEl.textContent = `${g.ammo}/${Core.MAX_AMMO}`;
    foodLineEl.textContent = `${g.ammo}/${Core.MAX_AMMO}`;
    livesEl.textContent = String(g.lives);
    if (g.coneActive) {
      coneEl.textContent = format(t('foodfight.coneMelt'), { seconds: Math.max(0, g.coneTimer).toFixed(1) });
      coneEl.classList.add('is-danger');
    } else {
      coneEl.textContent = format(t('foodfight.coneChefs'), { left, total: g.chefsTotal });
      coneEl.classList.remove('is-danger');
    }
    bestEl.textContent = state.best === null ? t('foodfight.bestNone') : format(t('foodfight.bestLine'), { best: state.best });
  }
  function renderActions() {
    const g = state.game;
    const playing = g.phase === 'playing';
    moveButtons.forEach((button) => {
      const dir = button.dataset.foodfightMove;
      button.disabled = !playing;
      button.classList.toggle('is-active', playing && (state.keys.has(dir) || state.touchDir === dir));
    });
    throwButton.disabled = !playing || g.ammo <= 0;
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) {
      const line = document.createElement('p'); line.className = 'foodfight-line is-system'; line.textContent = t('foodfight.logReady'); logEl.appendChild(line); return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p'); line.className = `foodfight-line is-${entry.kind || 'narration'}`; line.textContent = formatEntry(entry); logEl.appendChild(line);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') {
      journeyTitle.textContent = t('foodfight.readyTitle'); journeyText.textContent = t('foodfight.readyText'); journeyNext.textContent = t('foodfight.startFight');
    } else if (g.phase === 'won') {
      journeyTitle.textContent = t('foodfight.wonTitle');
      journeyText.textContent = format(t('foodfight.wonText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('foodfight.playAgain');
    } else {
      journeyTitle.textContent = t('foodfight.lostTitle');
      journeyText.textContent = format(t('foodfight.lostText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('foodfight.playAgain');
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
  function spawnRing(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function updateEffects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 80 * dt; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 130 * dt; r.life -= dt; });
    state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 26 * dt; p.life -= dt; });
    state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'throw') {
        state.throwUntil = now + 130;
        spawnBurst(event.x, event.y, '#fde68a', 4, 60);
      } else if (event.type === 'pickup') {
        spawnBurst(event.x, event.y, '#fbbf24', 8, 90);
        spawnPopup(event.x, event.y - 26, t('foodfight.pickupPopup'), '#fde047');
      } else if (event.type === 'chefDown') {
        spawnBurst(event.x, event.y, '#fbbf24', 20, 170);
        spawnRing(event.x, event.y, 'rgba(251, 191, 36, ALPHA)', 0.6);
        spawnPopup(event.x, event.y - 36, `+${event.points}`, '#fde047');
        state.shakeUntil = now + 120;
      } else if (event.type === 'coneAppears') {
        state.banner = { title: t('foodfight.coneBanner'), sub: format(t('foodfight.coneBannerSub'), { seconds: event.seconds }), until: now + 1600 };
        spawnBurst(event.x, event.y, '#fda4af', 24, 160);
        spawnRing(event.x, event.y, 'rgba(253, 164, 175, ALPHA)', 0.7);
        state.flashUntil = now + 200; state.flashColor = 'rgba(253, 164, 175, 0.18)';
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#fb7185', 24, 170);
        spawnRing(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.65);
        spawnPopup(event.x, event.y - 34, t(event.source === 'melt' ? 'foodfight.meltPopup' : 'foodfight.hitPopup'), '#fda4af');
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320;
        state.keys.clear(); state.touchDir = null; syncMove();
        if (event.source === 'melt') state.banner = { title: t('foodfight.meltBanner'), sub: format(t('foodfight.meltBannerSub'), { lives: event.lives }), until: now + 1200 };
      } else if (event.type === 'stageRetry') {
        state.banner = { title: t('foodfight.retryBanner'), sub: t('foodfight.retryBannerSub'), until: now + 1100 };
      } else if (event.type === 'stageClear') {
        spawnBurst(360, 320, '#86efac', 26, 190);
        spawnPopup(360, 292, `+${event.bonus}`, '#86efac');
        state.flashUntil = now + 200; state.flashColor = 'rgba(255, 255, 255, 0.16)';
      } else if (event.type === 'stageStart') {
        state.keys.clear(); state.touchDir = null; syncMove();
        state.banner = { title: format(t('foodfight.stageBanner'), { stage: state.game.stage }), sub: format(t('foodfight.stageBannerSub'), { chefs: state.game.chefsTotal }), until: now + 1400 };
      } else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) {
          spawnBurst(360, 320, '#fbbf24', 42, 220);
          state.banner = { title: t('foodfight.wonBanner'), sub: format(t('foodfight.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 };
        } else {
          state.banner = { title: t('foodfight.lostBanner'), sub: format(t('foodfight.lostBannerSub'), { score: event.score }), until: now + 1500 };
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

  function computeMove() {
    let dx = 0, dy = 0;
    if (state.keys.has('left')) dx -= 1;
    if (state.keys.has('right')) dx += 1;
    if (state.keys.has('up')) dy -= 1;
    if (state.keys.has('down')) dy += 1;
    if (dx === 0 && dy === 0 && state.touchDir) {
      if (state.touchDir === 'left') dx = -1;
      else if (state.touchDir === 'right') dx = 1;
      else if (state.touchDir === 'up') dy = -1;
      else if (state.touchDir === 'down') dy = 1;
    }
    return { dx, dy };
  }
  function syncMove() {
    if (state.game.phase === 'playing') {
      const { dx, dy } = computeMove();
      Core.setMove(state.game, dx, dy);
    }
    renderActions();
  }

  function startGame() {
    state.keys.clear(); state.touchDir = null;
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('foodfight.stageBanner'), { stage: 1 }), sub: format(t('foodfight.stageBannerSub'), { chefs: state.game.chefsTotal }), until: performance.now() + 1400 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; state.throwUntil = 0;
    Core.setMove(state.game, 0, 0);
    renderAll(); canvas.focus({ preventScroll: true }); scrollBoardIntoView();
  }

  function doThrow() {
    if (state.game.phase !== 'playing') return;
    const events = Core.throwFood(state.game);
    if (!events.length) return;
    handleEvents(events); renderAll();
  }

  moveButtons.forEach((button) => {
    const dir = button.dataset.foodfightMove;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (state.game.phase !== 'playing') return;
      state.touchDir = dir; syncMove(); canvas.focus({ preventScroll: true });
    });
    const stop = () => { if (state.touchDir === dir) { state.touchDir = null; syncMove(); } };
    button.addEventListener('pointerup', stop);
    button.addEventListener('pointercancel', stop);
    button.addEventListener('pointerleave', stop);
  });
  window.addEventListener('pointerup', () => { if (state.touchDir) { state.touchDir = null; syncMove(); } });
  window.addEventListener('pointercancel', () => { if (state.touchDir) { state.touchDir = null; syncMove(); } });
  throwButton.addEventListener('pointerdown', (event) => { event.preventDefault(); doThrow(); canvas.focus({ preventScroll: true }); });
  throwButton.addEventListener('click', (event) => { if (event.detail === 0) { doThrow(); canvas.focus({ preventScroll: true }); } });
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
    const dir = KEY_DIR[key];
    if (dir) {
      if (target && target.closest && target.closest('button, a')) return;
      event.preventDefault();
      if (!state.keys.has(dir)) { state.keys.add(dir); syncMove(); }
      return;
    }
    if (key === ' ' || key === 'Enter') {
      if (target && target.closest && target.closest('button, a')) return;
      event.preventDefault(); if (!event.repeat) doThrow();
    }
  });
  document.addEventListener('keyup', (event) => {
    const raw = event.key;
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    const dir = KEY_DIR[key];
    if (dir && state.keys.delete(dir)) syncMove();
  });
  window.addEventListener('blur', () => {
    if (state.keys.size || state.touchDir) { state.keys.clear(); state.touchDir = null; syncMove(); }
  });

  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);

  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.FoodFightGame = { getState: () => state.game, getBest: () => state.best };
})();
