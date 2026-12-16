(function () {
  const W = 720, H = 640, HEADER_H = 58, TILE = 40, COLS = 18, ROWS = 13, ORIGIN_Y = 104;
  const PLAYER_HALF = 12, PLAYER_H = 40, RUN_SPEED = 170, CLIMB_SPEED = 120, JUMP_V = 400, GRAVITY = 1450;
  const START_LIVES = 3, MAX_BOMBS = 4, INVULN_TIME = 1.6, SAFE_FALL = 56, BOMB_RADIUS = 76, BOMB_COOLDOWN = 0.5, MAX_LOG = 30;
  const SAFE_FALL_ACTIVE = 56;
  const POINTS = { key: 500, gem: 300, rock: 50, hazard: 200 };
  const WIN_BONUS = 1000, LIFE_BONUS = 400;
  function rng(seed) {
    let v = seed >>> 0;
    return function () { v += 0x6D2B79F5; let r = Math.imul(v ^ (v >>> 15), 1 | v); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function cellCenter(col, row) { return { x: col * TILE + TILE / 2, y: ORIGIN_Y + row * TILE + TILE / 2 }; }
  function buildGrid() {
    const g = [];
    for (let r = 0; r < ROWS; r += 1) { g.push([]); for (let c = 0; c < COLS; c += 1) g[r].push('.'); }
    for (let c = 0; c < COLS; c += 1) { g[0][c] = '#'; g[12][c] = '#'; }
    for (let r = 0; r < ROWS; r += 1) { g[r][0] = '#'; g[r][COLS - 1] = '#'; }
    // mid platform row 7, cols 4..9; top platform row 2, cols 10..16
    for (let c = 4; c <= 9; c += 1) g[7][c] = '#';
    for (let c = 10; c <= 16; c += 1) g[2][c] = '#';
    // ladder 1: col 3 rows 6..11 with a stone lip above at row 5 col 3
    for (let r = 6; r <= 11; r += 1) g[r][3] = 'H';
    g[5][3] = '#';
    // ladder 2: col 9 rows 1..6 (ceiling row 0 stops at top)
    for (let r = 1; r <= 6; r += 1) g[r][9] = 'H';
    // cracked rocks
    g[6][5] = 'X';
    g[1][12] = 'X';
    // start, key, gems, exit
    g[11][1] = 'S';
    g[6][7] = 'K';
    g[6][8] = 'G';
    g[11][15] = 'G';
    g[1][14] = 'E';
    return g;
  }
  function makeHazards() {
    const a = cellCenter(4, 6), b = cellCenter(8, 6), c = cellCenter(10, 1), d = cellCenter(16, 1);
    return [
      { id: 1, kind: 'bat', x: a.x, y: a.y, minX: a.x, maxX: b.x, dir: 1, speed: 78, r: 12, alive: true },
      { id: 2, kind: 'ghost', x: d.x, y: c.y, minX: c.x, maxX: d.x, dir: -1, speed: 86, r: 13, alive: true }
    ];
  }
  function newPlayer() {
    const c = cellCenter(1, 11);
    return { x: c.x, y: c.y + TILE / 2, vx: 0, vy: 0, grounded: true, climbing: false, facing: 1, invuln: 0, bombs: MAX_BOMBS, bombTimer: 0, jumpQueue: 0, airStartY: c.y + TILE / 2 };
  }
  function create(seed) {
    const actual = Number.isFinite(seed) ? seed >>> 0 : Date.now() >>> 0;
    const s = {
      seed: actual, rng: rng(actual), phase: 'ready', score: 0, lives: START_LIVES, time: 0, grid: buildGrid(),
      hazards: makeHazards(), player: newPlayer(), inputDir: null, hasKey: false, gems: 0, totalGems: 2,
      keyPos: cellCenter(7, 6), exitPos: cellCenter(14, 1), won: false, reason: null, bonus: 0, log: []
    };
    s.startPos = cellCenter(1, 11); s.startPos.y += TILE / 2;
    return s;
  }
  function start(s) {
    s.rng = rng(s.seed); s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.grid = buildGrid();
    s.hazards = makeHazards(); s.player = newPlayer(); s.inputDir = null; s.hasKey = false; s.gems = 0; s.won = false; s.reason = null; s.bonus = 0; s.log = [];
    log(s, 'spelunker.intro', {}, 'system');
    log(s, 'spelunker.enter', {}, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    if (dir === null || dir === undefined) { s.inputDir = null; return true; }
    if (dir === 'left' || dir === 'right' || dir === 'up' || dir === 'down') { s.inputDir = dir; return true; }
    return false;
  }
  function jump(s) { if (s.phase !== 'playing' || !s.player) return false; s.player.jumpQueue = 0.14; return true; }
  function tileAt(s, col, row) { if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return '#'; return s.grid[row][col]; }
  function isSolidChar(ch) { return ch === '#' || ch === 'X'; }
  function ladderAt(s, col, row) { const ch = tileAt(s, col, row); return ch === 'H' || ch === '|'; }
  function overlapsLadder(s, p) {
    const c0 = Math.floor((p.x - PLAYER_HALF + 2) / TILE), c1 = Math.floor((p.x + PLAYER_HALF - 2) / TILE);
    const y0 = p.y - PLAYER_H + 3, y1 = p.y - 3;
    const r0 = Math.floor((y0 - ORIGIN_Y) / TILE), r1 = Math.floor((y1 - ORIGIN_Y) / TILE);
    for (let r = r0; r <= r1; r += 1) for (let c = c0; c <= c1; c += 1) if (ladderAt(s, c, r)) return true;
    return false;
  }
  function collidesSolid(s, p) {
    const c0 = Math.floor((p.x - PLAYER_HALF) / TILE), c1 = Math.floor((p.x + PLAYER_HALF - 0.001) / TILE);
    const y0 = p.y - PLAYER_H, y1 = p.y - 0.001;
    const r0 = Math.floor((y0 - ORIGIN_Y) / TILE), r1 = Math.floor((y1 - ORIGIN_Y) / TILE);
    for (let r = r0; r <= r1; r += 1) for (let c = c0; c <= c1; c += 1) if (isSolidChar(tileAt(s, c, r))) return true;
    return false;
  }
  function hitLogKey(reason) { return reason === 'fall' ? 'spelunker.hitFall' : reason === 'bat' ? 'spelunker.hitBat' : 'spelunker.hitGhost'; }
  function loseLife(s, ev, reason, x, y) {
    const p = s.player; s.lives -= 1;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, hitLogKey(reason), { lives: 0 }, 'bad');
      log(s, 'spelunker.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y });
      ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, hitLogKey(reason), { lives: s.lives }, 'bad');
    ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    const np = newPlayer(); np.invuln = INVULN_TIME; s.player = np;
    ev.push({ type: 'respawn', x: np.x, y: np.y, lives: s.lives });
    return true;
  }
  function bomb(s) {
    const ev = [], p = s.player;
    if (s.phase !== 'playing' || !p || p.bombTimer > 0 || p.bombs <= 0) return ev;
    p.bombs -= 1; p.bombTimer = BOMB_COOLDOWN;
    const ox = p.x, oy = p.y - PLAYER_H / 2;
    const broken = [], killed = [];
    const c0 = Math.floor((ox - BOMB_RADIUS) / TILE), c1 = Math.floor((ox + BOMB_RADIUS) / TILE);
    const r0 = Math.floor((oy - BOMB_RADIUS - ORIGIN_Y) / TILE), r1 = Math.floor((oy + BOMB_RADIUS - ORIGIN_Y) / TILE);
    for (let r = Math.max(1, r0); r <= Math.min(ROWS - 2, r1); r += 1) {
      for (let c = Math.max(1, c0); c <= Math.min(COLS - 2, c1); c += 1) {
        if (s.grid[r][c] !== 'X') continue;
        const cc = cellCenter(c, r);
        if (Math.hypot(cc.x - ox, cc.y - oy) <= BOMB_RADIUS) {
          s.grid[r][c] = '.'; s.score += POINTS.rock; broken.push({ col: c, row: r, x: cc.x, y: cc.y });
          ev.push({ type: 'rockBreak', col: c, row: r, x: cc.x, y: cc.y, points: POINTS.rock });
        }
      }
    }
    for (const h of s.hazards) {
      if (!h.alive) continue;
      if (Math.hypot(h.x - ox, h.y - oy) <= BOMB_RADIUS) {
        h.alive = false; s.score += POINTS.hazard; killed.push({ id: h.id, kind: h.kind, x: h.x, y: h.y });
        ev.push({ type: 'killHazard', id: h.id, kind: h.kind, x: h.x, y: h.y, points: POINTS.hazard });
      }
    }
    ev.unshift({ type: 'bombExplode', x: ox, y: oy, radius: BOMB_RADIUS, broken: broken.length, killed: killed.length });
    return ev;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player;
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.bombTimer > 0) p.bombTimer = Math.max(0, p.bombTimer - step);
    if (p.jumpQueue > 0) p.jumpQueue = Math.max(0, p.jumpQueue - step);
    const dir = s.inputDir, horiz = dir === 'left' ? -1 : dir === 'right' ? 1 : 0, vert = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
    if (horiz !== 0) p.facing = horiz;
    const onLadder = overlapsLadder(s, p);
    if (onLadder && vert !== 0) p.climbing = true;
    if (p.climbing && !onLadder) p.climbing = false;
    if (p.jumpQueue > 0 && (p.grounded || p.climbing)) {
      p.vy = -JUMP_V; p.grounded = false; p.climbing = false; p.jumpQueue = 0; p.airStartY = p.y;
      ev.push({ type: 'jump', x: p.x, y: p.y });
    }
    // horizontal move + resolve
    if (horiz !== 0) {
      p.vx = horiz * RUN_SPEED;
      const oldX = p.x; p.x = clamp(p.x + p.vx * step, PLAYER_HALF, W - PLAYER_HALF);
      if (collidesSolid(s, p)) {
        if (horiz > 0) { const c = Math.floor((p.x + PLAYER_HALF - 0.001) / TILE); p.x = c * TILE - PLAYER_HALF - 0.01; }
        else { const c = Math.floor((p.x - PLAYER_HALF + 0.001) / TILE); p.x = (c + 1) * TILE + PLAYER_HALF + 0.01; }
        if (collidesSolid(s, p)) p.x = oldX;
      }
    } else p.vx = 0;
    if (p.climbing && !overlapsLadder(s, p)) p.climbing = false;
    if (p.climbing) {
      p.grounded = false; p.vy = vert * CLIMB_SPEED; p.airStartY = p.y;
    } else {
      p.vy = p.grounded ? 0 : p.vy;
      p.vy = (p.vy || 0) + GRAVITY * step;
      p.vy = Math.min(p.vy, 620);
    }
    const wasGrounded = p.grounded;
    const oldY = p.y;
    p.y += p.vy * step;
    if (p.climbing) {
      // ceiling / floor check while climbing
      if (collidesSolid(s, p)) {
        if (p.vy < 0) { const r = Math.floor((p.y - PLAYER_H - ORIGIN_Y) / TILE); p.y = ORIGIN_Y + (r + 1) * TILE + PLAYER_H; }
        else { const r = Math.floor((p.y - ORIGIN_Y) / TILE); p.y = ORIGIN_Y + r * TILE; }
        if (collidesSolid(s, p)) p.y = oldY;
        p.vy = 0;
      }
      p.airStartY = p.y; p.grounded = false;
    } else {
      if (p.y - PLAYER_H < HEADER_H + 2) { p.y = HEADER_H + 2 + PLAYER_H; p.vy = 0; }
      if (collidesSolid(s, p)) {
        if (p.vy >= 0) {
          const r = Math.floor((p.y - ORIGIN_Y) / TILE);
          const top = ORIGIN_Y + r * TILE;
          p.y = top; p.grounded = true; p.vy = 0;
          const drop = p.y - p.airStartY;
          if (!wasGrounded && drop > SAFE_FALL) {
            if (!loseLife(s, ev, 'fall', p.x, oldY)) return ev;
            return ev;
          }
          p.airStartY = p.y;
        } else {
          const r = Math.floor((p.y - PLAYER_H - ORIGIN_Y) / TILE);
          p.y = ORIGIN_Y + (r + 1) * TILE + PLAYER_H + 0.01; p.vy = 0;
        }
      } else {
        p.grounded = false;
        if (wasGrounded && p.vy >= 0) p.airStartY = oldY;
      }
    }
    // bounds
    if (p.y > H + 80) {
      if (!loseLife(s, ev, 'fall', p.x, p.y)) return ev;
      return ev;
    }
    // hazards patrol
    for (const h of s.hazards) {
      if (!h.alive) continue;
      h.x += h.dir * h.speed * step;
      if (h.x >= h.maxX) { h.x = h.maxX; h.dir = -1; }
      else if (h.x <= h.minX) { h.x = h.minX; h.dir = 1; }
    }
    // collectibles
    const pp = s.player;
    if (!s.hasKey && Math.hypot(pp.x - s.keyPos.x, (pp.y - PLAYER_H / 2) - s.keyPos.y) <= 30) {
      s.hasKey = true; s.score += POINTS.key;
      log(s, 'spelunker.key', {}, 'good');
      ev.push({ type: 'collect', kind: 'key', points: POINTS.key, x: s.keyPos.x, y: s.keyPos.y });
    }
    // gems represented in grid as 'G' until collected
    const pc = Math.floor(pp.x / TILE), pr0 = Math.floor((pp.y - PLAYER_H + 4 - ORIGIN_Y) / TILE), pr1 = Math.floor((pp.y - 4 - ORIGIN_Y) / TILE);
    for (let r = pr0; r <= pr1; r += 1) {
      for (let c = Math.max(1, pc - 1); c <= Math.min(COLS - 2, pc + 1); c += 1) {
        if (tileAt(s, c, r) !== 'G') continue;
        const gc = cellCenter(c, r);
        if (Math.hypot(gc.x - pp.x, gc.y - (pp.y - PLAYER_H / 2)) <= 28) {
          s.grid[r][c] = '.'; s.gems += 1; s.score += POINTS.gem;
          log(s, 'spelunker.gem', { found: s.gems, total: s.totalGems }, 'good');
          ev.push({ type: 'collect', kind: 'gem', points: POINTS.gem, x: gc.x, y: gc.y });
        }
      }
    }
    // hazard collision
    if (pp.invuln <= 0) {
      for (const h of s.hazards) {
        if (!h.alive) continue;
        const py = pp.y - PLAYER_H / 2;
        if (Math.abs(h.x - pp.x) <= h.r + PLAYER_HALF - 2 && Math.abs(h.y - py) <= h.r + PLAYER_H / 2 - 4) {
          if (!loseLife(s, ev, h.kind, pp.x, py)) return ev;
          break;
        }
      }
    }
    // exit
    const exit = s.exitPos, p2 = s.player;
    if (s.hasKey && Math.abs(p2.x - exit.x) <= 26 && Math.abs((p2.y - PLAYER_H / 2) - exit.y) <= 30) {
      s.phase = 'won'; s.won = true; s.reason = 'exit';
      const bonus = WIN_BONUS + s.lives * LIFE_BONUS;
      s.bonus = bonus; s.score += bonus;
      log(s, 'spelunker.matchWon', { score: s.score }, 'good');
      ev.push({ type: 'exit', x: exit.x, y: exit.y, bonus });
      ev.push({ type: 'matchEnd', won: true, score: s.score, bonus });
    }
    return ev;
  }
  function counts(s) {
    const p = s.player;
    return {
      phase: s.phase, score: s.score, lives: s.lives, time: s.time, inputDir: s.inputDir, hasKey: s.hasKey, gems: s.gems, totalGems: s.totalGems,
      keyPos: Object.assign({}, s.keyPos), exitPos: Object.assign({}, s.exitPos), won: s.won, reason: s.reason, bonus: s.bonus,
      grid: s.grid.map(r => r.join('')), hazards: s.hazards.map(h => Object.assign({}, h)), player: Object.assign({}, p),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.SpelunkerCore = {
    W, H, HEADER_H, TILE, COLS, ROWS, ORIGIN_Y, PLAYER_HALF, PLAYER_H, RUN_SPEED, CLIMB_SPEED, JUMP_V, GRAVITY,
    START_LIVES, MAX_BOMBS, INVULN_TIME, SAFE_FALL, SAFE_FALL_ACTIVE, BOMB_RADIUS, BOMB_COOLDOWN, POINTS, WIN_BONUS, LIFE_BONUS,
    create, start, setMove, jump, bomb, update, counts, cellCenter, buildGrid, makeHazards
  };
})();
