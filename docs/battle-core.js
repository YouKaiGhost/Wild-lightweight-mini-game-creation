(function () {
  const W = 720, H = 640, HEADER_H = 58, COLS = 15, ROWS = 15, CELL = 36, GRID_X = 90, GRID_Y = 78;
  const TANK_HALF = 13, PLAYER_SPEED = 108, PLAYER_FIRE_BASE = 0.42, PLAYER_FIRE_FAST = 0.31, BULLET_RADIUS = 4, BULLET_STEP = 6;
  const START_LIVES = 3, MAX_LIVES = 5, RESPAWN_INVULN = 2.0, SPAWN_PROTECT = 1.05, MAX_ACTIVE_ENEMIES = 3, SPAWN_EVERY = 1.35;
  const SHIELD_TIME = 8, FREEZE_TIME = 6, SHOVEL_TIME = 12, STAGE_BONUS = 500, POWERUP_POINTS = 200, WIN_BONUS = 1000, LIFE_BONUS = 300, MAX_STAGE = 3, MAX_LOG = 28;
  const BASE = { c: 7, r: 14 };
  const SPAWNS = [{ c: 2, r: 0 }, { c: 7, r: 0 }, { c: 12, r: 0 }];
  const RING = [{ c: 6, r: 13 }, { c: 7, r: 13 }, { c: 8, r: 13 }, { c: 6, r: 14 }, { c: 8, r: 14 }];
  const PLAYER_SPAWN = { c: 4, r: 13 };
  const DIRS = { up: { dx: 0, dy: -1 }, down: { dx: 0, dy: 1 }, left: { dx: -1, dy: 0 }, right: { dx: 1, dy: 0 } };
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const ENEMY_TYPES = {
    basic: { speed: 56, hp: 1, points: 100, fireEvery: 2.6, bulletSpeed: 180 },
    fast: { speed: 82, hp: 1, points: 200, fireEvery: 2.3, bulletSpeed: 205 },
    power: { speed: 64, hp: 1, points: 300, fireEvery: 1.9, bulletSpeed: 235 },
    armor: { speed: 50, hp: 3, points: 400, fireEvery: 2.2, bulletSpeed: 185 }
  };
  const POWERUPS = ['star', 'shield', 'grenade', 'shovel', 'clock', 'tank'];
  const STAGES = [
    {
      id: 1, key: 'outpost', name: 'Outpost', queue: ['basic', 'basic', 'fast', 'basic', 'basic', 'fast', 'armor', 'basic'],
      map: [
        '...............',
        '..BB.......BB..',
        '..BB.......BB..',
        '.....SS.SS.....',
        '...............',
        '.BB...BBB...BB.',
        '.BB.........BB.',
        '....W.....W....',
        '....W.....W....',
        '.TT...BBB...TT.',
        '.TT.........TT.',
        '.....B...B.....',
        '..B..B...B..B..',
        '..B...BBB...B..',
        '......BEB......'
      ]
    },
    {
      id: 2, key: 'river', name: 'River Fork', queue: ['basic', 'fast', 'power', 'basic', 'fast', 'armor', 'basic', 'power', 'fast', 'armor'],
      map: [
        '...............',
        'BB..BB...BB..BB',
        'BB..BB...BB..BB',
        '....SS...SS....',
        '...............',
        '..B...BBB...B..',
        '..B...B.B...B..',
        '......B.B......',
        'WWWW..B.B..WWWW',
        '......B.B......',
        '..TT.......TT..',
        '..TT.BBBBB.TT..',
        '.....B...B.....',
        '..B...BBB...B..',
        '......BEB......'
      ]
    },
    {
      id: 3, key: 'iron', name: 'Iron Ring', queue: ['fast', 'armor', 'power', 'basic', 'fast', 'basic', 'armor', 'power', 'fast', 'armor', 'basic', 'armor'],
      map: [
        '...............',
        '.BB.BB.S.BB.BB.',
        '.BB.BB...BB.BB.',
        '...S..SSS..S...',
        '...............',
        '.BBB..WWW..BBB.',
        '....B.W.W.B....',
        '..S.B.....B.S..',
        '....B.....B....',
        'TT..BBBBBBB..TT',
        'TT...........TT',
        '..BB.B...B.BB..',
        '..BB.B...B.BB..',
        '..B...BBB...B..',
        '......BEB......'
      ]
    }
  ];
  function cellCX(c) { return GRID_X + c * CELL + CELL / 2; }
  function cellCY(r) { return GRID_Y + r * CELL + CELL / 2; }
  function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function tileChar(s, c, r) { if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return '#'; return s.tiles[r][c]; }
  function tankSolidChar(ch) { return ch === '#' || ch === 'B' || ch === 'H' || ch === 'S' || ch === 'W'; }
  function tankBlockedAt(s, tank, x, y) {
    const left = x - TANK_HALF, right = x + TANK_HALF, top = y - TANK_HALF, bottom = y + TANK_HALF;
    if (left < GRID_X + 1 || right > GRID_X + COLS * CELL - 1 || top < GRID_Y + 1 || bottom > GRID_Y + ROWS * CELL - 1) return true;
    const c0 = Math.floor((left - GRID_X) / CELL), c1 = Math.floor((right - GRID_X) / CELL), r0 = Math.floor((top - GRID_Y) / CELL), r1 = Math.floor((bottom - GRID_Y) / CELL);
    for (let r = r0; r <= r1; r += 1) for (let c = c0; c <= c1; c += 1) if (tankSolidChar(tileChar(s, c, r))) return true;
    // the eagle base cell blocks the player tank; enemy tanks that reach it win the stage
    const bx = cellCX(BASE.c), by = cellCY(BASE.r);
    if (tank === s.player && right > bx - CELL / 2 + 2 && left < bx + CELL / 2 - 2 && bottom > by - CELL / 2 + 2 && top < by + CELL / 2 - 2) return true;
    const others = s.enemies.concat(s.player && s.player.alive ? [s.player] : []);
    for (const o of others) { if (o === tank) continue; if (Math.abs(x - o.x) < TANK_HALF * 2 - 2 && Math.abs(y - o.y) < TANK_HALF * 2 - 2) return true; }
    return false;
  }
  function snappedForTurn(s, tank, dir, x, y) {
    if (dir === 'up' || dir === 'down') { const col = Math.round((x - GRID_X) / CELL - 0.5); const sc = GRID_X + col * CELL + CELL / 2; if (!tankBlockedAt(s, tank, sc, y)) return { x: sc, y }; }
    else { const row = Math.round((y - GRID_Y) / CELL - 0.5); const sr = GRID_Y + row * CELL + CELL / 2; if (!tankBlockedAt(s, tank, x, sr)) return { x, y: sr }; }
    return { x, y };
  }
  function loadStage(s, n, invuln) {
    const def = STAGES[n - 1];
    s.stage = n; s.def = def;
    s.tiles = def.map.map(row => row.split('').map(ch => ch === 'E' ? '.' : ch));
    s.hardHp = def.map.map(row => row.split('').map(() => 0));
    for (const q of RING) { s.tiles[q.r][q.c] = 'H'; s.hardHp[q.r][q.c] = 2; }
    s.base = { c: BASE.c, r: BASE.r, alive: true, x: cellCX(BASE.c), y: cellCY(BASE.r) };
    s.player = { x: cellCX(PLAYER_SPAWN.c), y: cellCY(PLAYER_SPAWN.r), dir: 'up', speed: PLAYER_SPEED, alive: true, invuln: invuln || 0, starLevel: 0, fireCooldown: 0, isPlayer: true, id: 0 };
    s.enemies = []; s.bullets = []; s.powerups = []; s.spawnedCount = 0; s.enemySeq = 0; s.bulletSeq = 0; s.powerupSeq = 0; s.powerupIndex = 0;
    s.spawnTimer = 0.95; s.freezeTimer = 0; s.shovelTimer = 0; s.moveDir = null; s.time = 0; s.kills = 0; s.reason = null;
  }
  function create(seed) {
    const s = { seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', stage: 1, maxStage: MAX_STAGE, score: 0, lives: START_LIVES, won: false, enemies: [], bullets: [], powerups: [], tiles: [], player: null, log: [] };
    loadStage(s, 1, 0); s.phase = 'ready'; s.won = false; s.reason = null; s.score = 0; s.lives = START_LIVES; s.log = [];
    return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.won = false; s.reason = null; s.log = []; s.time = 0; s.kills = 0;
    loadStage(s, 1, 1.0);
    log(s, 'battle.intro', {}, 'system'); log(s, 'battle.stageStart', { stage: 1, enemies: s.def.queue.length }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    if (s.phase !== 'playing') return false;
    if (dir === null || dir === undefined || dir === '') { s.moveDir = null; return true; }
    if (!DIRS[dir]) return false;
    s.moveDir = dir; return true;
  }
  function playerMaxBullets(s) { return s.player.starLevel >= 1 ? 2 : 1; }
  function playerBulletSpeed(s) { return s.player.starLevel >= 2 ? 560 : s.player.starLevel === 1 ? 510 : 420; }
  function playerFireCooldown(s) { return s.player.starLevel >= 2 ? 0.25 : s.player.starLevel === 1 ? PLAYER_FIRE_FAST : PLAYER_FIRE_BASE; }
  function spawnBullet(s, owner, tank, speed, ev) {
    const d = DIRS[tank.dir];
    s.bulletSeq += 1;
    const b = { id: s.bulletSeq, owner, ownerId: tank.id || 0, x: tank.x + d.dx * 18, y: tank.y + d.dy * 18, dx: d.dx, dy: d.dy, dir: tank.dir, speed };
    s.bullets.push(b); ev.push({ type: 'shoot', id: b.id, owner, ownerId: b.ownerId, x: b.x, y: b.y, dir: b.dir });
    return b;
  }
  function fire(s) {
    if (s.phase !== 'playing') return false;
    const p = s.player; if (!p.alive || p.fireCooldown > 0) return false;
    const count = s.bullets.filter(b => b.owner === 'player').length;
    if (count >= playerMaxBullets(s)) return false;
    const ev = []; spawnBullet(s, 'player', p, playerBulletSpeed(s), ev); p.fireCooldown = playerFireCooldown(s);
    s.pendingEvents = ev; return true;
  }
  function respawnPlayer(s, ev) {
    const p = s.player;
    p.x = cellCX(PLAYER_SPAWN.c); p.y = cellCY(PLAYER_SPAWN.r); p.dir = 'up'; p.alive = true; p.invuln = RESPAWN_INVULN; p.fireCooldown = 0; p.starLevel = 0; s.moveDir = null;
    s.bullets = []; ev.push({ type: 'respawn', x: p.x, y: p.y, lives: s.lives, invuln: RESPAWN_INVULN });
  }
  function playerHit(s, ev, reason, x, y) {
    const p = s.player; if (p.invuln > 0 || !p.alive) return true;
    s.lives -= 1; p.starLevel = 0; s.bullets = [];
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason; s.lives = 0; p.alive = false; s.moveDir = null;
      log(s, 'battle.hit', { lives: 0 }, 'bad'); log(s, 'battle.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x: x === undefined ? p.x : x, y: y === undefined ? p.y : y });
      ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'battle.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x: x === undefined ? p.x : x, y: y === undefined ? p.y : y });
    respawnPlayer(s, ev); return true;
  }
  function baseDestroyed(s, ev, x, y, owner) {
    if (s.phase !== 'playing') return;
    s.base.alive = false; s.phase = 'lost'; s.won = false; s.reason = 'base'; s.moveDir = null; s.player.alive = true; s.bullets = [];
    log(s, 'battle.baseLost', { score: s.score }, 'bad'); log(s, 'battle.matchLost', { score: s.score }, 'bad');
    ev.push({ type: 'baseHit', x: cellCX(BASE.c), y: cellCY(BASE.r), owner: owner || 'unknown' }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason: 'base' });
  }
  function dropPowerup(s, e, ev) {
    const type = POWERUPS[s.powerupIndex % POWERUPS.length]; s.powerupIndex += 1; s.powerupSeq += 1;
    const pu = { id: s.powerupSeq, type, x: e.x, y: e.y, c: Math.floor((e.x - GRID_X) / CELL), r: Math.floor((e.y - GRID_Y) / CELL) };
    s.powerups.push(pu); ev.push({ type: 'powerupDrop', id: pu.id, kind: type, x: pu.x, y: pu.y });
    return type;
  }
  function killEnemy(s, e, ev, source) {
    if (e.state === 'gone') return null;
    e.state = 'gone'; s.score += e.points; s.kills += 1;
    let powerup = null;
    if (e.bonus && source !== 'grenade') powerup = dropPowerup(s, e, ev);
    ev.push({ type: 'enemyKilled', id: e.id, enemyType: e.type, x: e.x, y: e.y, points: e.points, bonus: e.bonus, source, powerup });
    return powerup;
  }
  function applyPowerup(s, pu, ev) {
    const p = s.player, type = pu.type; s.score += POWERUP_POINTS;
    if (type === 'star') { p.starLevel = Math.min(2, p.starLevel + 1); }
    else if (type === 'shield') { p.invuln = Math.max(p.invuln, SHIELD_TIME); }
    else if (type === 'grenade') {
      const list = s.enemies.slice(); s.enemies = [];
      list.forEach((e) => { e.state = 'gone'; s.score += e.points; s.kills += 1; ev.push({ type: 'enemyKilled', id: e.id, enemyType: e.type, x: e.x, y: e.y, points: e.points, bonus: e.bonus, source: 'grenade', powerup: null }); });
    }
    else if (type === 'shovel') { s.shovelTimer = SHOVEL_TIME; for (const q of RING) s.tiles[q.r][q.c] = 'S'; }
    else if (type === 'clock') { s.freezeTimer = FREEZE_TIME; }
    else if (type === 'tank') { s.lives = Math.min(MAX_LIVES, s.lives + 1); }
    ev.push({ type: 'powerup', kind: type, points: POWERUP_POINTS, x: pu.x, y: pu.y, starLevel: p.starLevel, invuln: p.invuln, lives: s.lives, freezeTimer: s.freezeTimer, shovelTimer: s.shovelTimer });
  }
  function finishStage(s, ev) {
    const cleared = s.stage, bonus = STAGE_BONUS; s.score += bonus;
    log(s, 'battle.stageClear', { stage: cleared, bonus }, 'good');
    ev.push({ type: 'stageClear', stage: cleared, bonus, nextStage: cleared < MAX_STAGE ? cleared + 1 : null });
    if (cleared < MAX_STAGE) {
      loadStage(s, cleared + 1, 0.8); s.won = false; s.reason = null;
      log(s, 'battle.stageStart', { stage: s.stage, enemies: s.def.queue.length }, 'system'); ev.push({ type: 'stageStart', stage: s.stage });
    } else {
      const winBonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += winBonus; s.phase = 'won'; s.won = true; s.reason = 'clear';
      log(s, 'battle.matchWon', { score: s.score }, 'good'); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
    }
  }
  function chooseEnemyDir(s, e) {
    const tx = s.player.x, ty = s.player.y;
    const order = ['down', 'left', 'right', 'up'];
    let best = null, bestScore = Infinity;
    order.forEach((dir, idx) => {
      const d = DIRS[dir]; const nx = e.x + d.dx * 7, ny = e.y + d.dy * 7;
      if (tankBlockedAt(s, e, nx, ny)) return;
      let sc = Math.abs(nx - tx) + Math.abs(ny - ty);
      if (dir === e.dir) sc -= 12; if (dir === OPP[e.dir]) sc += 28;
      sc += ((idx + e.id + e.aiTicks) % 3) * 0.35; // tiny deterministic tie-break
      if (sc < bestScore) { bestScore = sc; best = dir; }
    });
    if (best && best !== e.dir) { e.dir = best; const sp = snappedForTurn(s, e, best, e.x, e.y); e.x = sp.x; e.y = sp.y; }
  }
  function enemyShouldFire(s, e) {
    const d = DIRS[e.dir], p = s.player;
    const ax = e.x + d.dx * 16, ay = e.y + d.dy * 16;
    // brick directly ahead
    const cAhead = Math.floor((e.x + d.dx * 24 - GRID_X) / CELL), rAhead = Math.floor((e.y + d.dy * 24 - GRID_Y) / CELL);
    const ahead = tileChar(s, cAhead, rAhead); if (ahead === 'B' || ahead === 'H') return true;
    // base in front
    if (d.dy > 0 && Math.abs(e.x - s.base.x) < 20 && e.y < s.base.y) return true;
    if (d.dy < 0 && Math.abs(e.x - s.base.x) < 20 && e.y > s.base.y) return true;
    // player aligned in front
    if (p && p.alive) {
      if (d.dy !== 0 && Math.abs(p.x - e.x) < 16 && (p.y - e.y) * d.dy > 0) return true;
      if (d.dx !== 0 && Math.abs(p.y - e.y) < 16 && (p.x - e.x) * d.dx > 0) return true;
    }
    return e.aiTicks > 0 && (e.aiTicks % 10 === 0);
  }
  function enemyBulletFor(s, id) { return s.bullets.some(b => b.owner === 'enemy' && b.ownerId === id); }
  function handleBullets(s, ev, step) {
    for (let i = 0; i < s.bullets.length; i += 1) {
      const b = s.bullets[i]; if (b.dead) continue;
      let remain = b.speed * step, dead = false;
      while (remain > 0 && !dead) {
        const seg = Math.min(remain, BULLET_STEP); remain -= seg;
        b.x += b.dx * seg; b.y += b.dy * seg;
        // arena bounds
        if (b.x < GRID_X + 2 || b.x > GRID_X + COLS * CELL - 2 || b.y < GRID_Y + 2 || b.y > GRID_Y + ROWS * CELL - 2) { dead = true; ev.push({ type: 'spark', x: clamp(b.x, GRID_X + 2, GRID_X + COLS * CELL - 2), y: clamp(b.y, GRID_Y + 2, GRID_Y + ROWS * CELL - 2) }); break; }
        // the eagle absorbs bullets; only an enemy tank reaching it destroys the base
        if (s.base.alive && Math.abs(b.x - s.base.x) <= 16 && Math.abs(b.y - s.base.y) <= 16) { dead = true; ev.push({ type: 'spark', x: b.x, y: b.y, base: true }); break; }
        // walls
        const c = Math.floor((b.x - GRID_X) / CELL), r = Math.floor((b.y - GRID_Y) / CELL);
        const ch = tileChar(s, c, r);
        if (ch === 'B') { s.tiles[r][c] = '.'; dead = true; ev.push({ type: 'brickBreak', c, r, x: cellCX(c), y: cellCY(r), owner: b.owner }); break; }
        if (ch === 'H') {
          s.hardHp[r][c] -= 1; dead = true;
          if (s.hardHp[r][c] <= 0) { s.tiles[r][c] = '.'; s.hardHp[r][c] = 0; ev.push({ type: 'brickBreak', c, r, x: cellCX(c), y: cellCY(r), owner: b.owner, baseWall: true }); }
          else ev.push({ type: 'brickHit', c, r, hp: s.hardHp[r][c], x: cellCX(c), y: cellCY(r), baseWall: true });
          break;
        }
        if (ch === 'S') {
          if (b.owner === 'player' && s.player.starLevel >= 2) { s.tiles[r][c] = '.'; ev.push({ type: 'steelBreak', c, r, x: cellCX(c), y: cellCY(r) }); }
          else ev.push({ type: 'spark', x: b.x, y: b.y });
          dead = true; break;
        }
        if (ch === '#') { dead = true; ev.push({ type: 'spark', x: b.x, y: b.y }); break; }
        // tanks
        if (b.owner === 'player') {
          let hit = null;
          for (const e of s.enemies) { if (e.state !== 'active') continue; if (Math.abs(b.x - e.x) <= 17 && Math.abs(b.y - e.y) <= 17) { hit = e; break; } }
          if (hit) {
            dead = true;
            if (hit.spawnProtect > 0) { ev.push({ type: 'spark', x: b.x, y: b.y }); break; }
            hit.hp -= 1; hit.hitFlash = 0.15;
            if (hit.hp <= 0) { killEnemy(s, hit, ev, 'bullet'); s.enemies = s.enemies.filter(e => e !== hit); }
            else ev.push({ type: 'enemyHit', id: hit.id, hp: hit.hp, x: hit.x, y: hit.y });
            break;
          }
        } else {
          const p = s.player;
          if (p && p.alive && Math.abs(b.x - p.x) <= 14 && Math.abs(b.y - p.y) <= 14) {
            dead = true;
            if (p.invuln > 0) { ev.push({ type: 'spark', x: b.x, y: b.y, shield: true }); break; }
            const keep = playerHit(s, ev, 'bullet', b.x, b.y);
            if (!keep) return;
            dead = true; b.dead = true; break;
          }
        }
      }
      if (dead) b.dead = true;
    }
    // opposing bullets cancel each other
    for (const a of s.bullets) { if (a.dead || a.owner !== 'player') continue; for (const b of s.bullets) { if (b.dead || b.owner !== 'enemy') continue; if (Math.abs(a.x - b.x) <= 8 && Math.abs(a.y - b.y) <= 8) { a.dead = true; b.dead = true; ev.push({ type: 'bulletClash', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); break; } } }
    s.bullets = s.bullets.filter(b => !b.dead);
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player;
    if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    s.time += step;
    // timers
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - step);
    if (s.freezeTimer > 0) s.freezeTimer = Math.max(0, s.freezeTimer - step);
    if (s.shovelTimer > 0) { s.shovelTimer = Math.max(0, s.shovelTimer - step); if (s.shovelTimer === 0) { for (const q of RING) { s.tiles[q.r][q.c] = 'H'; s.hardHp[q.r][q.c] = 2; } ev.push({ type: 'shovelEnd' }); } }
    // player movement
    if (p.alive && s.moveDir) {
      const d = DIRS[s.moveDir];
      if (s.moveDir !== p.dir) { p.dir = s.moveDir; const sp = snappedForTurn(s, p, p.dir, p.x, p.y); p.x = sp.x; p.y = sp.y; }
      const nx = p.x + d.dx * PLAYER_SPEED * step, ny = p.y + d.dy * PLAYER_SPEED * step;
      if (!tankBlockedAt(s, p, nx, ny)) { p.x = nx; p.y = ny; }
    }
    // spawn enemies
    s.spawnTimer -= step;
    if (s.spawnedCount < s.def.queue.length && s.enemies.length < MAX_ACTIVE_ENEMIES && s.spawnTimer <= 0) {
      let spot = null;
      for (let k = 0; k < SPAWNS.length; k += 1) { const cand = SPAWNS[(s.spawnedCount + k) % SPAWNS.length]; const x = cellCX(cand.c), y = cellCY(cand.r); if (!tankBlockedAt(s, { x, y, id: -1 }, x, y)) { spot = { x, y }; break; } }
      if (spot) {
        s.spawnedCount += 1; s.enemySeq += 1;
        const type = s.def.queue[s.spawnedCount - 1], cfg = ENEMY_TYPES[type];
        const e = { id: s.enemySeq, type, x: spot.x, y: spot.y, dir: 'down', speed: cfg.speed, hp: cfg.hp, maxHp: cfg.hp, points: cfg.points, fireEvery: cfg.fireEvery, bulletSpeed: cfg.bulletSpeed, fireCooldown: 0.7 + (s.enemySeq % 3) * 0.25, aiTimer: 0, aiTicks: 0, spawnProtect: SPAWN_PROTECT, hitFlash: 0, bonus: s.spawnedCount % 4 === 3, state: 'active', idNum: s.enemySeq };
        // tank collision needs a unique id; use numeric id for identity
        e.id = s.enemySeq;
        s.enemies.push(e); ev.push({ type: 'enemySpawn', id: e.id, kind: type, bonus: e.bonus, x: e.x, y: e.y });
        s.spawnTimer = SPAWN_EVERY;
      } else s.spawnTimer = 0.25;
    }
    // enemies AI & movement
    for (const e of s.enemies) {
      if (e.spawnProtect > 0) { e.spawnProtect = Math.max(0, e.spawnProtect - step); continue; }
      if (s.freezeTimer > 0) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - step);
      e.fireCooldown -= step; e.aiTimer -= step;
      if (e.aiTimer <= 0) { e.aiTicks += 1; chooseEnemyDir(s, e); e.aiTimer = 0.3 + ((e.id * 7) % 5) * 0.025; }
      const d = DIRS[e.dir]; const nx = e.x + d.dx * e.speed * step, ny = e.y + d.dy * e.speed * step;
      if (!tankBlockedAt(s, e, nx, ny)) { e.x = nx; e.y = ny; } else { e.aiTimer = Math.min(e.aiTimer, 0.02); }
      if (s.base.alive && Math.abs(e.x - s.base.x) <= 25 && Math.abs(e.y - s.base.y) <= 25) { baseDestroyed(s, ev, e.x, e.y, 'tank'); return ev; }
      if (e.fireCooldown <= 0 && !enemyBulletFor(s, e.id)) {
        if (enemyShouldFire(s, e)) { spawnBullet(s, 'enemy', e, e.bulletSpeed, ev); e.fireCooldown = e.fireEvery * (0.85 + ((e.id * 3) % 5) * 0.05); }
      }
    }
    // bullets
    handleBullets(s, ev, step);
    if (s.phase !== 'playing') return ev;
    // power-up pickups
    for (let i = s.powerups.length - 1; i >= 0; i -= 1) {
      const pu = s.powerups[i];
      if (p.alive && dist(p.x, p.y, pu.x, pu.y) <= 22) { s.powerups.splice(i, 1); applyPowerup(s, pu, ev); }
    }
    // stage clear check
    if (s.spawnedCount >= s.def.queue.length && s.enemies.length === 0) finishStage(s, ev);
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, stage: s.stage, maxStage: s.maxStage, score: s.score, lives: s.lives, won: s.won, reason: s.reason, time: s.time, kills: s.kills,
      spawnedCount: s.spawnedCount, enemySeq: s.enemySeq, spawnTimer: s.spawnTimer, freezeTimer: s.freezeTimer, shovelTimer: s.shovelTimer, moveDir: s.moveDir, powerupIndex: s.powerupIndex,
      tiles: s.tiles.map(row => row.slice()), hardHp: s.hardHp.map(row => row.slice()), player: Object.assign({}, s.player), base: Object.assign({}, s.base), enemies: s.enemies.map(e => Object.assign({}, e)), bullets: s.bullets.map(b => Object.assign({}, b)), powerups: s.powerups.map(p => Object.assign({}, p)),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.BattleCore = {
    W, H, HEADER_H, COLS, ROWS, CELL, GRID_X, GRID_Y, TANK_HALF, PLAYER_SPEED, BULLET_RADIUS, START_LIVES, MAX_LIVES, RESPAWN_INVULN, SPAWN_PROTECT, MAX_ACTIVE_ENEMIES, SPAWN_EVERY,
    SHIELD_TIME, FREEZE_TIME, SHOVEL_TIME, STAGE_BONUS, POWERUP_POINTS, WIN_BONUS, LIFE_BONUS, MAX_STAGE, BASE, SPAWNS, RING, PLAYER_SPAWN, DIRS, OPP, ENEMY_TYPES, POWERUPS, STAGES,
    cellCX, cellCY, create, start, update, setMove, fire, counts
  };
})();
