(function () {
  // Mahjong Solitaire v0.1: a 56-tile, three-layer pyramid with generated solvable pairs. No DOM.
  const LAYERS = 3;
  const BASE = 6;
  const TYPES = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '東', '南', '西', '北', '中', '發', '白'];
  const LAYOUT = [];

  for (let y = 0; y < BASE; y += 1) {
    for (let x = 0; x < BASE; x += 1) {
      LAYOUT.push({ x, y, z: 0, key: `${x},${y},0` });
    }
  }
  for (let y = 1; y <= 4; y += 1) {
    for (let x = 1; x <= 4; x += 1) {
      LAYOUT.push({ x, y, z: 1, key: `${x},${y},1` });
    }
  }
  for (let y = 2; y <= 3; y += 1) {
    for (let x = 2; x <= 3; x += 1) {
      LAYOUT.push({ x, y, z: 2, key: `${x},${y},2` });
    }
  }

  const LAYOUT_BY_KEY = new Map(LAYOUT.map((tile) => [tile.key, tile]));

  function keyOf(x, y, z) {
    return `${x},${y},${z}`;
  }

  function parseKey(key) {
    const [x, y, z] = key.split(',').map(Number);
    return { x, y, z };
  }

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function isFreeInSet(occupied, key) {
    const { x, y, z } = parseKey(key);
    if (occupied.has(keyOf(x, y, z + 1))) {
      return false;
    }
    const left = occupied.has(keyOf(x - 1, y, z));
    const right = occupied.has(keyOf(x + 1, y, z));
    return !(left && right);
  }

  function buildBoard(seed) {
    const rng = makeRng(seed);
    const remaining = new Set(LAYOUT.map((tile) => tile.key));
    const board = new Map();
    const solution = [];
    while (remaining.size > 0) {
      const free = [...remaining].filter((key) => isFreeInSet(remaining, key));
      if (free.length < 2) {
        return null;
      }
      const firstIndex = Math.floor(rng() * free.length);
      const first = free[firstIndex];
      let secondIndex = Math.floor(rng() * (free.length - 1));
      if (secondIndex >= firstIndex) {
        secondIndex += 1;
      }
      const second = free[secondIndex];
      const type = Math.floor(rng() * TYPES.length);
      board.set(first, { type });
      board.set(second, { type });
      solution.push({ a: first, b: second, type });
      remaining.delete(first);
      remaining.delete(second);
    }
    return { board, solution };
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    let built = null;
    let usedSeed = actualSeed;
    for (let attempt = 0; attempt < 80; attempt += 1) {
      usedSeed = (actualSeed + attempt * 7919) >>> 0;
      built = buildBoard(usedSeed);
      if (built) {
        break;
      }
    }
    if (!built) {
      throw new Error('Mahjong layout could not be generated');
    }
    return {
      seed: usedSeed,
      board: built.board,
      solution: built.solution,
      phase: 'playing',
      moves: 0,
      history: []
    };
  }

  function isFree(state, key) {
    if (!state.board.has(key)) {
      return false;
    }
    const { x, y, z } = parseKey(key);
    if (state.board.has(keyOf(x, y, z + 1))) {
      return false;
    }
    const left = state.board.has(keyOf(x - 1, y, z));
    const right = state.board.has(keyOf(x + 1, y, z));
    return !(left && right);
  }

  function freeKeys(state) {
    return [...state.board.keys()].filter((key) => isFree(state, key));
  }

  function hasMoves(state) {
    const counts = new Map();
    const keys = freeKeys(state);
    for (let index = 0; index < keys.length; index += 1) {
      const tile = state.board.get(keys[index]);
      const count = (counts.get(tile.type) || 0) + 1;
      if (count >= 2) {
        return true;
      }
      counts.set(tile.type, count);
    }
    return false;
  }

  function removePair(state, keyA, keyB) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (keyA === keyB || !state.board.has(keyA) || !state.board.has(keyB)) {
      return { ok: false, error: 'tile', events: [] };
    }
    if (!isFree(state, keyA) || !isFree(state, keyB)) {
      return { ok: false, error: 'blocked', events: [] };
    }
    const tileA = state.board.get(keyA);
    const tileB = state.board.get(keyB);
    if (tileA.type !== tileB.type) {
      return { ok: false, error: 'type', events: [] };
    }
    state.board.delete(keyA);
    state.board.delete(keyB);
    state.moves += 1;
    state.history.push({ a: keyA, b: keyB, type: tileA.type });
    const events = [{ type: 'pair', a: keyA, b: keyB, tile: tileA.type, moves: state.moves }];
    if (state.board.size === 0) {
      state.phase = 'won';
      events.push({ type: 'win', moves: state.moves });
    } else if (!hasMoves(state)) {
      state.phase = 'deadEnd';
      events.push({ type: 'deadEnd', moves: state.moves });
    }
    return { ok: true, events, phase: state.phase };
  }

  function undo(state) {
    if (state.phase === 'won' || state.history.length === 0) {
      return { ok: false, error: 'nothing', events: [] };
    }
    const last = state.history.pop();
    state.board.set(last.a, { type: last.type });
    state.board.set(last.b, { type: last.type });
    state.moves -= 1;
    state.phase = 'playing';
    return { ok: true, events: [{ type: 'undo', a: last.a, b: last.b }] };
  }

  function counts(state) {
    const remaining = state.board.size;
    return {
      remaining,
      pairs: remaining / 2,
      moves: state.moves,
      phase: state.phase,
      free: freeKeys(state).length,
      canUndo: state.history.length > 0 && state.phase !== 'won'
    };
  }

  window.MahjongCore = {
    LAYERS,
    BASE,
    TYPES,
    LAYOUT,
    LAYOUT_BY_KEY,
    keyOf,
    parseKey,
    create,
    isFree,
    freeKeys,
    hasMoves,
    removePair,
    undo,
    counts
  };
})();
