(function () {
  const W = 720, H = 640, HH = 58, ARENA = { left: 44, right: 676, top: 92, bottom: 588 };
  const PLAYER_R = 12, RIVAL_R = 12, BULLET_R = 4, PLAYER_SPEED = 220, RIVAL_SPEED = 150, RIVAL_SPEED_STEP = 6, RIVAL_SPEED_CAP = 30;
  const PLAYER_BULLET_SPEED = 560, RIVAL_BULLET_SPEED = 400, FIRE_COOLDOWN = 0.3, RIVAL_FIRE_COOLDOWN = 1.15, RIVAL_FIRE_STEP = 0.05, RIVAL_FIRE_MIN = 0.75, RIVAL_FIRST_SHOT = 1.0, AI_LEAD = 0.6, AI_SPREAD = 0.085, BULLET_TTL = 1.8;
  const POINTS_TO_WIN = 5, HIT_SCORE = 100, WIN_BONUS = 500, ROUND_DELAY = 1.15, MAX_LOG = 20;
  const SPAWN_PLAYER = { x: 120, y: 164 }, SPAWN_RIVAL = { x: 600, y: 164 };
  const COVERS = [ { x: 200, y: 268, r: 21, type: 'cactus' }, { x: 520, y: 268, r: 28, type: 'crate' }, { x: 360, y: 372, r: 22, type: 'cactus' }, { x: 142, y: 478, r: 26, type: 'crate' }, { x: 588, y: 464, r: 21, type: 'cactus' } ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rand(s) { s.rngState = (Math.imul(s.rngState, 1664525) + 1013904223) >>> 0; return s.rngState / 4294967296; }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
  function segmentCircleDist(ax, ay, bx, by, cx, cy) { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy; if (l2 < 1e-9) return dist(ax, ay, cx, cy); const t = clamp(((cx - ax) * dx + (cy - ay) * dy) / l2, 0, 1); return dist(ax + dx * t, ay + dy * t, cx, cy); }
  function hasLOS(ax, ay, bx, by, covers) { for (const c of covers) { if (segmentCircleDist(ax, ay, bx, by, c.x, c.y) < c.r + BULLET_R) return false; } return true; }
  function collideEntity(e, r, covers) {
    e.x = clamp(e.x, ARENA.left + r, ARENA.right - r); e.y = clamp(e.y, ARENA.top + r, ARENA.bottom - r);
    for (const c of covers) { let dx = e.x - c.x, dy = e.y - c.y, d = Math.hypot(dx, dy), min = r + c.r; if (d < min) { if (d < 1e-5) { dx = 1; dy = 0; d = 1; } e.x = c.x + dx / d * min; e.y = c.y + dy / d * min; e.x = clamp(e.x, ARENA.left + r, ARENA.right - r); e.y = clamp(e.y, ARENA.top + r, ARENA.bottom - r); } }
  }
  function leadDir(s, fromX, fromY, tx, ty, tvx, tvy, speed) {
    const rx = tx - fromX, ry = ty - fromY, a = tvx * tvx + tvy * tvy - speed * speed, b = 2 * (rx * tvx + ry * tvy), c = rx * rx + ry * ry; let t = 0;
    if (Math.abs(a) < 1e-6) { if (Math.abs(b) > 1e-6) t = Math.max(0, -c / b); } else { const disc = b * b - 4 * a * c; if (disc >= 0) { const sq = Math.sqrt(disc), t1 = (-b - sq) / (2 * a), t2 = (-b + sq) / (2 * a); const good = [t1, t2].filter(v => v > 0); if (good.length) t = Math.min(...good); } }
    const px = rx + tvx * t, py = ry + tvy * t, len = Math.hypot(px, py) || 1; return { x: px / len, y: py / len, t };
  }
  function playerShotDir(s) { if (s.autoAim) return leadDir(s, s.player.x, s.player.y, s.rival.x, s.rival.y, s.rival.vx, s.rival.vy, PLAYER_BULLET_SPEED); return { x: s.aim.x, y: s.aim.y, t: 0 }; }
  function spawnBullet(s, owner, x, y, dx, dy, speed) { const b = { id: s.seq += 1, owner, x, y, vx: dx * speed, vy: dy * speed, radius: BULLET_R, ttl: BULLET_TTL }; s.bullets.push(b); return b; }
  function resetRound(s, ev) { s.player.x = SPAWN_PLAYER.x; s.player.y = SPAWN_PLAYER.y; s.player.vx = 0; s.player.vy = 0; s.rival.x = SPAWN_RIVAL.x; s.rival.y = SPAWN_RIVAL.y; s.rival.vx = 0; s.rival.vy = 0; s.bullets = []; s.cooldown = 0; s.roundDelay = 0; s.aiFire = RIVAL_FIRST_SHOT; s.aiThink = 0.25; s.aiStrafe = 1; s.lastRoundWinner = null; if (ev) ev.push({ type: 'roundStart', player: s.playerPoints, rival: s.rivalPoints, round: s.playerPoints + s.rivalPoints + 1 }); }
  function create() {
    return { phase: 'ready', log: [], time: 0, score: 0, playerPoints: 0, rivalPoints: 0, pointsToWin: POINTS_TO_WIN, seq: 0, rngState: 0x51ed270b, player: { x: SPAWN_PLAYER.x, y: SPAWN_PLAYER.y, vx: 0, vy: 0, r: PLAYER_R, speed: PLAYER_SPEED }, rival: { x: SPAWN_RIVAL.x, y: SPAWN_RIVAL.y, vx: 0, vy: 0, r: RIVAL_R, speed: RIVAL_SPEED }, covers: COVERS.map(c => Object.assign({}, c)), playerBullets: null, bullets: [], cooldown: 0, roundDelay: 0, move: { x: 0, y: 0 }, aim: { x: 1, y: 0 }, autoAim: true, aiFire: RIVAL_FIRST_SHOT, aiThink: 0.25, aiStrafe: 1, lastRoundWinner: null, reason: null, pendingEvents: [] };
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.time = 0; s.score = 0; s.playerPoints = 0; s.rivalPoints = 0; s.pointsToWin = POINTS_TO_WIN; s.rngState = 0x51ed270b; s.seq = 0; s.move = { x: 0, y: 0 }; s.autoAim = true; s.aim = { x: 1, y: 0 }; s.lastRoundWinner = null; s.reason = null; s.pendingEvents = []; s.player = { x: SPAWN_PLAYER.x, y: SPAWN_PLAYER.y, vx: 0, vy: 0, r: PLAYER_R, speed: PLAYER_SPEED }; s.rival = { x: SPAWN_RIVAL.x, y: SPAWN_RIVAL.y, vx: 0, vy: 0, r: RIVAL_R, speed: RIVAL_SPEED }; s.covers = COVERS.map(c => Object.assign({}, c)); s.bullets = []; s.cooldown = 0; s.roundDelay = 0; resetRound(s, null); addLog(s, 'gunfight.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dx, dy) { if (s.phase !== 'playing') return false; let x = Number(dx) || 0, y = Number(dy) || 0; const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; } if (len === 0) { x = 0; y = 0; } s.move = { x, y }; return true; }
  function setAim(s, dx, dy) { if (s.phase !== 'playing') return false; if (dx === null || dx === undefined) { s.autoAim = true; return true; } const x = Number(dx) || 0, y = Number(dy) || 0, len = Math.hypot(x, y); if (len < 1e-4) return false; s.aim = { x: x / len, y: y / len }; s.autoAim = false; return true; }
  function fire(s) {
    if (s.phase !== 'playing' || s.roundDelay > 0 || s.cooldown > 0) return false; const d = playerShotDir(s), b = spawnBullet(s, 'player', s.player.x + d.x * (PLAYER_R + 5), s.player.y + d.y * (PLAYER_R + 5), d.x, d.y, PLAYER_BULLET_SPEED); s.cooldown = FIRE_COOLDOWN; addEvent(s, { type: 'shot', owner: 'player', x: b.x, y: b.y, vx: b.vx, vy: b.vy, auto: s.autoAim }); return true;
  }
  function rivalFire(s, ev) {
    const dx = s.player.x - s.rival.x, dy = s.player.y - s.rival.y, d = Math.hypot(dx, dy) || 1, travel = d / RIVAL_BULLET_SPEED; let tx = s.player.x + s.player.vx * travel * AI_LEAD, ty = s.player.y + s.player.vy * travel * AI_LEAD; let ang = Math.atan2(ty - s.rival.y, tx - s.rival.x) + (rand(s) * 2 - 1) * AI_SPREAD; const dx2 = Math.cos(ang), dy2 = Math.sin(ang); const b = spawnBullet(s, 'rival', s.rival.x + dx2 * (RIVAL_R + 5), s.rival.y + dy2 * (RIVAL_R + 5), dx2, dy2, RIVAL_BULLET_SPEED); s.aiFire = Math.max(RIVAL_FIRE_MIN, RIVAL_FIRE_COOLDOWN - s.playerPoints * RIVAL_FIRE_STEP); ev.push({ type: 'shot', owner: 'rival', x: b.x, y: b.y, vx: b.vx, vy: b.vy });
  }
  function registerHit(s, by, ev) {
    s.bullets = []; s.roundDelay = ROUND_DELAY; s.lastRoundWinner = by; s.player.vx = 0; s.player.vy = 0; s.rival.vx = 0; s.rival.vy = 0; s.move = { x: 0, y: 0 };
    if (by === 'player') { s.playerPoints += 1; s.score += HIT_SCORE; addLog(s, 'gunfight.roundPlayer', { player: s.playerPoints, rival: s.rivalPoints }, 'good'); ev.push({ type: 'hit', by: 'player', x: s.rival.x, y: s.rival.y, player: s.playerPoints, rival: s.rivalPoints, score: s.score }); }
    else { s.rivalPoints += 1; addLog(s, 'gunfight.roundRival', { player: s.playerPoints, rival: s.rivalPoints }, 'bad'); ev.push({ type: 'hit', by: 'rival', x: s.player.x, y: s.player.y, player: s.playerPoints, rival: s.rivalPoints, score: s.score }); }
  }
  function finishMatch(s, ev) {
    const won = s.playerPoints >= s.pointsToWin && s.playerPoints > s.rivalPoints; if (won) { s.score += WIN_BONUS; s.phase = 'won'; s.reason = 'points'; addLog(s, 'gunfight.won', { player: s.playerPoints, rival: s.rivalPoints, score: s.score }, 'good'); } else { s.phase = 'lost'; s.reason = 'points'; addLog(s, 'gunfight.lost', { player: s.playerPoints, rival: s.rivalPoints, score: s.score }, 'bad'); }
    s.bullets = []; s.roundDelay = 0; s.lastRoundWinner = won ? 'player' : 'rival'; ev.push({ type: 'matchEnd', won, reason: 'points', score: s.score, playerPoints: s.playerPoints, rivalPoints: s.rivalPoints, time: s.time });
  }
  function substep(s, dt, ev) {
    s.time += dt;
    if (s.roundDelay > 0) { s.roundDelay = Math.max(0, s.roundDelay - dt); if (s.roundDelay <= 0) { if (s.playerPoints >= s.pointsToWin || s.rivalPoints >= s.pointsToWin) finishMatch(s, ev); else resetRound(s, ev); } return; }
    const p = s.player, r = s.rival, mv = s.move;
    p.vx = mv.x * PLAYER_SPEED; p.vy = mv.y * PLAYER_SPEED; p.x += p.vx * dt; p.y += p.vy * dt; collideEntity(p, PLAYER_R, s.covers);
    s.cooldown = Math.max(0, s.cooldown - dt);
    s.aiThink -= dt; if (s.aiThink <= 0) { s.aiThink = 0.65 + rand(s) * 0.65; s.aiStrafe = rand(s) < 0.5 ? -1 : 1; }
    const dx = p.x - r.x, dy = p.y - r.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d, los = hasLOS(r.x, r.y, p.x, p.y, s.covers);
    let tx = 0, ty = 0; const px = -ny * s.aiStrafe, py = nx * s.aiStrafe;
    if (los) { if (d > 190) { tx += nx; ty += ny; tx += px * 0.5; ty += py * 0.5; } else if (d < 115) { tx -= nx; ty -= ny; tx += px * 0.65; ty += py * 0.65; } else { tx += px; ty += py; } }
    else { tx += nx + px * 0.4; ty += ny + py * 0.4; }
    const len = Math.hypot(tx, ty) || 1, rSpeed = RIVAL_SPEED + Math.min(RIVAL_SPEED_CAP, s.playerPoints * RIVAL_SPEED_STEP); r.vx = tx / len * rSpeed; r.vy = ty / len * rSpeed; r.x += r.vx * dt; r.y += r.vy * dt; collideEntity(r, RIVAL_R, s.covers);
    s.aiFire = Math.max(0, s.aiFire - dt); if (los && s.aiFire <= 0 && d < 560) rivalFire(s, ev);
    for (let i = s.bullets.length - 1; i >= 0; i -= 1) {
      const b = s.bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.ttl -= dt;
      if (b.ttl <= 0 || b.x < ARENA.left || b.x > ARENA.right || b.y < ARENA.top || b.y > ARENA.bottom) { s.bullets.splice(i, 1); continue; }
      let hitCover = null; for (const c of s.covers) { if (dist(b.x, b.y, c.x, c.y) <= c.r + BULLET_R) { hitCover = c; break; } }
      if (hitCover) { ev.push({ type: 'coverHit', x: b.x, y: b.y, cover: hitCover.type }); s.bullets.splice(i, 1); continue; }
      if (b.owner === 'player' && dist(b.x, b.y, r.x, r.y) <= RIVAL_R + BULLET_R) { s.bullets.splice(i, 1); registerHit(s, 'player', ev); return; }
      if (b.owner === 'rival' && dist(b.x, b.y, p.x, p.y) <= PLAYER_R + BULLET_R) { s.bullets.splice(i, 1); registerHit(s, 'rival', ev); return; }
    }
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05), n = Math.max(1, Math.ceil(step / 0.006)); for (let i = 0; i < n && s.phase === 'playing'; i += 1) substep(s, step / n, ev);
    if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; } return ev;
  }
  function counts(s) {
    const aim = s.autoAim ? leadDir(s, s.player.x, s.player.y, s.rival.x, s.rival.y, s.rival.vx, s.rival.vy, PLAYER_BULLET_SPEED) : { x: s.aim.x, y: s.aim.y, t: 0 };
    return { phase: s.phase, time: s.time, score: s.score, playerPoints: s.playerPoints, rivalPoints: s.rivalPoints, pointsToWin: s.pointsToWin, lastRoundWinner: s.lastRoundWinner, player: Object.assign({}, s.player, { points: s.playerPoints }), rival: Object.assign({}, s.rival, { points: s.rivalPoints }), bullets: s.bullets.map(b => Object.assign({}, b)), covers: s.covers.map(c => Object.assign({}, c)), cooldown: s.cooldown, roundDelay: s.roundDelay, move: Object.assign({}, s.move), aim: { x: aim.x, y: aim.y, auto: s.autoAim, leadTime: aim.t }, autoAim: s.autoAim, aiFire: s.aiFire, aiStrafe: s.aiStrafe, arena: Object.assign({}, ARENA), reason: s.reason, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.GunFightCore = { W, H, HH, ARENA, PLAYER_R, RIVAL_R, BULLET_R, PLAYER_SPEED, RIVAL_SPEED, RIVAL_SPEED_STEP, RIVAL_SPEED_CAP, PLAYER_BULLET_SPEED, RIVAL_BULLET_SPEED, FIRE_COOLDOWN, RIVAL_FIRE_COOLDOWN, RIVAL_FIRE_STEP, RIVAL_FIRE_MIN, RIVAL_FIRST_SHOT, AI_LEAD, AI_SPREAD, BULLET_TTL, POINTS_TO_WIN, HIT_SCORE, WIN_BONUS, ROUND_DELAY, SPAWN_PLAYER, SPAWN_RIVAL, COVERS, create, start, update, setMove, setAim, fire, counts, hasLOS };
})();
