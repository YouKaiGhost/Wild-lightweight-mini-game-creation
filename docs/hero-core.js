(function () {
  const W = 720, H = 640, HEADER_H = 58, COLS = 15, ROWS = 11, CELL = 40, GRID_X = 60, GRID_Y = 116;
  const PLAYER_HALF = 9, PLAYER_SPEED = 112, BRICK_HP = 3, LASER_COOLDOWN = 0.14, LASER_STEP = 5, LASER_POWER_COST = 0.7;
  const POWER_MAX = 100, POWER_DRAIN = 1.6, TNT_START = 6, TNT_FUSE = 1.6, TNT_RADIUS = 62, TNT_KILL_RADIUS = 76, CREATURE_CONTACT = 20;
  const MINER_RADIUS = 22, EXIT_RADIUS = 20, MINER_POINTS = 1000, CREATURE_POINTS = 50, WALL_POINTS = 25, TNT_LEFTOVER_POINTS = 50, ROOM_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300, START_LIVES = 3, INVULN_TIME = 1.5, MAX_STAGE = 3, MAX_LOG = 30;
  const STAGES = [
    {
      id: 1, key: 'shaft', name: 'Collapsed Shaft', start: { c: 2, r: 2 }, miner: { c: 2, r: 8 }, exit: { c: 12, r: 0 },
      map: [
        '############.##',
        '#.....B.......#',
        '#.....B.......#',
        '#.....B.......#',
        '#.....B.......#',
        '#RRRRRB.......#',
        '#.....B.......#',
        '#.....B.......#',
        '#.....B.......#',
        '#....LB.......#',
        '###############'
      ],
      creatures: [{ type: 'bat', axis: 'h', c: 1, r: 7, min: 1, max: 4, dir: 1, speed: 68 }]
    },
    {
      id: 2, key: 'fork', name: 'Lava Fork', start: { c: 2, r: 2 }, miner: { c: 7, r: 8 }, exit: { c: 12, r: 0 },
      map: [
        '############.##',
        '#....B....B...#',
        '#....B....B...#',
        '#....B....B...#',
        '#....B....B...#',
        '#....B.RR.B...#',
        '#....B....B...#',
        '#....B....B...#',
        '#....B....B...#',
        '#..L.B..L.B...#',
        '###############'
      ],
      creatures: [{ type: 'bat', axis: 'h', c: 1, r: 6, min: 1, max: 4, dir: 1, speed: 66 }, { type: 'bat', axis: 'h', c: 6, r: 7, min: 6, max: 9, dir: 1, speed: 60 }, { type: 'bat', axis: 'h', c: 11, r: 5, min: 11, max: 13, dir: -1, speed: 58 }]
    },
    {
      id: 3, key: 'vault', name: 'Deep Vault', start: { c: 1, r: 2 }, miner: { c: 9, r: 8 }, exit: { c: 13, r: 0 },
      map: [
        '#############.#',
        '#..B...B...B..#',
        '#..B...B...B..#',
        '#..B...B...B..#',
        '#..B...B...B..#',
        '#..B.R.B.R.B..#',
        '#..B...B...B..#',
        '#..B...B...B..#',
        '#..B...B...B..#',
        '#..B.LLB.L.B..#',
        '###############'
      ],
      creatures: [{ type: 'bat', axis: 'h', c: 4, r: 6, min: 4, max: 6, dir: 1, speed: 62 }, { type: 'bat', axis: 'h', c: 8, r: 7, min: 8, max: 10, dir: 1, speed: 62 }, { type: 'bat', axis: 'h', c: 12, r: 4, min: 12, max: 13, dir: -1, speed: 56 }]
    }
  ];
  function cellCX(c) { return GRID_X + c * CELL + CELL / 2; }
  function cellCY(r) { return GRID_Y + r * CELL + CELL / 2; }
  function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function loadRoom(s, n, startMoving) {
    const def = STAGES[n - 1];
    s.stage = n; s.def = def; s.power = POWER_MAX; s.tntSticks = TNT_START; s.tnt = null; s.tntSeq = 0; s.firing = false; s.fireCooldown = 0; s.reason = null;
    s.tiles = def.map.map(row => row.split('')); s.brickHp = def.map.map(row => row.split('').map(ch => ch === 'B' ? BRICK_HP : 0));
    s.player = { x: cellCX(def.start.c), y: cellCY(def.start.r), facing: 'right', invuln: 0 };
    s.moveX = 0; s.moveY = 0;
    s.miner = { c: def.miner.c, r: def.miner.r, x: cellCX(def.miner.c), y: cellCY(def.miner.r), rescued: false };
    s.exit = { c: def.exit.c, r: def.exit.r, x: cellCX(def.exit.c), y: cellCY(def.exit.r) };
    s.creatures = def.creatures.map((cr, i) => {
      const x = cellCX(cr.c), y = cellCY(cr.r);
      const a = cr.axis === 'h' ? cellCX(cr.min) : cellCY(cr.min), b = cr.axis === 'h' ? cellCX(cr.max) : cellCY(cr.max);
      return { id: i + 1, type: cr.type, axis: cr.axis, x, y, homeX: x, homeY: y, homeDir: cr.dir, minPx: Math.min(a, b), maxPx: Math.max(a, b), dir: cr.dir, speed: cr.speed, state: 'active', wing: i * 1.3 };
    });
    s.beams = []; s.explosions = [];
    s.phase = 'playing';
  }
  function create(seed) {
    const s = {
      seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', stage: 1, maxStage: MAX_STAGE, score: 0, lives: START_LIVES, time: 0, won: false, reason: null,
      power: POWER_MAX, tntSticks: TNT_START, tnt: null, tntSeq: 0, firing: false, fireCooldown: 0, moveX: 0, moveY: 0,
      tiles: [], brickHp: [], player: null, miner: null, exit: null, creatures: [], beams: [], explosions: [], log: []
    };
    loadRoom(s, 1); s.phase = 'ready'; return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.log = [];
    loadRoom(s, 1);
    log(s, 'heroe.intro', {}, 'system'); log(s, 'heroe.stageStart', { stage: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dx, dy) {
    if (s.phase !== 'playing') return false;
    dx = dx > 0 ? 1 : dx < 0 ? -1 : 0; dy = dy > 0 ? 1 : dy < 0 ? -1 : 0;
    s.moveX = dx; s.moveY = dy;
    if (dx < 0) s.player.facing = 'left'; else if (dx > 0) s.player.facing = 'right';
    return true;
  }
  function setFire(s, on) { if (s.phase !== 'playing') return false; s.firing = !!on; return true; }
  function placeTnt(s) {
    if (s.phase !== 'playing' || s.tntSticks <= 0 || s.tnt) return false;
    s.tntSticks -= 1; s.tntSeq += 1;
    s.tnt = { id: s.tntSeq, x: s.player.x, y: s.player.y, fuse: TNT_FUSE };
    return { type: 'tntPlace', id: s.tnt.id, x: s.tnt.x, y: s.tnt.y, fuse: TNT_FUSE, left: s.tntSticks };
  }
  function tileOutOfBounds(c, r) { return c < 0 || c >= COLS || r < 0 || r >= ROWS; }
  function solidTile(s, c, r) { if (tileOutOfBounds(c, r)) return true; const ch = s.tiles[r][c]; return ch === '#' || ch === 'B' || ch === 'R'; }
  function lavaTile(s, c, r) { return !tileOutOfBounds(c, r) && s.tiles[r][c] === 'L'; }
  function boxHitsSolid(s, x, y, half) {
    const c0 = Math.floor((x - half - GRID_X) / CELL), c1 = Math.floor((x + half - GRID_X) / CELL), r0 = Math.floor((y - half - GRID_Y) / CELL), r1 = Math.floor((y + half - GRID_Y) / CELL);
    for (let r = r0; r <= r1; r += 1) for (let c = c0; c <= c1; c += 1) if (solidTile(s, c, r)) return true;
    return false;
  }
  function boxHitsLava(s, x, y, half) {
    const c0 = Math.floor((x - half - GRID_X) / CELL), c1 = Math.floor((x + half - GRID_X) / CELL), r0 = Math.floor((y - half - GRID_Y) / CELL), r1 = Math.floor((y + half - GRID_Y) / CELL);
    for (let r = r0; r <= r1; r += 1) for (let c = c0; c <= c1; c += 1) if (lavaTile(s, c, r)) return true;
    return false;
  }
  function playerHit(s, ev, reason, hx, hy) {
    s.lives -= 1; const p = s.player;
    const px = hx === undefined ? p.x : hx, py = hy === undefined ? p.y : hy;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason; s.firing = false; s.moveX = 0; s.moveY = 0;
      log(s, 'heroe.hit', { lives: 0 }, 'bad'); log(s, 'heroe.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x: px, y: py }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'heroe.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x: px, y: py });
    resetAfterHit(s, ev); return true;
  }
  function resetAfterHit(s, ev) {
    const def = s.def, p = s.player;
    p.x = cellCX(def.start.c); p.y = cellCY(def.start.r); p.facing = 'right'; p.invuln = INVULN_TIME;
    s.power = POWER_MAX; s.tntSticks = TNT_START; s.tnt = null; s.firing = false; s.fireCooldown = 0; s.moveX = 0; s.moveY = 0; s.beams = []; s.explosions = [];
    for (const u of s.creatures) { if (u.state === 'gone') continue; u.x = u.homeX; u.y = u.homeY; u.dir = u.homeDir; }
    ev.push({ type: 'respawn', x: p.x, y: p.y, lives: s.lives });
  }
  function fireLaser(s, ev) {
    const p = s.player, dir = p.facing === 'left' ? -1 : 1, y = p.y;
    const minX = GRID_X + 2, maxX = GRID_X + COLS * CELL - 2;
    let x = p.x + dir * 12, endX = x, hit = null;
    while (x >= minX && x <= maxX) {
      let cre = null;
      for (const u of s.creatures) { if (u.state !== 'active') continue; if (Math.abs(u.x - x) <= 13 && Math.abs(u.y - y) <= 15) { if (!cre || Math.abs(u.x - p.x) < Math.abs(cre.x - p.x)) cre = u; } }
      if (cre) {
        cre.state = 'gone'; s.score += CREATURE_POINTS; endX = x; hit = { type: 'creature', id: cre.id };
        ev.push({ type: 'creatureKO', id: cre.id, points: CREATURE_POINTS, x: cre.x, y: cre.y, source: 'laser' });
        break;
      }
      const c = Math.floor((x - GRID_X) / CELL), r = Math.floor((y - GRID_Y) / CELL);
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
        const ch = s.tiles[r][c];
        if (ch === 'B') {
          s.brickHp[r][c] -= 1; endX = x;
          if (s.brickHp[r][c] <= 0) { s.tiles[r][c] = '.'; s.brickHp[r][c] = 0; s.score += WALL_POINTS; ev.push({ type: 'brickBreak', c, r, x: cellCX(c), y: cellCY(r), points: WALL_POINTS }); hit = { type: 'brickBreak', c, r }; }
          else { ev.push({ type: 'brickHit', c, r, x: cellCX(c), y: cellCY(r), hp: s.brickHp[r][c] }); hit = { type: 'brickHit', c, r }; }
          break;
        }
        if (ch === '#' || ch === 'R' || ch === 'L') { endX = x; hit = { type: 'wall', tile: ch, c, r }; break; }
      }
      x += dir * LASER_STEP; endX = x;
    }
    const beam = { x1: p.x + dir * 10, y1: y, x2: endX, y2: y, dir, hit: hit ? hit.type : 'none' };
    s.beams.push({ x1: p.x + dir * 10, y1: y, x2: endX, y2: y, dir, life: 0.1, maxLife: 0.1 });
    ev.push(Object.assign({ type: 'laser' }, beam, { hits: hit ? [hit] : [] }));
  }
  function explodeTnt(s, ev) {
    const t = s.tnt; if (!t) return; s.tnt = null;
    const bx = t.x, by = t.y, destroyed = [], creaturesHit = [];
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const ch = s.tiles[r][c]; if (ch !== 'B' && ch !== 'R') continue;
        if (dist(cellCX(c), cellCY(r), bx, by) <= TNT_RADIUS) { s.tiles[r][c] = '.'; s.brickHp[r][c] = 0; s.score += WALL_POINTS; destroyed.push({ c, r, type: ch }); }
      }
    }
    for (const u of s.creatures) { if (u.state !== 'active') continue; if (dist(u.x, u.y, bx, by) <= TNT_KILL_RADIUS) { u.state = 'gone'; s.score += CREATURE_POINTS; creaturesHit.push(u.id); } }
    const explosion = { x: bx, y: by, life: 0.42, maxLife: 0.42 };
    s.explosions.push(explosion);
    ev.push({ type: 'tntExplode', x: bx, y: by, radius: TNT_RADIUS, destroyed, creaturesHit, points: destroyed.length * WALL_POINTS + creaturesHit.length * CREATURE_POINTS });
    if (s.player.invuln <= 0 && dist(s.player.x, s.player.y, bx, by) <= TNT_RADIUS) { playerHit(s, ev, 'tnt', s.player.x, s.player.y); }
  }
  function finishRoom(s, ev) {
    const cleared = s.stage, leftover = s.tntSticks;
    const bonus = ROOM_BONUS + leftover * TNT_LEFTOVER_POINTS; s.score += bonus;
    log(s, 'heroe.stageClear', { stage: cleared, bonus }, 'good');
    ev.push({ type: 'stageClear', stage: cleared, bonus, leftover, nextStage: cleared < MAX_STAGE ? cleared + 1 : null });
    if (cleared < MAX_STAGE) {
      loadRoom(s, cleared + 1); s.player.invuln = 0.8;
      log(s, 'heroe.stageStart', { stage: s.stage }, 'system'); ev.push({ type: 'stageStart', stage: s.stage });
    } else {
      const winBonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += winBonus; s.phase = 'won'; s.won = true; s.reason = 'exit'; s.firing = false; s.moveX = 0; s.moveY = 0;
      log(s, 'heroe.matchWon', { score: s.score }, 'good'); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
    }
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player;
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    // Power drains passively; firing also costs extra per shot.
    let usedPower = POWER_DRAIN * step;
    // Movement: axis-separated sliding against solid tiles; touching lava costs a life.
    let mx = s.moveX || 0, my = s.moveY || 0;
    if (mx && my) { mx *= Math.SQRT1_2; my *= Math.SQRT1_2; }
    const dx = mx * PLAYER_SPEED * step, dy = my * PLAYER_SPEED * step;
    if (dx !== 0) {
      const nx = p.x + dx;
      if (!boxHitsSolid(s, nx, p.y, PLAYER_HALF)) {
        if (boxHitsLava(s, nx, p.y, PLAYER_HALF)) { playerHit(s, ev, 'lava', nx, p.y); if (s.phase !== 'playing') return ev; }
        else p.x = nx;
      }
    }
    if (s.phase === 'playing' && dy !== 0) {
      const ny = p.y + dy;
      if (!boxHitsSolid(s, p.x, ny, PLAYER_HALF)) {
        if (boxHitsLava(s, p.x, ny, PLAYER_HALF)) { playerHit(s, ev, 'lava', p.x, ny); if (s.phase !== 'playing') return ev; }
        else p.y = ny;
      }
    }
    if (s.phase === 'playing' && boxHitsLava(s, p.x, p.y, PLAYER_HALF)) { playerHit(s, ev, 'lava', p.x, p.y); if (s.phase !== 'playing') return ev; }
    // Laser firing (continuous while firing is held, rate-limited).
    if (s.firing) {
      s.fireCooldown -= step;
      let shots = 0;
      while (s.fireCooldown <= 0 && shots < 2 && s.phase === 'playing') {
        fireLaser(s, ev); s.fireCooldown += LASER_COOLDOWN; usedPower += LASER_POWER_COST; shots += 1;
      }
    } else if (s.fireCooldown > 0) s.fireCooldown = Math.max(0, s.fireCooldown - step);
    // Active TNT fuse.
    if (s.tnt) { s.tnt.fuse -= step; if (s.tnt.fuse <= 0) explodeTnt(s, ev); if (s.phase !== 'playing') return ev; }
    // Creatures patrol their lanes and reverse at lane ends.
    for (const u of s.creatures) {
      if (u.state !== 'active') continue;
      const delta = u.dir * u.speed * step;
      if (u.axis === 'h') { u.x += delta; if (u.x >= u.maxPx) { u.x = u.maxPx; u.dir = -1; } else if (u.x <= u.minPx) { u.x = u.minPx; u.dir = 1; } }
      else { u.y += delta; if (u.y >= u.maxPx) { u.y = u.maxPx; u.dir = -1; } else if (u.y <= u.minPx) { u.y = u.minPx; u.dir = 1; } }
      u.wing += step * 9;
    }
    // Creature contact.
    if (p.invuln <= 0) {
      for (const u of s.creatures) { if (u.state === 'active' && dist(p.x, p.y, u.x, u.y) <= CREATURE_CONTACT) { playerHit(s, ev, 'creature', p.x, p.y); break; } }
      if (s.phase !== 'playing') return ev;
    }
    // Passive power drain and exhaustion.
    s.power = Math.max(0, s.power - usedPower);
    if (s.power <= 0) { playerHit(s, ev, 'power', p.x, p.y); if (s.phase !== 'playing') return ev; }
    // Rescue the miner on contact; touching the exit after the rescue clears the room.
    if (!s.miner.rescued && dist(p.x, p.y, s.miner.x, s.miner.y) <= MINER_RADIUS) {
      s.miner.rescued = true; s.score += MINER_POINTS;
      log(s, 'heroe.rescue', { points: MINER_POINTS }, 'good');
      ev.push({ type: 'rescue', points: MINER_POINTS, x: s.miner.x, y: s.miner.y });
    }
    if (s.miner.rescued && dist(p.x, p.y, s.exit.x, s.exit.y) <= EXIT_RADIUS) { finishRoom(s, ev); return ev; }
    for (const b of s.beams) b.life -= step; s.beams = s.beams.filter(b => b.life > 0);
    for (const x of s.explosions) x.life -= step; s.explosions = s.explosions.filter(x => x.life > 0);
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, stage: s.stage, maxStage: s.maxStage, score: s.score, lives: s.lives, time: s.time, won: s.won, reason: s.reason,
      power: s.power, tntSticks: s.tntSticks, tnt: s.tnt ? Object.assign({}, s.tnt) : null, firing: s.firing, fireCooldown: s.fireCooldown, moveX: s.moveX, moveY: s.moveY,
      tiles: s.tiles.map(row => row.slice()), brickHp: s.brickHp.map(row => row.slice()), player: Object.assign({}, s.player), miner: Object.assign({}, s.miner), exit: Object.assign({}, s.exit),
      creatures: s.creatures.map(u => Object.assign({}, u)), beams: s.beams.map(b => Object.assign({}, b)), explosions: s.explosions.map(x => Object.assign({}, x)),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.HeroCore = {
    W, H, HEADER_H, COLS, ROWS, CELL, GRID_X, GRID_Y, PLAYER_HALF, PLAYER_SPEED, BRICK_HP, LASER_COOLDOWN, LASER_POWER_COST, POWER_MAX, POWER_DRAIN,
    TNT_START, TNT_FUSE, TNT_RADIUS, TNT_KILL_RADIUS, CREATURE_CONTACT, MINER_POINTS, CREATURE_POINTS, WALL_POINTS, TNT_LEFTOVER_POINTS,
    ROOM_BONUS, WIN_BONUS, LIFE_BONUS, START_LIVES, INVULN_TIME, MAX_STAGE, STAGES,
    cellCX, cellCY, create, start, update, setMove, setFire, placeTnt, counts
  };
})();
