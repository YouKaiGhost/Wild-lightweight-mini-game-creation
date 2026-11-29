(function () {
  const boardEl = document.getElementById('minesweeper-board');
  if (!boardEl) {
    return;
  }

  const overlay = document.getElementById('minesweeper-overlay');
  const overlayText = document.getElementById('minesweeper-overlay-text');
  const minesEl = document.getElementById('minesweeper-mines');
  const timeEl = document.getElementById('minesweeper-time');
  const statusText = document.getElementById('minesweeper-status');
  const flagModeButton = document.getElementById('minesweeper-flag-mode');
  const newGameButton = document.getElementById('minesweeper-new');

  const SIZE = 9;
  const MINES = 10;
  const FLAG = '⚑';
  const MINE = '✹';
  const WRONG = '✕';

  function grid(value) {
    return Array.from({ length: SIZE }, () => Array(SIZE).fill(value));
  }

  const state = {
    phase: 'ready',
    mines: grid(false),
    counts: grid(0),
    revealed: grid(false),
    flagged: grid(false),
    placed: false,
    flags: 0,
    exploded: null,
    flagMode: false,
    startTime: 0,
    elapsed: 0,
    timerId: null,
    focus: { row: 4, column: 4 },
    buttons: []
  };

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return `${minutes}:${String(rest).padStart(2, '0')}`;
  }

  function neighbors(row, column) {
    const result = [];
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) {
          continue;
        }
        const nextRow = row + dr;
        const nextColumn = column + dc;
        if (nextRow >= 0 && nextRow < SIZE && nextColumn >= 0 && nextColumn < SIZE) {
          result.push({ row: nextRow, column: nextColumn });
        }
      }
    }
    return result;
  }

  function buttonAt(row, column) {
    return state.buttons[row * SIZE + column];
  }

  function setTabStops() {
    state.buttons.forEach((button, index) => {
      const row = Math.floor(index / SIZE);
      const column = index % SIZE;
      button.tabIndex = row === state.focus.row && column === state.focus.column ? 0 : -1;
    });
  }

  function focusPoint(row, column) {
    state.focus = { row, column };
    setTabStops();
    const button = buttonAt(row, column);
    if (button) {
      button.focus();
    }
  }

  function buildBoard() {
    const fragment = document.createDocumentFragment();

    for (let row = 0; row < SIZE; row += 1) {
      for (let column = 0; column < SIZE; column += 1) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'minesweeper-cell is-covered';
        button.dataset.row = String(row);
        button.dataset.column = String(column);
        button.addEventListener('click', () => handleCell(row, column));
        button.addEventListener('contextmenu', (event) => {
          event.preventDefault();
          toggleFlag(row, column);
        });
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

  function updateTimerDisplay() {
    timeEl.textContent = formatTime(state.elapsed);
  }

  function startTimer() {
    if (state.timerId !== null) {
      return;
    }
    state.startTime = Date.now();
    state.timerId = window.setInterval(() => {
      state.elapsed = Math.floor((Date.now() - state.startTime) / 1000);
      updateTimerDisplay();
    }, 500);
  }

  function stopTimer() {
    if (state.timerId !== null) {
      window.clearInterval(state.timerId);
      state.timerId = null;
    }
    if (state.startTime !== 0) {
      state.elapsed = Math.floor((Date.now() - state.startTime) / 1000);
      state.startTime = 0;
    }
    updateTimerDisplay();
  }

  function placeMines(safeRow, safeColumn) {
    const candidates = [];
    for (let row = 0; row < SIZE; row += 1) {
      for (let column = 0; column < SIZE; column += 1) {
        if (Math.abs(row - safeRow) <= 1 && Math.abs(column - safeColumn) <= 1) {
          continue;
        }
        candidates.push({ row, column });
      }
    }

    for (let index = candidates.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [candidates[index], candidates[swap]] = [candidates[swap], candidates[index]];
    }

    for (let index = 0; index < MINES; index += 1) {
      const cell = candidates[index];
      state.mines[cell.row][cell.column] = true;
    }

    for (let row = 0; row < SIZE; row += 1) {
      for (let column = 0; column < SIZE; column += 1) {
        state.counts[row][column] = neighbors(row, column).filter((cell) => (
          state.mines[cell.row][cell.column]
        )).length;
      }
    }

    state.placed = true;
  }

  function checkWin() {
    for (let row = 0; row < SIZE; row += 1) {
      for (let column = 0; column < SIZE; column += 1) {
        if (!state.mines[row][column] && !state.revealed[row][column]) {
          return false;
        }
      }
    }
    return true;
  }

  function winGame() {
    state.phase = 'won';
    stopTimer();
    for (let row = 0; row < SIZE; row += 1) {
      for (let column = 0; column < SIZE; column += 1) {
        state.flagged[row][column] = state.mines[row][column];
      }
    }
    state.flags = MINES;
    render();
    newGameButton.focus({ preventScroll: true });
  }

  function loseGame(row, column) {
    state.phase = 'lost';
    state.exploded = { row, column };
    stopTimer();
    render();
    newGameButton.focus({ preventScroll: true });
  }

  function revealCell(row, column) {
    if (state.phase === 'won' || state.phase === 'lost') {
      return;
    }
    if (state.revealed[row][column] || state.flagged[row][column]) {
      return;
    }

    if (!state.placed) {
      placeMines(row, column);
      state.phase = 'playing';
      startTimer();
    }

    if (state.mines[row][column]) {
      loseGame(row, column);
      return;
    }

    const stack = [{ row, column }];
    while (stack.length > 0) {
      const cell = stack.pop();
      if (state.revealed[cell.row][cell.column]
        || state.flagged[cell.row][cell.column]
        || state.mines[cell.row][cell.column]) {
        continue;
      }
      state.revealed[cell.row][cell.column] = true;
      if (state.counts[cell.row][cell.column] === 0) {
        stack.push(...neighbors(cell.row, cell.column));
      }
    }

    if (checkWin()) {
      winGame();
      return;
    }

    render();
  }

  function toggleFlag(row, column) {
    if (state.phase === 'won' || state.phase === 'lost' || state.revealed[row][column]) {
      return;
    }

    if (state.flagged[row][column]) {
      state.flagged[row][column] = false;
      state.flags -= 1;
    } else if (state.flags < MINES) {
      state.flagged[row][column] = true;
      state.flags += 1;
    }

    render();
  }

  function handleCell(row, column) {
    if (state.phase === 'won' || state.phase === 'lost') {
      return;
    }
    if (state.flagMode) {
      toggleFlag(row, column);
    } else {
      revealCell(row, column);
    }
  }

  function toggleFlagMode() {
    if (state.phase === 'won' || state.phase === 'lost') {
      return;
    }
    state.flagMode = !state.flagMode;
    renderStatus();
  }

  function renderStats() {
    minesEl.textContent = String(MINES - state.flags);
    timeEl.textContent = formatTime(state.elapsed);
  }

  function renderStatus() {
    let message = t('minesweeper.ready');
    if (state.phase === 'won') {
      message = format(t('minesweeper.won'), { time: formatTime(state.elapsed) });
    } else if (state.phase === 'lost') {
      message = t('minesweeper.lost');
    } else if (state.phase === 'playing') {
      message = state.flagMode ? t('minesweeper.flagOn') : t('minesweeper.playing');
    }

    statusText.textContent = message;
    flagModeButton.textContent = state.flagMode
      ? t('minesweeper.flagModeOn')
      : t('minesweeper.flagModeOff');
    flagModeButton.setAttribute('aria-pressed', state.flagMode ? 'true' : 'false');
    flagModeButton.classList.toggle('is-active', state.flagMode);
    flagModeButton.disabled = state.phase === 'won' || state.phase === 'lost';
  }

  function renderBoard() {
    const lost = state.phase === 'lost';
    const won = state.phase === 'won';

    state.buttons.forEach((button, index) => {
      const row = Math.floor(index / SIZE);
      const column = index % SIZE;
      const mine = state.mines[row][column];
      const revealed = state.revealed[row][column];
      const flagged = state.flagged[row][column];
      const count = state.counts[row][column];
      const showMine = mine && (revealed || lost);
      const showFlag = flagged && !showMine || (won && mine);
      const wrong = lost && flagged && !mine;
      const exploded = lost
        && state.exploded
        && state.exploded.row === row
        && state.exploded.column === column;
      const covered = !revealed && !showMine && !showFlag && !wrong;

      button.className = 'minesweeper-cell';
      if (covered) button.classList.add('is-covered');
      if (revealed) button.classList.add('is-revealed');
      if (showFlag) button.classList.add('is-flagged');
      if (showMine) button.classList.add('is-mine');
      if (wrong) button.classList.add('is-wrong');
      if (exploded) button.classList.add('is-exploded');
      if (revealed && count > 0) button.classList.add(`n${count}`);
      button.setAttribute(
        'aria-disabled',
        state.phase === 'won' || state.phase === 'lost' ? 'true' : 'false'
      );

      if (wrong) {
        button.textContent = WRONG;
      } else if (showFlag) {
        button.textContent = FLAG;
      } else if (showMine) {
        button.textContent = MINE;
      } else if (revealed && count > 0) {
        button.textContent = String(count);
      } else {
        button.textContent = '';
      }

      const square = format(t('minesweeper.square'), {
        row: row + 1,
        column: column + 1
      });
      let label;
      if (wrong) {
        label = format(t('minesweeper.wrongFlag'), { square });
      } else if (showFlag) {
        label = format(t('minesweeper.flagged'), { square });
      } else if (showMine) {
        label = format(t('minesweeper.mine'), { square });
      } else if (revealed && count > 0) {
        label = format(t('minesweeper.adjacent'), { count, square });
      } else if (revealed) {
        label = format(t('minesweeper.empty'), { square });
      } else {
        label = format(t('minesweeper.hidden'), { square });
      }
      button.setAttribute('aria-label', label);
    });

    setTabStops();
  }

  function renderOverlay() {
    if (state.phase === 'won') {
      overlayText.textContent = format(t('minesweeper.won'), {
        time: formatTime(state.elapsed)
      });
      overlay.classList.remove('is-hidden');
      return;
    }
    if (state.phase === 'lost') {
      overlayText.textContent = t('minesweeper.lost');
      overlay.classList.remove('is-hidden');
      return;
    }
    overlay.classList.add('is-hidden');
  }

  function render() {
    renderBoard();
    renderStats();
    renderStatus();
    renderOverlay();
  }

  function newGame() {
    stopTimer();
    state.phase = 'ready';
    state.mines = grid(false);
    state.counts = grid(0);
    state.revealed = grid(false);
    state.flagged = grid(false);
    state.placed = false;
    state.flags = 0;
    state.exploded = null;
    state.flagMode = false;
    state.startTime = 0;
    state.elapsed = 0;
    state.focus = { row: 4, column: 4 };
    updateTimerDisplay();
    render();
    focusPoint(4, 4);
  }

  flagModeButton.addEventListener('click', toggleFlagMode);
  newGameButton.addEventListener('click', newGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (!target || !target.classList || !target.classList.contains('minesweeper-cell')) {
      return;
    }

    const row = Number(target.dataset.row);
    const column = Number(target.dataset.column);
    let nextRow = row;
    let nextColumn = column;

    if (event.key === 'ArrowUp') {
      nextRow = Math.max(0, row - 1);
    } else if (event.key === 'ArrowDown') {
      nextRow = Math.min(SIZE - 1, row + 1);
    } else if (event.key === 'ArrowLeft') {
      nextColumn = Math.max(0, column - 1);
    } else if (event.key === 'ArrowRight') {
      nextColumn = Math.min(SIZE - 1, column + 1);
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

    if (event.key.toLowerCase() === 'r') {
      event.preventDefault();
      if (!event.repeat) {
        newGame();
      }
      return;
    }

    if (event.key.toLowerCase() === 'f') {
      const button = document.activeElement;
      if (button && button.classList && button.classList.contains('minesweeper-cell')) {
        event.preventDefault();
        if (!event.repeat) {
          toggleFlag(Number(button.dataset.row), Number(button.dataset.column));
        }
      }
    }
  });

  document.addEventListener('languagechange', () => {
    render();
  });

  buildBoard();
  render();
})();
