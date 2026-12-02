(function () {
  const Core = window.MarbleCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('marble-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('marble-overlay');
  const overlayTitle = document.getElementById('marble-overlay-title');
  const overlayText = document.getElementById('marble-overlay-text');
  const overlayNext = document.getElementById('marble-overlay-next');
  const statusDot = document.getElementById('marble-status-dot');
  const statusText = document.getElementById('marble-status-text');
  const scoreEl = document.getElementById('marble-score');
  const bestEl = document.getElementById('marble-best');
  const livesEl = document.getElementById('marble-lives');
  const tiltButtons = Array.from(document.querySelectorAll('.marble-tilt'));
  const newButton = document.getElementById('marble-new');

  const STORAGE_KEY = 'wlmg-marble-best';
  const W = Core.W;
  const H = Core.H;
  const state = {
    core: Core.create(0),
    best: loadBest(),
    overlayShown: false,
    input: { left: false, right: false, up: false, down: false },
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
    const total = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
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

  function statusMessage() {
    if (state.core.phase === 'over') {
      return t('marble.gameOverStatus');
    }
    if (state.core.phase === 'won') {
      return t('marble.wonStatus');
    }
    if (state.core.phase === 'levelclear') {
      return t('marble.levelClearStatus');
    }
    if (state.core.phase === 'ready') {
      return t('marble.readyStatus');
    }
    return format(t('marble.runningStatus'), {
      level: state.core.levelIndex + 1,
      total: Core.LEVELS.length,
      time: formatTime(state.core.timeLeft)
    });
  }

  function updateHUD() {
    const score = state.core.score;
    const shownBest = state.best === null ? score : Math.max(state.best, score);
    scoreEl.textContent = String(score);
    bestEl.textContent = shownBest > 0 ? String(shownBest) : '—';
    livesEl.textContent = String(state.core.lives);
    statusDot.className = `marble-status-dot ${state.core.phase}`;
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
      overlayTitle.textContent = t('marble.levelClearTitle');
      overlayText.textContent = format(t('marble.levelClearText'), {
        score: state.core.score,
        time: formatTime(state.core.timeLeft)
      });
      overlayNext.textContent = t('marble.nextLevel');
    } else if (phase === 'won') {
      overlayTitle.textContent = t('marble.wonTitle');
      overlayText.textContent = format(t('marble.wonText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('marble.playAgain');
    } else {
      overlayTitle.textContent = t('marble.overTitle');
      overlayText.textContent = format(t('marble.overText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best,
        level: state.core.levelIndex + 1
      });
      overlayNext.textContent = t('marble.newGame');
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
    state.input.left = false;
    state.input.right = false;
    state.input.up = false;
    state.input.down = false;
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
    state.input.left = false;
    state.input.right = false;
    state.input.up = false;
    state.input.down = false;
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

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#111a2a');
    bg.addColorStop(0.6, '#0a111d');
    bg.addColorStop(1, '#060a12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(101, 229, 239, 0.1)';
    ctx.lineWidth = 1;
    for (let offset = -H; offset < W + H; offset += 48) {
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.lineTo(offset + H, H);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(offset, H);
      ctx.lineTo(offset + H, 0);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.fillRect(30, 30, 660, 660);
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 30, 660, 660);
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

  function drawWall(wall) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    roundedRect(ctx, wall.x + 6, wall.y + 9, wall.w, wall.h, 7);
    ctx.fill();

    const face = ctx.createLinearGradient(wall.x, wall.y, wall.x, wall.y + wall.h);
    face.addColorStop(0, '#4e7182');
    face.addColorStop(1, '#253a48');
    ctx.fillStyle = face;
    roundedRect(ctx, wall.x, wall.y, wall.w, wall.h, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(189, 235, 241, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = 'rgba(198, 242, 245, 0.2)';
    roundedRect(ctx, wall.x + 3, wall.y + 3, wall.w - 6, Math.min(7, wall.h * 0.25), 4);
    ctx.fill();
    ctx.restore();
  }

  function drawSlope(slope) {
    ctx.save();
    const gradient = ctx.createLinearGradient(slope.x, slope.y, slope.x + slope.w, slope.y + slope.h);
    gradient.addColorStop(0, 'rgba(246, 211, 101, 0.18)');
    gradient.addColorStop(1, 'rgba(246, 211, 101, 0.04)');
    ctx.fillStyle = gradient;
    roundedRect(ctx, slope.x, slope.y, slope.w, slope.h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(246, 211, 101, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const ax = slope.ax;
    const ay = slope.ay;
    const length = Math.hypot(ax, ay) || 1;
    const dx = (ax / length) * 18;
    const dy = (ay / length) * 18;
    ctx.translate(slope.x + slope.w / 2, slope.y + slope.h / 2);
    ctx.strokeStyle = 'rgba(246, 211, 101, 0.62)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-dx, -dy);
    ctx.lineTo(dx, dy);
    ctx.lineTo(dx - 6, dy - 2);
    ctx.moveTo(dx, dy);
    ctx.lineTo(dx + 2, dy - 6);
    ctx.stroke();
    ctx.restore();
  }

  function drawHole(hole) {
    ctx.save();
    ctx.fillStyle = '#020407';
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, hole.r + 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, hole.r * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawGoal() {
    const goal = state.core.goal;
    const pulse = 1 + Math.sin(state.clock * 3) * 0.08;
    ctx.save();
    ctx.translate(goal.x, goal.y);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = 'rgba(199, 243, 107, 0.75)';
    ctx.shadowBlur = 24;
    ctx.strokeStyle = '#c7f36b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(199, 243, 107, 0.18)';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c7f36b';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawStart() {
    const start = state.core.start;
    ctx.save();
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(start.x, start.y, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawMarble() {
    const ball = state.core.ball;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 4, ball.y + 7, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    const body = ctx.createRadialGradient(ball.x - 6, ball.y - 7, 2, ball.x, ball.y, 18);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.25, '#d7f5ff');
    body.addColorStop(0.6, '#78b7d1');
    body.addColorStop(1, '#315d77');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, Core.RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(222, 253, 255, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.ellipse(ball.x - 5, ball.y - 6, 4, 6, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawVignette() {
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 620);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    state.core.slopes.forEach(drawSlope);
    state.core.holes.forEach(drawHole);
    drawStart();
    drawGoal();
    state.core.walls.forEach(drawWall);
    drawMarble();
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
    const beforeScore = state.core.score;
    Core.update(state.core, dt, state.input);
    if (state.core.score !== beforeScore) {
      syncBest();
    }
    if (state.core.phase !== beforePhase || state.core.lives !== beforeLives) {
      renderOverlay();
    }
    updateHUD();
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
    updateHUD();
    draw();
    window.requestAnimationFrame(frame);
  }

  const keyMap = {
    arrowleft: 'left',
    a: 'left',
    arrowright: 'right',
    d: 'right',
    arrowup: 'up',
    w: 'up',
    arrowdown: 'down',
    s: 'down'
  };

  function setInput(name, active) {
    state.input[name] = active;
  }

  function bindTilt(button) {
    const direction = button.dataset.dir;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      setInput(direction, true);
      if (button.setPointerCapture) {
        button.setPointerCapture(event.pointerId);
      }
      canvas.focus({ preventScroll: true });
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((eventName) => {
      button.addEventListener(eventName, () => setInput(direction, false));
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        setInput(direction, true);
        window.setTimeout(() => setInput(direction, false), 140);
      }
    });
  }

  tiltButtons.forEach(bindTilt);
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
    if (keyMap[key]) {
      event.preventDefault();
      setInput(keyMap[key], true);
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      newGame();
    }
  });

  document.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (keyMap[key]) {
      setInput(keyMap[key], false);
    }
  });

  window.addEventListener('blur', () => {
    state.input.left = false;
    state.input.right = false;
    state.input.up = false;
    state.input.down = false;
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
