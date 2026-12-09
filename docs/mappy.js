(function () {
  const Core = window.MappyCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('mappy-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('mappy-journey');
  const journeyTitle = document.getElementById('mappy-journey-title');
  const journeyText = document.getElementById('mappy-journey-text');
  const journeyNext = document.getElementById('mappy-journey-next');
  const logEl = document.getElementById('mappy-log');
  const statusDot = document.getElementById('mappy-status-dot');
  const statusText = document.getElementById('mappy-status-text');
  const scoreEl = document.getElementById('mappy-score');
  const roundEl = document.getElementById('mappy-round');
  const livesEl = document.getElementById('mappy-lives');
  const itemsEl = document.getElementById('mappy-items');
  const bestEl = document.getElementById('mappy-best');
  const newButton = document.getElementById('mappy-new');
  const doorButton = document.getElementById('mappy-door');
  const moveButtons = Array.from(document.querySelectorAll('[data-mappy-move]'));
  const actionButtons = Array.from(document.querySelectorAll('[data-mappy-action]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 70;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-mappy-best';

  const state = {
    game: Core.create(),
    best: loadBest(),
    dpr: 1,
    lastPhase: null,
    lastTime: performance.now(),
    accumulator: 0,
    hudTimer: 0,
    particles: [],
    popups: [],
    rings: [],
    banner: null,
    flashUntil: 0,
    flashColor: 'rgba(255, 255, 255, 0.35)',
    shakeUntil: 0,
    logLang: null,
    logLength: -1,
    keys: new Set()
  };

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function loadBest() {
    try {
      const value = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10);
      return Number.isFinite(value) && value > 0 ? value : null;
    } catch (error) {
      return null;
    }
  }

  function saveBest() {
    try {
      localStorage.setItem(STORAGE_KEY, String(state.best));
    } catch (error) {
      // The game still runs if storage is unavailable.
    }
  }

  function syncBest() {
    if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) {
      state.best = state.game.score;
      saveBest();
    }
  }

  function formatEntry(entry) {
    const values = {};
    Object.entries(entry.values || {}).forEach(([key, value]) => {
      if (typeof value === 'string' && value.startsWith('mappy.')) {
        values[key] = t(value);
      } else {
        values[key] = value;
      }
    });
    return format(t(entry.key), values);
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const width = Math.round(W * dpr);
    const height = Math.round(H * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function roundRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
  }

  function floorY(floor) {
    return Core.floorY(floor);
  }

  function drawBackground() {
    const wall = ctx.createLinearGradient(0, HEADER_H, 0, H);
    wall.addColorStop(0, '#4e2030');
    wall.addColorStop(0.55, '#381522');
    wall.addColorStop(1, '#210c13');
    ctx.fillStyle = wall;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);

    for (let x = 12; x < W; x += 48) {
      ctx.fillStyle = 'rgba(255, 220, 170, 0.035)';
      ctx.fillRect(x, HEADER_H, 20, H - HEADER_H);
    }

    const glow = ctx.createRadialGradient(360, 250, 30, 360, 250, 420);
    glow.addColorStop(0, 'rgba(255, 196, 105, 0.08)');
    glow.addColorStop(1, 'rgba(255, 196, 105, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);

    // A framed night window between the top floors.
    ctx.fillStyle = 'rgba(12, 12, 28, 0.72)';
    ctx.fillRect(470, 95, 130, 86);
    ctx.strokeStyle = 'rgba(255, 213, 137, 0.38)';
    ctx.lineWidth = 4;
    ctx.strokeRect(470, 95, 130, 86);
    ctx.strokeStyle = 'rgba(255, 213, 137, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(535, 97);
    ctx.lineTo(535, 179);
    ctx.moveTo(472, 138);
    ctx.lineTo(598, 138);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 237, 188, 0.8)';
    ctx.beginPath();
    ctx.arc(500, 116, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (let index = 0; index < 9; index += 1) {
      const x = 480 + (index * 37) % 108;
      const y = 104 + (index * 23) % 60;
      ctx.fillRect(x, y, 1.5, 1.5);
    }

    // Wall lamps.
    [80, 310, 660].forEach((x, index) => {
      const y = index === 1 ? 295 : 310;
      ctx.strokeStyle = 'rgba(255, 213, 137, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 22);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 213, 137, 0.18)';
      ctx.beginPath();
      ctx.arc(x, y + 27, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 234, 178, 0.85)';
      ctx.beginPath();
      ctx.arc(x, y + 24, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Baseboard under the bottom floor.
    ctx.fillStyle = '#2a1119';
    ctx.fillRect(0, 552, W, H - 552);
    ctx.fillStyle = 'rgba(255, 213, 137, 0.08)';
    for (let x = 0; x < W; x += 80) {
      ctx.fillRect(x + 12, 570, 56, 2);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.fillRect(0, 606, W, 34);
  }

  function drawFloorSegment(floor, start, end) {
    const y = floorY(floor);
    const height = 14;
    const wood = ctx.createLinearGradient(0, y - height, 0, y + 6);
    wood.addColorStop(0, '#c4834d');
    wood.addColorStop(0.45, '#8c4f2c');
    wood.addColorStop(1, '#5b2c20');
    ctx.fillStyle = wood;
    ctx.fillRect(start, y - height, end - start, height);
    ctx.fillStyle = 'rgba(255, 235, 190, 0.28)';
    ctx.fillRect(start, y - height, end - start, 2);
    ctx.strokeStyle = 'rgba(48, 20, 17, 0.55)';
    ctx.lineWidth = 1;
    for (let x = start + 14; x < end; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, y - height + 3);
      ctx.lineTo(x, y - 1);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(start, y, end - start, 5);
    ctx.fillStyle = 'rgba(255, 213, 137, 0.2)';
    ctx.fillRect(start, y - height - 1, end - start, 1);
  }

  function drawFloors() {
    Core.FLOORS.forEach((floor, index) => {
      floor.segments.forEach(([start, end]) => {
        drawFloorSegment(index, start, end);
      });
    });
    // Dark openings at the floor edges.
    Core.FLOORS.forEach((floor, index) => {
      ctx.fillStyle = 'rgba(5, 2, 8, 0.34)';
      floor.segments.forEach(([start, end]) => {
        ctx.fillRect(start, floor.y - 14, 3, 14);
        ctx.fillRect(end - 3, floor.y - 14, 3, 14);
      });
    });
  }

  function drawTrampoline(trampoline) {
    const x = trampoline.x;
    const y = floorY(trampoline.floor);
    const near = state.game.player.floor === trampoline.floor
      && state.game.player.state === 'ground'
      && Math.abs(state.game.player.x - x) < 26;
    const pulse = near ? 0.75 + Math.sin(state.game.time * 8) * 0.2 : 0.42;
    ctx.save();
    ctx.shadowColor = 'rgba(255, 213, 137, 0.65)';
    ctx.shadowBlur = near ? 14 : 6;
    ctx.strokeStyle = near ? '#ffe6a0' : 'rgba(255, 213, 137, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 19, y - 2);
    ctx.lineTo(x - 14, y - 14);
    ctx.lineTo(x + 14, y - 14);
    ctx.lineTo(x + 19, y - 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 226, 156, 0.65)';
    ctx.lineWidth = 1.5;
    for (let offset = -11; offset <= 11; offset += 5.5) {
      ctx.beginPath();
      ctx.moveTo(x + offset, y - 13);
      ctx.lineTo(x + offset + 3, y - 3);
      ctx.stroke();
    }
    ctx.fillStyle = near ? '#ffe6a0' : '#e8b25f';
    ctx.fillRect(x - 18, y - 17, 36, 5);
    ctx.fillStyle = 'rgba(255, 244, 196, ' + pulse + ')';
    ctx.beginPath();
    ctx.moveTo(x, y - 23);
    ctx.lineTo(x - 6, y - 30);
    ctx.lineTo(x + 6, y - 30);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, y - 31);
    ctx.lineTo(x - 4, y - 36);
    ctx.lineTo(x + 4, y - 36);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawDoor(door) {
    const x = door.x;
    const y = floorY(door.floor);
    const near = state.game.player.floor === door.floor
      && state.game.player.state === 'ground'
      && Math.abs(state.game.player.x - x) <= 50;
    ctx.save();
    ctx.fillStyle = door.open ? 'rgba(15, 8, 14, 0.7)' : '#5c1d28';
    ctx.fillRect(x - 10, y - 58, 20, 58);
    ctx.strokeStyle = near ? '#ffe6a0' : 'rgba(255, 213, 137, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 11, y - 59, 22, 60);
    if (door.open) {
      ctx.fillStyle = 'rgba(255, 226, 156, 0.7)';
      ctx.fillRect(x - 2, y - 52, 4, 44);
      ctx.fillStyle = 'rgba(8, 14, 18, 0.55)';
      ctx.fillRect(x + 5, y - 44, 3, 10);
    } else {
      ctx.fillStyle = 'rgba(255, 213, 137, 0.22)';
      ctx.fillRect(x - 7, y - 50, 14, 2);
      ctx.fillRect(x - 7, y - 32, 14, 2);
      ctx.fillStyle = '#ffe6a0';
      ctx.beginPath();
      ctx.arc(x + 5, y - 24, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = door.open ? '#8bff9a' : '#ff7666';
    ctx.beginPath();
    ctx.arc(x, y - 55, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawItem(item, index) {
    if (item.collected) {
      return;
    }
    const x = item.x;
    const base = floorY(item.floor) - 6;
    const bob = Math.sin(state.game.time * 2.2 + index) * 2;
    const y = base + bob;
    ctx.save();
    ctx.shadowColor = 'rgba(255, 226, 156, 0.8)';
    ctx.shadowBlur = 10;
    ctx.translate(x, y);
    if (item.type === 'radio') {
      ctx.fillStyle = '#6eb7d8';
      roundRect(-11, -12, 22, 16, 3);
      ctx.fill();
      ctx.fillStyle = '#d7f4ff';
      ctx.beginPath();
      ctx.arc(-4, -4, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.fillRect(3, -9, 3, 7);
      ctx.strokeStyle = '#d7f4ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(4, -12);
      ctx.lineTo(9, -18);
      ctx.stroke();
    } else if (item.type === 'clock') {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(0, -5, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a5a1b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(0, -11);
      ctx.moveTo(0, -5);
      ctx.lineTo(5, -3);
      ctx.stroke();
    } else if (item.type === 'lamp') {
      ctx.fillStyle = '#8ce99a';
      ctx.beginPath();
      ctx.moveTo(-9, -12);
      ctx.lineTo(9, -12);
      ctx.lineTo(5, -20);
      ctx.lineTo(-5, -20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d7f4ff';
      ctx.fillRect(-1, -12, 2, 9);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-6, -4, 12, 3);
    } else if (item.type === 'painting') {
      ctx.fillStyle = '#ff9fb2';
      ctx.fillRect(-11, -17, 22, 16);
      ctx.fillStyle = '#7ed7ff';
      ctx.fillRect(-7, -14, 14, 10);
      ctx.fillStyle = '#8bff9a';
      ctx.beginPath();
      ctx.arc(-1, -8, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.type === 'teapot') {
      ctx.fillStyle = '#6ee7d5';
      ctx.beginPath();
      ctx.ellipse(0, -7, 9, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(7, -9);
      ctx.lineTo(14, -13);
      ctx.lineTo(12, -7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6ee7d5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-9, -8, 5, Math.PI * 0.4, Math.PI * 1.6);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#d573ff';
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(9, -9);
      ctx.lineTo(0, 0);
      ctx.lineTo(-9, -9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(4, -9);
      ctx.lineTo(0, -5);
      ctx.lineTo(-4, -9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCat(cat) {
    const x = cat.x;
    const y = cat.y;
    const boss = cat.type === 'boss';
    const size = boss ? 1.22 : 1;
    const floor = floorY(cat.floor);
    ctx.save();
    if (cat.state !== 'ground') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.ellipse(x, floor - 2, 16, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.translate(x, y);
    ctx.scale(cat.dir * size, size);
    const body = boss ? '#b75cff' : '#df9b57';
    const dark = boss ? '#6e2a9b' : '#9f5e2e';
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, -10, 14, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(12, -20, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, -26);
    ctx.lineTo(8, -34);
    ctx.lineTo(13, -27);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, -27);
    ctx.lineTo(19, -33);
    ctx.lineTo(20, -24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-13, -10);
    ctx.quadraticCurveTo(-24, -18, -19, -27);
    ctx.stroke();
    ctx.fillStyle = '#2a1018';
    ctx.beginPath();
    ctx.arc(10, -21, 1.7, 0, Math.PI * 2);
    ctx.arc(16, -21, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb6c1';
    ctx.beginPath();
    ctx.arc(13, -17, 1.6, 0, Math.PI * 2);
    ctx.fill();
    if (boss) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(5, -32);
      ctx.lineTo(8, -39);
      ctx.lineTo(11, -33);
      ctx.lineTo(14, -39);
      ctx.lineTo(18, -31);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMappy() {
    const player = state.game.player;
    const blink = player.invulnerable > 0 && Math.floor(performance.now() / 110) % 2 === 0;
    const airborne = player.state !== 'ground';
    ctx.save();
    if (airborne) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      const target = player.targetFloor === null ? player.floor : player.targetFloor;
      ctx.beginPath();
      ctx.ellipse(player.x, floorY(target) - 2, 16, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = blink ? 0.4 : 1;
    ctx.translate(player.x, player.y);
    ctx.scale(player.dir, 1);
    if (airborne) {
      const squash = player.state === 'bounce' ? 0.94 : 1.04;
      ctx.scale(1 / squash, squash);
    }
    // Tail.
    ctx.strokeStyle = '#ffb38a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.quadraticCurveTo(-24, -12, -22, -22);
    ctx.stroke();
    // Body.
    ctx.fillStyle = '#4a7bd8';
    roundRect(-10, -22, 20, 20, 7);
    ctx.fill();
    ctx.fillStyle = '#f7f1e3';
    ctx.beginPath();
    ctx.arc(0, -31, 12, 0, Math.PI * 2);
    ctx.fill();
    // Ears.
    ctx.fillStyle = '#f7f1e3';
    ctx.beginPath();
    ctx.arc(-9, -40, 6, 0, Math.PI * 2);
    ctx.arc(9, -40, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb6c1';
    ctx.beginPath();
    ctx.arc(-9, -40, 3, 0, Math.PI * 2);
    ctx.arc(9, -40, 3, 0, Math.PI * 2);
    ctx.fill();
    // Police hat.
    ctx.fillStyle = '#2f4c91';
    ctx.beginPath();
    ctx.arc(0, -37, 12, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-4, -37, 8, 3);
    // Face.
    ctx.fillStyle = '#2a1018';
    ctx.beginPath();
    ctx.arc(-4, -31, 1.6, 0, Math.PI * 2);
    ctx.arc(4, -31, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff8fa3';
    ctx.beginPath();
    ctx.arc(0, -27, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Feet.
    ctx.fillStyle = '#2f4c91';
    ctx.fillRect(-8, -3, 6, 4);
    ctx.fillRect(2, -3, 6, 4);
    ctx.restore();
  }

  function drawHeader() {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#2b111b');
    header.addColorStop(1, '#170a10');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(255, 213, 137, 0.18)';
    ctx.fillRect(0, HEADER_H - 3, W, 3);
    ctx.fillStyle = '#ffe6a0';
    ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(t('mappy.logo'), 26, 30);
    ctx.fillStyle = 'rgba(255, 235, 190, 0.55)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('mappy.logoSub'), 27, 50);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffe6a0';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    const collected = state.game.items.filter((item) => item.collected).length;
    const total = state.game.items.length;
    ctx.fillText(format(t('mappy.roundShort'), { round: state.game.round }), W - 28, 25);
    ctx.fillStyle = 'rgba(255, 235, 190, 0.64)';
    ctx.fillText(format(t('mappy.itemsShort'), { collected, total }), W - 28, 45);
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const alpha = Math.max(0, ring.life / ring.maxLife);
      ctx.save();
      ctx.strokeStyle = ring.color.replace('ALPHA', String(alpha * 0.7));
      ctx.lineWidth = 2 + (1 - alpha) * 2;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius * (1.1 - alpha * 0.5), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
    state.particles.forEach((particle) => {
      const alpha = Math.max(0, particle.life / particle.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    state.popups.forEach((popup) => {
      const alpha = Math.max(0, popup.life / popup.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = popup.color || '#ffe6a0';
      ctx.font = '900 17px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawBanner() {
    if (!state.banner) {
      return;
    }
    const now = performance.now();
    if (now >= state.banner.until) {
      state.banner = null;
      return;
    }
    const remaining = state.banner.until - now;
    ctx.save();
    ctx.globalAlpha = Math.min(1, remaining / 240);
    const width = 350;
    const height = 84;
    const x = (W - width) / 2;
    const y = 268;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(17, 7, 13, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 213, 137, 0.62)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffe6a0';
    ctx.font = '900 27px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 31);
    ctx.fillStyle = 'rgba(255, 235, 190, 0.72)';
    ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 60);
    ctx.restore();
  }

  function drawFlash() {
    if (performance.now() >= state.flashUntil) {
      return;
    }
    const remaining = state.flashUntil - performance.now();
    ctx.save();
    ctx.globalAlpha = Math.min(0.7, remaining / 280);
    ctx.fillStyle = state.flashColor;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    ctx.restore();
  }

  function draw() {
    const now = performance.now();
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 260) * 5;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawBackground();
    drawFloors();
    state.game.items.forEach(drawItem);
    state.game.doors.forEach(drawDoor);
    Core.TRAMPOLINES.forEach(drawTrampoline);
    state.game.cats.forEach(drawCat);
    drawMappy();
    drawEffects();
    ctx.restore();
    drawHeader();
    drawBanner();
    drawFlash();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 210, W / 2, H / 2, 470);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('mappy.readyStatus');
    }
    if (game.phase === 'won') {
      return t('mappy.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('mappy.lostStatus');
    }
    return format(t('mappy.playingStatus'), {
      round: game.round,
      items: game.items.filter((item) => !item.collected).length,
      cats: game.cats.length
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.lives <= 1 ? 'danger' : game.phase;
    statusDot.className = `mappy-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    const collected = game.items.filter((item) => item.collected).length;
    const total = game.items.length;
    scoreEl.textContent = String(game.score);
    roundEl.textContent = format(t('mappy.roundValue'), { round: game.round, max: game.maxRound });
    livesEl.textContent = String(game.lives);
    itemsEl.textContent = format(t('mappy.itemsValue'), { collected, total });
    bestEl.textContent = state.best === null
      ? t('mappy.bestNone')
      : format(t('mappy.bestLine'), { best: state.best });
  }

  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
    actionButtons.forEach((button) => {
      button.disabled = !playing;
    });
    doorButton.disabled = !playing;
  }

  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) {
      return;
    }
    state.logLang = lang;
    state.logLength = length;
    logEl.innerHTML = '';
    if (!length) {
      const line = document.createElement('p');
      line.className = 'mappy-line is-system';
      line.textContent = t('mappy.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `mappy-line is-${entry.kind || 'narration'}`;
      line.textContent = formatEntry(entry);
      logEl.appendChild(line);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }

  function renderJourney() {
    const game = state.game;
    if (game.phase === 'playing') {
      journey.classList.add('is-hidden');
      state.lastPhase = 'playing';
      return;
    }
    journey.classList.remove('is-hidden');
    if (game.phase === 'ready') {
      journeyTitle.textContent = t('mappy.readyTitle');
      journeyText.textContent = t('mappy.readyText');
      journeyNext.textContent = t('mappy.enterMansion');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('mappy.wonTitle');
      journeyText.textContent = format(t('mappy.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('mappy.playAgain');
    } else {
      journeyTitle.textContent = t('mappy.lostTitle');
      journeyText.textContent = format(t('mappy.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('mappy.playAgain');
    }
    if (state.lastPhase !== null && state.lastPhase !== game.phase) {
      journeyNext.focus({ preventScroll: true });
    }
    state.lastPhase = game.phase;
  }

  function renderAll() {
    renderStatus();
    renderStats();
    renderActions();
    renderLog();
    renderJourney();
    draw();
  }

  function spawnBurst(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = (speed || 60) * (0.35 + Math.random());
      const life = 0.3 + Math.random() * 0.35;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - 15,
        life,
        maxLife: 0.7,
        color,
        size: 1.5 + Math.random() * 3
      });
    }
  }

  function spawnPopup(x, y, text, color) {
    state.popups.push({
      x,
      y,
      text,
      color: color || '#ffe6a0',
      life: 0.95,
      maxLife: 0.95
    });
  }

  function spawnRing(x, y, color, maxLife) {
    state.rings.push({
      x,
      y,
      color,
      life: maxLife || 0.4,
      maxLife: maxLife || 0.4,
      radius: 16
    });
  }

  function updateEffects(dt) {
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 90 * dt;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.popups.forEach((popup) => {
      popup.y -= 22 * dt;
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
    state.rings.forEach((ring) => {
      ring.radius += 80 * dt;
      ring.life -= dt;
    });
    state.rings = state.rings.filter((ring) => ring.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'item') {
        spawnBurst(event.x, event.y - 10, '#ffe6a0', 10, 80);
        spawnRing(event.x, event.y - 10, 'rgba(255, 230, 160, ALPHA)', 0.4);
        spawnPopup(event.x, event.y - 26, `+${event.points}`, '#ffe6a0');
      } else if (event.type === 'squash') {
        spawnBurst(event.x, event.y - 16, event.boss ? '#d573ff' : '#ffcf4d', 14, 110);
        spawnPopup(event.x, event.y - 30, `+${event.points}`, event.boss ? '#d573ff' : '#ffcf4d');
        state.shakeUntil = now + 220;
      } else if (event.type === 'door') {
        spawnRing(event.x, event.y - 30, event.open ? 'rgba(139, 255, 154, ALPHA)' : 'rgba(255, 118, 102, ALPHA)', 0.35);
      } else if (event.type === 'bounce') {
        spawnBurst(event.x, event.y, '#ffe6a0', 8, 70);
      } else if (event.type === 'drop') {
        spawnBurst(event.x, event.y, '#d7a56d', 8, 70);
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y - 20, '#ff7666', 18, 140);
        spawnRing(event.x, event.y - 20, 'rgba(255, 118, 102, ALPHA)', 0.6);
        state.flashUntil = now + 240;
        state.flashColor = 'rgba(255, 118, 102, 0.28)';
        state.shakeUntil = now + 320;
      } else if (event.type === 'roundClear') {
        state.banner = {
          title: format(t('mappy.roundClearBanner'), { round: event.round }),
          sub: format(t('mappy.roundClearSub'), { bonus: event.bonus }),
          until: now + 1500
        };
        state.shakeUntil = now + 200;
      } else if (event.type === 'roundStart') {
        if (!state.banner || now >= state.banner.until) {
          state.banner = {
            title: format(t('mappy.roundBanner'), { round: event.round }),
            sub: t('mappy.roundStartSub'),
            until: now + 1200
          };
        }
        updateKeyboardMove();
      } else if (event.type === 'matchEnd') {
        syncBest();
        renderAll();
        window.setTimeout(() => {
          if (state.game.phase === 'won' || state.game.phase === 'lost') {
            scrollJourneyIntoView();
          }
        }, 30);
      }
    });
  }

  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1);
    state.lastTime = now;
    if (state.game.phase === 'playing') {
      state.accumulator += delta;
      let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12) {
        const events = Core.update(state.game, FIXED_STEP);
        if (events.length) {
          handleEvents(events);
        }
        state.accumulator -= FIXED_STEP;
        steps += 1;
      }
      if (steps >= 12) {
        state.accumulator = 0;
      }
    }
    state.hudTimer += delta;
    if (state.hudTimer >= 0.08) {
      state.hudTimer = 0;
      renderStatus();
      renderStats();
      renderActions();
      renderLog();
      renderJourney();
    }
    updateEffects(delta);
    draw();
    window.requestAnimationFrame(frame);
  }

  function scrollBoardIntoView() {
    const header = document.querySelector('.site-header');
    const offset = (header ? header.offsetHeight : 0) + 8;
    const top = canvas.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({
      top: Math.max(0, top),
      behavior: 'smooth'
    });
  }

  function scrollJourneyIntoView() {
    const header = document.querySelector('.site-header');
    const offset = (header ? header.offsetHeight : 0) + 8;
    const top = journey.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({
      top: Math.max(0, top),
      behavior: 'smooth'
    });
  }

  function startGame() {
    state.game = Core.create();
    Core.start(state.game);
    state.lastPhase = 'playing';
    state.accumulator = 0;
    state.hudTimer = 0;
    state.lastTime = performance.now();
    state.particles = [];
    state.popups = [];
    state.rings = [];
    state.banner = null;
    state.flashUntil = 0;
    state.shakeUntil = 0;
    state.logLang = null;
    state.logLength = -1;
    state.keys.clear();
    state.banner = {
      title: format(t('mappy.roundBanner'), { round: 1 }),
      sub: t('mappy.roundStartSub'),
      until: performance.now() + 1200
    };
    renderAll();
    canvas.focus({ preventScroll: true });
    scrollBoardIntoView();
  }

  function bounceAction() {
    const result = Core.bounce(state.game);
    if (result.ok) {
      handleEvents([result.event]);
      renderStatus();
      renderStats();
      renderLog();
      draw();
    } else {
      renderLog();
    }
    canvas.focus({ preventScroll: true });
  }

  function dropAction() {
    const result = Core.drop(state.game);
    if (result.ok) {
      handleEvents([result.event]);
      renderStats();
      renderLog();
      draw();
    } else {
      renderLog();
    }
    canvas.focus({ preventScroll: true });
  }

  function doorAction() {
    const result = Core.toggleDoor(state.game);
    if (result.ok) {
      handleEvents(result.events);
      renderStatus();
      renderStats();
      renderLog();
      draw();
    } else {
      renderLog();
    }
    canvas.focus({ preventScroll: true });
  }

  function updateKeyboardMove() {
    let dx = 0;
    if (state.keys.has('arrowleft') || state.keys.has('a')) {
      dx -= 1;
    }
    if (state.keys.has('arrowright') || state.keys.has('d')) {
      dx += 1;
    }
    Core.setMove(state.game, dx);
  }

  moveButtons.forEach((button) => {
    const dx = Number(button.dataset.mappyMove);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      Core.setMove(state.game, dx);
      button.classList.add('is-active');
      if (button.setPointerCapture) {
        button.setPointerCapture(event.pointerId);
      }
      canvas.focus({ preventScroll: true });
    });
    const release = () => {
      button.classList.remove('is-active');
      Core.setMove(state.game, 0);
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => {
      button.addEventListener(name, release);
    });
  });

  actionButtons.forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      if (button.dataset.mappyAction === 'bounce') {
        bounceAction();
      } else {
        dropAction();
      }
    });
  });

  doorButton.addEventListener('click', (event) => {
    event.preventDefault();
    doorAction();
  });

  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    if (event.key === 'r' || event.key === 'R') {
      event.preventDefault();
      startGame();
      return;
    }
    if (state.game.phase !== 'playing') {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'arrowup' || key === 'w') {
      event.preventDefault();
      if (!event.repeat) {
        bounceAction();
      }
      return;
    }
    if (key === 'arrowdown' || key === 's') {
      event.preventDefault();
      if (!event.repeat) {
        dropAction();
      }
      return;
    }
    if (key === 'e') {
      event.preventDefault();
      if (!event.repeat) {
        doorAction();
      }
      return;
    }
    if (!['arrowleft', 'arrowright', 'a', 'd'].includes(key)) {
      return;
    }
    event.preventDefault();
    state.keys.add(key);
    updateKeyboardMove();
  });

  document.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (!state.keys.has(key)) {
      return;
    }
    state.keys.delete(key);
    updateKeyboardMove();
  });

  window.addEventListener('blur', () => {
    state.keys.clear();
    Core.setMove(state.game, 0);
    moveButtons.forEach((button) => button.classList.remove('is-active'));
  });

  document.addEventListener('languagechange', () => {
    renderAll();
    if (state.game.phase === 'playing') {
      canvas.focus({ preventScroll: true });
    }
  });

  window.addEventListener('resize', setupCanvas);

  setupCanvas();
  renderAll();
  window.requestAnimationFrame(frame);

  window.MappyGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
