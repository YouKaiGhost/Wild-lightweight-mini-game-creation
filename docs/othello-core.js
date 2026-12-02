(function () {
  // Othello v0.1: 8x8 board, legal-move flips, pass handling, and a weighted one-ply AI. No DOM.
  const SIZE = 8;
  const CELLS = SIZE * SIZE;
  const EMPTY = 0;
  const BLACK = 1;
  const WHITE = 2;
  const DIRECTIONS = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1], [0, 1],
    [1, -1], [1, 0], [1, 1]
  ];

  function create() {
    const board = new Array(CELLS).fill(EMPTY);
    board[3 * SIZE + 3] = BLACK; // d5
    board[3 * SIZE + 4] = WHITE; // e5
    board[4 * SIZE + 3] = WHITE; // d4
    board[4 * SIZE + 4] = BLACK; // e4
    return {
      board,
      turn: BLACK,
      phase: 'playing',
      score: 0,
      winner: '',
      lastMove: null,
      passes: 0
    };
  }

  function inside(row, column) {
    return row >= 0 && row < SIZE && column >= 0 && column < SIZE;
  }

  function flipsFor(board, index, player) {
    const row = Math.floor(index / SIZE);
    const column = index % SIZE;
    if (board[index] !== EMPTY) {
      return [];
    }
    const opponent = player === BLACK ? WHITE : BLACK;
    const flips = [];
    DIRECTIONS.forEach(([dr, dc]) => {
      let r = row + dr;
      let c = column + dc;
      const line = [];
      while (inside(r, c) && board[r * SIZE + c] === opponent) {
        line.push(r * SIZE + c);
        r += dr;
        c += dc;
      }
      if (line.length > 0 && inside(r, c) && board[r * SIZE + c] === player) {
        line.forEach((cell) => flips.push(cell));
      }
    });
    return flips;
  }

  function legalMovesFor(board, player) {
    const moves = [];
    for (let index = 0; index < CELLS; index += 1) {
      const flips = flipsFor(board, index, player);
      if (flips.length > 0) {
        moves.push({ index, flips });
      }
    }
    return moves;
  }

  function legalMoves(state, player) {
    return legalMovesFor(state.board, player === WHITE ? WHITE : BLACK);
  }

  function applyMove(state, move, player) {
    state.board[move.index] = player;
    move.flips.forEach((index) => {
      state.board[index] = player;
    });
    state.lastMove = move.index;
  }

  function weightFor(index) {
    const row = Math.floor(index / SIZE);
    const column = index % SIZE;
    const edge = row === 0 || row === SIZE - 1 || column === 0 || column === SIZE - 1;
    const corner = (row === 0 || row === SIZE - 1) && (column === 0 || column === SIZE - 1);
    const xSquare = (row === 1 || row === SIZE - 2) && (column === 1 || column === SIZE - 2);
    const cSquare = (edge && (
      (row === 0 || row === SIZE - 1) && (column === 1 || column === SIZE - 2)
    )) || (edge && (
      (column === 0 || column === SIZE - 1) && (row === 1 || row === SIZE - 2)
    ));
    if (corner) {
      return 120;
    }
    if (xSquare) {
      return -50;
    }
    if (cSquare) {
      return -25;
    }
    if (edge) {
      return 15;
    }
    return 4;
  }

  function chooseAiMove(state, moves) {
    let best = moves[0];
    let bestScore = -Infinity;
    moves.forEach((move) => {
      const next = state.board.slice();
      next[move.index] = WHITE;
      move.flips.forEach((index) => {
        next[index] = WHITE;
      });
      const playerMobility = legalMovesFor(next, BLACK).length;
      const score = weightFor(move.index) + move.flips.length * 4 - playerMobility * 3;
      if (score > bestScore) {
        bestScore = score;
        best = move;
      }
    });
    return best;
  }

  function counts(state) {
    let black = 0;
    let white = 0;
    state.board.forEach((cell) => {
      if (cell === BLACK) {
        black += 1;
      } else if (cell === WHITE) {
        white += 1;
      }
    });
    return { black, white };
  }

  function finish(state, events) {
    const result = counts(state);
    state.phase = 'over';
    state.score = result.black;
    state.winner = result.black > result.white
      ? 'player'
      : (result.black < result.white ? 'ai' : 'draw');
    events.push({
      type: 'gameOver',
      black: result.black,
      white: result.white,
      winner: state.winner
    });
  }

  function advance(state, events) {
    let guard = 0;
    while (state.phase === 'playing' && guard < 24) {
      guard += 1;
      const currentMoves = legalMovesFor(state.board, state.turn);
      if (currentMoves.length === 0) {
        const other = state.turn === BLACK ? WHITE : BLACK;
        if (legalMovesFor(state.board, other).length === 0) {
          finish(state, events);
          return;
        }
        events.push({ type: 'pass', player: state.turn });
        state.passes += 1;
        state.turn = other;
        continue;
      }
      if (state.turn === BLACK) {
        return;
      }
      const move = chooseAiMove(state, currentMoves);
      applyMove(state, move, WHITE);
      events.push({ type: 'aiMove', index: move.index, flips: move.flips.length });
      state.turn = BLACK;
    }
  }

  function play(state, index) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.turn !== BLACK) {
      return { ok: false, error: 'notYourTurn', events: [] };
    }
    if (!Number.isInteger(index) || index < 0 || index >= CELLS) {
      return { ok: false, error: 'badCell', events: [] };
    }
    const move = legalMovesFor(state.board, BLACK).find((item) => item.index === index);
    if (!move) {
      return { ok: false, error: 'illegal', events: [] };
    }
    const events = [];
    applyMove(state, move, BLACK);
    events.push({ type: 'playerMove', index: move.index, flips: move.flips.length });
    state.turn = WHITE;
    advance(state, events);
    return { ok: true, events, over: state.phase === 'over', phase: state.phase };
  }

  function coordinate(index) {
    const column = index % SIZE;
    const row = Math.floor(index / SIZE);
    return `${'abcdefgh'[column]}${SIZE - row}`;
  }

  window.OthelloCore = {
    SIZE,
    CELLS,
    EMPTY,
    BLACK,
    WHITE,
    create,
    legalMoves,
    legalMovesFor,
    chooseAiMove,
    play,
    counts,
    coordinate
  };
})();
