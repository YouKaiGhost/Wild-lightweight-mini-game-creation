(function () {
  const W = 720, H = 640, HEADER_H = 58, GROUND_Y = 600, PLAYER_X = 170;
  const JUMP_V = 520, GRAVITY = 1400, START_LIVES = 3, INVULN_TIME = 1.5, PASS_POINTS = 100, STAGE_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300, MAX_STAGE = 3, FIRE_RADIUS = 16, FIRE_CENTER_Y = 584, MAX_LOG = 30;
  const STAGES = [
    { stage: 1, speed: 170, length: 1480, obstacles: [{ type: 'pit', x: 330, w: 60 }, { type: 'fire', x: 650, w: 32, roll: 45 }, { type: 'pit', x: 900, w: 64 }, { type: 'fire', x: 1400, w: 32, roll: 45 }] },
    { stage: 2, speed: 190, length: 1700, obstacles: [{ type: 'pit', x: 340, w: 64 }, { type: 'fire', x: 640, w: 32, roll: 55 }, { type: 'pit', x: 860, w: 70 }, { type: 'fire', x: 1320, w: 32, roll: 55 }, { type: 'fire', x: 1560, w: 32, roll: 55 }, { type: 'pit', x: 1480, w: 76 }] },
    { stage: 3, speed: 215, length: 1880, obstacles: [{ type: 'pit', x: 360, w: 68 }, { type: 'fire', x: 730, w: 32, roll: 60 }, { type: 'pit', x: 900, w: 72 }, { type: 'fire', x: 1400, w: 32, roll: 60 }, { type: 'fire', x: 1650, w: 32, roll: 60 }, { type: 'pit', x: 1540, w: 76 }] }
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function newPlayer() { return { x: PLAYER_X, y: GROUND_Y, vy: 0, grounded: true, invuln: 0, jumpQueue: 0 }; }
  function loadStage(s, n) {
    const def = STAGES[n - 1]; s.stage = n; s.def = def; s.speed = def.speed; s.stageLength = def.length;
    s.obstacles = def.obstacles.map((o, i) => ({ id: i + 1, type: o.type, x: o.x, w: o.w, baseX: o.x, roll: o.roll || 0, passed: false }));
    s.bellX = def.length; s.scroll = 0; s.player = newPlayer(); s.passedCount = 0;
  }
  function create(seed) {
    const s = { seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', stage: 1, maxStage: MAX_STAGE, score: 0, lives: START_LIVES, time: 0, scroll: 0, stageLength: 0, speed: 0, passedCount: 0, won: false, reason: null, inputDir: null, obstacles: [], bellX: 0, player: newPlayer(), log: [] };
    loadStage(s, 1); return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.inputDir = null; s.log = []; loadStage(s, 1);
    log(s, 'hunchback.intro', {}, 'system'); log(s, 'hunchback.stageStart', { stage: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function jump(s) { if (s.phase !== 'playing' || !s.player) return false; s.player.jumpQueue = 0.13; return true; }
  function setMove(s, dir) { return dir === 'right' || dir === null || dir === undefined; }
  function loseLife(s, ev, reason, x, y) {
    s.lives -= 1;
    if (s.lives <= 0) { s.phase = 'lost'; s.won = false; s.reason = reason; log(s, 'hunchback.hit', { lives: 0 }, 'bad'); log(s, 'hunchback.matchLost', { score: s.score }, 'bad'); ev.push({ type: 'hit', reason, lives: 0, x, y }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason }); return false; }
    log(s, 'hunchback.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    s.scroll = 0; s.passedCount = 0; s.bellX = s.def.length; s.obstacles.forEach(o => { o.x = o.baseX; o.passed = false; }); s.player = newPlayer(); s.player.invuln = INVULN_TIME;
    ev.push({ type: 'respawn', x: PLAYER_X, y: GROUND_Y, lives: s.lives }); return true;
  }
  function finishStage(s, ev) {
    const cleared = s.stage, bonus = STAGE_BONUS; s.score += bonus; log(s, 'hunchback.stageClear', { stage: cleared, bonus }, 'good'); ev.push({ type: 'stageClear', stage: cleared, bonus, nextStage: cleared < MAX_STAGE ? cleared + 1 : null });
    if (cleared < MAX_STAGE) { loadStage(s, cleared + 1); s.player.invuln = 0.8; log(s, 'hunchback.stageStart', { stage: s.stage }, 'system'); ev.push({ type: 'stageStart', stage: s.stage }); }
    else { const winBonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += winBonus; s.phase = 'won'; s.won = true; s.reason = 'bell'; log(s, 'hunchback.matchWon', { score: s.score }, 'good'); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus }); }
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player;
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.jumpQueue > 0) p.jumpQueue = Math.max(0, p.jumpQueue - step);
    s.scroll += s.speed * step;
    for (const o of s.obstacles) if (o.type === 'fire') o.x -= o.roll * step;
    if (p.grounded && p.jumpQueue > 0) { p.vy = -JUMP_V; p.grounded = false; p.jumpQueue = 0; ev.push({ type: 'jump', x: PLAYER_X, y: p.y }); }
    if (!p.grounded) { p.vy += GRAVITY * step; p.y += p.vy * step; if (p.y >= GROUND_Y) { p.y = GROUND_Y; p.vy = 0; p.grounded = true; } } else p.vy = 0;
    for (const o of s.obstacles) {
      if (o.passed) continue; const sx = o.x - s.scroll;
      if (o.type === 'pit') { if (sx + o.w < PLAYER_X - 60) { o.passed = true; s.passedCount += 1; s.score += PASS_POINTS; ev.push({ type: 'pass', id: o.id, points: PASS_POINTS, x: PLAYER_X - 40, y: 560 }); } }
      else { if (sx < PLAYER_X - 80) { o.passed = true; s.passedCount += 1; s.score += PASS_POINTS; ev.push({ type: 'pass', id: o.id, points: PASS_POINTS, x: PLAYER_X - 40, y: 560 }); } }
    }
    if (p.invuln <= 0) {
      for (const o of s.obstacles) {
        const sx = o.x - s.scroll;
        if (o.type === 'pit') { if (p.y >= GROUND_Y - 1 && sx <= PLAYER_X + 8 && sx + o.w >= PLAYER_X - 8) { if (!loseLife(s, ev, 'pit', PLAYER_X, GROUND_Y)) return ev; return ev; } }
        else if (Math.abs(sx - PLAYER_X) < 22 + FIRE_RADIUS - 6 && p.y > FIRE_CENTER_Y - 14) { if (!loseLife(s, ev, 'fire', PLAYER_X, FIRE_CENTER_Y)) return ev; return ev; }
      }
    }
    if (s.bellX - s.scroll <= PLAYER_X + 22) { finishStage(s, ev); return ev; }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, stage: s.stage, maxStage: s.maxStage, score: s.score, lives: s.lives, time: s.time, scroll: s.scroll, stageLength: s.stageLength, speed: s.speed, passedCount: s.passedCount, won: s.won, reason: s.reason, inputDir: s.inputDir,
      obstacles: s.obstacles.map(o => Object.assign({}, o)), bellX: s.bellX, player: Object.assign({}, s.player), log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.HunchbackCore = {
    W, H, HEADER_H, GROUND_Y, PLAYER_X, JUMP_V, GRAVITY, START_LIVES, INVULN_TIME, PASS_POINTS, STAGE_BONUS, WIN_BONUS, LIFE_BONUS, MAX_STAGE, FIRE_RADIUS, FIRE_CENTER_Y, STAGES,
    create, start, jump, setMove, update, counts
  };
})();
