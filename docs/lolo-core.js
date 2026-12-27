(function () {
  const W = 720, H = 640, HEADER_H = 58, COLS = 11, ROWS = 9, CELL = 52, GRID_X = 74, GRID_Y = 108;
  const STEP_TIME = 0.14, START_LIVES = 3, INVULN_TIME = 1.5, CAST_COOLDOWN = 0.28;
  const SHOTS_PER_SPECIAL = 2, MAX_SHOTS = 6, HEART_POINTS = 100, ROOM_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300;
  const EGG_TIME = 6.0, RESPAWN_TIME = 4.0, MAX_STAGE = 3, MAX_LOG = 30;
  const DIRS = { up: { dc: 0, dr: -1 }, down: { dc: 0, dr: 1 }, left: { dc: -1, dr: 0 }, right: { dc: 1, dr: 0 } };
  const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const STAGES = [
    {
      id: 1, key: 'gate',
      map: [
        '###########',
        '#L...#..H.#',
        '#....#....#',
        '#....#..H.#',
        '#....#....#',
        '#....#....#',
        '#....B....#',
        '#S...#...C#',
        '###########'
      ],
      enemies: [{ c: 7, r: 3, dir: 'left', type: 'imp', moveEvery: 0.55 }]
    },
    {
      id: 2, key: 'vault',
      map: [
        '###########',
        '#L...#...H#',
        '#.##.#.#..#',
        '#....#.#H.#',
        '#....B....#',
        '#.##.#.#..#',
        '#.S..#....#',
        '#H..##..C.#',
        '###########'
      ],
      enemies: [{ c: 2, r: 3, dir: 'right', type: 'goblin', moveEvery: 0.5 }, { c: 8, r: 6, dir: 'left', type: 'shade', moveEvery: 0.48 }]
    },
    {
      id: 3, key: 'chamber',
      map: [
        '###########',
        '#L...#..H.#',
        '#.##.#.##.#',
        '#....B..H.#',
        '#.##.#.##.#',
        '#.S..#..H.#',
        '#....#.B..#',
        '#H..##..C.#',
        '###########'
      ],
      enemies: [{ c: 7, r: 3, dir: 'right', type: 'imp', moveEvery: 0.46 }, { c: 3, r: 6, dir: 'left', type: 'goblin', moveEvery: 0.5 }, { c: 8, r: 1, dir: 'left', type: 'shade', moveEvery: 0.46 }]
    }
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function cellX(c) { return GRID_X + c * CELL + CELL / 2; }
  function cellY(r) { return GRID_Y + r * CELL + CELL / 2; }
  function loadRoom(s, n) {
    const def = STAGES[n - 1];
    s.stage = n; s.def = def; s.walls = def.map.map(row => row.split('').map(ch => ch === '#'));
    s.blocks = []; s.hearts = []; s.start = { c: 1, r: 1 }; s.chest = { c: 9, r: 7 };
    let hi = 0, bi = 0;
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const ch = def.map[r][c];
        if (ch === 'L') s.start = { c, r };
        else if (ch === 'B') { bi += 1; s.blocks.push({ id: bi, c, r, homeC: c, homeR: r }); }
        else if (ch === 'H' || ch === 'S') { hi += 1; s.hearts.push({ id: hi, c, r, special: ch === 'S', taken: false }); }
        else if (ch === 'C') s.chest = { c, r };
      }
    }
    s.player = { c: s.start.c, r: s.start.r, facing: 'down', invuln: 0 }; s.moveDir = null; s.moveTimer = 0; s.castQueue = 0; s.castCooldown = 0;
    s.shots = 0; s.heartsCollected = 0; s.totalHearts = s.hearts.length; s.chestOpen = false;
    s.enemies = def.enemies.map((e, i) => ({ id: i + 1, type: e.type, c: e.c, r: e.r, homeC: e.c, homeR: e.r, dir: e.dir, homeDir: e.dir, moveEvery: e.moveEvery, moveTimer: e.moveEvery * 0.7, state: 'active', eggTimer: 0, respawnTimer: 0 }));
  }
  function create(seed) {
    const s = {
      seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', stage: 1, maxStage: MAX_STAGE, score: 0, lives: START_LIVES, time: 0,
      won: false, reason: null, moveDir: null, moveTimer: 0, castQueue: 0, castCooldown: 0, shots: 0, heartsCollected: 0, totalHearts: 0, chestOpen: false,
      walls: [], blocks: [], hearts: [], start: { c: 1, r: 1 }, chest: { c: 9, r: 7 }, player: null, enemies: [], log: []
    };
    loadRoom(s, 1); return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.log = [];
    loadRoom(s, 1);
    log(s, 'lolo.intro', {}, 'system'); log(s, 'lolo.stageStart', { stage: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    if (s.phase !== 'playing') return false;
    if (dir === null || dir === undefined) dir = null;
    if (dir !== null && !DIRS[dir]) return false;
    if (s.moveDir !== dir) { s.moveDir = dir; s.moveTimer = 0; }
    return true;
  }
  function cast(s) { if (s.phase !== 'playing') return false; s.castQueue = 0.12; return true; }
  function wallAt(s, c, r) { return c < 0 || c >= COLS || r < 0 || r >= ROWS || s.walls[r][c]; }
  function blockAt(s, c, r) { return s.blocks.find(b => b.c === c && b.r === r) || null; }
  function enemyAt(s, c, r, state) { return s.enemies.find(e => e.c === c && e.r === r && (!state || e.state === state)) || null; }
  function heartAt(s, c, r) { return s.hearts.find(h => !h.taken && h.c === c && h.r === r) || null; }
  function chestAt(s, c, r) { return s.chest.c === c && s.chest.r === r; }
  function resetAfterHit(s) {
    s.player = { c: s.start.c, r: s.start.r, facing: 'down', invuln: INVULN_TIME };
    s.moveDir = null; s.moveTimer = 0; s.castQueue = 0; s.castCooldown = 0;
    s.blocks.forEach(b => { b.c = b.homeC; b.r = b.homeR; });
    s.enemies.forEach(e => { e.c = e.homeC; e.r = e.homeR; e.dir = e.homeDir; e.moveTimer = e.moveEvery * 0.7; e.state = 'active'; e.eggTimer = 0; e.respawnTimer = 0; });
  }
  function playerHit(s, ev, x, y) {
    s.lives -= 1;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = 'enemy';
      log(s, 'lolo.hit', { lives: 0 }, 'bad'); log(s, 'lolo.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', lives: 0, x, y }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason: 'enemy' });
      return false;
    }
    log(s, 'lolo.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', lives: s.lives, x, y });
    resetAfterHit(s); ev.push({ type: 'respawn', x: cellX(s.player.c), y: cellY(s.player.r), lives: s.lives }); return true;
  }
  function finishRoom(s, ev) {
    const cleared = s.stage, bonus = ROOM_BONUS; s.score += bonus;
    log(s, 'lolo.stageClear', { stage: cleared, bonus }, 'good');
    ev.push({ type: 'stageClear', stage: cleared, bonus, nextStage: cleared < MAX_STAGE ? cleared + 1 : null });
    if (cleared < MAX_STAGE) {
      loadRoom(s, cleared + 1); s.player.invuln = 0.8;
      log(s, 'lolo.stageStart', { stage: s.stage }, 'system'); ev.push({ type: 'stageStart', stage: s.stage });
    } else {
      const winBonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += winBonus; s.phase = 'won'; s.won = true; s.reason = 'jewel';
      log(s, 'lolo.matchWon', { score: s.score }, 'good'); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
    }
  }
  function canObjectMoveTo(s, c, r) {
    if (wallAt(s, c, r)) return false;
    if (chestAt(s, c, r)) return false;
    if (blockAt(s, c, r)) return false;
    if (enemyAt(s, c, r, 'egg') || enemyAt(s, c, r, 'active')) return false;
    if (heartAt(s, c, r)) return false;
    return true;
  }
  function attemptStep(s, ev) {
    const d = DIRS[s.moveDir]; if (!d) return false;
    const nc = s.player.c + d.dc, nr = s.player.r + d.dr;
    if (wallAt(s, nc, nr)) return false;
    if (chestAt(s, nc, nr) && !s.chestOpen) return false;
    if (enemyAt(s, nc, nr, 'active')) return false;
    const block = blockAt(s, nc, nr), egg = enemyAt(s, nc, nr, 'egg');
    if (block || egg) {
      const pc = nc + d.dc, pr = nr + d.dr;
      if (!canObjectMoveTo(s, pc, pr)) return false;
      const obj = block || egg; obj.c = pc; obj.r = pr;
      ev.push({ type: 'push', kind: block ? 'block' : 'egg', id: obj.id, c: pc, r: pr });
    }
    s.player.c = nc; s.player.r = nr; ev.push({ type: 'step', c: nc, r: nr });
    const heart = heartAt(s, nc, nr);
    if (heart) {
      heart.taken = true; s.heartsCollected += 1; s.score += HEART_POINTS;
      if (heart.special) s.shots = Math.min(MAX_SHOTS, s.shots + SHOTS_PER_SPECIAL);
      ev.push({ type: 'heart', id: heart.id, special: heart.special, points: HEART_POINTS, shots: s.shots, found: s.heartsCollected, total: s.totalHearts, c: nc, r: nr });
      if (s.heartsCollected >= s.totalHearts && !s.chestOpen) { s.chestOpen = true; ev.push({ type: 'chestOpen', c: s.chest.c, r: s.chest.r }); }
    }
    if (chestAt(s, nc, nr) && s.chestOpen) { finishRoom(s, ev); return 'room'; }
    return 'move';
  }
  function fireMagic(s, ev) {
    s.shots -= 1; s.castQueue = 0; s.castCooldown = CAST_COOLDOWN;
    const dirName = s.player.facing, d = DIRS[dirName];
    let c = s.player.c + d.dc, r = s.player.r + d.dr, hit = null;
    while (!wallAt(s, c, r)) {
      const active = enemyAt(s, c, r, 'active'), egg = enemyAt(s, c, r, 'egg');
      if (active) { hit = { e: active, kind: 'active' }; break; }
      if (egg) { hit = { e: egg, kind: 'egg' }; break; }
      if (blockAt(s, c, r) || chestAt(s, c, r)) break;
      c += d.dc; r += d.dr;
    }
    const origin = { c: s.player.c, r: s.player.r };
    ev.push({ type: 'cast', dir: dirName, from: origin, to: hit ? { c: hit.e.c, r: hit.e.r } : { c: clamp(c, 0, COLS - 1), r: clamp(r, 0, ROWS - 1) }, hit: hit ? hit.kind : null, id: hit ? hit.e.id : null, shots: s.shots });
    if (hit) {
      if (hit.kind === 'active') { hit.e.state = 'egg'; hit.e.eggTimer = EGG_TIME; hit.e.respawnTimer = 0; ev.push({ type: 'egg', id: hit.e.id, c: hit.e.c, r: hit.e.r, timer: EGG_TIME }); }
      else { hit.e.state = 'gone'; hit.e.eggTimer = 0; hit.e.respawnTimer = RESPAWN_TIME; ev.push({ type: 'blast', id: hit.e.id, c: hit.e.c, r: hit.e.r, timer: RESPAWN_TIME }); }
    }
  }
  function enemyMove(s, ev, e) {
    const d = DIRS[e.dir];
    const nc = e.c + d.dc, nr = e.r + d.dr;
    const blocked = wallAt(s, nc, nr) || chestAt(s, nc, nr) || blockAt(s, nc, nr) || enemyAt(s, nc, nr, 'active') || enemyAt(s, nc, nr, 'egg');
    if (blocked) { e.dir = OPPOSITE[e.dir]; e.moveTimer = e.moveEvery * 0.55; return false; }
    e.c = nc; e.r = nr; e.moveTimer = e.moveEvery;
    if (s.player.c === nc && s.player.r === nr && s.player.invuln <= 0) { playerHit(s, ev, cellX(nc), cellY(nr)); return true; }
    return false;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [];
    s.time += step;
    if (s.player.invuln > 0) s.player.invuln = Math.max(0, s.player.invuln - step);
    if (s.castCooldown > 0) s.castCooldown = Math.max(0, s.castCooldown - step);
    if (s.moveTimer > 0) s.moveTimer = Math.max(0, s.moveTimer - step);
    if (s.castQueue > 0) s.castQueue = Math.max(0, s.castQueue - step);
    if (s.moveDir) {
      s.player.facing = s.moveDir;
      if (s.moveTimer <= 0) {
        const res = attemptStep(s, ev);
        if (res === 'room') return ev;
        s.moveTimer = res === 'move' ? STEP_TIME : 0;
      }
    }
    if (s.castQueue > 0) {
      if (s.castCooldown <= 0 && s.shots > 0) fireMagic(s, ev);
      else s.castQueue = 0;
    }
    for (const e of s.enemies) {
      if (e.state === 'egg') {
        e.eggTimer -= step;
        if (e.eggTimer <= 0) { e.state = 'active'; e.eggTimer = 0; e.moveTimer = Math.min(e.moveEvery * 0.55, 0.25); ev.push({ type: 'revert', id: e.id, c: e.c, r: e.r }); }
      } else if (e.state === 'gone') {
        e.respawnTimer -= step;
        if (e.respawnTimer <= 0) {
          const blocked = blockAt(s, e.homeC, e.homeR) || enemyAt(s, e.homeC, e.homeR, 'active') || enemyAt(s, e.homeC, e.homeR, 'egg') || (s.player.c === e.homeC && s.player.r === e.homeR);
          if (!blocked) { e.state = 'active'; e.c = e.homeC; e.r = e.homeR; e.dir = e.homeDir; e.moveTimer = 0.25; e.respawnTimer = 0; ev.push({ type: 'respawnEnemy', id: e.id, c: e.c, r: e.r }); }
          else e.respawnTimer = 0.2;
        }
      }
    }
    for (const e of s.enemies) {
      if (e.state !== 'active') continue;
      e.moveTimer -= step;
      if (e.moveTimer <= 0) {
        if (enemyMove(s, ev, e)) return ev;
      }
    }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, stage: s.stage, maxStage: s.maxStage, score: s.score, lives: s.lives, time: s.time, won: s.won, reason: s.reason,
      moveDir: s.moveDir, moveTimer: s.moveTimer, castQueue: s.castQueue, castCooldown: s.castCooldown, shots: s.shots,
      heartsCollected: s.heartsCollected, totalHearts: s.totalHearts, chestOpen: s.chestOpen,
      walls: s.walls.map(row => row.slice()), blocks: s.blocks.map(b => Object.assign({}, b)), hearts: s.hearts.map(h => Object.assign({}, h)),
      start: Object.assign({}, s.start), chest: Object.assign({}, s.chest), player: Object.assign({}, s.player), enemies: s.enemies.map(e => Object.assign({}, e)),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.LoloCore = {
    W, H, HEADER_H, COLS, ROWS, CELL, GRID_X, GRID_Y, STEP_TIME, START_LIVES, INVULN_TIME, CAST_COOLDOWN, SHOTS_PER_SPECIAL, MAX_SHOTS,
    HEART_POINTS, ROOM_BONUS, WIN_BONUS, LIFE_BONUS, EGG_TIME, RESPAWN_TIME, MAX_STAGE, DIRS, STAGES, cellX, cellY, create, start, update, setMove, cast, counts
  };
})();
