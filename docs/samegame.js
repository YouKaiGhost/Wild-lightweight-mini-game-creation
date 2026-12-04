(function () {
  const Core = window.SameGameCore;
  if (!Core) {
    return;
  }

  const boardEl = document.getElementById('samegame-board');
  if (!boardEl) {
    return;
  }

  const overlay = document.getElementById('samegame-overlay');
  const overlayTitle = document.getElementById('samegame-overlay-title');
  const overlayText = document.getElementById('samegame-overlay-text');
  const overlayNext = document.getElementById('samegame-overlay-next');
  const statusDot = document.getElementById('samegame-status-dot');
  const statusText = document.getElementById('samegame-status-text');
  const scoreEl = document.getElementById('samegame-score');
  const bestEl = document.getElementById('samegame-best');
  const leftEl = document.getElementById('samegame-left');
  const newButton = document.getElementById('samegame-new');

  const STORAGE_KEY = 'wlmg-samegame-best';
  const COLOR_KEYS = [
    'samegame.color0',
    'samegame.color1',
    'samegame.color2',
    'samegame.color3',
    'samegame.color4'
  ];
  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    hover: null,
    notice: null,
    noticeUntil: 0,
    noticeTimer: null,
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
    if (state.best === null || state.core.score > state.best) {
      state.best = state.core.score;
      saveBest();
    }
  }

  function colorName(color) {
    return t(COLOR_KEYS[color] || COLOR_KEYS[0]);
  }

  function statusMessage() {
    const counts = Core.counts(state.core);
    if (state.core.phase === 'won') {
      return t('samegame.wonStatus');
    }
    if (state.core.phase === 'over') {
      return t('samegame.overStatus');
    }
    if (state.notice && performance.now() < state.noticeUntil) {
      return format(t(state.notice.key), state.notice.values);
    }
    if (state.hover && state.hover.size >= 2) {
      return format(t('samegame.hoverStatus'), {
        size: state.hover.size,
        color: colorName(state.hover.color)
      });
    }
    return t('samegame.defaultStatus');
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    scoreEl.textContent = String(counts.score);
    bestEl.textContent = state.best === null ? '—' : String(state.best);
    leftEl.textContent = String(counts.remaining);
    statusText.textContent = statusMessage();
    statusDot.className = `samegame-status-dot ${state.core.phase}`;
    boardEl.setAttribute('aria-busy', state.core.phase !== 'playing' ? 'true' : 'false');
  }

  function clearHighlight() {
    state.hover = null;
    state.buttons.forEach((button) => button.classList.remove('is-group'));
    updateHUD();
  }

  function highlight(index) {
    if (state.core.phase !== 'playing') {
      return;
    }
    const row = Math.floor(index / Core.COLS);
    const col = index % Core.COLS;
    const color = state.core.grid[row][col];
    const group = Core.groupAt(state.core, row, col);
    state.buttons.forEach((button) => button.classList.remove('is-group'));
    if (group.length >= 2) {
      group.forEach((cell) => {
        if (state.buttons[cell]) {
          state.buttons[cell].classList.add('is-group');
        }
      });
      state.hover = { size: group.length, color };
    } else {
      state.hover = null;
    }
    updateHUD();
  }

  function renderGrid() {
    state.buttons.forEach((button, index) => {
      const row = Math.floor(index / Core.COLS);
      const col = index % Core.COLS;
      const color = state.core.grid[row][col];
      button.className = 'samegame-tile';
      if (color < 0) {
        button.classList.add('is-empty');
      } else {
        button.classList.add(`is-c${color}`);
      }
      const label = color < 0
        ? format(t('samegame.emptyCell'), { row: row + 1, col: col + 1 })
        : format(t('samegame.cellLabel'), {
          row: row + 1,
          col: col + 1,
          color: colorName(color)
        });
      button.setAttribute('aria-label', label);
      const locked = color < 0 || state.core.phase !== 'playing';
      button.setAttribute('aria-disabled', locked ? 'true' : 'false');
    });
  }

  function renderOverlay() {
    if (state.core.phase === 'playing') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    overlayTitle.textContent = state.core.phase === 'won'
      ? t('samegame.wonTitle')
      : t('samegame.overTitle');
    overlayText.textContent = format(t('samegame.overText'), {
      score: state.core.score,
      best: state.best === null ? '—' : state.best
    });
    overlayNext.textContent = t('samegame.playAgain');
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function setNotice(key, values, duration) {
    state.notice = { key, values: values || {} };
    state.noticeUntil = performance.now() + (duration || 1600);
    if (state.noticeTimer !== null) {
      window.clearTimeout(state.noticeTimer);
    }
    state.noticeTimer = window.setTimeout(() => {
      state.notice = null;
      state.noticeTimer = null;
      updateHUD();
    }, duration || 1600);
  }

  function nope(button) {
    button.classList.remove('is-nope');
    void button.offsetWidth;
    button.classList.add('is-nope');
    window.setTimeout(() => button.classList.remove('is-nope'), 280);
  }

  function tryRemove(index) {
    if (state.core.phase !== 'playing') {
      return;
    }
    const row = Math.floor(index / Core.COLS);
    const col = index % Core.COLS;
    const color = state.core.grid[row][col];
    const group = Core.groupAt(state.core, row, col);
    if (group.length < 2) {
      setNotice('samegame.singleStatus', {}, 1500);
      nope(state.buttons[index]);
      updateHUD();
      return;
    }
    const result = Core.removeGroup(state.core, row, col);
    if (!result.ok) {
      return;
    }
    state.hover = null;
    if (state.core.phase !== 'playing') {
      syncBest();
    }
    setNotice('samegame.lastStatus', {
      size: result.group.length,
      points: result.points
    }, 1800);
    updateHUD();
    renderGrid();
    renderOverlay();
  }

  function buildBoard() {
    boardEl.innerHTML = '';
    state.buttons = [];
    for (let index = 0; index < Core.CELLS; index += 1) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'samegame-tile';
      button.addEventListener('click', () => tryRemove(index));
      button.addEventListener('pointerenter', () => highlight(index));
      button.addEventListener('pointerleave', clearHighlight);
      button.addEventListener('focus', () => highlight(index));
      button.addEventListener('blur', clearHighlight);
      boardEl.appendChild(button);
      state.buttons.push(button);
    }
  }

  function newGame() {
    if (state.noticeTimer !== null) {
      window.clearTimeout(state.noticeTimer);
      state.noticeTimer = null;
    }
    state.core = Core.create();
    state.overlayShown = false;
    state.hover = null;
    state.notice = null;
    state.noticeUntil = 0;
    updateHUD();
    renderGrid();
    renderOverlay();
  }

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
    renderGrid();
    renderOverlay();
  });

  buildBoard();
  updateHUD();
  renderGrid();
  renderOverlay();
})();
