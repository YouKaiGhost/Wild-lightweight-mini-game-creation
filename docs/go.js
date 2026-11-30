(function () {
  const Core = window.GoCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('go-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('go-overlay');
  const overlayTitle = document.getElementById('go-overlay-title');
  const overlayText = document.getElementById('go-overlay-text');
  const overlayNew = document.getElementById('go-overlay-new');
  const turnDot = document.getElementById('go-turn-dot');
  const turnText = document.getElementById('go-turn-text');
  const statusText = document.getElementById('go-status');
  const blackCount = document.getElementById('go-black-count');
  const whiteCount = document.getElementById('go-white-count');
  const captureCount = document.getElementById('go-captures');
  const historyEl = document.getElementById('go-history');
  const undoButton = document.getElementById('go-undo');
  const passButton = document.getElementById('go-pass');
  const newGameButton = document.getElementById('go-new');
  const sizeButtons = Array.from(document.querySelectorAll('.go-size-btn'));

  const LOGICAL = 640;
  const PADDING = 42;
  const AI_DELAY = 220;

  const state = {
    core: Core.create(9),
    history: [],
    undoStack: [],
    message: null,
    hover: null,
    focus: { row: 4, column: 4 },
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
    return (LOGICAL - PADDING * 2) / (state.core.size - 1);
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
    if (row < 0 || row >= state.core.size || column < 0 || column >= state.core.size) {
      return null;
    }
    const point = pointPosition(row, column);
    if (Math.hypot(x - point.x, y - point.y) > step * 0.56) {
      return null;
    }
    return { row, column };
  }

  function paintBoardLayer() {
    const size = state.core.size;
    const step = spacing();
    const start = PADDING;
    const end = LOGICAL - PADDING;

    boardCtx.clearRect(0, 0, LOGICAL, LOGICAL);

    const wood = boardCtx.createLinearGradient(0, 0, LOGICAL, LOGICAL);
    wood.addColorStop(0, '#e5c084');
    wood.addColorStop(0.5, '#d9ae6b');
    wood.addColorStop(1, '#c8944f');
    boardCtx.fillStyle = wood;
    boardCtx.fillRect(0, 0, LOGICAL, LOGICAL);

    boardCtx.save();
    boardCtx.globalAlpha = 0.08;
    boardCtx.strokeStyle = '#6e4218';
    boardCtx.lineWidth = 1;
    for (let index = 0; index < 22; index += 1) {
      const y = 18 + index * 29;
      boardCtx.beginPath();
      boardCtx.moveTo(0, y);
      boardCtx.bezierCurveTo(190, y - 9, 420, y + 10, LOGICAL, y - 3);
      boardCtx.stroke();
    }
    boardCtx.restore();

    const glow = boardCtx.createRadialGradient(310, 280, 20, 320, 320, 420);
    glow.addColorStop(0, 'rgba(255, 244, 211, 0.32)');
    glow.addColorStop(1, 'rgba(112, 67, 20, 0.12)');
    boardCtx.fillStyle = glow;
    boardCtx.fillRect(0, 0, LOGICAL, LOGICAL);

    boardCtx.strokeStyle = 'rgba(55, 37, 17, 0.78)';
    boardCtx.lineWidth = size === 19 ? 1.15 : 1.45;
    boardCtx.lineCap = 'round';
    for (let index = 0; index < size; index += 1) {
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

    boardCtx.fillStyle = 'rgba(55, 37, 17, 0.82)';
    Core.starPoints(size).forEach((point) => {
      const position = pointPosition(point.row, point.column);
      boardCtx.beginPath();
      boardCtx.arc(position.x, position.y, size === 19 ? 3.4 : 4.2, 0, Math.PI * 2);
      boardCtx.fill();
    });
  }

  function drawStone(context, x, y, radius, color, alpha) {
    context.save();
    context.globalAlpha = alpha === undefined ? 1 : alpha;

    context.beginPath();
    context.ellipse(x + radius * 0.1, y + radius * 0.18, radius * 0.98, radius * 0.9, 0, 0, Math.PI * 2);
    context.fillStyle = 'rgba(39, 26, 12, 0.26)';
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
      gradient.addColorStop(0, '#59615a');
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

    const radius = spacing() * 0.47;
    const size = state.core.size;

    for (let index = 0; index < state.core.board.length; index += 1) {
      const color = state.core.board[index];
      if (color === Core.EMPTY) {
        continue;
      }
      const row = Math.floor(index / size);
      const column = index % size;
      const point = pointPosition(row, column);
      drawStone(ctx, point.x, point.y, radius, color, 1);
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
      && state.core.board[Core.indexOf(size, state.hover.row, state.hover.column)] === Core.EMPTY) {
      const point = pointPosition(state.hover.row, state.hover.column);
      drawStone(ctx, point.x, point.y, radius, Core.BLACK, 0.38);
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

  function captureMessage(count) {
    return count > 0 ? format(t('go.captured'), { count }) : null;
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
      text: Core.coord(row, column, state.core.size),
      pass: false
    });
  }

  function playHuman(row, column) {
    if (!canPlay()) {
      return;
    }

    const result = Core.play(state.core, row, column);
    if (!result.ok) {
      state.message = result.reason === 'ko'
        ? t('go.ko')
        : (result.reason === 'suicide' ? t('go.suicide') : t('go.occupied'));
      render();
      return;
    }

    state.undoStack.push(snapshot());
    state.core = result.state;
    appendMove(Core.BLACK, row, column);
    state.message = captureMessage(result.captured);
    state.focus = { row, column };
    state.overlayShown = false;
    render();
    if (state.core.phase === 'playing') {
      armAI();
    }
  }

  function passHuman() {
    if (!canPlay()) {
      return;
    }
    state.undoStack.push(snapshot());
    state.core = Core.pass(state.core);
    state.history.push({ color: Core.BLACK, text: null, pass: true });
    state.message = state.core.phase === 'over'
      ? t('go.bothPassed')
      : t('go.youPassed');
    state.overlayShown = false;
    render();
    if (state.core.phase === 'playing') {
      armAI();
    }
  }

  function aiPass() {
    state.core = Core.pass(state.core);
    state.history.push({ color: Core.WHITE, text: null, pass: true });
    state.message = state.core.phase === 'over'
      ? t('go.bothPassed')
      : t('go.aiPassed');
  }

  function armAI() {
    if (!window.GoAI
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

      const move = window.GoAI.chooseMove(state.core);
      state.aiThinking = false;

      if (!move) {
        aiPass();
      } else {
        const result = Core.play(state.core, move.row, move.column);
        if (result.ok) {
          state.core = result.state;
          appendMove(Core.WHITE, move.row, move.column);
          state.message = captureMessage(result.captured);
        } else {
          aiPass();
        }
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
    paintBoardLayer();
    render();
    canvas.focus();
  }

  function newGame(size) {
    cancelAI();
    state.core = Core.create(size);
    state.history = [];
    state.undoStack = [];
    state.message = null;
    state.hover = null;
    state.aiThinking = false;
    state.overlayShown = false;
    const center = Math.floor(state.core.size / 2);
    state.focus = { row: center, column: center };
    paintBoardLayer();
    render();
  }

  function resultInfo() {
    const score = state.core.score;
    if (!score) {
      return { title: '', text: '' };
    }
    const line = format(t('go.scoreLine'), {
      black: score.blackArea,
      whiteArea: score.whiteArea,
      komi: score.komi,
      whiteTotal: score.whiteTotal.toFixed(1)
    });

    if (score.winner === Core.BLACK) {
      return {
        title: t('go.youWinTitle'),
        text: `${format(t('go.youWinText'), { margin: score.margin.toFixed(1) })} ${line}`
      };
    }
    if (score.winner === Core.WHITE) {
      return {
        title: t('go.aiWinTitle'),
        text: `${format(t('go.aiWinText'), { margin: score.margin.toFixed(1) })} ${line}`
      };
    }
    return {
      title: t('go.drawTitle'),
      text: `${t('go.drawText')} ${line}`
    };
  }

  function renderStatus() {
    if (state.core.phase === 'over') {
      statusText.textContent = resultInfo().text;
      return;
    }
    if (state.aiThinking) {
      statusText.textContent = t('go.thinking');
      return;
    }
    if (state.message) {
      statusText.textContent = state.message;
      return;
    }
    statusText.textContent = state.core.turn === Core.BLACK
      ? t('go.yourMove')
      : t('go.aiTurnStatus');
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
      const firstMove = state.history[index];
      first.textContent = firstMove.pass ? t('go.passMove') : firstMove.text;

      const second = document.createElement('span');
      second.className = 'move-second';
      const secondMove = state.history[index + 1];
      second.textContent = secondMove
        ? (secondMove.pass ? t('go.passMove') : secondMove.text)
        : '';

      row.append(number, first, second);
      historyEl.appendChild(row);
    }

    historyEl.scrollTop = historyEl.scrollHeight;
  }

  function render() {
    const over = state.core.phase === 'over';
    turnDot.className = 'go-turn-dot';
    if (over) {
      turnDot.classList.add('over');
    } else {
      turnDot.classList.add(state.core.turn === Core.BLACK ? 'black' : 'white');
    }
    turnText.textContent = over
      ? t('go.gameOver')
      : (state.aiThinking || state.core.turn === Core.WHITE ? t('go.aiTurn') : t('go.yourTurn'));

    renderStatus();

    blackCount.textContent = String(state.core.board.filter((cell) => cell === Core.BLACK).length);
    whiteCount.textContent = String(state.core.board.filter((cell) => cell === Core.WHITE).length);
    captureCount.textContent = `${state.core.captures[Core.BLACK]} / ${state.core.captures[Core.WHITE]}`;

    sizeButtons.forEach((button) => {
      const active = Number(button.dataset.size) === state.core.size;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    passButton.disabled = !canPlay();
    newGameButton.disabled = false;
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
      row: Math.max(0, Math.min(state.core.size - 1, row)),
      column: Math.max(0, Math.min(state.core.size - 1, column))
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
    if (key === 'p' && !event.repeat) {
      event.preventDefault();
      passHuman();
      return;
    }
    if (key === 'u' && !event.repeat) {
      event.preventDefault();
      undo();
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      newGame(state.core.size);
    }
  });

  document.addEventListener('languagechange', render);
  window.addEventListener('resize', setupCanvas);

  sizeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const size = Number(button.dataset.size);
      if (size === state.core.size) {
        return;
      }
      newGame(size);
      canvas.focus();
    });
  });

  passButton.addEventListener('click', passHuman);
  undoButton.addEventListener('click', undo);
  newGameButton.addEventListener('click', () => {
    newGame(state.core.size);
    canvas.focus();
  });
  overlayNew.addEventListener('click', () => {
    newGame(state.core.size);
    canvas.focus();
  });

  paintBoardLayer();
  setupCanvas();
  render();
})();
