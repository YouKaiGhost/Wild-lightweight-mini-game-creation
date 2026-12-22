(function () {
  const W = 720, H = 640, HEADER_H = 58, COLS = 15, ROWS = 11, CELL = 42, GRID_X = 45, GRID_Y = 112;
  const START_ROW = 0, START_COL = 7, START_LIVES = 3, STEP_TIME = 0.14, RETRACT_TIME = 0.055;
  const PELLET_POINTS = 10, FIELD_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300, MAX_STAGE = 3, PRESSURE_MAX = 100;
  const OOZIE_BASE = 20, OOZIE_DEPTH = 15, MAX_LOG = 30;
  const DIRS = { up: { r: -1, c: 0 }, down: { r: 1, c: 0 }, left: { r: 0, c: -1 }, right: { r: 0, c: 1 } };
  const FIELDS = [
    {
      id: 1, key: 'backyard', maxPipe: 24, drain: 4.5,
      shafts: { 1: [3, 7, 11], 3: [5, 9, 12], 5: [2, 7, 11], 7: [4, 9, 13], 9: [3, 7, 11] },
      pellets: [[0, 2], [0, 12], [2, 3], [2, 10], [4, 1], [4, 6], [4, 13], [6, 2], [6, 10], [8, 8], [8, 13], [10, 4]],
      mines: [[4, 4]],
      oozies: [{ row: 8, minCol: 1, maxCol: 13, startX: 3, dir: 1, speed: 1.4 }]
    },
    {
      id: 2, key: 'copper', maxPipe: 28, drain: 5.5,
      shafts: { 1: [3, 7, 12], 3: [2, 6, 10, 13], 5: [4, 8, 11], 7: [1, 5, 9, 12], 9: [3, 7, 11, 14] },
      pellets: [[0, 3], [0, 12], [2, 2], [2, 8], [2, 13], [4, 2], [4, 6], [4, 9], [4, 13], [6, 1], [6, 11], [8, 4], [8, 10], [10, 6]],
      mines: [[2, 5], [6, 6]],
      oozies: [{ row: 4, minCol: 1, maxCol: 13, startX: 11, dir: -1, speed: 1.6 }, { row: 8, minCol: 1, maxCol: 13, startX: 2, dir: 1, speed: 1.5 }]
    },
    {
      id: 3, key: 'deep', maxPipe: 32, drain: 6.5,
      shafts: { 1: [4, 7, 11], 3: [2, 6, 9, 13], 5: [3, 8, 12], 7: [1, 5, 9, 13], 9: [3, 6, 10, 14] },
      pellets: [[0, 2], [0, 12], [2, 2], [2, 6], [2, 11], [2, 13], [4, 1], [4, 5], [4, 10], [4, 13], [6, 2], [6, 9], [8, 5], [8, 11], [10, 2], [10, 8]],
      mines: [[2, 8], [4, 7], [6, 6]],
      oozies: [{ row: 4, minCol: 1, maxCol: 13, startX: 6, dir: 1, speed: 1.9 }, { row: 8, minCol: 1, maxCol: 13, startX: 12, dir: -1, speed: 1.8 }]
    }
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function cellX(c) { return GRID_X + c * CELL + CELL / 2; }
  function cellY(r) { return GRID_Y + r * CELL + CELL / 2; }
  function isOpen(def, r, c) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
    if (r % 2 === 0) return true;
    return (def.shafts[r] || []).includes(c);
  }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function loadField(s, n) {
    const def = FIELDS[n - 1];
    s.stage = n; s.def = def; s.maxPipe = def.maxPipe; s.drain = def.drain; s.maxPressure = PRESSURE_MAX; s.pressure = PRESSURE_MAX;
    s.path = [{ r: START_ROW, c: START_COL }]; s.head = { r: START_ROW, c: START_COL };
    s.intent = null; s.retract = false; s.moveTimer = 0; s.retractTimer = 0;
    s.pellets = def.pellets.map(([r, c], i) => ({ id: i + 1, r, c, taken: false }));
    s.totalPellets = s.pellets.length; s.collected = 0;
    s.mines = def.mines.map(([r, c], i) => ({ id: i + 1, r, c, armed: true }));
    s.oozies = def.oozies.map((o, i) => ({ id: i + 1, row: o.row, minCol: o.minCol, maxCol: o.maxCol, x: o.startX, startX: o.startX, dir: o.dir, startDir: o.dir, speed: o.speed, active: true, eatenTimer: 0 }));
  }
  function create(seed) {
    const s = {
      seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', stage: 1, maxStage: MAX_STAGE,
      score: 0, lives: START_LIVES, time: 0, pressure: PRESSURE_MAX, maxPressure: PRESSURE_MAX, maxPipe: 0, drain: 0,
      path: [], head: { r: START_ROW, c: START_COL }, intent: null, retract: false, moveTimer: 0, retractTimer: 0,
      pellets: [], totalPellets: 0, collected: 0, mines: [], oozies: [], won: false, reason: null, log: []
    };
    loadField(s, 1); return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.log = [];
    loadField(s, 1);
    log(s, 'oilswell.intro', {}, 'system'); log(s, 'oilswell.stageStart', { stage: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function resetAfterHit(s) {
    s.path = [{ r: START_ROW, c: START_COL }]; s.head = { r: START_ROW, c: START_COL };
    s.intent = null; s.retract = false; s.moveTimer = 0; s.retractTimer = 0; s.pressure = s.maxPressure;
    s.mines.forEach(m => { m.armed = true; });
    s.oozies.forEach(o => { o.active = true; o.x = o.startX; o.dir = o.startDir; o.eatenTimer = 0; });
  }
  function loseLife(s, ev, reason, x, y) {
    s.lives -= 1;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, 'oilswell.hit', { lives: 0 }, 'bad'); log(s, 'oilswell.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    log(s, 'oilswell.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    resetAfterHit(s); ev.push({ type: 'respawn', x: cellX(START_COL), y: cellY(START_ROW), lives: s.lives }); return true;
  }
  function finishField(s, ev) {
    const cleared = s.stage, bonus = FIELD_BONUS; s.score += bonus;
    log(s, 'oilswell.stageClear', { stage: cleared, bonus }, 'good');
    ev.push({ type: 'stageClear', stage: cleared, bonus, nextStage: cleared < MAX_STAGE ? cleared + 1 : null });
    if (cleared < MAX_STAGE) {
      loadField(s, cleared + 1);
      log(s, 'oilswell.stageStart', { stage: s.stage }, 'system'); ev.push({ type: 'stageStart', stage: s.stage });
    } else {
      const winBonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += winBonus; s.phase = 'won'; s.won = true; s.reason = 'field';
      log(s, 'oilswell.matchWon', { score: s.score }, 'good'); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
    }
  }
  function setIntent(s, dir) {
    if (s.phase !== 'playing') return false;
    if (dir !== null && dir !== undefined && !DIRS[dir]) return false;
    const next = dir || null; if (s.intent !== next) { s.intent = next; s.moveTimer = 0; }
    return true;
  }
  function setRetract(s, on) {
    if (s.phase !== 'playing') return false;
    const next = !!on; if (next && !s.retract) s.retractTimer = 0; s.retract = next; return true;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [];
    s.time += step;
    if (s.path.length === 1) {
      s.pressure = s.maxPressure;
      if (s.collected >= s.totalPellets) { finishField(s, ev); return ev; }
    }
    s.moveTimer = Math.max(0, s.moveTimer - step); s.retractTimer = Math.max(0, s.retractTimer - step);
    if (s.retract && s.path.length > 1) {
      if (s.retractTimer <= 0) {
        s.path.pop(); const back = s.path[s.path.length - 1]; s.head = { r: back.r, c: back.c }; s.retractTimer = RETRACT_TIME;
        ev.push({ type: 'retract', r: s.head.r, c: s.head.c });
        if (s.path.length === 1) {
          s.pressure = s.maxPressure;
          if (s.collected >= s.totalPellets) { finishField(s, ev); return ev; }
          ev.push({ type: 'dock', x: cellX(START_COL), y: cellY(START_ROW) });
        }
      }
    } else if (!s.retract && s.intent && s.moveTimer <= 0) {
      const d = DIRS[s.intent], nr = s.head.r + d.r, nc = s.head.c + d.c;
      const onPipe = s.path.some(p => p.r === nr && p.c === nc);
      if (isOpen(s.def, nr, nc) && !onPipe && s.path.length - 1 < s.maxPipe) {
        const from = s.head; s.path.push({ r: nr, c: nc }); s.head = { r: nr, c: nc }; s.moveTimer = STEP_TIME;
        ev.push({ type: 'step', r: nr, c: nc, fromR: from.r, fromC: from.c });
        const pellet = s.pellets.find(p => !p.taken && p.r === nr && p.c === nc);
        if (pellet) {
          pellet.taken = true; s.collected += 1; s.score += PELLET_POINTS;
          ev.push({ type: 'oil', id: pellet.id, points: PELLET_POINTS, x: cellX(nc), y: cellY(nr), collected: s.collected, total: s.totalPellets });
        }
        const mine = s.mines.find(m => m.armed && m.r === nr && m.c === nc);
        if (mine) { mine.armed = false; ev.push({ type: 'mine', x: cellX(nc), y: cellY(nr) }); loseLife(s, ev, 'mine', cellX(nc), cellY(nr)); return ev; }
      } else s.moveTimer = 0;
    }
    if (s.path.length > 1) {
      s.pressure = Math.max(0, s.pressure - s.drain * step);
      if (s.pressure <= 0) { loseLife(s, ev, 'pressure', cellX(s.head.c), cellY(s.head.r)); return ev; }
    }
    for (const o of s.oozies) {
      if (!o.active) { o.eatenTimer -= step; if (o.eatenTimer <= 0) { o.active = true; o.x = o.startX; o.dir = o.startDir; } continue; }
      o.x += o.dir * o.speed * step;
      if (o.x >= o.maxCol) { o.x = o.maxCol; o.dir = -1; } else if (o.x <= o.minCol) { o.x = o.minCol; o.dir = 1; }
      const oc = Math.round(o.x); let hitIndex = -1;
      for (let i = s.path.length - 1; i >= 0; i -= 1) { if (s.path[i].r === o.row && s.path[i].c === oc) { hitIndex = i; break; } }
      if (hitIndex >= 0) {
        if (hitIndex === s.path.length - 1) {
          const pts = OOZIE_BASE + o.row * OOZIE_DEPTH; s.score += pts; o.active = false; o.eatenTimer = 2.0;
          ev.push({ type: 'eat', points: pts, x: cellX(oc), y: cellY(o.row), row: o.row });
        } else {
          ev.push({ type: 'cut', x: cellX(oc), y: cellY(o.row) });
          loseLife(s, ev, 'oozie', cellX(oc), cellY(o.row)); return ev;
        }
      }
    }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, stage: s.stage, maxStage: s.maxStage, score: s.score, lives: s.lives, time: s.time, pressure: s.pressure, maxPressure: s.maxPressure, maxPipe: s.maxPipe, drain: s.drain,
      collected: s.collected, totalPellets: s.totalPellets, won: s.won, reason: s.reason, intent: s.intent, retract: s.retract, moveTimer: s.moveTimer, retractTimer: s.retractTimer,
      atSurface: s.path.length === 1, path: s.path.map(p => ({ r: p.r, c: p.c })), head: { r: s.head.r, c: s.head.c },
      pellets: s.pellets.map(p => ({ id: p.id, r: p.r, c: p.c, taken: p.taken })), mines: s.mines.map(m => ({ id: m.id, r: m.r, c: m.c, armed: m.armed })),
      oozies: s.oozies.map(o => ({ id: o.id, row: o.row, minCol: o.minCol, maxCol: o.maxCol, x: o.x, dir: o.dir, speed: o.speed, active: o.active, eatenTimer: o.eatenTimer })),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.OilWellCore = {
    W, H, HEADER_H, COLS, ROWS, CELL, GRID_X, GRID_Y, START_ROW, START_COL, START_LIVES, STEP_TIME, RETRACT_TIME,
    PELLET_POINTS, FIELD_BONUS, WIN_BONUS, LIFE_BONUS, MAX_STAGE, PRESSURE_MAX, OOZIE_BASE, OOZIE_DEPTH, FIELDS, DIRS,
    create, start, update, setIntent, setRetract, counts, isOpen, cellX, cellY
  };
})();
