(function () {
  // Pengo v0.1: push ice blocks through a grid maze and crush the Sno-Bees.
  const COLS = 15;
  const ROWS = 11;
  const START = { col: 7, row: 9 };
  const PLAYER_INTERVAL = 0.16;
  const ENEMY_BASE_INTERVAL = 0.52;
  const MAX_ROUND = 3;
  const START_LIVES = 3;
  const ENEMY_SCORE = 200;
  const DIAMOND_SCORE = 500;
  const ROUND_BONUS = 400;
  const MAX_LOG = 30;
  const BLOCK_ROWS = [2, 4, 6, 8];
  const BLOCK_COLS = [2, 4, 6, 8, 10, 12];
  const DIAMOND_CELL = { col: 6, row: 4 };
  const ENEMY_SPAWNS = [
    { col: 1, row: 1 },
    { col: 7, row: 1 },
    { col: 13, row: 1 },
    { col: 1, row: 9 },
    { col: 13, row: 9 }
  ];

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function inBounds(col, row) {
    return col >= 0 && col < COLS && row >= 0 && row < ROWS;
  }

  function isWall(col, row) {
    return !inBounds(col, row) || col === 0 || col === COLS - 1 || row === 0 || row === ROWS - 1;
  }

  function sameCell(a, b) {
    return a.col === b.col && a.row === b.row;
  }

  function blockAt(state, col, row) {
    return state.blocks.find((block) => block.col === col && block.row === row) || null;
  }

  function enemyAt(state, col, row) {
    return state.enemies.find((enemy) => enemy.col === col && enemy.row === row) || null;
  }

  function isOpen(state, col, row) {
    return !isWall(col, row) && !blockAt(state, col, row);
  }

  function pushLog(state, key, values, kind) {
    state.log.push({
      key,
      values: values || {},
      kind: kind || 'narration'
    });
    if (state.log.length > MAX_LOG) {
      state.log.shift();
    }
  }

  function makeBlocks() {
    const blocks = [];
    BLOCK_ROWS.forEach((row) => {
      BLOCK_COLS.forEach((col) => {
        const diamond = col === DIAMOND_CELL.col && row === DIAMOND_CELL.row;
        blocks.push({
          id: `block-${col}-${row}`,
          col,
          row,
          special: diamond
        });
      });
    });
    return blocks;
  }

  function enemyInterval(round) {
    return Math.max(0.3, ENEMY_BASE_INTERVAL - (round - 1) * 0.06);
  }

  function findOpenNear(state, col, row) {
    const queue = [{ col, row }];
    const seen = new Set([`${col},${row}`]);
    while (queue.length) {
      const cell = queue.shift();
      if (isOpen(state, cell.col, cell.row)) {
        return cell;
      }
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const nextCol = cell.col + dx;
        const nextRow = cell.row + dy;
        const key = `${nextCol},${nextRow}`;
        if (!isWall(nextCol, nextRow) && !seen.has(key)) {
          seen.add(key);
          queue.push({ col: nextCol, row: nextRow });
        }
      });
    }
    return { col, row };
  }

  function makeEnemies(state) {
    const count = 2 + state.round;
    return ENEMY_SPAWNS.slice(0, count).map((spawn, index) => {
      const open = findOpenNear(state, spawn.col, spawn.row);
      return {
        id: `sno-bee-${state.round}-${index}`,
        col: open.col,
        row: open.row,
        moveTimer: state.rng() * enemyInterval(state.round)
      };
    });
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      round: 1,
      maxRound: MAX_ROUND,
      score: 0,
      lives: START_LIVES,
      time: 0,
      roundDelay: 0,
      moveX: 0,
      moveY: 0,
      player: {
        col: START.col,
        row: START.row,
        dirX: 0,
        dirY: 1,
        moveTimer: 0,
        invulnerable: 0
      },
      blocks: makeBlocks(),
      enemies: [],
      log: []
    };
    return state;
  }

  function startRound(state, round) {
    state.round = round;
    state.roundDelay = 0;
    state.moveX = 0;
    state.moveY = 0;
    state.blocks = makeBlocks();
    state.enemies = makeEnemies(state);
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.dirX = 0;
    state.player.dirY = 1;
    state.player.moveTimer = 0;
    state.player.invulnerable = 1.2;
    pushLog(state, 'pengo.roundStart', {
      round,
      enemies: state.enemies.length
    }, 'system');
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.round = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.time = 0;
    state.roundDelay = 0;
    state.moveX = 0;
    state.moveY = 0;
    state.log = [];
    state.player.invulnerable = 1.2;
    pushLog(state, 'pengo.intro', {}, 'system');
    startRound(state, 1);
    return state.log.slice();
  }

  function setDirection(state, dx, dy) {
    if (state.phase !== 'playing' || (dx && dy)) {
      return false;
    }
    const idle = !state.moveX && !state.moveY;
    state.moveX = Math.sign(dx);
    state.moveY = Math.sign(dy);
    if (state.moveX || state.moveY) {
      state.player.dirX = state.moveX;
      state.player.dirY = state.moveY;
      if (idle) {
        state.player.moveTimer = PLAYER_INTERVAL;
      }
    }
    return true;
  }

  function clearDirection(state) {
    state.moveX = 0;
    state.moveY = 0;
  }

  function findRespawn(state) {
    const queue = [{ col: START.col, row: START.row }];
    const seen = new Set([`${START.col},${START.row}`]);
    while (queue.length) {
      const cell = queue.shift();
      if (isOpen(state, cell.col, cell.row)) {
        return cell;
      }
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const col = cell.col + dx;
        const row = cell.row + dy;
        const key = `${col},${row}`;
        if (!isWall(col, row) && !seen.has(key)) {
          seen.add(key);
          queue.push({ col, row });
        }
      });
    }
    return { col: START.col, row: START.row };
  }

  function hitPlayer(state) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return [];
    }
    state.lives -= 1;
    state.moveX = 0;
    state.moveY = 0;
    pushLog(state, 'pengo.hit', {
      lives: state.lives
    }, 'bad');
    const events = [{
      type: 'hit',
      col: state.player.col,
      row: state.player.row,
      lives: state.lives
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'pengo.matchLost', {
        score: state.score
      }, 'bad');
      events.push({
        type: 'matchEnd',
        won: false,
        score: state.score
      });
      return events;
    }
    const respawn = findRespawn(state);
    state.player.col = respawn.col;
    state.player.row = respawn.row;
    state.player.moveTimer = 0;
    state.player.invulnerable = 2.2;
    state.enemies = makeEnemies(state);
    return events;
  }

  function pushBlock(state, block, dx, dy) {
    const path = [];
    let col = block.col + dx;
    let row = block.row + dy;
    while (!isWall(col, row) && !blockAt(state, col, row)) {
      path.push({ col, row });
      col += dx;
      row += dy;
    }
    if (!path.length) {
      return null;
    }
    const final = path[path.length - 1];
    const crushed = state.enemies.filter((enemy) => (
      path.some((cell) => cell.col === enemy.col && cell.row === enemy.row)
    ));
    const events = [];
    let points = 0;
    if (crushed.length) {
      points = crushed.length * ENEMY_SCORE;
      state.score += points;
      state.enemies = state.enemies.filter((enemy) => !crushed.includes(enemy));
      pushLog(state, 'pengo.crush', {
        count: crushed.length,
        points
      }, 'good');
    }
    events.push({
      type: 'push',
      from: { col: block.col, row: block.row },
      to: { col: final.col, row: final.row },
      path: path.map((cell) => ({ ...cell })),
      crushed: crushed.map((enemy) => ({ col: enemy.col, row: enemy.row })),
      points,
      special: block.special
    });
    if (block.special) {
      state.score += DIAMOND_SCORE;
      state.blocks = state.blocks.filter((entry) => entry !== block);
      pushLog(state, 'pengo.diamond', {
        points: DIAMOND_SCORE
      }, 'good');
      events.push({
        type: 'diamond',
        col: final.col,
        row: final.row,
        points: DIAMOND_SCORE
      });
    } else {
      block.col = final.col;
      block.row = final.row;
    }
    return events;
  }

  function movePlayer(state, dx, dy) {
    const nextCol = state.player.col + dx;
    const nextRow = state.player.row + dy;
    if (isWall(nextCol, nextRow)) {
      return { ok: false, events: [] };
    }
    const events = [];
    const enemy = enemyAt(state, nextCol, nextRow);
    if (enemy && state.player.invulnerable <= 0) {
      events.push(...hitPlayer(state));
      return { ok: false, events };
    }
    const block = blockAt(state, nextCol, nextRow);
    if (block) {
      const pushEvents = pushBlock(state, block, dx, dy);
      if (!pushEvents) {
        return { ok: false, events: [] };
      }
      events.push(...pushEvents);
    }
    state.player.col = nextCol;
    state.player.row = nextRow;
    state.player.dirX = dx;
    state.player.dirY = dy;
    if (enemyAt(state, state.player.col, state.player.row) && state.player.invulnerable <= 0) {
      events.push(...hitPlayer(state));
      return { ok: false, events };
    }
    return { ok: true, events };
  }

  function updatePlayer(state, step) {
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    if (!state.moveX && !state.moveY) {
      state.player.moveTimer = 0;
      return [];
    }
    state.player.moveTimer += step;
    const events = [];
    let guard = 0;
    while (state.player.moveTimer >= PLAYER_INTERVAL && guard < 3) {
      state.player.moveTimer -= PLAYER_INTERVAL;
      const result = movePlayer(state, state.moveX, state.moveY);
      events.push(...result.events);
      if (!result.ok || state.phase !== 'playing') {
        state.player.moveTimer = 0;
        break;
      }
      guard += 1;
    }
    return events;
  }

  function bfsStep(state, enemy) {
    const queue = [{ col: enemy.col, row: enemy.row, first: null }];
    const seen = new Set([`${enemy.col},${enemy.row}`]);
    const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (queue.length) {
      const current = queue.shift();
      if (current.col === state.player.col && current.row === state.player.row) {
        return current.first;
      }
      directions.forEach(([dx, dy]) => {
        const col = current.col + dx;
        const row = current.row + dy;
        const key = `${col},${row}`;
        if (isOpen(state, col, row) && !seen.has(key)) {
          seen.add(key);
          queue.push({
            col,
            row,
            first: current.first || { dx, dy }
          });
        }
      });
    }
    return null;
  }

  function randomEnemyStep(state, enemy) {
    const options = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => (
      isOpen(state, enemy.col + dx, enemy.row + dy)
    ));
    if (!options.length) {
      return null;
    }
    return options[Math.floor(state.rng() * options.length)];
  }

  function updateEnemies(state, step) {
    const interval = enemyInterval(state.round);
    const events = [];
    for (let index = 0; index < state.enemies.length; index += 1) {
      const enemy = state.enemies[index];
      enemy.moveTimer += step;
      if (enemy.moveTimer < interval) {
        continue;
      }
      enemy.moveTimer = 0;
      const next = bfsStep(state, enemy) || randomEnemyStep(state, enemy);
      if (!next) {
        continue;
      }
      enemy.col += next.dx;
      enemy.row += next.dy;
      if (enemy.col === state.player.col && enemy.row === state.player.row && state.player.invulnerable <= 0) {
        events.push(...hitPlayer(state));
        break;
      }
    }
    return events;
  }

  function completeRound(state) {
    const bonus = ROUND_BONUS * state.round;
    state.score += bonus;
    state.roundDelay = 2.2;
    state.moveX = 0;
    state.moveY = 0;
    pushLog(state, 'pengo.roundClear', {
      round: state.round,
      bonus
    }, 'good');
    return [{
      type: 'roundClear',
      round: state.round,
      bonus
    }];
  }

  function finishRoundDelay(state, step) {
    if (state.roundDelay <= 0) {
      return [];
    }
    state.roundDelay = Math.max(0, state.roundDelay - step);
    if (state.roundDelay > 0) {
      return [];
    }
    if (state.round >= MAX_ROUND) {
      state.phase = 'won';
      const bonus = 1000 + state.lives * 300;
      state.score += bonus;
      pushLog(state, 'pengo.matchWon', {
        score: state.score
      }, 'good');
      return [{
        type: 'matchEnd',
        won: true,
        score: state.score,
        bonus
      }];
    }
    startRound(state, state.round + 1);
    return [{
      type: 'roundStart',
      round: state.round
    }];
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    state.time += step;
    const events = [];
    if (state.roundDelay > 0) {
      events.push(...finishRoundDelay(state, step));
      return events;
    }
    events.push(...updatePlayer(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.enemies.length === 0) {
      events.push(...completeRound(state));
      return events;
    }
    events.push(...updateEnemies(state, step));
    if (state.phase !== 'playing') {
      return events;
    }
    if (state.enemies.length === 0) {
      events.push(...completeRound(state));
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      round: state.round,
      maxRound: state.maxRound,
      score: state.score,
      lives: state.lives,
      time: state.time,
      roundDelay: state.roundDelay,
      player: { ...state.player },
      blocks: state.blocks.map((block) => ({ ...block })),
      blocksLeft: state.blocks.length,
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      enemiesLeft: state.enemies.length,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.PengoCore = {
    COLS,
    ROWS,
    START,
    PLAYER_INTERVAL,
    ENEMY_BASE_INTERVAL,
    MAX_ROUND,
    START_LIVES,
    ENEMY_SCORE,
    DIAMOND_SCORE,
    ROUND_BONUS,
    DIAMOND_CELL,
    ENEMY_SPAWNS,
    isWall,
    create,
    start,
    setDirection,
    clearDirection,
    update,
    counts
  };
})();
