(function () {
  const Core = window.SudokuCore;
  if (!Core) {
    return;
  }

  const boardEl = document.getElementById('sudoku-board');
  if (!boardEl) {
    return;
  }

  const overlay = document.getElementById('sudoku-overlay');
  const overlayTitle = document.getElementById('sudoku-overlay-title');
  const overlayText = document.getElementById('sudoku-overlay-text');
  const overlayNew = document.getElementById('sudoku-overlay-new');
  const statusDot = document.getElementById('sudoku-status-dot');
  const statusText = document.getElementById('sudoku-status-text');
  const difficultyButtons = Array.from(document.querySelectorAll('.sudoku-difficulty-btn'));
  const bestEl = document.getElementById('sudoku-best');
  const emptyEl = document.getElementById('sudoku-empty');
  const mistakesEl = document.getElementById('sudoku-mistakes');
  const timeEl = document.getElementById('sudoku-time');
  const numberButtons = Array.from(document.querySelectorAll('.sudoku-number'));
  const notesButton = document.getElementById('sudoku-notes');
  const eraseButton = document.getElementById('sudoku-erase');
  const undoButton = document.getElementById('sudoku-undo');
  const newButton = document.getElementById('sudoku-new');

  const STORAGE_KEY = 'wlmg-sudoku-best';
  const state = {
    core: null,
    bests: loadBests(),
    selected: { row: 0, col: 0 },
    notesMode: false,
    cells: [],
    timerStart: null,
    elapsed: 0,
    timerRunning: false,
    newBest: false,
    overlayShown: false
  };

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function loadBests() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (error) {
      return {};
    }
  }

  function saveBests() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.bests));
    } catch (error) {
      // The game still runs if storage is unavailable.
    }
  }

  function bestFor(difficulty) {
    const value = Number(state.bests[difficulty]);
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return `${minutes}:${String(rest).padStart(2, '0')}`;
  }

  function currentElapsed() {
    if (state.timerRunning && state.timerStart !== null) {
      return state.elapsed + (performance.now() - state.timerStart) / 1000;
    }
    return state.elapsed;
  }

  function startTimer() {
    if (state.timerRunning || state.core.phase === 'solved') {
      return;
    }
    state.timerStart = performance.now();
    state.timerRunning = true;
  }

  function stopTimer() {
    if (!state.timerRunning) {
      return;
    }
    state.elapsed = currentElapsed();
    state.timerRunning = false;
    state.timerStart = null;
  }

  function resetTimer() {
    state.timerStart = null;
    state.elapsed = 0;
    state.timerRunning = false;
    timeEl.textContent = '0:00';
  }

  function firstEmpty() {
    for (let row = 0; row < 9; row += 1) {
      for (let col = 0; col < 9; col += 1) {
        if (state.core.board[row][col] === 0) {
          return { row, col };
        }
      }
    }
    return { row: 0, col: 0 };
  }

  function isPeer(row, col) {
    const selected = state.selected;
    if (!selected) {
      return false;
    }
    return row === selected.row
      || col === selected.col
      || (Math.floor(row / 3) === Math.floor(selected.row / 3)
        && Math.floor(col / 3) === Math.floor(selected.col / 3));
  }

  function selectedValue() {
    if (!state.selected) {
      return 0;
    }
    return state.core.board[state.selected.row][state.selected.col];
  }

  function cellContent(row, col) {
    const value = state.core.board[row][col];
    if (value !== 0) {
      const span = document.createElement('span');
      span.className = 'sudoku-value';
      span.textContent = String(value);
      return span;
    }
    const notes = state.core.notes[row][col];
    if (notes.size === 0) {
      return null;
    }
    const grid = document.createElement('span');
    grid.className = 'sudoku-note-grid';
    for (let number = 1; number <= 9; number += 1) {
      const cell = document.createElement('span');
      cell.textContent = notes.has(number) ? String(number) : '';
      grid.appendChild(cell);
    }
    return grid;
  }

  function cellLabel(row, col) {
    const value = state.core.board[row][col];
    const given = state.core.given[row][col];
    const notes = Array.from(state.core.notes[row][col]).sort((a, b) => a - b);
    let content;
    if (given) {
      content = format(t('sudoku.cellGiven'), { value });
    } else if (Core.isWrong(state.core, row, col)) {
      content = format(t('sudoku.cellWrong'), { value });
    } else if (value !== 0) {
      content = format(t('sudoku.cellValue'), { value });
    } else if (notes.length > 0) {
      content = format(t('sudoku.cellNotes'), { notes: notes.join(' ') });
    } else {
      content = t('sudoku.cellEmpty');
    }
    return format(t('sudoku.cellLabel'), {
      row: row + 1,
      col: col + 1,
      content
    });
  }

  function buildBoard() {
    boardEl.textContent = '';
    state.cells = [];
    for (let row = 0; row < 9; row += 1) {
      for (let col = 0; col < 9; col += 1) {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'sudoku-cell';
        if (col === 2 || col === 5) {
          cell.classList.add('box-right');
        }
        if (row === 2 || row === 5) {
          cell.classList.add('box-bottom');
        }
        cell.setAttribute('role', 'gridcell');
        cell.dataset.row = String(row);
        cell.dataset.col = String(col);
        cell.addEventListener('click', () => selectCell(row, col));
        state.cells.push(cell);
        boardEl.appendChild(cell);
      }
    }
  }

  function renderBoard() {
    const selected = state.selected;
    const value = selectedValue();
    state.cells.forEach((cell, index) => {
      const row = Math.floor(index / 9);
      const col = index % 9;
      cell.className = 'sudoku-cell';
      if (col === 2 || col === 5) {
        cell.classList.add('box-right');
      }
      if (row === 2 || row === 5) {
        cell.classList.add('box-bottom');
      }
      cell.classList.toggle('is-given', state.core.given[row][col]);
      cell.classList.toggle('is-wrong', Core.isWrong(state.core, row, col));
      cell.classList.toggle('is-selected', Boolean(selected && selected.row === row && selected.col === col));
      cell.classList.toggle('is-peer', Boolean(selected && isPeer(row, col)
        && !(selected.row === row && selected.col === col)));
      cell.classList.toggle('is-same', Boolean(value !== 0
        && state.core.board[row][col] === value
        && !(selected && selected.row === row && selected.col === col)));
      cell.textContent = '';
      const content = cellContent(row, col);
      if (content) {
        cell.appendChild(content);
      }
      cell.setAttribute('aria-label', cellLabel(row, col));
      cell.setAttribute(
        'aria-selected',
        selected && selected.row === row && selected.col === col ? 'true' : 'false'
      );
      cell.setAttribute('aria-readonly', state.core.given[row][col] ? 'true' : 'false');
    });
  }

  function statusMessage() {
    if (state.core.phase === 'solved') {
      return t('sudoku.solvedStatus');
    }
    if (state.notesMode) {
      return t('sudoku.notesOn');
    }
    return state.selected ? t('sudoku.selectedStatus') : t('sudoku.ready');
  }

  function renderHUD() {
    const total = Core.emptyCount(state.core);
    const best = bestFor(state.core.difficulty);
    emptyEl.textContent = String(total);
    mistakesEl.textContent = String(state.core.mistakes);
    timeEl.textContent = formatTime(currentElapsed());
    bestEl.textContent = format(t('sudoku.bestLine'), {
      best: best === null ? '—' : formatTime(best)
    });
    statusDot.className = `sudoku-status-dot ${state.core.phase}`;
    statusText.textContent = statusMessage();
    notesButton.classList.toggle('is-active', state.notesMode);
    notesButton.setAttribute('aria-pressed', state.notesMode ? 'true' : 'false');
    undoButton.disabled = state.core.undoStack.length === 0;
    eraseButton.disabled = !state.selected;
    difficultyButtons.forEach((button) => {
      const active = button.dataset.difficulty === state.core.difficulty;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    boardEl.setAttribute('aria-busy', state.core.phase === 'solved' ? 'true' : 'false');
  }

  function renderOverlay() {
    if (state.core.phase !== 'solved') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    const seconds = Math.round(state.elapsed);
    const best = bestFor(state.core.difficulty);
    overlayTitle.textContent = state.newBest ? t('sudoku.newBestTitle') : t('sudoku.solvedTitle');
    overlayText.textContent = format(
      t(state.newBest ? 'sudoku.newBestText' : 'sudoku.solvedText'),
      {
        time: formatTime(seconds),
        mistakes: state.core.mistakes,
        best: best === null ? '—' : formatTime(best)
      }
    );
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNew.focus({ preventScroll: true });
    }
  }

  function render() {
    renderBoard();
    renderHUD();
    renderOverlay();
  }

  function recordSolved() {
    if (state.core.phase !== 'solved') {
      return;
    }
    stopTimer();
    const seconds = Math.max(1, Math.round(state.elapsed));
    const best = bestFor(state.core.difficulty);
    if (best === null || seconds < best) {
      state.bests[state.core.difficulty] = seconds;
      state.newBest = true;
      saveBests();
    }
    render();
  }

  function selectCell(row, col) {
    state.selected = { row, col };
    const cell = state.cells[row * 9 + col];
    if (cell) {
      cell.focus({ preventScroll: true });
    }
    render();
  }

  function startInput() {
    if (state.core.phase === 'solved') {
      return false;
    }
    startTimer();
    return true;
  }

  function inputNumber(value) {
    if (!state.selected || !startInput()) {
      return;
    }
    const { row, col } = state.selected;
    if (state.notesMode) {
      Core.toggleNote(state.core, row, col, value);
    } else {
      Core.setValue(state.core, row, col, value);
    }
    if (state.core.phase === 'solved') {
      recordSolved();
    } else {
      render();
    }
  }

  function eraseCell() {
    if (!state.selected || !startInput()) {
      return;
    }
    Core.erase(state.core, state.selected.row, state.selected.col);
    render();
  }

  function undo() {
    if (!Core.undo(state.core)) {
      return;
    }
    state.newBest = false;
    state.overlayShown = false;
    if (state.core.phase !== 'solved' && state.elapsed > 0) {
      state.timerRunning = false;
      startTimer();
    }
    render();
  }

  function toggleNotes() {
    state.notesMode = !state.notesMode;
    renderHUD();
  }

  function randomIndex(current, total) {
    if (total <= 1) {
      return 0;
    }
    let next = Math.floor(Math.random() * total);
    if (next === current) {
      next = (next + 1) % total;
    }
    return next;
  }

  function loadPuzzle(difficulty, puzzleIndex) {
    state.core = Core.create(difficulty, puzzleIndex);
    state.selected = firstEmpty();
    state.notesMode = false;
    state.newBest = false;
    state.overlayShown = false;
    resetTimer();
    buildBoard();
    render();
    const cell = state.cells[state.selected.row * 9 + state.selected.col];
    if (cell) {
      cell.focus({ preventScroll: true });
    }
  }

  function newPuzzle() {
    loadPuzzle(
      state.core.difficulty,
      randomIndex(state.core.puzzleIndex, Core.PUZZLES[state.core.difficulty].length)
    );
  }

  function changeDifficulty(difficulty) {
    if (!Core.PUZZLES[difficulty] || difficulty === state.core.difficulty) {
      return;
    }
    loadPuzzle(difficulty, randomIndex(-1, Core.PUZZLES[difficulty].length));
  }

  function moveSelection(dr, dc) {
    if (!state.selected) {
      state.selected = firstEmpty();
    } else {
      state.selected = {
        row: Math.max(0, Math.min(8, state.selected.row + dr)),
        col: Math.max(0, Math.min(8, state.selected.col + dc))
      };
    }
    const cell = state.cells[state.selected.row * 9 + state.selected.col];
    if (cell) {
      cell.focus({ preventScroll: true });
    }
    renderBoard();
  }

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'arrowup' || key === 'arrowdown' || key === 'arrowleft' || key === 'arrowright') {
      event.preventDefault();
      moveSelection(
        key === 'arrowdown' ? 1 : (key === 'arrowup' ? -1 : 0),
        key === 'arrowright' ? 1 : (key === 'arrowleft' ? -1 : 0)
      );
      return;
    }
    if (key >= '1' && key <= '9') {
      event.preventDefault();
      inputNumber(Number(key));
      return;
    }
    if (key === 'backspace' || key === 'delete' || key === '0') {
      event.preventDefault();
      eraseCell();
      return;
    }
    if (target && target.tagName === 'BUTTON' && (event.code === 'Space' || key === 'enter')) {
      return;
    }
    if (key === 'n' && !event.repeat) {
      event.preventDefault();
      toggleNotes();
      return;
    }
    if (key === 'u' && !event.repeat) {
      event.preventDefault();
      undo();
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      newPuzzle();
    }
  });

  numberButtons.forEach((button) => {
    button.addEventListener('click', () => inputNumber(Number(button.dataset.number)));
  });

  difficultyButtons.forEach((button) => {
    button.addEventListener('click', () => changeDifficulty(button.dataset.difficulty));
  });

  notesButton.addEventListener('click', toggleNotes);
  eraseButton.addEventListener('click', eraseCell);
  undoButton.addEventListener('click', undo);
  newButton.addEventListener('click', newPuzzle);
  overlayNew.addEventListener('click', newPuzzle);

  document.addEventListener('languagechange', render);

  window.setInterval(() => {
    timeEl.textContent = formatTime(currentElapsed());
  }, 500);

  loadPuzzle('easy');
})();
