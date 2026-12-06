(function () {
  const Core = window.SpyHunterCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('spy-hunter-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('spy-hunter-overlay');
  const overlayTitle = document.getElementById('spy-hunter-overlay-title');
  const overlayText = document.getElementById('spy-hunter-overlay-text');
  const overlayNext = document.getElementById('spy-hunter-overlay-next');
  const statusDot = document.getElementById('spy-hunter-status-dot');
  const statusText = document.getElementById('spy-hunter-status-text');
  const scoreEl = document.getElementById('spy-hunter-score');
  const livesEl = document.getElementById('spy-hunter-lives');
  const oilEl = document.getElementById('spy-hunter-oil');
  const distanceEl = document.getElementById('spy-hunter-distance');
  const levelEl = document.getElementById('spy-hunter-level');
  const speedEl = document.getElementById('spy-hunter-speed');
  const speedFill = document.getElementById('spy-hunter-speed-fill');
  const weaponEl = document.getElementById('spy-hunter-weapon');
  const bestEl = document.getElementById('spy-hunter-best');
  const leftButton = document.getElementById('spy-hunter-left');
  const rightButton = document.getElementById('spy-hunter-right');
  const fireButton = document.getElementById('spy-hunter-fire');
  const oilButton = document.getElementById('spy-hunter-oil-button');
  const newButton = document.getElementById('spy-hunter-new');

  const LOGICAL_W = 720;
  const LOGICAL_H = 640;
  const ROAD_X = 150;
  const ROAD_W = 420;
  const LANE_W = ROAD_W / Core.LANES;
  const FIXED_STEP = 1 / 120;
  const STORAGE_KEY = 'wlmg-spy-hunter-best';
  const CAR_COLORS = ['#e4572e', '#4cc9f0', '#b197fc', '#f6d365'];
  const PARTICLE_COLORS = ['#ffd166', '#ff6b6b', '#4cc9f0', '#8ce99a', '#f4a261'];

  const state = {
    game: Core.create(),
    best: loadBest(),
    overlayShown: false,
    status: null,
    particles: [],
    popups: [],
    flashUntil: 0,
    flashColor: 'rgba(228, 87, 46, 0.28)',
    shakeUntil: 0,
    dpr: 1,
    accumulator: 0,
    hudTimer: 0,
    lastTime: performance.now()
  };

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function loadBest() {
    try {
      const value = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10);
      return Number.isFinite(value) && value >= 0 ? value : null;
    } catch (error) {
      return null;
    }
  }

  function saveBest() {
    try {
      localStorage.setItem(STORAGE_KEY, String(state.best));
    } catch (error) {
      // The game still runs if storage is unavailable.
    }
  }

  function syncBest() {
    if (state.best === null || state.game.score > state.best) {
      state.best = state.game.score;
      saveBest();
    }
  }

  function roadX(normalizedX) {
    return ROAD_X + normalizedX * ROAD_W;
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const width = Math.round(LOGICAL_W * dpr);
    const height = Math.round(LOGICAL_H * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function roundRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
  }

  function drawTerrain() {
    const ground = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    ground.addColorStop(0, '#162a24');
    ground.addColorStop(0.5, '#12231f');
    ground.addColorStop(1, '#0c1917');
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
    ctx.lineWidth = 1;
    for (let index = 0; index < 26; index += 1) {
      const x = (index * 97 + 31) % LOGICAL_W;
      const y = (index * 67 + 19) % LOGICAL_H;
      ctx.beginPath();
      ctx.arc(x, y, 8 + (index % 3) * 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawScenery() {
    const scroll = state.game.distance * 1.35;
    for (let index = 0; index < 16; index += 1) {
      const y = ((index * 91 + scroll) % (LOGICAL_H + 120)) - 60;
      const leftX = 34 + ((index * 37) % 58);
      const rightX = LOGICAL_W - 34 - ((index * 53) % 58);
      drawTree(leftX, y, 1 + (index % 3) * 0.15);
      drawTree(rightX, y + 38, 0.85 + (index % 4) * 0.12);
      if (index % 3 === 0) {
        ctx.fillStyle = 'rgba(140, 128, 96, 0.5)';
        ctx.beginPath();
        ctx.ellipse(rightX + 12, y + 82, 7, 5, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawTree(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.ellipse(4, 12, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4b3724';
    ctx.fillRect(-2, 4, 4, 16);
    ctx.fillStyle = '#2b5a3f';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3e7a53';
    ctx.beginPath();
    ctx.arc(-5, -5, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawRoad() {
    const scroll = state.game.distance * 1.2;

    ctx.fillStyle = '#8d7a58';
    ctx.fillRect(ROAD_X - 20, 0, 20, LOGICAL_H);
    ctx.fillRect(ROAD_X + ROAD_W, 0, 20, LOGICAL_H);

    ctx.fillStyle = '#242c3b';
    ctx.fillRect(ROAD_X, 0, ROAD_W, LOGICAL_H);

    const shoulder = ctx.createLinearGradient(ROAD_X, 0, ROAD_X + 26, 0);
    shoulder.addColorStop(0, 'rgba(0, 0, 0, 0.28)');
    shoulder.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shoulder;
    ctx.fillRect(ROAD_X, 0, 26, LOGICAL_H);

    ctx.fillStyle = '#f6d365';
    ctx.fillRect(ROAD_X + 3, 0, 3, LOGICAL_H);
    ctx.fillRect(ROAD_X + ROAD_W - 6, 0, 3, LOGICAL_H);

    const spacing = 66;
    const offset = scroll % spacing;
    ctx.fillStyle = 'rgba(247, 241, 227, 0.58)';
    for (let lane = 1; lane < Core.LANES; lane += 1) {
      const x = ROAD_X + lane * LANE_W - 2;
      for (let y = -spacing + offset; y < LOGICAL_H + spacing; y += spacing) {
        ctx.fillRect(x, y, 4, 36);
      }
    }

    ctx.strokeStyle = 'rgba(220, 228, 238, 0.4)';
    ctx.lineWidth = 2;
    [ROAD_X - 12, ROAD_X + ROAD_W + 10].forEach((x) => {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, LOGICAL_H);
      ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(220, 228, 238, 0.18)';
    ctx.lineWidth = 1;
    for (let y = (scroll * 0.9) % 48; y < LOGICAL_H + 48; y += 48) {
      ctx.beginPath();
      ctx.moveTo(ROAD_X - 18, y);
      ctx.lineTo(ROAD_X - 4, y);
      ctx.moveTo(ROAD_X + ROAD_W + 4, y);
      ctx.lineTo(ROAD_X + ROAD_W + 18, y);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
    for (let index = 0; index < 6; index += 1) {
      const y = ((index * 117 + scroll * 0.65) % (LOGICAL_H + 80)) - 40;
      ctx.fillRect(ROAD_X + 30 + (index % 3) * 112, y, 34, 3);
    }
  }

  function drawSlicks() {
    state.game.slicks.forEach((slick) => {
      const x = roadX(slick.x);
      const y = slick.y * LOGICAL_H;
      ctx.fillStyle = 'rgba(10, 10, 14, 0.8)';
      ctx.beginPath();
      ctx.ellipse(x, y, 27, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(177, 151, 252, 0.3)';
      ctx.beginPath();
      ctx.ellipse(x - 5, y - 3, 10, 4, -0.3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawWheels(x, y, height, width) {
    const side = width / 2;
    ctx.fillStyle = '#0b0d13';
    ctx.fillRect(x - side - 3, y - height / 2 + 8, 6, 15);
    ctx.fillRect(x + side - 3, y - height / 2 + 8, 6, 15);
    ctx.fillRect(x - side - 3, y + height / 2 - 23, 6, 15);
    ctx.fillRect(x + side - 3, y + height / 2 - 23, 6, 15);
  }

  function drawPlayerCar() {
    const game = state.game;
    const x = roadX(game.playerX);
    const y = Core.PLAYER_Y * LOGICAL_H;
    const invulnerable = game.time < game.invulnUntil;
    if (invulnerable && Math.floor(game.time * 14) % 2 === 0) {
      return;
    }
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(3, 10, 26, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    drawWheels(0, 0, 60, 40);
    const body = ctx.createLinearGradient(0, -31, 0, 31);
    body.addColorStop(0, '#f6fbff');
    body.addColorStop(0.45, '#c7d7e8');
    body.addColorStop(1, '#7f94aa');
    roundRect(-20, -31, 40, 62, 10);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#4cc9f0';
    ctx.fillRect(-3, -24, 6, 37);
    ctx.fillStyle = '#1b2b3f';
    ctx.beginPath();
    ctx.moveTo(-13, -12);
    ctx.lineTo(13, -12);
    ctx.lineTo(10, 2);
    ctx.lineTo(-10, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(-14, 7, 28, 4);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-15, -31, 8, 5);
    ctx.fillRect(7, -31, 8, 5);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(-16, 27, 8, 4);
    ctx.fillRect(8, 27, 8, 4);

    if (game.time < game.twinUntil) {
      ctx.fillStyle = '#d7e3f2';
      ctx.fillRect(-9, -38, 4, 10);
      ctx.fillRect(5, -38, 4, 10);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-9, -40, 4, 3);
      ctx.fillRect(5, -40, 4, 3);
    }
    ctx.restore();
  }

  function drawEnemy(enemy) {
    const x = roadX(enemy.x);
    const y = enemy.y * LOGICAL_H;
    if (y < -80 || y > LOGICAL_H + 80) {
      return;
    }
    ctx.save();
    ctx.translate(x, y);

    if (enemy.type === 'van') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.ellipse(3, 8, 25, 33, 0, 0, Math.PI * 2);
      ctx.fill();
      drawWheels(0, 0, 62, 42);
      roundRect(-21, -30, 42, 60, 8);
      ctx.fillStyle = '#2f6b4f';
      ctx.fill();
      ctx.strokeStyle = '#8ce99a';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#8ce99a';
      ctx.fillRect(-21, -4, 42, 8);
      ctx.fillStyle = '#0d1917';
      ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', 0, -15);
      ctx.fillStyle = Math.floor(state.game.time * 8) % 2 === 0 ? '#ffd166' : '#ff6b6b';
      ctx.fillRect(-12, -35, 24, 4);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-14, 27, 7, 4);
      ctx.fillRect(7, 27, 7, 4);
      ctx.restore();
      return;
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(2, 8, 21, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    if (enemy.type === 'truck') {
      drawWheels(0, 0, 70, 46);
      roundRect(-23, -35, 46, 70, 6);
      ctx.fillStyle = '#6b7a86';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.stroke();
      ctx.fillStyle = '#3d4a57';
      ctx.fillRect(-18, -28, 36, 36);
      ctx.fillStyle = '#f6d365';
      ctx.fillRect(-18, 25, 10, 5);
      ctx.fillRect(8, 25, 10, 5);
      ctx.fillStyle = '#ff6b6b';
      ctx.fillRect(-16, -34, 8, 3);
      ctx.fillRect(8, -34, 8, 3);
      ctx.restore();
      return;
    }

    const color = CAR_COLORS[enemy.id % CAR_COLORS.length];
    const height = enemy.type === 'sport' ? 54 : 58;
    const width = enemy.type === 'sport' ? 30 : 36;
    drawWheels(0, 0, height + 2, width);
    roundRect(-width / 2, -height / 2, width, height, 8);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#17212e';
    ctx.beginPath();
    ctx.moveTo(-9, -11);
    ctx.lineTo(9, -11);
    ctx.lineTo(7, 3);
    ctx.lineTo(-7, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(-width / 2 + 3, 7, width - 6, 4);
    ctx.fillStyle = '#fff4c2';
    ctx.fillRect(-width / 2 + 4, height / 2 - 5, 7, 4);
    ctx.fillRect(width / 2 - 11, height / 2 - 5, 7, 4);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(-width / 2 + 4, -height / 2 + 2, 7, 3);
    ctx.fillRect(width / 2 - 11, -height / 2 + 2, 7, 3);
    ctx.restore();
  }

  function drawBullets() {
    state.game.bullets.forEach((bullet) => {
      const x = roadX(bullet.x);
      const y = bullet.y * LOGICAL_H;
      ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
      ctx.beginPath();
      ctx.ellipse(x, y, 7, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      roundRect(x - 2, y - 8, 4, 16, 2);
      ctx.fill();
    });
  }

  function drawEffects() {
    state.particles.forEach((particle) => {
      const alpha = Math.max(0, particle.life / particle.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    state.popups.forEach((popup) => {
      const alpha = Math.max(0, popup.life / popup.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffd166';
      ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawDamageFlash(now) {
    if (now >= state.flashUntil) {
      return;
    }
    const alpha = Math.max(0, (state.flashUntil - now) / 260) * 0.35;
    ctx.fillStyle = state.flashColor;
    ctx.globalAlpha = alpha;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.globalAlpha = 1;
  }

  function draw() {
    const now = performance.now();
    drawTerrain();
    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 260) * 5;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawRoad();
    drawScenery();
    drawSlicks();
    state.game.enemies.forEach(drawEnemy);
    drawPlayerCar();
    drawBullets();
    drawEffects();
    ctx.restore();
    drawDamageFlash(now);
  }

  function spawnBurst(nx, ny, color, count) {
    const x = roadX(nx);
    const y = ny * LOGICAL_H;
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 120;
      const life = 0.3 + Math.random() * 0.3;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: 0.6,
        color,
        size: 2.5 + Math.random() * 4
      });
    }
  }

  function spawnPopup(nx, ny, text) {
    state.popups.push({
      x: roadX(nx),
      y: ny * LOGICAL_H - 8,
      text,
      life: 0.85,
      maxLife: 0.85
    });
  }

  function updateEffects(dt) {
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 180 * dt;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.popups.forEach((popup) => {
      popup.y -= 24 * dt;
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
  }

  function setStatus(key, values, seconds) {
    const now = performance.now();
    state.status = {
      key,
      values: values || {},
      until: seconds ? now + seconds * 1000 : 0
    };
  }

  function statusMessage() {
    const game = state.game;
    const now = performance.now();
    if (state.status && (!state.status.until || now < state.status.until)) {
      return format(t(state.status.key), state.status.values);
    }
    state.status = null;
    if (game.phase === 'ready') {
      return t('spy.readyStatus');
    }
    if (game.phase === 'lost') {
      return t('spy.lostStatus');
    }
    return format(t('spy.playingStatus'), {
      level: Core.levelFor(game.distance),
      mph: Math.round(game.speed * 100),
      lives: game.lives
    });
  }

  function renderStatus() {
    const game = state.game;
    statusDot.className = `spy-hunter-status-dot ${game.phase}`;
    statusText.textContent = statusMessage();
  }

  function renderWeapon() {
    const remaining = Math.max(0, state.game.twinUntil - state.game.time);
    if (remaining > 0) {
      weaponEl.textContent = format(t('spy.weaponTwin'), { seconds: Math.ceil(remaining) });
      weaponEl.classList.add('is-twin');
    } else {
      weaponEl.textContent = t('spy.weaponGun');
      weaponEl.classList.remove('is-twin');
    }
  }

  function renderButtons() {
    const playing = state.game.phase === 'playing';
    leftButton.disabled = !playing;
    rightButton.disabled = !playing;
    fireButton.disabled = !playing;
    oilButton.disabled = !playing || state.game.oil <= 0;
  }

  function updateHUD() {
    const game = state.game;
    const counts = Core.counts(game);
    scoreEl.textContent = String(counts.score);
    livesEl.textContent = String(counts.lives);
    oilEl.textContent = `${counts.oil} / ${counts.oilMax}`;
    bestEl.textContent = state.best === null ? '—' : String(state.best);
    distanceEl.textContent = `${(counts.distance / 1000).toFixed(1)} km`;
    levelEl.textContent = String(counts.level);
    speedEl.textContent = `${counts.mph} mph`;
    speedFill.style.width = `${Math.max(0, Math.min(1, (counts.speed - 0.4) / 0.75)) * 100}%`;
    renderWeapon();
    renderButtons();
    renderStatus();
  }

  function renderOverlay() {
    const game = state.game;
    if (game.phase === 'playing') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    if (game.phase === 'ready') {
      overlayTitle.textContent = t('spy.readyTitle');
      overlayText.textContent = t('spy.readyText');
      overlayNext.textContent = t('spy.startRun');
    } else {
      overlayTitle.textContent = t('spy.lostTitle');
      overlayText.textContent = format(t('spy.lostText'), {
        distance: (game.distance / 1000).toFixed(1),
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('spy.playAgain');
    }
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function handleEvents(events) {
    if (!events.length) {
      return;
    }
    const now = performance.now();
    let dirty = false;
    let showOverlay = false;
    events.forEach((event) => {
      if (event.type === 'hit') {
        spawnBurst(event.x, event.y, PARTICLE_COLORS[1], 8);
        spawnPopup(event.x, event.y, `+${event.points}`);
        setStatus('spy.hitStatus', { points: event.points }, 1.8);
        dirty = true;
      } else if (event.type === 'spin') {
        spawnBurst(event.x, event.y, PARTICLE_COLORS[3], 8);
        spawnPopup(event.x, event.y, `+${event.points}`);
        setStatus('spy.spinStatus', { points: event.points }, 1.8);
        dirty = true;
      } else if (event.type === 'damage') {
        state.flashUntil = now + 260;
        state.flashColor = 'rgba(228, 87, 46, 0.34)';
        state.shakeUntil = now + 280;
        spawnBurst(event.x, event.y, PARTICLE_COLORS[1], 14);
        setStatus('spy.damageStatus', { lives: event.lives }, 2);
        dirty = true;
      } else if (event.type === 'pickup') {
        state.flashUntil = now + 320;
        state.flashColor = 'rgba(76, 201, 240, 0.24)';
        spawnBurst(event.x, event.y, PARTICLE_COLORS[2], 18);
        spawnPopup(event.x, event.y, `+${event.points}`);
        setStatus('spy.pickupStatus', { oil: event.oil }, 2.6);
        dirty = true;
      } else if (event.type === 'oil') {
        setStatus('spy.oilStatus', { oil: event.oil }, 1.6);
        dirty = true;
      } else if (event.type === 'van') {
        setStatus('spy.vanStatus', {}, 2.2);
        dirty = true;
      } else if (event.type === 'lost') {
        syncBest();
        setStatus('spy.lostStatus', {}, 0);
        clearControls();
        dirty = true;
        showOverlay = true;
      }
    });
    if (dirty) {
      updateHUD();
    }
    if (showOverlay) {
      renderOverlay();
    }
  }

  function clearControls() {
    Core.CONTROLS.forEach((control) => {
      Core.setControl(state.game, control, false);
    });
  }

  function doOil() {
    if (state.game.phase !== 'playing') {
      return;
    }
    const result = Core.useOil(state.game);
    if (!result.ok) {
      setStatus(`spy.error.${result.error}`, {}, 1.6);
      renderStatus();
      return;
    }
    handleEvents(result.events);
  }

  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.25);
    state.lastTime = now;
    if (state.game.phase === 'playing') {
      state.accumulator += delta;
      let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 120) {
        const events = Core.update(state.game, FIXED_STEP);
        if (events.length) {
          handleEvents(events);
        }
        state.accumulator -= FIXED_STEP;
        steps += 1;
      }
      if (steps >= 120) {
        state.accumulator = 0;
      }
    }
    state.hudTimer += delta;
    if (state.hudTimer >= 0.1) {
      state.hudTimer = 0;
      updateHUD();
    }
    updateEffects(delta);
    draw();
    window.requestAnimationFrame(frame);
  }

  function startGame() {
    state.game = Core.create();
    Core.start(state.game);
    state.status = null;
    state.particles = [];
    state.popups = [];
    state.flashUntil = 0;
    state.shakeUntil = 0;
    state.overlayShown = false;
    state.accumulator = 0;
    state.hudTimer = 0;
    state.lastTime = performance.now();
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function bindHold(button, control) {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      Core.setControl(state.game, control, true);
      canvas.focus({ preventScroll: true });
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => {
      button.addEventListener(name, () => {
        Core.setControl(state.game, control, false);
      });
    });
  }

  bindHold(leftButton, 'left');
  bindHold(rightButton, 'right');
  bindHold(fireButton, 'fire');

  oilButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    doOil();
    canvas.focus({ preventScroll: true });
  });

  newButton.addEventListener('click', startGame);
  overlayNext.addEventListener('click', startGame);

  const keyMap = {
    ArrowLeft: 'left',
    a: 'left',
    A: 'left',
    ArrowRight: 'right',
    d: 'right',
    D: 'right',
    ArrowUp: 'up',
    w: 'up',
    W: 'up',
    ArrowDown: 'down',
    s: 'down',
    S: 'down',
    ' ': 'fire',
    f: 'fire',
    F: 'fire'
  };

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    if (event.key === 'r' || event.key === 'R') {
      event.preventDefault();
      startGame();
      return;
    }
    if (event.key === 'o' || event.key === 'O' || event.key === 'Shift') {
      if (!event.repeat) {
        event.preventDefault();
        doOil();
      }
      return;
    }
    const control = keyMap[event.key];
    if (!control) {
      return;
    }
    if ((event.key === ' ' || event.key === 'Enter') && target && target.closest && target.closest('button, a')) {
      return;
    }
    event.preventDefault();
    Core.setControl(state.game, control, true);
  });

  document.addEventListener('keyup', (event) => {
    const control = keyMap[event.key];
    if (!control) {
      return;
    }
    Core.setControl(state.game, control, false);
  });

  window.addEventListener('blur', clearControls);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearControls();
    }
  });

  document.addEventListener('languagechange', () => {
    const active = document.activeElement;
    updateHUD();
    renderOverlay();
    if (active && active.id === 'lang-toggle') {
      if (state.game.phase === 'playing') {
        canvas.focus({ preventScroll: true });
      } else {
        overlayNext.focus({ preventScroll: true });
      }
    }
  });

  window.addEventListener('resize', setupCanvas);

  setupCanvas();
  updateHUD();
  renderOverlay();
  window.requestAnimationFrame(frame);

  window.SpyHunterGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
