(function () {
  // Nim v0.1: three heaps, normal or misere play, and an optimal minimax AI. No DOM.
  const INITIAL_PILES = [3, 5, 7];
  const MODES = ['normal', 'misere'];

  function create(mode, seed) {
    const actualMode = mode === 'misere' ? 'misere' : 'normal';
    return {
      seed: Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0),
      mode: actualMode,
      piles: INITIAL_PILES.slice(),
      turn: 'player',
      phase: 'playing',
      takenPlayer: 0,
      takenAi: 0,
      score: 0,
      winner: '',
      moves: 0
    };
  }

  function total(piles) {
    return piles.reduce((sum, count) => sum + count, 0);
  }

  function legalMoves(state) {
    const moves = [];
    state.piles.forEach((count, pile) => {
      for (let take = 1; take <= count; take += 1) {
        moves.push({ pile, take });
      }
    });
    return moves;
  }

  function finish(state, winner, events) {
    state.phase = 'over';
    state.winner = winner;
    state.score = state.takenPlayer + (winner === 'player' ? 100 : 0);
    events.push({
      type: 'gameOver',
      winner,
      score: state.score,
      takenPlayer: state.takenPlayer,
      takenAi: state.takenAi
    });
  }

  function apply(state, move, player, events) {
    state.piles[move.pile] -= move.take;
    state.moves += 1;
    if (player === 'player') {
      state.takenPlayer += move.take;
    } else {
      state.takenAi += move.take;
    }
    events.push({
      type: player === 'player' ? 'playerMove' : 'aiMove',
      pile: move.pile,
      take: move.take,
      piles: state.piles.slice()
    });
    if (total(state.piles) === 0) {
      const winner = state.mode === 'normal'
        ? player
        : (player === 'player' ? 'ai' : 'player');
      finish(state, winner, events);
      return true;
    }
    state.turn = player === 'player' ? 'ai' : 'player';
    events.push({ type: 'turn', turn: state.turn });
    return false;
  }

  function play(state, pile, take) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.turn !== 'player') {
      return { ok: false, error: 'notYourTurn', events: [] };
    }
    if (!Number.isInteger(pile) || pile < 0 || pile >= state.piles.length) {
      return { ok: false, error: 'pile', events: [] };
    }
    if (!Number.isInteger(take) || take < 1 || take > state.piles[pile]) {
      return { ok: false, error: 'take', events: [] };
    }
    const events = [];
    apply(state, { pile, take }, 'player', events);
    return { ok: true, events, phase: state.phase };
  }

  function makeWinMemo(mode) {
    return new Map();
  }

  function canWin(piles, mode, memo) {
    const key = `${mode}|${piles.slice().sort((a, b) => a - b).join(',')}`;
    if (memo.has(key)) {
      return memo.get(key);
    }
    if (total(piles) === 0) {
      const result = mode === 'misere';
      memo.set(key, result);
      return result;
    }
    let winning = false;
    for (let pile = 0; pile < piles.length && !winning; pile += 1) {
      for (let take = 1; take <= piles[pile]; take += 1) {
        const next = piles.slice();
        next[pile] -= take;
        if (!canWin(next, mode, memo)) {
          winning = true;
          break;
        }
      }
    }
    memo.set(key, winning);
    return winning;
  }

  function chooseAiMove(state) {
    const memo = makeWinMemo(state.mode);
    const options = legalMoves(state);
    for (let index = 0; index < options.length; index += 1) {
      const move = options[index];
      const next = state.piles.slice();
      next[move.pile] -= move.take;
      if (!canWin(next, state.mode, memo)) {
        return move;
      }
    }
    return options[0];
  }

  function aiMove(state) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.turn !== 'ai') {
      return { ok: false, error: 'notAiTurn', events: [] };
    }
    const move = chooseAiMove(state);
    if (!move) {
      return { ok: false, error: 'noMoves', events: [] };
    }
    const events = [];
    apply(state, move, 'ai', events);
    return { ok: true, move, events, phase: state.phase };
  }

  function counts(state) {
    return {
      piles: state.piles.slice(),
      total: total(state.piles),
      takenPlayer: state.takenPlayer,
      takenAi: state.takenAi
    };
  }

  window.NimCore = {
    INITIAL_PILES,
    MODES,
    create,
    legalMoves,
    play,
    aiMove,
    chooseAiMove,
    canWin,
    counts
  };
})();
