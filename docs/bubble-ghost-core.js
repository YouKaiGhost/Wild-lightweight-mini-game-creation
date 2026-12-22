(function () {
  const W = 720, H = 640, HEADER_H = 58;
  const GHOST_RADIUS = 14, GHOST_SPEED = 185, BUBBLE_RADIUS = 17, BUBBLE_DRAG = 6.0, MAX_BUBBLE_SPEED = 260;
  const BLOW_COOLDOWN = 0.32, BLOW_LIFE = 0.38, BLOW_SPEED = 400, BLOW_RADIUS = 12, BLOW_FORCE = 210, GROW = 14;
  const START_LIVES = 3, INVULN_TIME = 1.2, MAX_ROOMS = 3, KEY_POINTS = 400, ROOM_BONUS = 400, WIN_BONUS = 1000, LIFE_BONUS = 300, MAX_LOG = 30, TOTAL_KEYS = 3;
  const BOUNDS = { left: 28, right: W - 28, top: HEADER_H + 24, bottom: H - 28 };
  const ROOM_DEFS = [
    { room: 1, ghost: { x: 80, y: 330 }, bubble: { x: 110, y: 330 }, key: { x: 630, y: 140 }, exit: { x: 630, y: 510 },
      spikes: [{ x: 240, y: 94, w: 300, h: 16 }, { x: 240, y: 572, w: 300, h: 16 }],
      candles: [{ x: 270, y: 470, r: 26 }, { x: 450, y: 210, r: 24 }, { x: 450, y: 440, r: 26 }],
      fans: [{ x: 70, y: 420, w: 140, h: 130, dx: 1, dy: 0, strength: 230 }] },
    { room: 2, ghost: { x: 70, y: 480 }, bubble: { x: 100, y: 480 }, key: { x: 640, y: 140 }, exit: { x: 120, y: 140 },
      spikes: [{ x: 240, y: 94, w: 130, h: 16 }, { x: 240, y: 572, w: 360, h: 16 }],
      candles: [{ x: 330, y: 270, r: 24 }, { x: 480, y: 410, r: 28 }, { x: 260, y: 280, r: 22 }, { x: 560, y: 300, r: 24 }, { x: 150, y: 220, r: 22 }],
      fans: [{ x: 60, y: 300, w: 150, h: 140, dx: 0, dy: -1, strength: 250 }] },
    { room: 3, ghost: { x: 80, y: 320 }, bubble: { x: 110, y: 320 }, key: { x: 360, y: 130 }, exit: { x: 630, y: 320 },
      spikes: [{ x: 60, y: 94, w: 140, h: 16 }, { x: 160, y: 572, w: 360, h: 16 }, { x: 520, y: 94, w: 140, h: 16 }],
      candles: [{ x: 230, y: 390, r: 24 }, { x: 450, y: 390, r: 26 }, { x: 300, y: 390, r: 24 }, { x: 540, y: 160, r: 22 }],
      fans: [{ x: 430, y: 420, w: 140, h: 120, dx: 1, dy: 0, strength: 230 }] }
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function loadRoom(s, n) {
    const def = ROOM_DEFS[n - 1]; s.room = n; s.def = def;
    s.ghost = { x: def.ghost.x, y: def.ghost.y, vx: 0, vy: 0 };
    s.bubble = { x: def.bubble.x, y: def.bubble.y, vx: 0, vy: 0 };
    s.facing = { x: 1, y: 0 }; s.dir = { x: 0, y: 0 }; s.puffs = [];
    s.spikes = def.spikes.map(e => Object.assign({}, e)); s.candles = def.candles.map(e => Object.assign({}, e)); s.fans = def.fans.map(e => Object.assign({}, e));
    s.key = { x: def.key.x, y: def.key.y, taken: false }; s.exit = { x: def.exit.x, y: def.exit.y };
    s.roomKey = false; s.cooldown = 0; s.invuln = 0; s.exitNotice = 0;
  }
  function create(seed) {
    const s = { seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', room: 1, maxRooms: MAX_ROOMS, def: ROOM_DEFS[0], score: 0, lives: START_LIVES, time: 0, keys: 0, totalKeys: TOTAL_KEYS, won: false, reason: null, inputDir: null, log: [] };
    loadRoom(s, 1);
    return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.keys = 0; s.won = false; s.reason = null; s.inputDir = null; s.log = [];
    loadRoom(s, 1);
    log(s, 'bubbleghost.intro', {}, 'system'); log(s, 'bubbleghost.roomStart', { room: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    if (!s.ghost) return false;
    if (dir === 'left') { s.dir = { x: -1, y: 0 }; s.facing = { x: -1, y: 0 }; s.inputDir = dir; return true; }
    if (dir === 'right') { s.dir = { x: 1, y: 0 }; s.facing = { x: 1, y: 0 }; s.inputDir = dir; return true; }
    if (dir === 'up') { s.dir = { x: 0, y: -1 }; s.facing = { x: 0, y: -1 }; s.inputDir = dir; return true; }
    if (dir === 'down') { s.dir = { x: 0, y: 1 }; s.facing = { x: 0, y: 1 }; s.inputDir = dir; return true; }
    if (dir === null || dir === undefined) { s.dir = { x: 0, y: 0 }; s.inputDir = null; return true; }
    return false;
  }
  function blow(s) {
    if (s.phase !== 'playing' || s.cooldown > 0) return [];
    const dx = s.facing.x, dy = s.facing.y, ox = s.ghost.x + dx * 22, oy = s.ghost.y + dy * 22;
    s.cooldown = BLOW_COOLDOWN;
    s.puffs.push({ x: ox, y: oy, vx: dx * BLOW_SPEED, vy: dy * BLOW_SPEED, life: BLOW_LIFE, maxLife: BLOW_LIFE, r: BLOW_RADIUS, dx, dy, hit: false });
    return [{ type: 'blow', x: ox, y: oy, dx, dy }];
  }
  function circleHitsRect(cx, cy, r, rect) { const nx = clamp(cx, rect.x, rect.x + rect.w), ny = clamp(cy, rect.y, rect.y + rect.h); const dx = cx - nx, dy = cy - ny; return dx * dx + dy * dy <= r * r; }
  function circleHitsCircle(ax, ay, ar, bx, by, br) { const dx = ax - bx, dy = ay - by, rr = ar + br; return dx * dx + dy * dy <= rr * rr; }
  function loseLife(s, ev, reason, x, y) {
    s.lives -= 1;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, 'bubbleghost.hit', { lives: 0 }, 'bad'); log(s, 'bubbleghost.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'bubbleghost.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    const def = s.def; s.ghost = { x: def.ghost.x, y: def.ghost.y, vx: 0, vy: 0 }; s.bubble = { x: def.bubble.x, y: def.bubble.y, vx: 0, vy: 0 }; s.puffs = []; s.dir = { x: 0, y: 0 }; s.inputDir = null; s.invuln = INVULN_TIME; s.cooldown = 0;
    ev.push({ type: 'respawn', x: s.bubble.x, y: s.bubble.y, lives: s.lives });
    return true;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.ghost || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], g = s.ghost, b = s.bubble;
    s.time += step;
    if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - step);
    if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - step);
    if (s.exitNotice > 0) s.exitNotice = Math.max(0, s.exitNotice - step);
    // ghost moves freely through obstacles
    g.vx = s.dir.x * GHOST_SPEED; g.vy = s.dir.y * GHOST_SPEED;
    g.x = clamp(g.x + g.vx * step, 26, W - 26); g.y = clamp(g.y + g.vy * step, HEADER_H + 26, H - 26);
    // puffs move and hit bubble
    for (const pf of s.puffs) {
      pf.x += pf.vx * step; pf.y += pf.vy * step; pf.life -= step; pf.r += GROW * step;
      if (!pf.hit && circleHitsCircle(pf.x, pf.y, pf.r, b.x, b.y, BUBBLE_RADIUS)) {
        pf.hit = true; pf.life = 0;
        let dx = b.x - g.x, dy = b.y - g.y; const dl = Math.hypot(dx, dy) || 1; dx = dx / dl * 0.7 + pf.dx * 0.3; dy = dy / dl * 0.7 + pf.dy * 0.3; const ul = Math.hypot(dx, dy) || 1; dx /= ul; dy /= ul;
        b.vx = clamp(b.vx + dx * BLOW_FORCE, -MAX_BUBBLE_SPEED, MAX_BUBBLE_SPEED); b.vy = clamp(b.vy + dy * BLOW_FORCE, -MAX_BUBBLE_SPEED, MAX_BUBBLE_SPEED);
        ev.push({ type: 'blowHit', x: b.x, y: b.y, dx, dy });
      }
    }
    s.puffs = s.puffs.filter(pf => pf.life > 0 && pf.x > -20 && pf.x < W + 20 && pf.y > HEADER_H - 20 && pf.y < H + 20);
    // fans accelerate bubble inside their zone
    for (const fan of s.fans) if (b.x >= fan.x && b.x <= fan.x + fan.w && b.y >= fan.y && b.y <= fan.y + fan.h) { b.vx += fan.dx * fan.strength * step; b.vy += fan.dy * fan.strength * step; }
    b.vx = clamp(b.vx, -MAX_BUBBLE_SPEED, MAX_BUBBLE_SPEED); b.vy = clamp(b.vy, -MAX_BUBBLE_SPEED, MAX_BUBBLE_SPEED);
    const drag = Math.max(0, 1 - BUBBLE_DRAG * step); b.vx *= drag; b.vy *= drag; if (Math.hypot(b.vx, b.vy) < 3) { b.vx = 0; b.vy = 0; }
    b.x += b.vx * step; b.y += b.vy * step;
    // walls bounce softly
    if (b.x < BOUNDS.left) { b.x = BOUNDS.left; b.vx = Math.abs(b.vx) * 0.6; } else if (b.x > BOUNDS.right) { b.x = BOUNDS.right; b.vx = -Math.abs(b.vx) * 0.6; }
    if (b.y < BOUNDS.top) { b.y = BOUNDS.top; b.vy = Math.abs(b.vy) * 0.6; } else if (b.y > BOUNDS.bottom) { b.y = BOUNDS.bottom; b.vy = -Math.abs(b.vy) * 0.6; }
    // key pickup
    if (!s.key.taken && circleHitsCircle(s.key.x, s.key.y, 20, b.x, b.y, BUBBLE_RADIUS)) {
      s.key.taken = true; s.roomKey = true; s.keys += 1; s.score += KEY_POINTS;
      log(s, 'bubbleghost.key', { points: KEY_POINTS }, 'good'); ev.push({ type: 'collect', kind: 'key', x: s.key.x, y: s.key.y, points: KEY_POINTS });
    }
    // hazards
    if (s.invuln <= 0) {
      let hit = false;
      for (const sp of s.spikes) if (circleHitsRect(b.x, b.y, BUBBLE_RADIUS, sp)) { hit = true; break; }
      if (!hit) for (const cd of s.candles) if (circleHitsCircle(cd.x, cd.y, cd.r, b.x, b.y, BUBBLE_RADIUS)) { hit = true; break; }
      if (hit) { if (!loseLife(s, ev, 'hazard', b.x, b.y)) return ev; return ev; }
    }
    // exit
    if (circleHitsCircle(s.exit.x, s.exit.y, 22, b.x, b.y, BUBBLE_RADIUS)) {
      if (!s.roomKey) {
        if (s.exitNotice <= 0) { s.exitNotice = 1.4; log(s, 'bubbleghost.exitLocked', {}, 'system'); ev.push({ type: 'exitLocked', x: s.exit.x, y: s.exit.y }); let nx = b.x - s.exit.x, ny = b.y - s.exit.y; const nl = Math.hypot(nx, ny) || 1; b.vx = nx / nl * 130; b.vy = ny / nl * 130; }
      } else {
        const cleared = s.room, bonus = ROOM_BONUS; s.score += bonus;
        log(s, 'bubbleghost.roomClear', { room: cleared, bonus }, 'good');
        ev.push({ type: 'roomClear', room: cleared, bonus, nextRoom: cleared < MAX_ROOMS ? cleared + 1 : null });
        if (cleared < MAX_ROOMS) {
          loadRoom(s, cleared + 1); s.invuln = 0.8;
          log(s, 'bubbleghost.roomStart', { room: s.room }, 'system'); ev.push({ type: 'roomStart', room: s.room });
        } else {
          const winBonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += winBonus; s.phase = 'won'; s.won = true; s.reason = 'exit';
          log(s, 'bubbleghost.matchWon', { score: s.score }, 'good'); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
        }
        return ev;
      }
    }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, room: s.room, maxRooms: s.maxRooms, def: { room: s.def.room, ghost: Object.assign({}, s.def.ghost), bubble: Object.assign({}, s.def.bubble), key: Object.assign({}, s.def.key), exit: Object.assign({}, s.def.exit) },
      score: s.score, lives: s.lives, time: s.time, keys: s.keys, totalKeys: s.totalKeys, won: s.won, reason: s.reason, inputDir: s.inputDir, roomKey: s.roomKey, cooldown: s.cooldown, invuln: s.invuln, exitNotice: s.exitNotice,
      ghost: Object.assign({}, s.ghost), bubble: Object.assign({}, s.bubble), facing: Object.assign({}, s.facing), dir: Object.assign({}, s.dir), puffs: s.puffs.map(p => Object.assign({}, p)),
      spikes: s.spikes.map(p => Object.assign({}, p)), candles: s.candles.map(p => Object.assign({}, p)), fans: s.fans.map(p => Object.assign({}, p)), key: Object.assign({}, s.key), exit: Object.assign({}, s.exit),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.BubbleGhostCore = {
    W, H, HEADER_H, GHOST_RADIUS, GHOST_SPEED, BUBBLE_RADIUS, BUBBLE_DRAG, MAX_BUBBLE_SPEED, BLOW_COOLDOWN, BLOW_LIFE, BLOW_SPEED, BLOW_RADIUS, BLOW_FORCE, START_LIVES, INVULN_TIME, MAX_ROOMS, KEY_POINTS, ROOM_BONUS, WIN_BONUS, LIFE_BONUS, TOTAL_KEYS, BOUNDS, ROOM_DEFS, create, start, setMove, blow, update, counts, circleHitsRect, circleHitsCircle
  };
})();
