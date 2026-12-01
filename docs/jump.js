(function () {
  const Core = window.JumpCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('jump-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('jump-overlay');
  const overlayTitle = document.getElementById('jump-overlay-title');
  const overlayText = document.getElementById('jump-overlay-text');
  const overlayNew = document.getElementById('jump-overlay-new');
  const statusDot = document.getElementById('jump-status-dot');
  const statusText = document.getElementById('jump-status-text');
  const scoreEl = document.getElementById('jump-score');
  const bestEl = document.getElementById('jump-best');
  const perfectEl = document.getElementById('jump-perfect');
  const powerValue = document.getElementById('jump-power-value');
  const powerTrack = document.getElementById('jump-power-track');
  const powerFill = document.getElementById('jump-power-fill');
  const canvasPowerValue = document.getElementById('jump-canvas-power-value');
  const canvasPowerFill = document.getElementById('jump-canvas-power-fill');
  const newGameButton = document.getElementById('jump-new');

  const W = 720;
  const H = 900;
  const ANCHOR_X = 206;
  const ANCHOR_Y = 650;
  const PATH = { x: 0.894427, y: -0.447214 };
  const SIDE = { x: 0.447214, y: 0.894427 };
  const STORAGE_KEY = 'wlmg-jump-best';
  const CHARGE_RATE = 1.3;
  const SETTLE_TIME = 0.32;
  const FALL_TIME = 0.55;

  const STARS = [];
  let seed = 9176;
  for (let index = 0; index < 54; index += 1) {
    seed = (seed * 16807) % 2147483647;
    const x = (seed / 2147483647) * W;
    seed = (seed * 16807) % 2147483647;
    const y = (seed / 2147483647) * H * 0.72;
    seed = (seed * 16807) % 2147483647;
    STARS.push({
      x,
      y,
      radius: 0.6 + (seed / 2147483647) * 1.5,
      phase: (seed / 2147483647) * Math.PI * 2
    });
  }

  const state = {
    run: Core.createRun(),
    phase: 'ready',
    charge: 0,
    cameraU: 0,
    cameraTargetU: 0,
    visualPlayerU: 0,
    settleTimer: 0,
    jump: null,
    fallT: 0,
    messageKey: null,
    best: loadBest(),
    newBest: false,
    overlayShown: false,
    floaters: [],
    time: 0,
    lastPercent: -1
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
      return Number.isFinite(value) && value > 0 ? value : null;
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

  function project(u) {
    const delta = u - state.cameraU;
    return {
      x: ANCHOR_X + delta,
      y: ANCHOR_Y - delta * 0.5
    };
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0b251a');
    sky.addColorStop(0.55, '#123a29');
    sky.addColorStop(1, '#1d5139');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(520, 160, 20, 520, 160, 430);
    glow.addColorStop(0, 'rgba(199, 243, 107, 0.16)');
    glow.addColorStop(0.45, 'rgba(143, 211, 199, 0.06)');
    glow.addColorStop(1, 'rgba(11, 37, 26, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    STARS.forEach((star) => {
      const alpha = 0.18 + 0.24 * (0.5 + 0.5 * Math.sin(state.time * 1.4 + star.phase));
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(247, 241, 227, ${alpha})`;
      ctx.fill();
    });

    ctx.beginPath();
    ctx.moveTo(0, 705);
    ctx.bezierCurveTo(180, 675, 300, 735, 480, 700);
    ctx.bezierCurveTo(580, 680, 660, 710, W, 690);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fillStyle = 'rgba(5, 24, 16, 0.24)';
    ctx.fill();
  }

  function platformCorners(platform) {
    const center = project(platform.u);
    const p = PATH;
    const q = SIDE;
    const hl = platform.halfLength;
    const hw = platform.halfWidth;
    return {
      center,
      east: {
        x: center.x + p.x * hl + q.x * hw,
        y: center.y + p.y * hl + q.y * hw
      },
      north: {
        x: center.x + p.x * hl - q.x * hw,
        y: center.y + p.y * hl - q.y * hw
      },
      west: {
        x: center.x - p.x * hl - q.x * hw,
        y: center.y - p.y * hl - q.y * hw
      },
      south: {
        x: center.x - p.x * hl + q.x * hw,
        y: center.y - p.y * hl + q.y * hw
      }
    };
  }

  function drawPlatform(platform, isNext) {
    const corners = platformCorners(platform);
    const center = corners.center;
    if (center.x < -260 || center.x > W + 260 || center.y < -220 || center.y > H + 220) {
      return;
    }

    const palette = Core.PALETTE[platform.color];
    const height = 28;
    const { east, north, west, south } = corners;

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + height + 18, 82, 18, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(3, 19, 12, 0.32)';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(west.x, west.y);
    ctx.lineTo(south.x, south.y);
    ctx.lineTo(south.x, south.y + height);
    ctx.lineTo(west.x, west.y + height);
    ctx.closePath();
    ctx.fillStyle = palette.left;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(south.x, south.y);
    ctx.lineTo(east.x, east.y);
    ctx.lineTo(east.x, east.y + height);
    ctx.lineTo(south.x, south.y + height);
    ctx.closePath();
    ctx.fillStyle = palette.right;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(east.x, east.y);
    ctx.lineTo(north.x, north.y);
    ctx.lineTo(west.x, west.y);
    ctx.lineTo(south.x, south.y);
    ctx.closePath();
    ctx.fillStyle = palette.top;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(12, 33, 22, 0.28)';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(west.x, west.y);
    ctx.lineTo(north.x, north.y);
    ctx.lineTo(east.x, east.y);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(center.x, center.y, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(31, 42, 36, 0.28)';
    ctx.fill();

    if (isNext && (state.phase === 'ready' || state.phase === 'charging')) {
      const pulse = 1 + 0.12 * Math.sin(state.time * 4.2);
      ctx.beginPath();
      ctx.arc(center.x, center.y, 11 * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(199, 243, 107, 0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function playerGround() {
    if (state.phase === 'jumping') {
      return project(state.jump.startU + state.jump.distance * state.jump.t);
    }
    if (state.phase === 'falling') {
      return project(state.jump.endU);
    }
    const u = state.phase === 'settling' ? state.visualPlayerU : state.run.playerU;
    return project(u);
  }

  function playerScreen() {
    const ground = playerGround();
    if (state.phase === 'jumping') {
      return {
        x: ground.x,
        y: ground.y - state.jump.height * Math.sin(Math.PI * state.jump.t),
        rotation: 0
      };
    }
    if (state.phase === 'falling') {
      return {
        x: ground.x,
        y: ground.y + state.fallT * state.fallT * 620,
        rotation: state.fallT * 4.5
      };
    }
    return { x: ground.x, y: ground.y, rotation: 0 };
  }

  function drawCharacter(x, y, rotation, squash, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(1 + (1 - squash) * 0.2, squash);

    const body = ctx.createLinearGradient(-12, -36, 12, 2);
    body.addColorStop(0, '#e2ff9a');
    body.addColorStop(0.55, '#c7f36b');
    body.addColorStop(1, '#91c33c');

    ctx.beginPath();
    ctx.moveTo(-11, -2);
    ctx.lineTo(-11, -27);
    ctx.quadraticCurveTo(-11, -37, 0, -37);
    ctx.quadraticCurveTo(11, -37, 11, -27);
    ctx.lineTo(11, -2);
    ctx.quadraticCurveTo(11, 2, 0, 2);
    ctx.quadraticCurveTo(-11, 2, -11, -2);
    ctx.closePath();
    ctx.fillStyle = body;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1f2a24';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -44, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#fffaf0';
    ctx.fill();
    ctx.strokeStyle = '#1f2a24';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(4, -46, 1.6, 0, Math.PI * 2);
    ctx.arc(8, -46, 1.6, 0, Math.PI * 2);
    ctx.fillStyle = '#1f2a24';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(3, -39);
    ctx.quadraticCurveTo(5.5, -37, 8, -39);
    ctx.strokeStyle = 'rgba(31, 42, 36, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();
  }

  function drawPlayer() {
    const ground = playerGround();
    const screen = playerScreen();
    const airborne = state.phase === 'jumping' || state.phase === 'falling';
    const jumpHeight = state.phase === 'jumping'
      ? state.jump.height * Math.sin(Math.PI * state.jump.t)
      : 0;

    if (state.phase !== 'falling') {
      const scale = 1 - Math.min(0.35, jumpHeight / 360);
      ctx.save();
      ctx.globalAlpha = 0.28 * scale;
      ctx.beginPath();
      ctx.ellipse(ground.x, ground.y + 3, 21 * scale, 7 * scale, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#07170f';
      ctx.fill();
      ctx.restore();
    }

    let squash = 1;
    if (state.phase === 'charging') {
      squash = 1 - state.charge * 0.3;
    } else if (state.phase === 'jumping') {
      squash = 1 + Math.sin(Math.PI * state.jump.t) * 0.16;
    }
    const alpha = state.phase === 'falling'
      ? Math.max(0, 1 - state.fallT / FALL_TIME)
      : 1;

    drawCharacter(screen.x, screen.y, screen.rotation, squash, alpha);
  }

  function drawFloaters() {
    state.floaters.forEach((floater) => {
      const point = project(floater.u);
      const lift = 72 + (1 - floater.life) * 48;
      ctx.save();
      ctx.globalAlpha = Math.min(1, floater.life * 2);
      ctx.textAlign = 'center';
      ctx.font = '800 22px "DejaVu Sans", sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(6, 25, 16, 0.72)';
      const text = t(floater.key);
      ctx.strokeText(text, point.x, point.y - lift);
      ctx.fillStyle = floater.color;
      ctx.fillText(text, point.x, point.y - lift);
      ctx.restore();
    });
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    drawBackground();

    const next = Core.nextPlatform(state.run);
    const sorted = state.run.platforms.slice().sort((a, b) => b.u - a.u);
    sorted.forEach((platform) => {
      drawPlatform(platform, platform === next);
    });

    drawPlayer();
    drawFloaters();
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pixels = Math.round(W * dpr);
    if (canvas.width !== pixels) {
      canvas.width = pixels;
      canvas.height = Math.round(H * dpr);
    }
    draw();
  }

  function addFloater(key, u, color) {
    state.floaters.push({ key, u, color, life: 1 });
  }

  function statusMessage() {
    if (state.phase === 'over') {
      return t('jump.statusOver');
    }
    if (state.phase === 'falling') {
      return state.messageKey ? t(state.messageKey) : t('jump.missed');
    }
    if (state.phase === 'charging') {
      return t('jump.release');
    }
    if (state.phase === 'jumping') {
      return t('jump.jump');
    }
    return state.messageKey ? t(state.messageKey) : t('jump.ready');
  }

  function updateHUD() {
    scoreEl.textContent = String(state.run.score);
    const shownBest = state.best === null
      ? state.run.score
      : Math.max(state.best, state.run.score);
    bestEl.textContent = shownBest > 0 ? String(shownBest) : '—';
    perfectEl.textContent = String(state.run.perfects);

    const percent = Math.round(state.charge * 100);
    if (percent !== state.lastPercent) {
      state.lastPercent = percent;
      powerFill.style.width = `${percent}%`;
      powerValue.textContent = `${percent}%`;
      powerTrack.setAttribute('aria-valuenow', String(percent));
      canvasPowerFill.style.width = `${percent}%`;
      canvasPowerValue.textContent = `${percent}%`;
    }

    statusDot.className = `jump-status-dot ${state.phase}`;
    statusText.textContent = statusMessage();
    canvas.setAttribute(
      'aria-busy',
      state.phase === 'jumping' || state.phase === 'falling' ? 'true' : 'false'
    );
  }

  function renderOverlay() {
    if (state.phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }

    const best = state.best === null ? '—' : String(state.best);
    overlayTitle.textContent = state.newBest ? t('jump.newBestTitle') : t('jump.gameOverTitle');
    overlayText.textContent = format(
      t(state.newBest ? 'jump.newBestText' : 'jump.overText'),
      { score: state.run.score, best, perfect: state.run.perfects }
    );
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNew.focus({ preventScroll: true });
    }
  }

  function endGame() {
    if (state.phase === 'over') {
      return;
    }
    state.phase = 'over';
    state.newBest = state.run.score > 0
      && (state.best === null || state.run.score > state.best);
    if (state.newBest) {
      state.best = state.run.score;
      saveBest();
    }
    state.overlayShown = false;
    updateHUD();
    renderOverlay();
  }

  function prunePlatforms() {
    const remove = state.run.currentIndex - 4;
    if (remove > 0) {
      state.run.platforms.splice(0, remove);
      state.run.currentIndex -= remove;
    }
  }

  function resolveJump(jump) {
    if (jump.success) {
      Core.commitLanding(state.run, jump.perfect);
      prunePlatforms();
      state.phase = 'settling';
      state.cameraTargetU = state.run.playerU;
      state.visualPlayerU = jump.startU + jump.distance;
      state.settleTimer = SETTLE_TIME;
      state.messageKey = jump.perfect ? 'jump.perfect' : 'jump.nice';
      addFloater(
        jump.perfect ? 'jump.floatingPerfect' : 'jump.floatingNice',
        jump.startU + jump.distance,
        jump.perfect ? '#f6d365' : '#f7f1e3'
      );
    } else {
      state.phase = 'falling';
      state.fallT = 0;
      state.messageKey = jump.reason === 'short' ? 'jump.tooShort' : 'jump.tooFar';
      addFloater('jump.missed', jump.endU, '#f4b183');
    }
    updateHUD();
  }

  function startCharge() {
    if (state.phase !== 'ready') {
      return;
    }
    state.phase = 'charging';
    state.charge = 0;
    state.lastPercent = -1;
    state.messageKey = null;
    updateHUD();
  }

  function releaseCharge() {
    if (state.phase !== 'charging') {
      return;
    }
    const charge = state.charge;
    const distance = Core.chargeDistance(charge);
    const result = Core.attemptJump(state.run, distance);
    state.jump = {
      startU: state.run.playerU,
      distance,
      endU: state.run.playerU + distance,
      t: 0,
      duration: 0.44 + charge * 0.2,
      height: 72 + charge * 72,
      success: result.success,
      perfect: result.perfect,
      reason: result.reason
    };
    state.phase = 'jumping';
    state.charge = 0;
    state.lastPercent = -1;
    state.messageKey = null;
    updateHUD();
  }

  function update(dt) {
    state.time += dt;

    if (state.phase === 'charging') {
      state.charge = Math.min(1, state.charge + dt * CHARGE_RATE);
    } else if (state.phase === 'jumping') {
      state.jump.t = Math.min(1, state.jump.t + dt / state.jump.duration);
      if (state.jump.t >= 1) {
        resolveJump(state.jump);
      }
    } else if (state.phase === 'settling') {
      const blend = 1 - Math.exp(-dt * 12);
      state.cameraU += (state.cameraTargetU - state.cameraU) * blend;
      state.visualPlayerU += (state.run.playerU - state.visualPlayerU) * blend;
      state.settleTimer -= dt;
      if (state.settleTimer <= 0) {
        state.cameraU = state.cameraTargetU;
        state.visualPlayerU = state.run.playerU;
        state.phase = 'ready';
      }
    } else if (state.phase === 'falling') {
      state.fallT += dt;
      if (state.fallT >= FALL_TIME) {
        endGame();
      }
    }

    state.floaters = state.floaters.filter((floater) => {
      floater.life -= dt;
      return floater.life > 0;
    });
  }

  function newGame() {
    state.run = Core.createRun();
    state.phase = 'ready';
    state.charge = 0;
    state.cameraU = 0;
    state.cameraTargetU = 0;
    state.visualPlayerU = 0;
    state.settleTimer = 0;
    state.jump = null;
    state.fallT = 0;
    state.messageKey = null;
    state.newBest = false;
    state.overlayShown = false;
    state.floaters = [];
    state.lastPercent = -1;
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus();
  }

  let lastTime = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
    updateHUD();
    window.requestAnimationFrame(frame);
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (state.phase !== 'ready') {
      return;
    }
    event.preventDefault();
    canvas.focus();
    if (canvas.setPointerCapture) {
      canvas.setPointerCapture(event.pointerId);
    }
    startCharge();
  });

  canvas.addEventListener('pointerup', (event) => {
    if (state.phase !== 'charging') {
      return;
    }
    event.preventDefault();
    releaseCharge();
  });

  canvas.addEventListener('pointercancel', () => {
    if (state.phase === 'charging') {
      releaseCharge();
    }
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName)) {
      return;
    }
    if (event.code === 'Space' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) {
        startCharge();
      }
      return;
    }
    if (event.key.toLowerCase() === 'r' && !event.repeat) {
      event.preventDefault();
      newGame();
    }
  });

  document.addEventListener('keyup', (event) => {
    if (event.code === 'Space' || event.key === ' ') {
      event.preventDefault();
      releaseCharge();
    }
  });

  window.addEventListener('blur', () => {
    if (state.phase === 'charging') {
      releaseCharge();
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderOverlay();
    draw();
  });

  window.addEventListener('resize', setupCanvas);
  newGameButton.addEventListener('click', newGame);
  overlayNew.addEventListener('click', newGame);

  setupCanvas();
  updateHUD();
  renderOverlay();
  window.requestAnimationFrame(frame);
})();
