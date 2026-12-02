(function () {
  // Checkers v0.1: 8x8 board, forced captures, multi-jumps, kings, and a one-ply safety AI. No DOM.
  const SIZE = 8;
  const CELLS = SIZE * SIZE;
  const EMPTY = 0;
  const PLAYER = 1;
  const AI = 2;
  const PLAYER_MAN = 1;
  const PLAYER_KING = 2;
  const AI_MAN = 3;
  const AI_KING = 4;
  const ALL_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rowOf(index) {
    return Math.floor(index / SIZE);
  }

  function colOf(index) {
    return index % SIZE;
  }

  function inBounds(row, col) {
    return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
  }

  function colorOf(code) {
    if (code === PLAYER_MAN || code === PLAYER_KING) {
      return PLAYER;
    }
    if (code === AI_MAN || code === AI_KING) {
      return AI;
    }
    return EMPTY;
  }

  function isKing(code) {
    return code === PLAYER_KING || code === AI_KING;
  }

  function makeMan(player) {
    return player === PLAYER ? PLAYER_MAN : AI_MAN;
  }

  function makeKing(player) {
    return player === PLAYER ? PLAYER_KING : AI_KING;
  }

  function directionsFor(code) {
    if (isKing(code)) {
      return ALL_DIRS;
    }
    if (colorOf(code) === PLAYER) {
      return [[-1, -1], [-1, 1]];
    }
    return [[1, -1], [1, 1]];
  }

  function captureMovesFor(board, from, player) {
    const code = board[from];
    if (colorOf(code) !== player) {
      return [];
    }
    const row = rowOf(from);
    const col = colOf(from);
    const moves = [];
    directionsFor(code).forEach(([dr, dc]) => {
      const midRow = row + dr;
      const midCol = col + dc;
      const landRow = row + dr * 2;
      const landCol = col + dc * 2;
      if (!inBounds(landRow, landCol)) {
        return;
      }
      const mid = midRow * SIZE + midCol;
      const land = landRow * SIZE + landCol;
      if (board[mid] !== EMPTY && colorOf(board[mid]) !== player && board[land] === EMPTY) {
        moves.push({ from, to: land, captured: mid, capture: true });
      }
    });
    return moves;
  }

  function simpleMovesFor(board, from, player) {
    const code = board[from];
    if (colorOf(code) !== player) {
      return [];
    }
    const row = rowOf(from);
    const col = colOf(from);
    const moves = [];
    directionsFor(code).forEach(([dr, dc]) => {
      const landRow = row + dr;
      const landCol = col + dc;
      if (!inBounds(landRow, landCol)) {
        return;
      }
      const land = landRow * SIZE + landCol;
      if (board[land] === EMPTY) {
        moves.push({ from, to: land, captured: null, capture: false });
      }
    });
    return moves;
  }

  function allMovesFor(board, player) {
    const captures = [];
    const quiet = [];
    for (let index = 0; index < CELLS; index += 1) {
      if (colorOf(board[index]) === player) {
        captureMovesFor(board, index, player).forEach((move) => captures.push(move));
        simpleMovesFor(board, index, player).forEach((move) => quiet.push(move));
      }
    }
    return captures.length > 0 ? captures : quiet;
  }

  function applyMoveToBoard(board, move, player, events) {
    const code = board[move.from];
    board[move.from] = EMPTY;
    board[move.to] = code;
    if (move.captured !== null) {
      board[move.captured] = EMPTY;
    }
    let promoted = false;
    if (!isKing(code)) {
      const targetRow = player === PLAYER ? 0 : SIZE - 1;
      if (rowOf(move.to) === targetRow) {
        board[move.to] = makeKing(player);
        promoted = true;
        if (events) {
          events.push({ type: 'promote', index: move.to });
        }
      }
    }
    return promoted;
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const board = new Array(CELLS).fill(EMPTY);
    for (let row = 0; row < SIZE; row += 1) {
      for (let col = 0; col < SIZE; col += 1) {
        if ((row + col) % 2 !== 1) {
          continue;
        }
        const index = row * SIZE + col;
        if (row < 3) {
          board[index] = AI_MAN;
        } else if (row > 4) {
          board[index] = PLAYER_MAN;
        }
      }
    }
    return {
      seed: actualSeed,
      board,
      turn: PLAYER,
      phase: 'playing',
      mustContinue: null,
      lastMove: null,
      score: 0,
      winner: '',
      ply: 0,
      noCapture: 0,
      rng: makeRng(actualSeed)
    };
  }

  function counts(state) {
    let player = 0;
    let ai = 0;
    state.board.forEach((code) => {
      if (colorOf(code) === PLAYER) {
        player += 1;
      } else if (colorOf(code) === AI) {
        ai += 1;
      }
    });
    return {
      player,
      ai,
      capturedAi: 12 - ai
    };
  }

  function finishIfStuck(state, events) {
    if (state.phase !== 'playing') {
      return;
    }
    if (state.noCapture >= 60) {
      state.phase = 'over';
      state.winner = 'draw';
      state.score = counts(state).capturedAi;
      events.push({ type: 'gameOver', winner: state.winner, score: state.score });
      return;
    }
    const playerMoves = allMovesFor(state.board, PLAYER).length;
    const aiMoves = allMovesFor(state.board, AI).length;
    if (playerMoves === 0 && aiMoves === 0) {
      state.phase = 'over';
      state.winner = 'draw';
    } else if (state.turn === PLAYER && playerMoves === 0) {
      state.phase = 'over';
      state.winner = 'ai';
    } else if (state.turn === AI && aiMoves === 0) {
      state.phase = 'over';
      state.winner = 'player';
    }
    if (state.phase === 'over') {
      state.score = counts(state).capturedAi;
      events.push({
        type: 'gameOver',
        winner: state.winner,
        score: state.score
      });
    }
  }

  function legalMoves(state) {
    if (state.phase !== 'playing') {
      return [];
    }
    const moves = allMovesFor(state.board, state.turn);
    if (state.mustContinue !== null) {
      return moves.filter((move) => move.from === state.mustContinue);
    }
    return moves;
  }

  function movesFor(state, index) {
    return legalMoves(state).filter((move) => move.from === index);
  }

  function play(state, from, to) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.turn !== PLAYER) {
      return { ok: false, error: 'notYourTurn', events: [] };
    }
    if (state.mustContinue !== null && from !== state.mustContinue) {
      return { ok: false, error: 'continueJump', events: [] };
    }
    const move = allMovesFor(state.board, PLAYER)
      .find((item) => item.from === from && item.to === to);
    if (!move) {
      return { ok: false, error: 'illegal', events: [] };
    }
    const events = [{
      type: 'playerMove',
      from,
      to,
      capture: move.capture
    }];
    const promoted = applyMoveToBoard(state.board, move, PLAYER, events);
    state.lastMove = { from, to, player: PLAYER, capture: move.capture, promoted };
    state.score = counts(state).capturedAi;
    state.ply += 1;
    state.noCapture = move.capture ? 0 : state.noCapture + 1;

    if (move.capture && captureMovesFor(state.board, to, PLAYER).length > 0) {
      state.mustContinue = to;
      state.turn = PLAYER;
      events.push({ type: 'mustContinue', index: to });
      return { ok: true, events, extra: true };
    }

    state.mustContinue = null;
    state.turn = AI;
    events.push({ type: 'turn', turn: AI });
    finishIfStuck(state, events);
    return { ok: true, events, phase: state.phase };
  }

  function chooseAiMove(state, moves) {
    const captures = moves.filter((move) => move.capture);
    if (captures.length > 0) {
      let best = captures[0];
      let bestValue = -Infinity;
      captures.forEach((move) => {
        const target = state.board[move.captured];
        let value = isKing(target) ? 180 : 100;
        if (rowOf(move.to) === SIZE - 1) {
          value += 80;
        }
        value += rowOf(move.to) * 2;
        if (value > bestValue) {
          bestValue = value;
          best = move;
        }
      });
      return best;
    }

    let best = moves[0];
    let bestScore = -Infinity;
    moves.forEach((move) => {
      const next = state.board.slice();
      applyMoveToBoard(next, move, AI, null);
      const danger = allMovesFor(next, PLAYER).filter((item) => item.capture).length;
      const row = rowOf(move.to);
      const center = 3.5 - Math.abs(colOf(move.to) - 3.5);
      let score = row * 4 + center - danger * 500;
      if (row === SIZE - 1) {
        score += 60;
      }
      score += state.rng() * 0.5;
      if (score > bestScore) {
        bestScore = score;
        best = move;
      }
    });
    return best;
  }

  function aiStep(state) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.turn !== AI) {
      return { ok: false, error: 'notAiTurn', events: [] };
    }
    const moves = allMovesFor(state.board, AI);
    if (moves.length === 0) {
      state.turn = AI;
      const events = [];
      finishIfStuck(state, events);
      return { ok: false, error: 'noMoves', events };
    }
    const move = chooseAiMove(state, moves);
    const events = [{
      type: 'aiMove',
      from: move.from,
      to: move.to,
      capture: move.capture
    }];
    const promoted = applyMoveToBoard(state.board, move, AI, events);
    state.lastMove = { from: move.from, to: move.to, player: AI, capture: move.capture, promoted };
    state.score = counts(state).capturedAi;
    state.ply += 1;
    state.noCapture = move.capture ? 0 : state.noCapture + 1;

    if (move.capture && captureMovesFor(state.board, move.to, AI).length > 0) {
      state.mustContinue = move.to;
      state.turn = AI;
      events.push({ type: 'mustContinue', index: move.to });
      return { ok: true, events, extra: true };
    }

    state.mustContinue = null;
    state.turn = PLAYER;
    events.push({ type: 'turn', turn: PLAYER });
    finishIfStuck(state, events);
    return { ok: true, events, phase: state.phase };
  }

  window.CheckersCore = {
    SIZE,
    CELLS,
    EMPTY,
    PLAYER,
    AI,
    PLAYER_MAN,
    PLAYER_KING,
    AI_MAN,
    AI_KING,
    create,
    counts,
    legalMoves,
    movesFor,
    play,
    aiStep,
    chooseAiMove,
    allMovesFor,
    colorOf,
    isKing,
    rowOf,
    colOf
  };
})();
