(function () {
  const W = 720, H = 640, HEADER_H = 58; const START_LIVES = 3, MAX_WAVE = 3, PLAYER_RADIUS = 15, ENEMY_RADIUS = 17;
  const GRAVITY = 520, THRUST = 1150, MOVE_ACC = 780, MAX_VX = 230, MAX_UP = 300, MAX_DOWN = 360; const WATER_START = 640, WATER_MIN = 500, WATER_RISE = 7;
  const WAVE_BONUS = [500, 800, 1200], POP_ENEMY_POINTS = 100, DEFEAT_ENEMY_POINTS = 200, WIN_BONUS = 1000, LIFE_BONUS = 300, MAX_LOG = 30;
  const WAVE_DEFS = [
    [{ x: 540, baseY: 220, minX: 430, maxX: 660, speed: 85, dir: -1, bobAmp: 24, rate: 1.7, phase: 0 }, { x: 590, baseY: 370, minX: 400, maxX: 660, speed: 75, dir: 1, bobAmp: 28, rate: 2.1, phase: 1.3 }],
    [{ x: 520, baseY: 180, minX: 340, maxX: 670, speed: 92, dir: -1, bobAmp: 22, rate: 1.9, phase: 0.4 }, { x: 600, baseY: 300, minX: 280, maxX: 660, speed: 82, dir: 1, bobAmp: 32, rate: 1.6, phase: 2.0 }, { x: 500, baseY: 420, minX: 330, maxX: 660, speed: 96, dir: -1, bobAmp: 24, rate: 2.3, phase: 1.1 }],
    [{ x: 540, baseY: 160, minX: 320, maxX: 670, speed: 100, dir: -1, bobAmp: 22, rate: 2.0, phase: 0.2 }, { x: 610, baseY: 260, minX: 300, maxX: 660, speed: 88, dir: 1, bobAmp: 28, rate: 1.7, phase: 1.4 }, { x: 500, baseY: 360, minX: 280, maxX: 660, speed: 94, dir: -1, bobAmp: 30, rate: 2.2, phase: 2.4 }, { x: 580, baseY: 450, minX: 340, maxX: 660, speed: 84, dir: 1, bobAmp: 20, rate: 1.8, phase: 0.8 }]
  ];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function newPlayer(x, y, invuln) { return { x: x === undefined ? 120 : x, y: y === undefined ? 300 : y, vx: 0, vy: 0, balloons: 2, thrusting: false, invuln: invuln || 0 }; }
  function spawnWave(s, n) {
    s.wave = n; s.waveDef = WAVE_DEFS[n - 1];
    s.enemies = WAVE_DEFS[n - 1].map((e, i) => ({ id: i + 1, x: e.x, y: e.baseY, baseY: e.baseY, minX: e.minX, maxX: e.maxX, vx: e.dir * e.speed, speed: e.speed, bobAmp: e.bobAmp, rate: e.rate, phase: e.phase, balloons: 2, state: 'float', alive: true }));
    s.waterY = WATER_START; s.player = newPlayer(120, 300, 1.0); s.inputDir = null; s.thrust = false;
  }
  function create(seed) {
    const s = { seed: Number.isFinite(seed) ? seed >>> 0 : 0, phase: 'ready', wave: 1, maxWave: MAX_WAVE, waveDef: [], enemies: [], score: 0, lives: START_LIVES, time: 0, waveTime: 0, waterY: WATER_START, won: false, reason: null, inputDir: null, thrust: false, player: newPlayer(), log: [] };
    spawnWave(s, 1);
    return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.waveTime = 0; s.won = false; s.reason = null; s.inputDir = null; s.thrust = false; s.log = [];
    spawnWave(s, 1);
    log(s, 'balloon.intro', {}, 'system'); log(s, 'balloon.waveStart', { wave: 1 }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    if (!s.player) return false;
    if (dir === 'left') { s.inputDir = -1; return true; }
    if (dir === 'right') { s.inputDir = 1; return true; }
    if (dir === null || dir === undefined) { s.inputDir = null; return true; }
    return false;
  }
  function setThrust(s, on) { s.thrust = !!on; if (s.player) s.player.thrusting = !!on; return true; }
  function loseLife(s, ev, reason, x, y) {
    s.lives -= 1;
    if (s.lives <= 0) {
      s.phase = 'lost'; s.won = false; s.reason = reason;
      log(s, 'balloon.hit', { lives: 0 }, 'bad'); log(s, 'balloon.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x, y }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    if (reason === 'water') s.waterY = Math.min(WATER_START, s.waterY + 30);
    log(s, 'balloon.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x, y });
    s.player = newPlayer(120, 300, 1.6);
    ev.push({ type: 'respawn', x: 120, y: 300, lives: s.lives });
    return true;
  }
  function popEnemy(s, e, ev) {
    e.balloons = Math.max(0, e.balloons - 1); s.score += POP_ENEMY_POINTS;
    ev.push({ type: 'popEnemy', id: e.id, balloons: e.balloons, x: e.x, y: e.y, points: POP_ENEMY_POINTS });
    if (e.balloons <= 0) { e.state = 'fall'; e.vy = 90; e.vx = (e.x >= s.player.x ? 1 : -1) * 55; e.stun = 0; }
  }
  function popPlayer(s, p, e, ev) {
    p.balloons = Math.max(0, p.balloons - 1);
    if (p.balloons > 0) {
      p.invuln = 1.0; p.vx = (p.x >= e.x ? 1 : -1) * 175; p.vy = 190;
      ev.push({ type: 'popPlayer', balloons: p.balloons, x: p.x, y: p.y });
      return true;
    }
    return loseLife(s, ev, 'balloons', p.x, p.y);
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !s.player || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.08), ev = [], p = s.player;
    s.time += step; s.waveTime += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    s.waterY = Math.max(WATER_MIN, s.waterY - WATER_RISE * step);
    // player float physics
    p.thrusting = s.thrust;
    if (s.inputDir) p.vx += s.inputDir * MOVE_ACC * step;
    else p.vx *= Math.max(0, 1 - 4.2 * step);
    if (!s.thrust) p.vx *= Math.max(0, 1 - 0.5 * step);
    p.vx = clamp(p.vx, -MAX_VX, MAX_VX);
    p.vy += (GRAVITY - (s.thrust ? THRUST : 0)) * step;
    p.vy = clamp(p.vy, -MAX_UP, MAX_DOWN);
    p.x += p.vx * step; p.y += p.vy * step;
    if (p.x < PLAYER_RADIUS + 6) { p.x = PLAYER_RADIUS + 6; p.vx = Math.abs(p.vx) * 0.45; }
    if (p.x > W - PLAYER_RADIUS - 6) { p.x = W - PLAYER_RADIUS - 6; p.vx = -Math.abs(p.vx) * 0.45; }
    if (p.y < HEADER_H + 26) { p.y = HEADER_H + 26; p.vy = Math.max(0, p.vy); }
    // enemies
    for (const e of s.enemies) {
      if (!e.alive) continue;
      if (e.state === 'float') {
        e.x += e.vx * step;
        if (e.x <= e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); } else if (e.x >= e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
        e.y = e.baseY + Math.sin(s.time * e.rate + e.phase) * e.bobAmp;
      } else {
        e.vy += 700 * step; e.x += e.vx * step; e.y += e.vy * step;
        if (e.y + 10 >= s.waterY || e.y > H + 30) {
          e.alive = false; s.score += DEFEAT_ENEMY_POINTS;
          ev.push({ type: 'killEnemy', id: e.id, x: clamp(e.x, 20, W - 20), y: clamp(e.y, HEADER_H + 30, H - 20), points: DEFEAT_ENEMY_POINTS });
        }
      }
    }
    // player vs enemies
    if (p.invuln <= 0) {
      for (const e of s.enemies) {
        if (!e.alive || e.state !== 'float') continue;
        const dx = p.x - e.x, dy = p.y - e.y, rr = PLAYER_RADIUS + ENEMY_RADIUS;
        if (dx * dx + dy * dy > rr * rr) continue;
        const above = p.y < e.y - 8 && p.vy > -60;
        if (above) {
          popEnemy(s, e, ev); p.vy = -310; p.vx *= 0.55; p.invuln = 0.55;
          burstBounce(ev, p, e, true);
        } else {
          burstBounce(ev, p, e, false);
          if (!popPlayer(s, p, e, ev)) return ev;
          break;
        }
      }
    }
    // water
    if (s.player.y + PLAYER_RADIUS * 0.75 >= s.waterY) { if (!loseLife(s, ev, 'water', s.player.x, s.waterY)) return ev; return ev; }
    // wave clear
    if (s.enemies.every(e => !e.alive)) {
      const cleared = s.wave, bonus = WAVE_BONUS[cleared - 1]; s.score += bonus;
      log(s, 'balloon.waveClear', { wave: cleared, bonus }, 'good');
      ev.push({ type: 'waveClear', wave: cleared, bonus, nextWave: cleared < MAX_WAVE ? cleared + 1 : null });
      if (cleared < MAX_WAVE) {
        spawnWave(s, cleared + 1);
        log(s, 'balloon.waveStart', { wave: s.wave }, 'system'); ev.push({ type: 'waveStart', wave: s.wave });
      } else {
        const winBonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += winBonus; s.phase = 'won'; s.won = true; s.reason = 'clear';
        log(s, 'balloon.matchWon', { score: s.score }, 'good');
        ev.push({ type: 'matchEnd', won: true, score: s.score, bonus: winBonus });
      }
    }
    return ev;
  }
  function burstBounce(ev, p, e, good) { ev.push({ type: 'bump', good, x: e.x, y: e.y, px: p.x, py: p.y }); }
  function enemiesLeft(s) { return s.enemies.filter(e => e.alive).length; }
  function counts(s) {
    return {
      phase: s.phase, wave: s.wave, maxWave: s.maxWave, waveDef: s.waveDef.map(e => Object.assign({}, e)), score: s.score, lives: s.lives, time: s.time, waveTime: s.waveTime, waterY: s.waterY,
      won: s.won, reason: s.reason, inputDir: s.inputDir, thrust: s.thrust, player: Object.assign({}, s.player), enemies: s.enemies.map(e => Object.assign({}, e)),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.BalloonFightCore = {
    W, H, HEADER_H, START_LIVES, MAX_WAVE, PLAYER_RADIUS, ENEMY_RADIUS, GRAVITY, THRUST, MOVE_ACC, MAX_VX, MAX_UP, MAX_DOWN, WATER_START, WATER_MIN, WATER_RISE,
    WAVE_BONUS, POP_ENEMY_POINTS, DEFEAT_ENEMY_POINTS, WIN_BONUS, LIFE_BONUS, WAVE_DEFS, create, start, setMove, setThrust, update, counts, enemiesLeft
  };
})();
