(function () {
  const Core = window.ChipsCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('chips-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('chips-overlay');
  const overlayTitle = document.getElementById('chips-overlay-title');
  const overlayText = document.getElementById('chips-overlay-text');
  const overlayNext = document.getElementById('chips-overlay-next');
  const statusDot = document.getElementById('chips-status-dot');
  const statusText = document.getElementById('chips-status-text');
  const bestEl = document.getElementById('chips-best');
  const scoreEl = document.getElementById('chips-score');
  const chipsEl = document.getElementById('chips-chips');
  const livesEl = document.getElementById('chips-lives');
  const keyREl = document.getElementById('chips-key-r');
  const keyBEl = document.getElementById('chips-key-b');
  const keyYEl = document.getElementById('chips-key-y');
  const moveButtons = Array.from(document.querySelectorAll('.chips-move'));
  const newButton = document.getElementById('chips-new');

  const STORAGE_KEY = 'wlmg-chips-best';
  const W = Core.COLS * Core.CELL;
  const H = Core.ROWS * Core.CELL;
  const CELL = Core.CELL;
  const KEY_COLORS = {
    r: { body: '#ff6b6b', light: '#ffd2c8', dark: '#9f2f42' },
    b: { body: '#65b8ef', light: '#c9eaff', dark: '#28638f' },
    y: { body: '#f6d365', light: '#fff5c9', dark: '#9a6a14' }
  };

  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    notice: null,
    noticeUntil: 0,
    hitUntil: 0,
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
    if (state.core.phase === 'won') {
      return t('chips.wonStatus');
    }
    if (state.core.phase === 'over') {
      return t('chips.overStatus');
    }
    if (state.core.phase === 'levelclear') {
      return t('chips.levelClearStatus');
    }
    if (state.notice && performance.now() < state.noticeUntil) {
      return noticeMessage();
    }
    if (state.core.phase === 'ready') {
      return t('chips.readyStatus');
    }
    const counts = Core.counts(state.core);
    return format(t('chips.runningStatus'), {
      level: state.core.levelIndex + 1,
      total: Core.LEVELS.length,
      chips: counts.chipsLeft
    });
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    scoreEl.textContent = String(state.core.score);
    chipsEl.textContent = `${counts.chips} / ${counts.total}`;
    livesEl.textContent = String(state.core.lives);
    bestEl.textContent = format(t('chips.bestLine'), {
      best: state.best === null ? '—' : state.best
    });
    keyREl.textContent = String(counts.keys.r);
    keyBEl.textContent = String(counts.keys.b);
    keyYEl.textContent = String(counts.keys.y);
    statusText.textContent = statusMessage();
    statusDot.className = `chips-status-dot ${state.core.phase}`;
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
      overlayTitle.textContent = t('chips.levelClearTitle');
      overlayText.textContent = format(t('chips.levelClearText'), { score: state.core.score });
      overlayNext.textContent = t('chips.nextLevel');
    } else if (phase === 'won') {
      overlayTitle.textContent = t('chips.wonTitle');
      overlayText.textContent = format(t('chips.wonText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('chips.playAgain');
    } else {
      overlayTitle.textContent = t('chips.overTitle');
      overlayText.textContent = format(t('chips.overText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('chips.playAgain');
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
    state.noticeUntil = performance.now() + (duration || 1200);
  }

  function handleEvents(events) {
    events.forEach((event) => {
      if (event.type === 'chip' || event.type === 'key') {
        syncBest();
      } else if (event.type === 'exitOpen') {
        setNotice('chips.exitOpenNotice', {}, 1400);
      } else if (event.type === 'death') {
        state.hitUntil = performance.now() + 320;
        setNotice(
          event.cause === 'water' ? 'chips.waterDeathNotice' : 'chips.fireDeathNotice',
          { lives: event.lives },
          1500
        );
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

  function move(direction) {
    const result = Core.move(state.core, direction);
    if (!result.ok) {
      if (result.error === 'locked') {
        setNotice('chips.lockedNotice', {}, 900);
        updateHUD();
      } else if (result.error === 'chips') {
        setNotice('chips.needChipsNotice', {}, 900);
        updateHUD();
      }
      return;
    }
    handleEvents(result.events);
    updateHUD();
    renderOverlay();
  }

  function newGame() {
    state.core = Core.create();
    state.overlayShown = false;
    state.notice = null;
    state.noticeUntil = 0;
    state.hitUntil = 0;
    state.lastPhase = '';
    updateHUD();
    renderOverlay();
  }

  function nextLevel() {
    if (!Core.nextLevel(state.core)) {
      return;
    }
    state.overlayShown = false;
    state.notice = null;
    state.noticeUntil = 0;
    updateHUD();
    renderOverlay();
  }

  function overlayAction() {
    if (state.core.phase === 'levelclear') {
      nextLevel();
    } else {
      newGame();
    }
  }

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b1f18');
    bg.addColorStop(0.6, '#06140f');
    bg.addColorStop(1, '#020806');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
  }

  function drawFloor(row, col) {
    const x = col * CELL;
    const y = row * CELL;
    ctx.fillStyle = (row + col) % 2 === 0 ? '#0f2b21' : '#0c241b';
    ctx.fillRect(x, y, CELL, CELL);
    ctx.strokeStyle = 'rgba(199, 243, 107, 0.045)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
  }

  function drawWall(row, col) {
    const x = col * CELL;
    const y = row * CELL;
    ctx.fillStyle = '#374950';
    ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
    ctx.strokeStyle = 'rgba(203, 234, 240, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3);
    ctx.fillStyle = 'rgba(203, 234, 240, 0.12)';
    ctx.fillRect(x + 5, y + 5, CELL - 10, 3);
    ctx.fillStyle = 'rgba(4, 12, 9, 0.35)';
    ctx.fillRect(x + 5, y + CELL - 8, CELL - 10, 3);
  }

  function drawChip(row, col) {
    const x = col * CELL + CELL / 2;
    const y = row * CELL + CELL / 2;
    const pulse = 1 + Math.sin(state.clock * 3 + col) * 0.06;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = 'rgba(246, 211, 101, 0.75)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#f6d365';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#8f5d12';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#8f5d12';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 220, 0.8)';
    ctx.beginPath();
    ctx.arc(-4, -5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawKey(row, col, color) {
    const x = col * CELL + CELL / 2;
    const y = row * CELL + CELL / 2;
    const palette = KEY_COLORS[color];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.45);
    ctx.fillStyle = palette.body;
    ctx.strokeStyle = palette.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-7, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-2, -2.5, 14, 5);
    ctx.fillRect(8, -2.5, 4, 8);
    ctx.fillRect(2, -2.5, 4, 6);
    ctx.strokeStyle = palette.light;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-7, 0, 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawDoor(row, col, color) {
    const x = col * CELL;
    const y = row * CELL;
    const palette = KEY_COLORS[color];
    ctx.fillStyle = palette.dark;
    ctx.fillRect(x + 3, y + 2, CELL - 6, CELL - 4);
    ctx.strokeStyle = palette.body;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 4, y + 3, CELL - 8, CELL - 6);
    ctx.fillStyle = palette.light;
    ctx.beginPath();
    ctx.arc(x + CELL / 2, y + CELL / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.dark;
    ctx.beginPath();
    ctx.arc(x + CELL / 2, y + CELL / 2, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWater(row, col) {
    const x = col * CELL;
    const y = row * CELL;
    const gradient = ctx.createLinearGradient(x, y, x, y + CELL);
    gradient.addColorStop(0, '#0d5b83');
    gradient.addColorStop(1, '#083a5a');
    ctx.fillStyle = gradient;
    ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
    ctx.strokeStyle = 'rgba(137, 226, 248, 0.55)';
    ctx.lineWidth = 1.5;
    for (let wave = 0; wave < 3; wave += 1) {
      const offset = Math.sin(state.clock * 2.5 + wave * 1.7 + col) * 4;
      ctx.beginPath();
      ctx.moveTo(x + 7, y + 13 + wave * 9 + offset);
      ctx.lineTo(x + CELL - 7, y + 13 + wave * 9 + offset);
      ctx.stroke();
    }
  }

  function drawFire(row, col) {
    const x = col * CELL + CELL / 2;
    const y = row * CELL + CELL / 2 + 5;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 157, 77, 0.18)';
    ctx.fillRect(x - CELL / 2 + 1, y - CELL / 2 - 4, CELL - 2, CELL - 2);
    ctx.fillStyle = '#ff8a4c';
    ctx.shadowColor = 'rgba(255, 138, 76, 0.7)';
    ctx.shadowBlur = 10;
    for (let flame = 0; flame < 3; flame += 1) {
      const sway = Math.sin(state.clock * 6 + flame * 2.1 + col) * 3;
      ctx.beginPath();
      ctx.moveTo(x - 8 + flame * 8, y + 10);
      ctx.quadraticCurveTo(x - 12 + flame * 8 + sway, y - 6, x - 4 + flame * 8, y - 12);
      ctx.quadraticCurveTo(x - 2 + flame * 8 + sway, y - 2, x + 2 + flame * 8, y + 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe29a';
    ctx.beginPath();
    ctx.arc(x, y + 3, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawExit(row, col) {
    const x = col * CELL;
    const y = row * CELL;
    const open = state.core.chipsRemaining === 0;
    if (open) {
      const pulse = 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(state.clock * 3.4));
      ctx.save();
      ctx.shadowColor = 'rgba(199, 243, 107, 0.8)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = `rgba(101, 214, 113, ${0.28 * pulse + 0.12})`;
      ctx.fillRect(x + 3, y + 3, CELL - 6, CELL - 6);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#c7f36b';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 4, y + 4, CELL - 8, CELL - 8);
      ctx.fillStyle = '#c7f36b';
      ctx.beginPath();
      ctx.moveTo(x + 15, y + 10);
      ctx.lineTo(x + 27, y + CELL / 2);
      ctx.lineTo(x + 15, y + CELL - 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }
    ctx.fillStyle = '#26373a';
    ctx.fillRect(x + 4, y + 3, CELL - 8, CELL - 6);
    ctx.strokeStyle = 'rgba(163, 189, 190, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 4, y + 3, CELL - 8, CELL - 6);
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
    const bob = Math.sin(state.clock * 4) * 1.2;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(1, 13, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e7a24a';
    ctx.fillRect(-8, -2, 16, 15);
    ctx.strokeStyle = '#6d3f1b';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-8, -2, 16, 15);
    ctx.fillStyle = '#f7d7b8';
    ctx.beginPath();
    ctx.arc(0, -9, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6d3f1b';
    ctx.stroke();
    ctx.fillStyle = '#65e5ef';
    ctx.beginPath();
    ctx.arc(0, -12, 8.5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#17242a';
    ctx.beginPath();
    ctx.arc(-2.5, -9, 1.3, 0, Math.PI * 2);
    ctx.arc(2.5, -9, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6d3f1b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, 4);
    ctx.lineTo(-12, 9);
    ctx.moveTo(8, 4);
    ctx.lineTo(12, 9);
    ctx.stroke();
    ctx.restore();
  }

  function drawHitFlash() {
    if (performance.now() >= state.hitUntil) {
      return;
    }
    const alpha = Math.max(0, (state.hitUntil - performance.now()) / 320);
    const flash = ctx.createRadialGradient(W / 2, H / 2, 90, W / 2, H / 2, 420);
    flash.addColorStop(0, 'rgba(255, 90, 70, 0)');
    flash.addColorStop(1, `rgba(255, 90, 70, ${alpha * 0.4})`);
    ctx.fillStyle = flash;
    ctx.fillRect(0, 0, W, H);
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();

    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let col = 0; col < Core.COLS; col += 1) {
        const tile = state.core.board[row][col];
        if (tile !== '#') {
          drawFloor(row, col);
        }
        if (tile === '#') {
          drawWall(row, col);
        } else if (tile === 'c') {
          drawChip(row, col);
        } else if (tile === 'r' || tile === 'b' || tile === 'y') {
          drawKey(row, col, tile);
        } else if (tile === 'R' || tile === 'B' || tile === 'Y') {
          drawDoor(row, col, tile.toLowerCase());
        } else if (tile === '~') {
          drawWater(row, col);
        } else if (tile === '^') {
          drawFire(row, col);
        } else if (tile === 'E') {
          drawExit(row, col);
        }
      }
    }
    drawPlayer();
    drawHitFlash();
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

  function bindMove(button) {
    const direction = button.dataset.dir;
    let timer = null;
    const stop = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      move(direction);
      if (button.setPointerCapture) {
        button.setPointerCapture(event.pointerId);
      }
      stop();
      timer = window.setInterval(() => move(direction), 145);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => {
      button.addEventListener(name, stop);
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        move(direction);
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
    if (keyMap[key]) {
      event.preventDefault();
      move(keyMap[key]);
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      newGame();
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderOverlay();
    draw();
  });

  window.addEventListener('resize', setupCanvas);

  function frame(now) {
    state.clock = now / 1000;
    if (state.notice && performance.now() >= state.noticeUntil) {
      state.notice = null;
      updateHUD();
    }
    draw();
    window.requestAnimationFrame(frame);
  }

  setupCanvas();
  updateHUD();
  renderOverlay();
  window.requestAnimationFrame(frame);
})();
