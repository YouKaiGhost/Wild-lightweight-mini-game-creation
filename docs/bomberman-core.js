(function () {
  // Bomberman v0.1: grid arena, bombs, chain flames, brick walls, and chasing enemies. No DOM.
  const COLS = 15;
  const ROWS = 11;
  const CELL = 48;
  const TOP = 96;
  const MAX_BOMBS = 2;
  const BOMB_TIME = 1.7;
  const FLAME_TIME = 0.45;
  const RANGE = 2;
  const MAP = [
    '###############',
    '#P..B...B...B.#',
    '#.#.#.#.#.#.#.#',
    '#..B...B...B..#',
    '#.#.#.#.#.#.#.#',
    '#.............#',
    '#.#.#.#.#.#.#.#',
    '#..B...B...B..#',
    '#.#.#.#.#.#.#.#',
    '#...B...B...B.#',
    '###############'
  ];
  const ENEMY_STARTS = [
    [{ row: 9, col: 13 }],
    [{ row: 9, col: 13 }, { row: 9, col: 1 }],
    [{ row: 9, col: 13 }, { row: 9, col: 1 }, { row: 5, col: 13 }]
  ];
  const DIRECTIONS = [
    { key: 'up', row: -1, col: 0 },
    { key: 'right', row: 0, col: 1 },
    { key: 'down', row: 1, col: 0 },
    { key: 'left', row: 0, col: -1 }
  ];

  function key(row, col) {
    return `${row},${col}`;
  }

  function create(levelIndex) {
    const level = Math.max(0, Math.min(ENEMY_STARTS.length - 1, Number.isInteger(levelIndex) ? levelIndex : 0));
    const tiles = MAP.map((line) => line.split(''));
    let player = { row: 1, col: 1 };
    tiles.forEach((row, rowIndex) => {
      row.forEach((tile, colIndex) => {
        if (tile === 'P') {
          player = { row: rowIndex, col: colIndex };
          tiles[rowIndex][colIndex] = '.';
        }
      });
    });
    return {
      levelIndex: level,
      phase: 'ready',
      score: 0,
      lives: 3,
      player,
      enemies: ENEMY_STARTS[level].map((enemy) => ({ ...enemy })),
      tiles,
      bombs: [],
      flames: [],
      playerCooldown: 0,
      invuln: 0,
      enemyTimer: 0.9,
      time: 0
    };
  }

  function tileAt(state, row, col) {
    return state.tiles[row] ? state.tiles[row][col] : '#';
  }

  function bombAt(state, row, col) {
    return state.bombs.find((bomb) => bomb.row === row && bomb.col === col && !bomb.exploded) || null;
  }

  function flameAt(state, row, col) {
    return state.flames.some((flame) => flame.row === row && flame.col === col && flame.life > 0);
  }

  function blocked(state, row, col, includeBombs) {
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) {
      return true;
    }
    const tile = tileAt(state, row, col);
    if (tile === '#' || tile === 'B') {
      return true;
    }
    return includeBombs && Boolean(bombAt(state, row, col));
  }

  function hitsEnemy(state, row, col) {
    return state.enemies.find((enemy) => enemy.row === row && enemy.col === col) || null;
  }

  function loseLife(state) {
    state.lives -= 1;
    if (state.lives <= 0) {
      state.phase = 'over';
      return;
    }
    state.player = { row: 1, col: 1 };
    state.bombs = [];
    state.flames = [];
    state.invuln = 1.2;
    state.playerCooldown = 0.2;
    state.enemyTimer = 1;
    state.phase = 'playing';
  }

  function addFlame(state, row, col) {
    if (tileAt(state, row, col) === '#') {
      return false;
    }
    state.flames.push({ row, col, life: FLAME_TIME });
    return true;
  }

  function detonate(state, bomb) {
    if (bomb.exploded) {
      return;
    }
    bomb.exploded = true;
    addFlame(state, bomb.row, bomb.col);

    DIRECTIONS.forEach((dir) => {
      for (let step = 1; step <= RANGE; step += 1) {
        const row = bomb.row + dir.row * step;
        const col = bomb.col + dir.col * step;
        const tile = tileAt(state, row, col);
        if (tile === '#') {
          break;
        }
        if (tile === 'B') {
          state.tiles[row][col] = '.';
          state.score += 10;
          addFlame(state, row, col);
          break;
        }
        addFlame(state, row, col);
        const nextBomb = bombAt(state, row, col);
        if (nextBomb && !nextBomb.exploded) {
          detonate(state, nextBomb);
        }
      }
    });
  }

  function applyFlames(state) {
    if (state.invuln <= 0 && flameAt(state, state.player.row, state.player.col)) {
      loseLife(state);
      return;
    }
    const survivors = [];
    state.enemies.forEach((enemy) => {
      if (flameAt(state, enemy.row, enemy.col)) {
        state.score += 100;
      } else {
        survivors.push(enemy);
      }
    });
    state.enemies = survivors;
  }

  function move(state, direction) {
    if (state.phase !== 'ready' && state.phase !== 'playing') {
      return { moved: false, won: false, lost: false };
    }
    const dir = DIRECTIONS.find((item) => item.key === direction);
    if (!dir || state.playerCooldown > 0) {
      return { moved: false, won: false, lost: false };
    }
    const next = {
      row: state.player.row + dir.row,
      col: state.player.col + dir.col
    };
    if (blocked(state, next.row, next.col, true)) {
      return { moved: false, won: false, lost: false };
    }
    if (state.phase === 'ready') {
      state.phase = 'playing';
    }
    state.player = next;
    state.playerCooldown = 0.09;

    if (hitsEnemy(state, next.row, next.col)) {
      loseLife(state);
      return { moved: true, won: false, lost: state.phase === 'over' };
    }
    return { moved: true, won: false, lost: false };
  }

  function placeBomb(state) {
    if (state.phase !== 'ready' && state.phase !== 'playing') {
      return false;
    }
    const active = state.bombs.filter((bomb) => !bomb.exploded);
    if (active.length >= MAX_BOMBS || bombAt(state, state.player.row, state.player.col)) {
      return false;
    }
    if (state.phase === 'ready') {
      state.phase = 'playing';
    }
    state.bombs.push({
      row: state.player.row,
      col: state.player.col,
      timer: BOMB_TIME,
      range: RANGE,
      exploded: false
    });
    return true;
  }

  function enemyStep(state, enemy) {
    const queue = [{ row: enemy.row, col: enemy.col }];
    const previous = new Map();
    const seen = new Set([key(enemy.row, enemy.col)]);
    let found = false;
    while (queue.length > 0 && !found) {
      const current = queue.shift();
      for (let index = 0; index < DIRECTIONS.length; index += 1) {
        const dir = DIRECTIONS[index];
        const next = { row: current.row + dir.row, col: current.col + dir.col };
        const nextKey = key(next.row, next.col);
        if (seen.has(nextKey) || blocked(state, next.row, next.col, true)) {
          continue;
        }
        seen.add(nextKey);
        previous.set(nextKey, key(current.row, current.col));
        if (next.row === state.player.row && next.col === state.player.col) {
          found = true;
          break;
        }
        queue.push(next);
      }
    }
    if (!found) {
      return;
    }
    const path = [{ row: state.player.row, col: state.player.col }];
    let cursor = key(state.player.row, state.player.col);
    while (cursor !== key(enemy.row, enemy.col)) {
      const prev = previous.get(cursor);
      if (!prev) {
        return;
      }
      const parts = prev.split(',').map(Number);
      path.push({ row: parts[0], col: parts[1] });
      cursor = prev;
    }
    path.reverse();
    if (path.length > 1) {
      enemy.row = path[1].row;
      enemy.col = path[1].col;
    }
    if (enemy.row === state.player.row && enemy.col === state.player.col) {
      loseLife(state);
    }
  }

  function update(state, dt) {
    if (state.phase === 'ready') {
      return { won: false, lost: false, levelClear: false };
    }
    if (state.phase !== 'playing') {
      return {
        won: state.phase === 'won',
        lost: state.phase === 'over',
        levelClear: state.phase === 'levelclear'
      };
    }

    state.time += dt;
    state.playerCooldown = Math.max(0, state.playerCooldown - dt);
    state.invuln = Math.max(0, state.invuln - dt);
    state.enemyTimer -= dt;

    state.bombs.forEach((bomb) => {
      if (!bomb.exploded) {
        bomb.timer -= dt;
      }
    });
    const readyBombs = state.bombs.filter((bomb) => !bomb.exploded && bomb.timer <= 0);
    readyBombs.forEach((bomb) => detonate(state, bomb));
    state.bombs = state.bombs.filter((bomb) => !bomb.exploded);
    state.flames.forEach((flame) => {
      flame.life -= dt;
    });

    applyFlames(state);
    if (state.phase === 'over') {
      return { won: false, lost: true, levelClear: false };
    }

    if (state.enemyTimer <= 0) {
      state.enemies.forEach((enemy) => enemyStep(state, enemy));
      state.enemyTimer = Math.max(0.55, 0.95 - state.levelIndex * 0.08);
    }
    state.flames = state.flames.filter((flame) => flame.life > 0);

    if (state.phase === 'over') {
      return { won: false, lost: true, levelClear: false };
    }
    if (state.enemies.length === 0) {
      state.score += 100;
      state.phase = state.levelIndex >= 2 ? 'won' : 'levelclear';
      return {
        won: state.phase === 'won',
        lost: false,
        levelClear: state.phase === 'levelclear'
      };
    }
    return { won: false, lost: false, levelClear: false };
  }

  function nextLevel(state) {
    if (state.phase !== 'levelclear') {
      return false;
    }
    const next = create(state.levelIndex + 1);
    next.score = state.score;
    next.lives = state.lives;
    next.phase = 'playing';
    Object.assign(state, next);
    return true;
  }

  function enemiesLeft(state) {
    return state.enemies.length;
  }

  window.BombermanCore = {
    COLS,
    ROWS,
    CELL,
    TOP,
    MAX_BOMBS,
    MAP,
    ENEMY_STARTS,
    create,
    move,
    placeBomb,
    update,
    nextLevel,
    enemiesLeft
  };
})();
