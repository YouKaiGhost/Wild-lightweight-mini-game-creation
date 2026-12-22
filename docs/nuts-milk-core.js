(function () {
  const W = 720, H = 640, HEADER_H = 58, GROUND_Y = 600, START_X = 50;
  const PLAYER_HALF = 11, PLAYER_H = 38, RUN_SPEED = 210, JUMP_V = 600, GRAVITY = 1500, START_LIVES = 3, INVULN_TIME = 1.5;
  const ITEM_POINTS = 200, STAGE_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300, MAX_STAGE = 3, ITEMS_PER_STAGE = 4, MAX_LOG = 30;
  const STAGES = [
    { stage: 1, theme: 'meadow', start: { x: 50, y: 600 },
      platforms: [{ x: 0, w: 720, y: 600, ground: true }, { x: 80, w: 180, y: 490 }, { x: 340, w: 180, y: 490 }, { x: 580, w: 110, y: 490 }, { x: 180, w: 180, y: 380 }, { x: 450, w: 180, y: 380 }],
      items: [{ x: 170, y: 470 }, { x: 430, y: 470 }, { x: 270, y: 360 }, { x: 540, y: 360 }],
      enemies: [{ x: 300, minX: 220, maxX: 560, y: 600, dir: 1, speed: 70 }] },
    { stage: 2, theme: 'orchard', start: { x: 50, y: 600 },
      platforms: [{ x: 0, w: 720, y: 600, ground: true }, { x: 60, w: 150, y: 490 }, { x: 280, w: 150, y: 490 }, { x: 510, w: 160, y: 490 }, { x: 120, w: 170, y: 380 }, { x: 360, w: 170, y: 380 }],
      items: [{ x: 130, y: 470 }, { x: 350, y: 470 }, { x: 430, y: 360 }, { x: 580, y: 470 }],
      enemies: [{ x: 260, minX: 160, maxX: 600, y: 600, dir: 1, speed: 80 }, { x: 560, minX: 520, maxX: 650, y: 490, dir: -1, speed: 65 }] },
    { stage: 3, theme: 'meadow', start: { x: 50, y: 600 },
      platforms: [{ x: 0, w: 720, y: 600, ground: true }, { x: 80, w: 160, y: 490 }, { x: 310, w: 160, y: 490 }, { x: 540, w: 140, y: 490 }, { x: 180, w: 170, y: 380 }, { x: 440, w: 170, y: 380 }],
      items: [{ x: 160, y: 470 }, { x: 390, y: 470 }, { x: 610, y: 470 }, { x: 520, y: 360 }],
      enemies: [{ x: 280, minX: 150, maxX: 600, y: 600, dir: 1, speed: 85 }, { x: 250, minX: 190, maxX: 340, y: 380, dir: 1, speed: 70 }] }
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function newPlayer(x, y) { return { x: x === undefined ? START_X : x, y: y === undefined ? GROUND_Y : y, vx: 0, vy: 0, facing: 1, grounded: true, invuln: 0, jumpQueue: 0 }; }
  function loadStage(s, n) {
    const def = STAGES[n - 1]; s.stage = n; s.def = def; s.theme = def.theme;
    s.platforms = def.platforms.map(p => Object.assign({}, p));
    s.items = def.items.map((it, i) => ({ id: i + 1, x: it.x, y: it.y, taken: false }));
    s.enemies = def.enemies.map((e, i) => ({ id: i + 1, x: e.x, y: e.y, minX: e.minX, maxX: e.maxX, dir: e.dir, speed: e.speed, alive: true }));
    s.player = newPlayer(def.start.x, def.start.y); s.collected = 0; s.totalItems = s.items.length;
  }
  function create(seed) {
    const s = { seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', stage: 1, maxStage: MAX_STAGE, theme: 'meadow', def: STAGES[0], score: 0, lives: START_LIVES, time: 0, collected: 0, totalItems: ITEMS_PER_STAGE, won: false, reason: null, inputDir: null, platforms: [], items: [], enemies: [], player: newPlayer(), log: [] };
    loadStage(s, 1); return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.inputDir = null; s.log = []; loadStage(s, 1);
    log(s, 'nutsmilk.intro', {}, 'system'); log(s, 'nutsmilk.stageStart', { stage: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    if (!s.player) return false;
    if (dir === 'left') { s.inputDir = -1; s.player.facing = -1; return true; }
    if (dir === 'right') { s.inputDir = 1; s.player.facing = 1; return true; }
    if (dir === null || dir === undefined) { s.inputDir = null; return true; }
    return false;
  }
  function jump(s) { if (s.phase !== 'playing' || !s.player) return false; s.player.jumpQueue = 0.13; return true; }
  function supportAt(platforms, x, y) { for (const pl of platforms) if (Math.abs(y - pl.y) < 0.01 && x >= pl.x - 8 && x <= pl.x + pl.w + 8) return pl; return null; }
  function landingAt(platforms, x, prevY, newY) { let best = null; for (const pl of platforms) if (x >= pl.x - 8 && x <= pl.x + pl.w + 8 && prevY <= pl.y && newY >= pl.y) { if (best === null || pl.y < best.y) best = pl; } return best; }
  function loseLife(s, ev, reason, x, y) {
    s.lives -= 1;
    if (s.lives <= 0) { s.phase = 'lost'; s.won = false; s.reason = reason; log(s, 'nutsmilk.hit', { lives: 0 }, 'bad'); log(s, 'nutsmilk.matchLost', { score: s.score }, 'bad'); ev.push({ type: 'hit', reason, lives: 0, x, y }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason }); return false; }
    log(s, 'nutsmilk.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    s.player = newPlayer(s.def.start.x, s.def.start.y); s.player.invuln = INVULN_TIME; ev.push({ type: 'respawn', x: s.player.x, y: s.player.y, lives: s.lives }); return true;
  }
  function finishStage(s, ev) {
    const cleared = s.stage, bonus = STAGE_BONUS; s.score += bonus; log(s, 'nutsmilk.stageClear', { stage: cleared, bonus }, 'good'); ev.push({ type: 'stageClear', stage: cleared, bonus, nextStage: cleared < MAX_STAGE ? cleared + 1 : null });
    if (cleared < MAX_STAGE) { loadStage(s, cleared + 1); s.player.invuln = 0.8; log(s, 'nutsmilk.stageStart', { stage: s.stage }, 'system'); ev.push({ type: 'stageStart', stage: s.stage }); }
    else { const winBonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += winBonus; s.phase = 'won'; s.won = true; s.reason = 'clear'; log(s, 'nutsmilk.matchWon', { score: s.score }, 'good'); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus }); }
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player;
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.jumpQueue > 0) p.jumpQueue = Math.max(0, p.jumpQueue - step);
    if (s.inputDir) { p.vx = s.inputDir * RUN_SPEED; p.facing = s.inputDir; } else p.vx = 0;
    p.x = clamp(p.x + p.vx * step, 16, W - 16);
    if (p.grounded && !supportAt(s.platforms, p.x, p.y)) { p.grounded = false; p.vy = 0; }
    if (p.grounded && p.jumpQueue > 0) { p.vy = -JUMP_V; p.grounded = false; p.jumpQueue = 0; ev.push({ type: 'jump', x: p.x, y: p.y }); }
    if (!p.grounded) { const prevY = p.y; p.vy = Math.min(900, p.vy + GRAVITY * step); p.y += p.vy * step; const land = landingAt(s.platforms, p.x, prevY, p.y); if (land) { p.y = land.y; p.vy = 0; p.grounded = true; } } else p.vy = 0;
    for (const e of s.enemies) { if (!e.alive) continue; e.x += e.dir * e.speed * step; if (e.x >= e.maxX) { e.x = e.maxX; e.dir = -1; } else if (e.x <= e.minX) { e.x = e.minX; e.dir = 1; } }
    for (const it of s.items) { if (it.taken) continue; if (Math.abs(p.x - it.x) <= 24 && it.y >= p.y - 46 && it.y <= p.y - 8) { it.taken = true; s.collected += 1; s.score += ITEM_POINTS; ev.push({ type: 'collect', id: it.id, x: it.x, y: it.y, points: ITEM_POINTS, found: s.collected, total: s.totalItems }); } }
    if (p.invuln <= 0) for (const e of s.enemies) { if (!e.alive) continue; if (Math.abs(p.x - e.x) <= 22 && Math.abs(p.y - e.y) <= 32) { if (!loseLife(s, ev, 'enemy', e.x, e.y - 18)) return ev; return ev; } }
    if (s.collected >= s.totalItems) { finishStage(s, ev); return ev; }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, stage: s.stage, maxStage: s.maxStage, theme: s.theme, def: { stage: s.def.stage, theme: s.def.theme, start: Object.assign({}, s.def.start) }, score: s.score, lives: s.lives, time: s.time, collected: s.collected, totalItems: s.totalItems, won: s.won, reason: s.reason, inputDir: s.inputDir,
      platforms: s.platforms.map(p => Object.assign({}, p)), items: s.items.map(i => Object.assign({}, i)), enemies: s.enemies.map(e => Object.assign({}, e)), player: Object.assign({}, s.player), log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.NutsMilkCore = {
    W, H, HEADER_H, GROUND_Y, START_X, PLAYER_HALF, PLAYER_H, RUN_SPEED, JUMP_V, GRAVITY, START_LIVES, INVULN_TIME, ITEM_POINTS, STAGE_BONUS, WIN_BONUS, LIFE_BONUS, MAX_STAGE, ITEMS_PER_STAGE, STAGES,
    create, start, setMove, jump, update, counts, supportAt
  };
})();
