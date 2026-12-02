(function () {
  const Core = window.JoustCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('joust-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('joust-overlay');
  const overlayTitle = document.getElementById('joust-overlay-title');
  const overlayText = document.getElementById('joust-overlay-text');
  const overlayNext = document.getElementById('joust-overlay-next');
  const statusDot = document.getElementById('joust-status-dot');
  const statusText = document.getElementById('joust-status-text');
  const bestEl = document.getElementById('joust-best');
  const scoreEl = document.getElementById('joust-score');
  const livesEl = document.getElementById('joust-lives');
  const waveEl = document.getElementById('joust-wave');
  const controlButtons = Array.from(document.querySelectorAll('.joust-control'));
  const newButton = document.getElementById('joust-new');

  const STORAGE_KEY = 'wlmg-joust-best';
  const W = Core.W;
  const H = Core.H;
  const GROUND = Core.GROUND;
  const RADIUS = Core.RADIUS;
  const STARS = [];
  let starSeed = 5521;
  for (let index = 0; index < 64; index += 1) {
    starSeed = (starSeed * 16807) % 2147483647;
    const x = (starSeed / 2147483647) * W;
    starSeed = (starSeed * 16807) % 2147483647;
    const y = (starSeed / 2147483647) * (GROUND - 40);
    starSeed = (starSeed * 16807) % 2147483647;
    STARS.push({
      x,
      y,
      r: 0.5 + (starSeed / 2147483647) * 1.5,
      phase: (starSeed / 2147483647) * Math.PI * 2
    });
  }
  const ENEMY_COLORS = [
    { body: '#f6d365', light: '#fff0a8', dark: '#9a6a14' },
    { body: '#ff8a6e', light: '#ffc0aa', dark: '#9f3a2b' },
    { body: '#c9a7ff', light: '#eadbff', dark: '#64419a' },
    { body: '#9ff0b1', light: '#d8ffe0', dark: '#3a8350' }
  ];

  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    input: { left: false, right: false, flap: false },
    notice: null,
    noticeUntil: 0,
    hitUntil: 0,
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

  function syncBest() {
    if (state.core.score > (state.best === null ? 0 : state.best)) {
      state.best = state.core.score;
      saveBest();
    }
  }

  function noticeMessage() {
    return state.notice ? format(t(state.notice.key), state.notice.values || {}) : '';
  }

  function statusMessage() {
    const counts = Core.counts(state.core);
    if (state.core.phase === 'won') {
      return t('joust.wonStatus');
    }
    if (state.core.phase === 'over') {
      return t('joust.overStatus');
    }
    if (state.core.phase === 'waveclear') {
      return t('joust.waveClearStatus');
    }
    if (state.notice && performance.now() < state.noticeUntil) {
      return noticeMessage();
    }
    return format(t('joust.runningStatus'), {
      wave: counts.wave,
      total: counts.totalWaves,
      enemies: counts.enemies
    });
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    scoreEl.textContent = String(state.core.score);
    livesEl.textContent = String(counts.lives);
    waveEl.textContent = `${counts.wave} / ${counts.totalWaves}`;
    bestEl.textContent = format(t('joust.bestLine'), {
      best: state.best === null ? '—' : state.best
    });
    statusText.textContent = statusMessage();
    statusDot.className = `joust-status-dot ${state.core.phase}`;
    canvas.setAttribute('aria-busy', state.core.phase === 'won' || state.core.phase === 'over' ? 'true' : 'false');
  }

  function renderOverlay() {
    const phase = state.core.phase;
    if (phase !== 'waveclear' && phase !== 'won' && phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    if (phase === 'waveclear') {
      overlayTitle.textContent = t('joust.waveClearTitle');
      overlayText.textContent = format(t('joust.waveClearText'), { score: state.core.score });
      overlayNext.textContent = t('joust.nextWave');
    } else if (phase === 'won') {
      overlayTitle.textContent = t('joust.wonTitle');
      overlayText.textContent = format(t('joust.wonText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('joust.playAgain');
    } else {
      overlayTitle.textContent = t('joust.overTitle');
      overlayText.textContent = format(t('joust.overText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('joust.playAgain');
    }
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function handleEvents(events) {
    events.forEach((event) => {
      if (event.type === 'death') {
        state.hitUntil = performance.now() + 320;
        state.notice = {
          key: 'joust.deathNotice',
          values: { lives: event.lives }
        };
        state.noticeUntil = performance.now() + 1500;
      }
    });
    if (events.length > 0) {
      syncBest();
      updateHUD();
      renderOverlay();
    }
  }

  function newGame() {
    state.core = Core.create();
    state.overlayShown = false;
    state.notice = null;
    state.noticeUntil = 0;
    state.hitUntil = 0;
    state.lastPhase = '';
    clearInput();
    updateHUD();
    renderOverlay();
    draw();
  }

  function nextWave() {
    if (!Core.nextWave(state.core)) {
      return;
    }
    state.overlayShown = false;
    state.notice = null;
    state.noticeUntil = 0;
    state.lastPhase = '';
    clearInput();
    updateHUD();
    renderOverlay();
    draw();
  }

  function overlayAction() {
    if (state.core.phase === 'waveclear') {
      nextWave();
    } else {
      newGame();
    }
  }

  function clearInput() {
    state.input.left = false;
    state.input.right = false;
    state.input.flap = false;
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#081a2b');
    sky.addColorStop(0.5, '#0a1624');
    sky.addColorStop(1, '#040a10');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const moonGlow = ctx.createRadialGradient(680, 92, 8, 680, 92, 100);
    moonGlow.addColorStop(0, 'rgba(226, 240, 255, 0.26)');
    moonGlow.addColorStop(1, 'rgba(226, 240, 255, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(680, 92, 100, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e4f1f7';
    ctx.beginPath();
    ctx.arc(680, 92, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120, 145, 160, 0.2)';
    ctx.beginPath();
    ctx.arc(670, 84, 9, 0, Math.PI * 2);
    ctx.arc(690, 104, 6, 0, Math.PI * 2);
    ctx.fill();

    STARS.forEach((star) => {
      const alpha = 0.18 + 0.24 * (0.5 + 0.5 * Math.sin(state.clock * 1.2 + star.phase));
      ctx.fillStyle = `rgba(220, 240, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    });

    const cloudAlpha = 0.045;
    [[110, 150, 90, 24], [430, 110, 120, 28], [640, 250, 100, 22]].forEach(([x, y, rx, ry]) => {
      ctx.fillStyle = `rgba(190, 220, 235, ${cloudAlpha})`;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    const hills = ctx.createLinearGradient(0, GROUND - 40, 0, H);
    hills.addColorStop(0, '#152d25');
    hills.addColorStop(1, '#07110c');
    ctx.fillStyle = hills;
    ctx.beginPath();
    ctx.moveTo(0, GROUND);
    ctx.quadraticCurveTo(120, GROUND - 46, 260, GROUND);
    ctx.quadraticCurveTo(420, GROUND - 30, 560, GROUND);
    ctx.quadraticCurveTo(690, GROUND - 48, W, GROUND);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(199, 243, 107, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND);
    ctx.lineTo(W, GROUND);
    ctx.stroke();
  }

  function drawPlatforms() {
    Core.PLATFORMS.forEach((platform) => {
      ctx.fillStyle = '#1b3a2d';
      ctx.beginPath();
      ctx.moveTo(platform.x, platform.y);
      ctx.lineTo(platform.x + platform.w, platform.y);
      ctx.lineTo(platform.x + platform.w - 12, platform.y + 16);
      ctx.lineTo(platform.x + 12, platform.y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(199, 243, 107, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(platform.x, platform.y);
      ctx.lineTo(platform.x + platform.w, platform.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(101, 229, 239, 0.12)';
      ctx.lineWidth = 1;
      for (let x = platform.x + 18; x < platform.x + platform.w; x += 26) {
        ctx.beginPath();
        ctx.moveTo(x, platform.y + 16);
        ctx.lineTo(x - 10, platform.y + 48);
        ctx.stroke();
      }
    });
  }

  function drawRider(x, y, palette, options) {
    const facing = options.facing || 1;
    const wing = Math.sin(state.clock * 10 + (options.phase || 0)) * 0.55;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    ctx.globalAlpha = options.alpha === undefined ? 1 : options.alpha;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.ellipse(-3, 15, 26, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.dark;
    ctx.beginPath();
    ctx.moveTo(-8, 2);
    ctx.lineTo(-30, -14 + wing * 18);
    ctx.lineTo(-16, 10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, 2);
    ctx.lineTo(-10, -18 - wing * 18);
    ctx.lineTo(-2, 9);
    ctx.closePath();
    ctx.fill();

    const body = ctx.createLinearGradient(0, -10, 0, 14);
    body.addColorStop(0, palette.light);
    body.addColorStop(1, palette.body);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 2, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.dark;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = palette.body;
    ctx.beginPath();
    ctx.ellipse(17, -5, 8, 7, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e7b45a';
    ctx.beginPath();
    ctx.moveTo(24, -5);
    ctx.lineTo(33, -1);
    ctx.lineTo(24, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#17232a';
    ctx.beginPath();
    ctx.arc(19, -7, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#cbd8d6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(20, -4);
    ctx.lineTo(46, -10);
    ctx.stroke();
    ctx.fillStyle = '#e9f4f1';
    ctx.beginPath();
    ctx.moveTo(46, -10);
    ctx.lineTo(55, -13);
    ctx.lineTo(47, -6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = palette.dark;
    ctx.beginPath();
    ctx.arc(-2, -17, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7d7b8';
    ctx.beginPath();
    ctx.arc(-2, -17, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.body;
    ctx.beginPath();
    ctx.arc(-2, -20, 8, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#17232a';
    ctx.beginPath();
    ctx.arc(0, -17, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer() {
    const player = state.core.player;
    if (!player) {
      return;
    }
    let alpha = 1;
    if (player.invuln > 0) {
      alpha = 0.45 + 0.35 * (0.5 + 0.5 * Math.sin(state.clock * 18));
    }
    drawRider(player.x, player.y, {
      body: '#65e5ef',
      light: '#d6fbff',
      dark: '#1b7182'
    }, {
      alpha,
      facing: player.vx < -10 ? -1 : 1,
      phase: 0
    });
    if (player.invuln > 0) {
      ctx.strokeStyle = `rgba(199, 243, 107, ${0.25 + 0.25 * Math.sin(state.clock * 10)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.x, player.y, RADIUS + 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawEnemies() {
    state.core.enemies.forEach((enemy, index) => {
      drawRider(enemy.x, enemy.y, ENEMY_COLORS[index % ENEMY_COLORS.length], {
        facing: enemy.vx < 0 ? -1 : 1,
        phase: enemy.phase
      });
    });
  }

  function drawHitFlash() {
    if (performance.now() >= state.hitUntil) {
      return;
    }
    const alpha = Math.max(0, (state.hitUntil - performance.now()) / 320);
    const flash = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 480);
    flash.addColorStop(0, 'rgba(255, 90, 70, 0)');
    flash.addColorStop(1, `rgba(255, 90, 70, ${alpha * 0.36})`);
    ctx.fillStyle = flash;
    ctx.fillRect(0, 0, W, H);
  }

  function drawVignette() {
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 240, W / 2, H / 2, 520);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    drawPlatforms();
    drawEnemies();
    drawPlayer();
    drawHitFlash();
    drawVignette();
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

  function setControl(control, active) {
    state.input[control] = active;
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
  newButton.addEventListener('click', newGame);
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
    if (key === 'arrowleft' || key === 'a') {
      event.preventDefault();
      setControl('left', true);
      return;
    }
    if (key === 'arrowright' || key === 'd') {
      event.preventDefault();
      setControl('right', true);
      return;
    }
    if (key === 'arrowup' || key === 'w' || event.code === 'Space') {
      event.preventDefault();
      setControl('flap', true);
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      newGame();
    }
  });

  document.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'a') {
      setControl('left', false);
    } else if (key === 'arrowright' || key === 'd') {
      setControl('right', false);
    } else if (key === 'arrowup' || key === 'w' || event.code === 'Space') {
      setControl('flap', false);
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

    if (state.notice && performance.now() >= state.noticeUntil) {
      state.notice = null;
      updateHUD();
    }

    if (state.core.phase !== state.lastPhase || now - state.lastHud > 220) {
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
