(function () {
  const Core = window.TicTacToeCore;
  if (!Core) {
    return;
  }

  const boardEl = document.getElementById('tic-tac-toe-board');
  if (!boardEl) {
    return;
  }

  const overlay = document.getElementById('tic-tac-toe-overlay');
  const overlayTitle = document.getElementById('tic-tac-toe-overlay-title');
  const overlayText = document.getElementById('tic-tac-toe-overlay-text');
  const overlayNext = document.getElementById('tic-tac-toe-overlay-next');
  const statusDot = document.getElementById('tic-tac-toe-status-dot');
  const statusText = document.getElementById('tic-tac-toe-status-text');
  const winsEl = document.getElementById('tic-tac-toe-wins');
  const drawsEl = document.getElementById('tic-tac-toe-draws');
  const lossesEl = document.getElementById('tic-tac-toe-losses');
  const newButton = document.getElementById('tic-tac-toe-new');
  const resetRecordButton = document.getElementById('tic-tac-toe-reset-record');

  const STORAGE_KEY = 'wlmg-tictactoe-record';
  const state = {
    core: Core.create(),
    record: loadRecord(),
    overlayShown: false,
    aiTimer: null,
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

  function loadRecord() {
    const blank = { wins: 0, draws: 0, losses: 0 };
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!parsed || typeof parsed !== 'object') {
        return blank;
      }
      ['wins', 'draws', 'losses'].forEach((key) => {
        const value = Number(parsed[key]);
        blank[key] = Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
      });
      return blank;
    } catch (error) {
      return blank;
    }
  }

  function saveRecord() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.record));
    } catch (error) {
      // The game still runs if storage is unavailable.
    }
  }

  function recordResult(winner) {
    if (winner === 'X') {
      state.record.wins += 1;
    } else if (winner === 'O') {
      state.record.losses += 1;
    } else {
      state.record.draws += 1;
    }
    saveRecord();
  }

  function statusMessage() {
    const core = state.core;
    if (core.phase === 'over') {
      if (core.winner === 'X') {
        return t('ticTacToe.wonStatus');
      }
      if (core.winner === 'O') {
        return t('ticTacToe.lostStatus');
      }
      return t('ticTacToe.drawStatus');
    }
    if (core.turn === 'O') {
      return t('ticTacToe.aiTurn');
    }
    return t('ticTacToe.yourTurn');
  }

  function updateHUD() {
    winsEl.textContent = String(state.record.wins);
    drawsEl.textContent = String(state.record.draws);
    lossesEl.textContent = String(state.record.losses);
    statusText.textContent = statusMessage();
    let dotClass = 'playing';
    if (state.core.phase === 'over') {
      dotClass = state.core.winner === 'X'
        ? 'won'
        : (state.core.winner === 'O' ? 'lost' : 'draw');
    } else if (state.core.turn === 'O') {
      dotClass = 'thinking';
    }
    statusDot.className = `tic-tac-toe-status-dot ${dotClass}`;
  }

  function renderBoard() {
    state.buttons.forEach((button, index) => {
      const mark = state.core.board[index];
      const row = Math.floor(index / Core.SIDE);
      const col = index % Core.SIDE;
      button.textContent = mark;
      button.className = 'tic-tac-toe-cell';
      button.classList.toggle('is-x', mark === 'X');
      button.classList.toggle('is-o', mark === 'O');
      button.classList.toggle('is-win', state.core.line.includes(index));
      button.classList.toggle('is-last', state.core.lastMove === index);
      const label = mark
        ? format(t('ticTacToe.cellMark'), { row: row + 1, col: col + 1, mark })
        : format(t('ticTacToe.cellEmpty'), { row: row + 1, col: col + 1 });
      button.setAttribute('aria-label', label);
      const locked = state.core.phase === 'over' || mark !== '' || state.core.turn === 'O';
      button.setAttribute('aria-disabled', locked ? 'true' : 'false');
    });
  }

  function renderOverlay() {
    if (state.core.phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    if (state.core.winner === 'X') {
      overlayTitle.textContent = t('ticTacToe.wonTitle');
    } else if (state.core.winner === 'O') {
      overlayTitle.textContent = t('ticTacToe.lostTitle');
    } else {
      overlayTitle.textContent = t('ticTacToe.drawTitle');
    }
    overlayText.textContent = format(t('ticTacToe.roundOverText'), {
      wins: state.record.wins,
      draws: state.record.draws,
      losses: state.record.losses
    });
    overlayNext.textContent = t('ticTacToe.nextRound');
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
    if (state.core.phase === 'playing' && state.core.turn === 'O') {
      state.aiTimer = window.setTimeout(runAi, 480);
    }
  }

  function handleEvents(events) {
    events.forEach((event) => {
      if (event.type === 'roundOver') {
        recordResult(event.winner);
      }
    });
  }

  function processResult(result) {
    if (result && result.events) {
      handleEvents(result.events);
    }
    updateHUD();
    renderBoard();
    renderOverlay();
    scheduleAi();
  }

  function runAi() {
    state.aiTimer = null;
    if (state.core.phase !== 'playing' || state.core.turn !== 'O') {
      return;
    }
    processResult(Core.aiMove(state.core));
  }

  function playCell(index) {
    if (state.core.phase !== 'playing' || state.core.turn !== 'X') {
      return;
    }
    const result = Core.play(state.core, index);
    if (result.ok) {
      processResult(result);
    }
  }

  function buildBoard() {
    boardEl.innerHTML = '';
    state.buttons = [];
    for (let index = 0; index < Core.CELLS; index += 1) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tic-tac-toe-cell';
      button.addEventListener('click', () => playCell(index));
      boardEl.appendChild(button);
      state.buttons.push(button);
    }
  }

  function newRound() {
    clearAiTimer();
    Core.resetRound(state.core);
    state.overlayShown = false;
    updateHUD();
    renderBoard();
    renderOverlay();
  }

  function overlayAction() {
    newRound();
    if (state.buttons[4]) {
      state.buttons[4].focus({ preventScroll: true });
    }
  }

  newButton.addEventListener('click', newRound);
  overlayNext.addEventListener('click', overlayAction);
  resetRecordButton.addEventListener('click', () => {
    state.record = { wins: 0, draws: 0, losses: 0 };
    saveRecord();
    updateHUD();
    renderOverlay();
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
      newRound();
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderBoard();
    renderOverlay();
  });

  buildBoard();
  updateHUD();
  renderBoard();
  renderOverlay();
})();
