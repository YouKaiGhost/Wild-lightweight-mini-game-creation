(function () {
  const Core = window.BattleshipCore;
  if (!Core) {
    return;
  }

  const playerBoard = document.getElementById('battleship-player-board');
  const enemyBoard = document.getElementById('battleship-enemy-board');
  if (!playerBoard || !enemyBoard) {
    return;
  }

  const overlay = document.getElementById('battleship-overlay');
  const overlayTitle = document.getElementById('battleship-overlay-title');
  const overlayText = document.getElementById('battleship-overlay-text');
  const overlayNext = document.getElementById('battleship-overlay-next');
  const statusDot = document.getElementById('battleship-status-dot');
  const statusText = document.getElementById('battleship-status-text');
  const bestEl = document.getElementById('battleship-best');
  const scoreEl = document.getElementById('battleship-score');
  const hitsEl = document.getElementById('battleship-hits');
  const bestScoreEl = document.getElementById('battleship-best-score');
  const placementEl = document.getElementById('battleship-placement');
  const rotateButton = document.getElementById('battleship-rotate');
  const randomButton = document.getElementById('battleship-random');
  const resetButton = document.getElementById('battleship-reset');
  const startButton = document.getElementById('battleship-start');
  const newButton = document.getElementById('battleship-new');

  const STORAGE_KEY = 'wlmg-battleship-best';
  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    notice: null,
    noticeTimer: null,
    aiTimer: null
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
    if (state.core.score > (state.best === null ? 0 : state.best)) {
      state.best = state.core.score;
      saveBest();
    }
  }

  function shipName(id) {
    const names = {
      carrier: 'battleship.shipCarrier',
      battleship: 'battleship.shipBattleship',
      cruiser: 'battleship.shipCruiser',
      destroyer: 'battleship.shipDestroyer'
    };
    return t(names[id] || 'battleship.shipCruiser');
  }

  function allPlaced() {
    return state.core.playerShips.every((ship) => ship.cells.length === ship.size);
  }

  function statusMessage() {
    const counts = Core.counts(state.core);
    if (state.core.phase === 'won') {
      return t('battleship.wonStatus');
    }
    if (state.core.phase === 'lost') {
      return t('battleship.lostStatus');
    }
    if (state.notice) {
      return format(t(state.notice.key), state.notice.values);
    }
    if (state.core.phase === 'aiTurn') {
      return t('battleship.aiStatus');
    }
    if (state.core.phase === 'placing') {
      if (allPlaced()) {
        return t('battleship.placingReadyStatus');
      }
      const ship = state.core.playerShips[state.core.selectedShip];
      return format(t('battleship.placingStatus'), {
        ship: shipName(ship.id),
        size: ship.size
      });
    }
    return format(t('battleship.playerStatus'), {
      enemy: counts.aiShips,
      player: counts.playerShips
    });
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    scoreEl.textContent = String(state.core.score);
    hitsEl.textContent = String(counts.playerHits);
    bestScoreEl.textContent = state.best === null ? '—' : String(state.best);
    bestEl.textContent = format(t('battleship.bestLine'), {
      best: state.best === null ? '—' : state.best
    });
    statusText.textContent = statusMessage();
    const phaseClass = state.core.phase === 'playerTurn'
      ? 'player'
      : (state.core.phase === 'aiTurn' ? 'ai' : state.core.phase);
    statusDot.className = `battleship-status-dot ${phaseClass}`;
    const placing = state.core.phase === 'placing';
    placementEl.classList.toggle('is-hidden', !placing);
    startButton.disabled = !placing || !allPlaced();
    randomButton.disabled = !placing;
    resetButton.disabled = !placing;
    rotateButton.disabled = !placing;
    playerBoard.parentElement.classList.toggle('is-placing', placing);
    enemyBoard.parentElement.classList.toggle('is-placing', placing);
    document.querySelector('.battleship-board-wrap').setAttribute(
      'aria-busy',
      state.core.phase === 'won' || state.core.phase === 'lost' ? 'true' : 'false'
    );
  }

  function renderOverlay() {
    const phase = state.core.phase;
    if (phase !== 'won' && phase !== 'lost') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    overlayTitle.textContent = phase === 'won' ? t('battleship.wonTitle') : t('battleship.lostTitle');
    overlayText.textContent = format(t('battleship.overText'), {
      score: state.core.score,
      best: state.best === null ? '—' : state.best
    });
    overlayNext.textContent = t('battleship.playAgain');
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function clearAiTimer() {
    if (state.aiTimer !== null) {
      window.clearTimeout(state.aiTimer);
      state.aiTimer = null;
    }
  }

  function scheduleAi() {
    clearAiTimer();
    if (state.core.phase === 'aiTurn') {
      state.aiTimer = window.setTimeout(runAi, 620);
    }
  }

  function setNotice(key, values) {
    state.notice = { key, values };
    if (state.noticeTimer !== null) {
      window.clearTimeout(state.noticeTimer);
    }
    state.noticeTimer = window.setTimeout(() => {
      state.notice = null;
      state.noticeTimer = null;
      updateHUD();
    }, 1500);
  }

  function handleEvents(events) {
    events.forEach((event) => {
      if (event.type === 'shipSunk') {
        if (event.side === 'ai') {
          setNotice('battleship.enemySunkNotice', { ship: shipName(event.ship) });
        } else {
          setNotice('battleship.playerSunkNotice', { ship: shipName(event.ship) });
        }
      }
      if (event.type === 'gameOver') {
        syncBest();
      }
    });
    if (events.length > 0) {
      updateHUD();
      renderOverlay();
    }
  }

  function processResult(result) {
    if (state.core.phase === 'won' || state.core.phase === 'lost') {
      syncBest();
    }
    updateHUD();
    renderOverlay();
    renderBoards();
    if (state.core.phase === 'aiTurn') {
      scheduleAi();
    } else {
      clearAiTimer();
    }
  }

  function runAi() {
    state.aiTimer = null;
    if (state.core.phase !== 'aiTurn') {
      return;
    }
    const result = Core.aiFire(state.core);
    processResult(result);
  }

  function previewCells(index) {
    if (state.core.phase !== 'placing' || state.core.selectedShip >= state.core.playerShips.length) {
      return [];
    }
    const ship = state.core.playerShips[state.core.selectedShip];
    const row = Math.floor(index / Core.SIZE);
    const col = index % Core.SIZE;
    if (!Core.canPlace(state.core, state.core.selectedShip, row, col, state.core.orientation)) {
      return [];
    }
    return Core.cellsFor(row, col, ship.size, state.core.orientation);
  }

  function clearPreview() {
    playerBoard.querySelectorAll('.is-preview').forEach((cell) => {
      cell.classList.remove('is-preview');
    });
  }

  function buildGrid(container, side) {
    container.innerHTML = '';
    const isPlayer = side === 'player';
    for (let index = 0; index < Core.CELLS; index += 1) {
      const row = Math.floor(index / Core.SIZE);
      const col = index % Core.SIZE;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'battleship-cell';
      button.dataset.index = String(index);
      const shipIndex = isPlayer ? state.core.playerGrid[index] : state.core.aiGrid[index];
      const ship = shipIndex >= 0
        ? (isPlayer ? state.core.playerShips[shipIndex] : state.core.aiShips[shipIndex])
        : null;
      const shot = isPlayer ? state.core.playerShots[index] : state.core.aiShots[index];

      if (isPlayer && ship) {
        button.classList.add('is-ship');
        if (ship.sunk) {
          button.classList.add('is-sunk');
        }
      }
      if (shot === 1) {
        button.classList.add('is-miss');
        button.textContent = '•';
      } else if (shot === 2) {
        button.classList.add('is-hit');
        button.textContent = '✕';
      }
      if (!isPlayer && ship && ship.sunk) {
        button.classList.add('is-sunk');
      }
      if (isPlayer && state.core.phase === 'placing' && !ship) {
        button.classList.add('is-placeable');
      }
      if (!isPlayer && state.core.phase === 'placing') {
        button.classList.add('is-locked');
      }
      button.setAttribute(
        'aria-label',
        `${Core.coordinate(index)}${shot === 2 ? ' hit' : (shot === 1 ? ' miss' : '')}`
      );

      if (isPlayer) {
        button.disabled = state.core.phase !== 'placing' || Boolean(ship);
        button.addEventListener('click', () => {
          const result = Core.placeShip(state.core, row, col, state.core.orientation);
          if (result.ok) {
            processResult(result);
          }
        });
        button.addEventListener('pointerenter', () => {
          clearPreview();
          previewCells(index).forEach((cell) => {
            const target = playerBoard.querySelector(`[data-index="${cell}"]`);
            if (target) {
              target.classList.add('is-preview');
            }
          });
        });
        button.addEventListener('pointerleave', clearPreview);
      } else {
        button.disabled = state.core.phase !== 'playerTurn' || shot !== 0;
        button.addEventListener('click', () => {
          if (state.core.phase !== 'playerTurn' || state.core.aiShots[index] !== 0) {
            return;
          }
          const result = Core.fire(state.core, row, col);
          if (result.ok) {
            processResult(result);
          }
        });
      }
      container.appendChild(button);
    }
  }

  function renderBoards() {
    buildGrid(playerBoard, 'player');
    buildGrid(enemyBoard, 'enemy');
  }

  function newGame() {
    clearAiTimer();
    if (state.noticeTimer !== null) {
      window.clearTimeout(state.noticeTimer);
      state.noticeTimer = null;
    }
    state.core = Core.create();
    state.overlayShown = false;
    state.notice = null;
    updateHUD();
    renderOverlay();
    renderBoards();
  }

  rotateButton.addEventListener('click', () => {
    Core.rotate(state.core);
    updateHUD();
  });

  randomButton.addEventListener('click', () => {
    Core.randomizeFleet(state.core);
    updateHUD();
    renderBoards();
  });

  resetButton.addEventListener('click', () => {
    Core.resetPlacement(state.core);
    updateHUD();
    renderBoards();
  });

  startButton.addEventListener('click', () => {
    if (Core.startBattle(state.core)) {
      updateHUD();
      renderBoards();
    }
  });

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
    renderOverlay();
    renderBoards();
  });

  updateHUD();
  renderOverlay();
  renderBoards();
})();
