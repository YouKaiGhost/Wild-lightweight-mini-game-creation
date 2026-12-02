(function () {
  const Core = window.BoulderCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('boulder-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('boulder-overlay');
  const overlayTitle = document.getElementById('boulder-overlay-title');
  const overlayText = document.getElementById('boulder-overlay-text');
  const overlayNext = document.getElementById('boulder-overlay-next');
  const statusDot = document.getElementById('boulder-status-dot');
  const statusText = document.getElementById('boulder-status-text');
  const bestEl = document.getElementById('boulder-best');
  const scoreEl = document.getElementById('boulder-score');
  const diamondsEl = document.getElementById('boulder-diamonds');
  const livesEl = document.getElementById('boulder-lives');
  const moveButtons = Array.from(document.querySelectorAll('.boulder-move'));
  const newButton = document.getElementById('boulder-new');

  const STORAGE_KEY = 'wlmg-boulder-best';
  const W = 720;
  const H = 468;
  const CELL = Core.CELL;
  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    keys: { up: false, down: false, left: false, right: false },
    direction: '',
    notice: null,
    noticeUntil: 0,
    hitUntil: 0,
    lastSecond: -1,
    lastPhase: '',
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

  function formatTime(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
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
    if (!state.notice) {
      return '';
    }
    return format(t(state.notice.key), state.notice.values);
  }

  function statusMessage() {
    if (state.core.phase === 'over') {
      return t('boulder.overStatus');
    }
    if (state.core.phase === 'won') {
      return t('boulder.wonStatus');
    }
    if (state.core.phase === 'levelclear') {
      return t('boulder.levelClearStatus');
    }
    if (state.notice && performance.now() < state.noticeUntil) {
      return noticeMessage();
    }
    if (state.core.phase === 'ready') {
      return t('boulder.readyStatus');
    }
    return format(t('boulder.runningStatus'), {
      level: state.core.levelIndex + 1,
      total: Core.LEVELS.length,
      time: formatTime(state.core.timeLeft)
    });
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    scoreEl.textContent = String(state.core.score);
    diamondsEl.textContent = `${counts.collected} / ${counts.total}`;
    livesEl.textContent = String(state.core.lives);
    bestEl.textContent = format(t('boulder.bestLine'), {
      best: state.best === null ? '—' : state.best
    });
    statusText.textContent = statusMessage();
    statusDot.className = `boulder-status-dot ${state.core.phase}`;
    canvas.setAttribute('aria-busy', state.core.phase === 'levelclear' || state.core.phase === 'won' || state.core.phase === 'over' ? 'true' : 'false');
  }

  function renderOverlay() {
    const phase = state.core.phase;
    if (phase !== 'levelclear' && phase !== 'won' && phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    if (phase === 'levelclear') {
      overlayTitle.textContent = t('boulder.levelClearTitle');
      overlayText.textContent = format(t('boulder.levelClearText'), {
        score: state.core.score,
        time: formatTime(state.core.timeLeft)
      });
      overlayNext.textContent = t('boulder.nextCave');
    } else if (phase === 'won') {
      overlayTitle.textContent = t('boulder.wonTitle');
      overlayText.textContent = format(t('boulder.wonText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('boulder.playAgain');
    } else {
      overlayTitle.textContent = t('boulder.overTitle');
      overlayText.textContent = format(t('boulder.overText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('boulder.newGame');
    }
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function setNotice(key, values, duration) {
    state.notice = { key, values };
    state.noticeUntil = performance.now() + (duration || 1400);
  }

  function handleEvents(events) {
    events.forEach((event) => {
      if (event.type === 'diamond') {
        syncBest();
      } else if (event.type === 'exitOpen') {
        setNotice('boulder.exitOpenNotice', {}, 1500);
      } else if (event.type === 'death') {
        state.hitUntil = performance.now() + 340;
        const key = event.cause === 'time' ? 'boulder.timeDeathNotice' : 'boulder.rockDeathNotice';
        setNotice(key, { lives: event.lives }, 1600);
        syncBest();
      } else if (event.type === 'levelClear' || event.type === 'win' || event.type === 'gameOver') {
        syncBest();
      }
    });
    if (events.length > 0) {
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
    state.lastSecond = -1;
    state.lastPhase = '';
    clearDirections();
    updateHUD();
    renderOverlay();
    draw();
  }

  function nextLevel() {
    if (!Core.nextLevel(state.core)) {
      return;
    }
    state.overlayShown = false;
    state.notice = null;
    state.noticeUntil = 0;
    clearDirections();
    updateHUD();
    renderOverlay();
    draw();
  }

  function overlayAction() {
    if (state.core.phase === 'levelclear') {
      nextLevel();
    } else {
      newGame();
    }
  }

  function roundedRect(context, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + width, y, x + width, y + height, r);
    context.arcTo(x + width, y + height, x, y + height, r);
    context.arcTo(x, y + height, x, y, r);
    context.arcTo(x, y, x + width, y, r);
    context.closePath();
  }

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b1713');
    bg.addColorStop(0.6, '#06100c');
    bg.addColorStop(1, '#020705');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, 470);
    glow.addColorStop(0, 'rgba(246, 211, 101, 0.06)');
    glow.addColorStop(1, 'rgba(246, 211, 101, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  function drawWall(row, col) {
    const x = col * CELL;
    const y = row * CELL;
    ctx.fillStyle = '#35454b';
    roundedRect(ctx, x + 1, y + 1, CELL - 2, CELL - 2, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 234, 240, 0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(203, 234, 240, 0.14)';
    ctx.fillRect(x + 5, y + 5, CELL - 10, 3);
    ctx.fillStyle = 'rgba(3, 9, 7, 0.4)';
    ctx.beginPath();
    ctx.arc(x + 8, y + CELL - 8, 1.5, 0, Math.PI * 2);
    ctx.arc(x + CELL - 8, y + CELL - 8, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawDirt(row, col) {
    const x = col * CELL;
    const y = row * CELL;
    const gradient = ctx.createLinearGradient(x, y, x, y + CELL);
    gradient.addColorStop(0, '#8a5828');
    gradient.addColorStop(1, '#4e3014');
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, CELL, CELL);
    ctx.fillStyle = 'rgba(255, 221, 160, 0.16)';
    const seed = (row * 73 + col * 131) % 23;
    for (let index = 0; index < 3; index += 1) {
      const dx = 6 + ((seed + index * 9) % (CELL - 12));
      const dy = 7 + ((seed * 3 + index * 13) % (CELL - 14));
      ctx.fillRect(x + dx, y + dy, 3, 2);
    }
    ctx.strokeStyle = 'rgba(35, 21, 9, 0.3)';
    ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
  }

  function drawRock(row, col) {
    const x = col * CELL + CELL / 2;
    const y = row * CELL + CELL / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 13, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const gradient = ctx.createRadialGradient(x - 6, y - 7, 2, x, y, 17);
    gradient.addColorStop(0, '#a8b4b4');
    gradient.addColorStop(0.45, '#707d7e');
    gradient.addColorStop(1, '#333f42');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#263033';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(231, 244, 241, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 7, y - 4);
    ctx.lineTo(x - 2, y - 8);
    ctx.lineTo(x + 4, y - 5);
    ctx.stroke();
    ctx.restore();
  }

  function drawDiamond(row, col) {
    const x = col * CELL + CELL / 2;
    const y = row * CELL + CELL / 2;
    const pulse = 1 + Math.sin(state.clock * 3 + col) * 0.06;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = 'rgba(101, 229, 239, 0.7)';
    ctx.shadowBlur = 13;
    const gradient = ctx.createLinearGradient(-8, -10, 8, 10);
    gradient.addColorStop(0, '#d8ffff');
    gradient.addColorStop(0.45, '#65e5ef');
    gradient.addColorStop(1, '#1b7ea6');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(11, -3);
    ctx.lineTo(0, 13);
    ctx.lineTo(-11, -3);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(7, 34, 42, 0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(6, -3);
    ctx.lineTo(0, 6);
    ctx.stroke();
    ctx.restore();
  }

  function drawExit(row, col) {
    const x = col * CELL;
    const y = row * CELL;
    const open = state.core.diamondsRemaining === 0;
    if (open) {
      const pulse = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(state.clock * 3.4));
      ctx.save();
      ctx.shadowColor = 'rgba(199, 243, 107, 0.75)';
      ctx.shadowBlur = 16;
      ctx.fillStyle = `rgba(101, 214, 113, ${0.32 * pulse + 0.12})`;
      roundedRect(ctx, x + 3, y + 3, CELL - 6, CELL - 6, 7);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#c7f36b';
      ctx.lineWidth = 2;
      roundedRect(ctx, x + 4, y + 4, CELL - 8, CELL - 8, 6);
      ctx.stroke();
      ctx.fillStyle = '#c7f36b';
      ctx.beginPath();
      ctx.moveTo(x + 13, y + 10);
      ctx.lineTo(x + 23, y + 18);
      ctx.lineTo(x + 13, y + 26);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }
    ctx.fillStyle = '#26373a';
    roundedRect(ctx, x + 3, y + 3, CELL - 6, CELL - 6, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(163, 189, 190, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#91a6a4';
    ctx.fillRect(x + CELL / 2 - 6, y + CELL / 2 - 2, 12, 10);
    ctx.strokeStyle = '#91a6a4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + CELL / 2, y + CELL / 2 - 2, 4, Math.PI, 0);
    ctx.stroke();
  }

  function drawPlayer() {
    const x = state.core.player.col * CELL + CELL / 2;
    const y = state.core.player.row * CELL + CELL / 2;
    const bob = Math.sin(state.clock * 6) * 1.2;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(1, 14, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const lamp = ctx.createRadialGradient(0, -13, 1, 0, -13, 26);
    lamp.addColorStop(0, 'rgba(246, 211, 101, 0.34)');
    lamp.addColorStop(1, 'rgba(246, 211, 101, 0)');
    ctx.fillStyle = lamp;
    ctx.beginPath();
    ctx.arc(0, -13, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e7a24a';
    roundedRect(ctx, -8, -7, 16, 18, 5);
    ctx.fill();
    ctx.strokeStyle = '#6d3f1b';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#f7d7b8';
    ctx.beginPath();
    ctx.arc(0, -10, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6d3f1b';
    ctx.stroke();
    ctx.fillStyle = '#f6d365';
    ctx.beginPath();
    ctx.arc(0, -13, 8.5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#1c2a27';
    ctx.beginPath();
    ctx.arc(-2.5, -10, 1.4, 0, Math.PI * 2);
    ctx.arc(2.5, -10, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3d2514';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9, 2);
    ctx.lineTo(-13, 8);
    ctx.moveTo(9, 2);
    ctx.lineTo(13, 8);
    ctx.stroke();
    ctx.restore();
  }

  function drawBoard() {
    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let col = 0; col < Core.COLS; col += 1) {
        const tile = state.core.board[row][col];
        if (tile === '#') {
          drawWall(row, col);
        } else if (tile === '=') {
          drawDirt(row, col);
        } else if (tile === 'O') {
          drawRock(row, col);
        } else if (tile === '$') {
          drawDiamond(row, col);
        } else if (tile === 'E') {
          drawExit(row, col);
        } else {
          ctx.fillStyle = '#08130f';
          ctx.fillRect(col * CELL, row * CELL, CELL, CELL);
        }
      }
    }
    drawPlayer();
  }

  function drawHitFlash() {
    if (performance.now() >= state.hitUntil) {
      return;
    }
    const alpha = Math.max(0, (state.hitUntil - performance.now()) / 340);
    const flash = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 460);
    flash.addColorStop(0, 'rgba(255, 90, 70, 0)');
    flash.addColorStop(1, `rgba(255, 90, 70, ${alpha * 0.42})`);
    ctx.fillStyle = flash;
    ctx.fillRect(0, 0, W, H);
  }

  function drawVignette() {
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 220, W / 2, H / 2, 500);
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
    drawBoard();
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

  function refreshDirection() {
    const order = ['up', 'down', 'left', 'right'];
    const active = order.find((key) => state.keys[key]);
    state.direction = active || '';
  }

  function nudge() {
    const result = Core.update(state.core, 0, { direction: state.direction });
    if (result.events.length > 0) {
      handleEvents(result.events);
    }
    updateHUD();
    renderOverlay();
    draw();
  }

  function setDirection(direction, active) {
    const wasActive = state.keys[direction];
    state.keys[direction] = active;
    if (active) {
      state.direction = direction;
      if (!wasActive) {
        nudge();
      }
    } else if (state.direction === direction) {
      refreshDirection();
    }
  }

  function clearDirections() {
    state.keys = { up: false, down: false, left: false, right: false };
    state.direction = '';
  }

  function bindMove(button) {
    const direction = button.dataset.dir;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      setDirection(direction, true);
      if (button.setPointerCapture) {
        button.setPointerCapture(event.pointerId);
      }
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => {
      button.addEventListener(name, () => setDirection(direction, false));
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        setDirection(direction, true);
        window.setTimeout(() => setDirection(direction, false), 160);
      }
    });
  }

  moveButtons.forEach(bindMove);
  newButton.addEventListener('click', newGame);
  overlayNext.addEventListener('click', overlayAction);

  const keyMap = {
    arrowup: 'up',
    w: 'up',
    arrowdown: 'down',
    s: 'down',
    arrowleft: 'left',
    a: 'left',
    arrowright: 'right',
    d: 'right'
  };

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    const key = event.key.toLowerCase();
    const direction = keyMap[key];
    if (direction) {
      event.preventDefault();
      setDirection(direction, true);
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      newGame();
    }
  });

  document.addEventListener('keyup', (event) => {
    const direction = keyMap[event.key.toLowerCase()];
    if (direction) {
      setDirection(direction, false);
    }
  });

  window.addEventListener('blur', clearDirections);

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderOverlay();
    draw();
  });

  window.addEventListener('resize', setupCanvas);

  let lastTime = performance.now();
  function frame(now) {
    const delta = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    state.clock = now / 1000;

    const result = Core.update(state.core, delta, { direction: state.direction });
    if (result.events.length > 0) {
      handleEvents(result.events);
    }

    if (state.notice && performance.now() >= state.noticeUntil) {
      state.notice = null;
      updateHUD();
    }

    const second = Math.ceil(state.core.timeLeft);
    if (second !== state.lastSecond || state.core.phase !== state.lastPhase) {
      state.lastSecond = second;
      state.lastPhase = state.core.phase;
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
