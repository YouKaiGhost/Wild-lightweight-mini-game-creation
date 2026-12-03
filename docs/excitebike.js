(function () {
  const Core = window.ExcitebikeCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('excitebike-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('excitebike-overlay');
  const overlayTitle = document.getElementById('excitebike-overlay-title');
  const overlayText = document.getElementById('excitebike-overlay-text');
  const overlayNext = document.getElementById('excitebike-overlay-next');
  const statusDot = document.getElementById('excitebike-status-dot');
  const statusText = document.getElementById('excitebike-status-text');
  const timeEl = document.getElementById('excitebike-time');
  const bestEl = document.getElementById('excitebike-best');
  const speedEl = document.getElementById('excitebike-speed');
  const heatValue = document.getElementById('excitebike-heat-value');
  const heatTrack = document.querySelector('.excitebike-heat-track');
  const heatFill = document.getElementById('excitebike-heat-fill');
  const progressFill = document.getElementById('excitebike-progress-fill');
  const controlButtons = Array.from(document.querySelectorAll('.excitebike-control'));
  const newButton = document.getElementById('excitebike-new');

  const STORAGE_KEY = 'wlmg-excitebike-best';
  const W = Core.W;
  const H = Core.H;
  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    input: { throttle: false, brake: false, leanLeft: false, leanRight: false },
    notice: null,
    noticeUntil: 0,
    particles: [],
    dustTimer: 0,
    shakeUntil: 0,
    lastPhase: '',
    lastHud: 0,
    dpr: 1,
    clock: 0
  };

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function formatTime(value) {
    return Number(value || 0).toFixed(2);
  }

  function loadBest() {
    try {
      const value = Number.parseFloat(localStorage.getItem(STORAGE_KEY));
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

  function syncBest() {
    if (state.best === null || state.core.finishTime < state.best) {
      state.best = state.core.finishTime;
      saveBest();
    }
  }

  function statusMessage() {
    const core = state.core;
    const counts = Core.counts(core);
    if (core.phase === 'ready') {
      return t('excitebike.readyStatus');
    }
    if (core.phase === 'finished') {
      return format(t('excitebike.finishedStatus'), { time: formatTime(core.finishTime) });
    }
    if (core.crashTimer > 0) {
      return t('excitebike.crashedStatus');
    }
    if (core.overheated) {
      return t('excitebike.overheatStatus');
    }
    if (state.notice && performance.now() < state.noticeUntil) {
      return format(t(state.notice.key), state.notice.values);
    }
    if (!core.grounded && Math.abs(core.pitch) > 0.35) {
      return t('excitebike.airStatus');
    }
    return format(t('excitebike.racingStatus'), {
      lap: counts.lap,
      laps: counts.totalLaps,
      speed: Math.round(core.speed)
    });
  }

  function updateHUD() {
    const core = state.core;
    const counts = Core.counts(core);
    timeEl.textContent = formatTime(core.time);
    bestEl.textContent = state.best === null ? '—' : formatTime(state.best);
    speedEl.textContent = String(Math.round(core.speed));
    heatValue.textContent = `${Math.round(core.heat)}%`;
    heatFill.style.width = `${Math.max(0, Math.min(100, core.heat))}%`;
    heatFill.className = core.heat > 78 ? 'is-hot' : (core.heat > 50 ? 'is-warm' : '');
    heatTrack.setAttribute('aria-valuenow', String(Math.round(core.heat)));
    progressFill.style.width = `${Math.max(0, Math.min(100, counts.progress * 100))}%`;
    statusText.textContent = statusMessage();
    const dotClass = core.phase === 'finished'
      ? 'finished'
      : (core.crashTimer > 0 ? 'crashed' : (core.overheated ? 'overheated' : core.phase));
    statusDot.className = `excitebike-status-dot ${dotClass}`;
    canvas.setAttribute('aria-busy', core.phase === 'finished' ? 'true' : 'false');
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
      overlayTitle.textContent = t('excitebike.readyTitle');
      overlayText.textContent = t('excitebike.readyText');
      overlayNext.textContent = t('excitebike.startRace');
    } else {
      overlayTitle.textContent = t('excitebike.finishTitle');
      overlayText.textContent = format(t('excitebike.finishText'), {
        time: formatTime(state.core.finishTime),
        best: state.best === null ? '—' : formatTime(state.best),
        crashes: state.core.crashes
      });
      overlayNext.textContent = t('excitebike.raceAgain');
    }
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function clearInput() {
    state.input.throttle = false;
    state.input.brake = false;
    state.input.leanLeft = false;
    state.input.leanRight = false;
  }

  function setControl(control, active) {
    state.input[control] = active;
    if (control === 'throttle' && active && state.core.phase === 'ready') {
      startRace();
      state.input.throttle = true;
    }
  }

  function setNotice(key, values) {
    state.notice = { key, values: values || {} };
    state.noticeUntil = performance.now() + 1500;
  }

  function spawnParticles(count, options) {
    const core = state.core;
    const baseX = core.x - 16;
    const baseY = core.y - 6;
    for (let index = 0; index < count; index += 1) {
      state.particles.push({
        x: baseX + (Math.random() - 0.5) * (options.spread || 16),
        y: baseY + (Math.random() - 0.5) * 8,
        vx: (options.vx || 0) + (Math.random() - 0.5) * (options.vxSpread || 40),
        vy: (options.vy || -30) + (Math.random() - 0.5) * (options.vySpread || 40),
        life: (options.life || 0.5) * (0.6 + Math.random() * 0.6),
        maxLife: options.life || 0.5,
        size: (options.size || 3) * (0.6 + Math.random() * 0.8),
        color: options.color || 'rgba(196, 154, 105, 0.75)',
        gravity: options.gravity === undefined ? 160 : options.gravity
      });
    }
    if (state.particles.length > 90) {
      state.particles.splice(0, state.particles.length - 90);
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
      if (event.type === 'crash') {
        setNotice('excitebike.crashNotice');
        state.shakeUntil = performance.now() + 280;
        spawnParticles(12, {
          vx: -40,
          vxSpread: 140,
          vy: -90,
          vySpread: 140,
          life: 0.7,
          size: 3.2,
          color: 'rgba(255, 200, 90, 0.9)',
          gravity: 320
        });
      } else if (event.type === 'overheat') {
        setNotice('excitebike.overheatNotice');
      } else if (event.type === 'cooled') {
        setNotice('excitebike.cooledNotice');
      } else if (event.type === 'lap') {
        setNotice('excitebike.lapNotice', { lap: event.lap, laps: Core.LAPS });
      } else if (event.type === 'land') {
        spawnParticles(5, {
          vx: -30,
          vxSpread: 90,
          vy: -40,
          vySpread: 60,
          life: 0.45,
          size: 2.6,
          color: 'rgba(210, 170, 120, 0.7)'
        });
      } else if (event.type === 'finish') {
        syncBest();
        setNotice('excitebike.finishedStatus', { time: formatTime(event.time) });
      }
    });
  }

  function startRace() {
    Core.start(state.core);
    state.overlayShown = false;
    state.notice = null;
    state.noticeUntil = 0;
    state.particles = [];
    state.dustTimer = 0;
    state.shakeUntil = 0;
    state.lastPhase = '';
    clearInput();
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function newRace() {
    state.core = Core.create();
    state.overlayShown = false;
    state.notice = null;
    state.noticeUntil = 0;
    state.particles = [];
    state.dustTimer = 0;
    state.shakeUntil = 0;
    state.lastPhase = '';
    clearInput();
    updateHUD();
    renderOverlay();
    draw();
  }

  function overlayAction() {
    if (state.core.phase === 'finished') {
      newRace();
      startRace();
    } else {
      startRace();
    }
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function cameraX() {
    return clamp(state.core.x - W * 0.33, 0, Core.TOTAL_LENGTH - W * 0.6);
  }

  function drawSky() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#ff9e6d');
    sky.addColorStop(0.45, '#ffd39b');
    sky.addColorStop(0.78, '#f6e8c4');
    sky.addColorStop(1, '#dcebd4');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W * 0.8, 102, 10, W * 0.8, 102, 118);
    glow.addColorStop(0, 'rgba(255, 247, 196, 0.95)');
    glow.addColorStop(0.4, 'rgba(255, 225, 150, 0.4)');
    glow.addColorStop(1, 'rgba(255, 225, 150, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(W * 0.55, 0, W * 0.45, 240);
    ctx.fillStyle = '#fff2b0';
    ctx.beginPath();
    ctx.arc(W * 0.8, 102, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCloud(x, y, scale, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fff8e8';
    ctx.beginPath();
    ctx.ellipse(x, y, 34 * scale, 13 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 20 * scale, y + 4 * scale, 20 * scale, 10 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 24 * scale, y + 3 * scale, 22 * scale, 11 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawClouds(cam) {
    const span = W + 320;
    for (let index = 0; index < 5; index += 1) {
      let x = (index * 247 - cam * 0.12) % span;
      if (x < -160) {
        x += span;
      }
      drawCloud(x, 58 + (index % 3) * 34, 0.7 + (index % 2) * 0.35, 0.5);
    }
  }

  function hillY(world, layer) {
    if (layer === 1) {
      return 250 + Math.sin(world * 0.008) * 40 + Math.sin(world * 0.021 + 0.8) * 15;
    }
    if (layer === 2) {
      return 292 + Math.sin(world * 0.011 + 2.1) * 28 + Math.sin(world * 0.027) * 10;
    }
    return 334 + Math.sin(world * 0.014 + 4.4) * 22 + Math.sin(world * 0.033 + 1.2) * 8;
  }

  function drawHills(cam) {
    const layers = [
      { parallax: 0.16, color: '#7c9c83', alpha: 0.55, layer: 1 },
      { parallax: 0.28, color: '#5d8a72', alpha: 0.7, layer: 2 },
      { parallax: 0.42, color: '#3f6f5b', alpha: 0.9, layer: 3 }
    ];
    layers.forEach((entry) => {
      ctx.save();
      ctx.globalAlpha = entry.alpha;
      ctx.fillStyle = entry.color;
      ctx.beginPath();
      ctx.moveTo(-80, H);
      for (let screen = -80; screen <= W + 80; screen += 24) {
        const world = cam * entry.parallax + screen;
        ctx.lineTo(screen, hillY(world, entry.layer));
      }
      ctx.lineTo(W + 80, H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  function drawTrack(cam) {
    const start = cam - 40;
    const end = cam + W + 40;
    const points = [];
    for (let x = start; x <= end; x += 8) {
      points.push({ x: x - cam, y: Core.groundAt(x) });
    }
    if (points.length === 0) {
      return;
    }

    const dirt = ctx.createLinearGradient(0, 330, 0, H);
    dirt.addColorStop(0, '#9a6a45');
    dirt.addColorStop(0.5, '#7a4c31');
    dirt.addColorStop(1, '#4f2f22');
    ctx.fillStyle = dirt;
    ctx.beginPath();
    ctx.moveTo(points[0].x, H);
    points.forEach((point) => ctx.lineTo(point.x, point.y));
    ctx.lineTo(points[points.length - 1].x, H);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#6f9e52';
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) {
        ctx.moveTo(point.x, point.y);
      } else {
        ctx.lineTo(point.x, point.y);
      }
    });
    ctx.stroke();

    ctx.strokeStyle = '#c7f36b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) {
        ctx.moveTo(point.x, point.y);
      } else {
        ctx.lineTo(point.x, point.y);
      }
    });
    ctx.stroke();

    const firstTuft = Math.ceil(start / 64) * 64;
    for (let x = firstTuft; x <= end; x += 64) {
      const screen = x - cam;
      const y = Core.groundAt(x);
      ctx.strokeStyle = 'rgba(87, 133, 63, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(screen, y);
      ctx.lineTo(screen - 4, y - 9);
      ctx.moveTo(screen + 1, y);
      ctx.lineTo(screen + 5, y - 7);
      ctx.stroke();
    }

    for (let x = Math.ceil(start / 300) * 300; x <= end; x += 300) {
      const screen = x - cam;
      const y = Core.groundAt(x);
      ctx.fillStyle = 'rgba(247, 241, 227, 0.55)';
      ctx.fillRect(screen - 2, y - 26, 4, 24);
      ctx.fillStyle = '#e4572e';
      ctx.beginPath();
      ctx.moveTo(screen + 2, y - 26);
      ctx.lineTo(screen + 16, y - 21);
      ctx.lineTo(screen + 2, y - 16);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawCheckeredFlag(screen, baseY, width, height, accent) {
    ctx.fillStyle = '#3d4a40';
    ctx.fillRect(screen - width / 2, baseY - height - 12, 4, height + 12);
    ctx.fillRect(screen + width / 2 - 4, baseY - height - 12, 4, height + 12);
    const cell = 7;
    const cols = Math.floor(width / cell);
    const rows = Math.floor(height / cell);
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#f7f1e3' : '#27332c';
        ctx.fillRect(screen - width / 2 + col * cell, baseY - height - 10 + row * cell, cell, cell);
      }
    }
    if (accent) {
      ctx.fillStyle = accent;
      ctx.fillRect(screen - width / 2, baseY - 4, width, 4);
    }
  }

  function drawBanners(cam) {
    [0, Core.LAP_LENGTH, Core.TOTAL_LENGTH].forEach((worldX) => {
      const screen = worldX - cam;
      if (screen < -90 || screen > W + 90) {
        return;
      }
      const y = Core.groundAt(worldX);
      if (worldX === Core.TOTAL_LENGTH) {
        drawCheckeredFlag(screen, y, 58, 34, '#ff9e6d');
      } else if (worldX === Core.LAP_LENGTH) {
        drawCheckeredFlag(screen, y, 44, 26, '#f6d365');
      } else {
        drawCheckeredFlag(screen, y, 58, 34, '#c7f36b');
      }
    });
  }

  function drawWheel(x, y, rotation) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#1d2822';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0e1511';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#b8c3b0';
    ctx.lineWidth = 1.4;
    for (let spoke = 0; spoke < 4; spoke += 1) {
      const angle = rotation + spoke * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 3, Math.sin(angle) * 3);
      ctx.lineTo(Math.cos(angle) * 8, Math.sin(angle) * 8);
      ctx.stroke();
    }
    ctx.fillStyle = '#d7d2bf';
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBike(cam) {
    const core = state.core;
    const screenX = core.x - cam;
    const contactY = core.y;
    const groundY = Core.groundAt(core.x);
    const airborne = !core.grounded;

    ctx.save();
    ctx.globalAlpha = airborne ? 0.18 : 0.28;
    ctx.fillStyle = '#1b241d';
    ctx.beginPath();
    ctx.ellipse(screenX, groundY + 2, airborne ? 22 : 27, airborne ? 4 : 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (core.speed > 150) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.45, (core.speed - 150) / 180);
      ctx.strokeStyle = '#fff3cf';
      ctx.lineWidth = 2;
      for (let line = 0; line < 3; line += 1) {
        const y = contactY - 16 - line * 14;
        ctx.beginPath();
        ctx.moveTo(screenX - 62 - line * 10, y);
        ctx.lineTo(screenX - 26 - line * 8, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(screenX, contactY - Core.WHEEL_RADIUS);
    ctx.rotate(core.pitch);
    const spin = core.x * 0.11;
    drawWheel(-17, 0, spin);
    drawWheel(17, 0, spin);

    ctx.strokeStyle = '#e4572e';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-17, -2);
    ctx.lineTo(-6, -19);
    ctx.lineTo(9, -17);
    ctx.lineTo(17, -2);
    ctx.stroke();

    ctx.strokeStyle = '#b93b1e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, -19);
    ctx.lineTo(2, -4);
    ctx.lineTo(9, -17);
    ctx.stroke();

    ctx.fillStyle = '#d7d2bf';
    ctx.beginPath();
    ctx.roundRect(-8, -14, 18, 10, 3);
    ctx.fill();
    ctx.strokeStyle = '#5c6157';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.strokeStyle = '#39463c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-1, -18);
    ctx.lineTo(-2, -24);
    ctx.lineTo(-8, -24);
    ctx.moveTo(8, -17);
    ctx.lineTo(13, -25);
    ctx.lineTo(19, -24);
    ctx.stroke();

    ctx.strokeStyle = '#2f3c33';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-3, -12);
    ctx.lineTo(2, -21);
    ctx.stroke();

    ctx.strokeStyle = '#f6d365';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.lineTo(4, -34);
    ctx.stroke();

    ctx.strokeStyle = '#2f3c33';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(2, -32);
    ctx.lineTo(12, -25);
    ctx.stroke();

    ctx.fillStyle = '#f7f1e3';
    ctx.beginPath();
    ctx.arc(5, -40, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2f3c33';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.arc(5, -40, 8, Math.PI * 1.05, Math.PI * 1.6);
    ctx.lineTo(5, -40);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#29352c';
    ctx.beginPath();
    ctx.ellipse(5, -35, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (core.crashTimer > 0) {
      ctx.save();
      ctx.globalAlpha = 0.26 + 0.14 * Math.sin(state.clock * 30);
      ctx.fillStyle = '#ff5a46';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  function drawParticles(cam) {
    state.particles.forEach((particle) => {
      const alpha = Math.max(0, Math.min(1, particle.life / particle.maxLife));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x - cam, particle.y, particle.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function drawVignette() {
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 560);
    vignette.addColorStop(0, 'rgba(32, 20, 10, 0)');
    vignette.addColorStop(1, 'rgba(32, 20, 10, 0.2)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const cam = cameraX();
    const shake = performance.now() < state.shakeUntil ? 4 : 0;
    const shakeX = shake ? (Math.random() - 0.5) * shake : 0;
    const shakeY = shake ? (Math.random() - 0.5) * shake : 0;

    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawSky();
    drawClouds(cam);
    drawHills(cam);
    drawTrack(cam);
    drawBanners(cam);
    drawParticles(cam);
    drawBike(cam);
    drawVignette();
    ctx.restore();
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

  function bindControl(button) {
    const control = button.dataset.control;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      setControl(control, true);
      if (button.setPointerCapture) {
        button.setPointerCapture(event.pointerId);
      }
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => {
      button.addEventListener(name, () => setControl(control, false));
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        setControl(control, true);
        window.setTimeout(() => setControl(control, false), 170);
      }
    });
  }

  controlButtons.forEach(bindControl);
  newButton.addEventListener('click', newRace);
  overlayNext.addEventListener('click', overlayAction);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'arrowup' || key === 'w') {
      event.preventDefault();
      setControl('throttle', true);
      return;
    }
    if (key === 'arrowdown' || key === 's') {
      event.preventDefault();
      setControl('brake', true);
      return;
    }
    if (key === 'arrowleft' || key === 'a') {
      event.preventDefault();
      setControl('leanLeft', true);
      return;
    }
    if (key === 'arrowright' || key === 'd') {
      event.preventDefault();
      setControl('leanRight', true);
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      newRace();
    }
  });

  document.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'arrowup' || key === 'w') {
      setControl('throttle', false);
    } else if (key === 'arrowdown' || key === 's') {
      setControl('brake', false);
    } else if (key === 'arrowleft' || key === 'a') {
      setControl('leanLeft', false);
    } else if (key === 'arrowright' || key === 'd') {
      setControl('leanRight', false);
    }
  });

  window.addEventListener('blur', clearInput);

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderOverlay();
    draw();
  });

  window.addEventListener('resize', setupCanvas);

  let lastTime = performance.now();
  let accumulator = 0;
  const FIXED_STEP = 1 / 120;

  function frame(now) {
    const delta = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    state.clock = now / 1000;
    accumulator = Math.min(accumulator + delta, 0.2);
    let steps = 0;
    while (accumulator >= FIXED_STEP && steps < 20) {
      const result = Core.update(state.core, FIXED_STEP, state.input);
      if (result.events.length > 0) {
        handleEvents(result.events);
      }
      accumulator -= FIXED_STEP;
      steps += 1;
    }

    if (state.core.phase === 'racing' && state.core.grounded && state.core.speed > 110) {
      state.dustTimer -= delta;
      if (state.dustTimer <= 0) {
        state.dustTimer = 0.055;
        spawnParticles(1, {
          vx: -state.core.speed * 0.12,
          vxSpread: 35,
          vy: -28,
          vySpread: 34,
          life: 0.5,
          size: 2.4,
          color: 'rgba(196, 154, 105, 0.55)'
        });
      }
    }
    updateParticles(delta);

    if (state.notice && performance.now() >= state.noticeUntil) {
      state.notice = null;
    }

    if (state.core.phase !== state.lastPhase || now - state.lastHud > 80) {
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
