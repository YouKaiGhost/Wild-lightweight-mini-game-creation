(function () {
  const Core = window.KlaxCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('klax-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('klax-overlay');
  const overlayTitle = document.getElementById('klax-overlay-title');
  const overlayText = document.getElementById('klax-overlay-text');
  const overlayNext = document.getElementById('klax-overlay-next');
  const statusDot = document.getElementById('klax-status-dot');
  const statusText = document.getElementById('klax-status-text');
  const waveEl = document.getElementById('klax-wave');
  const scoreEl = document.getElementById('klax-score');
  const bestEl = document.getElementById('klax-best');
  const goalCard = document.getElementById('klax-goal-card');
  const goalNameEl = document.getElementById('klax-goal-name');
  const goalCountEl = document.getElementById('klax-goal-count');
  const goalTrack = document.getElementById('klax-goal-track');
  const goalFill = document.getElementById('klax-goal-fill');
  const missesEl = document.getElementById('klax-misses');
  const missPips = Array.from(document.querySelectorAll('.klax-pip'));
  const queueEl = document.getElementById('klax-queue');
  const leftButton = document.getElementById('klax-left');
  const rightButton = document.getElementById('klax-right');
  const throwButton = document.getElementById('klax-throw');
  const newButton = document.getElementById('klax-new');

  const LOGICAL_W = 720;
  const LOGICAL_H = 600;
  const CELL = 88;
  const X0 = 96;
  const Y0 = 80;
  const FIXED_STEP = 1 / 120;
  const STORAGE_KEY = 'wlmg-klax-best';
  const SYMBOLS = ['●', '▲', '■', '◆', '★'];
  const PALETTE = [
    { base: '#ff6b6b', light: '#ffa0a0', dark: '#c94b4b' },
    { base: '#ffd166', light: '#ffe3a0', dark: '#c9a13c' },
    { base: '#8ce99a', light: '#b9f2c2', dark: '#5fb36d' },
    { base: '#4cc9f0', light: '#93ddf8', dark: '#2b91b5' },
    { base: '#b197fc', light: '#cebefd', dark: '#7d63c9' }
  ];

  const state = {
    game: Core.create(),
    best: loadBest(),
    overlayShown: false,
    status: null,
    particles: [],
    popups: [],
    banner: null,
    chuteFlashUntil: 0,
    paddleFlashUntil: 0,
    dpr: 1,
    accumulator: 0,
    lastTime: performance.now()
  };

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function colorName(index) {
    return t(`klax.color.${index}`);
  }

  function goalName(goal) {
    return t(`klax.goal.${goal.type}`);
  }

  function loadBest() {
    try {
      const value = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10);
      return Number.isFinite(value) && value >= 0 ? value : null;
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
    if (state.best === null || state.game.score > state.best) {
      state.best = state.game.score;
      saveBest();
    }
  }

  function cellX(col) {
    return X0 + col * CELL;
  }

  function rowY(row) {
    return Y0 + (Core.ROWS - 1 - row) * CELL;
  }

  function roundRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    sky.addColorStop(0, '#121b31');
    sky.addColorStop(0.55, '#0d1426');
    sky.addColorStop(1, '#090e1c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    const glow = ctx.createRadialGradient(360, 210, 20, 360, 210, 330);
    glow.addColorStop(0, 'rgba(76, 201, 240, 0.08)');
    glow.addColorStop(0.6, 'rgba(177, 151, 252, 0.035)');
    glow.addColorStop(1, 'rgba(9, 14, 28, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    for (let index = 0; index < 26; index += 1) {
      const x = (index * 137 + 61) % LOGICAL_W;
      const y = (index * 83 + 41) % LOGICAL_H;
      const size = index % 4 === 0 ? 1.6 : 1;
      ctx.fillRect(x, y, size, size);
    }
  }

  function drawTile(x, y, size, colorIndex, alpha) {
    const palette = PALETTE[colorIndex] || PALETTE[0];
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    const gradient = ctx.createLinearGradient(0, y, 0, y + size);
    gradient.addColorStop(0, palette.light);
    gradient.addColorStop(0.24, palette.base);
    gradient.addColorStop(1, palette.dark);
    roundRect(x, y, size, size, size * 0.16);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    roundRect(x + 5, y + 5, size - 10, size - 10, size * 0.11);
    ctx.stroke();

    ctx.fillStyle = 'rgba(15, 22, 36, 0.68)';
    ctx.font = `900 ${Math.round(size * 0.42)}px "Trebuchet MS", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SYMBOLS[colorIndex] || SYMBOLS[0], x + size / 2, y + size / 2 + size * 0.03);
    ctx.restore();
  }

  function drawGrid() {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    roundRect(X0 - 8, Y0 - 8, Core.COLS * CELL + 16, Core.ROWS * CELL + 16, 20);
    ctx.stroke();

    for (let col = 0; col < Core.COLS; col += 1) {
      for (let row = 0; row < Core.ROWS; row += 1) {
        const x = cellX(col) + 4;
        const y = rowY(row) + 4;
        const size = CELL - 8;
        roundRect(x, y, size, size, 12);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
        ctx.lineWidth = 1;
        ctx.stroke();
        const color = state.game.grid[col][row];
        if (color !== null) {
          drawTile(x + 3, y + 3, size - 6, color);
        }
      }
    }
  }

  function drawChute() {
    const x = cellX(Core.CHUTE_COL);
    const now = performance.now();
    const flashing = now < state.chuteFlashUntil;
    roundRect(x + 8, 28, CELL - 16, 492, 16);
    ctx.fillStyle = flashing ? 'rgba(255, 107, 107, 0.14)' : 'rgba(244, 162, 97, 0.055)';
    ctx.fill();
    ctx.strokeStyle = flashing ? 'rgba(255, 107, 107, 0.75)' : 'rgba(244, 162, 97, 0.28)';
    ctx.lineWidth = flashing ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(x + 10, 28);
    ctx.lineTo(x + 10, 520);
    ctx.moveTo(x + CELL - 10, 28);
    ctx.lineTo(x + CELL - 10, 520);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(244, 162, 97, 0.32)';
    ctx.lineWidth = 2;
    for (let y = 58; y < 500; y += 46) {
      ctx.beginPath();
      ctx.moveTo(x + 28, y);
      ctx.lineTo(x + CELL / 2, y + 13);
      ctx.lineTo(x + CELL - 28, y);
      ctx.stroke();
    }

    const falling = state.game.falling;
    if (falling) {
      const centerY = 58 + (Math.min(falling.y, Core.CATCH_Y) / Core.CATCH_Y) * 442;
      const size = CELL - 12;
      const glow = ctx.createRadialGradient(x + CELL / 2, centerY, 4, x + CELL / 2, centerY, 58);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 10, centerY - 58, CELL + 20, 116);
      drawTile(x + 6, centerY - size / 2, size, falling.color);
    }
  }

  function drawPaddle() {
    const game = state.game;
    const x = cellX(game.paddleCol) + 5;
    const y = 544;
    const width = CELL - 10;
    const now = performance.now();
    const flashing = now < state.paddleFlashUntil;
    const atChute = game.paddleCol === Core.CHUTE_COL;

    if (atChute && game.phase === 'playing') {
      const glow = ctx.createRadialGradient(x + width / 2, y + 9, 4, x + width / 2, y + 9, 64);
      glow.addColorStop(0, 'rgba(140, 233, 154, 0.26)');
      glow.addColorStop(1, 'rgba(140, 233, 154, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 64, y - 55, width + 128, 120);
    }

    const gradient = ctx.createLinearGradient(0, y, 0, y + 18);
    gradient.addColorStop(0, flashing ? '#ffffff' : '#d7f7de');
    gradient.addColorStop(1, flashing ? '#8ce99a' : '#79c88a');
    roundRect(x, y, width, 18, 9);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const centerX = x + width / 2;
    ctx.fillStyle = 'rgba(247, 241, 227, 0.85)';
    ctx.beginPath();
    ctx.moveTo(centerX, 530);
    ctx.lineTo(centerX - 7, 540);
    ctx.lineTo(centerX + 7, 540);
    ctx.closePath();
    ctx.fill();

    const queue = game.queue;
    const miniWidth = 12;
    const gap = 3;
    const total = Core.QUEUE_CAP * miniWidth + (Core.QUEUE_CAP - 1) * gap;
    const startX = centerX - total / 2;
    for (let index = 0; index < Core.QUEUE_CAP; index += 1) {
      const miniX = startX + index * (miniWidth + gap);
      roundRect(miniX, 524, miniWidth, 5, 2);
      ctx.fillStyle = index < queue.length
        ? PALETTE[queue[index]].base
        : 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
    }
  }

  function drawEffects() {
    state.particles.forEach((particle) => {
      const alpha = Math.max(0, particle.life / particle.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = PALETTE[particle.color].base;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    state.popups.forEach((popup) => {
      const alpha = Math.max(0, popup.life / popup.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#8ce99a';
      ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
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
    ctx.globalAlpha = Math.min(1, remaining / 220);
    const width = 370;
    const height = 96;
    const x = (LOGICAL_W - width) / 2;
    const y = 238;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(8, 13, 26, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 233, 154, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f7f1e3';
    ctx.font = '900 36px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, LOGICAL_W / 2, y + 39);
    ctx.fillStyle = 'rgba(140, 233, 154, 0.9)';
    ctx.font = '800 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, LOGICAL_W / 2, y + 70);
    ctx.globalAlpha = 1;
  }

  function draw() {
    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
    drawBackground();
    drawGrid();
    drawChute();
    drawPaddle();
    drawEffects();
    drawBanner();
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const width = Math.round(LOGICAL_W * dpr);
    const height = Math.round(LOGICAL_H * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function ensureQueueSlots() {
    while (queueEl.children.length < Core.QUEUE_CAP) {
      const slot = document.createElement('span');
      slot.className = 'klax-slot is-empty';
      slot.setAttribute('role', 'listitem');
      queueEl.appendChild(slot);
    }
    while (queueEl.children.length > Core.QUEUE_CAP) {
      queueEl.removeChild(queueEl.lastElementChild);
    }
  }

  function renderQueue() {
    ensureQueueSlots();
    const queue = state.game.queue;
    Array.from(queueEl.children).forEach((slot, index) => {
      const color = queue[index];
      slot.className = 'klax-slot';
      if (color === undefined) {
        slot.classList.add('is-empty');
        slot.textContent = '';
        slot.setAttribute('aria-label', t('klax.queueEmpty'));
        slot.removeAttribute('title');
        return;
      }
      slot.classList.add(`color-${color}`);
      if (index === 0) {
        slot.classList.add('is-next');
      }
      slot.textContent = SYMBOLS[color];
      const label = format(t(index === 0 ? 'klax.queueNext' : 'klax.queueHeld'), {
        color: colorName(color)
      });
      slot.setAttribute('aria-label', label);
      slot.title = label;
    });
  }

  function renderGoal() {
    const game = state.game;
    const goal = game.goal;
    const progress = Math.min(game.goalProgress, goal.count);
    goalCard.className = `klax-goal-card is-${goal.type}`;
    goalNameEl.textContent = goalName(goal);
    const countText = format(t('klax.goalProgress'), { progress, count: goal.count });
    goalCountEl.textContent = countText;
    goalFill.style.width = `${goal.count > 0 ? (progress / goal.count) * 100 : 0}%`;
    goalTrack.setAttribute('aria-valuemax', String(goal.count));
    goalTrack.setAttribute('aria-valuenow', String(progress));
    goalTrack.setAttribute('aria-valuetext', countText);
  }

  function renderMisses() {
    const game = state.game;
    missesEl.textContent = `${game.misses} / ${Core.MISS_LIMIT}`;
    missPips.forEach((pip, index) => {
      pip.classList.toggle('is-used', index < game.misses);
    });
  }

  function renderStatus() {
    const game = state.game;
    statusDot.className = `klax-status-dot ${game.phase}`;
    if (state.status) {
      const values = { ...(state.status.values || {}) };
      if (typeof values.color === 'number') {
        values.color = colorName(values.color);
      }
      if (values.goalType) {
        values.goal = goalName({ type: values.goalType });
      }
      statusText.textContent = format(t(state.status.key), values);
      return;
    }
    if (game.phase === 'ready') {
      statusText.textContent = t('klax.readyStatus');
      return;
    }
    if (game.phase === 'lost') {
      statusText.textContent = t(game.lossReason === 'board' ? 'klax.lostBoardStatus' : 'klax.lostMissStatus');
      return;
    }
    statusText.textContent = format(t('klax.playingStatus'), {
      wave: game.wave,
      goal: goalName(game.goal),
      progress: Math.min(game.goalProgress, game.goal.count),
      count: game.goal.count
    });
  }

  function renderButtons() {
    const playing = state.game.phase === 'playing';
    leftButton.disabled = !playing;
    rightButton.disabled = !playing;
    throwButton.disabled = !playing || state.game.queue.length === 0;
  }

  function updateHUD() {
    const game = state.game;
    waveEl.textContent = String(game.wave);
    scoreEl.textContent = String(game.score);
    bestEl.textContent = state.best === null ? '—' : String(state.best);
    renderGoal();
    renderMisses();
    renderQueue();
    renderButtons();
    renderStatus();
  }

  function setStatus(key, values) {
    state.status = { key, values: values || {} };
  }

  function renderOverlay() {
    const game = state.game;
    if (game.phase === 'playing') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    if (game.phase === 'ready') {
      overlayTitle.textContent = t('klax.readyTitle');
      overlayText.textContent = t('klax.readyText');
      overlayNext.textContent = t('klax.startGame');
    } else {
      overlayTitle.textContent = t('klax.lostTitle');
      const reason = t(game.lossReason === 'board' ? 'klax.lostReasonBoard' : 'klax.lostReasonMisses');
      overlayText.textContent = format(t('klax.lostText'), {
        reason,
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('klax.newGame');
    }
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function spawnBurst(col, row, colorIndex) {
    const cx = cellX(col) + CELL / 2;
    const cy = rowY(row) + CELL / 2;
    for (let index = 0; index < 5; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 95;
      const life = 0.35 + Math.random() * 0.25;
      state.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        life,
        maxLife: 0.6,
        color: colorIndex,
        size: 2.5 + Math.random() * 3.5
      });
    }
  }

  function spawnPopup(col, row, text) {
    state.popups.push({
      x: cellX(col) + CELL / 2,
      y: rowY(row) + CELL / 2 - 10,
      text,
      life: 0.9,
      maxLife: 0.9
    });
  }

  function effectCenter(cells) {
    let col = 0;
    let row = 0;
    cells.forEach(([cellCol, cellRow]) => {
      col += cellCol;
      row += cellRow;
    });
    return [col / cells.length, row / cells.length];
  }

  function handleEvents(events) {
    if (!events.length) {
      return;
    }
    let dirty = false;
    let showOverlay = false;
    events.forEach((event) => {
      if (event.type === 'catch') {
        state.paddleFlashUntil = performance.now() + 180;
        setStatus('klax.catchStatus', {
          color: event.color,
          count: event.count,
          cap: Core.QUEUE_CAP
        });
        dirty = true;
      } else if (event.type === 'miss') {
        state.chuteFlashUntil = performance.now() + 280;
        setStatus('klax.missStatus', {
          misses: event.misses,
          limit: event.limit
        });
        dirty = true;
      } else if (event.type === 'place') {
        setStatus('klax.placeStatus', {
          color: event.color,
          column: event.col + 1
        });
        dirty = true;
      } else if (event.type === 'clear') {
        const colors = new Map();
        event.lines.forEach((line) => {
          line.cells.forEach(([col, row]) => {
            colors.set(`${col},${row}`, line.color);
          });
        });
        event.cells.forEach(([col, row]) => {
          spawnBurst(col, row, colors.has(`${col},${row}`) ? colors.get(`${col},${row}`) : 0);
        });
        const [centerCol, centerRow] = effectCenter(event.cells);
        spawnPopup(centerCol, centerRow, `+${event.points}`);
        if (event.cascade > 1) {
          setStatus('klax.cascadeStatus', { cascade: event.cascade, points: event.points });
        } else {
          setStatus('klax.clearStatus', { points: event.points });
        }
        dirty = true;
      } else if (event.type === 'wave') {
        state.banner = {
          title: format(t('klax.bannerWave'), { wave: event.next }),
          sub: format(t('klax.bannerBonus'), { wave: event.completed, bonus: event.bonus }),
          until: performance.now() + 1500
        };
        setStatus('klax.waveStatus', {
          wave: event.next,
          goalType: state.game.goal.type,
          count: state.game.goal.count
        });
        dirty = true;
      } else if (event.type === 'advance') {
        dirty = true;
      } else if (event.type === 'lost') {
        syncBest();
        setStatus(event.reason === 'board' ? 'klax.lostBoardStatus' : 'klax.lostMissStatus');
        dirty = true;
        showOverlay = true;
      }
    });
    if (dirty) {
      updateHUD();
    }
    if (showOverlay) {
      renderOverlay();
    }
  }

  function updateEffects(dt) {
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 220 * dt;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.popups.forEach((popup) => {
      popup.y -= 26 * dt;
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
    if (state.banner && performance.now() >= state.banner.until) {
      state.banner = null;
    }
  }

  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.25);
    state.lastTime = now;
    if (state.game.phase === 'playing') {
      state.accumulator += delta;
      let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 120) {
        const events = Core.update(state.game, FIXED_STEP);
        if (events.length) {
          handleEvents(events);
        }
        state.accumulator -= FIXED_STEP;
        steps += 1;
      }
      if (steps >= 120) {
        state.accumulator = 0;
      }
    }
    updateEffects(delta);
    draw();
    window.requestAnimationFrame(frame);
  }

  function startGame() {
    state.game = Core.create();
    Core.start(state.game);
    state.status = null;
    state.particles = [];
    state.popups = [];
    state.banner = null;
    state.chuteFlashUntil = 0;
    state.paddleFlashUntil = 0;
    state.overlayShown = false;
    state.accumulator = 0;
    state.lastTime = performance.now();
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function doThrow() {
    const result = Core.throwTile(state.game);
    if (!result.ok) {
      setStatus(`klax.error.${result.error}`);
      renderStatus();
      return;
    }
    handleEvents(result.events);
  }

  leftButton.addEventListener('click', () => {
    Core.movePaddle(state.game, -1);
    canvas.focus({ preventScroll: true });
  });

  rightButton.addEventListener('click', () => {
    Core.movePaddle(state.game, 1);
    canvas.focus({ preventScroll: true });
  });

  throwButton.addEventListener('click', () => {
    doThrow();
    canvas.focus({ preventScroll: true });
  });

  newButton.addEventListener('click', startGame);
  overlayNext.addEventListener('click', startGame);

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
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      event.preventDefault();
      Core.movePaddle(state.game, -1);
    } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      event.preventDefault();
      Core.movePaddle(state.game, 1);
    } else if (event.key === ' ' || event.key === 'Enter') {
      if (target && target.closest && target.closest('button, a')) {
        return;
      }
      event.preventDefault();
      doThrow();
    }
  });

  document.addEventListener('languagechange', () => {
    const active = document.activeElement;
    updateHUD();
    renderOverlay();
    if (active && active.id === 'lang-toggle') {
      if (state.game.phase === 'playing') {
        canvas.focus({ preventScroll: true });
      } else {
        overlayNext.focus({ preventScroll: true });
      }
    }
  });

  window.addEventListener('resize', setupCanvas);

  setupCanvas();
  updateHUD();
  renderOverlay();
  window.requestAnimationFrame(frame);

  window.KlaxGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
