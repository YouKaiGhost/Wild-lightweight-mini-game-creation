(function () {
  const W = 720, H = 640, HEADER_H = 58, SEA_TOP = 112, WAVE_Y = 118, SURF_Y = 138, SEABED_Y = 590, DIVE_MAX_Y = 566;
  const SUB_MIN_X = 40, SUB_MAX_X = 680, SPAWN_X = 360, SPAWN_Y = 350, SUB_RADIUS = 15, SURF_RADIUS = 15;
  const SUB_SPEED_X = 175, SUB_SPEED_Y = 155, SURF_SPEED_X = 120;
  const START_LIVES = 3, O2_MAX = 100, O2_DRAIN = 3.0, O2_REFILL = 42, O2_WARN = 20, O2_BONUS = 2;
  const TORPEDO_MAX = 4, TORPEDO_COOLDOWN = 0.26, TORPEDO_SPEED = 360, TORPEDO_RADIUS = 4, TORPEDO_RELOAD = 0.34;
  const CARGO_MAX = 6, DIVER_VALUE_START = 50, DIVER_VALUE_STEP = 50, DIVER_VALUE_MAX = 1000, ENEMY_VALUE_START = 20, ENEMY_VALUE_STEP = 10, ENEMY_VALUE_MAX = 90, MINE_POINTS = 10;
  const INVULN_TIME = 2.0, DIVE_GRACE = 0.4, DIVER_MAX = 4, DIVER_RADIUS = 13;
  const SHARK_RADIUS = 14, ENEMY_SUB_RADIUS = 20, MINE_RADIUS = 11;
  const DIVER_DEPTHS = [224, 288, 356, 424, 492, 548], SHARK_DEPTHS = [200, 264, 332, 400, 468, 532, 556], SUB_DEPTHS = [236, 308, 384, 456, 516], MINE_DEPTHS = [216, 292, 364, 436, 508, 550];
  const MAX_LOG = 26, TAU = Math.PI * 2;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(s) { s.rng = (s.rng * 1664525 + 1013904223) >>> 0; return s.rng / 4294967296; }
  function pick(s, arr) { return arr[Math.floor(rnd(s) * arr.length) % arr.length]; }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function segDist2(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy; let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = clamp(t, 0, 1); const qx = ax + dx * t, qy = ay + dy * t; return (px - qx) * (px - qx) + (py - qy) * (py - qy); }
  function sharkCap(s) { return 2 + Math.min(1, Math.floor(s.fullDeliveries / 2)); }
  function subCap(s) { return 1 + Math.min(1, Math.floor(s.fullDeliveries / 3)); }
  function mineCap(s) { return 2 + Math.min(2, Math.floor(s.fullDeliveries / 2)); }

  function spawnShark(s, initial) {
    const dir = rnd(s) < 0.5 ? -1 : 1, x = initial ? 170 + rnd(s) * 390 : (dir > 0 ? -48 : W + 48), y = pick(s, SHARK_DEPTHS);
    const e = { id: ++s.hazardSeq, type: 'shark', x, y, baseY: y, dir, speed: Math.min(150, 66 + s.fullDeliveries * 7 + rnd(s) * 10), radius: SHARK_RADIUS, age: 0, phase: rnd(s) * TAU };
    s.hazards.push(e); return e;
  }
  function spawnEnemySub(s, initial) {
    const dir = rnd(s) < 0.5 ? -1 : 1, x = initial ? 160 + rnd(s) * 400 : (dir > 0 ? -54 : W + 54), baseY = pick(s, SUB_DEPTHS);
    const e = { id: ++s.hazardSeq, type: 'sub', x, y: baseY, baseY, dir, speed: Math.min(95, 44 + s.fullDeliveries * 5 + rnd(s) * 8), radius: ENEMY_SUB_RADIUS, age: 0, phase: rnd(s) * TAU };
    s.hazards.push(e); return e;
  }
  function spawnMine(s) {
    const baseY = pick(s, MINE_DEPTHS), x = 110 + rnd(s) * (W - 220);
    const e = { id: ++s.hazardSeq, type: 'mine', x, y: baseY, baseY, dir: 0, speed: 0, radius: MINE_RADIUS, age: 0, phase: rnd(s) * TAU };
    s.hazards.push(e); return e;
  }
  function spawnDiver(s) {
    const dir = rnd(s) < 0.5 ? -1 : 1, x = 90 + rnd(s) * (W - 180), y = pick(s, DIVER_DEPTHS);
    const d = { id: ++s.diverSeq, x, y, dir, speed: Math.min(48, 24 + s.fullDeliveries * 3 + rnd(s) * 6), age: 0 };
    s.divers.push(d); return d;
  }
  function resetState(s) {
    s.rng = s.initialSeed; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null;
    s.oxygen = O2_MAX; s.cargo = 0; s.saved = 0; s.fullDeliveries = 0; s.diverValue = DIVER_VALUE_START; s.enemyValue = ENEMY_VALUE_START;
    s.surfaced = false; s.x = SPAWN_X; s.y = SPAWN_Y; s.facing = 1; s.invuln = 0; s.ammo = TORPEDO_MAX; s.fireCooldown = 0; s.reloadTimer = 0; s.refilledEvent = false;
    s.lowWarned = false; s.input = { left: false, right: false, up: false, down: false }; s.hazards = []; s.divers = []; s.torpedoes = []; s.pendingEvents = [];
    s.hazardSeq = 0; s.diverSeq = 0; s.torpedoSeq = 0;
    s.diverTimer = 1.4; s.sharkTimer = 2.2; s.subTimer = 3.6; s.mineTimer = 2.8;
    for (let i = 0; i < 3; i += 1) spawnDiver(s);
    spawnShark(s, true); spawnShark(s, true); spawnEnemySub(s, true); spawnMine(s); spawnMine(s);
  }
  function create(seed) {
    const base = Number.isFinite(seed) ? (seed >>> 0) : 1983;
    const s = { initialSeed: base || 1983, rng: base || 1983, phase: 'ready', log: [] };
    resetState(s);
    s.phase = 'ready'; s.log = [];
    return s;
  }
  function start(s) {
    resetState(s);
    s.phase = 'playing'; s.log = [];
    addLog(s, 'seaquest.intro', {}, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, input) {
    if (s.phase !== 'playing') return false;
    const v = { left: false, right: false, up: false, down: false };
    if (typeof input === 'string') { if (Object.prototype.hasOwnProperty.call(v, input)) v[input] = true; }
    else if (input && typeof input === 'object') { v.left = !!input.left; v.right = !!input.right; v.up = !!input.up; v.down = !!input.down; }
    s.input = v; return true;
  }
  function fire(s) {
    if (s.phase !== 'playing' || s.surfaced || s.fireCooldown > 0 || s.ammo <= 0) return false;
    s.ammo -= 1; s.fireCooldown = TORPEDO_COOLDOWN; s.torpedoSeq += 1;
    const x = clamp(s.x + s.facing * 31, 12, W - 12), t = { id: s.torpedoSeq, x, prevX: x, y: s.y, dx: s.facing, speed: TORPEDO_SPEED };
    s.torpedoes.push(t);
    s.pendingEvents = (s.pendingEvents || []).concat([{ type: 'shoot', id: t.id, x, y: t.y, dir: s.facing, ammo: s.ammo }]);
    return true;
  }
  function subHit(s, ev, reason) {
    const hx = s.x, hy = s.y;
    s.lives -= 1; s.torpedoes = []; s.cargo = 0; s.oxygen = O2_MAX; s.ammo = TORPEDO_MAX; s.fireCooldown = 0; s.reloadTimer = 0;
    s.lowWarned = false; s.surfaced = false; s.refilledEvent = false;
    if (s.lives <= 0) {
      s.lives = 0; s.phase = 'lost'; s.won = false; s.reason = reason;
      addLog(s, 'seaquest.hit', { lives: 0 }, 'bad'); addLog(s, 'seaquest.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x: hx, y: hy }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    addLog(s, 'seaquest.hit', { lives: s.lives }, 'bad');
    ev.push({ type: 'hit', reason, lives: s.lives, x: hx, y: hy });
    s.x = SPAWN_X; s.y = SPAWN_Y; s.invuln = INVULN_TIME; s.facing = 1;
    ev.push({ type: 'respawn', x: s.x, y: s.y, lives: s.lives, invuln: INVULN_TIME });
    return true;
  }
  function resolveSurface(s, ev) {
    if (s.cargo >= CARGO_MAX) {
      const value = s.diverValue, bonus = Math.round(s.oxygen) * O2_BONUS, points = CARGO_MAX * value + bonus;
      s.score += points; s.cargo = 0; s.saved += CARGO_MAX; s.fullDeliveries += 1;
      s.diverValue = Math.min(DIVER_VALUE_MAX, DIVER_VALUE_START + s.fullDeliveries * DIVER_VALUE_STEP);
      s.enemyValue = Math.min(ENEMY_VALUE_MAX, ENEMY_VALUE_START + s.fullDeliveries * ENEMY_VALUE_STEP);
      addLog(s, 'seaquest.deliver', { points, bonus }, 'good');
      ev.push({ type: 'deliver', divers: CARGO_MAX, value, points, bonus, fullDeliveries: s.fullDeliveries, nextDiverValue: s.diverValue, enemyValue: s.enemyValue, saved: s.saved, x: s.x, y: s.y });
    } else if (s.cargo > 0) {
      s.cargo -= 1;
      addLog(s, 'seaquest.partialSurface', { lost: 1, cargo: s.cargo }, 'bad');
      ev.push({ type: 'partialSurface', lost: 1, cargo: s.cargo, x: s.x, y: s.y });
    } else {
      ev.push({ type: 'emptySurface', x: s.x, y: s.y });
      subHit(s, ev, 'emptySurface');
    }
  }
  function updateSpawns(s, step) {
    s.diverTimer -= step;
    if (s.diverTimer <= 0) { if (s.divers.length < DIVER_MAX) { spawnDiver(s); s.diverTimer = Math.max(2.1, 3.6 - s.fullDeliveries * 0.18); } else s.diverTimer = 0.4; }
    s.sharkTimer -= step;
    if (s.sharkTimer <= 0) { const n = s.hazards.filter(h => h.type === 'shark').length; if (n < sharkCap(s)) { spawnShark(s, false); s.sharkTimer = Math.max(1.15, 2.5 - s.fullDeliveries * 0.12); } else s.sharkTimer = 0.3; }
    s.subTimer -= step;
    if (s.subTimer <= 0) { const n = s.hazards.filter(h => h.type === 'sub').length; if (n < subCap(s)) { spawnEnemySub(s, false); s.subTimer = Math.max(2.0, 4.0 - s.fullDeliveries * 0.14); } else s.subTimer = 0.4; }
    s.mineTimer -= step;
    if (s.mineTimer <= 0) { const n = s.hazards.filter(h => h.type === 'mine').length; if (n < mineCap(s)) { spawnMine(s); s.mineTimer = Math.max(1.9, 3.6 - s.fullDeliveries * 0.1); } else s.mineTimer = 0.4; }
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.05), ev = [];
    if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    s.time += step;
    if (s.fireCooldown > 0) s.fireCooldown = Math.max(0, s.fireCooldown - step);
    if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - step);
    const inp = s.input || { left: false, right: false, up: false, down: false };
    const moveX = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), moveY = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
    if (moveX > 0) s.facing = 1; else if (moveX < 0) s.facing = -1;
    let skipPickups = false;
    if (s.surfaced) {
      s.x = clamp(s.x + moveX * SURF_SPEED_X * step, SUB_MIN_X, SUB_MAX_X);
      s.y = SURF_Y;
      s.oxygen = Math.min(O2_MAX, s.oxygen + O2_REFILL * step);
      if (s.oxygen > O2_WARN) s.lowWarned = false;
      if (s.oxygen >= O2_MAX - 1e-9 && !s.refilledEvent) { s.refilledEvent = true; ev.push({ type: 'refilled', x: s.x, y: s.y }); }
      if (s.ammo < TORPEDO_MAX) {
        s.reloadTimer -= step;
        while (s.reloadTimer <= 0 && s.ammo < TORPEDO_MAX) { s.ammo += 1; s.reloadTimer += TORPEDO_RELOAD; if (s.ammo >= TORPEDO_MAX) { s.reloadTimer = 0; break; } }
      } else s.reloadTimer = 0;
      if (inp.down && s.oxygen >= O2_MAX - 1e-9) {
        s.surfaced = false; s.invuln = Math.max(s.invuln, DIVE_GRACE); s.refilledEvent = false; s.y = SURF_Y + SUB_SPEED_Y * step; s.oxygen = Math.max(0, s.oxygen - O2_DRAIN * step);
        ev.push({ type: 'dive', x: s.x, y: s.y });
      }
    } else {
      s.x = clamp(s.x + moveX * SUB_SPEED_X * step, SUB_MIN_X, SUB_MAX_X);
      const ny = s.y + moveY * SUB_SPEED_Y * step;
      let justRespawned = false;
      if (moveY < 0 && ny <= SURF_Y) {
        s.y = SURF_Y; s.surfaced = true; s.reloadTimer = 0; s.refilledEvent = false;
        ev.push({ type: 'surface', x: s.x, y: s.y });
        resolveSurface(s, ev);
        if (s.phase !== 'playing') return ev;
        if (!s.surfaced) { justRespawned = true; skipPickups = true; }
      } else {
        s.y = clamp(ny, SURF_Y, DIVE_MAX_Y);
      }
      if (!s.surfaced && !justRespawned) {
        s.oxygen = Math.max(0, s.oxygen - O2_DRAIN * step);
        if (!s.lowWarned && s.oxygen <= O2_WARN && s.oxygen > 0) { s.lowWarned = true; addLog(s, 'seaquest.lowOxygen', {}, 'bad'); ev.push({ type: 'lowOxygen', oxygen: s.oxygen }); }
        if (s.oxygen <= 0) {
          subHit(s, ev, 'oxygen');
          if (s.phase !== 'playing') return ev;
          skipPickups = true;
        }
      }
    }
    updateSpawns(s, step);
    // divers swim and bounce
    for (const d of s.divers) {
      d.age += step; d.x += d.dir * d.speed * step;
      if (d.x < 52) { d.x = 52; d.dir = 1; } else if (d.x > W - 52) { d.x = W - 52; d.dir = -1; }
    }
    // hazards move and expire off-screen
    for (let i = s.hazards.length - 1; i >= 0; i -= 1) {
      const h = s.hazards[i]; h.age += step;
      if (h.type === 'shark') {
        h.x += h.dir * h.speed * step;
        if (h.x < -70 || h.x > W + 70) s.hazards.splice(i, 1);
      } else if (h.type === 'sub') {
        h.x += h.dir * h.speed * step; h.y = clamp(h.baseY + Math.sin(h.age * 1.35 + h.phase) * 14, 190, 558);
        if (h.x < -80 || h.x > W + 80) s.hazards.splice(i, 1);
      } else if (h.type === 'mine') {
        h.y = clamp(h.baseY + Math.sin(h.age * 1.9 + h.phase) * 11, 190, 562);
      }
    }
    // torpedoes move and hit hazards
    for (let i = s.torpedoes.length - 1; i >= 0; i -= 1) {
      const t = s.torpedoes[i]; t.prevX = t.x; t.x += t.dx * t.speed * step;
      let hitIdx = -1;
      for (let j = 0; j < s.hazards.length; j += 1) {
        const h = s.hazards[j], rr = h.radius + TORPEDO_RADIUS;
        if (segDist2(h.x, h.y, t.prevX, t.y, t.x, t.y) <= rr * rr) { hitIdx = j; break; }
      }
      if (hitIdx >= 0) {
        const h = s.hazards[hitIdx], points = h.type === 'mine' ? MINE_POINTS : s.enemyValue;
        s.hazards.splice(hitIdx, 1); s.score += points; s.torpedoes.splice(i, 1);
        ev.push({ type: 'hazardKilled', id: h.id, hazardType: h.type, points, x: h.x, y: h.y, enemyValue: s.enemyValue, source: 'torpedo' });
      } else if (t.x < -24 || t.x > W + 24) {
        s.torpedoes.splice(i, 1); ev.push({ type: 'torpedoEnd', x: clamp(t.x, 0, W), y: t.y, dir: t.dx });
      }
    }
    // hazard collision with the submarine
    if (!s.surfaced && s.invuln <= 0) {
      for (const h of s.hazards) {
        const rad = h.radius + SUB_RADIUS, dx = h.x - s.x, dy = h.y - s.y;
        if (dx * dx + dy * dy <= rad * rad) {
          subHit(s, ev, h.type);
          if (s.phase !== 'playing') return ev;
          skipPickups = true; break;
        }
      }
    }
    // diver pickup
    if (!s.surfaced && !skipPickups && s.cargo < CARGO_MAX) {
      for (let i = s.divers.length - 1; i >= 0; i -= 1) {
        const d = s.divers[i], rad = DIVER_RADIUS + SUB_RADIUS, dx = d.x - s.x, dy = d.y - s.y;
        if (dx * dx + dy * dy <= rad * rad) {
          s.divers.splice(i, 1); s.cargo += 1;
          ev.push({ type: 'diverPickup', id: d.id, cargo: s.cargo, x: d.x, y: d.y });
          if (s.cargo >= CARGO_MAX) { addLog(s, 'seaquest.cargoFull', {}, 'good'); ev.push({ type: 'cargoFull', x: s.x, y: s.y }); }
          break;
        }
      }
    }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, score: s.score, lives: s.lives, time: s.time, oxygen: s.oxygen, cargo: s.cargo, saved: s.saved, fullDeliveries: s.fullDeliveries,
      diverValue: s.diverValue, enemyValue: s.enemyValue, ammo: s.ammo, surfaced: s.surfaced, facing: s.facing, x: s.x, y: s.y, invuln: s.invuln,
      fireCooldown: s.fireCooldown, lowWarned: s.lowWarned, won: s.won, reason: s.reason,
      hazards: s.hazards.map(h => Object.assign({}, h)), divers: s.divers.map(d => Object.assign({}, d)), torpedoes: s.torpedoes.map(t => Object.assign({}, t)),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.SeaquestCore = {
    W, H, HEADER_H, SEA_TOP, WAVE_Y, SURF_Y, SEABED_Y, DIVE_MAX_Y, SUB_MIN_X, SUB_MAX_X, SPAWN_X, SPAWN_Y, SUB_RADIUS, SURF_RADIUS,
    SUB_SPEED_X, SUB_SPEED_Y, SURF_SPEED_X, START_LIVES, O2_MAX, O2_DRAIN, O2_REFILL, O2_WARN, O2_BONUS, TORPEDO_MAX, TORPEDO_COOLDOWN, TORPEDO_SPEED, TORPEDO_RADIUS, TORPEDO_RELOAD,
    CARGO_MAX, DIVER_VALUE_START, DIVER_VALUE_STEP, DIVER_VALUE_MAX, ENEMY_VALUE_START, ENEMY_VALUE_STEP, ENEMY_VALUE_MAX, MINE_POINTS, INVULN_TIME, DIVE_GRACE, DIVER_MAX, DIVER_RADIUS,
    SHARK_RADIUS, ENEMY_SUB_RADIUS, MINE_RADIUS, DIVER_DEPTHS, SHARK_DEPTHS, SUB_DEPTHS, MINE_DEPTHS,
    create, start, update, setMove, fire, counts
  };
})();
