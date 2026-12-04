(function () {
  const Core = window.LifeCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('life-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const statusDot = document.getElementById('life-status-dot');
  const statusText = document.getElementById('life-status-text');
  const generationEl = document.getElementById('life-generation');
  const populationEl = document.getElementById('life-population');
  const speedEl = document.getElementById('life-speed');
  const playButton = document.getElementById('life-play');
  const stepButton = document.getElementById('life-step');
  const randomButton = document.getElementById('life-random');
  const clearButton = document.getElementById('life-clear');
  const speedButtons = Array.from(document.querySelectorAll('.life-speed'));

  const W = 900;
  const H = 600;
  const CELL = W / Core.COLS;
  const state = {
    core: Core.create(),
    running: true,
    speed: 12,
    cursor: { row: Math.floor(Core.ROWS / 2), col: Math.floor(Core.COLS / 2) },
    painting: false,
    paintAlive: true,
    accumulator: 0,
    lastTime: 0,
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

  function statusMessage() {
    const counts = Core.counts(state.core);
    if (!counts.alive) {
      return t('life.emptyStatus');
    }
    if (state.running) {
      return format(t('life.runningStatus'), {
        generation: counts.generation,
        population: counts.population
      });
    }
    return t('life.pausedStatus');
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    generationEl.textContent = String(counts.generation);
    populationEl.textContent = String(counts.population);
    speedEl.textContent = `${state.speed}/s`;
    statusText.textContent = statusMessage();
    const dotClass = !counts.alive ? 'empty' : (state.running ? 'running' : 'paused');
    statusDot.className = `life-status-dot ${dotClass}`;
    playButton.textContent = state.running ? t('life.pause') : t('life.play');
    playButton.disabled = !counts.alive;
    speedButtons.forEach((button) => {
      button.classList.toggle('is-active', Number(button.dataset.speed) === state.speed);
    });
    canvas.setAttribute('aria-busy', state.running ? 'true' : 'false');
  }

  function colorForAge(age) {
    if (age <= 1) {
      return '#e6ff9e';
    }
    if (age <= 3) {
      return '#c7f36b';
    }
    if (age <= 6) {
      return '#8fdc86';
    }
    return '#5fc7a3';
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a2017');
    bg.addColorStop(0.6, '#06170f');
    bg.addColorStop(1, '#03100a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, H * 0.35, 40, W / 2, H * 0.35, W * 0.62);
    glow.addColorStop(0, 'rgba(159, 240, 177, 0.07)');
    glow.addColorStop(1, 'rgba(159, 240, 177, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(159, 240, 177, 0.07)';
    ctx.lineWidth = 1;
    for (let col = 1; col < Core.COLS; col += 1) {
      ctx.beginPath();
      ctx.moveTo(col * CELL, 0);
      ctx.lineTo(col * CELL, H);
      ctx.stroke();
    }
    for (let row = 1; row < Core.ROWS; row += 1) {
      ctx.beginPath();
      ctx.moveTo(0, row * CELL);
      ctx.lineTo(W, row * CELL);
      ctx.stroke();
    }

    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let col = 0; col < Core.COLS; col += 1) {
        const age = state.core.grid[row][col];
        if (age <= 0) {
          continue;
        }
        const x = col * CELL;
        const y = row * CELL;
        if (age === 1) {
          ctx.fillStyle = 'rgba(230, 255, 158, 0.22)';
          ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
        }
        ctx.fillStyle = colorForAge(age);
        ctx.beginPath();
        ctx.roundRect(x + 3, y + 3, CELL - 6, CELL - 6, 4);
        ctx.fill();
      }
    }

    if (Core.counts(state.core).population === 0) {
      ctx.fillStyle = 'rgba(247, 241, 227, 0.4)';
      ctx.font = '700 30px "DejaVu Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t('life.emptyCanvas'), W / 2, H / 2);
    }

    if (document.activeElement === canvas) {
      const x = state.cursor.col * CELL;
      const y = state.cursor.row * CELL;
      ctx.save();
      ctx.strokeStyle = 'rgba(247, 241, 227, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(x + 2, y + 2, CELL - 4, CELL - 4);
      ctx.restore();
    }

    ctx.strokeStyle = 'rgba(159, 240, 177, 0.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);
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

  function cellFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return null;
    }
    const x = (event.clientX - rect.left) * (W / rect.width);
    const y = (event.clientY - rect.top) * (H / rect.height);
    if (x < 0 || x >= W || y < 0 || y >= H) {
      return null;
    }
    return {
      row: Math.floor(y / CELL),
      col: Math.floor(x / CELL)
    };
  }

  function paintCell(cell) {
    if (!cell) {
      return;
    }
    state.cursor = cell;
    const result = Core.setCell(state.core, cell.row, cell.col, state.paintAlive);
    if (result.ok && result.changed) {
      updateHUD();
      draw();
    }
  }

  function toggleRunning() {
    if (!state.running && state.core.population === 0) {
      return;
    }
    state.running = !state.running;
    state.accumulator = 0;
    updateHUD();
    draw();
  }

  function stepOnce() {
    state.running = false;
    Core.step(state.core);
    updateHUD();
    draw();
  }

  function randomize() {
    Core.randomize(state.core);
    state.running = true;
    state.accumulator = 0;
    updateHUD();
    draw();
  }

  function clearBoard() {
    Core.clear(state.core);
    state.running = false;
    state.accumulator = 0;
    updateHUD();
    draw();
  }

  function setSpeed(value) {
    state.speed = value;
    state.accumulator = 0;
    updateHUD();
    draw();
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    const cell = cellFromEvent(event);
    if (!cell) {
      return;
    }
    state.running = false;
    state.painting = true;
    state.cursor = cell;
    state.paintAlive = !(state.core.grid[cell.row][cell.col] > 0);
    paintCell(cell);
    if (canvas.setPointerCapture) {
      canvas.setPointerCapture(event.pointerId);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!state.painting) {
      return;
    }
    paintCell(cellFromEvent(event));
  });

  ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => {
    canvas.addEventListener(name, () => {
      state.painting = false;
    });
  });

  canvas.addEventListener('focus', draw);
  canvas.addEventListener('blur', draw);

  playButton.addEventListener('click', toggleRunning);
  stepButton.addEventListener('click', stepOnce);
  randomButton.addEventListener('click', randomize);
  clearButton.addEventListener('click', clearBoard);
  speedButtons.forEach((button) => {
    button.addEventListener('click', () => setSpeed(Number(button.dataset.speed)));
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && (target.closest('button, a, input, textarea, select') || target.isContentEditable)) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === ' ') {
      event.preventDefault();
      toggleRunning();
      return;
    }
    if (key === 's') {
      event.preventDefault();
      stepOnce();
      return;
    }
    if (key === 'c') {
      event.preventDefault();
      clearBoard();
      return;
    }
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      randomize();
      return;
    }
    if (target !== canvas) {
      return;
    }
    if (key === 'arrowup') {
      event.preventDefault();
      state.cursor.row = (state.cursor.row + Core.ROWS - 1) % Core.ROWS;
      draw();
    } else if (key === 'arrowdown') {
      event.preventDefault();
      state.cursor.row = (state.cursor.row + 1) % Core.ROWS;
      draw();
    } else if (key === 'arrowleft') {
      event.preventDefault();
      state.cursor.col = (state.cursor.col + Core.COLS - 1) % Core.COLS;
      draw();
    } else if (key === 'arrowright') {
      event.preventDefault();
      state.cursor.col = (state.cursor.col + 1) % Core.COLS;
      draw();
    } else if (key === 'enter') {
      event.preventDefault();
      state.running = false;
      const alive = state.core.grid[state.cursor.row][state.cursor.col] > 0;
      Core.setCell(state.core, state.cursor.row, state.cursor.col, !alive);
      updateHUD();
      draw();
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    draw();
  });

  window.addEventListener('resize', setupCanvas);

  state.lastTime = performance.now();
  function frame(now) {
    const delta = Math.min(0.1, Math.max(0, (now - state.lastTime) / 1000));
    state.lastTime = now;
    state.clock = now / 1000;
    if (state.running && state.core.population > 0) {
      state.accumulator = Math.min(state.accumulator + delta, 1);
      const interval = 1 / state.speed;
      let steps = 0;
      while (state.accumulator >= interval && steps < 6) {
        Core.step(state.core);
        state.accumulator -= interval;
        steps += 1;
      }
      if (steps > 0) {
        if (state.core.population === 0) {
          state.running = false;
        }
        updateHUD();
        draw();
      }
    }
    window.requestAnimationFrame(frame);
  }

  setupCanvas();
  updateHUD();
  draw();
  window.requestAnimationFrame(frame);
})();
