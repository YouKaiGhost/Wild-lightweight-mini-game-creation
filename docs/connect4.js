(function () {
  const Core = window.Connect4Core;
  if (!Core) {
    return;
  }

  const boardEl = document.getElementById('connect4-board');
  if (!boardEl) {
    return;
  }

  const overlay = document.getElementById('connect4-overlay');
  const overlayTitle = document.getElementById('connect4-overlay-title');
  const overlayText = document.getElementById('connect4-overlay-text');
  const overlayNewButton = document.getElementById('connect4-overlay-new');
  const turnDot = document.getElementById('connect4-turn-dot');
  const turnText = document.getElementById('connect4-turn-text');
  const statusText = document.getElementById('connect4-status');
  const undoButton = document.getElementById('connect4-undo');
  const newGameButton = document.getElementById('connect4-new');

  const AI_DELAY = 220;
  const AI_COLOR = Core.YELLOW;

  const state = {
    board: Core.emptyBoard(),
    turn: Core.RED,
    phase: 'playing',
    winner: null,
    winCells: [],
    lastMove: null,
    history: [],
    focus: { row: Core.ROWS - 1, column: 3 },
    buttons: [],
    message: null,
    aiColor: AI_COLOR,
    aiThinking: false,
    aiTimer: null,
    aiRequest: 0
  };

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function colorLabel(color) {
    return color === Core.RED ? t('connect4.red') : t('connect4.yellow');
  }

  function buttonAt(row, column) {
    return state.buttons[row * Core.COLS + column];
  }

  function setTabStops() {
    state.buttons.forEach((button, index) => {
      const row = Math.floor(index / Core.COLS);
      const column = index % Core.COLS;
      button.tabIndex = row === state.focus.row && column === state.focus.column ? 0 : -1;
    });
  }

  function focusPoint(row, column) {
    state.focus = { row, column };
    setTabStops();
    const button = buttonAt(row, column);
    if (button) {
      button.focus({ preventScroll: true });
    }
  }

  function buildBoard() {
    const fragment = document.createDocumentFragment();
    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let column = 0; column < Core.COLS; column += 1) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'connect4-cell is-empty';
        button.dataset.row = String(row);
        button.dataset.column = String(column);
        button.setAttribute('role', 'gridcell');
        button.addEventListener('click', () => handlePoint(row, column));
        button.addEventListener('focusin', () => {
          state.focus = { row, column };
          setTabStops();
        });
        state.buttons.push(button);
        fragment.appendChild(button);
      }
    }
    boardEl.appendChild(fragment);
    setTabStops();
  }

  function renderBoard() {
    const winning = new Set(state.winCells.map((cell) => `${cell.row},${cell.column}`));
    const boardDisabled = state.phase !== 'playing' || state.turn === state.aiColor;

    state.buttons.forEach((button, index) => {
      const row = Math.floor(index / Core.COLS);
      const column = index % Core.COLS;
      const cell = state.board[row][column];
      const isLast = Boolean(
        state.lastMove
        && state.lastMove.row === row
        && state.lastMove.column === column
      );

      button.className = 'connect4-cell';
      button.classList.add(cell || 'is-empty');
      button.classList.toggle('is-last', isLast);
      button.classList.toggle('is-winning', winning.has(`${row},${column}`));
      button.setAttribute('aria-disabled', boardDisabled ? 'true' : 'false');

      const cellLabel = cell
        ? format(t('connect4.cellAt'), {
          color: colorLabel(cell),
          row: row + 1,
          column: column + 1
        })
        : format(t('connect4.emptyAt'), { row: row + 1, column: column + 1 });
      button.setAttribute(
        'aria-label',
        `${cellLabel}. ${format(t('connect4.dropIn'), { column: column + 1 })}`
      );
    });

    boardEl.setAttribute('aria-busy', state.aiThinking ? 'true' : 'false');
  }

  function renderTurn() {
    turnDot.className = 'connect4-turn-dot';
    if (state.phase === 'won') {
      turnDot.classList.add(state.winner);
      turnText.textContent = t('connect4.gameOver');
      return;
    }
    if (state.phase === 'draw') {
      turnDot.classList.add('draw');
      turnText.textContent = t('connect4.gameOver');
      return;
    }
    turnDot.classList.add(state.turn);
    turnText.textContent = state.turn === Core.RED
      ? t('connect4.redToMove')
      : t('connect4.yellowToMove');
  }

  function renderStatus() {
    if (state.phase === 'won') {
      statusText.textContent = format(t('connect4.winStatus'), {
        color: colorLabel(state.winner)
      });
      return;
    }
    if (state.phase === 'draw') {
      statusText.textContent = t('connect4.drawStatus');
      return;
    }
    if (state.turn === state.aiColor) {
      statusText.textContent = t('connect4.thinking');
      return;
    }
    if (state.message) {
      statusText.textContent = state.message;
      return;
    }
    statusText.textContent = t('connect4.humanTurn');
  }

  function renderOverlay() {
    if (state.phase === 'playing') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      return;
    }

    if (state.phase === 'won') {
      overlayTitle.textContent = state.winner === Core.RED
        ? t('connect4.redWins')
        : t('connect4.yellowWins');
      overlayText.textContent = t('connect4.winText');
    } else {
      overlayTitle.textContent = t('connect4.drawTitle');
      overlayText.textContent = t('connect4.drawText');
    }

    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function render() {
    renderBoard();
    renderTurn();
    renderStatus();
    renderOverlay();
    undoButton.disabled = state.history.length === 0;
  }

  function cancelAI() {
    state.aiRequest += 1;
    state.aiThinking = false;
    if (state.aiTimer !== null) {
      window.clearTimeout(state.aiTimer);
      state.aiTimer = null;
    }
  }

  function armAI() {
    if (!window.Connect4AI) {
      state.aiThinking = false;
      render();
      return;
    }

    const request = state.aiRequest;
    state.aiTimer = window.setTimeout(() => {
      state.aiTimer = null;
      if (request !== state.aiRequest
        || state.phase !== 'playing'
        || state.turn !== state.aiColor) {
        return;
      }

      const result = window.Connect4AI.chooseMove(
        Core.cloneBoard(state.board),
        state.aiColor
      );
      if (request !== state.aiRequest
        || state.phase !== 'playing'
        || state.turn !== state.aiColor) {
        return;
      }

      state.aiThinking = false;
      if (result && Number.isInteger(result.column)) {
        makeMove(result.column);
      } else {
        state.phase = 'draw';
        render();
        overlayNewButton.focus({ preventScroll: true });
      }
    }, AI_DELAY);
  }

  function makeMove(column) {
    if (state.phase !== 'playing') {
      return;
    }

    const mover = state.turn;
    const result = Core.drop(state.board, column, mover);
    if (!result) {
      state.message = format(t('connect4.columnFull'), { column: column + 1 });
      renderStatus();
      return;
    }

    const before = {
      board: Core.cloneBoard(state.board),
      turn: state.turn,
      phase: state.phase,
      winner: state.winner,
      winCells: state.winCells.map((cell) => ({ ...cell })),
      lastMove: state.lastMove ? { ...state.lastMove } : null
    };

    state.board = result.board;
    state.lastMove = { row: result.row, column };
    state.winCells = [];
    state.message = null;
    state.history.push({
      before,
      column,
      row: result.row,
      mover
    });

    const win = Core.winningCells(state.board, result.row, column);
    if (win) {
      state.phase = 'won';
      state.winner = mover;
      state.winCells = win;
      render();
      overlayNewButton.focus({ preventScroll: true });
      return;
    }

    if (Core.isFull(state.board)) {
      state.phase = 'draw';
      render();
      overlayNewButton.focus({ preventScroll: true });
      return;
    }

    state.turn = Core.otherColor(mover);
    state.aiThinking = state.turn === state.aiColor;
    render();

    if (state.aiThinking) {
      armAI();
    }
  }

  function restore(entry) {
    state.board = Core.cloneBoard(entry.board);
    state.turn = entry.turn;
    state.phase = entry.phase;
    state.winner = entry.winner;
    state.winCells = entry.winCells.map((cell) => ({ ...cell }));
    state.lastMove = entry.lastMove ? { ...entry.lastMove } : null;
    state.message = null;
  }

  function undo() {
    if (state.history.length === 0) {
      return;
    }

    cancelAI();
    let entry = state.history.pop();
    restore(entry.before);
    if (state.turn === state.aiColor && state.history.length > 0) {
      entry = state.history.pop();
      restore(entry.before);
    }

    render();
    focusPoint(entry.row, entry.column);
  }

  function handlePoint(row, column) {
    state.focus = { row, column };
    if (state.phase !== 'playing' || state.turn === state.aiColor) {
      return;
    }
    makeMove(column);
  }

  function newGame() {
    cancelAI();
    state.board = Core.emptyBoard();
    state.turn = Core.RED;
    state.phase = 'playing';
    state.winner = null;
    state.winCells = [];
    state.lastMove = null;
    state.history = [];
    state.message = null;
    state.focus = { row: Core.ROWS - 1, column: 3 };
    render();
    focusPoint(Core.ROWS - 1, 3);
  }

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (!target || !target.classList || !target.classList.contains('connect4-cell')) {
      return;
    }

    const row = Number(target.dataset.row);
    const column = Number(target.dataset.column);
    let nextRow = row;
    let nextColumn = column;

    if (event.key === 'ArrowUp') {
      nextRow = Math.max(0, row - 1);
    } else if (event.key === 'ArrowDown') {
      nextRow = Math.min(Core.ROWS - 1, row + 1);
    } else if (event.key === 'ArrowLeft') {
      nextColumn = Math.max(0, column - 1);
    } else if (event.key === 'ArrowRight') {
      nextColumn = Math.min(Core.COLS - 1, column + 1);
    } else {
      return;
    }

    event.preventDefault();
    focusPoint(nextRow, nextColumn);
  });

  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }

    if (event.key.toLowerCase() === 'u') {
      event.preventDefault();
      if (!event.repeat) {
        undo();
      }
      return;
    }

    if (event.key.toLowerCase() === 'r') {
      event.preventDefault();
      if (!event.repeat) {
        newGame();
      }
    }
  });

  document.addEventListener('languagechange', () => {
    render();
  });

  overlayNewButton.addEventListener('click', newGame);
  newGameButton.addEventListener('click', newGame);
  undoButton.addEventListener('click', undo);

  buildBoard();
  render();
})();
