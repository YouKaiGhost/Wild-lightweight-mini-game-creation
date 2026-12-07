(function () {
  const Core = window.PuzzleBobbleCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('puzzle-bobble-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('puzzle-bobble-overlay');
  const overlayTitle = document.getElementById('puzzle-bobble-overlay-title');
  const overlayText = document.getElementById('puzzle-bobble-overlay-text');
  const overlayNext = document.getElementById('puzzle-bobble-overlay-next');
  const statusDot = document.getElementById('puzzle-bobble-status-dot');
  const statusText = document.getElementById('puzzle-bobble-status-text');
  const scoreEl = document.getElementById('puzzle-bobble-score');
  const shotsEl = document.getElementById('puzzle-bobble-shots');
  const bestEl = document.getElementById('puzzle-bobble-best');
  const dropEl = document.getElementById('puzzle-bobble-drop');
  const dropFill = document.getElementById('puzzle-bobble-drop-fill');
  const currentEl = document.getElementById('puzzle-bobble-current');
  const nextEl = document.getElementById('puzzle-bobble-next');
  const leftButton = document.getElementById('puzzle-bobble-left');
  const rightButton = document.getElementById('puzzle-bobble-right');
  const shootButton = document.getElementById('puzzle-bobble-shoot');
  const newButton = document.getElementById('puzzle-bobble-new');

  const W = 720;
  const H = 640;
  const FIXED_STEP = 1 / 120;
  const STORAGE_KEY = 'wlmg-puzzle-bobble-best';
  const SYMBOLS = ['●', '▲', '■', '◆', '★'];
  const PALETTE = [
    { base: '#ff6b6b', light: '#ffa0a0', dark: '#c94b4b' },
    { base: '#ffd166', light: '#ffe3a0', dark: '#c9a13c' },
    { base: '#8ce99a', light: '#b9f2c2', dark: '#5fb36d' },
    { base: '#65e5ef', light: '#a6f3f8', dark: '#3399a3' },
    { base: '#b197fc', light: '#cebefd', dark: '#7d63c9' }
  ];

  const state = {
    game: Core.create(),
    best: loadBest(),
    overlayShown: false,
    status: null,
    particles: [],
    popups: [],
    banner: null,
    shakeUntil: 0,
    dpr: 1,
    accumulator: 0,
    hudTimer: 0,
    lastTime: performance.now()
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
      return Number.isFinite(value) && value >= 0 ? value : null;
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
    if (state.best === null || state.game.score > state.best) {
      state.best = state.game.score;
      saveBest();
    }
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const width = Math.round(W * dpr);
    const height = Math.round(H * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function drawBackground() {
    const background = ctx.createLinearGradient(0, 0, 0, H);
    background.addColorStop(0, '#100b22');
    background.addColorStop(0.55, '#171031');
    background.addColorStop(1, '#08060f');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(360, 260, 20, 360, 260, 340);
    glow.addColorStop(0, 'rgba(177, 151, 252, 0.09)');
    glow.addColorStop(1, 'rgba(177, 151, 252, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    for (let index = 0; index < 45; index += 1) {
      const x = (index * 137 + 29) % W;
      const y = (index * 73 + 17) % H;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.08 + (index % 4) * 0.025})`;
      ctx.fillRect(x, y, index % 8 === 0 ? 2 : 1, index % 8 === 0 ? 2 : 1);
    }
  }

  function drawBubble(x, y, color, radius, alpha) {
    const palette = PALETTE[color] || PALETTE[0];
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, radius * 2.2);
    glow.addColorStop(0, `${palette.base}33`);
    glow.addColorStop(1, `${palette.base}00`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius * 2.2, 0, Math.PI * 2);
    ctx.fill();

    const gradient = ctx.createRadialGradient(x - radius * 0.35, y - radius * 0.35, 2, x, y, radius);
    gradient.addColorStop(0, palette.light);
    gradient.addColorStop(0.45, palette.base);
    gradient.addColorStop(1, palette.dark);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(x - radius * 0.35, y - radius * 0.35, radius * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(13, 20, 38, 0.65)';
    ctx.font = `900 ${Math.round(radius * 0.8)}px "Trebuchet MS", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SYMBOLS[color] || SYMBOLS[0], x, y + 1);
    ctx.restore();
  }

  function drawBoard() {
    const boardH = Core.ROWS * Core.ROW_H;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.roundRect(Core.BOARD_X - 12, Core.BOARD_TOP - 12, Core.BOARD_W + 24, boardH + 34, 18);
    ctx.fill();
    ctx.fillStyle = 'rgba(9, 7, 20, 0.92)';
    ctx.beginPath();
    ctx.roundRect(Core.BOARD_X - 8, Core.BOARD_TOP - 8, Core.BOARD_W + 16, boardH + 26, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(177, 151, 252, 0.34)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let row = 0; row < Core.ROWS; row += 1) {
      ctx.beginPath();
      ctx.moveTo(Core.BOARD_X, Core.cellY(row));
      ctx.lineTo(Core.BOARD_X + Core.BOARD_W, Core.cellY(row));
      ctx.stroke();
    }

    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let col = 0; col < Core.COLS; col += 1) {
        const color = state.game.grid[row][col];
        if (color !== null) {
          drawBubble(Core.cellX(row, col), Core.cellY(row), color, Core.BUBBLE_R);
        }
      }
    }

    const dangerY = Core.cellY(Core.ROWS - 1);
    ctx.strokeStyle = 'rgba(255, 107, 107, 0.55)';
    ctx.setLineDash([6, 7]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Core.BOARD_X, dangerY);
    ctx.lineTo(Core.BOARD_X + Core.BOARD_W, dangerY);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function aimSegments() {
    const segments = [];
    let x = Core.SHOOTER_X;
    let y = Core.SHOOTER_Y;
    let vx = Math.cos(state.game.angle);
    let vy = Math.sin(state.game.angle);
    let travel = 0;
    segments.push([x, y]);
    while (travel < 190) {
      x += vx * 12;
      y += vy * 12;
      travel += 12;
      if (x < Core.BOARD_X + Core.BUBBLE_R) {
        x = Core.BOARD_X + Core.BUBBLE_R;
        vx = Math.abs(vx);
      } else if (x > Core.BOARD_X + Core.BOARD_W - Core.BUBBLE_R) {
        x = Core.BOARD_X + Core.BOARD_W - Core.BUBBLE_R;
        vx = -Math.abs(vx);
      }
      if (y < Core.BOARD_TOP + Core.BUBBLE_R) {
        segments.push([x, y]);
        break;
      }
      segments.push([x, y]);
    }
    return segments;
  }

  function drawAim() {
    const segments = aimSegments();
    ctx.strokeStyle = 'rgba(209, 249, 255, 0.4)';
    ctx.lineWidth = 2;
    ctx.setLineDash([9, 8]);
    ctx.beginPath();
    segments.forEach(([x, y], index) => {
      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const end = segments[segments.length - 1];
    ctx.strokeStyle = 'rgba(209, 249, 255, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(end[0], end[1], 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawShooter() {
    const angle = state.game.angle;
    const muzzleX = Core.SHOOTER_X + Math.cos(angle) * (Core.BUBBLE_R + 10);
    const muzzleY = Core.SHOOTER_Y + Math.sin(angle) * (Core.BUBBLE_R + 10);

    ctx.strokeStyle = 'rgba(177, 151, 252, 0.5)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(Core.SHOOTER_X, Core.SHOOTER_Y);
    ctx.lineTo(muzzleX, muzzleY);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.roundRect(Core.SHOOTER_X - 42, Core.SHOOTER_Y + 8, 84, 24, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(209, 249, 255, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawBubble(muzzleX, muzzleY, state.game.current, Core.BUBBLE_R);
  }

  function drawNext() {
    const x = 642;
    const y = 540;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.beginPath();
    ctx.roundRect(x - 36, y - 36, 72, 96, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(247, 241, 227, 0.5)';
    ctx.font = '800 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t('puzzle.next'), x, y - 20);
    drawBubble(x, y + 20, state.game.next, Core.BUBBLE_R - 2);
  }

  function drawProjectile() {
    if (!state.game.projectile) {
      return;
    }
    const projectile = state.game.projectile;
    drawBubble(projectile.x, projectile.y, projectile.color, Core.BUBBLE_R);
  }

  function drawEffects() {
    state.particles.forEach((particle) => {
      const alpha = Math.max(0, particle.life / particle.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    state.popups.forEach((popup) => {
      const alpha = Math.max(0, popup.life / popup.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#fff1b8';
      ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawBanner() {
    if (!state.banner) {
      return;
    }
    const now = performance.now();
    if (now >= state.banner.until) {
      state.banner = null;
      return;
    }
    const remaining = state.banner.until - now;
    ctx.globalAlpha = Math.min(1, remaining / 220);
    const width = 340;
    const height = 86;
    const x = (W - width) / 2;
    const y = 250;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(8, 6, 20, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 107, 107, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f7f1e3';
    ctx.font = '900 32px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 34);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.9)';
    ctx.font = '800 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 63);
    ctx.globalAlpha = 1;
  }

  function draw() {
    const now = performance.now();
    drawBackground();
    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 260) * 5;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawBoard();
    drawAim();
    drawProjectile();
    drawShooter();
    drawNext();
    drawEffects();
    drawBanner();
    ctx.restore();
  }

  function spawnBurst(x, y, color, count, speedMax) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 25 + Math.random() * (speedMax || 90);
      const life = 0.3 + Math.random() * 0.3;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: 0.65,
        color,
        size: 2 + Math.random() * 3.5
      });
    }
  }

  function spawnPopup(x, y, text) {
    state.popups.push({
      x,
      y: y - 10,
      text,
      life: 0.9,
      maxLife: 0.9
    });
  }

  function updateEffects(dt) {
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 140 * dt;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.popups.forEach((popup) => {
      popup.y -= 24 * dt;
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
    if (state.banner && performance.now() >= state.banner.until) {
      state.banner = null;
    }
  }

  function setStatus(key, values, seconds) {
    const now = performance.now();
    state.status = {
      key,
      values: values || {},
      until: seconds ? now + seconds * 1000 : 0
    };
  }

  function statusMessage() {
    const game = state.game;
    const now = performance.now();
    if (state.status && (!state.status.until || now < state.status.until)) {
      return format(t(state.status.key), state.status.values);
    }
    state.status = null;
    if (game.phase === 'ready') {
      return t('puzzle.readyStatus');
    }
    if (game.phase === 'lost') {
      return t('puzzle.lostStatus');
    }
    return format(t('puzzle.playingStatus'), {
      score: game.score,
      drop: Math.max(1, Core.DESCEND_EVERY - game.shotsSinceDrop)
    });
  }

  function renderStatus() {
    statusDot.className = `puzzle-bobble-status-dot ${state.game.phase}`;
    statusText.textContent = statusMessage();
  }

  function renderButtons() {
    const playing = state.game.phase === 'playing';
    leftButton.disabled = !playing;
    rightButton.disabled = !playing;
    shootButton.disabled = !playing || Boolean(state.game.projectile);
  }

  function renderSlot(element, color, isCurrent) {
    element.className = 'puzzle-bobble-slot';
    if (color === undefined || color === null) {
      element.classList.add('is-empty');
      element.textContent = '';
      element.setAttribute('aria-label', t('puzzle.slotEmpty'));
      return;
    }
    element.classList.add(`color-${color}`);
    element.textContent = SYMBOLS[color];
    element.setAttribute('aria-label', `${isCurrent ? t('puzzle.now') : t('puzzle.next')}: ${color + 1}`);
  }

  function updateHUD() {
    const game = state.game;
    const counts = Core.counts(game);
    scoreEl.textContent = String(game.score);
    shotsEl.textContent = String(game.shots);
    bestEl.textContent = state.best === null ? '—' : String(state.best);
    dropEl.textContent = format(t('puzzle.dropIn'), { count: counts.shotsUntilDrop });
    const fill = Core.DESCEND_EVERY > 0
      ? Math.min(100, (game.shotsSinceDrop / Core.DESCEND_EVERY) * 100)
      : 0;
    dropFill.style.width = `${fill}%`;
    renderSlot(currentEl, game.phase === 'ready' ? null : game.current, true);
    renderSlot(nextEl, game.phase === 'ready' ? null : game.next, false);
    renderButtons();
    renderStatus();
  }

  function renderOverlay() {
    const game = state.game;
    if (game.phase === 'playing') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    if (game.phase === 'ready') {
      overlayTitle.textContent = t('puzzle.readyTitle');
      overlayText.textContent = t('puzzle.readyText');
      overlayNext.textContent = t('puzzle.startGame');
    } else {
      overlayTitle.textContent = t('puzzle.lostTitle');
      overlayText.textContent = format(t('puzzle.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('puzzle.playAgain');
    }
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function handleEvents(events) {
    if (!events.length) {
      return;
    }
    const now = performance.now();
    let dirty = false;
    let showOverlay = false;
    events.forEach((event) => {
      if (event.type === 'shoot') {
        setStatus('puzzle.shootStatus', {}, 1);
        dirty = true;
      } else if (event.type === 'pop') {
        event.cells.forEach(([row, col]) => {
          spawnBurst(Core.cellX(row, col), Core.cellY(row), PALETTE[event.color].base, 5, 70);
        });
        if (event.cells[0]) {
          spawnPopup(
            Core.cellX(event.cells[0][0], event.cells[0][1]),
            Core.cellY(event.cells[0][0]),
            `+${event.points}`
          );
        }
        setStatus('puzzle.popStatus', { points: event.points }, 1.6);
        dirty = true;
      } else if (event.type === 'drop') {
        event.cells.forEach(([row, col]) => {
          spawnBurst(Core.cellX(row, col), Core.cellY(row), '#ffd166', 5, 80);
        });
        setStatus('puzzle.dropStatus', { count: event.cells.length, points: event.points }, 1.8);
        dirty = true;
      } else if (event.type === 'descend') {
        state.banner = {
          title: t('puzzle.descendBanner'),
          sub: t('puzzle.descendSub'),
          until: now + 1300
        };
        state.shakeUntil = now + 260;
        setStatus('puzzle.descendStatus', {}, 1.8);
        dirty = true;
      } else if (event.type === 'lost') {
        syncBest();
        setStatus('puzzle.lostStatus', {}, 0);
        dirty = true;
        showOverlay = true;
      } else if (event.type === 'stick') {
        dirty = true;
      }
    });
    if (dirty) {
      updateHUD();
    }
    if (showOverlay) {
      renderOverlay();
    }
  }

  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.25);
    state.lastTime = now;
    if (state.game.phase === 'playing') {
      state.accumulator += delta;
      let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 120) {
        const events = Core.update(state.game, FIXED_STEP);
        if (events.length) {
          handleEvents(events);
        }
        state.accumulator -= FIXED_STEP;
        steps += 1;
      }
      if (steps >= 120) {
        state.accumulator = 0;
      }
    }
    state.hudTimer += delta;
    if (state.hudTimer >= 0.1) {
      state.hudTimer = 0;
      updateHUD();
    }
    updateEffects(delta);
    draw();
    window.requestAnimationFrame(frame);
  }

  function startGame() {
    state.game = Core.create();
    Core.start(state.game);
    state.status = null;
    state.particles = [];
    state.popups = [];
    state.banner = null;
    state.shakeUntil = 0;
    state.overlayShown = false;
    state.accumulator = 0;
    state.hudTimer = 0;
    state.lastTime = performance.now();
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function shoot() {
    const result = Core.shoot(state.game);
    if (result.ok) {
      handleEvents(result.events);
      draw();
    }
  }

  leftButton.addEventListener('click', () => {
    Core.aimBy(state.game, -0.08);
    draw();
    canvas.focus({ preventScroll: true });
  });
  rightButton.addEventListener('click', () => {
    Core.aimBy(state.game, 0.08);
    draw();
    canvas.focus({ preventScroll: true });
  });
  shootButton.addEventListener('click', () => {
    shoot();
    canvas.focus({ preventScroll: true });
  });
  newButton.addEventListener('click', startGame);
  overlayNext.addEventListener('click', startGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    if (event.key === 'r' || event.key === 'R') {
      event.preventDefault();
      startGame();
      return;
    }
    if (state.game.phase !== 'playing') {
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      event.preventDefault();
      Core.aimBy(state.game, -0.07);
      draw();
    } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      event.preventDefault();
      Core.aimBy(state.game, 0.07);
      draw();
    } else if (event.key === ' ' || event.key === 'Enter') {
      if (target && target.closest && target.closest('button, a')) {
        return;
      }
      event.preventDefault();
      shoot();
    }
  });

  function pointerAim(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) {
      return;
    }
    const x = ((event.clientX - rect.left) / rect.width) * W;
    const y = ((event.clientY - rect.top) / rect.height) * H;
    Core.setAim(state.game, Math.atan2(y - Core.SHOOTER_Y, x - Core.SHOOTER_X));
  }

  canvas.addEventListener('pointermove', (event) => {
    if (state.game.phase !== 'playing') {
      return;
    }
    pointerAim(event);
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (state.game.phase !== 'playing') {
      return;
    }
    event.preventDefault();
    pointerAim(event);
    canvas.focus({ preventScroll: true });
  });

  document.addEventListener('languagechange', () => {
    const active = document.activeElement;
    updateHUD();
    renderOverlay();
    if (active && active.id === 'lang-toggle') {
      if (state.game.phase === 'playing') {
        canvas.focus({ preventScroll: true });
      } else {
        overlayNext.focus({ preventScroll: true });
      }
    }
  });

  window.addEventListener('resize', setupCanvas);

  setupCanvas();
  updateHUD();
  renderOverlay();
  window.requestAnimationFrame(frame);

  window.PuzzleBobbleGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
