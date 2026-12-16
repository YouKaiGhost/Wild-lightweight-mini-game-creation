(function () {
  const W = 720, H = 640, HEADER_H = 58, PLAYER_Y = 606, GROUND_TOP = 606, PLAYER_SPEED = 310, PLAYER_RADIUS = 15;
  const START_LIVES = 3, MAX_ROUND = 3, INVULN_TIME = 1.7, MAX_LOG = 30;
  const DK_Y = 132, DK_RADIUS = 38, DK_HP = [140, 180, 220];
  const MAX_SPRAY_REACH = 480, SPRAY_GROW = 1100, SPRAY_FADE = 1500, SPRAY_BASE = 16, SPRAY_RATE = 0.06, SPRAY_DPS_BUG = 90, SPRAY_DPS_DK = 32;
  const COCONUT_GRAVITY = 560, COCONUT_RADIUS = 11, COCONUT_SPREAD = 60;
  const BUG_POINTS = { crawler: 100, bee: 150 };
  const ROUND_BONUS = [500, 800, 1100], WIN_BONUS = 1500, LIFE_BONUS = 300;
  const ROUNDS = [
    { round: 1, bugSpeed: 82, spawnInterval: 1.0, beeChance: 0.28, throwInterval: 2.1, dkSwayAmp: 130, dkSwaySpeed: 0.75, coconutTime: 1.3, maxBugs: 7 },
    { round: 2, bugSpeed: 96, spawnInterval: 0.82, beeChance: 0.42, throwInterval: 1.75, dkSwayAmp: 155, dkSwaySpeed: 0.9, coconutTime: 1.2, maxBugs: 8 },
    { round: 3, bugSpeed: 110, spawnInterval: 0.68, beeChance: 0.55, throwInterval: 1.45, dkSwayAmp: 180, dkSwaySpeed: 1.05, coconutTime: 1.1, maxBugs: 9 }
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
  function spawnOriginY() { return PLAYER_Y - 48; }
  function playerCenter() { return { x: 0, y: PLAYER_Y - 26 }; }
  function setupRound(s, round) {
    s.round = round; s.def = ROUNDS[round - 1]; s.roundTime = 0;
    const maxHp = DK_HP[round - 1];
    s.dk = { x: W / 2, y: DK_Y, hp: maxHp, maxHp, radius: DK_RADIUS };
    s.bugs = []; s.coconuts = []; s.nextBugId = 1; s.nextCoconutId = 1;
    s.spawnTimer = s.def.spawnInterval * 0.55; s.throwTimer = s.def.throwInterval * 0.8;
    s.firing = false; s.spray = { reach: 0 };
  }
  function create(seed) {
    const actual = Number.isFinite(seed) ? seed >>> 0 : Date.now() >>> 0;
    const s = {
      seed: actual, rng: rng(actual), phase: 'ready', round: 1, def: ROUNDS[0], maxRound: MAX_ROUND,
      score: 0, lives: START_LIVES, time: 0, kills: 0, won: false, reason: null, bonuses: [],
      player: { x: W / 2, y: PLAYER_Y, facing: 1, invuln: 0 }, dk: null, bugs: [], coconuts: [],
      input: null, firing: false, spray: { reach: 0 }, spawnTimer: 0, throwTimer: 0,
      nextBugId: 1, nextCoconutId: 1, roundTime: 0, log: []
    };
    setupRound(s, 1);
    s.firing = false; s.spray.reach = 0;
    return s;
  }
  function start(s) {
    s.rng = rng(s.seed); s.phase = 'playing'; s.round = 1; s.score = 0; s.lives = START_LIVES; s.time = 0; s.kills = 0;
    s.won = false; s.reason = null; s.bonuses = []; s.input = null; s.log = [];
    s.player = { x: W / 2, y: PLAYER_Y, facing: 1, invuln: 0 };
    setupRound(s, 1);
    log(s, 'dk3.intro', {}, 'system');
    log(s, 'dk3.roundStart', { round: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    const p = s.player; if (!p) return false;
    if (dir === 'left') { s.input = -1; p.facing = -1; return true; }
    if (dir === 'right') { s.input = 1; p.facing = 1; return true; }
    if (dir === null || dir === undefined) { s.input = null; return true; }
    return false;
  }
  function setFire(s, on) {
    if (!s.player) return false;
    if (s.phase !== 'playing') { s.firing = false; return false; }
    s.firing = !!on;
    return true;
  }
  function bugInSpray(s, bug) {
    if (!s.firing || s.spray.reach <= 0) return false;
    const p = s.player, originY = spawnOriginY(), top = originY - s.spray.reach;
    if (bug.y < top || bug.y > originY) return false;
    const half = SPRAY_BASE + (originY - bug.y) * SPRAY_RATE + bug.r;
    return Math.abs(bug.x - p.x) <= half;
  }
  function dkInSpray(s) {
    if (!s.firing || s.spray.reach <= 0) return false;
    const p = s.player, originY = spawnOriginY(), d = s.dk, dist = originY - d.y;
    if (dist <= 0 || dist > s.spray.reach) return false;
    const half = SPRAY_BASE + dist * SPRAY_RATE + d.radius;
    return Math.abs(d.x - p.x) <= half;
  }
  function spawnBug(s) {
    const def = s.def, kind = s.rng() < def.beeChance ? 'bee' : 'crawler';
    const x = 70 + s.rng() * (W - 140), y = HEADER_H + 16 + s.rng() * 26;
    const speed = def.bugSpeed * (0.86 + s.rng() * 0.28);
    const bug = {
      id: s.nextBugId++, kind, x, y, originX: x, r: kind === 'bee' ? 13 : 14, hp: 1, maxHp: 1,
      vy: kind === 'bee' ? speed * 0.92 : speed, vx: kind === 'bee' ? (s.rng() * 2 - 1) * 55 : 0,
      amp: kind === 'crawler' ? 20 + s.rng() * 24 : 0, phase: s.rng() * Math.PI * 2, age: 0, points: BUG_POINTS[kind]
    };
    s.bugs.push(bug);
    return bug;
  }
  function throwCoconut(s, ev) {
    const d = s.dk, p = s.player, def = s.def;
    const targetX = clamp(p.x + (s.rng() * 2 - 1) * COCONUT_SPREAD, 30, W - 30);
    const startX = d.x, startY = d.y + d.radius * 0.4, T = def.coconutTime;
    const targetY = p.y - 24;
    const vx = (targetX - startX) / T;
    const vy = (targetY - startY - 0.5 * COCONUT_GRAVITY * T * T) / T;
    const c = { id: s.nextCoconutId++, x: startX, y: startY, vx, vy, r: COCONUT_RADIUS };
    s.coconuts.push(c);
    ev.push({ type: 'dkThrow', id: c.id, x: startX, y: startY, targetX });
  }
  function loseLife(s, ev, reason, x, y) {
    const p = s.player; s.lives -= 1;
    const hitKey = reason === 'coconut' ? 'dk3.hitCoconut' : 'dk3.hitBug';
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason; s.firing = false; s.spray.reach = 0;
      log(s, hitKey, { lives: 0 }, 'bad');
      log(s, 'dk3.matchLost', { score: s.score }, 'bad');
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
  function finishRound(s, ev) {
    const bonus = ROUND_BONUS[s.round - 1];
    s.score += bonus; s.bonuses.push({ round: s.round, bonus, type: 'clear' });
    log(s, 'dk3.roundClear', { round: s.round, bonus }, 'good');
    s.firing = false; s.spray.reach = 0;
    ev.push({ type: 'roundClear', round: s.round, bonus, nextRound: s.round < MAX_ROUND ? s.round + 1 : null });
    if (s.round >= MAX_ROUND) {
      s.phase = 'won'; s.won = true; s.reason = 'clear'; s.bugs = []; s.coconuts = [];
      const winBonus = WIN_BONUS + s.lives * LIFE_BONUS;
      s.score += winBonus; s.bonuses.push({ type: 'win', bonus: winBonus });
      log(s, 'dk3.matchWon', { score: s.score }, 'good');
      ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
      return;
    }
    setupRound(s, s.round + 1);
    s.player.invuln = Math.max(s.player.invuln, 1.0);
    log(s, 'dk3.roundStart', { round: s.round }, 'system');
    ev.push({ type: 'roundStart', round: s.round });
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player, def = s.def;
    s.time += step; s.roundTime += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (s.input) { p.x = clamp(p.x + s.input * PLAYER_SPEED * step, 25, W - 25); p.facing = s.input; }
    if (s.firing) s.spray.reach = Math.min(MAX_SPRAY_REACH, Math.max(s.spray.reach, 70) + SPRAY_GROW * step);
    else s.spray.reach = Math.max(0, s.spray.reach - SPRAY_FADE * step);
    const d = s.dk;
    d.x = W / 2 + Math.sin(s.roundTime * def.dkSwaySpeed) * def.dkSwayAmp;
    d.y = DK_Y + Math.sin(s.roundTime * 1.9) * 5 - (1 - d.hp / d.maxHp) * 22;
    s.spawnTimer -= step;
    if (s.spawnTimer <= 0) {
      if (s.bugs.length < def.maxBugs) spawnBug(s);
      s.spawnTimer = def.spawnInterval * (0.82 + s.rng() * 0.36);
    }
    s.throwTimer -= step;
    if (s.throwTimer <= 0) {
      throwCoconut(s, ev);
      s.throwTimer = def.throwInterval * (0.86 + s.rng() * 0.28);
    }
    const originY = spawnOriginY();
    for (const b of s.bugs) {
      b.age += step;
      b.y += b.vy * step;
      if (b.kind === 'crawler') b.x = clamp(b.originX + Math.sin(b.age * 2.5 + b.phase) * b.amp, 18, W - 18);
      else b.x = clamp(b.x + (Math.sin(b.age * 3.3 + b.phase) * 66 + (p.x - b.x) * 0.08) * step, 18, W - 18);
    }
    for (let i = s.bugs.length - 1; i >= 0; i -= 1) {
      const b = s.bugs[i];
      if (bugInSpray(s, b)) {
        b.hp -= SPRAY_DPS_BUG * step;
        if (b.hp <= 0) {
          s.bugs.splice(i, 1);
          s.score += b.points; s.kills += 1;
          ev.push({ type: 'killBug', id: b.id, kind: b.kind, points: b.points, x: b.x, y: b.y, kills: s.kills });
        }
      }
    }
    for (const c of s.coconuts) {
      c.x += c.vx * step; c.y += c.vy * step; c.vy += COCONUT_GRAVITY * step;
    }
    s.coconuts = s.coconuts.filter(c => c.y < H + 30 && c.x > -40 && c.x < W + 40);
    if (dkInSpray(s)) {
      d.hp = Math.max(0, d.hp - SPRAY_DPS_DK * step);
      if (d.hp <= 0) { finishRound(s, ev); return ev; }
    }
    if (p.invuln <= 0) {
      for (let i = s.bugs.length - 1; i >= 0; i -= 1) {
        const b = s.bugs[i];
        if (Math.hypot(b.x - p.x, b.y - (p.y - 26)) <= b.r + PLAYER_RADIUS) {
          s.bugs.splice(i, 1);
          const reason = b.kind === 'bee' ? 'bee' : 'bug';
          if (!loseLife(s, ev, reason, p.x, p.y - 26)) return ev;
          break;
        }
      }
    }
    if (p.invuln <= 0) {
      for (let i = s.coconuts.length - 1; i >= 0; i -= 1) {
        const c = s.coconuts[i];
        if (Math.hypot(c.x - p.x, c.y - (p.y - 26)) <= c.r + PLAYER_RADIUS) {
          s.coconuts.splice(i, 1);
          if (!loseLife(s, ev, 'coconut', p.x, p.y - 26)) return ev;
          break;
        }
      }
    }
    s.bugs = s.bugs.filter(b => b.y < H + 40);
    return ev;
  }
  function counts(s) {
    const p = s.player, d = s.dk;
    return {
      phase: s.phase, round: s.round, maxRound: s.maxRound, def: Object.assign({}, s.def), score: s.score, lives: s.lives, time: s.time, kills: s.kills,
      won: s.won, reason: s.reason, input: s.input, firing: s.firing, spray: Object.assign({}, s.spray), roundTime: s.roundTime,
      spawnTimer: s.spawnTimer, throwTimer: s.throwTimer, nextBugId: s.nextBugId, nextCoconutId: s.nextCoconutId,
      bonuses: s.bonuses.map(b => Object.assign({}, b)), player: Object.assign({}, p), dk: Object.assign({}, d),
      bugs: s.bugs.map(b => Object.assign({}, b)), coconuts: s.coconuts.map(c => Object.assign({}, c)),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.DonkeyKong3Core = {
    W, H, HEADER_H, PLAYER_Y, GROUND_TOP, PLAYER_SPEED, PLAYER_RADIUS, START_LIVES, MAX_ROUND, INVULN_TIME,
    MAX_SPRAY_REACH, SPRAY_GROW, SPRAY_FADE, SPRAY_BASE, SPRAY_RATE, SPRAY_DPS_BUG, SPRAY_DPS_DK,
    DK_Y, DK_RADIUS, DK_HP, COCONUT_GRAVITY, COCONUT_RADIUS, COCONUT_SPREAD, BUG_POINTS, ROUND_BONUS, WIN_BONUS, LIFE_BONUS, ROUNDS,
    create, start, setMove, setFire, update, counts, bugInSpray, dkInSpray, spawnOriginY
  };
})();
