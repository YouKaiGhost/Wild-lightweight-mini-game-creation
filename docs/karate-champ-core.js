(function () {
  const W = 720, H = 640, HH = 58, FLOOR_Y = 432, X_MIN = 90, X_MAX = 630, START_PLAYER = 270, START_RIVAL = 450, MIN_SEPARATION = 46;
  const PLAYER_SPEED = 190, RIVAL_SPEED = 82, RIVAL_STOP_NEAR = 104, RIVAL_STOP_FAR = 62, POINTS_TO_WIN = 2, POINT_SCORE = 100, WIN_BONUS = 300, ROUND_DELAY = 1.1;
  const RIVAL_WINDUP_BONUS = 0.10, RIVAL_RECOVERY_BONUS = 0.05, RIVAL_GUARD_MIN = 0.75, RIVAL_GUARD_RANGE = 0.75, RIVAL_ATTACK_COOLDOWN_MIN = 1.0, RIVAL_ATTACK_COOLDOWN_RANGE = 0.65, RIVAL_ATTACK_RANGE = 108, MAX_LOG = 20;
  const ATTACKS = {
    hp: { kind: 'hp', height: 'high', type: 'punch', range: 74, windup: 0.09, active: 0.07, recovery: 0.18, total: 0.34 },
    lp: { kind: 'lp', height: 'low', type: 'punch', range: 78, windup: 0.11, active: 0.07, recovery: 0.20, total: 0.38 },
    hk: { kind: 'hk', height: 'high', type: 'kick', range: 104, windup: 0.16, active: 0.08, recovery: 0.24, total: 0.48 },
    lk: { kind: 'lk', height: 'low', type: 'kick', range: 108, windup: 0.18, active: 0.08, recovery: 0.26, total: 0.52 }
  };
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rand(s) { s.rngState = (Math.imul(s.rngState, 1664525) + 1013904223) >>> 0; return s.rngState / 4294967296; }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function makeFighter(x, speed) { return { x, vx: 0, speed, attack: null, hitStop: 0 }; }
  function resetRound(s) {
    s.player = makeFighter(START_PLAYER, PLAYER_SPEED); s.rival = makeFighter(START_RIVAL, RIVAL_SPEED); s.rival.guard = 'high'; s.rival.guardTimer = 1.0; s.rival.state = 'idle'; s.rival.attackCooldown = 0.9; s.player.vx = 0; s.rival.vx = 0; s.lastAction = null; s.roundDelay = 0; s.roundOffset = 0; s.input = { left: false, right: false };
  }
  function create() {
    const s = { phase: 'ready', log: [], time: 0, score: 0, playerPoints: 0, rivalPoints: 0, pointsToWin: POINTS_TO_WIN, rngState: 0x4b415241, player: null, rival: null, input: { left: false, right: false }, roundDelay: 0, roundOffset: 0, lastAction: null, reason: null, pendingEvents: [] };
    resetRound(s); return s;
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.time = 0; s.score = 0; s.playerPoints = 0; s.rivalPoints = 0; s.pointsToWin = POINTS_TO_WIN; s.rngState = 0x4b415241; s.reason = null; s.pendingEvents = []; resetRound(s); addLog(s, 'karatechamp.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setInput(s, input) { if (s.phase !== 'playing') return false; const o = input || {}; s.input = { left: !!o.left, right: !!o.right }; return true; }
  function makeAttack(def, isRival) { return { kind: def.kind, height: def.height, type: def.type, def, timer: 0, windup: def.windup + (isRival ? RIVAL_WINDUP_BONUS : 0), active: def.active, total: def.total + (isRival ? RIVAL_WINDUP_BONUS + RIVAL_RECOVERY_BONUS : 0), resolved: false, isRival: !!isRival }; }
  function attack(s, kind) { if (s.phase !== 'playing' || s.roundDelay > 0 || s.player.attack || !ATTACKS[kind]) return false; s.player.attack = makeAttack(ATTACKS[kind], false); addEvent(s, { type: 'swing', by: 'player', kind, height: ATTACKS[kind].height, attackType: ATTACKS[kind].type, x: s.player.x }); return true; }
  function startRivalAttack(s, def, ev) { s.rival.attack = makeAttack(def, true); s.rival.state = 'attack'; ev.push({ type: 'swing', by: 'rival', kind: def.kind, height: def.height, attackType: def.type, x: s.rival.x }); }
  function registerPoint(s, by, ev, def) {
    s.player.attack = null; s.rival.attack = null; s.rival.state = 'idle'; s.roundDelay = ROUND_DELAY; s.input = { left: false, right: false };
    if (by === 'player') { s.playerPoints += 1; s.score += POINT_SCORE; s.lastAction = 'hit'; addLog(s, 'karatechamp.playerPoint', { player: s.playerPoints, rival: s.rivalPoints }, 'good'); ev.push({ type: 'point', by: 'player', player: s.playerPoints, rival: s.rivalPoints, score: s.score }); }
    else { s.rivalPoints += 1; s.lastAction = 'taken'; const kd = def || { height: 'high', type: 'punch' }; addLog(s, 'karatechamp.rivalPoint', { height: kd.height, move: kd.type, player: s.playerPoints, rival: s.rivalPoints }, 'bad'); ev.push({ type: 'point', by: 'rival', kind: kd.kind || null, height: kd.height, move: kd.type, player: s.playerPoints, rival: s.rivalPoints, score: s.score }); }
  }
  function finishMatch(s, ev) {
    const won = s.playerPoints > s.rivalPoints; if (won) s.score += WIN_BONUS; s.phase = won ? 'won' : 'lost'; s.reason = 'points'; s.roundDelay = 0; s.player.attack = null; s.rival.attack = null; s.input = { left: false, right: false };
    if (won) addLog(s, 'karatechamp.won', { player: s.playerPoints, rival: s.rivalPoints, score: s.score }, 'good'); else addLog(s, 'karatechamp.lost', { player: s.playerPoints, rival: s.rivalPoints, score: s.score }, 'bad');
    ev.push({ type: 'matchEnd', won, reason: 'points', score: s.score, playerPoints: s.playerPoints, rivalPoints: s.rivalPoints, time: s.time });
  }
  function updateRival(s, dt, ev) {
    const r = s.rival, p = s.player, dist = Math.abs(p.x - r.x);
    if (r.attack) {
      r.attack.timer += dt; r.vx = 0;
      if (!r.attack.resolved && r.attack.timer >= r.attack.windup) { r.attack.resolved = true; const def = r.attack.def; if (Math.abs(p.x - r.x) <= def.range) { registerPoint(s, 'rival', ev, def); return; } ev.push({ type: 'whiff', by: 'rival', kind: r.attack.kind, x: r.x }); }
      if (r.attack.timer >= r.attack.total) { r.attack = null; r.state = 'idle'; r.attackCooldown = RIVAL_ATTACK_COOLDOWN_MIN + rand(s) * RIVAL_ATTACK_COOLDOWN_RANGE; }
      return;
    }
    r.guardTimer -= dt; if (r.guardTimer <= 0) { r.guardTimer = RIVAL_GUARD_MIN + rand(s) * RIVAL_GUARD_RANGE; if (rand(s) < 0.72) r.guard = r.guard === 'high' ? 'low' : 'high'; const nc = r.guard === 'high' ? 'gt' : 'gf'; void nc; ev.push({ type: 'guard', guard: r.guard, x: r.x }); }
    r.attackCooldown = Math.max(0, r.attackCooldown - dt);
    if (r.attackCooldown <= 0 && dist <= RIVAL_ATTACK_RANGE) { let kind; if (dist <= 82) { kind = ['hp', 'lp', 'hk', 'lk'][Math.floor(rand(s) * 4) % 4]; } else { kind = rand(s) < 0.5 ? 'hk' : 'lk'; } startRivalAttack(s, ATTACKS[kind], ev); return; }
    let dir = 0; if (dist > RIVAL_STOP_NEAR) dir = p.x > r.x ? 1 : -1; else if (dist < RIVAL_STOP_FAR) dir = p.x > r.x ? -1 : 1; r.vx = dir * RIVAL_SPEED; const nx = clamp(r.x + r.vx * dt, X_MIN, X_MAX);
    if (Math.abs(nx - p.x) >= MIN_SEPARATION) r.x = nx; else r.vx = 0;
  }
  function substep(s, dt, ev) {
    s.time += dt;
    if (s.roundDelay > 0) { s.roundDelay = Math.max(0, s.roundDelay - dt); s.roundOffset = s.roundDelay; if (s.roundDelay <= 0) { if (s.playerPoints >= s.pointsToWin || s.rivalPoints >= s.pointsToWin) finishMatch(s, ev); else { resetRound(s); ev.push({ type: 'roundStart', player: s.playerPoints, rival: s.rivalPoints, round: s.playerPoints + s.rivalPoints + 1 }); } } return; }
    const p = s.player, r = s.rival;
    if (!p.attack) { const dir = (s.input.right ? 1 : 0) - (s.input.left ? 1 : 0); p.vx = dir * PLAYER_SPEED; if (dir !== 0) { const nx = clamp(p.x + p.vx * dt, X_MIN, X_MAX); if (Math.abs(nx - r.x) >= MIN_SEPARATION) p.x = nx; else p.vx = 0; } } else p.vx = 0;
    updateRival(s, dt, ev); if (s.phase !== 'playing' || s.roundDelay > 0) return;
    if (p.attack) {
      p.attack.timer += dt; const a = p.attack;
      if (!a.resolved && a.timer >= a.windup) { a.resolved = true; const def = a.def, dist = Math.abs(r.x - p.x); if (dist > def.range) { s.lastAction = 'whiff'; ev.push({ type: 'whiff', by: 'player', kind: a.kind, x: p.x }); } else if (r.state === 'idle' && r.guard === def.height) { s.lastAction = 'blocked'; addLog(s, 'karatechamp.blocked', { height: def.height, move: def.type }, 'bad'); ev.push({ type: 'block', by: 'rival', kind: a.kind, height: def.height, attackType: def.type, x: r.x, player: s.playerPoints, rival: s.rivalPoints }); } else { addLog(s, 'karatechamp.landed', { height: def.height, move: def.type, player: s.playerPoints + 1, rival: s.rivalPoints }, 'good'); registerPoint(s, 'player', ev); return; } }
      if (p.attack && p.attack.timer >= p.attack.total) p.attack = null;
    }
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05), n = Math.max(1, Math.ceil(step / 0.005)); for (let i = 0; i < n && s.phase === 'playing'; i += 1) { substep(s, step / n, ev); if (s.phase !== 'playing') break; }
    if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; } return ev;
  }
  function counts(s) {
    const a = s.player.attack, ra = s.rival.attack, dist = Math.abs(s.rival.x - s.player.x); const guardOpen = s.rival.state !== 'idle';
    return { phase: s.phase, time: s.time, score: s.score, playerPoints: s.playerPoints, rivalPoints: s.rivalPoints, pointsToWin: s.pointsToWin, roundDelay: s.roundDelay, roundOffset: s.roundOffset, timeInRound: s.time, distance: dist, lastAction: s.lastAction, input: Object.assign({}, s.input), player: { x: s.player.x, vx: s.player.vx, speed: s.player.speed, attacking: !!a, attack: a ? { kind: a.kind, height: a.height, type: a.type, timer: a.timer, windup: a.windup, active: a.active, total: a.total, phase: a.timer < a.windup ? 'windup' : a.timer < a.windup + a.active ? 'active' : 'recovery' } : null }, rival: { x: s.rival.x, vx: s.rival.vx, speed: s.rival.speed, guard: s.rival.guard, guardTimer: s.rival.guardTimer, state: guardOpen ? 'open' : 'idle', attackCooldown: s.rival.attackCooldown, attacking: !!ra, attack: ra ? { kind: ra.kind, height: ra.height, type: ra.type, timer: ra.timer, windup: ra.windup, active: ra.active, total: ra.total, phase: ra.timer < ra.windup ? 'windup' : ra.timer < ra.windup + ra.active ? 'active' : 'recovery' } : null }, reason: s.reason, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.KarateChampCore = { W, H, HH, FLOOR_Y, X_MIN, X_MAX, START_PLAYER, START_RIVAL, MIN_SEPARATION, PLAYER_SPEED, RIVAL_SPEED, RIVAL_STOP_NEAR, RIVAL_STOP_FAR, POINTS_TO_WIN, POINT_SCORE, WIN_BONUS, ROUND_DELAY, RIVAL_WINDUP_BONUS, RIVAL_RECOVERY_BONUS, RIVAL_GUARD_MIN, RIVAL_GUARD_RANGE, RIVAL_ATTACK_COOLDOWN_MIN, RIVAL_ATTACK_COOLDOWN_RANGE, RIVAL_ATTACK_RANGE, ATTACKS, create, start, update, setInput, attack, counts };
})();
