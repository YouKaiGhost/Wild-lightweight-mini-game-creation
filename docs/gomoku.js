(function () {
  const Core = window.GomokuCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('gomoku-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('gomoku-overlay');
  const overlayTitle = document.getElementById('gomoku-overlay-title');
  const overlayText = document.getElementById('gomoku-overlay-text');
  const overlayNew = document.getElementById('gomoku-overlay-new');
  const turnDot = document.getElementById('gomoku-turn-dot');
  const turnText = document.getElementById('gomoku-turn-text');
  const statusText = document.getElementById('gomoku-status');
  const blackCount = document.getElementById('gomoku-black-count');
  const whiteCount = document.getElementById('gomoku-white-count');
  const moveCount = document.getElementById('gomoku-move-count');
  const historyEl = document.getElementById('gomoku-history');
  const undoButton = document.getElementById('gomoku-undo');
  const newGameButton = document.getElementById('gomoku-new');

  const LOGICAL = 640;
  const PADDING = 40;
  const AI_DELAY = 180;

  const state = {
    core: Core.create(),
    history: [],
    undoStack: [],
    message: null,
    hover: null,
    focus: { row: 7, column: 7 },
    aiThinking: false,
    aiTimer: null,
    aiRequest: 0,
    overlayShown: false
  };

  const boardLayer = document.createElement('canvas');
  boardLayer.width = LOGICAL;
  boardLayer.height = LOGICAL;
  const boardCtx = boardLayer.getContext('2d');

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function spacing() {
    return (LOGICAL - PADDING * 2) / (Core.SIZE - 1);
  }

  function pointPosition(row, column) {
    const step = spacing();
    return {
      x: PADDING + column * step,
      y: PADDING + row * step
    };
  }

  function boardPointFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * LOGICAL;
    const y = ((event.clientY - rect.top) / rect.height) * LOGICAL;
    const step = spacing();
    const column = Math.round((x - PADDING) / step);
    const row = Math.round((y - PADDING) / step);
    if (!Core.inBounds(row, column)) {
      return null;
    }
    const point = pointPosition(row, column);
    if (Math.hypot(x - point.x, y - point.y) > step * 0.55) {
      return null;
    }
    return { row, column };
  }

  function paintBoardLayer() {
    const start = PADDING;
    const end = LOGICAL - PADDING;
    const step = spacing();

    boardCtx.clearRect(0, 0, LOGICAL, LOGICAL);

    const paper = boardCtx.createLinearGradient(0, 0, LOGICAL, LOGICAL);
    paper.addColorStop(0, '#edf1df');
    paper.addColorStop(0.5, '#d5dfc3');
    paper.addColorStop(1, '#b7c9a2');
    boardCtx.fillStyle = paper;
    boardCtx.fillRect(0, 0, LOGICAL, LOGICAL);

    boardCtx.save();
    boardCtx.globalAlpha = 0.14;
    boardCtx.strokeStyle = '#5f7a50';
    boardCtx.lineWidth = 1;
    for (let index = -LOGICAL; index < LOGICAL * 2; index += 22) {
      boardCtx.beginPath();
      boardCtx.moveTo(index, 0);
      boardCtx.lineTo(index - LOGICAL, LOGICAL);
      boardCtx.stroke();
    }
    boardCtx.restore();

    const glow = boardCtx.createRadialGradient(310, 280, 20, 320, 320, 430);
    glow.addColorStop(0, 'rgba(255, 255, 244, 0.4)');
    glow.addColorStop(1, 'rgba(55, 83, 45, 0.12)');
    boardCtx.fillStyle = glow;
    boardCtx.fillRect(0, 0, LOGICAL, LOGICAL);

    boardCtx.strokeStyle = 'rgba(31, 42, 36, 0.62)';
    boardCtx.lineWidth = 1.25;
    boardCtx.lineCap = 'round';
    for (let index = 0; index < Core.SIZE; index += 1) {
      const offset = index * step;
      boardCtx.beginPath();
      boardCtx.moveTo(start + offset, start);
      boardCtx.lineTo(start + offset, end);
      boardCtx.stroke();

      boardCtx.beginPath();
      boardCtx.moveTo(start, start + offset);
      boardCtx.lineTo(end, start + offset);
      boardCtx.stroke();
    }

    boardCtx.fillStyle = 'rgba(47, 107, 79, 0.82)';
    Core.starPoints().forEach((point) => {
      const position = pointPosition(point.row, point.column);
      boardCtx.beginPath();
      boardCtx.arc(position.x, position.y, 4.2, 0, Math.PI * 2);
      boardCtx.fill();
    });
  }

  function drawStone(context, x, y, radius, color, alpha) {
    context.save();
    context.globalAlpha = alpha === undefined ? 1 : alpha;

    context.beginPath();
    context.ellipse(x + radius * 0.1, y + radius * 0.18, radius * 0.98, radius * 0.9, 0, 0, Math.PI * 2);
    context.fillStyle = 'rgba(24, 37, 20, 0.24)';
    context.fill();

    const gradient = context.createRadialGradient(
      x - radius * 0.36,
      y - radius * 0.4,
      radius * 0.08,
      x,
      y,
      radius * 1.08
    );
    if (color === Core.BLACK) {
      gradient.addColorStop(0, '#5d655d');
      gradient.addColorStop(0.35, '#2c332e');
      gradient.addColorStop(1, '#0c110e');
    } else {
      gradient.addColorStop(0, '#fffef8');
      gradient.addColorStop(0.55, '#f2ecdc');
      gradient.addColorStop(1, '#c9c0ad');
    }

    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = gradient;
    context.fill();
    context.lineWidth = Math.max(1, radius * 0.06);
    context.strokeStyle = color === Core.BLACK
      ? 'rgba(0, 0, 0, 0.42)'
      : 'rgba(83, 70, 47, 0.34)';
    context.stroke();
    context.restore();
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(boardLayer, 0, 0, LOGICAL, LOGICAL);

    const radius = spacing() * 0.45;

    for (let index = 0; index < state.core.board.length; index += 1) {
      const color = state.core.board[index];
      if (color === Core.EMPTY) {
        continue;
      }
      const row = Math.floor(index / Core.SIZE);
      const column = index % Core.SIZE;
      const point = pointPosition(row, column);
      drawStone(ctx, point.x, point.y, radius, color, 1);
    }

    if (state.core.winLine.length >= 5) {
      const first = state.core.winLine[0];
      const last = state.core.winLine[state.core.winLine.length - 1];
      const a = pointPosition(first.row, first.column);
      const b = pointPosition(last.row, last.column);
      ctx.save();
      ctx.globalAlpha = 0.78;
      ctx.strokeStyle = '#e4572e';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    }

    if (state.core.lastMove) {
      const point = pointPosition(state.core.lastMove.row, state.core.lastMove.column);
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = state.core.lastMove.color === Core.BLACK
        ? 'rgba(247, 241, 227, 0.92)'
        : 'rgba(31, 42, 36, 0.76)';
      ctx.fill();
    }

    if (state.hover
      && state.core.phase === 'playing'
      && !state.aiThinking
      && state.core.turn === Core.BLACK
      && state.core.board[Core.indexOf(state.hover.row, state.hover.column)] === Core.EMPTY) {
      const point = pointPosition(state.hover.row, state.hover.column);
      drawStone(ctx, point.x, point.y, radius, Core.BLACK, 0.36);
    }

    if (document.activeElement === canvas) {
      const point = pointPosition(state.focus.row, state.focus.column);
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius * 0.94, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(228, 87, 46, 0.94)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pixels = Math.round(LOGICAL * dpr);
    if (canvas.width !== pixels) {
      canvas.width = pixels;
      canvas.height = pixels;
    }
    draw();
  }

  function snapshot() {
    return {
      core: Core.clone(state.core),
      history: state.history.slice()
    };
  }

  function canPlay() {
    return state.core.phase === 'playing'
      && state.core.turn === Core.BLACK
      && !state.aiThinking;
  }

  function cancelAI() {
    state.aiRequest += 1;
    state.aiThinking = false;
    if (state.aiTimer !== null) {
      window.clearTimeout(state.aiTimer);
      state.aiTimer = null;
    }
  }

  function appendMove(color, row, column) {
    state.history.push({
      color,
      text: Core.coord(row, column)
    });
  }

  function playHuman(row, column) {
    if (!canPlay()) {
      return;
    }

    const result = Core.place(state.core, row, column);
    if (!result.ok) {
      state.message = result.reason === 'occupied'
        ? t('gomoku.occupied')
        : t('gomoku.gameOver');
      render();
      return;
    }

    state.undoStack.push(snapshot());
    state.core = result.state;
    appendMove(Core.BLACK, row, column);
    state.message = null;
    state.focus = { row, column };
    state.overlayShown = false;
    render();

    if (state.core.phase === 'playing') {
      armAI();
    }
  }

  function armAI() {
    if (!window.GomokuAI
      || state.core.phase !== 'playing'
      || state.core.turn !== Core.WHITE
      || state.aiThinking
      || state.aiTimer !== null) {
      return;
    }

    const request = state.aiRequest;
    state.aiThinking = true;
    state.message = null;
    render();

    state.aiTimer = window.setTimeout(() => {
      state.aiTimer = null;
      if (request !== state.aiRequest
        || state.core.phase !== 'playing'
        || state.core.turn !== Core.WHITE) {
        return;
      }

      const move = window.GomokuAI.chooseMove(state.core);
      state.aiThinking = false;

      if (!move) {
        state.message = t('gomoku.noMove');
        render();
        return;
      }

      const result = Core.place(state.core, move.row, move.column);
      if (result.ok) {
        state.core = result.state;
        appendMove(Core.WHITE, move.row, move.column);
      } else {
        state.message = t('gomoku.noMove');
      }
      render();
    }, AI_DELAY);
  }

  function undo() {
    if (state.undoStack.length === 0) {
      return;
    }
    cancelAI();
    const previous = state.undoStack.pop();
    state.core = previous.core;
    state.history = previous.history;
    state.message = null;
    state.hover = null;
    state.overlayShown = false;
    render();
    canvas.focus();
  }

  function newGame() {
    cancelAI();
    state.core = Core.create();
    state.history = [];
    state.undoStack = [];
    state.message = null;
    state.hover = null;
    state.aiThinking = false;
    state.overlayShown = false;
    state.focus = { row: 7, column: 7 };
    render();
    canvas.focus();
  }

  function resultInfo() {
    if (state.core.winner === Core.BLACK) {
      return {
        title: t('gomoku.youWinTitle'),
        text: format(t('gomoku.youWinText'), {
          move: state.core.lastMove ? Core.coord(state.core.lastMove.row, state.core.lastMove.column) : ''
        })
      };
    }
    if (state.core.winner === Core.WHITE) {
      return {
        title: t('gomoku.aiWinTitle'),
        text: format(t('gomoku.aiWinText'), {
          move: state.core.lastMove ? Core.coord(state.core.lastMove.row, state.core.lastMove.column) : ''
        })
      };
    }
    return {
      title: t('gomoku.drawTitle'),
      text: t('gomoku.drawText')
    };
  }

  function renderStatus() {
    if (state.core.phase === 'over') {
      statusText.textContent = resultInfo().text;
      return;
    }
    if (state.aiThinking) {
      statusText.textContent = t('gomoku.thinking');
      return;
    }
    if (state.message) {
      statusText.textContent = state.message;
      return;
    }
    statusText.textContent = state.core.turn === Core.BLACK
      ? t('gomoku.yourMove')
      : t('gomoku.aiTurnStatus');
  }

  function renderHistory() {
    historyEl.textContent = '';
    undoButton.disabled = state.undoStack.length === 0;

    if (state.history.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'move-empty';
      empty.textContent = t('common.noMoves');
      historyEl.appendChild(empty);
      return;
    }

    for (let index = 0; index < state.history.length; index += 2) {
      const row = document.createElement('li');
      row.className = 'move-row';

      const number = document.createElement('span');
      number.className = 'move-index';
      number.textContent = `${index / 2 + 1}.`;

      const first = document.createElement('span');
      first.className = 'move-first';
      first.textContent = state.history[index].text;

      const second = document.createElement('span');
      second.className = 'move-second';
      second.textContent = state.history[index + 1]
        ? state.history[index + 1].text
        : '';

      row.append(number, first, second);
      historyEl.appendChild(row);
    }

    historyEl.scrollTop = historyEl.scrollHeight;
  }

  function render() {
    const over = state.core.phase === 'over';
    turnDot.className = 'gomoku-turn-dot';
    if (over) {
      turnDot.classList.add('over');
    } else {
      turnDot.classList.add(state.core.turn === Core.BLACK ? 'black' : 'white');
    }
    turnText.textContent = over
      ? t('gomoku.gameOver')
      : (state.aiThinking || state.core.turn === Core.WHITE ? t('gomoku.aiTurn') : t('gomoku.yourTurn'));

    renderStatus();

    blackCount.textContent = String(state.core.board.filter((cell) => cell === Core.BLACK).length);
    whiteCount.textContent = String(state.core.board.filter((cell) => cell === Core.WHITE).length);
    moveCount.textContent = String(state.core.moves);
    renderHistory();

    if (over) {
      const result = resultInfo();
      overlayTitle.textContent = result.title;
      overlayText.textContent = result.text;
      overlay.classList.remove('is-hidden');
      overlay.setAttribute('aria-hidden', 'false');
      if (!state.overlayShown) {
        state.overlayShown = true;
        overlayNew.focus({ preventScroll: true });
      }
    } else {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
    }

    canvas.setAttribute('aria-busy', state.aiThinking ? 'true' : 'false');
    draw();
  }

  function focusPoint(row, column) {
    state.focus = {
      row: Math.max(0, Math.min(Core.SIZE - 1, row)),
      column: Math.max(0, Math.min(Core.SIZE - 1, column))
    };
    draw();
  }

  canvas.addEventListener('pointermove', (event) => {
    const point = boardPointFromEvent(event);
    state.hover = point;
    canvas.style.cursor = point && canPlay() ? 'pointer' : 'default';
    draw();
  });

  canvas.addEventListener('pointerleave', () => {
    state.hover = null;
    canvas.style.cursor = 'default';
    draw();
  });

  canvas.addEventListener('click', (event) => {
    const point = boardPointFromEvent(event);
    if (!point) {
      return;
    }
    canvas.focus();
    playHuman(point.row, point.column);
  });

  canvas.addEventListener('focus', draw);
  canvas.addEventListener('blur', draw);

  canvas.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    const key = event.key.toLowerCase();
    if (key === 'arrowup' || key === 'arrowdown' || key === 'arrowleft' || key === 'arrowright') {
      event.preventDefault();
      const row = state.focus.row + (key === 'arrowdown' ? 1 : (key === 'arrowup' ? -1 : 0));
      const column = state.focus.column + (key === 'arrowright' ? 1 : (key === 'arrowleft' ? -1 : 0));
      focusPoint(row, column);
      return;
    }
    if (key === 'enter' || key === ' ') {
      event.preventDefault();
      if (!event.repeat) {
        playHuman(state.focus.row, state.focus.column);
      }
      return;
    }
    if (key === 'u' && !event.repeat) {
      event.preventDefault();
      undo();
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      newGame();
    }
  });

  document.addEventListener('languagechange', render);
  window.addEventListener('resize', setupCanvas);

  undoButton.addEventListener('click', undo);
  newGameButton.addEventListener('click', newGame);
  overlayNew.addEventListener('click', newGame);

  paintBoardLayer();
  setupCanvas();
  render();
})();
