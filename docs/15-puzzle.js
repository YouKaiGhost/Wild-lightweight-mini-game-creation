(function () {
  const Core = window.Puzzle15Core;
  if (!Core) {
    return;
  }

  const board = document.getElementById('puzzle-board');
  if (!board) {
    return;
  }

  const overlay = document.getElementById('puzzle-overlay');
  const overlayTitle = document.getElementById('puzzle-overlay-title');
  const overlayText = document.getElementById('puzzle-overlay-text');
  const overlayNext = document.getElementById('puzzle-overlay-next');
  const statusDot = document.getElementById('puzzle-status-dot');
  const statusText = document.getElementById('puzzle-status-text');
  const bestEl = document.getElementById('puzzle-best');
  const scoreEl = document.getElementById('puzzle-score');
  const movesEl = document.getElementById('puzzle-moves');
  const timeEl = document.getElementById('puzzle-time');
  const newButton = document.getElementById('puzzle-new');

  const STORAGE_KEY = 'wlmg-15-puzzle-best';
  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    lastSecond: -1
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
    const total = Math.max(0, Math.floor(seconds));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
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
    if (state.core.score > (state.best === null ? 0 : state.best)) {
      state.best = state.core.score;
      saveBest();
    }
  }

  function statusMessage() {
    if (state.core.phase === 'won') {
      return t('puzzle15.wonStatus');
    }
    if (state.core.phase === 'ready') {
      return t('puzzle15.readyStatus');
    }
    return format(t('puzzle15.runningStatus'), {
      moves: state.core.moves,
      time: formatTime(state.core.elapsed)
    });
  }

  function updateHUD() {
    const score = state.core.score;
    const shownBest = state.best === null ? score : Math.max(state.best, score);
    scoreEl.textContent = String(score);
    movesEl.textContent = String(state.core.moves);
    timeEl.textContent = formatTime(state.core.elapsed);
    bestEl.textContent = format(t('puzzle15.bestLine'), {
      best: shownBest > 0 ? String(shownBest) : '—'
    });
    statusText.textContent = statusMessage();
    statusDot.className = `puzzle15-status-dot ${state.core.phase}`;
  }

  function bump(index) {
    const tile = board.querySelector(`[data-index="${index}"]`);
    if (!tile) {
      return;
    }
    tile.classList.add('is-nope');
    window.setTimeout(() => tile.classList.remove('is-nope'), 180);
  }

  function renderBoard() {
    board.innerHTML = '';
    board.classList.toggle('is-solved', state.core.phase === 'won');
    state.core.tiles.forEach((value, index) => {
      if (value === 0) {
        const blank = document.createElement('div');
        blank.className = 'puzzle15-tile is-blank';
        blank.setAttribute('aria-hidden', 'true');
        board.appendChild(blank);
        return;
      }
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'puzzle15-tile';
      tile.dataset.index = String(index);
      tile.textContent = String(value);
      tile.setAttribute('aria-label', format(t('puzzle15.tileLabel'), { value }));
      tile.addEventListener('click', () => moveTile(index));
      board.appendChild(tile);
    });
  }

  function renderOverlay() {
    if (state.core.phase !== 'won') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    overlayTitle.textContent = t('puzzle15.wonTitle');
    overlayText.textContent = format(t('puzzle15.wonText'), {
      score: state.core.score,
      moves: state.core.moves,
      time: formatTime(state.core.elapsed),
      best: state.best === null ? '—' : state.best
    });
    overlayNext.textContent = t('puzzle15.playAgain');
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function afterMove(result, index) {
    if (!result.moved) {
      if (typeof index === 'number') {
        bump(index);
      }
      return;
    }
    if (result.won) {
      syncBest();
    }
    updateHUD();
    renderBoard();
    renderOverlay();
  }

  function moveTile(index) {
    afterMove(Core.moveTile(state.core, index), index);
  }

  function slide(direction) {
    afterMove(Core.slide(state.core, direction));
  }

  function newGame() {
    state.core = Core.create();
    state.overlayShown = false;
    state.lastSecond = -1;
    updateHUD();
    renderBoard();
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
    const map = {
      arrowup: 'up',
      w: 'up',
      arrowdown: 'down',
      s: 'down',
      arrowleft: 'left',
      a: 'left',
      arrowright: 'right',
      d: 'right'
    };
    const direction = map[event.key.toLowerCase()];
    if (direction) {
      event.preventDefault();
      slide(direction);
      return;
    }
    if (event.key.toLowerCase() === 'r' && !event.repeat) {
      event.preventDefault();
      newGame();
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderBoard();
    renderOverlay();
  });

  function frame(now) {
    if (!frame.lastTime) {
      frame.lastTime = now;
    }
    const delta = Math.min(0.1, Math.max(0, (now - frame.lastTime) / 1000));
    frame.lastTime = now;
    if (state.core.phase === 'playing') {
      Core.update(state.core, delta);
      const second = Math.floor(state.core.elapsed);
      if (second !== state.lastSecond) {
        state.lastSecond = second;
        updateHUD();
      }
    }
    window.requestAnimationFrame(frame);
  }

  updateHUD();
  renderBoard();
  renderOverlay();
  window.requestAnimationFrame(frame);
})();
