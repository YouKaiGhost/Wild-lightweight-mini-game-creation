(function () {
  const W = 720, H = 640, HEADER_H = 58, HORIZON_Y = 206, GROUND_Y = 588, TRACK_HALF = 292, PERSPECTIVE = 430;
  const PLAYER_U_HALF = 0.09, MIN_U = -0.86, MAX_U = 0.86, STEER_SPEED = 1.25, AIR_STEER_FACTOR = 0.65;
  const ACCEL = 320, BRAKE_DECEL = 380, MIN_SPEED = 80, CRUISE_SPEED = 160;
  const JUMP_V = 3.4, GRAVITY = 9.0, CLEAR_HEIGHT = 0.3, JUMP_HEIGHT_PX = 110;
  const TRIP_PENALTY_SMALL = 2, TRIP_PENALTY_CREVASSE = 4, TRIP_STUN = 0.7, CREVASSE_STUCK = 1.2, CREVASSE_TAP = 0.22;
  const FLAG_POINTS = 500, HOP_POINTS = 30, STAGE_BONUS = 500, TIME_BONUS_PER_SEC = 100, WIN_BONUS = 1000, MAX_STAGE = 3, MAX_LOG = 30;
  const FLAG_PICK_RADIUS = 0.22, SEAL_HIT_RADIUS = 0.22, JUMPABLE_HIT_RADIUS = 0.27;
  const STAGES = [
    {
      id: 1, key: 'australia', length: 1500, timeLimit: 14, maxSpeed: 250,
      obstacles: [
        { type: 'flag', z: 150, u: 0, w: 0.14 }, { type: 'hole', z: 340, u: 0, w: 0.34 }, { type: 'flag', z: 500, u: -0.42, w: 0.14 },
        { type: 'hole', z: 690, u: -0.35, w: 0.32 }, { type: 'seal', z: 860, u: 0, w: 0.26 }, { type: 'flag', z: 1030, u: -0.45, w: 0.14 },
        { type: 'crevasse', z: 1150, u: 0.1, w: 0.42 }, { type: 'hole', z: 1250, u: -0.38, w: 0.3 }, { type: 'flag', z: 1390, u: 0.3, w: 0.14 }
      ]
    },
    {
      id: 2, key: 'france', length: 1750, timeLimit: 13, maxSpeed: 275,
      obstacles: [
        { type: 'flag', z: 140, u: 0.3, w: 0.14 }, { type: 'hole', z: 300, u: 0, w: 0.34 }, { type: 'flag', z: 450, u: -0.45, w: 0.14 },
        { type: 'seal', z: 640, u: -0.05, w: 0.26 }, { type: 'flag', z: 850, u: -0.15, w: 0.14 }, { type: 'crevasse', z: 1030, u: 0.25, w: 0.44 },
        { type: 'hole', z: 1135, u: -0.35, w: 0.3 }, { type: 'flag', z: 1220, u: 0.15, w: 0.14 }, { type: 'seal', z: 1370, u: 0.32, w: 0.26 },
        { type: 'flag', z: 1500, u: 0.45, w: 0.14 }, { type: 'crevasse', z: 1590, u: -0.05, w: 0.42 }, { type: 'hole', z: 1690, u: -0.42, w: 0.3 }
      ]
    },
    {
      id: 3, key: 'newzealand', length: 2000, timeLimit: 12, maxSpeed: 300,
      obstacles: [
        { type: 'flag', z: 130, u: -0.35, w: 0.14 }, { type: 'hole', z: 280, u: -0.3, w: 0.32 }, { type: 'hole', z: 390, u: 0.35, w: 0.32 },
        { type: 'flag', z: 540, u: 0.4, w: 0.14 }, { type: 'seal', z: 700, u: 0, w: 0.26 }, { type: 'flag', z: 880, u: 0.25, w: 0.14 },
        { type: 'crevasse', z: 1030, u: 0, w: 0.44 }, { type: 'hole', z: 1135, u: -0.38, w: 0.3 }, { type: 'flag', z: 1250, u: -0.4, w: 0.14 },
        { type: 'seal', z: 1410, u: -0.35, w: 0.26 }, { type: 'crevasse', z: 1560, u: 0, w: 0.44 }, { type: 'hole', z: 1665, u: 0.35, w: 0.3 },
        { type: 'flag', z: 1780, u: -0.2, w: 0.14 }, { type: 'flag', z: 1910, u: 0.25, w: 0.14 }
      ]
    }
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function project(distance, z, u) {
    const d = Math.max(-20, z - distance), scale = 1 / (1 + d / PERSPECTIVE);
    return { x: W / 2 + u * TRACK_HALF * scale, y: HORIZON_Y + (GROUND_Y - HORIZON_Y) * scale, scale };
  }
  function makePlayer(def) { return { u: 0, height: 0, vy: 0, grounded: true, jumpQueue: 0 }; }
  function loadStage(s, n) {
    const def = STAGES[n - 1];
    s.stage = n; s.def = def; s.distance = 0; s.timeLeft = def.timeLimit; s.speed = MIN_SPEED; s.steer = 0; s.accel = false; s.brake = false; s.stun = 0; s.crevasse = 0;
    s.player = makePlayer(def); s.flagsCollected = 0;
    s.obstacles = def.obstacles.map((o, i) => ({ id: i + 1, type: o.type, z: o.z, u: o.u, w: o.w, done: false, outcome: null })).sort((a, b) => a.z - b.z || a.id - b.id);
    s.totalFlags = s.obstacles.filter(o => o.type === 'flag').length;
  }
  function create(seed) {
    const s = {
      seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', stage: 1, maxStage: MAX_STAGE, score: 0, time: 0, timeLeft: 0,
      distance: 0, speed: 0, steer: 0, accel: false, brake: false, stun: 0, crevasse: 0, flagsCollected: 0, totalFlags: 0,
      won: false, reason: null, player: null, obstacles: [], log: []
    };
    loadStage(s, 1); return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.time = 0; s.won = false; s.reason = null; s.log = [];
    loadStage(s, 1);
    log(s, 'antarctic.intro', {}, 'system'); log(s, 'antarctic.stageStart', { stage: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setSteer(s, dir) {
    if (s.phase !== 'playing') return false;
    if (dir === null || dir === undefined) dir = 0;
    if (dir !== -1 && dir !== 0 && dir !== 1) return false;
    s.steer = dir; return true;
  }
  function setAccel(s, on) { if (s.phase !== 'playing') return false; s.accel = !!on; return true; }
  function setBrake(s, on) { if (s.phase !== 'playing') return false; s.brake = !!on; return true; }
  function jump(s) {
    if (s.phase !== 'playing') return false;
    if (s.crevasse > 0) { s.crevasse = Math.max(0.12, s.crevasse - CREVASSE_TAP); return true; }
    s.player.jumpQueue = 0.12; return true;
  }
  function lost(s, ev) {
    s.phase = 'lost'; s.won = false; s.reason = 'time'; s.speed = 0;
    log(s, 'antarctic.matchLost', { score: s.score }, 'bad');
    ev.push({ type: 'matchEnd', won: false, score: s.score, reason: 'time' });
  }
  function finishStage(s, ev) {
    const cleared = s.stage, timeBonus = Math.floor(s.timeLeft) * TIME_BONUS_PER_SEC, bonus = STAGE_BONUS + timeBonus;
    s.score += bonus; log(s, 'antarctic.stageClear', { stage: cleared, bonus }, 'good');
    ev.push({ type: 'stageClear', stage: cleared, bonus, timeBonus, nextStage: cleared < MAX_STAGE ? cleared + 1 : null });
    if (cleared < MAX_STAGE) {
      loadStage(s, cleared + 1);
      log(s, 'antarctic.stageStart', { stage: s.stage }, 'system'); ev.push({ type: 'stageStart', stage: s.stage });
    } else {
      s.score += WIN_BONUS; s.phase = 'won'; s.won = true; s.reason = 'base';
      log(s, 'antarctic.matchWon', { score: s.score }, 'good'); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: WIN_BONUS });
    }
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player, def = s.def;
    s.time += step;
    if (s.stun > 0) s.stun = Math.max(0, s.stun - step);
    if (s.crevasse > 0) { s.crevasse = Math.max(0, s.crevasse - step); if (s.crevasse === 0) ev.push({ type: 'escaped', x: W / 2 + p.u * TRACK_HALF, y: GROUND_Y }); }
    if (p.jumpQueue > 0) p.jumpQueue = Math.max(0, p.jumpQueue - step);
    const stuck = s.stun > 0 || s.crevasse > 0;
    if (!stuck && s.steer !== 0) {
      const factor = p.grounded ? 1 : AIR_STEER_FACTOR;
      p.u = clamp(p.u + s.steer * STEER_SPEED * factor * step, MIN_U, MAX_U);
    }
    if (p.grounded && p.jumpQueue > 0 && !stuck) { p.vy = JUMP_V; p.grounded = false; p.jumpQueue = 0; ev.push({ type: 'jump', x: W / 2 + p.u * TRACK_HALF, y: GROUND_Y - p.height * JUMP_HEIGHT_PX }); }
    if (!p.grounded) {
      p.vy -= GRAVITY * step; p.height += p.vy * step;
      if (p.height <= 0 && p.vy < 0) { p.height = 0; p.vy = 0; p.grounded = true; ev.push({ type: 'land', x: W / 2 + p.u * TRACK_HALF, y: GROUND_Y }); }
    }
    if (!stuck) {
      const target = s.accel ? def.maxSpeed : s.brake ? MIN_SPEED : CRUISE_SPEED;
      if (s.speed < target) s.speed = Math.min(target, s.speed + ACCEL * step); else s.speed = Math.max(target, s.speed - BRAKE_DECEL * step);
    } else s.speed = 0;
    const prevDist = s.distance;
    s.distance = Math.min(def.length, s.distance + s.speed * step);
    for (const o of s.obstacles) {
      if (o.done || o.z <= prevDist || o.z > s.distance) continue;
      const d1 = prevDist - o.z, d2 = s.distance - o.z, f = (0 - d1) / Math.max(0.0001, d2 - d1), uAt = p.u, px = W / 2 + uAt * TRACK_HALF, py = GROUND_Y - (p.height - p.vy * 0) * JUMP_HEIGHT_PX;
      if (o.type === 'flag') {
        o.done = true;
        if (Math.abs(p.u - o.u) <= FLAG_PICK_RADIUS) { o.outcome = 'collected'; s.flagsCollected += 1; s.score += FLAG_POINTS; ev.push({ type: 'flag', id: o.id, points: FLAG_POINTS, u: o.u, z: o.z, x: px, y: GROUND_Y - 70 }); }
        else o.outcome = 'missed';
      } else if (o.type === 'hole' || o.type === 'crevasse') {
        o.done = true;
        if (Math.abs(p.u - o.u) <= JUMPABLE_HIT_RADIUS && p.height <= CLEAR_HEIGHT) {
          const crevasse = o.type === 'crevasse', penalty = crevasse ? TRIP_PENALTY_CREVASSE : TRIP_PENALTY_SMALL;
          o.outcome = 'hit'; s.timeLeft = Math.max(0, s.timeLeft - penalty); s.speed = 0;
          if (crevasse) s.crevasse = CREVASSE_STUCK; else s.stun = TRIP_STUN;
          log(s, 'antarctic.trip', { penalty }, 'bad');
          ev.push({ type: 'trip', reason: o.type, penalty, u: p.u, x: px, y: py, timeLeft: s.timeLeft });
        } else { o.outcome = 'cleared'; if (p.height > CLEAR_HEIGHT) { s.score += HOP_POINTS; ev.push({ type: 'hop', id: o.id, points: HOP_POINTS, x: px, y: GROUND_Y - 30 }); } }
      } else if (o.type === 'seal') {
        o.done = true;
        if (Math.abs(p.u - o.u) <= SEAL_HIT_RADIUS) {
          o.outcome = 'hit'; s.timeLeft = Math.max(0, s.timeLeft - TRIP_PENALTY_SMALL); s.speed = 0; s.stun = TRIP_STUN;
          log(s, 'antarctic.trip', { penalty: TRIP_PENALTY_SMALL }, 'bad');
          ev.push({ type: 'trip', reason: 'seal', penalty: TRIP_PENALTY_SMALL, u: p.u, x: px, y: py, timeLeft: s.timeLeft });
        } else o.outcome = 'passed';
      }
    }
    if (s.distance >= def.length) { finishStage(s, ev); return ev; }
    s.timeLeft = Math.max(0, s.timeLeft - step);
    if (s.timeLeft <= 0) { lost(s, ev); return ev; }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, stage: s.stage, maxStage: s.maxStage, score: s.score, time: s.time, timeLeft: s.timeLeft, distance: s.distance, speed: s.speed,
      steer: s.steer, accel: s.accel, brake: s.brake, stun: s.stun, crevasse: s.crevasse, flagsCollected: s.flagsCollected, totalFlags: s.totalFlags,
      won: s.won, reason: s.reason, player: Object.assign({}, s.player), obstacles: s.obstacles.map(o => Object.assign({}, o)),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.AntarcticCore = {
    W, H, HEADER_H, HORIZON_Y, GROUND_Y, TRACK_HALF, PERSPECTIVE, PLAYER_U_HALF, MIN_U, MAX_U, STEER_SPEED, AIR_STEER_FACTOR,
    ACCEL, BRAKE_DECEL, MIN_SPEED, CRUISE_SPEED, JUMP_V, GRAVITY, CLEAR_HEIGHT, JUMP_HEIGHT_PX, TRIP_PENALTY_SMALL, TRIP_PENALTY_CREVASSE,
    TRIP_STUN, CREVASSE_STUCK, CREVASSE_TAP, FLAG_POINTS, HOP_POINTS, STAGE_BONUS, TIME_BONUS_PER_SEC, WIN_BONUS, MAX_STAGE,
    FLAG_PICK_RADIUS, SEAL_HIT_RADIUS, JUMPABLE_HIT_RADIUS, STAGES, project, create, start, update, jump, setSteer, setAccel, setBrake, counts
  };
})();
