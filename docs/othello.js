(function () {
  const Core = window.OthelloCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('othello-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('othello-overlay');
  const overlayTitle = document.getElementById('othello-overlay-title');
  const overlayText = document.getElementById('othello-overlay-text');
  const overlayNext = document.getElementById('othello-overlay-next');
  const statusDot = document.getElementById('othello-status-dot');
  const statusText = document.getElementById('othello-status-text');
  const lastEl = document.getElementById('othello-last');
  const blackEl = document.getElementById('othello-black');
  const whiteEl = document.getElementById('othello-white');
  const bestEl = document.getElementById('othello-best');
  const newButton = document.getElementById('othello-new');

  const STORAGE_KEY = 'wlmg-othello-best';
  const W = 720;
  const H = 720;
  const BOARD = 60;
  const CELL = 75;
  const BOARD_SIZE = CELL * Core.SIZE;
  const DISC = 28;

  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    hover: -1,
    badIndex: -1,
    lastMove: null,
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
    const result = Core.counts(state.core);
    if (state.core.phase === 'over') {
      if (state.core.winner === 'player') {
        return format(t('othello.wonStatus'), { black: result.black, white: result.white });
      }
      if (state.core.winner === 'ai') {
        return format(t('othello.lostStatus'), { black: result.black, white: result.white });
      }
      return format(t('othello.drawStatus'), { black: result.black, white: result.white });
    }
    return format(t('othello.runningStatus'), { black: result.black, white: result.white });
  }

  function lastMoveMessage() {
    if (!state.lastMove) {
      return t('othello.lastNone');
    }
    const who = t(state.lastMove.player === Core.BLACK ? 'othello.you' : 'othello.ai');
    return format(t('othello.lastMove'), {
      who,
      cell: Core.coordinate(state.lastMove.index)
    });
  }

  function updateHUD() {
    const result = Core.counts(state.core);
    blackEl.textContent = String(result.black);
    whiteEl.textContent = String(result.white);
    bestEl.textContent = state.best === null ? '—' : String(state.best);
    statusText.textContent = statusMessage();
    lastEl.textContent = lastMoveMessage();
    statusDot.className = `othello-status-dot ${state.core.phase}`;
    canvas.setAttribute('aria-busy', state.core.phase === 'over' ? 'true' : 'false');
  }

  function renderOverlay() {
    if (state.core.phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    const result = Core.counts(state.core);
    if (state.core.winner === 'player') {
      overlayTitle.textContent = t('othello.wonTitle');
    } else if (state.core.winner === 'ai') {
      overlayTitle.textContent = t('othello.lostTitle');
    } else {
      overlayTitle.textContent = t('othello.drawTitle');
    }
    overlayText.textContent = format(t('othello.overText'), {
      black: result.black,
      white: result.white,
      best: state.best === null ? '—' : state.best
    });
    overlayNext.textContent = t('othello.playAgain');
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function legalSet() {
    const set = new Set();
    if (state.core.phase !== 'playing') {
      return set;
    }
    Core.legalMoves(state.core, Core.BLACK).forEach((move) => set.add(move.index));
    return set;
  }

  function cellCenter(index) {
    const row = Math.floor(index / Core.SIZE);
    const column = index % Core.SIZE;
    return {
      x: BOARD + column * CELL + CELL / 2,
      y: BOARD + row * CELL + CELL / 2
    };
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
    bg.addColorStop(0, '#10281e');
    bg.addColorStop(0.55, '#081812');
    bg.addColorStop(1, '#040d09');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 480);
    glow.addColorStop(0, 'rgba(199, 243, 107, 0.08)');
    glow.addColorStop(1, 'rgba(199, 243, 107, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#3b2c1e';
    roundedRect(ctx, BOARD - 15, BOARD - 15, BOARD_SIZE + 30, BOARD_SIZE + 30, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(246, 211, 101, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const felt = ctx.createLinearGradient(BOARD, BOARD, BOARD, BOARD + BOARD_SIZE);
    felt.addColorStop(0, '#1d5a42');
    felt.addColorStop(0.5, '#174b37');
    felt.addColorStop(1, '#103a2b');
    ctx.fillStyle = felt;
    ctx.fillRect(BOARD, BOARD, BOARD_SIZE, BOARD_SIZE);

    ctx.strokeStyle = 'rgba(5, 18, 13, 0.45)';
    ctx.lineWidth = 1.5;
    for (let index = 0; index <= Core.SIZE; index += 1) {
      const offset = BOARD + index * CELL;
      ctx.beginPath();
      ctx.moveTo(offset, BOARD);
      ctx.lineTo(offset, BOARD + BOARD_SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(BOARD, offset);
      ctx.lineTo(BOARD + BOARD_SIZE, offset);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(199, 243, 107, 0.24)';
    ctx.lineWidth = 2;
    ctx.strokeRect(BOARD, BOARD, BOARD_SIZE, BOARD_SIZE);

    [[2, 2], [2, 6], [6, 2], [6, 6]].forEach(([row, column]) => {
      ctx.fillStyle = 'rgba(4, 15, 11, 0.55)';
      ctx.beginPath();
      ctx.arc(
        BOARD + column * CELL + CELL / 2,
        BOARD + row * CELL + CELL / 2,
        5,
        0,
        Math.PI * 2
      );
      ctx.fill();
    });

    ctx.fillStyle = 'rgba(247, 241, 227, 0.45)';
    ctx.font = '700 11px "DejaVu Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let column = 0; column < Core.SIZE; column += 1) {
      ctx.fillText(
        'abcdefgh'[column],
        BOARD + column * CELL + CELL / 2,
        BOARD + BOARD_SIZE + 20
      );
    }
    ctx.textAlign = 'right';
    for (let row = 0; row < Core.SIZE; row += 1) {
      ctx.fillText(
        String(Core.SIZE - row),
        BOARD - 22,
        BOARD + row * CELL + CELL / 2
      );
    }
  }

  function drawLegalMoves() {
    if (state.core.phase !== 'playing') {
      return;
    }
    const pulse = 1 + Math.sin(state.clock * 3.4) * 0.12;
    Core.legalMoves(state.core, Core.BLACK).forEach((move) => {
      const point = cellCenter(move.index);
      ctx.fillStyle = 'rgba(199, 243, 107, 0.82)';
      ctx.beginPath();
      ctx.arc(point.x, point.y, 7 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(199, 243, 107, 0.26)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 13 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  function drawDisc(index, color) {
    const point = cellCenter(index);
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(point.x + 2, point.y + 5, DISC + 1, DISC - 2, 0, 0, Math.PI * 2);
    ctx.fill();

    const gradient = ctx.createRadialGradient(
      point.x - 9,
      point.y - 10,
      3,
      point.x,
      point.y,
      DISC + 3
    );
    if (color === Core.BLACK) {
      gradient.addColorStop(0, '#48534d');
      gradient.addColorStop(0.45, '#232b26');
      gradient.addColorStop(1, '#050806');
    } else {
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.55, '#f3ecd8');
      gradient.addColorStop(1, '#c9bb98');
    }
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(point.x, point.y, DISC, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color === Core.BLACK
      ? 'rgba(130, 150, 138, 0.45)'
      : 'rgba(107, 95, 68, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = color === Core.BLACK
      ? 'rgba(228, 244, 234, 0.28)'
      : 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.ellipse(point.x - 9, point.y - 10, 7, 5, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawLastMove() {
    if (!state.lastMove) {
      return;
    }
    const point = cellCenter(state.lastMove.index);
    ctx.strokeStyle = 'rgba(246, 211, 101, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(point.x, point.y, DISC + 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawOverlays() {
    if (state.hover >= 0) {
      const point = cellCenter(state.hover);
      ctx.strokeStyle = 'rgba(246, 211, 101, 0.85)';
      ctx.lineWidth = 2;
      roundedRect(ctx, point.x - CELL / 2 + 5, point.y - CELL / 2 + 5, CELL - 10, CELL - 10, 8);
      ctx.stroke();
    }
    if (state.badIndex >= 0) {
      const point = cellCenter(state.badIndex);
      ctx.strokeStyle = 'rgba(255, 125, 96, 0.9)';
      ctx.lineWidth = 3;
      roundedRect(ctx, point.x - CELL / 2 + 5, point.y - CELL / 2 + 5, CELL - 10, CELL - 10, 8);
      ctx.stroke();
    }
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    drawLegalMoves();
    for (let index = 0; index < Core.CELLS; index += 1) {
      const cell = state.core.board[index];
      if (cell === Core.BLACK || cell === Core.WHITE) {
        drawDisc(index, cell);
      }
    }
    drawLastMove();
    drawOverlays();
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

  function setBadCell(index) {
    state.badIndex = index;
    window.setTimeout(() => {
      if (state.badIndex === index) {
        state.badIndex = -1;
        draw();
      }
    }, 220);
  }

  function play(index) {
    if (state.core.phase !== 'playing') {
      return;
    }
    const result = Core.play(state.core, index);
    if (!result.ok) {
      setBadCell(index);
      return;
    }
    result.events.forEach((event) => {
      if (event.type === 'playerMove' || event.type === 'aiMove') {
        state.lastMove = {
          index: event.index,
          player: event.type === 'playerMove' ? Core.BLACK : Core.WHITE
        };
      }
    });
    if (result.over) {
      syncBest();
    }
    state.hover = -1;
    updateHUD();
    renderOverlay();
    draw();
  }

  function newGame() {
    state.core = Core.create();
    state.overlayShown = false;
    state.hover = -1;
    state.badIndex = -1;
    state.lastMove = null;
    updateHUD();
    renderOverlay();
    draw();
  }

  function cellFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return -1;
    }
    const x = (event.clientX - rect.left) * (W / rect.width);
    const y = (event.clientY - rect.top) * (H / rect.height);
    if (x < BOARD || x >= BOARD + BOARD_SIZE || y < BOARD || y >= BOARD + BOARD_SIZE) {
      return -1;
    }
    const column = Math.floor((x - BOARD) / CELL);
    const row = Math.floor((y - BOARD) / CELL);
    return row * Core.SIZE + column;
  }

  canvas.addEventListener('pointermove', (event) => {
    const index = cellFromEvent(event);
    const legal = legalSet();
    state.hover = legal.has(index) ? index : -1;
  });

  canvas.addEventListener('pointerleave', () => {
    state.hover = -1;
  });

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const index = cellFromEvent(event);
    if (index >= 0) {
      play(index);
    }
  });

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
    if (event.key.toLowerCase() === 'r' && !event.repeat) {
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
