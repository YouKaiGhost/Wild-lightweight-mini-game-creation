(function () {
  const W = 720, H = 640, HEADER_H = 58, PLAYER_Y = 588, PLAYER_SPEED = 320, PLAYER_HALF = 20;
  const BULLET_SPEED = 620, FIRE_COOLDOWN = 0.22, MAX_BULLETS = 2, START_LIVES = 3, MAX_WAVE = 3, INVULN_TIME = 1.8;
  const COLS = 7, ROWS = 4, COL_GAP = 68, ROW_GAP = 46, FORMATION_LEFT = 150, FORMATION_TOP = 116;
  const DRONE_POINTS = 50, ESCORT_POINTS = 100, FLAGSHIP_BASE = 100, FLAGSHIP_STEP = 100;
  const STAGE_BONUS = [400, 800, 1200], WIN_BONUS = 1500, LIFE_BONUS = 300, MAX_LOG = 30;
  const STAGES = [
    { wave: 1, swayAmp: 22, swaySpeed: 0.85, diveInterval: 2.35, diveDuration: 2.9, fireInterval: 1.5, enemyBulletSpeed: 245, diveSpeed: 1.0 },
    { wave: 2, swayAmp: 28, swaySpeed: 1.0, diveInterval: 1.9, diveDuration: 2.5, fireInterval: 1.2, enemyBulletSpeed: 278, diveSpeed: 1.12 },
    { wave: 3, swayAmp: 34, swaySpeed: 1.15, diveInterval: 1.55, diveDuration: 2.1, fireInterval: 0.95, enemyBulletSpeed: 312, diveSpeed: 1.24 }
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
  function alienRadius(kind) { return kind === 'flagship' ? 21 : kind === 'escort' ? 16 : 13; }
  function formationOffset(s, t) { return Math.sin((t || s.time) * s.def.swaySpeed) * s.def.swayAmp; }
  function makeAliens(s) {
    const list = []; let id = 1;
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        let kind = 'drone';
        if (row === 0 && col === 3) kind = 'flagship';
        else if (row === 0 && (col === 2 || col === 4)) kind = 'escort';
        const baseX = FORMATION_LEFT + col * COL_GAP, baseY = FORMATION_TOP + row * ROW_GAP;
        list.push({ id: id++, kind, col, row, baseX, baseY, x: baseX, y: baseY, alive: true, state: 'formation', dive: null });
      }
    }
    return list;
  }
  function setupWave(s, wave) {
    s.wave = wave; s.def = STAGES[wave - 1]; s.aliens = makeAliens(s);
    const off = formationOffset(s, 0);
    for (const a of s.aliens) a.x = a.baseX + off;
    s.bullets = []; s.enemyBullets = []; s.nextBulletId = 1; s.nextEnemyBulletId = 1;
    s.diveTimer = s.def.diveInterval * 0.75; s.fireTimer = s.def.fireInterval;
    s.killsThisWave = 0;
  }
  function create(seed) {
    const actual = Number.isFinite(seed) ? seed >>> 0 : Date.now() >>> 0;
    const s = {
      seed: actual, rng: rng(actual), phase: 'ready', wave: 1, def: STAGES[0], maxWave: MAX_WAVE,
      score: 0, lives: START_LIVES, time: 0, kills: 0, killsThisWave: 0,
      player: { x: W / 2, y: PLAYER_Y, facing: 1, invuln: 0, fireTimer: 0 },
      aliens: [], bullets: [], enemyBullets: [], input: null, diveTimer: 0, fireTimer: 0,
      nextBulletId: 1, nextEnemyBulletId: 1, log: [], won: false, reason: null, bonuses: []
    };
    setupWave(s, 1);
    return s;
  }
  function start(s) {
    s.rng = rng(s.seed); s.phase = 'playing'; s.wave = 1; s.score = 0; s.lives = START_LIVES; s.time = 0;
    s.kills = 0; s.won = false; s.reason = null; s.bonuses = []; s.input = null; s.log = [];
    s.player = { x: W / 2, y: PLAYER_Y, facing: 1, invuln: 0, fireTimer: 0 };
    setupWave(s, 1);
    log(s, 'galaxian.intro', {}, 'system');
    log(s, 'galaxian.stageStart', { wave: 1 }, 'system');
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
    if (s.phase !== 'playing' || !p || p.fireTimer > 0 || s.bullets.length >= MAX_BULLETS) return [];
    p.fireTimer = FIRE_COOLDOWN;
    const b = { id: s.nextBulletId++, x: p.x, y: p.y - 20, vy: -BULLET_SPEED, r: 4 };
    s.bullets.push(b);
    return [{ type: 'shoot', x: b.x, y: b.y }];
  }
  function escortsLeft(s) { return s.aliens.filter(a => a.kind === 'escort' && a.alive).length; }
  function aliveCount(s) { return s.aliens.filter(a => a.alive).length; }
  function killAlien(s, a, ev) {
    let points;
    if (a.kind === 'flagship') points = FLAGSHIP_BASE + (2 - escortsLeft(s)) * FLAGSHIP_STEP;
    else if (a.kind === 'escort') points = ESCORT_POINTS;
    else points = DRONE_POINTS;
    const wasFlagship = a.kind === 'flagship';
    a.alive = false; a.state = 'dead'; a.dive = null;
    s.kills += 1; s.killsThisWave += 1; s.score += points;
    if (wasFlagship) log(s, 'galaxian.flagshipDown', { points }, 'good');
    ev.push({ type: 'kill', id: a.id, kind: a.kind, points, x: a.x, y: a.y, escortsLeft: a.kind === 'flagship' ? escortsLeft(s) : null });
  }
  function loseLife(s, ev, reason, x, y) {
    const p = s.player; s.lives -= 1;
    const hitKey = reason === 'bullet' ? 'galaxian.hitShot' : 'galaxian.hitAlien';
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, hitKey, { lives: 0 }, 'bad');
      log(s, 'galaxian.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y });
      ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    p.invuln = INVULN_TIME;
    log(s, hitKey, { lives: s.lives }, 'bad');
    ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    ev.push({ type: 'respawn', x: p.x, y: p.y, lives: s.lives });
    return true;
  }
  function finishWave(s, ev) {
    const bonus = STAGE_BONUS[s.wave - 1];
    s.score += bonus; s.bonuses.push({ wave: s.wave, bonus, type: 'clear' });
    ev.push({ type: 'stageClear', wave: s.wave, bonus, nextWave: s.wave < MAX_WAVE ? s.wave + 1 : null });
    log(s, 'galaxian.stageClear', { wave: s.wave, bonus }, 'good');
    if (s.wave >= MAX_WAVE) {
      s.phase = 'won'; s.won = true; s.reason = 'clear';
      const winBonus = WIN_BONUS + s.lives * LIFE_BONUS;
      s.score += winBonus; s.bonuses.push({ type: 'win', bonus: winBonus });
      log(s, 'galaxian.matchWon', { score: s.score }, 'good');
      ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
      return true;
    }
    setupWave(s, s.wave + 1);
    log(s, 'galaxian.stageStart', { wave: s.wave }, 'system');
    ev.push({ type: 'stageStart', wave: s.wave });
    return false;
  }
  function bezier(a, b, c, d, t) {
    const u = 1 - t, uu = u * u, tt = t * t;
    return { x: uu * u * a.x + 3 * uu * t * b.x + 3 * u * tt * c.x + tt * t * d.x, y: uu * u * a.y + 3 * uu * t * b.y + 3 * u * tt * c.y + tt * t * d.y };
  }
  function launchDive(s, ev) {
    const candidates = s.aliens.filter(a => a.alive && a.state === 'formation');
    if (!candidates.length) return;
    const a = candidates[Math.floor(s.rng() * candidates.length) % candidates.length];
    const p = s.player;
    const targetX = clamp(p.x + (s.rng() * 2 - 1) * 90, 28, W - 28);
    const side = targetX >= a.x ? 1 : -1;
    const duration = s.def.diveDuration * (a.kind === 'flagship' ? 1.15 : a.kind === 'escort' ? 1.0 : 0.9) / s.def.diveSpeed;
    a.state = 'diving';
    a.dive = {
      t: 0, duration, side,
      p0: { x: a.x, y: a.y },
      p1: { x: clamp(a.x + side * 120, -40, W + 40), y: a.y + 78 },
      p2: { x: clamp(targetX - side * 96, -30, W + 30), y: H - 250 },
      p3: { x: targetX, y: H + 56 }
    };
    ev.push({ type: 'dive', id: a.id, kind: a.kind, x: a.x, y: a.y, targetX });
  }
  function launchEnemyShot(s, ev) {
    const candidates = s.aliens.filter(a => a.alive && a.state === 'formation');
    if (!candidates.length) { s.fireTimer = 0.3; return; }
    const a = candidates[Math.floor(s.rng() * candidates.length) % candidates.length];
    const p = s.player;
    let vx = clamp((p.x - a.x) * 0.22, -95, 95);
    const vy = s.def.enemyBulletSpeed;
    const b = { id: s.nextEnemyBulletId++, x: a.x, y: a.y + 14, vx, vy, r: 6 };
    s.enemyBullets.push(b);
    ev.push({ type: 'enemyShoot', id: b.id, x: b.x, y: b.y, from: a.kind });
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player;
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.fireTimer > 0) p.fireTimer = Math.max(0, p.fireTimer - step);
    const dir = s.input || 0;
    if (dir) { p.x = clamp(p.x + dir * PLAYER_SPEED * step, 26, W - 26); p.facing = dir; }
    const off = formationOffset(s);
    for (const a of s.aliens) {
      if (!a.alive) continue;
      if (a.state === 'formation') { a.x = a.baseX + off; a.y = a.baseY; }
      else if (a.state === 'diving') {
        const d = a.dive; d.t += step / d.duration;
        if (d.t >= 1) {
          a.state = 'formation'; a.dive = null; a.x = a.baseX + off; a.y = a.baseY;
          ev.push({ type: 'diveReturn', id: a.id, kind: a.kind });
        } else {
          const pt = bezier(d.p0, d.p1, d.p2, d.p3, d.t);
          a.x = pt.x; a.y = pt.y;
        }
      }
    }
    s.diveTimer -= step;
    if (s.diveTimer <= 0) {
      launchDive(s, ev);
      s.diveTimer = s.def.diveInterval * (0.85 + s.rng() * 0.3);
    }
    s.fireTimer -= step;
    if (s.fireTimer <= 0) {
      launchEnemyShot(s, ev);
      s.fireTimer = s.def.fireInterval * (0.8 + s.rng() * 0.4);
    }
    for (const b of s.bullets) b.y += b.vy * step;
    s.bullets = s.bullets.filter(b => b.y > HEADER_H - 16);
    for (let i = s.bullets.length - 1; i >= 0; i -= 1) {
      const b = s.bullets[i]; let hit = null;
      for (const a of s.aliens) {
        if (!a.alive) continue;
        if (Math.hypot(b.x - a.x, b.y - a.y) <= b.r + alienRadius(a.kind)) { hit = a; break; }
      }
      if (hit) {
        s.bullets.splice(i, 1);
        killAlien(s, hit, ev);
        if (aliveCount(s) === 0) { finishWave(s, ev); return ev; }
      }
    }
    for (const b of s.enemyBullets) { b.x += b.vx * step; b.y += b.vy * step; }
    s.enemyBullets = s.enemyBullets.filter(b => b.y < H + 24 && b.x > -24 && b.x < W + 24);
    if (p.invuln <= 0) {
      for (let i = s.enemyBullets.length - 1; i >= 0; i -= 1) {
        const b = s.enemyBullets[i];
        if (Math.hypot(b.x - p.x, b.y - (p.y - 4)) <= b.r + 11) {
          s.enemyBullets.splice(i, 1);
          if (!loseLife(s, ev, 'bullet', p.x, p.y)) return ev;
          break;
        }
      }
    }
    if (p.invuln <= 0) {
      for (const a of s.aliens) {
        if (!a.alive || a.state !== 'diving') continue;
        if (Math.hypot(a.x - p.x, a.y - p.y) <= alienRadius(a.kind) + 15) {
          if (!loseLife(s, ev, 'alien', p.x, p.y)) return ev;
          break;
        }
      }
    }
    return ev;
  }
  function counts(s) {
    const p = s.player;
    return {
      phase: s.phase, wave: s.wave, maxWave: s.maxWave, def: Object.assign({}, s.def), score: s.score, lives: s.lives, time: s.time,
      kills: s.kills, killsThisWave: s.killsThisWave, won: s.won, reason: s.reason, input: s.input, bonuses: s.bonuses.map(b => Object.assign({}, b)),
      player: Object.assign({}, p),
      aliens: s.aliens.map(a => ({ id: a.id, kind: a.kind, col: a.col, row: a.row, baseX: a.baseX, baseY: a.baseY, x: a.x, y: a.y, alive: a.alive, state: a.state, dive: a.dive ? { t: a.dive.t, duration: a.dive.duration, side: a.dive.side, p0: Object.assign({}, a.dive.p0), p1: Object.assign({}, a.dive.p1), p2: Object.assign({}, a.dive.p2), p3: Object.assign({}, a.dive.p3) } : null })),
      bullets: s.bullets.map(b => Object.assign({}, b)),
      enemyBullets: s.enemyBullets.map(b => Object.assign({}, b)),
      diveTimer: s.diveTimer, fireTimer: s.fireTimer, nextBulletId: s.nextBulletId, nextEnemyBulletId: s.nextEnemyBulletId,
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.GalaxianCore = {
    W, H, HEADER_H, PLAYER_Y, PLAYER_SPEED, BULLET_SPEED, FIRE_COOLDOWN, MAX_BULLETS, START_LIVES, MAX_WAVE, INVULN_TIME,
    COLS, ROWS, COL_GAP, ROW_GAP, FORMATION_LEFT, FORMATION_TOP, DRONE_POINTS, ESCORT_POINTS, FLAGSHIP_BASE, FLAGSHIP_STEP,
    STAGE_BONUS, WIN_BONUS, LIFE_BONUS, STAGES, create, start, setMove, fire, update, counts, alienRadius, escortsLeft, aliveCount, formationOffset
  };
})();
