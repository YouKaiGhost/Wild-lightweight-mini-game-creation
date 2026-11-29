(function () {
  const Core = window.Game2048;
  if (!Core) {
    return;
  }

  const boardEl = document.getElementById('game-2048-board');
  if (!boardEl) {
    return;
  }

  const overlay = document.getElementById('game-2048-overlay');
  const overlayTitle = document.getElementById('game-2048-overlay-title');
  const overlayText = document.getElementById('game-2048-overlay-text');
  const continueButton = document.getElementById('game-2048-continue');
  const overlayNewButton = document.getElementById('game-2048-overlay-new');
  const scoreEl = document.getElementById('game-2048-score');
  const bestEl = document.getElementById('game-2048-best');
  const statusText = document.getElementById('game-2048-status');
  const newGameButton = document.getElementById('game-2048-new');
  const undoButton = document.getElementById('game-2048-undo');

  const STORAGE_KEY = 'wlmg-2048-best';
  const SWIPE_MIN = 24;

  const state = {
    board: Core.emptyBoard(),
    score: 0,
    best: loadBest(),
    phase: 'playing',
    wonAcknowledged: false,
    previous: null,
    lastGain: 0,
    noMove: false,
    cells: [],
    pointer: null
  };

  function loadBest() {
    try {
      const value = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10);
      return Number.isFinite(value) && value > 0 ? value : 0;
    } catch (error) {
      return 0;
    }
  }

  function saveBest() {
    try {
      localStorage.setItem(STORAGE_KEY, String(state.best));
    } catch (error) {
      // The game still works if storage is unavailable.
    }
  }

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
    boardEl.setAttribute('aria-rowcount', String(Core.SIZE));
    boardEl.setAttribute('aria-colcount', String(Core.SIZE));

    for (let row = 0; row < Core.SIZE; row += 1) {
      for (let column = 0; column < Core.SIZE; column += 1) {
        const cell = document.createElement('div');
        cell.className = 'game-2048-cell is-empty';
        cell.setAttribute('role', 'gridcell');
        state.cells.push(cell);
        fragment.appendChild(cell);
      }
    }

    boardEl.appendChild(fragment);
  }

  function focusBoard() {
    boardEl.focus({ preventScroll: true });
  }

  function focusOverlay(which) {
    const target = which === 'continue' && !continueButton.hidden
      ? continueButton
      : overlayNewButton;
    target.focus({ preventScroll: true });
  }

  function renderBoard() {
    state.cells.forEach((cell, index) => {
      const row = Math.floor(index / Core.SIZE);
      const column = index % Core.SIZE;
      const value = state.board[row][column];

      cell.className = 'game-2048-cell';
      cell.textContent = '';

      if (value === 0) {
        cell.classList.add('is-empty');
        cell.setAttribute('aria-label', format(t('game2048.emptyAt'), {
          row: row + 1,
          column: column + 1
        }));
        return;
      }

      cell.classList.add('has-tile');
      cell.setAttribute('aria-label', format(t('game2048.tileAt'), {
        value,
        row: row + 1,
        column: column + 1
      }));

      const tile = document.createElement('span');
      const tone = value > Core.WIN ? 'super' : String(value);
      tile.className = `game-2048-tile tile-${tone}${value >= 1024 ? ' is-small' : ''}`;
      tile.textContent = String(value);
      tile.setAttribute('aria-hidden', 'true');
      cell.appendChild(tile);
    });

    boardEl.setAttribute('aria-busy', 'false');
  }

  function renderStats() {
    scoreEl.textContent = String(state.score);
    bestEl.textContent = String(state.best);
  }

  function renderStatus() {
    if (state.phase === 'won') {
      statusText.textContent = t('game2048.statusWon');
      return;
    }
    if (state.phase === 'over') {
      statusText.textContent = format(t('game2048.statusOver'), { score: state.score });
      return;
    }
    if (state.noMove) {
      statusText.textContent = t('game2048.noMove');
      return;
    }
    if (state.lastGain > 0) {
      statusText.textContent = format(t('game2048.gained'), {
        gained: state.lastGain,
        score: state.score
      });
      return;
    }
    statusText.textContent = t('game2048.playing');
  }

  function renderOverlay() {
    if (state.phase === 'playing') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      return;
    }

    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');

    if (state.phase === 'won') {
      overlayTitle.textContent = t('game2048.wonTitle');
      overlayText.textContent = t('game2048.wonText');
      continueButton.hidden = false;
      return;
    }

    overlayTitle.textContent = t('game2048.overTitle');
    overlayText.textContent = format(t('game2048.overText'), { score: state.score });
    continueButton.hidden = true;
  }

  function render() {
    renderBoard();
    renderStats();
    renderStatus();
    renderOverlay();
    undoButton.disabled = !state.previous;
  }

  function spawn() {
    return Core.spawnTile(state.board);
  }

  function newGame(shouldFocus) {
    state.board = Core.emptyBoard();
    state.score = 0;
    state.phase = 'playing';
    state.wonAcknowledged = false;
    state.previous = null;
    state.lastGain = 0;
    state.noMove = false;
    state.pointer = null;
    spawn();
    spawn();
    render();
    if (shouldFocus !== false) {
      focusBoard();
    }
  }

  function move(direction) {
    if (state.phase !== 'playing') {
      return;
    }

    const result = Core.move(state.board, direction);
    if (!result.moved) {
      state.noMove = true;
      state.lastGain = 0;
      render();
      return;
    }

    state.previous = {
      board: Core.cloneBoard(state.board),
      score: state.score,
      phase: state.phase,
      wonAcknowledged: state.wonAcknowledged
    };
    state.board = result.board;
    state.score += result.gained;
    state.lastGain = result.gained;
    state.noMove = false;
    spawn();

    if (state.score > state.best) {
      state.best = state.score;
      saveBest();
    }

    if (!state.wonAcknowledged && Core.hasWon(state.board)) {
      state.phase = 'won';
      render();
      focusOverlay('continue');
      return;
    }

    if (!Core.canMove(state.board)) {
      state.phase = 'over';
      render();
      focusOverlay('new');
      return;
    }

    render();
  }

  function undo() {
    if (!state.previous) {
      return;
    }

    const previous = state.previous;
    state.board = Core.cloneBoard(previous.board);
    state.score = previous.score;
    state.phase = previous.phase;
    state.wonAcknowledged = previous.wonAcknowledged;
    state.previous = null;
    state.lastGain = 0;
    state.noMove = false;
    state.pointer = null;
    render();
    focusBoard();
  }

  function continueGame() {
    if (state.phase !== 'won') {
      return;
    }

    state.wonAcknowledged = true;
    if (!Core.canMove(state.board)) {
      state.phase = 'over';
      render();
      focusOverlay('new');
      return;
    }

    state.phase = 'playing';
    state.lastGain = 0;
    state.noMove = false;
    render();
    focusBoard();
  }

  boardEl.addEventListener('pointerdown', (event) => {
    if (state.phase !== 'playing' || (event.pointerType === 'mouse' && event.button !== 0)) {
      return;
    }
    state.pointer = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY
    };
    if (boardEl.setPointerCapture) {
      boardEl.setPointerCapture(event.pointerId);
    }
  });

  boardEl.addEventListener('pointerup', (event) => {
    if (!state.pointer || state.pointer.id !== event.pointerId) {
      return;
    }

    const dx = event.clientX - state.pointer.x;
    const dy = event.clientY - state.pointer.y;
    state.pointer = null;

    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) {
      return;
    }

    if (Math.abs(dx) > Math.abs(dy)) {
      move(dx > 0 ? 'right' : 'left');
    } else {
      move(dy > 0 ? 'down' : 'up');
    }
  });

  boardEl.addEventListener('pointercancel', () => {
    state.pointer = null;
  });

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
      arrowup: 'up',
      arrowdown: 'down',
      arrowleft: 'left',
      arrowright: 'right',
      w: 'up',
      s: 'down',
      a: 'left',
      d: 'right'
    };

    if (directions[key]) {
      event.preventDefault();
      if (!event.repeat && state.phase === 'playing') {
        move(directions[key]);
      }
      return;
    }

    if (key === 'u') {
      event.preventDefault();
      if (!event.repeat) {
        undo();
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

  continueButton.addEventListener('click', continueGame);
  overlayNewButton.addEventListener('click', () => newGame());
  newGameButton.addEventListener('click', () => newGame());
  undoButton.addEventListener('click', undo);

  document.addEventListener('languagechange', () => {
    render();
  });

  buildBoard();
  newGame(false);
})();
