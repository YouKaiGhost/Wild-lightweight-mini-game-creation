(function () {
  const Core = window.BubbleBobbleCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('bubble-bobble-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('bubble-bobble-overlay');
  const overlayTitle = document.getElementById('bubble-bobble-overlay-title');
  const overlayText = document.getElementById('bubble-bobble-overlay-text');
  const overlayNext = document.getElementById('bubble-bobble-overlay-next');
  const statusDot = document.getElementById('bubble-bobble-status-dot');
  const statusText = document.getElementById('bubble-bobble-status-text');
  const scoreEl = document.getElementById('bubble-bobble-score');
  const livesEl = document.getElementById('bubble-bobble-lives');
  const bestEl = document.getElementById('bubble-bobble-best');
  const roomEl = document.getElementById('bubble-bobble-room');
  const enemiesEl = document.getElementById('bubble-bobble-enemies');
  const bubblesEl = document.getElementById('bubble-bobble-bubbles');
  const roomFill = document.getElementById('bubble-bobble-room-fill');
  const leftButton = document.getElementById('bubble-bobble-left');
  const rightButton = document.getElementById('bubble-bobble-right');
  const jumpButton = document.getElementById('bubble-bobble-jump');
  const fireButton = document.getElementById('bubble-bobble-fire');
  const newButton = document.getElementById('bubble-bobble-new');

  const W = Core.W;
  const H = Core.H;
  const FIXED_STEP = 1 / 120;
  const STORAGE_KEY = 'wlmg-bubble-bobble-best';
  const PLATFORM_COLORS = ['#f4a261', '#65e5ef', '#b197fc'];
  const PLAYER_COLORS = { body: '#8ce99a', dark: '#4f9e63', light: '#d8ffe0' };
  const PARTICLE_COLORS = ['#8ce99a', '#65e5ef', '#ffd166', '#ff9f9f', '#b197fc'];

  const state = {
    game: Core.create(),
    best: loadBest(),
    overlayShown: false,
    status: null,
    particles: [],
    popups: [],
    banner: null,
    flashUntil: 0,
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

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const width = Math.round(W * dpr);
    const height = Math.round(H * dpr);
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

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1d2b4d');
    sky.addColorStop(0.55, '#17233e');
    sky.addColorStop(1, '#0d1426');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const moonGlow = ctx.createRadialGradient(568, 106, 10, 568, 106, 110);
    moonGlow.addColorStop(0, 'rgba(255, 244, 194, 0.3)');
    moonGlow.addColorStop(1, 'rgba(255, 244, 194, 0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(430, 0, 280, 250);
    ctx.fillStyle = '#fff1b8';
    ctx.beginPath();
    ctx.arc(568, 106, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(220, 200, 140, 0.35)';
    ctx.beginPath();
    ctx.arc(552, 94, 10, 0, Math.PI * 2);
    ctx.arc(582, 118, 7, 0, Math.PI * 2);
    ctx.fill();

    for (let index = 0; index < 40; index += 1) {
      const x = (index * 137 + 31) % W;
      const y = (index * 71 + 19) % 540;
      const alpha = 0.12 + 0.12 * (0.5 + Math.sin(state.game.time * 1.5 + index) * 0.5);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.fillRect(x, y, index % 7 === 0 ? 2 : 1, index % 7 === 0 ? 2 : 1);
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 12;
    for (let x = 30; x < W; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 30, H);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(101, 229, 239, 0.06)';
    for (let index = 0; index < 7; index += 1) {
      const x = (index * 113 + 60) % W;
      const y = 80 + ((index * 97) % 420);
      ctx.beginPath();
      ctx.arc(x, y, 20 + (index % 3) * 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlatform(platform, index) {
    const color = PLATFORM_COLORS[index % PLATFORM_COLORS.length];
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    roundRect(platform.x + 3, platform.y + 5, platform.w, platform.h, 9);
    ctx.fill();
    const gradient = ctx.createLinearGradient(0, platform.y, 0, platform.y + platform.h);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'rgba(61, 52, 76, 0.95)');
    roundRect(platform.x, platform.y, platform.w, platform.h, 9);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(platform.x + 10, platform.y + 3, platform.w - 20, 2);
    for (let x = platform.x + 20; x < platform.x + platform.w - 12; x += 42) {
      ctx.fillStyle = 'rgba(24, 22, 38, 0.32)';
      ctx.beginPath();
      ctx.arc(x, platform.y + platform.h - 5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFloor() {
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, Core.FLOOR_Y, W, H - Core.FLOOR_Y);
    const gradient = ctx.createLinearGradient(0, Core.FLOOR_Y, 0, H);
    gradient.addColorStop(0, '#f4a261');
    gradient.addColorStop(0.3, '#d98248');
    gradient.addColorStop(1, '#9f5730');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, Core.FLOOR_Y, W, H - Core.FLOOR_Y);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(0, Core.FLOOR_Y + 3, W, 3);
    for (let x = 28; x < W; x += 64) {
      ctx.fillStyle = 'rgba(70, 40, 24, 0.35)';
      ctx.beginPath();
      ctx.arc(x, Core.FLOOR_Y + 24, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer() {
    const game = state.game;
    const player = game.player;
    const invulnerable = game.time < game.invulnUntil;
    if (invulnerable && Math.floor(game.time * 14) % 2 === 0) {
      return;
    }
    const bob = player.onGround ? Math.sin(game.time * 9) * 1.5 : 0;
    const x = player.x + Core.PLAYER_W / 2;
    const y = player.y + Core.PLAYER_H / 2 + bob;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(player.facing, 1);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(2, 23, 20, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = PLAYER_COLORS.dark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-13, 8);
    ctx.quadraticCurveTo(-29, 9, -25, -5);
    ctx.stroke();

    ctx.fillStyle = PLAYER_COLORS.dark;
    ctx.beginPath();
    ctx.ellipse(-10, 21, 7, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(10, 21, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const body = ctx.createRadialGradient(-6, -8, 4, 0, 0, 26);
    body.addColorStop(0, PLAYER_COLORS.light);
    body.addColorStop(0.45, PLAYER_COLORS.body);
    body.addColorStop(1, PLAYER_COLORS.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(42, 90, 58, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#f7f1d8';
    ctx.beginPath();
    ctx.ellipse(2, 6, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PLAYER_COLORS.light;
    ctx.beginPath();
    ctx.ellipse(11, 5, 9, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d2b24';
    ctx.beginPath();
    ctx.arc(13, 4, 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(7, -6, 5.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#17231d';
    ctx.beginPath();
    ctx.arc(8.5, -6, 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(-11, -18);
    ctx.lineTo(-7, -27);
    ctx.lineTo(-3, -18);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.lineTo(3, -30);
    ctx.lineTo(7, -20);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(9, -16);
    ctx.lineTo(13, -24);
    ctx.lineTo(15, -14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = PLAYER_COLORS.light;
    ctx.beginPath();
    ctx.ellipse(-14, 4, 6, 9, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawEnemy(enemy) {
    const x = enemy.x + enemy.w / 2;
    const y = enemy.y + enemy.h / 2 + Math.sin(state.game.time * 6 + enemy.phase) * 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.ellipse(0, 18, 16, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = enemy.color;
    if (enemy.type === 'hopper') {
      ctx.beginPath();
      ctx.ellipse(0, -2, 15, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-9, -19, 5, 9, -0.2, 0, Math.PI * 2);
      ctx.ellipse(9, -19, 5, 9, 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 17, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (enemy.type === 'spiky') {
      ctx.fillStyle = '#8d72d4';
      for (let index = 0; index < 8; index += 1) {
        const angle = (index / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 15, Math.sin(angle) * 15);
        ctx.lineTo(Math.cos(angle + 0.16) * 23, Math.sin(angle + 0.16) * 23);
        ctx.lineTo(Math.cos(angle + 0.32) * 15, Math.sin(angle + 0.32) * 15);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.fillStyle = '#17231d';
    ctx.beginPath();
    ctx.ellipse(-7, 17, 6, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(7, 17, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-6, -4, 4.5, 0, Math.PI * 2);
    ctx.arc(6, -4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#17231d';
    ctx.beginPath();
    ctx.arc(-5, -4, 2, 0, Math.PI * 2);
    ctx.arc(7, -4, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(23, 35, 29, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 5, 4, 0.1, Math.PI - 0.1);
    ctx.stroke();
    ctx.restore();
  }

  function drawBubble(bubble) {
    const x = bubble.x;
    const y = bubble.y;
    ctx.save();
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 28);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    glow.addColorStop(1, 'rgba(101, 229, 239, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 30, y - 30, 60, 60);

    const gradient = ctx.createRadialGradient(x - 6, y - 8, 2, x, y, Core.BUBBLE_RADIUS);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
    gradient.addColorStop(0.45, 'rgba(152, 236, 255, 0.24)');
    gradient.addColorStop(1, 'rgba(101, 229, 239, 0.12)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, Core.BUBBLE_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(209, 249, 255, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x - 4, y - 4, 9, Math.PI * 1.05, Math.PI * 1.55);
    ctx.stroke();

    if (bubble.trapped) {
      ctx.globalAlpha = 0.82;
      ctx.fillStyle = bubble.color;
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 10, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x - 3, y, 2.2, 0, Math.PI * 2);
      ctx.arc(x + 4, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#17231d';
      ctx.beginPath();
      ctx.arc(x - 2.5, y, 1, 0, Math.PI * 2);
      ctx.arc(x + 4.5, y, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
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
      ctx.fillStyle = '#fff1b8';
      ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawBanner() {
    if (!state.banner) {
      return;
    }
    const now = performance.now();
    if (now >= state.banner.until) {
      state.banner = null;
      return;
    }
    const remaining = state.banner.until - now;
    ctx.globalAlpha = Math.min(1, remaining / 220);
    const width = 330;
    const height = 88;
    const x = (W - width) / 2;
    const y = 222;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(13, 20, 38, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 233, 154, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f7f1e3';
    ctx.font = '900 32px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 35);
    ctx.fillStyle = 'rgba(140, 233, 154, 0.9)';
    ctx.font = '800 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 64);
    ctx.globalAlpha = 1;
  }

  function drawFlash(now) {
    if (now >= state.flashUntil) {
      return;
    }
    const alpha = Math.max(0, (state.flashUntil - now) / 260) * 0.22;
    ctx.fillStyle = `rgba(228, 87, 46, ${alpha})`;
    ctx.fillRect(0, 0, W, H);
  }

  function draw() {
    const now = performance.now();
    drawBackground();
    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 260) * 5;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    Core.PLATFORMS.forEach(drawPlatform);
    drawFloor();
    state.game.bubbles.forEach(drawBubble);
    state.game.enemies.forEach(drawEnemy);
    drawPlayer();
    drawEffects();
    drawBanner();
    ctx.restore();
    drawFlash(now);
  }

  function spawnBurst(x, y, color, count, speedMax) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * (speedMax || 100);
      const life = 0.3 + Math.random() * 0.3;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: 0.65,
        color,
        size: 2 + Math.random() * 4
      });
    }
  }

  function spawnPopup(x, y, text) {
    state.popups.push({
      x,
      y: y - 12,
      text,
      life: 0.9,
      maxLife: 0.9
    });
  }

  function updateEffects(dt) {
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 160 * dt;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.popups.forEach((popup) => {
      popup.y -= 26 * dt;
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
    if (state.banner && performance.now() >= state.banner.until) {
      state.banner = null;
    }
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
      return t('bubble.readyStatus');
    }
    if (game.phase === 'lost') {
      return t('bubble.lostStatus');
    }
    return format(t('bubble.playingStatus'), {
      room: game.room,
      enemies: state.game.enemies.length + state.game.bubbles.filter((bubble) => bubble.trapped).length,
      lives: game.lives
    });
  }

  function renderStatus() {
    statusDot.className = `bubble-bobble-status-dot ${state.game.phase}`;
    statusText.textContent = statusMessage();
  }

  function renderButtons() {
    const playing = state.game.phase === 'playing';
    leftButton.disabled = !playing;
    rightButton.disabled = !playing;
    jumpButton.disabled = !playing;
    fireButton.disabled = !playing;
  }

  function updateHUD() {
    const game = state.game;
    const counts = Core.counts(game);
    scoreEl.textContent = String(game.score);
    livesEl.textContent = String(game.lives);
    bestEl.textContent = state.best === null ? '—' : String(state.best);
    roomEl.textContent = String(game.room);
    const previewEnemies = game.phase === 'ready' ? Core.roomEnemyCount(game.room) : counts.enemiesLeft;
    const previewTotal = game.phase === 'ready' ? Core.roomEnemyCount(game.room) : counts.roomTotal;
    enemiesEl.textContent = String(previewEnemies);
    bubblesEl.textContent = String(counts.bubbleCount);
    const cleared = previewTotal > 0
      ? Math.max(0, Math.min(1, (previewTotal - previewEnemies) / previewTotal))
      : 0;
    roomFill.style.width = `${cleared * 100}%`;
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
      overlayTitle.textContent = t('bubble.readyTitle');
      overlayText.textContent = t('bubble.readyText');
      overlayNext.textContent = t('bubble.startGame');
    } else {
      overlayTitle.textContent = t('bubble.lostTitle');
      overlayText.textContent = format(t('bubble.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('bubble.playAgain');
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
      if (event.type === 'trap') {
        spawnBurst(event.x, event.y, event.color, 8, 60);
        setStatus('bubble.trapStatus', {}, 1.6);
        dirty = true;
      } else if (event.type === 'pop') {
        spawnBurst(event.x, event.y, PARTICLE_COLORS[2], 10, 80);
        spawnPopup(event.x, event.y, `+${event.points}`);
        setStatus(event.auto ? 'bubble.autoPopStatus' : 'bubble.popStatus', {
          points: event.points
        }, 1.8);
        dirty = true;
      } else if (event.type === 'death') {
        state.flashUntil = now + 260;
        state.shakeUntil = now + 260;
        spawnBurst(event.x, event.y, PARTICLE_COLORS[3], 14);
        setStatus('bubble.deathStatus', { lives: event.lives }, 2);
        dirty = true;
      } else if (event.type === 'reset') {
        setStatus('bubble.resetStatus', {}, 1.8);
        dirty = true;
      } else if (event.type === 'room') {
        state.banner = {
          title: format(t('bubble.bannerRoom'), { room: event.room }),
          sub: format(t('bubble.bannerBonus'), { bonus: event.bonus }),
          until: now + 1500
        };
        spawnBurst(W / 2, 300, PARTICLE_COLORS[1], 18, 150);
        spawnPopup(W / 2, 330, `+${event.bonus}`);
        setStatus('bubble.roomStatus', {
          cleared: event.cleared,
          room: event.room,
          bonus: event.bonus
        }, 2.4);
        dirty = true;
      } else if (event.type === 'lost') {
        syncBest();
        setStatus('bubble.lostStatus', {}, 0);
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
    state.banner = null;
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
  bindHold(jumpButton, 'jump');
  bindHold(fireButton, 'fire');

  newButton.addEventListener('click', startGame);
  overlayNext.addEventListener('click', startGame);

  const keyMap = {
    ArrowLeft: 'left',
    a: 'left',
    A: 'left',
    ArrowRight: 'right',
    d: 'right',
    D: 'right',
    ArrowUp: 'jump',
    w: 'jump',
    W: 'jump',
    ' ': 'jump',
    f: 'fire',
    F: 'fire',
    x: 'fire',
    X: 'fire'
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

  window.BubbleBobbleGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
