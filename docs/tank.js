(function () {
  const Core = window.TankCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('tank-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('tank-overlay');
  const overlayTitle = document.getElementById('tank-overlay-title');
  const overlayText = document.getElementById('tank-overlay-text');
  const overlayNext = document.getElementById('tank-overlay-next');
  const statusDot = document.getElementById('tank-status-dot');
  const statusText = document.getElementById('tank-status-text');
  const youEl = document.getElementById('tank-you');
  const aiEl = document.getElementById('tank-ai');
  const recordEl = document.getElementById('tank-record');
  const newButton = document.getElementById('tank-new');
  const controlButtons = Array.from(document.querySelectorAll('.tank-control'));

  const STORAGE_KEY = 'wlmg-tank-record';
  const W = 720;
  const H = 720;
  const CELL = 44;
  const OFFSET = 30;
  const state = {
    core: Core.create(),
    record: loadRecord(),
    overlayShown: false,
    input: { up: false, down: false, left: false, right: false, fire: false },
    particles: [],
    shakeUntil: 0,
    notice: null,
    noticeUntil: 0,
    matchRecorded: false,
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

  function loadRecord() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!parsed || typeof parsed !== 'object') {
        return { wins: 0, losses: 0 };
      }
      const wins = Number(parsed.wins);
      const losses = Number(parsed.losses);
      return {
        wins: Number.isFinite(wins) && wins >= 0 ? Math.floor(wins) : 0,
        losses: Number.isFinite(losses) && losses >= 0 ? Math.floor(losses) : 0
      };
    } catch (error) {
      return { wins: 0, losses: 0 };
    }
  }

  function saveRecord() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.record));
    } catch (error) {
      // The game still runs if storage is unavailable.
    }
  }

  function recordMatch(winner) {
    if (state.matchRecorded) {
      return;
    }
    state.matchRecorded = true;
    if (winner === 'player') {
      state.record.wins += 1;
    } else {
      state.record.losses += 1;
    }
    saveRecord();
  }

  function statusMessage() {
    const core = state.core;
    if (core.phase === 'ready') {
      return t('tank.readyStatus');
    }
    if (core.phase === 'matchOver') {
      return core.winner === 'player' ? t('tank.wonStatus') : t('tank.lostStatus');
    }
    if (core.phase === 'roundOver') {
      if (state.notice && performance.now() < state.noticeUntil) {
        return t(state.notice);
      }
      return t('tank.roundOverStatus');
    }
    return format(t('tank.roundStatus'), {
      round: core.round,
      you: core.playerScore,
      ai: core.aiScore
    });
  }

  function updateHUD() {
    const core = state.core;
    youEl.textContent = String(core.playerScore);
    aiEl.textContent = String(core.aiScore);
    recordEl.textContent = `${state.record.wins}–${state.record.losses}`;
    statusText.textContent = statusMessage();
    let dotClass = core.phase;
    if (core.phase === 'matchOver') {
      dotClass = core.winner === 'player' ? 'won' : 'lost';
    }
    statusDot.className = `tank-status-dot ${dotClass}`;
    canvas.setAttribute('aria-busy', core.phase === 'matchOver' ? 'true' : 'false');
  }

  function renderOverlay() {
    const core = state.core;
    if (core.phase !== 'ready' && core.phase !== 'matchOver') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    if (core.phase === 'ready') {
      overlayTitle.textContent = t('tank.readyTitle');
      overlayText.textContent = t('tank.readyText');
      overlayNext.textContent = t('tank.startMatch');
    } else {
      overlayTitle.textContent = core.winner === 'player'
        ? t('tank.wonTitle')
        : t('tank.lostTitle');
      overlayText.textContent = format(t('tank.matchOverText'), {
        you: core.playerScore,
        ai: core.aiScore,
        wins: state.record.wins,
        losses: state.record.losses
      });
      overlayNext.textContent = t('tank.nextMatch');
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
    state.input.fire = false;
  }

  function setControl(control, active) {
    state.input[control] = active;
  }

  function startMatch() {
    Core.startMatch(state.core);
    state.overlayShown = false;
    state.matchRecorded = false;
    state.notice = null;
    state.noticeUntil = 0;
    state.particles = [];
    state.shakeUntil = 0;
    state.lastPhase = '';
    clearInput();
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function spawnExplosion(x, y) {
    for (let index = 0; index < 20; index += 1) {
      const angle = (Math.PI * 2 * index) / 20 + Math.random() * 0.4;
      const speed = 60 + Math.random() * 180;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.55 + Math.random() * 0.45,
        maxLife: 1,
        size: 2 + Math.random() * 3.5,
        color: index % 3 === 0 ? 'rgba(255, 246, 204, 0.95)' : (index % 3 === 1 ? 'rgba(255, 190, 80, 0.9)' : 'rgba(255, 100, 60, 0.85)'),
        gravity: 40
      });
    }
    if (state.particles.length > 160) {
      state.particles.splice(0, state.particles.length - 160);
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
      if (event.type === 'playerHit' || event.type === 'aiHit') {
        const x = OFFSET + event.x * CELL + CELL / 2;
        const y = OFFSET + event.y * CELL + CELL / 2;
        spawnExplosion(x, y);
        state.shakeUntil = performance.now() + 280;
        state.notice = event.type === 'playerHit' ? 'tank.playerHitNotice' : 'tank.aiHitNotice';
        state.noticeUntil = performance.now() + 1300;
      } else if (event.type === 'roundStart') {
        state.notice = null;
        state.noticeUntil = 0;
      } else if (event.type === 'matchOver') {
        recordMatch(event.winner);
      }
    });
  }

  function cellCenter(row, col) {
    return {
      x: OFFSET + col * CELL + CELL / 2,
      y: OFFSET + row * CELL + CELL / 2
    };
  }

  function drawFloor() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0d2016');
    bg.addColorStop(0.6, '#08160f');
    bg.addColorStop(1, '#040d09');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(159, 240, 177, 0.055)';
    ctx.lineWidth = 1;
    for (let index = 0; index <= Core.SIZE; index += 1) {
      const pos = OFFSET + index * CELL;
      ctx.beginPath();
      ctx.moveTo(pos, OFFSET);
      ctx.lineTo(pos, OFFSET + Core.SIZE * CELL);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(OFFSET, pos);
      ctx.lineTo(OFFSET + Core.SIZE * CELL, pos);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(246, 211, 101, 0.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(OFFSET - 2, OFFSET - 2, Core.SIZE * CELL + 4, Core.SIZE * CELL + 4);
  }

  function drawWalls() {
    for (let row = 0; row < Core.SIZE; row += 1) {
      for (let col = 0; col < Core.SIZE; col += 1) {
        if (!Core.wallAt(row, col)) {
          continue;
        }
        const x = OFFSET + col * CELL;
        const y = OFFSET + row * CELL;
        const edge = (row === 0 || col === 0 || row === Core.SIZE - 1 || col === Core.SIZE - 1)
          ? '#3e5647'
          : '#4c6454';
        const body = ctx.createLinearGradient(x, y, x, y + CELL);
        body.addColorStop(0, edge);
        body.addColorStop(0.55, '#35493d');
        body.addColorStop(1, '#24342b');
        ctx.fillStyle = body;
        ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
        ctx.fillStyle = 'rgba(198, 226, 187, 0.16)';
        ctx.fillRect(x + 3, y + 3, CELL - 6, 3);
        ctx.strokeStyle = 'rgba(6, 16, 10, 0.55)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3);
        ctx.fillStyle = 'rgba(12, 27, 18, 0.4)';
        ctx.fillRect(x + CELL - 7, y + 6, 2, CELL - 12);
      }
    }
  }

  function drawTank(tank, color, accent) {
    const { x, y } = cellCenter(tank.row, tank.col);
    const angle = tank.dir === 'up' ? -Math.PI / 2 : (tank.dir === 'down' ? Math.PI / 2 : (tank.dir === 'left' ? Math.PI : 0));
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(2, 15, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(angle);
    ctx.fillStyle = '#1c2921';
    ctx.fillRect(-18, -15, 36, 7);
    ctx.fillRect(-18, 8, 36, 7);
    ctx.strokeStyle = 'rgba(210, 226, 200, 0.22)';
    ctx.lineWidth = 1;
    for (let tread = -15; tread <= 15; tread += 7) {
      ctx.beginPath();
      ctx.moveTo(tread, -15);
      ctx.lineTo(tread, -8);
      ctx.moveTo(tread, 8);
      ctx.lineTo(tread, 15);
      ctx.stroke();
    }

    const body = ctx.createLinearGradient(0, -12, 0, 12);
    body.addColorStop(0, accent);
    body.addColorStop(0.5, color);
    body.addColorStop(1, '#173025');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.roundRect(-17, -12, 34, 24, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(5, 15, 10, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(5, 15, 10, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(0, -3.5, 26, 7);
    ctx.strokeStyle = 'rgba(5, 15, 10, 0.6)';
    ctx.strokeRect(0, -3.5, 26, 7);
    ctx.fillStyle = '#dff7d6';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawShells() {
    state.core.shells.forEach((shell) => {
      const x = OFFSET + shell.x * CELL;
      const y = OFFSET + shell.y * CELL;
      const speed = Math.hypot(shell.vx, shell.vy);
      if (speed > 0) {
        ctx.strokeStyle = 'rgba(246, 211, 101, 0.38)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - (shell.vx / speed) * 22, y - (shell.vy / speed) * 22);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff2b0';
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120, 80, 20, 0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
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
    drawFloor();
    drawWalls();
    drawTank(state.core.player, '#5fae55', '#c7f36b');
    drawTank(state.core.ai, '#c25b3c', '#ffb36b');
    drawShells();
    drawParticles();
    ctx.restore();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 280, W / 2, H / 2, 540);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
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
  newButton.addEventListener('click', startMatch);
  overlayNext.addEventListener('click', startMatch);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && (target.closest('button, a, input, textarea, select') || target.isContentEditable)) {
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
    } else if (event.code === 'Space') {
      event.preventDefault();
      setControl('fire', true);
    } else if (key === 'r' && !event.repeat) {
      event.preventDefault();
      startMatch();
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
