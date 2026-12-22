(function () {
  const W = 720, H = 640, HEADER_H = 58, OX = 60, OY = 100, T = 40, COLS = 15, ROWS = 12;
  const START_X = OX + 1 * T + T / 2, START_Y = OY + 10 * T;
  const PLAYER_HALF = 10, PLAYER_H = 34, RUN_SPEED = 200, JUMP_V = 600, GRAVITY = 1500, START_LIVES = 3, INVULN_TIME = 1.5;
  const MAX_BLOCKS = 3, BLOCK_COOLDOWN = 0.16, KEY_POINTS = 400, GEM_POINTS = 300, ROOM_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300, MAX_LOG = 30, MAX_ROOMS = 3, TOTAL_GEMS = 3;
  const ROOM_DEFS = [
    { room: 1, map: [
      '###############', '#.............#', '#.............#', '#.............#', '#.............#',
      '#.......K.....#', '#.....####....#', '#.............#', '#.............#', '#..........G.E#',
      '#####.....#####', '#####.....#####'
    ], enemies: [{ minCol: 10, maxCol: 13, row: 10, dir: 1, speed: 70 }] },
    { room: 2, map: [
      '###############', '#.............#', '#.............#', '#.............#', '#.............#',
      '#......K......#', '#....####.....#', '#.............#', '#.............#', '#..........G.E#',
      '####.....######', '####.....######'
    ], enemies: [{ minCol: 10, maxCol: 13, row: 10, dir: 1, speed: 80 }] },
    { room: 3, map: [
      '###############', '#.............#', '#.............#', '#.............#', '#.............#',
      '#.....K.G.....#', '#....#####....#', '#.............#', '#.............#', '#............E#',
      '###......######', '###......######'
    ], enemies: [{ minCol: 10, maxCol: 13, row: 10, dir: 1, speed: 90 }, { minCol: 4, maxCol: 8, row: 6, dir: 1, speed: 60 }] }
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function cellX(c) { return OX + c * T; }
  function cellY(r) { return OY + r * T; }
  function cellCenterX(c) { return OX + c * T + T / 2; }
  function cellCenterY(r) { return OY + r * T + T / 2; }
  function solidCell(s, c, r) { if (c < 0 || c >= COLS || r < 0) return true; if (r >= ROWS) return false; const ch = s.grid[r][c]; return ch === '#' || ch === 'M'; }
  function newPlayer() { return { x: START_X, y: START_Y, vx: 0, vy: 0, facing: 1, grounded: true, invuln: 0, jumpQueue: 0, cooldown: 0 }; }
  function loadRoom(s, n) {
    const def = ROOM_DEFS[n - 1]; s.room = n; s.def = def;
    s.grid = def.map.map(row => row.split(''));
    s.enemies = def.enemies.map((e, i) => ({ id: i + 1, x: cellCenterX(e.minCol), y: cellY(e.row), minX: cellCenterX(e.minCol), maxX: cellCenterX(e.maxCol), row: e.row, dir: e.dir, speed: e.speed }));
    s.blocks = []; s.nextBlockId = 1; s.player = newPlayer(); s.hasKey = false; s.exitNotice = 0; s.cooldownNotice = 0;
  }
  function create(seed) {
    const s = { seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', room: 1, maxRooms: MAX_ROOMS, def: ROOM_DEFS[0], grid: [], score: 0, lives: START_LIVES, time: 0, gems: 0, totalGems: TOTAL_GEMS, won: false, reason: null, hasKey: false, exitNotice: 0, inputDir: null, enemies: [], blocks: [], nextBlockId: 1, player: newPlayer(), log: [] };
    loadRoom(s, 1);
    return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.gems = 0; s.won = false; s.reason = null; s.inputDir = null; s.log = [];
    loadRoom(s, 1);
    log(s, 'solomon.intro', {}, 'system'); log(s, 'solomon.roomStart', { room: 1 }, 'system');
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
  function horizontalOverlap(s, c, y) { const x0 = cellX(c), x1 = x0 + T; const a = s.player; return a.x + PLAYER_HALF >= x0 - 0.01 && a.x - PLAYER_HALF <= x1 + 0.01; }
  function supported(s, y) {
    const p = s.player, footRow = Math.floor((y + 1 - OY) / T);
    if (footRow < 0 || footRow >= ROWS) return false;
    const base = Math.floor((p.x - OX) / T);
    for (let c = base - 1; c <= base + 1; c += 1) {
      if (c < 0 || c >= COLS) continue;
      if (!solidCell(s, c, footRow)) continue;
      const top = cellY(footRow);
      if (p.x + PLAYER_HALF + 2 >= cellX(c) && p.x - PLAYER_HALF - 2 <= cellX(c) + T) return true;
    }
    return false;
  }
  function bodyRows(s) { const p = s.player; return [Math.floor((p.y - PLAYER_H - OY) / T), Math.floor((p.y - 1 - OY) / T)]; }
  function overlapExit(s) {
    const p = s.player, top = p.y - PLAYER_H + 4, bottom = p.y - 2;
    const r0 = Math.floor((top - OY) / T), r1 = Math.floor((bottom - OY) / T), c0 = Math.floor((p.x - PLAYER_HALF + 3 - OX) / T), c1 = Math.floor((p.x + PLAYER_HALF - 3 - OX) / T);
    for (let r = r0; r <= r1; r += 1) for (let c = c0; c <= c1; c += 1) if (r >= 0 && r < ROWS && c >= 0 && c < COLS && s.grid[r][c] === 'E') return { c, r };
    return null;
  }
  function loseLife(s, ev, reason, x, y) {
    s.lives -= 1;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, 'solomon.hit', { lives: 0 }, 'bad'); log(s, 'solomon.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'solomon.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    for (const b of s.blocks) if (s.grid[b.row][b.col] === 'M') s.grid[b.row][b.col] = '.';
    s.blocks = []; s.player = newPlayer(); s.player.invuln = INVULN_TIME;
    ev.push({ type: 'respawn', x: START_X, y: START_Y, lives: s.lives });
    return true;
  }
  function frontCol(s) {
    const p = s.player, baseCol = Math.floor((p.x - OX) / T);
    let base = baseCol;
    if (p.grounded) {
      const footRow = Math.floor((p.y + 1 - OY) / T);
      if (footRow >= 0 && footRow < ROWS) {
        let best = null, bestOverlap = 0;
        for (let c = baseCol - 1; c <= baseCol + 1; c += 1) {
          if (c < 0 || c >= COLS || !solidCell(s, c, footRow)) continue;
          const ov = Math.min(p.x + PLAYER_HALF, cellX(c) + T) - Math.max(p.x - PLAYER_HALF, cellX(c));
          if (ov > bestOverlap || (c === baseCol && ov >= 0)) { best = c; bestOverlap = ov; }
        }
        if (best !== null) {
          if (p.facing > 0 && best < baseCol) base = best;
          else if (p.facing < 0 && best > baseCol) base = best;
        }
      }
    }
    return base + p.facing;
  }
  function blockTarget(s) {
    const p = s.player, bodyRow = Math.floor((p.y - 2 - OY) / T), col = frontCol(s);
    if (col < 0 || col >= COLS || bodyRow < 0 || bodyRow >= ROWS) return null;
    const cx = cellX(col), cy = cellY(bodyRow);
    const overlaps = p.x + PLAYER_HALF > cx + 1 && p.x - PLAYER_HALF < cx + T - 1 && p.y > cy + 1 && p.y - PLAYER_H < cy + T - 1;
    return { col, row: bodyRow, overlap: overlaps, cx };
  }
  function makeBlock(s) {
    if (s.phase !== 'playing' || !s.player) return [];
    const p = s.player; if (p.cooldown > 0) return [];
    const t = blockTarget(s); if (!t) return [];
    if (s.grid[t.row][t.col] !== '.') return [];
    if (s.enemies.some(e => e.x + 16 >= cellX(t.col) && e.x - 16 <= cellX(t.col) + T && e.y - 30 >= cellY(t.row) && e.y <= cellY(t.row) + T + 6)) return [];
    if (t.overlap) { p.x = p.facing > 0 ? Math.min(p.x, t.cx - PLAYER_HALF - 0.01) : Math.max(p.x, t.cx + T + PLAYER_HALF + 0.01); }
    const ev = [];
    if (s.blocks.length >= MAX_BLOCKS) {
      const old = s.blocks.shift(); if (s.grid[old.row][old.col] === 'M') s.grid[old.row][old.col] = '.';
      ev.push({ type: 'blockFade', id: old.id, col: old.col, row: old.row, x: cellX(old.col), y: cellY(old.row) });
    }
    s.grid[t.row][t.col] = 'M';
    const b = { id: s.nextBlockId++, col: t.col, row: t.row }; s.blocks.push(b); p.cooldown = BLOCK_COOLDOWN;
    ev.push({ type: 'blockCreate', id: b.id, col: t.col, row: t.row, x: cellX(t.col), y: cellY(t.row) });
    return ev;
  }
  function breakBlock(s) {
    if (s.phase !== 'playing' || !s.player) return [];
    const p = s.player; if (p.cooldown > 0) return [];
    const col = frontCol(s), bodyRow = Math.floor((p.y - 2 - OY) / T);
    if (col < 0 || col >= COLS) return [];
    let target = null;
    for (const row of [bodyRow, bodyRow + 1]) if (row >= 0 && row < ROWS && s.grid[row][col] === 'M') { target = { col, row }; break; }
    if (!target) return [];
    const idx = s.blocks.findIndex(b => b.col === target.col && b.row === target.row); if (idx < 0) return [];
    const old = s.blocks[idx]; s.blocks.splice(idx, 1); s.grid[target.row][target.col] = '.'; p.cooldown = BLOCK_COOLDOWN;
    return [{ type: 'blockErase', id: old.id, col: target.col, row: target.row, x: cellX(target.col), y: cellY(target.row) }];
  }
  function landingCheck(s, prevY, newY) {
    const p = s.player, base = Math.floor((p.x - OX) / T);
    let best = null;
    const rStart = Math.max(0, Math.floor((prevY - OY) / T) - 1), rEnd = Math.min(ROWS - 1, Math.floor((newY - OY) / T) + 1);
    for (let r = rStart; r <= rEnd; r += 1) {
      const top = cellY(r);
      if (!(prevY <= top + 0.01 && newY >= top)) continue;
      for (let c = base - 1; c <= base + 1; c += 1) {
        if (c < 0 || c >= COLS || !solidCell(s, c, r)) continue;
        if (p.x + PLAYER_HALF + 2 >= cellX(c) && p.x - PLAYER_HALF - 2 <= cellX(c) + T) { if (best === null || top < best) best = top; }
      }
    }
    return best;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player;
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - step);
    if (p.jumpQueue > 0) p.jumpQueue = Math.max(0, p.jumpQueue - step);
    if (s.exitNotice > 0) s.exitNotice = Math.max(0, s.exitNotice - step);
    if (s.inputDir) { p.vx = s.inputDir * RUN_SPEED; p.facing = s.inputDir; } else p.vx = 0;
    // horizontal move with tile collision
    if (p.vx !== 0) {
      p.x += p.vx * step;
      const r0 = Math.floor((p.y - PLAYER_H + 1 - OY) / T), r1 = Math.floor((p.y - 1.5 - OY) / T);
      const sideX = p.x + Math.sign(p.vx) * (PLAYER_HALF - 0.01), c = Math.floor((sideX - OX) / T);
      for (let r = r0; r <= r1; r += 1) { if (solidCell(s, c, r)) { if (p.vx > 0) p.x = Math.min(p.x, cellX(c) - PLAYER_HALF - 0.001); else p.x = Math.max(p.x, cellX(c) + T + PLAYER_HALF + 0.001); break; } }
    }
    if (p.grounded && !supported(s, p.y)) { p.grounded = false; p.vy = 0; }
    if (p.grounded && p.jumpQueue > 0) { p.vy = -JUMP_V; p.grounded = false; p.jumpQueue = 0; ev.push({ type: 'jump', x: p.x, y: p.y }); }
    if (!p.grounded) {
      const prevY = p.y; p.vy = Math.min(900, p.vy + GRAVITY * step); p.y += p.vy * step;
      if (p.vy < 0) {
        const headY = p.y - PLAYER_H, r = Math.floor((headY - OY) / T), base = Math.floor((p.x - OX) / T);
        if (r >= 0) for (let c = base - 1; c <= base + 1; c += 1) if (solidCell(s, c, r) && p.x + PLAYER_HALF - 3 >= cellX(c) && p.x - PLAYER_HALF + 3 <= cellX(c) + T) { p.y = cellY(r) + T + PLAYER_H; p.vy = 0; break; }
      } else {
        const landY = landingCheck(s, prevY, p.y); if (landY !== null) { p.y = landY; p.vy = 0; p.grounded = true; }
      }
    } else p.vy = 0;
    if (p.y > OY + ROWS * T + 30) { if (!loseLife(s, ev, 'fall', p.x, OY + ROWS * T)) return ev; return ev; }
    // enemies
    for (const e of s.enemies) {
      e.x += e.dir * e.speed * step;
      if (e.x >= e.maxX) { e.x = e.maxX; e.dir = -1; } else if (e.x <= e.minX) { e.x = e.minX; e.dir = 1; }
    }
    // items
    const c0 = Math.floor((p.x - PLAYER_HALF + 3 - OX) / T), c1 = Math.floor((p.x + PLAYER_HALF - 3 - OX) / T), r0 = Math.floor((p.y - PLAYER_H + 3 - OY) / T), r1 = Math.floor((p.y - 3 - OY) / T);
    for (let r = r0; r <= r1; r += 1) for (let c = c0; c <= c1; c += 1) {
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) continue;
      const ch = s.grid[r][c];
      if (ch === 'K') { s.grid[r][c] = '.'; s.hasKey = true; s.score += KEY_POINTS; log(s, 'solomon.key', { points: KEY_POINTS }, 'good'); ev.push({ type: 'collect', kind: 'key', x: cellCenterX(c), y: cellCenterY(r), points: KEY_POINTS }); }
      else if (ch === 'G') { s.grid[r][c] = '.'; s.gems += 1; s.score += GEM_POINTS; log(s, 'solomon.gem', { found: s.gems, total: s.totalGems }, 'good'); ev.push({ type: 'collect', kind: 'gem', x: cellCenterX(c), y: cellCenterY(r), points: GEM_POINTS, found: s.gems, total: s.totalGems }); }
    }
    // enemy collision
    if (p.invuln <= 0) for (const e of s.enemies) if (Math.abs(p.x - e.x) <= 24 && Math.abs(p.y - e.y) <= 32) { if (!loseLife(s, ev, 'enemy', e.x, e.y - 18)) return ev; return ev; }
    // exit
    if (p.grounded) {
      const ex = overlapExit(s);
      if (ex) {
        if (!s.hasKey) {
          if (s.exitNotice <= 0) { s.exitNotice = 1.5; log(s, 'solomon.exitLocked', {}, 'system'); ev.push({ type: 'exitLocked', x: cellCenterX(ex.c), y: cellCenterY(ex.r) }); }
        } else {
          const cleared = s.room;
          if (cleared < MAX_ROOMS) {
            const bonus = ROOM_BONUS; s.score += bonus; log(s, 'solomon.roomClear', { room: cleared, bonus }, 'good'); ev.push({ type: 'roomClear', room: cleared, bonus, nextRoom: cleared + 1 });
            loadRoom(s, cleared + 1); s.player.invuln = 0.8; log(s, 'solomon.roomStart', { room: s.room }, 'system'); ev.push({ type: 'roomStart', room: s.room });
          } else {
            const bonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += bonus; s.phase = 'won'; s.won = true; s.reason = 'exit'; log(s, 'solomon.matchWon', { score: s.score }, 'good');
            ev.push({ type: 'roomClear', room: cleared, bonus: ROOM_BONUS, nextRoom: null }); ev.push({ type: 'exit', x: cellCenterX(ex.c), y: cellCenterY(ex.r) }); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus });
          }
          return ev;
        }
      }
    }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, room: s.room, maxRooms: s.maxRooms, def: { room: s.def.room, map: s.def.map.slice(), enemies: s.def.enemies.map(e => Object.assign({}, e)) }, grid: s.grid.map(r => r.join('')),
      score: s.score, lives: s.lives, time: s.time, gems: s.gems, totalGems: s.totalGems, won: s.won, reason: s.reason, hasKey: s.hasKey, exitNotice: s.exitNotice, inputDir: s.inputDir,
      enemies: s.enemies.map(e => Object.assign({}, e)), blocks: s.blocks.map(b => Object.assign({}, b)), nextBlockId: s.nextBlockId, player: Object.assign({}, s.player),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.SolomonCore = {
    W, H, HEADER_H, OX, OY, T, COLS, ROWS, START_X, START_Y, PLAYER_HALF, PLAYER_H, RUN_SPEED, JUMP_V, GRAVITY, START_LIVES, INVULN_TIME,
    MAX_BLOCKS, BLOCK_COOLDOWN, KEY_POINTS, GEM_POINTS, ROOM_BONUS, WIN_BONUS, LIFE_BONUS, MAX_ROOMS, TOTAL_GEMS, ROOM_DEFS, create, start, setMove, jump, makeBlock, breakBlock, update, counts, solidCell, cellX, cellY, cellCenterX, cellCenterY
  };
})();
