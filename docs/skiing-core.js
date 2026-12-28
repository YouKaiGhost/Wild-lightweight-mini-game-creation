(function () {
  const W = 720, H = 640, HH = 58, COURSE_LEFT = 64, COURSE_RIGHT = 656, SKIER_Y = 330, SKIER_HALF_W = 14;
  const SKIER_MIN_X = COURSE_LEFT + 22, SKIER_MAX_X = COURSE_RIGHT - 22, BASE_SPEED = 240, MIN_SPEED = 130, MAX_SPEED = 350, TUCK_ACCEL = 140, BRAKE_DECEL = 260, COAST_DRIFT = 70;
  const MAX_VX = 270, TURN_ACCEL = 1500, GATE_HALF = 46, CLEAN_MARGIN = 8, PERFECT_MARGIN = 10, GATE_COUNT = 16, FIRST_GATE_Y = 260, GATE_SPACING = 200, FINISH_Y = FIRST_GATE_Y + GATE_COUNT * GATE_SPACING;
  const TIME_LIMIT = 20, GATE_PENALTY = 2, GATE_SCORE = 100, PERFECT_BONUS = 50, TIME_BONUS_RATE = 10, MAX_LOG = 20;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function gateCenter(i) { if (i % 2 === 0) return 268 + ((i / 2) % 3) * 8; return 452 - (((i - 1) / 2) % 3) * 8; }
  function buildGates(s) {
    s.gates = []; for (let i = 0; i < GATE_COUNT; i += 1) { s.gates.push({ index: i, number: i + 1, x: gateCenter(i), half: GATE_HALF, courseY: FIRST_GATE_Y + i * GATE_SPACING, color: i % 2 === 0 ? 'red' : 'blue', judged: false, result: null }); }
  }
  function resetRun(s) { s.scroll = 0; s.player = { x: W / 2, y: SKIER_Y, vx: 0, r: SKIER_HALF_W }; s.speed = BASE_SPEED; s.score = 0; s.timeLeft = TIME_LIMIT; s.gatesCleared = 0; s.gatesJudged = 0; s.misses = 0; s.penaltyTime = 0; s.finishBonus = 0; s.lastGate = null; s.lastGateOffset = null; s.crashFree = null; s.input = { left: false, right: false, tuck: false, brake: false }; s.reason = null; buildGates(s); }
  function create() {
    const s = { phase: 'ready', log: [], time: 0, scroll: 0, speed: BASE_SPEED, score: 0, timeLeft: TIME_LIMIT, timeLimit: TIME_LIMIT, gatesCleared: 0, gatesJudged: 0, misses: 0, penaltyTime: 0, finishBonus: 0, lastGate: null, lastGateOffset: null, gates: [], player: { x: W / 2, y: SKIER_Y, vx: 0, r: SKIER_HALF_W }, input: { left: false, right: false, tuck: false, brake: false }, reason: null, pendingEvents: [] };
    buildGates(s); return s;
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.time = 0; s.pendingEvents = []; resetRun(s); addLog(s, 'skiing.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setInput(s, input) { if (s.phase !== 'playing') return false; const o = input || {}; s.input = { left: !!o.left, right: !!o.right, tuck: !!o.tuck, brake: !!o.brake }; return true; }
  function judgeGate(s, g, ev) {
    g.judged = true; const off = s.player.x - g.x, absOff = Math.abs(off), clean = absOff <= g.half - CLEAN_MARGIN, perfect = clean && absOff <= PERFECT_MARGIN; s.gatesJudged += 1; s.lastGateOffset = off;
    if (clean) { s.gatesCleared += 1; s.lastGate = perfect ? 'perfect' : 'clean'; const points = GATE_SCORE + (perfect ? PERFECT_BONUS : 0); g.result = s.lastGate; s.score += points; addLog(s, perfect ? 'skiing.perfect' : 'skiing.clean', { gate: g.number, points }, 'good'); ev.push({ type: 'gate', result: s.lastGate, gate: g.index, number: g.number, points, x: s.player.x, center: g.x, offset: off, color: g.color, score: s.score, cleared: s.gatesCleared }); }
    else { s.misses += 1; s.lastGate = 'miss'; g.result = 'miss'; s.timeLeft += GATE_PENALTY; s.penaltyTime += GATE_PENALTY; addLog(s, 'skiing.miss', { gate: g.number, penalty: GATE_PENALTY }, 'bad'); ev.push({ type: 'missGate', gate: g.index, number: g.number, x: s.player.x, center: g.x, offset: off, penalty: GATE_PENALTY, timeLeft: s.timeLeft, misses: s.misses, color: g.color }); }
  }
  function finishRun(s, ev) {
    const bonus = Math.floor(clamp(s.timeLeft, 0, s.timeLimit)) * TIME_BONUS_RATE; s.finishBonus = bonus; s.score += bonus; s.phase = 'won'; s.reason = 'finish'; addLog(s, 'skiing.finish', { bonus, score: s.score }, 'good'); ev.push({ type: 'matchEnd', won: true, reason: 'finish', score: s.score, timeLeft: s.timeLeft, gatesCleared: s.gatesCleared, gatesJudged: s.gatesJudged, misses: s.misses, penaltyTime: s.penaltyTime, bonus, scroll: s.scroll });
  }
  function timeUp(s, ev) {
    s.timeLeft = 0; s.phase = 'lost'; s.reason = 'time'; addLog(s, 'skiing.timeUp', { cleared: s.gatesCleared, total: GATE_COUNT, score: s.score }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason: 'time', score: s.score, timeLeft: 0, gatesCleared: s.gatesCleared, gatesJudged: s.gatesJudged, misses: s.misses, penaltyTime: s.penaltyTime, bonus: 0, scroll: s.scroll });
  }
  function substep(s, dt, ev) {
    s.time += dt; const inp = s.input; s.timeLeft = Math.max(0, s.timeLeft - dt);
    if (inp.tuck) s.speed += TUCK_ACCEL * dt; else if (inp.brake) s.speed -= BRAKE_DECEL * dt; else if (s.speed > BASE_SPEED) s.speed = Math.max(BASE_SPEED, s.speed - COAST_DRIFT * dt); else if (s.speed < BASE_SPEED) s.speed = Math.min(BASE_SPEED, s.speed + COAST_DRIFT * dt); s.speed = clamp(s.speed, MIN_SPEED, MAX_SPEED);
    const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), wantVx = steer * MAX_VX, dv = clamp(wantVx - s.player.vx, -TURN_ACCEL * dt, TURN_ACCEL * dt); s.player.vx += dv; s.player.x += s.player.vx * dt;
    if (s.player.x < SKIER_MIN_X) { s.player.x = SKIER_MIN_X; if (s.player.vx < 0) s.player.vx = 0; } else if (s.player.x > SKIER_MAX_X) { s.player.x = SKIER_MAX_X; if (s.player.vx > 0) s.player.vx = 0; }
    s.scroll += s.speed * dt;
    for (const g of s.gates) { if (!g.judged && s.scroll >= g.courseY) judgeGate(s, g, ev); }
    if (s.scroll >= FINISH_Y) { finishRun(s, ev); return; }
    if (s.timeLeft <= 0) timeUp(s, ev);
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05), n = Math.max(1, Math.ceil(step / 0.006)); for (let i = 0; i < n && s.phase === 'playing'; i += 1) substep(s, step / n, ev);
    if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; } return ev;
  }
  function counts(s) {
    const gates = s.gates.map(g => Object.assign({}, g, { screenY: SKIER_Y + s.scroll - g.courseY })); const throttle = s.input.tuck ? 'tuck' : s.input.brake ? 'brake' : 'coast'; const steer = s.phase !== 'playing' ? 0 : (s.input.right ? 1 : 0) - (s.input.left ? 1 : 0);
    return { phase: s.phase, time: s.time, scroll: s.scroll, speed: s.speed, score: s.score, timeLeft: s.timeLeft, timeLimit: s.timeLimit, gatesCleared: s.gatesCleared, gatesJudged: s.gatesJudged, totalGates: GATE_COUNT, misses: s.misses, penaltyTime: s.penaltyTime, finishBonus: s.finishBonus, lastGate: s.lastGate, lastGateOffset: s.lastGateOffset, gates, player: Object.assign({}, s.player), input: Object.assign({}, s.input), throttle, steer, finishY: FINISH_Y, finishScreenY: SKIER_Y + s.scroll - FINISH_Y, reason: s.reason, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.SkiingCore = { W, H, HH, COURSE_LEFT, COURSE_RIGHT, SKIER_Y, SKIER_HALF_W, SKIER_MIN_X, SKIER_MAX_X, BASE_SPEED, MIN_SPEED, MAX_SPEED, TUCK_ACCEL, BRAKE_DECEL, COAST_DRIFT, MAX_VX, TURN_ACCEL, GATE_HALF, CLEAN_MARGIN, PERFECT_MARGIN, GATE_COUNT, FIRST_GATE_Y, GATE_SPACING, FINISH_Y, TIME_LIMIT, GATE_PENALTY, GATE_SCORE, PERFECT_BONUS, TIME_BONUS_RATE, gateCenter, create, start, update, setInput, counts };
})();
