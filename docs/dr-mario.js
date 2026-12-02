(function () {
  const Core = window.DrMarioCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('mario-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('mario-overlay');
  const overlayTitle = document.getElementById('mario-overlay-title');
  const overlayText = document.getElementById('mario-overlay-text');
  const overlayNext = document.getElementById('mario-overlay-next');
  const statusDot = document.getElementById('mario-status-dot');
  const statusText = document.getElementById('mario-status-text');
  const scoreEl = document.getElementById('mario-score');
  const virusesEl = document.getElementById('mario-viruses');
  const bestEl = document.getElementById('mario-best');
  const nextA = document.getElementById('mario-next-a');
  const nextB = document.getElementById('mario-next-b');
  const controlButtons = Array.from(document.querySelectorAll('.mario-control'));
  const newButton = document.getElementById('mario-new');

  const STORAGE_KEY = 'wlmg-dr-mario-best';
  const W = 640;
  const H = 760;
  const BOTTLE_X = 160;
  const BOTTLE_Y = 50;
  const CELL = 40;
  const BOTTLE_W = Core.COLS * CELL;
  const BOTTLE_H = Core.ROWS * CELL;
  const PALETTE = {
    1: { light: '#ffb3a7', mid: '#ff6b6b', dark: '#9f2f42' },
    2: { light: '#fff0a8', mid: '#f6d365', dark: '#a87b16' },
    3: { light: '#b9e4ff', mid: '#65b8ef', dark: '#28638f' }
  };
  const BUBBLES = [];
  let bubbleSeed = 4177;
  for (let index = 0; index < 28; index += 1) {
    bubbleSeed = (bubbleSeed * 16807) % 2147483647;
    const x = (bubbleSeed / 2147483647) * W;
    bubbleSeed = (bubbleSeed * 16807) % 2147483647;
    const y = (bubbleSeed / 2147483647) * H;
    bubbleSeed = (bubbleSeed * 16807) % 2147483647;
    BUBBLES.push({
      x,
      y,
      r: 1.5 + (bubbleSeed / 2147483647) * 4,
      phase: (bubbleSeed / 2147483647) * Math.PI * 2
    });
  }

  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    flash: { cells: [], until: 0 },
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

  function colorClass(color) {
    if (color === Core.RED) {
      return 'is-red';
    }
    if (color === Core.YELLOW) {
      return 'is-yellow';
    }
    return 'is-blue';
  }

  function statusMessage() {
    if (state.core.phase === 'won') {
      return t('drMario.wonStatus');
    }
    if (state.core.phase === 'over') {
      return t('drMario.overStatus');
    }
    if (state.core.phase === 'ready') {
      return format(t('drMario.readyStatus'), { total: state.core.totalViruses });
    }
    return format(t('drMario.runningStatus'), {
      left: state.core.virusesRemaining,
      total: state.core.totalViruses
    });
  }

  function updateNextPreview() {
    nextA.className = `mario-half ${colorClass(state.core.next.colors[0])}`;
    nextB.className = `mario-half ${colorClass(state.core.next.colors[1])}`;
  }

  function updateHUD() {
    scoreEl.textContent = String(state.core.score);
    virusesEl.textContent = String(state.core.virusesRemaining);
    bestEl.textContent = state.best === null ? '—' : String(state.best);
    statusText.textContent = statusMessage();
    statusDot.className = `mario-status-dot ${state.core.phase}`;
    const locked = state.core.phase === 'won' || state.core.phase === 'over';
    controlButtons.forEach((button) => {
      button.disabled = locked;
    });
    updateNextPreview();
    canvas.setAttribute('aria-busy', locked ? 'true' : 'false');
  }

  function renderOverlay() {
    const phase = state.core.phase;
    if (phase !== 'won' && phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    if (phase === 'won') {
      overlayTitle.textContent = t('drMario.wonTitle');
    } else {
      overlayTitle.textContent = t('drMario.overTitle');
    }
    overlayText.textContent = format(
      phase === 'won' ? t('drMario.wonText') : t('drMario.overText'),
      {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      }
    );
    overlayNext.textContent = t('drMario.playAgain');
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function handleEvents(events) {
    let changed = false;
    events.forEach((event) => {
      if (event.type === 'clear') {
        state.flash = {
          cells: event.cells.map((cell) => cell.index),
          until: performance.now() + 260
        };
        changed = true;
      }
      if (event.type === 'won' || event.type === 'gameOver') {
        changed = true;
      }
    });
    if (changed) {
      syncBest();
      updateHUD();
      renderOverlay();
    }
  }

  function applyResult(result) {
    if (result.events.length > 0) {
      handleEvents(result.events);
    }
    updateHUD();
    renderOverlay();
    draw();
  }

  function newGame() {
    state.core = Core.create();
    state.overlayShown = false;
    state.flash = { cells: [], until: 0 };
    updateHUD();
    renderOverlay();
    draw();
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

  function cellCenter(index) {
    const row = Math.floor(index / Core.COLS);
    const col = index % Core.COLS;
    return {
      x: BOTTLE_X + col * CELL + CELL / 2,
      y: BOTTLE_Y + row * CELL + CELL / 2
    };
  }

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b2027');
    bg.addColorStop(0.5, '#06151b');
    bg.addColorStop(1, '#02090c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, 320, 50, W / 2, 320, 420);
    glow.addColorStop(0, 'rgba(101, 229, 239, 0.09)');
    glow.addColorStop(1, 'rgba(101, 229, 239, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    BUBBLES.forEach((bubble) => {
      const sway = Math.sin(state.clock * 0.7 + bubble.phase) * 5;
      ctx.strokeStyle = 'rgba(101, 229, 239, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bubble.x + sway, bubble.y, bubble.r, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  function drawBottle() {
    ctx.save();
    ctx.fillStyle = 'rgba(9, 27, 32, 0.88)';
    roundedRect(ctx, BOTTLE_X - 13, BOTTLE_Y - 13, BOTTLE_W + 26, BOTTLE_H + 26, 22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(151, 230, 238, 0.26)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(151, 230, 238, 0.08)';
    roundedRect(ctx, 252, 15, 136, 42, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(151, 230, 238, 0.22)';
    ctx.stroke();
    ctx.fillStyle = '#254a53';
    roundedRect(ctx, 238, 4, 164, 18, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(247, 241, 227, 0.28)';
    ctx.fillRect(246, 8, 148, 3);

    ctx.fillStyle = '#041014';
    ctx.fillRect(BOTTLE_X, BOTTLE_Y, BOTTLE_W, BOTTLE_H);
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.16)';
    ctx.lineWidth = 1;
    for (let col = 1; col < Core.COLS; col += 1) {
      const x = BOTTLE_X + col * CELL;
      ctx.beginPath();
      ctx.moveTo(x, BOTTLE_Y);
      ctx.lineTo(x, BOTTLE_Y + BOTTLE_H);
      ctx.stroke();
    }
    for (let row = 1; row < Core.ROWS; row += 1) {
      const y = BOTTLE_Y + row * CELL;
      ctx.beginPath();
      ctx.moveTo(BOTTLE_X, y);
      ctx.lineTo(BOTTLE_X + BOTTLE_W, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.22)';
    ctx.strokeRect(BOTTLE_X, BOTTLE_Y, BOTTLE_W, BOTTLE_H);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    roundedRect(ctx, BOTTLE_X + 8, BOTTLE_Y + 12, 8, BOTTLE_H - 24, 4);
    ctx.fill();
    ctx.restore();
  }

  function drawBlock(index, color) {
    const row = Math.floor(index / Core.COLS);
    const col = index % Core.COLS;
    const x = BOTTLE_X + col * CELL;
    const y = BOTTLE_Y + row * CELL;
    const palette = PALETTE[color];
    const gradient = ctx.createLinearGradient(x, y, x, y + CELL);
    gradient.addColorStop(0, palette.light);
    gradient.addColorStop(0.55, palette.mid);
    gradient.addColorStop(1, palette.dark);
    ctx.fillStyle = gradient;
    roundedRect(ctx, x + 3, y + 3, CELL - 6, CELL - 6, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(4, 12, 15, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.ellipse(x + 14, y + 12, 6, 4, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawVirus(index, color) {
    const point = cellCenter(index);
    const palette = PALETTE[color];
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.strokeStyle = palette.dark;
    ctx.lineWidth = 2;
    for (let spike = 0; spike < 8; spike += 1) {
      const angle = (spike / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 10, Math.sin(angle) * 10);
      ctx.lineTo(Math.cos(angle) * 16, Math.sin(angle) * 16);
      ctx.stroke();
    }
    const gradient = ctx.createRadialGradient(-5, -6, 2, 0, 0, 17);
    gradient.addColorStop(0, palette.light);
    gradient.addColorStop(0.6, palette.mid);
    gradient.addColorStop(1, palette.dark);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.dark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.arc(-4.5, -2, 3.6, 0, Math.PI * 2);
    ctx.arc(4.5, -2, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#15232a';
    ctx.beginPath();
    ctx.arc(-4.5, -2, 1.7, 0, Math.PI * 2);
    ctx.arc(4.5, -2, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.dark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 4, 5, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.restore();
  }

  function drawBoard() {
    for (let index = 0; index < Core.CELLS; index += 1) {
      const value = state.core.board[index];
      if (value === 0) {
        continue;
      }
      if (state.core.viruses.has(index)) {
        drawVirus(index, value);
      } else {
        drawBlock(index, value);
      }
    }
  }

  function drawPiece() {
    if (!state.core.piece) {
      return;
    }
    Core.pieceCells(state.core.piece).forEach((cell) => {
      const index = Core.boardIndex(cell.row, cell.col);
      drawBlock(index, cell.color);
    });
  }

  function drawFlash() {
    const now = performance.now();
    if (now >= state.flash.until) {
      return;
    }
    const alpha = Math.max(0, (state.flash.until - now) / 260);
    state.flash.cells.forEach((index) => {
      const point = cellCenter(index);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.32})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y, CELL * 0.34, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    drawBottle();
    drawBoard();
    drawPiece();
    drawFlash();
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

  function doAction(action) {
    if (state.core.phase === 'won' || state.core.phase === 'over') {
      return;
    }
    if (action === 'left') {
      applyResult(Core.move(state.core, -1));
      return;
    }
    if (action === 'right') {
      applyResult(Core.move(state.core, 1));
      return;
    }
    if (action === 'rotate') {
      applyResult(Core.rotate(state.core));
      return;
    }
    if (action === 'down') {
      applyResult(Core.softDrop(state.core));
      return;
    }
    if (action === 'drop') {
      applyResult(Core.hardDrop(state.core));
    }
  }

  function bindControl(button) {
    const action = button.dataset.action;
    const repeats = action === 'left' || action === 'right' || action === 'down';
    let timer = null;
    const stop = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      doAction(action);
      if (button.setPointerCapture) {
        button.setPointerCapture(event.pointerId);
      }
      if (repeats) {
        stop();
        timer = window.setInterval(() => doAction(action), 115);
      }
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => {
      button.addEventListener(name, stop);
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        doAction(action);
      }
    });
  }

  controlButtons.forEach(bindControl);
  newButton.addEventListener('click', newGame);
  overlayNext.addEventListener('click', newGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'a') {
      event.preventDefault();
      doAction('left');
      return;
    }
    if (key === 'arrowright' || key === 'd') {
      event.preventDefault();
      doAction('right');
      return;
    }
    if (key === 'arrowdown' || key === 's') {
      event.preventDefault();
      doAction('down');
      return;
    }
    if ((key === 'arrowup' || key === 'w' || key === 'x' || key === 'z') && !event.repeat) {
      event.preventDefault();
      doAction('rotate');
      return;
    }
    if (event.code === 'Space' && !event.repeat) {
      event.preventDefault();
      doAction('drop');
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

  let lastTime = performance.now();
  let accumulator = 0;
  const FIXED_STEP = 1 / 120;

  function frame(now) {
    const delta = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    state.clock = now / 1000;
    if (state.core.phase === 'playing') {
      accumulator = Math.min(accumulator + delta, 0.2);
      let steps = 0;
      while (accumulator >= FIXED_STEP && steps < 20) {
        const result = Core.update(state.core, FIXED_STEP);
        if (result.events.length > 0) {
          handleEvents(result.events);
        }
        accumulator -= FIXED_STEP;
        steps += 1;
      }
    } else {
      accumulator = 0;
    }
    draw();
    window.requestAnimationFrame(frame);
  }

  setupCanvas();
  updateHUD();
  renderOverlay();
  window.requestAnimationFrame(frame);
})();
