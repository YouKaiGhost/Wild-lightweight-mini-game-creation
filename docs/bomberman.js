(function () {
  const Core = window.BombermanCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('bomber-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('bomber-overlay');
  const overlayTitle = document.getElementById('bomber-overlay-title');
  const overlayText = document.getElementById('bomber-overlay-text');
  const overlayNext = document.getElementById('bomber-overlay-next');
  const statusDot = document.getElementById('bomber-status-dot');
  const statusText = document.getElementById('bomber-status-text');
  const scoreEl = document.getElementById('bomber-score');
  const bestEl = document.getElementById('bomber-best');
  const livesEl = document.getElementById('bomber-lives');
  const moveButtons = Array.from(document.querySelectorAll('.bomber-move'));
  const bombButton = document.getElementById('bomber-bomb');
  const newButton = document.getElementById('bomber-new');

  const STORAGE_KEY = 'wlmg-bomber-best';
  const W = 720;
  const H = 720;
  const CELL = Core.CELL;
  const TOP = Core.TOP;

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

  function statusMessage() {
    if (state.core.phase === 'over') {
      return t('bomber.gameOverStatus');
    }
    if (state.core.phase === 'won') {
      return t('bomber.wonStatus');
    }
    if (state.core.phase === 'levelclear') {
      return t('bomber.levelClearStatus');
    }
    if (state.core.phase === 'ready') {
      return t('bomber.readyStatus');
    }
    return format(t('bomber.runningStatus'), {
      level: state.core.levelIndex + 1,
      total: 3,
      enemies: state.core.enemies.length
    });
  }

  function updateHUD() {
    const score = state.core.score;
    const shownBest = state.best === null ? score : Math.max(state.best, score);
    scoreEl.textContent = String(score);
    bestEl.textContent = shownBest > 0 ? String(shownBest) : '—';
    livesEl.textContent = String(state.core.lives);
    statusDot.className = `bomber-status-dot ${state.core.phase}`;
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
      overlayTitle.textContent = t('bomber.levelClearTitle');
      overlayText.textContent = format(t('bomber.levelClearText'), {
        score: state.core.score
      });
      overlayNext.textContent = t('bomber.nextLevel');
    } else if (phase === 'won') {
      overlayTitle.textContent = t('bomber.wonTitle');
      overlayText.textContent = format(t('bomber.wonText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('bomber.playAgain');
    } else {
      overlayTitle.textContent = t('bomber.overTitle');
      overlayText.textContent = format(t('bomber.overText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best,
        level: state.core.levelIndex + 1
      });
      overlayNext.textContent = t('bomber.newGame');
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

  function move(direction) {
    if (state.core.phase !== 'ready' && state.core.phase !== 'playing') {
      return;
    }
    const result = Core.move(state.core, direction);
    if (!result.moved) {
      return;
    }
    syncBest();
    updateHUD();
    if (state.core.phase === 'over' || state.core.phase === 'levelclear' || state.core.phase === 'won') {
      renderOverlay();
    }
    draw();
    canvas.focus({ preventScroll: true });
  }

  function placeBomb() {
    if (state.core.phase !== 'ready' && state.core.phase !== 'playing') {
      return;
    }
    if (Core.placeBomb(state.core)) {
      updateHUD();
      draw();
      canvas.focus({ preventScroll: true });
    }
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
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#151c25');
    bg.addColorStop(0.55, '#0a1016');
    bg.addColorStop(1, '#05080c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#0a1117';
    ctx.fillRect(0, TOP - 20, W, 20);
    ctx.fillRect(0, TOP + 11 * CELL, W, 20);
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.15)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, TOP, W - 2, 11 * CELL);
  }

  function drawFloor(row, col) {
    const x = col * CELL;
    const y = TOP + row * CELL;
    ctx.fillStyle = (row + col) % 2 === 0 ? '#17232a' : '#131e24';
    ctx.fillRect(x, y, CELL, CELL);
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.04)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
  }

  function drawSteel(row, col) {
    const x = col * CELL;
    const y = TOP + row * CELL;
    ctx.fillStyle = '#3d505b';
    roundedRect(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(202, 239, 246, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(202, 239, 246, 0.16)';
    roundedRect(ctx, x + 6, y + 6, CELL - 12, 7, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(5, 10, 13, 0.25)';
    ctx.fillRect(x + 10, y + CELL - 10, CELL - 20, 3);
  }

  function drawBrick(row, col) {
    const x = col * CELL;
    const y = TOP + row * CELL;
    ctx.fillStyle = '#8b4e2a';
    roundedRect(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 5);
    ctx.fill();
    ctx.fillStyle = '#b56b38';
    for (let brick = 0; brick < 2; brick += 1) {
      ctx.fillRect(x + 6, y + 7 + brick * 19, CELL - 12, 12);
    }
    ctx.strokeStyle = 'rgba(255, 221, 180, 0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 3, y + 3, CELL - 6, CELL - 6);
  }

  function drawBomb(bomb) {
    const x = bomb.col * CELL + CELL / 2;
    const y = TOP + bomb.row * CELL + CELL / 2;
    const pulse = 1 + Math.sin(state.clock * 12) * 0.05;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(3, 7, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(-6, -8, 2, 0, 0, 18);
    body.addColorStop(0, '#53616d');
    body.addColorStop(0.6, '#222c34');
    body.addColorStop(1, '#090f13');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 164, 86, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = '#d6a15b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(2, -16);
    ctx.quadraticCurveTo(7, -24, 14, -22);
    ctx.stroke();
    ctx.fillStyle = '#f6d365';
    ctx.beginPath();
    ctx.arc(15, -22, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFlame(flame) {
    const x = flame.col * CELL + CELL / 2;
    const y = TOP + flame.row * CELL + CELL / 2;
    const alpha = Math.max(0.1, Math.min(1, flame.life / 0.45));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ff9d4d';
    ctx.shadowColor = 'rgba(255, 157, 77, 0.8)';
    ctx.shadowBlur = 13;
    ctx.beginPath();
    ctx.arc(x, y, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff2a8';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer() {
    const player = state.core.player;
    const x = player.col * CELL + CELL / 2;
    const y = TOP + player.row * CELL + CELL / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 16, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createLinearGradient(0, y - 16, 0, y + 14);
    body.addColorStop(0, '#e8ffff');
    body.addColorStop(1, '#71c3d2');
    ctx.fillStyle = body;
    roundedRect(ctx, x - 11, y - 9, 22, 24, 6);
    ctx.fill();
    ctx.strokeStyle = '#285862';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#f7d7b8';
    ctx.beginPath();
    ctx.arc(x, y - 13, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#285862';
    ctx.stroke();
    ctx.fillStyle = '#65e5ef';
    ctx.fillRect(x - 11, y - 21, 22, 5);
    ctx.fillStyle = '#17242a';
    ctx.beginPath();
    ctx.arc(x - 3, y - 13, 1.8, 0, Math.PI * 2);
    ctx.arc(x + 3, y - 13, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawEnemy(enemy) {
    const x = enemy.col * CELL + CELL / 2;
    const y = TOP + enemy.row * CELL + CELL / 2;
    const bob = Math.sin(state.clock * 5 + enemy.col) * 2;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(2, 15, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(-5, -8, 2, 0, 0, 19);
    body.addColorStop(0, '#e0b3ff');
    body.addColorStop(0.5, '#a85bd1');
    body.addColorStop(1, '#5b2a73');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3e1f51';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#3e1f51';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9, -15);
    ctx.lineTo(-3, -9);
    ctx.moveTo(9, -15);
    ctx.lineTo(3, -9);
    ctx.stroke();
    ctx.fillStyle = '#f7f1e3';
    ctx.beginPath();
    ctx.arc(-6, -3, 4.5, 0, Math.PI * 2);
    ctx.arc(6, -3, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241a2b';
    ctx.beginPath();
    ctx.arc(-6, -3, 2, 0, Math.PI * 2);
    ctx.arc(6, -3, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();

    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let col = 0; col < Core.COLS; col += 1) {
        drawFloor(row, col);
        const tile = state.core.tiles[row][col];
        if (tile === '#') {
          drawSteel(row, col);
        } else if (tile === 'B') {
          drawBrick(row, col);
        }
      }
    }

    state.core.bombs.forEach(drawBomb);
    state.core.flames.forEach(drawFlame);
    state.core.enemies.forEach(drawEnemy);
    drawPlayer();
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
    const beforeEnemies = state.core.enemies.length;
    const beforeScore = state.core.score;
    Core.update(state.core, dt);
    if (state.core.score !== beforeScore) {
      syncBest();
    }
    if (state.core.phase !== beforePhase
      || state.core.lives !== beforeLives
      || state.core.enemies.length !== beforeEnemies) {
      updateHUD();
      if (state.core.phase !== beforePhase) {
        renderOverlay();
      }
    }
    draw();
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

  function bindMove(button) {
    const direction = button.dataset.dir;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      move(direction);
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        move(direction);
      }
    });
  }

  moveButtons.forEach(bindMove);
  bombButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    placeBomb();
  });
  bombButton.addEventListener('click', (event) => {
    if (event.detail === 0) {
      placeBomb();
    }
  });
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
      move(map[key]);
      return;
    }
    if (event.code === 'Space') {
      if (target && target.tagName === 'BUTTON') {
        return;
      }
      event.preventDefault();
      if (!event.repeat) {
        placeBomb();
      }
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
