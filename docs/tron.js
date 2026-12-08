(function () {
  const Core = window.TronCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('tron-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('tron-journey');
  const journeyTitle = document.getElementById('tron-journey-title');
  const journeyText = document.getElementById('tron-journey-text');
  const journeyNext = document.getElementById('tron-journey-next');
  const logEl = document.getElementById('tron-log');
  const statusDot = document.getElementById('tron-status-dot');
  const statusText = document.getElementById('tron-status-text');
  const scoreEl = document.getElementById('tron-score');
  const roundEl = document.getElementById('tron-round');
  const youEl = document.getElementById('tron-you');
  const aiEl = document.getElementById('tron-ai');
  const bestEl = document.getElementById('tron-best');
  const newButton = document.getElementById('tron-new');
  const turnButtons = Array.from(document.querySelectorAll('[data-tron-turn]'));

  const W = 720;
  const H = 640;
  const CELL = 34;
  const BOARD_X = 37;
  const BOARD_Y = 99;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-tron-best';

  const state = {
    game: Core.create(),
    best: loadBest(),
    dpr: 1,
    lastPhase: null,
    lastTime: performance.now(),
    accumulator: 0,
    hudTimer: 0,
    particles: [],
    shakeUntil: 0,
    logLang: null,
    logLength: -1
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
      values[key] = value;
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

  function cellX(x) {
    return BOARD_X + x * CELL;
  }

  function cellY(y) {
    return BOARD_Y + y * CELL;
  }

  function drawBackground() {
    const background = ctx.createLinearGradient(0, 0, 0, H);
    background.addColorStop(0, '#050b18');
    background.addColorStop(0.55, '#081125');
    background.addColorStop(1, '#03060d');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, W, H);

    const glows = [
      [30, 70, 260, 'rgba(101, 229, 239, 0.12)'],
      [690, 560, 280, 'rgba(255, 138, 92, 0.1)'],
      [360, 320, 340, 'rgba(177, 151, 252, 0.045)']
    ];
    glows.forEach(([x, y, radius, color]) => {
      const glow = ctx.createRadialGradient(x, y, 20, x, y, radius);
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
    });

    for (let index = 0; index < 64; index += 1) {
      const x = (index * 137 + 29) % W;
      const y = (index * 83 + 17) % H;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.05 + (index % 5) * 0.02})`;
      ctx.fillRect(x, y, index % 9 === 0 ? 2 : 1, index % 9 === 0 ? 2 : 1);
    }
  }

  function drawArena() {
    const width = Core.COLS * CELL;
    const height = Core.ROWS * CELL;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    roundRect(BOARD_X - 12, BOARD_Y - 12, width + 24, height + 24, 20);
    ctx.fill();
    ctx.fillStyle = 'rgba(3, 8, 18, 0.94)';
    roundRect(BOARD_X - 8, BOARD_Y - 8, width + 16, height + 16, 15);
    ctx.fill();
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.38)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(101, 229, 239, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= Core.COLS; x += 1) {
      const px = BOARD_X + x * CELL;
      ctx.beginPath();
      ctx.moveTo(px, BOARD_Y);
      ctx.lineTo(px, BOARD_Y + height);
      ctx.stroke();
    }
    for (let y = 0; y <= Core.ROWS; y += 1) {
      const py = BOARD_Y + y * CELL;
      ctx.beginPath();
      ctx.moveTo(BOARD_X, py);
      ctx.lineTo(BOARD_X + width, py);
      ctx.stroke();
    }

    for (let y = 0; y < Core.ROWS; y += 1) {
      for (let x = 0; x < Core.COLS; x += 1) {
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = 'rgba(101, 229, 239, 0.018)';
          ctx.fillRect(cellX(x), cellY(y), CELL, CELL);
        }
      }
    }
  }

  function drawTrails() {
    const palettes = {
      1: { color: '#65e5ef', glow: 'rgba(101, 229, 239, 0.4)' },
      2: { color: '#ff8a5c', glow: 'rgba(255, 138, 92, 0.38)' }
    };
    [1, 2].forEach((owner) => {
      const palette = palettes[owner];
      ctx.save();
      ctx.beginPath();
      for (let y = 0; y < Core.ROWS; y += 1) {
        for (let x = 0; x < Core.COLS; x += 1) {
          if (state.game.trails[y][x] === owner) {
            ctx.roundRect(cellX(x) + 2, cellY(y) + 2, CELL - 4, CELL - 4, 6);
          }
        }
      }
      ctx.fillStyle = palette.color;
      ctx.globalAlpha = 0.55;
      ctx.shadowColor = palette.color;
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      ctx.restore();
    });
  }

  function drawCycle(cycle, color, dead) {
    const cx = cellX(cycle.x) + CELL / 2;
    const cy = cellY(cycle.y) + CELL / 2;
    ctx.save();
    if (dead) {
      ctx.globalAlpha = 0.35;
    }
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#06101b';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
    const dx = cycle.dirX || 0;
    const dy = cycle.dirY || -1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + dx * 4, cy + dy * 4);
    ctx.lineTo(cx + dx * 12, cy + dy * 12);
    ctx.stroke();
    if (dead) {
      ctx.strokeStyle = '#ff6b6b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 8);
      ctx.lineTo(cx + 8, cy + 8);
      ctx.moveTo(cx + 8, cy - 8);
      ctx.lineTo(cx - 8, cy + 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBanner() {
    const game = state.game;
    let title = '';
    let sub = '';
    if (game.startDelay > 0 && game.phase === 'playing') {
      title = format(t('tron.roundBanner'), { round: game.round });
      sub = t('tron.readySub');
    } else if (game.roundDelay > 0 && game.phase === 'playing') {
      if (game.roundResult === 'player') {
        title = t('tron.roundWonBanner');
      } else if (game.roundResult === 'ai') {
        title = t('tron.roundLostBanner');
      } else {
        title = t('tron.roundDrawBanner');
      }
      sub = t('tron.nextRoundSub');
    }
    if (!title) {
      return;
    }
    const width = 330;
    const height = 82;
    const x = (W - width) / 2;
    const y = 270;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(3, 8, 18, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f7f1e3';
    ctx.font = '900 28px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(101, 229, 239, 0.9)';
    ctx.font = '800 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(sub, W / 2, y + 60);
  }

  function drawEffects() {
    state.particles.forEach((particle) => {
      const alpha = Math.max(0, particle.life / particle.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.shadowColor = particle.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  function draw() {
    const now = performance.now();
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();

    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 260) * 5;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawArena();
    drawTrails();
    drawCycle(state.game.player, '#65e5ef', !state.game.player.alive);
    drawCycle(state.game.ai, '#ff8a5c', !state.game.ai.alive);
    drawBanner();
    drawEffects();
    ctx.restore();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 160, W / 2, H / 2, 450);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('tron.readyStatus');
    }
    if (game.phase === 'won') {
      return t('tron.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('tron.lostStatus');
    }
    if (game.roundDelay > 0) {
      if (game.roundResult === 'player') {
        return t('tron.roundWonStatus');
      }
      if (game.roundResult === 'ai') {
        return t('tron.roundLostStatus');
      }
      return t('tron.roundDrawStatus');
    }
    if (game.startDelay > 0) {
      return format(t('tron.getReadyStatus'), { round: game.round });
    }
    return format(t('tron.playingStatus'), {
      round: game.round,
      player: game.playerWins,
      ai: game.aiWins
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.aiWins >= game.targetWins - 1 ? 'danger' : game.phase;
    statusDot.className = `tron-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    roundEl.textContent = String(game.round);
    youEl.textContent = String(game.playerWins);
    aiEl.textContent = String(game.aiWins);
    bestEl.textContent = state.best === null
      ? t('tron.bestNone')
      : format(t('tron.bestLine'), { best: state.best });
  }

  function renderActions() {
    const active = state.game.phase === 'playing' && state.game.roundDelay <= 0;
    turnButtons.forEach((button) => {
      button.disabled = !active;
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
      line.className = 'tron-line is-system';
      line.textContent = t('tron.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `tron-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('tron.readyTitle');
      journeyText.textContent = t('tron.readyText');
      journeyNext.textContent = t('tron.enterArena');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('tron.wonTitle');
      journeyText.textContent = format(t('tron.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('tron.playAgain');
    } else {
      journeyTitle.textContent = t('tron.lostTitle');
      journeyText.textContent = format(t('tron.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('tron.playAgain');
    }
    if (state.lastPhase !== game.phase) {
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

  function spawnBurst(x, y, color, count) {
    const cx = cellX(x) + CELL / 2;
    const cy = cellY(y) + CELL / 2;
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 110;
      const life = 0.3 + Math.random() * 0.35;
      state.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: 0.7,
        color,
        size: 2 + Math.random() * 3.5
      });
    }
  }

  function updateEffects(dt) {
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 80 * dt;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
  }

  function handleEvents(events) {
    events.forEach((event) => {
      if (event.type === 'roundEnd') {
        state.shakeUntil = performance.now() + 260;
        event.crashes.forEach((crash) => {
          spawnBurst(crash.x, crash.y, crash.owner === 'player' ? '#65e5ef' : '#ff8a5c', 14);
        });
      } else if (event.type === 'matchEnd') {
        syncBest();
        renderAll();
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

  function startGame() {
    state.game = Core.create();
    Core.start(state.game);
    state.lastPhase = 'playing';
    state.accumulator = 0;
    state.hudTimer = 0;
    state.lastTime = performance.now();
    state.particles = [];
    state.shakeUntil = 0;
    state.logLang = null;
    state.logLength = -1;
    renderAll();
    canvas.focus({ preventScroll: true });
  }

  function turn(dx, dy) {
    if (Core.setDirection(state.game, dx, dy)) {
      draw();
    }
    canvas.focus({ preventScroll: true });
  }

  turnButtons.forEach((button) => {
    const [dx, dy] = button.dataset.tronTurn.split(',').map(Number);
    button.addEventListener('click', () => turn(dx, dy));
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
    const key = event.key;
    let dx = 0;
    let dy = 0;
    if (key === 'ArrowUp' || key === 'w' || key === 'W') {
      dy = -1;
    } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
      dy = 1;
    } else if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
      dx = -1;
    } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      dx = 1;
    }
    if (dx || dy) {
      event.preventDefault();
      turn(dx, dy);
    }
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

  window.TronGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
