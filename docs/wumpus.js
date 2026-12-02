(function () {
  const Core = window.WumpusCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('wumpus-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('wumpus-overlay');
  const overlayTitle = document.getElementById('wumpus-overlay-title');
  const overlayText = document.getElementById('wumpus-overlay-text');
  const overlayNext = document.getElementById('wumpus-overlay-next');
  const statusDot = document.getElementById('wumpus-status-dot');
  const statusText = document.getElementById('wumpus-status-text');
  const bestEl = document.getElementById('wumpus-best');
  const arrowsEl = document.getElementById('wumpus-arrows');
  const livesEl = document.getElementById('wumpus-lives');
  const scoreEl = document.getElementById('wumpus-score');
  const roomLabel = document.getElementById('wumpus-room-label');
  const roomsEl = document.getElementById('wumpus-rooms');
  const shootButton = document.getElementById('wumpus-shoot');
  const cancelButton = document.getElementById('wumpus-cancel');
  const newButton = document.getElementById('wumpus-new');
  const form = document.getElementById('wumpus-form');
  const input = document.getElementById('wumpus-input');
  const logEl = document.getElementById('wumpus-log');

  const STORAGE_KEY = 'wlmg-wumpus-best';
  const W = 720;
  const H = 520;
  const MAX_LOG = 80;
  const POSITIONS = Array.from({ length: Core.ROOMS }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / Core.ROOMS;
    return {
      x: W / 2 + Math.cos(angle) * 238,
      y: 255 + Math.sin(angle) * 172
    };
  });
  const DUST = [];
  let dustSeed = 8191;
  for (let index = 0; index < 42; index += 1) {
    dustSeed = (dustSeed * 16807) % 2147483647;
    const x = (dustSeed / 2147483647) * W;
    dustSeed = (dustSeed * 16807) % 2147483647;
    const y = (dustSeed / 2147483647) * H;
    dustSeed = (dustSeed * 16807) % 2147483647;
    DUST.push({ x, y, phase: (dustSeed / 2147483647) * Math.PI * 2, r: 0.6 + (dustSeed / 2147483647) });
  }

  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    logEntries: [],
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

  function seenCount() {
    return state.core.visited.filter(Boolean).length;
  }

  function statusMessage() {
    if (state.core.phase === 'won') {
      return t('wumpus.wonStatus');
    }
    if (state.core.phase === 'over') {
      return t('wumpus.overStatus');
    }
    if (state.core.mode === 'shoot') {
      return format(t('wumpus.aimingStatus'), { count: state.core.path.length });
    }
    return format(t('wumpus.runningStatus'), {
      room: state.core.player + 1,
      seen: seenCount()
    });
  }

  function addEntry(entry) {
    state.logEntries.push(entry);
    if (state.logEntries.length > MAX_LOG) {
      state.logEntries.splice(0, state.logEntries.length - MAX_LOG);
    }
  }

  function addEvent(event) {
    addEntry({ kind: 'event', event });
  }

  function addKey(key, values) {
    addEntry({ kind: 'key', key, values: values || {} });
  }

  function describeEvent(event) {
    switch (event.type) {
      case 'enter':
        return { text: format(t('wumpus.logEnter'), { room: event.room + 1 }), className: '' };
      case 'warn:wumpus':
        return { text: t('wumpus.logWarnWumpus'), className: 'is-warn' };
      case 'warn:pit':
        return { text: t('wumpus.logWarnPit'), className: 'is-warn' };
      case 'warn:bats':
        return { text: t('wumpus.logWarnBats'), className: 'is-warn' };
      case 'bats':
        return {
          text: format(t('wumpus.logBats'), { from: event.from + 1, to: event.to + 1 }),
          className: 'is-weird'
        };
      case 'pit':
        return { text: format(t('wumpus.logPit'), { room: event.room + 1 }), className: 'is-danger' };
      case 'wumpus':
        return { text: format(t('wumpus.logWumpus'), { room: event.room + 1 }), className: 'is-danger' };
      case 'respawn':
        return { text: format(t('wumpus.logRespawn'), { lives: event.lives }), className: 'is-warn' };
      case 'dead':
        return { text: t('wumpus.logDead'), className: 'is-danger' };
      case 'aim':
        return { text: t('wumpus.logAim'), className: '' };
      case 'aimAt':
        return { text: format(t('wumpus.logAimAt'), { room: event.room + 1 }), className: '' };
      case 'shotHit':
        return { text: format(t('wumpus.logShotHit'), { score: event.score }), className: 'is-win' };
      case 'shotMiss':
        return { text: format(t('wumpus.logShotMiss'), { arrows: event.arrows }), className: '' };
      case 'shotSelf':
        return { text: t('wumpus.logShotSelf'), className: 'is-danger' };
      case 'outOfArrows':
        return { text: t('wumpus.logOutOfArrows'), className: 'is-danger' };
      case 'cancel':
        return { text: t('wumpus.logCancel'), className: '' };
      case 'silence':
        return { text: t('wumpus.logSilence'), className: 'is-muted' };
      default:
        return null;
    }
  }

  function renderLog() {
    logEl.innerHTML = '';
    state.logEntries.forEach((entry) => {
      const line = document.createElement('p');
      line.className = 'wumpus-line';
      if (entry.kind === 'command') {
        line.classList.add('is-command');
        line.textContent = `> ${entry.text}`;
      } else if (entry.kind === 'key') {
        line.textContent = format(t(entry.key), entry.values);
      } else {
        const described = describeEvent(entry.event);
        if (!described) {
          return;
        }
        line.textContent = described.text;
        if (described.className) {
          line.classList.add(described.className);
        }
      }
      logEl.appendChild(line);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }

  function eventForWarning(kind) {
    return { type: `warn:${kind}` };
  }

  function updateRoomButtons() {
    const core = state.core;
    const aiming = core.mode === 'shoot';
    roomLabel.textContent = t(aiming ? 'wumpus.roomsLabelAim' : 'wumpus.roomsLabel');
    roomsEl.innerHTML = '';
    if (core.phase !== 'playing') {
      return;
    }
    const rooms = aiming ? Core.shootChoices(core) : Core.neighbors(core.player);
    rooms.forEach((room) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'wumpus-room';
      button.textContent = String(room + 1);
      button.setAttribute('aria-label', format(t('wumpus.roomButton'), { room: room + 1 }));
      button.addEventListener('click', () => {
        runCommand(`${aiming ? 'shoot' : 'go'} ${room + 1}`);
      });
      roomsEl.appendChild(button);
    });
  }

  function updateHUD() {
    const core = state.core;
    const score = core.score;
    const shownBest = state.best === null ? score : Math.max(state.best, score);
    arrowsEl.textContent = String(core.arrows);
    livesEl.textContent = String(core.lives);
    scoreEl.textContent = String(score);
    bestEl.textContent = format(t('wumpus.bestLine'), {
      best: shownBest > 0 ? String(shownBest) : '—'
    });
    statusText.textContent = statusMessage();
    statusDot.className = `wumpus-status-dot ${core.mode === 'shoot' ? 'aiming' : core.phase}`;
    shootButton.disabled = core.phase !== 'playing' || core.mode === 'shoot';
    cancelButton.disabled = core.mode !== 'shoot';
    canvas.setAttribute('aria-busy', core.phase === 'won' || core.phase === 'over' ? 'true' : 'false');
    updateRoomButtons();
  }

  function renderOverlay() {
    const phase = state.core.phase;
    if (phase !== 'won' && phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }

    if (phase === 'won') {
      overlayTitle.textContent = t('wumpus.wonTitle');
      overlayText.textContent = format(t('wumpus.wonText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
    } else {
      overlayTitle.textContent = t('wumpus.overTitle');
      overlayText.textContent = format(t('wumpus.overText'), {
        room: state.core.wumpus + 1,
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
    }
    overlayNext.textContent = t('wumpus.playAgain');
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function newGame() {
    state.core = Core.create();
    state.overlayShown = false;
    state.logEntries = [];
    addKey('wumpus.logIntro');
    const warnings = Core.warningKinds(state.core);
    if (warnings.length === 0) {
      addEvent({ type: 'silence' });
    } else {
      warnings.forEach((kind) => addEvent(eventForWarning(kind)));
    }
    updateHUD();
    renderOverlay();
    renderLog();
    draw();
    input.value = '';
  }

  function runCommand(text) {
    const command = String(text || '').trim();
    if (!command) {
      return;
    }
    addEntry({ kind: 'command', text: command });
    const result = Core.command(state.core, command);
    if (result.action === 'new') {
      newGame();
      return;
    }
    if (result.action === 'help') {
      addKey('wumpus.logHelp1');
      addKey('wumpus.logHelp2');
      addKey('wumpus.logHelp3');
    }
    if (result.error) {
      addKey(`wumpus.error.${result.error}`);
    }
    result.events.forEach((event) => addEvent(event));
    syncBest();
    updateHUD();
    renderOverlay();
    renderLog();
    draw();
  }

  function beginShoot() {
    const result = Core.beginShoot(state.core);
    if (result.ok) {
      addEntry({ kind: 'command', text: 'shoot' });
      result.events.forEach((event) => addEvent(event));
      updateHUD();
      renderLog();
      draw();
    }
  }

  function cancelShoot() {
    const result = Core.cancelShoot(state.core);
    if (result.ok) {
      addEntry({ kind: 'command', text: 'cancel' });
      result.events.forEach((event) => addEvent(event));
      updateHUD();
      renderLog();
      draw();
    }
  }

  function roundedNode(x, y, radius) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
  }

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a1512');
    bg.addColorStop(0.55, '#07100e');
    bg.addColorStop(1, '#030807');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, 245, 40, W / 2, 245, 380);
    glow.addColorStop(0, 'rgba(199, 243, 107, 0.07)');
    glow.addColorStop(1, 'rgba(199, 243, 107, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    DUST.forEach((particle) => {
      const alpha = 0.08 + 0.1 * (0.5 + 0.5 * Math.sin(state.clock * 0.8 + particle.phase));
      ctx.fillStyle = `rgba(199, 243, 107, ${alpha})`;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.strokeStyle = 'rgba(199, 243, 107, 0.07)';
    ctx.lineWidth = 1;
    for (let x = 60; x < W; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 26, 26);
      ctx.stroke();
    }
  }

  function isRevealed(room) {
    return state.core.visited[room] || Core.ADJ[state.core.player].includes(room);
  }

  function drawEdges() {
    const drawn = new Set();
    for (let room = 0; room < Core.ROOMS; room += 1) {
      if (!isRevealed(room)) {
        continue;
      }
      Core.ADJ[room].forEach((neighbor) => {
        if (!isRevealed(neighbor)) {
          return;
        }
        const pair = room < neighbor ? `${room}:${neighbor}` : `${neighbor}:${room}`;
        if (drawn.has(pair)) {
          return;
        }
        drawn.add(pair);
        const from = POSITIONS[room];
        const to = POSITIONS[neighbor];
        const currentEdge = room === state.core.player || neighbor === state.core.player;
        ctx.strokeStyle = currentEdge ? 'rgba(246, 211, 101, 0.52)' : 'rgba(199, 243, 107, 0.2)';
        ctx.lineWidth = currentEdge ? 2.4 : 1.4;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      });
    }
  }

  function drawPath() {
    if (state.core.mode !== 'shoot' || state.core.path.length === 0) {
      return;
    }
    const points = [POSITIONS[state.core.player]].concat(
      state.core.path.map((room) => POSITIONS[room])
    );
    ctx.save();
    ctx.strokeStyle = 'rgba(246, 211, 101, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) {
        ctx.moveTo(point.x, point.y);
      } else {
        ctx.lineTo(point.x, point.y);
      }
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f6d365';
    state.core.path.forEach((room, index) => {
      const point = POSITIONS[room];
      ctx.beginPath();
      ctx.arc(point.x, point.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(7, 16, 14, 0.9)';
      ctx.font = '800 9px "DejaVu Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(index + 1), point.x, point.y + 0.5);
      ctx.fillStyle = '#f6d365';
    });
    ctx.restore();
  }

  function drawNodes() {
    const core = state.core;
    for (let room = 0; room < Core.ROOMS; room += 1) {
      const point = POSITIONS[room];
      const revealed = isRevealed(room);
      const visited = core.visited[room];
      const current = room === core.player;
      const onPath = core.path.includes(room);

      if (!revealed) {
        ctx.fillStyle = 'rgba(199, 243, 107, 0.1)';
        ctx.beginPath();
        ctx.arc(point.x, point.y, 3, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      if (current) {
        const pulse = 1 + Math.sin(state.clock * 3.2) * 0.08;
        ctx.strokeStyle = 'rgba(199, 243, 107, 0.38)';
        ctx.lineWidth = 2;
        roundedNode(point.x, point.y, 31 * pulse);
        ctx.stroke();
      }
      if (onPath) {
        ctx.strokeStyle = 'rgba(246, 211, 101, 0.55)';
        ctx.lineWidth = 2;
        roundedNode(point.x, point.y, 27);
        ctx.stroke();
      }

      ctx.fillStyle = visited ? 'rgba(21, 52, 40, 0.96)' : 'rgba(12, 26, 21, 0.9)';
      ctx.strokeStyle = current
        ? '#c7f36b'
        : (visited ? 'rgba(101, 229, 239, 0.75)' : 'rgba(246, 211, 101, 0.55)');
      ctx.lineWidth = current ? 2.6 : 1.7;
      roundedNode(point.x, point.y, 21);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = current ? '#f7f1e3' : (visited ? 'rgba(223, 245, 230, 0.85)' : 'rgba(246, 211, 101, 0.8)');
      ctx.font = current ? '800 15px "DejaVu Sans", sans-serif' : '700 13px "DejaVu Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(room + 1), point.x, point.y + 0.5);

      if (current) {
        ctx.fillStyle = '#f6d365';
        ctx.beginPath();
        ctx.arc(point.x + 23, point.y - 23, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(246, 211, 101, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(point.x + 23, point.y - 23, 8, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawLegend() {
    const items = [
      { label: t('wumpus.legendYou'), color: '#c7f36b', kind: 'dot' },
      { label: t('wumpus.legendVisited'), color: 'rgba(101, 229, 239, 0.75)', kind: 'ring' },
      { label: t('wumpus.legendNear'), color: 'rgba(246, 211, 101, 0.55)', kind: 'ring' }
    ];
    ctx.save();
    ctx.font = '700 11px "DejaVu Sans", sans-serif';
    ctx.textBaseline = 'middle';
    let x = 40;
    items.forEach((item) => {
      if (item.kind === 'dot') {
        ctx.fillStyle = item.color;
        ctx.beginPath();
        ctx.arc(x, H - 24, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, H - 24, 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(247, 241, 227, 0.52)';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, x + 10, H - 24);
      x += 24 + ctx.measureText(item.label).width;
    });
    ctx.restore();
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    drawEdges();
    drawPath();
    drawNodes();
    drawLegend();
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

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) {
      return;
    }
    input.value = '';
    runCommand(text);
    input.focus({ preventScroll: true });
  });

  shootButton.addEventListener('click', beginShoot);
  cancelButton.addEventListener('click', cancelShoot);
  newButton.addEventListener('click', newGame);
  overlayNext.addEventListener('click', newGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      if (event.key === 'Escape') {
        target.blur();
      }
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'r' && !event.repeat) {
      event.preventDefault();
      newGame();
      return;
    }
    if (key === 'escape' && state.core.mode === 'shoot') {
      event.preventDefault();
      cancelShoot();
      return;
    }
    if (key === '/') {
      event.preventDefault();
      input.focus({ preventScroll: true });
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderOverlay();
    renderLog();
    draw();
  });

  window.addEventListener('resize', setupCanvas);

  setupCanvas();
  newGame();
  window.requestAnimationFrame(function frame(now) {
    state.clock = now / 1000;
    draw();
    window.requestAnimationFrame(frame);
  });
})();
