(function () {
  const Core = window.RallyXCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('rally-x-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('rally-x-journey');
  const journeyTitle = document.getElementById('rally-x-journey-title');
  const journeyText = document.getElementById('rally-x-journey-text');
  const journeyNext = document.getElementById('rally-x-journey-next');
  const logEl = document.getElementById('rally-x-log');
  const statusDot = document.getElementById('rally-x-status-dot');
  const statusText = document.getElementById('rally-x-status-text');
  const scoreEl = document.getElementById('rally-x-score');
  const sectorEl = document.getElementById('rally-x-sector');
  const livesEl = document.getElementById('rally-x-lives');
  const flagsEl = document.getElementById('rally-x-flags');
  const bestEl = document.getElementById('rally-x-best');
  const newButton = document.getElementById('rally-x-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-rally-x-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-rally-x-best';
  const RIVAL_COLORS = ['#f472b6', '#fb923c', '#a78bfa', '#34d399'];

  const state = {
    game: Core.create(),
    best: loadBest(),
    dpr: 1,
    lastPhase: null,
    lastTime: performance.now(),
    accumulator: 0,
    hudTimer: 0,
    particles: [],
    rings: [],
    popups: [],
    banner: null,
    flashUntil: 0,
    flashColor: 'rgba(255, 255, 255, 0.35)',
    shakeUntil: 0,
    logLang: null,
    logLength: -1,
    keys: []
  };

  const flecks = Array.from({ length: 60 }, (_, index) => ({
    x: (index * 137.9 + 17) % W,
    y: HEADER_H + (index * 83.3) % (H - HEADER_H),
    alpha: 0.03 + (index % 4) * 0.02
  }));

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
      if (typeof value === 'string' && value.startsWith('rallyx.')) {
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
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0b1006');
    sky.addColorStop(0.5, '#0b1410');
    sky.addColorStop(1, '#050807');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 320, 30, 360, 320, 380);
    glow.addColorStop(0, 'rgba(250, 204, 21, 0.08)');
    glow.addColorStop(0.6, 'rgba(52, 211, 153, 0.05)');
    glow.addColorStop(1, 'rgba(52, 211, 153, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    flecks.forEach((fleck) => {
      ctx.fillStyle = `rgba(230, 255, 230, ${fleck.alpha})`;
      ctx.fillRect(fleck.x, fleck.y, 1, 1);
    });
  }

  function drawMaze() {
    const game = state.game;
    const counts = Core.counts(game);
    const width = Core.COLS * Core.CELL;
    const height = Core.ROWS * Core.CELL;
    ctx.save();
    ctx.fillStyle = '#0a120d';
    ctx.fillRect(Core.BOARD_X, Core.BOARD_Y, width, height);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(250, 204, 21, 0.25)';
    ctx.shadowBlur = 14;
    roundRect(Core.BOARD_X - 6, Core.BOARD_Y - 6, width + 12, height + 12, 14);
    ctx.stroke();
    ctx.restore();
    counts.walls.forEach((cell) => {
      const x = Core.BOARD_X + cell.col * Core.CELL;
      const y = Core.BOARD_Y + cell.row * Core.CELL;
      const wall = ctx.createLinearGradient(x, y, x, y + Core.CELL);
      wall.addColorStop(0, '#2a3a30');
      wall.addColorStop(0.5, '#17251d');
      wall.addColorStop(1, '#0e1712');
      ctx.fillStyle = wall;
      roundRect(x + 2, y + 2, Core.CELL - 4, Core.CELL - 4, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.13)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
      ctx.fillRect(x + 7, y + 6, Core.CELL - 14, 2);
    });
    // Faint lane lines.
    for (let col = 1; col < Core.COLS - 1; col += 1) {
      for (let row = 1; row < Core.ROWS - 1; row += 1) {
        if (counts.walls.some((cell) => cell.col === col && cell.row === row)) {
          continue;
        }
        const x = Core.BOARD_X + col * Core.CELL + Core.CELL / 2;
        const y = Core.BOARD_Y + row * Core.CELL + Core.CELL / 2;
        ctx.fillStyle = 'rgba(250, 204, 21, 0.06)';
        ctx.fillRect(x - 3, y + Core.CELL / 2 - 4, 6, 2);
      }
    }
  }

  function drawFlags() {
    const game = state.game;
    const flags = Core.counts(game).flags;
    flags.forEach((cell, index) => {
      const point = Core.cellCenter(cell.col, cell.row);
      const wave = Math.sin(game.time * 4 + index) * 2;
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.strokeStyle = '#e5f5d5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, 12);
      ctx.lineTo(-7, -12);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.shadowColor = 'rgba(250, 204, 21, 0.7)';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(-6, -12);
      ctx.lineTo(10 + wave, -8);
      ctx.lineTo(-6, -3);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1a1406';
      for (let row = 0; row < 2; row += 1) {
        for (let col = 0; col < 2; col += 1) {
          ctx.fillRect(-3 + col * 5, -10 + row * 4, 2, 2);
        }
      }
      ctx.restore();
    });
  }

  function drawCans() {
    const game = state.game;
    game.cans.forEach((can, index) => {
      const point = Core.cellCenter(can.col, can.row);
      const pulse = 1 + Math.sin(game.time * 5 + index) * 0.06;
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.scale(pulse, pulse);
      ctx.shadowColor = '#ff6b6b';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ff6b6b';
      roundRect(-8, -10, 16, 20, 4);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffe3e3';
      ctx.fillRect(-5, -7, 10, 3);
      ctx.fillStyle = '#7f1d1d';
      ctx.font = '900 8px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('F', 0, 3);
      ctx.restore();
    });
  }

  function drawCar(thing, color, isPlayer) {
    const angle = Math.atan2(thing.dirY || 0, thing.dirX || 1);
    const point = Core.cellCenter(thing.col, thing.row);
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(angle);
    if (isPlayer) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
    }
    ctx.fillStyle = color;
    roundRect(-12, -7, 24, 14, 4);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(10, 20, 15, 0.75)';
    roundRect(-2, -4, 7, 8, 2);
    ctx.fill();
    ctx.fillStyle = '#f7ffe9';
    ctx.fillRect(9, -4, 3, 3);
    ctx.fillRect(9, 1, 3, 3);
    if (isPlayer) {
      ctx.fillStyle = 'rgba(140, 246, 255, 0.6)';
      roundRect(-17, -3, 4, 6, 1);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRadar() {
    const game = state.game;
    const radar = Core.counts(game).radar;
    ctx.save();
    roundRect(radar.x, radar.y, radar.width, radar.height, 8);
    ctx.fillStyle = 'rgba(6, 10, 8, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(t('rallyx.radar'), radar.x + 8, radar.y + 5);
    const dot = (col, row, color, size) => {
      const x = radar.x + (col + 0.5) / Core.COLS * radar.width;
      const y = radar.y + 12 + (row + 0.5) / Core.ROWS * (radar.height - 14);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    };
    Core.counts(game).flags.forEach((cell) => dot(cell.col, cell.row, '#facc15', 1.8));
    game.cans.forEach((can) => dot(can.col, can.row, '#ff6b6b', 2.4));
    game.rivals.forEach((rival) => dot(rival.col, rival.row, '#c084fc', 2.6));
    dot(game.player.col, game.player.row, '#8cf5ff', 3);
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const alpha = Math.max(0, ring.life / ring.maxLife);
      ctx.save();
      ctx.strokeStyle = ring.color.replace('ALPHA', String(alpha * 0.75));
      ctx.lineWidth = 2 + (1 - alpha) * 3;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius * (1.15 - alpha * 0.55), 0, Math.PI * 2);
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
      ctx.fillStyle = popup.color || '#facc15';
      ctx.font = '900 15px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawHeader() {
    const game = state.game;
    const counts = Core.counts(game);
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#0d180f');
    header.addColorStop(1, '#050807');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f7ffe9';
    ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('rallyx.logo'), 26, 26);
    ctx.fillStyle = 'rgba(247, 255, 233, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('rallyx.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f7ffe9';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('rallyx.sectorShort'), { wave: game.wave, max: game.maxWave }), W - 26, 21);
    ctx.fillStyle = '#facc15';
    ctx.fillText(format(t('rallyx.flagsShort'), { flags: counts.flagsLeft }), W - 26, 38);
    const fuelColor = game.fuel < 25 ? '#ff6b6b' : game.fuel < 55 ? '#facc15' : '#8ce99a';
    ctx.fillStyle = fuelColor;
    ctx.fillText(format(t('rallyx.fuelShort'), { fuel: Math.ceil(game.fuel) }), W - 26, 55);
    // Fuel bar.
    const barX = 26;
    const barY = HEADER_H - 7;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(250, 204, 21, 0.12)';
    roundRect(barX, barY, barW, 4, 2);
    ctx.fill();
    ctx.fillStyle = fuelColor;
    roundRect(barX, barY, Math.max(3, barW * (game.fuel / Core.FUEL_MAX)), 4, 2);
    ctx.fill();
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
    ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 400;
    const height = 88;
    const x = (W - width) / 2;
    const y = 280;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(5, 10, 6, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f7ffe9';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(225, 255, 220, 0.78)';
    ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 62);
    ctx.restore();
  }

  function drawFlash() {
    const now = performance.now();
    if (now >= state.flashUntil) {
      return;
    }
    const remaining = state.flashUntil - now;
    ctx.save();
    ctx.globalAlpha = Math.min(0.6, remaining / 320);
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
      const strength = ((state.shakeUntil - now) / 240) * 5;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawBackground();
    drawMaze();
    drawFlags();
    drawCans();
    state.game.rivals.forEach((rival) => {
      drawCar(rival, RIVAL_COLORS[rival.color % RIVAL_COLORS.length], false);
    });
    drawCar(state.game.player, '#8cf5ff', true);
    drawRadar();
    drawEffects();
    ctx.restore();
    drawHeader();
    drawBanner();
    drawFlash();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 500);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    const counts = Core.counts(game);
    if (game.phase === 'ready') {
      return t('rallyx.readyStatus');
    }
    if (game.phase === 'won') {
      return t('rallyx.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('rallyx.lostStatus');
    }
    return format(t('rallyx.playingStatus'), {
      wave: game.wave,
      flags: counts.flagsLeft,
      fuel: Math.ceil(game.fuel)
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.fuel < 25 ? 'danger' : game.phase;
    statusDot.className = `rally-x-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    sectorEl.textContent = format(t('rallyx.sectorValue'), { wave: game.wave, max: game.maxWave });
    livesEl.textContent = String(game.lives);
    flagsEl.textContent = String(Core.counts(game).flagsLeft);
    bestEl.textContent = state.best === null
      ? t('rallyx.bestNone')
      : format(t('rallyx.bestLine'), { best: state.best });
  }

  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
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
      line.className = 'rally-x-line is-system';
      line.textContent = t('rallyx.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `rally-x-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('rallyx.readyTitle');
      journeyText.textContent = t('rallyx.readyText');
      journeyNext.textContent = t('rallyx.enterMaze');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('rallyx.wonTitle');
      journeyText.textContent = format(t('rallyx.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('rallyx.playAgain');
    } else {
      journeyTitle.textContent = t('rallyx.lostTitle');
      journeyText.textContent = format(t('rallyx.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('rallyx.playAgain');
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
      const velocity = (speed || 80) * (0.35 + Math.random());
      const life = 0.3 + Math.random() * 0.4;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life,
        maxLife: 0.7,
        color,
        size: 1.4 + Math.random() * 2.4
      });
    }
  }

  function spawnPopup(x, y, text, color) {
    state.popups.push({
      x,
      y,
      text,
      color: color || '#facc15',
      life: 0.9,
      maxLife: 0.9
    });
  }

  function spawnRing(x, y, color, maxLife) {
    state.rings.push({
      x,
      y,
      color,
      life: maxLife || 0.45,
      maxLife: maxLife || 0.45,
      radius: 10
    });
  }

  function updateEffects(dt) {
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 15 * dt;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.rings.forEach((ring) => {
      ring.radius += 90 * dt;
      ring.life -= dt;
    });
    state.rings = state.rings.filter((ring) => ring.life > 0);
    state.popups.forEach((popup) => {
      popup.y -= 22 * dt;
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'flag') {
        const point = Core.cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#facc15', 10, 90);
        spawnPopup(point.x, point.y - 16, `+${event.points}`, '#facc15');
      } else if (event.type === 'fuel') {
        const point = Core.cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#ff6b6b', 8, 80);
        spawnPopup(point.x, point.y - 16, `+${event.points}`, '#ff9d9d');
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'sectorClear') {
        spawnBurst(W / 2, 300, '#facc15', 30, 160);
        state.banner = {
          title: format(t('rallyx.sectorClearBanner'), { wave: event.wave }),
          sub: format(t('rallyx.sectorClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 255, 255, 0.24)';
        state.shakeUntil = now + 300;
      } else if (event.type === 'sectorStart') {
        state.banner = {
          title: format(t('rallyx.sectorBanner'), { wave: event.wave }),
          sub: t('rallyx.sectorStartSub'),
          until: now + 1000
        };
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
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  function scrollJourneyIntoView() {
    const header = document.querySelector('.site-header');
    const offset = (header ? header.offsetHeight : 0) + 8;
    const top = journey.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  function startGame() {
    state.game = Core.create();
    Core.start(state.game);
    state.lastPhase = 'playing';
    state.accumulator = 0;
    state.hudTimer = 0;
    state.lastTime = performance.now();
    state.particles = [];
    state.rings = [];
    state.popups = [];
    state.banner = {
      title: format(t('rallyx.sectorBanner'), { wave: 1 }),
      sub: t('rallyx.sectorStartSub'),
      until: performance.now() + 1000
    };
    state.flashUntil = 0;
    state.shakeUntil = 0;
    state.logLang = null;
    state.logLength = -1;
    state.keys = [];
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
    const [dx, dy] = button.dataset.rallyXMove.split(',').map(Number);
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

  window.RallyXGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
