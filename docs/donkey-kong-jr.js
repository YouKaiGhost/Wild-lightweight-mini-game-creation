(function () {
  const Core = window.DonkeyKongJrCore;
  if (!Core) return;
  const canvas = document.getElementById('dkjr-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('dkjr-journey');
  const journeyTitle = document.getElementById('dkjr-journey-title');
  const journeyText = document.getElementById('dkjr-journey-text');
  const journeyNext = document.getElementById('dkjr-journey-next');
  const logEl = document.getElementById('dkjr-log');
  const statusDot = document.getElementById('dkjr-status-dot');
  const statusText = document.getElementById('dkjr-status-text');
  const scoreEl = document.getElementById('dkjr-score');
  const stageEl = document.getElementById('dkjr-stage');
  const keysEl = document.getElementById('dkjr-keys');
  const livesEl = document.getElementById('dkjr-lives');
  const bestEl = document.getElementById('dkjr-best');
  const newButton = document.getElementById('dkjr-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-dkjr-move]'));

  const W = 720, H = 640, HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-donkey-kong-jr-best';
  const CAGE_X = 450;
  const CAGE_TOP = 72;
  const CAGE_SIZE = 100;
  const THEMES = [
    { skyTop: '#0a2418', skyBottom: '#4c8a58', jungle: '#12351f', jungle2: '#1b4a2a', vine: '#166534', leaf: '#22c55e', branch: '#6b3f1e', sun: '#fde68a', floor: '#193a22', floorDark: '#0c2112' },
    { skyTop: '#2a1530', skyBottom: '#bc6548', jungle: '#3b1f26', jungle2: '#4e2a2a', vine: '#14532d', leaf: '#4d7c0f', branch: '#5b3218', sun: '#fef3c7', floor: '#33221a', floorDark: '#1a110c' },
    { skyTop: '#061421', skyBottom: '#1e3a5f', jungle: '#0b1d2c', jungle2: '#143247', vine: '#0f5132', leaf: '#15803d', branch: '#4b2e1b', sun: '#e0f2fe', floor: '#132639', floorDark: '#080f17' }
  ];

  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null,
    lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null,
    flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, keys: new Set(), touchDir: null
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

  function drawVine(x, game, theme) {
    ctx.save();
    ctx.strokeStyle = theme.vine; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, 160); ctx.quadraticCurveTo(x - 7, 360, x + 4, 566); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 3, 168); ctx.quadraticCurveTo(x - 10, 360, x + 1, 560); ctx.stroke();
    // leaves
    const sway = Math.sin(game.time * 2 + x) * 2;
    for (let y = 205; y < 550; y += 58) {
      const side = ((y + x) / 58) % 2 < 1 ? 1 : -1;
      ctx.fillStyle = theme.leaf;
      ctx.save(); ctx.translate(x + side * (10 + sway), y); ctx.rotate(side * 0.5);
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawBackground(game) {
    const theme = THEMES[Math.max(0, Math.min(2, game.stage - 1))];
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, 560);
    sky.addColorStop(0, theme.skyTop); sky.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // sun / moon
    const sunX = 590, sunY = 150;
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 100);
    glow.addColorStop(0, 'rgba(253, 230, 138, 0.28)'); glow.addColorStop(1, 'rgba(253, 230, 138, 0)');
    ctx.fillStyle = glow; ctx.fillRect(480, 50, 220, 220);
    ctx.fillStyle = theme.sun; ctx.beginPath(); ctx.arc(sunX, sunY, 28, 0, Math.PI * 2); ctx.fill();
    if (game.stage === 3) {
      ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(582, 142, 6, 0, Math.PI * 2); ctx.arc(600, 158, 4, 0, Math.PI * 2); ctx.fill();
    }
    // distant jungle
    ctx.fillStyle = theme.jungle;
    for (let i = 0; i < 14; i += 1) {
      const x = 20 + i * 58, h = 80 + (i % 4) * 28;
      ctx.beginPath(); ctx.moveTo(x, 470); ctx.lineTo(x - 26, 470 - h); ctx.lineTo(x + 26, 470 - h); ctx.closePath(); ctx.fill();
      ctx.fillRect(x - 2, 470 - 8, 4, 12);
    }
    ctx.fillStyle = theme.jungle2;
    ctx.fillRect(0, 466, W, 94);
    // big canopy edges
    ctx.fillStyle = 'rgba(10, 40, 20, 0.55)';
    for (const corner of [0, 1]) {
      const bx = corner === 0 ? 0 : W;
      ctx.beginPath(); ctx.ellipse(bx, 90, 170, 70, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(bx, 160, 120, 46, 0, 0, Math.PI * 2); ctx.fill();
    }
    // floor
    const floor = ctx.createLinearGradient(0, 560, 0, H);
    floor.addColorStop(0, theme.floor); floor.addColorStop(1, theme.floorDark);
    ctx.fillStyle = floor; ctx.fillRect(0, 560, W, H - 560);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(0, 560, W, 4);
    // branch rows
    game.jaws.forEach((jaw) => {
      const y = jaw.y;
      const branch = ctx.createLinearGradient(0, y - 8, 0, y + 8);
      branch.addColorStop(0, theme.branch); branch.addColorStop(1, 'rgba(30, 15, 6, 0.9)');
      roundRect(74, y - 9, 572, 18, 8); ctx.fillStyle = branch; ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.16)'; ctx.lineWidth = 1.5; ctx.stroke();
      // hanging leaves
      for (let x = 100; x < 630; x += 70) {
        ctx.strokeStyle = theme.vine; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.quadraticCurveTo(x + 4, y + 20, x + 10, y + 27); ctx.stroke();
        ctx.fillStyle = theme.leaf; ctx.beginPath(); ctx.ellipse(x + 12, y + 29, 6, 3, 0.5, 0, Math.PI * 2); ctx.fill();
      }
    });
    // vines
    Core.LANE_X.forEach((x) => drawVine(x, game, theme));
    // floor grass
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.28)'; ctx.lineWidth = 2;
    for (let i = 0; i < 18; i += 1) {
      const gx = 26 + i * 38;
      ctx.beginPath(); ctx.moveTo(gx, 566); ctx.lineTo(gx - 4, 554); ctx.moveTo(gx, 566); ctx.lineTo(gx + 3, 552); ctx.stroke();
    }
    const vig = ctx.createRadialGradient(W / 2, 340, 250, W / 2, 340, 580);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawCage(game) {
    const open = game.cageOpen;
    const now = performance.now();
    const pulse = 0.5 + 0.5 * Math.sin(now / 160);
    ctx.save();
    // hanging ropes
    ctx.strokeStyle = '#6b3f1e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(CAGE_X - 32, 64); ctx.lineTo(CAGE_X - 32, CAGE_TOP); ctx.moveTo(CAGE_X + 32, 64); ctx.lineTo(CAGE_X + 32, CAGE_TOP); ctx.stroke();
    // glow
    if (open) {
      const glow = ctx.createRadialGradient(CAGE_X, CAGE_TOP + 52, 12, CAGE_X, CAGE_TOP + 52, 120);
      glow.addColorStop(0, `rgba(134, 239, 172, ${0.24 + pulse * 0.18})`); glow.addColorStop(1, 'rgba(134, 239, 172, 0)');
      ctx.fillStyle = glow; ctx.fillRect(CAGE_X - 120, CAGE_TOP - 20, 240, 240);
    }
    // cage interior
    ctx.fillStyle = '#1a120c'; roundRect(CAGE_X - CAGE_SIZE / 2, CAGE_TOP, CAGE_SIZE, CAGE_SIZE, 10); ctx.fill();
    drawDonkeyKong(CAGE_X, CAGE_TOP + 58, open);
    // bars
    ctx.strokeStyle = open ? '#86efac' : '#d6a35c'; ctx.lineWidth = 4;
    if (open) { ctx.shadowColor = '#86efac'; ctx.shadowBlur = 10 + pulse * 8; }
    roundRect(CAGE_X - CAGE_SIZE / 2, CAGE_TOP, CAGE_SIZE, CAGE_SIZE, 10); ctx.stroke();
    ctx.shadowBlur = 0;
    for (let i = -2; i <= 2; i += 1) {
      ctx.strokeStyle = open ? 'rgba(134, 239, 172, 0.55)' : 'rgba(214, 163, 92, 0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(CAGE_X + i * 20, CAGE_TOP + 2); ctx.lineTo(CAGE_X + i * 20, CAGE_TOP + CAGE_SIZE - 2); ctx.stroke();
    }
    // platform
    ctx.fillStyle = '#5b3218'; roundRect(CAGE_X - 64, CAGE_TOP + CAGE_SIZE - 4, 128, 13, 6); ctx.fill();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.35)'; ctx.fillRect(CAGE_X - 58, CAGE_TOP + CAGE_SIZE - 3, 116, 3);
    if (open) {
      ctx.fillStyle = '#86efac'; ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t('dkjr.cageLabel'), CAGE_X, CAGE_TOP - 8);
      ctx.fillStyle = `rgba(134, 239, 172, ${0.4 + pulse * 0.4})`;
      ctx.beginPath(); ctx.moveTo(CAGE_X, CAGE_TOP + CAGE_SIZE + 22 + pulse * 3); ctx.lineTo(CAGE_X - 10, CAGE_TOP + CAGE_SIZE + 9 + pulse * 3); ctx.lineTo(CAGE_X + 10, CAGE_TOP + CAGE_SIZE + 9 + pulse * 3); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#d6a35c'; roundRect(CAGE_X - 8, CAGE_TOP + CAGE_SIZE / 2 - 5, 16, 14, 3); ctx.fill();
      ctx.strokeStyle = '#d6a35c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(CAGE_X, CAGE_TOP + CAGE_SIZE / 2 - 5, 6, Math.PI, 0); ctx.stroke();
    }
    ctx.restore();
  }

  function drawDonkeyKong(x, y, open) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#6b3f1e'; ctx.beginPath(); ctx.ellipse(0, 8, 30, 32, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8b5a2b'; ctx.beginPath(); ctx.ellipse(0, -2, 20, 22, 0, 0, Math.PI * 2); ctx.fill();
    // arms
    ctx.fillStyle = '#6b3f1e'; ctx.beginPath(); ctx.ellipse(-30, 6, 11, 23, -0.2, 0, Math.PI * 2); ctx.ellipse(30, 6, 11, 23, 0.2, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#6b3f1e'; ctx.beginPath(); ctx.arc(0, -31, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c68642'; ctx.beginPath(); ctx.ellipse(0, -24, 13, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-7, -37, 2.3, 0, Math.PI * 2); ctx.arc(7, -37, 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.ellipse(0, -24, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    if (open) {
      ctx.strokeStyle = '#4a2c17'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -20, 6, 0.2, Math.PI - 0.2); ctx.stroke();
    } else {
      ctx.strokeStyle = '#4a2c17'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -18, 6, Math.PI + 0.2, Math.PI * 2 - 0.2); ctx.stroke();
    }
    // ears
    ctx.fillStyle = '#6b3f1e'; ctx.beginPath(); ctx.arc(-19, -39, 7, 0, Math.PI * 2); ctx.arc(19, -39, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawKey(key, time) {
    const bob = Math.sin(time * 3 + key.phase) * 3;
    ctx.save(); ctx.translate(Core.LANE_X[key.lane], key.y + bob);
    const pulse = 1 + 0.07 * Math.sin(time * 4 + key.phase);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 14;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.arc(-8, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#422006'; ctx.beginPath(); ctx.arc(-8, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fbbf24'; roundRect(-2, -2.5, 22, 5, 2); ctx.fill();
    ctx.fillRect(14, 1, 4, 6); ctx.fillRect(19, 1, 3, 5);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; roundRect(-2, -1.5, 8, 1.6, 0.8); ctx.fill();
    ctx.restore();
  }

  function drawSnapjaw(jaw, game) {
    const openMouth = Math.sin(game.time * 6 + jaw.phase) > 0;
    ctx.save(); ctx.translate(jaw.x, jaw.y - 12); ctx.scale(jaw.dir < 0 ? -1 : 1, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 16, 30, 6, 0, 0, Math.PI * 2); ctx.fill();
    // tail
    ctx.strokeStyle = '#166534'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-24, 2); ctx.quadraticCurveTo(-42, 6, -46, -8); ctx.stroke();
    // body
    ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.ellipse(-2, 0, 28, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#86efac'; ctx.beginPath(); ctx.ellipse(-2, 5, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
    // legs
    ctx.fillStyle = '#166534'; roundRect(-18, 10, 9, 8, 3); ctx.fill(); roundRect(6, 10, 9, 8, 3); ctx.fill();
    // head
    ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.ellipse(24, -4, 17, 11, 0, 0, Math.PI * 2); ctx.fill();
    // jaw
    ctx.fillStyle = '#166534'; ctx.beginPath(); ctx.moveTo(22, -2); ctx.lineTo(48, openMouth ? 2 : -1); ctx.lineTo(46, openMouth ? 10 : 5); ctx.lineTo(22, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    for (let i = 0; i < 4; i += 1) { ctx.beginPath(); ctx.moveTo(28 + i * 5, openMouth ? 2 : 0); ctx.lineTo(30 + i * 5, openMouth ? 7 : 4); ctx.lineTo(32 + i * 5, openMouth ? 2 : 0); ctx.closePath(); ctx.fill(); }
    // eye
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(20, -9, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(21, -9, 1.8, 0, Math.PI * 2); ctx.fill();
    // back spikes
    ctx.fillStyle = '#14532d';
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath(); ctx.moveTo(-18 + i * 9, -10); ctx.lineTo(-14 + i * 9, -19); ctx.lineTo(-10 + i * 9, -10); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawJunior(game) {
    const x = Core.LANE_X[game.lane], y = game.y;
    const moving = game.climbDir !== 0;
    const bob = moving ? Math.sin(game.time * 13) * 2 : Math.sin(game.time * 3) * 1.2;
    const blink = game.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    ctx.save(); ctx.globalAlpha = blink ? 0.42 : 1; ctx.translate(x, y + bob);
    // tail
    ctx.strokeStyle = '#6b3f1e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, 14); ctx.quadraticCurveTo(-26, 20, -22, 4); ctx.stroke();
    // legs gripping vine
    ctx.fillStyle = '#1d4ed8'; roundRect(-13, 10, 10, 15, 4); ctx.fill(); roundRect(3, 10, 10, 15, 4); ctx.fill();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.ellipse(-12, 26, 7, 4, 0.2, 0, Math.PI * 2); ctx.ellipse(12, 26, 7, 4, 0.2, 0, Math.PI * 2); ctx.fill();
    // body
    ctx.fillStyle = '#8b5a2b'; roundRect(-16, -12, 32, 30, 12); ctx.fill();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.ellipse(0, 2, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
    // arms up
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-13, -8); ctx.lineTo(-16, -29); ctx.moveTo(13, -8); ctx.lineTo(16, -29); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(-16, -31, 4.5, 0, Math.PI * 2); ctx.arc(16, -31, 4.5, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#8b5a2b'; ctx.beginPath(); ctx.arc(0, -32, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.ellipse(0, -28, 10, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-4, -36, 1.9, 0, Math.PI * 2); ctx.arc(4, -36, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.ellipse(0, -28, 3.8, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, -24, 4, 0.15, Math.PI - 0.15); ctx.stroke();
    // ears
    ctx.fillStyle = '#8b5a2b'; ctx.beginPath(); ctx.arc(-14, -35, 5, 0, Math.PI * 2); ctx.arc(14, -35, 5, 0, Math.PI * 2); ctx.fill();
    // red cap
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(0, -45, 15, Math.PI, Math.PI * 2); ctx.fill();
    roundRect(-15, -46, 30, 6, 3); ctx.fill();
    ctx.fillStyle = '#b91c1c'; roundRect(8, -44, 14, 4, 2); ctx.fill();
    // white shirt collar
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(-8, -12); ctx.lineTo(0, -4); ctx.lineTo(8, -12); ctx.closePath(); ctx.fill();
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
    const collected = game.keysTotal - Core.keysLeft(game);
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#173523'); header.addColorStop(1, '#08170f');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(134, 239, 172, 0.4)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('dkjr.logo'), 26, 24);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('dkjr.logoSub'), 27, 43);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('dkjr.headerTower'), { stage: game.stage, max: game.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('dkjr.headerKeys'), { collected, total: game.keysTotal }), W - 26, 32);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('dkjr.headerLives'), { lives: game.lives }), W - 26, 48);
    const progress = game.keysTotal ? collected / game.keysTotal : 0;
    ctx.fillStyle = 'rgba(134, 239, 172, 0.14)'; roundRect(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#86efac'; roundRect(26, HEADER_H - 7, Math.max(3, (W - 52) * Math.min(1, progress)), 3, 1.5); ctx.fill();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 480, height = 80, x = (W - width) / 2, y = 252;
    roundRect(x, y, width, height, 20); ctx.fillStyle = 'rgba(6, 20, 12, 0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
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
    drawCage(game);
    game.keys.forEach((key) => { if (!key.collected) drawKey(key, game.time); });
    game.jaws.forEach((jaw) => drawSnapjaw(jaw, game));
    drawJunior(game);
    drawEffects();
    ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('dkjr.readyStatus');
    if (g.phase === 'won') return t('dkjr.wonStatus');
    if (g.phase === 'lost') return t('dkjr.lostStatus');
    if (g.cageOpen) return t('dkjr.cageStatus');
    return format(t('dkjr.playingStatus'), { stage: g.stage, left: Core.keysLeft(g), total: g.keysTotal });
  }
  function renderStatus() {
    statusText.textContent = statusMessage();
    statusDot.className = `dkjr-status-dot ${state.game.phase}${state.game.phase === 'playing' && state.game.cageOpen ? ' is-open' : ''}`;
  }
  function renderStats() {
    const g = state.game;
    const collected = g.keysTotal - Core.keysLeft(g);
    scoreEl.textContent = String(g.score);
    stageEl.textContent = format(t('dkjr.stageValue'), { stage: g.stage, max: g.maxStage });
    keysEl.textContent = `${collected}/${g.keysTotal}`;
    livesEl.textContent = String(g.lives);
    bestEl.textContent = state.best === null ? t('dkjr.bestNone') : format(t('dkjr.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((button) => {
      const dir = button.dataset.dkjrMove;
      button.disabled = !playing;
      const climbActive = dir === 'up' ? state.keys.has('up') || state.touchDir === 'up' : dir === 'down' ? state.keys.has('down') || state.touchDir === 'down' : false;
      button.classList.toggle('is-active', playing && climbActive);
    });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) {
      const line = document.createElement('p'); line.className = 'dkjr-line is-system'; line.textContent = t('dkjr.logReady'); logEl.appendChild(line); return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p'); line.className = `dkjr-line is-${entry.kind || 'narration'}`; line.textContent = formatEntry(entry); logEl.appendChild(line);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') {
      journeyTitle.textContent = t('dkjr.readyTitle'); journeyText.textContent = t('dkjr.readyText'); journeyNext.textContent = t('dkjr.startClimb');
    } else if (g.phase === 'won') {
      journeyTitle.textContent = t('dkjr.wonTitle');
      journeyText.textContent = format(t('dkjr.wonText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('dkjr.playAgain');
    } else {
      journeyTitle.textContent = t('dkjr.lostTitle');
      journeyText.textContent = format(t('dkjr.lostText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('dkjr.playAgain');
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
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 70 * dt; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 130 * dt; r.life -= dt; });
    state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 26 * dt; p.life -= dt; });
    state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'key') {
        spawnBurst(event.x, event.y, '#fbbf24', 16, 130);
        spawnRing(event.x, event.y, 'rgba(251, 191, 36, ALPHA)', 0.55);
        spawnPopup(event.x, event.y - 28, `+${event.points}`, '#fde047');
        state.flashUntil = now + 100; state.flashColor = 'rgba(253, 224, 71, 0.12)';
      } else if (event.type === 'cageOpen') {
        state.banner = { title: t('dkjr.cageBanner'), sub: t('dkjr.cageBannerSub'), until: now + 1500 };
        spawnBurst(CAGE_X, CAGE_TOP + 60, '#86efac', 24, 170);
        spawnRing(CAGE_X, CAGE_TOP + 60, 'rgba(134, 239, 172, ALPHA)', 0.7);
        state.flashUntil = now + 220; state.flashColor = 'rgba(134, 239, 172, 0.18)';
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#fb7185', 24, 170);
        spawnRing(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.65);
        spawnPopup(event.x, event.y - 34, t('dkjr.hitPopup'), '#fda4af');
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320;
        state.keys.clear(); state.touchDir = null; syncClimb();
      } else if (event.type === 'stageClear') {
        spawnBurst(360, 320, '#86efac', 26, 190);
        spawnPopup(360, 292, `+${event.bonus}`, '#86efac');
      } else if (event.type === 'stageStart') {
        state.keys.clear(); state.touchDir = null; syncClimb();
        state.banner = { title: format(t('dkjr.stageBanner'), { stage: state.game.stage }), sub: format(t('dkjr.stageBannerSub'), { keys: state.game.keysTotal, jaws: state.game.jaws.length }), until: now + 1400 };
      } else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) {
          spawnBurst(CAGE_X, CAGE_TOP + 60, '#fbbf24', 42, 220);
          state.banner = { title: t('dkjr.wonBanner'), sub: format(t('dkjr.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 };
        } else {
          state.banner = { title: t('dkjr.lostBanner'), sub: format(t('dkjr.lostBannerSub'), { score: event.score }), until: now + 1500 };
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

  function computeClimb() {
    let dir = 0;
    if (state.keys.has('up')) dir -= 1;
    if (state.keys.has('down')) dir += 1;
    if (dir === 0 && state.touchDir) dir = state.touchDir === 'up' ? -1 : 1;
    return dir;
  }
  function syncClimb() {
    if (state.game.phase === 'playing') Core.setClimb(state.game, computeClimb());
    renderActions();
  }

  function startGame() {
    state.keys.clear(); state.touchDir = null;
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('dkjr.stageBanner'), { stage: 1 }), sub: format(t('dkjr.stageBannerSub'), { keys: state.game.keysTotal, jaws: state.game.jaws.length }), until: performance.now() + 1400 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1;
    renderAll(); canvas.focus({ preventScroll: true }); scrollBoardIntoView();
  }

  function switchLane(dir) {
    if (state.game.phase !== 'playing') return;
    if (Core.switchLane(state.game, dir)) { renderAll(); canvas.focus({ preventScroll: true }); }
  }

  moveButtons.forEach((button) => {
    const dir = button.dataset.dkjrMove;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (state.game.phase !== 'playing') return;
      if (dir === 'left' || dir === 'right') { switchLane(dir === 'left' ? -1 : 1); return; }
      state.touchDir = dir; syncClimb(); canvas.focus({ preventScroll: true });
    });
    if (dir === 'up' || dir === 'down') {
      const stop = () => { if (state.touchDir === dir) { state.touchDir = null; syncClimb(); } };
      button.addEventListener('pointerup', stop);
      button.addEventListener('pointercancel', stop);
      button.addEventListener('pointerleave', stop);
    }
  });
  window.addEventListener('pointerup', () => { if (state.touchDir) { state.touchDir = null; syncClimb(); } });
  window.addEventListener('pointercancel', () => { if (state.touchDir) { state.touchDir = null; syncClimb(); } });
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
    if (target && target.closest && target.closest('button, a')) return;
    if (key === 'ArrowUp' || key === 'w') { event.preventDefault(); if (!state.keys.has('up')) { state.keys.add('up'); syncClimb(); } return; }
    if (key === 'ArrowDown' || key === 's') { event.preventDefault(); if (!state.keys.has('down')) { state.keys.add('down'); syncClimb(); } return; }
    if (key === 'ArrowLeft' || key === 'a') { event.preventDefault(); if (!event.repeat) switchLane(-1); return; }
    if (key === 'ArrowRight' || key === 'd') { event.preventDefault(); if (!event.repeat) switchLane(1); return; }
  });
  document.addEventListener('keyup', (event) => {
    const raw = event.key;
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'ArrowUp' || key === 'w') { if (state.keys.delete('up')) syncClimb(); return; }
    if (key === 'ArrowDown' || key === 's') { if (state.keys.delete('down')) syncClimb(); return; }
  });
  window.addEventListener('blur', () => {
    if (state.keys.size || state.touchDir) { state.keys.clear(); state.touchDir = null; syncClimb(); }
  });

  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);

  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.DonkeyKongJrGame = { getState: () => state.game, getBest: () => state.best };
})();
