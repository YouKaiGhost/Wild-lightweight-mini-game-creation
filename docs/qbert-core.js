(function () {
  // Q*bert v0.1: isometric pyramid, flip every tile, avoid one descending enemy. No DOM.
  const ROWS = 7;
  const ROUNDS = 3;
  const START_LIVES = 3;
  const MOVE = {
    ul: { row: -1, col: -1 },
    ur: { row: -1, col: 0 },
    dl: { row: 1, col: 0 },
    dr: { row: 1, col: 1 }
  };

  function createTiles() {
    return Array.from({ length: ROWS }, (unused, row) => (
      Array.from({ length: row + 1 }, () => false)
    ));
  }

  function create() {
    return {
      phase: 'ready',
      round: 1,
      lives: START_LIVES,
      score: 0,
      tiles: createTiles(),
      player: { row: 0, col: 0 },
      enemy: { row: 3, col: 1 },
      enemyTimer: 1.4,
      invuln: 0,
      hopCooldown: 0,
      time: 0
    };
  }

  function valid(row, col) {
    return row >= 0 && row < ROWS && col >= 0 && col <= row;
  }

  function sameTile(a, b) {
    return a.row === b.row && a.col === b.col;
  }

  function flippedCount(state) {
    return state.tiles.reduce((total, row) => (
      total + row.filter(Boolean).length
    ), 0);
  }

  function tileCount(state) {
    return state.tiles.reduce((total, row) => total + row.length, 0);
  }

  function isComplete(state) {
    return state.tiles.every((row) => row.every(Boolean));
  }

  function resetPositions(state) {
    state.player = { row: 0, col: 0 };
    state.enemy = { row: 3, col: 1 };
    if (sameTile(state.player, state.enemy)) {
      state.enemy = { row: 4, col: 2 };
    }
  }

  function loseLife(state) {
    if (state.invuln > 0) {
      return false;
    }
    state.lives -= 1;
    state.invuln = 1.4;
    state.enemyTimer = 1.2;
    state.hopCooldown = 0;
    if (state.lives <= 0) {
      state.phase = 'over';
    } else {
      resetPositions(state);
    }
    return true;
  }

  function completeRound(state) {
    state.score += 100 * state.round;
    if (state.round >= ROUNDS) {
      state.phase = 'won';
    } else {
      state.phase = 'roundclear';
    }
  }

  function move(state, direction) {
    if (state.phase !== 'playing' && state.phase !== 'ready') {
      return { moved: false, collision: false };
    }
    if (state.hopCooldown > 0) {
      return { moved: false, collision: false };
    }
    const delta = MOVE[direction];
    if (!delta) {
      return { moved: false, collision: false };
    }
    const next = {
      row: state.player.row + delta.row,
      col: state.player.col + delta.col
    };
    if (!valid(next.row, next.col)) {
      return { moved: false, collision: false };
    }

    if (state.phase === 'ready') {
      state.phase = 'playing';
      state.enemyTimer = 1.2;
    }
    state.player = next;
    state.hopCooldown = 0.1;
    if (!state.tiles[next.row][next.col]) {
      state.tiles[next.row][next.col] = true;
      state.score += 10;
    }

    let collision = false;
    if (sameTile(state.player, state.enemy)) {
      collision = loseLife(state);
    }

    if (state.phase === 'playing' && isComplete(state)) {
      completeRound(state);
    }

    return {
      moved: true,
      collision,
      roundClear: state.phase === 'roundclear',
      won: state.phase === 'won',
      lost: state.phase === 'over'
    };
  }

  function resetEnemy(state) {
    state.enemy = { row: 3, col: 1 };
    if (sameTile(state.player, state.enemy)) {
      state.enemy = { row: 4, col: 2 };
    }
  }

  function stepEnemy(state) {
    const options = [
      { row: state.enemy.row + 1, col: state.enemy.col },
      { row: state.enemy.row + 1, col: state.enemy.col + 1 }
    ].filter((cell) => valid(cell.row, cell.col));
    if (options.length === 0) {
      resetEnemy(state);
      return;
    }
    state.enemy = options[Math.floor(Math.random() * options.length)];
    if (sameTile(state.player, state.enemy)) {
      loseLife(state);
    }
  }

  function update(state, dt) {
    if (state.phase !== 'playing') {
      return { gameOver: state.phase === 'over', roundClear: state.phase === 'roundclear' };
    }

    state.time += dt;
    state.invuln = Math.max(0, state.invuln - dt);
    state.hopCooldown = Math.max(0, state.hopCooldown - dt);
    state.enemyTimer -= dt;
    if (state.enemyTimer <= 0) {
      stepEnemy(state);
      state.enemyTimer = Math.max(0.6, 1.5 - state.round * 0.16) + Math.random() * 0.35;
    }

    if (state.phase === 'playing' && sameTile(state.player, state.enemy) && state.invuln <= 0) {
      loseLife(state);
    }

    return {
      gameOver: state.phase === 'over',
      roundClear: state.phase === 'roundclear'
    };
  }

  function nextRound(state) {
    if (state.phase !== 'roundclear') {
      return false;
    }
    state.round += 1;
    state.tiles = createTiles();
    state.player = { row: 0, col: 0 };
    state.enemy = { row: 3, col: 1 };
    if (sameTile(state.player, state.enemy)) {
      state.enemy = { row: 4, col: 2 };
    }
    state.enemyTimer = Math.max(0.8, 1.5 - state.round * 0.16);
    state.invuln = 1;
    state.hopCooldown = 0;
    state.phase = 'playing';
    return true;
  }

  window.QBertCore = {
    ROWS,
    ROUNDS,
    START_LIVES,
    create,
    move,
    update,
    nextRound,
    valid,
    sameTile,
    flippedCount,
    tileCount,
    isComplete
  };
})();
