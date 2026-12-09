(function () {
  const Core = window.RampageCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('rampage-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('rampage-journey');
  const journeyTitle = document.getElementById('rampage-journey-title');
  const journeyText = document.getElementById('rampage-journey-text');
  const journeyNext = document.getElementById('rampage-journey-next');
  const logEl = document.getElementById('rampage-log');
  const statusDot = document.getElementById('rampage-status-dot');
  const statusText = document.getElementById('rampage-status-text');
  const scoreEl = document.getElementById('rampage-score');
  const cityEl = document.getElementById('rampage-city');
  const healthEl = document.getElementById('rampage-health');
  const towersEl = document.getElementById('rampage-towers');
  const bestEl = document.getElementById('rampage-best');
  const newButton = document.getElementById('rampage-new');
  const punchButton = document.getElementById('rampage-punch');
  const moveButtons = Array.from(document.querySelectorAll('[data-rampage-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 80;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-rampage-best';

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
    keys: []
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
      if (typeof value === 'string' && value.startsWith('rampage.')) {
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

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, H);
    sky.addColorStop(0, '#2a1729');
    sky.addColorStop(0.45, '#713747');
    sky.addColorStop(0.8, '#c45d4c');
    sky.addColorStop(1, '#e79a5b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);

    const sun = ctx.createRadialGradient(600, 420, 10, 600, 420, 130);
    sun.addColorStop(0, 'rgba(255, 213, 137, 0.55)');
    sun.addColorStop(1, 'rgba(255, 213, 137, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(440, 280, 300, 300);
    ctx.fillStyle = 'rgba(255, 224, 168, 0.5)';
    ctx.beginPath();
    ctx.arc(600, 420, 42, 0, Math.PI * 2);
    ctx.fill();

    // Distant skyline.
    ctx.fillStyle = 'rgba(29, 17, 31, 0.7)';
    const skyline = [
      [0, 440, 48, 120], [58, 470, 36, 90], [104, 420, 70, 140], [184, 455, 44, 105],
      [238, 430, 58, 130], [306, 465, 54, 95], [370, 410, 72, 150], [452, 450, 46, 110],
      [508, 425, 58, 135], [576, 460, 46, 100], [632, 435, 52, 125], [692, 465, 28, 95]
    ];
    skyline.forEach(([x, y, w, h]) => {
      ctx.fillRect(x, y, w, h);
    });
    ctx.fillStyle = 'rgba(255, 226, 156, 0.28)';
    for (let index = 0; index < 36; index += 1) {
      const x = 18 + (index * 47) % 690;
      const y = 440 + (index * 19) % 85;
      ctx.fillRect(x, y, 2, 2);
    }

    // Ground / street.
    const ground = ctx.createLinearGradient(0, 540, 0, H);
    ground.addColorStop(0, '#4a3640');
    ground.addColorStop(0.4, '#2a1b25');
    ground.addColorStop(1, '#160e15');
    ctx.fillStyle = ground;
    ctx.fillRect(0, 540, W, H - 540);
    ctx.strokeStyle = 'rgba(255, 213, 137, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 12; x < W; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, 568);
      ctx.lineTo(x + 20, 568);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(0, 590, W, 50);
  }

  function drawBuilding(building) {
    const x = building.x;
    const width = building.width;
    const top = Core.floorY(Core.FLOORS) - Core.FLOOR_H;
    const base = Core.GROUND_Y;
    ctx.save();
    if (building.rubble) {
      ctx.fillStyle = '#2a1720';
      ctx.fillRect(x, base - 42, width, 42);
      ctx.fillStyle = '#5c3540';
      for (let index = 0; index < 28; index += 1) {
        const bx = x + 8 + (index * 37) % (width - 16);
        const by = base - 8 - (index * 17) % 34;
        const size = 4 + (index % 4) * 3;
        ctx.fillRect(bx, by, size, size * 0.65);
      }
      ctx.strokeStyle = 'rgba(255, 213, 137, 0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 10, base - 20);
      ctx.lineTo(x + width * 0.4, base - 38);
      ctx.lineTo(x + width * 0.7, base - 14);
      ctx.stroke();
      ctx.restore();
      return;
    }
    const facade = ctx.createLinearGradient(x, top, x, base);
    facade.addColorStop(0, '#6b3a49');
    facade.addColorStop(0.55, '#4b2634');
    facade.addColorStop(1, '#321824');
    ctx.fillStyle = facade;
    ctx.fillRect(x, top, width, base - top);
    ctx.strokeStyle = 'rgba(255, 226, 178, 0.2)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, top, width - 2, base - top);
    ctx.fillStyle = 'rgba(255, 213, 137, 0.12)';
    ctx.fillRect(x + 8, top + 8, width - 16, 2);
    for (let index = 0; index < 3; index += 1) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
      ctx.fillRect(x + 10, top + 18 + index * 9, width - 20, 2);
    }

    building.cells.forEach((cell) => {
      const cellX = x + cell.col * Core.COL_W;
      const cellBottom = Core.floorY(cell.floor);
      const cellTop = cellBottom - Core.FLOOR_H;
      if (cell.destroyed) {
        ctx.fillStyle = 'rgba(13, 6, 12, 0.75)';
        ctx.fillRect(cellX + 4, cellTop + 4, Core.COL_W - 8, Core.FLOOR_H - 8);
        ctx.strokeStyle = 'rgba(255, 176, 120, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cellX + 8, cellTop + 18);
        ctx.lineTo(cellX + 20, cellTop + 30);
        ctx.lineTo(cellX + 12, cellTop + 48);
        ctx.stroke();
        return;
      }
      const lit = (cell.floor + cell.col + building.index) % 3 !== 0;
      ctx.fillStyle = '#160f18';
      ctx.fillRect(cellX + 5, cellTop + 8, Core.COL_W - 10, Core.FLOOR_H - 18);
      ctx.fillStyle = lit ? '#f2c66c' : '#37485b';
      ctx.fillRect(cellX + 8, cellTop + 11, Core.COL_W - 16, Core.FLOOR_H - 24);
      ctx.fillStyle = 'rgba(40, 18, 28, 0.45)';
      ctx.fillRect(cellX + Core.COL_W / 2 - 1, cellTop + 11, 2, Core.FLOOR_H - 24);
      ctx.fillStyle = 'rgba(255, 245, 200, 0.2)';
      ctx.fillRect(cellX + 10, cellTop + 14, 6, 3);
      ctx.fillStyle = '#7a4a55';
      ctx.fillRect(cellX + 3, cellTop + Core.FLOOR_H - 9, Core.COL_W - 6, 5);
      if (cell.civilian) {
        const px = cellX + Core.COL_W / 2;
        const py = cellTop + Core.FLOOR_H - 26;
        ctx.save();
        ctx.shadowColor = 'rgba(255, 226, 156, 0.9)';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#ffe6a0';
        ctx.beginPath();
        ctx.arc(px, py - 7, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe6a0';
        ctx.fillRect(px - 3, py - 2, 6, 11);
        ctx.fillStyle = '#ff9f43';
        ctx.fillRect(px - 4, py + 4, 8, 2);
        ctx.restore();
      }
    });

    // Roof details.
    ctx.fillStyle = '#7c4854';
    ctx.fillRect(x - 4, top - 8, width + 8, 10);
    ctx.fillStyle = 'rgba(255, 213, 137, 0.25)';
    ctx.fillRect(x - 2, top - 8, width + 4, 2);
    // Building HP bar.
    const barW = width - 34;
    const barX = x + 17;
    const barY = top - 16;
    ctx.fillStyle = 'rgba(7, 4, 10, 0.8)';
    ctx.fillRect(barX, barY, barW, 6);
    const ratio = building.hp / building.maxHp;
    ctx.fillStyle = ratio > 0.5 ? '#c7f36b' : ratio > 0.25 ? '#ffcf4d' : '#ff7666';
    ctx.fillRect(barX + 1, barY + 1, Math.max(0, (barW - 2) * ratio), 4);
    ctx.strokeStyle = 'rgba(255, 226, 178, 0.3)';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barW, 6);
    ctx.restore();
  }

  function drawHeli(heli) {
    const x = heli.x;
    const y = heli.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#36514b';
    roundRect(-22, -8, 40, 16, 6);
    ctx.fill();
    ctx.fillStyle = '#5b8177';
    ctx.beginPath();
    ctx.ellipse(-2, -8, 14, 8, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#202f2c';
    ctx.fillRect(18, -4, 22, 4);
    ctx.fillRect(36, -10, 4, 14);
    ctx.strokeStyle = '#c9f7ff';
    ctx.lineWidth = 2;
    const rotor = Math.sin(state.game.time * 18) * 18;
    ctx.beginPath();
    ctx.moveTo(-4 - rotor, -24);
    ctx.lineTo(-4 + rotor, -24);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 118, 102, 0.9)';
    ctx.beginPath();
    ctx.arc(-20, 1, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTank(tank) {
    if (!tank.alive) {
      return;
    }
    const x = tank.x;
    const y = Core.GROUND_Y;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y - 1, 24, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4f6b52';
    roundRect(x - 20, y - 18, 40, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#8b9f74';
    ctx.fillRect(x - 12, y - 27, 24, 11);
    ctx.fillStyle = '#2b392e';
    ctx.fillRect(x + 8, y - 24, 22, 4);
    ctx.fillStyle = '#1b241d';
    ctx.fillRect(x - 18, y - 6, 8, 6);
    ctx.fillRect(x + 10, y - 6, 8, 6);
    ctx.restore();
  }

  function drawPlayer() {
    const player = state.game.player;
    const x = player.x;
    const feet = player.y;
    const blink = player.hurtTimer > 0 && Math.floor(performance.now() / 90) % 2 === 0;
    const dir = player.dir || 1;
    ctx.save();
    ctx.globalAlpha = blink ? 0.45 : 1;
    if (player.mode === 'ground') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x, feet + 3, 36, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.translate(x, feet);
    ctx.scale(dir, 1);
    // Legs.
    ctx.fillStyle = '#4b2a25';
    ctx.fillRect(-24, -24, 18, 24);
    ctx.fillRect(6, -24, 18, 24);
    ctx.fillStyle = '#2a1720';
    ctx.fillRect(-26, -6, 22, 7);
    ctx.fillRect(4, -6, 22, 7);
    // Body.
    ctx.fillStyle = '#7a4a38';
    ctx.beginPath();
    ctx.ellipse(0, -46, 30, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a96d4c';
    ctx.beginPath();
    ctx.ellipse(3, -40, 18, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head.
    ctx.fillStyle = '#6b3c2e';
    ctx.beginPath();
    ctx.arc(0, -78, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a96d4c';
    ctx.beginPath();
    ctx.arc(5, -74, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#201016';
    ctx.beginPath();
    ctx.arc(-4, -82, 2.5, 0, Math.PI * 2);
    ctx.arc(8, -82, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1720';
    ctx.fillRect(-8, -70, 22, 5);
    // Arms.
    const punching = player.punchTimer > 0;
    ctx.fillStyle = '#6b3c2e';
    ctx.beginPath();
    ctx.ellipse(-28, -55, 12, 27, 0.35, 0, Math.PI * 2);
    ctx.fill();
    if (punching) {
      ctx.fillStyle = '#8b523a';
      ctx.beginPath();
      ctx.ellipse(38, -52, 20, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a96d4c';
      ctx.beginPath();
      ctx.arc(52, -52, 11, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#6b3c2e';
      ctx.beginPath();
      ctx.ellipse(28, -55, 12, 27, -0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBombs() {
    state.game.bombs.forEach((bomb) => {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 118, 102, 0.16)';
      ctx.beginPath();
      ctx.ellipse(bomb.x, bomb.y - 10, 4, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a2630';
      ctx.beginPath();
      ctx.arc(bomb.x, bomb.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffcf4d';
      ctx.beginPath();
      ctx.arc(bomb.x, bomb.y - 2, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawShells() {
    state.game.shells.forEach((shell) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 207, 77, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(shell.x - Math.sign(shell.vx) * 14, shell.y);
      ctx.lineTo(shell.x, shell.y);
      ctx.stroke();
      ctx.fillStyle = '#ffcf4d';
      ctx.beginPath();
      ctx.arc(shell.x, shell.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawHeader() {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#1d111c');
    header.addColorStop(1, '#2b1727');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(255, 213, 137, 0.22)';
    ctx.fillRect(0, HEADER_H - 3, W, 3);
    ctx.fillStyle = '#ffe6a0';
    ctx.font = '900 25px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(t('rampage.logo'), 28, 30);
    ctx.fillStyle = 'rgba(255, 235, 190, 0.55)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('rampage.logoSub'), 29, 51);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffe6a0';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('rampage.cityShort'), { city: state.game.city }), W - 28, 23);
    const ratio = state.game.health / state.game.maxHealth;
    const barX = W - 190;
    const barY = 35;
    const barW = 162;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255, 235, 190, 0.65)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('rampage.healthShort'), { health: state.game.health }), barX, 56);
    ctx.fillStyle = 'rgba(7, 4, 10, 0.75)';
    ctx.fillRect(barX, barY, barW, 9);
    ctx.fillStyle = ratio > 0.5 ? '#8bff9a' : ratio > 0.25 ? '#ffcf4d' : '#ff7666';
    ctx.fillRect(barX + 1, barY + 1, (barW - 2) * ratio, 7);
    ctx.strokeStyle = 'rgba(255, 235, 190, 0.3)';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barW, 9);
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
    const width = 360;
    const height = 84;
    const x = (W - width) / 2;
    const y = 268;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(12, 5, 10, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 213, 137, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffe6a0';
    ctx.font = '900 27px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 31);
    ctx.fillStyle = 'rgba(255, 235, 190, 0.75)';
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
    state.game.buildings.forEach(drawBuilding);
    state.game.helis.forEach(drawHeli);
    state.game.tanks.forEach(drawTank);
    drawBombs();
    drawShells();
    drawPlayer();
    drawEffects();
    ctx.restore();
    drawHeader();
    drawBanner();
    drawFlash();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 230, W / 2, H / 2, 480);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.38)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('rampage.readyStatus');
    }
    if (game.phase === 'won') {
      return t('rampage.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('rampage.lostStatus');
    }
    return format(t('rampage.playingStatus'), {
      city: game.city,
      buildings: game.buildings.filter((building) => !building.rubble).length,
      health: game.health
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.health <= 30 ? 'danger' : game.phase;
    statusDot.className = `rampage-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    cityEl.textContent = format(t('rampage.cityValue'), { city: game.city, max: game.maxCity });
    healthEl.textContent = String(game.health);
    towersEl.textContent = String(game.buildings.filter((building) => !building.rubble).length);
    bestEl.textContent = state.best === null
      ? t('rampage.bestNone')
      : format(t('rampage.bestLine'), { best: state.best });
  }

  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
    punchButton.disabled = !playing;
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
      line.className = 'rampage-line is-system';
      line.textContent = t('rampage.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `rampage-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('rampage.readyTitle');
      journeyText.textContent = t('rampage.readyText');
      journeyNext.textContent = t('rampage.startRampage');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('rampage.wonTitle');
      journeyText.textContent = format(t('rampage.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('rampage.playAgain');
    } else {
      journeyTitle.textContent = t('rampage.lostTitle');
      journeyText.textContent = format(t('rampage.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('rampage.playAgain');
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
        vy: Math.sin(angle) * velocity - 20,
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
      particle.vy += 100 * dt;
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
      if (event.type === 'punch') {
        const x = event.x;
        const y = event.y - 45;
        spawnBurst(x, y, '#ffcf4d', 8, 80);
        spawnPopup(x, y - 18, `+${event.points}`, '#ffe6a0');
        if (event.civilian) {
          spawnRing(x, y, 'rgba(139, 255, 154, ALPHA)', 0.45);
          if (event.heal > 0) {
            spawnPopup(x, y - 38, format(t('rampage.healPopup'), { heal: event.heal }), '#8bff9a');
          }
        }
        state.shakeUntil = now + 100;
      } else if (event.type === 'punchGround') {
        spawnBurst(event.x, event.y, '#ffcf4d', 5, 55);
        state.shakeUntil = now + 80;
      } else if (event.type === 'collapse') {
        for (let index = 0; index < 5; index += 1) {
          spawnBurst(event.x - 50 + index * 25, 300 + index * 40, '#b56b42', 14, 130);
        }
        spawnPopup(event.x, 300, `+${event.points}`, '#ffe6a0');
        state.shakeUntil = now + 450;
        state.flashUntil = now + 160;
        state.flashColor = 'rgba(255, 213, 137, 0.25)';
      } else if (event.type === 'tank' || event.type === 'heli') {
        spawnBurst(event.x, event.y, '#ffb86b', 16, 120);
        spawnRing(event.x, event.y, 'rgba(255, 207, 77, ALPHA)', 0.5);
        spawnPopup(event.x, event.y - 20, `+${event.points}`, '#ffcf4d');
        state.shakeUntil = now + 180;
      } else if (event.type === 'hurt') {
        spawnBurst(event.x, event.y, '#ff7666', 18, 140);
        spawnRing(event.x, event.y, 'rgba(255, 118, 102, ALPHA)', 0.6);
        state.flashUntil = now + 240;
        state.flashColor = 'rgba(255, 118, 102, 0.28)';
        state.shakeUntil = now + 320;
      } else if (event.type === 'cityClear') {
        state.banner = {
          title: format(t('rampage.cityClearBanner'), { city: event.city }),
          sub: format(t('rampage.cityClearSub'), { bonus: event.bonus }),
          until: now + 1500
        };
        state.shakeUntil = now + 260;
      } else if (event.type === 'cityStart') {
        if (!state.banner || now >= state.banner.until) {
          state.banner = {
            title: format(t('rampage.cityBanner'), { city: event.city }),
            sub: t('rampage.cityStartSub'),
            until: now + 1200
          };
        }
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
    state.keys = [];
    state.banner = {
      title: format(t('rampage.cityBanner'), { city: 1 }),
      sub: t('rampage.cityStartSub'),
      until: performance.now() + 1200
    };
    renderAll();
    canvas.focus({ preventScroll: true });
    scrollBoardIntoView();
  }

  function updateKeyboardMove() {
    const last = state.keys[state.keys.length - 1];
    if (!last) {
      Core.clearDirection(state.game);
      return;
    }
    Core.setDirection(state.game, last.dx, last.dy);
  }

  moveButtons.forEach((button) => {
    const [dx, dy] = button.dataset.rampageMove.split(',').map(Number);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      Core.setDirection(state.game, dx, dy);
      button.classList.add('is-active');
      if (button.setPointerCapture) {
        button.setPointerCapture(event.pointerId);
      }
      canvas.focus({ preventScroll: true });
    });
    const release = () => {
      button.classList.remove('is-active');
      Core.clearDirection(state.game);
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => {
      button.addEventListener(name, release);
    });
  });

  punchButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    Core.setPunching(state.game, true);
    punchButton.classList.add('is-active');
    if (punchButton.setPointerCapture) {
      punchButton.setPointerCapture(event.pointerId);
    }
    canvas.focus({ preventScroll: true });
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => {
    punchButton.addEventListener(name, () => {
      punchButton.classList.remove('is-active');
      Core.setPunching(state.game, false);
    });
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
    if (key === ' ' || key === 'enter') {
      if (target && target.closest && target.closest('button, a')) {
        return;
      }
      event.preventDefault();
      Core.setPunching(state.game, true);
      return;
    }
    let dx = 0;
    let dy = 0;
    if (key === 'arrowup' || key === 'w') {
      dy = -1;
    } else if (key === 'arrowdown' || key === 's') {
      dy = 1;
    } else if (key === 'arrowleft' || key === 'a') {
      dx = -1;
    } else if (key === 'arrowright' || key === 'd') {
      dx = 1;
    } else {
      return;
    }
    event.preventDefault();
    if (!state.keys.some((entry) => entry.key === key)) {
      state.keys.push({ key, dx, dy });
    }
    updateKeyboardMove();
  });

  document.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      Core.setPunching(state.game, false);
      return;
    }
    const index = state.keys.findIndex((entry) => entry.key === key);
    if (index === -1) {
      return;
    }
    state.keys.splice(index, 1);
    updateKeyboardMove();
  });

  window.addEventListener('blur', () => {
    state.keys = [];
    Core.clearDirection(state.game);
    Core.setPunching(state.game, false);
    punchButton.classList.remove('is-active');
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

  window.RampageGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
