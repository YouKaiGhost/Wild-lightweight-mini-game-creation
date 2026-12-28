(function () {
  const W = 720, H = 640, HH = 58, ROAD_LEFT = 130, ROAD_RIGHT = 590, ROAD_WIDTH = 460, LANES = 4, PLAYER_Y = 512, CAR_HALF_W = 18, CAR_HALF_H = 27;
  const CRUISE_SPEED = 190, MIN_SPEED = 110, MAX_SPEED = 430, ACCEL = 240, BRAKE = 380, COAST_DRAG = 90, RESTART_SPEED = 140, STEER_SPEED = 280, EDGE_SLOW = 300, DISTANCE_RATE = 0.08;
  const TRAFFIC_MIN_SPEED = 95, TRAFFIC_SPEED_RANGE = 85, SPAWN_BASE = 0.95, SPAWN_STEP = 0.07, SPAWN_STEP_DIST = 700, SPAWN_MIN = 0.56, MAX_TRAFFIC = 8, MAX_LOG = 20;
  const START_LIVES = 3, CRASH_DELAY = 0.85, INVULN_TIME = 2.2, COLLIDE_X = 30, COLLIDE_Y = 46, CAR_COLORS = ['#38bdf8', '#fb7185', '#facc15', '#c084fc', '#4ade80'];
  const LANE_X = [ROAD_LEFT + ROAD_WIDTH * 0.125, ROAD_LEFT + ROAD_WIDTH * 0.375, ROAD_LEFT + ROAD_WIDTH * 0.625, ROAD_LEFT + ROAD_WIDTH * 0.875];
  const PLAYER_MIN_X = ROAD_LEFT + CAR_HALF_W + 4, PLAYER_MAX_X = ROAD_RIGHT - CAR_HALF_W - 4, SPAWN_Y = HH + 24;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rand(s) { s.rngState = (Math.imul(s.rngState, 1664525) + 1013904223) >>> 0; return s.rngState / 4294967296; }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function spawnInterval(distance) { return Math.max(SPAWN_MIN, SPAWN_BASE - Math.floor(distance / SPAWN_STEP_DIST) * SPAWN_STEP); }
  function spawnTraffic(s, ev, forcedY) {
    if (s.traffic.length >= MAX_TRAFFIC) return null; const y = forcedY === undefined ? SPAWN_Y : forcedY; const options = [0, 1, 2, 3].filter(lane => !s.traffic.some(t => Math.abs(t.x - LANE_X[lane]) < 46 && t.y < y + 145 && t.y > y - 170)); if (!options.length) return null;
    const lane = options[Math.floor(rand(s) * options.length) % options.length], x = LANE_X[lane] + (rand(s) * 2 - 1) * 9, speed = TRAFFIC_MIN_SPEED + rand(s) * TRAFFIC_SPEED_RANGE, color = Math.floor(rand(s) * CAR_COLORS.length) % CAR_COLORS.length;
    const t = { id: s.nextId += 1, x, y, speed, color, lane, counted: false }; s.traffic.push(t); if (ev) ev.push({ type: 'spawn', id: t.id, x: t.x, y: t.y, speed: t.speed }); return t;
  }
  function seedTraffic(s) { s.traffic = []; s.nextId = 0; for (const y of [118, 204, 290, 376]) spawnTraffic(s, null, y); }
  function create() {
    const s = { phase: 'ready', log: [], time: 0, distance: 0, score: 0, speed: CRUISE_SPEED, lives: START_LIVES, passed: 0, seq: 0, nextId: 0, rngState: 0x5eedc0de, traffic: [], spawnTimer: SPAWN_BASE, player: { x: W / 2, y: PLAYER_Y, halfW: CAR_HALF_W, halfH: CAR_HALF_H }, input: { left: false, right: false, gas: false, brake: false }, crashTimer: 0, invuln: 0, scrapeTimer: 0, reason: null, pendingEvents: [] };
    seedTraffic(s); return s;
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.time = 0; s.distance = 0; s.score = 0; s.speed = CRUISE_SPEED; s.lives = START_LIVES; s.passed = 0; s.rngState = 0x5eedc0de; s.nextId = 0; s.spawnTimer = SPAWN_BASE; s.player.x = W / 2; s.player.y = PLAYER_Y; s.input = { left: false, right: false, gas: false, brake: false }; s.crashTimer = 0; s.invuln = 0; s.scrapeTimer = 0; s.reason = null; s.pendingEvents = []; seedTraffic(s); addLog(s, 'speedrace.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setInput(s, input) {
    if (s.phase !== 'playing') return false; const o = input || {}; s.input = { left: !!o.left, right: !!o.right, gas: !!o.gas, brake: !!o.brake }; return true;
  }
  function handleCrash(s, t, ev) {
    s.lives -= 1; s.traffic = s.traffic.filter(x => x.id !== t.id); s.speed = 0; s.scrapeTimer = 0; s.invuln = INVULN_TIME; s.crashTimer = 0;
    ev.push({ type: 'crash', x: s.player.x, y: s.player.y, trafficX: t.x, trafficY: t.y, lives: s.lives, id: t.id, score: Math.floor(s.distance) });
    if (s.lives <= 0) { s.lives = 0; s.phase = 'lost'; s.reason = 'crash'; addLog(s, 'speedrace.crashOut', { score: Math.floor(s.distance), passed: s.passed }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason: 'crash', score: Math.floor(s.distance), distance: s.distance, passed: s.passed, time: s.time }); }
    else { s.crashTimer = CRASH_DELAY; addLog(s, 'speedrace.crash', { lives: s.lives }, 'bad'); }
  }
  function substep(s, dt, ev) {
    s.scrapeTimer = Math.max(0, s.scrapeTimer - dt);
    if (s.crashTimer > 0) { s.crashTimer = Math.max(0, s.crashTimer - dt); s.invuln = Math.max(0, s.invuln - dt); s.speed = 0; if (s.crashTimer <= 0) { s.speed = RESTART_SPEED; ev.push({ type: 'respawn', x: s.player.x, y: s.player.y, invuln: s.invuln }); } return; }
    s.time += dt; s.invuln = Math.max(0, s.invuln - dt);
    const inp = s.input; let steer = 0;
    if (inp.gas) s.speed += ACCEL * dt; else if (inp.brake) s.speed -= BRAKE * dt; else if (s.speed > CRUISE_SPEED) s.speed -= COAST_DRAG * dt; else if (s.speed < CRUISE_SPEED) s.speed += COAST_DRAG * 0.5 * dt; s.speed = clamp(s.speed, MIN_SPEED, MAX_SPEED);
    steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (steer !== 0) { let nx = s.player.x + steer * STEER_SPEED * dt; if (nx < PLAYER_MIN_X) { nx = PLAYER_MIN_X; if (s.scrapeTimer <= 0) ev.push({ type: 'scrape', x: nx, side: 'left' }); s.scrapeTimer = 0.22; s.speed = Math.max(MIN_SPEED, s.speed - EDGE_SLOW * dt); } else if (nx > PLAYER_MAX_X) { nx = PLAYER_MAX_X; if (s.scrapeTimer <= 0) ev.push({ type: 'scrape', x: nx, side: 'right' }); s.scrapeTimer = 0.22; s.speed = Math.max(MIN_SPEED, s.speed - EDGE_SLOW * dt); } s.player.x = nx; }
    s.distance += s.speed * DISTANCE_RATE * dt; const newScore = Math.floor(s.distance); if (newScore !== s.score) { const prev = s.score; s.score = newScore; ev.push({ type: 'distance', score: newScore, delta: newScore - prev }); }
    for (let i = s.traffic.length - 1; i >= 0; i -= 1) {
      const t = s.traffic[i]; t.y += (s.speed - t.speed) * dt;
      if (!t.counted && t.y > s.player.y + 46) { t.counted = true; s.passed += 1; ev.push({ type: 'pass', id: t.id, x: t.x, y: t.y, passed: s.passed }); }
      if (t.y > H + 70 || t.y < HH - 120) { s.traffic.splice(i, 1); continue; }
      if (s.invuln <= 0 && Math.abs(t.x - s.player.x) < COLLIDE_X && Math.abs(t.y - s.player.y) < COLLIDE_Y) { handleCrash(s, t, ev); if (s.phase !== 'playing' || s.crashTimer > 0) return; }
    }
    s.spawnTimer -= dt; if (s.spawnTimer <= 0) { spawnTraffic(s, ev); s.spawnTimer = spawnInterval(s.distance); }
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05), n = Math.max(1, Math.ceil(step / 0.006)); for (let i = 0; i < n && s.phase === 'playing'; i += 1) { substep(s, step / n, ev); if (s.phase !== 'playing') break; }
    if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; } return ev;
  }
  function counts(s) {
    const throttle = (s.phase === 'lost' || s.crashTimer > 0) ? 'crash' : s.input.gas ? 'gas' : s.input.brake ? 'brake' : 'coast'; const steer = s.phase !== 'playing' ? 0 : (s.input.right ? 1 : 0) - (s.input.left ? 1 : 0);
    return { phase: s.phase, time: s.time, distance: s.distance, score: s.score, speed: s.speed, speedKmh: Math.round(s.speed * 0.4), lives: s.lives, passed: s.passed, traffic: s.traffic.map(t => Object.assign({}, t)), spawnTimer: s.spawnTimer, spawnInterval: spawnInterval(s.distance), player: Object.assign({}, s.player), input: Object.assign({}, s.input), throttle, steer, crashTimer: s.crashTimer, invuln: s.invuln, scraping: s.scrapeTimer > 0, scrapeTimer: s.scrapeTimer, reason: s.reason, road: { left: ROAD_LEFT, right: ROAD_RIGHT, width: ROAD_WIDTH, lanes: LANES, laneX: LANE_X.slice(), minX: PLAYER_MIN_X, maxX: PLAYER_MAX_X }, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.SpeedRaceCore = { W, H, HH, ROAD_LEFT, ROAD_RIGHT, ROAD_WIDTH, LANES, LANE_X, PLAYER_Y, CAR_HALF_W, CAR_HALF_H, CRUISE_SPEED, MIN_SPEED, MAX_SPEED, ACCEL, BRAKE, COAST_DRAG, RESTART_SPEED, STEER_SPEED, EDGE_SLOW, DISTANCE_RATE, TRAFFIC_MIN_SPEED, TRAFFIC_SPEED_RANGE, SPAWN_BASE, SPAWN_STEP, SPAWN_STEP_DIST, SPAWN_MIN, MAX_TRAFFIC, START_LIVES, CRASH_DELAY, INVULN_TIME, COLLIDE_X, COLLIDE_Y, CAR_COLORS, PLAYER_MIN_X, PLAYER_MAX_X, SPAWN_Y, spawnInterval, create, start, update, setInput, counts };
})();
