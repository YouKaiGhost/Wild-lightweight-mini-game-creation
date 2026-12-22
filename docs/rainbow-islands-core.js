(function () {
  const W = 720, H = 640, HEADER_H = 58, GROUND_Y = 600;
  const PLAYER_HALF = 12, PLAYER_H = 42, RUN_SPEED = 210, JUMP_V = 560, GRAVITY = 1500, START_LIVES = 3, INVULN_TIME = 1.5;
  const RAINBOW_W = 84, AIR_RAINBOW_W = 72, MAX_RAINBOWS = 3, RAINBOW_LIFE = 6.5, RAINBOW_COOLDOWN = 0.22, FALL_V = 430, FALL_ACC = 500;
  const DROP_POINTS = 400, ENEMY_POINTS = 300, WIN_BONUS = 1500, LIFE_BONUS = 300, MAX_LOG = 30, TOTAL_DROPS = 3;
  const PLATFORMS = [
    { x: 0, w: 720, y: 600, ground: true },
    { x: 40, w: 200, y: 448 }, { x: 470, w: 210, y: 448 },
    { x: 40, w: 190, y: 300 }, { x: 480, w: 210, y: 300 },
    { x: 250, w: 220, y: 160 }
  ];
  const GATE = { x: 360, y: 160, half: 30 };
  const ITEM_DEFS = [
    { id: 1, x: 170, y: 428 }, { id: 2, x: 585, y: 428 }, { id: 3, x: 590, y: 280 }
  ];
  const ENEMY_DEFS = [
    { id: 1, x: 200, minX: 190, maxX: 520, y: 600, dir: 1, speed: 78 },
    { id: 2, x: 520, minX: 490, maxX: 650, y: 448, dir: 1, speed: 86 },
    { id: 3, x: 620, minX: 500, maxX: 645, y: 300, dir: -1, speed: 92 }
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function newPlayer() { return { x: 70, y: GROUND_Y, vx: 0, vy: 0, facing: 1, grounded: true, onRainbowId: null, invuln: 0, jumpQueue: 0, cooldown: 0 }; }
  function overlapX(a0, a1, b0, b1, pad) { const p = pad || 0; return a1 + p >= b0 && a0 - p <= b1; }
  function supportAt(s, x, y) {
    for (const pl of PLATFORMS) if (Math.abs(y - pl.y) < 0.01 && x >= pl.x - 8 && x <= pl.x + pl.w + 8) return { y: pl.y, id: null };
    for (const rb of s.rainbows) if (!rb.falling && Math.abs(y - rb.y) < 0.01 && x >= rb.x - 6 && x <= rb.x + rb.w + 6) return { y: rb.y, id: rb.id };
    return null;
  }
  function landingAt(s, x, prevY, newY) {
    let best = null;
    for (const pl of PLATFORMS) if (x >= pl.x - 8 && x <= pl.x + pl.w + 8 && prevY <= pl.y && newY >= pl.y) { if (best === null || pl.y < best.y) best = { y: pl.y, id: null }; }
    for (const rb of s.rainbows) if (!rb.falling && x >= rb.x - 6 && x <= rb.x + rb.w + 6 && prevY <= rb.y && newY >= rb.y) { if (best === null || rb.y < best.y) best = { y: rb.y, id: rb.id }; }
    return best;
  }
  function setup(s) {
    s.player = newPlayer(); s.rainbows = []; s.nextRainbowId = 1;
    s.enemies = ENEMY_DEFS.map(e => ({ id: e.id, x: e.x, y: e.y, minX: e.minX, maxX: e.maxX, dir: e.dir, speed: e.speed, alive: true }));
    s.items = ITEM_DEFS.map(it => ({ id: it.id, x: it.x, y: it.y, taken: false }));
  }
  function create(seed) {
    const s = { seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', score: 0, lives: START_LIVES, time: 0, drops: 0, totalDrops: TOTAL_DROPS, won: false, reason: null, inputDir: null, gateNotified: false, log: [] };
    setup(s);
    return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.drops = 0; s.won = false; s.reason = null; s.inputDir = null; s.gateNotified = false; s.log = [];
    setup(s);
    log(s, 'rainbow.intro', {}, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    if (!s.player) return false;
    if (dir === 'left') { s.inputDir = -1; s.player.facing = -1; return true; }
    if (dir === 'right') { s.inputDir = 1; s.player.facing = 1; return true; }
    if (dir === null || dir === undefined) { s.inputDir = null; return true; }
    return false;
  }
  function jump(s) { if (s.phase !== 'playing' || !s.player) return false; s.player.jumpQueue = 0.13; return true; }
  function addRainbow(s, rb, ev) {
    if (s.rainbows.length >= MAX_RAINBOWS) {
      const old = s.rainbows.shift();
      if (s.player.onRainbowId === old.id) { s.player.onRainbowId = null; s.player.grounded = false; s.player.vy = 0; }
      ev.push({ type: 'rainbowFade', id: old.id, x: old.x, y: old.y, w: old.w });
    }
    s.rainbows.push(rb);
  }
  function makeRainbow(s) {
    if (s.phase !== 'playing' || !s.player) return [];
    const p = s.player; if (p.cooldown > 0) return [];
    const ev = [];
    if (p.grounded) {
      if (p.onRainbowId !== null) return [];
      const w = RAINBOW_W, x = clamp(p.facing > 0 ? p.x + 14 : p.x - 14 - w, 4, W - w - 4);
      const rb = { id: s.nextRainbowId++, x, y: p.y, w, life: RAINBOW_LIFE, falling: false, vy: 0, air: false };
      addRainbow(s, rb, ev); p.cooldown = RAINBOW_COOLDOWN;
      ev.push({ type: 'rainbowMake', id: rb.id, x: rb.x, y: rb.y, w: rb.w, air: false });
      return ev;
    }
    if (p.y <= HEADER_H + 18) return [];
    const w = AIR_RAINBOW_W, x = clamp(p.x - w / 2, 4, W - w - 4);
    const rb = { id: s.nextRainbowId++, x, y: p.y, w, life: RAINBOW_LIFE, falling: false, vy: 0, air: true };
    addRainbow(s, rb, ev); p.cooldown = RAINBOW_COOLDOWN;
    if (p.vy >= 0) { p.y = rb.y; p.vy = 0; p.grounded = true; p.onRainbowId = rb.id; }
    ev.push({ type: 'rainbowMake', id: rb.id, x: rb.x, y: rb.y, w: rb.w, air: true });
    return ev;
  }
  function dropRainbow(s) {
    if (s.phase !== 'playing' || !s.player) return [];
    const p = s.player; if (!p.grounded || p.onRainbowId === null) return [];
    const rb = s.rainbows.find(r => r.id === p.onRainbowId && !r.falling); if (!rb) return [];
    rb.falling = true; rb.vy = FALL_V; rb.air = false;
    p.grounded = false; p.onRainbowId = null; p.vy = 0;
    return [{ type: 'rainbowDrop', id: rb.id, x: rb.x, y: rb.y, w: rb.w }];
  }
  function loseLife(s, ev, reason, x, y) {
    s.lives -= 1; const p = s.player;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, 'rainbow.hit', { lives: 0 }, 'bad'); log(s, 'rainbow.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'rainbow.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    s.player = newPlayer(); s.player.invuln = INVULN_TIME; s.rainbows = [];
    ev.push({ type: 'respawn', x: s.player.x, y: s.player.y, lives: s.lives });
    return true;
  }
  function updateFallingRainbows(s, step, ev) {
    const p = s.player, remaining = [];
    for (const rb of s.rainbows) {
      if (!rb.falling) { remaining.push(rb); continue; }
      const oldY = rb.y; rb.vy += FALL_ACC * step; rb.y += rb.vy * step;
      for (let i = s.enemies.length - 1; i >= 0; i -= 1) {
        const e = s.enemies[i];
        if (!e.alive) continue;
        const overlap = e.x + 16 >= rb.x && e.x - 16 <= rb.x + rb.w;
        if (overlap && oldY <= e.y + 4 && rb.y >= e.y - 44) {
          e.alive = false; s.enemies.splice(i, 1); s.score += ENEMY_POINTS; s.log.push({ key: 'rainbow.enemy', values: { points: ENEMY_POINTS }, kind: 'good' });
          if (s.log.length > MAX_LOG) s.log.shift();
          ev.push({ type: 'killEnemy', id: e.id, x: e.x, y: e.y - 22, points: ENEMY_POINTS });
        }
      }
      let hitPlat = null;
      for (const pl of PLATFORMS) {
        if (rb.x + rb.w <= pl.x + 6 || rb.x >= pl.x + pl.w - 6) continue;
        if (oldY <= pl.y + 1 && rb.y >= pl.y) { if (!hitPlat || pl.y < hitPlat.y) hitPlat = pl; }
      }
      if (hitPlat) { ev.push({ type: 'rainbowGone', id: rb.id, x: rb.x, y: hitPlat.y, w: rb.w, reason: 'land' }); continue; }
      if (rb.y > H + 20) { ev.push({ type: 'rainbowGone', id: rb.id, x: rb.x, y: H, w: rb.w, reason: 'fall' }); continue; }
      remaining.push(rb);
    }
    s.rainbows = remaining;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player;
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - step);
    if (p.jumpQueue > 0) p.jumpQueue = Math.max(0, p.jumpQueue - step);
    if (s.inputDir) { p.vx = s.inputDir * RUN_SPEED; p.facing = s.inputDir; } else p.vx = 0;
    p.x = clamp(p.x + p.vx * step, 16, W - 16);
    if (p.grounded) {
      const sup = supportAt(s, p.x, p.y);
      if (!sup) { p.grounded = false; p.onRainbowId = null; p.vy = 0; }
      else p.onRainbowId = sup.id;
    }
    if (p.grounded && p.jumpQueue > 0) { p.vy = -JUMP_V; p.grounded = false; p.onRainbowId = null; p.jumpQueue = 0; ev.push({ type: 'jump', x: p.x, y: p.y }); }
    if (!p.grounded) {
      const prevY = p.y; p.vy = Math.min(950, p.vy + GRAVITY * step); p.y += p.vy * step;
      const land = landingAt(s, p.x, prevY, p.y);
      if (land) { p.y = land.y; p.vy = 0; p.grounded = true; p.onRainbowId = land.id; }
    } else { p.vy = 0; }
    if (p.y > H + 60) { if (!loseLife(s, ev, 'fall', p.x, p.y)) return ev; return ev; }
    // non-falling rainbow lifetime (paused while supporting the player)
    const kept = [];
    for (const rb of s.rainbows) {
      if (rb.falling) { kept.push(rb); continue; }
      if (!(p.grounded && p.onRainbowId === rb.id)) rb.life -= step;
      if (rb.life <= 0) { ev.push({ type: 'rainbowFade', id: rb.id, x: rb.x, y: rb.y, w: rb.w }); continue; }
      kept.push(rb);
    }
    s.rainbows = kept;
    updateFallingRainbows(s, step, ev);
    // enemies patrol
    for (const e of s.enemies) {
      if (!e.alive) continue;
      e.x += e.dir * e.speed * step;
      if (e.x >= e.maxX) { e.x = e.maxX; e.dir = -1; } else if (e.x <= e.minX) { e.x = e.minX; e.dir = 1; }
    }
    // collect drops
    for (const it of s.items) {
      if (it.taken) continue;
      if (Math.abs(p.x - it.x) <= 24 && it.y >= p.y - 46 && it.y <= p.y + 4) {
        it.taken = true; s.drops += 1; s.score += DROP_POINTS;
        log(s, 'rainbow.drop', { found: s.drops, total: s.totalDrops }, 'good');
        ev.push({ type: 'collect', kind: 'drop', id: it.id, x: it.x, y: it.y, points: DROP_POINTS, found: s.drops, total: s.totalDrops });
      }
    }
    // enemy contact
    if (p.invuln <= 0) {
      for (const e of s.enemies) {
        if (!e.alive) continue;
        if (Math.abs(p.x - e.x) <= 24 && Math.abs(p.y - e.y) <= 36) {
          if (!loseLife(s, ev, 'enemy', e.x, e.y - 22)) return ev;
          return ev;
        }
      }
    }
    // top gate
    if (p.grounded && p.y === GATE.y && Math.abs(p.x - GATE.x) <= GATE.half) {
      if (s.drops >= s.totalDrops) {
        const bonus = WIN_BONUS + s.lives * LIFE_BONUS;
        s.score += bonus; s.phase = 'won'; s.won = true; s.reason = 'gate';
        log(s, 'rainbow.matchWon', { score: s.score }, 'good');
        ev.push({ type: 'exit', x: GATE.x, y: GATE.y - 24 });
        ev.push({ type: 'matchEnd', won: true, score: s.score, bonus });
        return ev;
      }
      if (!s.gateNotified) {
        s.gateNotified = true; log(s, 'rainbow.gateLocked', { found: s.drops, total: s.totalDrops }, 'system');
        ev.push({ type: 'gateLocked', found: s.drops, total: s.totalDrops, x: GATE.x, y: GATE.y - 24 });
      }
    }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, score: s.score, lives: s.lives, time: s.time, drops: s.drops, totalDrops: s.totalDrops, won: s.won, reason: s.reason, inputDir: s.inputDir, gateNotified: s.gateNotified,
      player: Object.assign({}, s.player), rainbows: s.rainbows.map(r => Object.assign({}, r)), nextRainbowId: s.nextRainbowId,
      enemies: s.enemies.map(e => Object.assign({}, e)), items: s.items.map(it => Object.assign({}, it)),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.RainbowIslandsCore = {
    W, H, HEADER_H, GROUND_Y, PLAYER_HALF, PLAYER_H, RUN_SPEED, JUMP_V, GRAVITY, START_LIVES, INVULN_TIME,
    RAINBOW_W, AIR_RAINBOW_W, MAX_RAINBOWS, RAINBOW_LIFE, RAINBOW_COOLDOWN, FALL_V, FALL_ACC, DROP_POINTS, ENEMY_POINTS, WIN_BONUS, LIFE_BONUS,
    TOTAL_DROPS, PLATFORMS, GATE, ITEM_DEFS, ENEMY_DEFS, create, start, setMove, jump, makeRainbow, dropRainbow, update, counts, supportAt
  };
})();
