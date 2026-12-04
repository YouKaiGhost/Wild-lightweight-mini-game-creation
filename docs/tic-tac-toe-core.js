(function () {
  // Tic-tac-toe v0.1: a 3x3 board against a memoized perfect minimax AI. No DOM.
  const SIDE = 3;
  const CELLS = SIDE * SIDE;
  const LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];
  const MOVE_ORDER = [4, 0, 2, 6, 8, 1, 3, 5, 7];

  function create(seed) {
    return {
      seed: Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0),
      board: new Array(CELLS).fill(''),
      turn: 'X',
      phase: 'playing',
      winner: '',
      line: [],
      moves: 0,
      lastMove: -1,
      human: 'X',
      ai: 'O'
    };
  }

  function outcome(board) {
    for (let index = 0; index < LINES.length; index += 1) {
      const line = LINES[index];
      const mark = board[line[0]];
      if (mark && mark === board[line[1]] && mark === board[line[2]]) {
        return { winner: mark, line: line.slice() };
      }
    }
    if (board.every((cell) => cell !== '')) {
      return { winner: 'draw', line: [] };
    }
    return null;
  }

  function minimax(board, turn, memo) {
    const result = outcome(board);
    if (result) {
      if (result.winner === 'O') {
        return 1;
      }
      if (result.winner === 'X') {
        return -1;
      }
      return 0;
    }
    const key = `${board.join(',')}|${turn}`;
    if (memo.has(key)) {
      return memo.get(key);
    }
    const maximizing = turn === 'O';
    let best = maximizing ? -Infinity : Infinity;
    for (let index = 0; index < CELLS; index += 1) {
      if (board[index] !== '') {
        continue;
      }
      board[index] = turn;
      const score = minimax(board, turn === 'O' ? 'X' : 'O', memo);
      board[index] = '';
      best = maximizing ? Math.max(best, score) : Math.min(best, score);
    }
    memo.set(key, best);
    return best;
  }

  function chooseAiMove(state) {
    const options = [];
    let best = -Infinity;
    const memo = new Map();
    MOVE_ORDER.forEach((index) => {
      if (state.board[index] !== '') {
        return;
      }
      state.board[index] = 'O';
      const score = minimax(state.board, 'X', memo);
      state.board[index] = '';
      if (score > best) {
        best = score;
        options.length = 0;
        options.push(index);
      } else if (score === best) {
        options.push(index);
      }
    });
    return options.length > 0 ? options[0] : -1;
  }

  function finish(state, result, events) {
    state.phase = 'over';
    state.winner = result.winner;
    state.line = result.line.slice();
    events.push({
      type: 'roundOver',
      winner: result.winner,
      line: state.line.slice(),
      moves: state.moves
    });
  }

  function applyMove(state, index, mark, events) {
    state.board[index] = mark;
    state.moves += 1;
    state.lastMove = index;
    events.push({ type: 'move', index, mark });
    const result = outcome(state.board);
    if (result) {
      finish(state, result, events);
      return;
    }
    state.turn = mark === 'X' ? 'O' : 'X';
    events.push({ type: 'turn', turn: state.turn });
  }

  function play(state, index) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.turn !== 'X') {
      return { ok: false, error: 'notYourTurn', events: [] };
    }
    if (!Number.isInteger(index) || index < 0 || index >= CELLS) {
      return { ok: false, error: 'cell', events: [] };
    }
    if (state.board[index] !== '') {
      return { ok: false, error: 'occupied', events: [] };
    }
    const events = [];
    applyMove(state, index, 'X', events);
    return { ok: true, events, phase: state.phase };
  }

  function aiMove(state) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.turn !== 'O') {
      return { ok: false, error: 'notAiTurn', events: [] };
    }
    const index = chooseAiMove(state);
    if (index < 0) {
      return { ok: false, error: 'noMove', events: [] };
    }
    const events = [];
    applyMove(state, index, 'O', events);
    return { ok: true, events, index, phase: state.phase };
  }

  function resetRound(state) {
    state.board = new Array(CELLS).fill('');
    state.turn = 'X';
    state.phase = 'playing';
    state.winner = '';
    state.line = [];
    state.moves = 0;
    state.lastMove = -1;
    return { ok: true, events: [{ type: 'reset' }] };
  }

  function counts(state) {
    return {
      moves: state.moves,
      empty: state.board.filter((cell) => cell === '').length,
      turn: state.turn,
      winner: state.winner,
      over: state.phase === 'over'
    };
  }

  window.TicTacToeCore = {
    SIDE,
    CELLS,
    LINES,
    create,
    play,
    aiMove,
    chooseAiMove,
    outcome,
    resetRound,
    counts
  };
})();
