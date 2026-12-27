(function () {
  const W = 720, H = 640, HH = 58, PLAY_Y = 548, PLAYER_R = 12, PLAY_SPEED = 310, MIN_X = 48, MAX_X = 672, SHOT_SPEED = 640, FIRE_COOLDOWN = 0.16, MAX_SHOTS = 2, START_LIVES = 3, INVULN = 1.6, MISSION_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300, MAX_LOG = 24;
  const MISSIONS = [
    { id: 1, key: 'Astro Battles', points: 100, count: 16 },
    { id: 2, key: 'Laser Attack', points: 300, count: 6 },
    { id: 3, key: 'Galaxians', points: 150, count: 12 },
    { id: 4, key: 'Space Warp', points: 200, count: 8 },
    { id: 5, key: 'Flag Ship', points: 1000, count: 1 }
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function nextRand(s) { s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0; return s.rng / 4294967296; }
  function makeEnemy(s, o) { s.seq += 1; return Object.assign({ id: s.seq, alive: true, hp: 1, maxHp: 1, r: 14, points: 100, kind: 'astro', x: 360, y: 200, bx: 0, by: 0, baseAngle: 0, fireTimer: 1, flash: 0, diving: false, diveT: 0, diveX: 0, diveY: 0, diveTarget: 360, diveFired: false }, o); }
  function loadMission(s, n) {
    s.mission = n; s.formX = 0; s.formDir = 1; s.warpAngle = 0; s.diveTimer = 1.1; s.spreadTimer = 0.7; s.time = 0; s.enemyBullets = []; s.enemies = [];
    if (n === 1) { s.diveTimer = 1.35; for (let row = 0; row < 2; row += 1) for (let i = 0; i < 8; i += 1) s.enemies.push(makeEnemy(s, { kind: 'astro', x: 96 + i * 68, y: 156 + row * 56, bx: 96 + i * 68, by: 156 + row * 56, r: 15, points: 100 })); }
    else if (n === 2) { s.enemies.push(makeEnemy(s, { kind: 'laser', x: 176, y: 206, bx: 176, by: 206, by0: 206, r: 26, hp: 4, maxHp: 4, points: 300, fireTimer: 1.0 })); s.enemies.push(makeEnemy(s, { kind: 'laser', x: 544, y: 246, bx: 544, by: 246, by0: 246, r: 26, hp: 4, maxHp: 4, points: 300, fireTimer: 1.5 })); const xs = [282, 342, 402, 462]; xs.forEach((x, i) => s.enemies.push(makeEnemy(s, { kind: 'astro', x, y: 156 + (i % 2) * 34, bx: x, by: 156 + (i % 2) * 34, r: 13, points: 100 }))); }
    else if (n === 3) { for (let row = 0; row < 3; row += 1) for (let i = 0; i < 4; i += 1) { const x = 252 + i * 72, y = 154 + row * 42; s.enemies.push(makeEnemy(s, { kind: 'galaxian', x, y, bx: x, by: y, r: 14, points: 150 })); } }
    else if (n === 4) { for (let i = 0; i < 8; i += 1) s.enemies.push(makeEnemy(s, { kind: 'warp', baseAngle: (i / 8) * Math.PI * 2, x: 360, y: 240, r: 15, points: 200, fireTimer: 1.0 + i * 0.18 })); }
    else { s.enemies.push(makeEnemy(s, { kind: 'flagship', x: 360, y: 205, r: 42, hp: 14, maxHp: 14, points: 1000 })); }
    s.waveTime = 0; addLog(s, 'gorf.waveStart', { wave: n, name: MISSIONS[n - 1].key, enemies: s.enemies.length }, 'system'); addEvent(s, { type: 'waveStart', wave: n, name: MISSIONS[n - 1].key, enemies: s.enemies.length });
  }
  function create() {
    const s = { phase: 'ready', log: [], score: 0, lives: START_LIVES, mission: 1, waveTime: 0, time: 0, won: false, reason: null, player: { x: 360, y: PLAY_Y, cooldown: 0, invuln: 0 }, input: { left: false, right: false }, shots: [], enemyBullets: [], enemies: [], seq: 0, rng: 0x60f1a5e, formX: 0, formDir: 1, warpAngle: 0, diveTimer: 1.1, spreadTimer: 0.7, pendingEvents: [] };
    loadMission(s, 1); s.log = []; s.pendingEvents = []; s.phase = 'ready'; s.waveTime = 0; return s;
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.player = { x: 360, y: PLAY_Y, cooldown: 0, invuln: 1.0 }; s.input = { left: false, right: false }; s.shots = []; s.enemyBullets = []; s.enemies = []; s.seq = 0; s.rng = 0x60f1a5e; s.pendingEvents = [];
    addLog(s, 'gorf.intro', {}, 'system'); loadMission(s, 1); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, input) {
    if (s.phase !== 'playing') return false; const v = { left: false, right: false };
    if (typeof input === 'string') { if (input === 'left') v.left = true; else if (input === 'right') v.right = true; } else if (input && typeof input === 'object') { v.left = !!input.left; v.right = !!input.right; }
    s.input = v; return true;
  }
  function fire(s) {
    if (s.phase !== 'playing' || s.player.cooldown > 0 || s.shots.length >= MAX_SHOTS) return false; s.player.cooldown = FIRE_COOLDOWN; s.shots.push({ id: ++s.bulletSeq, x: s.player.x, y: s.player.y - 22, vy: -SHOT_SPEED }); addEvent(s, { type: 'shoot', x: s.player.x, y: s.player.y - 22 }); return true;
  }
  function enemyBullet(s, x, y, angle, speed, kind) { s.enemyBullets.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: 5, kind: kind || 'shot' }); }
  function enemyShootAtPlayer(s, e, speed) { const dx = s.player.x - e.x, dy = s.player.y - e.y, len = Math.hypot(dx, dy) || 1; enemyBullet(s, e.x, e.y, Math.atan2(dy, dx), speed, 'aimed'); }
  function actualPos(s, e) { if (!e.diving) return { x: e.x, y: e.y }; const t = e.diveT; const x = e.diveX + (e.diveTarget - e.diveX) * t + Math.sin(t * Math.PI * 2) * 46 * (1 - t); const y = e.diveY + (590 - e.diveY) * (t * t); return { x, y }; }
  function hitEnemy(s, e, ev, px, py) {
    if (e.hp > 1) { e.hp -= 1; e.flash = 0.16; ev.push({ type: 'shieldHit', id: e.id, x: px, y: py, hp: e.hp }); return; }
    e.alive = false; s.score += e.points; if (e.kind === 'flagship') addLog(s, 'gorf.bossDown', { points: e.points }, 'good'); ev.push({ type: 'enemyKilled', id: e.id, kind: e.kind, points: e.points, x: px, y: py });
  }
  function hitPlayer(s, ev, x, y) {
    if (s.player.invuln > 0 || s.phase !== 'playing') return;
    s.lives -= 1; s.enemyBullets = []; addLog(s, 'gorf.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', lives: s.lives, x: s.player.x, y: s.player.y });
    if (s.lives <= 0) { s.lives = 0; s.phase = 'lost'; s.won = false; s.reason = 'lives'; s.input = { left: false, right: false }; addLog(s, 'gorf.matchLost', { score: s.score }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason: 'lives', score: s.score }); return; }
    s.player.x = 360; s.player.invuln = INVULN; ev.push({ type: 'respawn', x: 360, y: PLAY_Y, lives: s.lives, invuln: INVULN });
  }
  function finishMission(s, ev) {
    const cleared = s.mission, name = MISSIONS[cleared - 1].key; s.score += MISSION_BONUS; addLog(s, 'gorf.waveClear', { wave: cleared, name, bonus: MISSION_BONUS }, 'good'); ev.push({ type: 'waveClear', wave: cleared, name, bonus: MISSION_BONUS, next: cleared < 5 ? cleared + 1 : null });
    if (cleared < 5) { s.shots = []; s.player.x = 360; s.player.invuln = 0.9; s.player.cooldown = 0; loadMission(s, cleared + 1); }
    else { const bonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += bonus; s.phase = 'won'; s.won = true; s.reason = 'clear'; s.input = { left: false, right: false }; addLog(s, 'gorf.matchWon', { score: s.score }, 'good'); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus }); }
  }
  function missionUpdate(s, step, ev) {
    const g = s.mission;
    if (g === 1) { s.formX += s.formDir * 70 * step; if (s.formX > 92) { s.formX = 92; s.formDir = -1; } else if (s.formX < -92) { s.formX = -92; s.formDir = 1; } for (const e of s.enemies) { e.x = e.bx + s.formX; e.y = e.by + Math.sin(s.waveTime * 2 + e.bx * 0.02) * 5; } s.diveTimer -= step; if (s.diveTimer <= 0) { s.diveTimer = 1.55; const alive = s.enemies.filter(e => e.alive); if (alive.length) { const e = alive[Math.floor(nextRand(s) * alive.length)]; enemyShootAtPlayer(s, e, 150); ev.push({ type: 'enemyShoot', x: e.x, y: e.y }); } } }
    else if (g === 2) { for (const e of s.enemies) { if (e.kind === 'laser') { const ph = e.bx < 360 ? 0 : 1.8; e.x = e.bx + (Math.sin(s.waveTime * 1.25 + ph) - Math.sin(ph)) * 56; e.y = e.by0 + (Math.cos(s.waveTime * 1.1 + ph) - Math.cos(ph)) * 14; e.fireTimer -= step; if (e.fireTimer <= 0) { e.fireTimer = 1.35; enemyShootAtPlayer(s, e, 170); ev.push({ type: 'enemyShoot', x: e.x, y: e.y }); } } else { const ph = e.id * 0.6; e.x = e.bx + (Math.sin(s.waveTime * 1.4 + ph) - Math.sin(ph)) * 18; e.y = e.by + (Math.cos(s.waveTime * 1.7 + ph) - Math.cos(ph)) * 8; } } }
    else if (g === 3) { for (const e of s.enemies) { e.x = e.bx + Math.sin(s.waveTime * 0.9) * 24; e.y = e.by + Math.sin(s.waveTime * 1.6 + e.bx * 0.03) * 7; if (e.diving) { e.diveT += step / 2.2; const p = actualPos(s, e); e.x = p.x; e.y = p.y; if (!e.diveFired && e.diveT > 0.42) { e.diveFired = true; enemyShootAtPlayer(s, e, 175); ev.push({ type: 'enemyShoot', x: e.x, y: e.y }); } if (e.diveT >= 1) { e.diving = false; e.diveT = 0; e.x = e.bx + Math.sin(s.waveTime * 0.9) * 24; e.y = e.by + Math.sin(s.waveTime * 1.6 + e.bx * 0.03) * 7; } } }
      s.diveTimer -= step; if (s.diveTimer <= 0) { s.diveTimer = 1.25; const alive = s.enemies.filter(e => !e.diving); if (alive.length) { const e = alive[Math.floor(nextRand(s) * alive.length)]; e.diving = true; e.diveT = 0; e.diveX = e.x; e.diveY = e.y; e.diveTarget = s.player.x; e.diveFired = false; ev.push({ type: 'dive', id: e.id, x: e.x, y: e.y }); } } }
    else if (g === 4) { s.warpAngle += (0.72 + 0.28 * Math.sin(s.waveTime * 0.8)) * step; for (const e of s.enemies) { const a = e.baseAngle + s.warpAngle; e.x = 360 + Math.cos(a) * 224; e.y = 246 + Math.sin(a) * 112; e.fireTimer -= step; if (e.fireTimer <= 0) { e.fireTimer = 1.2 + nextRand(s) * 0.9; enemyShootAtPlayer(s, e, 185); ev.push({ type: 'enemyShoot', x: e.x, y: e.y }); } } }
    else { for (const e of s.enemies) { if (e.kind === 'flagship') { e.x = 360 + Math.sin(s.waveTime * 0.9) * 160; e.y = 205 + Math.sin(s.waveTime * 1.7) * 18; s.spreadTimer -= step; if (s.spreadTimer <= 0) { s.spreadTimer = 0.86; const base = Math.atan2(s.player.y - e.y, s.player.x - e.x); for (const off of [-0.26, 0, 0.26]) enemyBullet(s, e.x, e.y + 20, base + off, 175, 'spread'); ev.push({ type: 'enemyShoot', x: e.x, y: e.y, spread: 3 }); } } } }
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05); s.time += step; s.waveTime += step;
    const p = s.player; if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - step); if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    const dir = (s.input.right ? 1 : 0) - (s.input.left ? 1 : 0); p.x = clamp(p.x + dir * PLAY_SPEED * step, MIN_X, MAX_X);
    missionUpdate(s, step, ev);
    for (const e of s.enemies) { if (e.flash > 0) e.flash = Math.max(0, e.flash - step); if (e.diving) { const ap = actualPos(s, e); e.x = ap.x; e.y = ap.y; } }
    // player shots
    for (let i = s.shots.length - 1; i >= 0; i -= 1) { const b = s.shots[i]; b.y += b.vy * step; if (b.y < HH - 20) { s.shots.splice(i, 1); continue; }
      let hit = null; for (const e of s.enemies) { if (!e.alive) continue; const d = Math.hypot(b.x - e.x, b.y - e.y); if (d <= e.r + 5) { hit = e; break; } }
      if (hit) { s.shots.splice(i, 1); hitEnemy(s, hit, ev, b.x, b.y); if (s.enemies.every(e => !e.alive)) { finishMission(s, ev); if (s.phase !== 'playing') return ev; break; } }
    }
    // enemy bullets
    for (let i = s.enemyBullets.length - 1; i >= 0; i -= 1) { const b = s.enemyBullets[i]; b.x += b.vx * step; b.y += b.vy * step; if (b.y > H + 20 || b.y < HH - 20 || b.x < -20 || b.x > W + 20) { s.enemyBullets.splice(i, 1); continue; } if (p.invuln <= 0 && Math.hypot(b.x - p.x, b.y - p.y) <= b.r + PLAYER_R - 3) { s.enemyBullets.splice(i, 1); hitPlayer(s, ev, b.x, b.y); return ev; } }
    // body collisions (divers / boss / stationary)
    if (p.invuln <= 0) { for (const e of s.enemies) { if (!e.alive) continue; if (Math.hypot(e.x - p.x, e.y - p.y) <= e.r + PLAYER_R - 2) { hitPlayer(s, ev, e.x, e.y); if (s.phase !== 'playing') return ev; break; } } }
    return ev;
  }
  function counts(s) {
    return { phase: s.phase, score: s.score, lives: s.lives, mission: s.mission, missionName: MISSIONS[clamp(s.mission, 1, 5) - 1].key, maxMission: 5, waveTime: s.waveTime, time: s.time, won: s.won, reason: s.reason, player: Object.assign({}, s.player), input: Object.assign({}, s.input), shots: s.shots.map(b => Object.assign({}, b)), enemyBullets: s.enemyBullets.map(b => Object.assign({}, b)), enemies: s.enemies.filter(e => e.alive).map(e => Object.assign({}, e)), enemiesLeft: s.enemies.filter(e => e.alive).length, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.GorfCore = { W, H, HH, PLAY_Y, PLAYER_R, PLAY_SPEED, MIN_X, MAX_X, SHOT_SPEED, FIRE_COOLDOWN, MAX_SHOTS, START_LIVES, INVULN, MISSION_BONUS, WIN_BONUS, LIFE_BONUS, MISSIONS, create, start, update, setMove, fire, counts };
})();
