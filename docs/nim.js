(function () {
  const Core = window.NimCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('nim-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('nim-overlay');
  const overlayTitle = document.getElementById('nim-overlay-title');
  const overlayText = document.getElementById('nim-overlay-text');
  const overlayNext = document.getElementById('nim-overlay-next');
  const statusDot = document.getElementById('nim-status-dot');
  const statusText = document.getElementById('nim-status-text');
  const scoreEl = document.getElementById('nim-score');
  const takenEl = document.getElementById('nim-taken');
  const bestEl = document.getElementById('nim-best');
  const pilesEl = document.getElementById('nim-piles');
  const takesEl = document.getElementById('nim-takes');
  const takeLabel = document.getElementById('nim-take-label');
  const modeNormal = document.getElementById('nim-mode-normal');
  const modeMisere = document.getElementById('nim-mode-misere');
  const newButton = document.getElementById('nim-new');

  const STORAGE_KEY = 'wlmg-nim-best';
  const W = 720;
  const H = 440;
  const PILE_X = [180, 360, 540];
  const BASE_Y = 372;
  const TOKEN_R = 16;
  const TOKEN_STEP = 34;

  const state = {
    core: Core.create('normal'),
    best: loadBest(),
    overlayShown: false,
    selected: -1,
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
    if (state.core.score > (state.best === null ? 0 : state.best)) {
      state.best = state.core.score;
      saveBest();
    }
  }

  function statusMessage() {
    if (state.core.phase === 'over') {
      return state.core.winner === 'player' ? t('nim.wonStatus') : t('nim.lostStatus');
    }
    if (state.core.turn === 'ai') {
      return t('nim.aiStatus');
    }
    if (state.selected >= 0) {
      return format(t('nim.selectedStatus'), {
        pile: state.selected + 1,
        count: state.core.piles[state.selected]
      });
    }
    return format(t('nim.runningStatus'), { total: Core.counts(state.core).total });
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    scoreEl.textContent = String(state.core.score);
    takenEl.textContent = String(counts.takenPlayer);
    bestEl.textContent = state.best === null ? '—' : String(state.best);
    statusText.textContent = statusMessage();
    const turnClass = state.core.phase === 'over'
      ? 'over'
      : (state.core.turn === 'ai' ? 'ai' : 'player');
    statusDot.className = `nim-status-dot ${turnClass}`;
    modeNormal.classList.toggle('is-active', state.core.mode === 'normal');
    modeMisere.classList.toggle('is-active', state.core.mode === 'misere');
    modeNormal.setAttribute('aria-pressed', state.core.mode === 'normal' ? 'true' : 'false');
    modeMisere.setAttribute('aria-pressed', state.core.mode === 'misere' ? 'true' : 'false');
    canvas.setAttribute('aria-busy', state.core.phase === 'over' ? 'true' : 'false');
  }

  function renderPiles() {
    pilesEl.innerHTML = '';
    const active = state.core.phase === 'playing' && state.core.turn === 'player';
    state.core.piles.forEach((count, pile) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `nim-pile${state.selected === pile ? ' is-selected' : ''}`;
      button.disabled = !active || count === 0;
      button.textContent = format(t('nim.pileButton'), { pile: pile + 1, count });
      button.addEventListener('click', () => selectPile(pile));
      pilesEl.appendChild(button);
    });
  }

  function renderTakes() {
    takesEl.innerHTML = '';
    const active = state.core.phase === 'playing'
      && state.core.turn === 'player'
      && state.selected >= 0
      && state.core.piles[state.selected] > 0;
    takeLabel.classList.toggle('is-hidden', !active);
    if (!active) {
      return;
    }
    const count = state.core.piles[state.selected];
    for (let take = 1; take <= count; take += 1) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'nim-take';
      button.textContent = String(take);
      button.setAttribute('aria-label', format(t('nim.takeButton'), { count: take }));
      button.addEventListener('click', () => play(state.selected, take));
      takesEl.appendChild(button);
    }
  }

  function renderOverlay() {
    if (state.core.phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    overlayTitle.textContent = state.core.winner === 'player'
      ? t('nim.wonTitle')
      : t('nim.lostTitle');
    overlayText.textContent = format(t('nim.overText'), {
      score: state.core.score,
      best: state.best === null ? '—' : state.best
    });
    overlayNext.textContent = t('nim.playAgain');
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
    if (state.core.phase === 'playing' && state.core.turn === 'ai') {
      state.aiTimer = window.setTimeout(runAi, 650);
    }
  }

  function processResult(result) {
    if (state.core.phase === 'over') {
      syncBest();
    }
    updateHUD();
    renderPiles();
    renderTakes();
    renderOverlay();
    draw();
    if (state.core.phase === 'playing' && state.core.turn === 'ai') {
      scheduleAi();
    } else {
      clearAiTimer();
    }
  }

  function runAi() {
    state.aiTimer = null;
    if (state.core.phase !== 'playing' || state.core.turn !== 'ai') {
      return;
    }
    const result = Core.aiMove(state.core);
    processResult(result);
  }

  function selectPile(index) {
    if (state.core.phase !== 'playing' || state.core.turn !== 'player') {
      return;
    }
    if (state.core.piles[index] <= 0) {
      return;
    }
    state.selected = index;
    updateHUD();
    renderPiles();
    renderTakes();
    draw();
  }

  function play(pile, take) {
    const result = Core.play(state.core, pile, take);
    if (!result.ok) {
      return;
    }
    state.selected = -1;
    processResult(result);
  }

  function newGame(mode) {
    clearAiTimer();
    state.core = Core.create(mode || state.core.mode);
    state.overlayShown = false;
    state.selected = -1;
    updateHUD();
    renderPiles();
    renderTakes();
    renderOverlay();
    draw();
  }

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#10251d');
    bg.addColorStop(0.55, '#081610');
    bg.addColorStop(1, '#030a07');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, 230, 60, W / 2, 230, 380);
    glow.addColorStop(0, 'rgba(246, 211, 101, 0.08)');
    glow.addColorStop(1, 'rgba(246, 211, 101, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(4, 12, 9, 0.55)';
    ctx.beginPath();
    ctx.ellipse(W / 2, 402, 620, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawToken(x, y, index) {
    const gradient = ctx.createRadialGradient(x - 5, y - 6, 2, x, y, TOKEN_R + 3);
    gradient.addColorStop(0, '#fff6cc');
    gradient.addColorStop(0.55, '#f6d365');
    gradient.addColorStop(1, '#a8791b');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, TOKEN_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(79, 50, 7, 0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, TOKEN_R - 4, 0.3, Math.PI - 0.6);
    ctx.stroke();
    if (index % 2 === 0) {
      ctx.fillStyle = 'rgba(143, 93, 18, 0.35)';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPiles() {
    state.core.piles.forEach((count, pile) => {
      const x = PILE_X[pile];
      const selected = pile === state.selected;
      if (selected) {
        const top = BASE_Y - (count - 1) * TOKEN_STEP - TOKEN_R - 16;
        ctx.fillStyle = 'rgba(199, 243, 107, 0.06)';
        ctx.strokeStyle = 'rgba(199, 243, 107, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const left = x - 52;
        const right = x + 52;
        const bottom = BASE_Y + 34;
        const radius = 18;
        ctx.moveTo(left + radius, top);
        ctx.arcTo(right, top, right, bottom, radius);
        ctx.arcTo(right, bottom, left, bottom, radius);
        ctx.arcTo(left, bottom, left, top, radius);
        ctx.arcTo(left, top, right, top, radius);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      for (let index = 0; index < count; index += 1) {
        drawToken(x, BASE_Y - index * TOKEN_STEP, index);
      }
      ctx.fillStyle = selected ? '#c7f36b' : 'rgba(247, 241, 227, 0.62)';
      ctx.font = '800 14px "DejaVu Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(pile + 1), x, BASE_Y + 28);
      ctx.fillStyle = 'rgba(247, 241, 227, 0.4)';
      ctx.font = '700 11px "DejaVu Sans", sans-serif';
      ctx.fillText(String(count), x, BASE_Y + 48);
    });
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    drawPiles();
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

  function pileFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return -1;
    }
    const x = (event.clientX - rect.left) * (W / rect.width);
    const y = (event.clientY - rect.top) * (H / rect.height);
    if (y < 120 || y > BASE_Y + 56) {
      return -1;
    }
    let best = -1;
    let bestDistance = 76;
    PILE_X.forEach((pileX, index) => {
      const distance = Math.abs(x - pileX);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    });
    return best;
  }

  canvas.addEventListener('pointermove', (event) => {
    const pile = pileFromEvent(event);
    const selectable = pile >= 0
      && state.core.phase === 'playing'
      && state.core.turn === 'player'
      && state.core.piles[pile] > 0;
    canvas.style.cursor = selectable ? 'pointer' : 'default';
  });

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const pile = pileFromEvent(event);
    if (pile >= 0) {
      selectPile(pile);
    }
  });

  modeNormal.addEventListener('click', () => newGame('normal'));
  modeMisere.addEventListener('click', () => newGame('misere'));
  newButton.addEventListener('click', () => newGame());
  overlayNext.addEventListener('click', () => newGame());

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
    renderPiles();
    renderTakes();
    renderOverlay();
    draw();
  });

  window.addEventListener('resize', setupCanvas);

  setupCanvas();
  updateHUD();
  renderPiles();
  renderTakes();
  renderOverlay();
})();
