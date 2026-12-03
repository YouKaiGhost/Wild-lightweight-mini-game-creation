(function () {
  // Battleship v0.1: 8x8 fleets, manual placement, alternating fire, and a hunt/target AI. No DOM.
  const SIZE = 8;
  const CELLS = SIZE * SIZE;
  const SHIPS = [
    { id: 'carrier', size: 4 },
    { id: 'battleship', size: 3 },
    { id: 'cruiser', size: 3 },
    { id: 'destroyer', size: 2 }
  ];
  const SHIP_CELLS = SHIPS.reduce((sum, ship) => sum + ship.size, 0);

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function indexOf(row, col) {
    return row * SIZE + col;
  }

  function rowOf(index) {
    return Math.floor(index / SIZE);
  }

  function colOf(index) {
    return index % SIZE;
  }

  function cellsFor(row, col, size, orientation) {
    const cells = [];
    for (let offset = 0; offset < size; offset += 1) {
      const r = row + (orientation === 'v' ? offset : 0);
      const c = col + (orientation === 'h' ? offset : 0);
      if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) {
        return [];
      }
      cells.push(indexOf(r, c));
    }
    return cells;
  }

  function fitsGrid(grid, cells) {
    return cells.length > 0 && cells.every((cell) => grid[cell] === -1);
  }

  function placeOnGrid(grid, cells, shipIndex) {
    cells.forEach((cell) => {
      grid[cell] = shipIndex;
    });
  }

  function randomFleet(rng) {
    const grid = new Array(CELLS).fill(-1);
    const ships = [];
    for (let shipIndex = 0; shipIndex < SHIPS.length; shipIndex += 1) {
      const ship = SHIPS[shipIndex];
      let placed = false;
      for (let attempt = 0; attempt < 200 && !placed; attempt += 1) {
        const orientation = rng() < 0.5 ? 'h' : 'v';
        const row = Math.floor(rng() * SIZE);
        const col = Math.floor(rng() * SIZE);
        const cells = cellsFor(row, col, ship.size, orientation);
        if (fitsGrid(grid, cells)) {
          placeOnGrid(grid, cells, shipIndex);
          ships.push({
            id: ship.id,
            size: ship.size,
            cells: cells.slice(),
            hits: new Set(),
            sunk: false
          });
          placed = true;
        }
      }
      if (!placed) {
        return randomFleet(rng);
      }
    }
    return { grid, ships };
  }

  function emptyPlayerShips() {
    return SHIPS.map((ship) => ({
      id: ship.id,
      size: ship.size,
      cells: [],
      hits: new Set(),
      sunk: false
    }));
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const rng = makeRng(actualSeed);
    const aiFleet = randomFleet(rng);
    return {
      seed: actualSeed,
      phase: 'placing',
      selectedShip: 0,
      orientation: 'h',
      playerGrid: new Array(CELLS).fill(-1),
      aiGrid: aiFleet.grid,
      playerShips: emptyPlayerShips(),
      aiShips: aiFleet.ships,
      playerShots: new Array(CELLS).fill(0),
      aiShots: new Array(CELLS).fill(0),
      playerHits: 0,
      aiHits: 0,
      score: 0,
      winner: '',
      aiTargets: [],
      lastShot: null,
      rng
    };
  }

  function canPlace(state, shipIndex, row, col, orientation) {
    if (state.phase !== 'placing' || shipIndex < 0 || shipIndex >= SHIPS.length) {
      return false;
    }
    const ship = state.playerShips[shipIndex];
    if (ship.cells.length > 0) {
      return false;
    }
    const cells = cellsFor(row, col, ship.size, orientation);
    return fitsGrid(state.playerGrid, cells);
  }

  function placeShip(state, row, col, orientation) {
    const shipIndex = state.selectedShip;
    if (!canPlace(state, shipIndex, row, col, orientation || state.orientation)) {
      return { ok: false, error: 'invalid', events: [] };
    }
    const ship = state.playerShips[shipIndex];
    const cells = cellsFor(row, col, ship.size, orientation || state.orientation);
    placeOnGrid(state.playerGrid, cells, shipIndex);
    ship.cells = cells.slice();
    let next = state.selectedShip + 1;
    while (next < state.playerShips.length && state.playerShips[next].cells.length > 0) {
      next += 1;
    }
    state.selectedShip = next;
    return {
      ok: true,
      events: [{ type: 'placed', shipIndex, cells, selectedShip: next }],
      done: next >= state.playerShips.length
    };
  }

  function rotate(state) {
    state.orientation = state.orientation === 'h' ? 'v' : 'h';
    return state.orientation;
  }

  function randomizeFleet(state) {
    const fleet = randomFleet(state.rng);
    state.playerGrid = fleet.grid;
    state.playerShips = fleet.ships;
    state.selectedShip = state.playerShips.length;
    return true;
  }

  function resetPlacement(state) {
    state.playerGrid = new Array(CELLS).fill(-1);
    state.playerShips = emptyPlayerShips();
    state.selectedShip = 0;
    state.orientation = 'h';
    state.phase = 'placing';
  }

  function startBattle(state) {
    const allPlaced = state.playerShips.every((ship) => ship.cells.length === ship.size);
    if (!allPlaced) {
      return false;
    }
    state.phase = 'playerTurn';
    state.lastShot = null;
    return true;
  }

  function shipIndexAt(grid, cell) {
    return grid[cell];
  }

  function markHit(ship, cell) {
    ship.hits.add(cell);
    if (ship.hits.size >= ship.size) {
      ship.sunk = true;
    }
  }

  function allSunk(ships) {
    return ships.every((ship) => ship.sunk);
  }

  function scoreFor(state) {
    return state.playerHits * 10 + (state.winner === 'player' ? 100 + (SHIP_CELLS - state.aiHits) * 10 : 0);
  }

  function fire(state, row, col) {
    if (state.phase !== 'playerTurn') {
      return { ok: false, error: 'notYourTurn', events: [] };
    }
    if (row < 0 || row >= SIZE || col < 0 || col >= SIZE) {
      return { ok: false, error: 'cell', events: [] };
    }
    const cell = indexOf(row, col);
    if (state.aiShots[cell] !== 0) {
      return { ok: false, error: 'taken', events: [] };
    }
    const events = [];
    const shipIndex = shipIndexAt(state.aiGrid, cell);
    const hit = shipIndex >= 0;
    state.aiShots[cell] = hit ? 2 : 1;
    state.lastShot = { side: 'player', cell, hit };
    if (hit) {
      const ship = state.aiShips[shipIndex];
      markHit(ship, cell);
      state.playerHits += 1;
      events.push({ type: 'playerHit', cell, ship: ship.id });
      if (ship.sunk) {
        events.push({ type: 'shipSunk', side: 'ai', ship: ship.id, cells: ship.cells.slice() });
      }
      if (allSunk(state.aiShips)) {
        state.phase = 'won';
        state.winner = 'player';
        state.score = scoreFor(state);
        events.push({ type: 'gameOver', winner: 'player', score: state.score });
        return { ok: true, events, over: true };
      }
    } else {
      events.push({ type: 'playerMiss', cell });
    }
    state.phase = 'aiTurn';
    events.push({ type: 'turn', turn: 'ai' });
    return { ok: true, events };
  }

  function enqueueTargets(state, cell) {
    const row = rowOf(cell);
    const col = colOf(cell);
    [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => {
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) {
        return;
      }
      const index = indexOf(r, c);
      if (state.playerShots[index] === 0 && !state.aiTargets.includes(index)) {
        state.aiTargets.push(index);
      }
    });
  }

  function chooseAiTarget(state) {
    const available = state.aiTargets.filter((cell) => state.playerShots[cell] === 0);
    state.aiTargets = available;
    if (available.length > 0) {
      return available[0];
    }
    const open = [];
    for (let cell = 0; cell < CELLS; cell += 1) {
      if (state.playerShots[cell] === 0) {
        open.push(cell);
      }
    }
    if (open.length === 0) {
      return -1;
    }
    return open[Math.floor(state.rng() * open.length)];
  }

  function aiFire(state) {
    if (state.phase !== 'aiTurn') {
      return { ok: false, error: 'notAiTurn', events: [] };
    }
    const cell = chooseAiTarget(state);
    if (cell < 0) {
      return { ok: false, error: 'noTarget', events: [] };
    }
    const events = [];
    const shipIndex = shipIndexAt(state.playerGrid, cell);
    const hit = shipIndex >= 0;
    state.playerShots[cell] = hit ? 2 : 1;
    state.lastShot = { side: 'ai', cell, hit };
    if (hit) {
      const ship = state.playerShips[shipIndex];
      markHit(ship, cell);
      state.aiHits += 1;
      events.push({ type: 'aiHit', cell, ship: ship.id });
      if (ship.sunk) {
        state.aiTargets = state.aiTargets.filter((target) => !ship.cells.includes(target));
        events.push({ type: 'shipSunk', side: 'player', ship: ship.id, cells: ship.cells.slice() });
      } else {
        enqueueTargets(state, cell);
      }
      if (allSunk(state.playerShips)) {
        state.phase = 'lost';
        state.winner = 'ai';
        state.score = scoreFor(state);
        events.push({ type: 'gameOver', winner: 'ai', score: state.score });
        return { ok: true, events, over: true };
      }
    } else {
      events.push({ type: 'aiMiss', cell });
    }
    state.phase = 'playerTurn';
    events.push({ type: 'turn', turn: 'player' });
    return { ok: true, events };
  }

  function counts(state) {
    return {
      playerShips: state.playerShips.filter((ship) => ship.cells.length > 0 && !ship.sunk).length,
      aiShips: state.aiShips.filter((ship) => !ship.sunk).length,
      playerHits: state.playerHits,
      aiHits: state.aiHits,
      selectedShip: state.selectedShip
    };
  }

  function coordinate(index) {
    return `${'abcdefgh'[colOf(index)]}${SIZE - rowOf(index)}`;
  }

  window.BattleshipCore = {
    SIZE,
    CELLS,
    SHIPS,
    SHIP_CELLS,
    create,
    canPlace,
    placeShip,
    rotate,
    randomizeFleet,
    resetPlacement,
    startBattle,
    fire,
    aiFire,
    chooseAiTarget,
    counts,
    coordinate,
    cellsFor
  };
})();
