(function () {
  // Tank v0.1: a 15x15 maze duel with one bouncing shell per tank and first-to-three scoring. No DOM.
  const SIZE = 15;
  const WIN_SCORE = 3;
  const MOVE_DELAY = 0.13;
  const AI_MOVE_DELAY = 0.16;
  const AI_THINK_DELAY = 0.22;
  const SHELL_SPEED = 9;
  const SHELL_LIFE = 3.2;
  const MAX_BOUNCES = 2;
  const MAZE = [
    '###############',
    '#.............#',
    '#.###.###.###.#',
    '#.#.......#...#',
    '#.#.#####.#.#.#',
    '#...#...#...#.#',
    '###...#.#.#.###',
    '#...#...#...#.#',
    '#.#.#####.#.#.#',
    '#.#.......#...#',
    '#.###.###.###.#',
    '#.............#',
    '#.###.#.#.###.#',
    '#.............#',
    '###############'
  ];
  const DIRECTIONS = {
    up: { dr: -1, dc: 0 },
    down: { dr: 1, dc: 0 },
    left: { dr: 0, dc: -1 },
    right: { dr: 0, dc: 1 }
  };
  const DIR_NAMES = ['up', 'down', 'left', 'right'];

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function wallAt(row, col) {
    if (row < 0 || row >= SIZE || col < 0 || col >= SIZE) {
      return true;
    }
    return MAZE[row][col] === '#';
  }

  function makeTank(row, col, dir) {
    return {
      row,
      col,
      dir,
      moveCooldown: 0,
      shellCooldown: 0,
      thinkTimer: 0
    };
  }

  function resetPositions(state) {
    state.player = makeTank(13, 7, 'up');
    state.ai = makeTank(1, 7, 'down');
    state.shells = [];
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    const state = {
      seed: actualSeed,
      phase: 'ready',
      player: makeTank(13, 7, 'up'),
      ai: makeTank(1, 7, 'down'),
      shells: [],
      playerScore: 0,
      aiScore: 0,
      round: 1,
      timer: 0,
      winner: '',
      lastHit: null,
      rng: makeRng(actualSeed)
    };
    return state;
  }

  function startMatch(state) {
    state.phase = 'playing';
    state.playerScore = 0;
    state.aiScore = 0;
    state.round = 1;
    state.timer = 0;
    state.winner = '';
    state.lastHit = null;
    resetPositions(state);
    return { ok: true, events: [{ type: 'start' }] };
  }

  function sameCell(a, b) {
    return a.row === b.row && a.col === b.col;
  }

  function tryMove(state, tank, dir, other) {
    if (!DIRECTIONS[dir] || tank.moveCooldown > 0) {
      return false;
    }
    tank.dir = dir;
    const { dr, dc } = DIRECTIONS[dir];
    const row = tank.row + dr;
    const col = tank.col + dc;
    if (wallAt(row, col) || (other && other.row === row && other.col === col)) {
      tank.moveCooldown = 0.06;
      return false;
    }
    tank.row = row;
    tank.col = col;
    tank.moveCooldown = tank === state.player ? MOVE_DELAY : AI_MOVE_DELAY;
    return true;
  }

  function activeShell(state, owner) {
    return state.shells.some((shell) => shell.owner === owner);
  }

  function fireShell(state, tank, owner) {
    if (tank.shellCooldown > 0 || activeShell(state, owner)) {
      return false;
    }
    const { dr, dc } = DIRECTIONS[tank.dir];
    const shell = {
      x: tank.col + dc * 0.42,
      y: tank.row + dr * 0.42,
      vx: dc * SHELL_SPEED,
      vy: dr * SHELL_SPEED,
      owner,
      bounces: MAX_BOUNCES,
      age: 0
    };
    state.shells.push(shell);
    tank.shellCooldown = 0.35;
    return true;
  }

  function lineOfSight(state, from, to) {
    if (from.row !== to.row && from.col !== to.col) {
      return false;
    }
    const dr = Math.sign(to.row - from.row);
    const dc = Math.sign(to.col - from.col);
    let row = from.row + dr;
    let col = from.col + dc;
    while (row !== to.row || col !== to.col) {
      if (wallAt(row, col)) {
        return false;
      }
      row += dr;
      col += dc;
    }
    return true;
  }

  function directionTo(from, to) {
    if (from.row === to.row) {
      return to.col < from.col ? 'left' : 'right';
    }
    if (from.col === to.col) {
      return to.row < from.row ? 'up' : 'down';
    }
    return '';
  }

  function pathDirection(state, from, to) {
    if (from.row === to.row && from.col === to.col) {
      return '';
    }
    const startKey = `${from.row},${from.col}`;
    const targetKey = `${to.row},${to.col}`;
    const queue = [[from.row, from.col]];
    const previous = new Map([[startKey, null]]);
    while (queue.length > 0) {
      const [row, col] = queue.shift();
      if (`${row},${col}` === targetKey) {
        let current = targetKey;
        let parent = previous.get(current);
        while (parent && parent !== startKey) {
          current = parent;
          parent = previous.get(current);
        }
        const [firstRow, firstCol] = current.split(',').map(Number);
        return directionTo(from, { row: firstRow, col: firstCol });
      }
      for (let index = 0; index < DIR_NAMES.length; index += 1) {
        const dir = DIR_NAMES[index];
        const { dr, dc } = DIRECTIONS[dir];
        const nextRow = row + dr;
        const nextCol = col + dc;
        const key = `${nextRow},${nextCol}`;
        if (wallAt(nextRow, nextCol) || previous.has(key)) {
          continue;
        }
        previous.set(key, `${row},${col}`);
        queue.push([nextRow, nextCol]);
      }
    }
    return '';
  }

  function aiThink(state) {
    const ai = state.ai;
    const player = state.player;
    const aligned = lineOfSight(state, ai, player);
    if (aligned) {
      const dir = directionTo(ai, player);
      if (dir) {
        ai.dir = dir;
      }
      if (ai.shellCooldown <= 0 && !activeShell(state, 'ai')) {
        fireShell(state, ai, 'ai');
      }
    } else if (ai.shellCooldown <= 0 && !activeShell(state, 'ai') && state.rng() < 0.14) {
      fireShell(state, ai, 'ai');
    }

    const next = pathDirection(state, ai, player);
    if (next) {
      ai.dir = next;
      tryMove(state, ai, next, player);
    } else {
      const open = DIR_NAMES.filter((dir) => {
        const { dr, dc } = DIRECTIONS[dir];
        return !wallAt(ai.row + dr, ai.col + dc)
          && !(player.row === ai.row + dr && player.col === ai.col + dc);
      });
      if (open.length > 0) {
        const dir = open[Math.floor(state.rng() * open.length)];
        ai.dir = dir;
        tryMove(state, ai, dir, player);
      }
    }
  }

  function shellHitsTank(shell, tank) {
    return Math.abs(shell.x - tank.col) < 0.58 && Math.abs(shell.y - tank.row) < 0.58;
  }

  function scoreHit(state, owner, shell, events) {
    const hitPlayer = owner === 'player';
    const target = hitPlayer ? state.ai : state.player;
    state.lastHit = {
      owner,
      x: target.col,
      y: target.row
    };
    if (hitPlayer) {
      state.playerScore += 1;
    } else {
      state.aiScore += 1;
    }
    state.shells = [];
    events.push({
      type: hitPlayer ? 'playerHit' : 'aiHit',
      x: target.col,
      y: target.row,
      playerScore: state.playerScore,
      aiScore: state.aiScore
    });
    if (state.playerScore >= WIN_SCORE || state.aiScore >= WIN_SCORE) {
      state.phase = 'matchOver';
      state.winner = state.playerScore >= WIN_SCORE ? 'player' : 'ai';
      state.timer = 0;
      events.push({
        type: 'matchOver',
        winner: state.winner,
        playerScore: state.playerScore,
        aiScore: state.aiScore
      });
    } else {
      state.phase = 'roundOver';
      state.timer = 1.25;
      events.push({ type: 'roundOver' });
    }
  }

  function updateShells(state, dt, events) {
    const survivors = [];
    state.shells.forEach((shell) => {
      if (state.phase !== 'playing') {
        return;
      }
      shell.age += dt;
      if (shell.age > SHELL_LIFE) {
        return;
      }
      const nextX = shell.x + shell.vx * dt;
      if (wallAt(Math.round(shell.y), Math.round(nextX))) {
        shell.vx = -shell.vx;
        shell.bounces -= 1;
      } else {
        shell.x = nextX;
      }
      const nextY = shell.y + shell.vy * dt;
      if (wallAt(Math.round(nextY), Math.round(shell.x))) {
        shell.vy = -shell.vy;
        shell.bounces -= 1;
      } else {
        shell.y = nextY;
      }
      if (shell.bounces < 0) {
        return;
      }
      if (shell.owner === 'player' && shellHitsTank(shell, state.ai)) {
        scoreHit(state, 'player', shell, events);
        return;
      }
      if (shell.owner === 'ai' && shellHitsTank(shell, state.player)) {
        scoreHit(state, 'ai', shell, events);
        return;
      }
      survivors.push(shell);
    });
    if (state.phase === 'playing') {
      state.shells = survivors;
    }
  }

  function update(state, dt, input) {
    const events = [];
    if (state.phase === 'ready' || state.phase === 'matchOver') {
      return { events, phase: state.phase };
    }
    const step = Math.min(dt, 0.05);
    if (state.phase === 'roundOver') {
      state.timer -= step;
      if (state.timer <= 0) {
        state.round += 1;
        resetPositions(state);
        state.phase = 'playing';
        events.push({ type: 'roundStart', round: state.round });
      }
      return { events, phase: state.phase };
    }

    state.player.moveCooldown = Math.max(0, state.player.moveCooldown - step);
    state.player.shellCooldown = Math.max(0, state.player.shellCooldown - step);
    state.ai.moveCooldown = Math.max(0, state.ai.moveCooldown - step);
    state.ai.shellCooldown = Math.max(0, state.ai.shellCooldown - step);

    let playerDir = '';
    if (input && input.up) {
      playerDir = 'up';
    } else if (input && input.down) {
      playerDir = 'down';
    } else if (input && input.left) {
      playerDir = 'left';
    } else if (input && input.right) {
      playerDir = 'right';
    }
    if (playerDir) {
      state.player.dir = playerDir;
      tryMove(state, state.player, playerDir, state.ai);
    }
    if (input && input.fire) {
      if (fireShell(state, state.player, 'player')) {
        events.push({ type: 'fire', owner: 'player' });
      }
    }

    state.ai.thinkTimer -= step;
    if (state.ai.thinkTimer <= 0) {
      state.ai.thinkTimer = AI_THINK_DELAY;
      aiThink(state);
    }

    updateShells(state, step, events);
    return {
      events,
      phase: state.phase,
      shells: state.shells.length
    };
  }

  function counts(state) {
    return {
      phase: state.phase,
      winner: state.winner,
      playerScore: state.playerScore,
      aiScore: state.aiScore,
      round: state.round,
      shells: state.shells.length,
      player: { row: state.player.row, col: state.player.col, dir: state.player.dir },
      ai: { row: state.ai.row, col: state.ai.col, dir: state.ai.dir },
      target: WIN_SCORE
    };
  }

  window.TankCore = {
    SIZE,
    WIN_SCORE,
    MAZE,
    DIRECTIONS,
    create,
    startMatch,
    update,
    counts,
    wallAt,
    lineOfSight,
    pathDirection
  };
})();
