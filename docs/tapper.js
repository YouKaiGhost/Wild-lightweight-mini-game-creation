(function () {
  const Core = window.TapperCore;
  if (!Core) return;
  const canvas = document.getElementById('tapper-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('tapper-journey');
  const journeyTitle = document.getElementById('tapper-journey-title');
  const journeyText = document.getElementById('tapper-journey-text');
  const journeyNext = document.getElementById('tapper-journey-next');
  const logEl = document.getElementById('tapper-log');
  const statusDot = document.getElementById('tapper-status-dot');
  const statusText = document.getElementById('tapper-status-text');
  const scoreEl = document.getElementById('tapper-score');
  const waveEl = document.getElementById('tapper-wave');
  const servedEl = document.getElementById('tapper-served');
  const livesEl = document.getElementById('tapper-lives');
  const mugEl = document.getElementById('tapper-mug');
  const tapFillEl = document.getElementById('tapper-tap-fill');
  const bestEl = document.getElementById('tapper-best');
  const newButton = document.getElementById('tapper-new');
  const serveButton = document.getElementById('tapper-serve');
  const moveButtons = Array.from(document.querySelectorAll('[data-tapper-move]'));

  const W = 720, H = 640, HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-tapper-best';
  const LANE_X = [126, 282, 438, 594];
  const BAR_TOP = 500, BAR_BOTTOM = 542;
  const CUSTOMER_BASE_Y = 490;
  const DIST_SCALE = 1.8;
  const BARTENDER_Y = 622;

  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null,
    lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null,
    flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, bartenderX: LANE_X[0]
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
    Object.entries(entry.values || {}).forEach(([k, v]) => {
      values[k] = typeof v === 'string' && v.startsWith('tapper.') ? t(v) : v;
    });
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

  function drawMug(x, y, size, full, tilt) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt || 0);
    const w = size * 0.72, h = size;
    // handle
    ctx.strokeStyle = full ? '#fbbf24' : 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = Math.max(2, size * 0.16);
    ctx.beginPath(); ctx.arc(w / 2 + size * 0.08, 0, size * 0.28, -1.05, 1.05); ctx.stroke();
    // glass body
    roundRect(-w / 2, -h / 2, w, h, size * 0.13);
    if (full) {
      const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      grad.addColorStop(0, '#fde68a'); grad.addColorStop(1, '#d97706');
      ctx.fillStyle = grad; ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.12)'; ctx.fill();
    }
    ctx.strokeStyle = full ? 'rgba(255, 251, 235, 0.85)' : 'rgba(226, 232, 240, 0.6)';
    ctx.lineWidth = Math.max(1.2, size * 0.07); ctx.stroke();
    if (full) {
      // foam
      ctx.fillStyle = '#fff7ed';
      ctx.beginPath(); ctx.arc(-w * 0.32, -h / 2, size * 0.17, 0, Math.PI * 2);
      ctx.arc(0, -h / 2 - size * 0.04, size * 0.2, 0, Math.PI * 2);
      ctx.arc(w * 0.32, -h / 2, size * 0.16, 0, Math.PI * 2); ctx.fill();
      roundRect(-w / 2, -h / 2, w, size * 0.18, size * 0.06); ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = Math.max(1, size * 0.05);
      ctx.beginPath(); ctx.moveTo(-w * 0.22, -h * 0.28); ctx.lineTo(-w * 0.22, h * 0.28); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBackground(game) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H);
    bg.addColorStop(0, '#2c140b'); bg.addColorStop(0.55, '#1d0d07'); bg.addColorStop(1, '#110604');
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // wall planks
    for (let x = 0; x < W; x += 46) {
      ctx.fillStyle = x % 92 === 0 ? 'rgba(255, 196, 120, 0.035)' : 'rgba(0, 0, 0, 0.12)';
      ctx.fillRect(x, HEADER_H, 44, H - HEADER_H);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x + 44, HEADER_H, 2, H - HEADER_H);
    }
    // bottle shelves on side margins
    const bottleColors = ['#15803d', '#b45309', '#1d4ed8', '#9f1239', '#0f766e', '#a16207'];
    for (const side of [0, 1]) {
      const bx = side === 0 ? 12 : 664;
      for (let row = 0; row < 3; row += 1) {
        const sy = 190 + row * 128;
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(bx - 4, sy, 52, 6, 3); ctx.fill();
        ctx.fillStyle = 'rgba(251,191,36,0.16)'; roundRect(bx - 2, sy, 48, 2, 1); ctx.fill();
        for (let b = 0; b < 4; b += 1) {
          const x = bx + 4 + b * 11;
          const h = 28 + ((b + row + side) % 3) * 6;
          ctx.fillStyle = bottleColors[(b + row * 2 + side * 3) % bottleColors.length];
          roundRect(x, sy - h, 8, h, 3); ctx.fill();
          ctx.fillRect(x + 2.5, sy - h - 8, 3, 10);
          ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(x + 1.5, sy - h + 3, 1.5, h - 6);
        }
      }
    }
    // lane mats
    for (let l = 0; l < 4; l += 1) {
      const x = LANE_X[l];
      const laneGradient = ctx.createLinearGradient(0, HEADER_H, 0, BAR_TOP);
      laneGradient.addColorStop(0, 'rgba(255, 220, 160, 0.03)'); laneGradient.addColorStop(0.5, 'rgba(255, 220, 160, 0.09)'); laneGradient.addColorStop(1, 'rgba(255, 220, 160, 0.13)');
      roundRect(x - 54, HEADER_H, 108, BAR_TOP - HEADER_H, 10); ctx.fillStyle = laneGradient; ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.16)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.1)'; ctx.lineWidth = 2; ctx.setLineDash([9, 11]);
      ctx.beginPath(); ctx.moveTo(x, 140); ctx.lineTo(x, BAR_TOP - 18); ctx.stroke(); ctx.setLineDash([]);
    }
    // danger glow at lane ends
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 110);
    game.lanes.forEach((list, l) => {
      if (!list.length) return;
      let front = list[0];
      for (let i = 1; i < list.length; i += 1) if (list[i].dist < front.dist) front = list[i];
      if (front.dist < 32) {
        ctx.save();
        ctx.fillStyle = `rgba(251, 113, 133, ${0.16 + pulse * 0.22})`;
        roundRect(LANE_X[l] - 48, BAR_TOP - 26, 96, 26, 8); ctx.fill();
        ctx.restore();
      }
    });
    // dark entrance shadow
    const shadow = ctx.createLinearGradient(0, HEADER_H, 0, 185);
    shadow.addColorStop(0, 'rgba(5, 2, 1, 0.78)'); shadow.addColorStop(1, 'rgba(5, 2, 1, 0)');
    ctx.fillStyle = shadow; ctx.fillRect(0, HEADER_H, W, 121);
    // bar counter
    const barGrad = ctx.createLinearGradient(0, BAR_TOP, 0, BAR_BOTTOM);
    barGrad.addColorStop(0, '#7c4521'); barGrad.addColorStop(0.35, '#5c3118'); barGrad.addColorStop(1, '#38200f');
    roundRect(16, BAR_TOP, 688, 42, 10); ctx.fillStyle = barGrad; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)'; ctx.lineWidth = 2; ctx.stroke();
    roundRect(24, BAR_TOP + 3, 672, 6, 3); ctx.fillStyle = 'rgba(254, 215, 170, 0.3)'; ctx.fill();
    for (let i = 0; i < 8; i += 1) {
      const px = 34 + i * 84;
      roundRect(px, BAR_TOP + 15, 72, 20, 5); ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fill();
      ctx.strokeStyle = 'rgba(251,191,36,0.12)'; ctx.lineWidth = 1; ctx.stroke();
    }
    for (let l = 0; l < 4; l += 1) {
      const x = LANE_X[l];
      ctx.fillStyle = '#2a130b'; ctx.beginPath(); ctx.arc(x, BAR_TOP + 25, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(251,191,36,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#fde68a'; ctx.font = '900 11px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(l + 1), x, BAR_TOP + 25.5);
    }
    // brass foot rail
    roundRect(26, BAR_BOTTOM + 8, 668, 6, 3); ctx.fillStyle = '#92400e'; ctx.fill();
    roundRect(26, BAR_BOTTOM + 8, 668, 2, 1); ctx.fillStyle = '#fbbf24'; ctx.fill();
  }

  function drawCustomers(game) {
    for (let l = 0; l < 4; l += 1) {
      const list = game.lanes[l];
      // draw farthest first
      const ordered = list.slice().sort((a, b) => b.dist - a.dist);
      ordered.forEach((c) => drawCustomer(c, LANE_X[l], CUSTOMER_BASE_Y - c.dist * DIST_SCALE, game));
    }
  }

  function drawCustomer(c, x, feetY, game) {
    const bob = Math.sin(game.time * 5.5 + c.phase) * 1.4;
    const rowdy = c.kind === 'rowdy';
    ctx.save(); ctx.translate(x, feetY + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(0, 2, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
    // legs
    ctx.fillStyle = rowdy ? '#27272a' : '#334155';
    roundRect(-13, -19, 11, 19, 3); ctx.fill(); roundRect(2, -19, 11, 19, 3); ctx.fill();
    ctx.fillStyle = '#1c1917'; roundRect(-16, -8, 14, 8, 2.5); ctx.fill(); roundRect(2, -8, 14, 8, 2.5); ctx.fill();
    // torso
    const regularColors = ['#2563eb', '#15803d', '#7c3aed', '#0f766e'];
    const shirt = rowdy ? '#b91c1c' : regularColors[c.id % regularColors.length];
    roundRect(-21, -48, 42, 31, 10); ctx.fillStyle = shirt; ctx.fill();
    if (rowdy) {
      ctx.save(); roundRect(-21, -48, 42, 31, 10); ctx.clip();
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(-6, -48, 4, 31); ctx.fillRect(9, -48, 4, 31);
      ctx.fillRect(-21, -37, 42, 4); ctx.fillRect(-21, -25, 42, 4);
      ctx.restore();
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.moveTo(-7, -48); ctx.lineTo(0, -38); ctx.lineTo(7, -48); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(-7, -48); ctx.lineTo(7, -48); ctx.lineTo(0, -37); ctx.closePath(); ctx.fill();
    }
    // arms
    ctx.strokeStyle = shirt; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-18, -42); ctx.lineTo(-26, -25); ctx.moveTo(18, -42); ctx.lineTo(26, -25); ctx.stroke();
    ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(-27, -22, 4.2, 0, Math.PI * 2); ctx.arc(27, -22, 4.2, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(0, -60, 13.5, 0, Math.PI * 2); ctx.fill();
    // hair/ears
    ctx.fillStyle = '#5b3a1e'; ctx.beginPath(); ctx.arc(-13, -60, 3.4, 0, Math.PI * 2); ctx.arc(13, -60, 3.4, 0, Math.PI * 2); ctx.fill();
    // face
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-4.5, -61, 1.8, 0, Math.PI * 2); ctx.arc(4.5, -61, 1.8, 0, Math.PI * 2); ctx.fill();
    if (rowdy) {
      ctx.strokeStyle = '#3f1f0f'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-9, -67); ctx.lineTo(-2, -64); ctx.moveTo(9, -67); ctx.lineTo(2, -64); ctx.stroke();
      ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -50, 5, Math.PI + 0.25, Math.PI * 2 - 0.25); ctx.stroke();
    } else {
      ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -54, 5, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    // hat
    ctx.fillStyle = rowdy ? '#431407' : '#92400e';
    ctx.beginPath(); ctx.ellipse(0, -71, 22, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    roundRect(-11, -84, 22, 14, 4); ctx.fill();
    ctx.fillStyle = rowdy ? '#fbbf24' : '#d97706'; ctx.fillRect(-11, -75, 22, 3.5);
    // drink pips above hat
    const pips = c.drinksLeft;
    for (let i = 0; i < pips; i += 1) {
      const px = pips === 1 ? 0 : (i === 0 ? -11 : 11);
      drawMug(px, -96, 11, true);
    }
    ctx.restore();
  }

  function drawTap(game) {
    const x = LANE_X[0];
    const yBase = BAR_TOP + 4;
    ctx.save(); ctx.translate(x, yBase);
    // progress / guide ring
    if (!game.full) {
      const filling = game.lane === 0;
      const progress = filling ? Math.max(0, Math.min(1, game.refillTimer / Core.REFILL_TIME)) : 0;
      ctx.save();
      ctx.strokeStyle = filling ? 'rgba(0,0,0,0.4)' : `rgba(253, 224, 71, ${0.25 + 0.2 * Math.sin(performance.now() / 160)})`;
      ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, -44, 28, 0, Math.PI * 2); ctx.stroke();
      if (filling) {
        ctx.strokeStyle = '#86efac'; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, -44, 28, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    // base + column
    ctx.fillStyle = '#2a130b'; ctx.beginPath(); ctx.ellipse(0, 0, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
    const metal = ctx.createLinearGradient(-7, 0, 7, 0);
    metal.addColorStop(0, '#b45309'); metal.addColorStop(0.5, '#fde68a'); metal.addColorStop(1, '#b45309');
    ctx.fillStyle = metal; roundRect(-6, -48, 12, 48, 4); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -50, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#eab308'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(5, -38); ctx.lineTo(23, -38); ctx.lineTo(23, -22); ctx.stroke();
    ctx.fillStyle = '#78350f'; roundRect(17, -24, 12, 6, 2); ctx.fill();
    // lever
    ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-2, -42); ctx.lineTo(-19, -60); ctx.stroke();
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(-21, -63, 6.5, 0, Math.PI * 2); ctx.fill();
    // label
    ctx.fillStyle = '#1a0b06'; roundRect(-23, 7, 46, 15, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(251,191,36,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#fde68a'; ctx.font = '900 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t('tapper.tapLabel'), 0, 15);
    ctx.restore();
  }

  function drawBartender(game, x) {
    const idle = Math.sin(performance.now() / 380) * 1.2;
    ctx.save(); ctx.translate(x, BARTENDER_Y + idle);
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(0, 2, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
    // legs
    ctx.fillStyle = '#1f2937'; roundRect(-15, -22, 12, 24, 4); ctx.fill(); roundRect(3, -22, 12, 24, 4); ctx.fill();
    ctx.fillStyle = '#0b0f17'; roundRect(-18, -8, 15, 8, 3); ctx.fill(); roundRect(3, -8, 15, 8, 3); ctx.fill();
    // shirt
    ctx.fillStyle = '#f8fafc'; roundRect(-21, -56, 42, 36, 11); ctx.fill();
    // vest panels
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.moveTo(-21, -50); ctx.quadraticCurveTo(-21, -58, -13, -57); ctx.lineTo(-8, -55); ctx.lineTo(-5, -22); ctx.lineTo(-21, -22); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(21, -50); ctx.quadraticCurveTo(21, -58, 13, -57); ctx.lineTo(8, -55); ctx.lineTo(5, -22); ctx.lineTo(21, -22); ctx.closePath(); ctx.fill();
    // buttons
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -44, 2, 0, Math.PI * 2); ctx.arc(0, -34, 2, 0, Math.PI * 2); ctx.fill();
    // bow tie
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.moveTo(0, -55); ctx.lineTo(-10, -60); ctx.lineTo(-10, -50); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -55); ctx.lineTo(10, -60); ctx.lineTo(10, -50); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -55, 3, 0, Math.PI * 2); ctx.fill();
    // arms
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    if (game.full) {
      ctx.beginPath(); ctx.moveTo(-18, -50); ctx.lineTo(-25, -28); ctx.moveTo(18, -50); ctx.lineTo(25, -60); ctx.stroke();
      ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(-26, -25, 4.6, 0, Math.PI * 2); ctx.arc(27, -62, 4.6, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(-18, -50); ctx.lineTo(-26, -28); ctx.moveTo(18, -50); ctx.lineTo(26, -30); ctx.stroke();
      ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(-27, -25, 4.6, 0, Math.PI * 2); ctx.arc(27, -27, 4.6, 0, Math.PI * 2); ctx.fill();
    }
    // head
    ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(0, -71, 14.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a2c17';
    ctx.beginPath(); ctx.arc(-11, -75, 5.5, 0, Math.PI * 2); ctx.arc(11, -75, 5.5, 0, Math.PI * 2); ctx.fill();
    roundRect(-13, -86, 26, 7, 4); ctx.fill();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -76, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-5.5, -73, 1.9, 0, Math.PI * 2); ctx.arc(5.5, -73, 1.9, 0, Math.PI * 2); ctx.fill();
    // mustache
    ctx.fillStyle = '#4a2c17';
    ctx.beginPath(); ctx.ellipse(-4.5, -65.5, 5, 2.6, 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4.5, -65.5, 5, 2.6, -0.18, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // mug
    if (game.full) drawMug(x + 27, BARTENDER_Y - 64, 27, true);
    else drawMug(x + 28, BARTENDER_Y - 42, 23, false, 0.2);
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
    const served = game.totalCustomers - game.customersLeft;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#351a0d'); header.addColorStop(1, '#190b06');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.42)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('tapper.logo'), 26, 25);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('tapper.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('tapper.headerWave'), { wave: game.wave, max: game.maxWave }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('tapper.headerServed'), { served, total: game.totalCustomers }), W - 26, 32);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('tapper.headerLives'), { lives: game.lives }), W - 26, 48);
    const progress = game.totalCustomers ? served / game.totalCustomers : 0;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'; roundRect(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#fbbf24'; roundRect(26, HEADER_H - 7, Math.max(3, (W - 52) * Math.min(1, progress)), 3, 1.5); ctx.fill();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 480, height = 80, x = (W - width) / 2, y = 252;
    roundRect(x, y, width, height, 20); ctx.fillStyle = 'rgba(16, 7, 4, 0.94)'; ctx.fill();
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
    drawCustomers(game);
    drawTap(game);
    drawBartender(game, state.bartenderX);
    drawEffects();
    ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 560);
    vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('tapper.readyStatus');
    if (g.phase === 'won') return t('tapper.wonStatus');
    if (g.phase === 'lost') return t('tapper.lostStatus');
    if (!g.full && g.lane === 0) return t('tapper.refillStatus');
    if (!g.full) return t('tapper.emptyStatus');
    return format(t('tapper.playingStatus'), { wave: g.wave, left: g.customersLeft });
  }
  function renderStatus() {
    statusText.textContent = statusMessage();
    statusDot.className = `tapper-status-dot ${state.game.phase}${state.game.phase === 'playing' && !state.game.full ? ' danger' : ''}`;
  }
  function renderStats() {
    const g = state.game;
    const served = g.totalCustomers - g.customersLeft;
    scoreEl.textContent = String(g.score);
    waveEl.textContent = format(t('tapper.waveValue'), { wave: g.wave, max: g.maxWave });
    servedEl.textContent = format(t('tapper.servedValue'), { served, total: g.totalCustomers });
    livesEl.textContent = String(g.lives);
    mugEl.textContent = g.full ? t('tapper.mugFull') : t('tapper.mugEmpty');
    mugEl.classList.toggle('is-empty', !g.full);
    let pct = 0;
    if (g.full) pct = 1;
    else if (g.lane === 0) pct = Math.max(0, Math.min(1, g.refillTimer / Core.REFILL_TIME));
    tapFillEl.style.width = `${Math.round(pct * 100)}%`;
    tapFillEl.classList.toggle('is-full', g.full);
    tapFillEl.classList.toggle('is-filling', !g.full && g.lane === 0);
    bestEl.textContent = state.best === null ? t('tapper.bestNone') : format(t('tapper.bestLine'), { best: state.best });
  }
  function renderActions() {
    const g = state.game;
    const playing = g.phase === 'playing';
    moveButtons.forEach((button) => { button.disabled = !playing; });
    serveButton.disabled = !playing || !g.full;
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) {
      const line = document.createElement('p'); line.className = 'tapper-line is-system'; line.textContent = t('tapper.logReady'); logEl.appendChild(line); return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p'); line.className = `tapper-line is-${entry.kind || 'narration'}`; line.textContent = formatEntry(entry); logEl.appendChild(line);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') {
      journeyTitle.textContent = t('tapper.readyTitle'); journeyText.textContent = t('tapper.readyText'); journeyNext.textContent = t('tapper.startShift');
    } else if (g.phase === 'won') {
      journeyTitle.textContent = t('tapper.wonTitle');
      journeyText.textContent = format(t('tapper.wonText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('tapper.playAgain');
    } else {
      journeyTitle.textContent = t('tapper.lostTitle');
      journeyText.textContent = format(t('tapper.lostText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('tapper.playAgain');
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
      const laneX = event.lane !== undefined ? LANE_X[event.lane] : 360;
      if (event.type === 'serve') {
        const color = event.kind === 'rowdy' ? '#fda4af' : '#fde68a';
        spawnBurst(laneX, 380, event.kind === 'rowdy' ? '#fb7185' : '#fbbf24', event.finished ? 20 : 10, 140);
        spawnRing(laneX, 392, event.kind === 'rowdy' ? 'rgba(251, 113, 133, ALPHA)' : 'rgba(251, 191, 36, ALPHA)', 0.55);
        spawnPopup(laneX, 356, `+${event.points}`, color);
      } else if (event.type === 'refill') {
        spawnBurst(LANE_X[0], BAR_TOP - 46, '#86efac', 10, 100);
        spawnRing(LANE_X[0], BAR_TOP - 46, 'rgba(134, 239, 172, ALPHA)', 0.5);
        spawnPopup(LANE_X[0], BAR_TOP - 92, t('tapper.refillPopup'), '#86efac');
      } else if (event.type === 'hit') {
        spawnBurst(laneX, 450, '#fb7185', 24, 170);
        spawnRing(laneX, 450, 'rgba(251, 113, 133, ALPHA)', 0.65);
        spawnPopup(laneX, 420, t('tapper.hitPopup'), '#fda4af');
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320;
      } else if (event.type === 'waveClear') {
        spawnBurst(360, 300, '#86efac', 28, 190);
        spawnPopup(360, 292, `+${event.bonus}`, '#86efac');
        state.flashUntil = now + 200; state.flashColor = 'rgba(255, 255, 255, 0.16)';
      } else if (event.type === 'waveStart') {
        state.banner = { title: format(t('tapper.waveBanner'), { wave: event.wave }), sub: t('tapper.waveBannerSub'), until: now + 1300 };
      } else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) {
          spawnBurst(360, 300, '#fbbf24', 42, 220);
          state.banner = { title: t('tapper.wonBanner'), sub: format(t('tapper.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 };
        } else {
          state.banner = { title: t('tapper.lostBanner'), sub: format(t('tapper.lostBannerSub'), { score: event.score }), until: now + 1500 };
        }
        renderAll();
        window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourneyIntoView(); }, 40);
      }
    });
  }

  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1);
    state.lastTime = now;
    const targetX = LANE_X[state.game.lane];
    state.bartenderX += (targetX - state.bartenderX) * Math.min(1, delta * 18);
    if (Math.abs(targetX - state.bartenderX) < 0.2) state.bartenderX = targetX;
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
    state.bartenderX = LANE_X[state.game.lane];
    state.banner = { title: format(t('tapper.waveBanner'), { wave: 1 }), sub: t('tapper.waveBannerSub'), until: performance.now() + 1300 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1;
    renderAll(); canvas.focus({ preventScroll: true }); scrollBoardIntoView();
  }

  function slide(dir) {
    if (state.game.phase !== 'playing') return;
    Core.move(state.game, dir);
    renderAll();
  }
  function serve() {
    if (state.game.phase !== 'playing') return;
    const events = Core.serve(state.game);
    if (!events.length) return;
    handleEvents(events); renderAll();
  }

  moveButtons.forEach((button) => {
    const dir = Number(button.dataset.tapperMove);
    button.addEventListener('pointerdown', (event) => { event.preventDefault(); slide(dir); canvas.focus({ preventScroll: true }); });
    button.addEventListener('click', (event) => { if (event.detail === 0) { slide(dir); canvas.focus({ preventScroll: true }); } });
  });
  serveButton.addEventListener('pointerdown', (event) => { event.preventDefault(); serve(); canvas.focus({ preventScroll: true }); });
  serveButton.addEventListener('click', (event) => { if (event.detail === 0) { serve(); canvas.focus({ preventScroll: true }); } });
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
    if (key === 'ArrowLeft' || key === 'a') { event.preventDefault(); slide(-1); return; }
    if (key === 'ArrowRight' || key === 'd') { event.preventDefault(); slide(1); return; }
    if (key === ' ' || key === 'Enter') {
      if (target && target.closest && target.closest('button, a')) return;
      event.preventDefault(); if (!event.repeat) serve(); return;
    }
  });

  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);

  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.TapperGame = { getState: () => state.game, getBest: () => state.best };
})();
