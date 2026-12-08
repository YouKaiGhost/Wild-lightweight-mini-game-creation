(function () {
  // Tron v0.1: two light cycles, one grid, first to two round wins.
  const COLS = 19;
  const ROWS = 13;
  const TARGET_WINS = 2;
  const MOVE_INTERVAL = 0.13;
  const START_DELAY = 1.15;
  const ROUND_DELAY = 1.6;
  const MAX_LOG = 24;
  const TRAIL_PLAYER = 1;
  const TRAIL_AI = 2;

  const DIRS = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0]
  ];

  const START = {
    player: { x: 3, y: 6, dirX: 1, dirY: 0 },
    ai: { x: 15, y: 6, dirX: -1, dirY: 0 }
  };

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function emptyGrid(value) {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(value));
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    return {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      round: 1,
      targetWins: TARGET_WINS,
      playerWins: 0,
      aiWins: 0,
      score: 0,
      time: 0,
      trails: emptyGrid(0),
      player: {
        x: START.player.x,
        y: START.player.y,
        dirX: START.player.dirX,
        dirY: START.player.dirY,
        nextDirX: START.player.dirX,
        nextDirY: START.player.dirY,
        alive: true
      },
      ai: {
        x: START.ai.x,
        y: START.ai.y,
        dirX: START.ai.dirX,
        dirY: START.ai.dirY,
        alive: true
      },
      moveTimer: 0,
      startDelay: 0,
      roundDelay: 0,
      roundResult: '',
      log: []
    };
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

  function inBounds(x, y) {
    return x >= 0 && x < COLS && y >= 0 && y < ROWS;
  }

  function resetRound(state) {
    state.trails = emptyGrid(0);
    state.player = {
      x: START.player.x,
      y: START.player.y,
      dirX: START.player.dirX,
      dirY: START.player.dirY,
      nextDirX: START.player.dirX,
      nextDirY: START.player.dirY,
      alive: true
    };
    state.ai = {
      x: START.ai.x,
      y: START.ai.y,
      dirX: START.ai.dirX,
      dirY: START.ai.dirY,
      alive: true
    };
    state.moveTimer = 0;
    state.startDelay = START_DELAY;
    state.roundDelay = 0;
    state.roundResult = '';
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.round = 1;
    state.playerWins = 0;
    state.aiWins = 0;
    state.score = 0;
    state.time = 0;
    state.log = [];
    resetRound(state);
    pushLog(state, 'tron.intro', {}, 'system');
    pushLog(state, 'tron.roundStart', { round: state.round }, 'system');
    return state.log.slice();
  }

  function setDirection(state, dx, dy) {
    if (state.phase !== 'playing' || state.startDelay < 0 || state.roundDelay > 0) {
      return false;
    }
    if (!dx && !dy) {
      return false;
    }
    if (dx === -state.player.dirX && dy === -state.player.dirY) {
      return false;
    }
    state.player.nextDirX = dx;
    state.player.nextDirY = dy;
    return true;
  }

  function chooseAiDirection(state) {
    const options = [];
    const reverseX = -state.ai.dirX;
    const reverseY = -state.ai.dirY;
    DIRS.forEach(([dx, dy]) => {
      if (dx === reverseX && dy === reverseY) {
        return;
      }
      const nx = state.ai.x + dx;
      const ny = state.ai.y + dy;
      if (
        !inBounds(nx, ny) ||
        state.trails[ny][nx] !== 0 ||
        (nx === state.player.x && ny === state.player.y)
      ) {
        return;
      }
      options.push({ dx, dy, nx, ny });
    });
    if (!options.length) {
      return { dx: state.ai.dirX, dy: state.ai.dirY };
    }
    const mistakeChance = Math.max(0.06, 0.25 - state.round * 0.045);
    if (state.rng() < mistakeChance) {
      const pick = options[Math.floor(state.rng() * options.length)];
      return { dx: pick.dx, dy: pick.dy };
    }
    const scored = options.map((option) => ({
      ...option,
      space: openSpace(state, option.nx, option.ny)
    }));
    scored.sort((a, b) => {
      if (b.space !== a.space) {
        return b.space - a.space;
      }
      return state.rng() - 0.5;
    });
    return { dx: scored[0].dx, dy: scored[0].dy };
  }

  function openSpace(state, startX, startY) {
    const queue = [[startX, startY]];
    const seen = new Set([`${startX},${startY}`]);
    let count = 0;
    while (queue.length && count < 160) {
      const [x, y] = queue.pop();
      count += 1;
      DIRS.forEach(([dx, dy]) => {
        const nx = x + dx;
        const ny = y + dy;
        const key = `${nx},${ny}`;
        if (
          inBounds(nx, ny) &&
          !seen.has(key) &&
          state.trails[ny][nx] === 0 &&
          !(nx === state.player.x && ny === state.player.y) &&
          !(nx === state.ai.x && ny === state.ai.y)
        ) {
          seen.add(key);
          queue.push([nx, ny]);
        }
      });
    }
    return count;
  }

  function endRound(state, result, crashes) {
    state.roundResult = result;
    state.roundDelay = ROUND_DELAY;
    if (result === 'player') {
      state.playerWins += 1;
      state.score += 500;
      state.player.alive = true;
      state.ai.alive = false;
      pushLog(state, 'tron.roundWon', { round: state.round, points: 500 }, 'good');
    } else if (result === 'ai') {
      state.aiWins += 1;
      state.player.alive = false;
      state.ai.alive = true;
      pushLog(state, 'tron.roundLost', { round: state.round }, 'bad');
    } else {
      state.player.alive = false;
      state.ai.alive = false;
      pushLog(state, 'tron.roundDraw', { round: state.round }, 'bad');
    }
    return {
      type: 'roundEnd',
      result,
      crashes
    };
  }

  function stepRound(state) {
    if (state.phase !== 'playing' || state.startDelay > 0 || state.roundDelay > 0) {
      return [];
    }

    const player = state.player;
    if (
      !(player.nextDirX === -player.dirX && player.nextDirY === -player.dirY)
    ) {
      player.dirX = player.nextDirX;
      player.dirY = player.nextDirY;
    }

    const aiDir = chooseAiDirection(state);
    state.ai.dirX = aiDir.dx;
    state.ai.dirY = aiDir.dy;

    const pNext = { x: player.x + player.dirX, y: player.y + player.dirY };
    const aNext = { x: state.ai.x + state.ai.dirX, y: state.ai.y + state.ai.dirY };

    const pOut = !inBounds(pNext.x, pNext.y);
    const aOut = !inBounds(aNext.x, aNext.y);
    const pTrail = !pOut && state.trails[pNext.y][pNext.x] !== 0;
    const aTrail = !aOut && state.trails[aNext.y][aNext.x] !== 0;
    const pSame = pNext.x === aNext.x && pNext.y === aNext.y;
    const pHead = pNext.x === state.ai.x && pNext.y === state.ai.y;
    const aHead = aNext.x === player.x && aNext.y === player.y;

    const pCrash = pOut || pTrail || pSame || pHead;
    const aCrash = aOut || aTrail || pSame || aHead;

    if (pCrash || aCrash) {
      const crashes = [];
      if (pCrash) {
        crashes.push({
          owner: 'player',
          x: Math.max(0, Math.min(COLS - 1, pNext.x)),
          y: Math.max(0, Math.min(ROWS - 1, pNext.y))
        });
      }
      if (aCrash) {
        crashes.push({
          owner: 'ai',
          x: Math.max(0, Math.min(COLS - 1, aNext.x)),
          y: Math.max(0, Math.min(ROWS - 1, aNext.y))
        });
      }
      const result = pCrash && aCrash ? 'draw' : (pCrash ? 'ai' : 'player');
      return [endRound(state, result, crashes)];
    }

    state.trails[player.y][player.x] = TRAIL_PLAYER;
    state.trails[state.ai.y][state.ai.x] = TRAIL_AI;
    player.x = pNext.x;
    player.y = pNext.y;
    state.ai.x = aNext.x;
    state.ai.y = aNext.y;
    return [];
  }

  function finishRoundDelay(state) {
    const events = [];
    if (state.playerWins >= TARGET_WINS) {
      state.phase = 'won';
      state.score += 1500;
      pushLog(state, 'tron.matchWon', { score: state.score }, 'good');
      events.push({ type: 'matchEnd', won: true, score: state.score });
      return events;
    }
    if (state.aiWins >= TARGET_WINS) {
      state.phase = 'lost';
      pushLog(state, 'tron.matchLost', { score: state.score }, 'bad');
      events.push({ type: 'matchEnd', won: false, score: state.score });
      return events;
    }
    state.round += 1;
    resetRound(state);
    pushLog(state, 'tron.roundStart', { round: state.round }, 'system');
    events.push({ type: 'roundStart', round: state.round });
    return events;
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    state.time += step;
    const events = [];
    if (state.startDelay > 0) {
      state.startDelay -= step;
      if (state.startDelay <= 0) {
        state.startDelay = 0;
        events.push({ type: 'go', round: state.round });
      }
      return events;
    }
    if (state.roundDelay > 0) {
      state.roundDelay -= step;
      if (state.roundDelay <= 0) {
        state.roundDelay = 0;
        events.push(...finishRoundDelay(state));
      }
      return events;
    }
    state.moveTimer += step;
    let guard = 0;
    while (state.moveTimer >= MOVE_INTERVAL && state.roundDelay <= 0 && guard < 8) {
      state.moveTimer -= MOVE_INTERVAL;
      const stepEvents = stepRound(state);
      if (stepEvents.length) {
        events.push(...stepEvents);
      }
      if (state.roundDelay > 0) {
        state.moveTimer = 0;
        break;
      }
      guard += 1;
    }
    return events;
  }

  function counts(state) {
    return {
      phase: state.phase,
      round: state.round,
      targetWins: state.targetWins,
      playerWins: state.playerWins,
      aiWins: state.aiWins,
      score: state.score,
      time: state.time,
      trails: state.trails.map((row) => row.slice()),
      player: { ...state.player },
      ai: { ...state.ai },
      moveTimer: state.moveTimer,
      startDelay: state.startDelay,
      roundDelay: state.roundDelay,
      roundResult: state.roundResult,
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.TronCore = {
    COLS,
    ROWS,
    TARGET_WINS,
    MOVE_INTERVAL,
    START_DELAY,
    ROUND_DELAY,
    TRAIL_PLAYER,
    TRAIL_AI,
    DIRS,
    create,
    start,
    setDirection,
    update,
    counts,
    openSpace
  };
})();
