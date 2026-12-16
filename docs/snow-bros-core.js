(function () {
  const W = 720, H = 640, HEADER_H = 58, GROUND_Y = 600, START_X = 110;
  const PLAYER_HALF = 12, PLAYER_H = 44, RUN_SPEED = 200, JUMP_V = 560, GRAVITY = 1500, START_LIVES = 3, MAX_STAGE = 3, INVULN_TIME = 1.6;
  const SNOW_COOLDOWN = 0.16, SNOW_SPEED = 450, SNOW_MAX = 4, SNOW_LIFE = 0.85, SNOW_RADIUS = 8, MAX_PROJECTILES = 4;
  const FORM_POINTS = 100, ROLL_BASE = 200, ROLL_SPEED = 360, SNOWBALL_RADIUS = 19, SNOWBALL_BOUNCES = 2, SNOWBALL_LIFE = 3.6;
  const STAGE_BONUS = [800, 1200, 1600], WIN_BONUS = 2000, LIFE_BONUS = 400, MAX_LOG = 30;
  const ICES = [{ x0: 70, x1: 250, y: 506 }, { x0: 470, x1: 650, y: 506 }];
  const STAGES = [
    { stage: 1, enemies: [
      { x: 180, minX: 90, maxX: 300, dir: 1, speed: 52 }, { x: 540, minX: 420, maxX: 630, dir: -1, speed: 52 },
      { x: 360, minX: 240, maxX: 480, dir: 1, speed: 55 }, { x: 620, minX: 520, maxX: 650, dir: -1, speed: 58 }
    ] },
    { stage: 2, enemies: [
      { x: 150, minX: 80, maxX: 270, dir: 1, speed: 60 }, { x: 600, minX: 480, maxX: 650, dir: -1, speed: 60 },
      { x: 330, minX: 210, maxX: 450, dir: 1, speed: 64 }, { x: 520, minX: 380, maxX: 620, dir: -1, speed: 62 }, { x: 250, minX: 140, maxX: 360, dir: 1, speed: 66 }
    ] },
    { stage: 3, enemies: [
      { x: 130, minX: 70, maxX: 240, dir: 1, speed: 68 }, { x: 620, minX: 500, maxX: 650, dir: -1, speed: 70 },
      { x: 300, minX: 180, maxX: 420, dir: 1, speed: 72 }, { x: 500, minX: 360, maxX: 600, dir: -1, speed: 70 }, { x: 220, minX: 120, maxX: 340, dir: 1, speed: 74 }, { x: 400, minX: 260, maxX: 520, dir: -1, speed: 76 }
    ] }
  ];
  function rng(seed) {
    let v = seed >>> 0;
    return function () { v += 0x6D2B79F5; let r = Math.imul(v ^ (v >>> 15), 1 | v); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function newPlayer() { return { x: START_X, y: GROUND_Y, vx: 0, vy: 0, facing: 1, grounded: true, invuln: 0, snowTimer: 0, jumpQueue: 0 }; }
  function setupStage(s, stage) {
    const def = STAGES[stage - 1];
    s.stage = stage; s.def = def;
    s.enemies = def.enemies.map((e, i) => ({ id: i + 1, x: e.x, y: GROUND_Y, minX: e.minX, maxX: e.maxX, dir: e.dir, speed: e.speed, snow: 0, snowball: false, rolling: false, vx: 0, bouncesLeft: 0, life: 0, chain: 1, alive: true }));
    s.projectiles = []; s.nextProjectileId = 1;
    s.player = newPlayer();
    s.inputDir = null;
  }
  function create(seed) {
    const actual = Number.isFinite(seed) ? seed >>> 0 : Date.now() >>> 0;
    const s = {
      seed: actual, rng: rng(actual), phase: 'ready', stage: 1, maxStage: MAX_STAGE, def: STAGES[0],
      score: 0, lives: START_LIVES, time: 0, won: false, reason: null, bonuses: [], inputDir: null,
      player: newPlayer(), enemies: [], projectiles: [], nextProjectileId: 1, log: []
    };
    setupStage(s, 1);
    return s;
  }
  function start(s) {
    s.rng = rng(s.seed); s.phase = 'playing'; s.stage = 1; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.bonuses = []; s.log = [];
    setupStage(s, 1);
    log(s, 'snow.intro', {}, 'system');
    log(s, 'snow.stageStart', { stage: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    const p = s.player; if (!p) return false;
    if (dir === 'left') { s.inputDir = -1; p.facing = -1; return true; }
    if (dir === 'right') { s.inputDir = 1; p.facing = 1; return true; }
    if (dir === null || dir === undefined) { s.inputDir = null; return true; }
    return false;
  }
  function jump(s) { if (s.phase !== 'playing' || !s.player) return false; s.player.jumpQueue = 0.13; return true; }
  function fireSnow(s, dir) {
    const p = s.player;
    if (s.phase !== 'playing' || !p || p.snowTimer > 0 || s.projectiles.length >= MAX_PROJECTILES) return [];
    const aim = dir === 1 || dir === -1 ? dir : p.facing;
    p.facing = aim; p.snowTimer = SNOW_COOLDOWN;
    const b = { id: s.nextProjectileId++, x: p.x + aim * 22, y: p.y - 24, vx: aim * SNOW_SPEED, vy: 0, life: SNOW_LIFE, r: SNOW_RADIUS };
    s.projectiles.push(b);
    return [{ type: 'shootSnow', x: b.x, y: b.y, dir: aim, id: b.id }];
  }
  function loseLife(s, ev, reason, x, y) {
    const p = s.player; s.lives -= 1;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, 'snow.hit', { lives: 0 }, 'bad');
      log(s, 'snow.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y });
      ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'snow.hit', { lives: s.lives }, 'bad');
    ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    s.player = newPlayer(); s.player.invuln = INVULN_TIME; s.projectiles = [];
    ev.push({ type: 'respawn', x: s.player.x, y: s.player.y, lives: s.lives });
    return true;
  }
  function finishStage(s, ev) {
    const bonus = STAGE_BONUS[s.stage - 1];
    s.score += bonus; s.bonuses.push({ stage: s.stage, bonus, type: 'clear' });
    log(s, 'snow.stageClear', { stage: s.stage, bonus }, 'good');
    ev.push({ type: 'stageClear', stage: s.stage, bonus, nextStage: s.stage < MAX_STAGE ? s.stage + 1 : null });
    if (s.stage >= MAX_STAGE) {
      s.phase = 'won'; s.won = true; s.reason = 'clear';
      const winBonus = WIN_BONUS + s.lives * LIFE_BONUS;
      s.score += winBonus; s.bonuses.push({ type: 'win', bonus: winBonus });
      log(s, 'snow.matchWon', { score: s.score }, 'good');
      ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
      return;
    }
    setupStage(s, s.stage + 1);
    s.player.invuln = 1.0;
    log(s, 'snow.stageStart', { stage: s.stage }, 'system');
    ev.push({ type: 'stageStart', stage: s.stage });
  }
  function supportAt(s, x, y) {
    if (Math.abs(y - GROUND_Y) < 0.01) return true;
    for (const p of ICES) if (Math.abs(y - p.y) < 0.01 && x >= p.x0 && x <= p.x1) return true;
    return false;
  }
  function land(s, p, prevY) {
    let best = null;
    if (prevY <= GROUND_Y && p.y >= GROUND_Y) best = GROUND_Y;
    for (const plat of ICES) if (p.x >= plat.x0 && p.x <= plat.x1 && prevY <= plat.y && p.y >= plat.y && (best === null || plat.y < best)) best = plat.y;
    if (best !== null) { p.y = best; p.vy = 0; p.grounded = true; return true; }
    return false;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player;
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.snowTimer > 0) p.snowTimer = Math.max(0, p.snowTimer - step);
    if (p.jumpQueue > 0) p.jumpQueue = Math.max(0, p.jumpQueue - step);
    if (s.inputDir) { p.vx = s.inputDir * RUN_SPEED; p.facing = s.inputDir; } else p.vx = 0;
    if (p.grounded && p.jumpQueue > 0) { p.vy = -JUMP_V; p.grounded = false; p.jumpQueue = 0; ev.push({ type: 'jump', x: p.x, y: p.y }); }
    p.x = clamp(p.x + p.vx * step, 20, W - 20);
    if (p.grounded) {
      if (!supportAt(s, p.x, p.y)) { p.grounded = false; p.vy = 0; }
    }
    if (!p.grounded) {
      const prevY = p.y; p.vy = Math.min(620, p.vy + GRAVITY * step); p.y += p.vy * step;
      land(s, p, prevY);
    } else { p.vy = 0; }
    // enemies patrol / snowballs
    for (const e of s.enemies) {
      if (e.snowball) continue;
      e.x += e.dir * e.speed * step;
      if (e.x >= e.maxX) { e.x = e.maxX; e.dir = -1; } else if (e.x <= e.minX) { e.x = e.minX; e.dir = 1; }
    }
    // snow projectiles
    for (const b of s.projectiles) { b.x += b.vx * step; b.life -= step; }
    s.projectiles = s.projectiles.filter(b => b.life > 0 && b.x > -20 && b.x < W + 20);
    for (let i = s.projectiles.length - 1; i >= 0; i -= 1) {
      const b = s.projectiles[i]; let hit = null;
      for (const e of s.enemies) {
        if (e.snowball) continue;
        if (Math.hypot(b.x - e.x, b.y - (e.y - 22)) <= b.r + 16) { hit = e; break; }
      }
      if (!hit) continue;
      s.projectiles.splice(i, 1);
      hit.snow += 1;
      ev.push({ type: 'snowHit', id: hit.id, snow: hit.snow, maxSnow: SNOW_MAX, x: hit.x, y: hit.y - 22 });
      if (hit.snow >= SNOW_MAX) {
        hit.snowball = true; hit.rolling = false; hit.vx = 0; hit.bouncesLeft = SNOWBALL_BOUNCES; hit.life = SNOWBALL_LIFE; hit.chain = 1;
        s.score += FORM_POINTS;
        ev.push({ type: 'snowballFormed', id: hit.id, x: hit.x, y: hit.y - SNOWBALL_RADIUS, points: FORM_POINTS });
      }
    }
    // push stationary snowballs by walking into them
    if (s.inputDir) {
      for (const e of s.enemies) {
        if (!e.snowball || e.rolling) continue;
        if (Math.abs(e.x - p.x) <= 31 && Math.abs(e.y - p.y) <= 16 && Math.sign(e.x - p.x) === s.inputDir) {
          e.rolling = true; e.vx = s.inputDir * ROLL_SPEED; e.bouncesLeft = SNOWBALL_BOUNCES; e.life = SNOWBALL_LIFE; e.chain = 1;
          ev.push({ type: 'pushSnowball', id: e.id, dir: s.inputDir, x: e.x, y: e.y - SNOWBALL_RADIUS });
          break;
        }
      }
    }
    // rolling snowballs
    for (let i = s.enemies.length - 1; i >= 0; i -= 1) {
      const e = s.enemies[i];
      if (e.snowball && e.rolling) {
        e.x += e.vx * step; e.life -= step;
        let gone = null;
        if (e.x <= 24 && e.vx < 0) { e.x = 24; e.vx = -e.vx; e.bouncesLeft -= 1; if (e.bouncesLeft < 0) gone = 'wall'; }
        else if (e.x >= W - 24 && e.vx > 0) { e.x = W - 24; e.vx = -e.vx; e.bouncesLeft -= 1; if (e.bouncesLeft < 0) gone = 'wall'; }
        if (gone || e.life <= 0) {
          if (!gone) gone = 'expire';
          ev.push({ type: 'snowballGone', id: e.id, reason: gone, x: e.x, y: e.y - SNOWBALL_RADIUS });
          s.enemies.splice(i, 1); continue;
        }
        for (let j = s.enemies.length - 1; j >= 0; j -= 1) {
          if (j === i) continue;
          const o = s.enemies[j];
          if (!o.alive) continue;
          if (Math.hypot(e.x - o.x, (e.y - SNOWBALL_RADIUS) - (o.y - 22)) <= SNOWBALL_RADIUS + 15) {
            const chain = e.chain; const points = ROLL_BASE * chain; e.chain += 1;
            s.score += points; o.alive = false;
            ev.push({ type: 'killEnemy', id: o.id, points, chain, x: o.x, y: o.y - 22 });
            s.enemies.splice(j, 1);
            if (j < i) i -= 1;
          }
        }
      }
    }
    // enemy-player collisions
    const pp = s.player;
    if (pp.invuln <= 0) {
      for (const e of s.enemies) {
        if (e.snowball) continue;
        if (Math.abs(e.x - pp.x) <= 20 && Math.abs(e.y - pp.y) <= 34) {
          if (!loseLife(s, ev, 'enemy', e.x, e.y - 22)) return ev;
          break;
        }
      }
    }
    if (s.enemies.length === 0) { finishStage(s, ev); return ev; }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, stage: s.stage, maxStage: s.maxStage, def: { stage: s.def.stage, enemies: s.def.enemies.map(e => Object.assign({}, e)) }, score: s.score, lives: s.lives, time: s.time,
      won: s.won, reason: s.reason, bonuses: s.bonuses.map(b => Object.assign({}, b)), inputDir: s.inputDir, player: Object.assign({}, s.player),
      enemies: s.enemies.map(e => Object.assign({}, e)), projectiles: s.projectiles.map(b => Object.assign({}, b)), nextProjectileId: s.nextProjectileId,
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.SnowBrosCore = {
    W, H, HEADER_H, GROUND_Y, START_X, PLAYER_HALF, PLAYER_H, RUN_SPEED, JUMP_V, GRAVITY, START_LIVES, MAX_STAGE, INVULN_TIME,
    SNOW_COOLDOWN, SNOW_SPEED, SNOW_MAX, SNOW_LIFE, SNOW_RADIUS, MAX_PROJECTILES, FORM_POINTS, ROLL_BASE, ROLL_SPEED, SNOWBALL_RADIUS, SNOWBALL_BOUNCES, SNOWBALL_LIFE,
    STAGE_BONUS, WIN_BONUS, LIFE_BONUS, ICES, STAGES, create, start, setMove, jump, fireSnow, update, counts, supportAt
  };
})();
