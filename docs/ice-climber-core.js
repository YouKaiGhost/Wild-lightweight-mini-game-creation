(function () {
  const W = 720, H = 640, HEADER_H = 58, GROUND_Y = 600, START_X = 80;
  const PLAYER_HALF = 11, PLAYER_H = 34, RUN_SPEED = 210, JUMP_V = 600, GRAVITY = 1500, START_LIVES = 3, INVULN_TIME = 1.5;
  const SWING_COOLDOWN = 0.25, SWING_TIME = 0.2, SWING_REACH = 30, VEG_POINTS = 300, ICE_POINTS = 100, WIN_BONUS = 1000, LIFE_BONUS = 300, MAX_LOG = 30, TOTAL_VEGGIES = 3;
  const PLATFORMS = [
    { x: 0, w: 720, y: 600, ground: true }, { x: 40, w: 260, y: 490 }, { x: 380, w: 320, y: 490 },
    { x: 20, w: 200, y: 380 }, { x: 300, w: 220, y: 380 }, { x: 600, w: 100, y: 380 },
    { x: 60, w: 240, y: 270 }, { x: 380, w: 300, y: 270 }, { x: 40, w: 220, y: 160 }, { x: 340, w: 340, y: 160 }
  ];
  const SUMMIT = { x: 640, y: 160, half: 30 };
  const BLOCK_DEFS = [
    { id: 1, x: 255, y: 469, veg: true }, { id: 2, x: 410, y: 359, veg: true }, { id: 3, x: 540, y: 249, veg: true },
    { id: 4, x: 520, y: 469, veg: false }, { id: 5, x: 140, y: 359, veg: false }
  ];
  const ENEMY_DEFS = [
    { x: 560, minX: 560, maxX: 680, y: 490, dir: 1, speed: 60 },
    { x: 60, minX: 45, maxX: 185, y: 380, dir: 1, speed: 50 },
    { x: 430, minX: 420, maxX: 660, y: 270, dir: 1, speed: 65 }
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function newPlayer() { return { x: START_X, y: GROUND_Y, vx: 0, vy: 0, facing: 1, grounded: true, invuln: 0, jumpQueue: 0, cooldown: 0, swing: 0 }; }
  function setup(s) {
    s.player = newPlayer();
    s.blocks = BLOCK_DEFS.map(b => Object.assign({}, b, { broken: false }));
    s.enemies = ENEMY_DEFS.map((e, i) => ({ id: i + 1, x: e.x, y: e.y, minX: e.minX, maxX: e.maxX, dir: e.dir, speed: e.speed }));
  }
  function create(seed) {
    const s = { seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', score: 0, lives: START_LIVES, time: 0, veggies: 0, totalVeggies: TOTAL_VEGGIES, broken: 0, totalBlocks: BLOCK_DEFS.length, won: false, reason: null, inputDir: null, summitNotified: false, player: newPlayer(), blocks: [], enemies: [], log: [] };
    setup(s); return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.veggies = 0; s.broken = 0; s.won = false; s.reason = null; s.inputDir = null; s.summitNotified = false; s.log = [];
    setup(s); log(s, 'iceclimber.intro', {}, 'system');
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
  function supportAt(x, y) { for (const pl of PLATFORMS) if (Math.abs(y - pl.y) < 0.01 && x >= pl.x - 8 && x <= pl.x + pl.w + 8) return pl; return null; }
  function landingAt(x, prevY, newY) {
    let best = null;
    for (const pl of PLATFORMS) if (x >= pl.x - 8 && x <= pl.x + pl.w + 8 && prevY <= pl.y && newY >= pl.y) { if (best === null || pl.y < best.y) best = pl; }
    return best;
  }
  function swing(s) {
    if (s.phase !== 'playing' || !s.player || s.player.cooldown > 0) return [];
    const p = s.player, ev = []; p.cooldown = SWING_COOLDOWN; p.swing = SWING_TIME;
    const tx = p.x + p.facing * SWING_REACH, ty = p.y - 20;
    ev.push({ type: 'hammer', x: tx, y: ty, facing: p.facing });
    let target = null, best = 1e9;
    for (const b of s.blocks) { if (b.broken) continue; const dx = Math.abs(b.x - tx), dy = Math.abs(b.y - ty); if (dx <= 36 && dy <= 44 && dx + dy < best) { best = dx + dy; target = b; } }
    if (target) {
      target.broken = true; s.broken += 1;
      if (target.veg) {
        s.veggies += 1; s.score += VEG_POINTS; s.summitNotified = false;
        log(s, 'iceclimber.veg', { found: s.veggies, total: s.totalVeggies }, 'good');
        ev.push({ type: 'breakBlock', id: target.id, x: target.x, y: target.y, veg: true, points: VEG_POINTS, found: s.veggies, total: s.totalVeggies });
      } else {
        s.score += ICE_POINTS; log(s, 'iceclimber.ice', { points: ICE_POINTS }, 'good');
        ev.push({ type: 'breakBlock', id: target.id, x: target.x, y: target.y, veg: false, points: ICE_POINTS });
      }
    }
    return ev;
  }
  function loseLife(s, ev, reason, x, y) {
    s.lives -= 1;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, 'iceclimber.hit', { lives: 0 }, 'bad'); log(s, 'iceclimber.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'iceclimber.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    s.player = newPlayer(); s.player.invuln = INVULN_TIME;
    ev.push({ type: 'respawn', x: START_X, y: GROUND_Y, lives: s.lives });
    return true;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player;
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - step);
    if (p.swing > 0) p.swing = Math.max(0, p.swing - step);
    if (p.jumpQueue > 0) p.jumpQueue = Math.max(0, p.jumpQueue - step);
    if (s.inputDir) { p.vx = s.inputDir * RUN_SPEED; p.facing = s.inputDir; } else p.vx = 0;
    p.x = clamp(p.x + p.vx * step, 16, W - 16);
    if (p.grounded && !supportAt(p.x, p.y)) { p.grounded = false; p.vy = 0; }
    if (p.grounded && p.jumpQueue > 0) { p.vy = -JUMP_V; p.grounded = false; p.jumpQueue = 0; ev.push({ type: 'jump', x: p.x, y: p.y }); }
    if (!p.grounded) {
      const prevY = p.y; p.vy = Math.min(900, p.vy + GRAVITY * step); p.y += p.vy * step;
      const land = landingAt(p.x, prevY, p.y); if (land) { p.y = land.y; p.vy = 0; p.grounded = true; }
    } else p.vy = 0;
    for (const e of s.enemies) { e.x += e.dir * e.speed * step; if (e.x >= e.maxX) { e.x = e.maxX; e.dir = -1; } else if (e.x <= e.minX) { e.x = e.minX; e.dir = 1; } }
    if (p.invuln <= 0) for (const e of s.enemies) if (Math.abs(p.x - e.x) <= 22 && Math.abs(p.y - e.y) <= 32) { if (!loseLife(s, ev, 'enemy', e.x, e.y - 14)) return ev; return ev; }
    if (p.grounded && p.y === SUMMIT.y && Math.abs(p.x - SUMMIT.x) <= SUMMIT.half) {
      if (s.veggies >= s.totalVeggies) {
        const bonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += bonus; s.phase = 'won'; s.won = true; s.reason = 'summit';
        log(s, 'iceclimber.matchWon', { score: s.score }, 'good'); ev.push({ type: 'exit', x: SUMMIT.x, y: SUMMIT.y - 24 }); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus });
        return ev;
      }
      if (!s.summitNotified) { s.summitNotified = true; log(s, 'iceclimber.summitLocked', { found: s.veggies, total: s.totalVeggies }, 'system'); ev.push({ type: 'summitLocked', found: s.veggies, total: s.totalVeggies, x: SUMMIT.x, y: SUMMIT.y - 24 }); }
    }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, score: s.score, lives: s.lives, time: s.time, veggies: s.veggies, totalVeggies: s.totalVeggies, broken: s.broken, totalBlocks: s.totalBlocks, won: s.won, reason: s.reason, inputDir: s.inputDir, summitNotified: s.summitNotified,
      player: Object.assign({}, s.player), blocks: s.blocks.map(b => Object.assign({}, b)), enemies: s.enemies.map(e => Object.assign({}, e)), log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.IceClimberCore = {
    W, H, HEADER_H, GROUND_Y, START_X, PLAYER_HALF, PLAYER_H, RUN_SPEED, JUMP_V, GRAVITY, START_LIVES, INVULN_TIME, SWING_COOLDOWN, SWING_TIME, SWING_REACH,
    VEG_POINTS, ICE_POINTS, WIN_BONUS, LIFE_BONUS, TOTAL_VEGGIES, PLATFORMS, SUMMIT, BLOCK_DEFS, ENEMY_DEFS, create, start, setMove, jump, swing, update, counts, supportAt
  };
})();
