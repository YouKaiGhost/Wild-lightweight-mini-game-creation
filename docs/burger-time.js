(function () {
  const Core = window.BurgerTimeCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('burger-time-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('burger-time-journey');
  const journeyTitle = document.getElementById('burger-time-journey-title');
  const journeyText = document.getElementById('burger-time-journey-text');
  const journeyNext = document.getElementById('burger-time-journey-next');
  const logEl = document.getElementById('burger-time-log');
  const statusDot = document.getElementById('burger-time-status-dot');
  const statusText = document.getElementById('burger-time-status-text');
  const scoreEl = document.getElementById('burger-time-score');
  const levelEl = document.getElementById('burger-time-level');
  const livesEl = document.getElementById('burger-time-lives');
  const pepperEl = document.getElementById('burger-time-pepper');
  const bestEl = document.getElementById('burger-time-best');
  const newButton = document.getElementById('burger-time-new');
  const pepperButton = document.getElementById('burger-time-pepper-button');
  const moveButtons = Array.from(document.querySelectorAll('[data-burger-move]'));

  const W = 720;
  const H = 640;
  const CELL = 48;
  const BOARD_X = 48;
  const BOARD_Y = 56;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-burger-time-best';
  const DONE_ORDER = ['bunBottom', 'patty', 'lettuce', 'bunTop'];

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
    sprays: [],
    banner: null,
    shakeUntil: 0,
    logLang: null,
    logLength: -1,
    keyStack: []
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
      if (typeof value === 'string' && value.startsWith('burger.')) {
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
    const background = ctx.createLinearGradient(0, 0, 0, H);
    background.addColorStop(0, '#1b0f16');
    background.addColorStop(0.5, '#160c13');
    background.addColorStop(1, '#08060c');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, W, H);

    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let col = 0; col < Core.COLS; col += 1) {
        const x = cellX(col);
        const y = cellY(row);
        ctx.fillStyle = (row + col) % 2 === 0 ? 'rgba(255, 255, 255, 0.025)' : 'rgba(0, 0, 0, 0.08)';
        ctx.fillRect(x, y, CELL, CELL);
      }
    }

    const glow = ctx.createRadialGradient(360, 300, 40, 360, 300, 360);
    glow.addColorStop(0, 'rgba(255, 209, 102, 0.08)');
    glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    for (let index = 0; index < 50; index += 1) {
      const x = (index * 137 + 31) % W;
      const y = (index * 83 + 17) % H;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.05 + (index % 4) * 0.02})`;
      ctx.fillRect(x, y, index % 9 === 0 ? 2 : 1, index % 9 === 0 ? 2 : 1);
    }
  }

  function drawPlatforms() {
    const width = Core.COLS * CELL;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 2;
    ctx.strokeRect(BOARD_X - 8, BOARD_Y - 8, width + 16, Core.ROWS * CELL + 16);

    Core.PLATFORM_ROWS.forEach((row) => {
      const y = cellY(row) + CELL - 12;
      const gradient = ctx.createLinearGradient(0, y, 0, y + 12);
      gradient.addColorStop(0, '#b56b42');
      gradient.addColorStop(0.4, '#8f4f32');
      gradient.addColorStop(1, '#4e2a20');
      ctx.fillStyle = gradient;
      ctx.fillRect(BOARD_X - 4, y, width + 8, 12);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(BOARD_X - 4, y, width + 8, 12);
      for (let x = BOARD_X; x < BOARD_X + width; x += CELL) {
        ctx.strokeStyle = 'rgba(55, 27, 18, 0.4)';
        ctx.beginPath();
        ctx.moveTo(x + 4, y + 3);
        ctx.lineTo(x + CELL - 4, y + 3);
        ctx.stroke();
      }
    });

    Core.LADDER_COLS.forEach((col) => {
      const left = cellX(col) + 14;
      const right = cellX(col) + CELL - 14;
      for (let index = 0; index < Core.PLATFORM_ROWS.length - 1; index += 1) {
        const top = cellY(Core.PLATFORM_ROWS[index]) + CELL - 12;
        const bottom = cellY(Core.PLATFORM_ROWS[index + 1]) + CELL - 12;
        ctx.strokeStyle = '#e0b26a';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(left, top);
        ctx.lineTo(left, bottom);
        ctx.moveTo(right, top);
        ctx.lineTo(right, bottom);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 237, 196, 0.48)';
        ctx.lineWidth = 2;
        for (let y = top + 10; y < bottom; y += 14) {
          ctx.beginPath();
          ctx.moveTo(left + 2, y);
          ctx.lineTo(right - 2, y);
          ctx.stroke();
        }
      }
    });
    ctx.restore();
  }

  function drawIngredient(ingredient) {
    if (ingredient.done) {
      return;
    }
    const cx = cellX(ingredient.col) + CELL / 2;
    const cy = cellY(ingredient.row) + CELL / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = 'rgba(255, 209, 102, 0.5)';
    ctx.shadowBlur = 10;
    if (ingredient.type === 'bunTop') {
      ctx.fillStyle = '#e0b85f';
      ctx.beginPath();
      ctx.arc(0, 4, 16, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.beginPath();
      ctx.arc(-6, -4, 2, 0, Math.PI * 2);
      ctx.arc(4, -7, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (ingredient.type === 'lettuce') {
      ctx.fillStyle = '#8ce99a';
      ctx.beginPath();
      for (let index = 0; index < 5; index += 1) {
        ctx.arc(-16 + index * 8, 3 + (index % 2) * 2, 7, 0, Math.PI * 2);
      }
      ctx.fill();
    } else if (ingredient.type === 'patty') {
      ctx.fillStyle = '#8b5a36';
      roundRect(-16, -7, 32, 14, 6);
      ctx.fill();
      ctx.strokeStyle = '#5d3924';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.fillStyle = '#d8a95f';
      ctx.beginPath();
      ctx.arc(0, -2, 15, 0, Math.PI);
      ctx.lineTo(15, 8);
      ctx.lineTo(-15, 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBurgerStack() {
    const done = DONE_ORDER
      .map((type) => state.game.ingredients.find((ingredient) => ingredient.type === type && ingredient.done))
      .filter(Boolean);
    if (!done.length) {
      return;
    }
    const x = W / 2;
    const baseY = 612;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.ellipse(x, baseY + 4, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    done.forEach((ingredient, index) => {
      const y = baseY - index * 9;
      ctx.fillStyle = ingredient.type === 'lettuce' ? '#8ce99a'
        : ingredient.type === 'patty' ? '#8b5a36'
        : ingredient.type === 'bunTop' ? '#e0b85f' : '#d8a95f';
      roundRect(x - 26, y - 7, 52, 8, 4);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawEnemy(enemy) {
    const index = state.game.enemies.indexOf(enemy);
    const sameCellBefore = state.game.enemies
      .slice(0, index)
      .filter((other) => other.col === enemy.col && other.row === enemy.row).length;
    const cx = cellX(enemy.col) + CELL / 2 + sameCellBefore * 7;
    const cy = cellY(enemy.row) + CELL / 2 + sameCellBefore * 3;
    const squashed = (enemy.squash || 0) > 0;
    ctx.save();
    if (squashed) {
      ctx.translate(cx, cy + 12);
      ctx.scale(1.12, 0.45);
      ctx.translate(-cx, -(cy + 12));
    }
    if (enemy.stun > 0) {
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = '#65e5ef';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (enemy.type === 'hotdog') {
      ctx.fillStyle = '#e08b4f';
      roundRect(cx - 18, cy - 10, 36, 20, 10);
      ctx.fill();
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(cx - 14, cy - 2, 28, 3);
      ctx.fillStyle = '#2b1a12';
      ctx.beginPath();
      ctx.arc(cx - 6, cy - 3, 2, 0, Math.PI * 2);
      ctx.arc(cx + 6, cy - 3, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (enemy.type === 'pickle') {
      ctx.fillStyle = '#8ce99a';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 14, 17, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4e9a5b';
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 4, 2, 0, Math.PI * 2);
      ctx.arc(cx + 5, cy - 4, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#f7f1e3';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 15, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2b1a12';
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 5, 2, 0, Math.PI * 2);
      ctx.arc(cx + 5, cy - 5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPlayer() {
    const player = state.game.player;
    const cx = cellX(player.col) + CELL / 2;
    const cy = cellY(player.row) + CELL / 2;
    const blink = player.invulnerable > 0 && Math.floor(performance.now() / 120) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.45 : 1;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 20, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Lift the chef so his shoes rest on the platform surface instead of sinking into it.
    const stand = Core.PLATFORM_ROWS.includes(player.row) ? -9 : 0;
    ctx.translate(0, stand);
    ctx.fillStyle = '#e4572e';
    roundRect(cx - 10, cy - 2, 20, 20, 8);
    ctx.fill();
    ctx.fillStyle = '#f7f1e3';
    ctx.beginPath();
    ctx.arc(cx, cy - 15, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(cx, cy - 19, 9, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f2a24';
    ctx.beginPath();
    ctx.arc(cx - 3, cy - 14, 1.6, 0, Math.PI * 2);
    ctx.arc(cx + 3, cy - 14, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7f1e3';
    ctx.fillRect(cx - 7, cy + 18, 14, 4);
    const dx = player.dirX;
    const dy = player.dirY;
    ctx.strokeStyle = '#65e5ef';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + dx * 12, cy + dy * 12);
    ctx.lineTo(cx + dx * 18, cy + dy * 18);
    ctx.stroke();
    ctx.restore();
  }

  function drawSprays() {
    state.sprays.forEach((spray) => {
      const alpha = Math.max(0, spray.life / spray.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.shadowColor = '#ff9d8a';
      ctx.shadowBlur = 10;
      for (let index = 0; index < 5; index += 1) {
        const x = spray.x + spray.dx * index * 10;
        const y = spray.y + spray.dy * index * 10;
        ctx.beginPath();
        ctx.arc(x + (Math.random() - 0.5) * 6, y + (Math.random() - 0.5) * 6, 5 - index * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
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
      ctx.fillStyle = popup.color || '#fff1b8';
      ctx.font = '900 19px "Trebuchet MS", "Segoe UI", sans-serif';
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
    const height = 82;
    const x = (W - width) / 2;
    const y = 250;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(9, 6, 12, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f7f1e3';
    ctx.font = '900 28px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.92)';
    ctx.font = '800 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 60);
    ctx.globalAlpha = 1;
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
    drawPlatforms();
    drawBurgerStack();
    state.game.ingredients.forEach((ingredient) => drawIngredient(ingredient));
    state.game.enemies.forEach((enemy) => drawEnemy(enemy));
    drawSprays();
    drawPlayer();
    drawEffects();
    drawBanner();
    ctx.restore();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 170, W / 2, H / 2, 460);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('burger.readyStatus');
    }
    if (game.phase === 'won') {
      return t('burger.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('burger.lostStatus');
    }
    return format(t('burger.playingStatus'), {
      level: game.level,
      done: game.ingredients.filter((ingredient) => ingredient.done).length,
      total: game.ingredients.length,
      enemies: game.enemies.length
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.lives <= 1 ? 'danger' : game.phase;
    statusDot.className = `burger-time-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    levelEl.textContent = format(t('burger.levelValue'), { level: game.level, max: game.maxLevel });
    livesEl.textContent = String(game.lives);
    pepperEl.textContent = String(game.pepper);
    bestEl.textContent = state.best === null
      ? t('burger.bestNone')
      : format(t('burger.bestLine'), { best: state.best });
  }

  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
    pepperButton.disabled = !playing || state.game.pepper <= 0;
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
      line.className = 'burger-time-line is-system';
      line.textContent = t('burger.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `burger-time-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('burger.readyTitle');
      journeyText.textContent = t('burger.readyText');
      journeyNext.textContent = t('burger.enterKitchen');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('burger.wonTitle');
      journeyText.textContent = format(t('burger.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('burger.playAgain');
    } else {
      journeyTitle.textContent = t('burger.lostTitle');
      journeyText.textContent = format(t('burger.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('burger.playAgain');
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

  function spawnBurst(x, y, color, count) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 25 + Math.random() * 90;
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

  function spawnPopup(x, y, text, color) {
    state.popups.push({
      x,
      y,
      text,
      color: color || '#fff1b8',
      life: 0.9,
      maxLife: 0.9
    });
  }

  function updateEffects(dt) {
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 120 * dt;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.popups.forEach((popup) => {
      popup.y -= 24 * dt;
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
    state.sprays.forEach((spray) => {
      spray.life -= dt;
    });
    state.sprays = state.sprays.filter((spray) => spray.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'drop' || event.type === 'plate') {
        const x = cellX(event.col) + CELL / 2;
        const y = cellY(event.row) + CELL / 2;
        spawnBurst(x, y, event.type === 'plate' ? '#c7f36b' : '#ffd166', 7);
        spawnPopup(x, y - 10, `+${event.points}`, event.type === 'plate' ? '#c7f36b' : '#fff1b8');
      } else if (event.type === 'squash') {
        const x = cellX(event.col) + CELL / 2;
        const y = cellY(event.row) + CELL / 2;
        spawnBurst(x, y, '#c7f36b', 12);
        spawnPopup(x, y - 36, format(t('burger.squashPopup'), { points: event.points }), '#c7f36b');
        state.shakeUntil = now + 220;
      } else if (event.type === 'levelClear') {
        state.banner = {
          title: format(t('burger.levelClearBanner'), { level: event.level }),
          sub: format(t('burger.levelClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.shakeUntil = now + 250;
      } else if (event.type === 'levelStart') {
        if (!state.banner || now >= state.banner.until) {
          state.banner = {
            title: format(t('burger.levelBanner'), { level: event.level }),
            sub: t('burger.levelStartSub'),
            until: now + 1200
          };
        }
      } else if (event.type === 'matchEnd') {
        syncBest();
        renderAll();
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

  function startGame() {
    state.game = Core.create();
    Core.start(state.game);
    state.lastPhase = 'playing';
    state.accumulator = 0;
    state.hudTimer = 0;
    state.lastTime = performance.now();
    state.particles = [];
    state.popups = [];
    state.sprays = [];
    state.banner = null;
    state.shakeUntil = 0;
    state.logLang = null;
    state.logLength = -1;
    renderAll();
    canvas.focus({ preventScroll: true });
  }

  function setDirection(dx, dy) {
    Core.setDirection(state.game, dx, dy);
  }

  function pepper() {
    const result = Core.pepperSpray(state.game);
    if (result.ok) {
      state.sprays.push({
        x: cellX(state.game.player.col) + CELL / 2,
        y: cellY(state.game.player.row) + CELL / 2,
        dx: state.game.player.dirX,
        dy: state.game.player.dirY,
        life: 0.32,
        maxLife: 0.32
      });
      if (result.stunned > 0) {
        state.shakeUntil = performance.now() + 180;
      }
      renderLog();
      renderStats();
      draw();
    }
    canvas.focus({ preventScroll: true });
  }

  moveButtons.forEach((button) => {
    const [dx, dy] = button.dataset.burgerMove.split(',').map(Number);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      setDirection(dx, dy);
      canvas.focus({ preventScroll: true });
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => {
      button.addEventListener(name, () => Core.clearDirection(state.game));
    });
  });

  pepperButton.addEventListener('click', pepper);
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
    } else if (key === ' ' || key === 'enter') {
      if (target && target.closest && target.closest('button, a')) {
        return;
      }
      event.preventDefault();
      if (!event.repeat) {
        pepper();
      }
      return;
    }
    if (!dx && !dy) {
      return;
    }
    event.preventDefault();
    if (!state.keyStack.some((entry) => entry.key === key)) {
      state.keyStack.push({ key, dx, dy });
    }
    setDirection(dx, dy);
  });

  document.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    const index = state.keyStack.findIndex((entry) => entry.key === key);
    if (index === -1) {
      return;
    }
    state.keyStack.splice(index, 1);
    const last = state.keyStack[state.keyStack.length - 1];
    if (last) {
      setDirection(last.dx, last.dy);
    } else {
      Core.clearDirection(state.game);
    }
  });

  window.addEventListener('blur', () => {
    state.keyStack = [];
    Core.clearDirection(state.game);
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

  window.BurgerTimeGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
