(function () {
  const Core = window.ArkanoidCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('arkanoid-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('arkanoid-overlay');
  const overlayTitle = document.getElementById('arkanoid-overlay-title');
  const overlayText = document.getElementById('arkanoid-overlay-text');
  const overlayNext = document.getElementById('arkanoid-overlay-next');
  const statusDot = document.getElementById('arkanoid-status-dot');
  const statusText = document.getElementById('arkanoid-status-text');
  const scoreEl = document.getElementById('arkanoid-score');
  const livesEl = document.getElementById('arkanoid-lives');
  const stageEl = document.getElementById('arkanoid-stage');
  const powerEl = document.getElementById('arkanoid-power');
  const bricksEl = document.getElementById('arkanoid-bricks');
  const ballsEl = document.getElementById('arkanoid-balls');
  const bossWrap = document.getElementById('arkanoid-boss-wrap');
  const bossHpEl = document.getElementById('arkanoid-boss-hp');
  const bossFill = document.getElementById('arkanoid-boss-fill');
  const bestEl = document.getElementById('arkanoid-best');
  const leftButton = document.getElementById('arkanoid-left');
  const rightButton = document.getElementById('arkanoid-right');
  const launchButton = document.getElementById('arkanoid-launch');
  const newButton = document.getElementById('arkanoid-new');

  const W = Core.W;
  const H = Core.H;
  const FIXED_STEP = 1 / 120;
  const STORAGE_KEY = 'wlmg-arkanoid-best';
  const PARTICLE_COLORS = ['#ff6b6b', '#ffd166', '#8ce99a', '#65e5ef', '#b197fc', '#f4a261'];
  const POWER_COLORS = {
    wide: '#65e5ef',
    multi: '#8ce99a',
    slow: '#b197fc',
    laser: '#ffd166',
    life: '#ff6b6b'
  };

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
    const background = ctx.createLinearGradient(0, 0, 0, H);
    background.addColorStop(0, '#0b1220');
    background.addColorStop(0.6, '#101b2f');
    background.addColorStop(1, '#070c16');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(101, 229, 239, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    const glow = ctx.createRadialGradient(W / 2, 300, 40, W / 2, 300, 360);
    glow.addColorStop(0, 'rgba(76, 201, 240, 0.08)');
    glow.addColorStop(1, 'rgba(76, 201, 240, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(101, 229, 239, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, W - 24, H - 24);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    ctx.strokeRect(20, 20, W - 40, H - 40);
  }

  function drawBrick(brick) {
    const gradient = ctx.createLinearGradient(0, brick.y, 0, brick.y + brick.h);
    gradient.addColorStop(0, brick.color);
    gradient.addColorStop(1, 'rgba(25, 30, 48, 0.9)');
    roundRect(brick.x, brick.y, brick.w, brick.h, 5);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = brick.hp > 1 ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = brick.hp > 1 ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(brick.x + 8, brick.y + 4, brick.w - 16, 2);
    if (brick.hp > 1) {
      ctx.strokeStyle = 'rgba(13, 20, 36, 0.45)';
      ctx.beginPath();
      ctx.moveTo(brick.x + 18, brick.y + 5);
      ctx.lineTo(brick.x + 28, brick.y + 13);
      ctx.lineTo(brick.x + 22, brick.y + 20);
      ctx.stroke();
    }
  }

  function drawPaddle() {
    const game = state.game;
    const width = game.time < game.wideUntil ? Core.PADDLE_WIDE : Core.PADDLE_BASE;
    const x = game.paddleX;
    const y = Core.PADDLE_Y;
    const gradient = ctx.createLinearGradient(0, y, 0, y + Core.PADDLE_H);
    gradient.addColorStop(0, '#d8fbff');
    gradient.addColorStop(0.5, '#65e5ef');
    gradient.addColorStop(1, '#2b91b5');
    roundRect(x, y, width, Core.PADDLE_H, 7);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(13, 25, 38, 0.45)';
    ctx.fillRect(x + width * 0.25, y + 5, width * 0.5, 2);

    if (game.time < game.laserUntil) {
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x + width * 0.14 - 2, y - 8, 4, 7);
      ctx.fillRect(x + width * 0.86 - 2, y - 8, 4, 7);
    }
  }

  function drawBalls() {
    state.game.balls.forEach((ball) => {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ball.x - ball.vx * 0.025, ball.y - ball.vy * 0.025);
      ctx.lineTo(ball.x, ball.y);
      ctx.stroke();

      const glow = ctx.createRadialGradient(ball.x, ball.y, 2, ball.x, ball.y, 22);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      glow.addColorStop(1, 'rgba(101, 229, 239, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(ball.x - 24, ball.y - 24, 48, 48);
      ctx.fillStyle = '#f8feff';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, Core.BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#65e5ef';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  }

  function drawBoss() {
    const boss = state.game.boss;
    if (!boss) {
      return;
    }
    const flashing = state.game.time < boss.flashUntil;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    roundRect(boss.x + 4, boss.y + 6, boss.w, boss.h, 12);
    ctx.fill();
    const gradient = ctx.createLinearGradient(0, boss.y, 0, boss.y + boss.h);
    gradient.addColorStop(0, flashing ? '#fff7d6' : '#b197fc');
    gradient.addColorStop(0.5, flashing ? '#ffd166' : '#7c5cc4');
    gradient.addColorStop(1, '#3a2a63');
    roundRect(boss.x, boss.y, boss.w, boss.h, 12);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#0d1426';
    roundRect(boss.x + 14, boss.y + 10, boss.w - 28, boss.h - 20, 8);
    ctx.fill();
    const core = ctx.createRadialGradient(boss.x + boss.w / 2, boss.y + boss.h / 2, 2, boss.x + boss.w / 2, boss.y + boss.h / 2, 16);
    core.addColorStop(0, '#fff7d6');
    core.addColorStop(0.4, '#ffd166');
    core.addColorStop(1, 'rgba(255, 107, 107, 0.1)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(boss.x + boss.w / 2, boss.y + boss.h / 2, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(boss.x + 16, boss.y + boss.h - 5, 16, 5);
    ctx.fillRect(boss.x + boss.w - 32, boss.y + boss.h - 5, 16, 5);
  }

  function drawPods() {
    state.game.pods.forEach((pod) => {
      const glow = ctx.createRadialGradient(pod.x, pod.y, 2, pod.x, pod.y, Core.POD_R * 2.5);
      glow.addColorStop(0, 'rgba(255, 107, 107, 0.5)');
      glow.addColorStop(1, 'rgba(255, 107, 107, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(pod.x - 24, pod.y - 24, 48, 48);
      ctx.fillStyle = '#ff6b6b';
      ctx.beginPath();
      ctx.arc(pod.x, pod.y, Core.POD_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a0f16';
      ctx.beginPath();
      ctx.arc(pod.x, pod.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawPowerups() {
    state.game.powerups.forEach((powerup) => {
      const color = POWER_COLORS[powerup.type] || '#ffffff';
      ctx.fillStyle = color;
      roundRect(powerup.x - Core.POWERUP_R, powerup.y - Core.POWERUP_R, Core.POWERUP_R * 2, Core.POWERUP_R * 2, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#101827';
      ctx.font = '900 12px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const symbols = { wide: 'W', multi: 'M', slow: 'S', laser: 'L', life: '+' };
      ctx.fillText(symbols[powerup.type] || '?', powerup.x, powerup.y + 1);
    });
  }

  function drawLasers() {
    ctx.fillStyle = '#ffd166';
    state.game.lasers.forEach((laser) => {
      ctx.fillRect(laser.x - 2, laser.y - 12, 4, 16);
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
      ctx.fillStyle = '#fff7d6';
      ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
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
    const height = 86;
    const x = (W - width) / 2;
    const y = 250;
    roundRect(x, y, width, height, 16);
    ctx.fillStyle = 'rgba(8, 14, 28, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f7f1e3';
    ctx.font = '900 32px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 34);
    ctx.fillStyle = 'rgba(101, 229, 239, 0.9)';
    ctx.font = '800 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 63);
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
    state.game.bricks.forEach(drawBrick);
    drawBoss();
    drawPods();
    drawPowerups();
    drawPaddle();
    drawBalls();
    drawLasers();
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
        size: 2 + Math.random() * 3.5
      });
    }
  }

  function spawnPopup(x, y, text) {
    state.popups.push({
      x,
      y: y - 10,
      text,
      life: 0.85,
      maxLife: 0.85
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
      popup.y -= 24 * dt;
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
    if (state.banner && performance.now() >= state.banner.until) {
      state.banner = null;
    }
  }

  function powerLabel(type) {
    return t(`arkanoid.powerName.${type}`);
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
      return t('arkanoid.readyStatus');
    }
    if (game.phase === 'lost') {
      return t('arkanoid.lostStatus');
    }
    if (game.boss) {
      return format(t('arkanoid.bossStatus'), {
        hp: game.boss.hp,
        max: game.boss.maxHp
      });
    }
    if (game.balls.some((ball) => ball.attached)) {
      return t('arkanoid.serveStatus');
    }
    return format(t('arkanoid.playingStatus'), {
      stage: game.stage,
      bricks: game.bricks.length,
      lives: game.lives
    });
  }

  function renderStatus() {
    statusDot.className = `arkanoid-status-dot ${state.game.phase}`;
    statusText.textContent = statusMessage();
  }

  function renderButtons() {
    const playing = state.game.phase === 'playing';
    leftButton.disabled = !playing;
    rightButton.disabled = !playing;
    launchButton.disabled = !playing || !state.game.balls.some((ball) => ball.attached);
  }

  function updateHUD() {
    const game = state.game;
    const counts = Core.counts(game);
    scoreEl.textContent = String(game.score);
    livesEl.textContent = String(game.lives);
    stageEl.textContent = String(game.stage);
    if (counts.activePowerups.length) {
      powerEl.textContent = counts.activePowerups.map((type) => {
        let remaining = 0;
        if (type === 'wide') remaining = Math.max(0, game.wideUntil - game.time);
        if (type === 'laser') remaining = Math.max(0, game.laserUntil - game.time);
        if (type === 'slow') remaining = Math.max(0, game.slowUntil - game.time);
        return `${powerLabel(type)} ${Math.ceil(remaining)}s`;
      }).join(' · ');
    } else {
      powerEl.textContent = '—';
    }
    const ready = game.phase === 'ready';
    bricksEl.textContent = String(ready ? Core.brickCount(game.stage) : game.bricks.length);
    const attached = game.balls.some((ball) => ball.attached);
    ballsEl.textContent = ready || attached
      ? t('arkanoid.serving')
      : format(t('arkanoid.ballsCount'), { count: game.balls.length });
    if (game.boss) {
      bossWrap.classList.remove('is-hidden');
      bossHpEl.textContent = `${Math.max(0, game.boss.hp)} / ${game.boss.maxHp}`;
      bossFill.style.width = `${Math.max(0, (game.boss.hp / game.boss.maxHp) * 100)}%`;
    } else {
      bossWrap.classList.add('is-hidden');
      bossHpEl.textContent = '0 / 0';
      bossFill.style.width = '0%';
    }
    bestEl.textContent = state.best === null ? '—' : String(state.best);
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
      overlayTitle.textContent = t('arkanoid.readyTitle');
      overlayText.textContent = t('arkanoid.readyText');
      overlayNext.textContent = t('arkanoid.startGame');
    } else {
      overlayTitle.textContent = t('arkanoid.lostTitle');
      overlayText.textContent = format(t('arkanoid.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('arkanoid.playAgain');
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
      if (event.type === 'brick' || event.type === 'chip') {
        spawnBurst(event.x, event.y, event.color, event.type === 'brick' ? 8 : 4, 80);
        dirty = true;
      } else if (event.type === 'drop') {
        spawnBurst(event.x, event.y, POWER_COLORS[event.kind] || '#ffffff', 6, 60);
      } else if (event.type === 'powerup') {
        spawnBurst(state.game.paddleX + 55, Core.PADDLE_Y - 10, POWER_COLORS[event.kind] || '#ffffff', 14, 90);
        setStatus(`arkanoid.power.${event.kind}`, {}, 1.8);
        dirty = true;
      } else if (event.type === 'bossIn') {
        state.banner = {
          title: t('arkanoid.warden'),
          sub: t('arkanoid.wardenIn'),
          until: now + 1500
        };
        setStatus('arkanoid.bossStatus', {
          hp: state.game.boss ? state.game.boss.hp : 0,
          max: state.game.boss ? state.game.boss.maxHp : 0
        }, 2);
        dirty = true;
      } else if (event.type === 'bossDown') {
        spawnBurst(W / 2, 70, '#ffd166', 24, 160);
        state.banner = {
          title: t('arkanoid.wardenDown'),
          sub: t('arkanoid.wardenDownSub'),
          until: now + 1500
        };
        setStatus('arkanoid.wardenDown', {}, 1.8);
        dirty = true;
      } else if (event.type === 'stage') {
        state.banner = {
          title: format(t('arkanoid.stageBanner'), { stage: event.stage }),
          sub: format(t('arkanoid.stageSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        spawnPopup(W / 2, H / 2, `+${event.bonus}`);
        setStatus('arkanoid.stageStatus', { stage: event.stage, bonus: event.bonus }, 2);
        dirty = true;
      } else if (event.type === 'lifeLost') {
        state.flashUntil = now + 260;
        state.shakeUntil = now + 260;
        spawnBurst(W / 2, Core.PADDLE_Y, '#ff6b6b', 16);
        setStatus('arkanoid.lifeStatus', { lives: event.lives }, 1.8);
        dirty = true;
      } else if (event.type === 'launch') {
        setStatus('arkanoid.launchStatus', {}, 1.2);
        dirty = true;
      } else if (event.type === 'podDown') {
        spawnBurst(event.x, event.y, '#ff6b6b', 8, 70);
      } else if (event.type === 'bossHit') {
        dirty = true;
      } else if (event.type === 'lost') {
        syncBest();
        setStatus('arkanoid.lostStatus', {}, 0);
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

  function launchBall() {
    const result = Core.launch(state.game);
    if (result.ok) {
      handleEvents(result.events);
    }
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

  launchButton.addEventListener('click', () => {
    launchBall();
    canvas.focus({ preventScroll: true });
  });

  newButton.addEventListener('click', startGame);
  overlayNext.addEventListener('click', startGame);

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
    if (state.game.phase !== 'playing') {
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      event.preventDefault();
      Core.setControl(state.game, 'left', true);
    } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      event.preventDefault();
      Core.setControl(state.game, 'right', true);
    } else if (event.key === ' ' || event.key === 'Enter') {
      if (target && target.closest && target.closest('button, a')) {
        return;
      }
      event.preventDefault();
      launchBall();
    }
  });

  document.addEventListener('keyup', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      Core.setControl(state.game, 'left', false);
    } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      Core.setControl(state.game, 'right', false);
    }
  });

  function pointerToPaddle(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) {
      return;
    }
    const x = ((event.clientX - rect.left) / rect.width) * W;
    Core.setPaddleX(state.game, x);
  }

  canvas.addEventListener('pointermove', (event) => {
    if (state.game.phase !== 'playing') {
      return;
    }
    pointerToPaddle(event);
  });

  canvas.addEventListener('pointerdown', (event) => {
    if (state.game.phase !== 'playing') {
      return;
    }
    event.preventDefault();
    pointerToPaddle(event);
    launchBall();
    canvas.focus({ preventScroll: true });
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

  window.ArkanoidGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
