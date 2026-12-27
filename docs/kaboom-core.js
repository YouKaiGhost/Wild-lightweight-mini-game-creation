(function () {
  const W = 720, H = 640, HEADER_H = 58, GROUND_Y = 604, BUCKET_H = 32, STACK_TOP = GROUND_Y - 3 * BUCKET_H;
  const CATCH_Y = STACK_TOP + 14, MISS_Y = GROUND_Y + 6, CATCH_HALF = 30, BUCKET_SPEED = 360, BUCKET_MIN_X = 72, BUCKET_MAX_X = 648;
  const BOMBER_Y = 170, SPAWN_Y = 204, BOMBER_MIN_X = 126, BOMBER_MAX_X = 594, BUCKET_RESTORE_STEP = 1000, START_BUCKETS = 3, MAX_BUCKETS = 3, MAX_GROUP = 8, MAX_SCORE = 999999;
  const GROUP_TABLE = [
    { bombs: 10, points: 1, speed: 150, dropEvery: 0.82, bomberSpeed: 105 },
    { bombs: 20, points: 2, speed: 170, dropEvery: 0.72, bomberSpeed: 125 },
    { bombs: 30, points: 3, speed: 190, dropEvery: 0.62, bomberSpeed: 145 },
    { bombs: 40, points: 4, speed: 210, dropEvery: 0.54, bomberSpeed: 165 },
    { bombs: 50, points: 5, speed: 230, dropEvery: 0.46, bomberSpeed: 185 },
    { bombs: 75, points: 6, speed: 250, dropEvery: 0.40, bomberSpeed: 205 },
    { bombs: 100, points: 7, speed: 270, dropEvery: 0.34, bomberSpeed: 225 },
    { bombs: 150, points: 8, speed: 290, dropEvery: 0.29, bomberSpeed: 245 }
  ];
  const GROUP_CLEAR_PAUSE = 1.0, MISS_PAUSE = 1.05, MAX_LOG = 24;
  function groupCfg(n) { return GROUP_TABLE[Math.min(n, MAX_GROUP) - 1]; }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function create(seed) {
    return {
      seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', score: 0, buckets: START_BUCKETS, bucketX: W / 2, moveX: 0,
      group: 1, groupTotal: groupCfg(1).bombs, groupPoints: groupCfg(1).points, groupCaught: 0, groupSpawned: 0, returnGroup: null,
      bomber: { x: W / 2, dir: 1, speed: groupCfg(1).bomberSpeed }, bombs: [], bombSeq: 0, dropTimer: 0, nextBucketAt: BUCKET_RESTORE_STEP,
      time: 0, won: false, reason: null, groupsCleared: 0, catches: 0, misses: 0, log: []
    };
  }
  function start(s) {
    const cfg = groupCfg(1);
    s.phase = 'playing'; s.score = 0; s.buckets = START_BUCKETS; s.bucketX = W / 2; s.moveX = 0;
    s.group = 1; s.groupTotal = cfg.bombs; s.groupPoints = cfg.points; s.groupCaught = 0; s.groupSpawned = 0; s.returnGroup = null;
    s.bomber = { x: W / 2, dir: 1, speed: cfg.bomberSpeed }; s.bombs = []; s.bombSeq = 0; s.dropTimer = 1.15; s.nextBucketAt = BUCKET_RESTORE_STEP;
    s.time = 0; s.won = false; s.reason = null; s.groupsCleared = 0; s.catches = 0; s.misses = 0; s.log = [];
    log(s, 'kaboom.intro', {}, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    if (s.phase !== 'playing') return false;
    const m = dir > 0 ? 1 : dir < 0 ? -1 : 0; if (dir !== 0 && dir !== 1 && dir !== -1 && dir !== -0) { /* numeric any sign allowed */ }
    s.moveX = m; return true;
  }
  function setMoveAxis(s, dx) { if (s.phase !== 'playing') return false; s.moveX = dx > 0 ? 1 : dx < 0 ? -1 : 0; return true; }
  function awardBuckets(s, ev) {
    while (s.score >= s.nextBucketAt) {
      const threshold = s.nextBucketAt; s.nextBucketAt += BUCKET_RESTORE_STEP;
      if (s.buckets < MAX_BUCKETS) {
        s.buckets += 1;
        log(s, 'kaboom.restore', { buckets: s.buckets, threshold }, 'good');
        ev.push({ type: 'bucketRestore', buckets: s.buckets, threshold, nextBucketAt: s.nextBucketAt });
      }
    }
  }
  function handleMiss(s, bomb, ev) {
    const oldGroup = s.group, exploded = s.bombs.map(b => ({ id: b.id, x: b.x, y: b.y, passed: b.passed }));
    s.bombs = []; s.misses += 1; s.buckets -= 1;
    let nextGroup, nextTotal, nextPoints, nextReturn;
    if (oldGroup <= 1) { nextGroup = 1; nextReturn = null; nextTotal = groupCfg(1).bombs; nextPoints = groupCfg(1).points; }
    else { nextGroup = Math.min(oldGroup - 1, MAX_GROUP); nextReturn = oldGroup; nextTotal = Math.ceil(groupCfg(nextGroup).bombs / 2); nextPoints = groupCfg(nextGroup).points; }
    s.group = nextGroup; s.groupTotal = nextTotal; s.groupPoints = nextPoints; s.returnGroup = nextReturn; s.groupCaught = 0; s.groupSpawned = 0; s.dropTimer = MISS_PAUSE;
    s.bomber.speed = groupCfg(nextGroup).bomberSpeed;
    ev.push({ type: 'miss', x: bomb.x, y: bomb.y, oldGroup, group: nextGroup, groupTotal: nextTotal, groupPoints: nextPoints, returnGroup: nextReturn, buckets: s.buckets, exploded });
    log(s, 'kaboom.miss', { buckets: s.buckets, group: nextGroup }, 'bad');
    if (s.buckets <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = 'miss'; s.moveX = 0; s.buckets = 0;
      log(s, 'kaboom.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'matchEnd', won: false, score: s.score, reason: 'miss' });
      return false;
    }
    return true;
  }
  function completeGroup(s, ev) {
    const completed = s.group, recovered = s.returnGroup != null;
    let nextGroup;
    if (recovered) { nextGroup = s.returnGroup; s.returnGroup = null; }
    else { nextGroup = Math.min(completed + 1, MAX_GROUP); }
    const cfg = groupCfg(nextGroup);
    s.group = nextGroup; s.groupTotal = cfg.bombs; s.groupPoints = cfg.points; s.groupCaught = 0; s.groupSpawned = 0; s.returnGroup = null; s.dropTimer = GROUP_CLEAR_PAUSE;
    s.bomber.speed = cfg.bomberSpeed; s.groupsCleared += 1;
    log(s, 'kaboom.groupClear', { group: completed, nextGroup, bombs: cfg.bombs, points: cfg.points }, 'good');
    ev.push({ type: 'groupClear', group: completed, nextGroup, recovered, bombs: cfg.bombs, points: cfg.points });
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], cfg = groupCfg(s.group);
    s.time += step;
    s.bucketX = Math.max(BUCKET_MIN_X, Math.min(BUCKET_MAX_X, s.bucketX + (s.moveX || 0) * BUCKET_SPEED * step));
    // Mad Bomber paces along the top ledge and bounces at the ends.
    s.bomber.x += s.bomber.dir * s.bomber.speed * step;
    if (s.bomber.x >= BOMBER_MAX_X) { s.bomber.x = BOMBER_MAX_X; s.bomber.dir = -1; } else if (s.bomber.x <= BOMBER_MIN_X) { s.bomber.x = BOMBER_MIN_X; s.bomber.dir = 1; }
    // Drop bombs while the current group still has bombs to spawn.
    s.dropTimer -= step;
    let guard = 0;
    while (s.dropTimer <= 0 && s.groupSpawned < s.groupTotal && guard < 4) {
      s.groupSpawned += 1; s.bombSeq += 1;
      s.bombs.push({ id: s.bombSeq, x: s.bomber.x, y: SPAWN_Y, passed: false });
      s.dropTimer += cfg.dropEvery; guard += 1;
    }
    // Fall, catch at the bucket rim, or pass it and fall to the roof.
    const fall = cfg.speed * step;
    let missedBomb = null;
    for (let i = s.bombs.length - 1; i >= 0; i -= 1) {
      const b = s.bombs[i]; b.y += fall;
      if (!b.passed && b.y >= CATCH_Y) {
        if (Math.abs(b.x - s.bucketX) <= CATCH_HALF) {
          s.bombs.splice(i, 1); s.score = Math.min(MAX_SCORE, s.score + cfg.points); s.groupCaught += 1; s.catches += 1;
          ev.push({ type: 'catch', id: b.id, x: b.x, y: CATCH_Y, points: cfg.points, group: s.group, score: s.score, caught: s.groupCaught, total: s.groupTotal, buckets: s.buckets });
          awardBuckets(s, ev);
          continue;
        }
        b.passed = true;
      }
      if (b.passed && b.y >= MISS_Y) { missedBomb = b; break; }
    }
    if (missedBomb) { const keep = handleMiss(s, missedBomb, ev); if (keep === false) return ev; }
    if (s.phase === 'playing' && s.groupCaught >= s.groupTotal && s.groupSpawned >= s.groupTotal && s.bombs.length === 0) completeGroup(s, ev);
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, score: s.score, buckets: s.buckets, bucketX: s.bucketX, moveX: s.moveX, group: s.group, groupTotal: s.groupTotal, groupPoints: s.groupPoints,
      groupCaught: s.groupCaught, groupSpawned: s.groupSpawned, returnGroup: s.returnGroup, bomber: Object.assign({}, s.bomber), bombs: s.bombs.map(b => Object.assign({}, b)),
      dropTimer: s.dropTimer, nextBucketAt: s.nextBucketAt, time: s.time, won: s.won, reason: s.reason, groupsCleared: s.groupsCleared, catches: s.catches, misses: s.misses,
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.KaboomCore = {
    W, H, HEADER_H, GROUND_Y, BUCKET_H, STACK_TOP, CATCH_Y, MISS_Y, CATCH_HALF, BUCKET_SPEED, BUCKET_MIN_X, BUCKET_MAX_X, BOMBER_Y, SPAWN_Y, BOMBER_MIN_X, BOMBER_MAX_X,
    BUCKET_RESTORE_STEP, START_BUCKETS, MAX_BUCKETS, MAX_GROUP, MAX_SCORE, GROUP_TABLE, GROUP_CLEAR_PAUSE, MISS_PAUSE,
    groupCfg, create, start, update, setMove, setMoveAxis, counts
  };
})();
