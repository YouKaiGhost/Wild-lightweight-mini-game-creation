(function () {
  const Core = window.CongoBongoCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('congo-bongo-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('congo-bongo-journey');
  const journeyTitle = document.getElementById('congo-bongo-journey-title');
  const journeyText = document.getElementById('congo-bongo-journey-text');
  const journeyNext = document.getElementById('congo-bongo-journey-next');
  const logEl = document.getElementById('congo-bongo-log');
  const statusDot = document.getElementById('congo-bongo-status-dot');
  const statusText = document.getElementById('congo-bongo-status-text');
  const scoreEl = document.getElementById('congo-bongo-score');
  const stageEl = document.getElementById('congo-bongo-stage');
  const livesEl = document.getElementById('congo-bongo-lives');
  const bananasEl = document.getElementById('congo-bongo-bananas');
  const bestEl = document.getElementById('congo-bongo-best');
  const newButton = document.getElementById('congo-bongo-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-congo-bongo-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-congo-bongo-best';
  const ORIGIN_X = 360;
  const ORIGIN_Y = 108;
  const TILE_W = 84;
  const TILE_H = 42;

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
      if (typeof value === 'string' && value.startsWith('congobongo.')) {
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

  function tileCenter(col, row) {
    return {
      x: ORIGIN_X + (col - row) * (TILE_W / 2),
      y: ORIGIN_Y + (col + row) * (TILE_H / 2)
    };
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#08160d');
    sky.addColorStop(0.55, '#0d2016');
    sky.addColorStop(1, '#050b07');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 260, 30, 360, 260, 360);
    glow.addColorStop(0, 'rgba(250, 204, 21, 0.1)');
    glow.addColorStop(0.6, 'rgba(52, 211, 153, 0.04)');
    glow.addColorStop(1, 'rgba(52, 211, 153, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // Fireflies.
    for (let index = 0; index < 16; index += 1) {
      const x = (index * 131.7 + 17) % W;
      const y = HEADER_H + (index * 73.1) % (H - HEADER_H);
      ctx.fillStyle = `rgba(250, 204, 21, ${0.05 + (index % 3) * 0.03})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTile(col, row, hole) {
    const center = tileCenter(col, row);
    const halfW = TILE_W / 2;
    const halfH = TILE_H / 2;
    const depth = 9;
    // Side faces.
    if (!hole) {
      ctx.fillStyle = '#0d2b18';
      ctx.beginPath();
      ctx.moveTo(center.x - halfW, center.y);
      ctx.lineTo(center.x, center.y + halfH);
      ctx.lineTo(center.x, center.y + halfH + depth);
      ctx.lineTo(center.x - halfW, center.y + depth);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#123a20';
      ctx.beginPath();
      ctx.moveTo(center.x + halfW, center.y);
      ctx.lineTo(center.x, center.y + halfH);
      ctx.lineTo(center.x, center.y + halfH + depth);
      ctx.lineTo(center.x + halfW, center.y + depth);
      ctx.closePath();
      ctx.fill();
    }
    // Top face.
    const shade = hole ? '#0a120c' : (col + row) % 2 === 0 ? '#1e5a32' : '#1a4d2b';
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y - halfH);
    ctx.lineTo(center.x + halfW, center.y);
    ctx.lineTo(center.x, center.y + halfH);
    ctx.lineTo(center.x - halfW, center.y);
    ctx.closePath();
    ctx.fill();
    if (hole) {
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#050906';
      ctx.beginPath();
      ctx.ellipse(center.x, center.y + 3, 20, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Vines/grass.
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.25)';
    ctx.beginPath();
    ctx.moveTo(center.x - 20, center.y + 2);
    ctx.lineTo(center.x - 12, center.y - 3);
    ctx.lineTo(center.x - 5, center.y + 1);
    ctx.stroke();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
    ctx.fillRect(center.x + 10, center.y - 4, 2, 2);
  }

  function drawBoard() {
    const game = state.game;
    const counts = Core.counts(game);
    const holes = new Set(counts.holes.map((cell) => `${cell.col},${cell.row}`));
    for (let sum = 0; sum <= Core.COLS + Core.ROWS - 2; sum += 1) {
      for (let col = 0; col < Core.COLS; col += 1) {
        const row = sum - col;
        if (row < 0 || row >= Core.ROWS) {
          continue;
        }
        drawTile(col, row, holes.has(`${col},${row}`));
      }
    }
    // Goal idol.
    const goal = tileCenter(Core.GOAL.col, Core.GOAL.row);
    const bob = Math.sin(game.time * 2) * 2;
    ctx.save();
    ctx.translate(goal.x, goal.y - 16 + bob);
    ctx.shadowColor = 'rgba(250, 204, 21, 0.9)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(10, -6);
    ctx.lineTo(6, 18);
    ctx.lineTo(-6, 18);
    ctx.lineTo(-10, -6);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#4a2b06';
    ctx.beginPath();
    ctx.arc(-4, -4, 2, 0, Math.PI * 2);
    ctx.arc(4, -4, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4a2b06';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 3, 5, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.restore();
  }

  function drawBananas() {
    const game = state.game;
    Core.counts(game).bananas.forEach((cell) => {
      const center = tileCenter(cell.col, cell.row);
      ctx.save();
      ctx.translate(center.x, center.y - 8);
      ctx.rotate(-0.4);
      ctx.shadowColor = 'rgba(250, 204, 21, 0.8)';
      ctx.shadowBlur = 8;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 2, 10, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#7a5a08';
      ctx.fillRect(-8, 10, 3, 3);
      ctx.restore();
    });
  }

  function drawHazards() {
    const game = state.game;
    game.hazards.forEach((hazard, index) => {
      const center = tileCenter(hazard.col, hazard.row);
      const bob = Math.sin(game.time * 8 + index) * 2;
      ctx.save();
      ctx.translate(center.x, center.y - 14 + bob);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 18, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = 'rgba(120, 72, 40, 0.7)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#8b5a2b';
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#5b3718';
      ctx.beginPath();
      ctx.arc(-4, -3, 3, 0, Math.PI * 2);
      ctx.arc(5, 2, 2.5, 0, Math.PI * 2);
      ctx.arc(1, 6, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 230, 180, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(-2, -4, 8, Math.PI * 1.1, Math.PI * 1.6);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawPlayer() {
    const game = state.game;
    const center = tileCenter(game.player.col, game.player.row);
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(center.x, center.y - 18);
    ctx.shadowColor = 'rgba(253, 224, 71, 0.8)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#d9b48a';
    ctx.beginPath();
    ctx.arc(0, 2, 7, 0, Math.PI * 2);
    ctx.fill();
    // Hat.
    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath();
    ctx.ellipse(0, -8, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -12, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#2a1a12';
    ctx.beginPath();
    ctx.arc(-3, 1, 1.5, 0, Math.PI * 2);
    ctx.arc(3, 1, 1.5, 0, Math.PI * 2);
    ctx.fill();
    // Backpack.
    ctx.fillStyle = '#65a30d';
    roundRect(-16, 2, 7, 12, 3);
    ctx.fill();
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
      ctx.fillStyle = popup.color || '#fde047';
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
    header.addColorStop(0, '#0d2416');
    header.addColorStop(1, '#050b07');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(74, 222, 128, 0.24)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#effff1';
    ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('congobongo.logo'), 26, 26);
    ctx.fillStyle = 'rgba(239, 255, 241, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('congobongo.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#effff1';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('congobongo.stageShort'), { stage: game.stage, max: game.maxStage }), W - 26, 21);
    ctx.fillStyle = '#facc15';
    ctx.fillText(format(t('congobongo.bananasShort'), { bananas: counts.bananas.length }), W - 26, 38);
    ctx.fillStyle = 'rgba(239, 255, 241, 0.62)';
    ctx.fillText(format(t('congobongo.coconutsShort'), { coconuts: counts.hazards.length }), W - 26, 55);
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
    ctx.fillStyle = 'rgba(4, 10, 6, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#effff1';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(210, 255, 220, 0.78)';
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
    drawBoard();
    drawBananas();
    drawHazards();
    drawPlayer();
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
      return t('congobongo.readyStatus');
    }
    if (game.phase === 'won') {
      return t('congobongo.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('congobongo.lostStatus');
    }
    return format(t('congobongo.playingStatus'), {
      stage: game.stage,
      bananas: counts.bananas.length,
      coconuts: counts.hazards.length
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const danger = game.hazards.some((hazard) => (
      Math.abs(hazard.col - game.player.col) + Math.abs(hazard.row - game.player.row) <= 2
    ));
    statusDot.className = `congo-bongo-status-dot ${game.phase === 'playing' && danger ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    const counts = Core.counts(game);
    scoreEl.textContent = String(game.score);
    stageEl.textContent = format(t('congobongo.stageValue'), { stage: game.stage, max: game.maxStage });
    livesEl.textContent = String(game.lives);
    bananasEl.textContent = String(counts.bananas.length);
    bestEl.textContent = state.best === null
      ? t('congobongo.bestNone')
      : format(t('congobongo.bestLine'), { best: state.best });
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
      line.className = 'congo-bongo-line is-system';
      line.textContent = t('congobongo.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `congo-bongo-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('congobongo.readyTitle');
      journeyText.textContent = t('congobongo.readyText');
      journeyNext.textContent = t('congobongo.startClimb');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('congobongo.wonTitle');
      journeyText.textContent = format(t('congobongo.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('congobongo.playAgain');
    } else {
      journeyTitle.textContent = t('congobongo.lostTitle');
      journeyText.textContent = format(t('congobongo.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('congobongo.playAgain');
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
      color: color || '#fde047',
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
      if (event.type === 'banana') {
        const center = tileCenter(event.col, event.row);
        spawnBurst(center.x, center.y - 10, '#facc15', 10, 90);
        spawnPopup(center.x, center.y - 28, `+${event.points}`, '#facc15');
      } else if (event.type === 'hit') {
        const center = tileCenter(event.x, event.y);
        spawnBurst(center.x, center.y - 16, '#ff7b9c', 22, 150);
        spawnRing(center.x, center.y - 16, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'stageClear') {
        spawnBurst(W / 2, 300, '#facc15', 30, 160);
        state.banner = {
          title: format(t('congobongo.stageClearBanner'), { stage: event.stage }),
          sub: format(t('congobongo.stageClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 255, 255, 0.24)';
        state.shakeUntil = now + 300;
      } else if (event.type === 'stageStart') {
        state.banner = {
          title: format(t('congobongo.stageBanner'), { stage: event.stage }),
          sub: t('congobongo.stageStartSub'),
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
      title: format(t('congobongo.stageBanner'), { stage: 1 }),
      sub: t('congobongo.stageStartSub'),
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
    const [dx, dy] = button.dataset.congoBongoMove.split(',').map(Number);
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

  window.CongoBongoGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
