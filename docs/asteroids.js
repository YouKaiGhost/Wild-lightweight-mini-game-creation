(function () {
  const Core = window.AsteroidsCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('asteroids-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('asteroids-overlay');
  const overlayTitle = document.getElementById('asteroids-overlay-title');
  const overlayText = document.getElementById('asteroids-overlay-text');
  const overlayNew = document.getElementById('asteroids-overlay-new');
  const statusDot = document.getElementById('asteroids-status-dot');
  const statusText = document.getElementById('asteroids-status-text');
  const scoreEl = document.getElementById('asteroids-score');
  const bestEl = document.getElementById('asteroids-best');
  const livesEl = document.getElementById('asteroids-lives');
  const leftButton = document.getElementById('asteroids-left');
  const rightButton = document.getElementById('asteroids-right');
  const thrustButton = document.getElementById('asteroids-thrust');
  const fireButton = document.getElementById('asteroids-fire');
  const pauseButton = document.getElementById('asteroids-pause');
  const newButton = document.getElementById('asteroids-new');

  const STORAGE_KEY = 'wlmg-asteroids-best';
  const W = Core.W;
  const H = Core.H;
  const STARS = [];
  let starSeed = 92821;
  for (let index = 0; index < 94; index += 1) {
    starSeed = (starSeed * 16807) % 2147483647;
    const x = (starSeed / 2147483647) * W;
    starSeed = (starSeed * 16807) % 2147483647;
    const y = (starSeed / 2147483647) * H;
    starSeed = (starSeed * 16807) % 2147483647;
    STARS.push({
      x,
      y,
      r: 0.5 + (starSeed / 2147483647) * 1.5,
      phase: (starSeed / 2147483647) * Math.PI * 2
    });
  }

  const state = {
    core: Core.create(),
    best: loadBest(),
    paused: false,
    newBest: false,
    overlayShown: false,
    lastScore: 0,
    input: { left: false, right: false, thrust: false, fire: false },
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

  function activeRocks() {
    return Core.activeAsteroids(state.core).length;
  }

  function statusMessage() {
    if (state.paused) {
      return t('asteroids.pausedStatus');
    }
    if (state.core.phase === 'over') {
      return t('asteroids.gameOverStatus');
    }
    if (state.core.phase === 'waveclear') {
      return t('asteroids.waveClearStatus');
    }
    if (state.core.phase === 'ready') {
      return t('asteroids.readyStatus');
    }
    return format(t('asteroids.runningStatus'), {
      wave: state.core.wave,
      rocks: activeRocks()
    });
  }

  function updateHUD() {
    const score = state.core.score;
    const shownBest = state.best === null ? score : Math.max(state.best, score);
    scoreEl.textContent = String(score);
    bestEl.textContent = shownBest > 0 ? String(shownBest) : '—';
    livesEl.textContent = String(state.core.lives);
    statusDot.className = `asteroids-status-dot ${state.paused ? 'paused' : state.core.phase}`;
    statusText.textContent = statusMessage();
    pauseButton.textContent = state.paused ? t('asteroids.resume') : t('asteroids.pause');
    pauseButton.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
    pauseButton.disabled = !(state.core.phase === 'running' || state.core.phase === 'waveclear');
    canvas.setAttribute('aria-busy', state.paused ? 'true' : 'false');
  }

  function renderOverlay() {
    if (state.core.phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }

    const best = state.best === null ? '—' : String(state.best);
    overlayTitle.textContent = state.newBest ? t('asteroids.newBestTitle') : t('asteroids.gameOverTitle');
    overlayText.textContent = format(
      t(state.newBest ? 'asteroids.newBestText' : 'asteroids.overText'),
      { score: state.core.score, best, wave: state.core.wave }
    );
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNew.focus({ preventScroll: true });
    }
  }

  function syncBest() {
    if (state.core.score > (state.best === null ? 0 : state.best)) {
      state.best = state.core.score;
      state.newBest = true;
      saveBest();
    }
  }

  function newGame() {
    state.core = Core.create();
    state.paused = false;
    state.newBest = false;
    state.overlayShown = false;
    state.lastScore = 0;
    state.input.left = false;
    state.input.right = false;
    state.input.thrust = false;
    state.input.fire = false;
    syncBest();
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function togglePause() {
    if (state.core.phase !== 'running' && state.core.phase !== 'waveclear') {
      return;
    }
    state.paused = !state.paused;
    state.input.left = false;
    state.input.right = false;
    state.input.thrust = false;
    state.input.fire = false;
    updateHUD();
    draw();
    if (!state.paused) {
      canvas.focus({ preventScroll: true });
    }
  }

  function setInput(name, active) {
    if (state.paused && active) {
      return;
    }
    state.input[name] = active;
    if (active && state.core.phase === 'ready') {
      Core.start(state.core);
      updateHUD();
    }
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#050b18');
    sky.addColorStop(0.6, '#071329');
    sky.addColorStop(1, '#0b1b33');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W * 0.42, H * 0.36, 30, W * 0.5, H * 0.5, 430);
    glow.addColorStop(0, 'rgba(101, 229, 239, 0.08)');
    glow.addColorStop(0.5, 'rgba(84, 167, 217, 0.03)');
    glow.addColorStop(1, 'rgba(5, 11, 24, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    STARS.forEach((star) => {
      const alpha = 0.3 + 0.42 * (0.5 + 0.5 * Math.sin(state.clock * 1.2 + star.phase));
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(231, 244, 255, ${alpha})`;
      ctx.fill();
    });

    ctx.strokeStyle = 'rgba(101, 229, 239, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 210, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawAsteroids() {
    state.core.asteroids.forEach((asteroid) => {
      if (asteroid.gone) {
        return;
      }
      ctx.save();
      ctx.translate(asteroid.x, asteroid.y);
      ctx.rotate(asteroid.angle);
      ctx.beginPath();
      asteroid.shape.forEach((radius, index) => {
        const angle = (index / asteroid.shape.length) * Math.PI * 2;
        const px = Math.cos(angle) * asteroid.radius * radius;
        const py = Math.sin(angle) * asteroid.radius * radius;
        if (index === 0) {
          ctx.moveTo(px, py);
        } else {
          ctx.lineTo(px, py);
        }
      });
      ctx.closePath();
      const fill = ctx.createRadialGradient(
        -asteroid.radius * 0.25,
        -asteroid.radius * 0.3,
        2,
        0,
        0,
        asteroid.radius
      );
      fill.addColorStop(0, '#b8c6da');
      fill.addColorStop(0.42, '#7e90a8');
      fill.addColorStop(1, '#39465c');
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = '#d4e4f2';
      ctx.lineWidth = asteroid.size === 1 ? 1.5 : 2;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(24, 34, 53, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(
        -asteroid.radius * 0.15,
        asteroid.radius * 0.08,
        asteroid.radius * 0.16,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawBullets() {
    ctx.save();
    state.core.bullets.forEach((bullet) => {
      ctx.fillStyle = '#fff8c9';
      ctx.shadowColor = 'rgba(246, 211, 101, 0.9)';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawShip() {
    const ship = state.core.ship;
    if (state.core.phase === 'ready') {
      // The ship is visible while waiting, but does not move.
    }
    if (state.core.phase !== 'ready' && ship.invuln > 0 && Math.floor(state.clock * 15) % 2 === 0) {
      return;
    }
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    ctx.strokeStyle = '#c7f36b';
    ctx.fillStyle = 'rgba(199, 243, 107, 0.13)';
    ctx.lineWidth = 2.2;
    ctx.shadowColor = 'rgba(199, 243, 107, 0.55)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-13, -12);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#65e5ef';
    ctx.fillRect(-2, -1, 4, 2);

    if (state.input.thrust && state.core.phase === 'running' && Math.random() > 0.25) {
      ctx.fillStyle = '#f6d365';
      ctx.shadowColor = 'rgba(246, 211, 101, 0.8)';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-20 - Math.random() * 8, 0);
      ctx.lineTo(-8, 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBanner() {
    let text = '';
    if (state.paused) {
      text = t('asteroids.pausedStatus');
    } else if (state.core.phase === 'waveclear') {
      text = t('asteroids.waveClearStatus');
    }
    if (!text) {
      return;
    }
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 30px "DejaVu Sans", sans-serif';
    const width = ctx.measureText(text).width + 44;
    ctx.fillStyle = 'rgba(4, 12, 25, 0.86)';
    ctx.fillRect(W / 2 - width / 2, H * 0.45 - 32, width, 64);
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - width / 2, H * 0.45 - 32, width, 64);
    ctx.fillStyle = '#65e5ef';
    ctx.fillText(text, W / 2, H * 0.45 + 1);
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
    drawAsteroids();
    drawBullets();
    drawShip();
    drawBanner();
    drawVignette();
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const pixelsW = Math.round(W * dpr);
    const pixelsH = Math.round(H * dpr);
    if (canvas.width !== pixelsW || canvas.height !== pixelsH) {
      canvas.width = pixelsW;
      canvas.height = pixelsH;
    }
    draw();
  }

  function stepPhysics(dt) {
    if (state.paused) {
      return;
    }
    const beforePhase = state.core.phase;
    const beforeScore = state.core.score;
    const result = Core.update(state.core, dt, state.input);
    if (state.core.score !== beforeScore || state.core.score !== state.lastScore) {
      state.lastScore = state.core.score;
      syncBest();
      updateHUD();
    }
    if (state.core.phase !== beforePhase) {
      updateHUD();
      renderOverlay();
    }
    if (result.gameOver) {
      renderOverlay();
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
    updateHUD();
    draw();
    window.requestAnimationFrame(frame);
  }

  function bindHold(button, name) {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      setInput(name, true);
      if (button.setPointerCapture) {
        button.setPointerCapture(event.pointerId);
      }
      canvas.focus({ preventScroll: true });
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((eventName) => {
      button.addEventListener(eventName, () => setInput(name, false));
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        setInput(name, true);
        window.setTimeout(() => setInput(name, false), 120);
      }
    });
  }

  bindHold(leftButton, 'left');
  bindHold(rightButton, 'right');
  bindHold(thrustButton, 'thrust');
  bindHold(fireButton, 'fire');

  pauseButton.addEventListener('click', togglePause);
  newButton.addEventListener('click', newGame);
  overlayNew.addEventListener('click', newGame);

  canvas.addEventListener('pointerdown', (event) => {
    if (state.paused || state.core.phase === 'over') {
      return;
    }
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    Core.fire(state.core);
    updateHUD();
    draw();
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'a') {
      event.preventDefault();
      setInput('left', true);
      return;
    }
    if (key === 'arrowright' || key === 'd') {
      event.preventDefault();
      setInput('right', true);
      return;
    }
    if (key === 'arrowup' || key === 'w') {
      event.preventDefault();
      setInput('thrust', true);
      return;
    }
    if (event.code === 'Space') {
      if (target && target.tagName === 'BUTTON') {
        return;
      }
      event.preventDefault();
      if (!event.repeat) {
        setInput('fire', true);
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

  document.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'a') {
      setInput('left', false);
    } else if (key === 'arrowright' || key === 'd') {
      setInput('right', false);
    } else if (key === 'arrowup' || key === 'w') {
      setInput('thrust', false);
    } else if (event.code === 'Space') {
      setInput('fire', false);
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderOverlay();
    draw();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.core.phase === 'running' && !state.paused) {
      state.paused = true;
      state.input.left = false;
      state.input.right = false;
      state.input.thrust = false;
      state.input.fire = false;
      updateHUD();
      draw();
    }
  });

  window.addEventListener('blur', () => {
    state.input.left = false;
    state.input.right = false;
    state.input.thrust = false;
    state.input.fire = false;
  });

  window.addEventListener('resize', setupCanvas);

  setupCanvas();
  updateHUD();
  renderOverlay();
  window.requestAnimationFrame(frame);
})();
