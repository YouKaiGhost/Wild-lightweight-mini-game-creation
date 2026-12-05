(function () {
  const Core = window.MahjongCore;
  if (!Core) {
    return;
  }

  const boardEl = document.getElementById('mahjong-board');
  if (!boardEl) {
    return;
  }

  const overlay = document.getElementById('mahjong-overlay');
  const overlayTitle = document.getElementById('mahjong-overlay-title');
  const overlayText = document.getElementById('mahjong-overlay-text');
  const overlayNext = document.getElementById('mahjong-overlay-next');
  const statusDot = document.getElementById('mahjong-status-dot');
  const statusText = document.getElementById('mahjong-status-text');
  const pairsEl = document.getElementById('mahjong-pairs');
  const timeEl = document.getElementById('mahjong-time');
  const bestEl = document.getElementById('mahjong-best');
  const newButton = document.getElementById('mahjong-new');
  const undoButton = document.getElementById('mahjong-undo');

  const STORAGE_KEY = 'wlmg-mahjong-best';
  const COLORS = ['#b7342d', '#2f6b4f', '#1d5f8a', '#8a5a1d', '#6b3f8a', '#a02f5a', '#2f6b6b', '#3a3a3a'];
  const state = {
    core: Core.create(),
    best: loadBest(),
    selected: null,
    startedAt: null,
    finishTime: null,
    overlayShown: false,
    notice: null,
    noticeUntil: 0,
    buttons: new Map()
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
    const safe = Math.max(0, Math.floor(seconds || 0));
    const minutes = Math.floor(safe / 60);
    const rest = safe % 60;
    return `${minutes}:${String(rest).padStart(2, '0')}`;
  }

  function loadBest() {
    try {
      const value = Number.parseFloat(localStorage.getItem(STORAGE_KEY));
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

  function elapsed() {
    if (state.finishTime !== null) {
      return state.finishTime;
    }
    if (state.startedAt === null) {
      return 0;
    }
    return (performance.now() - state.startedAt) / 1000;
  }

  function ensureTimer() {
    if (state.startedAt === null) {
      state.startedAt = performance.now();
    }
  }

  function syncBest() {
    if (state.best === null || state.finishTime < state.best) {
      state.best = state.finishTime;
      saveBest();
    }
  }

  function statusMessage() {
    const counts = Core.counts(state.core);
    if (state.core.phase === 'won') {
      return t('mahjong.wonStatus');
    }
    if (state.core.phase === 'deadEnd') {
      return t('mahjong.deadEndStatus');
    }
    if (state.notice && performance.now() < state.noticeUntil) {
      return format(t(state.notice.key), state.notice.values);
    }
    if (state.selected) {
      const tile = state.core.board.get(state.selected);
      return format(t('mahjong.selectedStatus'), {
        tile: tile ? Core.TYPES[tile.type] : ''
      });
    }
    return format(t('mahjong.runningStatus'), { pairs: counts.pairs });
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    pairsEl.textContent = String(counts.pairs);
    timeEl.textContent = formatTime(elapsed());
    bestEl.textContent = state.best === null ? '—' : formatTime(state.best);
    statusText.textContent = statusMessage();
    statusDot.className = `mahjong-status-dot ${state.core.phase}`;
    undoButton.disabled = !counts.canUndo;
    boardEl.setAttribute('aria-busy', state.core.phase === 'won' ? 'true' : 'false');
  }

  function setNotice(key, values, duration) {
    state.notice = { key, values: values || {} };
    state.noticeUntil = performance.now() + (duration || 1500);
    updateHUD();
  }

  function updateTiles() {
    Core.LAYOUT.forEach((layout) => {
      const button = state.buttons.get(layout.key);
      if (!button) {
        return;
      }
      const tile = state.core.board.get(layout.key);
      if (!tile) {
        button.classList.add('is-removed');
        button.setAttribute('aria-hidden', 'true');
        button.tabIndex = -1;
        return;
      }
      button.classList.remove('is-removed');
      button.setAttribute('aria-hidden', 'false');
      button.tabIndex = 0;
      const free = Core.isFree(state.core, layout.key);
      const selected = state.selected === layout.key;
      button.className = 'mahjong-tile';
      button.classList.toggle('is-free', free);
      button.classList.toggle('is-blocked', !free);
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-disabled', free ? 'false' : 'true');
      button.setAttribute('aria-pressed', selected ? 'true' : 'false');
      button.style.setProperty('--symbol', COLORS[tile.type % COLORS.length]);
      const face = button.querySelector('.mahjong-face');
      if (face) {
        face.textContent = Core.TYPES[tile.type];
      }
      button.setAttribute('aria-label', format(t('mahjong.tileLabel'), {
        layer: layout.z + 1,
        row: layout.y + 1,
        column: layout.x + 1,
        symbol: Core.TYPES[tile.type],
        state: free ? t('mahjong.free') : t('mahjong.blocked')
      }));
    });
  }

  function renderOverlay() {
    if (state.core.phase !== 'won' && state.core.phase !== 'deadEnd') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    if (state.core.phase === 'won') {
      overlayTitle.textContent = t('mahjong.wonTitle');
      overlayText.textContent = format(t('mahjong.wonText'), {
        time: formatTime(state.finishTime || 0),
        best: state.best === null ? '—' : formatTime(state.best)
      });
      overlayNext.textContent = t('mahjong.playAgain');
    } else {
      overlayTitle.textContent = t('mahjong.deadEndTitle');
      overlayText.textContent = t('mahjong.deadEndText');
      overlayNext.textContent = t('mahjong.newGame');
    }
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function clickTile(key) {
    if (state.core.phase !== 'playing' || !state.core.board.has(key)) {
      return;
    }
    if (!Core.isFree(state.core, key)) {
      setNotice('mahjong.blockedStatus', {});
      return;
    }
    if (state.selected === key) {
      state.selected = null;
      updateHUD();
      updateTiles();
      return;
    }
    if (state.selected === null) {
      state.selected = key;
      ensureTimer();
      updateHUD();
      updateTiles();
      return;
    }
    const first = state.selected;
    const firstTile = state.core.board.get(first);
    const secondTile = state.core.board.get(key);
    if (firstTile && secondTile && firstTile.type === secondTile.type) {
      const result = Core.removePair(state.core, first, key);
      if (result.ok) {
        state.selected = null;
        if (state.core.phase === 'won') {
          state.finishTime = elapsed();
          syncBest();
        }
        updateHUD();
        updateTiles();
        renderOverlay();
      }
      return;
    }
    state.selected = key;
    setNotice('mahjong.mismatchStatus', {});
    updateTiles();
  }

  function buildBoard() {
    boardEl.innerHTML = '';
    state.buttons = new Map();
    Core.LAYOUT.forEach((layout) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'mahjong-tile';
      button.dataset.key = layout.key;
      button.style.left = `${3 + layout.x * 13.4 + layout.z * 3.4}%`;
      button.style.top = `${3 + layout.y * 14.2 - layout.z * 3.4}%`;
      button.style.zIndex = String(layout.z * 100 + layout.y * 10 + layout.x);
      const face = document.createElement('span');
      face.className = 'mahjong-face';
      button.appendChild(face);
      button.addEventListener('click', () => clickTile(layout.key));
      boardEl.appendChild(button);
      state.buttons.set(layout.key, button);
    });
  }

  function newGame() {
    state.core = Core.create();
    state.selected = null;
    state.startedAt = null;
    state.finishTime = null;
    state.overlayShown = false;
    state.notice = null;
    state.noticeUntil = 0;
    updateHUD();
    updateTiles();
    renderOverlay();
  }

  newButton.addEventListener('click', newGame);
  overlayNext.addEventListener('click', newGame);
  undoButton.addEventListener('click', () => {
    const result = Core.undo(state.core);
    if (result.ok) {
      state.selected = null;
      state.notice = null;
      setNotice('mahjong.undoStatus', {});
      updateHUD();
      updateTiles();
      renderOverlay();
    }
  });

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
    updateTiles();
    renderOverlay();
  });

  window.setInterval(() => {
    if (state.core.phase === 'playing') {
      timeEl.textContent = formatTime(elapsed());
    }
  }, 500);

  buildBoard();
  updateHUD();
  updateTiles();
  renderOverlay();
})();
