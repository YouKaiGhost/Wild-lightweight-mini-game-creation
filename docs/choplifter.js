(function () {
  const Core = window.ChoplifterCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('choplifter-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('choplifter-overlay');
  const overlayTitle = document.getElementById('choplifter-overlay-title');
  const overlayText = document.getElementById('choplifter-overlay-text');
  const overlayNext = document.getElementById('choplifter-overlay-next');
  const statusDot = document.getElementById('choplifter-status-dot');
  const statusText = document.getElementById('choplifter-status-text');
  const rescuedEl = document.getElementById('choplifter-rescued');
  const healthEl = document.getElementById('choplifter-health');
  const bestEl = document.getElementById('choplifter-best');
  const newButton = document.getElementById('choplifter-new');
  const controlButtons = Array.from(document.querySelectorAll('.choplifter-control'));

  const STORAGE_KEY = 'wlmg-choplifter-best';
  const W = Core.W;
  const H = Core.H;
  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    input: { up: false, down: false, left: false, right: false },
    particles: [],
    muzzleUntil: 0,
    flashUntil: 0,
    shakeUntil: 0,
    notice: null,
    noticeUntil: 0,
    dpr: 1,
    clock: 0,
    lastTime: 0,
    lastHud: 0,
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

  function formatTime(seconds) {
    const safe = Math.max(0, Math.floor(seconds || 0));
    const minutes = Math.floor(safe / 60);
    const rest = safe % 60;
    return `${minutes}:${String(rest).padStart(2, '0')}`;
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
      return t('choplifter.readyStatus');
    }
    if (core.phase === 'won') {
      return t('choplifter.wonStatus');
    }
    if (core.phase === 'lost') {
      return t('choplifter.lostStatus');
    }
    if (state.notice && performance.now() < state.noticeUntil) {
      return format(t(state.notice.key), state.notice.values);
    }
    if (counts.carrying > 0) {
      return format(t('choplifter.carryStatus'), {
        carrying: counts.carrying,
        capacity: counts.capacity,
        time: formatTime(counts.time)
      });
    }
    return format(t('choplifter.missionStatus'), {
      rescued: counts.rescued,
      total: counts.total,
      time: formatTime(counts.time)
    });
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    rescuedEl.textContent = `${counts.rescued}/${counts.total}`;
    healthEl.textContent = String(counts.health);
    bestEl.textContent = state.best === null ? '—' : formatTime(state.best);
    statusText.textContent = statusMessage();
    statusDot.className = `choplifter-status-dot ${state.core.phase}`;
    canvas.setAttribute('aria-busy', state.core.phase === 'won' || state.core.phase === 'lost' ? 'true' : 'false');
  }

  function renderOverlay() {
    const phase = state.core.phase;
    if (phase !== 'ready' && phase !== 'won' && phase !== 'lost') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    if (phase === 'ready') {
      overlayTitle.textContent = t('choplifter.readyTitle');
      overlayText.textContent = t('choplifter.readyText');
      overlayNext.textContent = t('choplifter.startMission');
    } else if (phase === 'won') {
      overlayTitle.textContent = t('choplifter.wonTitle');
      overlayText.textContent = format(t('choplifter.wonText'), {
        time: formatTime(state.core.finishTime),
        best: state.best === null ? '—' : formatTime(state.best)
      });
      overlayNext.textContent = t('choplifter.playAgain');
    } else {
      overlayTitle.textContent = t('choplifter.lostTitle');
      overlayText.textContent = format(t('choplifter.lostText'), {
        rescued: state.core.rescued,
        total: Core.TOTAL
      });
      overlayNext.textContent = t('choplifter.playAgain');
    }
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function clearInput() {
    state.input.up = false;
    state.input.down = false;
    state.input.left = false;
    state.input.right = false;
  }

  function setControl(control, active) {
    state.input[control] = active;
  }

  function startMission() {
    Core.start(state.core);
    state.overlayShown = false;
    state.particles = [];
    state.notice = null;
    state.noticeUntil = 0;
    state.muzzleUntil = 0;
    state.flashUntil = 0;
    state.shakeUntil = 0;
    state.lastPhase = '';
    clearInput();
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function spawnParticles(count, options) {
    for (let index = 0; index < count; index += 1) {
      state.particles.push({
        x: options.x + (Math.random() - 0.5) * (options.spread || 20),
        y: options.y + (Math.random() - 0.5) * (options.spread || 20),
        vx: (Math.random() - 0.5) * (options.vxSpread || 100),
        vy: (options.vy || -40) + (Math.random() - 0.5) * (options.vySpread || 60),
        life: (options.life || 0.6) * (0.6 + Math.random() * 0.5),
        maxLife: options.life || 0.6,
        size: (options.size || 2.5) * (0.6 + Math.random() * 0.8),
        color: options.color || 'rgba(196, 154, 105, 0.7)',
        gravity: options.gravity === undefined ? 120 : options.gravity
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
      if (event.type === 'pickup') {
        state.notice = {
          key: 'choplifter.pickupStatus',
          values: { count: event.count }
        };
        state.noticeUntil = performance.now() + 1200;
        spawnParticles(8, {
          x: event.x,
          y: Core.GROUND - 6,
          spread: 18,
          vy: -30,
          color: 'rgba(210, 170, 120, 0.6)'
        });
      } else if (event.type === 'drop') {
        state.notice = {
          key: 'choplifter.dropStatus',
          values: { count: event.count }
        };
        state.noticeUntil = performance.now() + 1200;
        spawnParticles(8, {
          x: Core.BASE_X,
          y: Core.GROUND - 6,
          spread: 24,
          vy: -30,
          color: 'rgba(199, 243, 107, 0.55)'
        });
      } else if (event.type === 'shot') {
        state.muzzleUntil = performance.now() + 130;
      } else if (event.type === 'hit') {
        state.notice = { key: 'choplifter.hitStatus', values: {} };
        state.noticeUntil = performance.now() + 900;
        state.flashUntil = performance.now() + 180;
        state.shakeUntil = performance.now() + 220;
        spawnParticles(10, {
          x: event.x,
          y: event.y,
          spread: 20,
          vxSpread: 160,
          vy: -50,
          color: 'rgba(255, 150, 80, 0.9)',
          gravity: 80
        });
      } else if (event.type === 'win') {
        syncBest();
      }
    });
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#a9def3');
    sky.addColorStop(0.55, '#dff1df');
    sky.addColorStop(1, '#b8d49d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(760, 74, 8, 760, 74, 90);
    glow.addColorStop(0, 'rgba(255, 250, 200, 0.95)');
    glow.addColorStop(0.5, 'rgba(255, 236, 150, 0.3)');
    glow.addColorStop(1, 'rgba(255, 236, 150, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(650, 0, 220, 180);
    ctx.fillStyle = '#fff2b0';
    ctx.beginPath();
    ctx.arc(760, 74, 27, 0, Math.PI * 2);
    ctx.fill();

    [[140, 62, 0.8], [390, 92, 1], [590, 48, 0.7]].forEach(([x, y, scale]) => {
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = '#fffdf2';
      ctx.beginPath();
      ctx.ellipse(x, y, 38 * scale, 13 * scale, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 24 * scale, y + 5 * scale, 22 * scale, 10 * scale, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 26 * scale, y + 4 * scale, 24 * scale, 11 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    const far = ctx.createLinearGradient(0, 260, 0, 430);
    far.addColorStop(0, '#86b58b');
    far.addColorStop(1, '#557f62');
    ctx.fillStyle = far;
    ctx.beginPath();
    ctx.moveTo(-40, 430);
    for (let x = -40; x <= W + 40; x += 30) {
      ctx.lineTo(x, 320 + Math.sin(x * 0.009) * 32 + Math.sin(x * 0.022 + 1.1) * 13);
    }
    ctx.lineTo(W + 40, 430);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#3f6f52';
    ctx.beginPath();
    ctx.moveTo(-40, 430);
    for (let x = -40; x <= W + 40; x += 30) {
      ctx.lineTo(x, 365 + Math.sin(x * 0.012 + 2.3) * 20 + Math.sin(x * 0.03) * 8);
    }
    ctx.lineTo(W + 40, 430);
    ctx.closePath();
    ctx.fill();

    const ground = ctx.createLinearGradient(0, Core.GROUND, 0, H);
    ground.addColorStop(0, '#6c9a55');
    ground.addColorStop(0.18, '#4f7c47');
    ground.addColorStop(1, '#2b4a31');
    ctx.fillStyle = ground;
    ctx.fillRect(0, Core.GROUND, W, H - Core.GROUND);
    ctx.strokeStyle = '#c7f36b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, Core.GROUND + 1);
    ctx.lineTo(W, Core.GROUND + 1);
    ctx.stroke();

    for (let x = 20; x < W; x += 52) {
      ctx.strokeStyle = 'rgba(35, 72, 45, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, Core.GROUND + 4);
      ctx.lineTo(x - 4, Core.GROUND - 11);
      ctx.moveTo(x + 2, Core.GROUND + 4);
      ctx.lineTo(x + 7, Core.GROUND - 8);
      ctx.stroke();
    }
  }

  function drawBase() {
    ctx.fillStyle = 'rgba(15, 35, 24, 0.35)';
    ctx.beginPath();
    ctx.ellipse(Core.BASE_X, Core.GROUND + 8, 70, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3d4b43';
    ctx.fillRect(Core.BASE_X - 48, Core.GROUND - 8, 96, 10);
    ctx.fillStyle = '#d7d2bf';
    ctx.font = '900 24px "DejaVu Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('H', Core.BASE_X, Core.GROUND + 1);

    ctx.fillStyle = '#294b38';
    ctx.fillRect(28, Core.GROUND - 64, 42, 64);
    ctx.fillStyle = '#c7f36b';
    ctx.fillRect(34, Core.GROUND - 54, 12, 12);
    ctx.fillRect(52, Core.GROUND - 54, 12, 12);
    ctx.fillStyle = '#1b3226';
    ctx.fillRect(34, Core.GROUND - 28, 30, 28);

    for (let index = 0; index < Math.min(state.core.rescued, Core.TOTAL); index += 1) {
      const x = 150 + index * 15;
      const y = Core.GROUND - 4;
      ctx.fillStyle = '#f0c08a';
      ctx.beginPath();
      ctx.arc(x, y - 14, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = index % 2 === 0 ? '#65e5ef' : '#f6d365';
      ctx.fillRect(x - 3, y - 10, 6, 10);
    }
  }

  function drawHostageCluster(cluster) {
    ctx.save();
    ctx.strokeStyle = 'rgba(247, 241, 227, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cluster.x + 30, Core.GROUND - 4);
    ctx.lineTo(cluster.x + 30, Core.GROUND - 40);
    ctx.stroke();
    ctx.fillStyle = cluster.count > 0 ? '#ff9e6d' : 'rgba(255, 158, 109, 0.35)';
    ctx.beginPath();
    ctx.moveTo(cluster.x + 31, Core.GROUND - 40);
    ctx.lineTo(cluster.x + 50, Core.GROUND - 34);
    ctx.lineTo(cluster.x + 31, Core.GROUND - 28);
    ctx.closePath();
    ctx.fill();

    if (cluster.count > 0) {
      ctx.fillStyle = 'rgba(10, 24, 16, 0.8)';
      ctx.beginPath();
      ctx.arc(cluster.x + 30, Core.GROUND - 56, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff9e6d';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#f7f1e3';
      ctx.font = '900 11px "DejaVu Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(cluster.count), cluster.x + 30, Core.GROUND - 55);
    }

    for (let index = 0; index < cluster.count; index += 1) {
      const x = cluster.x - 24 + index * 16;
      const y = Core.GROUND - 4;
      ctx.fillStyle = '#f0c08a';
      ctx.beginPath();
      ctx.arc(x, y - 14, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = index % 2 === 0 ? '#f6d365' : '#65e5ef';
      ctx.fillRect(x - 3.5, y - 10, 7, 11);
      ctx.strokeStyle = 'rgba(20, 35, 26, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - 3, y + 1);
      ctx.lineTo(x - 6, y + 5);
      ctx.moveTo(x + 3, y + 1);
      ctx.lineTo(x + 6, y + 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTank(tank) {
    const x = tank.x;
    const y = Core.GROUND - 2;
    const angle = Math.atan2((state.core.y) - (Core.GROUND - 30), state.core.x - x);
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 30, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#23362a';
    ctx.fillRect(x - 27, y - 16, 54, 16);
    ctx.fillStyle = '#34533e';
    ctx.beginPath();
    ctx.roundRect(x - 20, y - 27, 40, 15, 5);
    ctx.fill();
    ctx.strokeStyle = '#17251b';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#1b2b20';
    ctx.beginPath();
    ctx.arc(x, y - 25, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, y - 25);
    ctx.rotate(angle);
    ctx.fillStyle = '#4b6b50';
    ctx.fillRect(0, -3, 32, 6);
    ctx.strokeStyle = '#17251b';
    ctx.strokeRect(0, -3, 32, 6);
    ctx.restore();

    if (performance.now() < state.muzzleUntil) {
      ctx.fillStyle = '#fff2b0';
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * 36, y - 25 + Math.sin(angle) * 36, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHelicopter() {
    const core = state.core;
    const x = core.x;
    const y = core.y;
    const facing = core.vx < -8 ? -1 : 1;
    const rotorSpeed = core.landed ? 4 : 28;
    const rotor = state.clock * rotorSpeed;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.ellipse(x, Core.GROUND + 3, 32, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);

    ctx.fillStyle = '#3f6b4f';
    ctx.beginPath();
    ctx.roundRect(-30, -16, 60, 32, 15);
    ctx.fill();
    ctx.strokeStyle = '#1b3b2a';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#b9f3fa';
    ctx.beginPath();
    ctx.ellipse(14, -5, 14, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2f6b6b';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#34553f';
    ctx.beginPath();
    ctx.moveTo(-24, -2);
    ctx.lineTo(-58, -10);
    ctx.lineTo(-58, 3);
    ctx.lineTo(-24, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f6d365';
    ctx.beginPath();
    ctx.arc(-58, -4, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1b3b2a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-12, 16);
    ctx.lineTo(-18, 25);
    ctx.lineTo(-2, 25);
    ctx.moveTo(12, 16);
    ctx.lineTo(18, 25);
    ctx.lineTo(2, 25);
    ctx.stroke();

    ctx.strokeStyle = '#1b3b2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(0, -25);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(247, 241, 227, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(rotor) * 40, -27 + Math.sin(rotor) * 4);
    ctx.lineTo(-Math.cos(rotor) * 40, -27 - Math.sin(rotor) * 4);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(247, 241, 227, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-58, -4, 8, rotor * 2, rotor * 2 + Math.PI);
    ctx.stroke();

    if (core.carrying > 0) {
      ctx.fillStyle = 'rgba(10, 24, 16, 0.78)';
      ctx.beginPath();
      ctx.arc(26, -28, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c7f36b';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#c7f36b';
      ctx.font = '900 13px "DejaVu Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(core.carrying), 26, -27);
    }

    ctx.restore();
  }

  function drawBullets() {
    state.core.bullets.forEach((bullet) => {
      const speed = Math.hypot(bullet.vx, bullet.vy) || 1;
      ctx.strokeStyle = 'rgba(255, 158, 109, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bullet.x, bullet.y);
      ctx.lineTo(bullet.x - (bullet.vx / speed) * 18, bullet.y - (bullet.vy / speed) * 18);
      ctx.stroke();
      ctx.fillStyle = '#fff2b0';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });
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
    const shake = performance.now() < state.shakeUntil ? 4 : 0;
    ctx.save();
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawBackground();
    drawBase();
    state.core.clusters.forEach(drawHostageCluster);
    state.core.tanks.forEach(drawTank);
    drawHelicopter();
    drawBullets();
    drawParticles();
    ctx.restore();

    if (performance.now() < state.flashUntil) {
      ctx.fillStyle = 'rgba(255, 70, 55, 0.24)';
      ctx.fillRect(0, 0, W, H);
    }

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 560);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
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
        window.setTimeout(() => setControl(control, false), 150);
      }
    });
  }

  controlButtons.forEach(bindControl);
  newButton.addEventListener('click', startMission);
  overlayNext.addEventListener('click', startMission);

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
      setControl('up', true);
    } else if (key === 'arrowdown' || key === 's') {
      event.preventDefault();
      setControl('down', true);
    } else if (key === 'arrowleft' || key === 'a') {
      event.preventDefault();
      setControl('left', true);
    } else if (key === 'arrowright' || key === 'd') {
      event.preventDefault();
      setControl('right', true);
    } else if (key === 'r' && !event.repeat) {
      event.preventDefault();
      startMission();
    }
  });

  document.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'arrowup' || key === 'w') {
      setControl('up', false);
    } else if (key === 'arrowdown' || key === 's') {
      setControl('down', false);
    } else if (key === 'arrowleft' || key === 'a') {
      setControl('left', false);
    } else if (key === 'arrowright' || key === 'd') {
      setControl('right', false);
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
