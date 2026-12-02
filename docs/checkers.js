(function () {
  const Core = window.CheckersCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('checkers-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('checkers-overlay');
  const overlayTitle = document.getElementById('checkers-overlay-title');
  const overlayText = document.getElementById('checkers-overlay-text');
  const overlayNext = document.getElementById('checkers-overlay-next');
  const statusDot = document.getElementById('checkers-status-dot');
  const statusText = document.getElementById('checkers-status-text');
  const playerEl = document.getElementById('checkers-player');
  const aiEl = document.getElementById('checkers-ai');
  const bestEl = document.getElementById('checkers-best');
  const newButton = document.getElementById('checkers-new');

  const STORAGE_KEY = 'wlmg-checkers-best';
  const W = 640;
  const H = 640;
  const BOARD = 56;
  const CELL = 66;
  const RADIUS = 24;
  const PLAYER_COLOR = '#65e5ef';
  const AI_COLOR = '#f6d365';

  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    selected: -1,
    hover: -1,
    aiTimer: null,
    dpr: 1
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
    const counts = Core.counts(state.core);
    if (state.core.phase === 'over') {
      if (state.core.winner === 'player') {
        return t('checkers.wonStatus');
      }
      if (state.core.winner === 'ai') {
        return t('checkers.lostStatus');
      }
      return t('checkers.drawStatus');
    }
    if (state.core.turn === Core.AI) {
      return t('checkers.aiStatus');
    }
    if (state.core.mustContinue !== null) {
      return t('checkers.continueStatus');
    }
    return format(t('checkers.runningStatus'), { player: counts.player, ai: counts.ai });
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    playerEl.textContent = String(counts.player);
    aiEl.textContent = String(counts.ai);
    bestEl.textContent = state.best === null ? '—' : String(state.best);
    statusText.textContent = statusMessage();
    const turnClass = state.core.phase === 'over'
      ? 'over'
      : (state.core.turn === Core.AI ? 'ai' : 'player');
    statusDot.className = `checkers-status-dot ${turnClass}`;
    canvas.setAttribute('aria-busy', state.core.phase === 'over' ? 'true' : 'false');
  }

  function renderOverlay() {
    if (state.core.phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    const counts = Core.counts(state.core);
    if (state.core.winner === 'player') {
      overlayTitle.textContent = t('checkers.wonTitle');
    } else if (state.core.winner === 'ai') {
      overlayTitle.textContent = t('checkers.lostTitle');
    } else {
      overlayTitle.textContent = t('checkers.drawTitle');
    }
    overlayText.textContent = format(t('checkers.overText'), {
      player: counts.player,
      ai: counts.ai,
      best: state.best === null ? '—' : state.best
    });
    overlayNext.textContent = t('checkers.playAgain');
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function clearAiTimer() {
    if (state.aiTimer !== null) {
      window.clearTimeout(state.aiTimer);
      state.aiTimer = null;
    }
  }

  function scheduleAi() {
    clearAiTimer();
    if (state.core.phase === 'playing' && state.core.turn === Core.AI) {
      state.aiTimer = window.setTimeout(runAi, 500);
    }
  }

  function processResult(result) {
    if (state.core.phase === 'over') {
      syncBest();
    }
    if (state.core.phase === 'playing') {
      if (state.core.turn === Core.AI) {
        state.selected = -1;
        scheduleAi();
      } else if (state.core.mustContinue !== null) {
        state.selected = state.core.mustContinue;
        clearAiTimer();
      } else {
        state.selected = -1;
        clearAiTimer();
      }
    } else {
      state.selected = -1;
      clearAiTimer();
    }
    state.hover = -1;
    updateHUD();
    renderOverlay();
    draw();
  }

  function runAi() {
    state.aiTimer = null;
    if (state.core.phase !== 'playing' || state.core.turn !== Core.AI) {
      return;
    }
    const result = Core.aiStep(state.core);
    processResult(result);
  }

  function playMove(from, to) {
    const result = Core.play(state.core, from, to);
    if (!result.ok) {
      return;
    }
    processResult(result);
  }

  function movesForSelected() {
    if (state.selected < 0) {
      return [];
    }
    return Core.movesFor(state.core, state.selected);
  }

  function isLegalDestination(index) {
    return movesForSelected().some((move) => move.to === index);
  }

  function newGame() {
    clearAiTimer();
    state.core = Core.create();
    state.overlayShown = false;
    state.selected = -1;
    state.hover = -1;
    updateHUD();
    renderOverlay();
    draw();
  }

  function cellToIndex(index) {
    return {
      row: Math.floor(index / Core.SIZE),
      col: index % Core.SIZE
    };
  }

  function cellCenter(index) {
    const { row, col } = cellToIndex(index);
    return {
      x: BOARD + col * CELL + CELL / 2,
      y: BOARD + row * CELL + CELL / 2
    };
  }

  function cellFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return -1;
    }
    const x = (event.clientX - rect.left) * (W / rect.width);
    const y = (event.clientY - rect.top) * (H / rect.height);
    if (x < BOARD || x >= BOARD + 8 * CELL || y < BOARD || y >= BOARD + 8 * CELL) {
      return -1;
    }
    const col = Math.floor((x - BOARD) / CELL);
    const row = Math.floor((y - BOARD) / CELL);
    return row * Core.SIZE + col;
  }

  function playerCanSelect(index) {
    return state.core.phase === 'playing'
      && state.core.turn === Core.PLAYER
      && Core.colorOf(state.core.board[index]) === Core.PLAYER
      && Core.movesFor(state.core, index).length > 0;
  }

  function handleClick(index) {
    if (index < 0 || state.core.phase !== 'playing' || state.core.turn !== Core.PLAYER) {
      return;
    }
    if (state.core.mustContinue !== null) {
      if (isLegalDestination(index)) {
        playMove(state.core.mustContinue, index);
      }
      return;
    }
    if (isLegalDestination(index) && state.selected >= 0) {
      playMove(state.selected, index);
      return;
    }
    if (playerCanSelect(index)) {
      state.selected = index;
      state.hover = -1;
      draw();
      return;
    }
    state.selected = -1;
    state.hover = -1;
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

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0d241c');
    bg.addColorStop(0.55, '#06150f');
    bg.addColorStop(1, '#020806');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 430);
    glow.addColorStop(0, 'rgba(246, 211, 101, 0.07)');
    glow.addColorStop(1, 'rgba(246, 211, 101, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#3b2c1e';
    roundedRect(ctx, BOARD - 14, BOARD - 14, 8 * CELL + 28, 8 * CELL + 28, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(246, 211, 101, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawSquares() {
    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const x = BOARD + col * CELL;
        const y = BOARD + row * CELL;
        const dark = (row + col) % 2 === 1;
        ctx.fillStyle = dark ? '#1d4a38' : '#0a2018';
        ctx.fillRect(x, y, CELL, CELL);
        if (dark) {
          ctx.strokeStyle = 'rgba(199, 243, 107, 0.06)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
        }
      }
    }
    ctx.strokeStyle = 'rgba(199, 243, 107, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(BOARD, BOARD, 8 * CELL, 8 * CELL);
  }

  function drawCrown(point, player) {
    ctx.save();
    ctx.translate(point.x, point.y + 2);
    ctx.fillStyle = player ? 'rgba(8, 52, 60, 0.86)' : 'rgba(92, 58, 8, 0.86)';
    ctx.beginPath();
    ctx.moveTo(-10, 6);
    ctx.lineTo(-8, -4);
    ctx.lineTo(-3, 1);
    ctx.lineTo(0, -7);
    ctx.lineTo(3, 1);
    ctx.lineTo(8, -4);
    ctx.lineTo(10, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawDisc(index) {
    const code = state.core.board[index];
    if (code === Core.EMPTY) {
      return;
    }
    const player = Core.colorOf(code) === Core.PLAYER;
    const point = cellCenter(index);
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(point.x + 2, point.y + 5, RADIUS + 1, RADIUS - 2, 0, 0, Math.PI * 2);
    ctx.fill();

    const gradient = ctx.createRadialGradient(
      point.x - 8,
      point.y - 9,
      2,
      point.x,
      point.y,
      RADIUS + 4
    );
    if (player) {
      gradient.addColorStop(0, '#d6fbff');
      gradient.addColorStop(0.5, PLAYER_COLOR);
      gradient.addColorStop(1, '#1a7182');
    } else {
      gradient.addColorStop(0, '#fff5c9');
      gradient.addColorStop(0.5, AI_COLOR);
      gradient.addColorStop(1, '#9a6a14');
    }
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(point.x, point.y, RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = player ? 'rgba(10, 68, 80, 0.8)' : 'rgba(91, 57, 9, 0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.beginPath();
    ctx.ellipse(point.x - 8, point.y - 9, 6, 4, -0.6, 0, Math.PI * 2);
    ctx.fill();

    if (Core.isKing(code)) {
      drawCrown(point, player);
    }
    ctx.restore();
  }

  function drawLastMove() {
    if (!state.core.lastMove) {
      return;
    }
    const from = cellCenter(state.core.lastMove.from);
    const to = cellCenter(state.core.lastMove.to);
    ctx.strokeStyle = 'rgba(246, 211, 101, 0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(246, 211, 101, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(to.x, to.y, RADIUS + 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawSelection() {
    if (state.core.phase !== 'playing') {
      return;
    }
    const moves = Core.legalMoves(state.core);
    if (state.core.turn === Core.PLAYER) {
      const sources = new Set(moves.map((move) => move.from));
      sources.forEach((index) => {
        const point = cellCenter(index);
        ctx.strokeStyle = 'rgba(199, 243, 107, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(point.x, point.y, RADIUS + 3, 0, Math.PI * 2);
        ctx.stroke();
      });
    }

    if (state.selected >= 0) {
      const point = cellCenter(state.selected);
      ctx.strokeStyle = '#c7f36b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(point.x, point.y, RADIUS + 5, 0, Math.PI * 2);
      ctx.stroke();
      movesForSelected().forEach((move) => {
        const target = cellCenter(move.to);
        ctx.fillStyle = 'rgba(199, 243, 107, 0.85)';
        ctx.beginPath();
        ctx.arc(target.x, target.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(199, 243, 107, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(target.x, target.y, 13, 0, Math.PI * 2);
        ctx.stroke();
      });
    }

    if (state.hover >= 0 && isLegalDestination(state.hover)) {
      const point = cellCenter(state.hover);
      ctx.strokeStyle = '#f6d365';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(point.x, point.y, RADIUS + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    drawSquares();
    drawLastMove();
    for (let index = 0; index < Core.CELLS; index += 1) {
      drawDisc(index);
    }
    drawSelection();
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

  canvas.addEventListener('pointermove', (event) => {
    const index = cellFromEvent(event);
    const legal = index >= 0 && isLegalDestination(index);
    const selectable = index >= 0 && state.selected < 0 && playerCanSelect(index);
    state.hover = legal ? index : -1;
    canvas.style.cursor = legal || selectable ? 'pointer' : 'default';
    draw();
  });

  canvas.addEventListener('pointerleave', () => {
    state.hover = -1;
    canvas.style.cursor = 'default';
    draw();
  });

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    handleClick(cellFromEvent(event));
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
})();
