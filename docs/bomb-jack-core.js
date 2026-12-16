(function () {
  const W = 720, H = 640, HEADER_H = 58, GROUND_Y = 600, START_X = 110, PLAYER_H = 44;
  const RUN_SPEED = 190, JUMP_V = 520, GRAVITY_UP = 1100, GRAVITY_DOWN = 1600, FLOAT_FALL = 95, MAX_FALL = 560;
  const JUMP_BUFFER = 0.12, COYOTE_TIME = 0.08, START_LIVES = 3, MAX_STAGE = 3, INVULN_TIME = 1.7;
  const BOMB_RADIUS = 30, BOMB_BASE = 100, MAX_CHAIN = 10, CHAIN_WINDOW = 7.0;
  const STAGE_BONUS = [500, 1000, 1500], WIN_BONUS = 1500, LIFE_BONUS = 300, MAX_LOG = 40;
  const STAGES = [
    {
      stage: 1,
      platforms: [
        { x0: 70, x1: 280, y: 506 }, { x0: 440, x1: 650, y: 506 }, { x0: 230, x1: 490, y: 412 },
        { x0: 70, x1: 290, y: 318 }, { x0: 430, x1: 650, y: 318 }
      ],
      bombs: [
        { x: 150, y: 582 }, { x: 160, y: 488 }, { x: 260, y: 488 }, { x: 310, y: 394 }, { x: 460, y: 394 },
        { x: 480, y: 300 }, { x: 600, y: 300 }, { x: 600, y: 488 }, { x: 470, y: 488 }, { x: 380, y: 582 }
      ],
      mummies: [
        { x: 420, y: 600, minX: 300, maxX: 560, dir: 1, speed: 55 },
        { x: 260, y: 600, minX: 180, maxX: 470, dir: -1, speed: 48 },
        { x: 350, y: 412, minX: 250, maxX: 460, dir: 1, speed: 50 }
      ]
    },
    {
      stage: 2,
      platforms: [
        { x0: 70, x1: 270, y: 506 }, { x0: 330, x1: 520, y: 506 }, { x0: 560, x1: 660, y: 506 },
        { x0: 160, x1: 380, y: 412 }, { x0: 420, x1: 610, y: 412 }, { x0: 90, x1: 250, y: 318 }, { x0: 470, x1: 640, y: 318 }
      ],
      bombs: [
        { x: 160, y: 582 }, { x: 170, y: 488 }, { x: 230, y: 394 }, { x: 150, y: 300 }, { x: 330, y: 394 },
        { x: 390, y: 488 }, { x: 500, y: 394 }, { x: 580, y: 300 }, { x: 590, y: 394 }, { x: 610, y: 488 }
      ],
      mummies: [
        { x: 380, y: 600, minX: 160, maxX: 600, dir: 1, speed: 70 },
        { x: 430, y: 506, minX: 340, maxX: 510, dir: -1, speed: 62 },
        { x: 260, y: 412, minX: 170, maxX: 370, dir: 1, speed: 66 },
        { x: 520, y: 412, minX: 430, maxX: 600, dir: -1, speed: 68 }
      ]
    },
    {
      stage: 3,
      platforms: [
        { x0: 60, x1: 230, y: 506 }, { x0: 290, x1: 470, y: 506 }, { x0: 530, x1: 670, y: 506 },
        { x0: 120, x1: 300, y: 412 }, { x0: 380, x1: 560, y: 412 }, { x0: 210, x1: 410, y: 318 }, { x0: 500, x1: 650, y: 318 }
      ],
      bombs: [
        { x: 150, y: 582 }, { x: 150, y: 488 }, { x: 200, y: 488 }, { x: 240, y: 394 }, { x: 300, y: 300 },
        { x: 390, y: 300 }, { x: 450, y: 394 }, { x: 540, y: 394 }, { x: 590, y: 300 }, { x: 600, y: 488 }
      ],
      mummies: [
        { x: 360, y: 600, minX: 140, maxX: 620, dir: 1, speed: 85 },
        { x: 150, y: 506, minX: 70, maxX: 220, dir: -1, speed: 72 },
        { x: 380, y: 506, minX: 300, maxX: 460, dir: 1, speed: 75 },
        { x: 200, y: 412, minX: 130, maxX: 290, dir: -1, speed: 78 },
        { x: 480, y: 412, minX: 390, maxX: 550, dir: 1, speed: 80 }
      ]
    }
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
  function newPlayer(invuln) {
    return { x: START_X, y: GROUND_Y, vx: 0, vy: 0, facing: 1, grounded: true, coyote: COYOTE_TIME, jumpBuffer: 0, invuln: invuln || 0 };
  }
  function setupStage(s, stage) {
    const def = STAGES[stage - 1];
    s.stage = stage; s.def = def;
    s.platforms = def.platforms.map(p => Object.assign({}, p));
    s.bombs = def.bombs.map((b, i) => ({ id: i + 1, order: i + 1, x: b.x, y: b.y, collected: false }));
    s.mummies = def.mummies.map((m, i) => ({ id: i + 1, x: m.x, y: m.y, minX: m.minX, maxX: m.maxX, dir: m.dir, speed: m.speed }));
    s.bombIndex = 0; s.chain = 1; s.chainTimer = 0;
  }
  function create(seed) {
    const actual = Number.isFinite(seed) ? seed >>> 0 : Date.now() >>> 0;
    const s = {
      seed: actual, rng: rng(actual), phase: 'ready', stage: 1, def: STAGES[0], maxStage: MAX_STAGE,
      score: 0, lives: START_LIVES, time: 0, bombsCollected: 0, chain: 1, chainTimer: 0, bombIndex: 0,
      won: false, reason: null, bonuses: [], input: null, jumpHeld: false, prevJumpHeld: false,
      player: newPlayer(0), platforms: [], bombs: [], mummies: [], log: []
    };
    setupStage(s, 1);
    s.player = newPlayer(0);
    return s;
  }
  function start(s) {
    s.rng = rng(s.seed); s.phase = 'playing'; s.stage = 1; s.score = 0; s.lives = START_LIVES; s.time = 0;
    s.bombsCollected = 0; s.won = false; s.reason = null; s.bonuses = []; s.input = null;
    s.jumpHeld = false; s.prevJumpHeld = false; s.log = [];
    setupStage(s, 1);
    s.player = newPlayer(0);
    log(s, 'bombjack.intro', {}, 'system');
    log(s, 'bombjack.stageStart', { stage: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    const p = s.player; if (!p) return false;
    if (dir === 'left') { s.input = -1; p.facing = -1; return true; }
    if (dir === 'right') { s.input = 1; p.facing = 1; return true; }
    if (dir === null || dir === undefined) { s.input = null; return true; }
    return false;
  }
  function setJump(s, held) { if (!s.player) return false; s.jumpHeld = !!held; return true; }
  function supportAt(s, x, y) {
    if (Math.abs(y - GROUND_Y) < 0.01) return true;
    for (const p of s.platforms) if (Math.abs(y - p.y) < 0.01 && x >= p.x0 && x <= p.x1) return true;
    return false;
  }
  function landOn(s, p, prevY, newY) {
    if (p.vy < 0) return false;
    let best = null;
    if (prevY <= GROUND_Y + 1e-6 && newY >= GROUND_Y && p.x >= 0 && p.x <= W) best = GROUND_Y;
    for (const plat of s.platforms) {
      if (p.x >= plat.x0 && p.x <= plat.x1 && prevY <= plat.y + 1e-6 && newY >= plat.y && (best === null || plat.y < best)) best = plat.y;
    }
    if (best !== null) { p.y = best; p.vy = 0; p.grounded = true; p.coyote = COYOTE_TIME; return true; }
    return false;
  }
  function loseLife(s, ev, reason, x, y) {
    const p = s.player; s.lives -= 1; s.chain = 1; s.chainTimer = 0;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, 'bombjack.hit', { lives: 0 }, 'bad');
      log(s, 'bombjack.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y });
      ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'bombjack.hit', { lives: s.lives }, 'bad');
    ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    s.player = newPlayer(INVULN_TIME);
    ev.push({ type: 'respawn', x: s.player.x, y: s.player.y, lives: s.lives });
    s.jumpHeld = false; s.prevJumpHeld = false;
    return true;
  }
  function finishStage(s, ev) {
    const bonus = STAGE_BONUS[s.stage - 1];
    s.score += bonus; s.bonuses.push({ stage: s.stage, bonus, type: 'clear' });
    log(s, 'bombjack.stageClear', { stage: s.stage, bonus }, 'good');
    s.chain = 1; s.chainTimer = 0;
    ev.push({ type: 'stageClear', stage: s.stage, bonus, nextStage: s.stage < MAX_STAGE ? s.stage + 1 : null });
    if (s.stage >= MAX_STAGE) {
      s.phase = 'won'; s.won = true; s.reason = 'clear';
      const winBonus = WIN_BONUS + s.lives * LIFE_BONUS;
      s.score += winBonus; s.bonuses.push({ type: 'win', bonus: winBonus });
      log(s, 'bombjack.matchWon', { score: s.score }, 'good');
      ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
      return;
    }
    setupStage(s, s.stage + 1);
    s.player = newPlayer(1.0);
    s.jumpHeld = false; s.prevJumpHeld = false;
    log(s, 'bombjack.stageStart', { stage: s.stage }, 'system');
    ev.push({ type: 'stageStart', stage: s.stage });
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player;
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (s.chainTimer > 0) {
      s.chainTimer = Math.max(0, s.chainTimer - step);
      if (s.chainTimer <= 0 && s.chain > 1) { const old = s.chain; s.chain = 1; ev.push({ type: 'chainExpire', chain: old }); }
    }
    const prevHeld = s.prevJumpHeld; s.prevJumpHeld = s.jumpHeld;
    if (s.jumpHeld && !prevHeld) p.jumpBuffer = JUMP_BUFFER;
    if (p.grounded) p.coyote = COYOTE_TIME; else p.coyote = Math.max(0, p.coyote - step);
    if (s.input) { p.vx = s.input * RUN_SPEED; p.facing = s.input; } else p.vx = 0;
    if (p.jumpBuffer > 0 && (p.grounded || p.coyote > 0)) {
      p.vy = -JUMP_V; p.grounded = false; p.coyote = 0; p.jumpBuffer = 0;
      ev.push({ type: 'jump', x: p.x, y: p.y });
    }
    if (p.jumpBuffer > 0) p.jumpBuffer = Math.max(0, p.jumpBuffer - step);
    p.x = clamp(p.x + p.vx * step, 16, W - 16);
    if (p.grounded) {
      if (!supportAt(s, p.x, p.y)) { p.grounded = false; p.vy = 0; p.coyote = COYOTE_TIME; }
    }
    if (!p.grounded) {
      const prevY = p.y;
      const g = p.vy < 0 ? GRAVITY_UP : GRAVITY_DOWN;
      p.vy = Math.min(MAX_FALL, p.vy + g * step);
      if (s.jumpHeld && p.vy > FLOAT_FALL) p.vy = FLOAT_FALL;
      p.y += p.vy * step;
      landOn(s, p, prevY, p.y);
    } else { p.vy = 0; p.y = p.y; }
    for (const m of s.mummies) {
      m.x += m.dir * m.speed * step;
      if (m.x >= m.maxX) { m.x = m.maxX; m.dir = -1; }
      else if (m.x <= m.minX) { m.x = m.minX; m.dir = 1; }
    }
    if (s.bombIndex < s.bombs.length) {
      const b = s.bombs[s.bombIndex];
      if (!b.collected && Math.hypot(p.x - b.x, (p.y - 24) - b.y) <= BOMB_RADIUS) {
        b.collected = true;
        const idx = s.bombIndex, before = s.chain, points = BOMB_BASE * before;
        s.score += points; s.bombsCollected += 1; s.bombIndex += 1;
        s.chain = Math.min(MAX_CHAIN, before + 1); s.chainTimer = CHAIN_WINDOW;
        log(s, 'bombjack.collect', { order: idx + 1, points, chain: before }, 'good');
        ev.push({ type: 'collect', index: idx + 1, points, chain: before, chainAfter: s.chain, x: b.x, y: b.y, bombsLeft: s.bombs.length - s.bombIndex });
        if (s.bombIndex >= s.bombs.length) { finishStage(s, ev); return ev; }
      }
    }
    if (p.invuln <= 0) {
      for (const m of s.mummies) {
        if (Math.abs(p.x - m.x) < 20 && Math.abs(p.y - m.y) <= 22) {
          if (!loseLife(s, ev, 'mummy', p.x, p.y - 20)) return ev;
          break;
        }
      }
    }
    return ev;
  }
  function counts(s) {
    const p = s.player;
    return {
      phase: s.phase, stage: s.stage, maxStage: s.maxStage, def: { stage: s.def.stage, platforms: s.def.platforms.map(x => Object.assign({}, x)), bombs: s.def.bombs.map(x => Object.assign({}, x)), mummies: s.def.mummies.map(x => Object.assign({}, x)) },
      score: s.score, lives: s.lives, time: s.time, bombsCollected: s.bombsCollected, chain: s.chain, chainTimer: s.chainTimer, bombIndex: s.bombIndex,
      won: s.won, reason: s.reason, input: s.input, jumpHeld: s.jumpHeld, prevJumpHeld: s.prevJumpHeld, bonuses: s.bonuses.map(b => Object.assign({}, b)),
      player: Object.assign({}, p), platforms: s.platforms.map(x => Object.assign({}, x)), bombs: s.bombs.map(b => Object.assign({}, b)), mummies: s.mummies.map(m => Object.assign({}, m)),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.BombJackCore = {
    W, H, HEADER_H, GROUND_Y, START_X, PLAYER_H, RUN_SPEED, JUMP_V, GRAVITY_UP, GRAVITY_DOWN, FLOAT_FALL, MAX_FALL,
    JUMP_BUFFER, COYOTE_TIME, START_LIVES, MAX_STAGE, INVULN_TIME, BOMB_RADIUS, BOMB_BASE, MAX_CHAIN, CHAIN_WINDOW,
    STAGE_BONUS, WIN_BONUS, LIFE_BONUS, STAGES, create, start, setMove, setJump, update, counts, supportAt
  };
})();
