(function () {
  const W = 720, H = 640, HEADER_H = 58, TIME_LIMIT = 60, MAX_SPEED = 1, ACCEL = 0.42, COAST_DECEL = 0.22, STEER_SPEED = 1.95, ROAD_HALF = 1.0, CRASH_TIME = 1.3, PLAYER_DIST_PER_SPEED = 420, DIST_PER_POINT = 90, ONCOMING_SPEED = 165, CAR_LANES = [-0.55, 0.55], COLLIDE_LAT = 0.32, CAR_SPAWN_START = 2.4, CAR_SPAWN_MIN = 1.9, CAR_SPAWN_MAX = 3.2, MAX_LOG = 26;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function roadCenter(d) { return 1.4 * Math.sin(d * 0.0011) + 1.1 * Math.sin(d * 0.0006 + 1.4) + 0.35 * Math.sin(d * 0.0023 + 2.2); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function rnd(s) { s.rng = (s.rng * 1664525 + 1013904223) >>> 0; return s.rng / 4294967296; }
  function resetState(s, phase) {
    s.phase = phase || 'ready'; s.time = 0; s.timeLeft = TIME_LIMIT; s.dist = 0; s.score = 0; s.speed = 0; s.crashes = 0; s.passed = 0; s.crashTimer = 0; s.crashReason = null; s.streak = 0; s.carSeq = 0; s.spawnTimer = CAR_SPAWN_START; s.cars = []; s.pendingEvents = []; s.input = { left: false, right: false, gas: false };
    s.playerX = roadCenter(0); s.roadOffset = 0;
  }
  function create(seed) {
    const base = Number.isFinite(seed) ? (seed >>> 0) : 1976; const s = { initialSeed: base || 1976, rng: base || 1976, log: [] };
    resetState(s, 'ready'); s.rng = s.initialSeed; s.log = []; return s;
  }
  function start(s) {
    const seed = s.initialSeed; resetState(s, 'playing'); s.rng = seed; s.log = [];
    addLog(s, 'night.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, input) {
    if (s.phase !== 'playing') return false;
    const v = { left: false, right: false, gas: false };
    if (typeof input === 'string') { if (input === 'left') v.left = true; else if (input === 'right') v.right = true; else if (input === 'gas') v.gas = true; }
    else if (input && typeof input === 'object') { v.left = !!input.left; v.right = !!input.right; v.gas = !!input.gas; }
    s.input = v; return true;
  }
  function spawnCar(s) {
    s.carSeq += 1; const lane = CAR_LANES[Math.floor(rnd(s) * CAR_LANES.length) % CAR_LANES.length]; const gap = 760 + rnd(s) * 260;
    s.cars.push({ id: s.carSeq, lane, gap, speed: ONCOMING_SPEED + rnd(s) * 20 });
  }
  function crash(s, ev, reason) {
    if (s.crashTimer > 0) return;
    s.crashTimer = CRASH_TIME; s.crashReason = reason; s.speed = 0; s.crashes += 1; s.playerX = roadCenter(s.dist); s.roadOffset = 0; s.streak = 0;
    addLog(s, 'night.crash', { reason }, 'bad'); ev.push({ type: 'crash', reason, x: W / 2, y: 560 });
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.05), ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    s.time += step; s.timeLeft = Math.max(0, TIME_LIMIT - s.time);
    // traffic spawns even during crashes
    s.spawnTimer -= step;
    if (s.spawnTimer <= 0) { spawnCar(s); s.spawnTimer = CAR_SPAWN_MIN + rnd(s) * (CAR_SPAWN_MAX - CAR_SPAWN_MIN); }
    const inp = s.input;
    if (s.crashTimer > 0) {
      s.crashTimer = Math.max(0, s.crashTimer - step); s.speed = 0;
      if (s.crashTimer === 0) ev.push({ type: 'recover', x: W / 2, y: 560, lane: 0 });
    } else {
      if (inp.gas) s.speed = Math.min(MAX_SPEED, s.speed + ACCEL * step); else s.speed = Math.max(0, s.speed - COAST_DECEL * step);
      const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      s.playerX += steer * STEER_SPEED * step;
      // world moves forward by speed
      s.dist += s.speed * PLAYER_DIST_PER_SPEED * step;
      const center = roadCenter(s.dist); s.roadOffset = s.playerX - center;
      if (Math.abs(s.roadOffset) > ROAD_HALF) { crash(s, ev, 'pylon'); }
    }
    // oncoming traffic closes in
    for (let i = s.cars.length - 1; i >= 0; i -= 1) {
      const car = s.cars[i]; car.gap -= (s.speed * PLAYER_DIST_PER_SPEED + car.speed) * step;
      if (car.gap <= 0) {
        const off = s.playerX - roadCenter(s.dist);
        s.cars.splice(i, 1);
        if (s.crashTimer <= 0 && Math.abs(off - car.lane) < COLLIDE_LAT) { crash(s, ev, 'car'); ev.push({ type: 'carHit', id: car.id, x: W / 2, y: 560 }); }
        else { s.passed += 1; s.streak += 1; ev.push({ type: 'carPassed', id: car.id, lane: car.lane, streak: s.streak }); }
      }
    }
    // score from distance
    const sc = Math.floor(s.dist / DIST_PER_POINT); if (sc > s.score) { const gain = sc - s.score; s.score = sc; ev.push({ type: 'scoreTick', score: sc, gain }); }
    if (s.timeLeft <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = 'time'; s.timeLeft = 0;
      addLog(s, 'night.runEnd', { score: s.score, crashes: s.crashes, passed: s.passed }, 'narration'); ev.push({ type: 'matchEnd', won: false, score: s.score, reason: 'time', crashes: s.crashes, passed: s.passed });
    }
    return ev;
  }
  function counts(s) {
    const off = s.playerX - roadCenter(s.dist);
    return {
      phase: s.phase, score: s.score, time: s.time, timeLeft: s.timeLeft, dist: s.dist, speed: s.speed, speedKph: Math.round(s.speed * 240), crashes: s.crashes, passed: s.passed, crashTimer: s.crashTimer, crashReason: s.crashReason,
      playerX: s.playerX, roadOffset: off, lane: off < -0.3 ? 'left' : off > 0.3 ? 'right' : 'center', gas: s.input ? s.input.gas : false, cars: s.cars.map(c => Object.assign({}, c)), won: s.won, reason: s.reason,
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.NightDriverCore = {
    W, H, HEADER_H, TIME_LIMIT, MAX_SPEED, ACCEL, COAST_DECEL, STEER_SPEED, ROAD_HALF, CRASH_TIME, PLAYER_DIST_PER_SPEED, DIST_PER_POINT, ONCOMING_SPEED, CAR_LANES, COLLIDE_LAT, CAR_SPAWN_START, CAR_SPAWN_MIN, CAR_SPAWN_MAX,
    roadCenter, create, start, update, setMove, counts
  };
})();
