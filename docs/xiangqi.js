(function () {
  const Rules = window.XiangqiRules;
  if (!Rules) {
    return;
  }

  const boardEl = document.getElementById('xiangqi-board');
  if (!boardEl) {
    return;
  }

  const overlay = document.getElementById('xiangqi-overlay');
  const overlayText = document.getElementById('xiangqi-overlay-text');
  const turnDot = document.getElementById('xiangqi-turn-dot');
  const turnText = document.getElementById('xiangqi-turn-text');
  const statusText = document.getElementById('xiangqi-status');
  const newGameButton = document.getElementById('xiangqi-new');
  const historyEl = document.getElementById('xiangqi-history');
  const undoButton = document.getElementById('xiangqi-undo');

  const AI_DELAY = 220;
  const AI_COLOR = Rules.BLACK;

  const GLYPHS = {
    red: {
      K: '帥',
      A: '仕',
      E: '相',
      H: '傌',
      R: '俥',
      C: '炮',
      P: '兵'
    },
    black: {
      K: '將',
      A: '士',
      E: '象',
      H: '馬',
      R: '車',
      C: '砲',
      P: '卒'
    }
  };

  const state = {
    board: Rules.initialBoard(),
    turn: Rules.RED,
    selected: null,
    legalMoves: [],
    phase: 'playing',
    winner: null,
    reason: null,
    checkColor: null,
    lastMove: null,
    focus: { row: 9, column: 4 },
    buttons: [],
    history: [],
    aiColor: AI_COLOR,
    aiThinking: false,
    aiTimer: null,
    aiRequest: 0
  };

  const FILES = 'abcdefghi';
  const PIECE_LETTERS = {
    K: 'K',
    A: 'A',
    E: 'E',
    H: 'H',
    R: 'R',
    C: 'C',
    P: 'P'
  };

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function otherColor(color) {
    return color === Rules.RED ? Rules.BLACK : Rules.RED;
  }

  function colorLabel(color) {
    return t(color === Rules.RED ? 'xiangqi.red' : 'xiangqi.black');
  }

  function pieceName(piece) {
    return t(`xiangqi.name.${piece.color}.${piece.type}`);
  }

  function squareName(row, column) {
    return `${FILES[column]}${row + 1}`;
  }

  function moveNotation(move, piece, captured, inCheck, hasMoves) {
    const suffix = !hasMoves ? '#' : (inCheck ? '+' : '');
    const separator = captured ? 'x' : '-';
    return `${PIECE_LETTERS[piece.type]}${squareName(move.from.row, move.from.column)}${separator}${squareName(move.to.row, move.to.column)}${suffix}`;
  }

  function buttonAt(row, column) {
    return state.buttons[row * Rules.COLS + column];
  }

  function setTabStops() {
    state.buttons.forEach((button, index) => {
      const row = Math.floor(index / Rules.COLS);
      const column = index % Rules.COLS;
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

    for (let row = 0; row < Rules.ROWS; row += 1) {
      for (let column = 0; column < Rules.COLS; column += 1) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'xiangqi-point';
        button.dataset.row = String(row);
        button.dataset.column = String(column);
        button.style.left = `${((column * 10 + 5) / 90) * 100}%`;
        button.style.top = `${((row * 10 + 5) / 100) * 100}%`;
        button.addEventListener('click', () => handlePoint(row, column));
        state.buttons.push(button);
        fragment.appendChild(button);
      }
    }

    boardEl.appendChild(fragment);
    setTabStops();
  }

  function resultText() {
    if (state.phase !== 'won') {
      return '';
    }
    const winner = colorLabel(state.winner);
    const loser = colorLabel(otherColor(state.winner));
    const key = state.reason === 'checkmate' ? 'xiangqi.checkmateWin' : 'xiangqi.stalemateWin';
    return format(t(key), { winner, loser });
  }

  function renderStatus() {
    turnDot.className = 'xiangqi-turn-dot';
    turnDot.classList.add(state.phase === 'won' ? state.winner : state.turn);

    if (state.phase === 'won') {
      turnText.textContent = t('xiangqi.gameOver');
      statusText.textContent = resultText();
      return;
    }

    turnText.textContent = state.turn === Rules.RED
      ? t('xiangqi.redToMove')
      : t('xiangqi.blackToMove');

    if (state.turn === state.aiColor) {
      statusText.textContent = state.checkColor === state.turn
        ? format(t('xiangqi.thinkingCheck'), { color: colorLabel(state.turn) })
        : format(t('xiangqi.thinking'), { color: colorLabel(state.turn) });
      return;
    }

    if (state.selected) {
      const piece = state.board[state.selected.row][state.selected.column];
      const name = piece ? pieceName(piece) : '';
      statusText.textContent = state.legalMoves.length === 0
        ? `${name} — ${t('xiangqi.noMoves')}`
        : `${name} — ${t('xiangqi.chooseDestination')}`;
      return;
    }

    if (state.checkColor === state.turn) {
      statusText.textContent = format(t('xiangqi.check'), { color: colorLabel(state.turn) });
      return;
    }

    statusText.textContent = t('xiangqi.selectPiece');
  }

  function renderBoard() {
    const lastFrom = state.lastMove ? state.lastMove.from : null;
    const lastTo = state.lastMove ? state.lastMove.to : null;
    const targetKeys = new Set(state.legalMoves.map((move) => `${move.to.row},${move.to.column}`));

    state.buttons.forEach((button, index) => {
      const row = Math.floor(index / Rules.COLS);
      const column = index % Rules.COLS;
      const piece = state.board[row][column];
      const target = targetKeys.has(`${row},${column}`);
      const selected = state.selected
        && state.selected.row === row
        && state.selected.column === column;
      const isLast = Boolean(
        (lastFrom && lastFrom.row === row && lastFrom.column === column)
        || (lastTo && lastTo.row === row && lastTo.column === column)
      );
      const isCheck = Boolean(
        piece
        && piece.type === 'K'
        && state.checkColor === piece.color
      );

      button.className = 'xiangqi-point';
      if (piece) {
        button.classList.add('has-piece');
        button.classList.add(piece.color);
        button.textContent = GLYPHS[piece.color][piece.type];
      } else {
        button.textContent = '';
      }
      button.classList.toggle('is-selected', selected);
      button.classList.toggle('is-target', target);
      button.classList.toggle('is-capture', target && Boolean(piece));
      button.classList.toggle('is-last', isLast);
      button.classList.toggle('is-check', isCheck);
      const boardDisabled = state.phase === 'won' || state.turn === state.aiColor;
      button.setAttribute('aria-disabled', boardDisabled ? 'true' : 'false');

      const square = format(t('xiangqi.square'), {
        column: column + 1,
        row: row + 1
      });
      let label = square;
      if (piece) {
        label = format(t('xiangqi.pieceAt'), {
          piece: pieceName(piece),
          square
        });
      }
      if (target) {
        label = `${label}, ${t('xiangqi.legalMove')}`;
      }
      if (isCheck) {
        label = `${label}, ${t('xiangqi.inCheck')}`;
      }
      button.setAttribute('aria-label', label);
    });

    setTabStops();
  }

  function renderOverlay() {
    if (state.phase !== 'won') {
      overlay.classList.add('is-hidden');
      return;
    }

    overlayText.textContent = resultText();
    overlay.classList.remove('is-hidden');
  }

  function renderHistory() {
    historyEl.textContent = '';
    undoButton.disabled = state.history.length === 0;

    if (state.history.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'move-empty';
      empty.textContent = t('common.noMoves');
      historyEl.appendChild(empty);
      return;
    }

    for (let index = 0; index < state.history.length; index += 2) {
      const row = document.createElement('li');
      row.className = 'move-row';

      const number = document.createElement('span');
      number.className = 'move-index';
      number.textContent = `${index / 2 + 1}.`;

      const first = document.createElement('span');
      first.className = 'move-first';
      first.textContent = state.history[index].notation;

      const second = document.createElement('span');
      second.className = 'move-second';
      second.textContent = state.history[index + 1]
        ? state.history[index + 1].notation
        : '';

      row.append(number, first, second);
      historyEl.appendChild(row);
    }

    historyEl.scrollTop = historyEl.scrollHeight;
  }

  function render() {
    renderBoard();
    renderStatus();
    renderOverlay();
    renderHistory();
  }

  function clearSelection() {
    state.selected = null;
    state.legalMoves = [];
  }

  function selectPiece(row, column) {
    const piece = state.board[row][column];
    if (!piece || piece.color !== state.turn) {
      clearSelection();
      render();
      return;
    }

    state.selected = { row, column };
    state.legalMoves = Rules.legalMovesForPiece(state.board, row, column);
    render();
  }

  function cancelAI() {
    state.aiRequest += 1;
    state.aiThinking = false;
    if (state.aiTimer !== null) {
      window.clearTimeout(state.aiTimer);
      state.aiTimer = null;
    }
  }

  function armAI() {
    if (!window.XiangqiAI) {
      state.aiThinking = false;
      render();
      return;
    }

    const request = state.aiRequest;
    state.aiTimer = window.setTimeout(() => {
      state.aiTimer = null;
      if (request !== state.aiRequest
        || state.phase !== 'playing'
        || state.turn !== state.aiColor) {
        return;
      }

      const result = window.XiangqiAI.chooseMove(
        Rules.cloneBoard(state.board),
        state.aiColor
      );
      if (request !== state.aiRequest
        || state.phase !== 'playing'
        || state.turn !== state.aiColor) {
        return;
      }

      state.aiThinking = false;
      if (result && result.move) {
        makeMove(result.move);
      } else {
        render();
      }
    }, AI_DELAY);
  }

  function makeMove(move) {
    const mover = state.turn;
    const piece = state.board[move.from.row][move.from.column];
    const captured = state.board[move.to.row][move.to.column];
    const before = {
      board: Rules.cloneBoard(state.board),
      turn: state.turn,
      checkColor: state.checkColor,
      lastMove: state.lastMove
    };

    state.board = Rules.applyMove(state.board, move);
    state.lastMove = move;
    clearSelection();

    const opponent = otherColor(mover);
    const inCheck = Rules.isInCheck(state.board, opponent);
    const hasMoves = Rules.hasLegalMoves(state.board, opponent);

    state.turn = opponent;
    state.checkColor = inCheck ? opponent : null;
    state.history.push({
      before,
      notation: moveNotation(move, piece, captured, inCheck, hasMoves),
      move
    });

    if (!hasMoves) {
      state.phase = 'won';
      state.winner = mover;
      state.reason = inCheck ? 'checkmate' : 'stalemate';
      state.aiThinking = false;
      render();
      newGameButton.focus({ preventScroll: true });
      return;
    }

    state.aiThinking = state.turn === state.aiColor;
    render();
    if (state.aiThinking) {
      armAI();
    }
  }

  function restoreEntry(entry) {
    state.board = Rules.cloneBoard(entry.before.board);
    state.turn = entry.before.turn;
    state.checkColor = entry.before.checkColor;
    state.lastMove = entry.before.lastMove;
    state.phase = 'playing';
    state.winner = null;
    state.reason = null;
  }

  function undo() {
    if (state.history.length === 0) {
      return;
    }

    cancelAI();
    let entry = state.history.pop();
    restoreEntry(entry);
    if (state.turn === state.aiColor && state.history.length > 0) {
      entry = state.history.pop();
      restoreEntry(entry);
    }

    clearSelection();
    render();
    focusPoint(entry.move.from.row, entry.move.from.column);
  }

  function handlePoint(row, column) {
    state.focus = { row, column };
    if (state.phase === 'won' || state.turn === state.aiColor) {
      return;
    }

    const target = state.legalMoves.find((move) => (
      move.to.row === row && move.to.column === column
    ));
    if (target) {
      makeMove(target);
      return;
    }

    const piece = state.board[row][column];
    if (piece && piece.color === state.turn) {
      if (state.selected
        && state.selected.row === row
        && state.selected.column === column) {
        clearSelection();
        render();
        return;
      }
      selectPiece(row, column);
      return;
    }

    clearSelection();
    render();
  }

  function newGame() {
    cancelAI();
    state.board = Rules.initialBoard();
    state.turn = Rules.RED;
    state.selected = null;
    state.legalMoves = [];
    state.phase = 'playing';
    state.winner = null;
    state.reason = null;
    state.checkColor = null;
    state.lastMove = null;
    state.focus = { row: 9, column: 4 };
    state.history = [];
    render();
    focusPoint(9, 4);
  }

  boardEl.addEventListener('focusin', (event) => {
    const button = event.target.closest('.xiangqi-point');
    if (!button) {
      return;
    }
    state.focus = {
      row: Number(button.dataset.row),
      column: Number(button.dataset.column)
    };
    setTabStops();
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (!target || !target.classList || !target.classList.contains('xiangqi-point')) {
      return;
    }

    const row = Number(target.dataset.row);
    const column = Number(target.dataset.column);
    let nextRow = row;
    let nextColumn = column;

    if (event.key === 'ArrowUp') {
      nextRow = Math.max(0, row - 1);
    } else if (event.key === 'ArrowDown') {
      nextRow = Math.min(Rules.ROWS - 1, row + 1);
    } else if (event.key === 'ArrowLeft') {
      nextColumn = Math.max(0, column - 1);
    } else if (event.key === 'ArrowRight') {
      nextColumn = Math.min(Rules.COLS - 1, column + 1);
    } else if (event.key === 'Escape') {
      clearSelection();
      render();
      return;
    } else {
      return;
    }

    event.preventDefault();
    focusPoint(nextRow, nextColumn);
  });

  newGameButton.addEventListener('click', newGame);
  undoButton.addEventListener('click', undo);

  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (event.key.toLowerCase() === 'u') {
      event.preventDefault();
      if (!event.repeat) {
        undo();
      }
    }
  });

  document.addEventListener('languagechange', () => {
    render();
  });

  buildBoard();
  render();
})();
