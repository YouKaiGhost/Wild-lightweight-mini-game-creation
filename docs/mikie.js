(function () {
  const Core = window.MikieCore;
  if (!Core) return;
  const canvas = document.getElementById('mikie-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('mikie-journey');
  const journeyTitle = document.getElementById('mikie-journey-title');
  const journeyText = document.getElementById('mikie-journey-text');
  const journeyNext = document.getElementById('mikie-journey-next');
  const logEl = document.getElementById('mikie-log');
  const statusDot = document.getElementById('mikie-status-dot');
  const statusText = document.getElementById('mikie-status-text');
  const scoreEl = document.getElementById('mikie-score');
  const stageEl = document.getElementById('mikie-stage');
  const heartsEl = document.getElementById('mikie-hearts');
  const livesEl = document.getElementById('mikie-lives');
  const energyEl = document.getElementById('mikie-energy');
  const bestEl = document.getElementById('mikie-best');
  const newButton = document.getElementById('mikie-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-mikie-dir]'));

  const W = 720, H = 640, HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-mikie-best';
  const KEY_DIR = {
    ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right',
    ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down'
  };
  const THEMES = [
    { floorA: '#8f5d35', floorB: '#7c4d2a', wall: '#2c180d', wallHi: '#4a2a17', accent: '#86efac', line: 'rgba(45, 23, 10, 0.3)', door: '#f59e0b' },
    { floorA: '#41607a', floorB: '#375369', wall: '#12212d', wallHi: '#20394c', accent: '#93c5fd', line: 'rgba(10, 28, 40, 0.3)', door: '#eab308' },
    { floorA: '#5c5a74', floorB: '#504e67', wall: '#1b1928', wallHi: '#302c46', accent: '#fdba74', line: 'rgba(20, 18, 32, 0.3)', door: '#38bdf8' }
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
    Object.entries(entry.values || {}).forEach(([k, v]) => {
      values[k] = typeof v === 'string' && v.startsWith('mikie.') ? t(v) : v;
    });
    return format(t(entry.key), values);
  }
  function placeName(key) { return t('mikie.place.' + (key || state.game.place)); }
  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function heartPath(x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.2, y + s * 0.1, x - s * 1.3, y - s * 0.7, x - s * 0.55, y - s * 0.85);
    ctx.bezierCurveTo(x - s * 0.2, y - s * 0.95, x, y - s * 0.65, x, y - s * 0.45);
    ctx.bezierCurveTo(x, y - s * 0.65, x + s * 0.2, y - s * 0.95, x + s * 0.55, y - s * 0.85);
    ctx.bezierCurveTo(x + s * 1.3, y - s * 0.7, x + s * 1.2, y + s * 0.1, x, y + s * 0.9);
    ctx.closePath();
  }

  function drawWalls(theme, palette) {
    ctx.fillStyle = theme.wall; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    ctx.fillStyle = theme.wallHi;
    ctx.fillRect(0, HEADER_H, W, 3);
    // side details
    ctx.save();
    if (palette === 0) {
      // book spines on both side strips
      const colors = ['#b91c1c', '#1d4ed8', '#15803d', '#b45309', '#6d28d9', '#0f766e'];
      for (let side = 0; side < 2; side += 1) {
        const bx = side === 0 ? 8 : 686;
        for (let row = 0; row < 3; row += 1) {
          let y = 130 + row * 140;
          for (let b = 0; b < 5; b += 1) {
            ctx.fillStyle = colors[(row * 3 + b + side) % colors.length];
            const bh = 22 + ((b + row) % 3) * 5;
            roundRect(bx + (side === 0 ? b * 6 : 14 - b * 6), y, 7, bh, 2); ctx.fill();
          }
        }
      }
    } else if (palette === 1) {
      // lockers
      for (let side = 0; side < 2; side += 1) {
        const lx = side === 0 ? 5 : 681;
        for (let i = 0; i < 7; i += 1) {
          const ly = 102 + i * 69;
          ctx.fillStyle = '#2d4d66'; roundRect(lx, ly, 34, 60, 5); ctx.fill();
          ctx.strokeStyle = 'rgba(147, 197, 253, 0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.fillStyle = 'rgba(10, 25, 38, 0.55)'; roundRect(lx + 7, ly + 8, 20, 3, 1.5); ctx.fill(); roundRect(lx + 7, ly + 14, 20, 3, 1.5); ctx.fill();
          ctx.fillStyle = '#93c5fd'; ctx.beginPath(); ctx.arc(side === 0 ? lx + 28 : lx + 6, ly + 34, 2.4, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else {
      // rooftop pipes and vents
      for (let side = 0; side < 2; side += 1) {
        const px = side === 0 ? 12 : 684;
        ctx.strokeStyle = '#6b7280'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(px + 10, 120); ctx.lineTo(px + 10, 560); ctx.stroke();
        for (let v = 0; v < 3; v += 1) {
          const vy = 168 + v * 136;
          ctx.fillStyle = '#374151'; roundRect(px - 2, vy, 28, 46, 5); ctx.fill();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
          for (let k = 0; k < 4; k += 1) ctx.fillRect(px + 3, vy + 7 + k * 8, 18, 3);
        }
      }
    }
    ctx.restore();
    // bottom strip vents
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let x = 70; x < W - 40; x += 86) roundRect(x, 606, 50, 5, 2.5), ctx.fill();
  }

  function drawFloor(theme, palette) {
    ctx.save();
    roundRect(Core.PLAY.left, Core.PLAY.top, Core.PLAY.right - Core.PLAY.left, Core.PLAY.bottom - Core.PLAY.top, 4); ctx.clip();
    ctx.fillStyle = theme.floorB; ctx.fillRect(Core.PLAY.left, Core.PLAY.top, Core.PLAY.right - Core.PLAY.left, Core.PLAY.bottom - Core.PLAY.top);
    if (palette === 1) {
      const size = 52;
      for (let row = 0; row * size < Core.PLAY.bottom - Core.PLAY.top + size; row += 1) {
        for (let col = 0; col * size < Core.PLAY.right - Core.PLAY.left + size; col += 1) {
          if ((row + col) % 2 === 0) {
            ctx.fillStyle = theme.floorA; ctx.fillRect(Core.PLAY.left + col * size, Core.PLAY.top + row * size, size, size);
          }
        }
      }
      ctx.strokeStyle = 'rgba(10, 28, 40, 0.16)'; ctx.lineWidth = 1.5;
      for (let x = Core.PLAY.left; x <= Core.PLAY.right; x += size) { ctx.beginPath(); ctx.moveTo(x, Core.PLAY.top); ctx.lineTo(x, Core.PLAY.bottom); ctx.stroke(); }
      for (let y = Core.PLAY.top; y <= Core.PLAY.bottom; y += size) { ctx.beginPath(); ctx.moveTo(Core.PLAY.left, y); ctx.lineTo(Core.PLAY.right, y); ctx.stroke(); }
    } else if (palette === 2) {
      const size = 76;
      for (let row = 0; row * size < Core.PLAY.bottom - Core.PLAY.top + size; row += 1) {
        for (let col = 0; col * size < Core.PLAY.right - Core.PLAY.left + size; col += 1) {
          if ((row + col) % 2 === 0) {
            ctx.fillStyle = theme.floorA; ctx.fillRect(Core.PLAY.left + col * size, Core.PLAY.top + row * size, size, size);
          }
        }
      }
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.18)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(150, 132); ctx.lineTo(235, 548); ctx.moveTo(570, 132); ctx.lineTo(485, 548); ctx.stroke();
    } else {
      for (let y = Core.PLAY.top; y < Core.PLAY.bottom; y += 42) {
        ctx.fillStyle = 'rgba(255, 214, 165, 0.055)'; ctx.fillRect(Core.PLAY.left, y, Core.PLAY.right - Core.PLAY.left, 1.5);
        const row = Math.round((y - Core.PLAY.top) / 42);
        for (let x = Core.PLAY.left + (row % 2 === 0 ? 60 : 0); x < Core.PLAY.right; x += 124) {
          ctx.fillStyle = theme.line; ctx.fillRect(x, y, 1.5, 42);
        }
      }
    }
    // soft vignette inside floor
    const g = ctx.createRadialGradient(360, 330, 120, 360, 330, 420);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.07)'); g.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
    ctx.fillStyle = g; ctx.fillRect(Core.PLAY.left, Core.PLAY.top, Core.PLAY.right - Core.PLAY.left, Core.PLAY.bottom - Core.PLAY.top);
    ctx.restore();
    // border walls
    ctx.strokeStyle = theme.wall; ctx.lineWidth = 12;
    ctx.strokeRect(Core.PLAY.left - 1, Core.PLAY.top - 1, Core.PLAY.right - Core.PLAY.left + 2, Core.PLAY.bottom - Core.PLAY.top + 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2;
    ctx.strokeRect(Core.PLAY.left - 7, Core.PLAY.top - 7, Core.PLAY.right - Core.PLAY.left + 14, Core.PLAY.bottom - Core.PLAY.top + 14);
  }

  function drawDoor(game, theme) {
    const open = Core.heartsLeft(game) === 0;
    const now = performance.now();
    const pulse = 0.5 + 0.5 * Math.sin(now / 160);
    ctx.save();
    // frame
    ctx.fillStyle = '#120b08'; roundRect(306, 63, 108, 45, 8); ctx.fill();
    ctx.strokeStyle = open ? '#86efac' : 'rgba(251, 191, 36, 0.35)'; ctx.lineWidth = 3;
    if (open) { ctx.shadowColor = '#86efac'; ctx.shadowBlur = 14 + pulse * 10; }
    roundRect(306, 63, 108, 45, 8); ctx.stroke();
    ctx.shadowBlur = 0;
    if (open) {
      const grad = ctx.createLinearGradient(0, 68, 0, 104);
      grad.addColorStop(0, '#fef9c3'); grad.addColorStop(1, '#86efac');
      ctx.fillStyle = grad; roundRect(316, 68, 88, 39, 4); ctx.fill();
      ctx.fillStyle = '#14532d'; ctx.font = '900 13px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(t('mikie.exitLabel'), 360, 86);
      ctx.fillStyle = `rgba(134, 239, 172, ${0.22 + pulse * 0.25})`;
      roundRect(300, 100, 120, 10, 5); ctx.fill();
      ctx.fillStyle = '#86efac'; ctx.beginPath(); ctx.moveTo(360, 118 + pulse * 3); ctx.lineTo(350, 106 + pulse * 3); ctx.lineTo(370, 106 + pulse * 3); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#4a2a1a'; roundRect(316, 68, 88, 39, 4); ctx.fill();
      ctx.fillStyle = theme.door; roundRect(352, 80, 16, 15, 3); ctx.fill();
      ctx.strokeStyle = theme.door; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(360, 80, 6, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(360, 88, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawHeartPickup(heart, time) {
    const bob = Math.sin(time * 3.2 + heart.phase) * 3;
    const pulse = 1 + 0.08 * Math.sin(time * 4.5 + heart.phase);
    ctx.save(); ctx.translate(heart.x, heart.y + bob); ctx.scale(pulse, pulse);
    ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 16;
    ctx.fillStyle = '#fb7185'; heartPath(0, 0, 12); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fecdd3'; heartPath(-3, -4, 4); ctx.fill();
    ctx.restore();
  }

  function drawTeacher(enemy, game) {
    const stunned = enemy.stun > 0;
    const bob = stunned ? 0 : Math.sin(game.time * 9 + enemy.phase) * 2;
    ctx.save(); ctx.translate(enemy.x, enemy.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 23, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
    if (stunned) ctx.rotate(0.12);
    // legs
    ctx.fillStyle = '#3f3f46'; roundRect(-10, 12, 8, 14, 3); ctx.fill(); roundRect(2, 12, 8, 14, 3); ctx.fill();
    ctx.fillStyle = '#1f2937'; roundRect(-12, 24, 11, 5, 2); ctx.fill(); roundRect(1, 24, 11, 5, 2); ctx.fill();
    // jacket
    ctx.fillStyle = '#92672d'; roundRect(-16, -12, 32, 30, 8); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(-6, -12); ctx.lineTo(6, -12); ctx.lineTo(0, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b91c1c'; ctx.beginPath(); ctx.moveTo(-2, -7); ctx.lineTo(2, -7); ctx.lineTo(3, 5); ctx.lineTo(0, 9); ctx.lineTo(-3, 5); ctx.closePath(); ctx.fill();
    // arms
    ctx.strokeStyle = '#92672d'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-15, -5); ctx.lineTo(-23, 8); ctx.moveTo(15, -5); ctx.lineTo(23, 8); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(-24, 10, 4, 0, Math.PI * 2); ctx.arc(24, 10, 4, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -27, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9ca3af'; ctx.beginPath(); ctx.arc(-11, -29, 5, 0, Math.PI * 2); ctx.arc(11, -29, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f3f46'; roundRect(-12, -33, 24, 4, 2); ctx.fill();
    // glasses
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(-5, -26, 4.2, 0, Math.PI * 2); ctx.arc(5, -26, 4.2, 0, Math.PI * 2); ctx.moveTo(-0.8, -26); ctx.lineTo(0.8, -26); ctx.stroke();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-5, -26, 1.4, 0, Math.PI * 2); ctx.arc(5, -26, 1.4, 0, Math.PI * 2); ctx.fill();
    // mustache
    ctx.strokeStyle = '#6b7280'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, -18, 5, 0.25, Math.PI - 0.25); ctx.stroke();
    ctx.restore();
    if (stunned) drawStunStars(enemy);
  }

  function drawRival(enemy, game) {
    const stunned = enemy.stun > 0;
    const bob = stunned ? 0 : Math.sin(game.time * 11 + enemy.phase) * 2.2;
    ctx.save(); ctx.translate(enemy.x, enemy.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 22, 16, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    if (stunned) ctx.rotate(-0.14);
    ctx.fillStyle = '#1d4ed8'; roundRect(-10, 11, 8, 13, 3); ctx.fill(); roundRect(2, 11, 8, 13, 3); ctx.fill();
    ctx.fillStyle = '#f8fafc'; roundRect(-12, 22, 11, 5, 2); ctx.fill(); roundRect(1, 22, 11, 5, 2); ctx.fill();
    // varsity jacket
    ctx.fillStyle = '#b91c1c'; roundRect(-15, -12, 30, 28, 8); ctx.fill();
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(-15, -2, 30, 4);
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(0, -12, 5, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(-22, 8); ctx.moveTo(14, -4); ctx.lineTo(24, -12); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(-23, 10, 4, 0, Math.PI * 2); ctx.arc(25, -14, 4, 0, Math.PI * 2); ctx.fill();
    // head and backward cap
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -25, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.arc(0, -31, 12.5, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b91c1c'; roundRect(-13, -40, 26, 10, 5); ctx.fill();
    ctx.fillStyle = '#7f1d1d'; roundRect(10, -35, 14, 5, 2.5); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-4, -24, 1.7, 0, Math.PI * 2); ctx.arc(4, -24, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(1, -18, 4, 0.1, Math.PI - 0.3); ctx.stroke();
    ctx.restore();
    if (stunned) drawStunStars(enemy);
  }

  function drawStunStars(enemy) {
    const now = performance.now() / 320 + enemy.id;
    ctx.save();
    for (let i = 0; i < 3; i += 1) {
      const a = now + (i * Math.PI * 2) / 3;
      const sx = enemy.x + Math.cos(a) * 18, sy = enemy.y - 44 + Math.sin(a) * 6;
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(sx, sy, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawMikie(game) {
    const moving = Math.abs(game.inputX) + Math.abs(game.inputY) > 0.01;
    const bob = moving ? Math.sin(game.time * 16) * 2 : 0;
    const blink = game.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.42 : 1;
    ctx.translate(game.x, game.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 21, 16, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    // energy aura
    if (game.energy > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 150);
      ctx.strokeStyle = `rgba(251, 113, 133, ${0.55 + pulse * 0.35})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 4, 24 + pulse * 3, 29 + pulse * 3, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fb7185'; heartPath(17, -24 + pulse * 2, 6); ctx.fill();
    }
    // legs
    const stride = moving ? Math.sin(game.time * 16) * 3 : 0;
    ctx.fillStyle = '#1d4ed8'; roundRect(-9 + stride, 10, 7, 13, 3); ctx.fill(); roundRect(2 - stride, 10, 7, 13, 3); ctx.fill();
    ctx.fillStyle = '#f8fafc'; roundRect(-11 + stride, 21, 11, 5, 2); ctx.fill(); roundRect(0 - stride, 21, 11, 5, 2); ctx.fill();
    // body
    ctx.fillStyle = '#f8fafc'; roundRect(-13, -12, 26, 26, 8); ctx.fill();
    ctx.fillStyle = '#ef4444'; ctx.fillRect(-13, -12, 26, 5);
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.moveTo(-4, -7); ctx.lineTo(4, -7); ctx.lineTo(0, 1); ctx.closePath(); ctx.fill();
    // arms
    const swing = moving ? Math.sin(game.time * 16) * 4 : 0;
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, -5); ctx.lineTo(-20, 5 + swing); ctx.moveTo(12, -5); ctx.lineTo(20, 5 - swing); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(-21, 7 + swing, 3.6, 0, Math.PI * 2); ctx.arc(21, 7 - swing, 3.6, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -25, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3b2416'; ctx.beginPath(); ctx.arc(-10, -27, 4, 0, Math.PI * 2); ctx.arc(10, -27, 4, 0, Math.PI * 2); ctx.fill();
    // red cap
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(0, -31, 12.5, Math.PI, Math.PI * 2); ctx.fill();
    roundRect(-12, -34, 24, 6, 3); ctx.fill();
    const look = game.inputX || 0;
    ctx.fillStyle = '#b91c1c'; roundRect(look >= 0 ? 5 : -20, -31, 15, 5, 2.5); ctx.fill();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(0, -40, 3, 0, Math.PI * 2); ctx.fill();
    // face
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-4 + look * 2, -25, 1.7, 0, Math.PI * 2); ctx.arc(4 + look * 2, -25, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -19, 4.5, 0.15, Math.PI - 0.15); ctx.stroke();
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
    const collected = game.totalHearts - Core.heartsLeft(game);
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#31190f'); header.addColorStop(1, '#1a0d08');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 113, 133, 0.42)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('mikie.logo'), 26, 24);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('mikie.logoSub'), 27, 44);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('mikie.headerPeriod'), { stage: game.stage, max: game.maxStage, place: placeName() }), W - 26, 16);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('mikie.headerHearts'), { collected, total: game.totalHearts }), W - 26, 32);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('mikie.headerEnergy'), { energy: game.energy }), W - 26, 48);
    const progress = game.totalHearts ? collected / game.totalHearts : 0;
    ctx.fillStyle = 'rgba(251, 113, 133, 0.15)'; roundRect(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#fb7185'; roundRect(26, HEADER_H - 7, Math.max(3, (W - 52) * Math.min(1, progress)), 3, 1.5); ctx.fill();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 490, height = 82, x = (W - width) / 2, y = 262;
    roundRect(x, y, width, height, 20); ctx.fillStyle = 'rgba(18, 8, 5, 0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.62)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 30);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.82)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 58); ctx.restore();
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
    const theme = THEMES[Math.max(0, Math.min(THEMES.length - 1, game.palette))];
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 240) * 6;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawWalls(theme, game.palette);
    drawFloor(theme, game.palette);
    drawDoor(game, theme);
    game.hearts.forEach((heart) => { if (!heart.collected) drawHeartPickup(heart, game.time); });
    game.enemies.forEach((enemy) => { if (enemy.kind === 'teacher') drawTeacher(enemy, game); else drawRival(enemy, game); });
    drawMikie(game);
    drawEffects();
    ctx.restore();
    // vignette around edges of screen only (playfield stays readable)
    drawHeader(); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('mikie.readyStatus');
    if (g.phase === 'won') return t('mikie.wonStatus');
    if (g.phase === 'lost') return t('mikie.lostStatus');
    if (Core.heartsLeft(g) === 0) return t('mikie.exitStatus');
    return format(t('mikie.playingStatus'), { stage: g.stage, place: placeName(), hearts: Core.heartsLeft(g) });
  }
  function renderStatus() {
    statusText.textContent = statusMessage();
    statusDot.className = `mikie-status-dot ${state.game.phase}`;
  }
  function renderStats() {
    const g = state.game;
    const left = Core.heartsLeft(g);
    scoreEl.textContent = String(g.score);
    stageEl.textContent = format(t('mikie.stageValue'), { stage: g.stage, max: g.maxStage });
    heartsEl.textContent = `${g.totalHearts - left}/${g.totalHearts}`;
    livesEl.textContent = String(g.lives);
    let pips = '';
    for (let i = 0; i < g.maxEnergy; i += 1) pips += (i < g.energy ? '♥' : '♡') + (i < g.maxEnergy - 1 ? ' ' : '');
    energyEl.textContent = pips;
    energyEl.classList.toggle('has-energy', g.energy > 0);
    bestEl.textContent = state.best === null ? t('mikie.bestNone') : format(t('mikie.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((button) => {
      const dir = button.dataset.mikieDir;
      button.disabled = !playing;
      button.classList.toggle('is-active', playing && (state.keys.has(dir) || state.touchDir === dir));
    });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) {
      const line = document.createElement('p'); line.className = 'mikie-line is-system'; line.textContent = t('mikie.logReady'); logEl.appendChild(line); return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p'); line.className = `mikie-line is-${entry.kind || 'narration'}`; line.textContent = formatEntry(entry); logEl.appendChild(line);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') {
      journeyTitle.textContent = t('mikie.readyTitle'); journeyText.textContent = t('mikie.readyText'); journeyNext.textContent = t('mikie.startPeriod');
    } else if (g.phase === 'won') {
      journeyTitle.textContent = t('mikie.wonTitle');
      journeyText.textContent = format(t('mikie.wonText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('mikie.playAgain');
    } else {
      journeyTitle.textContent = t('mikie.lostTitle');
      journeyText.textContent = format(t('mikie.lostText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('mikie.playAgain');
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
      if (event.type === 'heart') {
        spawnBurst(event.x, event.y, '#fb7185', 16, 130);
        spawnRing(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55);
        spawnPopup(event.x, event.y - 26, `+${event.points}`, '#fecdd3');
        state.flashUntil = now + 120; state.flashColor = 'rgba(255, 228, 230, 0.16)';
      } else if (event.type === 'exitOpen') {
        state.banner = { title: t('mikie.exitBanner'), sub: t('mikie.exitBannerSub'), until: now + 1400 };
        spawnRing(360, 98, 'rgba(134, 239, 172, ALPHA)', 0.8);
        spawnBurst(360, 98, '#86efac', 18, 140);
      } else if (event.type === 'bump') {
        spawnBurst(event.x, event.y, '#fde047', 20, 170);
        spawnRing(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.6);
        spawnPopup(event.x, event.y - 36, `+${event.points}`, '#fde047');
        state.shakeUntil = now + 170;
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#fb7185', 22, 170);
        spawnRing(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.65);
        spawnPopup(event.x, event.y - 34, t('mikie.hitPopup'), '#fda4af');
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320;
      } else if (event.type === 'stageClear') {
        spawnBurst(360, 300, '#86efac', 26, 190);
        spawnPopup(360, 292, `+${event.bonus}`, '#86efac');
      } else if (event.type === 'stageStart') {
        state.keys.clear(); state.touchDir = null; syncInput();
        state.banner = { title: format(t('mikie.periodBanner'), { stage: state.game.stage, place: placeName() }), sub: t('mikie.periodBannerSub'), until: now + 1300 };
      } else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) {
          spawnBurst(360, 300, '#fbbf24', 42, 220);
          state.banner = { title: t('mikie.wonBanner'), sub: format(t('mikie.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 };
        } else {
          state.banner = { title: t('mikie.lostBanner'), sub: format(t('mikie.lostBannerSub'), { score: event.score }), until: now + 1500 };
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

  function computeInput() {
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
  function syncInput() {
    const { dx, dy } = computeInput();
    if (state.game.phase === 'playing') Core.setInput(state.game, dx, dy);
    renderActions();
  }

  function startGame() {
    state.keys.clear(); state.touchDir = null;
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('mikie.periodBanner'), { stage: 1, place: placeName() }), sub: t('mikie.periodBannerSub'), until: performance.now() + 1300 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1;
    Core.setInput(state.game, 0, 0);
    renderAll(); canvas.focus({ preventScroll: true }); scrollBoardIntoView();
  }

  moveButtons.forEach((button) => {
    const dir = button.dataset.mikieDir;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (state.game.phase !== 'playing') return;
      state.touchDir = dir; syncInput(); canvas.focus({ preventScroll: true });
    });
    const stop = () => { if (state.touchDir === dir) { state.touchDir = null; syncInput(); } };
    button.addEventListener('pointerup', stop);
    button.addEventListener('pointercancel', stop);
    button.addEventListener('pointerleave', stop);
  });
  window.addEventListener('pointerup', () => { if (state.touchDir) { state.touchDir = null; syncInput(); } });
  window.addEventListener('pointercancel', () => { if (state.touchDir) { state.touchDir = null; syncInput(); } });

  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (target && target.isContentEditable) return;
    const raw = event.key;
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    const dir = KEY_DIR[key];
    if (!dir) return;
    if (state.game.phase !== 'playing') return;
    event.preventDefault();
    if (!state.keys.has(dir)) { state.keys.add(dir); syncInput(); }
  });
  document.addEventListener('keyup', (event) => {
    const raw = event.key;
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    const dir = KEY_DIR[key];
    if (!dir) return;
    if (state.keys.delete(dir)) syncInput();
  });
  window.addEventListener('blur', () => {
    if (state.keys.size || state.touchDir) {
      state.keys.clear(); state.touchDir = null; syncInput();
    }
  });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);

  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.MikieGame = { getState: () => state.game, getBest: () => state.best };
})();
