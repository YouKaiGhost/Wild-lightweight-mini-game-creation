(function () {
  const Core = window.TetrisCore;
  if (!Core) {
    return;
  }

  const boardEl = document.getElementById('tetris-board');
  if (!boardEl) {
    return;
  }

  const nextEl = document.getElementById('tetris-next');
  const overlay = document.getElementById('tetris-overlay');
  const overlayTitle = document.getElementById('tetris-overlay-title');
  const overlayText = document.getElementById('tetris-overlay-text');
  const overlayNewButton = document.getElementById('tetris-overlay-new');
  const scoreEl = document.getElementById('tetris-score');
  const linesEl = document.getElementById('tetris-lines');
  const levelEl = document.getElementById('tetris-level');
  const statusText = document.getElementById('tetris-status');
  const actionButton = document.getElementById('tetris-action');
  const newGameButton = document.getElementById('tetris-new');
  const leftButton = document.getElementById('tetris-left');
  const rotateButton = document.getElementById('tetris-rotate');
  const rightButton = document.getElementById('tetris-right');
  const downButton = document.getElementById('tetris-down');
  const dropButton = document.getElementById('tetris-drop');

  const BASE_SPEED = 800;
  const MIN_SPEED = 100;
  const LEVEL_STEP = 65;
  const PREVIEW = 4;
  const KICKS = [
    [0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0],
    [0, -1], [-1, -1], [1, -1]
  ];

  const state = {
    board: Core.emptyBoard(),
    active: null,
    nextType: null,
    bag: [],
    score: 0,
    lines: 0,
    level: 1,
    phase: 'ready',
    timer: null,
    cells: [],
    nextCells: []
  };

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function buildBoard() {
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < Core.COLS * Core.ROWS; index += 1) {
      const cell = document.createElement('div');
      cell.className = 'tetris-cell';
      cell.setAttribute('aria-hidden', 'true');
      state.cells.push(cell);
      fragment.appendChild(cell);
    }
    boardEl.appendChild(fragment);
  }

  function buildNext() {
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < PREVIEW * PREVIEW; index += 1) {
      const cell = document.createElement('div');
      cell.className = 'tetris-next-cell';
      cell.setAttribute('aria-hidden', 'true');
      state.nextCells.push(cell);
      fragment.appendChild(cell);
    }
    nextEl.appendChild(fragment);
  }

  function focusOverlay() {
    overlayNewButton.focus({ preventScroll: true });
  }

  function renderBoard() {
    const view = Core.cloneBoard(state.board);
    if (state.active) {
      const matrix = state.active.matrix;
      for (let row = 0; row < matrix.length; row += 1) {
        for (let column = 0; column < matrix[row].length; column += 1) {
          if (matrix[row][column]) {
            view[state.active.row + row][state.active.col + column] = state.active.type;
          }
        }
      }
    }

    state.cells.forEach((cell, index) => {
      const row = Math.floor(index / Core.COLS);
      const column = index % Core.COLS;
      const type = view[row][column];
      cell.className = 'tetris-cell';
      if (type) {
        cell.classList.add('is-filled', `type-${type}`);
      }
    });

    boardEl.classList.toggle('is-paused', state.phase === 'paused');
  }

  function renderNext() {
    state.nextCells.forEach((cell) => {
      cell.className = 'tetris-next-cell';
    });

    if (!state.nextType) {
      return;
    }

    const matrix = Core.SHAPES[state.nextType];
    const offset = Math.floor((PREVIEW - matrix.length) / 2);
    for (let row = 0; row < matrix.length; row += 1) {
      for (let column = 0; column < matrix[row].length; column += 1) {
        if (!matrix[row][column]) {
          continue;
        }
        const targetRow = row + offset;
        const targetColumn = column + offset;
        const cell = state.nextCells[targetRow * PREVIEW + targetColumn];
        if (cell) {
          cell.classList.add('is-filled', `type-${state.nextType}`);
        }
      }
    }
  }

  function renderStats() {
    scoreEl.textContent = String(state.score);
    linesEl.textContent = String(state.lines);
    levelEl.textContent = String(state.level);
  }

  function renderStatus() {
    if (state.phase === 'ready') {
      statusText.textContent = t('tetris.ready');
      return;
    }
    if (state.phase === 'paused') {
      statusText.textContent = t('tetris.paused');
      return;
    }
    if (state.phase === 'over') {
      statusText.textContent = format(t('tetris.overStatus'), { score: state.score });
      return;
    }
    statusText.textContent = t('tetris.playing');
  }

  function actionKey() {
    if (state.phase === 'ready') {
      return 'tetris.start';
    }
    if (state.phase === 'paused') {
      return 'tetris.resume';
    }
    if (state.phase === 'over') {
      return 'tetris.retry';
    }
    return 'tetris.pause';
  }

  function renderControls() {
    const label = t(actionKey());
    actionButton.textContent = label;
    actionButton.setAttribute('aria-label', label);

    const locked = state.phase !== 'playing';
    [leftButton, rotateButton, rightButton, downButton, dropButton].forEach((button) => {
      button.disabled = locked;
    });
  }

  function renderOverlay() {
    if (state.phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      return;
    }

    overlayTitle.textContent = t('tetris.overTitle');
    overlayText.textContent = format(t('tetris.overText'), {
      score: state.score,
      lines: state.lines
    });
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function render() {
    renderBoard();
    renderNext();
    renderStats();
    renderStatus();
    renderControls();
    renderOverlay();
  }

  function speed() {
    return Math.max(MIN_SPEED, BASE_SPEED - (state.level - 1) * LEVEL_STEP);
  }

  function stopTimer() {
    if (state.timer !== null) {
      window.clearInterval(state.timer);
      state.timer = null;
    }
  }

  function startTimer() {
    stopTimer();
    state.timer = window.setInterval(tick, speed());
  }

  function fits(rowOffset, columnOffset, matrix) {
    if (!state.active) {
      return false;
    }
    return !Core.collides(state.board, {
      type: state.active.type,
      matrix: matrix || state.active.matrix,
      row: state.active.row + rowOffset,
      col: state.active.col + columnOffset
    });
  }

  function spawn() {
    const piece = Core.createPiece(state.nextType);
    state.nextType = Core.takeType(state.bag);
    if (Core.collides(state.board, piece)) {
      state.active = null;
      return false;
    }
    state.active = piece;
    return true;
  }

  function lock() {
    if (!state.active) {
      return;
    }

    state.board = Core.merge(state.board, state.active);
    const cleared = Core.clearLines(state.board);
    state.board = cleared.board;

    if (cleared.lines > 0) {
      state.score += Core.lineScore(cleared.lines, state.level);
      state.lines += cleared.lines;
      state.level = Math.floor(state.lines / 10) + 1;
    }

    state.active = null;
    stopTimer();

    if (!spawn()) {
      state.phase = 'over';
      render();
      focusOverlay();
      return;
    }

    state.phase = 'playing';
    startTimer();
    render();
  }

  function tick() {
    if (state.phase !== 'playing') {
      return;
    }
    if (fits(1, 0)) {
      state.active.row += 1;
      render();
    } else {
      lock();
    }
  }

  function move(columnOffset) {
    if (state.phase !== 'playing') {
      return;
    }
    if (fits(0, columnOffset)) {
      state.active.col += columnOffset;
      render();
    }
  }

  function rotate(direction) {
    if (state.phase !== 'playing' || !state.active) {
      return;
    }

    let matrix = state.active.matrix;
    const turns = direction === 'ccw' ? 3 : 1;
    for (let index = 0; index < turns; index += 1) {
      matrix = Core.rotateMatrix(matrix);
    }

    for (let index = 0; index < KICKS.length; index += 1) {
      const [rowOffset, columnOffset] = KICKS[index];
      if (!Core.collides(state.board, {
        type: state.active.type,
        matrix,
        row: state.active.row + rowOffset,
        col: state.active.col + columnOffset
      })) {
        state.active.matrix = matrix;
        state.active.row += rowOffset;
        state.active.col += columnOffset;
        render();
        return;
      }
    }
  }

  function softDrop() {
    if (state.phase !== 'playing') {
      return;
    }
    if (fits(1, 0)) {
      state.active.row += 1;
      state.score += 1;
      render();
    } else {
      lock();
    }
  }

  function hardDrop() {
    if (state.phase !== 'playing' || !state.active) {
      return;
    }

    let distance = 0;
    while (fits(1, 0)) {
      state.active.row += 1;
      distance += 1;
    }
    state.score += distance * 2;
    lock();
  }

  function pauseGame() {
    if (state.phase !== 'playing') {
      return;
    }
    state.phase = 'paused';
    stopTimer();
    render();
  }

  function resumeGame() {
    if (state.phase !== 'paused') {
      return;
    }
    state.phase = 'playing';
    startTimer();
    render();
    boardEl.focus({ preventScroll: true });
  }

  function togglePause() {
    if (state.phase === 'playing') {
      pauseGame();
    } else if (state.phase === 'paused') {
      resumeGame();
    }
  }

  function newGame() {
    stopTimer();
    state.board = Core.emptyBoard();
    state.active = null;
    state.bag = [];
    state.score = 0;
    state.lines = 0;
    state.level = 1;
    state.nextType = Core.takeType(state.bag);
    state.phase = 'playing';

    if (!spawn()) {
      state.phase = 'over';
      render();
      focusOverlay();
      return;
    }

    startTimer();
    render();
    boardEl.focus({ preventScroll: true });
  }

  function handleAction() {
    if (state.phase === 'ready' || state.phase === 'over') {
      newGame();
    } else {
      togglePause();
    }
  }

  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }

    const key = event.key.toLowerCase();
    const directions = {
      arrowleft: 'left',
      a: 'left',
      arrowright: 'right',
      d: 'right',
      arrowdown: 'down',
      s: 'down',
      arrowup: 'rotate',
      w: 'rotate',
      x: 'rotate',
      z: 'rotate-ccw'
    };
    const onButton = target && target.tagName === 'BUTTON';

    if ((state.phase === 'ready' || state.phase === 'over')
      && (key === 'enter' || key === ' ')
      && !onButton) {
      event.preventDefault();
      if (!event.repeat) {
        newGame();
      }
      return;
    }

    if (state.phase === 'ready' && directions[key]) {
      event.preventDefault();
      if (!event.repeat) {
        newGame();
      }
      return;
    }

    if (state.phase !== 'playing') {
      if (key === 'p' && state.phase === 'paused') {
        event.preventDefault();
        if (!event.repeat) {
          resumeGame();
        }
      } else if (key === 'r') {
        event.preventDefault();
        if (!event.repeat) {
          newGame();
        }
      }
      return;
    }

    if (directions[key]) {
      event.preventDefault();
      if (directions[key] === 'left' || directions[key] === 'right') {
        move(directions[key] === 'left' ? -1 : 1);
      } else if (directions[key] === 'down') {
        softDrop();
      } else if (directions[key] === 'rotate') {
        if (!event.repeat) {
          rotate('cw');
        }
      } else if (!event.repeat) {
        rotate('ccw');
      }
      return;
    }

    if (key === ' ' && target && target.tagName === 'BUTTON') {
      return;
    }

    if (key === ' ') {
      event.preventDefault();
      if (!event.repeat) {
        hardDrop();
      }
      return;
    }

    if (key === 'p') {
      event.preventDefault();
      if (!event.repeat) {
        pauseGame();
      }
      return;
    }

    if (key === 'r') {
      event.preventDefault();
      if (!event.repeat) {
        newGame();
      }
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.phase === 'playing') {
      pauseGame();
    }
  });

  document.addEventListener('languagechange', () => {
    render();
  });

  actionButton.addEventListener('click', handleAction);
  newGameButton.addEventListener('click', newGame);
  overlayNewButton.addEventListener('click', newGame);
  leftButton.addEventListener('click', () => move(-1));
  rotateButton.addEventListener('click', () => rotate('cw'));
  rightButton.addEventListener('click', () => move(1));
  downButton.addEventListener('click', softDrop);
  dropButton.addEventListener('click', hardDrop);

  buildBoard();
  buildNext();
  state.nextType = Core.takeType(state.bag);
  render();
})();
