(function () {
  const Core = window.SokobanCore;
  if (!Core) {
    return;
  }

  const board = document.getElementById('sokoban-board');
  if (!board) {
    return;
  }

  const overlay = document.getElementById('sokoban-overlay');
  const overlayTitle = document.getElementById('sokoban-overlay-title');
  const overlayText = document.getElementById('sokoban-overlay-text');
  const overlayNext = document.getElementById('sokoban-overlay-next');
  const statusDot = document.getElementById('sokoban-status-dot');
  const statusText = document.getElementById('sokoban-status-text');
  const levelLabel = document.getElementById('sokoban-level');
  const bestLine = document.getElementById('sokoban-best');
  const movesEl = document.getElementById('sokoban-moves');
  const pushesEl = document.getElementById('sokoban-pushes');
  const goalsEl = document.getElementById('sokoban-goals');
  const prevButton = document.getElementById('sokoban-prev');
  const nextButton = document.getElementById('sokoban-level-next');
  const undoButton = document.getElementById('sokoban-undo');
  const resetButton = document.getElementById('sokoban-reset');
  const dpadButtons = Array.from(document.querySelectorAll('.sokoban-dpad [data-dir]'));

  const STORAGE_KEY = 'wlmg-sokoban-best';
  const state = {
    core: Core.create(0),
    bests: loadBests(),
    newBest: false,
    overlayShown: false,
    swipe: null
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
      if (!parsed || typeof parsed !== 'object') {
        return {};
      }
      return parsed;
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

  function bestFor(index) {
    const value = Number(state.bests[String(index)]);
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  function bestString() {
    const best = bestFor(state.core.levelIndex);
    return best === null ? '—' : String(best);
  }

  function recordWin() {
    const index = state.core.levelIndex;
    const previous = bestFor(index);
    if (previous === null || state.core.moves < previous) {
      state.bests[String(index)] = state.core.moves;
      state.newBest = true;
      saveBests();
    }
  }

  function cellLabel(row, col) {
    const key = Core.key(row, col);
    const isWall = state.core.walls.has(key);
    const isGoal = state.core.goals.has(key);
    const isBox = state.core.boxes.has(key);
    const isPlayer = state.core.player.row === row && state.core.player.col === col;

    if (isPlayer) {
      return t(isGoal ? 'sokoban.playerOnGoal' : 'sokoban.player');
    }
    if (isBox) {
      return t(isGoal ? 'sokoban.boxOnGoal' : 'sokoban.box');
    }
    if (isWall) {
      return t('sokoban.wall');
    }
    return t(isGoal ? 'sokoban.goal' : 'sokoban.floor');
  }

  function renderBoard() {
    const { rows, cols } = state.core;
    board.textContent = '';
    board.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    board.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
    board.style.aspectRatio = `${cols} / ${rows}`;

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const key = Core.key(row, col);
        const cell = document.createElement('div');
        cell.className = 'sokoban-cell';
        cell.setAttribute('role', 'gridcell');
        if (state.core.walls.has(key)) {
          cell.classList.add('wall');
        }
        if (state.core.goals.has(key)) {
          cell.classList.add('goal');
        }
        if (state.core.boxes.has(key)) {
          const box = document.createElement('span');
          box.className = 'sokoban-box';
          if (state.core.goals.has(key)) {
            box.classList.add('on-goal');
          }
          box.setAttribute('aria-hidden', 'true');
          cell.appendChild(box);
        }
        if (state.core.player.row === row && state.core.player.col === col) {
          const player = document.createElement('span');
          player.className = 'sokoban-player';
          player.setAttribute('aria-hidden', 'true');
          cell.appendChild(player);
        }
        cell.setAttribute('aria-label', cellLabel(row, col));
        board.appendChild(cell);
      }
    }
  }

  function statusMessage() {
    if (state.core.phase === 'won') {
      return t('sokoban.wonStatus');
    }
    if (state.core.phase === 'ready') {
      return t('sokoban.ready');
    }
    return t('sokoban.playingStatus');
  }

  function updateHUD() {
    const total = state.core.goals.size;
    const onGoals = Core.boxesOnGoals(state.core);
    movesEl.textContent = String(state.core.moves);
    pushesEl.textContent = String(state.core.pushes);
    goalsEl.textContent = `${onGoals} / ${total}`;
    levelLabel.textContent = format(t('sokoban.levelLabel'), {
      level: state.core.levelIndex + 1,
      total: Core.LEVELS.length
    });
    bestLine.textContent = format(t('sokoban.bestLine'), { best: bestString() });
    statusDot.className = `sokoban-status-dot ${state.core.phase}`;
    statusText.textContent = statusMessage();
    undoButton.disabled = state.core.history.length === 0;
    prevButton.disabled = state.core.levelIndex === 0;
    nextButton.disabled = state.core.levelIndex === Core.LEVELS.length - 1;
    overlayNext.textContent = state.core.levelIndex === Core.LEVELS.length - 1
      ? t('sokoban.playAgain')
      : t('sokoban.nextLevel');
    board.setAttribute('aria-busy', state.core.phase === 'won' ? 'true' : 'false');
  }

  function renderOverlay() {
    if (state.core.phase !== 'won') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }

    overlayTitle.textContent = state.newBest ? t('sokoban.newBestTitle') : t('sokoban.levelClearTitle');
    overlayText.textContent = format(
      t(state.newBest ? 'sokoban.newBestText' : 'sokoban.levelClearText'),
      {
        moves: state.core.moves,
        pushes: state.core.pushes,
        best: bestString()
      }
    );
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function render() {
    renderBoard();
    updateHUD();
    renderOverlay();
  }

  function loadLevel(index, focus) {
    state.core = Core.loadLevel(index);
    state.newBest = false;
    state.overlayShown = false;
    state.swipe = null;
    render();
    if (focus !== false) {
      board.focus();
    }
  }

  function move(dr, dc) {
    if (state.core.phase === 'won') {
      return;
    }
    const result = Core.move(state.core, dr, dc);
    if (!result.moved) {
      return;
    }
    if (result.won) {
      recordWin();
    }
    render();
  }

  function undo() {
    if (!Core.undo(state.core)) {
      return;
    }
    state.newBest = false;
    state.overlayShown = false;
    render();
    board.focus();
  }

  function reset() {
    state.core = Core.reset(state.core);
    state.newBest = false;
    state.overlayShown = false;
    render();
    board.focus();
  }

  function changeLevel(delta) {
    const next = Math.max(0, Math.min(Core.LEVELS.length - 1, state.core.levelIndex + delta));
    if (next === state.core.levelIndex) {
      return;
    }
    loadLevel(next);
  }

  function nextAfterWin() {
    if (state.core.levelIndex >= Core.LEVELS.length - 1) {
      loadLevel(0);
    } else {
      loadLevel(state.core.levelIndex + 1);
    }
  }

  function directionFor(name) {
    if (name === 'up') return { dr: -1, dc: 0 };
    if (name === 'down') return { dr: 1, dc: 0 };
    if (name === 'left') return { dr: 0, dc: -1 };
    return { dr: 0, dc: 1 };
  }

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    const key = event.key.toLowerCase();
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
    if (map[key]) {
      event.preventDefault();
      const dir = directionFor(map[key]);
      move(dir.dr, dir.dc);
      return;
    }
    if (target && target.tagName === 'BUTTON' && (event.code === 'Space' || key === 'enter')) {
      return;
    }
    if (key === 'u' && !event.repeat) {
      event.preventDefault();
      undo();
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      reset();
      return;
    }
    if (key === '[' && !event.repeat) {
      event.preventDefault();
      changeLevel(-1);
      return;
    }
    if (key === ']' && !event.repeat) {
      event.preventDefault();
      changeLevel(1);
    }
  });

  dpadButtons.forEach((button) => {
    const direction = button.dataset.dir;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      const dir = directionFor(direction);
      move(dir.dr, dir.dc);
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        const dir = directionFor(direction);
        move(dir.dr, dir.dc);
      }
    });
  });

  board.addEventListener('pointerdown', (event) => {
    board.focus();
    state.swipe = { x: event.clientX, y: event.clientY };
    if (board.setPointerCapture) {
      board.setPointerCapture(event.pointerId);
    }
  });

  board.addEventListener('pointerup', (event) => {
    if (!state.swipe) {
      return;
    }
    const dx = event.clientX - state.swipe.x;
    const dy = event.clientY - state.swipe.y;
    state.swipe = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) {
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) {
      move(0, dx > 0 ? 1 : -1);
    } else {
      move(dy > 0 ? 1 : -1, 0);
    }
  });

  board.addEventListener('pointercancel', () => {
    state.swipe = null;
  });

  prevButton.addEventListener('click', () => changeLevel(-1));
  nextButton.addEventListener('click', () => changeLevel(1));
  undoButton.addEventListener('click', undo);
  resetButton.addEventListener('click', reset);
  overlayNext.addEventListener('click', nextAfterWin);

  document.addEventListener('languagechange', render);

  render();
})();
