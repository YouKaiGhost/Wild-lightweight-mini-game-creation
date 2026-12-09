(function () {
  // BurgerTime v0.1: climb, walk over ingredients, stun enemies, and build three burgers.
  const COLS = 13;
  const ROWS = 11;
  const PLATFORM_ROWS = [1, 4, 7, 10];
  const LADDER_COLS = [2, 6, 10];
  const START = { col: 6, row: 10 };
  const PLAYER_INTERVAL = 0.14;
  const ENEMY_BASE_INTERVAL = 0.5;
  const MAX_LEVEL = 3;
  const START_LIVES = 3;
  const START_PEPPER = 3;
  const MAX_PEPPER = 5;
  const PEPPER_STUN = 3;
  const INVULNERABLE = 2;
  const MAX_LOG = 30;

  const INGREDIENTS = [
    { type: 'bunTop', nameKey: 'burger.ingredient.bunTop', col: 3, row: 1 },
    { type: 'lettuce', nameKey: 'burger.ingredient.lettuce', col: 8, row: 1 },
    { type: 'patty', nameKey: 'burger.ingredient.patty', col: 5, row: 4 },
    { type: 'bunBottom', nameKey: 'burger.ingredient.bunBottom', col: 11, row: 7 }
  ];

  const ENEMY_TYPES = [
    { type: 'hotdog', nameKey: 'burger.enemy.hotdog', color: '#e08b4f' },
    { type: 'pickle', nameKey: 'burger.enemy.pickle', color: '#8ce99a' },
    { type: 'egg', nameKey: 'burger.enemy.egg', color: '#f7f1e3' }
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

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      level: 1,
      maxLevel: MAX_LEVEL,
      score: 0,
      lives: START_LIVES,
      pepper: START_PEPPER,
      time: 0,
      player: {
        col: START.col,
        row: START.row,
        dirX: 0,
        dirY: -1,
        moveDirX: 0,
        moveDirY: 0,
        moveTimer: 0,
        invulnerable: 0
      },
      enemies: [],
      ingredients: [],
      pepperCooldown: 0,
      log: []
    };
    resetIngredients(state);
    return state;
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

  function inBounds(col, row) {
    return col >= 0 && col < COLS && row >= 0 && row < ROWS;
  }

  function isPlatform(row) {
    return PLATFORM_ROWS.includes(row);
  }

  function isLadder(col, row) {
    return LADDER_COLS.includes(col) && row >= 1 && row <= 10;
  }

  function isWalkable(col, row) {
    return inBounds(col, row) && (isPlatform(row) || isLadder(col, row));
  }

  function resetIngredients(state) {
    state.ingredients = INGREDIENTS.map((ingredient, index) => ({
      id: `ingredient-${state.level}-${index}`,
      type: ingredient.type,
      nameKey: ingredient.nameKey,
      col: ingredient.col,
      row: ingredient.row,
      done: false,
      drop: 0
    }));
  }

  function spawnEnemies(state) {
    const count = 1 + state.level;
    state.enemies = [];
    for (let index = 0; index < count; index += 1) {
      const template = ENEMY_TYPES[(state.level + index) % ENEMY_TYPES.length];
      const spawn = [
        { col: 2, row: 1 },
        { col: 10, row: 1 },
        { col: 6, row: 1 },
        { col: 4, row: 1 }
      ][index % 4];
      state.enemies.push({
        id: `enemy-${state.level}-${index}`,
        type: template.type,
        nameKey: template.nameKey,
        color: template.color,
        col: spawn.col,
        row: spawn.row,
        moveTimer: state.rng(),
        stun: 0,
        squash: 0
      });
    }
  }

  function startLevel(state, level) {
    state.level = level;
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.dirX = 0;
    state.player.dirY = -1;
    state.player.moveDirX = 0;
    state.player.moveDirY = 0;
    state.player.moveTimer = 0;
    state.player.invulnerable = 1.4;
    state.pepperCooldown = 0;
    resetIngredients(state);
    spawnEnemies(state);
    pushLog(state, 'burger.levelStart', { level, enemies: state.enemies.length }, 'system');
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.level = 1;
    state.score = 0;
    state.lives = START_LIVES;
    state.pepper = START_PEPPER;
    state.time = 0;
    state.log = [];
    pushLog(state, 'burger.intro', {}, 'system');
    startLevel(state, 1);
    return state.log.slice();
  }

  function setDirection(state, dx, dy) {
    if (state.phase !== 'playing') {
      return false;
    }
    if (!dx && !dy) {
      return false;
    }
    const wasIdle = !state.player.moveDirX && !state.player.moveDirY;
    state.player.moveDirX = Math.sign(dx);
    state.player.moveDirY = Math.sign(dy);
    if (wasIdle) {
      // Take the first step on the next tick instead of after a full interval.
      state.player.moveTimer = PLAYER_INTERVAL;
    }
    return true;
  }

  function clearDirection(state) {
    state.player.moveDirX = 0;
    state.player.moveDirY = 0;
  }

  function nextPlatformRow(row) {
    for (let index = 0; index < PLATFORM_ROWS.length; index += 1) {
      if (PLATFORM_ROWS[index] > row) {
        return PLATFORM_ROWS[index];
      }
    }
    return null;
  }

  function allIngredientsDone(state) {
    return state.ingredients.every((ingredient) => ingredient.done);
  }

  function completeLevel(state) {
    const bonus = 500 * state.level;
    state.score += bonus;
    state.pepper = Math.min(MAX_PEPPER, state.pepper + 1);
    pushLog(state, 'burger.levelClear', { level: state.level, bonus }, 'good');
    if (state.level >= MAX_LEVEL) {
      state.phase = 'won';
      state.score += 1000 + state.lives * 200;
      pushLog(state, 'burger.matchWon', { score: state.score }, 'good');
      return [{ type: 'matchEnd', won: true, score: state.score }];
    }
    startLevel(state, state.level + 1);
    return [
      { type: 'levelClear', level: state.level - 1, bonus },
      { type: 'levelStart', level: state.level }
    ];
  }

  function dropIngredient(state, ingredient) {
    const target = nextPlatformRow(ingredient.row);
    if (!target) {
      return [];
    }
    ingredient.row = target;
    ingredient.drop += 1;
    const events = [];
    let points = 100;
    if (target === PLATFORM_ROWS[PLATFORM_ROWS.length - 1]) {
      ingredient.done = true;
      points += 200;
      state.score += points;
      pushLog(state, 'burger.plate', {
        ingredient: ingredient.nameKey,
        points
      }, 'good');
      events.push({
        type: 'plate',
        ingredient: ingredient.type,
        col: ingredient.col,
        row: target,
        points
      });
    } else {
      state.score += points;
      pushLog(state, 'burger.drop', {
        ingredient: ingredient.nameKey,
        points
      }, 'good');
      events.push({
        type: 'drop',
        ingredient: ingredient.type,
        col: ingredient.col,
        row: target,
        points
      });
    }
    const squashed = state.enemies.filter((enemy) => (
      enemy.col === ingredient.col && enemy.row === target
    ));
    if (squashed.length) {
      const bonus = 150 * squashed.length;
      squashed.forEach((enemy) => {
        enemy.stun = Math.max(enemy.stun, PEPPER_STUN + 1);
        enemy.squash = 1.2;
      });
      state.score += bonus;
      pushLog(state, 'burger.squash', {
        count: squashed.length,
        points: bonus
      }, 'good');
      events.push({
        type: 'squash',
        ingredient: ingredient.type,
        col: ingredient.col,
        row: target,
        count: squashed.length,
        points: bonus
      });
    }
    if (allIngredientsDone(state)) {
      events.push(...completeLevel(state));
    }
    return events;
  }

  function tryMovePlayer(state, dx, dy) {
    if (!dx && !dy) {
      return false;
    }
    if (dx && dy) {
      return false;
    }
    const nextCol = state.player.col + dx;
    const nextRow = state.player.row + dy;
    if (!isWalkable(nextCol, nextRow)) {
      return false;
    }
    const enemy = state.enemies.find((entry) => entry.col === nextCol && entry.row === nextRow);
    if (enemy && state.player.invulnerable <= 0) {
      hitPlayer(state);
      return false;
    }
    state.player.col = nextCol;
    state.player.row = nextRow;
    state.player.dirX = dx;
    state.player.dirY = dy;
    const ingredient = state.ingredients.find((entry) => (
      !entry.done && entry.col === nextCol && entry.row === nextRow
    ));
    if (ingredient) {
      return dropIngredient(state, ingredient);
    }
    return [];
  }

  function hitPlayer(state) {
    if (state.player.invulnerable > 0 || state.phase !== 'playing') {
      return;
    }
    state.lives -= 1;
    state.player.invulnerable = INVULNERABLE;
    state.player.col = START.col;
    state.player.row = START.row;
    state.player.moveTimer = 0;
    state.player.moveDirX = 0;
    state.player.moveDirY = 0;
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'burger.matchLost', { score: state.score }, 'bad');
      return;
    }
    pushLog(state, 'burger.hit', {}, 'bad');
  }

  function pepperSpray(state) {
    if (state.phase !== 'playing' || state.pepperCooldown > 0) {
      return { ok: false, stunned: 0 };
    }
    if (state.pepper <= 0) {
      pushLog(state, 'burger.noPepper', {}, 'error');
      return { ok: false, stunned: 0, empty: true };
    }
    state.pepper -= 1;
    state.pepperCooldown = 0.35;
    const dx = state.player.dirX;
    const dy = state.player.dirY;
    const cells = [];
    for (let distance = 1; distance <= 2; distance += 1) {
      const col = state.player.col + dx * distance;
      const row = state.player.row + dy * distance;
      if (!isWalkable(col, row)) {
        break;
      }
      cells.push({ col, row });
    }
    let stunned = 0;
    state.enemies.forEach((enemy) => {
      if (cells.some((cell) => cell.col === enemy.col && cell.row === enemy.row)) {
        enemy.stun = PEPPER_STUN;
        stunned += 1;
      }
    });
    pushLog(state, 'burger.pepperLog', { count: stunned, cells: cells.length }, 'good');
    return { ok: true, stunned, cells };
  }

  function bfsStep(state, enemy, ignoreEnemies) {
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
        if (!isWalkable(col, row) || seen.has(key)) {
          return;
        }
        if (!ignoreEnemies && state.enemies.some((other) => (
          other !== enemy && other.col === col && other.row === row
        ))) {
          return;
        }
        seen.add(key);
        queue.push({
          col,
          row,
          first: current.first || { dx, dy }
        });
      });
    }
    return null;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    state.time += step;
    state.player.invulnerable = Math.max(0, state.player.invulnerable - step);
    state.pepperCooldown = Math.max(0, state.pepperCooldown - step);
    const events = [];

    if (state.player.moveDirX || state.player.moveDirY) {
      state.player.moveTimer += step;
      let guard = 0;
      while (state.player.moveTimer >= PLAYER_INTERVAL && guard < 4) {
        state.player.moveTimer -= PLAYER_INTERVAL;
        const moved = tryMovePlayer(state, state.player.moveDirX, state.player.moveDirY);
        if (Array.isArray(moved) && moved.length) {
          events.push(...moved);
        }
        if (state.phase !== 'playing') {
          if (state.phase === 'lost') {
            events.push({ type: 'matchEnd', won: false, score: state.score });
          }
          return events;
        }
        guard += 1;
        if (!moved) {
          state.player.moveTimer = 0;
          break;
        }
      }
    } else {
      state.player.moveTimer = 0;
    }

    const interval = Math.max(0.36, ENEMY_BASE_INTERVAL - (state.level - 1) * 0.04);
    state.enemies.forEach((enemy) => {
      if (state.phase !== 'playing') {
        return;
      }
      enemy.stun = Math.max(0, enemy.stun - step);
      enemy.squash = Math.max(0, (enemy.squash || 0) - step);
      if (enemy.stun > 0) {
        return;
      }
      enemy.moveTimer += step;
      if (enemy.moveTimer < interval) {
        return;
      }
      enemy.moveTimer = 0;
      const next = bfsStep(state, enemy, false) || bfsStep(state, enemy, true);
      if (next) {
        enemy.col += next.dx;
        enemy.row += next.dy;
      }
      if (enemy.col === state.player.col && enemy.row === state.player.row) {
        hitPlayer(state);
      }
    });

    if (state.phase === 'lost') {
      events.push({ type: 'matchEnd', won: false, score: state.score });
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      level: state.level,
      maxLevel: state.maxLevel,
      score: state.score,
      lives: state.lives,
      pepper: state.pepper,
      time: state.time,
      player: { ...state.player },
      enemies: state.enemies.map((enemy) => ({ ...enemy })),
      ingredients: state.ingredients.map((ingredient) => ({ ...ingredient })),
      pepperCooldown: state.pepperCooldown,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      })),
      done: state.ingredients.filter((ingredient) => ingredient.done).length
    };
  }

  window.BurgerTimeCore = {
    COLS,
    ROWS,
    PLATFORM_ROWS,
    LADDER_COLS,
    START,
    PLAYER_INTERVAL,
    ENEMY_BASE_INTERVAL,
    MAX_LEVEL,
    START_LIVES,
    START_PEPPER,
    MAX_PEPPER,
    PEPPER_STUN,
    INGREDIENTS,
    ENEMY_TYPES,
    create,
    start,
    setDirection,
    clearDirection,
    pepperSpray,
    update,
    counts,
    isWalkable
  };
})();
