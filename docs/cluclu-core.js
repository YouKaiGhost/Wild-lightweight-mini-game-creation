(function () {
  const W = 720, H = 640, HEADER_H = 58, COLS = 11, ROWS = 9, CELL = 52, GRID_X = 74, GRID_Y = 108;
  const STEP_TIME = 0.14, SWING_TIME = 0.14, TURN_BUFFER = 0.85, WAVE_COOLDOWN = 0.5, WAVE_RANGE = 3, STUN_TIME = 4.0;
  const START_LIVES = 3, INVULN_TIME = 1.5, INGOT_POINTS = 100, UNIRA_POINTS = 200, ROOM_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300, MAX_STAGE = 3, MAX_LOG = 30;
  const DIRS = { up: { c: 0, r: -1 }, down: { c: 0, r: 1 }, left: { c: -1, r: 0 }, right: { c: 1, r: 0 } };
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const STAGES = [
    {
      id: 1, key: 'gate', name: 'Coral Gate', timeLimit: 34, start: { c: 1, r: 7, dir: 'right' },
      ingots: [{ c: 4, r: 1 }, { c: 6, r: 1 }, { c: 3, r: 2 }, { c: 7, r: 2 }, { c: 2, r: 3 }, { c: 8, r: 3 }, { c: 5, r: 4 }],
      uniras: [{ c: 9, r: 5, dir: 'left', moveEvery: 0.72 }],
      holes: [{ c: 1, r: 4, openAt: 10 }]
    },
    {
      id: 2, key: 'star', name: 'Star Gallery', timeLimit: 38, start: { c: 1, r: 1, dir: 'down' },
      ingots: [{ c: 2, r: 1 }, { c: 8, r: 1 }, { c: 5, r: 2 }, { c: 4, r: 3 }, { c: 6, r: 3 }, { c: 2, r: 5 }, { c: 8, r: 5 }, { c: 5, r: 6 }],
      uniras: [{ c: 3, r: 4, dir: 'down', moveEvery: 0.64 }, { c: 9, r: 5, dir: 'left', moveEvery: 0.74 }],
      holes: [{ c: 5, r: 4, openAt: 8 }]
    },
    {
      id: 3, key: 'vault', name: 'Pearl Vault', timeLimit: 42, start: { c: 1, r: 7, dir: 'right' },
      ingots: [{ c: 5, r: 2 }, { c: 3, r: 2 }, { c: 7, r: 2 }, { c: 2, r: 3 }, { c: 8, r: 3 }, { c: 3, r: 4 }, { c: 7, r: 4 }, { c: 5, r: 6 }],
      uniras: [{ c: 9, r: 1, dir: 'left', moveEvery: 0.62 }, { c: 9, r: 5, dir: 'up', moveEvery: 0.58 }, { c: 1, r: 5, dir: 'right', moveEvery: 0.72 }],
      holes: [{ c: 1, r: 4, openAt: 0 }, { c: 5, r: 4, openAt: 6 }]
    }
  ];
  function inBounds(c, r) { return c >= 0 && c < COLS && r >= 0 && r < ROWS; }
  function isPost(c, r) { return inBounds(c, r) && c % 2 === 1 && r % 2 === 1; }
  function isLane(c, r) { return inBounds(c, r) && (c % 2 === 1 || r % 2 === 1); }
  function cellX(c) { return GRID_X + c * CELL + CELL / 2; }
  function cellY(r) { return GRID_Y + r * CELL + CELL / 2; }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function findUnira(s, c, r, includeGone) { for (const u of s.uniras) { if (!includeGone && u.state === 'gone') continue; if (u.c === c && u.r === r) return u; } return null; }
  function holeAt(s, c, r, openOnly) { for (const h of s.holes) { if (h.c === c && h.r === r && (!openOnly || h.open)) return h; } return null; }
  function ingotAt(s, c, r) { for (const i of s.ingots) { if (!i.taken && i.c === c && i.r === r) return i; } return null; }
  function loadRoom(s, n, ev, begin) {
    const def = STAGES[n - 1];
    s.stage = n; s.def = def; s.timeLeft = def.timeLimit; s.elapsed = 0;
    s.ingots = def.ingots.map((g, i) => ({ id: i + 1, c: g.c, r: g.r, taken: false, points: INGOT_POINTS }));
    s.uniras = def.uniras.map((u, i) => ({ id: i + 1, c: u.c, r: u.r, homeC: u.c, homeR: u.r, dir: u.dir, homeDir: u.dir, moveEvery: u.moveEvery, moveTimer: 0, state: 'active', stunTimer: 0 }));
    s.holes = def.holes.map((h, i) => ({ id: i + 1, c: h.c, r: h.r, openAt: h.openAt, open: h.openAt <= 0 }));
    s.player = { c: def.start.c, r: def.start.r, dir: def.start.dir, fromC: def.start.c, fromR: def.start.r, moving: false, progress: 0, invuln: 0, swing: 0 };
    s.wantDir = null; s.wantTimer = 0; s.waveCooldown = 0;
    // Sanity: the initial lane target must be free so every room starts moving cleanly.
    const off = DIRS[def.start.dir];
    if (begin === false) return;
    if (!isLane(def.start.c + off.c, def.start.r + off.r) || findUnira(s, def.start.c + off.c, def.start.r + off.r, false) || holeAt(s, def.start.c + off.c, def.start.r + off.r, true)) return;
    advanceStep(s, ev || []);
  }
  function create(seed) {
    const s = {
      seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', stage: 1, maxStage: MAX_STAGE, score: 0, lives: START_LIVES, time: 0, elapsed: 0, timeLeft: 0,
      won: false, reason: null, player: null, wantDir: null, wantTimer: 0, waveCooldown: 0, ingots: [], uniras: [], holes: [], log: []
    };
    loadRoom(s, 1, [], false);
    return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.log = [];
    loadRoom(s, 1, []);
    log(s, 'cluclu.intro', {}, 'system'); log(s, 'cluclu.stageStart', { stage: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setTurn(s, dir) {
    if (s.phase !== 'playing') return false;
    if (!Object.prototype.hasOwnProperty.call(DIRS, dir)) return false;
    s.wantDir = dir; s.wantTimer = TURN_BUFFER; return true;
  }
  function uniraInFront(u, p, maxDist) {
    if (u.c === p.c) {
      if (p.dir === 'up' && u.r < p.r && p.r - u.r <= maxDist) return true;
      if (p.dir === 'down' && u.r > p.r && u.r - p.r <= maxDist) return true;
    }
    if (u.r === p.r) {
      if (p.dir === 'left' && u.c < p.c && p.c - u.c <= maxDist) return true;
      if (p.dir === 'right' && u.c > p.c && u.c - p.c <= maxDist) return true;
    }
    return false;
  }
  function fireWave(s) {
    if (s.phase !== 'playing' || s.waveCooldown > 0) return false;
    s.waveCooldown = WAVE_COOLDOWN;
    const p = s.player, hits = [], cells = [];
    for (let d = 1; d <= WAVE_RANGE; d += 1) cells.push({ c: p.c + DIRS[p.dir].c * d, r: p.r + DIRS[p.dir].r * d });
    for (const u of s.uniras) {
      if (u.state === 'gone') continue;
      if (uniraInFront(u, p, WAVE_RANGE)) { u.state = 'stunned'; u.stunTimer = STUN_TIME; hits.push(u.id); }
    }
    return { type: 'wave', c: p.c, r: p.r, dir: p.dir, cells, hits };
  }
  function playerHit(s, ev, reason, fromC, fromR) {
    s.lives -= 1; const p = s.player; p.moving = false;
    const px = cellX(fromC === undefined ? p.c : fromC), py = cellY(fromR === undefined ? p.r : fromR);
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, 'cluclu.hit', { lives: 0 }, 'bad'); log(s, 'cluclu.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x: px, y: py }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'cluclu.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x: px, y: py });
    resetAfterHit(s, ev); return true;
  }
  function resetAfterHit(s, ev) {
    const def = s.def, p = s.player;
    for (const h of s.holes) h.open = h.openAt <= 0;
    for (const u of s.uniras) { if (u.state === 'gone') continue; u.c = u.homeC; u.r = u.homeR; u.dir = u.homeDir; u.moveTimer = 0; u.state = 'active'; u.stunTimer = 0; }
    s.elapsed = 0; s.timeLeft = def.timeLimit; s.wantDir = null; s.wantTimer = 0; s.waveCooldown = 0;
    p.c = def.start.c; p.r = def.start.r; p.dir = def.start.dir; p.fromC = p.c; p.fromR = p.r; p.moving = false; p.progress = 0; p.invuln = INVULN_TIME; p.swing = 0;
    const sx = def.start.c, sy = def.start.r;
    advanceStep(s, ev);
    ev.push({ type: 'respawn', x: cellX(sx), y: cellY(sy), c: p.c, r: p.r, lives: s.lives });
  }
  function finishRoom(s, ev) {
    const cleared = s.stage, bonus = ROOM_BONUS; s.score += bonus; s.player.moving = false;
    log(s, 'cluclu.stageClear', { stage: cleared, bonus }, 'good');
    ev.push({ type: 'stageClear', stage: cleared, bonus, nextStage: cleared < MAX_STAGE ? cleared + 1 : null });
    if (cleared < MAX_STAGE) {
      loadRoom(s, cleared + 1, ev); s.player.invuln = 0.8;
      log(s, 'cluclu.stageStart', { stage: s.stage }, 'system'); ev.push({ type: 'stageStart', stage: s.stage });
    } else {
      const winBonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += winBonus; s.phase = 'won'; s.won = true; s.reason = 'ingots';
      log(s, 'cluclu.matchWon', { score: s.score }, 'good'); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
    }
  }
  function pushUnira(s, u, dir, ev) {
    const t2c = u.c + DIRS[dir].c, t2r = u.r + DIRS[dir].r;
    const toWall = !isLane(t2c, t2r), intoHole = !toWall && !!holeAt(s, t2c, t2r, true);
    if (toWall || intoHole) {
      u.state = 'gone'; u.stunTimer = 0; u.moveTimer = 0; s.score += UNIRA_POINTS;
      ev.push({ type: 'uniraKO', id: u.id, points: UNIRA_POINTS, c: u.c, r: u.r, wall: toWall, hole: intoHole, x: cellX(u.c), y: cellY(u.r) });
      return true;
    }
    if (findUnira(s, t2c, t2r, false)) return false;
    u.c = t2c; u.r = t2r; u.dir = dir; u.moveTimer = 0;
    ev.push({ type: 'push', id: u.id, c: t2c, r: t2r, dir, x: cellX(t2c), y: cellY(t2r) });
    return true;
  }
  // Advance the player: either begin the next grid step (logical cell changes at once; UI interpolates), or retry after a stall.
  function advanceStep(s, ev) {
    if (s.phase !== 'playing') return;
    const p = s.player;
    if (!p.moving) { p.fromC = p.c; p.fromR = p.r; p.progress = 0; }
    // 1. Turning posts: a buffered direction grabs the post and swings Bubbles to face the new way.
    if (isPost(p.c, p.r) && s.wantDir && s.wantTimer > 0) {
      const from = p.dir, to = s.wantDir;
      s.wantDir = null; s.wantTimer = 0;
      if (to !== from) {
        p.dir = to; p.fromC = p.c; p.fromR = p.r; p.moving = false; p.progress = 0; p.swing = SWING_TIME;
        ev.push({ type: 'turn', c: p.c, r: p.r, from, to });
        return; // hold the post during the swing; update() releases after SWING_TIME
      }
    }
    // 2. Pick the next cell, bouncing at the arena boundary when heading outward.
    let nc = p.c + DIRS[p.dir].c, nr = p.r + DIRS[p.dir].r;
    if (!isLane(nc, nr)) {
      const from = p.dir; p.dir = OPP[p.dir]; nc = p.c + DIRS[p.dir].c; nr = p.r + DIRS[p.dir].r;
      ev.push({ type: 'bounce', c: p.c, r: p.r, from, to: p.dir });
    }
    // 3. Resolve Unira contact/pushing before stepping in.
    let target = findUnira(s, nc, nr, false);
    if (target) {
      if (target.state === 'active') {
        if (p.invuln <= 0) { playerHit(s, ev, 'unira', p.c, p.r); return; }
      } else {
        const pushed = pushUnira(s, target, p.dir, ev);
        if (!pushed) {
          // Another Unira blocks the push: bounce back to the opposite neighbor if it is free.
          p.dir = OPP[p.dir]; ev.push({ type: 'bounce', c: p.c, r: p.r, from: OPP[p.dir], to: p.dir });
          nc = p.c + DIRS[p.dir].c; nr = p.r + DIRS[p.dir].r;
          const other = findUnira(s, nc, nr, false);
          if (other) { p.moving = false; p.progress = 0; return; }
        }
      }
    }
    // 4. Open black holes swallow Bubbles on entry.
    if (holeAt(s, nc, nr, true)) { playerHit(s, ev, 'hole', nc, nr); return; }
    // 5. Commit the step: logical cell moves now, UI animates from fromC/fromR to c/r.
    p.fromC = p.c; p.fromR = p.r; p.c = nc; p.r = nr; p.moving = true; p.progress = 0;
    ev.push({ type: 'step', fromC: p.fromC, fromR: p.fromR, c: p.c, r: p.r, dir: p.dir });
    // 6. Contact with any Unira that slipped into the destination, then ingot pickup.
    const here = findUnira(s, p.c, p.r, false);
    if (here && here.state === 'active' && p.invuln <= 0) { playerHit(s, ev, 'unira', p.fromC, p.fromR); return; }
    const g = ingotAt(s, p.c, p.r);
    if (g) {
      g.taken = true; s.score += g.points;
      const found = s.ingots.filter(i => i.taken).length;
      ev.push({ type: 'ingot', id: g.id, c: g.c, r: g.r, points: g.points, found, total: s.ingots.length, x: cellX(g.c), y: cellY(g.r) });
      if (found === s.ingots.length) finishRoom(s, ev);
    }
  }
  function moveUnira(s, u) {
    if (u.state !== 'active') return;
    let nc = u.c + DIRS[u.dir].c, nr = u.r + DIRS[u.dir].r;
    if (!isLane(nc, nr)) { u.dir = OPP[u.dir]; nc = u.c + DIRS[u.dir].c; nr = u.r + DIRS[u.dir].r; }
    const other = findUnira(s, nc, nr, false);
    if (other && other !== u) { u.dir = OPP[u.dir]; u.moveTimer = 0; return; }
    u.c = nc; u.r = nr;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player;
    s.time += step; s.elapsed += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (s.waveCooldown > 0) s.waveCooldown = Math.max(0, s.waveCooldown - step);
    if (s.wantTimer > 0) { s.wantTimer = Math.max(0, s.wantTimer - step); if (s.wantTimer === 0) s.wantDir = null; }
    // Holes open on their room timer.
    for (const h of s.holes) if (!h.open && s.elapsed >= h.openAt) { h.open = true; ev.push({ type: 'holeOpen', id: h.id, c: h.c, r: h.r, x: cellX(h.c), y: cellY(h.r) }); }
    // Player motion: brief post swings pause movement; otherwise advance cell-to-cell.
    if (p.swing > 0) {
      p.swing = Math.max(0, p.swing - step);
      p.fromC = p.c; p.fromR = p.r; p.progress = 0;
      if (p.swing === 0 && s.phase === 'playing') advanceStep(s, ev);
    } else if (p.moving) {
      p.progress += step;
      if (p.progress >= STEP_TIME) {
        const overflow = p.progress - STEP_TIME; p.progress = 0; p.moving = false;
        advanceStep(s, ev);
        if (s.phase === 'playing' && p.moving) p.progress = Math.min(overflow, STEP_TIME * 0.5);
      }
    } else if (s.phase === 'playing') advanceStep(s, ev);
    if (s.phase !== 'playing') return ev;
    // Unira patrols and stun timers.
    for (const u of s.uniras) {
      if (u.state === 'gone') continue;
      if (u.state === 'stunned') { u.stunTimer -= step; if (u.stunTimer <= 0) { u.stunTimer = 0; u.state = 'active'; u.moveTimer = 0; ev.push({ type: 'uniraWake', id: u.id, c: u.c, r: u.r, x: cellX(u.c), y: cellY(u.r) }); } continue; }
      u.moveTimer += step;
      while (u.moveTimer >= u.moveEvery && u.state === 'active') { u.moveTimer -= u.moveEvery; moveUnira(s, u); }
    }
    // Any active Unira sharing Bubbles's logical cell costs a life once invulnerability is gone.
    if (p.invuln <= 0) {
      const shared = findUnira(s, p.c, p.r, false);
      if (shared && shared.state === 'active') { if (!playerHit(s, ev, 'unira', p.fromC, p.fromR)) return ev; }
    }
    s.timeLeft = Math.max(0, s.timeLeft - step);
    if (s.timeLeft <= 0) { playerHit(s, ev, 'time', p.c, p.r); return ev; }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, stage: s.stage, maxStage: s.maxStage, score: s.score, lives: s.lives, time: s.time, elapsed: s.elapsed, timeLeft: s.timeLeft, won: s.won, reason: s.reason,
      wantDir: s.wantDir, wantTimer: s.wantTimer, waveCooldown: s.waveCooldown,
      player: Object.assign({}, s.player), ingots: s.ingots.map(g => Object.assign({}, g)), uniras: s.uniras.map(u => Object.assign({}, u)), holes: s.holes.map(h => Object.assign({}, h)),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.CluCluCore = {
    W, H, HEADER_H, COLS, ROWS, CELL, GRID_X, GRID_Y, STEP_TIME, SWING_TIME, TURN_BUFFER, WAVE_COOLDOWN, WAVE_RANGE, STUN_TIME, START_LIVES, INVULN_TIME,
    INGOT_POINTS, UNIRA_POINTS, ROOM_BONUS, WIN_BONUS, LIFE_BONUS, MAX_STAGE, DIRS, STAGES,
    cellX, cellY, isPost, isLane, create, start, update, setTurn, fireWave, counts
  };
})();
