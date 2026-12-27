(function () {
  const W = 720, H = 640, HEADER_H = 58, START_LIVES = 3, INVULN_TIME = 1.5;
  const MOVE_SPEED = 185, JUMP_V = 600, GRAVITY = 1400, FALL_LIMIT = H + 40;
  const CAST_SPEED = 470, CAST_LIFE = 0.42, CAST_COOLDOWN = 0.32;
  const PUSH_SPEED = 90, FALL_VX = 100, CAKE_TIMER = 6.0, CAKE_HP = 2, CAKE_HALF = 19, CAKE_HEIGHT = 32;
  const PLAYER_HALF = 14, PLAYER_HEIGHT = 44, ENEMY_HALF = 15, ENEMY_HEIGHT = 36;
  const SQUASH_POINTS = 300, CAKE_FALL_POINTS = 300, CAKE_BREAK_POINTS = 100, ROUND_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300, MAX_STAGE = 3, MAX_LOG = 30;
  const STAGES = [
    {
      id: 1, key: 'candy', start: { x: 140, y: 570 },
      platforms: [{ x: 40, w: 260, y: 570 }, { x: 420, w: 260, y: 570 }, { x: 110, w: 250, y: 460 }, { x: 470, w: 180, y: 460 }, { x: 250, w: 250, y: 350 }],
      enemies: [
        { plat: 2, x: 220, dir: 1, speed: 40, minX: 190, maxX: 336, type: 'goblin' },
        { plat: 2, x: 310, dir: -1, speed: 42, minX: 230, maxX: 340, type: 'goblin' }
      ]
    },
    {
      id: 2, key: 'frosting', start: { x: 430, y: 570 },
      platforms: [{ x: 30, w: 220, y: 570 }, { x: 340, w: 160, y: 570 }, { x: 620, w: 90, y: 570 }, { x: 80, w: 200, y: 460 }, { x: 380, w: 180, y: 460 }, { x: 230, w: 240, y: 350 }],
      enemies: [
        { plat: 3, x: 210, dir: 1, speed: 42, minX: 190, maxX: 260, type: 'imp' },
        { plat: 4, x: 505, dir: 1, speed: 36, minX: 486, maxX: 524, type: 'imp' },
        { plat: 5, x: 450, dir: 1, speed: 30, minX: 440, maxX: 458, type: 'wizard' }
      ]
    },
    {
      id: 3, key: 'bakery', start: { x: 150, y: 570 },
      platforms: [{ x: 40, w: 200, y: 570 }, { x: 360, w: 160, y: 570 }, { x: 640, w: 70, y: 570 }, { x: 90, w: 210, y: 460 }, { x: 400, w: 180, y: 460 }, { x: 160, w: 380, y: 350 }],
      enemies: [
        { plat: 3, x: 205, dir: 1, speed: 48, minX: 190, maxX: 250, type: 'imp' },
        { plat: 4, x: 550, dir: 1, speed: 20, minX: 548, maxX: 556, type: 'imp' },
        { plat: 5, x: 350, dir: 1, speed: 48, minX: 330, maxX: 400, type: 'goblin' },
        { plat: 5, x: 470, dir: -1, speed: 50, minX: 430, maxX: 490, type: 'goblin' }
      ]
    }
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function makePlayer(def) { return { x: def.start.x, y: def.start.y, vx: 0, vy: 0, grounded: true, facing: 1, invuln: 0, jumpQueue: 0 }; }
  function loadRound(s, n) {
    const def = STAGES[n - 1];
    s.stage = n; s.def = def; s.platforms = def.platforms.map(p => ({ x: p.x, w: p.w, y: p.y }));
    s.player = makePlayer(def); s.bolt = null; s.moveDir = 0; s.castQueue = 0; s.castCooldown = 0;
    s.enemies = def.enemies.map((e, i) => ({
      id: i + 1, type: e.type, state: 'active', plat: e.plat, homePlat: e.plat, x: e.x, y: def.platforms[e.plat].y,
      startX: e.x, startDir: e.dir, dir: e.dir, speed: e.speed, minX: e.minX, maxX: e.maxX, homeMinX: e.minX, homeMaxX: e.maxX,
      hp: 0, cakeTimer: 0, falling: false, vx: 0, vy: 0, movingPush: false, combo: 0
    }));
  }
  function create(seed) {
    const s = {
      seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', stage: 1, maxStage: MAX_STAGE, score: 0, lives: START_LIVES, time: 0,
      won: false, reason: null, moveDir: 0, castQueue: 0, castCooldown: 0, player: null, bolt: null, platforms: [], enemies: [], log: []
    };
    loadRound(s, 1); return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.log = [];
    loadRound(s, 1);
    log(s, 'fairyland.intro', {}, 'system'); log(s, 'fairyland.stageStart', { stage: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    if (s.phase !== 'playing') return false;
    if (dir === null || dir === undefined) dir = 0;
    if (dir !== -1 && dir !== 0 && dir !== 1) return false;
    s.moveDir = dir; return true;
  }
  function jump(s) { if (s.phase !== 'playing') return false; s.player.jumpQueue = 0.12; return true; }
  function cast(s) { if (s.phase !== 'playing') return false; s.castQueue = 0.12; return true; }
  function platformIndexAt(s, y, x) {
    for (let i = 0; i < s.platforms.length; i += 1) { const seg = s.platforms[i]; if (Math.abs(seg.y - y) < 0.01 && x >= seg.x && x <= seg.x + seg.w) return i; }
    return -1;
  }
  function playerHits(s, ev, reason, x, y) {
    s.lives -= 1;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, 'fairyland.hit', { lives: 0 }, 'bad'); log(s, 'fairyland.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'fairyland.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    s.player = makePlayer(s.def); s.player.invuln = INVULN_TIME; s.player.x = s.def.start.x; s.player.y = s.def.start.y;
    s.moveDir = 0; s.castQueue = 0; s.castCooldown = 0; s.bolt = null;
    for (const e of s.enemies) {
      if (e.state === 'dead') continue;
      e.state = 'active'; e.plat = e.homePlat; e.y = s.platforms[e.homePlat].y; e.x = e.startX; e.dir = e.startDir;
      e.minX = e.homeMinX; e.maxX = e.homeMaxX; e.hp = 0; e.cakeTimer = 0; e.falling = false; e.vx = 0; e.vy = 0; e.movingPush = false; e.combo = 0;
    }
    ev.push({ type: 'respawn', x: s.player.x, y: s.player.y, lives: s.lives }); return true;
  }
  function finishRound(s, ev) {
    const cleared = s.stage, bonus = ROUND_BONUS; s.score += bonus;
    log(s, 'fairyland.stageClear', { stage: cleared, bonus }, 'good');
    ev.push({ type: 'stageClear', stage: cleared, bonus, nextStage: cleared < MAX_STAGE ? cleared + 1 : null });
    if (cleared < MAX_STAGE) {
      loadRound(s, cleared + 1); s.player.invuln = 0.8;
      log(s, 'fairyland.stageStart', { stage: s.stage }, 'system'); ev.push({ type: 'stageStart', stage: s.stage });
    } else {
      const winBonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += winBonus; s.phase = 'won'; s.won = true; s.reason = 'round';
      log(s, 'fairyland.matchWon', { score: s.score }, 'good'); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
    }
  }
  function squash(s, cake, other, ev) {
    other.state = 'dead'; cake.combo = (cake.combo || 0) + 1;
    const points = SQUASH_POINTS * Math.pow(2, cake.combo - 1); s.score += points;
    ev.push({ type: 'squash', points, combo: cake.combo, x: other.x, y: other.y, id: other.id });
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player, platforms = s.platforms;
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (s.castCooldown > 0) s.castCooldown = Math.max(0, s.castCooldown - step);
    if (p.jumpQueue > 0) p.jumpQueue = Math.max(0, p.jumpQueue - step);
    if (s.castQueue > 0) s.castQueue = Math.max(0, s.castQueue - step);
    for (const e of s.enemies) if (e.state === 'cake') e.movingPush = false;
    if (p.grounded && p.jumpQueue > 0) { p.vy = -JUMP_V; p.grounded = false; p.jumpQueue = 0; ev.push({ type: 'jump', x: p.x, y: p.y }); }
    if (s.moveDir !== 0) p.facing = s.moveDir;
    let platIdx = p.grounded ? platformIndexAt(s, p.y, p.x) : -1;
    if (p.grounded && platIdx < 0) { p.grounded = false; p.vy = 0; }
    if (s.moveDir !== 0) {
      const dir = s.moveDir; let nextX = p.x + dir * MOVE_SPEED * step, pushCake = null;
      if (p.grounded) {
        let limit = dir > 0 ? Infinity : -Infinity;
        for (const e of s.enemies) {
          if (e.state !== 'cake' || e.falling || e.plat !== platIdx) continue;
          if (dir > 0) { const lx = e.x - (PLAYER_HALF + CAKE_HALF); if (p.x <= lx + 0.5 && nextX > lx && lx < limit) { limit = lx; pushCake = e; } }
          else { const rx = e.x + (PLAYER_HALF + CAKE_HALF); if (p.x >= rx - 0.5 && nextX < rx && rx > limit) { limit = rx; pushCake = e; } }
        }
        if (pushCake) { nextX = limit; pushCake.x = clamp(pushCake.x + dir * PUSH_SPEED * step, 18, W - 18); pushCake.movingPush = true; }
      }
      p.x = clamp(nextX, PLAYER_HALF, W - PLAYER_HALF);
      if (p.grounded) { const seg = platforms[platIdx]; if (pushCake) { if ((dir > 0 && pushCake.x > seg.x + seg.w) || (dir < 0 && pushCake.x < seg.x)) { pushCake.falling = true; pushCake.vx = dir * FALL_VX; pushCake.vy = 0; } } if (p.x < seg.x || p.x > seg.x + seg.w) { p.grounded = false; p.vy = 0; } }
    }
    if (!p.grounded) {
      const prevY = p.y; p.vy += GRAVITY * step; p.y += p.vy * step;
      if (p.vy >= 0) {
        let landIdx = -1;
        for (let i = 0; i < platforms.length; i += 1) { const seg = platforms[i]; if (p.x < seg.x || p.x > seg.x + seg.w) continue; if (prevY <= seg.y + 0.001 && p.y >= seg.y) { if (landIdx < 0 || seg.y < platforms[landIdx].y) landIdx = i; } }
        if (landIdx >= 0) { p.y = platforms[landIdx].y; p.vy = 0; p.grounded = true; ev.push({ type: 'land', x: p.x, y: p.y }); }
      }
      if (p.y > FALL_LIMIT) { playerHits(s, ev, 'fall', p.x, H - 20); return ev; }
    }
    if (s.castQueue > 0 && !s.bolt && s.castCooldown <= 0) {
      s.bolt = { x: p.x + p.facing * 22, y: p.y - 26, vx: p.facing * CAST_SPEED, dir: p.facing, life: CAST_LIFE };
      s.castQueue = 0; s.castCooldown = CAST_COOLDOWN; ev.push({ type: 'cast', x: s.bolt.x, y: s.bolt.y, dir: p.facing });
    }
    if (s.bolt) {
      const b = s.bolt; b.x += b.vx * step; b.life -= step;
      const hits = [];
      for (const e of s.enemies) {
        if (e.state === 'active' && Math.abs(e.x - b.x) < 26 && Math.abs((e.y - ENEMY_HEIGHT / 2) - b.y) < 32) hits.push({ e, d: Math.abs(e.x - b.x) });
        else if (e.state === 'cake' && !e.falling && Math.abs(e.x - b.x) < CAKE_HALF + 8 && Math.abs((e.y - CAKE_HEIGHT / 2) - b.y) < 30) hits.push({ e, d: Math.abs(e.x - b.x) });
      }
      hits.sort((a, c) => a.d - c.d);
      if (hits.length) {
        const e = hits[0].e;
        if (e.state === 'active') {
          e.state = 'cake'; e.hp = CAKE_HP; e.cakeTimer = CAKE_TIMER; e.falling = false; e.vx = 0; e.vy = 0; e.movingPush = false; e.combo = 0;
          ev.push({ type: 'transform', x: e.x, y: e.y, id: e.id, plat: e.plat });
        } else {
          e.hp -= 1;
          if (e.hp <= 0) { e.state = 'dead'; s.score += CAKE_BREAK_POINTS; ev.push({ type: 'cakeBreak', x: e.x, y: e.y, points: CAKE_BREAK_POINTS, id: e.id }); }
          else ev.push({ type: 'crack', x: e.x, y: e.y, hp: e.hp, id: e.id });
        }
        s.bolt = null;
      } else if (b.life <= 0 || b.x < -20 || b.x > W + 20) s.bolt = null;
    }
    for (const e of s.enemies) {
      if (e.state !== 'cake') continue;
      if (e.falling) {
        const prevY = e.y; e.vy += GRAVITY * 0.8 * step; e.y += e.vy * step; e.x += e.vx * step;
        for (const o of s.enemies) {
          if (o.state !== 'active') continue;
          if (Math.abs(o.x - e.x) < ENEMY_HALF + CAKE_HALF - 4 && e.y > o.y - ENEMY_HEIGHT - 6 && e.y - CAKE_HEIGHT < o.y + 6) squash(s, e, o, ev);
        }
        let landedNow = false;
        if (e.vy > 0) {
          let landIdx = -1;
          for (let i = 0; i < platforms.length; i += 1) { const seg = platforms[i]; if (e.x < seg.x || e.x > seg.x + seg.w) continue; if (prevY <= seg.y + 0.001 && e.y >= seg.y) { if (landIdx < 0 || seg.y < platforms[landIdx].y) landIdx = i; } }
          if (landIdx >= 0) { e.y = platforms[landIdx].y; e.vy = 0; e.vx = 0; e.falling = false; e.plat = landIdx; e.movingPush = false; e.combo = 0; landedNow = true; ev.push({ type: 'cakeLand', x: e.x, y: e.y }); }
        }
        if (e.state === 'cake' && !landedNow) {
          if (e.y > H + 40 || e.x < -40 || e.x > W + 40) { e.state = 'dead'; s.score += CAKE_FALL_POINTS; ev.push({ type: 'cakeOut', x: clamp(e.x, 24, W - 24), y: H - 10, points: CAKE_FALL_POINTS, id: e.id }); }
          else if (p.invuln <= 0 && Math.abs(p.x - e.x) < PLAYER_HALF + CAKE_HALF - 4 && e.y > p.y - PLAYER_HEIGHT - 6 && e.y - CAKE_HEIGHT < p.y + 6) { playerHits(s, ev, 'cake', e.x, e.y); return ev; }
        }
      } else {
        if (e.movingPush) {
          for (const o of s.enemies) { if (o.state !== 'active') continue; if (Math.abs(o.x - e.x) < ENEMY_HALF + CAKE_HALF - 4 && Math.abs(o.y - e.y) < 20) squash(s, e, o, ev); }
        }
        e.cakeTimer -= step;
        if (e.cakeTimer <= 0) {
          const seg = platforms[e.plat];
          e.state = 'active'; e.x = clamp(e.x, seg.x + 22, seg.x + seg.w - 22); e.minX = seg.x + 20; e.maxX = seg.x + seg.w - 20;
          e.dir = e.dir || 1; e.y = seg.y; e.homePlat = e.plat; e.startX = e.x; e.startDir = e.dir; e.homeMinX = e.minX; e.homeMaxX = e.maxX;
          e.falling = false; e.hp = 0; e.cakeTimer = 0; e.vx = 0; e.vy = 0; e.movingPush = false; e.combo = 0;
          ev.push({ type: 'revert', x: e.x, y: e.y, id: e.id });
        }
      }
    }
    for (const e of s.enemies) {
      if (e.state !== 'active') continue;
      let nx = e.x + e.dir * e.speed * step;
      if (nx > e.maxX) { nx = e.maxX; e.dir = -1; } else if (nx < e.minX) { nx = e.minX; e.dir = 1; }
      let blocked = false;
      for (const c of s.enemies) { if (c.state !== 'cake' || c.falling) continue; if (c.plat !== e.plat) continue; if (Math.abs(nx - c.x) < ENEMY_HALF + CAKE_HALF - 2) { blocked = true; break; } }
      if (blocked) e.dir = -e.dir; else e.x = nx;
      if (p.invuln <= 0 && Math.abs(p.x - e.x) < PLAYER_HALF + ENEMY_HALF - 2 && Math.abs(p.y - e.y) < 38) { playerHits(s, ev, 'enemy', e.x, e.y - 18); return ev; }
    }
    if (s.enemies.every(e => e.state === 'dead')) { finishRound(s, ev); return ev; }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, stage: s.stage, maxStage: s.maxStage, score: s.score, lives: s.lives, time: s.time, won: s.won, reason: s.reason,
      moveDir: s.moveDir, castQueue: s.castQueue, castCooldown: s.castCooldown, player: Object.assign({}, s.player),
      bolt: s.bolt ? Object.assign({}, s.bolt) : null, platforms: s.platforms.map(p => ({ x: p.x, w: p.w, y: p.y })),
      enemies: s.enemies.map(e => Object.assign({}, e)), log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.FairylandCore = {
    W, H, HEADER_H, START_LIVES, INVULN_TIME, MOVE_SPEED, JUMP_V, GRAVITY, CAST_SPEED, CAST_LIFE, CAST_COOLDOWN, PUSH_SPEED,
    CAKE_TIMER, CAKE_HP, FALL_VX, CAKE_HALF, CAKE_HEIGHT, PLAYER_HALF, PLAYER_HEIGHT, ENEMY_HALF, ENEMY_HEIGHT, SQUASH_POINTS, CAKE_FALL_POINTS, CAKE_BREAK_POINTS,
    ROUND_BONUS, WIN_BONUS, LIFE_BONUS, MAX_STAGE, STAGES, create, start, update, setMove, jump, cast, counts
  };
})();
