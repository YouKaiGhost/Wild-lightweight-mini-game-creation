(function () {
  const W = 720, H = 640, HH = 58, LANES = 4, LANE_X = [176, 299, 422, 545], FLOOR_H = 84, GROUND_Y = 592, ROOF_GRIP = 16, GRAB_STEP = 0.5;
  const START_LIVES = 3, GRAB_POINTS = 25, WIN_BONUS = 1000, LIFE_BONUS = 300, INVULN = 1.3, MOVE_COOLDOWN = 0.11, GRAB_COOLDOWN = 0.14, HIT_KNOCKBACK = 0.5, SPAWN_START = 1.05, SPAWN_MIN = 0.62, HAZARD_WINDOW = 0.38, MAX_LOG = 24;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function nextRand(s) { s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0; return s.rng / 4294967296; }
  function create() {
    return { phase: 'ready', log: [], score: 0, lives: START_LIVES, grip: 0, lane: 2, nextHand: 'left', time: 0, moveCooldown: 0, grabCooldown: 0, invuln: 0, spawnTimer: 0.8, seq: 0, rng: 0xc1ab3e, hazards: [], won: false, reason: null, pendingEvents: [] };
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.score = 0; s.lives = START_LIVES; s.grip = 0; s.lane = 2; s.nextHand = 'left'; s.time = 0; s.moveCooldown = 0; s.grabCooldown = 0; s.invuln = 0.8; s.spawnTimer = 0.85; s.seq = 0; s.rng = 0xc1ab3e; s.hazards = []; s.won = false; s.reason = null; s.pendingEvents = [];
    addLog(s, 'climber.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function scrollOf(grip) { return clamp(grip - 5, 0, ROOF_GRIP - 5); }
  function move(s, dir) {
    if (s.phase !== 'playing' || s.moveCooldown > 0) return false; const d = dir === 'left' || dir === -1 ? -1 : dir === 'right' || dir === 1 ? 1 : 0; if (!d) return false; const n = clamp(s.lane + d, 0, LANES - 1); if (n === s.lane) return false; s.lane = n; s.moveCooldown = MOVE_COOLDOWN; addEvent(s, { type: 'move', lane: s.lane, dir }); return true;
  }
  function grab(s, hand) {
    if (s.phase !== 'playing' || s.grabCooldown > 0 || (hand !== 'left' && hand !== 'right') || hand !== s.nextHand) return false; s.grabCooldown = GRAB_COOLDOWN; const sc = scrollOf(s.grip); s.grip = Math.min(ROOF_GRIP, s.grip + GRAB_STEP); s.score += GRAB_POINTS; const prevHand = hand; s.nextHand = hand === 'left' ? 'right' : 'left';
    addEvent(s, { type: 'grab', hand: prevHand, grip: s.grip, lane: s.lane, x: LANE_X[s.lane], y: GROUND_Y - (s.grip - sc) * FLOOR_H });
    if (s.grip >= ROOF_GRIP) { const bonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += bonus; s.phase = 'won'; s.won = true; s.reason = 'roof'; s.hazards = []; s.pendingEvents = s.pendingEvents || []; addLog(s, 'climber.matchWon', { score: s.score, bonus }, 'good'); s.pendingEvents.push({ type: 'win', score: s.score, bonus }); s.pendingEvents.push({ type: 'matchEnd', won: true, score: s.score, bonus }); }
    return true;
  }
  function hitHazard(s, h, ev) {
    if (s.invuln > 0 || s.phase !== 'playing') return; s.lives -= 1; s.invuln = INVULN; s.grip = Math.max(0, s.grip - HIT_KNOCKBACK); h.dead = true; addLog(s, h.kind === 'pot' ? 'climber.hitPot' : 'climber.hitBird', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', lives: s.lives, kind: h.kind, lane: h.lane, x: LANE_X[h.lane], grip: s.grip });
    if (s.lives <= 0) { s.lives = 0; s.phase = 'lost'; s.won = false; s.reason = 'hit'; addLog(s, 'climber.runEnd', { score: s.score, grip: s.grip }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason: 'hit', score: s.score }); }
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05); s.time += step; if (s.moveCooldown > 0) s.moveCooldown = Math.max(0, s.moveCooldown - step); if (s.grabCooldown > 0) s.grabCooldown = Math.max(0, s.grabCooldown - step); if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - step);
    const sc = scrollOf(s.grip), topFloor = sc + 7.1;
    s.spawnTimer -= step; if (s.spawnTimer <= 0) { const base = Math.max(SPAWN_MIN, SPAWN_START - s.grip * 0.024); s.spawnTimer = base * (0.8 + nextRand(s) * 0.4); s.seq += 1; const kind = nextRand(s) < 0.62 ? 'pot' : 'bird'; const lane = Math.floor(nextRand(s) * LANES); const speed = (kind === 'bird' ? 1.55 : 2.0) + nextRand(s) * 0.55; s.hazards.push({ id: s.seq, kind, lane, pos: topFloor, speed, wobble: nextRand(s) * 6.28, dead: false }); ev.push({ type: 'spawn', id: s.seq, kind, lane }); }
    for (const h of s.hazards) { if (h.dead) continue; h.pos -= h.speed * step; if (h.pos < sc - 1.2) { h.dead = true; continue; } if (Math.abs(h.pos - s.grip) <= HAZARD_WINDOW && h.lane === s.lane) hitHazard(s, h, ev); if (s.phase !== 'playing') break; }
    s.hazards = s.hazards.filter(h => !h.dead);
    return ev;
  }
  function counts(s) {
    const sc = scrollOf(s.grip);
    return { phase: s.phase, score: s.score, lives: s.lives, grip: s.grip, lane: s.lane, nextHand: s.nextHand, time: s.time, moveCooldown: s.moveCooldown, grabCooldown: s.grabCooldown, invuln: s.invuln, won: s.won, reason: s.reason, scroll: sc, floorH: FLOOR_H, groundY: GROUND_Y, laneX: LANE_X.slice(), roofGrip: ROOF_GRIP, progress: s.grip / ROOF_GRIP, hazards: s.hazards.filter(h => !h.dead).map(h => ({ id: h.id, kind: h.kind, lane: h.lane, pos: h.pos, speed: h.speed, wobble: h.wobble, x: LANE_X[h.lane], y: GROUND_Y - (h.pos - sc) * FLOOR_H })), log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.CrazyClimberCore = { W, H, HH, LANES, LANE_X, FLOOR_H, GROUND_Y, ROOF_GRIP, GRAB_STEP, START_LIVES, GRAB_POINTS, WIN_BONUS, LIFE_BONUS, INVULN, MOVE_COOLDOWN, GRAB_COOLDOWN, HIT_KNOCKBACK, SPAWN_START, SPAWN_MIN, HAZARD_WINDOW, scrollOf, create, start, update, move, grab, counts };
})();
