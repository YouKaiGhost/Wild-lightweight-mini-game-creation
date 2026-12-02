(function () {
  const Core = window.FroggerCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('frogger-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('frogger-overlay');
  const overlayTitle = document.getElementById('frogger-overlay-title');
  const overlayText = document.getElementById('frogger-overlay-text');
  const overlayNext = document.getElementById('frogger-overlay-next');
  const statusDot = document.getElementById('frogger-status-dot');
  const statusText = document.getElementById('frogger-status-text');
  const scoreEl = document.getElementById('frogger-score');
  const bestEl = document.getElementById('frogger-best');
  const livesEl = document.getElementById('frogger-lives');
  const hopButtons = Array.from(document.querySelectorAll('.frogger-hop'));
  const newButton = document.getElementById('frogger-new');

  const STORAGE_KEY = 'wlmg-frogger-best';
  const W = Core.W;
  const H = Core.H;
  const STEP = Core.CELL;

  const state = {
    core: Core.create(0),
    best: loadBest(),
    overlayShown: false,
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
    if (state.core.score > (state.best === null ? 0 : state.best)) {
      state.best = state.core.score;
      saveBest();
    }
  }

  function homeCount() {
    return state.core.homes.filter(Boolean).length;
  }

  function statusMessage() {
    if (state.core.phase === 'over') {
      return t('frogger.gameOverStatus');
    }
    if (state.core.phase === 'won') {
      return t('frogger.wonStatus');
    }
    if (state.core.phase === 'levelclear') {
      return t('frogger.levelClearStatus');
    }
    if (state.core.phase === 'ready') {
      return t('frogger.readyStatus');
    }
    return format(t('frogger.runningStatus'), {
      level: state.core.levelIndex + 1,
      total: 3,
      homes: homeCount()
    });
  }

  function updateHUD() {
    const score = state.core.score;
    const shownBest = state.best === null ? score : Math.max(state.best, score);
    scoreEl.textContent = String(score);
    bestEl.textContent = shownBest > 0 ? String(shownBest) : '—';
    livesEl.textContent = String(state.core.lives);
    statusDot.className = `frogger-status-dot ${state.core.phase}`;
    statusText.textContent = statusMessage();
    canvas.setAttribute('aria-busy', state.core.phase === 'levelclear' || state.core.phase === 'won' || state.core.phase === 'over' ? 'true' : 'false');
  }

  function renderOverlay() {
    const phase = state.core.phase;
    if (phase !== 'levelclear' && phase !== 'won' && phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }

    if (phase === 'levelclear') {
      overlayTitle.textContent = t('frogger.levelClearTitle');
      overlayText.textContent = format(t('frogger.levelClearText'), {
        score: state.core.score,
        homes: homeCount()
      });
      overlayNext.textContent = t('frogger.nextLevel');
    } else if (phase === 'won') {
      overlayTitle.textContent = t('frogger.wonTitle');
      overlayText.textContent = format(t('frogger.wonText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('frogger.playAgain');
    } else {
      overlayTitle.textContent = t('frogger.gameOverTitle');
      overlayText.textContent = format(t('frogger.overText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best,
        level: state.core.levelIndex + 1
      });
      overlayNext.textContent = t('frogger.newGame');
    }

    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function newGame() {
    state.core = Core.create(0);
    state.overlayShown = false;
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function nextLevel() {
    if (!Core.nextLevel(state.core)) {
      return;
    }
    state.overlayShown = false;
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function overlayAction() {
    if (state.core.phase === 'levelclear') {
      nextLevel();
    } else {
      newGame();
    }
  }

  function hop(direction) {
    if (state.core.phase !== 'ready' && state.core.phase !== 'playing') {
      return;
    }
    const beforePhase = state.core.phase;
    const result = Core.move(state.core, direction);
    if (!result.moved) {
      return;
    }
    syncBest();
    updateHUD();
    if (state.core.phase !== beforePhase
      || state.core.phase === 'levelclear'
      || state.core.phase === 'won'
      || state.core.phase === 'over') {
      renderOverlay();
    }
    draw();
    canvas.focus({ preventScroll: true });
  }

  function roundedRect(context, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + width, y, x + width, y + height, r);
    context.arcTo(x + width, y + height, x, y + height, r);
    context.arcTo(x, y + height, x, y, r);
    context.arcTo(x, y, x + width, y, r);
    context.closePath();
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#12382b');
    sky.addColorStop(0.5, '#0b2119');
    sky.addColorStop(1, '#06130e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Top and bottom banks.
    ctx.fillStyle = '#2f6b4f';
    ctx.fillRect(0, Core.TOP, W, STEP);
    ctx.fillRect(0, Core.TOP + 12 * STEP, W, STEP);
    ctx.fillStyle = 'rgba(199, 243, 107, 0.08)';
    for (let x = 0; x < W; x += 24) {
      ctx.fillRect(x, Core.TOP + 12 * STEP + 12, 12, 3);
    }

    // Water rows.
    for (let row = 1; row <= 5; row += 1) {
      const y = Core.TOP + row * STEP;
      const water = ctx.createLinearGradient(0, y, 0, y + STEP);
      water.addColorStop(0, '#0b4b73');
      water.addColorStop(0.5, '#11688b');
      water.addColorStop(1, '#0a4267');
      ctx.fillStyle = water;
      ctx.fillRect(0, y, W, STEP);
      ctx.strokeStyle = 'rgba(137, 226, 248, 0.16)';
      ctx.lineWidth = 1.5;
      for (let wave = 0; wave < 5; wave += 1) {
        const offset = ((wave * 37 + state.clock * 18) % 120) - 60;
        ctx.beginPath();
        ctx.moveTo(offset, y + 12 + wave * 7);
        ctx.lineTo(offset + 30, y + 12 + wave * 7);
        ctx.stroke();
      }
    }

    // Median and start bank.
    const medianY = Core.TOP + 6 * STEP;
    ctx.fillStyle = '#245c40';
    ctx.fillRect(0, medianY, W, STEP);
    ctx.strokeStyle = 'rgba(199, 243, 107, 0.22)';
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(0, medianY + STEP);
    ctx.lineTo(W, medianY + STEP);
    ctx.stroke();
    ctx.setLineDash([]);

    // Road.
    const roadY = Core.TOP + 7 * STEP;
    ctx.fillStyle = '#1c2328';
    ctx.fillRect(0, roadY, W, 5 * STEP);
    ctx.strokeStyle = 'rgba(247, 241, 227, 0.16)';
    ctx.lineWidth = 1;
    for (let row = 7; row < 12; row += 1) {
      const y = Core.TOP + row * STEP;
      ctx.setLineDash([16, 14]);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(199, 243, 107, 0.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, Core.TOP, W, 13 * STEP);
  }

  function drawHome(index) {
    const x = Core.colX(Core.HOMES[index]);
    const y = Core.rowY(0);
    const filled = state.core.homes[index];
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = filled ? '#8fbf55' : 'rgba(246, 211, 101, 0.2)';
    ctx.strokeStyle = filled ? '#c7f36b' : 'rgba(246, 211, 101, 0.62)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (filled) {
      ctx.fillStyle = '#1e3b2a';
      ctx.beginPath();
      ctx.arc(-6, -2, 3, 0, Math.PI * 2);
      ctx.arc(6, -2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e3b2a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 3, 8, 0.1, Math.PI - 0.1);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255, 248, 214, 0.86)';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLog(object, row) {
    const y = Core.rowY(row) - 15;
    const gradient = ctx.createLinearGradient(0, y, 0, y + 30);
    gradient.addColorStop(0, '#b77a3d');
    gradient.addColorStop(1, '#7a4a20');
    ctx.fillStyle = gradient;
    roundedRect(ctx, object.x, y, object.width, 30, 10);
    ctx.fill();
    ctx.strokeStyle = '#5b3418';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 220, 167, 0.32)';
    ctx.lineWidth = 1;
    for (let ring = 18; ring < object.width; ring += 28) {
      ctx.beginPath();
      ctx.moveTo(object.x + ring, y + 6);
      ctx.lineTo(object.x + ring, y + 24);
      ctx.stroke();
    }
  }

  function drawCar(object, row) {
    const y = Core.rowY(row) - 13;
    const body = ctx.createLinearGradient(0, y, 0, y + 26);
    body.addColorStop(0, object.color);
    body.addColorStop(1, '#8d3f45');
    ctx.fillStyle = body;
    roundedRect(ctx, object.x, y, object.width, 26, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(13, 20, 26, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(220, 249, 255, 0.75)';
    roundedRect(ctx, object.x + 10, y + 5, Math.max(10, object.width * 0.22), 8, 3);
    ctx.fill();
    ctx.fillStyle = '#11181d';
    ctx.beginPath();
    ctx.arc(object.x + 13, y + 28, 5, 0, Math.PI * 2);
    ctx.arc(object.x + object.width - 13, y + 28, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawLanes() {
    state.core.lanes.forEach((lane) => {
      lane.objects.forEach((object) => {
        if (lane.type === 'log') {
          drawLog(object, lane.row);
        } else {
          drawCar(object, lane.row);
        }
      });
    });
  }

  function drawFrog(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (state.core.invuln > 0) {
      ctx.strokeStyle = 'rgba(246, 211, 101, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 13, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4b8f35';
    ctx.beginPath();
    ctx.ellipse(-13, 6, 8, 5, -0.4, 0, Math.PI * 2);
    ctx.ellipse(13, 6, 8, 5, 0.4, 0, Math.PI * 2);
    ctx.fill();

    const body = ctx.createRadialGradient(-5, -6, 2, 0, 0, 20);
    body.addColorStop(0, '#c7f36b');
    body.addColorStop(0.6, '#7fbf4e');
    body.addColorStop(1, '#4a8b35');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2f6329';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#f7f1e3';
    ctx.beginPath();
    ctx.arc(-6, -8, 5, 0, Math.PI * 2);
    ctx.arc(6, -8, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b2a18';
    ctx.beginPath();
    ctx.arc(-6, -8, 2.3, 0, Math.PI * 2);
    ctx.arc(6, -8, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2f6329';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 1, 7, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayer() {
    if (state.core.phase === 'over') {
      return;
    }
    drawFrog(state.core.player.x, state.core.player.y - 14, 1);
  }

  function drawVignette() {
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 600);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    for (let index = 0; index < Core.HOMES.length; index += 1) {
      drawHome(index);
    }
    drawLanes();
    drawPlayer();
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
    const beforePhase = state.core.phase;
    const beforeLives = state.core.lives;
    Core.update(state.core, dt);
    if (state.core.phase !== beforePhase || state.core.lives !== beforeLives) {
      updateHUD();
      if (state.core.phase !== beforePhase) {
        renderOverlay();
      }
    }
  }

  let lastTime = performance.now();
  let accumulator = 0;
  const FIXED_STEP = 1 / 120;

  function frame(now) {
    const delta = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    state.clock += delta;
    accumulator = Math.min(accumulator + delta, 0.2);
    let steps = 0;
    while (accumulator >= FIXED_STEP && steps < 20) {
      stepPhysics(FIXED_STEP);
      accumulator -= FIXED_STEP;
      steps += 1;
    }
    draw();
    window.requestAnimationFrame(frame);
  }

  function bindHop(button) {
    const direction = button.dataset.dir;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      hop(direction);
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        hop(direction);
      }
    });
  }

  hopButtons.forEach(bindHop);
  newButton.addEventListener('click', newGame);
  overlayNext.addEventListener('click', overlayAction);
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.focus({ preventScroll: true });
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
      hop(map[key]);
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      newGame();
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderOverlay();
    draw();
  });

  window.addEventListener('resize', setupCanvas);

  setupCanvas();
  updateHUD();
  renderOverlay();
  window.requestAnimationFrame(frame);
})();
