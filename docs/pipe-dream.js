(function () {
  const Core = window.PipeDreamCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('pipe-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const previewCanvas = document.getElementById('pipe-current-canvas');
  const previewCtx = previewCanvas ? previewCanvas.getContext('2d') : null;
  const overlay = document.getElementById('pipe-overlay');
  const overlayTitle = document.getElementById('pipe-overlay-title');
  const overlayText = document.getElementById('pipe-overlay-text');
  const overlayNext = document.getElementById('pipe-overlay-next');
  const statusDot = document.getElementById('pipe-status-dot');
  const statusText = document.getElementById('pipe-status-text');
  const timeEl = document.getElementById('pipe-time');
  const pipesEl = document.getElementById('pipe-pipes');
  const levelEl = document.getElementById('pipe-level');
  const queueLeftEl = document.getElementById('pipe-queue-left');
  const rotateButton = document.getElementById('pipe-rotate');
  const undoButton = document.getElementById('pipe-undo');
  const startButton = document.getElementById('pipe-start');
  const pauseButton = document.getElementById('pipe-pause');
  const newButton = document.getElementById('pipe-new');

  const W = 720;
  const H = 720;
  const CELL = 80;
  const GRID_X = 80;
  const GRID_Y = 80;
  const N = Core.N;
  const E = Core.E;
  const S = Core.S;
  const W_DIR = Core.W;
  const DIRS = [N, E, S, W_DIR];
  const DELTAS = {
    [N]: { row: -1, col: 0 },
    [E]: { row: 0, col: 1 },
    [S]: { row: 1, col: 0 },
    [W_DIR]: { row: 0, col: -1 }
  };
  const MASKS = [N, E, S, W_DIR];

  const state = {
    core: Core.create(0),
    paused: false,
    overlayShown: false,
    cursor: { row: 3, col: 1 },
    cursorVisible: false,
    dpr: 1,
    clock: 0
  };

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return `${minutes}:${String(rest).padStart(2, '0')}`;
  }

  function cellCenter(row, col) {
    return {
      x: GRID_X + CELL / 2 + col * CELL,
      y: GRID_Y + CELL / 2 + row * CELL
    };
  }

  function statusMessage() {
    if (state.paused) {
      return t('pipe.pausedStatus');
    }
    if (state.core.phase === 'won') {
      return t('pipe.wonStatus');
    }
    if (state.core.phase === 'lost') {
      return t('pipe.lostStatus');
    }
    if (state.core.phase === 'flowing') {
      return t('pipe.flowingStatus');
    }
    if (state.core.phase === 'ready') {
      return t('pipe.readyStatus');
    }
    return format(t('pipe.playingStatus'), {
      level: state.core.levelIndex + 1,
      pipes: state.core.history.length,
      time: formatTime(state.core.timeLeft)
    });
  }

  function renderHUD() {
    timeEl.textContent = formatTime(state.core.timeLeft);
    pipesEl.textContent = String(state.core.history.length);
    levelEl.textContent = `${state.core.levelIndex + 1} / ${Core.LEVELS.length}`;
    queueLeftEl.textContent = format(t('pipe.queueLeft'), {
      count: Core.piecesLeft(state.core)
    });
    statusDot.className = `pipe-status-dot ${state.paused ? 'paused' : state.core.phase}`;
    statusText.textContent = statusMessage();
    const active = !state.paused && (state.core.phase === 'ready' || state.core.phase === 'playing');
    rotateButton.disabled = !active || Core.currentMask(state.core) === null;
    undoButton.disabled = !active || state.core.history.length === 0;
    startButton.disabled = !active || state.core.history.length === 0;
    pauseButton.disabled = state.core.phase !== 'playing';
    pauseButton.textContent = state.paused ? t('pipe.resume') : t('pipe.pause');
    pauseButton.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
    startButton.textContent = t('pipe.startFlow');
    canvas.setAttribute('aria-busy', state.paused || state.core.phase === 'flowing' ? 'true' : 'false');
    drawPreview();
  }

  function renderOverlay() {
    const phase = state.core.phase;
    if (phase !== 'won' && phase !== 'lost') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }

    if (phase === 'won') {
      overlayTitle.textContent = state.core.levelIndex === Core.LEVELS.length - 1
        ? t('pipe.finishTitle')
        : t('pipe.wonTitle');
      overlayText.textContent = format(t('pipe.wonText'), {
        level: state.core.levelIndex + 1,
        pipes: state.core.history.length,
        time: formatTime(state.core.timeLeft)
      });
      overlayNext.textContent = state.core.levelIndex === Core.LEVELS.length - 1
        ? t('pipe.playAgain')
        : t('pipe.nextLevel');
    } else {
      overlayTitle.textContent = t('pipe.lostTitle');
      overlayText.textContent = t('pipe.lostText');
      overlayNext.textContent = t('pipe.retryLevel');
    }

    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function loadLevel(index) {
    state.core = Core.create(index);
    state.paused = false;
    state.overlayShown = false;
    state.cursor = { row: 3, col: 1 };
    state.cursorVisible = false;
    renderHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function placeAt(row, col) {
    if (state.paused || (state.core.phase !== 'ready' && state.core.phase !== 'playing')) {
      return false;
    }
    state.cursor = { row, col };
    state.cursorVisible = true;
    const placed = Core.place(state.core, row, col);
    if (placed) {
      renderHUD();
      draw();
      canvas.focus({ preventScroll: true });
    }
    return placed;
  }

  function rotate() {
    if (state.paused || !Core.rotateCurrent(state.core)) {
      return;
    }
    renderHUD();
    draw();
  }

  function undo() {
    if (state.paused || !Core.undo(state.core)) {
      return;
    }
    renderHUD();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function startFlow() {
    if (state.paused || !Core.startFlow(state.core)) {
      return;
    }
    renderHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function overlayAction() {
    if (state.core.phase === 'won') {
      if (state.core.levelIndex >= Core.LEVELS.length - 1) {
        loadLevel(0);
      } else {
        loadLevel(state.core.levelIndex + 1);
      }
      return;
    }
    if (state.core.phase === 'lost') {
      loadLevel(state.core.levelIndex);
    }
  }

  function newGame() {
    loadLevel(state.core.levelIndex);
  }

  function togglePause() {
    if (state.core.phase !== 'playing') {
      return;
    }
    state.paused = !state.paused;
    renderHUD();
    draw();
    if (!state.paused) {
      canvas.focus({ preventScroll: true });
    }
  }

  function drawRoundedRect(x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#061c22');
    sky.addColorStop(0.6, '#07242c');
    sky.addColorStop(1, '#041116');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, 420);
    glow.addColorStop(0, 'rgba(101, 229, 239, 0.12)');
    glow.addColorStop(0.55, 'rgba(84, 167, 217, 0.04)');
    glow.addColorStop(1, 'rgba(4, 17, 22, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(101, 229, 239, 0.1)';
    ctx.lineWidth = 1;
    for (let index = 0; index <= Core.SIZE; index += 1) {
      const offset = GRID_X + index * CELL;
      ctx.beginPath();
      ctx.moveTo(offset, GRID_Y);
      ctx.lineTo(offset, GRID_Y + CELL * Core.SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(GRID_X, GRID_Y + index * CELL);
      ctx.lineTo(GRID_X + CELL * Core.SIZE, GRID_Y + index * CELL);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(101, 229, 239, 0.25)';
    ctx.lineWidth = 2;
    drawRoundedRect(GRID_X - 8, GRID_Y - 8, CELL * Core.SIZE + 16, CELL * Core.SIZE + 16, 18);
    ctx.stroke();
  }

  function drawCell(row, col) {
    const center = cellCenter(row, col);
    const source = Core.isSource(row, col);
    const sink = Core.isSink(row, col);
    const mask = source ? Core.SOURCE_MASK : (sink ? Core.SINK_MASK : state.core.grid[row][col]);
    const current = state.cursor.row === row && state.cursor.col === col && state.cursorVisible;

    ctx.save();
    ctx.fillStyle = source
      ? 'rgba(101, 229, 239, 0.13)'
      : (sink ? 'rgba(246, 211, 101, 0.12)' : 'rgba(255, 255, 255, 0.025)');
    ctx.fillRect(GRID_X + col * CELL + 3, GRID_Y + row * CELL + 3, CELL - 6, CELL - 6);

    if (current) {
      ctx.strokeStyle = 'rgba(246, 211, 101, 0.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(GRID_X + col * CELL + 4, GRID_Y + row * CELL + 4, CELL - 8, CELL - 8);
    }

    if (mask) {
      drawPipe(center.x, center.y, mask, source || sink ? '#65e5ef' : '#d7a45f', 1);
    }

    if (source) {
      ctx.fillStyle = '#65e5ef';
      ctx.beginPath();
      ctx.moveTo(GRID_X - 28, center.y);
      ctx.lineTo(GRID_X - 14, center.y - 8);
      ctx.lineTo(GRID_X - 14, center.y + 8);
      ctx.closePath();
      ctx.fill();
    }
    if (sink) {
      ctx.strokeStyle = '#f6d365';
      ctx.lineWidth = 3;
      ctx.strokeRect(GRID_X + CELL * Core.SIZE - 2, center.y - 8, 10, 16);
    }
    ctx.restore();
  }

  function drawPipe(cx, cy, mask, color, scale) {
    const arm = 40 * scale;
    const width = 12 * scale;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = width + 5;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
    DIRS.forEach((dir) => {
      if (!(mask & dir)) {
        return;
      }
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + DELTAS[dir].col * arm, cy + DELTAS[dir].row * arm);
      ctx.stroke();
    });

    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    DIRS.forEach((dir) => {
      if (!(mask & dir)) {
        return;
      }
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + DELTAS[dir].col * arm, cy + DELTAS[dir].row * arm);
      ctx.stroke();
    });

    ctx.lineWidth = 2.5 * scale;
    ctx.strokeStyle = 'rgba(255, 247, 211, 0.5)';
    DIRS.forEach((dir) => {
      if (!(mask & dir)) {
        return;
      }
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + DELTAS[dir].col * arm, cy + DELTAS[dir].row * arm);
      ctx.stroke();
    });

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, 7.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFlow() {
    if (!state.core.flow || state.core.flowIndex < 0) {
      return;
    }
    const visible = state.core.flow.slice(0, state.core.flowIndex + 1);
    if (visible.length < 1) {
      return;
    }
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.78)';
    ctx.shadowColor = 'rgba(101, 229, 239, 0.9)';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 4;
    ctx.beginPath();
    visible.forEach((cell, index) => {
      const center = cellCenter(cell.row, cell.col);
      if (index === 0) {
        ctx.moveTo(center.x, center.y);
      } else {
        ctx.lineTo(center.x, center.y);
      }
    });
    ctx.stroke();
    const last = visible[visible.length - 1];
    const center = cellCenter(last.row, last.col);
    ctx.fillStyle = '#d8ffff';
    ctx.beginPath();
    ctx.arc(center.x, center.y, 5 + Math.sin(state.clock * 10) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCurrentPreview() {
    if (!previewCtx) {
      return;
    }
    previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    previewCtx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    previewCtx.beginPath();
    previewCtx.arc(40, 40, 35, 0, Math.PI * 2);
    previewCtx.fill();
    const mask = Core.currentMask(state.core);
    if (mask === null) {
      return;
    }
    // Use the main drawing helper with the preview context by temporarily drawing here.
    const arm = 28;
    const width = 9;
    previewCtx.save();
    previewCtx.lineCap = 'round';
    previewCtx.lineWidth = width + 4;
    previewCtx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    DIRS.forEach((dir) => {
      if (!(mask & dir)) return;
      previewCtx.beginPath();
      previewCtx.moveTo(40, 40);
      previewCtx.lineTo(40 + DELTAS[dir].col * arm, 40 + DELTAS[dir].row * arm);
      previewCtx.stroke();
    });
    previewCtx.lineWidth = width;
    previewCtx.strokeStyle = '#d7a45f';
    DIRS.forEach((dir) => {
      if (!(mask & dir)) return;
      previewCtx.beginPath();
      previewCtx.moveTo(40, 40);
      previewCtx.lineTo(40 + DELTAS[dir].col * arm, 40 + DELTAS[dir].row * arm);
      previewCtx.stroke();
    });
    previewCtx.fillStyle = '#d7a45f';
    previewCtx.beginPath();
    previewCtx.arc(40, 40, 5, 0, Math.PI * 2);
    previewCtx.fill();
    previewCtx.restore();
  }

  function drawPreview() {
    drawCurrentPreview();
  }

  function drawBanner() {
    if (!state.paused) {
      return;
    }
    const text = t('pipe.pausedStatus');
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 30px "DejaVu Sans", sans-serif';
    const width = ctx.measureText(text).width + 44;
    ctx.fillStyle = 'rgba(4, 17, 22, 0.86)';
    ctx.fillRect(W / 2 - width / 2, H * 0.46 - 32, width, 64);
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - width / 2, H * 0.46 - 32, width, 64);
    ctx.fillStyle = '#65e5ef';
    ctx.fillText(text, W / 2, H * 0.46 + 1);
    ctx.restore();
  }

  function drawVignette() {
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 620);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.3)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    for (let row = 0; row < Core.SIZE; row += 1) {
      for (let col = 0; col < Core.SIZE; col += 1) {
        drawCell(row, col);
      }
    }
    drawFlow();
    drawBanner();
    drawVignette();
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const pixels = Math.round(W * dpr);
    if (canvas.width !== pixels || canvas.height !== pixels) {
      canvas.width = pixels;
      canvas.height = pixels;
    }
    draw();
  }

  function stepPhysics(dt) {
    if (state.paused) {
      return;
    }
    const beforePhase = state.core.phase;
    const beforeTimer = state.core.timeLeft;
    const result = Core.update(state.core, dt);
    if (state.core.phase !== beforePhase) {
      renderHUD();
      renderOverlay();
    } else if (state.core.phase === 'playing' && Math.floor(beforeTimer) !== Math.floor(state.core.timeLeft)) {
      renderHUD();
    }
    if (result.flowStarted) {
      renderHUD();
    }
  }

  function cellFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * W;
    const y = ((event.clientY - rect.top) / rect.height) * H;
    const col = Math.floor((x - GRID_X) / CELL);
    const row = Math.floor((y - GRID_Y) / CELL);
    if (row < 0 || row >= Core.SIZE || col < 0 || col >= Core.SIZE) {
      return null;
    }
    return { row, col };
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    const cell = cellFromEvent(event);
    if (!cell) {
      return;
    }
    state.cursor = cell;
    state.cursorVisible = true;
    if (cell.row >= 0 && cell.col >= 0) {
      placeAt(cell.row, cell.col);
      draw();
    }
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      event.preventDefault();
      if (state.paused) {
        return;
      }
      state.cursor.row = Math.max(0, Math.min(Core.SIZE - 1, state.cursor.row + (key === 'arrowdown' ? 1 : key === 'arrowup' ? -1 : 0)));
      state.cursor.col = Math.max(0, Math.min(Core.SIZE - 1, state.cursor.col + (key === 'arrowright' ? 1 : key === 'arrowleft' ? -1 : 0)));
      state.cursorVisible = true;
      draw();
      return;
    }
    if (event.code === 'Space') {
      if (target && target.tagName === 'BUTTON') {
        return;
      }
      event.preventDefault();
      placeAt(state.cursor.row, state.cursor.col);
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      rotate();
      return;
    }
    if (key === 'u' && !event.repeat) {
      event.preventDefault();
      undo();
      return;
    }
    if (key === 'enter') {
      if (target && target.tagName === 'BUTTON') {
        return;
      }
      event.preventDefault();
      startFlow();
      return;
    }
    if (key === 'p' && !event.repeat) {
      event.preventDefault();
      togglePause();
    }
  });

  rotateButton.addEventListener('click', rotate);
  undoButton.addEventListener('click', undo);
  startButton.addEventListener('click', startFlow);
  pauseButton.addEventListener('click', togglePause);
  newButton.addEventListener('click', newGame);
  overlayNext.addEventListener('click', overlayAction);

  document.addEventListener('languagechange', () => {
    renderHUD();
    renderOverlay();
    draw();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.core.phase === 'playing' && !state.paused) {
      state.paused = true;
      renderHUD();
      draw();
    }
  });

  window.addEventListener('resize', setupCanvas);

  setupCanvas();
  renderHUD();
  renderOverlay();
  window.requestAnimationFrame(function frame(now) {
    const delta = Math.min(0.1, Math.max(0, (now - (frame.last || now)) / 1000));
    frame.last = now;
    state.clock += delta;
    let accumulator = frame.accumulator || 0;
    accumulator = Math.min(accumulator + delta, 0.2);
    let steps = 0;
    const fixed = 1 / 120;
    while (accumulator >= fixed && steps < 20) {
      stepPhysics(fixed);
      accumulator -= fixed;
      steps += 1;
    }
    frame.accumulator = accumulator;
    draw();
    window.requestAnimationFrame(frame);
  });
})();
