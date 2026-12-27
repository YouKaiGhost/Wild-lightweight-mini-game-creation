(function () {
  const W = 720, H = 640, HEADER_H = 58, MAX_LEVEL = 3, START_LIVES = 3;
  const FLOORS = [136, 216, 296, 376, 456, 536, 606];
  const LADDERS = [
    { x: 110, upper: 0, lower: 1 }, { x: 520, upper: 0, lower: 1 },
    { x: 270, upper: 1, lower: 2 }, { x: 580, upper: 1, lower: 2 },
    { x: 110, upper: 2, lower: 3 }, { x: 430, upper: 2, lower: 3 },
    { x: 260, upper: 3, lower: 4 }, { x: 560, upper: 3, lower: 4 },
    { x: 140, upper: 4, lower: 5 }, { x: 480, upper: 4, lower: 5 },
    { x: 300, upper: 5, lower: 6 }, { x: 560, upper: 5, lower: 6 }
  ];
  const LIFT_X = 648, LIFT_TOP_FLOOR = 1, LIFT_BOTTOM_FLOOR = 5, LIFT_TOP = FLOORS[LIFT_TOP_FLOOR], LIFT_BOTTOM = FLOORS[LIFT_BOTTOM_FLOOR];
  const X_MIN = 44, X_MAX = 676, SPAWN_X = 90, SPAWN_FLOOR = 6, DUCK_X = 180, NEST_X = 632, NEST_FLOOR = 0;
  const PLAYER_SPEED = 150, CLIMB_SPEED = 118, EGG_TOTAL = 12, EGG_POINTS = 100, STAGE_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300, INVULN_TIME = 2.0, HEN_MIN_EGGS = 4;
  const EGG_SPOTS = [
    { x: 76, floor: 0 }, { x: 370, floor: 0 }, { x: 200, floor: 1 }, { x: 410, floor: 1 },
    { x: 70, floor: 2 }, { x: 500, floor: 2 }, { x: 180, floor: 3 }, { x: 330, floor: 3 },
    { x: 70, floor: 4 }, { x: 390, floor: 4 }, { x: 400, floor: 5 }, { x: 160, floor: 6 }
  ];
  const LEVELS = [
    { name: 'Morning Coop', duckSpeed: 60, duckClimb: 58, henSpeed: 46, henClimb: 48, liftSpeed: 82, henDelay: 5.0 },
    { name: 'Busy Coop', duckSpeed: 72, duckClimb: 68, henSpeed: 56, henClimb: 56, liftSpeed: 98, henDelay: 4.2 },
    { name: 'Hen House', duckSpeed: 84, duckClimb: 78, henSpeed: 66, henClimb: 64, liftSpeed: 114, henDelay: 3.4 }
  ];
  const MAX_LOG = 26;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function nearestFloorIndex(y) { let best = 0, bd = 1e9; for (let i = 0; i < FLOORS.length; i += 1) { const d = Math.abs(FLOORS[i] - y); if (d < bd) { bd = d; best = i; } } return best; }
  function makeEggs() { return EGG_SPOTS.map((p, i) => ({ id: i + 1, x: p.x, y: FLOORS[p.floor] - 11, floor: p.floor, collected: false })); }
  function resetPositions(s, level, invuln) {
    const def = LEVELS[level - 1]; s.level = level; s.def = def;
    s.player = { x: SPAWN_X, y: FLOORS[SPAWN_FLOOR], floor: SPAWN_FLOOR, state: 'floor', ladder: -1, targetFloor: -1, facing: 1, invuln: invuln || 0 };
    s.duck = { x: DUCK_X, y: FLOORS[0], floor: 0, state: 'floor', ladder: -1, targetFloor: -1, facing: 1 };
    s.hen = { x: NEST_X, y: FLOORS[NEST_FLOOR], floor: NEST_FLOOR, state: 'floor', ladder: -1, targetFloor: -1, facing: -1, active: false, returning: false, timer: def.henDelay, stealCooldown: 0 };
    s.lift = { x: LIFT_X, y: 376, dir: 1, speed: def.liftSpeed };
    s.eggs = makeEggs(); s.collected = 0; s.input = { left: false, right: false, up: false, down: false };
  }
  function resetRun(s, level, invuln) {
    s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.stolen = 0; s.liftRides = 0; s.pendingEvents = [];
    resetPositions(s, level || 1, invuln || 0);
  }
  function create() { const s = { phase: 'ready', log: [] }; resetRun(s, 1, 0); s.phase = 'ready'; s.log = []; return s; }
  function start(s) {
    resetRun(s, 1, 0); s.phase = 'playing'; s.log = [];
    addLog(s, 'chuckie.intro', {}, 'system'); addLog(s, 'chuckie.levelStart', { level: 1, name: s.def.name, eggs: EGG_TOTAL }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, input) {
    if (s.phase !== 'playing') return false;
    const v = { left: false, right: false, up: false, down: false };
    if (typeof input === 'string') { if (Object.prototype.hasOwnProperty.call(v, input)) v[input] = true; }
    else if (input && typeof input === 'object') { v.left = !!input.left; v.right = !!input.right; v.up = !!input.up; v.down = !!input.down; }
    s.input = v; return true;
  }
  function moveChaser(e, targetX, targetFloor, speed, climbSpeed, step) {
    if (e.state === 'ladder') {
      const ty = FLOORS[e.targetFloor], dir = ty > e.y ? 1 : -1;
      e.y += dir * climbSpeed * step; e.facing = e.x >= 360 ? -1 : 1;
      if ((dir > 0 && e.y >= ty) || (dir < 0 && e.y <= ty)) { e.y = ty; e.floor = e.targetFloor; e.state = 'floor'; e.ladder = -1; e.targetFloor = -1; }
      return;
    }
    if (e.floor !== targetFloor) {
      const goingUp = targetFloor < e.floor;
      let best = -1, bd = 1e9;
      for (let i = 0; i < LADDERS.length; i += 1) {
        const l = LADDERS[i];
        if (goingUp ? l.lower === e.floor : l.upper === e.floor) { const d = Math.abs(e.x - l.x); if (d < bd) { bd = d; best = i; } }
      }
      if (best >= 0) {
        const l = LADDERS[best];
        if (Math.abs(e.x - l.x) <= 3) { e.x = l.x; e.state = 'ladder'; e.ladder = best; e.targetFloor = goingUp ? l.upper : l.lower; }
        else { const dir = l.x > e.x ? 1 : -1; e.facing = dir; e.x += dir * speed * step; if ((dir > 0 && e.x >= l.x) || (dir < 0 && e.x <= l.x)) e.x = l.x; }
        return;
      }
    }
    const diff = targetX - e.x;
    if (Math.abs(diff) > 2) { const dir = diff > 0 ? 1 : -1; e.facing = dir; e.x = clamp(e.x + dir * speed * step, X_MIN, X_MAX); }
  }
  function movePlayer(s, step) {
    const p = s.player, inp = s.input, moveX = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), moveY = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
    if (p.state === 'floor') {
      if (moveX !== 0) { p.x = clamp(p.x + moveX * PLAYER_SPEED * step, X_MIN, X_MAX); p.facing = moveX; }
      if (moveY !== 0) {
        for (let i = 0; i < LADDERS.length; i += 1) {
          const l = LADDERS[i];
          if (Math.abs(p.x - l.x) > 14) continue;
          if (inp.up && l.lower === p.floor) { p.state = 'ladder'; p.ladder = i; p.targetFloor = l.upper; p.x = l.x; return; }
          if (inp.down && l.upper === p.floor) { p.state = 'ladder'; p.ladder = i; p.targetFloor = l.lower; p.x = l.x; return; }
        }
        if (p.floor >= LIFT_TOP_FLOOR && p.floor <= LIFT_BOTTOM_FLOOR && Math.abs(p.x - s.lift.x) <= 26 && Math.abs(p.y - s.lift.y) <= 11) {
          p.state = 'lift'; p.x = s.lift.x; p.y = s.lift.y; p.floor = -1; p.ladder = -1; p.targetFloor = -1; s.liftRides += 1; return;
        }
      }
    } else if (p.state === 'ladder') {
      if (moveY !== 0) {
        const ty = FLOORS[p.targetFloor], dir = ty > p.y ? 1 : -1;
        if (dir === moveY) { p.y += dir * CLIMB_SPEED * step; if ((dir > 0 && p.y >= ty) || (dir < 0 && p.y <= ty)) { p.y = ty; p.floor = p.targetFloor; p.state = 'floor'; p.ladder = -1; p.targetFloor = -1; } }
      }
    } else if (p.state === 'lift') {
      p.x = s.lift.x; p.y = s.lift.y;
      if (moveX !== 0) {
        for (let j = LIFT_TOP_FLOOR; j <= LIFT_BOTTOM_FLOOR; j += 1) {
          if (Math.abs(FLOORS[j] - s.lift.y) <= 10) { p.state = 'floor'; p.floor = j; p.y = FLOORS[j]; p.x = clamp(LIFT_X + moveX * 18, X_MIN, X_MAX); p.facing = moveX; break; }
        }
      }
    }
  }
  function hitDuck(s, ev) {
    const hx = s.player.x, hy = s.player.y;
    s.lives -= 1;
    if (s.lives <= 0) {
      s.lives = 0; s.phase = 'lost'; s.won = false; s.reason = 'duck';
      addLog(s, 'chuckie.hit', { lives: 0 }, 'bad'); addLog(s, 'chuckie.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason: 'duck', lives: 0, x: hx, y: hy }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason: 'duck' });
      return false;
    }
    addLog(s, 'chuckie.hit', { lives: s.lives }, 'bad');
    ev.push({ type: 'hit', reason: 'duck', lives: s.lives, x: hx, y: hy });
    s.player.x = SPAWN_X; s.player.y = FLOORS[SPAWN_FLOOR]; s.player.floor = SPAWN_FLOOR; s.player.state = 'floor'; s.player.ladder = -1; s.player.targetFloor = -1; s.player.invuln = INVULN_TIME; s.player.facing = 1;
    s.duck.x = DUCK_X; s.duck.y = FLOORS[0]; s.duck.floor = 0; s.duck.state = 'floor'; s.duck.ladder = -1; s.duck.targetFloor = -1;
    s.hen.active = false; s.hen.returning = false; s.hen.x = NEST_X; s.hen.y = FLOORS[NEST_FLOOR]; s.hen.floor = NEST_FLOOR; s.hen.state = 'floor'; s.hen.ladder = -1; s.hen.targetFloor = -1; s.hen.timer = s.def.henDelay;
    ev.push({ type: 'respawn', x: s.player.x, y: s.player.y, lives: s.lives, invuln: INVULN_TIME });
    return true;
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.05), ev = [];
    if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    s.time += step;
    const p = s.player, def = s.def;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (s.hen.stealCooldown > 0) s.hen.stealCooldown = Math.max(0, s.hen.stealCooldown - step);
    // lift moves; riders follow in movePlayer
    s.lift.y += s.lift.dir * s.lift.speed * step;
    if (s.lift.y >= LIFT_BOTTOM) { s.lift.y = LIFT_BOTTOM; s.lift.dir = -1; } else if (s.lift.y <= LIFT_TOP) { s.lift.y = LIFT_TOP; s.lift.dir = 1; }
    movePlayer(s, step);
    const targetFloor = p.state === 'lift' ? nearestFloorIndex(p.y) : (p.state === 'ladder' ? p.targetFloor : p.floor);
    moveChaser(s.duck, p.x, targetFloor, def.duckSpeed, def.duckClimb, step);
    // hen logic
    const h = s.hen;
    if (!h.active && !h.returning) {
      h.timer -= step;
      if (h.timer <= 0) {
        if (s.collected >= HEN_MIN_EGGS) { h.active = true; h.timer = 0; addLog(s, 'chuckie.henWake', {}, 'system'); ev.push({ type: 'henWake', x: h.x, y: h.y }); }
        else h.timer = 0.8;
      }
    } else if (h.returning) {
      moveChaser(h, NEST_X, NEST_FLOOR, def.henSpeed * 1.1, def.henClimb, step);
      if (h.state === 'floor' && h.floor === NEST_FLOOR && Math.abs(h.x - NEST_X) < 8) { h.x = NEST_X; h.active = false; h.returning = false; h.timer = def.henDelay; addLog(s, 'chuckie.henSleep', {}, 'system'); ev.push({ type: 'henSleep', x: h.x, y: h.y }); }
    } else if (h.active) {
      moveChaser(h, p.x, targetFloor, def.henSpeed, def.henClimb, step);
      if (p.invuln <= 0 && h.stealCooldown <= 0 && Math.abs(h.x - p.x) < 22 && Math.abs(h.y - p.y) < 24) {
        let stolenEgg = null;
        for (let i = s.eggs.length - 1; i >= 0; i -= 1) { if (s.eggs[i].collected) { stolenEgg = s.eggs[i]; break; } }
        if (stolenEgg) {
          stolenEgg.collected = false; stolenEgg.floor = NEST_FLOOR; stolenEgg.x = NEST_X - 26 + (stolenEgg.id % 5) * 13; stolenEgg.y = FLOORS[NEST_FLOOR] - 11;
          s.collected -= 1; s.stolen += 1; h.stealCooldown = 1.0; h.returning = true; h.active = false;
          addLog(s, 'chuckie.eggStolen', { id: stolenEgg.id, collected: s.collected }, 'bad'); ev.push({ type: 'eggStolen', id: stolenEgg.id, collected: s.collected, x: p.x, y: p.y });
        } else { h.returning = true; h.active = false; }
      }
    }
    // duck collision
    if (p.invuln <= 0 && Math.abs(s.duck.x - p.x) < 22 && Math.abs(s.duck.y - p.y) < 22) {
      const alive = hitDuck(s, ev);
      if (!alive) return ev;
    }
    // egg collection
    for (const egg of s.eggs) {
      if (egg.collected) continue;
      if (Math.abs(egg.x - p.x) < 21 && Math.abs(egg.y - (p.y - 12)) < 27) {
        egg.collected = true; s.collected += 1; s.score += EGG_POINTS;
        ev.push({ type: 'eggPickup', id: egg.id, collected: s.collected, remaining: EGG_TOTAL - s.collected, x: egg.x, y: egg.y });
        if (s.collected < HEN_MIN_EGGS) s.hen.timer = Math.max(s.hen.timer, 0.01 + 0);
      }
    }
    if (s.collected >= EGG_TOTAL) {
      const cleared = s.level;
      s.score += STAGE_BONUS; addLog(s, 'chuckie.levelClear', { level: cleared, bonus: STAGE_BONUS }, 'good');
      if (cleared < MAX_LEVEL) {
        ev.push({ type: 'levelClear', level: cleared, bonus: STAGE_BONUS, nextLevel: cleared + 1 });
        resetPositions(s, cleared + 1, 0.8);
        addLog(s, 'chuckie.levelStart', { level: s.level, name: s.def.name, eggs: EGG_TOTAL }, 'system'); ev.push({ type: 'levelStart', level: s.level, name: s.def.name, eggs: EGG_TOTAL });
      } else {
        const winBonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += winBonus; s.phase = 'won'; s.won = true; s.reason = 'clear';
        addLog(s, 'chuckie.matchWon', { score: s.score }, 'good'); ev.push({ type: 'levelClear', level: cleared, bonus: STAGE_BONUS, nextLevel: null }); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
      }
    }
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, level: s.level, maxLevel: MAX_LEVEL, name: s.def.name, score: s.score, lives: s.lives, time: s.time, won: s.won, reason: s.reason,
      collected: s.collected, eggsLeft: EGG_TOTAL - s.collected, stolen: s.stolen, liftRides: s.liftRides,
      player: Object.assign({}, s.player), duck: Object.assign({}, s.duck), hen: Object.assign({}, s.hen), lift: Object.assign({}, s.lift),
      eggs: s.eggs.map(e => Object.assign({}, e)),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.ChuckieCore = {
    W, H, HEADER_H, MAX_LEVEL, START_LIVES, FLOORS, LADDERS, LIFT_X, LIFT_TOP_FLOOR, LIFT_BOTTOM_FLOOR, LIFT_TOP, LIFT_BOTTOM, X_MIN, X_MAX, SPAWN_X, SPAWN_FLOOR, DUCK_X, NEST_X, NEST_FLOOR,
    PLAYER_SPEED, CLIMB_SPEED, EGG_TOTAL, EGG_POINTS, STAGE_BONUS, WIN_BONUS, LIFE_BONUS, INVULN_TIME, HEN_MIN_EGGS, EGG_SPOTS, LEVELS,
    create, start, update, setMove, counts
  };
})();
