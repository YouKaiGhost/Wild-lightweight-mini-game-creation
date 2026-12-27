(function () {
  const W = 720, H = 640, HEADER_H = 58, LAP = 80, LANES = 4, DOTS_PER_LANE = 20, TOTAL_DOTS = 80, START_TURNS = 3, MAX_SETS = 5, SPEED_CRUISE = 10, SPEED_GAS = 20, CAR_SPEED = 9.2, CAR_SPEED2 = 10.2, DOT_HALF = 0.8, GAP_HALF = 2.6, COLLIDE_DIST = 1.65, SET_BONUS = 8, MAX_LOG = 26;
  const CENTER_X = 360, CENTER_Y = 338, LANE_HALF = [92, 137, 182, 227];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function mod(v, n) { return ((v % n) + n) % n; }
  function circDist(a, b) { const d = Math.abs(a - b) % LAP; return Math.min(d, LAP - d); }
  function gapDist(pos) { const m = mod(pos, 20); return Math.min(m, 20 - m); }
  function gapOpen(s) { return gapDist(s.player.pos) <= GAP_HALF; }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function makeDots() { const dots = []; for (let l = 0; l < LANES; l += 1) { dots.push([]); for (let k = 0; k < DOTS_PER_LANE; k += 1) dots[l].push(true); } return dots; }
  function countDots(dots) { let n = 0; for (const lane of dots) for (const d of lane) if (d) n += 1; return n; }
  function resetHeat(s, turns) {
    s.player = { lane: 3, pos: 12, prevIn: false, prevOut: false, gas: false, invuln: 0 };
    s.cars = [{ id: 1, lane: 1, pos: 52, speed: CAR_SPEED, gapReady: true }];
    s.dots = makeDots(); s.dotsLeft = TOTAL_DOTS; s.setsCleared = 0; s.input = { inward: false, outward: false, gas: false };
    s.activeTurns = turns === undefined ? s.turns : turns;
  }
  function resetRun(s) { s.score = 0; s.turns = START_TURNS; s.time = 0; s.phase = 'playing'; s.won = false; s.reason = null; s.pendingEvents = []; s.laneChanges = 0; s.setsTotal = 0; resetHeat(s); }
  function create() { const s = { phase: 'ready', log: [], score: 0, turns: START_TURNS, time: 0, won: false, reason: null }; s.dots = makeDots(); s.player = { lane: 3, pos: 12, prevIn: false, prevOut: false, gas: false, invuln: 0 }; s.cars = [{ id: 1, lane: 1, pos: 52, speed: CAR_SPEED, gapReady: true }]; s.dotsLeft = TOTAL_DOTS; s.setsCleared = 0; s.input = { inward: false, outward: false, gas: false }; s.pendingEvents = []; s.log = []; return s; }
  function start(s) {
    resetRun(s); s.log = []; s.phase = 'playing';
    addLog(s, 'dodge.intro', {}, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, input) {
    if (s.phase !== 'playing') return false;
    const v = { inward: false, outward: false, gas: false };
    if (typeof input === 'string') { if (input === 'in' || input === 'inward') v.inward = true; else if (input === 'out' || input === 'outward') v.outward = true; else if (input === 'gas') v.gas = true; }
    else if (input && typeof input === 'object') { v.inward = !!input.inward; v.outward = !!input.outward; v.gas = !!input.gas; }
    s.input = v; return true;
  }
  function segmentPoint(lane, pos) {
    const h = LANE_HALF[lane], a = -((mod(pos, LAP) / LAP) * Math.PI * 2); // gaps at right/top/left/bottom sides
    const c = Math.cos(a), s = Math.sin(a), e = 0.5;
    return { x: CENTER_X + Math.sign(c) * Math.pow(Math.abs(c), e) * h, y: CENTER_Y + Math.sign(s) * Math.pow(Math.abs(s), e) * h };
  }
  function finishHeat(s, ev, reason) {
    s.turns -= 1;
    if (s.turns <= 0) {
      s.turns = 0; s.phase = 'lost'; s.won = false; s.reason = reason; s.player.gas = false; s.input = { inward: false, outward: false, gas: false };
      addLog(s, 'dodge.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'matchEnd', won: false, score: s.score, reason }); return false;
    }
    addLog(s, 'dodge.heatEnd', { turns: s.turns, reason }, 'bad'); ev.push({ type: 'heatEnd', turns: s.turns, reason });
    const score = s.score, time = s.time; resetHeat(s, s.turns); s.score = score; s.time = time; s.player.invuln = 1.2;
    ev.push({ type: 'restart', x: segmentPoint(s.player.lane, s.player.pos).x, y: segmentPoint(s.player.lane, s.player.pos).y, turns: s.turns });
    return true;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.05), ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    s.time += step; const p = s.player, inp = s.input;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    // lane changes: edge-triggered, only near a quadrant gap
    let movedLane = false;
    if (inp.inward && !p.prevIn && gapOpen(s) && p.lane > 0) { p.lane -= 1; movedLane = true; }
    if (inp.outward && !p.prevOut && gapOpen(s) && p.lane < LANES - 1) { p.lane += 1; movedLane = true; }
    p.prevIn = inp.inward; p.prevOut = inp.outward; p.gas = inp.gas;
    if (movedLane) { s.laneChanges += 1; ev.push({ type: 'laneChange', lane: p.lane, pos: p.pos }); }
    const speed = inp.gas ? SPEED_GAS : SPEED_CRUISE;
    const prevPos = p.pos;
    p.pos = mod(p.pos + speed * step, LAP);
    // collect dots near dot centers (2,6,10,...,78) along the current lane
    for (let k = 0; k < DOTS_PER_LANE; k += 1) {
      if (!s.dots[p.lane][k]) continue; const center = k * 4 + 2; if (circDist(p.pos, center) <= DOT_HALF) { s.dots[p.lane][k] = false; s.dotsLeft -= 1; s.score += 1; ev.push({ type: 'dot', lane: p.lane, index: k, dotsLeft: s.dotsLeft, score: s.score }); }
    }
    if (s.dotsLeft <= 0) {
      s.score += SET_BONUS; s.setsCleared += 1; s.setsTotal += 1;
      addLog(s, 'dodge.setClear', { sets: s.setsCleared, max: MAX_SETS, bonus: SET_BONUS }, 'good'); ev.push({ type: 'setClear', sets: s.setsCleared, bonus: SET_BONUS });
      if (s.setsCleared >= MAX_SETS) {
        const alive = finishHeat(s, ev, 'sets'); if (!alive) return ev; return ev;
      }
      s.dots = makeDots(); s.dotsLeft = TOTAL_DOTS;
      if (s.setsCleared >= 2 && s.cars.length < 2) { s.cars.push({ id: 2, lane: 0, pos: 68, speed: CAR_SPEED2, gapReady: true }); ev.push({ type: 'extraCar', id: 2 }); addLog(s, 'dodge.extraCar', {}, 'system'); }
    }
    // computer cars move clockwise (decreasing pos) and aim for the player's lane at gaps
    for (const car of s.cars) {
      car.pos = mod(car.pos - car.speed * step, LAP);
      const gd = gapDist(car.pos);
      if (gd <= 0.55 && car.gapReady) {
        car.gapReady = false;
        if (car.lane !== p.lane) car.lane += p.lane > car.lane ? 1 : -1;
        ev.push({ type: 'carTurn', id: car.id, lane: car.lane, pos: car.pos });
      } else if (gd > 2.2) car.gapReady = true;
    }
    // collisions
    if (p.invuln <= 0) {
      for (const car of s.cars) {
        if (car.lane === p.lane && circDist(car.pos, p.pos) < COLLIDE_DIST) {
          ev.push({ type: 'crash', lane: p.lane, pos: p.pos, x: segmentPoint(p.lane, p.pos).x, y: segmentPoint(p.lane, p.pos).y });
          const alive = finishHeat(s, ev, 'crash'); if (!alive) return ev; return ev;
        }
      }
    }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, score: s.score, turns: s.turns, time: s.time, dotsLeft: s.dotsLeft, setsCleared: s.setsCleared, setsTotal: s.setsTotal, laneChanges: s.laneChanges, lane: s.player.lane, pos: s.player.pos, gas: s.player.gas, gapOpen: gapOpen(s), invuln: s.player.invuln || 0,
      cars: s.cars.map(c => Object.assign({}, c)), dots: s.dots.map(l => l.slice()),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.DodgeEmCore = {
    W, H, HEADER_H, LAP, LANES, DOTS_PER_LANE, TOTAL_DOTS, START_TURNS, MAX_SETS, SPEED_CRUISE, SPEED_GAS, CAR_SPEED, CAR_SPEED2, DOT_HALF, GAP_HALF, COLLIDE_DIST, SET_BONUS, CENTER_X, CENTER_Y, LANE_HALF,
    mod, circDist, gapDist, segmentPoint, create, start, update, setMove, counts
  };
})();
