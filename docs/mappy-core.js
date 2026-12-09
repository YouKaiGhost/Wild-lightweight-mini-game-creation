(function () {
  // Mappy v0.1: bounce between mansion floors, close doors on cats, and recover the stolen items.
  const FLOORS = [
    { y: 540, segments: [[40, 680]] },
    { y: 380, segments: [[60, 260], [320, 470], [530, 660]] },
    { y: 220, segments: [[120, 300], [380, 600]] }
  ];
  const GAPS = [
    [],
    [
      { start: 260, end: 320, center: 290 },
      { start: 470, end: 530, center: 500 }
    ],
    [
      { start: 300, end: 380, center: 340 }
    ]
  ];
  const TRAMPOLINES = [
    { floor: 0, x: 180 },
    { floor: 0, x: 560 },
    { floor: 1, x: 220 },
    { floor: 1, x: 400 },
    { floor: 1, x: 580 }
  ];
  const DOOR_SPOTS = [
    { id: 'door-0', floor: 0, x: 610 },
    { id: 'door-1', floor: 1, x: 350 },
    { id: 'door-2', floor: 2, x: 250 }
  ];
  const ITEM_SPOTS = [
    { id: 'item-0', floor: 0, x: 90, type: 'radio' },
    { id: 'item-1', floor: 0, x: 430, type: 'clock' },
    { id: 'item-2', floor: 1, x: 140, type: 'lamp' },
    { id: 'item-3', floor: 1, x: 635, type: 'painting' },
    { id: 'item-4', floor: 2, x: 170, type: 'teapot' },
    { id: 'item-5', floor: 2, x: 520, type: 'jewels' }
  ];
  const CAT_SPOTS = [
    { floor: 2, x: 150 },
    { floor: 2, x: 450 },
    { floor: 1, x: 100 },
    { floor: 1, x: 620 }
  ];
  const MAX_ROUND = 3;
  const START_LIVES = 3;
  const START_X = 360;
  const PLAYER_SPEED = 200;
  const AIR_SPEED = 160;
  const BOUNCE_TIME = 0.5;
  const FALL_TIME = 0.42;
  const CAT_BASE_SPEED = 110;
  const CAT_SPEED_STEP = 12;
  const ITEM_SCORE = 100;
  const CAT_SCORE = 150;
  const BOSS_SCORE = 300;
  const ROUND_BONUS = 400;
  const MAX_LOG = 30;

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function floorY(floor) {
    return FLOORS[floor].y;
  }

  function isWalkable(floor, x) {
    if (floor < 0 || floor >= FLOORS.length) {
      return false;
    }
    return FLOORS[floor].segments.some(([start, end]) => x >= start && x <= end);
  }

  function nearestGap(floor, x) {
    const gaps = GAPS[floor] || [];
    let best = null;
    let bestDistance = Infinity;
    gaps.forEach((gap) => {
      const distance = Math.abs(x - gap.center);
      if (distance < bestDistance) {
        best = gap;
        bestDistance = distance;
      }
    });
    return best && bestDistance <= 34 ? best : null;
  }

  function nearestTrampoline(floor, x) {
    let best = null;
    let bestDistance = Infinity;
    TRAMPOLINES.forEach((trampoline) => {
      if (trampoline.floor !== floor) {
        return;
      }
      const distance = Math.abs(x - trampoline.x);
      if (distance < bestDistance) {
        best = trampoline;
        bestDistance = distance;
      }
    });
    return best && bestDistance <= 26 ? best : null;
  }

  function nearestCatGap(floor, x) {
    const gaps = GAPS[floor] || [];
    let best = null;
    let bestDistance = Infinity;
    gaps.forEach((gap) => {
      const distance = Math.abs(x - gap.center);
      if (distance < bestDistance) {
        best = gap;
        bestDistance = distance;
      }
    });
    return best;
  }

  function crossesClosedDoor(state, floor, fromX, toX) {
    const direction = Math.sign(toX - fromX);
    if (!direction) {
      return null;
    }
    return state.doors.find((door) => {
      if (door.floor !== floor || door.open) {
        return false;
      }
      return direction > 0
        ? door.x > fromX - 8 && door.x <= toX + 8
        : door.x < fromX + 8 && door.x >= toX - 8;
    }) || null;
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

  function makeItems() {
    return ITEM_SPOTS.map((item) => ({
      ...item,
      collected: false
    }));
  }

  function makeDoors() {
    return DOOR_SPOTS.map((door) => ({
      ...door,
      open: true
    }));
  }

  function spawnCats(state) {
    const count = Math.min(CAT_SPOTS.length, 1 + state.round);
    return CAT_SPOTS.slice(0, count).map((spot, index) => {
      const boss = state.round >= 3 && index === 0;
      const spawnX = clamp(spot.x + (state.rng() - 0.5) * 24, 44, 676);
      return {
        id: `cat-${state.round}-${index}`,
        type: boss ? 'boss' : 'cat',
        floor: spot.floor,
        x: spawnX,
        y: floorY(spot.floor),
        spawnFloor: spot.floor,
        spawnX,
        dir: index % 2 === 0 ? -1 : 1,
        state: 'ground',
        targetFloor: null,
        startY: floorY(spot.floor),
        endY: floorY(spot.floor),
        startX: spot.x,
        endX: spot.x,
        progress: 0,
        duration: 0,
        speed: (boss ? CAT_BASE_SPEED + 32 : CAT_BASE_SPEED) + state.round * CAT_SPEED_STEP,
        stun: 0
      };
    });
  }

  function resetPlayer(state) {
    state.player.floor = 0;
    state.player.x = START_X;
    state.player.y = floorY(0);
    state.player.state = 'ground';
    state.player.targetFloor = null;
    state.player.progress = 0;
    state.player.duration = 0;
    state.player.startY = floorY(0);
    state.player.endY = floorY(0);
    state.player.dir = 1;
    state.player.invulnerable = 1.2;
    state.player.doorCooldown = 0;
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
      player: {
        floor: 0,
        x: START_X,
        y: floorY(0),
        state: 'ground',
        targetFloor: null,
        progress: 0,
        duration: 0,
        startY: floorY(0),
        endY: floorY(0),
        dir: 1,
        invulnerable: 0,
        doorCooldown: 0
      },
      items: makeItems(),
      cats: [],
      doors: makeDoors(),
      log: []
    };
    return state;
  }

  function startRound(state, round) {
    state.round = round;
    state.roundDelay = 0;
    state.moveX = 0;
    state.items = makeItems();
    state.doors = makeDoors();
    state.cats = spawnCats(state);
    resetPlayer(state);
    pushLog(state, 'mappy.roundStart', {
      round,
      cats: state.cats.length,
      items: state.items.length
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
    state.items = makeItems();
    state.doors = makeDoors();
    state.cats = [];
    state.log = [];
    resetPlayer(state);
    pushLog(state, 'mappy.intro', {}, 'system');
    startRound(state, 1);
    return state.log.slice();
  }

  function setMove(state, dx) {
    if (state.phase !== 'playing') {
      return false;
    }
    state.moveX = Math.sign(dx);
    if (state.moveX) {
      state.player.dir = state.moveX;
    }
    return true;
  }

  function startBounce(state, entity, isPlayer) {
    if (entity.floor >= FLOORS.length - 1) {
      return false;
    }
    entity.state = 'bounce';
    entity.targetFloor = entity.floor + 1;
    entity.startY = entity.y;
    entity.endY = floorY(entity.targetFloor);
    entity.startX = entity.x;
    entity.endX = entity.x;
    entity.progress = 0;
    entity.duration = BOUNCE_TIME;
    if (isPlayer) {
      entity.invulnerable = Math.max(entity.invulnerable, 0.1);
    }
    return true;
  }

  function startFall(state, entity, floor, x, isPlayer) {
    if (floor <= 0) {
      if (isPlayer) {
        entity.x = clamp(x, 44, 676);
        entity.floor = 0;
        entity.y = floorY(0);
        entity.state = 'ground';
      }
      return false;
    }
    entity.state = 'fall';
    entity.floor = floor;
    entity.targetFloor = floor - 1;
    entity.startY = entity.y;
    entity.endY = floorY(entity.targetFloor);
    entity.startX = entity.x;
    entity.endX = entity.x;
    entity.progress = 0;
    entity.duration = FALL_TIME;
    if (isPlayer) {
      entity.x = clamp(x, 40, 680);
    }
    return true;
  }

  function finishTransition(state, entity, isPlayer) {
    const hopping = entity.state === 'hop';
    entity.floor = entity.targetFloor;
    entity.y = floorY(entity.floor);
    if (hopping) {
      entity.x = entity.endX;
    }
    entity.progress = 0;
    entity.targetFloor = null;
    if (isWalkable(entity.floor, entity.x)) {
      entity.state = 'ground';
      return [];
    }
    if (entity.floor > 0) {
      startFall(state, entity, entity.floor, entity.x, isPlayer);
      return [];
    }
    entity.x = clamp(entity.x, 44, 676);
    entity.state = 'ground';
    return [];
  }

  function advanceTransition(state, entity, step, isPlayer) {
    if (entity.state !== 'bounce' && entity.state !== 'fall' && entity.state !== 'hop') {
      return [];
    }
    entity.progress = Math.min(1, entity.progress + step / entity.duration);
    const t = entity.progress;
    if (entity.state === 'bounce') {
      entity.y = entity.startY + (entity.endY - entity.startY) * t - Math.sin(Math.PI * t) * 38;
    } else if (entity.state === 'hop') {
      entity.x = entity.startX + (entity.endX - entity.startX) * t;
      entity.y = entity.startY - Math.sin(Math.PI * t) * 34;
    } else {
      entity.y = entity.startY + (entity.endY - entity.startY) * (t * t);
    }
    if (t >= 1) {
      return finishTransition(state, entity, isPlayer);
    }
    return [];
  }

  function startCatHop(state, cat, gap, direction) {
    cat.state = 'hop';
    cat.targetFloor = cat.floor;
    cat.startY = cat.y;
    cat.endY = cat.y;
    cat.startX = cat.x;
    cat.endX = clamp(direction > 0 ? gap.end + 12 : gap.start - 12, 44, 676);
    cat.progress = 0;
    cat.duration = 0.38;
  }

  function movePlayer(state, step) {
    const player = state.player;
    if (!state.moveX) {
      return;
    }
    const speed = player.state === 'ground' ? PLAYER_SPEED : AIR_SPEED;
    let nextX = clamp(player.x + state.moveX * speed * step, 40, 680);
    if (player.state === 'ground') {
      const door = crossesClosedDoor(state, player.floor, player.x, nextX);
      if (door) {
        const direction = Math.sign(nextX - player.x);
        const stopX = door.x - direction * 16;
        if ((direction > 0 && player.x >= stopX - 0.5) || (direction < 0 && player.x <= stopX + 0.5)) {
          return;
        }
        nextX = stopX;
      }
      if (!isWalkable(player.floor, nextX)) {
        if (player.floor > 0) {
          player.x = nextX;
          startFall(state, player, player.floor, nextX, true);
        } else {
          player.x = clamp(nextX, 44, 676);
        }
        return;
      }
    }
    player.x = nextX;
  }

  function updatePlayer(state, step) {
    const player = state.player;
    player.invulnerable = Math.max(0, player.invulnerable - step);
    player.doorCooldown = Math.max(0, player.doorCooldown - step);
    advanceTransition(state, player, step, true);
    if (state.roundDelay > 0) {
      movePlayer(state, step);
      return [];
    }
    movePlayer(state, step);
    return [];
  }

  function moveCatToward(state, cat, targetX, step, allowGap) {
    const direction = Math.sign(targetX - cat.x);
    if (!direction) {
      return;
    }
    const nextX = clamp(cat.x + direction * cat.speed * step, 40, 680);
    const door = crossesClosedDoor(state, cat.floor, cat.x, nextX);
    if (door) {
      const stopX = door.x - direction * 16;
      if ((direction > 0 && cat.x >= stopX - 0.5) || (direction < 0 && cat.x <= stopX + 0.5)) {
        cat.dir = -direction;
        return;
      }
      cat.x = stopX;
      cat.dir = -direction;
      return;
    }
    if (!allowGap && !isWalkable(cat.floor, nextX)) {
      const gap = GAPS[cat.floor].find((entry) => (
        (direction > 0 && entry.start >= cat.x && entry.start <= nextX)
        || (direction < 0 && entry.end <= cat.x && entry.end >= nextX)
      ));
      if (gap) {
        startCatHop(state, cat, gap, direction);
      } else {
        cat.x = nextX;
        cat.dir = direction;
      }
      return;
    }
    cat.x = nextX;
    cat.dir = direction;
  }

  function updateCat(state, cat, step) {
    if (cat.stun > 0) {
      cat.stun = Math.max(0, cat.stun - step);
      return;
    }
    advanceTransition(state, cat, step, false);
    if (cat.state !== 'ground') {
      return;
    }
    const targetFloor = state.player.floor;
    if (cat.floor === targetFloor) {
      moveCatToward(state, cat, state.player.x, step, false);
      return;
    }
    if (cat.floor < targetFloor) {
      const trampoline = nearestTrampoline(cat.floor, cat.x);
      if (!trampoline) {
        return;
      }
      if (Math.abs(cat.x - trampoline.x) < 8) {
        startBounce(state, cat, false);
      } else {
        moveCatToward(state, cat, trampoline.x, step, false);
      }
      return;
    }
    const gap = nearestCatGap(cat.floor, cat.x);
    if (!gap) {
      return;
    }
    if (Math.abs(cat.x - gap.center) < 8) {
      startFall(state, cat, cat.floor, cat.x, false);
    } else {
      moveCatToward(state, cat, gap.center, step, true);
    }
  }

  function resolveCatHit(state) {
    const player = state.player;
    if (player.invulnerable > 0 || player.state !== 'ground') {
      return [];
    }
    const cat = state.cats.find((entry) => (
      entry.state === 'ground'
      && entry.floor === player.floor
      && Math.abs(entry.x - player.x) < 22
    ));
    if (!cat) {
      return [];
    }
    state.lives -= 1;
    pushLog(state, 'mappy.hit', {
      lives: state.lives
    }, 'bad');
    const events = [{
      type: 'hit',
      x: player.x,
      y: player.y,
      lives: state.lives
    }];
    if (state.lives <= 0) {
      state.phase = 'lost';
      pushLog(state, 'mappy.matchLost', {
        score: state.score
      }, 'bad');
      events.push({
        type: 'matchEnd',
        won: false,
        score: state.score
      });
      return events;
    }
    resetPlayer(state);
    state.player.invulnerable = 2.2;
    state.cats.forEach((entry) => {
      entry.state = 'ground';
      entry.floor = entry.spawnFloor;
      entry.x = entry.spawnX;
      entry.y = floorY(entry.floor);
      entry.progress = 0;
      entry.targetFloor = null;
      entry.stun = 0;
    });
    return events;
  }

  function collectItems(state) {
    const player = state.player;
    if (player.state !== 'ground') {
      return [];
    }
    const events = [];
    state.items.forEach((item) => {
      if (item.collected || item.floor !== player.floor || Math.abs(item.x - player.x) >= 24) {
        return;
      }
      item.collected = true;
      state.score += ITEM_SCORE;
      pushLog(state, 'mappy.item', {
        points: ITEM_SCORE
      }, 'good');
      events.push({
        type: 'item',
        x: item.x,
        y: floorY(item.floor),
        kind: item.type,
        points: ITEM_SCORE
      });
    });
    return events;
  }

  function completeRound(state) {
    const bonus = ROUND_BONUS * state.round;
    state.score += bonus;
    state.roundDelay = 2.2;
    state.cats = [];
    state.moveX = 0;
    pushLog(state, 'mappy.roundClear', {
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
      pushLog(state, 'mappy.matchWon', {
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

  function bounce(state) {
    if (state.phase !== 'playing' || state.player.state !== 'ground' || state.roundDelay > 0) {
      return { ok: false, event: null };
    }
    const trampoline = nearestTrampoline(state.player.floor, state.player.x);
    if (!trampoline) {
      pushLog(state, 'mappy.noTrampoline', {}, 'error');
      return { ok: false, event: null };
    }
    const started = startBounce(state, state.player, true);
    if (!started) {
      return { ok: false, event: null };
    }
    const event = {
      type: 'bounce',
      x: state.player.x,
      y: state.player.y
    };
    return { ok: true, event };
  }

  function drop(state) {
    if (state.phase !== 'playing' || state.player.state !== 'ground' || state.roundDelay > 0) {
      return { ok: false, event: null };
    }
    if (state.player.floor <= 0) {
      pushLog(state, 'mappy.noGap', {}, 'error');
      return { ok: false, event: null };
    }
    const gap = nearestGap(state.player.floor, state.player.x);
    if (!gap) {
      pushLog(state, 'mappy.noGap', {}, 'error');
      return { ok: false, event: null };
    }
    state.player.x = clamp(state.player.x, gap.start + 4, gap.end - 4);
    startFall(state, state.player, state.player.floor, state.player.x, true);
    const event = {
      type: 'drop',
      x: state.player.x,
      y: floorY(state.player.floor)
    };
    return { ok: true, event };
  }

  function toggleDoor(state) {
    if (state.phase !== 'playing' || state.player.state !== 'ground' || state.roundDelay > 0) {
      return { ok: false, events: [] };
    }
    let nearest = null;
    let bestDistance = Infinity;
    state.doors.forEach((door) => {
      if (door.floor !== state.player.floor) {
        return;
      }
      const distance = Math.abs(door.x - state.player.x);
      if (distance < bestDistance) {
        nearest = door;
        bestDistance = distance;
      }
    });
    if (!nearest || bestDistance > 50) {
      pushLog(state, 'mappy.noDoor', {}, 'error');
      return { ok: false, events: [] };
    }
    if (bestDistance < 20) {
      pushLog(state, 'mappy.doorBlocked', {}, 'error');
      return { ok: false, events: [] };
    }
    nearest.open = !nearest.open;
    const events = [{
      type: 'door',
      x: nearest.x,
      y: floorY(nearest.floor),
      open: nearest.open
    }];
    if (!nearest.open) {
      const squashed = state.cats.filter((cat) => (
        cat.floor === nearest.floor
        && cat.state === 'ground'
        && Math.abs(cat.x - nearest.x) < 22
      ));
      if (squashed.length) {
        squashed.forEach((cat) => {
          const points = cat.type === 'boss' ? BOSS_SCORE : CAT_SCORE;
          state.score += points;
          state.cats = state.cats.filter((entry) => entry !== cat);
          pushLog(state, 'mappy.squash', {
            points
          }, 'good');
          events.push({
            type: 'squash',
            x: cat.x,
            y: floorY(cat.floor),
            points,
            boss: cat.type === 'boss'
          });
        });
      } else {
        pushLog(state, 'mappy.doorClosed', {}, 'system');
      }
    } else {
      pushLog(state, 'mappy.doorOpen', {}, 'system');
    }
    return { ok: true, events };
  }

  function update(state, dt) {
    if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) {
      return [];
    }
    const step = Math.min(dt, 0.1);
    state.time += step;
    const events = [];
    events.push(...updatePlayer(state, step));
    if (state.roundDelay > 0) {
      events.push(...finishRoundDelay(state, step));
      return events;
    }
    state.cats.forEach((cat) => {
      updateCat(state, cat, step);
    });
    const itemEvents = collectItems(state);
    events.push(...itemEvents);
    if (state.items.every((item) => item.collected)) {
      events.push(...completeRound(state));
      return events;
    }
    events.push(...resolveCatHit(state));
    if (state.phase !== 'playing') {
      return events;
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
      player: {
        ...state.player
      },
      items: state.items.map((item) => ({ ...item })),
      itemsLeft: state.items.filter((item) => !item.collected).length,
      cats: state.cats.map((cat) => ({ ...cat })),
      catsLeft: state.cats.length,
      doors: state.doors.map((door) => ({ ...door })),
      log: state.log.map((entry) => ({
        key: entry.key,
        values: entry.values ? { ...entry.values } : {},
        kind: entry.kind
      }))
    };
  }

  window.MappyCore = {
    FLOORS,
    GAPS,
    TRAMPOLINES,
    DOOR_SPOTS,
    ITEM_SPOTS,
    CAT_SPOTS,
    MAX_ROUND,
    START_LIVES,
    START_X,
    PLAYER_SPEED,
    AIR_SPEED,
    BOUNCE_TIME,
    FALL_TIME,
    ITEM_SCORE,
    CAT_SCORE,
    BOSS_SCORE,
    ROUND_BONUS,
    floorY,
    isWalkable,
    create,
    start,
    setMove,
    bounce,
    drop,
    toggleDoor,
    update,
    counts
  };
})();
