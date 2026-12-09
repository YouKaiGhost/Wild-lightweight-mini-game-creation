(function () {
  const Core = window.PengoCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('pengo-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('pengo-journey');
  const journeyTitle = document.getElementById('pengo-journey-title');
  const journeyText = document.getElementById('pengo-journey-text');
  const journeyNext = document.getElementById('pengo-journey-next');
  const logEl = document.getElementById('pengo-log');
  const statusDot = document.getElementById('pengo-status-dot');
  const statusText = document.getElementById('pengo-status-text');
  const scoreEl = document.getElementById('pengo-score');
  const roundEl = document.getElementById('pengo-round');
  const livesEl = document.getElementById('pengo-lives');
  const enemiesEl = document.getElementById('pengo-enemies');
  const bestEl = document.getElementById('pengo-best');
  const newButton = document.getElementById('pengo-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-pengo-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 80;
  const CELL = 44;
  const BOARD_X = 30;
  const BOARD_Y = 90;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-pengo-best';

  const state = {
    game: Core.create(),
    best: loadBest(),
    dpr: 1,
    lastPhase: null,
    lastTime: performance.now(),
    accumulator: 0,
    hudTimer: 0,
    particles: [],
    popups: [],
    rings: [],
    banner: null,
    flashUntil: 0,
    flashColor: 'rgba(255, 255, 255, 0.35)',
    shakeUntil: 0,
    logLang: null,
    logLength: -1,
    keys: []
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
      if (typeof value === 'string' && value.startsWith('pengo.')) {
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

  function cellX(col) {
    return BOARD_X + col * CELL;
  }

  function cellY(row) {
    return BOARD_Y + row * CELL;
  }

  function drawBackground() {
    const sea = ctx.createLinearGradient(0, 0, 0, H);
    sea.addColorStop(0, '#07182a');
    sea.addColorStop(0.5, '#0d2942');
    sea.addColorStop(1, '#06121f');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(360, 330, 40, 360, 330, 380);
    glow.addColorStop(0, 'rgba(102, 224, 255, 0.1)');
    glow.addColorStop(1, 'rgba(102, 224, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    for (let index = 0; index < 70; index += 1) {
      const x = (index * 143.7 + 37) % W;
      const y = 90 + (index * 83.3) % 480;
      const alpha = 0.08 + (index % 5) * 0.03;
      ctx.fillStyle = `rgba(200, 245, 255, ${alpha})`;
      ctx.fillRect(x, y, index % 9 === 0 ? 2 : 1, index % 9 === 0 ? 2 : 1);
    }

    // A low ice shelf below the maze.
    ctx.fillStyle = '#0a2236';
    ctx.fillRect(0, 574, W, H - 574);
    ctx.fillStyle = 'rgba(160, 235, 255, 0.08)';
    for (let x = 0; x < W; x += 36) {
      ctx.fillRect(x + 8, 588, 20, 2);
    }
  }

  function drawWalls() {
    for (let col = 0; col < Core.COLS; col += 1) {
      for (let row = 0; row < Core.ROWS; row += 1) {
        if (!Core.isWall(col, row)) {
          continue;
        }
        const x = cellX(col);
        const y = cellY(row);
        const wall = ctx.createLinearGradient(x, y, x, y + CELL);
        wall.addColorStop(0, '#9fd8e9');
        wall.addColorStop(0.4, '#4d9bb5');
        wall.addColorStop(1, '#1e5875');
        ctx.fillStyle = wall;
        ctx.fillRect(x, y, CELL, CELL);
        ctx.fillStyle = 'rgba(231, 252, 255, 0.55)';
        ctx.fillRect(x + 3, y + 3, CELL - 6, 2);
        ctx.strokeStyle = 'rgba(8, 34, 52, 0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
      }
    }
    ctx.strokeStyle = 'rgba(160, 238, 255, 0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(BOARD_X, BOARD_Y, Core.COLS * CELL, Core.ROWS * CELL);
  }

  function drawFloor() {
    const x = cellX(1);
    const y = cellY(1);
    const width = (Core.COLS - 2) * CELL;
    const height = (Core.ROWS - 2) * CELL;
    const floor = ctx.createLinearGradient(x, y, x, y + height);
    floor.addColorStop(0, 'rgba(20, 58, 82, 0.88)');
    floor.addColorStop(1, 'rgba(8, 29, 45, 0.96)');
    ctx.fillStyle = floor;
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = 'rgba(158, 232, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let col = 1; col < Core.COLS - 1; col += 1) {
      ctx.beginPath();
      ctx.moveTo(cellX(col), y);
      ctx.lineTo(cellX(col), y + height);
      ctx.stroke();
    }
    for (let row = 1; row < Core.ROWS - 1; row += 1) {
      ctx.beginPath();
      ctx.moveTo(x, cellY(row));
      ctx.lineTo(x + width, cellY(row));
      ctx.stroke();
    }
  }

  function drawBlock(block, index) {
    const x = cellX(block.col) + 3;
    const y = cellY(block.row) + 3;
    const size = CELL - 6;
    ctx.save();
    if (block.special) {
      const pulse = 0.55 + Math.sin(state.game.time * 5 + index) * 0.2;
      ctx.shadowColor = `rgba(120, 245, 255, ${pulse})`;
      ctx.shadowBlur = 18;
    }
    const ice = ctx.createLinearGradient(x, y, x + size, y + size);
    if (block.special) {
      ice.addColorStop(0, '#e8fdff');
      ice.addColorStop(0.45, '#81f0ff');
      ice.addColorStop(1, '#348ec1');
    } else {
      ice.addColorStop(0, '#c9f7ff');
      ice.addColorStop(0.42, '#7fcce5');
      ice.addColorStop(1, '#3d87a9');
    }
    ctx.fillStyle = ice;
    roundRect(x, y, size, size, 6);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(242, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 5, y + size - 6);
    ctx.lineTo(x + 5, y + 5);
    ctx.lineTo(x + size - 5, y + 5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(24, 86, 116, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + size - 10);
    ctx.lineTo(x + size - 12, y + 8);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.beginPath();
    ctx.arc(x + 10, y + 10, 2.5, 0, Math.PI * 2);
    ctx.fill();
    if (block.special) {
      ctx.translate(x + size / 2, y + size / 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 245, 255, 0.9)';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPengo() {
    const player = state.game.player;
    const x = cellX(player.col) + CELL / 2;
    const y = cellY(player.row) + CELL / 2;
    const blink = player.invulnerable > 0 && Math.floor(performance.now() / 110) % 2 === 0;
    const bob = Math.sin(state.game.time * 4) * 1.5;
    ctx.save();
    ctx.globalAlpha = blink ? 0.4 : 1;
    ctx.translate(x, y + bob);
    const dir = player.dirX || 1;
    ctx.scale(dir, 1);
    // Feet.
    ctx.fillStyle = '#ff9f43';
    ctx.beginPath();
    ctx.ellipse(-6, 15, 7, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(6, 15, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = '#0d1726';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6fbff';
    ctx.beginPath();
    ctx.ellipse(2, 2, 10, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head.
    ctx.fillStyle = '#0d1726';
    ctx.beginPath();
    ctx.arc(0, -16, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6fbff';
    ctx.beginPath();
    ctx.arc(1, -15, 8, 0, Math.PI * 2);
    ctx.fill();
    // Eyes.
    ctx.fillStyle = '#142033';
    ctx.beginPath();
    ctx.arc(4, -17, 1.6, 0, Math.PI * 2);
    ctx.fill();
    // Beak.
    ctx.fillStyle = '#ff9f43';
    ctx.beginPath();
    ctx.moveTo(9, -13);
    ctx.lineTo(19, -9);
    ctx.lineTo(9, -6);
    ctx.closePath();
    ctx.fill();
    // Flippers.
    ctx.fillStyle = '#0d1726';
    ctx.beginPath();
    ctx.ellipse(-12, 3, 5, 10, -0.35, 0, Math.PI * 2);
    ctx.ellipse(12, 3, 5, 10, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawEnemy(enemy, index) {
    const sameCellBefore = state.game.enemies
      .slice(0, index)
      .filter((other) => other.col === enemy.col && other.row === enemy.row).length;
    const x = cellX(enemy.col) + CELL / 2 + sameCellBefore * 6;
    const y = cellY(enemy.row) + CELL / 2 + sameCellBefore * 3;
    const colors = ['#8bff9a', '#6ee7d5', '#b6f36b', '#7ed7ff', '#d1ff7a'];
    const color = colors[index % colors.length];
    const wobble = Math.sin(state.game.time * 6 + index) * 1.5;
    ctx.save();
    ctx.translate(x, y + wobble);
    // Feet.
    ctx.fillStyle = 'rgba(14, 44, 39, 0.8)';
    ctx.beginPath();
    ctx.ellipse(-7, 13, 5, 2.5, 0, 0, Math.PI * 2);
    ctx.ellipse(7, 13, 5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Furry body.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    for (let spike = 0; spike < 8; spike += 1) {
      const angle = (spike / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * 12, Math.sin(angle) * 12, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Eyes.
    ctx.fillStyle = '#0a1722';
    ctx.beginPath();
    ctx.arc(-4, -3, 2.2, 0, Math.PI * 2);
    ctx.arc(4, -3, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-3.5, -3.8, 0.8, 0, Math.PI * 2);
    ctx.arc(4.5, -3.8, 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0a1722';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, 5);
    ctx.lineTo(0, 7);
    ctx.lineTo(4, 5);
    ctx.stroke();
    ctx.restore();
  }

  function drawHeader() {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#0a2036');
    header.addColorStop(1, '#061321');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(160, 238, 255, 0.22)';
    ctx.fillRect(0, HEADER_H - 3, W, 3);
    ctx.fillStyle = '#d8fbff';
    ctx.font = '900 25px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(t('pengo.logo'), 28, 32);
    ctx.fillStyle = 'rgba(216, 251, 255, 0.55)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('pengo.logoSub'), 29, 53);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#d8fbff';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('pengo.roundShort'), { round: state.game.round }), W - 28, 27);
    ctx.fillStyle = 'rgba(216, 251, 255, 0.65)';
    const headerEnemies = state.game.phase === 'ready' ? 2 + state.game.round : state.game.enemies.length;
    ctx.fillText(format(t('pengo.enemiesShort'), { enemies: headerEnemies }), W - 28, 49);
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const alpha = Math.max(0, ring.life / ring.maxLife);
      ctx.save();
      ctx.strokeStyle = ring.color.replace('ALPHA', String(alpha * 0.7));
      ctx.lineWidth = 2 + (1 - alpha) * 2;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius * (1.1 - alpha * 0.5), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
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
      ctx.fillStyle = popup.color || '#d8fbff';
      ctx.font = '900 17px "Trebuchet MS", "Segoe UI", sans-serif';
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
    ctx.save();
    ctx.globalAlpha = Math.min(1, remaining / 240);
    const width = 350;
    const height = 84;
    const x = (W - width) / 2;
    const y = 286;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(5, 17, 29, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(160, 238, 255, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#d8fbff';
    ctx.font = '900 27px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 31);
    ctx.fillStyle = 'rgba(160, 238, 255, 0.75)';
    ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 60);
    ctx.restore();
  }

  function drawFlash() {
    if (performance.now() >= state.flashUntil) {
      return;
    }
    const remaining = state.flashUntil - performance.now();
    ctx.save();
    ctx.globalAlpha = Math.min(0.7, remaining / 280);
    ctx.fillStyle = state.flashColor;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    ctx.restore();
  }

  function draw() {
    const now = performance.now();
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 260) * 5;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawBackground();
    drawFloor();
    state.game.blocks.forEach(drawBlock);
    drawWalls();
    state.game.enemies.forEach(drawEnemy);
    drawPengo();
    drawEffects();
    ctx.restore();
    drawHeader();
    drawBanner();
    drawFlash();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 230, W / 2, H / 2, 480);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.38)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('pengo.readyStatus');
    }
    if (game.phase === 'won') {
      return t('pengo.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('pengo.lostStatus');
    }
    return format(t('pengo.playingStatus'), {
      round: game.round,
      enemies: game.enemies.length
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.lives <= 1 ? 'danger' : game.phase;
    statusDot.className = `pengo-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    roundEl.textContent = format(t('pengo.roundValue'), { round: game.round, max: game.maxRound });
    livesEl.textContent = String(game.lives);
    enemiesEl.textContent = String(game.phase === 'ready' ? 2 + game.round : game.enemies.length);
    bestEl.textContent = state.best === null
      ? t('pengo.bestNone')
      : format(t('pengo.bestLine'), { best: state.best });
  }

  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
  }

  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) {
      return;
    }
    state.logLang = lang;
    state.logLength = length;
    logEl.innerHTML = '';
    if (!length) {
      const line = document.createElement('p');
      line.className = 'pengo-line is-system';
      line.textContent = t('pengo.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `pengo-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('pengo.readyTitle');
      journeyText.textContent = t('pengo.readyText');
      journeyNext.textContent = t('pengo.enterIce');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('pengo.wonTitle');
      journeyText.textContent = format(t('pengo.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('pengo.playAgain');
    } else {
      journeyTitle.textContent = t('pengo.lostTitle');
      journeyText.textContent = format(t('pengo.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('pengo.playAgain');
    }
    if (state.lastPhase !== null && state.lastPhase !== game.phase) {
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

  function spawnBurst(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = (speed || 60) * (0.35 + Math.random());
      const life = 0.3 + Math.random() * 0.35;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - 15,
        life,
        maxLife: 0.7,
        color,
        size: 1.5 + Math.random() * 3
      });
    }
  }

  function spawnPopup(x, y, text, color) {
    state.popups.push({
      x,
      y,
      text,
      color: color || '#d8fbff',
      life: 0.95,
      maxLife: 0.95
    });
  }

  function spawnRing(x, y, color, maxLife) {
    state.rings.push({
      x,
      y,
      color,
      life: maxLife || 0.4,
      maxLife: maxLife || 0.4,
      radius: 16
    });
  }

  function updateEffects(dt) {
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 90 * dt;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.popups.forEach((popup) => {
      popup.y -= 22 * dt;
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
    state.rings.forEach((ring) => {
      ring.radius += 80 * dt;
      ring.life -= dt;
    });
    state.rings = state.rings.filter((ring) => ring.life > 0);
  }

  function cellCenter(col, row) {
    return {
      x: cellX(col) + CELL / 2,
      y: cellY(row) + CELL / 2
    };
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'push') {
        const start = cellCenter(event.from.col, event.from.row);
        spawnBurst(start.x, start.y, '#a5efff', 6, 50);
        event.path.forEach((cell) => {
          const point = cellCenter(cell.col, cell.row);
          spawnBurst(point.x, point.y, 'rgba(165, 239, 255, 0.8)', 2, 30);
        });
        event.crushed.forEach((cell) => {
          const point = cellCenter(cell.col, cell.row);
          spawnBurst(point.x, point.y, '#8bff9a', 14, 110);
          spawnRing(point.x, point.y, 'rgba(139, 255, 154, ALPHA)', 0.45);
          spawnPopup(point.x, point.y - 18, '+200', '#8bff9a');
        });
        if (event.points) {
          const to = cellCenter(event.to.col, event.to.row);
          spawnPopup(to.x, to.y - 26, `+${event.points}`, '#8bff9a');
        }
        if (event.crushed.length) {
          state.shakeUntil = now + 180;
        }
      } else if (event.type === 'diamond') {
        const point = cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#d8fbff', 24, 150);
        spawnRing(point.x, point.y, 'rgba(160, 238, 255, ALPHA)', 0.7);
        spawnPopup(point.x, point.y - 28, `+${event.points}`, '#d8fbff');
        state.flashUntil = now + 200;
        state.flashColor = 'rgba(160, 238, 255, 0.38)';
        state.shakeUntil = now + 260;
      } else if (event.type === 'hit') {
        const point = cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#ff7666', 18, 140);
        spawnRing(point.x, point.y, 'rgba(255, 118, 102, ALPHA)', 0.6);
        state.flashUntil = now + 240;
        state.flashColor = 'rgba(255, 118, 102, 0.28)';
        state.shakeUntil = now + 320;
      } else if (event.type === 'roundClear') {
        state.banner = {
          title: format(t('pengo.roundClearBanner'), { round: event.round }),
          sub: format(t('pengo.roundClearSub'), { bonus: event.bonus }),
          until: now + 1500
        };
        state.shakeUntil = now + 200;
      } else if (event.type === 'roundStart') {
        if (!state.banner || now >= state.banner.until) {
          state.banner = {
            title: format(t('pengo.roundBanner'), { round: event.round }),
            sub: t('pengo.roundStartSub'),
            until: now + 1200
          };
        }
      } else if (event.type === 'matchEnd') {
        syncBest();
        renderAll();
        window.setTimeout(() => {
          if (state.game.phase === 'won' || state.game.phase === 'lost') {
            scrollJourneyIntoView();
          }
        }, 30);
      }
    });
  }

  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1);
    state.lastTime = now;
    if (state.game.phase === 'playing') {
      state.accumulator += delta;
      let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12) {
        const events = Core.update(state.game, FIXED_STEP);
        if (events.length) {
          handleEvents(events);
        }
        state.accumulator -= FIXED_STEP;
        steps += 1;
      }
      if (steps >= 12) {
        state.accumulator = 0;
      }
    }
    state.hudTimer += delta;
    if (state.hudTimer >= 0.08) {
      state.hudTimer = 0;
      renderStatus();
      renderStats();
      renderActions();
      renderLog();
      renderJourney();
    }
    updateEffects(delta);
    draw();
    window.requestAnimationFrame(frame);
  }

  function scrollBoardIntoView() {
    const header = document.querySelector('.site-header');
    const offset = (header ? header.offsetHeight : 0) + 8;
    const top = canvas.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({
      top: Math.max(0, top),
      behavior: 'smooth'
    });
  }

  function scrollJourneyIntoView() {
    const header = document.querySelector('.site-header');
    const offset = (header ? header.offsetHeight : 0) + 8;
    const top = journey.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({
      top: Math.max(0, top),
      behavior: 'smooth'
    });
  }

  function startGame() {
    state.game = Core.create();
    Core.start(state.game);
    state.lastPhase = 'playing';
    state.accumulator = 0;
    state.hudTimer = 0;
    state.lastTime = performance.now();
    state.particles = [];
    state.popups = [];
    state.rings = [];
    state.banner = null;
    state.flashUntil = 0;
    state.shakeUntil = 0;
    state.logLang = null;
    state.logLength = -1;
    state.keys = [];
    state.banner = {
      title: format(t('pengo.roundBanner'), { round: 1 }),
      sub: t('pengo.roundStartSub'),
      until: performance.now() + 1200
    };
    renderAll();
    canvas.focus({ preventScroll: true });
    scrollBoardIntoView();
  }

  function updateKeyboardMove() {
    const last = state.keys[state.keys.length - 1];
    if (!last) {
      Core.clearDirection(state.game);
      return;
    }
    Core.setDirection(state.game, last.dx, last.dy);
  }

  moveButtons.forEach((button) => {
    const [dx, dy] = button.dataset.pengoMove.split(',').map(Number);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      Core.setDirection(state.game, dx, dy);
      button.classList.add('is-active');
      if (button.setPointerCapture) {
        button.setPointerCapture(event.pointerId);
      }
      canvas.focus({ preventScroll: true });
    });
    const release = () => {
      button.classList.remove('is-active');
      Core.clearDirection(state.game);
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => {
      button.addEventListener(name, release);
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
    const key = event.key.toLowerCase();
    let dx = 0;
    let dy = 0;
    if (key === 'arrowup' || key === 'w') {
      dy = -1;
    } else if (key === 'arrowdown' || key === 's') {
      dy = 1;
    } else if (key === 'arrowleft' || key === 'a') {
      dx = -1;
    } else if (key === 'arrowright' || key === 'd') {
      dx = 1;
    } else {
      return;
    }
    event.preventDefault();
    if (!state.keys.some((entry) => entry.key === key)) {
      state.keys.push({ key, dx, dy });
    }
    updateKeyboardMove();
  });

  document.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    const index = state.keys.findIndex((entry) => entry.key === key);
    if (index === -1) {
      return;
    }
    state.keys.splice(index, 1);
    updateKeyboardMove();
  });

  window.addEventListener('blur', () => {
    state.keys = [];
    Core.clearDirection(state.game);
    moveButtons.forEach((button) => button.classList.remove('is-active'));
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
  window.requestAnimationFrame(frame);

  window.PengoGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
