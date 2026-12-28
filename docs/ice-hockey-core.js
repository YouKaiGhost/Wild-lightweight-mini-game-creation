(function () {
  const W = 720, H = 640, HH = 58, WORLD_W = 1240, WORLD_H = 540, VIEW_OFFSET_Y = HH + 21, RINK = { left: 46, right: 1194, top: 46, bottom: 494 }, CENTER_X = 620, CENTER_Y = 270;
  const MOUTH_TOP = 216, MOUTH_BOTTOM = 324, GOAL_LEFT_X = 64, GOAL_RIGHT_X = 1176, PLAYER_START = { x: 360, y: 270 }, RIVAL_START = { x: 880, y: 270 }, PUCK_START = { x: 620, y: 270 };
  const PLAYER_R = 15, RIVAL_R = 15, PUCK_R = 8, GOALIE_R = 18, GOALIE_X = [92, 1148], GOALIE_MIN_Y = MOUTH_TOP + GOALIE_R, GOALIE_MAX_Y = MOUTH_BOTTOM - GOALIE_R, GOALIE_SPEED = 175, GOALIE_IDLE_SPEED = 80;
  const PLAYER_SPEED = 190, RIVAL_SPEED = 155, PLAYER_SHOT_SPEED = 520, RIVAL_SHOT_SPEED = 440, PUCK_FRICTION = 135, PUCK_STOP = 8, BOARD_BOUNCE = 0.86, GOALIE_BOUNCE = 0.78;
  const PICKUP_RADIUS = 30, PICKUP_LOCK = 0.3, STEAL_RADIUS = 32, STEAL_COOLDOWN = 0.5, PLAYER_SHOOT_COOLDOWN = 0.35, RIVAL_SHOOT_COOLDOWN = 0.9, RIVAL_FIRST_SHOT = 0.55, RIVAL_REACT = 0.45;
  const GOALS_TO_WIN = 5, MATCH_TIME = 40, GOAL_PAUSE = 1.15, GOAL_POINTS = 100, WIN_BONUS = 500, AI_AIM_ERROR = 0.065, AUTO_CORNER_INSET = 14, MAX_LOG = 20;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rand(s) { s.rngState = (Math.imul(s.rngState, 1664525) + 1013904223) >>> 0; return s.rngState / 4294967296; }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function leftCornerY(s) { const gy = s.goalies[0].y, hi = MOUTH_TOP + AUTO_CORNER_INSET, lo = MOUTH_BOTTOM - AUTO_CORNER_INSET; if (Math.abs(gy - CENTER_Y) < 4) return s.rival.y <= CENTER_Y ? lo : hi; return gy <= CENTER_Y ? lo : hi; }
  function rightCornerY(s) { const gy = s.goalies[1].y, hi = MOUTH_TOP + AUTO_CORNER_INSET, lo = MOUTH_BOTTOM - AUTO_CORNER_INSET; if (Math.abs(gy - CENTER_Y) < 4) return s.player.y <= CENTER_Y ? lo : hi; return gy <= CENTER_Y ? lo : hi; }
  function playerShotDir(s) { if (!s.autoAim) return { x: s.aim.x, y: s.aim.y }; const tx = GOAL_RIGHT_X + 12, ty = rightCornerY(s), dx = tx - s.puck.x, dy = ty - s.puck.y, len = Math.hypot(dx, dy) || 1; return { x: dx / len, y: dy / len }; }
  function makeSkater(x, y, dirx, diry, r, speed) { return { x, y, vx: 0, vy: 0, dirx, diry, r, speed }; }
  function resetFaceoff(s) {
    s.player = makeSkater(PLAYER_START.x, PLAYER_START.y, 1, 0, PLAYER_R, PLAYER_SPEED); s.rival = makeSkater(RIVAL_START.x, RIVAL_START.y, -1, 0, RIVAL_R, RIVAL_SPEED); s.puck = { x: PUCK_START.x, y: PUCK_START.y, vx: 0, vy: 0, r: PUCK_R }; s.goalies = [{ side: 'left', x: GOALIE_X[0], y: CENTER_Y, r: GOALIE_R, vy: 0 }, { side: 'right', x: GOALIE_X[1], y: CENTER_Y, r: GOALIE_R, vy: 0 }];
    s.possessor = null; s.pickupLock = 0.15; s.stealCooldown = 0.25; s.shootCooldown = 0; s.rivalShootTimer = RIVAL_FIRST_SHOT; s.goalPause = 0; s.faceoffNudge = 0;
  }
  function create() {
    const s = { phase: 'ready', log: [], time: 0, timeLeft: MATCH_TIME, matchTime: MATCH_TIME, suddenDeath: false, score: 0, playerGoals: 0, rivalGoals: 0, goalsToWin: GOALS_TO_WIN, rngState: 0x1cec0de5, seq: 0, player: null, rival: null, goalies: [], puck: null, possessor: null, pickupLock: 0, stealCooldown: 0, shootCooldown: 0, rivalShootTimer: RIVAL_FIRST_SHOT, goalPause: 0, shots: 0, saves: 0, steals: 0, input: { left: false, right: false, up: false, down: false }, aim: { x: 1, y: 0 }, autoAim: true, reason: null, pendingEvents: [] };
    resetFaceoff(s); s.pickupLock = 0; return s;
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.time = 0; s.timeLeft = MATCH_TIME; s.matchTime = MATCH_TIME; s.suddenDeath = false; s.score = 0; s.playerGoals = 0; s.rivalGoals = 0; s.goalsToWin = GOALS_TO_WIN; s.rngState = 0x1cec0de5; s.seq = 0; s.shots = 0; s.saves = 0; s.steals = 0; s.input = { left: false, right: false, up: false, down: false }; s.aim = { x: 1, y: 0 }; s.autoAim = true; s.reason = null; s.pendingEvents = []; resetFaceoff(s); addLog(s, 'icehockey.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setInput(s, input) { if (s.phase !== 'playing') return false; const o = input || {}; s.input = { left: !!o.left, right: !!o.right, up: !!o.up, down: !!o.down }; return true; }
  function setAim(s, dx, dy) { if (s.phase !== 'playing') return false; if (dx === null || dx === undefined) { s.autoAim = true; return true; } const x = Number(dx) || 0, y = Number(dy) || 0, len = Math.hypot(x, y); if (len < 1e-4) return false; s.aim = { x: x / len, y: y / len }; s.autoAim = false; return true; }
  function fire(s) {
    if (s.phase !== 'playing' || s.goalPause > 0 || s.possessor !== 'player' || s.shootCooldown > 0) return false; const d = playerShotDir(s), p = s.puck; p.vx = d.x * PLAYER_SHOT_SPEED; p.vy = d.y * PLAYER_SHOT_SPEED; s.possessor = null; s.pickupLock = PICKUP_LOCK; s.shootCooldown = PLAYER_SHOOT_COOLDOWN; s.shots += 1; addEvent(s, { type: 'shot', by: 'player', x: p.x, y: p.y, vx: p.vx, vy: p.vy, auto: s.autoAim }); return true;
  }
  function collideCircle(e, r, ox, oy, orad, other) {
    const dx = e.x - ox, dy = e.y - oy, d = Math.hypot(dx, dy), min = r + orad; if (d >= min || d < 1e-6) { if (d < 1e-6) { e.x = ox + min; } return false; } const nx = dx / d, ny = dy / d; e.x = ox + nx * min; e.y = oy + ny * min; if (other && other.vx !== undefined) { e.vx = other.vx; e.vy = other.vy; } return true;
  }
  function moveSkater(s, sk, dx, dy, dt, isPlayer) {
    sk.vx = dx * sk.speed; sk.vy = dy * sk.speed; sk.x += sk.vx * dt; sk.y += sk.vy * dt; const len = Math.hypot(dx, dy); if (len > 0.01) { sk.dirx = dx / len; sk.diry = dy / len; }
    sk.x = clamp(sk.x, RINK.left + sk.r, RINK.right - sk.r); sk.y = clamp(sk.y, RINK.top + sk.r, RINK.bottom - sk.r);
    for (const g of s.goalies) collideCircle(sk, sk.r, g.x, g.y, g.r, null);
    const other = isPlayer ? s.rival : s.player; collideCircle(sk, sk.r, other.x, other.y, other.r, null);
    sk.x = clamp(sk.x, RINK.left + sk.r, RINK.right - sk.r); sk.y = clamp(sk.y, RINK.top + sk.r, RINK.bottom - sk.r);
  }
  function syncPuckToPossessor(s) { const sk = s.possessor === 'player' ? s.player : s.rival; const off = sk.r + 7; s.puck.x = clamp(sk.x + sk.dirx * off, RINK.left + PUCK_R, RINK.right - PUCK_R); s.puck.y = clamp(sk.y + sk.diry * off, RINK.top + PUCK_R, RINK.bottom - PUCK_R); s.puck.vx = sk.vx; s.puck.vy = sk.vy; }
  function rivalShoot(s, ev) {
    const p = s.puck, tx = GOAL_LEFT_X - 10, ty = leftCornerY(s); let ang = Math.atan2(ty - p.y, tx - p.x) + (rand(s) * 2 - 1) * AI_AIM_ERROR, dx = Math.cos(ang), dy = Math.sin(ang); p.vx = dx * RIVAL_SHOT_SPEED; p.vy = dy * RIVAL_SHOT_SPEED; s.possessor = null; s.pickupLock = PICKUP_LOCK; s.rivalShootTimer = RIVAL_SHOOT_COOLDOWN; s.shots += 1; ev.push({ type: 'shot', by: 'rival', x: p.x, y: p.y, vx: p.vx, vy: p.vy });
  }
  function registerGoal(s, side, ev) {
    const byPlayer = side === 'right'; s.goalPause = GOAL_PAUSE; s.possessor = null; s.puck.vx = 0; s.puck.vy = 0; s.pickupLock = GOAL_PAUSE; s.input = { left: false, right: false, up: false, down: false };
    if (byPlayer) { s.playerGoals += 1; s.score += GOAL_POINTS; addLog(s, 'icehockey.goalPlayer', { player: s.playerGoals, rival: s.rivalGoals }, 'good'); ev.push({ type: 'goal', by: 'player', x: s.puck.x, y: s.puck.y, player: s.playerGoals, rival: s.rivalGoals, score: s.score }); }
    else { s.rivalGoals += 1; addLog(s, 'icehockey.goalRival', { player: s.playerGoals, rival: s.rivalGoals }, 'bad'); ev.push({ type: 'goal', by: 'rival', x: s.puck.x, y: s.puck.y, player: s.playerGoals, rival: s.rivalGoals, score: s.score }); }
  }
  function finishMatch(s, ev, reason) {
    const won = s.playerGoals > s.rivalGoals; if (won) s.score += WIN_BONUS; s.phase = won ? 'won' : 'lost'; s.reason = reason || 'time'; s.goalPause = 0; s.possessor = null; s.puck.vx = 0; s.puck.vy = 0;
    if (won) addLog(s, 'icehockey.won', { player: s.playerGoals, rival: s.rivalGoals, score: s.score }, 'good'); else addLog(s, 'icehockey.lost', { player: s.playerGoals, rival: s.rivalGoals, score: s.score }, 'bad');
    ev.push({ type: 'matchEnd', won, reason: s.reason, score: s.score, playerGoals: s.playerGoals, rivalGoals: s.rivalGoals, timeLeft: s.timeLeft, suddenDeath: s.suddenDeath, shots: s.shots, saves: s.saves, steals: s.steals, time: s.time });
  }
  function finishPause(s, ev) {
    s.goalPause = 0; const target = s.playerGoals >= s.goalsToWin || s.rivalGoals >= s.goalsToWin, clockOver = s.timeLeft <= 0;
    if (target || (clockOver && s.playerGoals !== s.rivalGoals)) { finishMatch(s, ev, target ? 'goals' : 'time'); return; }
    if (clockOver && s.playerGoals === s.rivalGoals && !s.suddenDeath) { s.suddenDeath = true; addLog(s, 'icehockey.suddenDeath', { player: s.playerGoals, rival: s.rivalGoals }, 'system'); ev.push({ type: 'suddenDeath', player: s.playerGoals, rival: s.rivalGoals }); }
    resetFaceoff(s); ev.push({ type: 'faceoff', player: s.playerGoals, rival: s.rivalGoals });
  }
  function updateGoalies(s, dt) {
    for (let i = 0; i < 2; i += 1) { const g = s.goalies[i], leftSide = i === 0, inHalf = leftSide ? s.puck.x <= CENTER_X + 60 : s.puck.x >= CENTER_X - 60, targetY = inHalf ? clamp(s.puck.y, GOALIE_MIN_Y, GOALIE_MAX_Y) : CENTER_Y, speed = inHalf ? GOALIE_SPEED : GOALIE_IDLE_SPEED, before = g.y, diff = targetY - g.y; g.y = clamp(g.y + clamp(diff, -speed * dt, speed * dt), GOALIE_MIN_Y, GOALIE_MAX_Y); g.vy = (g.y - before) / dt; }
  }
  function updateRivalAI(s, dt, ev) {
    const r = s.rival; let tx, ty; if (s.possessor === 'rival') { const laneY = leftCornerY(s); const driveY = laneY < CENTER_Y ? laneY - 20 : laneY + 20; if (r.x > 430) { tx = 360; ty = clamp(driveY, MOUTH_TOP + 40, MOUTH_BOTTOM - 40); } else { tx = GOAL_LEFT_X - 20; ty = laneY; } s.rivalShootTimer = Math.max(0, s.rivalShootTimer - dt); if (s.rivalShootTimer <= 0 && r.x < 470) rivalShoot(s, ev); }
    else if (s.possessor === 'player') { tx = s.player.x + s.player.vx * 0.12; ty = s.player.y + s.player.vy * 0.12; }
    else { tx = s.puck.x + s.puck.vx * 0.1; ty = s.puck.y + s.puck.vy * 0.1; }
    let dx = tx - r.x, dy = ty - r.y; const len = Math.hypot(dx, dy) || 1; let mx = dx / len, my = dy / len;
    if (Math.hypot(dx, dy) < 8 && s.possessor !== 'rival') { mx = 0; my = 0; }
    moveSkater(s, r, mx, my, dt, false);
  }
  function stealOrPickup(s, ev) {
    const p = s.puck; if (s.possessor) { const oppName = s.possessor === 'player' ? 'rival' : 'player', opp = oppName === 'rival' ? s.rival : s.player, holder = s.possessor === 'player' ? s.player : s.rival; if (s.stealCooldown <= 0 && Math.hypot(opp.x - holder.x, opp.y - holder.y) <= opp.r + holder.r + 2) { s.possessor = oppName; s.stealCooldown = STEAL_COOLDOWN; s.pickupLock = 0.12; s.steals += 1; if (oppName === 'rival') s.rivalShootTimer = Math.max(s.rivalShootTimer, 0.3); ev.push({ type: 'steal', by: oppName, x: opp.x, y: opp.y }); } return; }
    if (s.pickupLock > 0) return; const dP = Math.hypot(p.x - s.player.x, p.y - s.player.y), dR = Math.hypot(p.x - s.rival.x, p.y - s.rival.y); const canP = dP <= PICKUP_RADIUS, canR = dR <= PICKUP_RADIUS; if (!canP && !canR) return; const by = canP && (!canR || dP <= dR) ? 'player' : 'rival'; s.possessor = by; s.pickupLock = 0.1; p.vx = 0; p.vy = 0; if (by === 'rival') s.rivalShootTimer = Math.max(s.rivalShootTimer, 0.3); ev.push({ type: 'pickup', by, x: p.x, y: p.y });
  }
  function freePuck(s, dt, ev) {
    const p = s.puck; const sp = Math.hypot(p.vx, p.vy); if (sp > 0) { const decel = PUCK_FRICTION * dt, ns = sp - decel; if (ns <= PUCK_STOP) { p.vx = 0; p.vy = 0; } else { p.vx = p.vx / sp * ns; p.vy = p.vy / sp * ns; } }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.x >= GOAL_RIGHT_X && p.y >= MOUTH_TOP && p.y <= MOUTH_BOTTOM) { registerGoal(s, 'right', ev); return; } if (p.x <= GOAL_LEFT_X && p.y >= MOUTH_TOP && p.y <= MOUTH_BOTTOM) { registerGoal(s, 'left', ev); return; }
    if (p.x < RINK.left + p.r) { p.x = RINK.left + p.r; p.vx = Math.abs(p.vx) * BOARD_BOUNCE; } else if (p.x > RINK.right - p.r) { p.x = RINK.right - p.r; p.vx = -Math.abs(p.vx) * BOARD_BOUNCE; }
    if (p.y < RINK.top + p.r) { p.y = RINK.top + p.r; p.vy = Math.abs(p.vy) * BOARD_BOUNCE; } else if (p.y > RINK.bottom - p.r) { p.y = RINK.bottom - p.r; p.vy = -Math.abs(p.vy) * BOARD_BOUNCE; }
    for (const g of s.goalies) { const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy), min = p.r + g.r; if (d < min) { const nx = d > 1e-5 ? dx / d : (g.side === 'left' ? 1 : -1), ny = d > 1e-5 ? dy / d : 0; p.x = g.x + nx * min; p.y = g.y + ny * min; const vn = p.vx * nx + p.vy * ny; if (vn < 0) { p.vx -= (1 + GOALIE_BOUNCE) * vn * nx; p.vy -= (1 + GOALIE_BOUNCE) * vn * ny; } s.saves += 1; ev.push({ type: 'save', side: g.side, x: p.x, y: p.y }); break; } }
  }
  function substep(s, dt, ev) {
    s.time += dt;
    if (s.goalPause > 0) { s.goalPause = Math.max(0, s.goalPause - dt); s.pickupLock = Math.max(s.pickupLock, s.goalPause); if (s.goalPause <= 0) finishPause(s, ev); return; }
    s.timeLeft = Math.max(0, s.timeLeft - dt); s.pickupLock = Math.max(0, s.pickupLock - dt); s.stealCooldown = Math.max(0, s.stealCooldown - dt); s.shootCooldown = Math.max(0, s.shootCooldown - dt);
    const inp = s.input; let ix = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), iy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0); const il = Math.hypot(ix, iy); if (il > 1) { ix /= il; iy /= il; } moveSkater(s, s.player, ix, iy, dt, true);
    updateRivalAI(s, dt, ev); updateGoalies(s, dt);
    if (s.possessor) syncPuckToPossessor(s); else freePuck(s, dt, ev);
    if (s.phase !== 'playing' || s.goalPause > 0) return;
    stealOrPickup(s, ev); if (s.possessor) syncPuckToPossessor(s);
    if (s.timeLeft <= 0) { if (s.playerGoals !== s.rivalGoals) { finishMatch(s, ev, 'time'); return; } if (!s.suddenDeath) { s.suddenDeath = true; addLog(s, 'icehockey.suddenDeath', { player: s.playerGoals, rival: s.rivalGoals }, 'system'); ev.push({ type: 'suddenDeath', player: s.playerGoals, rival: s.rivalGoals }); } }
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05), n = Math.max(1, Math.ceil(step / 0.006)); for (let i = 0; i < n && s.phase === 'playing'; i += 1) { substep(s, step / n, ev); if (s.phase !== 'playing') break; }
    if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; } return ev;
  }
  function counts(s) {
    const dir = playerShotDir(s), cameraX = clamp(s.puck.x - W * 0.45, 0, WORLD_W - W), puckState = s.possessor === 'player' ? 'player' : s.possessor === 'rival' ? 'rival' : 'loose', input = Object.assign({}, s.input);
    return { phase: s.phase, time: s.time, timeLeft: s.timeLeft, matchTime: s.matchTime, suddenDeath: s.suddenDeath, score: s.score, playerGoals: s.playerGoals, rivalGoals: s.rivalGoals, goalsToWin: s.goalsToWin, player: Object.assign({}, s.player), rival: Object.assign({}, s.rival), puck: Object.assign({}, s.puck), goalies: s.goalies.map(g => Object.assign({}, g)), possessor: s.possessor, puckState, pickupLock: s.pickupLock, stealCooldown: s.stealCooldown, shootCooldown: s.shootCooldown, rivalShootTimer: s.rivalShootTimer, goalPause: s.goalPause, shots: s.shots, saves: s.saves, steals: s.steals, input, aim: { x: dir.x, y: dir.y, auto: s.autoAim }, autoAim: s.autoAim, cameraX, world: { w: WORLD_W, h: WORLD_H, viewOffsetY: VIEW_OFFSET_Y, rink: Object.assign({}, RINK), centerX: CENTER_X, centerY: CENTER_Y, mouthTop: MOUTH_TOP, mouthBottom: MOUTH_BOTTOM, goalLeftX: GOAL_LEFT_X, goalRightX: GOAL_RIGHT_X, goalieX: GOALIE_X.slice(), goalieMinY: GOALIE_MIN_Y, goalieMaxY: GOALIE_MAX_Y }, reason: s.reason, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.IceHockeyCore = { W, H, HH, WORLD_W, WORLD_H, VIEW_OFFSET_Y, RINK, CENTER_X, CENTER_Y, MOUTH_TOP, MOUTH_BOTTOM, GOAL_LEFT_X, GOAL_RIGHT_X, PLAYER_START, RIVAL_START, PUCK_START, PLAYER_R, RIVAL_R, PUCK_R, GOALIE_R, GOALIE_X, GOALIE_MIN_Y, GOALIE_MAX_Y, GOALIE_SPEED, GOALIE_IDLE_SPEED, PLAYER_SPEED, RIVAL_SPEED, PLAYER_SHOT_SPEED, RIVAL_SHOT_SPEED, PUCK_FRICTION, PUCK_STOP, BOARD_BOUNCE, GOALIE_BOUNCE, PICKUP_RADIUS, PICKUP_LOCK, STEAL_RADIUS, STEAL_COOLDOWN, PLAYER_SHOOT_COOLDOWN, RIVAL_SHOOT_COOLDOWN, RIVAL_FIRST_SHOT, RIVAL_REACT, GOALS_TO_WIN, MATCH_TIME, GOAL_PAUSE, GOAL_POINTS, WIN_BONUS, AI_AIM_ERROR, AUTO_CORNER_INSET, create, start, update, setInput, setAim, fire, counts };
})();
