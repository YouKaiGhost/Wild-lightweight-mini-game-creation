(function () {
  const Core = window.CentipedeCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('centipede-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('centipede-overlay');
  const overlayTitle = document.getElementById('centipede-overlay-title');
  const overlayText = document.getElementById('centipede-overlay-text');
  const overlayNext = document.getElementById('centipede-overlay-next');
  const statusDot = document.getElementById('centipede-status-dot');
  const statusText = document.getElementById('centipede-status-text');
  const bestEl = document.getElementById('centipede-best');
  const scoreEl = document.getElementById('centipede-score');
  const livesEl = document.getElementById('centipede-lives');
  const waveEl = document.getElementById('centipede-wave');
  const controlButtons = Array.from(document.querySelectorAll('.centipede-control'));
  const newButton = document.getElementById('centipede-new');

  const STORAGE_KEY = 'wlmg-centipede-best';
  const W = Core.W;
  const H = Core.H;
  const CELL = Core.CELL;
  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    input: { left: false, right: false, fire: false },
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
    return state.notice ? format(t(state.notice.key), state.notice.values) : '';
  }

  function statusMessage() {
    const counts = Core.counts(state.core);
    if (state.core.phase === 'won') {
      return t('centipede.wonStatus');
    }
    if (state.core.phase === 'over') {
      return t('centipede.overStatus');
    }
    if (state.core.phase === 'waveclear') {
      return t('centipede.waveClearStatus');
    }
    if (state.notice && performance.now() < state.noticeUntil) {
      return noticeMessage();
    }
    return format(t('centipede.runningStatus'), {
      wave: counts.wave,
      total: counts.totalWaves,
      segments: counts.segments
    });
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    scoreEl.textContent = String(state.core.score);
    livesEl.textContent = String(counts.lives);
    waveEl.textContent = `${counts.wave} / ${counts.totalWaves}`;
    bestEl.textContent = format(t('centipede.bestLine'), {
      best: state.best === null ? '—' : state.best
    });
    statusText.textContent = statusMessage();
    statusDot.className = `centipede-status-dot ${state.core.phase}`;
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
      overlayTitle.textContent = t('centipede.waveClearTitle');
      overlayText.textContent = format(t('centipede.waveClearText'), { score: state.core.score });
      overlayNext.textContent = t('centipede.nextWave');
    } else if (phase === 'won') {
      overlayTitle.textContent = t('centipede.wonTitle');
      overlayText.textContent = format(t('centipede.wonText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('centipede.playAgain');
    } else {
      overlayTitle.textContent = t('centipede.overTitle');
      overlayText.textContent = format(t('centipede.overText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('centipede.playAgain');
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
        state.hitUntil = performance.now() + 340;
        state.notice = {
          key: event.cause === 'bottom' ? 'centipede.bottomDeathNotice' : 'centipede.biteDeathNotice',
          values: { lives: event.lives }
        };
        state.noticeUntil = performance.now() + 1500;
        syncBest();
      } else if (event.type === 'gameOver' || event.type === 'win' || event.type === 'waveClear') {
        syncBest();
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
    state.input.fire = false;
  }

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#081a12');
    bg.addColorStop(0.6, '#05120c');
    bg.addColorStop(1, '#020806');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, H * 0.35, 60, W / 2, H * 0.35, 380);
    glow.addColorStop(0, 'rgba(159, 240, 177, 0.07)');
    glow.addColorStop(1, 'rgba(159, 240, 177, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(15, 48, 30, 0.26)';
    for (let row = 0; row < Core.ROWS; row += 1) {
      if (row % 3 === 0) {
        ctx.fillRect(0, row * CELL, W, 1);
      }
    }
    ctx.fillStyle = 'rgba(6, 15, 10, 0.55)';
    ctx.fillRect(0, Core.PLAYER_ROW * CELL, W, CELL);
    ctx.strokeStyle = 'rgba(159, 240, 177, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, Core.PLAYER_ROW * CELL);
    ctx.lineTo(W, Core.PLAYER_ROW * CELL);
    ctx.stroke();
  }

  function drawMushroom(row, col, hp) {
    const x = col * CELL + CELL / 2;
    const y = row * CELL + CELL / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x + 1, y + 10, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hp > 1 ? '#d9c9a3' : '#8f8266';
    ctx.fillRect(x - 4, y + 1, 8, 10);
    const gradient = ctx.createLinearGradient(x, y - 12, x, y + 5);
    gradient.addColorStop(0, hp > 1 ? '#ffb3a7' : '#9f6f62');
    gradient.addColorStop(1, hp > 1 ? '#c74b5a' : '#74323a');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y - 1, 12, Math.PI, 0);
    ctx.quadraticCurveTo(x + 10, y + 4, x, y + 5);
    ctx.quadraticCurveTo(x - 10, y + 4, x - 12, y - 1);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 245, 221, 0.75)';
    ctx.beginPath();
    ctx.arc(x - 4, y - 5, 2, 0, Math.PI * 2);
    ctx.arc(x + 4, y - 3, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMushrooms() {
    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let col = 0; col < Core.COLS; col += 1) {
        if (state.core.mushrooms[row][col] > 0) {
          drawMushroom(row, col, state.core.mushrooms[row][col]);
        }
      }
    }
  }

  function drawSegment(segment, index, head) {
    const x = segment.col * CELL + CELL / 2;
    const y = segment.row * CELL + CELL / 2;
    const radius = head ? 14 : 12;
    const gradient = ctx.createRadialGradient(x - 4, y - 5, 2, x, y, radius + 4);
    gradient.addColorStop(0, '#d8ffe0');
    gradient.addColorStop(0.5, head ? '#9ff0b1' : '#6ed888');
    gradient.addColorStop(1, '#2f7a45');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#245f36';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(36, 95, 54, 0.8)';
    ctx.lineWidth = 2;
    for (let leg = -1; leg <= 1; leg += 2) {
      ctx.beginPath();
      ctx.moveTo(x + leg * 7, y + 6);
      ctx.lineTo(x + leg * 13, y + 13);
      ctx.moveTo(x + leg * 7, y - 2);
      ctx.lineTo(x + leg * 13, y - 7);
      ctx.stroke();
    }

    if (head) {
      ctx.fillStyle = '#f7f1e3';
      ctx.beginPath();
      ctx.arc(x - 4, y - 3, 4, 0, Math.PI * 2);
      ctx.arc(x + 4, y - 3, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#17231c';
      ctx.beginPath();
      ctx.arc(x - 4, y - 3, 1.8, 0, Math.PI * 2);
      ctx.arc(x + 4, y - 3, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9ff0b1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 12);
      ctx.lineTo(x - 11, y - 20);
      ctx.moveTo(x + 6, y - 12);
      ctx.lineTo(x + 11, y - 20);
      ctx.stroke();
    }
  }

  function drawCentipede() {
    const segments = state.core.segments;
    segments.forEach((segment, index) => {
      drawSegment(segment, index, index === segments.length - 1);
    });
  }

  function drawPlayer() {
    const col = state.core.player.col;
    const x = col * CELL + CELL / 2;
    const y = Core.PLAYER_ROW * CELL + CELL / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(x + 1, y + 12, 13, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    if (state.core.player.invuln > 0) {
      ctx.strokeStyle = `rgba(199, 243, 107, ${0.3 + 0.3 * Math.sin(state.clock * 10)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.stroke();
    }

    const body = ctx.createLinearGradient(x, y - 10, x, y + 12);
    body.addColorStop(0, '#d6fbff');
    body.addColorStop(1, '#247e92');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(x, y + 3, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#174b57';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#65e5ef';
    ctx.fillRect(x - 3, y - 16, 6, 15);
    ctx.strokeStyle = '#174b57';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 3, y - 16, 6, 15);
    ctx.fillStyle = '#d6fbff';
    ctx.beginPath();
    ctx.arc(x, y - 18, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#174b57';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 8);
    ctx.lineTo(x - 16, y + 14);
    ctx.moveTo(x + 10, y + 8);
    ctx.lineTo(x + 16, y + 14);
    ctx.stroke();
    ctx.restore();
  }

  function drawBullets() {
    state.core.bullets.forEach((bullet) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(246, 211, 101, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bullet.x, bullet.y + 8);
      ctx.lineTo(bullet.x, bullet.y);
      ctx.stroke();
      ctx.fillStyle = '#fff5c9';
      ctx.shadowColor = 'rgba(246, 211, 101, 0.8)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawHitFlash() {
    if (performance.now() >= state.hitUntil) {
      return;
    }
    const alpha = Math.max(0, (state.hitUntil - performance.now()) / 340);
    const flash = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 430);
    flash.addColorStop(0, 'rgba(255, 90, 70, 0)');
    flash.addColorStop(1, `rgba(255, 90, 70, ${alpha * 0.36})`);
    ctx.fillStyle = flash;
    ctx.fillRect(0, 0, W, H);
  }

  function drawVignette() {
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 230, W / 2, H / 2, 470);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    drawMushrooms();
    drawCentipede();
    drawPlayer();
    drawBullets();
    drawHitFlash();
    drawVignette();
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const pixels = Math.round(W * dpr);
    if (canvas.width !== pixels || canvas.height !== pixels) {
      canvas.width = pixels;
      canvas.height = pixels;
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
    if (event.code === 'Space') {
      event.preventDefault();
      setControl('fire', true);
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
    } else if (event.code === 'Space') {
      setControl('fire', false);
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
