(function () {
  // Frogger v0.1: discrete hops, moving logs and cars, five lanes each way. No DOM.
  const W = 720;
  const H = 720;
  const COLS = 15;
  const ROWS = 13;
  const CELL = 48;
  const TOP = 48;
  const HOMES = [3, 7, 11];
  const START_ROW = 12;
  const START_COL = 7;

  const WATER_ROWS = [1, 2, 3, 4, 5];
  const ROAD_ROWS = [7, 8, 9, 10, 11];
  const LANE_CONFIGS = [
    { row: 1, type: 'log', speed: 42, dir: 1, width: 144, count: 3 },
    { row: 2, type: 'log', speed: 58, dir: -1, width: 96, count: 4 },
    { row: 3, type: 'log', speed: 38, dir: 1, width: 192, count: 2 },
    { row: 4, type: 'log', speed: 64, dir: -1, width: 96, count: 4 },
    { row: 5, type: 'log', speed: 48, dir: 1, width: 144, count: 3 },
    { row: 7, type: 'car', speed: 70, dir: -1, width: 72, count: 4, color: '#ff9dce' },
    { row: 8, type: 'car', speed: 54, dir: 1, width: 58, count: 5, color: '#f6d365' },
    { row: 9, type: 'car', speed: 86, dir: -1, width: 84, count: 4, color: '#65e5ef' },
    { row: 10, type: 'car', speed: 62, dir: 1, width: 66, count: 4, color: '#c7f36b' },
    { row: 11, type: 'car', speed: 96, dir: -1, width: 78, count: 4, color: '#ffb45c' }
  ];

  function rowY(row) {
    return TOP + row * CELL + CELL / 2;
  }

  function colX(col) {
    return col * CELL + CELL / 2;
  }

  function createLanes(levelIndex) {
    const speedScale = 1 + levelIndex * 0.16;
    return LANE_CONFIGS.map((config, index) => {
      const spacing = W / config.count;
      const objects = [];
      for (let count = 0; count < config.count; count += 1) {
        objects.push({
          x: count * spacing + (index % 2 === 0 ? 0 : 18),
          width: config.width,
          color: config.color || '#8f5d12'
        });
      }
      return {
        row: config.row,
        type: config.type,
        speed: config.speed * speedScale,
        dir: config.dir,
        width: config.width,
        objects
      };
    });
  }

  function create(levelIndex) {
    const level = Math.max(0, Math.min(2, Number.isInteger(levelIndex) ? levelIndex : 0));
    return {
      levelIndex: level,
      phase: 'ready',
      score: 0,
      lives: 3,
      homes: [false, false, false],
      player: {
        x: colX(START_COL),
        y: rowY(START_ROW),
        row: START_ROW
      },
      lanes: createLanes(level),
      cooldown: 0,
      invuln: 1,
      farthest: START_ROW,
      time: 0
    };
  }

  function isWater(row) {
    return WATER_ROWS.includes(row);
  }

  function isRoad(row) {
    return ROAD_ROWS.includes(row);
  }

  function laneFor(state, row) {
    return state.lanes.find((lane) => lane.row === row) || null;
  }

  function objectAt(lane, x) {
    return lane.objects.find((object) => (
      x >= object.x && x <= object.x + object.width
    )) || null;
  }

  function logUnderPlayer(state) {
    const lane = laneFor(state, state.player.row);
    if (!lane || lane.type !== 'log') {
      return null;
    }
    return objectAt(lane, state.player.x);
  }

  function carHitsPlayer(state) {
    const lane = laneFor(state, state.player.row);
    if (!lane || lane.type !== 'car') {
      return false;
    }
    return Boolean(objectAt(lane, state.player.x));
  }

  function homeAt(x) {
    return HOMES.findIndex((col) => Math.abs(x - colX(col)) < CELL * 0.62);
  }

  function resetPlayer(state) {
    state.player.x = colX(START_COL);
    state.player.y = rowY(START_ROW);
    state.player.row = START_ROW;
    state.farthest = START_ROW;
    state.cooldown = 0.12;
    state.invuln = 1;
  }

  function loseLife(state) {
    state.lives -= 1;
    if (state.lives <= 0) {
      state.phase = 'over';
      return;
    }
    resetPlayer(state);
  }

  function allHomesFilled(state) {
    return state.homes.every(Boolean);
  }

  function move(state, direction) {
    if (state.phase !== 'ready' && state.phase !== 'playing') {
      return { moved: false, lost: false, levelClear: false, won: false };
    }
    if (state.cooldown > 0) {
      return { moved: false, lost: false, levelClear: false, won: false };
    }
    if (state.phase === 'ready') {
      state.phase = 'playing';
    }

    const delta = {
      up: { row: -1, x: 0 },
      down: { row: 1, x: 0 },
      left: { row: 0, x: -CELL },
      right: { row: 0, x: CELL }
    }[direction];
    if (!delta) {
      return { moved: false, lost: false, levelClear: false, won: false };
    }

    const nextRow = state.player.row + delta.row;
    const nextX = state.player.x + delta.x;
    if (nextRow < 0 || nextRow >= ROWS || nextX < CELL / 2 || nextX > W - CELL / 2) {
      return { moved: false, lost: false, levelClear: false, won: false };
    }

    const oldLives = state.lives;
    state.player.row = nextRow;
    state.player.y = rowY(nextRow);
    state.player.x = nextX;
    state.cooldown = 0.09;

    if (nextRow < state.farthest) {
      state.score += 10;
      state.farthest = nextRow;
    }

    if (nextRow === 0) {
      const home = homeAt(state.player.x);
      if (home >= 0 && !state.homes[home]) {
        state.homes[home] = true;
        state.score += 50;
        resetPlayer(state);
        if (allHomesFilled(state)) {
          state.score += 100;
          state.phase = state.levelIndex >= 2 ? 'won' : 'levelclear';
        }
      } else {
        loseLife(state);
      }
    } else if (isWater(nextRow) && !logUnderPlayer(state)) {
      loseLife(state);
    } else if (isRoad(nextRow) && state.invuln <= 0 && carHitsPlayer(state)) {
      loseLife(state);
    }

    return {
      moved: true,
      lost: state.lives < oldLives,
      levelClear: state.phase === 'levelclear',
      won: state.phase === 'won'
    };
  }

  function update(state, dt) {
    if (state.phase !== 'playing') {
      return { lost: false, levelClear: state.phase === 'levelclear', won: state.phase === 'won' };
    }

    state.time += dt;
    state.cooldown = Math.max(0, state.cooldown - dt);
    state.invuln = Math.max(0, state.invuln - dt);
    const oldLives = state.lives;

    state.lanes.forEach((lane) => {
      lane.objects.forEach((object) => {
        object.x += lane.dir * lane.speed * dt;
        if (lane.dir > 0 && object.x > W) {
          object.x = -object.width;
        } else if (lane.dir < 0 && object.x + object.width < 0) {
          object.x = W;
        }
      });
    });

    if (isWater(state.player.row)) {
      const lane = laneFor(state, state.player.row);
      const log = logUnderPlayer(state);
      if (!log) {
        loseLife(state);
      } else {
        state.player.x += lane.dir * lane.speed * dt;
        if (state.player.x < CELL / 2 || state.player.x > W - CELL / 2) {
          loseLife(state);
        }
      }
    } else if (isRoad(state.player.row) && state.invuln <= 0 && carHitsPlayer(state)) {
      loseLife(state);
    }

    return {
      lost: state.lives < oldLives,
      levelClear: state.phase === 'levelclear',
      won: state.phase === 'won'
    };
  }

  function nextLevel(state) {
    if (state.phase !== 'levelclear') {
      return false;
    }
    state.levelIndex += 1;
    state.homes = [false, false, false];
    state.lanes = createLanes(state.levelIndex);
    state.player.x = colX(START_COL);
    state.player.y = rowY(START_ROW);
    state.player.row = START_ROW;
    state.farthest = START_ROW;
    state.cooldown = 0.2;
    state.phase = 'playing';
    return true;
  }

  window.FroggerCore = {
    W,
    H,
    COLS,
    ROWS,
    CELL,
    TOP,
    HOMES,
    WATER_ROWS,
    ROAD_ROWS,
    create,
    move,
    update,
    nextLevel,
    homeAt,
    colX,
    rowY,
    isWater,
    isRoad
  };
})();
