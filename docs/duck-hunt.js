(function () {
  const Core = window.DuckHuntCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('duck-hunt-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('duck-hunt-overlay');
  const overlayTitle = document.getElementById('duck-hunt-overlay-title');
  const overlayText = document.getElementById('duck-hunt-overlay-text');
  const overlayNext = document.getElementById('duck-hunt-overlay-next');
  const statusDot = document.getElementById('duck-hunt-status-dot');
  const statusText = document.getElementById('duck-hunt-status-text');
  const scoreEl = document.getElementById('duck-hunt-score');
  const bestEl = document.getElementById('duck-hunt-best');
  const shellsEl = document.getElementById('duck-hunt-shells');
  const newButton = document.getElementById('duck-hunt-new');

  const STORAGE_KEY = 'wlmg-duck-hunt-best';
  const W = Core.W;
  const H = Core.H;
  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    notice: null,
    noticeUntil: 0,
    particles: [],
    crosshair: { x: W / 2, y: H / 2 },
    lastShot: null,
    flashHit: false,
    dogUntil: 0,
    dpr: 1,
    clock: 0,
    lastTime: 0,
    lastHud: 0,
    accumulator: 0,
    lastPhase: ''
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
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        return null;
      }
      const value = Number.parseInt(raw, 10);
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
    if (state.best === null || state.core.score > state.best) {
      state.best = state.core.score;
      saveBest();
    }
  }

  function statusMessage() {
    const core = state.core;
    const counts = Core.counts(core);
    if (core.phase === 'ready') {
      return t('duckHunt.readyStatus');
    }
    if (core.phase === 'finished') {
      return format(t('duckHunt.finishedStatus'), {
        hits: counts.hits,
        total: counts.total
      });
    }
    if (state.notice && performance.now() < state.noticeUntil) {
      return format(t(state.notice.key), state.notice.values);
    }
    if (counts.duck) {
      return format(t('duckHunt.duckStatus'), {
        duck: counts.duckNumber,
        total: counts.total,
        shells: counts.shells
      });
    }
    return t('duckHunt.waitingStatus');
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    scoreEl.textContent = String(counts.score);
    bestEl.textContent = state.best === null ? '—' : String(state.best);
    shellsEl.textContent = counts.duck ? String(counts.shells) : '—';
    statusText.textContent = statusMessage();
    statusDot.className = `duck-hunt-status-dot ${state.core.phase}`;
    canvas.setAttribute('aria-busy', state.core.phase === 'finished' ? 'true' : 'false');
  }

  function renderOverlay() {
    const phase = state.core.phase;
    if (phase !== 'ready' && phase !== 'finished') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    if (phase === 'ready') {
      overlayTitle.textContent = t('duckHunt.readyTitle');
      overlayText.textContent = t('duckHunt.readyText');
      overlayNext.textContent = t('duckHunt.startRound');
    } else {
      overlayTitle.textContent = t('duckHunt.finishTitle');
      overlayText.textContent = format(t('duckHunt.finishText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best,
        hits: state.core.hits,
        total: Core.DUCKS
      });
      overlayNext.textContent = t('duckHunt.playAgain');
    }
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function setNotice(key, values, duration) {
    state.notice = { key, values: values || {} };
    state.noticeUntil = performance.now() + (duration || 1300);
  }

  function spawnParticles(count, options) {
    const baseX = options.x;
    const baseY = options.y;
    for (let index = 0; index < count; index += 1) {
      state.particles.push({
        x: baseX + (Math.random() - 0.5) * (options.spread || 24),
        y: baseY + (Math.random() - 0.5) * (options.spread || 24),
        vx: (Math.random() - 0.5) * (options.vxSpread || 180),
        vy: (options.vy || -60) + (Math.random() - 0.5) * (options.vySpread || 120),
        life: (options.life || 0.8) * (0.65 + Math.random() * 0.5),
        maxLife: options.life || 0.8,
        size: (options.size || 3) * (0.6 + Math.random() * 0.8),
        color: options.color || 'rgba(247, 241, 227, 0.9)',
        gravity: options.gravity === undefined ? 230 : options.gravity
      });
    }
    if (state.particles.length > 120) {
      state.particles.splice(0, state.particles.length - 120);
    }
  }

  function updateParticles(dt) {
    const survivors = [];
    state.particles.forEach((particle) => {
      particle.life -= dt;
      if (particle.life <= 0) {
        return;
      }
      particle.vy += particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      survivors.push(particle);
    });
    state.particles = survivors;
  }

  function handleEvents(events) {
    events.forEach((event) => {
      if (event.type === 'shot') {
        state.lastShot = { x: event.x, y: event.y, until: performance.now() + 260 };
        state.flashHit = event.hit;
      } else if (event.type === 'hit') {
        setNotice('duckHunt.hitStatus', { points: event.points });
        state.dogUntil = performance.now() + 1000;
        spawnParticles(14, {
          x: event.x,
          y: event.y,
          spread: 26,
          vxSpread: 220,
          vy: -80,
          vySpread: 160,
          life: 0.9,
          size: 3.2,
          color: 'rgba(247, 241, 227, 0.9)'
        });
      } else if (event.type === 'miss') {
        setNotice('duckHunt.missStatus', {});
        spawnParticles(4, {
          x: event.x,
          y: event.y,
          spread: 12,
          vxSpread: 70,
          vy: -20,
          vySpread: 60,
          life: 0.35,
          size: 2,
          color: 'rgba(255, 158, 109, 0.6)'
        });
      } else if (event.type === 'outOfShells') {
        setNotice('duckHunt.shellsOutStatus', {});
      } else if (event.type === 'duckGone') {
        if (event.cause === 'time') {
          setNotice('duckHunt.awayStatus', {});
        }
      } else if (event.type === 'finish') {
        syncBest();
        setNotice('duckHunt.finishedStatus', {
          hits: event.hits,
          total: event.total
        });
      }
    });
  }

  function startRound() {
    Core.start(state.core);
    state.overlayShown = false;
    state.notice = null;
    state.noticeUntil = 0;
    state.particles = [];
    state.crosshair = { x: W / 2, y: H / 2 };
    state.lastShot = null;
    state.flashHit = false;
    state.dogUntil = 0;
    state.accumulator = 0;
    state.lastPhase = '';
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function overlayAction() {
    startRound();
  }

  function shootAt(x, y) {
    if (state.core.phase !== 'playing') {
      return;
    }
    state.crosshair = { x: clamp(x, 0, W), y: clamp(y, 0, H) };
    const result = Core.shoot(state.core, state.crosshair.x, state.crosshair.y);
    if (!result.ok) {
      return;
    }
    handleEvents(result.events);
    updateHUD();
    renderOverlay();
    draw();
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function pointerPosition(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return null;
    }
    return {
      x: (event.clientX - rect.left) * (W / rect.width),
      y: (event.clientY - rect.top) * (H / rect.height)
    };
  }

  function drawSky() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#8fd6f5');
    sky.addColorStop(0.5, '#c9ebf0');
    sky.addColorStop(0.78, '#eaf6de');
    sky.addColorStop(1, '#d4e7c0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W * 0.82, 88, 12, W * 0.82, 88, 120);
    glow.addColorStop(0, 'rgba(255, 250, 205, 0.95)');
    glow.addColorStop(0.4, 'rgba(255, 235, 160, 0.45)');
    glow.addColorStop(1, 'rgba(255, 235, 160, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(W * 0.58, 0, W * 0.42, 240);
    ctx.fillStyle = '#fff4bd';
    ctx.beginPath();
    ctx.arc(W * 0.82, 88, 28, 0, Math.PI * 2);
    ctx.fill();

    for (let index = 0; index < 5; index += 1) {
      const x = 90 + index * 180 + Math.sin(state.clock * 0.04 + index) * 14;
      const y = 66 + (index % 3) * 38;
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#fffdf2';
      ctx.beginPath();
      ctx.ellipse(x, y, 38, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 24, y + 5, 22, 10, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 26, y + 4, 24, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const hill = ctx.createLinearGradient(0, 280, 0, 400);
    hill.addColorStop(0, '#8fbd8f');
    hill.addColorStop(1, '#5f9168');
    ctx.fillStyle = hill;
    ctx.beginPath();
    ctx.moveTo(-60, 410);
    for (let x = -60; x <= W + 60; x += 30) {
      ctx.lineTo(x, 315 + Math.sin(x * 0.008) * 28 + Math.sin(x * 0.021 + 1.2) * 14);
    }
    ctx.lineTo(W + 60, 410);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#4b7d58';
    ctx.beginPath();
    ctx.moveTo(-60, 410);
    for (let x = -60; x <= W + 60; x += 30) {
      ctx.lineTo(x, 350 + Math.sin(x * 0.011 + 2.2) * 22 + Math.sin(x * 0.026) * 9);
    }
    ctx.lineTo(W + 60, 410);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround() {
    const grass = ctx.createLinearGradient(0, Core.GROUND_Y, 0, H);
    grass.addColorStop(0, '#7fb56a');
    grass.addColorStop(0.2, '#5a8a50');
    grass.addColorStop(1, '#2f5138');
    ctx.fillStyle = grass;
    ctx.fillRect(0, Core.GROUND_Y, W, H - Core.GROUND_Y);

    ctx.strokeStyle = '#c7f36b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, Core.GROUND_Y + 1);
    ctx.lineTo(W, Core.GROUND_Y + 1);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(35, 72, 45, 0.7)';
    ctx.lineWidth = 2;
    for (let x = 20; x < W; x += 46) {
      const height = 12 + ((x * 7) % 18);
      ctx.beginPath();
      ctx.moveTo(x, Core.GROUND_Y + 5);
      ctx.quadraticCurveTo(x - 5, Core.GROUND_Y - height * 0.5, x - 3, Core.GROUND_Y - height);
      ctx.moveTo(x + 4, Core.GROUND_Y + 5);
      ctx.quadraticCurveTo(x + 10, Core.GROUND_Y - height * 0.6, x + 9, Core.GROUND_Y - height * 0.8);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(57, 103, 62, 0.9)';
    for (let index = 0; index < 7; index += 1) {
      const x = 60 + index * 140;
      const y = 438 + (index % 2) * 16;
      ctx.beginPath();
      ctx.ellipse(x, y, 26, 14, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(84, 137, 78, 0.9)';
      ctx.beginPath();
      ctx.ellipse(x - 10, y - 3, 12, 7, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(57, 103, 62, 0.9)';
    }
  }

  function drawDog() {
    const remaining = state.dogUntil - performance.now();
    if (remaining <= 0) {
      return;
    }
    const progress = 1 - remaining / 1000;
    const rise = Math.sin(Math.min(1, progress) * Math.PI) * 42;
    const x = W / 2;
    const y = Core.GROUND_Y + 20 - rise;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#8b5a3c';
    ctx.beginPath();
    ctx.arc(0, 0, 28, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-24, -8, 13, 22, -0.4, 0, Math.PI * 2);
    ctx.ellipse(24, -8, 13, 22, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c58a62';
    ctx.beginPath();
    ctx.ellipse(0, 8, 15, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2119';
    ctx.beginPath();
    ctx.arc(-10, -8, 3, 0, Math.PI * 2);
    ctx.arc(10, -8, 3, 0, Math.PI * 2);
    ctx.arc(0, 10, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDuck(duck) {
    const direction = duck.vx >= 0 ? 1 : -1;
    const flap = Math.sin(state.clock * 12 + duck.x * 0.04);
    ctx.save();
    ctx.translate(duck.x, duck.y);
    ctx.scale(direction, 1);

    ctx.fillStyle = 'rgba(25, 50, 38, 0.1)';
    ctx.beginPath();
    ctx.ellipse(0, Core.GROUND_Y - duck.y + 8, 26, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.rotate(-0.4 + flap * 0.5);
    ctx.fillStyle = '#3d6b54';
    ctx.beginPath();
    ctx.ellipse(-4, -8, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#2f5845';
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d6b54';
    ctx.beginPath();
    ctx.ellipse(2, 4, 20, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#24503c';
    ctx.beginPath();
    ctx.moveTo(-24, 2);
    ctx.lineTo(-38, -4);
    ctx.lineTo(-34, 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2a6b4b';
    ctx.beginPath();
    ctx.ellipse(21, -13, 13, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#24503c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(10, -4);
    ctx.quadraticCurveTo(14, -10, 20, -11);
    ctx.stroke();

    ctx.fillStyle = '#f6d365';
    ctx.beginPath();
    ctx.moveTo(32, -14);
    ctx.lineTo(45, -9);
    ctx.lineTo(32, -7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f7f1e3';
    ctx.beginPath();
    ctx.arc(24, -17, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#17231c';
    ctx.beginPath();
    ctx.arc(25, -17, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e08a3c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, 14);
    ctx.lineTo(-6, 22);
    ctx.moveTo(8, 14);
    ctx.lineTo(10, 21);
    ctx.stroke();

    ctx.restore();
  }

  function drawCrosshair() {
    if (state.core.phase !== 'playing') {
      return;
    }
    const flashing = state.lastShot && performance.now() < state.lastShot.until;
    const color = flashing && state.flashHit
      ? '#c7f36b'
      : (flashing ? '#ff9e6d' : 'rgba(247, 241, 227, 0.96)');
    const { x, y } = state.crosshair;
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 30, 22, 0.82)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI * 2);
    ctx.moveTo(x - 27, y);
    ctx.lineTo(x - 10, y);
    ctx.moveTo(x + 10, y);
    ctx.lineTo(x + 27, y);
    ctx.moveTo(x, y - 27);
    ctx.lineTo(x, y - 10);
    ctx.moveTo(x, y + 10);
    ctx.lineTo(x, y + 27);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI * 2);
    ctx.moveTo(x - 27, y);
    ctx.lineTo(x - 10, y);
    ctx.moveTo(x + 10, y);
    ctx.lineTo(x + 27, y);
    ctx.moveTo(x, y - 27);
    ctx.lineTo(x, y - 10);
    ctx.moveTo(x, y + 10);
    ctx.lineTo(x, y + 27);
    ctx.stroke();
    ctx.fillStyle = flashing && state.flashHit ? '#c7f36b' : '#ff9e6d';
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (flashing) {
      const age = 1 - (state.lastShot.until - performance.now()) / 260;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - age);
      ctx.strokeStyle = state.flashHit ? '#c7f36b' : '#ff9e6d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.lastShot.x, state.lastShot.y, 12 + age * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles() {
    state.particles.forEach((particle) => {
      const alpha = Math.max(0, Math.min(1, particle.life / particle.maxLife));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawSky();
    drawGround();
    drawDog();
    if (state.core.duck && state.core.duck.active) {
      drawDuck(state.core.duck);
    }
    drawParticles();
    drawCrosshair();
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const pixelsW = Math.round(W * dpr);
    const pixelsH = Math.round(H * dpr);
    if (canvas.width !== pixelsW || canvas.height !== pixelsH) {
      canvas.width = pixelsW;
      canvas.height = pixelsH;
    }
    draw();
  }

  canvas.addEventListener('pointermove', (event) => {
    if (state.core.phase !== 'playing') {
      return;
    }
    const point = pointerPosition(event);
    if (point) {
      state.crosshair = point;
      draw();
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    const point = pointerPosition(event);
    if (point) {
      shootAt(point.x, point.y);
    }
  });

  overlayNext.addEventListener('click', overlayAction);
  newButton.addEventListener('click', startRound);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && (target.closest('button, a, input, textarea, select') || target.isContentEditable)) {
      return;
    }
    if (event.key.toLowerCase() === 'r' && !event.repeat) {
      event.preventDefault();
      startRound();
      return;
    }
    if (target !== canvas) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'arrowup' || key === 'w') {
      event.preventDefault();
      state.crosshair.y = clamp(state.crosshair.y - 32, 0, H);
      draw();
    } else if (key === 'arrowdown' || key === 's') {
      event.preventDefault();
      state.crosshair.y = clamp(state.crosshair.y + 32, 0, H);
      draw();
    } else if (key === 'arrowleft' || key === 'a') {
      event.preventDefault();
      state.crosshair.x = clamp(state.crosshair.x - 32, 0, W);
      draw();
    } else if (key === 'arrowright' || key === 'd') {
      event.preventDefault();
      state.crosshair.x = clamp(state.crosshair.x + 32, 0, W);
      draw();
    } else if (event.code === 'Space') {
      event.preventDefault();
      shootAt(state.crosshair.x, state.crosshair.y);
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderOverlay();
    draw();
  });

  window.addEventListener('resize', setupCanvas);

  let lastTime = performance.now();
  const FIXED_STEP = 1 / 120;

  function frame(now) {
    const delta = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    state.clock = now / 1000;
    state.accumulator = Math.min(state.accumulator + delta, 0.2);
    let steps = 0;
    while (state.accumulator >= FIXED_STEP && steps < 20) {
      const result = Core.update(state.core, FIXED_STEP);
      if (result.events.length > 0) {
        handleEvents(result.events);
      }
      state.accumulator -= FIXED_STEP;
      steps += 1;
    }

    updateParticles(delta);

    if (state.notice && performance.now() >= state.noticeUntil) {
      state.notice = null;
    }

    if (state.core.phase !== state.lastPhase || now - state.lastHud > 90) {
      state.lastPhase = state.core.phase;
      state.lastHud = now;
      updateHUD();
      renderOverlay();
    }

    draw();
    window.requestAnimationFrame(frame);
  }

  setupCanvas();
  updateHUD();
  renderOverlay();
  window.requestAnimationFrame(frame);
})();
