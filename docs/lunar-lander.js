(function () {
  const Core = window.LunarCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('lunar-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('lunar-overlay');
  const overlayTitle = document.getElementById('lunar-overlay-title');
  const overlayText = document.getElementById('lunar-overlay-text');
  const overlayNext = document.getElementById('lunar-overlay-next');
  const statusDot = document.getElementById('lunar-status-dot');
  const statusText = document.getElementById('lunar-status-text');
  const bestEl = document.getElementById('lunar-best');
  const scoreEl = document.getElementById('lunar-score');
  const fuelEl = document.getElementById('lunar-fuel');
  const livesEl = document.getElementById('lunar-lives');
  const readoutEl = document.getElementById('lunar-readout');
  const controlButtons = Array.from(document.querySelectorAll('.lunar-control'));
  const newButton = document.getElementById('lunar-new');

  const STORAGE_KEY = 'wlmg-lunar-best';
  const W = Core.W;
  const H = Core.H;
  const STARS = [];
  let starSeed = 6619;
  for (let index = 0; index < 96; index += 1) {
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
    core: Core.create(0),
    best: loadBest(),
    overlayShown: false,
    input: { left: false, right: false, thrust: false },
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

  function altitude() {
    const ground = Core.heightAt(state.core, state.core.ship.x);
    return Math.max(0, Math.round(ground - state.core.ship.y));
  }

  function statusMessage() {
    if (state.core.phase === 'over') {
      return t('lunar.overStatus');
    }
    if (state.core.phase === 'won') {
      return t('lunar.wonStatus');
    }
    if (state.core.phase === 'landed') {
      return t('lunar.landedStatus');
    }
    if (state.core.phase === 'crashed') {
      return t('lunar.crashedStatus');
    }
    if (state.core.phase === 'ready') {
      return t('lunar.readyStatus');
    }
    return format(t('lunar.runningStatus'), {
      level: state.core.levelIndex + 1,
      total: Core.LEVELS.length,
      altitude: altitude()
    });
  }

  function updateHUD() {
    const score = state.core.score;
    const shownBest = state.best === null ? score : Math.max(state.best, score);
    scoreEl.textContent = String(score);
    bestEl.textContent = format(t('lunar.bestLine'), {
      best: shownBest > 0 ? String(shownBest) : '—'
    });
    fuelEl.textContent = String(Math.round(state.core.ship.fuel));
    livesEl.textContent = String(state.core.lives);
    readoutEl.textContent = format(t('lunar.readout'), {
      vy: Math.round(Math.abs(state.core.ship.vy)),
      vx: Math.round(Math.abs(state.core.ship.vx))
    });
    statusDot.className = `lunar-status-dot ${state.core.phase}`;
    statusText.textContent = statusMessage();
    canvas.setAttribute('aria-busy', state.core.phase === 'landed' || state.core.phase === 'crashed' || state.core.phase === 'won' || state.core.phase === 'over' ? 'true' : 'false');
  }

  function renderOverlay() {
    const phase = state.core.phase;
    if (phase !== 'landed' && phase !== 'crashed' && phase !== 'won' && phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }

    if (phase === 'landed') {
      overlayTitle.textContent = t('lunar.landedTitle');
      overlayText.textContent = format(t('lunar.landedText'), {
        score: state.core.score,
        fuel: Math.round(state.core.ship.fuel)
      });
      overlayNext.textContent = t('lunar.nextLevel');
    } else if (phase === 'crashed') {
      overlayTitle.textContent = t('lunar.crashedTitle');
      overlayText.textContent = format(t('lunar.crashedText'), {
        lives: state.core.lives
      });
      overlayNext.textContent = t('lunar.retryLevel');
    } else if (phase === 'won') {
      overlayTitle.textContent = t('lunar.wonTitle');
      overlayText.textContent = format(t('lunar.wonText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('lunar.playAgain');
    } else {
      overlayTitle.textContent = t('lunar.overTitle');
      overlayText.textContent = format(t('lunar.overText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('lunar.newGame');
    }

    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function clearInput() {
    state.input.left = false;
    state.input.right = false;
    state.input.thrust = false;
  }

  function newGame() {
    state.core = Core.create(0);
    state.overlayShown = false;
    clearInput();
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
    clearInput();
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function retryLevel() {
    if (!Core.retry(state.core)) {
      return;
    }
    state.overlayShown = false;
    clearInput();
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function overlayAction() {
    if (state.core.phase === 'landed') {
      nextLevel();
    } else if (state.core.phase === 'crashed') {
      retryLevel();
    } else {
      newGame();
    }
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#070b18');
    sky.addColorStop(0.6, '#0d1425');
    sky.addColorStop(1, '#111a29');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const planet = ctx.createRadialGradient(680, 96, 8, 680, 96, 82);
    planet.addColorStop(0, 'rgba(101, 229, 239, 0.26)');
    planet.addColorStop(0.45, 'rgba(84, 167, 217, 0.12)');
    planet.addColorStop(1, 'rgba(84, 167, 217, 0)');
    ctx.fillStyle = planet;
    ctx.beginPath();
    ctx.arc(680, 96, 82, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(680, 96, 58, 0, Math.PI * 2);
    ctx.stroke();

    STARS.forEach((star) => {
      const alpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(state.clock * 1.1 + star.phase));
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(226, 233, 255, ${alpha})`;
      ctx.fill();
    });
  }

  function drawTerrain() {
    const points = state.core.points;
    ctx.beginPath();
    ctx.moveTo(0, H);
    points.forEach((point, index) => {
      if (index === 0) {
        ctx.lineTo(point.x, point.y);
      } else {
        ctx.lineTo(point.x, point.y);
      }
    });
    ctx.lineTo(W, H);
    ctx.closePath();
    const ground = ctx.createLinearGradient(0, 400, 0, H);
    ground.addColorStop(0, '#56656c');
    ground.addColorStop(0.3, '#39474e');
    ground.addColorStop(1, '#1a242a');
    ctx.fillStyle = ground;
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 241, 244, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) {
        ctx.moveTo(point.x, point.y);
      } else {
        ctx.lineTo(point.x, point.y);
      }
    });
    ctx.stroke();

    [[120, 505, 34, 7], [245, 491, 20, 4], [430, 468, 26, 5], [710, 485, 24, 5]].forEach((crater) => {
      ctx.fillStyle = 'rgba(15, 24, 30, 0.46)';
      ctx.beginPath();
      ctx.ellipse(crater[0], crater[1], crater[2], crater[3], 0, 0, Math.PI * 2);
      ctx.fill();
    });

    const pad = state.core.pad;
    ctx.save();
    ctx.shadowColor = 'rgba(199, 243, 107, 0.55)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#9fce57';
    ctx.fillRect(pad.x1 - 8, pad.y - 6, pad.x2 - pad.x1 + 16, 8);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#c7f36b';
    for (let x = pad.x1; x <= pad.x2; x += 22) {
      ctx.beginPath();
      ctx.arc(x, pad.y - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(247, 241, 227, 0.55)';
    ctx.font = '700 10px "DejaVu Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t('lunar.pad'), (pad.x1 + pad.x2) / 2, pad.y - 16);
    ctx.restore();
  }

  function drawShip() {
    const ship = state.core.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    ctx.shadowColor = 'rgba(101, 229, 239, 0.55)';
    ctx.shadowBlur = 12;

    if (state.input.thrust && ship.fuel > 0) {
      ctx.fillStyle = '#f6d365';
      ctx.beginPath();
      ctx.moveTo(-5, 13);
      ctx.lineTo(0, 26 + Math.random() * 10);
      ctx.lineTo(5, 13);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#d6edf2';
    ctx.strokeStyle = '#9de3ea';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(11, 8);
    ctx.lineTo(5, 8);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 8);
    ctx.lineTo(-11, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#65e5ef';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9, 9);
    ctx.lineTo(-15, 19);
    ctx.moveTo(9, 9);
    ctx.lineTo(15, 19);
    ctx.stroke();
    ctx.fillStyle = '#65e5ef';
    ctx.beginPath();
    ctx.arc(0, -5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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
    drawTerrain();
    drawShip();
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
    const beforePhase = state.core.phase;
    const beforeScore = state.core.score;
    Core.update(state.core, dt, state.input);
    if (state.core.score !== beforeScore) {
      syncBest();
    }
    if (state.core.phase !== beforePhase) {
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

  function setInput(name, active) {
    state.input[name] = active;
  }

  function bindControl(button) {
    const control = button.dataset.control;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      setInput(control, true);
      if (button.setPointerCapture) {
        button.setPointerCapture(event.pointerId);
      }
      canvas.focus({ preventScroll: true });
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((eventName) => {
      button.addEventListener(eventName, () => setInput(control, false));
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        setInput(control, true);
        window.setTimeout(() => setInput(control, false), 150);
      }
    });
  }

  controlButtons.forEach(bindControl);
  newButton.addEventListener('click', newGame);
  overlayNext.addEventListener('click', overlayAction);
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.focus({ preventScroll: true });
  });

  const keyMap = {
    arrowleft: 'left',
    a: 'left',
    arrowright: 'right',
    d: 'right',
    arrowup: 'thrust',
    w: 'thrust'
  };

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

  window.addEventListener('blur', clearInput);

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
