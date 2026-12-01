(function () {
  const Core = window.DinoCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('dino-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('dino-overlay');
  const overlayTitle = document.getElementById('dino-overlay-title');
  const overlayText = document.getElementById('dino-overlay-text');
  const overlayNew = document.getElementById('dino-overlay-new');
  const statusDot = document.getElementById('dino-status-dot');
  const statusText = document.getElementById('dino-status-text');
  const scoreEl = document.getElementById('dino-score');
  const bestEl = document.getElementById('dino-best');
  const speedEl = document.getElementById('dino-speed');
  const jumpButton = document.getElementById('dino-jump');
  const duckButton = document.getElementById('dino-duck');
  const newGameButton = document.getElementById('dino-new');

  const STORAGE_KEY = 'wlmg-dino-best';
  const W = Core.W;
  const H = Core.H;
  const GROUND = Core.GROUND_Y;
  const CLOUDS = [
    { x: 90, y: 104, scale: 1.1 },
    { x: 330, y: 62, scale: 0.75 },
    { x: 570, y: 126, scale: 0.9 },
    { x: 710, y: 78, scale: 0.58 }
  ];

  const state = {
    core: Core.create(),
    best: loadBest(),
    inputDuck: false,
    newBest: false,
    overlayShown: false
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

  function padScore(value) {
    return String(value).padStart(5, '0');
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, '#f9f4e8');
    sky.addColorStop(0.65, '#eee7d7');
    sky.addColorStop(1, '#e0d8c5');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, GROUND);

    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = '#f3d36a';
    ctx.beginPath();
    ctx.arc(672, 96, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.arc(672, 96, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const offset = state.core.distance * 0.035;
    CLOUDS.forEach((cloud) => {
      const span = W + 180;
      const x = ((cloud.x - offset) % span + span) % span - 90;
      const y = cloud.y;
      const s = cloud.scale;
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = '#fffdf6';
      ctx.beginPath();
      ctx.ellipse(x, y, 34 * s, 12 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 32 * s, y + 2 * s, 24 * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 28 * s, y + 3 * s, 20 * s, 8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    const hillOffset = (state.core.distance * 0.055) % 320;
    ctx.fillStyle = 'rgba(98, 143, 105, 0.24)';
    ctx.beginPath();
    ctx.moveTo(-hillOffset, GROUND);
    for (let index = -1; index < 5; index += 1) {
      const base = index * 320 - hillOffset;
      ctx.quadraticCurveTo(base + 80, 382, base + 170, GROUND);
      ctx.quadraticCurveTo(base + 250, 405, base + 320, GROUND);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(47, 107, 79, 0.3)';
    ctx.beginPath();
    ctx.moveTo(0, GROUND);
    for (let index = -1; index < 5; index += 1) {
      const base = index * 260 - ((state.core.distance * 0.11) % 260);
      ctx.quadraticCurveTo(base + 70, 398, base + 140, GROUND);
      ctx.quadraticCurveTo(base + 200, 423, base + 260, GROUND);
    }
    ctx.closePath();
    ctx.fill();

    const ground = ctx.createLinearGradient(0, GROUND, 0, H);
    ground.addColorStop(0, '#2f6b4f');
    ground.addColorStop(1, '#173d2b');
    ctx.fillStyle = ground;
    ctx.fillRect(0, GROUND, W, H - GROUND);

    ctx.fillStyle = 'rgba(247, 241, 227, 0.12)';
    const dashOffset = state.core.distance % 96;
    for (let x = -dashOffset; x < W; x += 96) {
      ctx.fillRect(x, GROUND + 24, 34, 3);
      ctx.fillRect(x + 48, GROUND + 58, 18, 2);
    }

    ctx.fillStyle = 'rgba(247, 241, 227, 0.22)';
    for (let x = 40 - (state.core.distance % 240); x < W; x += 240) {
      ctx.fillRect(x, GROUND + 38, 7, 5);
      ctx.fillRect(x + 120, GROUND + 80, 10, 4);
    }

    ctx.strokeStyle = 'rgba(31, 42, 36, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, GROUND);
    ctx.lineTo(W, GROUND);
    ctx.stroke();
  }

  function drawScoreboard() {
    const best = state.best === null ? state.core.score : Math.max(state.best, state.core.score);
    ctx.save();
    ctx.textAlign = 'right';
    ctx.font = '700 22px "DejaVu Sans Mono", monospace';
    ctx.fillStyle = 'rgba(31, 42, 36, 0.52)';
    ctx.fillText(`HI ${padScore(best)}   ${padScore(state.core.score)}`, W - 24, 42);
    ctx.restore();
  }

  function drawDino() {
    const dino = state.core.dino;
    const x = Core.DINO_X;
    const base = GROUND - dino.y;
    const ink = '#1f2a24';
    const paper = '#f7f1e3';
    const running = state.core.phase === 'running';
    const airborne = !dino.onGround;
    const pose = dino.ducking ? 'duck' : (airborne ? 'jump' : 'run');

    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    ctx.ellipse(x + 26, GROUND + 3, airborne ? 20 : 30, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#07170f';
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = ink;

    if (pose === 'duck') {
      ctx.fillRect(x - 10, base - 22, 18, 8);
      ctx.fillRect(x + 4, base - 30, 44, 20);
      ctx.fillRect(x + 40, base - 39, 30, 20);
      ctx.fillRect(x + 62, base - 32, 13, 10);
      ctx.fillStyle = paper;
      ctx.fillRect(x + 56, base - 35, 5, 5);
      ctx.fillStyle = ink;
      ctx.fillRect(x + 57, base - 34, 2, 2);
      ctx.fillRect(x + 66, base - 24, 8, 2);
      ctx.fillRect(x + 12, base - 12, 7, 12);
      ctx.fillRect(x + 34, base - 12, 7, 12);
      ctx.fillRect(x + 8, base - 4, 14, 4);
      ctx.fillRect(x + 32, base - 4, 13, 4);
    } else {
      const step = running && !airborne && Math.floor(state.core.time * 12) % 2 === 0;
      ctx.fillRect(x - 12, base - 32, 20, 8);
      ctx.fillRect(x - 18, base - 27, 12, 6);
      ctx.fillRect(x + 6, base - 50, 38, 34);
      ctx.fillRect(x + 30, base - 62, 30, 22);
      ctx.fillRect(x + 56, base - 54, 16, 13);
      ctx.fillRect(x + 70, base - 51, 8, 5);
      ctx.fillStyle = paper;
      ctx.fillRect(x + 53, base - 58, 5, 5);
      ctx.fillStyle = ink;
      ctx.fillRect(x + 54, base - 57, 2, 2);
      ctx.fillRect(x + 64, base - 45, 10, 2);
      ctx.fillRect(x + 36, base - 33, 12, 5);
      if (airborne) {
        ctx.fillRect(x + 14, base - 14, 9, 10);
        ctx.fillRect(x + 34, base - 14, 9, 10);
        ctx.fillRect(x + 10, base - 6, 14, 4);
        ctx.fillRect(x + 32, base - 6, 13, 4);
      } else if (step) {
        ctx.fillRect(x + 14, base - 18, 9, 16);
        ctx.fillRect(x + 34, base - 12, 9, 12);
        ctx.fillRect(x + 8, base - 4, 18, 4);
        ctx.fillRect(x + 32, base - 4, 16, 4);
      } else {
        ctx.fillRect(x + 14, base - 12, 9, 12);
        ctx.fillRect(x + 34, base - 18, 9, 16);
        ctx.fillRect(x + 10, base - 4, 17, 4);
        ctx.fillRect(x + 32, base - 4, 18, 4);
      }
    }
  }

  function drawCactus(obstacle) {
    const base = GROUND - obstacle.bottom;
    const x = obstacle.x;
    const width = obstacle.w;
    const height = obstacle.h;
    const dark = '#24573f';
    const green = '#4b9971';
    const positions = obstacle.type === 'cactusCluster'
      ? [0.18, 0.5, 0.8]
      : [0.5];
    const scale = obstacle.type === 'cactusCluster' ? 0.78 : 1;

    positions.forEach((ratio, index) => {
      const trunkWidth = (index === 1 ? 12 : 9) * scale;
      const trunkHeight = height * (index === 1 ? 1 : 0.82);
      const trunkX = x + width * ratio - trunkWidth / 2;
      const top = base - trunkHeight;
      ctx.fillStyle = dark;
      ctx.fillRect(trunkX, top, trunkWidth, trunkHeight);
      ctx.fillStyle = green;
      ctx.fillRect(trunkX + 2, top + 2, trunkWidth - 4, trunkHeight - 2);

      ctx.fillStyle = dark;
      const armY = top + trunkHeight * 0.45;
      ctx.fillRect(trunkX - 10 * scale, armY, 10 * scale, 5 * scale);
      ctx.fillRect(trunkX - 10 * scale, armY - 14 * scale, 5 * scale, 17 * scale);
      ctx.fillRect(trunkX + trunkWidth, armY - 4, 10 * scale, 5 * scale);
      ctx.fillRect(trunkX + trunkWidth + 5 * scale, armY - 18 * scale, 5 * scale, 17 * scale);

      ctx.fillStyle = green;
      ctx.fillRect(trunkX - 8 * scale, armY + 1, 8 * scale, 2 * scale);
      ctx.fillRect(trunkX - 7 * scale, armY - 12 * scale, 2 * scale, 12 * scale);
      ctx.fillRect(trunkX + trunkWidth + 1, armY - 2, 8 * scale, 2 * scale);
      ctx.fillRect(trunkX + trunkWidth + 7 * scale, armY - 15 * scale, 2 * scale, 12 * scale);
    });
  }

  function drawBird(obstacle) {
    const base = GROUND - obstacle.bottom;
    const x = obstacle.x;
    const flap = Math.sin(state.core.time * 15 + x) > 0;
    const ink = '#1f2a24';
    const paper = '#f7f1e3';
    const orange = '#e4572e';

    ctx.fillStyle = ink;
    ctx.fillRect(x + 12, base - 24, 30, 15);
    ctx.fillRect(x + 38, base - 30, 15, 13);
    ctx.fillRect(x + 52, base - 26, 9, 5);
    ctx.fillRect(x + 6, base - 20, 14, 6);
    ctx.fillRect(x + 24, base - 36, 20, 6);
    if (flap) {
      ctx.fillRect(x + 18, base - 44, 18, 5);
      ctx.fillRect(x + 24, base - 48, 9, 5);
    } else {
      ctx.fillRect(x + 18, base - 14, 19, 6);
      ctx.fillRect(x + 26, base - 8, 8, 4);
    }
    ctx.fillStyle = paper;
    ctx.fillRect(x + 44, base - 27, 4, 4);
    ctx.fillStyle = orange;
    ctx.fillRect(x + 58, base - 25, 5, 3);
  }

  function drawObstacles() {
    state.core.obstacles.forEach((obstacle) => {
      if (obstacle.kind === 'bird') {
        drawBird(obstacle);
      } else {
        drawCactus(obstacle);
      }
    });
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    drawBackground();
    drawObstacles();
    drawDino();
    drawScoreboard();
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
    if (state.core.phase === 'over') {
      return t('dino.gameOverStatus');
    }
    if (state.core.phase === 'running') {
      return t('dino.running');
    }
    return t('dino.ready');
  }

  function updateHUD() {
    const score = state.core.score;
    const shownBest = state.best === null ? score : Math.max(state.best, score);
    scoreEl.textContent = String(score);
    bestEl.textContent = shownBest > 0 ? String(shownBest) : '—';
    speedEl.textContent = `${(state.core.speed / Core.BASE_SPEED).toFixed(1)}×`;
    statusDot.className = `dino-status-dot ${state.core.phase}`;
    statusText.textContent = statusMessage();
  }

  function renderOverlay() {
    if (state.core.phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }

    const best = state.best === null ? '—' : String(state.best);
    overlayTitle.textContent = state.newBest ? t('dino.newBestTitle') : t('dino.gameOverTitle');
    overlayText.textContent = format(
      t(state.newBest ? 'dino.newBestText' : 'dino.overText'),
      { score: state.core.score, best }
    );
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNew.focus({ preventScroll: true });
    }
  }

  function endGame() {
    if (state.core.phase === 'over' && state.overlayShown) {
      return;
    }
    state.newBest = state.core.score > 0
      && (state.best === null || state.core.score > state.best);
    if (state.newBest) {
      state.best = state.core.score;
      saveBest();
    }
    state.overlayShown = false;
    updateHUD();
    renderOverlay();
  }

  function jump() {
    if (state.core.phase === 'over') {
      return;
    }
    Core.jump(state.core);
    state.inputDuck = false;
    updateHUD();
  }

  function setDuck(active) {
    state.inputDuck = active;
    Core.setDuck(state.core, active && state.core.dino.onGround);
  }

  function newGame() {
    state.core = Core.create();
    state.inputDuck = false;
    state.newBest = false;
    state.overlayShown = false;
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus();
  }

  function update(dt) {
    Core.setDuck(state.core, state.inputDuck);
    const result = Core.update(state.core, dt);
    if (result.gameOver) {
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

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.focus();
    jump();
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName)) {
      return;
    }
    const key = event.key.toLowerCase();
    if (event.code === 'Space' || key === 'arrowup' || key === 'w') {
      event.preventDefault();
      if (!event.repeat) {
        jump();
      }
      return;
    }
    if (key === 'arrowdown' || key === 's') {
      event.preventDefault();
      if (!event.repeat) {
        setDuck(true);
      }
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      newGame();
    }
  });

  document.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'arrowdown' || key === 's') {
      event.preventDefault();
      setDuck(false);
    }
  });

  window.addEventListener('blur', () => {
    setDuck(false);
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderOverlay();
    draw();
  });

  window.addEventListener('resize', setupCanvas);

  jumpButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    jump();
  });
  jumpButton.addEventListener('click', () => {
    // Keyboard activation on the button.
    if (document.activeElement === jumpButton) {
      jump();
    }
  });

  duckButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    setDuck(true);
    if (duckButton.setPointerCapture) {
      duckButton.setPointerCapture(event.pointerId);
    }
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => {
    duckButton.addEventListener(name, () => setDuck(false));
  });
  duckButton.addEventListener('click', (event) => {
    if (event.detail === 0) {
      setDuck(!state.inputDuck);
    }
  });

  newGameButton.addEventListener('click', newGame);
  overlayNew.addEventListener('click', newGame);

  setupCanvas();
  updateHUD();
  renderOverlay();
  window.requestAnimationFrame(frame);
})();
