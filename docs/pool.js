(function () {
  const Core = window.PoolCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('pool-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('pool-overlay');
  const overlayTitle = document.getElementById('pool-overlay-title');
  const overlayText = document.getElementById('pool-overlay-text');
  const overlayNewButton = document.getElementById('pool-overlay-new');
  const shotsEl = document.getElementById('pool-shots');
  const ballsEl = document.getElementById('pool-balls');
  const bestEl = document.getElementById('pool-best');
  const powerValue = document.getElementById('pool-power-value');
  const powerTrack = document.getElementById('pool-power-track');
  const powerFill = document.getElementById('pool-power-fill');
  const statusText = document.getElementById('pool-status');
  const newGameButton = document.getElementById('pool-new');

  const STORAGE_KEY = 'wlmg-pool-best-shots';
  const STEP = 1 / 240;
  const MAX_PULL = 240;
  const DEFAULT_POWER = 0.6;

  const state = {
    balls: Core.createRack(),
    shots: 0,
    best: loadBest(),
    phase: 'ready',
    aim: 0,
    power: DEFAULT_POWER,
    dragging: false,
    dragStart: null,
    maxDrag: 0,
    aimBeforeDrag: 0,
    powerBeforeDrag: DEFAULT_POWER,
    scratch: false,
    message: null,
    newBest: false,
    accumulator: 0,
    lastTime: 0
  };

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
      // The game still works if storage is unavailable.
    }
  }

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function cueBall() {
    return state.balls.find((current) => current.isCue);
  }

  function pointFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * Core.TABLE.width,
      y: ((event.clientY - rect.top) / rect.height) * Core.TABLE.height
    };
  }

  function setAimFromPoint(point) {
    const cue = cueBall();
    if (!cue || !cue.active) {
      return;
    }
    const dx = cue.x - point.x;
    const dy = cue.y - point.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 3) {
      state.aim = Math.atan2(dy, dx);
    }
    state.power = Math.max(0, Math.min(1, (distance - 20) / MAX_PULL));
  }

  function shoot() {
    const cue = cueBall();
    if (state.phase !== 'ready' || !cue || !cue.active || state.power < 0.06) {
      return;
    }

    state.shots += 1;
    state.phase = 'rolling';
    state.scratch = false;
    state.message = null;
    state.newBest = false;
    state.accumulator = 0;
    Core.shoot(cue, state.aim, state.power);
    updateUI();
  }

  function finishShot() {
    if (state.phase !== 'rolling') {
      return;
    }

    state.accumulator = 0;
    if (state.scratch) {
      state.shots += 1;
      Core.respawnCue(state.balls);
      state.scratch = false;
      state.message = format(t('pool.scratch'), { shots: state.shots });
    }

    if (Core.ballsLeft(state.balls) === 0) {
      state.phase = 'won';
      state.newBest = state.best === null || state.shots < state.best;
      if (state.newBest) {
        state.best = state.shots;
        saveBest();
      }
      updateUI();
      overlayNewButton.focus({ preventScroll: true });
      return;
    }

    state.phase = 'ready';
    updateUI();
  }

  function newGame() {
    state.balls = Core.createRack();
    state.shots = 0;
    state.phase = 'ready';
    state.aim = 0;
    state.power = DEFAULT_POWER;
    state.dragging = false;
    state.dragStart = null;
    state.maxDrag = 0;
    state.scratch = false;
    state.message = null;
    state.newBest = false;
    state.accumulator = 0;
    updateUI();
    draw();
  }

  function updateUI() {
    shotsEl.textContent = String(state.shots);
    ballsEl.textContent = String(Core.ballsLeft(state.balls));
    bestEl.textContent = state.best === null ? '—' : String(state.best);

    const percent = Math.round(state.power * 100);
    powerFill.style.width = `${percent}%`;
    powerValue.textContent = `${percent}%`;
    powerTrack.setAttribute('aria-valuenow', String(percent));

    if (state.phase === 'won') {
      statusText.textContent = format(t('pool.winStatus'), { shots: state.shots });
    } else if (state.phase === 'rolling') {
      statusText.textContent = t('pool.rolling');
    } else if (state.dragging) {
      statusText.textContent = t('pool.charging');
    } else {
      statusText.textContent = state.message || t('pool.ready');
    }

    if (state.phase === 'won') {
      overlayTitle.textContent = state.newBest ? t('pool.newBestTitle') : t('pool.winTitle');
      overlayText.textContent = format(t('pool.winText'), {
        shots: state.shots,
        best: state.best
      });
      overlay.classList.remove('is-hidden');
      overlay.setAttribute('aria-hidden', 'false');
    } else {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
    }

    canvas.setAttribute('aria-busy', state.phase === 'rolling' ? 'true' : 'false');
  }

  function drawBall(ball) {
    const radius = Core.TABLE.ballRadius;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = ball.color;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(ball.x, ball.y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(ball.x - radius * 0.32, ball.y - radius * 0.38, radius * 0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fill();

    if (ball.isCue) {
      ctx.beginPath();
      ctx.arc(ball.x + 5, ball.y - 2, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#e4572e';
      ctx.fill();
      return;
    }

    ctx.beginPath();
    ctx.arc(ball.x, ball.y, radius * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = '#f7f1e3';
    ctx.fill();

    ctx.fillStyle = '#1f2a24';
    ctx.font = '800 18px "DejaVu Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(ball.number), ball.x, ball.y + 1);
  }

  function drawAim(cue) {
    const radius = Core.TABLE.ballRadius;
    const dx = Math.cos(state.aim);
    const dy = Math.sin(state.aim);
    const hit = Core.raycast(state.balls, cue, state.aim);

    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = 'rgba(247, 241, 227, 0.82)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cue.x + dx * (radius + 2), cue.y + dy * (radius + 2));
    ctx.lineTo(hit.x, hit.y);
    ctx.stroke();

    if (hit.ball) {
      ctx.beginPath();
      ctx.arc(hit.x, hit.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(199, 243, 107, 0.82)';
      ctx.setLineDash([4, 5]);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(hit.x, hit.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(247, 241, 227, 0.72)';
      ctx.fill();
    }

    const gap = radius + 8 + state.power * 42;
    const startX = cue.x - dx * gap;
    const startY = cue.y - dy * gap;
    const endX = startX - dx * 95;
    const endY = startY - dy * 95;

    ctx.setLineDash([]);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#c58b00';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.strokeStyle = '#f7f1e3';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(startX - dx * 8, startY - dy * 8);
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    const table = Core.TABLE;
    ctx.clearRect(0, 0, table.width, table.height);

    ctx.fillStyle = '#173d2b';
    ctx.fillRect(0, 0, table.width, table.height);
    ctx.fillStyle = '#2f6b4f';
    ctx.fillRect(table.left, table.top, table.right - table.left, table.bottom - table.top);

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.lineWidth = 4;
    ctx.strokeRect(table.left, table.top, table.right - table.left, table.bottom - table.top);

    ctx.strokeStyle = 'rgba(247, 241, 227, 0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(220, table.top);
    ctx.lineTo(220, table.bottom);
    ctx.stroke();
    ctx.fillStyle = 'rgba(247, 241, 227, 0.18)';
    ctx.beginPath();
    ctx.arc(220, 300, 3, 0, Math.PI * 2);
    ctx.arc(560, 300, 3, 0, Math.PI * 2);
    ctx.fill();

    table.pockets.forEach((pocket) => {
      ctx.beginPath();
      ctx.arc(pocket.x, pocket.y, table.pocketRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#08150f';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.lineWidth = 3;
      ctx.stroke();
    });

    const cue = cueBall();
    if (state.phase === 'ready' && cue && cue.active) {
      drawAim(cue);
    }

    state.balls.forEach((ball) => {
      if (ball.active) {
        drawBall(ball);
      }
    });
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - state.lastTime) / 1000);
    state.lastTime = now;

    if (state.phase === 'rolling') {
      state.accumulator += dt;
      let steps = 0;
      let pocketed = false;
      while (state.accumulator >= STEP && steps < 40) {
        const events = Core.step(state.balls, STEP);
        events.pocketed.forEach((ball) => {
          pocketed = true;
          if (ball.isCue) {
            state.scratch = true;
          }
        });
        state.accumulator -= STEP;
        steps += 1;
        if (Core.allStopped(state.balls)) {
          break;
        }
      }
      if (pocketed) {
        updateUI();
      }
      if (Core.allStopped(state.balls)) {
        finishShot();
      }
    }

    draw();
    window.requestAnimationFrame(frame);
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (state.phase !== 'ready') {
      return;
    }
    const cue = cueBall();
    if (!cue || !cue.active) {
      return;
    }

    const point = pointFromEvent(event);
    state.dragging = true;
    state.dragStart = point;
    state.maxDrag = 0;
    state.aimBeforeDrag = state.aim;
    state.powerBeforeDrag = state.power;
    setAimFromPoint(point);
    updateUI();
    if (canvas.setPointerCapture) {
      canvas.setPointerCapture(event.pointerId);
    }
    event.preventDefault();
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!state.dragging) {
      return;
    }
    const point = pointFromEvent(event);
    state.maxDrag = Math.max(
      state.maxDrag,
      Math.hypot(point.x - state.dragStart.x, point.y - state.dragStart.y)
    );
    setAimFromPoint(point);
    updateUI();
    event.preventDefault();
  });

  canvas.addEventListener('pointerup', (event) => {
    if (!state.dragging) {
      return;
    }

    const point = pointFromEvent(event);
    state.maxDrag = Math.max(
      state.maxDrag,
      Math.hypot(point.x - state.dragStart.x, point.y - state.dragStart.y)
    );
    setAimFromPoint(point);
    state.dragging = false;

    if (state.maxDrag < 8 || state.power < 0.06) {
      state.aim = state.aimBeforeDrag;
      state.power = state.powerBeforeDrag;
      updateUI();
      return;
    }

    shoot();
  });

  canvas.addEventListener('pointercancel', () => {
    if (!state.dragging) {
      return;
    }
    state.dragging = false;
    state.aim = state.aimBeforeDrag;
    state.power = state.powerBeforeDrag;
    updateUI();
  });

  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }

    const key = event.key.toLowerCase();

    if (key === 'r') {
      event.preventDefault();
      if (!event.repeat) {
        newGame();
      }
      return;
    }

    if (state.phase !== 'ready') {
      return;
    }

    if (key === 'arrowleft' || key === 'a') {
      event.preventDefault();
      state.aim -= 0.035;
      updateUI();
      return;
    }
    if (key === 'arrowright' || key === 'd') {
      event.preventDefault();
      state.aim += 0.035;
      updateUI();
      return;
    }
    if (key === 'arrowup' || key === 'w') {
      event.preventDefault();
      state.power = Math.min(1, state.power + 0.05);
      updateUI();
      return;
    }
    if (key === 'arrowdown' || key === 's') {
      event.preventDefault();
      state.power = Math.max(0.05, state.power - 0.05);
      updateUI();
      return;
    }
    if (key === ' ') {
      if (target && target.tagName === 'BUTTON') {
        return;
      }
      event.preventDefault();
      if (!event.repeat && !state.dragging) {
        shoot();
      }
    }
  });

  document.addEventListener('languagechange', () => {
    updateUI();
  });

  overlayNewButton.addEventListener('click', () => newGame());
  newGameButton.addEventListener('click', () => newGame());

  state.lastTime = performance.now();
  newGame();
  window.requestAnimationFrame(frame);
})();
