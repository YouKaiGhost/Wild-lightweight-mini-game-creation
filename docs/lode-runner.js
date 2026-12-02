(function () {
  const Core = window.LodeRunnerCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('lode-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('lode-overlay');
  const overlayTitle = document.getElementById('lode-overlay-title');
  const overlayText = document.getElementById('lode-overlay-text');
  const overlayNext = document.getElementById('lode-overlay-next');
  const statusDot = document.getElementById('lode-status-dot');
  const statusText = document.getElementById('lode-status-text');
  const scoreEl = document.getElementById('lode-score');
  const bestEl = document.getElementById('lode-best');
  const livesEl = document.getElementById('lode-lives');
  const moveButtons = Array.from(document.querySelectorAll('.lode-move'));
  const digLeftButton = document.getElementById('lode-dig-left');
  const digRightButton = document.getElementById('lode-dig-right');
  const newButton = document.getElementById('lode-new');

  const STORAGE_KEY = 'wlmg-lode-runner-best';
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
      return t('lode.overStatus');
    }
    if (state.core.phase === 'won') {
      return t('lode.wonStatus');
    }
    if (state.core.phase === 'levelclear') {
      return t('lode.levelClearStatus');
    }
    if (state.core.phase === 'ready') {
      return t('lode.readyStatus');
    }
    return format(t('lode.runningStatus'), {
      level: state.core.levelIndex + 1,
      total: Core.LEVELS.length,
      gold: Core.goldLeft(state.core)
    });
  }

  function updateHUD() {
    const score = state.core.score;
    const shownBest = state.best === null ? score : Math.max(state.best, score);
    scoreEl.textContent = String(score);
    bestEl.textContent = shownBest > 0 ? String(shownBest) : '—';
    livesEl.textContent = String(state.core.lives);
    statusDot.className = `lode-status-dot ${state.core.phase}`;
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
      overlayTitle.textContent = t('lode.levelClearTitle');
      overlayText.textContent = format(t('lode.levelClearText'), {
        score: state.core.score,
        gold: Core.goldLeft(state.core)
      });
      overlayNext.textContent = t('lode.nextLevel');
    } else if (phase === 'won') {
      overlayTitle.textContent = t('lode.wonTitle');
      overlayText.textContent = format(t('lode.wonText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('lode.playAgain');
    } else {
      overlayTitle.textContent = t('lode.overTitle');
      overlayText.textContent = format(t('lode.overText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best,
        level: state.core.levelIndex + 1
      });
      overlayNext.textContent = t('lode.newGame');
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

  function afterAction(result) {
    syncBest();
    updateHUD();
    if (state.core.phase === 'levelclear' || state.core.phase === 'won' || state.core.phase === 'over') {
      renderOverlay();
    }
    draw();
    canvas.focus({ preventScroll: true });
    return result;
  }

  function move(direction) {
    if (state.core.phase !== 'ready' && state.core.phase !== 'playing') {
      return;
    }
    const result = Core.move(state.core, direction);
    if (result.moved) {
      afterAction(result);
    }
  }

  function dig(side) {
    if (state.core.phase !== 'ready' && state.core.phase !== 'playing') {
      return;
    }
    const result = Core.dig(state.core, side);
    if (result.dug) {
      afterAction(result);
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
    bg.addColorStop(0, '#102a25');
    bg.addColorStop(0.55, '#081713');
    bg.addColorStop(1, '#040d0a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#0d1f1b';
    ctx.fillRect(0, TOP - 18, W, 18);
    ctx.fillRect(0, TOP + 11 * CELL, W, 18);

    ctx.strokeStyle = 'rgba(199, 243, 107, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, TOP, W - 4, 11 * CELL);

    const glow = ctx.createRadialGradient(W / 2, TOP + 200, 30, W / 2, TOP + 260, 440);
    glow.addColorStop(0, 'rgba(246, 211, 101, 0.08)');
    glow.addColorStop(1, 'rgba(4, 13, 10, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, TOP, W, 11 * CELL);
  }

  function drawFloor(row, col) {
    const x = col * CELL;
    const y = TOP + row * CELL;
    ctx.fillStyle = (row + col) % 2 === 0 ? '#13241e' : '#10201a';
    ctx.fillRect(x, y, CELL, CELL);
    ctx.strokeStyle = 'rgba(199, 243, 107, 0.045)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
  }

  function drawBrick(row, col) {
    const x = col * CELL;
    const y = TOP + row * CELL;
    ctx.fillStyle = '#6f4729';
    ctx.fillRect(x, y, CELL, CELL);
    ctx.fillStyle = '#9a6536';
    for (let offset = 0; offset < 2; offset += 1) {
      ctx.fillRect(x + 3, y + 5 + offset * 20, CELL - 6, 13);
    }
    ctx.strokeStyle = 'rgba(255, 218, 161, 0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
  }

  function drawLadder(row, col) {
    const x = col * CELL;
    const y = TOP + row * CELL;
    ctx.strokeStyle = '#d8a853';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 13, y + 5);
    ctx.lineTo(x + 13, y + CELL - 5);
    ctx.moveTo(x + CELL - 13, y + 5);
    ctx.lineTo(x + CELL - 13, y + CELL - 5);
    ctx.stroke();
    ctx.strokeStyle = '#f6d365';
    ctx.lineWidth = 2;
    for (let rung = 13; rung < CELL; rung += 13) {
      ctx.beginPath();
      ctx.moveTo(x + 14, y + rung);
      ctx.lineTo(x + CELL - 14, y + rung);
      ctx.stroke();
    }
  }

  function drawRope(row, col) {
    const x = col * CELL;
    const y = TOP + row * CELL;
    ctx.strokeStyle = '#c18b50';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + CELL / 2, y + 4);
    ctx.lineTo(x + CELL / 2, y + CELL - 4);
    ctx.stroke();
    ctx.fillStyle = '#e7b875';
    for (let knot = 12; knot < CELL; knot += 14) {
      ctx.beginPath();
      ctx.arc(x + CELL / 2, y + knot, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGold(row, col) {
    const x = col * CELL + CELL / 2;
    const y = TOP + row * CELL + CELL / 2;
    const pulse = 1 + Math.sin(state.clock * 4 + col) * 0.06;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = 'rgba(246, 211, 101, 0.75)';
    ctx.shadowBlur = 13;
    ctx.fillStyle = '#f6d365';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#9a6510';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#9a6510';
    ctx.font = '800 13px "DejaVu Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 1);
    ctx.restore();
  }

  function drawExit(row, col) {
    const x = col * CELL;
    const y = TOP + row * CELL;
    const open = state.core.golds.size === 0;
    ctx.fillStyle = open ? '#203f2c' : '#161b1b';
    ctx.fillRect(x + 6, y + 6, CELL - 12, CELL - 12);
    ctx.strokeStyle = open ? '#c7f36b' : '#8f5d12';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 8, y + 8, CELL - 16, CELL - 16);
    ctx.fillStyle = open ? '#c7f36b' : '#8f5d12';
    ctx.beginPath();
    ctx.arc(x + CELL - 16, y + CELL / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (!open) {
      ctx.strokeStyle = '#f6d365';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + CELL / 2, y + CELL / 2 - 2, 6, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#f6d365';
      ctx.fillRect(x + CELL / 2 - 7, y + CELL / 2 - 2, 14, 10);
    }
  }

  function drawHole(row, col) {
    const x = col * CELL;
    const y = TOP + row * CELL;
    ctx.fillStyle = '#090b0a';
    ctx.beginPath();
    ctx.ellipse(x + CELL / 2, y + CELL / 2 + 3, CELL * 0.37, CELL * 0.27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(199, 243, 107, 0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawRunner(row, col, kind) {
    const x = col * CELL + CELL / 2;
    const y = TOP + row * CELL + CELL / 2;
    const isGuard = kind === 'guard';
    ctx.save();
    ctx.translate(x, y + 3);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 13, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isGuard ? '#ff9d7c' : '#d8ffff';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5, 8);
    ctx.lineTo(-9, 15);
    ctx.moveTo(5, 8);
    ctx.lineTo(9, 15);
    ctx.stroke();

    const body = ctx.createLinearGradient(0, -1, 0, 12);
    body.addColorStop(0, isGuard ? '#ff7a69' : '#e8ffff');
    body.addColorStop(1, isGuard ? '#bd3c48' : '#72c7d6');
    ctx.fillStyle = body;
    roundedRect(ctx, -8, -2, 16, 16, 4);
    ctx.fill();
    ctx.strokeStyle = isGuard ? '#70242a' : '#245963';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = isGuard ? '#ffc4a9' : '#f7d6b3';
    ctx.beginPath();
    ctx.arc(0, -7, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isGuard ? '#70242a' : '#245963';
    ctx.stroke();

    ctx.fillStyle = isGuard ? '#5a1a22' : '#17343c';
    ctx.fillRect(-8, -12, 16, 4);
    ctx.fillStyle = '#111b18';
    ctx.beginPath();
    ctx.arc(-3, -7, 1.8, 0, Math.PI * 2);
    ctx.arc(3, -7, 1.8, 0, Math.PI * 2);
    ctx.fill();

    if (isGuard) {
      ctx.strokeStyle = '#5a1a22';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-6, -12);
      ctx.lineTo(-2, -10);
      ctx.moveTo(6, -12);
      ctx.lineTo(2, -10);
      ctx.stroke();
    }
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
          drawBrick(row, col);
        } else if (tile === '=') {
          drawLadder(row, col);
        } else if (tile === '-') {
          drawRope(row, col);
        } else if (tile === '$' && state.core.golds.has(Core.key(row, col))) {
          drawGold(row, col);
        } else if (tile === 'E') {
          drawExit(row, col);
        }
        if (state.core.holes.has(Core.key(row, col))) {
          drawHole(row, col);
        }
      }
    }

    drawRunner(state.core.guard.row, state.core.guard.col, 'guard');
    drawRunner(state.core.player.row, state.core.player.col, 'player');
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

  function bindDig(button, side) {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      dig(side);
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        dig(side);
      }
    });
  }

  bindDig(digLeftButton, 'left');
  bindDig(digRightButton, 'right');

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
    if (key === 'q' && !event.repeat) {
      event.preventDefault();
      dig('left');
      return;
    }
    if (key === 'e' && !event.repeat) {
      event.preventDefault();
      dig('right');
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
  window.requestAnimationFrame(function frame(now) {
    state.clock = now / 1000;
    draw();
    window.requestAnimationFrame(frame);
  });
})();
