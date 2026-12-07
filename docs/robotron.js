(function () {
  const Core = window.RobotronCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('robotron-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('robotron-overlay');
  const overlayTitle = document.getElementById('robotron-overlay-title');
  const overlayText = document.getElementById('robotron-overlay-text');
  const overlayNext = document.getElementById('robotron-overlay-next');
  const statusDot = document.getElementById('robotron-status-dot');
  const statusText = document.getElementById('robotron-status-text');
  const scoreEl = document.getElementById('robotron-score');
  const livesEl = document.getElementById('robotron-lives');
  const waveEl = document.getElementById('robotron-wave');
  const enemiesEl = document.getElementById('robotron-enemies');
  const humansEl = document.getElementById('robotron-humans');
  const missionStatus = document.getElementById('robotron-mission-status');
  const bestEl = document.getElementById('robotron-best');
  const newButton = document.getElementById('robotron-new');
  const controlButtons = Array.from(document.querySelectorAll('[data-control]'));

  const W = Core.W;
  const H = Core.H;
  const FIXED_STEP = 1 / 120;
  const STORAGE_KEY = 'wlmg-robotron-best';
  const PARTICLE_COLORS = ['#65e5ef', '#ff6b6b', '#b197fc', '#f4a261', '#ffd166'];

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
    lastTime: performance.now(),
    lastAim: { x: 1, y: 0 }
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

  function aimVector() {
    const controls = state.game.controls;
    let x = 0;
    let y = 0;
    if (controls.aimLeft) x -= 1;
    if (controls.aimRight) x += 1;
    if (controls.aimUp) y -= 1;
    if (controls.aimDown) y += 1;
    const length = Math.hypot(x, y);
    if (length > 0) {
      x /= length;
      y /= length;
      state.lastAim = { x, y };
    }
    return { x, y, length };
  }

  function drawBackground() {
    const background = ctx.createLinearGradient(0, 0, 0, H);
    background.addColorStop(0, '#080b16');
    background.addColorStop(0.6, '#101529');
    background.addColorStop(1, '#05070d');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(101, 229, 239, 0.06)';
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

    const glow = ctx.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, 380);
    glow.addColorStop(0, 'rgba(101, 229, 239, 0.06)');
    glow.addColorStop(1, 'rgba(101, 229, 239, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255, 107, 107, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, W - 20, H - 20);
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.2)';
    ctx.strokeRect(18, 18, W - 36, H - 36);
    ctx.fillStyle = 'rgba(101, 229, 239, 0.25)';
    [[20, 20], [W - 20, 20], [20, H - 20], [W - 20, H - 20]].forEach(([x, y]) => {
      ctx.fillRect(x - 5, y - 5, 10, 10);
    });
  }

  function drawPlayer() {
    const player = state.game.player;
    const invulnerable = state.game.time < player.invulnUntil;
    if (invulnerable && Math.floor(state.game.time * 14) % 2 === 0) {
      return;
    }
    const aim = aimVector();
    const direction = aim.length > 0 ? aim : state.lastAim;
    ctx.save();
    ctx.translate(player.x, player.y);

    if (aim.length > 0) {
      ctx.strokeStyle = 'rgba(101, 229, 239, 0.28)';
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(direction.x * 22, direction.y * 22);
      ctx.lineTo(direction.x * 60, direction.y * 60);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (invulnerable) {
      ctx.strokeStyle = 'rgba(101, 229, 239, 0.6)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = 'rgba(101, 229, 239, 0.18)';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#65e5ef';
    ctx.beginPath();
    ctx.arc(0, 0, Core.PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.strokeStyle = '#d8fbff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(direction.x * 5, direction.y * 5);
    ctx.lineTo(direction.x * 24, direction.y * 24);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-3, -3, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.arc(-4, -3, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawEnemy(enemy) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    const pulse = 1 + Math.sin(state.game.time * 5 + enemy.phase) * 0.05;
    ctx.scale(pulse, pulse);

    if (enemy.type === 'tank') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.ellipse(2, 6, enemy.r, enemy.r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = enemy.color;
      ctx.beginPath();
      ctx.roundRect(-enemy.r, -enemy.r, enemy.r * 2, enemy.r * 2, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#4a2a17';
      ctx.fillRect(-enemy.r + 5, -enemy.r + 6, enemy.r * 2 - 10, 4);
      ctx.fillStyle = '#fff4c2';
      ctx.fillRect(-enemy.r + 5, -2, 4, 4);
      ctx.fillRect(enemy.r - 9, -2, 4, 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.fillRect(-enemy.r + 5, enemy.r - 7, enemy.r * 2 - 10, 4);
    } else if (enemy.type === 'brain') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.ellipse(2, 4, enemy.r, enemy.r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = enemy.color;
      ctx.beginPath();
      ctx.arc(-5, 0, enemy.r * 0.75, 0, Math.PI * 2);
      ctx.arc(5, 0, enemy.r * 0.75, 0, Math.PI * 2);
      ctx.arc(0, 0, enemy.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-4, -2, 2.8, 0, Math.PI * 2);
      ctx.arc(4, -2, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#251c3b';
      ctx.beginPath();
      ctx.arc(-3.5, -2, 1.2, 0, Math.PI * 2);
      ctx.arc(4.5, -2, 1.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.ellipse(2, 5, enemy.r, enemy.r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = enemy.color;
      ctx.beginPath();
      ctx.arc(0, 0, enemy.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = enemy.color;
      for (let index = 0; index < 6; index += 1) {
        const angle = (index / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * enemy.r, Math.sin(angle) * enemy.r);
        ctx.lineTo(Math.cos(angle + 0.2) * (enemy.r + 5), Math.sin(angle + 0.2) * (enemy.r + 5));
        ctx.lineTo(Math.cos(angle + 0.4) * enemy.r, Math.sin(angle + 0.4) * enemy.r);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-4, -2, 3, 0, Math.PI * 2);
      ctx.arc(4, -2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a0f16';
      ctx.beginPath();
      ctx.arc(-3.5, -2, 1.3, 0, Math.PI * 2);
      ctx.arc(4.5, -2, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    if (enemy.maxHp > 1 && enemy.hp < enemy.maxHp) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(-enemy.r, -enemy.r - 9, enemy.r * 2, 4);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-enemy.r, -enemy.r - 9, enemy.r * 2 * (enemy.hp / enemy.maxHp), 4);
    }
    ctx.restore();
  }

  function drawHuman(human) {
    if (!human.alive) {
      return;
    }
    const pulse = 1 + Math.sin(state.game.time * 4 + human.x * 0.02) * 0.08;
    ctx.save();
    ctx.translate(human.x, human.y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.18)';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, -7, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7f1d8';
    ctx.beginPath();
    ctx.arc(0, -7, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, 7);
    ctx.moveTo(-5, 1);
    ctx.lineTo(5, 1);
    ctx.moveTo(0, 7);
    ctx.lineTo(-4, 12);
    ctx.moveTo(0, 7);
    ctx.lineTo(4, 12);
    ctx.stroke();
    ctx.restore();
  }

  function drawBullets() {
    state.game.bullets.forEach((bullet) => {
      ctx.fillStyle = 'rgba(101, 229, 239, 0.28)';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d8fbff';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, Core.BULLET_R, 0, Math.PI * 2);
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
      ctx.fillStyle = popup.color || '#fff1b8';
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
    const width = 360;
    const height = 88;
    const x = (W - width) / 2;
    const y = 240;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 16);
    ctx.fillStyle = 'rgba(8, 12, 24, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 107, 107, 0.55)';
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
    const alpha = Math.max(0, (state.flashUntil - now) / 260) * 0.24;
    ctx.fillStyle = `rgba(228, 87, 46, ${alpha})`;
    ctx.fillRect(0, 0, W, H);
  }

  function draw() {
    const now = performance.now();
    drawBackground();
    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 260) * 6;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    state.game.humans.forEach(drawHuman);
    state.game.enemies.forEach(drawEnemy);
    drawPlayer();
    drawBullets();
    drawEffects();
    drawBanner();
    ctx.restore();
    drawFlash(now);
  }

  function spawnBurst(x, y, color, count, speedMax) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * (speedMax || 110);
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

  function spawnPopup(x, y, text, color) {
    state.popups.push({
      x,
      y: y - 10,
      text,
      color,
      life: 0.9,
      maxLife: 0.9
    });
  }

  function updateEffects(dt) {
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 150 * dt;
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
      return t('robotron.readyStatus');
    }
    if (game.phase === 'lost') {
      return t('robotron.lostStatus');
    }
    const humans = game.humans.filter((human) => human.alive).length;
    return format(t('robotron.playingStatus'), {
      wave: game.wave,
      enemies: game.enemies.length,
      humans
    });
  }

  function renderStatus() {
    statusDot.className = `robotron-status-dot ${state.game.phase}`;
    statusText.textContent = statusMessage();
  }

  function renderButtons() {
    const playing = state.game.phase === 'playing';
    controlButtons.forEach((button) => {
      button.disabled = !playing;
    });
  }

  function updateHUD() {
    const game = state.game;
    const ready = game.phase === 'ready';
    const humans = ready
      ? Core.humanCount(game.wave)
      : game.humans.filter((human) => human.alive).length;
    const enemies = ready ? Core.enemyCount(game.wave) : game.enemies.length;
    scoreEl.textContent = String(game.score);
    livesEl.textContent = String(game.lives);
    waveEl.textContent = String(game.wave);
    enemiesEl.textContent = String(enemies);
    humansEl.textContent = String(humans);
    missionStatus.textContent = format(t('robotron.waveLabel'), { wave: game.wave });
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
      overlayTitle.textContent = t('robotron.readyTitle');
      overlayText.textContent = t('robotron.readyText');
      overlayNext.textContent = t('robotron.startGame');
    } else {
      overlayTitle.textContent = t('robotron.lostTitle');
      overlayText.textContent = format(t('robotron.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('robotron.playAgain');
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
        spawnBurst(event.x, event.y, event.color, 3, 45);
      } else if (event.type === 'enemyDown') {
        spawnBurst(event.x, event.y, event.color, 10, 100);
        spawnPopup(event.x, event.y, `+${event.points}`, '#ffd166');
        dirty = true;
      } else if (event.type === 'rescue') {
        spawnBurst(event.x, event.y, '#ffd166', 14, 90);
        spawnPopup(event.x, event.y, `+${event.points}`, '#ffd166');
        setStatus('robotron.rescueStatus', { points: event.points }, 1.8);
        dirty = true;
      } else if (event.type === 'humanLost') {
        spawnBurst(event.x, event.y, '#ff6b6b', 10, 70);
        setStatus('robotron.humanLostStatus', {}, 1.8);
        dirty = true;
      } else if (event.type === 'death') {
        state.flashUntil = now + 280;
        state.shakeUntil = now + 280;
        spawnBurst(W / 2, H / 2, '#65e5ef', 18, 120);
        setStatus('robotron.deathStatus', { lives: event.lives }, 2);
        dirty = true;
      } else if (event.type === 'reset') {
        dirty = true;
      } else if (event.type === 'wave') {
        if (!state.banner) {
          state.banner = {
            title: format(t('robotron.waveBanner'), { wave: event.wave }),
            sub: format(t('robotron.waveSub'), {
              enemies: event.enemies,
              humans: event.humans
            }),
            until: now + 1400
          };
        }
        dirty = true;
      } else if (event.type === 'clear') {
        state.banner = {
          title: format(t('robotron.clearBanner'), { wave: event.wave }),
          sub: format(t('robotron.clearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        spawnBurst(W / 2, H / 2, '#ffd166', 20, 150);
        spawnPopup(W / 2, H / 2, `+${event.bonus}`, '#ffd166');
        setStatus('robotron.clearStatus', { wave: event.wave, bonus: event.bonus }, 2);
        dirty = true;
      } else if (event.type === 'lost') {
        syncBest();
        setStatus('robotron.lostStatus', {}, 0);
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
    state.lastAim = { x: 1, y: 0 };
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  controlButtons.forEach((button) => {
    const control = button.dataset.control;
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
  });

  newButton.addEventListener('click', startGame);
  overlayNext.addEventListener('click', startGame);

  const keyMap = {
    w: 'moveUp', W: 'moveUp',
    s: 'moveDown', S: 'moveDown',
    a: 'moveLeft', A: 'moveLeft',
    d: 'moveRight', D: 'moveRight',
    ArrowUp: 'aimUp',
    ArrowDown: 'aimDown',
    ArrowLeft: 'aimLeft',
    ArrowRight: 'aimRight'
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

  window.RobotronGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
