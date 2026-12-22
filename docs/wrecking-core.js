(function () {
  const W = 720, H = 640, HEADER_H = 58, FLOORS = [600, 480, 360, 240], START_X = 80, START_Y = 600;
  const PLAYER_HALF = 11, PLAYER_H = 36, RUN_SPEED = 200, CLIMB_SPEED = 170, SWING_COOLDOWN = 0.25, SWING_TIME = 0.2, SWING_REACH = 30;
  const START_LIVES = 3, INVULN_TIME = 1.5, BRICK_POINTS = 100, ENEMY_POINTS = 200, STAGE_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300, MAX_STAGE = 3, MAX_LOG = 30;
  const STAGES = [
    { stage: 1, start: { x: 80, y: 600 },
      ladders: [{ id: 1, x: 180, yTop: 480, yBottom: 600 }, { id: 2, x: 500, yTop: 360, yBottom: 480 }, { id: 3, x: 260, yTop: 240, yBottom: 360 }],
      bricks: [{ x: 320, y: 582 }, { x: 400, y: 462 }, { x: 620, y: 462 }, { x: 360, y: 342 }, { x: 540, y: 342 }, { x: 120, y: 222 }],
      enemies: [{ x: 300, y: 480, minX: 240, maxX: 620, dir: 1, speed: 60 }] },
    { stage: 2, start: { x: 80, y: 600 },
      ladders: [{ id: 1, x: 560, yTop: 480, yBottom: 600 }, { id: 2, x: 180, yTop: 360, yBottom: 480 }, { id: 3, x: 440, yTop: 240, yBottom: 360 }],
      bricks: [{ x: 280, y: 582 }, { x: 660, y: 582 }, { x: 360, y: 462 }, { x: 600, y: 462 }, { x: 280, y: 342 }, { x: 560, y: 342 }, { x: 180, y: 222 }, { x: 520, y: 222 }],
      enemies: [{ x: 320, y: 600, minX: 200, maxX: 640, dir: 1, speed: 75 }, { x: 420, y: 360, minX: 220, maxX: 600, dir: -1, speed: 70 }] },
    { stage: 3, start: { x: 80, y: 600 },
      ladders: [{ id: 1, x: 120, yTop: 480, yBottom: 600 }, { id: 2, x: 620, yTop: 360, yBottom: 480 }, { id: 3, x: 300, yTop: 240, yBottom: 360 }],
      bricks: [{ x: 260, y: 582 }, { x: 460, y: 582 }, { x: 240, y: 462 }, { x: 520, y: 462 }, { x: 140, y: 342 }, { x: 420, y: 342 }, { x: 640, y: 342 }, { x: 240, y: 222 }, { x: 420, y: 222 }, { x: 600, y: 222 }],
      enemies: [{ x: 300, y: 480, minX: 150, maxX: 600, dir: 1, speed: 80 }, { x: 360, y: 240, minX: 200, maxX: 640, dir: -1, speed: 75 }] }
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function newPlayer(x, y) { return { x, y, vx: 0, vy: 0, facing: 1, grounded: true, climbing: false, ladderId: null, invuln: 0, cooldown: 0, swing: 0 }; }
  function loadStage(s, n) {
    const def = STAGES[n - 1]; s.stage = n; s.def = def;
    s.ladders = def.ladders.map(l => Object.assign({}, l));
    s.bricks = def.bricks.map((b, i) => ({ id: i + 1, x: b.x, y: b.y, broken: false }));
    s.enemies = def.enemies.map((e, i) => ({ id: i + 1, x: e.x, y: e.y, minX: e.minX, maxX: e.maxX, dir: e.dir, speed: e.speed, alive: true }));
    s.player = newPlayer(def.start.x, def.start.y); s.totalBricks = s.bricks.length; s.bricksLeft = s.bricks.length;
  }
  function create(seed) {
    const s = { seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', stage: 1, maxStage: MAX_STAGE, def: STAGES[0], score: 0, lives: START_LIVES, time: 0, won: false, reason: null, inputDir: null, ladders: [], bricks: [], enemies: [], totalBricks: 0, bricksLeft: 0, player: newPlayer(80, 600), log: [] };
    loadStage(s, 1); return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.inputDir = null; s.log = []; loadStage(s, 1);
    log(s, 'wrecking.intro', {}, 'system'); log(s, 'wrecking.stageStart', { stage: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    if (!s.player) return false;
    if (dir === 'left' || dir === 'right') { s.inputDir = dir; s.player.facing = dir === 'left' ? -1 : 1; return true; }
    if (dir === 'up' || dir === 'down') { s.inputDir = dir; return true; }
    if (dir === null || dir === undefined) { s.inputDir = null; return true; }
    return false;
  }
  function loseLife(s, ev, reason, x, y) {
    s.lives -= 1;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, 'wrecking.hit', { lives: 0 }, 'bad'); log(s, 'wrecking.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'wrecking.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    s.player = newPlayer(s.def.start.x, s.def.start.y); s.player.invuln = INVULN_TIME;
    ev.push({ type: 'respawn', x: s.player.x, y: s.player.y, lives: s.lives });
    return true;
  }
  function finishStage(s, ev) {
    const cleared = s.stage, bonus = STAGE_BONUS; s.score += bonus;
    log(s, 'wrecking.stageClear', { stage: cleared, bonus }, 'good'); ev.push({ type: 'stageClear', stage: cleared, bonus, nextStage: cleared < MAX_STAGE ? cleared + 1 : null });
    if (cleared < MAX_STAGE) {
      loadStage(s, cleared + 1); s.player.invuln = 0.8;
      log(s, 'wrecking.stageStart', { stage: s.stage }, 'system'); ev.push({ type: 'stageStart', stage: s.stage });
    } else {
      const winBonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += winBonus; s.phase = 'won'; s.won = true; s.reason = 'clear';
      log(s, 'wrecking.matchWon', { score: s.score }, 'good'); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
    }
  }
  function swing(s) {
    if (s.phase !== 'playing' || !s.player || s.player.cooldown > 0) return [];
    const p = s.player, ev = []; p.cooldown = SWING_COOLDOWN; p.swing = SWING_TIME;
    const tx = p.x + p.facing * SWING_REACH, ty = p.y - 22; ev.push({ type: 'hammer', x: tx, y: ty, facing: p.facing });
    let brick = null, bd = 1e9;
    for (const b of s.bricks) { if (b.broken) continue; const dx = Math.abs(b.x - tx), dy = Math.abs(b.y - ty); if (dx <= 38 && dy <= 44 && dx + dy < bd) { bd = dx + dy; brick = b; } }
    if (brick) {
      brick.broken = true; s.bricksLeft -= 1; s.score += BRICK_POINTS; ev.push({ type: 'breakBrick', id: brick.id, x: brick.x, y: brick.y, points: BRICK_POINTS, left: s.bricksLeft });
      if (s.bricksLeft <= 0) finishStage(s, ev);
      return ev;
    }
    let enemy = null, ed = 1e9;
    for (const e of s.enemies) { if (!e.alive) continue; const dx = Math.abs(e.x - tx), dy = Math.abs(e.y - ty); if (dx <= 40 && dy <= 44 && dx + dy < ed) { ed = dx + dy; enemy = e; } }
    if (enemy) { enemy.alive = false; s.score += ENEMY_POINTS; ev.push({ type: 'killEnemy', id: enemy.id, x: enemy.x, y: enemy.y, points: ENEMY_POINTS }); }
    return ev;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player, dir = s.inputDir;
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - step);
    if (p.swing > 0) p.swing = Math.max(0, p.swing - step);
    if (p.climbing) {
      const l = s.ladders.find(x => x.id === p.ladderId);
      if (!l) { p.climbing = false; p.grounded = true; }
      else if (dir === 'up' || dir === 'down') { p.y = clamp(p.y + (dir === 'up' ? -1 : 1) * CLIMB_SPEED * step, l.yTop, l.yBottom); if (p.y === l.yTop || p.y === l.yBottom) { p.climbing = false; p.grounded = true; p.ladderId = null; } }
      else if (dir === 'left' || dir === 'right') { if (FLOORS.includes(p.y)) { p.climbing = false; p.grounded = true; p.ladderId = null; } }
    } else {
      if (dir === 'left' || dir === 'right') { p.x = clamp(p.x + (dir === 'left' ? -1 : 1) * RUN_SPEED * step, 16, W - 16); p.vx = dir === 'left' ? -RUN_SPEED : RUN_SPEED; }
      else { p.vx = 0; if (dir === 'up' || dir === 'down') {
        const l = s.ladders.find(x => Math.abs(x.x - p.x) <= 16 && ((dir === 'up' && x.yBottom === p.y) || (dir === 'down' && x.yTop === p.y)));
        if (l) { p.x = l.x; p.climbing = true; p.grounded = false; p.ladderId = l.id; }
      } }
    }
    for (const e of s.enemies) { if (!e.alive) continue; e.x += e.dir * e.speed * step; if (e.x >= e.maxX) { e.x = e.maxX; e.dir = -1; } else if (e.x <= e.minX) { e.x = e.minX; e.dir = 1; } }
    if (!p.climbing && p.invuln <= 0) for (const e of s.enemies) { if (!e.alive) continue; if (Math.abs(p.x - e.x) <= 22 && Math.abs(p.y - e.y) <= 32) { if (!loseLife(s, ev, 'enemy', e.x, e.y - 16)) return ev; return ev; } }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, stage: s.stage, maxStage: s.maxStage, def: { stage: s.def.stage, start: Object.assign({}, s.def.start) }, score: s.score, lives: s.lives, time: s.time, won: s.won, reason: s.reason, inputDir: s.inputDir,
      ladders: s.ladders.map(l => Object.assign({}, l)), bricks: s.bricks.map(b => Object.assign({}, b)), enemies: s.enemies.map(e => Object.assign({}, e)), totalBricks: s.totalBricks, bricksLeft: s.bricksLeft, player: Object.assign({}, s.player),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.WreckingCore = {
    W, H, HEADER_H, FLOORS, START_X, START_Y, PLAYER_HALF, PLAYER_H, RUN_SPEED, CLIMB_SPEED, SWING_COOLDOWN, SWING_TIME, SWING_REACH, START_LIVES, INVULN_TIME, BRICK_POINTS, ENEMY_POINTS, STAGE_BONUS, WIN_BONUS, LIFE_BONUS, MAX_STAGE, STAGES,
    create, start, setMove, swing, update, counts, FLOORS_UNUSED: FLOORS
  };
})();
