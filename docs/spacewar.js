(function () {
  const Core = window.SpacewarCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('spacewar-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('spacewar-overlay');
  const overlayTitle = document.getElementById('spacewar-overlay-title');
  const overlayText = document.getElementById('spacewar-overlay-text');
  const overlayNext = document.getElementById('spacewar-overlay-next');
  const statusDot = document.getElementById('spacewar-status-dot');
  const statusText = document.getElementById('spacewar-status-text');
  const scoreEl = document.getElementById('spacewar-score');
  const livesEl = document.getElementById('spacewar-lives');
  const levelEl = document.getElementById('spacewar-level');
  const velocityEl = document.getElementById('spacewar-velocity');
  const torpedoesEl = document.getElementById('spacewar-torpedoes');
  const aiEl = document.getElementById('spacewar-ai');
  const speedFill = document.getElementById('spacewar-speed-fill');
  const bestEl = document.getElementById('spacewar-best');
  const leftButton = document.getElementById('spacewar-left');
  const rightButton = document.getElementById('spacewar-right');
  const thrustButton = document.getElementById('spacewar-thrust');
  const fireButton = document.getElementById('spacewar-fire');
  const newButton = document.getElementById('spacewar-new');

  const LOGICAL = 720;
  const CENTER = LOGICAL / 2;
  const FIXED_STEP = 1 / 120;
  const STORAGE_KEY = 'wlmg-spacewar-best';
  const PLAYER_COLOR = '#65e5ef';
  const AI_COLOR = '#ff7a5c';
  const FLAME_COLOR = '#ffd166';

  const state = {
    game: Core.create(),
    best: loadBest(),
    overlayShown: false,
    status: null,
    particles: [],
    popups: [],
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
    const width = Math.round(LOGICAL * dpr);
    const height = Math.round(LOGICAL * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function wrappedPoints(x, y, margin) {
    const xs = [x];
    const ys = [y];
    if (x < margin) {
      xs.push(x + LOGICAL);
    }
    if (x > LOGICAL - margin) {
      xs.push(x - LOGICAL);
    }
    if (y < margin) {
      ys.push(y + LOGICAL);
    }
    if (y > LOGICAL - margin) {
      ys.push(y - LOGICAL);
    }
    const points = [];
    xs.forEach((px) => {
      ys.forEach((py) => {
        points.push([px, py]);
      });
    });
    return points;
  }

  function drawSpace() {
    const background = ctx.createLinearGradient(0, 0, LOGICAL, LOGICAL);
    background.addColorStop(0, '#090a18');
    background.addColorStop(0.5, '#11152a');
    background.addColorStop(1, '#05060e');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, LOGICAL, LOGICAL);

    const nebulaA = ctx.createRadialGradient(120, 120, 10, 120, 120, 260);
    nebulaA.addColorStop(0, 'rgba(101, 229, 239, 0.08)');
    nebulaA.addColorStop(1, 'rgba(101, 229, 239, 0)');
    ctx.fillStyle = nebulaA;
    ctx.fillRect(0, 0, LOGICAL, LOGICAL);

    const nebulaB = ctx.createRadialGradient(620, 560, 20, 620, 560, 320);
    nebulaB.addColorStop(0, 'rgba(177, 151, 252, 0.08)');
    nebulaB.addColorStop(1, 'rgba(177, 151, 252, 0)');
    ctx.fillStyle = nebulaB;
    ctx.fillRect(0, 0, LOGICAL, LOGICAL);

    for (let index = 0; index < 90; index += 1) {
      const x = (index * 137 + 53) % LOGICAL;
      const y = (index * 83 + 29) % LOGICAL;
      const twinkle = 0.25 + 0.35 * (0.5 + Math.sin(state.game.time * 1.4 + index) * 0.5);
      ctx.fillStyle = `rgba(255, 255, 255, ${twinkle})`;
      const size = index % 9 === 0 ? 2 : 1;
      ctx.fillRect(x, y, size, size);
    }
  }

  function drawOrbitRings() {
    ctx.save();
    ctx.translate(CENTER, CENTER);
    ctx.setLineDash([4, 9]);
    ctx.lineWidth = 1;
    for (let index = 1; index <= 4; index += 1) {
      ctx.strokeStyle = `rgba(101, 229, 239, ${0.14 - index * 0.015})`;
      ctx.beginPath();
      ctx.arc(0, 0, 80 + index * 58, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStar() {
    const pulse = 1 + Math.sin(state.game.time * 2.2) * 0.025;
    const radius = Core.STAR_RADIUS * LOGICAL * pulse;
    const glow = ctx.createRadialGradient(CENTER, CENTER, radius * 0.4, CENTER, CENTER, radius * 4.2);
    glow.addColorStop(0, 'rgba(255, 244, 194, 0.7)');
    glow.addColorStop(0.2, 'rgba(255, 209, 102, 0.32)');
    glow.addColorStop(0.55, 'rgba(228, 87, 46, 0.12)');
    glow.addColorStop(1, 'rgba(228, 87, 46, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(CENTER - radius * 4.5, CENTER - radius * 4.5, radius * 9, radius * 9);

    ctx.strokeStyle = 'rgba(255, 209, 102, 0.18)';
    ctx.lineWidth = 1;
    for (let index = 0; index < 12; index += 1) {
      const angle = (index / 12) * Math.PI * 2 + state.game.time * 0.08;
      const inner = radius * 1.4;
      const outer = radius * (2.6 + (index % 3) * 0.35);
      ctx.beginPath();
      ctx.moveTo(CENTER + Math.cos(angle) * inner, CENTER + Math.sin(angle) * inner);
      ctx.lineTo(CENTER + Math.cos(angle) * outer, CENTER + Math.sin(angle) * outer);
      ctx.stroke();
    }

    const core = ctx.createRadialGradient(CENTER - radius * 0.25, CENTER - radius * 0.25, 2, CENTER, CENTER, radius);
    core.addColorStop(0, '#fffbe8');
    core.addColorStop(0.45, '#ffe28a');
    core.addColorStop(1, '#ff9f43');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 244, 194, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawShip(ship, color, isPlayer) {
    if (!ship.alive) {
      return;
    }
    const x = ship.x * LOGICAL;
    const y = ship.y * LOGICAL;
    const speed = Math.hypot(ship.vx, ship.vy);
    const thrusting = isPlayer
      ? state.game.controls.thrust
      : ship.thrusting;
    const invulnerable = state.game.time < ship.invulnUntil;

    wrappedPoints(x, y, 34).forEach(([px, py]) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ship.angle);

      if (speed > 0.01) {
        ctx.strokeStyle = `${color}44`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-11, 0);
        ctx.lineTo(-11 - Math.min(40, 12 + speed * 120), 0);
        ctx.stroke();
      }

      if (thrusting) {
        const flame = 12 + Math.sin(state.game.time * 30) * 5;
        ctx.fillStyle = 'rgba(255, 122, 92, 0.85)';
        ctx.beginPath();
        ctx.moveTo(-12, -5);
        ctx.lineTo(-12 - flame, 0);
        ctx.lineTo(-12, 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 209, 102, 0.9)';
        ctx.beginPath();
        ctx.moveTo(-12, -2);
        ctx.lineTo(-12 - flame * 0.55, 0);
        ctx.lineTo(-12, 2);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(-11, -11);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-11, 11);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(5, 0);
      ctx.stroke();
      ctx.fillStyle = 'rgba(8, 12, 22, 0.6)';
      ctx.beginPath();
      ctx.arc(6, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();

      if (invulnerable) {
        ctx.strokeStyle = `${color}aa`;
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  function drawTorpedoes() {
    state.game.torpedoes.forEach((torpedo) => {
      const x = torpedo.x * LOGICAL;
      const y = torpedo.y * LOGICAL;
      const angle = Math.atan2(torpedo.vy, torpedo.vx);
      const color = torpedo.owner === 'player' ? PLAYER_COLOR : AI_COLOR;
      wrappedPoints(x, y, 18).forEach(([px, py]) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(angle);
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.beginPath();
        ctx.ellipse(2, 0, 4.5, 1.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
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
      ctx.fillStyle = FLAME_COLOR;
      ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawFlash(now) {
    if (now >= state.flashUntil) {
      return;
    }
    const alpha = Math.max(0, (state.flashUntil - now) / 280) * 0.22;
    ctx.fillStyle = `rgba(228, 87, 46, ${alpha})`;
    ctx.fillRect(0, 0, LOGICAL, LOGICAL);
  }

  function draw() {
    const now = performance.now();
    drawSpace();
    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 280) * 5;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawOrbitRings();
    drawStar();
    drawTorpedoes();
    drawShip(state.game.player, PLAYER_COLOR, true);
    drawShip(state.game.ai, AI_COLOR, false);
    drawEffects();
    ctx.restore();
    drawFlash(now);
  }

  function spawnBurst(x, y, color, count, speedMax) {
    const px = x * LOGICAL;
    const py = y * LOGICAL;
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * (speedMax || 120);
      const life = 0.35 + Math.random() * 0.35;
      state.particles.push({
        x: px,
        y: py,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: 0.7,
        color,
        size: 2 + Math.random() * 4
      });
    }
  }

  function spawnPopup(x, y, text) {
    state.popups.push({
      x: x * LOGICAL,
      y: y * LOGICAL - 10,
      text,
      life: 0.9,
      maxLife: 0.9
    });
  }

  function updateEffects(dt) {
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.98;
      particle.vy *= 0.98;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.popups.forEach((popup) => {
      popup.y -= 26 * dt;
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
      return t('spacewar.readyStatus');
    }
    if (game.phase === 'lost') {
      return t('spacewar.lostStatus');
    }
    return format(t('spacewar.playingStatus'), {
      level: game.level,
      lives: game.lives
    });
  }

  function renderStatus() {
    statusDot.className = `spacewar-status-dot ${state.game.phase}`;
    statusText.textContent = statusMessage();
  }

  function renderButtons() {
    const playing = state.game.phase === 'playing' && state.game.player.alive;
    leftButton.disabled = !playing;
    rightButton.disabled = !playing;
    thrustButton.disabled = !playing;
    fireButton.disabled = !playing;
  }

  function updateHUD() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    livesEl.textContent = String(game.lives);
    levelEl.textContent = String(game.level);
    const speed = Math.hypot(game.player.vx, game.player.vy);
    velocityEl.textContent = format(t('spacewar.velocityValue'), {
      speed: Math.round(speed * 100)
    });
    torpedoesEl.textContent = String(game.torpedoes.filter((torpedo) => torpedo.owner === 'player').length);
    aiEl.textContent = game.ai.alive ? t('spacewar.aiActive') : t('spacewar.aiRebuilding');
    speedFill.style.width = `${Math.min(100, (speed / Core.MAX_SPEED) * 100)}%`;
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
      overlayTitle.textContent = t('spacewar.readyTitle');
      overlayText.textContent = t('spacewar.readyText');
      overlayNext.textContent = t('spacewar.startDuel');
    } else {
      overlayTitle.textContent = t('spacewar.lostTitle');
      overlayText.textContent = format(t('spacewar.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('spacewar.playAgain');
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
      if (event.type === 'kill') {
        spawnBurst(event.x, event.y, AI_COLOR, 16);
        spawnBurst(event.x, event.y, FLAME_COLOR, 8, 70);
        spawnPopup(event.x, event.y, `+100`);
        setStatus('spacewar.killStatus', { points: 100 }, 2);
        dirty = true;
      } else if (event.type === 'death') {
        spawnBurst(event.x, event.y, PLAYER_COLOR, 16);
        spawnBurst(event.x, event.y, FLAME_COLOR, 10, 80);
        state.flashUntil = now + 300;
        state.shakeUntil = now + 300;
        setStatus('spacewar.deathStatus', { lives: event.lives }, 2.2);
        dirty = true;
      } else if (event.type === 'respawn') {
        setStatus(event.ship === 'player' ? 'spacewar.respawnPlayer' : 'spacewar.respawnAI', {}, 1.6);
        dirty = true;
      } else if (event.type === 'lost') {
        syncBest();
        setStatus('spacewar.lostStatus', {}, 0);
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
  bindHold(thrustButton, 'thrust');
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
    ArrowUp: 'thrust',
    w: 'thrust',
    W: 'thrust',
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

  window.SpacewarGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
