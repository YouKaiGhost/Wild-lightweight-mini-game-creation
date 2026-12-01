(function () {
  const Core = window.QBertCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('qbert-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('qbert-overlay');
  const overlayTitle = document.getElementById('qbert-overlay-title');
  const overlayText = document.getElementById('qbert-overlay-text');
  const overlayNext = document.getElementById('qbert-overlay-next');
  const statusDot = document.getElementById('qbert-status-dot');
  const statusText = document.getElementById('qbert-status-text');
  const bestEl = document.getElementById('qbert-best');
  const scoreEl = document.getElementById('qbert-score');
  const tilesEl = document.getElementById('qbert-tiles');
  const livesEl = document.getElementById('qbert-lives');
  const hopButtons = Array.from(document.querySelectorAll('.qbert-hop'));
  const pauseButton = document.getElementById('qbert-pause');
  const newButton = document.getElementById('qbert-new');

  const STORAGE_KEY = 'wlmg-qbert-best';
  const W = 720;
  const H = 720;
  const TILE_W = 92;
  const TILE_H = 46;
  const SIDE_H = 42;
  const ROW_STEP = 58;
  const TOP_Y = 200;
  const DIRECTIONS = { ul: 'ul', ur: 'ur', dl: 'dl', dr: 'dr' };
  const KEY_DIRECTIONS = {
    w: 'ul',
    e: 'ur',
    a: 'dl',
    d: 'dr'
  };

  const STARS = [];
  let starSeed = 13371;
  for (let index = 0; index < 84; index += 1) {
    starSeed = (starSeed * 16807) % 2147483647;
    const x = (starSeed / 2147483647) * W;
    starSeed = (starSeed * 16807) % 2147483647;
    const y = (starSeed / 2147483647) * H;
    starSeed = (starSeed * 16807) % 2147483647;
    STARS.push({
      x,
      y,
      r: 0.5 + (starSeed / 2147483647) * 1.6,
      phase: (starSeed / 2147483647) * Math.PI * 2
    });
  }

  const state = {
    core: Core.create(),
    best: loadBest(),
    paused: false,
    overlayShown: false,
    newBest: false,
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

  function tileCenter(row, col) {
    return {
      x: W / 2 + (col - row / 2) * TILE_W,
      y: TOP_Y + row * ROW_STEP
    };
  }

  function tilesLeft() {
    return Core.tileCount(state.core) - Core.flippedCount(state.core);
  }

  function syncBest() {
    if (state.core.score > (state.best === null ? 0 : state.best)) {
      state.best = state.core.score;
      state.newBest = true;
      saveBest();
    }
  }

  function statusMessage() {
    if (state.paused) {
      return t('qbert.pausedStatus');
    }
    if (state.core.phase === 'won') {
      return t('qbert.wonStatus');
    }
    if (state.core.phase === 'over') {
      return t('qbert.overStatus');
    }
    if (state.core.phase === 'roundclear') {
      return t('qbert.roundClearStatus');
    }
    if (state.core.phase === 'ready') {
      return t('qbert.readyStatus');
    }
    return format(t('qbert.roundStatus'), {
      round: state.core.round,
      total: Core.ROUNDS,
      left: tilesLeft()
    });
  }

  function renderHUD() {
    scoreEl.textContent = String(state.core.score);
    tilesEl.textContent = String(tilesLeft());
    livesEl.textContent = String(state.core.lives);
    bestEl.textContent = format(t('qbert.bestLine'), {
      best: state.best === null ? '—' : state.best
    });
    statusDot.className = `qbert-status-dot ${state.paused ? 'paused' : state.core.phase}`;
    statusText.textContent = statusMessage();
    pauseButton.textContent = state.paused ? t('qbert.resume') : t('qbert.pause');
    pauseButton.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
    pauseButton.disabled = state.core.phase !== 'playing';
    canvas.setAttribute('aria-busy', state.paused ? 'true' : 'false');
  }

  function renderOverlay() {
    const phase = state.core.phase;
    const done = phase === 'roundclear' || phase === 'won' || phase === 'over';
    if (!done) {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }

    if (phase === 'roundclear') {
      overlayTitle.textContent = t('qbert.roundClearTitle');
      overlayText.textContent = format(t('qbert.roundClearText'), {
        score: state.core.score,
        round: state.core.round,
        total: Core.ROUNDS
      });
      overlayNext.textContent = t('qbert.nextRound');
    } else if (phase === 'won') {
      overlayTitle.textContent = state.newBest ? t('qbert.newBestTitle') : t('qbert.wonTitle');
      overlayText.textContent = format(
        t(state.newBest ? 'qbert.newBestText' : 'qbert.wonText'),
        { score: state.core.score, best: state.best === null ? '—' : state.best }
      );
      overlayNext.textContent = t('qbert.playAgain');
    } else {
      overlayTitle.textContent = t('qbert.gameOverTitle');
      overlayText.textContent = format(t('qbert.overText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best,
        round: state.core.round
      });
      overlayNext.textContent = t('qbert.newGame');
    }

    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function newGame() {
    state.core = Core.create();
    state.paused = false;
    state.overlayShown = false;
    state.newBest = false;
    syncBest();
    renderHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function hop(direction) {
    if (state.paused || (state.core.phase !== 'ready' && state.core.phase !== 'playing')) {
      return;
    }
    const beforePhase = state.core.phase;
    const result = Core.move(state.core, direction);
    if (!result.moved) {
      return;
    }
    syncBest();
    renderHUD();
    if (state.core.phase !== beforePhase
      || state.core.phase === 'roundclear'
      || state.core.phase === 'won'
      || state.core.phase === 'over') {
      renderOverlay();
    }
    draw();
    canvas.focus({ preventScroll: true });
  }

  function nextRound() {
    if (!Core.nextRound(state.core)) {
      return;
    }
    state.overlayShown = false;
    state.paused = false;
    renderHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function overlayAction() {
    if (state.core.phase === 'roundclear') {
      nextRound();
    } else if (state.core.phase === 'won' || state.core.phase === 'over') {
      newGame();
    }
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

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#100c2c');
    sky.addColorStop(0.55, '#0b0b24');
    sky.addColorStop(1, '#060814');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, 370, 40, W / 2, 370, 430);
    glow.addColorStop(0, 'rgba(246, 184, 75, 0.13)');
    glow.addColorStop(0.5, 'rgba(155, 93, 229, 0.06)');
    glow.addColorStop(1, 'rgba(6, 8, 20, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    STARS.forEach((star) => {
      const alpha = 0.2 + 0.38 * (0.5 + 0.5 * Math.sin(state.clock * 1.1 + star.phase));
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(226, 233, 255, ${alpha})`;
      ctx.fill();
    });

    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(W / 2, 668, 250, 30, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTile(row, col) {
    const base = tileCenter(row, col);
    const flipped = state.core.tiles[row][col];
    const topColor = flipped ? '#f3c24f' : '#4d8c68';
    const leftColor = flipped ? '#a86a1a' : '#2c5a43';
    const rightColor = flipped ? '#cd8b24' : '#3b6e50';
    const halfW = TILE_W / 2;
    const halfH = TILE_H / 2;

    ctx.save();
    ctx.translate(base.x, base.y);

    ctx.fillStyle = leftColor;
    ctx.beginPath();
    ctx.moveTo(-halfW, 0);
    ctx.lineTo(0, halfH);
    ctx.lineTo(0, halfH + SIDE_H);
    ctx.lineTo(-halfW, SIDE_H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = rightColor;
    ctx.beginPath();
    ctx.moveTo(0, halfH);
    ctx.lineTo(halfW, 0);
    ctx.lineTo(halfW, SIDE_H);
    ctx.lineTo(0, halfH + SIDE_H);
    ctx.closePath();
    ctx.fill();

    const top = ctx.createLinearGradient(-halfW, -halfH, halfW, halfH);
    top.addColorStop(0, topColor);
    top.addColorStop(1, flipped ? '#dba632' : '#3e7454');
    ctx.fillStyle = top;
    ctx.beginPath();
    ctx.moveTo(0, -halfH);
    ctx.lineTo(halfW, 0);
    ctx.lineTo(0, halfH);
    ctx.lineTo(-halfW, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = flipped ? 'rgba(255, 242, 184, 0.55)' : 'rgba(199, 243, 107, 0.23)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (flipped) {
      ctx.fillStyle = 'rgba(255, 248, 214, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-halfW * 0.2, -halfH * 0.2, 8, 4, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTileGlow(row, col) {
    const center = tileCenter(row, col);
    ctx.save();
    ctx.globalAlpha = 0.18 + 0.05 * Math.sin(state.clock * 4);
    ctx.fillStyle = '#f6d365';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, TILE_W * 0.42, TILE_H * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer() {
    const player = state.core.player;
    const center = tileCenter(player.row, player.col);
    const invuln = state.core.invuln > 0;
    if (invuln && Math.floor(state.clock * 15) % 2 === 0) {
      return;
    }
    const bob = Math.sin(state.clock * 8) * 1.5;
    const y = center.y - 19 + bob;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 3, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(center.x, y);
    ctx.fillStyle = '#d77624';
    ctx.beginPath();
    ctx.ellipse(-10, 14, 7, 4, -0.2, 0, Math.PI * 2);
    ctx.ellipse(10, 14, 7, 4, 0.2, 0, Math.PI * 2);
    ctx.fill();

    const body = ctx.createRadialGradient(-7, -9, 3, 0, 0, 24);
    body.addColorStop(0, '#ffd06d');
    body.addColorStop(0.5, '#ff9d3f');
    body.addColorStop(1, '#dc6d1f');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7d3d18';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fff8e6';
    ctx.beginPath();
    ctx.ellipse(-7, -5, 6, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(7, -5, 6, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#25231c';
    ctx.beginPath();
    ctx.arc(-7, -5, 2.5, 0, Math.PI * 2);
    ctx.arc(7, -5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e35a2b';
    ctx.beginPath();
    ctx.ellipse(0, 7, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 245, 198, 0.7)';
    ctx.beginPath();
    ctx.ellipse(-7, -11, 4, 2.5, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawEnemy() {
    const enemy = state.core.enemy;
    const center = tileCenter(enemy.row, enemy.col);
    const bob = Math.sin(state.clock * 5 + 1) * 2;
    const y = center.y - 16 + bob;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 3, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(center.x, y);
    ctx.fillStyle = '#8a49b4';
    ctx.beginPath();
    ctx.ellipse(11, 15, 8, 5, 0.4, 0, Math.PI * 2);
    ctx.ellipse(18, 10, 6, 4, 0.9, 0, Math.PI * 2);
    ctx.fill();

    const body = ctx.createRadialGradient(-5, -7, 2, 0, 0, 20);
    body.addColorStop(0, '#d7a3ff');
    body.addColorStop(0.55, '#a55bd2');
    body.addColorStop(1, '#62307f');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4b2563';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#f7e7c9';
    ctx.beginPath();
    ctx.ellipse(-6, -3, 5, 6, -0.15, 0, Math.PI * 2);
    ctx.ellipse(6, -3, 5, 6, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241a2b';
    ctx.beginPath();
    ctx.arc(-6, -3, 2.3, 0, Math.PI * 2);
    ctx.arc(6, -3, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#3c1d51';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9, -11);
    ctx.lineTo(-3, -8);
    ctx.moveTo(9, -11);
    ctx.lineTo(3, -8);
    ctx.stroke();
    ctx.restore();
  }

  function drawBanner() {
    if (!state.paused) {
      return;
    }
    const text = t('qbert.pausedStatus');
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 30px "DejaVu Sans", sans-serif';
    const width = ctx.measureText(text).width + 44;
    ctx.fillStyle = 'rgba(8, 7, 24, 0.86)';
    ctx.fillRect(W / 2 - width / 2, H * 0.46 - 32, width, 64);
    ctx.strokeStyle = 'rgba(246, 211, 101, 0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - width / 2, H * 0.46 - 32, width, 64);
    ctx.fillStyle = '#f6d365';
    ctx.fillText(text, W / 2, H * 0.46 + 1);
    ctx.restore();
  }

  function drawVignette() {
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 600);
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
    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let col = 0; col <= row; col += 1) {
        drawTile(row, col);
      }
    }
    drawTileGlow(state.core.player.row, state.core.player.col);
    drawEnemy();
    drawPlayer();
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
    Core.update(state.core, dt);
    if (state.core.phase !== beforePhase) {
      syncBest();
      renderHUD();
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
    draw();
    window.requestAnimationFrame(frame);
  }

  hopButtons.forEach((button) => {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      hop(button.dataset.dir);
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        hop(button.dataset.dir);
      }
    });
  });

  pauseButton.addEventListener('click', togglePause);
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
    if (KEY_DIRECTIONS[key]) {
      event.preventDefault();
      hop(KEY_DIRECTIONS[key]);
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
  window.requestAnimationFrame(frame);
})();
