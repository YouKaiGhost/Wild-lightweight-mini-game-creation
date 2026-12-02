(function () {
  // Dots and Boxes v0.1: claim edges, close boxes, keep the turn, and beat a greedy-safe AI. No DOM.
  const DOTS = 5;
  const BOXES = DOTS - 1;
  const PLAYER = 1;
  const AI = 2;
  const H_EDGES = DOTS * BOXES;
  const V_EDGES = BOXES * DOTS;

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function grid(rows, cols) {
    return Array.from({ length: rows }, () => new Array(cols).fill(0));
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    return {
      seed: actualSeed,
      phase: 'playing',
      turn: PLAYER,
      h: grid(DOTS, BOXES),
      v: grid(BOXES, DOTS),
      boxes: grid(BOXES, BOXES),
      scores: { player: 0, ai: 0 },
      lastEdge: null,
      rng: makeRng(actualSeed)
    };
  }

  function edgeList() {
    const list = [];
    for (let row = 0; row < DOTS; row += 1) {
      for (let col = 0; col < BOXES; col += 1) {
        list.push({ type: 'h', row, col });
      }
    }
    for (let row = 0; row < BOXES; row += 1) {
      for (let col = 0; col < DOTS; col += 1) {
        list.push({ type: 'v', row, col });
      }
    }
    return list;
  }

  const ALL_EDGES = edgeList();

  function ownerAt(state, edge) {
    return edge.type === 'h' ? state.h[edge.row][edge.col] : state.v[edge.row][edge.col];
  }

  function setOwner(state, edge, owner) {
    if (edge.type === 'h') {
      state.h[edge.row][edge.col] = owner;
    } else {
      state.v[edge.row][edge.col] = owner;
    }
  }

  function edgeDone(state, type, row, col) {
    if (type === 'h') {
      return row >= 0 && row < DOTS && col >= 0 && col < BOXES && state.h[row][col] !== 0;
    }
    return row >= 0 && row < BOXES && col >= 0 && col < DOTS && state.v[row][col] !== 0;
  }

  function boxSides(state, row, col) {
    let count = 0;
    if (state.h[row][col] !== 0) count += 1;
    if (state.h[row + 1][col] !== 0) count += 1;
    if (state.v[row][col] !== 0) count += 1;
    if (state.v[row][col + 1] !== 0) count += 1;
    return count;
  }

  function boxComplete(state, row, col) {
    return boxSides(state, row, col) === 4;
  }

  function adjacentBoxes(type, row, col) {
    if (type === 'h') {
      const boxes = [];
      if (row > 0) boxes.push({ row: row - 1, col });
      if (row < BOXES) boxes.push({ row, col });
      return boxes;
    }
    const boxes = [];
    if (col > 0) boxes.push({ row, col: col - 1 });
    if (col < BOXES) boxes.push({ row, col });
    return boxes;
  }

  function moves(state) {
    return ALL_EDGES.filter((edge) => !edgeDone(state, edge.type, edge.row, edge.col));
  }

  function applyEdge(state, edge, owner, events) {
    setOwner(state, edge, owner);
    state.lastEdge = { type: edge.type, row: edge.row, col: edge.col, owner };
    events.push({ type: 'claim', owner, edge: { type: edge.type, row: edge.row, col: edge.col } });

    const closed = [];
    adjacentBoxes(edge.type, edge.row, edge.col).forEach((box) => {
      if (state.boxes[box.row][box.col] === 0 && boxComplete(state, box.row, box.col)) {
        state.boxes[box.row][box.col] = owner;
        closed.push({ row: box.row, col: box.col });
      }
    });

    if (closed.length > 0) {
      if (owner === PLAYER) {
        state.scores.player += closed.length;
      } else {
        state.scores.ai += closed.length;
      }
      events.push({
        type: 'box',
        owner,
        boxes: closed,
        scores: { ...state.scores }
      });
    }

    if (state.scores.player + state.scores.ai >= BOXES * BOXES) {
      state.phase = 'over';
      const winner = state.scores.player > state.scores.ai
        ? 'player'
        : (state.scores.player < state.scores.ai ? 'ai' : 'draw');
      events.push({
        type: 'gameOver',
        scores: { ...state.scores },
        winner
      });
      return { closed, extraTurn: false };
    }

    if (closed.length > 0) {
      events.push({ type: 'extraTurn', owner });
      return { closed, extraTurn: true };
    }

    state.turn = owner === PLAYER ? AI : PLAYER;
    events.push({ type: 'turn', turn: state.turn });
    return { closed, extraTurn: false };
  }

  function play(state, type, row, col) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.turn !== PLAYER) {
      return { ok: false, error: 'notYourTurn', events: [] };
    }
    if (type !== 'h' && type !== 'v') {
      return { ok: false, error: 'badEdge', events: [] };
    }
    if (edgeDone(state, type, row, col)) {
      return { ok: false, error: 'taken', events: [] };
    }
    const events = [];
    const result = applyEdge(state, { type, row, col }, PLAYER, events);
    return {
      ok: true,
      events,
      extraTurn: result.extraTurn,
      over: state.phase === 'over'
    };
  }

  function dangerAfter(state, edge) {
    let danger = 0;
    adjacentBoxes(edge.type, edge.row, edge.col).forEach((box) => {
      if (state.boxes[box.row][box.col] !== 0) {
        return;
      }
      if (boxSides(state, box.row, box.col) + 1 === 3) {
        danger += 1;
      }
    });
    return danger;
  }

  function completionCount(state, edge) {
    let count = 0;
    adjacentBoxes(edge.type, edge.row, edge.col).forEach((box) => {
      if (state.boxes[box.row][box.col] !== 0) {
        return;
      }
      if (boxSides(state, box.row, box.col) + 1 === 4) {
        count += 1;
      }
    });
    return count;
  }

  function chooseAiEdge(state) {
    const options = moves(state);
    if (options.length === 0) {
      return null;
    }
    let best = options[0];
    let bestScore = -Infinity;
    options.forEach((edge) => {
      const completes = completionCount(state, edge);
      const danger = dangerAfter(state, edge);
      let score;
      if (completes > 0) {
        score = 100 + completes * 10;
      } else if (danger === 0) {
        score = 20 + state.rng();
      } else {
        score = -danger * 10 + state.rng();
      }
      if (score > bestScore) {
        bestScore = score;
        best = edge;
      }
    });
    return best;
  }

  function aiMove(state) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.turn !== AI) {
      return { ok: false, error: 'notAiTurn', events: [] };
    }
    const edge = chooseAiEdge(state);
    if (!edge) {
      state.phase = 'over';
      return { ok: false, error: 'noMoves', events: [] };
    }
    const events = [];
    const result = applyEdge(state, edge, AI, events);
    return {
      ok: true,
      edge,
      events,
      extraTurn: result.extraTurn,
      over: state.phase === 'over'
    };
  }

  function counts(state) {
    return {
      player: state.scores.player,
      ai: state.scores.ai,
      boxesLeft: BOXES * BOXES - state.scores.player - state.scores.ai
    };
  }

  window.DotsCore = {
    DOTS,
    BOXES,
    PLAYER,
    AI,
    ALL_EDGES,
    create,
    play,
    aiMove,
    chooseAiEdge,
    moves,
    edgeDone,
    boxSides,
    boxComplete,
    adjacentBoxes,
    counts
  };
})();
