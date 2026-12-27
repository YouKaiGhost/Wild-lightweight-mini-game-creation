(function () {
  const W = 720, H = 640, HEADER_H = 58, ARENA = { x: 26, y: 78, w: 668, h: 542 }, INNER = { x: 262, y: 216, w: 196, h: 212 };
  const CX = 360, CY = 340, ORBIT_RX = 252, ORBIT_RY = 188, START_X = 104, START_Y = 154, PLAYER_RADIUS = 9;
  const ROT_SPEED = 3.6, THRUST = 255, DRAG = 0.35, MAX_SPEED = 310, BOUNCE = 0.86, BULLET_SPEED = 560, BULLET_LIFE = 1.8, MAX_BULLETS = 2, MAX_BOUNCES = 2, FIRE_COOLDOWN = 0.15, BULLET_RADIUS = 4;
  const START_LIVES = 3, MAX_WAVE = 3, INVULN_TIME = 2.0, WAVE_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300, MAX_LOG = 26;
  const ENEMY_RADII = { droid: 16, command: 18, mine: 13 }, POINTS = { droid: 100, command: 200, mine: 50 };
  const MINE_SPOTS = [{ x: 180, y: 235 }, { x: 545, y: 455 }, { x: 360, y: 118 }, { x: 140, y: 470 }, { x: 580, y: 205 }, { x: 360, y: 565 }];
  const WAVES = [
    { id: 1, key: 'Droid Patrol', droids: 4, commands: 1, mines: 1, orbitSpeed: 0.55, fireEvery: 2.2, enemyBulletSpeed: 150, enemyBulletEvery: 1.8 },
    { id: 2, key: 'Command Line', droids: 5, commands: 2, mines: 2, orbitSpeed: 0.68, fireEvery: 1.9, enemyBulletSpeed: 170, enemyBulletEvery: 1.55 },
    { id: 3, key: 'Omega Siege', droids: 6, commands: 2, mines: 3, orbitSpeed: 0.82, fireEvery: 1.6, enemyBulletSpeed: 190, enemyBulletEvery: 1.3 }
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
  function segDist2(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy; let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = clamp(t, 0, 1); const qx = ax + dx * t, qy = ay + dy * t; return (px - qx) * (px - qx) + (py - qy) * (py - qy); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function orbitPos(angle) { return { x: CX + Math.cos(angle) * ORBIT_RX, y: CY + Math.sin(angle) * ORBIT_RY }; }
  function makeWave(s, n) {
    const def = WAVES[n - 1]; s.wave = n; s.def = def; s.name = def.key; s.enemies = []; s.enemySeq = 0;
    const total = def.droids + def.commands;
    for (let i = 0; i < total; i += 1) {
      const type = i < def.droids ? 'droid' : 'command'; const angle = (i / total) * Math.PI * 2 + (n - 1) * 0.35; const p = orbitPos(angle);
      s.enemySeq += 1; s.enemies.push({ id: s.enemySeq, type, enemyType: type, angle, radius: ENEMY_RADII[type], points: POINTS[type], x: p.x, y: p.y, vx: 0, vy: 0, fireTimer: type === 'command' ? 0.7 + (i - def.droids) * 0.55 : 0, hitFlash: 0 });
    }
    for (let i = 0; i < def.mines; i += 1) { const spot = MINE_SPOTS[(i + (n - 1)) % MINE_SPOTS.length]; s.enemySeq += 1; s.enemies.push({ id: s.enemySeq, type: 'mine', enemyType: 'mine', angle: 0, radius: ENEMY_RADII.mine, points: POINTS.mine, x: spot.x, y: spot.y, vx: 0, vy: 0, fireTimer: 0, hitFlash: 0 }); }
  }
  function resetPlayer(s, invuln) { s.player = { x: START_X, y: START_Y, vx: 0, vy: 0, angle: 0, invuln: invuln || 0, fireCooldown: 0 }; }
  function create() {
    const s = { phase: 'ready', log: [], score: 0, lives: START_LIVES, time: 0, won: false, reason: null, bullets: [], enemyBullets: [], pendingEvents: [], moveDir: 0, thrusting: false };
    resetPlayer(s, 0); makeWave(s, 1); s.phase = 'ready'; s.log = [];
    return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.log = []; s.bullets = []; s.enemyBullets = []; s.pendingEvents = []; s.bulletSeq = 0; s.ebulletSeq = 0; s.moveDir = 0; s.thrusting = false;
    resetPlayer(s, 1.0); makeWave(s, 1);
    addLog(s, 'omega.intro', {}, 'system'); addLog(s, 'omega.waveStart', { wave: 1, enemies: s.enemies.length, name: WAVES[0].key }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, input) {
    if (s.phase !== 'playing') return false;
    const v = { left: false, right: false, thrust: false };
    if (typeof input === 'string') { if (input === 'left') v.left = true; else if (input === 'right') v.right = true; else if (input === 'thrust') v.thrust = true; }
    else if (input && typeof input === 'object') { v.left = !!input.left; v.right = !!input.right; v.thrust = !!input.thrust; }
    s.moveDir = (v.right ? 1 : 0) - (v.left ? 1 : 0); s.thrusting = v.thrust; return true;
  }
  function fire(s) {
    if (s.phase !== 'playing' || s.player.fireCooldown > 0 || s.bullets.length >= MAX_BULLETS) return false;
    s.bulletSeq += 1; const a = s.player.angle, x = s.player.x + Math.cos(a) * 15, y = s.player.y + Math.sin(a) * 15;
    s.bullets.push({ id: s.bulletSeq, x, y, px: x, py: y, vx: Math.cos(a) * BULLET_SPEED, vy: Math.sin(a) * BULLET_SPEED, bounces: 0, life: BULLET_LIFE });
    s.player.fireCooldown = FIRE_COOLDOWN; s.pendingEvents = (s.pendingEvents || []).concat([{ type: 'shoot', x, y, angle: a }]); return true;
  }
  function bounceBox(obj, r, arena, inner, restitution) {
    let hit = false;
    if (obj.x < arena.x + r) { obj.x = arena.x + r; obj.vx = Math.abs(obj.vx) * restitution; hit = true; } else if (obj.x > arena.x + arena.w - r) { obj.x = arena.x + arena.w - r; obj.vx = -Math.abs(obj.vx) * restitution; hit = true; }
    if (obj.y < arena.y + r) { obj.y = arena.y + r; obj.vy = Math.abs(obj.vy) * restitution; hit = true; } else if (obj.y > arena.y + arena.h - r) { obj.y = arena.y + arena.h - r; obj.vy = -Math.abs(obj.vy) * restitution; hit = true; }
    const ix1 = inner.x - r, ix2 = inner.x + inner.w + r, iy1 = inner.y - r, iy2 = inner.y + inner.h + r;
    if (obj.x > ix1 && obj.x < ix2 && obj.y > iy1 && obj.y < iy2) {
      const dl = obj.x - ix1, dr = ix2 - obj.x, dt = obj.y - iy1, db = iy2 - obj.y; const m = Math.min(dl, dr, dt, db);
      if (m === dl) { obj.x = ix1; obj.vx = -Math.abs(obj.vx) * restitution; } else if (m === dr) { obj.x = ix2; obj.vx = Math.abs(obj.vx) * restitution; }
      else if (m === dt) { obj.y = iy1; obj.vy = -Math.abs(obj.vy) * restitution; } else { obj.y = iy2; obj.vy = Math.abs(obj.vy) * restitution; }
      hit = true;
    }
    return hit;
  }
  function insideBox(x, y, r, inner) { return x > inner.x - r && x < inner.x + inner.w + r && y > inner.y - r && y < inner.y + inner.h + r; }
  function hitPlayer(s, ev, reason, hx, hy) {
    s.lives -= 1; s.player.invuln = 0; s.bullets = []; s.enemyBullets = [];
    if (s.lives <= 0) {
      s.lives = 0; s.phase = 'lost'; s.won = false; s.reason = reason; s.moveDir = 0; s.thrusting = false;
      addLog(s, 'omega.hit', { lives: 0 }, 'bad'); addLog(s, 'omega.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x: hx, y: hy }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason }); return false;
    }
    s.moveDir = 0; s.thrusting = false;
    addLog(s, 'omega.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x: hx, y: hy });
    resetPlayer(s, INVULN_TIME);
    ev.push({ type: 'respawn', x: START_X, y: START_Y, lives: s.lives, invuln: INVULN_TIME });
    return true;
  }
  function finishWave(s, ev) {
    const cleared = s.wave; s.score += WAVE_BONUS; addLog(s, 'omega.waveClear', { wave: cleared, bonus: WAVE_BONUS }, 'good');
    if (cleared < MAX_WAVE) {
      ev.push({ type: 'waveClear', wave: cleared, bonus: WAVE_BONUS, nextWave: cleared + 1 });
      s.bullets = []; s.enemyBullets = []; s.moveDir = 0; s.thrusting = false; resetPlayer(s, 0.9); makeWave(s, cleared + 1);
      addLog(s, 'omega.waveStart', { wave: s.wave, enemies: s.enemies.length, name: WAVES[s.wave - 1].key }, 'system'); ev.push({ type: 'waveStart', wave: s.wave, enemies: s.enemies.length, name: WAVES[s.wave - 1].key });
    } else {
      const bonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += bonus; s.phase = 'won'; s.won = true; s.reason = 'clear'; s.moveDir = 0; s.thrusting = false;
      addLog(s, 'omega.matchWon', { score: s.score }, 'good'); ev.push({ type: 'waveClear', wave: cleared, bonus: WAVE_BONUS, nextWave: null }); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus });
    }
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.05), ev = [], def = s.def, p = s.player;
    if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - step);
    // rotate + thrust + drag
    p.angle += (s.moveDir || 0) * ROT_SPEED * step;
    if (s.thrusting) { p.vx += Math.cos(p.angle) * THRUST * step; p.vy += Math.sin(p.angle) * THRUST * step; }
    const drag = Math.max(0, 1 - DRAG * step); p.vx *= drag; p.vy *= drag;
    const sp = Math.hypot(p.vx, p.vy); if (sp > MAX_SPEED) { p.vx = (p.vx / sp) * MAX_SPEED; p.vy = (p.vy / sp) * MAX_SPEED; }
    p.x += p.vx * step; bounceBox(p, PLAYER_RADIUS, ARENA, INNER, BOUNCE);
    p.y += p.vy * step; bounceBox(p, PLAYER_RADIUS, ARENA, INNER, BOUNCE);
    // enemies: orbit, mine static, commands fire
    for (const e of s.enemies) {
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - step);
      if (e.type === 'mine') continue;
      e.angle += def.orbitSpeed * step; const np = orbitPos(e.angle);
      e.vx = -Math.sin(e.angle) * ORBIT_RX * def.orbitSpeed; e.vy = Math.cos(e.angle) * ORBIT_RY * def.orbitSpeed; e.x = np.x; e.y = np.y;
      if (e.type === 'command') {
        e.fireTimer -= step;
        if (e.fireTimer <= 0) {
          e.fireTimer = def.fireEvery;
          const dx = p.x - e.x, dy = p.y - e.y, len = Math.hypot(dx, dy) || 1; s.ebulletSeq += 1;
          s.enemyBullets.push({ id: s.ebulletSeq, x: e.x, y: e.y, vx: (dx / len) * def.enemyBulletSpeed, vy: (dy / len) * def.enemyBulletSpeed, life: 4.5, radius: 5, ownerId: e.id });
          ev.push({ type: 'enemyShoot', id: s.ebulletSeq, x: e.x, y: e.y, ownerId: e.id });
        }
      }
    }
    // player bullets: move, bounce up to MAX_BOUNCES, kill first enemy hit
    for (let i = s.bullets.length - 1; i >= 0; i -= 1) {
      const b = s.bullets[i]; b.px = b.x; b.py = b.y; b.life -= step;
      b.x += b.vx * step; b.y += b.vy * step;
      let bounced = bounceBox(b, BULLET_RADIUS, ARENA, INNER, 1);
      if (bounced) { b.bounces += 1; if (b.bounces > MAX_BOUNCES) { s.bullets.splice(i, 1); ev.push({ type: 'bulletEnd', x: clamp(b.x, 0, W), y: clamp(b.y, 0, H) }); continue; } }
      let hitIdx = -1;
      for (let j = 0; j < s.enemies.length; j += 1) { const e = s.enemies[j], rr = e.radius + BULLET_RADIUS; if (segDist2(e.x, e.y, b.px, b.py, b.x, b.y) <= rr * rr) { hitIdx = j; break; } }
      if (hitIdx >= 0) {
        const e = s.enemies[hitIdx]; s.bullets.splice(i, 1); s.enemies.splice(hitIdx, 1); s.score += e.points;
        ev.push({ type: 'enemyKilled', id: e.id, enemyType: e.type, points: e.points, x: e.x, y: e.y, source: 'bullet' });
        continue;
      }
      if (b.life <= 0) { s.bullets.splice(i, 1); ev.push({ type: 'bulletEnd', x: clamp(b.x, 0, W), y: clamp(b.y, 0, H) }); }
    }
    // enemy bullets: straight, vanish on walls/inner box, hit player
    for (let i = s.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = s.enemyBullets[i]; b.x += b.vx * step; b.y += b.vy * step; b.life -= step;
      if (b.life <= 0 || b.x < ARENA.x || b.x > ARENA.x + ARENA.w || b.y < ARENA.y || b.y > ARENA.y + ARENA.h || insideBox(b.x, b.y, 0, INNER)) { s.enemyBullets.splice(i, 1); continue; }
      if (p.invuln <= 0 && dist2(b.x, b.y, p.x, p.y) <= (b.radius + PLAYER_RADIUS - 1) * (b.radius + PLAYER_RADIUS - 1)) {
        s.enemyBullets.splice(i, 1); hitPlayer(s, ev, 'shot', p.x, p.y); return ev;
      }
    }
    // enemy-player collisions
    if (p.invuln <= 0 && s.phase === 'playing') {
      for (const e of s.enemies) {
        const rr = e.radius + PLAYER_RADIUS - 3;
        if (dist2(e.x, e.y, p.x, p.y) <= rr * rr) { const alive = hitPlayer(s, ev, e.type, e.x, e.y); if (!alive) return ev; break; }
      }
    }
    if (s.phase === 'playing' && s.enemies.length === 0) finishWave(s, ev);
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, wave: s.wave, maxWave: MAX_WAVE, name: s.name, score: s.score, lives: s.lives, time: s.time, won: s.won, reason: s.reason, moveDir: s.moveDir, thrusting: s.thrusting,
      player: Object.assign({}, s.player), enemies: s.enemies.map(e => Object.assign({}, e)), bullets: s.bullets.map(b => Object.assign({}, b)), enemyBullets: s.enemyBullets.map(b => Object.assign({}, b)),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.OmegaRaceCore = { W, H, HEADER_H, ARENA, INNER, CX, CY, ORBIT_RX, ORBIT_RY, START_X, START_Y, PLAYER_RADIUS, ROT_SPEED, THRUST, DRAG, MAX_SPEED, BOUNCE, BULLET_SPEED, BULLET_LIFE, MAX_BULLETS, MAX_BOUNCES, FIRE_COOLDOWN, START_LIVES, MAX_WAVE, INVULN_TIME, WAVE_BONUS, WIN_BONUS, LIFE_BONUS, ENEMY_RADII, POINTS, MINE_SPOTS, WAVES, create, start, update, setMove, fire, counts };
})();
