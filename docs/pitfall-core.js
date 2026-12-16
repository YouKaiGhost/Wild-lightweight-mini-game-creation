(function () {
  const W = 800, H = 520, GROUND_Y = 430, WORLD_W = 6400, SCREEN_W = 800, SCREEN_COUNT = 8;
  const HEADER_H = 56, START_X = 110, EXIT_X = 6300, START_LIVES = 3, TIME_LIMIT = 150;
  const PLAYER_W = 22, PLAYER_H = 44, RUN_SPEED = 240, JUMP_V = 680, GRAVITY = 2000, JUMP_BUFFER = 0.14, INVULN_TIME = 1.6;
  const VINE_ANCHOR_Y = 150, VINE_LEN = 210, SWING_MAX = 0.68, SWING_SPEED = 2.45, VINE_RADIUS = 34, VINE_GRAB_Y = 46, VINE_COOLDOWN = 0.8;
  const ITEM_RADIUS = 28, MAX_LOG = 30;
  const CHECKPOINTS = [START_X, 840, 1600, 2440, 3240, 3920, 4840, 5640, 6010];
  const ITEM_POINTS = { moneyBag: 2000, silverBar: 3000, goldBar: 4000, diamond: 5000 };
  const PITS = [
    [940, 1050], [1220, 1410], [1760, 1880], [2060, 2250],
    [2700, 2800], [2980, 3090], [3360, 3550], [3780, 3880],
    [4480, 4680], [4960, 5070], [5300, 5410], [5780, 5980]
  ];
  const GROUNDS = (function () {
    const out = []; let x = 0;
    for (const [a, b] of PITS) { out.push([x, a]); x = b; }
    out.push([x, WORLD_W]);
    return out;
  })();
  const VINES = [
    { id: 1, anchorX: 1315 }, { id: 2, anchorX: 2155 }, { id: 3, anchorX: 3455 },
    { id: 4, anchorX: 4580 }, { id: 5, anchorX: 5880 }
  ];
  const LOGS = [
    { id: 1, type: 'static', x: 330, minX: 330, maxX: 330, w: 34, h: 34, speed: 0 },
    { id: 2, type: 'rolling', x: 600, minX: 540, maxX: 730, w: 42, h: 28, speed: 95, dir: 1 },
    { id: 3, type: 'rolling', x: 4100, minX: 4080, maxX: 4240, w: 42, h: 28, speed: 100, dir: 1 }
  ];
  const ITEMS = [
    { id: 1, kind: 'moneyBag', x: 190 }, { id: 2, kind: 'goldBar', x: 460 },
    { id: 3, kind: 'silverBar', x: 870 }, { id: 4, kind: 'moneyBag', x: 1120 }, { id: 5, kind: 'goldBar', x: 1720 },
    { id: 6, kind: 'silverBar', x: 1975 }, { id: 7, kind: 'diamond', x: 2630 },
    { id: 8, kind: 'moneyBag', x: 2900 }, { id: 9, kind: 'goldBar', x: 3300 },
    { id: 10, kind: 'silverBar', x: 3660 }, { id: 11, kind: 'silverBar', x: 3940 }, { id: 12, kind: 'diamond', x: 4320 },
    { id: 13, kind: 'goldBar', x: 4730 }, { id: 14, kind: 'moneyBag', x: 4900 },
    { id: 15, kind: 'goldBar', x: 5450 }, { id: 16, kind: 'silverBar', x: 5720 },
    { id: 17, kind: 'diamond', x: 6160 }, { id: 18, kind: 'diamond', x: 6240 }
  ];
  function rng(seed) {
    let v = seed >>> 0;
    return function () {
      v += 0x6D2B79F5; let r = Math.imul(v ^ (v >>> 15), 1 | v);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) {
    s.log.push({ key, values: values || {}, kind: kind || 'narration' });
    if (s.log.length > MAX_LOG) s.log.shift();
  }
  function vineStart(v, dir) {
    return {
      x: v.anchorX - dir * Math.sin(SWING_MAX) * VINE_LEN,
      y: VINE_ANCHOR_Y + Math.cos(SWING_MAX) * VINE_LEN
    };
  }
  function vineEnd(v, dir) {
    return {
      x: v.anchorX + dir * Math.sin(SWING_MAX) * VINE_LEN,
      y: VINE_ANCHOR_Y + Math.cos(SWING_MAX) * VINE_LEN
    };
  }
  function overSolid(x) {
    if (x < 0 || x > WORLD_W) return false;
    for (const g of GROUNDS) if (x >= g[0] && x < g[1]) return true;
    return false;
  }
  function nearPitEdge(x, margin) {
    for (const [a, b] of PITS) if (Math.abs(x - a) < margin || Math.abs(x - b) < margin) return true;
    return false;
  }
  function screenOf(x) { return Math.min(SCREEN_COUNT, Math.max(1, Math.floor(Math.max(0, x) / SCREEN_W) + 1)); }
  function freshVines() { return VINES.map(v => ({ id: v.id, anchorX: v.anchorX, cooldown: 0 })); }
  function freshLogs() { return LOGS.map(l => Object.assign({}, l)); }
  function freshItems() { return ITEMS.map(it => ({ id: it.id, kind: it.kind, x: it.x, y: GROUND_Y - 20, points: ITEM_POINTS[it.kind], collected: false })); }
  function newPlayer() {
    return {
      x: START_X, y: GROUND_Y, vx: 0, vy: 0, facing: 1, grounded: true, onVine: false, vineId: null,
      swingAngle: 0, swingDir: 1, invuln: 0, jumpBuffer: 0
    };
  }
  function create(seed) {
    const actual = Number.isFinite(seed) ? seed >>> 0 : Date.now() >>> 0;
    const s = {
      seed: actual, rng: rng(actual), phase: 'ready', score: 0, lives: START_LIVES, time: TIME_LIMIT,
      screen: 1, treasures: 0, totalTreasures: ITEMS.length, won: false, reason: null,
      player: newPlayer(), input: null, vines: freshVines(), logs: freshLogs(), items: freshItems(),
      exit: { x: EXIT_X }, checkpoint: { x: START_X, y: GROUND_Y }, log: [], timeBonus: 0, lifeBonus: 0
    };
    return s;
  }
  function start(s) {
    s.rng = rng(s.seed); s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = TIME_LIMIT;
    s.screen = 1; s.treasures = 0; s.won = false; s.reason = null; s.timeBonus = 0; s.lifeBonus = 0;
    s.player = newPlayer(); s.input = null; s.vines = freshVines(); s.logs = freshLogs(); s.items = freshItems();
    s.checkpoint = { x: START_X, y: GROUND_Y }; s.log = [];
    log(s, 'pitfall.intro', {}, 'system');
    log(s, 'pitfall.startTimer', { seconds: TIME_LIMIT }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    const p = s.player; if (!p) return false;
    if (dir === 'left') { s.input = -1; p.facing = -1; return true; }
    if (dir === 'right') { s.input = 1; p.facing = 1; return true; }
    if (dir === null || dir === undefined) { s.input = null; return true; }
    return false;
  }
  function jump(s) {
    const p = s.player; if (!p || s.phase !== 'playing') return false;
    p.jumpBuffer = JUMP_BUFFER;
    return true;
  }
  function releaseVine(s, p, v, ev, manual) {
    const end = vineEnd(v, p.swingDir);
    p.x = end.x; p.y = end.y + PLAYER_H; p.onVine = false; p.vineId = null;
    p.vx = p.swingDir * (manual ? 210 : 270); p.vy = manual ? -220 : -140;
    p.grounded = false; v.cooldown = VINE_COOLDOWN;
    ev.push({ type: 'vineRelease', vineId: v.id, dir: p.swingDir, manual: !!manual });
  }
  function respawn(s, p) {
    p.x = s.checkpoint.x; p.y = s.checkpoint.y; p.vx = 0; p.vy = 0; p.grounded = true;
    p.onVine = false; p.vineId = null; p.swingAngle = 0; p.invuln = INVULN_TIME; p.jumpBuffer = 0;
  }
  function loseLife(s, ev, reason, x, y) {
    const p = s.player; s.lives -= 1;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, reason === 'pit' ? 'pitfall.hitPit' : 'pitfall.hitLog', { lives: 0 }, 'bad');
      log(s, 'pitfall.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y });
      ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, reason === 'pit' ? 'pitfall.hitPit' : 'pitfall.hitLog', { lives: s.lives }, 'bad');
    ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    respawn(s, p);
    ev.push({ type: 'respawn', x: p.x, y: p.y, lives: s.lives });
    return true;
  }
  function collect(s, it, ev) {
    it.collected = true; s.treasures += 1; s.score += it.points;
    log(s, 'pitfall.logCollect', { points: it.points }, 'good');
    ev.push({ type: 'collect', id: it.id, kind: it.kind, points: it.points, x: it.x, y: it.y, treasures: s.treasures });
  }
  function finishWin(s, ev) {
    s.phase = 'won'; s.won = true; s.reason = 'exit';
    s.timeBonus = Math.floor(Math.max(0, s.time)) * 100;
    s.lifeBonus = s.lives * 1000;
    const bonus = s.timeBonus + s.lifeBonus;
    s.score += bonus;
    log(s, 'pitfall.matchWon', { score: s.score }, 'good');
    ev.push({ type: 'exit', x: s.player.x, timeBonus: s.timeBonus, lifeBonus: s.lifeBonus });
    ev.push({ type: 'matchEnd', won: true, score: s.score, timeBonus: s.timeBonus, lifeBonus: s.lifeBonus, bonus });
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player;
    s.time = Math.max(0, s.time - step);
    if (s.time <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = 'time';
      log(s, 'pitfall.timeUp', {}, 'bad');
      log(s, 'pitfall.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'timeout', score: s.score });
      ev.push({ type: 'matchEnd', won: false, score: s.score, reason: 'time' });
      return ev;
    }
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.jumpBuffer > 0) p.jumpBuffer = Math.max(0, p.jumpBuffer - step);
    for (const v of s.vines) if (v.cooldown > 0) v.cooldown = Math.max(0, v.cooldown - step);
    for (const l of s.logs) {
      if (l.type !== 'rolling') continue;
      l.x += l.dir * l.speed * step;
      if (l.x >= l.maxX) { l.x = l.maxX; l.dir = -1; }
      else if (l.x <= l.minX) { l.x = l.minX; l.dir = 1; }
    }
    if (p.onVine) {
      const v = s.vines.find(x => x.id === p.vineId);
      if (!v) { p.onVine = false; p.vineId = null; }
      else {
        if (p.jumpBuffer > 0) {
          p.jumpBuffer = 0; releaseVine(s, p, v, ev, true);
        } else {
          p.swingAngle += p.swingDir * SWING_SPEED * step;
          if (Math.abs(p.swingAngle) >= SWING_MAX) { p.swingAngle = p.swingDir * SWING_MAX; releaseVine(s, p, v, ev, false); }
          else {
            p.x = v.anchorX + Math.sin(p.swingAngle) * VINE_LEN;
            p.y = VINE_ANCHOR_Y + Math.cos(p.swingAngle) * VINE_LEN + PLAYER_H;
            p.vx = 0; p.vy = 0; p.grounded = false;
          }
        }
      }
    }
    if (!p.onVine) {
      const dir = s.input || 0;
      p.vx = dir * RUN_SPEED;
      if (p.grounded && p.jumpBuffer > 0) {
        p.vy = -JUMP_V; p.grounded = false; p.jumpBuffer = 0;
        ev.push({ type: 'jump', x: p.x, y: p.y });
      }
      if (!p.grounded) p.vy += GRAVITY * step;
      p.x = clamp(p.x + p.vx * step, 18, WORLD_W - 18);
      p.y += p.vy * step;
      if (p.grounded) {
        if (!overSolid(p.x)) { p.grounded = false; p.vy = 0; p.y = GROUND_Y; }
        else { p.y = GROUND_Y; p.vy = 0; }
      }
      if (!p.grounded && p.vy >= 0 && overSolid(p.x) && p.y >= GROUND_Y) {
        p.y = GROUND_Y; p.vy = 0; p.grounded = true;
      }
      if (!p.grounded) {
        for (const v of s.vines) {
          if (v.cooldown > 0) continue;
          for (const dirV of [1, -1]) {
            const start = vineStart(v, dirV);
            if (Math.abs(p.x - start.x) <= VINE_RADIUS && Math.abs((p.y - PLAYER_H) - start.y) <= VINE_GRAB_Y) {
              p.onVine = true; p.vineId = v.id; p.swingDir = dirV;
              p.swingAngle = -dirV * SWING_MAX; p.grounded = false; p.vx = 0; p.vy = 0; p.jumpBuffer = 0;
              p.x = v.anchorX + Math.sin(p.swingAngle) * VINE_LEN;
              p.y = VINE_ANCHOR_Y + Math.cos(p.swingAngle) * VINE_LEN + PLAYER_H;
              ev.push({ type: 'vineGrab', vineId: v.id, dir: dirV, x: p.x, y: p.y });
              break;
            }
          }
          if (p.onVine) break;
        }
      }
    }
    for (const it of s.items) {
      if (it.collected) continue;
      if (Math.abs(it.x - p.x) <= ITEM_RADIUS && Math.abs(it.y - (p.y - 24)) <= 36) collect(s, it, ev);
    }
    if (!p.onVine) {
      if (p.y > GROUND_Y + 115) {
        if (!loseLife(s, ev, 'pit', p.x, p.y)) return ev;
      } else {
        for (const l of s.logs) {
          if (p.invuln > 0) break;
          const lx0 = l.x - l.w / 2 + 3, lx1 = l.x + l.w / 2 - 3, ly0 = GROUND_Y - l.h + 2;
          if (p.x + 10 > lx0 && p.x - 10 < lx1 && p.y > ly0 && p.y - PLAYER_H < GROUND_Y) {
            if (!loseLife(s, ev, 'log', p.x, p.y)) return ev;
            break;
          }
        }
      }
    }
    if (s.phase === 'playing') {
      if (p.grounded) {
        for (const cx of CHECKPOINTS) if (p.x >= cx && cx > s.checkpoint.x) s.checkpoint = { x: cx, y: GROUND_Y };
      }
      s.screen = screenOf(p.x);
      if (p.x >= EXIT_X) finishWin(s, ev);
    }
    return ev;
  }
  function counts(s) {
    const p = s.player;
    return {
      phase: s.phase, score: s.score, lives: s.lives, time: s.time, screen: s.screen, treasures: s.treasures,
      totalTreasures: s.totalTreasures, won: s.won, reason: s.reason, input: s.input, timeBonus: s.timeBonus, lifeBonus: s.lifeBonus,
      checkpoint: { x: s.checkpoint.x, y: s.checkpoint.y }, exit: { x: s.exit.x },
      player: {
        x: p.x, y: p.y, vx: p.vx, vy: p.vy, facing: p.facing, grounded: p.grounded, onVine: p.onVine,
        vineId: p.vineId, swingAngle: p.swingAngle, swingDir: p.swingDir, invuln: p.invuln, jumpBuffer: p.jumpBuffer
      },
      vines: s.vines.map(v => ({ id: v.id, anchorX: v.anchorX, cooldown: v.cooldown })),
      logs: s.logs.map(l => Object.assign({}, l)),
      items: s.items.map(it => Object.assign({}, it)),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.PitfallCore = {
    W, H, HEADER_H, GROUND_Y, WORLD_W, SCREEN_W, SCREEN_COUNT, START_X, EXIT_X, START_LIVES, TIME_LIMIT,
    PLAYER_W, PLAYER_H, RUN_SPEED, JUMP_V, GRAVITY, JUMP_BUFFER, INVULN_TIME, VINE_ANCHOR_Y, VINE_LEN,
    SWING_MAX, SWING_SPEED, VINE_RADIUS, VINE_GRAB_Y, VINE_COOLDOWN, ITEM_RADIUS, ITEM_POINTS,
    PITS, GROUNDS, VINES, LOGS, ITEMS, CHECKPOINTS, create, start, setMove, jump, update, counts, overSolid, vineStart, vineEnd, screenOf
  };
})();
