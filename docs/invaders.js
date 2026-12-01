(function () {
  const Core = window.InvadersCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('invaders-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('invaders-overlay');
  const overlayTitle = document.getElementById('invaders-overlay-title');
  const overlayText = document.getElementById('invaders-overlay-text');
  const overlayNew = document.getElementById('invaders-overlay-new');
  const statusDot = document.getElementById('invaders-status-dot');
  const statusText = document.getElementById('invaders-status-text');
  const scoreEl = document.getElementById('invaders-score');
  const bestEl = document.getElementById('invaders-best');
  const livesEl = document.getElementById('invaders-lives');
  const leftButton = document.getElementById('invaders-left');
  const rightButton = document.getElementById('invaders-right');
  const fireButton = document.getElementById('invaders-fire');
  const pauseButton = document.getElementById('invaders-pause');
  const newGameButton = document.getElementById('invaders-new');

  const STORAGE_KEY = 'wlmg-invaders-best';
  const W = Core.W;
  const H = Core.H;
  const ALIEN_COLORS = ['#ff7a90', '#65e5ef', '#c7f36b', '#f6d365', '#ffb45c'];
  const STARS = [];
  let starSeed = 5391;
  for (let index = 0; index < 70; index += 1) {
    starSeed = (starSeed * 16807) % 2147483647;
    const x = (starSeed / 2147483647) * W;
    starSeed = (starSeed * 16807) % 2147483647;
    const y = (starSeed / 2147483647) * (H - 70);
    starSeed = (starSeed * 16807) % 2147483647;
    STARS.push({ x, y, r: 0.6 + (starSeed / 2147483647) * 1.4 });
  }

  const state = {
    core: Core.create(),
    best: loadBest(),
    paused: false,
    newBest: false,
    overlayShown: false,
    input: { left: false, right: false }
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

  function aliveCount() {
    return Core.aliveAliens(state.core).length;
  }

  function statusMessage() {
    if (state.paused) {
      return t('invaders.paused');
    }
    if (state.core.phase === 'over') {
      return t('invaders.gameOverStatus');
    }
    if (state.core.phase === 'waveclear') {
      return t('invaders.waveclear');
    }
    if (state.core.phase === 'ready') {
      return t('invaders.ready');
    }
    return format(t('invaders.runningStatus'), {
      wave: state.core.wave,
      alive: aliveCount()
    });
  }

  function updateHUD() {
    const score = state.core.score;
    const shownBest = state.best === null ? score : Math.max(state.best, score);
    scoreEl.textContent = String(score);
    bestEl.textContent = shownBest > 0 ? String(shownBest) : '—';
    livesEl.textContent = String(state.core.lives);
    statusDot.className = `invaders-status-dot ${state.paused ? 'paused' : state.core.phase}`;
    statusText.textContent = statusMessage();
    pauseButton.textContent = state.paused ? t('invaders.resume') : t('invaders.pause');
    pauseButton.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
    pauseButton.disabled = !(state.core.phase === 'running' || state.paused);
    canvas.setAttribute(
      'aria-busy',
      state.paused || state.core.phase === 'waveclear' ? 'true' : 'false'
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
    overlayTitle.textContent = state.newBest ? t('invaders.newBestTitle') : t('invaders.gameOverTitle');
    overlayText.textContent = format(
      t(state.newBest ? 'invaders.newBestText' : 'invaders.overText'),
      { score: state.core.score, best, wave: state.core.wave }
    );
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNew.focus({ preventScroll: true });
    }
  }

  function endGame() {
    if (state.overlayShown) {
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
    state.core = Core.create();
    state.paused = false;
    state.newBest = false;
    state.overlayShown = false;
    state.input.left = false;
    state.input.right = false;
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus();
  }

  function togglePause() {
    if (state.core.phase !== 'running' && !state.paused) {
      return;
    }
    state.paused = !state.paused;
    state.input.left = false;
    state.input.right = false;
    updateHUD();
    draw();
  }

  function startAndFire() {
    if (state.paused) {
      return;
    }
    Core.start(state.core);
    Core.fire(state.core);
    updateHUD();
  }

  function fire() {
    if (state.paused) {
      return;
    }
    Core.fire(state.core);
    updateHUD();
  }

  function setMove(side, active) {
    if (state.paused && active) {
      return;
    }
    if (side === 'left') {
      state.input.left = active;
    } else {
      state.input.right = active;
    }
    if (active) {
      Core.start(state.core);
    }
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#05111d');
    sky.addColorStop(0.6, '#081b2d');
    sky.addColorStop(1, '#0b2537');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    STARS.forEach((star) => {
      const alpha = 0.28 + 0.32 * (0.5 + 0.5 * Math.sin(state.core.time * 1.4 + star.x));
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(247, 241, 227, ${alpha})`;
      ctx.fill();
    });

    ctx.strokeStyle = 'rgba(101, 229, 239, 0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 578);
    ctx.lineTo(W, 578);
    ctx.stroke();
  }

  function drawAlien(alien) {
    const x = alien.x;
    const y = alien.y;
    const color = ALIEN_COLORS[alien.row % ALIEN_COLORS.length];
    ctx.fillStyle = color;

    if (alien.type === 0) {
      ctx.fillRect(x + 12, y + 2, 14, 6);
      ctx.fillRect(x + 6, y + 8, 26, 10);
      ctx.fillRect(x + 2, y + 18, 10, 6);
      ctx.fillRect(x + 26, y + 18, 10, 6);
      ctx.fillRect(x + 10, y + 12, 4, 4);
      ctx.fillRect(x + 24, y + 12, 4, 4);
      ctx.fillStyle = '#061522';
      ctx.fillRect(x + 16, y + 10, 3, 4);
      ctx.fillRect(x + 19, y + 10, 3, 4);
    } else if (alien.type === 1) {
      ctx.fillRect(x + 10, y + 2, 18, 6);
      ctx.fillRect(x + 4, y + 8, 30, 12);
      ctx.fillRect(x, y + 14, 6, 8);
      ctx.fillRect(x + 32, y + 14, 6, 8);
      ctx.fillRect(x + 10, y + 20, 6, 6);
      ctx.fillRect(x + 22, y + 20, 6, 6);
      ctx.fillStyle = '#061522';
      ctx.fillRect(x + 12, y + 10, 4, 5);
      ctx.fillRect(x + 22, y + 10, 4, 5);
    } else {
      ctx.fillRect(x + 8, y + 2, 22, 5);
      ctx.fillRect(x + 4, y + 7, 30, 12);
      ctx.fillRect(x, y + 12, 7, 9);
      ctx.fillRect(x + 31, y + 12, 7, 9);
      ctx.fillRect(x + 8, y + 19, 7, 7);
      ctx.fillRect(x + 23, y + 19, 7, 7);
      ctx.fillStyle = '#061522';
      ctx.fillRect(x + 12, y + 9, 4, 5);
      ctx.fillRect(x + 22, y + 9, 4, 5);
    }
  }

  function drawPlayer() {
    const player = state.core.player;
    if (player.invuln > 0 && Math.floor(state.core.time * 14) % 2 === 0) {
      return;
    }
    const x = player.x;
    const y = player.y;
    ctx.save();
    ctx.shadowColor = 'rgba(199, 243, 107, 0.55)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#c7f36b';
    ctx.beginPath();
    ctx.moveTo(x + Core.PLAYER_W / 2, y);
    ctx.lineTo(x + Core.PLAYER_W - 4, y + 16);
    ctx.lineTo(x + Core.PLAYER_W / 2 + 5, y + 16);
    ctx.lineTo(x + Core.PLAYER_W / 2 + 4, y + 24);
    ctx.lineTo(x + Core.PLAYER_W / 2 - 4, y + 24);
    ctx.lineTo(x + Core.PLAYER_W / 2 - 5, y + 16);
    ctx.lineTo(x + 4, y + 16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#65e5ef';
    ctx.fillRect(x + Core.PLAYER_W / 2 - 2, y + 16, 4, 8);
  }

  function drawBullets() {
    state.core.bullets.forEach((bullet) => {
      ctx.fillStyle = '#c7f36b';
      ctx.shadowColor = 'rgba(199, 243, 107, 0.7)';
      ctx.shadowBlur = 8;
      ctx.fillRect(bullet.x - 2, bullet.y - 8, 4, 16);
      ctx.shadowBlur = 0;
    });
    state.core.enemyBullets.forEach((bullet) => {
      ctx.fillStyle = '#ff9dce';
      ctx.shadowColor = 'rgba(255, 157, 206, 0.7)';
      ctx.shadowBlur = 8;
      ctx.fillRect(bullet.x - 2, bullet.y - 6, 4, 8);
      ctx.fillRect(bullet.x - 4, bullet.y + 2, 8, 4);
      ctx.shadowBlur = 0;
    });
  }

  function drawBanner() {
    let text = '';
    if (state.paused) {
      text = t('invaders.paused');
    } else if (state.core.phase === 'waveclear') {
      text = t('invaders.waveclear');
    }
    if (!text) {
      return;
    }
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 30px "DejaVu Sans", sans-serif';
    const width = ctx.measureText(text).width + 44;
    ctx.fillStyle = 'rgba(4, 17, 29, 0.84)';
    ctx.fillRect(W / 2 - width / 2, H * 0.46 - 32, width, 64);
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - width / 2, H * 0.46 - 32, width, 64);
    ctx.fillStyle = '#65e5ef';
    ctx.fillText(text, W / 2, H * 0.46 + 1);
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    drawBackground();
    state.core.aliens.forEach((alien) => {
      if (alien.alive) {
        drawAlien(alien);
      }
    });
    drawBullets();
    drawPlayer();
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

  function update(dt) {
    if (state.paused) {
      updateHUD();
      return;
    }
    const result = Core.update(state.core, dt, state.input);
    if (state.core.score > (state.best === null ? 0 : state.best)) {
      state.best = state.core.score;
      state.newBest = true;
      saveBest();
    }
    if (result.gameOver && !state.overlayShown) {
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

    if (key === 'arrowleft' || key === 'a') {
      event.preventDefault();
      setMove('left', true);
      return;
    }
    if (key === 'arrowright' || key === 'd') {
      event.preventDefault();
      setMove('right', true);
      return;
    }
    if (event.code === 'Space' || key === 'enter') {
      if (target && target.tagName === 'BUTTON') {
        return;
      }
      event.preventDefault();
      if (!event.repeat) {
        startAndFire();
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
      setMove('left', false);
    } else if (key === 'arrowright' || key === 'd') {
      setMove('right', false);
    }
  });

  function bindHold(button, side) {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      setMove(side, true);
      if (button.setPointerCapture) {
        button.setPointerCapture(event.pointerId);
      }
      canvas.focus();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => {
      button.addEventListener(name, () => setMove(side, false));
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        setMove(side, true);
        window.setTimeout(() => setMove(side, false), 120);
      }
    });
  }

  bindHold(leftButton, 'left');
  bindHold(rightButton, 'right');

  fireButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.focus();
    fire();
  });
  fireButton.addEventListener('click', (event) => {
    if (event.detail === 0) {
      fire();
    }
  });

  pauseButton.addEventListener('click', togglePause);
  newGameButton.addEventListener('click', newGame);
  overlayNew.addEventListener('click', newGame);

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.focus();
    startAndFire();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.core.phase === 'running' && !state.paused) {
      state.paused = true;
      state.input.left = false;
      state.input.right = false;
      updateHUD();
      draw();
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderOverlay();
    draw();
  });

  window.addEventListener('blur', () => {
    setMove('left', false);
    setMove('right', false);
  });

  window.addEventListener('resize', setupCanvas);

  setupCanvas();
  updateHUD();
  renderOverlay();
  window.requestAnimationFrame(frame);
})();
