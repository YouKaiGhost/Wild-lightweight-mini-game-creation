(function () {
  const Core = window.MastermindCore;
  if (!Core) {
    return;
  }

  const boardEl = document.getElementById('mastermind-board');
  if (!boardEl) {
    return;
  }

  const secretEl = document.getElementById('mastermind-secret');
  const overlay = document.getElementById('mastermind-overlay');
  const overlayTitle = document.getElementById('mastermind-overlay-title');
  const overlayText = document.getElementById('mastermind-overlay-text');
  const overlayNew = document.getElementById('mastermind-overlay-new');
  const statusDot = document.getElementById('mastermind-status-dot');
  const statusText = document.getElementById('mastermind-status-text');
  const guessesEl = document.getElementById('mastermind-guesses');
  const bestEl = document.getElementById('mastermind-best');
  const leftEl = document.getElementById('mastermind-left');
  const palette = Array.from(document.querySelectorAll('.mastermind-color'));
  const submitButton = document.getElementById('mastermind-submit');
  const undoButton = document.getElementById('mastermind-undo');
  const newButton = document.getElementById('mastermind-new');

  const STORAGE_KEY = 'wlmg-mastermind-best';
  const COLOR_KEYS = ['red', 'yellow', 'green', 'blue', 'purple', 'orange'];
  const COLOR_LABEL_KEYS = [
    'mastermind.colorRed',
    'mastermind.colorYellow',
    'mastermind.colorGreen',
    'mastermind.colorBlue',
    'mastermind.colorPurple',
    'mastermind.colorOrange'
  ];

  const state = {
    core: Core.create(),
    best: loadBest(),
    lastFeedback: null,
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

  function colorName(index) {
    return t(COLOR_LABEL_KEYS[index]);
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

  function makePeg(colorIndex, hidden) {
    const peg = document.createElement('span');
    peg.className = 'mastermind-peg';
    if (hidden) {
      peg.classList.add('is-hidden');
      peg.textContent = '?';
      return peg;
    }
    if (colorIndex === null || colorIndex === undefined) {
      peg.classList.add('is-empty');
      return peg;
    }
    peg.classList.add(`color-${COLOR_KEYS[colorIndex]}`);
    return peg;
  }

  function rowLabel(row, guess, exact, near) {
    const colors = Array.from({ length: Core.SLOTS }, (unused, index) => (
      guess[index] === undefined ? t('mastermind.emptyPeg') : colorName(guess[index])
    )).join(', ');
    return format(t('mastermind.rowLabel'), {
      row: row + 1,
      colors,
      exact,
      near
    });
  }

  function makeRow(row) {
    const core = state.core;
    const isPast = row < core.guesses.length;
    const isActive = row === core.guesses.length && core.phase === 'playing';
    const entry = isPast ? core.guesses[row] : null;
    const guess = isPast ? entry.guess : (isActive ? core.current : []);
    const exact = isPast ? entry.exact : 0;
    const near = isPast ? entry.near : 0;

    const rowEl = document.createElement('div');
    rowEl.className = 'mastermind-row';
    if (isActive) {
      rowEl.classList.add('is-active');
    }
    if (isPast) {
      rowEl.classList.add('is-past');
    }
    rowEl.setAttribute('role', 'row');
    rowEl.setAttribute('aria-label', rowLabel(row, guess, exact, near));

    const rowIndex = document.createElement('span');
    rowIndex.className = 'mastermind-row-index';
    rowIndex.setAttribute('aria-hidden', 'true');
    rowIndex.textContent = String(row + 1).padStart(2, '0');

    const pegs = document.createElement('div');
    pegs.className = 'mastermind-pegs';
    pegs.setAttribute('aria-hidden', 'true');
    for (let slot = 0; slot < Core.SLOTS; slot += 1) {
      pegs.appendChild(makePeg(guess[slot], false));
    }

    const feedback = document.createElement('div');
    feedback.className = 'mastermind-feedback-row';
    feedback.setAttribute('aria-hidden', 'true');
    for (let slot = 0; slot < Core.SLOTS; slot += 1) {
      const dot = document.createElement('i');
      dot.className = 'mastermind-feedback';
      if (isPast && slot < exact) {
        dot.classList.add('exact');
      } else if (isPast && slot < exact + near) {
        dot.classList.add('near');
      }
      feedback.appendChild(dot);
    }

    rowEl.appendChild(rowIndex);
    rowEl.appendChild(pegs);
    rowEl.appendChild(feedback);
    return rowEl;
  }

  function renderSecret() {
    secretEl.textContent = '';
    const revealed = state.core.phase === 'won' || state.core.phase === 'lost';
    for (let slot = 0; slot < Core.SLOTS; slot += 1) {
      secretEl.appendChild(makePeg(revealed ? state.core.secret[slot] : null, !revealed));
    }
    if (revealed) {
      secretEl.setAttribute('aria-label', format(t('mastermind.revealedLabel'), {
        colors: state.core.secret.map(colorName).join(', ')
      }));
    } else {
      secretEl.setAttribute('aria-label', t('mastermind.secretLabel'));
    }
  }

  function renderBoard() {
    boardEl.textContent = '';
    for (let row = 0; row < Core.MAX_GUESSES; row += 1) {
      boardEl.appendChild(makeRow(row));
    }
    renderSecret();
  }

  function statusMessage() {
    const core = state.core;
    if (core.phase === 'won') {
      return format(t('mastermind.wonStatus'), { guesses: core.guesses.length });
    }
    if (core.phase === 'lost') {
      return t('mastermind.lostStatus');
    }
    if (core.current.length === Core.SLOTS) {
      return t('mastermind.readyStatus');
    }
    if (state.lastFeedback && core.current.length === 0) {
      return format(t('mastermind.feedbackStatus'), {
        exact: state.lastFeedback.exact,
        near: state.lastFeedback.near
      });
    }
    if (core.guesses.length === 0) {
      return t('mastermind.startStatus');
    }
    return format(t('mastermind.tryStatus'), { try: core.guesses.length + 1 });
  }

  function renderHUD() {
    const core = state.core;
    const done = core.phase === 'won' || core.phase === 'lost';
    guessesEl.textContent = String(core.guesses.length);
    bestEl.textContent = state.best === null ? '—' : String(state.best);
    leftEl.textContent = String(Core.MAX_GUESSES - core.guesses.length);
    statusDot.className = `mastermind-status-dot ${core.phase}`;
    statusText.textContent = statusMessage();
    palette.forEach((button) => {
      button.disabled = done || core.current.length >= Core.SLOTS;
    });
    submitButton.disabled = done || core.current.length !== Core.SLOTS;
    undoButton.disabled = done || core.current.length === 0;
  }

  function renderOverlay() {
    const core = state.core;
    const done = core.phase === 'won' || core.phase === 'lost';
    if (!done) {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }

    if (core.phase === 'won') {
      overlayTitle.textContent = state.newBest ? t('mastermind.newBestTitle') : t('mastermind.wonTitle');
      overlayText.textContent = format(
        t(state.newBest ? 'mastermind.newBestText' : 'mastermind.wonText'),
        {
          guesses: core.guesses.length,
          best: state.best === null ? '—' : state.best
        }
      );
    } else {
      overlayTitle.textContent = t('mastermind.lostTitle');
      overlayText.textContent = format(t('mastermind.lostText'), {
        code: core.secret.map(colorName).join(' · '),
        best: state.best === null ? '—' : state.best
      });
    }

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

  function addColor(index) {
    if (!Core.addColor(state.core, index)) {
      return;
    }
    state.lastFeedback = null;
    render();
  }

  function undo() {
    if (!Core.removeLast(state.core)) {
      return;
    }
    state.lastFeedback = null;
    render();
  }

  function submit() {
    const result = Core.submit(state.core);
    if (!result) {
      return;
    }
    state.lastFeedback = { exact: result.exact, near: result.near };
    if (result.phase === 'won') {
      if (state.best === null || state.core.guesses.length < state.best) {
        state.best = state.core.guesses.length;
        state.newBest = true;
        saveBest();
      }
    }
    render();
  }

  function newGame() {
    state.core = Core.create();
    state.lastFeedback = null;
    state.newBest = false;
    state.overlayShown = false;
    render();
    palette[0].focus({ preventScroll: true });
  }

  palette.forEach((button) => {
    button.addEventListener('click', () => addColor(Number(button.dataset.color)));
  });
  submitButton.addEventListener('click', submit);
  undoButton.addEventListener('click', undo);
  newButton.addEventListener('click', newGame);
  overlayNew.addEventListener('click', newGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    const key = event.key.toLowerCase();

    if (key >= '1' && key <= '6') {
      event.preventDefault();
      addColor(Number(key) - 1);
      return;
    }
    if (key === 'backspace' || key === 'delete') {
      event.preventDefault();
      undo();
      return;
    }
    if (key === 'enter') {
      if (target && target.tagName === 'BUTTON') {
        return;
      }
      event.preventDefault();
      submit();
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      newGame();
    }
  });

  document.addEventListener('languagechange', render);

  render();
})();
