(function () {
  const Core = window.DotsCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('dots-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('dots-overlay');
  const overlayTitle = document.getElementById('dots-overlay-title');
  const overlayText = document.getElementById('dots-overlay-text');
  const overlayNext = document.getElementById('dots-overlay-next');
  const statusDot = document.getElementById('dots-status-dot');
  const statusText = document.getElementById('dots-status-text');
  const bestEl = document.getElementById('dots-best');
  const playerEl = document.getElementById('dots-player');
  const aiEl = document.getElementById('dots-ai');
  const leftEl = document.getElementById('dots-left');
  const newButton = document.getElementById('dots-new');

  const STORAGE_KEY = 'wlmg-dots-best';
  const W = 600;
  const H = 600;
  const ORIGIN = 90;
  const CELL = 105;
  const PLAYER_COLOR = '#65e5ef';
  const AI_COLOR = '#f6d365';

  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    hover: null,
    aiTimer: null,
    dpr: 1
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
    if (state.core.scores.player > (state.best === null ? 0 : state.best)) {
      state.best = state.core.scores.player;
      saveBest();
    }
  }

  function edgeOwner(edge) {
    return edge.type === 'h'
      ? state.core.h[edge.row][edge.col]
      : state.core.v[edge.row][edge.col];
  }

  function edgePoints(edge) {
    if (edge.type === 'h') {
      return {
        x1: ORIGIN + edge.col * CELL,
        y1: ORIGIN + edge.row * CELL,
        x2: ORIGIN + (edge.col + 1) * CELL,
        y2: ORIGIN + edge.row * CELL
      };
    }
    return {
      x1: ORIGIN + edge.col * CELL,
      y1: ORIGIN + edge.row * CELL,
      x2: ORIGIN + edge.col * CELL,
      y2: ORIGIN + (edge.row + 1) * CELL
    };
  }

  function boxRect(row, col) {
    return {
      x: ORIGIN + col * CELL,
      y: ORIGIN + row * CELL,
      w: CELL,
      h: CELL
    };
  }

  function statusMessage() {
    const scores = state.core.scores;
    if (state.core.phase === 'over') {
      if (scores.player > scores.ai) {
        return format(t('dots.wonStatus'), { player: scores.player, ai: scores.ai });
      }
      if (scores.player < scores.ai) {
        return format(t('dots.lostStatus'), { player: scores.player, ai: scores.ai });
      }
      return format(t('dots.drawStatus'), { player: scores.player, ai: scores.ai });
    }
    if (state.core.turn === Core.AI) {
      return t('dots.aiStatus');
    }
    return format(t('dots.runningStatus'), { player: scores.player, ai: scores.ai });
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    playerEl.textContent = String(counts.player);
    aiEl.textContent = String(counts.ai);
    leftEl.textContent = String(counts.boxesLeft);
    bestEl.textContent = format(t('dots.bestLine'), {
      best: state.best === null ? '—' : state.best
    });
    statusText.textContent = statusMessage();
    const turnClass = state.core.phase === 'over'
      ? 'over'
      : (state.core.turn === Core.AI ? 'ai' : 'player');
    statusDot.className = `dots-status-dot ${turnClass}`;
    canvas.setAttribute('aria-busy', state.core.phase === 'over' ? 'true' : 'false');
  }

  function renderOverlay() {
    if (state.core.phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    const scores = state.core.scores;
    if (scores.player > scores.ai) {
      overlayTitle.textContent = t('dots.wonTitle');
    } else if (scores.player < scores.ai) {
      overlayTitle.textContent = t('dots.lostTitle');
    } else {
      overlayTitle.textContent = t('dots.drawTitle');
    }
    overlayText.textContent = format(t('dots.overText'), {
      player: scores.player,
      ai: scores.ai,
      best: state.best === null ? '—' : state.best
    });
    overlayNext.textContent = t('dots.playAgain');
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function clearAiTimer() {
    if (state.aiTimer !== null) {
      window.clearTimeout(state.aiTimer);
      state.aiTimer = null;
    }
  }

  function scheduleAi() {
    clearAiTimer();
    if (state.core.phase === 'playing' && state.core.turn === Core.AI) {
      state.aiTimer = window.setTimeout(runAi, 430);
    }
  }

  function processResult(result) {
    if (result.over) {
      syncBest();
    }
    updateHUD();
    renderOverlay();
    draw();
    if (state.core.phase === 'playing' && state.core.turn === Core.AI) {
      scheduleAi();
    } else {
      clearAiTimer();
    }
  }

  function runAi() {
    state.aiTimer = null;
    if (state.core.phase !== 'playing' || state.core.turn !== Core.AI) {
      return;
    }
    const result = Core.aiMove(state.core);
    if (!result.ok && result.error === 'noMoves') {
      updateHUD();
      renderOverlay();
      draw();
      return;
    }
    processResult(result);
  }

  function playEdge(edge) {
    if (state.core.phase !== 'playing' || state.core.turn !== Core.PLAYER) {
      return;
    }
    const result = Core.play(state.core, edge.type, edge.row, edge.col);
    if (!result.ok) {
      return;
    }
    state.hover = null;
    processResult(result);
  }

  function newGame() {
    clearAiTimer();
    state.core = Core.create();
    state.overlayShown = false;
    state.hover = null;
    updateHUD();
    renderOverlay();
    draw();
  }

  function distanceToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    if (dx === 0 && dy === 0) {
      return Math.hypot(px - x1, py - y1);
    }
    const tValue = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
    const x = x1 + tValue * dx;
    const y = y1 + tValue * dy;
    return Math.hypot(px - x, py - y);
  }

  function findEdge(x, y) {
    if (state.core.phase !== 'playing' || state.core.turn !== Core.PLAYER) {
      return null;
    }
    let best = null;
    let bestDistance = 18;
    Core.ALL_EDGES.forEach((edge) => {
      if (edgeOwner(edge) !== 0) {
        return;
      }
      const points = edgePoints(edge);
      const distance = distanceToSegment(x, y, points.x1, points.y1, points.x2, points.y2);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = edge;
      }
    });
    return best;
  }

  function eventPoint(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return { x: -1, y: -1 };
    }
    return {
      x: (event.clientX - rect.left) * (W / rect.width),
      y: (event.clientY - rect.top) * (H / rect.height)
    };
  }

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b201a');
    bg.addColorStop(0.55, '#071611');
    bg.addColorStop(1, '#030b08');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 380);
    glow.addColorStop(0, 'rgba(101, 229, 239, 0.08)');
    glow.addColorStop(1, 'rgba(101, 229, 239, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(247, 241, 227, 0.05)';
    ctx.lineWidth = 1;
    for (let x = ORIGIN; x <= ORIGIN + 4 * CELL; x += CELL) {
      ctx.beginPath();
      ctx.moveTo(x, ORIGIN);
      ctx.lineTo(x, ORIGIN + 4 * CELL);
      ctx.stroke();
    }
    for (let y = ORIGIN; y <= ORIGIN + 4 * CELL; y += CELL) {
      ctx.beginPath();
      ctx.moveTo(ORIGIN, y);
      ctx.lineTo(ORIGIN + 4 * CELL, y);
      ctx.stroke();
    }
  }

  function drawBoxes() {
    for (let row = 0; row < Core.BOXES; row += 1) {
      for (let col = 0; col < Core.BOXES; col += 1) {
        const owner = state.core.boxes[row][col];
        if (owner === 0) {
          continue;
        }
        const rect = boxRect(row, col);
        const color = owner === Core.PLAYER ? PLAYER_COLOR : AI_COLOR;
        ctx.fillStyle = owner === Core.PLAYER
          ? 'rgba(101, 229, 239, 0.13)'
          : 'rgba(246, 211, 101, 0.13)';
        ctx.fillRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.35;
        ctx.strokeRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);
        ctx.globalAlpha = 1;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(rect.x + rect.w / 2, rect.y + rect.h / 2, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawEdges() {
    Core.ALL_EDGES.forEach((edge) => {
      const points = edgePoints(edge);
      const owner = edgeOwner(edge);
      if (owner === 0) {
        ctx.strokeStyle = 'rgba(247, 241, 227, 0.15)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(points.x1, points.y1);
        ctx.lineTo(points.x2, points.y2);
        ctx.stroke();
        return;
      }
      ctx.strokeStyle = owner === Core.PLAYER ? PLAYER_COLOR : AI_COLOR;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(points.x1, points.y1);
      ctx.lineTo(points.x2, points.y2);
      ctx.stroke();
    });

    if (state.hover) {
      const points = edgePoints(state.hover);
      ctx.strokeStyle = '#c7f36b';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(points.x1, points.y1);
      ctx.lineTo(points.x2, points.y2);
      ctx.stroke();
    }

    if (state.core.lastEdge) {
      const edge = state.core.lastEdge;
      const points = edgePoints(edge);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(points.x1, points.y1);
      ctx.lineTo(points.x2, points.y2);
      ctx.stroke();
    }
  }

  function drawDots() {
    for (let row = 0; row < Core.DOTS; row += 1) {
      for (let col = 0; col < Core.DOTS; col += 1) {
        const x = ORIGIN + col * CELL;
        const y = ORIGIN + row * CELL;
        ctx.fillStyle = 'rgba(247, 241, 227, 0.9)';
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(7, 22, 17, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    drawBoxes();
    drawEdges();
    drawDots();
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

  canvas.addEventListener('pointermove', (event) => {
    const point = eventPoint(event);
    state.hover = findEdge(point.x, point.y);
    canvas.style.cursor = state.hover ? 'pointer' : 'default';
    draw();
  });

  canvas.addEventListener('pointerleave', () => {
    state.hover = null;
    canvas.style.cursor = 'default';
    draw();
  });

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const point = eventPoint(event);
    const edge = findEdge(point.x, point.y);
    if (edge) {
      playEdge(edge);
    }
  });

  newButton.addEventListener('click', newGame);
  overlayNext.addEventListener('click', newGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    if (event.key.toLowerCase() === 'r' && !event.repeat) {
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

  setupCanvas();
  updateHUD();
  renderOverlay();
})();
