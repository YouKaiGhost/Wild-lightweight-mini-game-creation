(function () {
  const W = 720, H = 640, HEADER_H = 58, ROOM_X0 = 40, ROOM_X1 = 680, FLOOR_Y = 572, CEILING_Y = 208;
  const PLAYER_W = 30, PLAYER_H = 38, PLAYER_HALF = 15, CLIMB_REACH = FLOOR_Y - CEILING_Y - PLAYER_H;
  const MOVE_SPEED = 150, CLIMB_SPEED = 340, DROP_TIME = 0.22;
  const BOMB_SPEED = 190, BOMB_FUSE = 1.15, BOMB_RADIUS = 8, BLAST_RADIUS = 84;
  const START_LIVES = 3, INVULN_TIME = 1.5, HEART_POINTS = 300, MONSTA_POINTS = 200, ROOM_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300;
  const MONSTA_RESPAWN = 6.0, GATE_X = 606, GATE_W = 52, GATE_H = 76, EXIT_TRIGGER = 620, MAX_STAGE = 3, MAX_LOG = 30;
  const STAGES = [
    {
      id: 1, key: 'first', startX: 96, timeLimit: 30,
      cages: [{ surface: 'floor', x: 330, w: 48, h: 52 }, { surface: 'ceiling', x: 300, w: 48, h: 52 }],
      blocks: [],
      monstas: [{ surface: 'floor', minX: 440, maxX: 600, speed: 95, homeX: 520, dir: -1, type: 'monsta' }]
    },
    {
      id: 2, key: 'lanes', startX: 96, timeLimit: 34,
      cages: [{ surface: 'floor', x: 140, w: 48, h: 52 }, { surface: 'floor', x: 480, w: 48, h: 52 }, { surface: 'ceiling', x: 300, w: 48, h: 52 }],
      blocks: [{ surface: 'floor', x: 580, w: 44, h: 112 }, { surface: 'ceiling', x: 190, w: 44, h: 84 }],
      monstas: [{ surface: 'floor', minX: 370, maxX: 430, speed: 90, homeX: 400, dir: -1, type: 'monsta' }, { surface: 'ceiling', minX: 545, maxX: 590, speed: 80, homeX: 570, dir: 1, type: 'monsta' }]
    },
    {
      id: 3, key: 'hive', startX: 88, timeLimit: 38,
      cages: [{ surface: 'floor', x: 120, w: 48, h: 52 }, { surface: 'floor', x: 430, w: 48, h: 52 }, { surface: 'ceiling', x: 270, w: 48, h: 52 }, { surface: 'ceiling', x: 470, w: 48, h: 52 }],
      blocks: [{ surface: 'floor', x: 580, w: 44, h: 112 }, { surface: 'ceiling', x: 160, w: 44, h: 84 }, { surface: 'ceiling', x: 350, w: 44, h: 84 }],
      monstas: [{ surface: 'floor', minX: 310, maxX: 380, speed: 85, homeX: 310, dir: 1, type: 'monsta' }, { surface: 'ceiling', minX: 545, maxX: 590, speed: 80, homeX: 570, dir: -1, type: 'monsta' }]
    }
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function loadRoom(s, n) {
    const def = STAGES[n - 1];
    s.stage = n; s.def = def; s.timeLeft = def.timeLimit; s.startX = def.startX; s.exitOpen = false; s.heartsFreed = 0; s.bombs = [];
    s.cages = def.cages.map((c, i) => ({ id: i + 1, surface: c.surface, x: c.x, w: c.w, h: c.h, freed: false }));
    s.blocks = def.blocks.map((b, i) => ({ id: i + 1, surface: b.surface, x: b.x, w: b.w, h: b.h }));
    s.monstas = def.monstas.map((m, i) => ({ id: i + 1, surface: m.surface, x: m.homeX, homeX: m.homeX, minX: m.minX, maxX: m.maxX, dir: m.dir, homeDir: m.dir, speed: m.speed, type: m.type, state: 'active', respawnTimer: 0 }));
    s.player = { x: def.startX, surface: 'floor', state: 'walk', extend: 0, dropT: 0, facing: 1, invuln: 0 };
    s.moveDir = null; s.climb = false; s.bombSeq = 1;
  }
  function create(seed) {
    const s = {
      seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', stage: 1, maxStage: MAX_STAGE, score: 0, lives: START_LIVES, time: 0, timeLeft: 0,
      won: false, reason: null, moveDir: null, climb: false, exitOpen: false, heartsFreed: 0, bombs: [], cages: [], blocks: [], monstas: [], player: null, log: []
    };
    loadRoom(s, 1); return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.log = [];
    loadRoom(s, 1);
    log(s, 'chack.intro', {}, 'system'); log(s, 'chack.stageStart', { stage: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    if (s.phase !== 'playing') return false;
    if (dir === null || dir === undefined) dir = null;
    if (dir !== null && dir !== 'left' && dir !== 'right') return false;
    s.moveDir = dir; return true;
  }
  function setClimb(s, on) { if (s.phase !== 'playing') return false; s.climb = !!on; return true; }
  function isOpenAt(s, surface, x, halfW, opts) {
    const opts2 = opts || {};
    for (const c of s.cages) { if (c.freed || c.surface !== surface) continue; if (x + halfW > c.x && x - halfW < c.x + c.w) return false; }
    for (const b of s.blocks) { if (b.surface !== surface) continue; if (x + halfW > b.x && x - halfW < b.x + b.w) return false; }
    if (surface === 'ceiling' && !s.exitOpen) { if (x + halfW > GATE_X && x - halfW < GATE_X + GATE_W) return false; }
    if (opts2.ceilingOnly) return true;
    return true;
  }
  function playerBody(s) {
    const p = s.player;
    let bottom;
    if (p.state === 'walk') bottom = p.surface === 'floor' ? FLOOR_Y : CEILING_Y + PLAYER_H;
    else if (p.state === 'climb') bottom = FLOOR_Y - p.extend;
    else { const t = clamp(p.dropT / DROP_TIME, 0, 1); bottom = (CEILING_Y + PLAYER_H) + (FLOOR_Y - (CEILING_Y + PLAYER_H)) * t; }
    return { x: p.x, bottom, top: bottom - PLAYER_H, cy: bottom - PLAYER_H / 2 };
  }
  function resetAfterHit(s) {
    const p = s.player;
    p.x = s.startX; p.surface = 'floor'; p.state = 'walk'; p.extend = 0; p.dropT = 0; p.facing = 1; p.invuln = INVULN_TIME;
    s.moveDir = null; s.climb = false; s.bombs = []; s.timeLeft = s.def.timeLimit;
    for (const m of s.monstas) { m.x = m.homeX; m.dir = m.homeDir; m.state = 'active'; m.respawnTimer = 0; }
  }
  function playerHit(s, ev, reason, x, y) {
    s.lives -= 1;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, 'chack.hit', { lives: 0 }, 'bad'); log(s, 'chack.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'chack.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    resetAfterHit(s); ev.push({ type: 'respawn', x: s.player.x, y: FLOOR_Y, lives: s.lives }); return true;
  }
  function finishRoom(s, ev) {
    const cleared = s.stage, bonus = ROOM_BONUS; s.score += bonus;
    log(s, 'chack.stageClear', { stage: cleared, bonus }, 'good');
    ev.push({ type: 'stageClear', stage: cleared, bonus, nextStage: cleared < MAX_STAGE ? cleared + 1 : null });
    if (cleared < MAX_STAGE) {
      loadRoom(s, cleared + 1); s.player.invuln = 0.8;
      log(s, 'chack.stageStart', { stage: s.stage }, 'system'); ev.push({ type: 'stageStart', stage: s.stage });
    } else {
      const winBonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += winBonus; s.phase = 'won'; s.won = true; s.reason = 'exit';
      log(s, 'chack.matchWon', { score: s.score }, 'good'); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
    }
  }
  function throwBomb(s, side) {
    if (s.phase !== 'playing') return false;
    if (side !== 'left' && side !== 'right') return false;
    const p = s.player;
    if (p.state !== 'walk') return false;
    if (s.bombs.some(b => b.side === side)) return false;
    const dir = side === 'right' ? 1 : -1;
    let bx = p.x + dir * 20;
    bx = clamp(bx, ROOM_X0 + BOMB_RADIUS, ROOM_X1 - BOMB_RADIUS);
    s.bombs.push({ id: s.bombSeq, side, dir, surface: p.surface, x: bx, vx: dir * BOMB_SPEED, fuse: BOMB_FUSE, y: p.surface === 'floor' ? FLOOR_Y - 12 : CEILING_Y + 12 });
    s.bombSeq += 1;
    return true;
  }
  function drop(s) {
    if (s.phase !== 'playing') return false;
    const p = s.player;
    if (p.state !== 'walk' || p.surface !== 'ceiling') return false;
    p.state = 'drop'; p.dropT = 0; p.extend = 0; s.climb = false; return true;
  }
  function explode(s, bomb, ev) {
    const bx = bomb.x, surface = bomb.surface, ey = surface === 'floor' ? FLOOR_Y - 24 : CEILING_Y + 24;
    ev.push({ type: 'explode', x: bx, y: ey, surface });
    for (const c of s.cages) {
      if (c.freed || c.surface !== surface) continue;
      if (Math.abs(c.x + c.w / 2 - bx) <= BLAST_RADIUS) {
        c.freed = true; s.heartsFreed += 1; s.score += HEART_POINTS;
        ev.push({ type: 'heart', id: c.id, points: HEART_POINTS, x: c.x + c.w / 2, y: surface === 'floor' ? FLOOR_Y - 30 : CEILING_Y + 30, surface, freed: s.heartsFreed, total: s.cages.length });
      }
    }
    if (!s.exitOpen && s.cages.every(c => c.freed)) { s.exitOpen = true; ev.push({ type: 'exitOpen' }); }
    for (const m of s.monstas) {
      if (m.state !== 'active' || m.surface !== surface) continue;
      if (Math.abs(m.x - bx) <= BLAST_RADIUS) { m.state = 'ko'; m.respawnTimer = MONSTA_RESPAWN; s.score += MONSTA_POINTS; ev.push({ type: 'monstaKO', id: m.id, points: MONSTA_POINTS, x: m.x, y: m.surface === 'floor' ? FLOOR_Y - 20 : CEILING_Y + 20, surface }); }
    }
    // Bombs never hurt Chack'n: they are puzzle tools for opening cages and stunning Monstas.
    return true;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player;
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.state === 'walk' && s.moveDir) {
      const dir = s.moveDir === 'right' ? 1 : -1; p.facing = dir;
      let nx = clamp(p.x + dir * MOVE_SPEED * step, ROOM_X0 + PLAYER_HALF, ROOM_X1 - PLAYER_HALF);
      if (!isOpenAt(s, p.surface, nx, PLAYER_HALF)) {
        let blockedX = p.x;
        for (const c of s.cages) { if (c.freed || c.surface !== p.surface) continue; if (dir > 0 && p.x <= c.x && nx + PLAYER_HALF > c.x) blockedX = Math.max(blockedX, c.x - PLAYER_HALF); if (dir < 0 && p.x >= c.x + c.w && nx - PLAYER_HALF < c.x + c.w) blockedX = Math.min(blockedX, c.x + c.w + PLAYER_HALF); }
        for (const b of s.blocks) { if (b.surface !== p.surface) continue; if (dir > 0 && p.x <= b.x && nx + PLAYER_HALF > b.x) blockedX = Math.max(blockedX, b.x - PLAYER_HALF); if (dir < 0 && p.x >= b.x + b.w && nx - PLAYER_HALF < b.x + b.w) blockedX = Math.min(blockedX, b.x + b.w + PLAYER_HALF); }
        if (p.surface === 'ceiling' && !s.exitOpen) { if (dir > 0 && p.x <= GATE_X && nx + PLAYER_HALF > GATE_X) blockedX = Math.max(blockedX, GATE_X - PLAYER_HALF); if (dir < 0 && p.x >= GATE_X + GATE_W && nx - PLAYER_HALF < GATE_X + GATE_W) blockedX = Math.min(blockedX, GATE_X + GATE_W + PLAYER_HALF); }
        nx = clamp(dir > 0 ? Math.min(nx, blockedX) : Math.max(nx, blockedX), ROOM_X0 + PLAYER_HALF, ROOM_X1 - PLAYER_HALF);
      }
      p.x = nx;
    }
    if (p.state === 'walk' && p.surface === 'floor' && s.climb) { p.state = 'climb'; p.extend = 0; }
    if (p.state === 'climb') {
      if (s.climb) {
        let maxExtend = CLIMB_REACH;
        for (const c of s.cages) { if (c.freed || c.surface !== 'ceiling') continue; if (p.x + PLAYER_HALF - 2 > c.x && p.x - PLAYER_HALF + 2 < c.x + c.w) maxExtend = Math.min(maxExtend, CLIMB_REACH - c.h); }
        for (const b of s.blocks) { if (b.surface !== 'ceiling') continue; if (p.x + PLAYER_HALF - 2 > b.x && p.x - PLAYER_HALF + 2 < b.x + b.w) maxExtend = Math.min(maxExtend, CLIMB_REACH - b.h); }
        if (!s.exitOpen) { if (p.x + PLAYER_HALF - 2 > GATE_X && p.x - PLAYER_HALF + 2 < GATE_X + GATE_W) maxExtend = Math.min(maxExtend, CLIMB_REACH - GATE_H); }
        p.extend = Math.min(clamp(maxExtend, 0, CLIMB_REACH), p.extend + CLIMB_SPEED * step);
        if (p.extend >= CLIMB_REACH - 0.01) { p.state = 'walk'; p.surface = 'ceiling'; p.extend = 0; ev.push({ type: 'flip', x: p.x, y: CEILING_Y }); }
      } else {
        p.extend = Math.max(0, p.extend - CLIMB_SPEED * 1.2 * step);
        if (p.extend <= 0) { p.state = 'walk'; p.surface = 'floor'; p.extend = 0; }
      }
    }
    if (p.state === 'drop') {
      p.dropT += step;
      if (p.dropT >= DROP_TIME) { p.state = 'walk'; p.surface = 'floor'; p.dropT = 0; ev.push({ type: 'land', x: p.x, y: FLOOR_Y }); }
    }
    // bombs: move/bounce then explode
    for (let bi = s.bombs.length - 1; bi >= 0; bi -= 1) {
      const b = s.bombs[bi];
      b.fuse -= step;
      const obstacles = [];
      for (const c of s.cages) if (!c.freed && c.surface === b.surface) obstacles.push({ x: c.x, w: c.w });
      for (const k of s.blocks) if (k.surface === b.surface) obstacles.push({ x: k.x, w: k.w });
      if (b.surface === 'ceiling' && !s.exitOpen) obstacles.push({ x: GATE_X, w: GATE_W });
      let nx = b.x + b.vx * step, lo = ROOM_X0 + BOMB_RADIUS, hi = ROOM_X1 - BOMB_RADIUS;
      if (nx < lo) { nx = lo; b.vx = Math.abs(b.vx); } else if (nx > hi) { nx = hi; b.vx = -Math.abs(b.vx); }
      for (const o of obstacles) {
        const left = o.x - BOMB_RADIUS, right = o.x + o.w + BOMB_RADIUS;
        if (b.x <= left && nx > left) { nx = left; b.vx = -Math.abs(b.vx); }
        else if (b.x >= right && nx < right) { nx = right; b.vx = Math.abs(b.vx); }
        else if (b.x > left && b.x < right) { if (b.vx > 0) { nx = left; b.vx = -Math.abs(b.vx); } else { nx = right; b.vx = Math.abs(b.vx); } }
      }
      b.x = nx; b.y = b.surface === 'floor' ? FLOOR_Y - 12 : CEILING_Y + 12;
      if (b.fuse <= 0) { s.bombs.splice(bi, 1); const keep = explode(s, b, ev); if (!keep) return ev; }
    }
    // monstas
    for (const m of s.monstas) {
      if (m.state === 'ko') { m.respawnTimer -= step; if (m.respawnTimer <= 0) { m.state = 'active'; m.x = m.homeX; m.dir = m.homeDir; m.respawnTimer = 0; ev.push({ type: 'monstaRespawn', id: m.id, x: m.x, surface: m.surface }); } continue; }
      m.x += m.dir * m.speed * step;
      if (m.x >= m.maxX) { m.x = m.maxX; m.dir = -1; } else if (m.x <= m.minX) { m.x = m.minX; m.dir = 1; }
      const body = playerBody(s), pp = s.player;
      if (pp.invuln <= 0) {
        const my0 = m.surface === 'floor' ? FLOOR_Y - 28 : CEILING_Y, my1 = m.surface === 'floor' ? FLOOR_Y : CEILING_Y + 28;
        const overlapX = Math.abs(pp.x - m.x) <= PLAYER_HALF + 15, overlapY = body.bottom > my0 + 4 && body.top < my1 - 4;
        if (overlapX && overlapY) { if (!playerHit(s, ev, 'monsta', pp.x, body.cy)) return ev; break; }
      }
    }
    if (p.state === 'walk' && p.surface === 'ceiling' && s.exitOpen && p.x >= EXIT_TRIGGER) { finishRoom(s, ev); return ev; }
    s.timeLeft = Math.max(0, s.timeLeft - step);
    if (s.timeLeft <= 0) { playerHit(s, ev, 'time', p.x, playerBody(s).cy); return ev; }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, stage: s.stage, maxStage: s.maxStage, score: s.score, lives: s.lives, time: s.time, timeLeft: s.timeLeft, won: s.won, reason: s.reason,
      moveDir: s.moveDir, climb: s.climb, exitOpen: s.exitOpen, heartsFreed: s.heartsFreed, bombs: s.bombs.map(b => Object.assign({}, b)),
      cages: s.cages.map(c => Object.assign({}, c)), blocks: s.blocks.map(b => Object.assign({}, b)), monstas: s.monstas.map(m => Object.assign({}, m)),
      player: Object.assign({}, s.player), log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.ChackCore = {
    W, H, HEADER_H, ROOM_X0, ROOM_X1, FLOOR_Y, CEILING_Y, PLAYER_W, PLAYER_H, PLAYER_HALF, CLIMB_REACH, MOVE_SPEED, CLIMB_SPEED, DROP_TIME,
    BOMB_SPEED, BOMB_FUSE, BOMB_RADIUS, BLAST_RADIUS, START_LIVES, INVULN_TIME, HEART_POINTS, MONSTA_POINTS, ROOM_BONUS, WIN_BONUS, LIFE_BONUS,
    MONSTA_RESPAWN, GATE_X, GATE_W, GATE_H, EXIT_TRIGGER, MAX_STAGE, STAGES, create, start, update, setMove, setClimb, drop, throwBomb, counts
  };
})();
