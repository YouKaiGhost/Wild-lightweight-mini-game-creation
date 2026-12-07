(function () {
  const Core = window.PuyoPuyoCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('puyo-puyo-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('puyo-puyo-overlay');
  const overlayTitle = document.getElementById('puyo-puyo-overlay-title');
  const overlayText = document.getElementById('puyo-puyo-overlay-text');
  const overlayNext = document.getElementById('puyo-puyo-overlay-next');
  const statusDot = document.getElementById('puyo-puyo-status-dot');
  const statusText = document.getElementById('puyo-puyo-status-text');
  const scoreEl = document.getElementById('puyo-puyo-score');
  const chainEl = document.getElementById('puyo-puyo-chain');
  const levelEl = document.getElementById('puyo-puyo-level');
  const bestEl = document.getElementById('puyo-puyo-best');
  const nextEl = document.getElementById('puyo-puyo-next');
  const leftButton = document.getElementById('puyo-puyo-left');
  const rightButton = document.getElementById('puyo-puyo-right');
  const rotateButton = document.getElementById('puyo-puyo-rotate');
  const downButton = document.getElementById('puyo-puyo-down');
  const dropButton = document.getElementById('puyo-puyo-drop');
  const newButton = document.getElementById('puyo-puyo-new');

  const W = 720;
  const H = 640;
  const CELL = 40;
  const BOARD_X = 150;
  const BOARD_Y = 70;
  const FIXED_STEP = 1 / 120;
  const STORAGE_KEY = 'wlmg-puyo-puyo-best';
  const SYMBOLS = ['●', '▲', '■', '◆'];
  const PALETTE = [
    { base: '#ff6b6b', light: '#ffa0a0', dark: '#c94b4b' },
    { base: '#ffd166', light: '#ffe3a0', dark: '#c9a13c' },
    { base: '#8ce99a', light: '#b9f2c2', dark: '#5fb36d' },
    { base: '#65e5ef', light: '#a6f3f8', dark: '#3399a3' }
  ];
  const PARTICLE_COLORS = PALETTE.map((color) => color.base);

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

  function roundRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
  }

  function cellX(col) {
    return BOARD_X + col * CELL;
  }

  function cellY(row) {
    return BOARD_Y + row * CELL;
  }

  function drawBackground() {
    const background = ctx.createLinearGradient(0, 0, 0, H);
    background.addColorStop(0, '#120d1e');
    background.addColorStop(0.52, '#19122d');
    background.addColorStop(1, '#08060f');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, W, H);

    const glows = [
      [80, 100, 270, 'rgba(255, 107, 107, 0.09)'],
      [650, 110, 250, 'rgba(255, 209, 102, 0.07)'],
      [110, 560, 260, 'rgba(140, 233, 154, 0.07)'],
      [650, 540, 280, 'rgba(101, 229, 239, 0.08)']
    ];
    glows.forEach(([x, y, radius, color]) => {
      const glow = ctx.createRadialGradient(x, y, 20, x, y, radius);
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
    });

    for (let index = 0; index < 56; index += 1) {
      const x = (index * 137 + 29) % W;
      const y = (index * 83 + 17) % H;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.07 + (index % 5) * 0.025})`;
      ctx.fillRect(x, y, index % 9 === 0 ? 2 : 1, index % 9 === 0 ? 2 : 1);
    }
  }

  function drawPuyo(cx, cy, radius, colorIndex, alpha) {
    const color = PALETTE[colorIndex] || PALETTE[0];
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius * 2.1);
    glow.addColorStop(0, `${color.base}30`);
    glow.addColorStop(1, `${color.base}00`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 2.1, 0, Math.PI * 2);
    ctx.fill();

    const gradient = ctx.createRadialGradient(
      cx - radius * 0.35,
      cy - radius * 0.38,
      2,
      cx,
      cy,
      radius
    );
    gradient.addColorStop(0, color.light);
    gradient.addColorStop(0.45, color.base);
    gradient.addColorStop(1, color.dark);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(cx - radius * 0.36, cy - radius * 0.4, radius * 0.22, 0, Math.PI * 2);
    ctx.fill();

    const eyeOffset = radius * 0.3;
    const eyeY = cy - radius * 0.1;
    [-1, 1].forEach((side) => {
      ctx.fillStyle = '#fdf8ee';
      ctx.beginPath();
      ctx.arc(cx + side * eyeOffset, eyeY, radius * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#241d2c';
      ctx.beginPath();
      ctx.arc(cx + side * eyeOffset + radius * 0.03, eyeY + radius * 0.04, radius * 0.09, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawGhost(cx, cy, radius, colorIndex) {
    const color = PALETTE[colorIndex] || PALETTE[0];
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = `${color.base}99`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = `${color.base}14`;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBoard() {
    const boardW = Core.COLS * CELL;
    const boardH = Core.ROWS * CELL;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    roundRect(BOARD_X - 12, BOARD_Y - 12, boardW + 24, boardH + 24, 20);
    ctx.fill();
    ctx.fillStyle = 'rgba(10, 7, 22, 0.92)';
    roundRect(BOARD_X - 8, BOARD_Y - 8, boardW + 16, boardH + 16, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(177, 151, 252, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (let col = 0; col < Core.COLS; col += 1) {
      for (let row = 0; row < Core.ROWS; row += 1) {
        const x = cellX(col) + 2;
        const y = cellY(row) + 2;
        roundRect(x, y, CELL - 4, CELL - 4, 8);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.lineWidth = 1;
        ctx.stroke();
        const color = state.game.grid[col][row];
        if (color !== null) {
          drawPuyo(cellX(col) + CELL / 2, cellY(row) + CELL / 2, CELL * 0.42, color);
        }
      }
    }

    const ghost = Core.ghostRow(state.game);
    if (state.game.piece && ghost !== null) {
      const ghostPiece = { ...state.game.piece, row: ghost };
      Core.cellsFor(ghostPiece).forEach(({ col, row, color }) => {
        drawGhost(cellX(col) + CELL / 2, cellY(row) + CELL / 2, CELL * 0.4, color);
      });
    }

    if (state.game.piece) {
      Core.cellsFor(state.game.piece).forEach(({ col, row, color }) => {
        drawPuyo(cellX(col) + CELL / 2, cellY(row) + CELL / 2, CELL * 0.42, color);
      });
    }

    ctx.save();
    ctx.setLineDash([6, 8]);
    ctx.strokeStyle = 'rgba(255, 107, 107, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(BOARD_X, BOARD_Y + CELL - 2);
    ctx.lineTo(BOARD_X + boardW, BOARD_Y + CELL - 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawNext() {
    const x = 530;
    const y = 112;
    const width = 150;
    const height = 238;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    roundRect(x, y, width, height, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(177, 151, 252, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(247, 241, 227, 0.58)';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t('puyo.next'), x + width / 2, y + 24);
    const pair = state.game.next;
    drawPuyo(x + width / 2, y + 92, 29, pair[0] === undefined ? 0 : pair[0], pair[0] === undefined ? 0.16 : 1);
    drawPuyo(x + width / 2, y + 158, 29, pair[1] === undefined ? 1 : pair[1], pair[1] === undefined ? 0.16 : 1);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 20, y + 206);
    ctx.lineTo(x + width - 20, y + 206);
    ctx.stroke();
    ctx.fillStyle = 'rgba(247, 241, 227, 0.45)';
    ctx.font = '800 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('puyo.pair'), x + width / 2, y + 220);
  }

  function drawDecor() {
    ctx.fillStyle = 'rgba(247, 241, 227, 0.4)';
    ctx.font = '800 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t('puyo.level'), 78, 155);
    ctx.fillStyle = 'rgba(247, 241, 227, 0.86)';
    ctx.font = '900 30px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(String(state.game.level), 78, 188);

    ctx.fillStyle = 'rgba(247, 241, 227, 0.4)';
    ctx.font = '800 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('puyo.bestChain'), 78, 260);
    ctx.fillStyle = 'rgba(247, 241, 227, 0.86)';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(String(state.game.bestChain), 78, 292);

    [0, 1, 2].forEach((index) => {
      drawPuyo(66, 370 + index * 58, 18, index % Core.COLORS, 0.2);
    });
    ctx.fillStyle = 'rgba(247, 241, 227, 0.28)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    for (let index = 0; index < 4; index += 1) {
      drawPuyo(112, 370 + index * 44, 10, index, 0.16);
    }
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
    const width = 330;
    const height = 86;
    const x = (W - width) / 2;
    const y = 275;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(10, 7, 22, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.62)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f7f1e3';
    ctx.font = '900 30px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 34);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.92)';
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
    drawNext();
    drawDecor();
    drawEffects();
    drawBanner();
    ctx.restore();
  }

  function spawnBurst(x, y, color, count, speedMax) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 25 + Math.random() * (speedMax || 95);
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
      y: y - 8,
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
      return t('puyo.readyStatus');
    }
    if (game.phase === 'lost') {
      return t('puyo.lostStatus');
    }
    return format(t('puyo.playingStatus'), {
      score: game.score,
      level: game.level,
      chain: game.bestChain
    });
  }

  function renderStatus() {
    statusDot.className = `puyo-puyo-status-dot ${state.game.phase}`;
    statusText.textContent = statusMessage();
  }

  function renderButtons() {
    const playing = state.game.phase === 'playing';
    leftButton.disabled = !playing;
    rightButton.disabled = !playing;
    rotateButton.disabled = !playing;
    downButton.disabled = !playing;
    dropButton.disabled = !playing;
  }

  function ensureNextSlots() {
    while (nextEl.children.length < 2) {
      const slot = document.createElement('span');
      slot.className = 'puyo-puyo-next-slot is-empty';
      slot.setAttribute('role', 'listitem');
      nextEl.appendChild(slot);
    }
    while (nextEl.children.length > 2) {
      nextEl.removeChild(nextEl.lastElementChild);
    }
  }

  function renderNext() {
    ensureNextSlots();
    const next = state.game.next;
    Array.from(nextEl.children).forEach((slot, index) => {
      const color = next[index];
      slot.className = 'puyo-puyo-next-slot';
      if (color === undefined) {
        slot.classList.add('is-empty');
        slot.textContent = '';
        slot.setAttribute('aria-label', t('puyo.nextEmpty'));
        return;
      }
      slot.classList.add(`color-${color}`);
      slot.textContent = SYMBOLS[color];
      slot.setAttribute('aria-label', `${t('puyo.next')}: ${color + 1}`);
    });
  }

  function updateHUD() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    chainEl.textContent = String(game.bestChain);
    levelEl.textContent = String(game.level);
    bestEl.textContent = state.best === null
      ? t('puyo.bestNone')
      : format(t('puyo.bestLine'), { best: state.best });
    renderNext();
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
      overlayTitle.textContent = t('puyo.readyTitle');
      overlayText.textContent = t('puyo.readyText');
      overlayNext.textContent = t('puyo.startGame');
    } else {
      overlayTitle.textContent = t('puyo.lostTitle');
      overlayText.textContent = format(t('puyo.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('puyo.playAgain');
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
      if (event.type === 'clear') {
        event.cells.forEach(({ col, row, color }) => {
          const x = cellX(col) + CELL / 2;
          const y = cellY(row) + CELL / 2;
          spawnBurst(x, y, PARTICLE_COLORS[color], 5, 70);
        });
        const center = event.cells[0];
        if (center) {
          spawnPopup(
            cellX(center.col) + CELL / 2,
            cellY(center.row) + CELL / 2,
            `+${event.points}`
          );
        }
        if (event.chain > 1) {
          state.banner = {
            title: format(t('puyo.chainBanner'), { chain: event.chain }),
            sub: format(t('puyo.chainSub'), { points: event.points }),
            until: now + 1200
          };
          setStatus('puyo.chainStatus', { chain: event.chain, points: event.points }, 2);
        } else {
          setStatus('puyo.clearStatus', {
            count: event.cells.length,
            points: event.points
          }, 1.6);
        }
        dirty = true;
      } else if (event.type === 'level') {
        state.banner = {
          title: format(t('puyo.levelBanner'), { level: event.level }),
          sub: t('puyo.levelSub'),
          until: now + 1400
        };
        setStatus('puyo.levelStatus', { level: event.level }, 2);
        dirty = true;
      } else if (event.type === 'spawn' || event.type === 'lock') {
        dirty = true;
      } else if (event.type === 'lost') {
        syncBest();
        state.shakeUntil = now + 280;
        setStatus('puyo.lostStatus', {}, 0);
        setSoftDrop(false);
        dirty = true;
        showOverlay = true;
      }
    });
    if (dirty) {
      updateHUD();
    }
    if (showOverlay) {
      renderOverlay();
    }
  }

  function setSoftDrop(active) {
    Core.setSoftDrop(state.game, active);
  }

  function move(delta) {
    Core.movePiece(state.game, delta);
    draw();
  }

  function rotate() {
    Core.rotatePiece(state.game, 1);
    draw();
  }

  function hardDrop() {
    const result = Core.hardDrop(state.game);
    if (result.ok) {
      handleEvents(result.events);
      draw();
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

  leftButton.addEventListener('click', () => move(-1));
  rightButton.addEventListener('click', () => move(1));
  rotateButton.addEventListener('click', () => rotate());
  dropButton.addEventListener('click', () => hardDrop());

  downButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    setSoftDrop(true);
    canvas.focus({ preventScroll: true });
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => {
    downButton.addEventListener(name, () => setSoftDrop(false));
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
      move(-1);
    } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      event.preventDefault();
      move(1);
    } else if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W' || event.key === 'x' || event.key === 'X') {
      event.preventDefault();
      if (!event.repeat) {
        rotate();
      }
    } else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') {
      event.preventDefault();
      setSoftDrop(true);
    } else if (event.key === ' ' || event.key === 'Enter') {
      if (target && target.closest && target.closest('button, a')) {
        return;
      }
      event.preventDefault();
      hardDrop();
    }
  });

  document.addEventListener('keyup', (event) => {
    if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') {
      setSoftDrop(false);
    }
  });

  window.addEventListener('blur', () => setSoftDrop(false));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      setSoftDrop(false);
    }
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

  window.PuyoPuyoGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
