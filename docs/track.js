(function () {
  const Core = window.TrackCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('track-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('track-overlay');
  const overlayTitle = document.getElementById('track-overlay-title');
  const overlayText = document.getElementById('track-overlay-text');
  const overlayNext = document.getElementById('track-overlay-next');
  const statusDot = document.getElementById('track-status-dot');
  const statusText = document.getElementById('track-status-text');
  const timeEl = document.getElementById('track-time');
  const bestEl = document.getElementById('track-best');
  const speedEl = document.getElementById('track-speed');
  const leftButton = document.getElementById('track-left');
  const rightButton = document.getElementById('track-right');
  const newButton = document.getElementById('track-new');

  const STORAGE_KEY = 'wlmg-track-best';
  const W = 900;
  const H = 500;
  const START_X = 80;
  const FINISH_X = 820;
  const RUNNER_Y = 408;
  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    dpr: 1,
    clock: 0,
    goUntil: 0,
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
    if (core.phase === 'ready') {
      return t('track.readyStatus');
    }
    if (core.phase === 'falseStart') {
      return t('track.falseStartStatus');
    }
    if (core.phase === 'countdown') {
      return t('track.countdownStatus');
    }
    if (core.phase === 'finished') {
      return format(t('track.finishedStatus'), { time: formatTime(core.finishTime) });
    }
    return format(t('track.raceStatus'), {
      distance: core.distance.toFixed(1),
      speed: core.speed.toFixed(1)
    });
  }

  function updateHUD() {
    const core = state.core;
    const time = core.phase === 'finished' ? core.finishTime : core.time;
    timeEl.textContent = formatTime(time);
    bestEl.textContent = state.best === null ? '—' : formatTime(state.best);
    speedEl.textContent = core.speed.toFixed(1);
    statusText.textContent = statusMessage();
    const dotClass = core.phase === 'racing' ? 'racing' : core.phase;
    statusDot.className = `track-status-dot ${dotClass}`;
    canvas.setAttribute('aria-busy', core.phase === 'finished' ? 'true' : 'false');
  }

  function renderOverlay() {
    const phase = state.core.phase;
    if (phase !== 'ready' && phase !== 'falseStart' && phase !== 'finished') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    if (phase === 'ready') {
      overlayTitle.textContent = t('track.readyTitle');
      overlayText.textContent = t('track.readyText');
      overlayNext.textContent = t('track.startRace');
    } else if (phase === 'falseStart') {
      overlayTitle.textContent = t('track.falseStartTitle');
      overlayText.textContent = t('track.falseStartText');
      overlayNext.textContent = t('track.tryAgain');
    } else {
      overlayTitle.textContent = t('track.finishTitle');
      overlayText.textContent = format(t('track.finishText'), {
        time: formatTime(state.core.finishTime),
        best: state.best === null ? '—' : formatTime(state.best)
      });
      overlayNext.textContent = t('track.playAgain');
    }
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function startRace() {
    Core.start(state.core);
    state.overlayShown = false;
    state.goUntil = 0;
    state.lastPhase = '';
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function step(side) {
    if (state.core.phase !== 'countdown' && state.core.phase !== 'racing') {
      return;
    }
    const result = Core.step(state.core, side);
    if (!result.ok) {
      if (result.error === 'falseStart') {
        updateHUD();
        renderOverlay();
        draw();
      }
      return;
    }
    updateHUD();
    draw();
  }

  function handleEvents(events) {
    events.forEach((event) => {
      if (event.type === 'go') {
        state.goUntil = performance.now() + 800;
      } else if (event.type === 'finish') {
        syncBest();
      }
    });
  }

  function drawSky() {
    const sky = ctx.createLinearGradient(0, 0, 0, 300);
    sky.addColorStop(0, '#9fd9f4');
    sky.addColorStop(1, '#eaf5dc');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, 300);

    const sunGlow = ctx.createRadialGradient(756, 64, 8, 756, 64, 80);
    sunGlow.addColorStop(0, 'rgba(255, 248, 196, 0.95)');
    sunGlow.addColorStop(0.45, 'rgba(255, 235, 150, 0.35)');
    sunGlow.addColorStop(1, 'rgba(255, 235, 150, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(660, 0, 200, 160);
    ctx.fillStyle = '#fff2b0';
    ctx.beginPath();
    ctx.arc(756, 64, 24, 0, Math.PI * 2);
    ctx.fill();

    [[150, 60, 0.9], [420, 92, 1.1], [630, 48, 0.7]].forEach(([x, y, scale]) => {
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = '#fffdf2';
      ctx.beginPath();
      ctx.ellipse(x, y, 38 * scale, 13 * scale, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 24 * scale, y + 5 * scale, 22 * scale, 10 * scale, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 26 * scale, y + 4 * scale, 24 * scale, 11 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    ctx.fillStyle = '#264c39';
    ctx.fillRect(0, 196, W, 104);
    ctx.fillStyle = '#1c3d2e';
    ctx.fillRect(0, 196, W, 10);

    const rows = 4;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < 36; col += 1) {
        const x = 8 + col * 25 + (row % 2) * 12;
        const y = 216 + row * 18;
        ctx.fillStyle = ['#c7f36b', '#f6d365', '#ff9e6d', '#65e5ef'][(row + col) % 4];
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(12, 35, 24, 0.7)';
    for (let col = 0; col < 10; col += 1) {
      ctx.fillRect(30 + col * 95, 196, 5, 104);
    }

    ctx.fillStyle = '#3f6f4e';
    ctx.fillRect(0, 300, W, 200);
  }

  function drawTrack() {
    const track = ctx.createLinearGradient(0, 300, 0, H);
    track.addColorStop(0, '#b8533b');
    track.addColorStop(0.5, '#a54531');
    track.addColorStop(1, '#7f3024');
    ctx.fillStyle = track;
    ctx.fillRect(0, 300, W, 200);

    ctx.strokeStyle = 'rgba(247, 241, 227, 0.55)';
    ctx.lineWidth = 2;
    [330, 370, 410, 450].forEach((y) => {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    });

    ctx.strokeStyle = 'rgba(247, 241, 227, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(START_X, 300);
    ctx.lineTo(START_X, 500);
    ctx.stroke();

    ctx.fillStyle = '#f7f1e3';
    for (let row = 0; row < 10; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        if ((row + col) % 2 === 0) {
          ctx.fillRect(FINISH_X - 8 + col * 8, 300 + row * 20, 8, 20);
        }
      }
    }

    for (let mark = 0; mark <= 100; mark += 20) {
      const x = START_X + (mark / 100) * (FINISH_X - START_X);
      ctx.fillStyle = 'rgba(247, 241, 227, 0.55)';
      ctx.fillRect(x - 1, 470, 2, 18);
      ctx.fillStyle = 'rgba(247, 241, 227, 0.75)';
      ctx.font = '700 11px "DejaVu Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${mark}m`, x, 492);
    }
  }

  function drawRunner() {
    const core = state.core;
    const x = START_X + (core.distance / Core.DISTANCE) * (FINISH_X - START_X);
    const speed = core.speed;
    const stride = state.clock * (5 + speed * 1.2);
    const lean = Math.min(0.25, speed * 0.018);
    const swing = speed > 0.4 ? Math.sin(stride) : 0;

    ctx.save();
    ctx.fillStyle = 'rgba(38, 15, 10, 0.3)';
    ctx.beginPath();
    ctx.ellipse(x + 2, RUNNER_Y + 28, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (speed > 5) {
      ctx.strokeStyle = 'rgba(255, 244, 205, 0.38)';
      ctx.lineWidth = 2;
      for (let line = 0; line < 3; line += 1) {
        const y = RUNNER_Y - 30 + line * 18;
        ctx.beginPath();
        ctx.moveTo(x - 36 - line * 8, y);
        ctx.lineTo(x - 16 - line * 4, y);
        ctx.stroke();
      }
    }

    ctx.translate(x, RUNNER_Y);
    ctx.rotate(-lean);
    ctx.strokeStyle = '#d9a06e';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(-2, 2);
    ctx.lineTo(-12 + swing * 12, 22);
    ctx.lineTo(-16 + swing * 20, 40);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, 2);
    ctx.lineTo(12 - swing * 12, 22);
    ctx.lineTo(16 - swing * 20, 40);
    ctx.stroke();

    ctx.strokeStyle = '#c7f36b';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(0, 4);
    ctx.stroke();

    ctx.strokeStyle = '#d9a06e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-4, -20);
    ctx.lineTo(-14 - swing * 10, -4);
    ctx.moveTo(4, -20);
    ctx.lineTo(14 + swing * 10, -4);
    ctx.stroke();

    ctx.fillStyle = '#f0c08a';
    ctx.beginPath();
    ctx.arc(0, -36, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#17231c';
    ctx.beginPath();
    ctx.arc(0, -39, 10, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#17231c';
    ctx.fillRect(-8, 0, 16, 8);

    ctx.restore();
  }

  function drawCountdown() {
    const core = state.core;
    if (core.phase === 'countdown') {
      const value = Math.ceil(core.countdown - 0.2);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 96px "DejaVu Sans", sans-serif';
      ctx.fillStyle = 'rgba(8, 22, 14, 0.35)';
      ctx.fillText(value > 0 ? String(value) : 'GO!', W / 2 + 4, 156 + 4);
      ctx.fillStyle = value > 0 ? '#f7f1e3' : '#c7f36b';
      ctx.fillText(value > 0 ? String(value) : 'GO!', W / 2, 156);
      ctx.restore();
    } else if (core.phase === 'racing' && performance.now() < state.goUntil) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 72px "DejaVu Sans", sans-serif';
      ctx.fillStyle = 'rgba(199, 243, 107, 0.9)';
      ctx.fillText('GO!', W / 2, 150);
      ctx.restore();
    }
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawSky();
    drawTrack();
    drawRunner();
    drawCountdown();
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 560);
    vignette.addColorStop(0, 'rgba(20, 12, 8, 0)');
    vignette.addColorStop(1, 'rgba(20, 12, 8, 0.22)');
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

  function bindStep(button, side) {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      step(side);
      if (button.setPointerCapture) {
        button.setPointerCapture(event.pointerId);
      }
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        step(side);
      }
    });
  }

  bindStep(leftButton, 'left');
  bindStep(rightButton, 'right');
  newButton.addEventListener('click', startRace);
  overlayNext.addEventListener('click', startRace);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    if (event.repeat) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'a') {
      event.preventDefault();
      step('left');
    } else if (key === 'arrowright' || key === 'd') {
      event.preventDefault();
      step('right');
    } else if (key === 'r') {
      event.preventDefault();
      startRace();
    }
  });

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
      const result = Core.update(state.core, FIXED_STEP);
      if (result.events.length > 0) {
        handleEvents(result.events);
      }
      accumulator -= FIXED_STEP;
      steps += 1;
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
