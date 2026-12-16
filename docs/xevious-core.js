(function () {
  const W = 720, H = 640, HEADER_H = 58, PLAYER_Y = 566, PLAYER_RADIUS = 13, PLAYER_SPEED = 310;
  const LASER_SPEED = 720, FIRE_COOLDOWN = 0.16, BOMB_COOLDOWN = 0.42, CROSS_Y = 298, BOMB_RADIUS = 46;
  const START_LIVES = 3, MAX_STAGE = 3, INVULN_TIME = 1.8, MAX_AIR = 8, MAX_LOG = 30;
  const AIR_POINTS = { fighter: 100, bomber: 250 }, GROUND_POINTS = { dome: 150, tank: 200, radar: 300 };
  const GROUND_RADIUS = { dome: 17, tank: 19, radar: 20 };
  const STAGE_BONUS = [500, 1000, 1500], WIN_BONUS = 1500, LIFE_BONUS = 300;
  const STAGES = [
    {
      stage: 1, scrollSpeed: 82, length: 1400, groundGap: 195, airInterval: 1.55, enemyFireInterval: 1.95, enemyBulletSpeed: 205,
      airSpeed: 74, bomberChance: 0.25, groundPattern: [
        { kind: 'dome', x: 180 }, { kind: 'dome', x: 540 }, { kind: 'tank', x: 360 }, { kind: 'dome', x: 220 }, { kind: 'radar', x: 500 }, { kind: 'tank', x: 340 }
      ]
    },
    {
      stage: 2, scrollSpeed: 94, length: 1700, groundGap: 168, airInterval: 1.3, enemyFireInterval: 1.65, enemyBulletSpeed: 228,
      airSpeed: 86, bomberChance: 0.33, groundPattern: [
        { kind: 'dome', x: 150 }, { kind: 'tank', x: 560 }, { kind: 'dome', x: 360 }, { kind: 'radar', x: 200 }, { kind: 'tank', x: 480 }, { kind: 'dome', x: 300 }, { kind: 'radar', x: 580 }, { kind: 'tank', x: 180 }
      ]
    },
    {
      stage: 3, scrollSpeed: 106, length: 2000, groundGap: 145, airInterval: 1.08, enemyFireInterval: 1.38, enemyBulletSpeed: 252,
      airSpeed: 98, bomberChance: 0.4, groundPattern: [
        { kind: 'tank', x: 160 }, { kind: 'radar', x: 540 }, { kind: 'dome', x: 340 }, { kind: 'tank', x: 500 }, { kind: 'dome', x: 200 }, { kind: 'radar', x: 380 }, { kind: 'tank', x: 600 }, { kind: 'dome', x: 280 }, { kind: 'radar', x: 460 }
      ]
    }
  ];
  function rng(seed) {
    let v = seed >>> 0;
    return function () {
      v += 0x6D2B79F5; let r = Math.imul(v ^ (v >>> 15), 1 | v);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) {
    s.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (s.log.length > MAX_LOG) s.log.shift();
  }
  function newPlayer() { return { x: W / 2, y: PLAYER_Y, facing: 1, invuln: 0, fireTimer: 0, bombTimer: 0 }; }
  function setupStage(s, stage) {
    const def = STAGES[stage - 1];
    s.stage = stage; s.def = def; s.dist = 0;
    s.nextGroundDist = def.groundGap * 0.5; s.groundSpawnIndex = 0;
    s.airTimer = def.airInterval * 0.6; s.enemyFireTimer = def.enemyFireInterval * 0.8;
    s.airEnemies = []; s.groundTargets = []; s.bullets = []; s.enemyBullets = [];
    s.nextBulletId = 1; s.nextEnemyBulletId = 1; s.nextEnemyId = 1; s.input = null;
    s.player = newPlayer();
  }
  function create(seed) {
    const actual = Number.isFinite(seed) ? seed >>> 0 : Date.now() >>> 0;
    const s = {
      seed: actual, rng: rng(actual), phase: 'ready', stage: 1, def: STAGES[0], maxStage: MAX_STAGE,
      score: 0, lives: START_LIVES, time: 0, dist: 0, killsAir: 0, killsGround: 0, won: false, reason: null, bonuses: [],
      input: null, player: newPlayer(), airEnemies: [], groundTargets: [], bullets: [], enemyBullets: [],
      nextGroundDist: 0, groundSpawnIndex: 0, airTimer: 0, enemyFireTimer: 0,
      nextBulletId: 1, nextEnemyBulletId: 1, nextEnemyId: 1, log: []
    };
    setupStage(s, 1);
    s.groundTargets = [
      { id: 1, kind: 'dome', x: 220, y: 410, r: GROUND_RADIUS.dome, points: GROUND_POINTS.dome, hp: 1, age: 0 },
      { id: 2, kind: 'tank', x: 500, y: 240, r: GROUND_RADIUS.tank, points: GROUND_POINTS.tank, hp: 1, age: 0 }
    ];
    return s;
  }
  function start(s) {
    s.rng = rng(s.seed); s.phase = 'playing'; s.stage = 1; s.score = 0; s.lives = START_LIVES; s.time = 0;
    s.killsAir = 0; s.killsGround = 0; s.won = false; s.reason = null; s.bonuses = []; s.log = [];
    setupStage(s, 1);
    s.player = newPlayer();
    log(s, 'xev.intro', {}, 'system');
    log(s, 'xev.stageStart', { stage: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    const p = s.player; if (!p) return false;
    if (dir === 'left') { s.input = -1; p.facing = -1; return true; }
    if (dir === 'right') { s.input = 1; p.facing = 1; return true; }
    if (dir === null || dir === undefined) { s.input = null; return true; }
    return false;
  }
  function fire(s) {
    const p = s.player;
    if (s.phase !== 'playing' || !p || p.fireTimer > 0) return [];
    p.fireTimer = FIRE_COOLDOWN;
    const b = { id: s.nextBulletId++, x: p.x, y: p.y - 18, vy: -LASER_SPEED, r: 4 };
    s.bullets.push(b);
    return [{ type: 'shoot', x: b.x, y: b.y }];
  }
  function spawnGroundTarget(s) {
    const def = s.def, pat = def.groundPattern[s.groundSpawnIndex % def.groundPattern.length];
    s.groundSpawnIndex += 1;
    const kind = pat.kind;
    const t = { id: s.nextEnemyId++, kind, x: pat.x, y: HEADER_H + 16, r: GROUND_RADIUS[kind], points: GROUND_POINTS[kind], hp: 1, age: 0 };
    s.groundTargets.push(t);
    return t;
  }
  function spawnAirEnemy(s) {
    const def = s.def, bomber = s.rng() < def.bomberChance;
    const id = s.nextEnemyId++;
    if (bomber) {
      const side = s.rng() < 0.5 ? -1 : 1;
      const baseY = HEADER_H + 50 + s.rng() * 70;
      const e = { id, kind: 'bomber', x: side < 0 ? -24 : W + 24, y: baseY, baseY, vx: side < 0 ? 58 + s.rng() * 24 : -(58 + s.rng() * 24), vy: 0, r: 18, hp: 2, maxHp: 2, points: AIR_POINTS.bomber, age: 0, phase: s.rng() * Math.PI * 2, originX: 0, amp: 0 };
      s.airEnemies.push(e); return e;
    }
    const originX = 90 + s.rng() * (W - 180);
    const e = { id, kind: 'fighter', x: originX, y: HEADER_H - 18, baseY: 0, vx: 0, vy: def.airSpeed * (0.85 + s.rng() * 0.3), r: 14, hp: 1, maxHp: 1, points: AIR_POINTS.fighter, age: 0, phase: s.rng() * Math.PI * 2, originX, amp: 46 + s.rng() * 52 };
    s.airEnemies.push(e); return e;
  }
  function spawnEnemyBullet(s, source, ev) {
    const p = s.player, def = s.def;
    const sx = source.x, sy = source.y + (source === undefined ? 0 : 0);
    let dx = p.x - sx, dy = p.y - sy;
    if (dy < 30) dy = 30;
    const len = Math.hypot(dx, dy) || 1, sp = def.enemyBulletSpeed;
    const b = { id: s.nextEnemyBulletId++, x: sx, y: sy, vx: (dx / len) * sp, vy: (dy / len) * sp, r: 6 };
    s.enemyBullets.push(b);
    ev.push({ type: 'enemyShoot', id: b.id, x: sx, y: sy, from: source.kind });
  }
  function loseLife(s, ev, reason, x, y) {
    const p = s.player; s.lives -= 1;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, 'xev.hit', { lives: 0 }, 'bad');
      log(s, 'xev.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y });
      ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    s.enemyBullets = []; s.player = newPlayer(); s.player.invuln = INVULN_TIME;
    log(s, 'xev.hit', { lives: s.lives }, 'bad');
    ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    ev.push({ type: 'respawn', x: s.player.x, y: s.player.y, lives: s.lives });
    return true;
  }
  function finishStage(s, ev) {
    const bonus = STAGE_BONUS[s.stage - 1];
    s.score += bonus; s.bonuses.push({ stage: s.stage, bonus, type: 'clear' });
    log(s, 'xev.stageClear', { stage: s.stage, bonus }, 'good');
    ev.push({ type: 'stageClear', stage: s.stage, bonus, nextStage: s.stage < MAX_STAGE ? s.stage + 1 : null });
    if (s.stage >= MAX_STAGE) {
      s.phase = 'won'; s.won = true; s.reason = 'clear';
      const winBonus = WIN_BONUS + s.lives * LIFE_BONUS;
      s.score += winBonus; s.bonuses.push({ type: 'win', bonus: winBonus });
      log(s, 'xev.matchWon', { score: s.score }, 'good');
      ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
      return;
    }
    setupStage(s, s.stage + 1);
    s.player.invuln = 1.0;
    log(s, 'xev.stageStart', { stage: s.stage }, 'system');
    ev.push({ type: 'stageStart', stage: s.stage });
  }
  function bomb(s) {
    const p = s.player, ev = [];
    if (s.phase !== 'playing' || !p || p.bombTimer > 0) return ev;
    p.bombTimer = BOMB_COOLDOWN;
    const bx = p.x, by = CROSS_Y;
    let kills = 0;
    for (let i = s.groundTargets.length - 1; i >= 0; i -= 1) {
      const t = s.groundTargets[i];
      if (Math.hypot(t.x - bx, t.y - by) <= BOMB_RADIUS) {
        s.groundTargets.splice(i, 1);
        s.score += t.points; s.killsGround += 1; kills += 1;
        ev.push({ type: 'killGround', id: t.id, kind: t.kind, points: t.points, x: t.x, y: t.y });
      }
    }
    ev.unshift({ type: 'bombExplode', x: bx, y: by, radius: BOMB_RADIUS, kills });
    return ev;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player, def = s.def;
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.fireTimer > 0) p.fireTimer = Math.max(0, p.fireTimer - step);
    if (p.bombTimer > 0) p.bombTimer = Math.max(0, p.bombTimer - step);
    if (s.input) { p.x = clamp(p.x + s.input * PLAYER_SPEED * step, 22, W - 22); p.facing = s.input; }
    p.y = PLAYER_Y;
    // scroll + ground spawns
    s.dist += def.scrollSpeed * step;
    s.nextGroundDist -= def.scrollSpeed * step;
    if (s.nextGroundDist <= 0 && s.dist < def.length - 140) {
      spawnGroundTarget(s);
      s.nextGroundDist += def.groundGap * (0.86 + s.rng() * 0.28);
    }
    for (const t of s.groundTargets) { t.age += step; t.y += def.scrollSpeed * step; }
    s.groundTargets = s.groundTargets.filter(t => t.y < H + 32);
    // air spawns
    s.airTimer -= step;
    if (s.airTimer <= 0) {
      if (s.airEnemies.length < MAX_AIR) spawnAirEnemy(s);
      s.airTimer = def.airInterval * (0.8 + s.rng() * 0.42);
    }
    for (const e of s.airEnemies) {
      e.age += step;
      if (e.kind === 'fighter') {
        e.y += e.vy * step;
        e.x = clamp(e.originX + Math.sin(e.age * 2.35 + e.phase) * e.amp, 18, W - 18);
      } else {
        e.x += e.vx * step;
        e.y = e.baseY + Math.sin(e.age * 2.8 + e.phase) * 16;
      }
    }
    s.airEnemies = s.airEnemies.filter(e => !(e.kind === 'fighter' && e.y > H + 34) && !(e.kind === 'bomber' && (e.x < -46 || e.x > W + 46)));
    // enemy fire
    s.enemyFireTimer -= step;
    if (s.enemyFireTimer <= 0) {
      const sources = [];
      for (const e of s.airEnemies) if (e.kind === 'bomber') sources.push(e);
      for (const t of s.groundTargets) if (t.kind === 'tank') sources.push(t);
      if (!sources.length) s.enemyFireTimer = 0.25;
      else {
        const src = sources[Math.floor(s.rng() * sources.length) % sources.length];
        spawnEnemyBullet(s, src, ev);
        s.enemyFireTimer = def.enemyFireInterval * (0.82 + s.rng() * 0.36);
      }
    }
    // player lasers
    for (const b of s.bullets) b.y += b.vy * step;
    s.bullets = s.bullets.filter(b => b.y > HEADER_H - 14);
    for (let i = s.bullets.length - 1; i >= 0; i -= 1) {
      const b = s.bullets[i]; let hitIdx = -1;
      for (let j = 0; j < s.airEnemies.length; j += 1) {
        const e = s.airEnemies[j];
        if (Math.hypot(b.x - e.x, b.y - e.y) <= b.r + e.r) { hitIdx = j; break; }
      }
      if (hitIdx >= 0) {
        s.bullets.splice(i, 1);
        const e = s.airEnemies[hitIdx]; e.hp -= 1;
        if (e.hp <= 0) {
          s.airEnemies.splice(hitIdx, 1);
          s.score += e.points; s.killsAir += 1;
          ev.push({ type: 'killAir', id: e.id, kind: e.kind, points: e.points, x: e.x, y: e.y });
        } else ev.push({ type: 'hitAir', id: e.id, kind: e.kind, x: e.x, y: e.y, hp: e.hp });
      }
    }
    // enemy bullets
    for (const b of s.enemyBullets) { b.x += b.vx * step; b.y += b.vy * step; }
    s.enemyBullets = s.enemyBullets.filter(b => b.y < H + 24 && b.y > HEADER_H - 30 && b.x > -28 && b.x < W + 28);
    if (p.invuln <= 0) {
      for (let i = s.enemyBullets.length - 1; i >= 0; i -= 1) {
        const b = s.enemyBullets[i];
        if (Math.hypot(b.x - p.x, b.y - p.y) <= b.r + PLAYER_RADIUS) {
          if (!loseLife(s, ev, 'shot', p.x, p.y)) return ev;
          break;
        }
      }
    }
    // enemy collision
    if (s.player.invuln <= 0) {
      const pp = s.player;
      for (let i = s.airEnemies.length - 1; i >= 0; i -= 1) {
        const e = s.airEnemies[i];
        if (Math.hypot(e.x - pp.x, e.y - pp.y) <= e.r + PLAYER_RADIUS) {
          s.airEnemies.splice(i, 1);
          if (!loseLife(s, ev, 'collision', pp.x, pp.y)) return ev;
          break;
        }
      }
    }
    if (s.phase === 'playing' && s.dist >= def.length) finishStage(s, ev);
    return ev;
  }
  function counts(s) {
    const p = s.player;
    return {
      phase: s.phase, stage: s.stage, maxStage: s.maxStage, def: { stage: s.def.stage, scrollSpeed: s.def.scrollSpeed, length: s.def.length, groundGap: s.def.groundGap, airInterval: s.def.airInterval, enemyFireInterval: s.def.enemyFireInterval, enemyBulletSpeed: s.def.enemyBulletSpeed, airSpeed: s.def.airSpeed, bomberChance: s.def.bomberChance, groundPattern: s.def.groundPattern.map(x => Object.assign({}, x)) },
      score: s.score, lives: s.lives, time: s.time, dist: s.dist, killsAir: s.killsAir, killsGround: s.killsGround, won: s.won, reason: s.reason, input: s.input,
      bonuses: s.bonuses.map(b => Object.assign({}, b)), player: Object.assign({}, p), airEnemies: s.airEnemies.map(e => Object.assign({}, e)), groundTargets: s.groundTargets.map(t => Object.assign({}, t)),
      bullets: s.bullets.map(b => Object.assign({}, b)), enemyBullets: s.enemyBullets.map(b => Object.assign({}, b)),
      nextGroundDist: s.nextGroundDist, groundSpawnIndex: s.groundSpawnIndex, airTimer: s.airTimer, enemyFireTimer: s.enemyFireTimer,
      nextBulletId: s.nextBulletId, nextEnemyBulletId: s.nextEnemyBulletId, nextEnemyId: s.nextEnemyId, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.XeviousCore = {
    W, H, HEADER_H, PLAYER_Y, PLAYER_RADIUS, PLAYER_SPEED, LASER_SPEED, FIRE_COOLDOWN, BOMB_COOLDOWN, CROSS_Y, BOMB_RADIUS,
    START_LIVES, MAX_STAGE, INVULN_TIME, MAX_AIR, AIR_POINTS, GROUND_POINTS, GROUND_RADIUS, STAGE_BONUS, WIN_BONUS, LIFE_BONUS, STAGES,
    create, start, setMove, fire, bomb, update, counts
  };
})();
