(function () {
  const Core = window.PacmanCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('pacman-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('pacman-overlay');
  const overlayTitle = document.getElementById('pacman-overlay-title');
  const overlayText = document.getElementById('pacman-overlay-text');
  const overlayNew = document.getElementById('pacman-overlay-new');
  const statusDot = document.getElementById('pacman-status-dot');
  const statusText = document.getElementById('pacman-status-text');
  const scoreEl = document.getElementById('pacman-score');
  const bestEl = document.getElementById('pacman-best');
  const livesEl = document.getElementById('pacman-lives');
  const newGameButton = document.getElementById('pacman-new');
  const pauseButton = document.getElementById('pacman-pause');
  const modeRunButton = document.getElementById('pacman-mode-run');
  const modeStepButton = document.getElementById('pacman-mode-step');
  const ghostMinusButton = document.getElementById('pacman-ghost-minus');
  const ghostPlusButton = document.getElementById('pacman-ghost-plus');
  const ghostCountEl = document.getElementById('pacman-ghost-count');
  const dpadButtons = Array.from(document.querySelectorAll('.pacman-dpad [data-dir]'));

  const STORAGE_KEY = 'wlmg-pacman-best';
  const SETTINGS_KEY = 'wlmg-pacman-settings';
  const W = Core.W;
  const H = Core.H;
  const CELL = Core.CELL;
  const mazeLayer = document.createElement('canvas');
  mazeLayer.width = W;
  mazeLayer.height = H;
  const mazeCtx = mazeLayer.getContext('2d');

  const state = {
    core: null,
    settings: loadSettings(),
    best: loadBest(),
    newBest: false,
    overlayShown: false,
    paused: false,
    swipe: null
  };
  state.core = Core.create(state.settings);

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

  function loadSettings() {
    const defaults = { ghostCount: 4, controlMode: 'continuous' };
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (!parsed) {
        return defaults;
      }
      const count = Number(parsed.ghostCount);
      return {
        ghostCount: Number.isInteger(count) ? Math.max(0, Math.min(Core.GHOST_STARTS.length, count)) : 4,
        controlMode: parsed.controlMode === 'step' ? 'step' : 'continuous'
      };
    } catch (error) {
      return defaults;
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
    } catch (error) {
      // The game still runs if storage is unavailable.
    }
  }

  function renderSettings() {
    const count = state.settings.ghostCount;
    ghostCountEl.textContent = String(count);
    ghostMinusButton.disabled = count <= 0;
    ghostPlusButton.disabled = count >= Core.GHOST_STARTS.length;
    [modeRunButton, modeStepButton].forEach((button) => {
      const active = button.dataset.mode === state.settings.controlMode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function setControlMode(mode) {
    state.settings.controlMode = mode === 'step' ? 'step' : 'continuous';
    saveSettings();
    Core.setControlMode(state.core, state.settings.controlMode);
    renderSettings();
    updateHUD();
  }

  function changeGhosts(delta) {
    const next = Math.max(0, Math.min(Core.GHOST_STARTS.length, state.settings.ghostCount + delta));
    if (next === state.settings.ghostCount) {
      return;
    }
    state.settings.ghostCount = next;
    saveSettings();
    newGame();
  }

  function togglePause() {
    if (state.core.phase !== 'running' && !state.paused) {
      return;
    }
    state.paused = !state.paused;
    state.swipe = null;
    updateHUD();
    draw();
  }

  function isWallCell(row, col) {
    if (row < 0 || row >= Core.ROWS || col < 0 || col >= Core.COLS) {
      return true;
    }
    return Core.MAZE[row][col] === '#';
  }

  function paintMaze() {
    mazeCtx.clearRect(0, 0, W, H);

    const background = mazeCtx.createLinearGradient(0, 0, W, H);
    background.addColorStop(0, '#061522');
    background.addColorStop(0.55, '#081d2f');
    background.addColorStop(1, '#06131e');
    mazeCtx.fillStyle = background;
    mazeCtx.fillRect(0, 0, W, H);

    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let col = 0; col < Core.COLS; col += 1) {
        if (Core.MAZE[row][col] !== '#') {
          continue;
        }
        mazeCtx.fillStyle = 'rgba(35, 91, 173, 0.24)';
        mazeCtx.fillRect(col * CELL, row * CELL, CELL, CELL);
      }
    }

    mazeCtx.save();
    mazeCtx.strokeStyle = 'rgba(84, 151, 255, 0.94)';
    mazeCtx.lineWidth = 2.2;
    mazeCtx.lineCap = 'round';
    mazeCtx.shadowColor = 'rgba(46, 126, 255, 0.62)';
    mazeCtx.shadowBlur = 7;
    mazeCtx.beginPath();

    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let col = 0; col < Core.COLS; col += 1) {
        if (Core.MAZE[row][col] !== '#') {
          continue;
        }
        const x = col * CELL;
        const y = row * CELL;
        if (!isWallCell(row - 1, col)) {
          mazeCtx.moveTo(x + 1, y + 1);
          mazeCtx.lineTo(x + CELL - 1, y + 1);
        }
        if (!isWallCell(row + 1, col)) {
          mazeCtx.moveTo(x + 1, y + CELL - 1);
          mazeCtx.lineTo(x + CELL - 1, y + CELL - 1);
        }
        if (!isWallCell(row, col - 1)) {
          mazeCtx.moveTo(x + 1, y + 1);
          mazeCtx.lineTo(x + 1, y + CELL - 1);
        }
        if (!isWallCell(row, col + 1)) {
          mazeCtx.moveTo(x + CELL - 1, y + 1);
          mazeCtx.lineTo(x + CELL - 1, y + CELL - 1);
        }
      }
    }
    mazeCtx.stroke();

    mazeCtx.shadowBlur = 0;
    mazeCtx.strokeStyle = 'rgba(84, 151, 255, 0.42)';
    mazeCtx.lineWidth = 2;
    mazeCtx.strokeRect(1, 1, W - 2, H - 2);
    mazeCtx.restore();
  }

  function drawPellets() {
    state.core.grid.forEach((row, rowIndex) => {
      row.forEach((cell, colIndex) => {
        if (cell !== '.' && cell !== 'o') {
          return;
        }
        const x = (colIndex + 0.5) * CELL;
        const y = (rowIndex + 0.5) * CELL;
        if (cell === '.') {
          ctx.beginPath();
          ctx.arc(x, y, 2.4, 0, Math.PI * 2);
          ctx.fillStyle = '#f7e6b0';
          ctx.fill();
        } else {
          const pulse = 1 + 0.15 * Math.sin(state.core.time * 6);
          ctx.save();
          ctx.shadowColor = 'rgba(246, 211, 101, 0.8)';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(x, y, 6 * pulse, 0, Math.PI * 2);
          ctx.fillStyle = '#f6d365';
          ctx.fill();
          ctx.restore();
        }
      });
    });
  }

  function drawEntityPosition(entity) {
    const position = Core.entityPosition(entity);
    return {
      x: (position.col + 0.5) * CELL,
      y: (position.row + 0.5) * CELL
    };
  }

  function drawPacman() {
    const player = state.core.player;
    const point = drawEntityPosition(player);
    const radius = CELL * 0.41;
    const mouth = 0.16 + 0.1 * Math.abs(Math.sin(state.core.time * 10));
    const dir = player.dir || player.desiredDir || Core.DIRS.left;
    const angle = Math.atan2(dir.r, dir.c);

    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, mouth * Math.PI, (2 - mouth) * Math.PI);
    ctx.closePath();
    ctx.fillStyle = '#ffe066';
    ctx.fill();
    ctx.shadowColor = 'rgba(246, 211, 101, 0.55)';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = 'rgba(255, 245, 184, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(point.x - 1, point.y - radius * 0.5, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = '#4b3b08';
    ctx.fill();
  }

  function drawGhost(ghost) {
    if (!ghost.active) {
      return;
    }
    const point = drawEntityPosition(ghost);
    const width = CELL * 0.66;
    const height = CELL * 0.66;
    const left = point.x - width / 2;
    const right = point.x + width / 2;
    const top = point.y - height * 0.52;
    const bottom = point.y + height * 0.5;
    const frightened = state.core.powerTimer > 0;
    const flashing = frightened && state.core.powerTimer < 2
      && Math.floor(state.core.time * 8) % 2 === 0;
    const color = frightened
      ? (flashing ? '#f7f1e3' : '#315bd8')
      : Core.GHOST_COLORS[ghost.type];

    ctx.save();
    ctx.shadowColor = frightened ? 'rgba(49, 91, 216, 0.35)' : 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(left, bottom);
    ctx.lineTo(left, point.y - height * 0.1);
    ctx.quadraticCurveTo(left, top, point.x, top);
    ctx.quadraticCurveTo(right, top, right, point.y - height * 0.1);
    ctx.lineTo(right, bottom);
    ctx.lineTo(point.x + width * 0.25, bottom - height * 0.18);
    ctx.lineTo(point.x, bottom);
    ctx.lineTo(point.x - width * 0.25, bottom - height * 0.18);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();

    if (frightened) {
      ctx.fillStyle = flashing ? '#315bd8' : '#f7f1e3';
      ctx.beginPath();
      ctx.arc(point.x - width * 0.18, point.y - height * 0.08, 2.2, 0, Math.PI * 2);
      ctx.arc(point.x + width * 0.18, point.y - height * 0.08, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = flashing ? '#315bd8' : '#f7f1e3';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(point.x - width * 0.22, point.y + height * 0.18);
      ctx.lineTo(point.x - width * 0.08, point.y + height * 0.1);
      ctx.lineTo(point.x + width * 0.06, point.y + height * 0.18);
      ctx.lineTo(point.x + width * 0.2, point.y + height * 0.1);
      ctx.stroke();
      return;
    }

    const dir = ghost.dir || { r: 0, c: 1 };
    const eyeOffsetX = dir.c * 1.8;
    const eyeOffsetY = dir.r * 1.8;
    ctx.fillStyle = '#f7fbff';
    ctx.beginPath();
    ctx.ellipse(point.x - width * 0.18, point.y - height * 0.08, 3.6, 4.4, 0, 0, Math.PI * 2);
    ctx.ellipse(point.x + width * 0.18, point.y - height * 0.08, 3.6, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#163258';
    ctx.beginPath();
    ctx.arc(point.x - width * 0.18 + eyeOffsetX, point.y - height * 0.08 + eyeOffsetY, 2.1, 0, Math.PI * 2);
    ctx.arc(point.x + width * 0.18 + eyeOffsetX, point.y - height * 0.08 + eyeOffsetY, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  function roundedRectPath(context, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + r, y);
    context.lineTo(x + width - r, y);
    context.quadraticCurveTo(x + width, y, x + width, y + r);
    context.lineTo(x + width, y + height - r);
    context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    context.lineTo(x + r, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - r);
    context.lineTo(x, y + r);
    context.quadraticCurveTo(x, y, x + r, y);
    context.closePath();
  }

  function drawBanner() {
    let text = '';
    if (state.paused) {
      text = t('pacman.paused');
    } else if (state.core.phase === 'respawning') {
      text = t('pacman.respawning');
    } else if (state.core.phase === 'levelclear') {
      text = t('pacman.levelclear');
    }
    if (!text) {
      return;
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 28px "DejaVu Sans", sans-serif';
    const width = ctx.measureText(text).width + 42;
    ctx.fillStyle = 'rgba(4, 18, 30, 0.82)';
    roundedRectPath(ctx, W / 2 - width / 2, H * 0.5 - 30, width, 60, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(246, 211, 101, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f6d365';
    ctx.fillText(text, W / 2, H * 0.5 + 1);
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(mazeLayer, 0, 0, W, H);

    drawPellets();
    state.core.ghosts.forEach(drawGhost);
    drawPacman();
    drawBanner();
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pixels = Math.round(W * dpr);
    if (canvas.width !== pixels) {
      canvas.width = pixels;
      canvas.height = Math.round(H * dpr);
    }
    draw();
  }

  function statusMessage() {
    if (state.paused) {
      return t('pacman.paused');
    }
    if (state.core.phase === 'over') {
      return t('pacman.gameOverStatus');
    }
    if (state.core.phase === 'levelclear') {
      return t('pacman.levelclear');
    }
    if (state.core.phase === 'respawning') {
      return t('pacman.respawning');
    }
    if (state.core.phase === 'ready') {
      return t('pacman.ready');
    }
    return format(t('pacman.levelStatus'), {
      level: state.core.level,
      pellets: state.core.pelletCount
    });
  }

  function updateHUD() {
    const score = state.core.score;
    const shownBest = state.best === null ? score : Math.max(state.best, score);
    scoreEl.textContent = String(score);
    bestEl.textContent = shownBest > 0 ? String(shownBest) : '—';
    livesEl.textContent = String(state.core.lives);
    statusDot.className = `pacman-status-dot ${state.paused ? 'paused' : state.core.phase}`;
    statusText.textContent = statusMessage();
    pauseButton.textContent = state.paused ? t('pacman.resume') : t('pacman.pause');
    pauseButton.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
    pauseButton.disabled = !(state.core.phase === 'running' || state.paused);
    canvas.setAttribute(
      'aria-busy',
      state.paused || state.core.phase === 'respawning' || state.core.phase === 'levelclear'
        ? 'true'
        : 'false'
    );
  }

  function renderOverlay() {
    if (state.core.phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }

    const best = state.best === null ? '—' : String(state.best);
    overlayTitle.textContent = state.newBest ? t('pacman.newBestTitle') : t('pacman.gameOverTitle');
    overlayText.textContent = format(
      t(state.newBest ? 'pacman.newBestText' : 'pacman.overText'),
      { score: state.core.score, best, level: state.core.level }
    );
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNew.focus({ preventScroll: true });
    }
  }

  function endGame() {
    if (state.core.phase !== 'over' || state.overlayShown) {
      return;
    }
    if (state.core.score > (state.best === null ? 0 : state.best)) {
      state.best = state.core.score;
      state.newBest = true;
      saveBest();
    }
    state.overlayShown = false;
    updateHUD();
    renderOverlay();
  }

  function newGame() {
    state.core = Core.create(state.settings);
    state.newBest = false;
    state.overlayShown = false;
    state.paused = false;
    renderSettings();
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus();
  }

  function setDirection(name) {
    if (state.core.phase === 'over' || state.paused) {
      return;
    }
    Core.setDirection(state.core, name);
    updateHUD();
  }

  function update(dt) {
    if (state.paused) {
      updateHUD();
      return;
    }
    const result = Core.update(state.core, dt);
    if (state.core.score > (state.best === null ? 0 : state.best)) {
      state.best = state.core.score;
      state.newBest = true;
      saveBest();
    }
    if (result.gameOver || (state.core.phase === 'over' && !state.overlayShown)) {
      endGame();
    }
    updateHUD();
  }

  let lastTime = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
    window.requestAnimationFrame(frame);
  }

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    const key = event.key.toLowerCase();
    const map = {
      arrowup: 'up',
      w: 'up',
      arrowdown: 'down',
      s: 'down',
      arrowleft: 'left',
      a: 'left',
      arrowright: 'right',
      d: 'right'
    };
    if (map[key]) {
      event.preventDefault();
      if (!event.repeat) {
        setDirection(map[key]);
      }
      return;
    }
    if (event.code === 'Space' || key === 'enter') {
      if (target && target.tagName === 'BUTTON') {
        return;
      }
      event.preventDefault();
      if (state.core.phase === 'ready') {
        setDirection('left');
      }
      return;
    }
    if (key === 'p' && !event.repeat) {
      event.preventDefault();
      togglePause();
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      newGame();
    }
  });

  dpadButtons.forEach((button) => {
    const direction = button.dataset.dir;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      setDirection(direction);
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        setDirection(direction);
      }
    });
  });

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.focus();
    state.swipe = {
      x: event.clientX,
      y: event.clientY,
      id: event.pointerId
    };
    if (canvas.setPointerCapture) {
      canvas.setPointerCapture(event.pointerId);
    }
  });

  canvas.addEventListener('pointerup', (event) => {
    if (!state.swipe) {
      return;
    }
    const dx = event.clientX - state.swipe.x;
    const dy = event.clientY - state.swipe.y;
    state.swipe = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) {
      if (state.core.phase === 'ready') {
        setDirection('left');
      }
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) {
      setDirection(dx > 0 ? 'right' : 'left');
    } else {
      setDirection(dy > 0 ? 'down' : 'up');
    }
  });

  canvas.addEventListener('pointercancel', () => {
    state.swipe = null;
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderOverlay();
    draw();
  });

  modeRunButton.addEventListener('click', () => setControlMode('continuous'));
  modeStepButton.addEventListener('click', () => setControlMode('step'));
  ghostMinusButton.addEventListener('click', () => changeGhosts(-1));
  ghostPlusButton.addEventListener('click', () => changeGhosts(1));
  pauseButton.addEventListener('click', togglePause);
  newGameButton.addEventListener('click', newGame);
  overlayNew.addEventListener('click', newGame);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.core.phase === 'running' && !state.paused) {
      state.paused = true;
      updateHUD();
      draw();
    }
  });

  paintMaze();
  setupCanvas();
  renderSettings();
  updateHUD();
  renderOverlay();
  window.requestAnimationFrame(frame);
})();
