(function () {
  const Core = window.LightsOutCore;
  if (!Core) {
    return;
  }

  const gridEl = document.getElementById('lights-out-grid');
  if (!gridEl) {
    return;
  }

  const overlay = document.getElementById('lights-out-overlay');
  const overlayTitle = document.getElementById('lights-out-overlay-title');
  const overlayText = document.getElementById('lights-out-overlay-text');
  const overlayNext = document.getElementById('lights-out-overlay-next');
  const statusDot = document.getElementById('lights-out-status-dot');
  const statusText = document.getElementById('lights-out-status-text');
  const movesEl = document.getElementById('lights-out-moves');
  const bestEl = document.getElementById('lights-out-best');
  const litEl = document.getElementById('lights-out-lit');
  const newButton = document.getElementById('lights-out-new');
  const restartButton = document.getElementById('lights-out-restart');

  const STORAGE_KEY = 'wlmg-lights-out-best';
  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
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
    if (state.best === null || state.core.moves < state.best) {
      state.best = state.core.moves;
      saveBest();
    }
  }

  function statusMessage() {
    const counts = Core.counts(state.core);
    if (state.core.phase === 'won') {
      return format(t('lightsOut.wonStatus'), { moves: state.core.moves });
    }
    return format(t('lightsOut.runningStatus'), { lit: counts.lit });
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    movesEl.textContent = String(counts.moves);
    litEl.textContent = String(counts.lit);
    bestEl.textContent = state.best === null ? '—' : String(state.best);
    statusText.textContent = statusMessage();
    statusDot.className = `lights-out-status-dot ${state.core.phase === 'won' ? 'won' : 'playing'}`;
    restartButton.disabled = state.core.moves === 0;
    gridEl.setAttribute('aria-busy', state.core.phase === 'won' ? 'true' : 'false');
  }

  function renderGrid() {
    const lit = state.core.grid;
    state.buttons.forEach((button, index) => {
      const row = Math.floor(index / Core.SIZE);
      const col = index % Core.SIZE;
      button.classList.toggle('is-lit', lit[index]);
      button.setAttribute('aria-pressed', lit[index] ? 'true' : 'false');
      button.setAttribute('aria-label', format(t('lightsOut.cellLabel'), {
        row: row + 1,
        col: col + 1
      }));
    });
  }

  function renderOverlay() {
    if (state.core.phase !== 'won') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    overlayTitle.textContent = t('lightsOut.wonTitle');
    overlayText.textContent = format(t('lightsOut.wonText'), {
      moves: state.core.moves,
      best: state.best === null ? '—' : state.best
    });
    overlayNext.textContent = t('lightsOut.playAgain');
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function pulse(button) {
    button.classList.remove('is-pulse');
    void button.offsetWidth;
    button.classList.add('is-pulse');
    window.setTimeout(() => button.classList.remove('is-pulse'), 320);
  }

  function pressCell(row, col, button) {
    const result = Core.press(state.core, row, col);
    if (!result.ok) {
      return;
    }
    if (button) {
      pulse(button);
    }
    if (state.core.phase === 'won') {
      syncBest();
    }
    updateHUD();
    renderGrid();
    renderOverlay();
  }

  function buildGrid() {
    gridEl.innerHTML = '';
    state.buttons = [];
    for (let row = 0; row < Core.SIZE; row += 1) {
      for (let col = 0; col < Core.SIZE; col += 1) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'lights-out-cell';
        button.addEventListener('click', () => pressCell(row, col, button));
        gridEl.appendChild(button);
        state.buttons.push(button);
      }
    }
  }

  function newPuzzle() {
    state.core = Core.create();
    state.overlayShown = false;
    updateHUD();
    renderGrid();
    renderOverlay();
  }

  function restartPuzzle() {
    Core.resetPuzzle(state.core);
    state.overlayShown = false;
    updateHUD();
    renderGrid();
    renderOverlay();
  }

  newButton.addEventListener('click', newPuzzle);
  restartButton.addEventListener('click', restartPuzzle);
  overlayNext.addEventListener('click', newPuzzle);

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
      newPuzzle();
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderGrid();
    renderOverlay();
  });

  buildGrid();
  updateHUD();
  renderGrid();
  renderOverlay();
})();
