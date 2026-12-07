(function () {
  const Core = window.RogueCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('rogue-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('rogue-journey');
  const journeyTitle = document.getElementById('rogue-journey-title');
  const journeyText = document.getElementById('rogue-journey-text');
  const journeyNext = document.getElementById('rogue-journey-next');
  const logEl = document.getElementById('rogue-log');
  const statusDot = document.getElementById('rogue-status-dot');
  const statusText = document.getElementById('rogue-status-text');
  const hpEl = document.getElementById('rogue-hp');
  const depthEl = document.getElementById('rogue-depth');
  const goldEl = document.getElementById('rogue-gold');
  const killsEl = document.getElementById('rogue-kills');
  const hpFill = document.getElementById('rogue-hp-fill');
  const turnsEl = document.getElementById('rogue-turns');
  const potionsEl = document.getElementById('rogue-potions');
  const scrollsEl = document.getElementById('rogue-scrolls');
  const bestEl = document.getElementById('rogue-best');
  const newButton = document.getElementById('rogue-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-rogue-move]'));
  const actionButtons = Array.from(document.querySelectorAll('[data-rogue-action]'));

  const W = 720;
  const H = 640;
  const CELL = 64;
  const BOARD_X = 72;
  const BOARD_Y = 32;
  const STORAGE_KEY = 'wlmg-rogue-best';

  const state = {
    game: Core.create(),
    best: loadBest(),
    dpr: 1,
    lastPhase: null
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
    if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) {
      state.best = state.game.score;
      saveBest();
    }
  }

  function formatEntry(entry) {
    const values = {};
    Object.entries(entry.values || {}).forEach(([key, value]) => {
      if (typeof value === 'string' && value.startsWith('rogue.')) {
        values[key] = t(value);
      } else {
        values[key] = value;
      }
    });
    return format(t(entry.key), values);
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

  function cellX(x) {
    return BOARD_X + x * CELL;
  }

  function cellY(y) {
    return BOARD_Y + y * CELL;
  }

  function drawBackground() {
    const background = ctx.createLinearGradient(0, 0, 0, H);
    background.addColorStop(0, '#120d1e');
    background.addColorStop(0.55, '#100b18');
    background.addColorStop(1, '#06040b');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, W, H);

    const glows = [
      [120, 110, 240, 'rgba(255, 107, 107, 0.08)'],
      [620, 130, 230, 'rgba(140, 233, 154, 0.06)'],
      [360, 600, 300, 'rgba(177, 151, 252, 0.07)']
    ];
    glows.forEach(([x, y, radius, color]) => {
      const glow = ctx.createRadialGradient(x, y, 20, x, y, radius);
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
    });

    for (let index = 0; index < 54; index += 1) {
      const x = (index * 137 + 31) % W;
      const y = (index * 83 + 17) % H;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.06 + (index % 5) * 0.025})`;
      ctx.fillRect(x, y, index % 9 === 0 ? 2 : 1, index % 9 === 0 ? 2 : 1);
    }
  }

  function drawWall(x, y, visible) {
    const px = cellX(x) + 2;
    const py = cellY(y) + 2;
    const size = CELL - 4;
    roundRect(px, py, size, size, 7);
    ctx.fillStyle = visible ? '#3a2e4a' : '#241c30';
    ctx.fill();
    ctx.strokeStyle = visible ? 'rgba(255, 255, 255, 0.13)' : 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = visible ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.02)';
    ctx.fillRect(px + 5, py + 5, size - 10, 3);
  }

  function drawFloor(x, y, visible) {
    const px = cellX(x) + 2;
    const py = cellY(y) + 2;
    const size = CELL - 4;
    roundRect(px, py, size, size, 7);
    ctx.fillStyle = visible ? '#211a2d' : '#15101f';
    ctx.fill();
    ctx.strokeStyle = visible ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.025)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (visible) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.fillRect(px + 8, py + 8, size - 16, 1);
      ctx.fillRect(px + 8, py + 12, size - 16, 1);
    }
  }

  function drawStairs(x, y, visible) {
    const cx = cellX(x) + CELL / 2;
    const cy = cellY(y) + CELL / 2;
    ctx.save();
    ctx.globalAlpha = visible ? 1 : 0.35;
    ctx.fillStyle = '#2a2233';
    ctx.beginPath();
    ctx.roundRect(cx - 21, cy - 17, 42, 34, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(199, 243, 107, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let index = 0; index < 3; index += 1) {
      ctx.fillStyle = index % 2 === 0 ? '#6f9a4a' : '#8fbe60';
      ctx.fillRect(cx - 14 + index * 4, cy - 11 + index * 8, 28 - index * 9, 5);
    }
    ctx.fillStyle = '#c7f36b';
    ctx.font = '900 16px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('>', cx + 13, cy + 14);
    ctx.restore();
  }

  function drawItem(item, visible) {
    const cx = cellX(item.x) + CELL / 2;
    const cy = cellY(item.y) + CELL / 2;
    ctx.save();
    ctx.globalAlpha = visible ? 1 : 0.32;
    if (item.type === 'relic') {
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 28);
      glow.addColorStop(0, 'rgba(255, 209, 102, 0.5)');
      glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 16);
      ctx.lineTo(cx + 15, cy);
      ctx.lineTo(cx, cy + 16);
      ctx.lineTo(cx - 15, cy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      const palette = {
        potion: { bg: '#5a2230', fg: '#ff8fab', glyph: '!' },
        scroll: { bg: '#4a4132', fg: '#e8dcc4', glyph: '?' },
        gold: { bg: '#5a481d', fg: '#ffd166', glyph: '$' }
      }[item.type];
      ctx.fillStyle = palette.bg;
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = palette.fg;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = palette.fg;
      ctx.font = '900 18px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(palette.glyph, cx, cy + 1);
    }
    ctx.restore();
  }

  function drawEnemy(enemy) {
    const cx = cellX(enemy.x) + CELL / 2;
    const cy = cellY(enemy.y) + CELL / 2;
    const radius = enemy.type === 'warden' ? 21 : 18;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.arc(cx + 2, cy + 3, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = enemy.color;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#17111f';
    ctx.font = `900 ${enemy.type === 'warden' ? 21 : 18}px "Trebuchet MS", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(enemy.symbol, cx, cy + 1);
    ctx.restore();
  }

  function drawPlayer() {
    const cx = cellX(state.game.player.x) + CELL / 2;
    const cy = cellY(state.game.player.y) + CELL / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(199, 243, 107, 0.16)';
    ctx.beginPath();
    ctx.arc(cx, cy, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c7f36b';
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#17220f';
    ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('@', cx, cy + 1);
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();

    const boardW = Core.SIZE * CELL;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    roundRect(BOARD_X - 12, BOARD_Y - 12, boardW + 24, boardW + 24, 20);
    ctx.fill();
    ctx.fillStyle = 'rgba(9, 7, 16, 0.92)';
    roundRect(BOARD_X - 8, BOARD_Y - 8, boardW + 16, boardW + 16, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(199, 243, 107, 0.26)';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (let y = 0; y < Core.SIZE; y += 1) {
      for (let x = 0; x < Core.SIZE; x += 1) {
        const seen = state.game.seen[y][x];
        const visible = state.game.visible[y][x];
        if (!seen) {
          const px = cellX(x) + 2;
          const py = cellY(y) + 2;
          roundRect(px, py, CELL - 4, CELL - 4, 6);
          ctx.fillStyle = '#08060f';
          ctx.fill();
          continue;
        }
        if (state.game.grid[y][x] === Core.TILE.WALL) {
          drawWall(x, y, visible);
        } else {
          drawFloor(x, y, visible);
        }
      }
    }

    for (let y = 0; y < Core.SIZE; y += 1) {
      for (let x = 0; x < Core.SIZE; x += 1) {
        if (state.game.grid[y][x] === Core.TILE.STAIRS && state.game.seen[y][x]) {
          drawStairs(x, y, state.game.visible[y][x]);
        }
      }
    }

    state.game.items.forEach((item) => {
      if (state.game.seen[item.y][item.x]) {
        drawItem(item, state.game.visible[item.y][item.x]);
      }
    });

    state.game.enemies.forEach((enemy) => {
      if (state.game.visible[enemy.y][enemy.x]) {
        drawEnemy(enemy);
      }
    });

    drawPlayer();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 140, W / 2, H / 2, 440);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('rogue.readyStatus');
    }
    if (game.phase === 'won') {
      return t('rogue.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('rogue.lostStatus');
    }
    const counts = Core.counts(game);
    if (game.depth >= game.maxDepth) {
      return format(t('rogue.relicStatus'), { depth: game.depth });
    }
    if (counts.canDescend) {
      return format(t('rogue.stairsStatus'), { depth: game.depth });
    }
    return format(t('rogue.playingStatus'), {
      depth: game.depth,
      count: counts.enemyCount
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.player.hp <= 5 ? 'danger' : game.phase;
    statusDot.className = `rogue-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    hpEl.textContent = format(t('rogue.hpValue'), {
      hp: Math.max(0, game.player.hp),
      max: game.player.maxHp
    });
    depthEl.textContent = format(t('rogue.depthValue'), {
      depth: game.depth,
      max: game.maxDepth
    });
    goldEl.textContent = String(game.gold);
    killsEl.textContent = String(game.kills);
    turnsEl.textContent = format(t('rogue.turnLabel'), { turns: game.turns });
    hpFill.style.width = `${Math.max(0, Math.min(100, (game.player.hp / game.player.maxHp) * 100))}%`;
    potionsEl.textContent = String(game.potions);
    scrollsEl.textContent = String(game.scrolls);
    bestEl.textContent = state.best === null
      ? t('rogue.bestNone')
      : format(t('rogue.bestLine'), { best: state.best });
  }

  function renderActions() {
    const playing = state.game.phase === 'playing';
    const counts = Core.counts(state.game);
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
    actionButtons.forEach((button) => {
      const action = button.dataset.rogueAction;
      let disabled = !playing;
      if (action === 'descend') {
        disabled = disabled || !counts.canDescend;
      } else if (action === 'potion') {
        disabled = disabled || state.game.potions <= 0;
      } else if (action === 'scroll') {
        disabled = disabled || state.game.scrolls <= 0;
      }
      button.disabled = disabled;
    });
  }

  function renderLog() {
    logEl.innerHTML = '';
    if (!state.game.log.length) {
      const line = document.createElement('p');
      line.className = 'rogue-line is-system';
      line.textContent = t('rogue.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-6).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `rogue-line is-${entry.kind || 'narration'}`;
      line.textContent = formatEntry(entry);
      logEl.appendChild(line);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }

  function renderJourney() {
    const game = state.game;
    if (game.phase === 'playing') {
      journey.classList.add('is-hidden');
      state.lastPhase = 'playing';
      return;
    }
    journey.classList.remove('is-hidden');
    if (game.phase === 'ready') {
      journeyTitle.textContent = t('rogue.readyTitle');
      journeyText.textContent = t('rogue.readyText');
      journeyNext.textContent = t('rogue.enterDungeon');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('rogue.wonTitle');
      journeyText.textContent = format(t('rogue.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best,
        depth: game.depth
      });
      journeyNext.textContent = t('rogue.playAgain');
    } else {
      journeyTitle.textContent = t('rogue.lostTitle');
      journeyText.textContent = format(t('rogue.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best,
        depth: game.depth
      });
      journeyNext.textContent = t('rogue.playAgain');
    }
    if (state.lastPhase !== game.phase) {
      journeyNext.focus({ preventScroll: true });
    }
    state.lastPhase = game.phase;
  }

  function renderAll() {
    renderStatus();
    renderStats();
    renderActions();
    renderLog();
    renderJourney();
    draw();
  }

  function startGame() {
    state.game = Core.create();
    Core.start(state.game);
    state.lastPhase = 'playing';
    renderAll();
    canvas.focus({ preventScroll: true });
  }

  function perform(action, values) {
    if (state.game.phase !== 'playing') {
      return;
    }
    let changed = false;
    if (action === 'move') {
      changed = Core.move(state.game, values.dx, values.dy);
    } else if (action === 'wait') {
      changed = Core.wait(state.game);
    } else if (action === 'potion') {
      changed = Core.usePotion(state.game);
    } else if (action === 'scroll') {
      changed = Core.useScroll(state.game);
    } else if (action === 'descend') {
      changed = Core.descend(state.game);
    }
    if (state.game.phase === 'won' || state.game.phase === 'lost') {
      syncBest();
    }
    if (changed || state.game.phase !== 'playing') {
      renderAll();
      if (state.game.phase === 'playing') {
        canvas.focus({ preventScroll: true });
      }
    }
  }

  moveButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const [dx, dy] = button.dataset.rogueMove.split(',').map(Number);
      perform('move', { dx, dy });
    });
  });

  actionButtons.forEach((button) => {
    button.addEventListener('click', () => {
      perform(button.dataset.rogueAction);
    });
  });

  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);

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
    const key = event.key;
    if (key === 'ArrowUp' || key === 'w' || key === 'W') {
      event.preventDefault();
      perform('move', { dx: 0, dy: -1 });
    } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
      event.preventDefault();
      perform('move', { dx: 0, dy: 1 });
    } else if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
      event.preventDefault();
      perform('move', { dx: -1, dy: 0 });
    } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      event.preventDefault();
      perform('move', { dx: 1, dy: 0 });
    } else if (key === ' ' || key === '.' || key === '5') {
      event.preventDefault();
      perform('wait');
    } else if (key === '1') {
      event.preventDefault();
      perform('potion');
    } else if (key === '2') {
      event.preventDefault();
      perform('scroll');
    } else if (key === '>' || key === 'Enter') {
      if (target && target.closest && target.closest('button, a')) {
        return;
      }
      event.preventDefault();
      perform('descend');
    }
  });

  document.addEventListener('languagechange', () => {
    renderAll();
    if (state.game.phase === 'playing') {
      canvas.focus({ preventScroll: true });
    }
  });

  window.addEventListener('resize', setupCanvas);

  setupCanvas();
  renderAll();
  window.RogueGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
