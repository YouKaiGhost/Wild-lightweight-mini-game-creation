(function () {
  const W = 720, H = 640, HEADER_H = 58, CX = 360, CY = 318, RIM_RX = 292, RIM_RY = 196, FAR_FACTOR = 0.10;
  const ORBIT_SPEED = 3.4, FIRE_COOLDOWN = 0.16, BULLET_SPEED = 2.7, BULLET_START = 1.02, MAX_BULLETS = 6, START_LIVES = 3, INVULN_TIME = 1.5, MAX_WAVE = 3, MAX_ACTIVE = 4, WAVE_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300, MAX_LOG = 26;
  const TAU = Math.PI * 2;
  const ENEMY_TYPES = {
    spiker: { points: 100, speed: 0.15 },
    flipper: { points: 150, speed: 0.11, hopEvery: 1.0 },
    pulsar: { points: 200, speed: 0.085, stopDepth: 0.52, hopEvery: 1.0 }
  };
  const WAVES = [
    { id: 1, key: 'circle', name: 'Circle Tube', lanes: 12, speedMult: 1.0, spawnEvery: 1.55, queue: ['spiker', 'spiker', 'spiker', 'spiker', 'spiker', 'spiker'] },
    { id: 2, key: 'spiral', name: 'Spiral Tube', lanes: 14, speedMult: 1.12, spawnEvery: 1.4, queue: ['spiker', 'flipper', 'spiker', 'flipper', 'spiker', 'flipper', 'spiker'] },
    { id: 3, key: 'funnel', name: 'Funnel Tube', lanes: 16, speedMult: 1.24, spawnEvery: 1.25, queue: ['spiker', 'flipper', 'pulsar', 'spiker', 'flipper', 'pulsar', 'spiker', 'flipper'] }
  ];
  function mod(v, n) { return ((v % n) + n) % n; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function laneAngle(lane, lanes) { return Math.PI / 2 + (mod(lane, lanes) * TAU) / lanes; }
  function pointAt(lane, depth, lanes) {
    const a = laneAngle(lane, lanes), f = FAR_FACTOR + (1 - FAR_FACTOR) * clamp(depth, 0, 1.1);
    return { x: CX + Math.cos(a) * RIM_RX * f, y: CY + Math.sin(a) * RIM_RY * f };
  }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function loadWave(s, n, invuln) {
    const def = WAVES[n - 1];
    s.wave = n; s.def = def; s.lanes = def.lanes;
    s.player = { pos: 0, invuln: invuln || 0, fireCooldown: 0 };
    s.enemies = []; s.bullets = []; s.spawnedCount = 0; s.enemySeq = 0; s.bulletSeq = 0; s.spawnTimer = 0.95; s.zapAvailable = true; s.moveDir = 0; s.waveKills = 0; s.waveZapped = 0;
  }
  function create(seed) {
    const s = { seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', wave: 1, maxWave: MAX_WAVE, score: 0, lives: START_LIVES, time: 0, won: false, reason: null, enemies: [], bullets: [], player: null, log: [] };
    loadWave(s, 1, 0); s.phase = 'ready'; s.won = false; s.reason = null; s.score = 0; s.lives = START_LIVES; s.log = [];
    return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.log = [];
    loadWave(s, 1, 1.0);
    log(s, 'tempest.intro', {}, 'system'); log(s, 'tempest.waveStart', { wave: 1, enemies: s.def.queue.length }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    if (s.phase !== 'playing') return false;
    if (dir === null || dir === undefined) dir = 0;
    s.moveDir = dir > 0 ? 1 : dir < 0 ? -1 : 0; return true;
  }
  function currentLane(s) { return mod(Math.round(s.player.pos), s.lanes); }
  function fire(s) {
    if (s.phase !== 'playing' || s.player.fireCooldown > 0) return false;
    if (s.bullets.length >= MAX_BULLETS) return false;
    s.bulletSeq += 1;
    const lane = currentLane(s), b = { id: s.bulletSeq, lane, depth: BULLET_START, prev: BULLET_START, speed: BULLET_SPEED };
    s.bullets.push(b); s.player.fireCooldown = FIRE_COOLDOWN;
    s.pendingEvents = (s.pendingEvents || []).concat([{ type: 'shoot', id: b.id, lane, x: pointAt(lane, 1, s.lanes).x, y: pointAt(lane, 1, s.lanes).y }]);
    return true;
  }
  function removeEnemy(s, e) { const i = s.enemies.indexOf(e); if (i >= 0) s.enemies.splice(i, 1); }
  function killEnemy(s, e, ev, source) {
    if (e.state !== 'active') return; e.state = 'gone'; removeEnemy(s, e); s.score += e.points; s.waveKills += 1;
    ev.push({ type: 'enemyKilled', id: e.id, enemyType: e.type, lane: e.lane, depth: +e.depth.toFixed(3), points: e.points, source, x: pointAt(e.lane, e.depth, s.lanes).x, y: pointAt(e.lane, e.depth, s.lanes).y });
  }
  function playerHit(s, ev, reason, lane) {
    s.lives -= 1; s.bullets = [];
    const p = pointAt(lane === undefined ? currentLane(s) : lane, 1, s.lanes);
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason; s.lives = 0; s.moveDir = 0;
      log(s, 'tempest.hit', { lives: 0 }, 'bad'); log(s, 'tempest.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x: p.x, y: p.y }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'tempest.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x: p.x, y: p.y });
    s.player.invuln = INVULN_TIME; s.player.fireCooldown = 0; s.moveDir = 0; s.spawnTimer = Math.max(s.spawnTimer, 0.8);
    ev.push({ type: 'respawn', x: p.x, y: p.y, lives: s.lives, invuln: INVULN_TIME });
    return true;
  }
  function superzapper(s) {
    if (s.phase !== 'playing' || !s.zapAvailable) return false;
    s.zapAvailable = false;
    const ev = [];
    let count = 0;
    for (const e of s.enemies.slice()) { if (e.state === 'active') { killEnemy(s, e, ev, 'zap'); count += 1; } }
    s.waveZapped += count;
    log(s, 'tempest.zap', { count }, count > 0 ? 'good' : 'system');
    ev.unshift({ type: 'superzapper', count, x: CX, y: CY });
    s.pendingEvents = (s.pendingEvents || []).concat(ev);
    return count;
  }
  function finishWave(s, ev) {
    const cleared = s.wave, bonus = WAVE_BONUS; s.score += bonus;
    log(s, 'tempest.waveClear', { wave: cleared, bonus }, 'good');
    ev.push({ type: 'waveClear', wave: cleared, bonus, nextWave: cleared < MAX_WAVE ? cleared + 1 : null });
    if (cleared < MAX_WAVE) {
      loadWave(s, cleared + 1, 0.8); s.won = false; s.reason = null;
      log(s, 'tempest.waveStart', { wave: s.wave, enemies: s.def.queue.length }, 'system'); ev.push({ type: 'waveStart', wave: s.wave, enemies: s.def.queue.length });
    } else {
      const winBonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += winBonus; s.phase = 'won'; s.won = true; s.reason = 'clear'; s.moveDir = 0;
      log(s, 'tempest.matchWon', { score: s.score }, 'good'); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
    }
  }
  function spawnNext(s, ev) {
    const def = s.def, k = s.spawnedCount, type = def.queue[k], cfg = ENEMY_TYPES[type], lanes = s.lanes;
    s.spawnedCount += 1; s.enemySeq += 1;
    const lane = mod(k * 5 + (s.wave - 1) * 3 + 1, lanes), dir = (s.enemySeq % 2 === 0) ? 1 : -1;
    const e = { id: s.enemySeq, type, enemyType: type, lane, laneA: lane, laneB: mod(lane + 1, lanes), laneDir: dir, depth: 0.02, speed: cfg.speed * def.speedMult, points: cfg.points, hopEvery: cfg.hopEvery || 99, hopTimer: (cfg.hopEvery || 99) * (0.55 + (s.enemySeq % 3) * 0.2), stopDepth: cfg.stopDepth || null, pulse: 0, state: 'active' };
    s.enemies.push(e); ev.push({ type: 'enemySpawn', id: e.id, enemyType: type, lane, depth: 0.02, x: pointAt(lane, 0.02, lanes).x, y: pointAt(lane, 0.02, lanes).y });
    s.spawnTimer = def.spawnEvery;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [];
    if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    s.time += step;
    const p = s.player, lanes = s.lanes, def = s.def;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - step);
    // orbit around the rim
    if (s.moveDir) p.pos = mod(p.pos + s.moveDir * ORBIT_SPEED * step, lanes);
    // spawn the wave queue up to the active cap
    s.spawnTimer -= step;
    if (s.spawnedCount < def.queue.length && s.enemies.length < MAX_ACTIVE && s.spawnTimer <= 0) spawnNext(s, ev);
    // player bullets travel inward along fixed lanes
    for (let i = s.bullets.length - 1; i >= 0; i -= 1) {
      const b = s.bullets[i]; b.prev = b.depth; b.depth -= b.speed * step;
      let hit = null;
      for (const e of s.enemies) { if (e.state !== 'active' || e.lane !== b.lane) continue; if (e.depth >= b.depth - 0.04 && e.depth <= b.prev + 0.08) { if (!hit || e.depth > hit.depth) hit = e; } }
      if (hit) { killEnemy(s, hit, ev, 'bullet'); s.bullets.splice(i, 1); continue; }
      if (b.depth <= 0) { s.bullets.splice(i, 1); ev.push({ type: 'bulletEnd', lane: b.lane, x: pointAt(b.lane, 0, lanes).x, y: pointAt(b.lane, 0, lanes).y }); }
    }
    // enemies climb, flip, pulse, and breach
    let breacher = null;
    for (const e of s.enemies.slice()) {
      if (e.state !== 'active') continue;
      const stop = e.stopDepth;
      if (stop === null || e.depth < stop) {
        e.depth += e.speed * step;
        if (e.type === 'pulsar' && stop !== null && e.depth >= stop) e.depth = stop;
      }
      if (e.type === 'flipper' || (e.type === 'pulsar' && stop !== null && e.depth >= stop - 0.001)) {
        e.pulse += step; e.hopTimer -= step;
        if (e.hopTimer <= 0) {
          e.hopTimer += e.hopEvery;
          if (e.type === 'pulsar') { e.lane = e.lane === e.laneA ? e.laneB : e.laneA; }
          else { e.lane = mod(e.lane + e.laneDir, lanes); e.laneDir = -e.laneDir; }
          ev.push({ type: 'enemyHop', id: e.id, lane: e.lane, depth: +e.depth.toFixed(3), x: pointAt(e.lane, e.depth, lanes).x, y: pointAt(e.lane, e.depth, lanes).y });
        }
      }
      if (e.depth >= 1 && !breacher) breacher = e;
    }
    if (breacher) {
      const lane = breacher.lane; removeEnemy(s, breacher);
      if (s.player.invuln > 0) {
        const bp = pointAt(lane, 1, s.lanes);
        ev.push({ type: 'breachBlocked', lane, x: bp.x, y: bp.y });
      } else {
        const keep = playerHit(s, ev, 'breach', lane);
        if (!keep) return ev;
      }
    }
    // wave complete?
    if (s.phase === 'playing' && s.spawnedCount >= def.queue.length && s.enemies.length === 0) finishWave(s, ev);
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, wave: s.wave, maxWave: s.maxWave, lanes: s.lanes, score: s.score, lives: s.lives, time: s.time, won: s.won, reason: s.reason,
      waveKills: s.waveKills, waveZapped: s.waveZapped, spawnedCount: s.spawnedCount, spawnTimer: s.spawnTimer, zapAvailable: s.zapAvailable, moveDir: s.moveDir,
      player: Object.assign({}, s.player), enemies: s.enemies.map(e => Object.assign({}, e)), bullets: s.bullets.map(b => Object.assign({}, b)), log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.TempestCore = {
    W, H, HEADER_H, CX, CY, RIM_RX, RIM_RY, FAR_FACTOR, ORBIT_SPEED, FIRE_COOLDOWN, BULLET_SPEED, BULLET_START, MAX_BULLETS, START_LIVES, INVULN_TIME, MAX_WAVE, MAX_ACTIVE, WAVE_BONUS, WIN_BONUS, LIFE_BONUS, ENEMY_TYPES, WAVES,
    laneAngle, pointAt, create, start, update, setMove, fire, superzapper, currentLane, counts
  };
})();
