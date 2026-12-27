(function () {
  const W = 720, H = 640, HEADER_H = 58, GROUND_Y = 574, PLAYER_Y = GROUND_Y - 20, PLAYER_HALF = 26, PLAYER_SPEED = 235, PLAYER_RADIUS = 16;
  const BULLET_SPEED = 580, BULLET_COOLDOWN = 0.15, BULLET_RADIUS = 5, MAX_PLAYER_BULLETS = 2, START_LIVES = 3, MAX_WAVE = 3, WAVE_BONUS = 500, WIN_BONUS = 1000, LIFE_BONUS = 300, INVULN_TIME = 1.5, RESPAWN_X = W / 2, MAX_LOG = 26;
  const LARGE_RADIUS = 20, SMALL_RADIUS = 13, LARGE_POINTS = 100, SMALL_POINTS = 50;
  const WAVES = [
    { id: 1, cols: 5, rows: 1, y0: 168, rowGap: 62, x0: 120, xGap: 120, splits: false, formSpeed: 34, diveEvery: 2.2, diveSpeed: 182, enemyBulletSpeed: 174, enemyBulletEvery: 1.0 },
    { id: 2, cols: 5, rows: 1, y0: 176, rowGap: 62, x0: 120, xGap: 120, splits: true, formSpeed: 46, diveEvery: 1.85, diveSpeed: 196, enemyBulletSpeed: 188, enemyBulletEvery: 1.0 },
    { id: 3, cols: 3, rows: 2, y0: 142, rowGap: 72, x0: 150, xGap: 190, splits: true, formSpeed: 58, diveEvery: 1.5, diveSpeed: 210, enemyBulletSpeed: 200, enemyBulletEvery: 1.0 }
  ];
  const WAVE_NAMES = ['Frozen Scouts', 'Split Flight', 'Diving Brood'];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function makeWave(s, n) {
    const def = WAVES[n - 1]; s.wave = n; s.def = def; s.name = WAVE_NAMES[n - 1]; s.formationX = 0; s.formationDir = 1; s.diveTimer = 1.6; s.enemies = []; s.enemySeq = 0;
    for (let r = 0; r < def.rows; r += 1) for (let c = 0; c < def.cols; c += 1) {
      s.enemySeq += 1; s.enemies.push({ id: s.enemySeq, enemyType: 'large', type: 'large', col: c, row: r, baseX: def.x0 + c * def.xGap, baseY: def.y0 + r * def.rowGap, x: def.x0 + c * def.xGap, y: def.y0 + r * def.rowGap, state: 'formation', vy: 0, vx: 0, phase: (c * 1.3 + r * 2.1), split: def.splits, points: LARGE_POINTS, radius: LARGE_RADIUS });
    }
  }
  function create() {
    const s = { phase: 'ready', log: [], bullets: [], enemyBullets: [], wave: 1, score: 0, lives: START_LIVES, time: 0, won: false, reason: null, player: { x: RESPAWN_X, invuln: 0, cooldown: 0, moveDir: 0 } };
    makeWave(s, 1); s.phase = 'ready'; s.log = [];
    return s;
  }
  function start(s) {
    s.phase = 'playing'; s.score = 0; s.lives = START_LIVES; s.time = 0; s.won = false; s.reason = null; s.log = []; s.bullets = []; s.enemyBullets = []; s.bulletSeq = 0; s.ebulletSeq = 0; s.player = { x: RESPAWN_X, invuln: 1.0, cooldown: 0, moveDir: 0 }; s.moveDir = 0;
    makeWave(s, 1); s.enemies.forEach(e => { e.x = e.baseX; e.y = e.baseY; });
    addLog(s, 'demon.intro', {}, 'system'); addLog(s, 'demon.waveStart', { wave: 1, enemies: s.def.cols * s.def.rows, name: WAVE_NAMES[0] }, 'system');
    return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function setMove(s, dir) {
    if (s.phase !== 'playing') return false;
    let v = 0;
    if (typeof dir === 'number') v = dir < 0 ? -1 : dir > 0 ? 1 : 0;
    else if (dir === 'left') v = -1; else if (dir === 'right') v = 1;
    else if (dir && typeof dir === 'object') v = (dir.right ? 1 : 0) - (dir.left ? 1 : 0);
    s.moveDir = clamp(v, -1, 1); return true;
  }
  function fire(s) {
    if (s.phase !== 'playing' || s.player.cooldown > 0 || s.bullets.length >= MAX_PLAYER_BULLETS) return false;
    s.bulletSeq += 1; s.bullets.push({ id: s.bulletSeq, x: s.player.x, y: GROUND_Y - 42, vy: -BULLET_SPEED });
    s.player.cooldown = BULLET_COOLDOWN; s.pendingEvents = (s.pendingEvents || []).concat([{ type: 'shoot', x: s.player.x, y: GROUND_Y - 44 }]); return true;
  }
  function spawnSmall(s, x, y, dirSign, ev) {
    s.enemySeq += 1; s.enemies.push({ id: s.enemySeq, enemyType: 'small', type: 'small', x, y, vx: dirSign * 78, vy: 118, phase: s.enemySeq * 0.9, points: SMALL_POINTS, radius: SMALL_RADIUS });
    ev.push({ type: 'demonSplit', x, y, dir: dirSign });
  }
  function hitPlayer(s, ev, reason, hx, hy) {
    s.lives -= 1; s.player.invuln = 0; s.bullets = []; s.enemyBullets = [];
    for (const e of s.enemies) if (e.type === 'large' && e.state === 'diving') e.state = 'formation';
    if (s.lives <= 0) {
      s.lives = 0; s.phase = 'lost'; s.won = false; s.reason = reason; s.moveDir = 0;
      addLog(s, 'demon.hit', { lives: 0 }, 'bad'); addLog(s, 'demon.matchLost', { score: s.score }, 'bad');
      ev.push({ type: 'hit', reason, lives: 0, x: hx, y: hy }); ev.push({ type: 'matchEnd', won: false, score: s.score, reason });
      return false;
    }
    addLog(s, 'demon.hit', { lives: s.lives }, 'bad'); ev.push({ type: 'hit', reason, lives: s.lives, x: hx, y: hy });
    s.player.x = RESPAWN_X; s.player.invuln = INVULN_TIME; s.player.cooldown = 0; s.moveDir = 0;
    ev.push({ type: 'respawn', x: s.player.x, y: PLAYER_Y, lives: s.lives, invuln: INVULN_TIME });
    return true;
  }
  function finishWave(s, ev) {
    const cleared = s.wave; s.score += WAVE_BONUS; addLog(s, 'demon.waveClear', { wave: cleared, bonus: WAVE_BONUS }, 'good');
    if (cleared < MAX_WAVE) {
      ev.push({ type: 'waveClear', wave: cleared, bonus: WAVE_BONUS, nextWave: cleared + 1 });
      s.player.x = RESPAWN_X; s.player.invuln = 0.9; s.player.cooldown = 0; s.enemyBullets = []; s.bullets = []; s.moveDir = 0;
      makeWave(s, cleared + 1);
      addLog(s, 'demon.waveStart', { wave: s.wave, enemies: s.def.cols * s.def.rows, name: WAVE_NAMES[s.wave - 1] }, 'system');
      ev.push({ type: 'waveStart', wave: s.wave, enemies: s.def.cols * s.def.rows, name: WAVE_NAMES[s.wave - 1] });
    } else {
      const bonus = WIN_BONUS + s.lives * LIFE_BONUS; s.score += bonus; s.phase = 'won'; s.won = true; s.reason = 'clear'; s.moveDir = 0;
      addLog(s, 'demon.matchWon', { score: s.score }, 'good'); ev.push({ type: 'waveClear', wave: cleared, bonus: WAVE_BONUS, nextWave: null }); ev.push({ type: 'matchEnd', won: true, score: s.score, bonus });
    }
  }
  function update(s, dt) {
    if (s.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return [];
    const step = Math.min(dt, 0.05), ev = [], def = s.def, p = s.player;
    if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    s.time += step;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);
    if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - step);
    p.x = clamp(p.x + (s.moveDir || 0) * PLAYER_SPEED * step, 38, W - 38);
    // formation movement
    s.formationX += s.formationDir * def.formSpeed * step;
    const maxShift = 84;
    if (s.formationX > maxShift) { s.formationX = maxShift; s.formationDir = -1; } else if (s.formationX < -maxShift) { s.formationX = -maxShift; s.formationDir = 1; }
    // start a dive
    s.diveTimer -= step;
    if (s.diveTimer <= 0) {
      const candidates = s.enemies.filter(e => e.type === 'large' && e.state === 'formation');
      if (candidates.length) {
        const e = candidates[0]; e.state = 'diving';
        const tx = p.x, ty = GROUND_Y - 12, dx = tx - e.x, dy = Math.max(40, ty - e.y), len = Math.hypot(dx, dy) || 1;
        e.vx = (dx / len) * def.diveSpeed; e.vy = (dy / len) * def.diveSpeed;
        ev.push({ type: 'demonDive', id: e.id, x: e.x, y: e.y });
        // aimed enemy shot
        const bl = Math.hypot(tx - e.x, (GROUND_Y - 20) - e.y) || 1;
        s.ebulletSeq += 1; s.enemyBullets.push({ id: s.ebulletSeq, x: e.x, y: e.y + 10, vx: ((tx - e.x) / bl) * def.enemyBulletSpeed, vy: (((GROUND_Y - 20) - e.y) / bl) * def.enemyBulletSpeed });
        ev.push({ type: 'enemyShoot', id: s.ebulletSeq, x: e.x, y: e.y + 10 });
      }
      s.diveTimer = candidates.length ? def.diveEvery : 0.35;
    }
    // update enemies
    for (let i = s.enemies.length - 1; i >= 0; i -= 1) {
      const e = s.enemies[i];
      if (e.type === 'large') {
        if (e.state === 'formation') { e.x = clamp(e.baseX + s.formationX, 50, W - 50); e.y = e.baseY + Math.sin(s.time * 2.1 + e.phase) * 6; }
        else { e.x += e.vx * step; e.y += e.vy * step; if (e.y > 654) e.state = 'formation'; }
      } else { e.x += e.vx * step + Math.sin(s.time * 4 + e.phase) * 22 * step; e.y += e.vy * step; if (e.y > 654) s.enemies.splice(i, 1); }
    }
    // player bullets
    for (let i = s.bullets.length - 1; i >= 0; i -= 1) {
      const b = s.bullets[i]; b.y -= BULLET_SPEED * step;
      if (b.y < 70) { s.bullets.splice(i, 1); continue; }
      let hitIdx = -1;
      for (let j = 0; j < s.enemies.length; j += 1) { const e = s.enemies[j], r = e.radius + BULLET_RADIUS; if ((e.x - b.x) * (e.x - b.x) + (e.y - b.y) * (e.y - b.y) <= r * r) { hitIdx = j; break; } }
      if (hitIdx >= 0) {
        const e = s.enemies[hitIdx]; s.bullets.splice(i, 1); s.enemies.splice(hitIdx, 1); s.score += e.points;
        ev.push({ type: 'demonKilled', id: e.id, enemyType: e.type, points: e.points, x: e.x, y: e.y });
        if (e.type === 'large' && e.split) { spawnSmall(s, e.x - 14, e.y + 4, -1, ev); spawnSmall(s, e.x + 14, e.y + 4, 1, ev); }
      }
    }
    // enemy bullets
    const pcy = GROUND_Y - 16;
    for (let i = s.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = s.enemyBullets[i]; b.x += b.vx * step; b.y += b.vy * step;
      if (b.y > 640 || b.x < -30 || b.x > W + 30) { s.enemyBullets.splice(i, 1); continue; }
      const dx = b.x - p.x, dy = b.y - pcy;
      if (dx * dx + dy * dy <= (PLAYER_RADIUS + 4) * (PLAYER_RADIUS + 4)) {
        if (p.invuln <= 0) { s.enemyBullets.splice(i, 1); const alive = hitPlayer(s, ev, 'bullet', b.x, b.y); if (!alive) return ev; }
      }
    }
    // enemy-player collisions
    if (p.invuln <= 0 && s.phase === 'playing') {
      for (let i = s.enemies.length - 1; i >= 0; i -= 1) {
        const e = s.enemies[i], dx = e.x - p.x, dy = e.y - pcy, r = e.radius + PLAYER_RADIUS - 4;
        if (dx * dx + dy * dy <= r * r) {
          s.enemies.splice(i, 1); ev.push({ type: 'demonRam', id: e.id, enemyType: e.type, x: e.x, y: e.y });
          const alive = hitPlayer(s, ev, 'demon', e.x, e.y); if (!alive) return ev; break;
        }
      }
    }
    // wave clear check
    if (s.phase === 'playing' && s.enemies.length === 0) finishWave(s, ev);
    return ev;
  }
  function counts(s) {
    return {
      phase: s.phase, wave: s.wave, maxWave: MAX_WAVE, name: s.name, score: s.score, lives: s.lives, time: s.time, won: s.won, reason: s.reason, moveDir: s.moveDir,
      player: Object.assign({}, s.player), enemies: s.enemies.map(e => Object.assign({}, e)), bullets: s.bullets.map(b => Object.assign({}, b)), enemyBullets: s.enemyBullets.map(b => Object.assign({}, b)),
      log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }))
    };
  }
  window.DemonAttackCore = {
    W, H, HEADER_H, GROUND_Y, PLAYER_Y, PLAYER_HALF, PLAYER_SPEED, PLAYER_RADIUS, BULLET_SPEED, BULLET_COOLDOWN, BULLET_RADIUS, MAX_PLAYER_BULLETS, START_LIVES, MAX_WAVE, WAVE_BONUS, WIN_BONUS, LIFE_BONUS, INVULN_TIME, RESPAWN_X,
    LARGE_RADIUS, SMALL_RADIUS, LARGE_POINTS, SMALL_POINTS, WAVES, WAVE_NAMES, create, start, update, setMove, fire, counts
  };
})();
