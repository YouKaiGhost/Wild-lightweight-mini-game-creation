(function () {
  const W = 720, H = 640, HEADER_H = 58, GROUND_Y = 600;
  const PLAYER_HALF = 11, PLAYER_H = 40, RUN_SPEED = 210, JUMP_V = 600, GRAVITY = 1500, START_LIVES = 3, INVULN_TIME = 1.5;
  const KEY_POINTS = 400, GEM_POINTS = 300, ROOM_BONUS = 500, WIN_BONUS = 1200, LIFE_BONUS = 300, MAX_LOG = 30, MAX_ROOMS = 3;
  const ROOM_DEFS = [
    { room: 1, platforms: [{ x: 0, w: 720, y: 600, ground: true }, { x: 70, w: 180, y: 500 }, { x: 330, w: 170, y: 410 }, { x: 560, w: 140, y: 320 }],
      items: [{ id: 'key', kind: 'key', x: 415, y: 390 }, { id: 'gem1', kind: 'gem', x: 150, y: 480 }, { id: 'gem2', kind: 'gem', x: 625, y: 300 }],
      exit: { x: 665, y: 600 }, skulls: [{ x: 250, minX: 240, maxX: 520, y: 600, dir: 1, speed: 75 }], spikes: [] },
    { room: 2, platforms: [{ x: 0, w: 720, y: 600, ground: true }, { x: 70, w: 150, y: 500 }, { x: 300, w: 130, y: 410 }, { x: 500, w: 160, y: 320 }],
      items: [{ id: 'key', kind: 'key', x: 600, y: 300 }, { id: 'gem1', kind: 'gem', x: 140, y: 480 }, { id: 'gem2', kind: 'gem', x: 365, y: 390 }],
      exit: { x: 685, y: 600 }, skulls: [{ x: 360, minX: 305, maxX: 425, y: 410, dir: 1, speed: 80 }, { x: 480, minX: 430, maxX: 620, y: 600, dir: 1, speed: 95 }],
      spikes: [{ x: 300, y: 600, w: 80, h: 18 }] },
    { room: 3, platforms: [{ x: 0, w: 720, y: 600, ground: true }, { x: 70, w: 150, y: 500 }, { x: 290, w: 150, y: 410 }, { x: 500, w: 150, y: 320 }],
      items: [{ id: 'key', kind: 'key', x: 365, y: 390 }, { id: 'gem1', kind: 'gem', x: 140, y: 480 }, { id: 'gem2', kind: 'gem', x: 580, y: 300 }],
      exit: { x: 610, y: 320 }, skulls: [{ x: 330, minX: 295, maxX: 435, y: 410, dir: 1, speed: 85 }, { x: 520, minX: 450, maxX: 640, y: 600, dir: 1, speed: 100 }],
      spikes: [{ x: 260, y: 600, w: 70, h: 18 }] }
  ];
  const TOTAL_GEMS = ROOM_DEFS.reduce((n, r) => n + r.items.filter(i => i.kind === 'gem').length, 0);
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function newPlayer(x, y) { return { x: x || 45, y: y || GROUND_Y, vx: 0, vy: 0, facing: 1, grounded: true, invuln: 0, jumpQueue: 0 }; }
  function platformList(def) { return def.platforms; }
  function supportAt(def, x, y) {
    for (const pl of platformList(def)) if (Math.abs(y - pl.y) < 0.01 && x >= pl.x - 8 && x <= pl.x + pl.w + 8) return pl;
    return null;
  }
  function landingAt(def, x, prevY, newY) {
    let best = null;
    for (const pl of platformList(def)) if (x >= pl.x - 8 && x <= pl.x + pl.w + 8 && prevY <= pl.y && newY >= pl.y) { if (best === null || pl.y < best.y) best = pl; }
    return best;
  }
  function loadRoom(s, n) {
    const def = ROOM_DEFS[n - 1]; s.room = n; s.def = def;
    s.items = def.items.map(it => ({ id: it.id, kind: it.kind, x: it.x, y: it.y, taken: false }));
    s.exit = { x: def.exit.x, y: def.exit.y }; s.skulls = def.skulls.map((e, i) => ({ id: i + 1, x: e.x, y: e.y, minX: e.minX, maxX: e.maxX, dir: e.dir, speed: e.speed }));
    s.spikes = def.spikes.map(e => Object.assign({}, e));
    s.player = newPlayer(45, GROUND_Y); s.hasKey = false; s.exitNotice = 0; s.keyCollected = false;
  }
  function create(seed) {
    const s = { seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', room: 1, maxRooms: MAX_ROOMS, def: ROOM_DEFS[0], score: 0, lives: START_LIVES, time: 0, gems: 0, totalGems: TOTAL_GEMS, won: false, reason: null, hasKey: false, exitNotice: 0, inputDir: null, keyCollected: false, items: [], skulls: [], spikes: [], exit: { x: 0, y: 0 }, player: newPlayer(), log: [] };
    loadRoom(s, 1);
    return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.gems = 0; s.won = false; s.reason = null; s.inputDir = null; s.log = [];
    loadRoom(s, 1);
    log(s, 'montezuma.intro', {}, 'system'); log(s, 'montezuma.roomStart', { room: 1 }, 'system');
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
  function loseLife(s, ev, reason, x, y) {
    s.lives -= 1;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, 'montezuma.hit', { lives: 0 }, 'bad'); log(s, 'montezuma.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'montezuma.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    const px = s.room === 3 ? 45 : 45, py = 600;
    s.player = newPlayer(px, py); s.player.invuln = INVULN_TIME;
    ev.push({ type: 'respawn', x: px, y: py, lives: s.lives });
    return true;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player, def = s.def;
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.jumpQueue > 0) p.jumpQueue = Math.max(0, p.jumpQueue - step);
    if (s.exitNotice > 0) s.exitNotice = Math.max(0, s.exitNotice - step);
    if (s.inputDir) { p.vx = s.inputDir * RUN_SPEED; p.facing = s.inputDir; } else p.vx = 0;
    p.x = clamp(p.x + p.vx * step, 16, W - 16);
    if (p.grounded && !supportAt(def, p.x, p.y)) { p.grounded = false; p.vy = 0; }
    if (p.grounded && p.jumpQueue > 0) { p.vy = -JUMP_V; p.grounded = false; p.jumpQueue = 0; ev.push({ type: 'jump', x: p.x, y: p.y }); }
    if (!p.grounded) {
      const prevY = p.y; p.vy = Math.min(950, p.vy + GRAVITY * step); p.y += p.vy * step;
      const land = landingAt(def, p.x, prevY, p.y);
      if (land) { p.y = land.y; p.vy = 0; p.grounded = true; }
    } else p.vy = 0;
    // rolling skulls
    for (const sk of s.skulls) {
      sk.x += sk.dir * sk.speed * step;
      if (sk.x >= sk.maxX) { sk.x = sk.maxX; sk.dir = -1; } else if (sk.x <= sk.minX) { sk.x = sk.minX; sk.dir = 1; }
    }
    // items
    for (const it of s.items) {
      if (it.taken) continue;
      if (Math.abs(p.x - it.x) <= 24 && it.y >= p.y - 46 && it.y <= p.y + 4) {
        it.taken = true;
        if (it.kind === 'key') {
          s.hasKey = true; s.keyCollected = true; s.score += KEY_POINTS;
          log(s, 'montezuma.key', { points: KEY_POINTS }, 'good');
          ev.push({ type: 'collect', kind: 'key', id: it.id, x: it.x, y: it.y, points: KEY_POINTS });
        } else {
          s.gems += 1; s.score += GEM_POINTS;
          log(s, 'montezuma.gem', { found: s.gems, total: s.totalGems }, 'good');
          ev.push({ type: 'collect', kind: 'gem', id: it.id, x: it.x, y: it.y, points: GEM_POINTS, found: s.gems, total: s.totalGems });
        }
      }
    }
    // hazards
    if (p.invuln <= 0) {
      for (const sp of s.spikes) {
        if (p.y >= sp.y - 16 && p.y <= sp.y + 6 && p.x >= sp.x - 8 && p.x <= sp.x + sp.w + 8) {
          if (!loseLife(s, ev, 'spike', p.x, sp.y - 8)) return ev; return ev;
        }
      }
      for (const sk of s.skulls) {
        if (Math.abs(p.x - sk.x) <= 24 && Math.abs(p.y - sk.y) <= 34) {
          if (!loseLife(s, ev, 'skull', sk.x, sk.y - 16)) return ev; return ev;
        }
      }
    }
    // door
    if (p.grounded && Math.abs(p.y - s.exit.y) < 4 && Math.abs(p.x - s.exit.x) <= 26) {
      if (!s.hasKey) {
        if (s.exitNotice <= 0) { s.exitNotice = 1.5; log(s, 'montezuma.exitLocked', {}, 'system'); ev.push({ type: 'exitLocked', x: s.exit.x, y: s.exit.y - 20 }); }
      } else {
        const cleared = s.room;
        if (cleared < MAX_ROOMS) {
          const bonus = ROOM_BONUS; s.score += bonus;
          log(s, 'montezuma.roomClear', { room: cleared, bonus }, 'good');
          ev.push({ type: 'roomClear', room: cleared, bonus, nextRoom: cleared + 1 });
          loadRoom(s, cleared + 1); s.player.invuln = 0.8;
          log(s, 'montezuma.roomStart', { room: s.room }, 'system'); ev.push({ type: 'roomStart', room: s.room });
        } else {
          const bonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += bonus; s.phase = 'won'; s.won = true; s.reason = 'exit';
          log(s, 'montezuma.matchWon', { score: s.score }, 'good');
          ev.push({ type: 'roomClear', room: cleared, bonus: ROOM_BONUS, nextRoom: null });
          ev.push({ type: 'exit', x: s.exit.x, y: s.exit.y - 24 });
          ev.push({ type: 'matchEnd', won: true, score: s.score, bonus });
        }
        return ev;
      }
    }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, room: s.room, maxRooms: s.maxRooms, def: { room: s.def.room, platforms: s.def.platforms.map(p => Object.assign({}, p)), exit: Object.assign({}, s.def.exit) },
      score: s.score, lives: s.lives, time: s.time, gems: s.gems, totalGems: s.totalGems, won: s.won, reason: s.reason, hasKey: s.hasKey, exitNotice: s.exitNotice, inputDir: s.inputDir, keyCollected: s.keyCollected,
      items: s.items.map(i => Object.assign({}, i)), skulls: s.skulls.map(k => Object.assign({}, k)), spikes: s.spikes.map(k => Object.assign({}, k)), exit: Object.assign({}, s.exit),
      player: Object.assign({}, s.player), log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.MontezumaCore = {
    W, H, HEADER_H, GROUND_Y, PLAYER_HALF, PLAYER_H, RUN_SPEED, JUMP_V, GRAVITY, START_LIVES, INVULN_TIME,
    KEY_POINTS, GEM_POINTS, ROOM_BONUS, WIN_BONUS, LIFE_BONUS, MAX_ROOMS, TOTAL_GEMS, ROOM_DEFS, create, start, setMove, jump, update, counts, supportAt
  };
})();
