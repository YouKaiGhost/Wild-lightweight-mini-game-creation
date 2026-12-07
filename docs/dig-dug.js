(function () {
  const Core = window.DigDugCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('dig-dug-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('dig-dug-journey');
  const journeyTitle = document.getElementById('dig-dug-journey-title');
  const journeyText = document.getElementById('dig-dug-journey-text');
  const journeyNext = document.getElementById('dig-dug-journey-next');
  const logEl = document.getElementById('dig-dug-log');
  const statusDot = document.getElementById('dig-dug-status-dot');
  const statusText = document.getElementById('dig-dug-status-text');
  const scoreEl = document.getElementById('dig-dug-score');
  const stageEl = document.getElementById('dig-dug-stage');
  const livesEl = document.getElementById('dig-dug-lives');
  const enemiesEl = document.getElementById('dig-dug-enemies');
  const bestEl = document.getElementById('dig-dug-best');
  const newButton = document.getElementById('dig-dug-new');
  const pumpButton = document.getElementById('dig-dug-pump');
  const moveButtons = Array.from(document.querySelectorAll('[data-dug-move]'));

  const W = 720;
  const H = 640;
  const CELL = 48;
  const BOARD_X = 48;
  const BOARD_Y = 56;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-dig-dug-best';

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
    banner: null,
    shakeUntil: 0,
    effectLogLength: 0,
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
      if (typeof value === 'string' && value.startsWith('dug.')) {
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

  function hash(x, y) {
    let value = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
    value = Math.imul(value ^ (value >>> 13), 1274126177);
    return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
  }

  function drawBackground() {
    const background = ctx.createLinearGradient(0, 0, 0, H);
    background.addColorStop(0, '#20130f');
    background.addColorStop(0.5, '#160e0d');
    background.addColorStop(1, '#080609');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, W, H);

    const glows = [
      [90, 96, 220, 'rgba(255, 209, 102, 0.08)'],
      [640, 160, 250, 'rgba(255, 107, 107, 0.06)'],
      [360, 600, 300, 'rgba(140, 233, 154, 0.05)']
    ];
    glows.forEach(([x, y, radius, color]) => {
      const glow = ctx.createRadialGradient(x, y, 20, x, y, radius);
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
    });

    for (let index = 0; index < 58; index += 1) {
      const x = (index * 137 + 31) % W;
      const y = (index * 83 + 17) % H;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.05 + (index % 5) * 0.02})`;
      ctx.fillRect(x, y, index % 9 === 0 ? 2 : 1, index % 9 === 0 ? 2 : 1);
    }
  }

  function drawDirt(x, y) {
    const px = cellX(x);
    const py = cellY(y);
    const tone = hash(x, y);
    ctx.fillStyle = tone < 0.33 ? '#8b5a36' : tone < 0.66 ? '#7d4e2f' : '#96643d';
    ctx.fillRect(px, py, CELL, CELL);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.08)';
    ctx.fillRect(px + 2, py + 2, CELL - 4, 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.fillRect(px, py + CELL - 3, CELL, 3);
    for (let index = 0; index < 4; index += 1) {
      const dotX = px + 6 + hash(x * 7 + index, y * 11 + index) * (CELL - 12);
      const dotY = py + 7 + hash(x * 13 + index, y * 5 + index) * (CELL - 14);
      ctx.fillStyle = index % 2 === 0 ? 'rgba(44, 27, 18, 0.35)' : 'rgba(255, 220, 160, 0.16)';
      ctx.beginPath();
      ctx.arc(dotX, dotY, 1.4 + hash(x + index, y + index), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTunnel(x, y) {
    const px = cellX(x);
    const py = cellY(y);
    const gradient = ctx.createLinearGradient(px, py, px, py + CELL);
    gradient.addColorStop(0, '#17101f');
    gradient.addColorStop(1, '#0b0810');
    ctx.fillStyle = gradient;
    ctx.fillRect(px, py, CELL, CELL);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    ctx.fillRect(px + 6, py + CELL - 5, CELL - 12, 2);
  }

  function drawRock(rock) {
    const now = performance.now();
    let offsetX = 0;
    if (rock.state === 'wobble') {
      offsetX = Math.sin(now / 40) * 2.5;
    }
    const cx = cellX(rock.x) + CELL / 2 + offsetX;
    const cy = cellY(rock.y) + CELL / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx + 2, cy + 15, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7b6650';
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy + 13);
    ctx.lineTo(cx - 18, cy - 4);
    ctx.lineTo(cx - 8, cy - 15);
    ctx.lineTo(cx + 8, cy - 16);
    ctx.lineTo(cx + 17, cy - 3);
    ctx.lineTo(cx + 14, cy + 13);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(40, 29, 22, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - 10);
    ctx.lineTo(cx - 2, cy - 1);
    ctx.lineTo(cx - 8, cy + 7);
    ctx.moveTo(cx + 5, cy - 12);
    ctx.lineTo(cx + 3, cy - 2);
    ctx.lineTo(cx + 10, cy + 6);
    ctx.stroke();
    ctx.restore();
  }

  function drawPooka(enemy, cx, cy, scale) {
    const color = enemy.type === 'fygar' ? '#8ce99a' : '#ff6b6b';
    const accent = enemy.type === 'fygar' ? '#65e5ef' : '#ffd166';
    const radius = 12 + scale * 6;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx - radius * 0.35, cy - radius * 0.1, radius * 0.26, 0, Math.PI * 2);
    ctx.arc(cx + radius * 0.35, cy - radius * 0.1, radius * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1220';
    ctx.beginPath();
    ctx.arc(cx - radius * 0.3, cy - radius * 0.05, radius * 0.1, 0, Math.PI * 2);
    ctx.arc(cx + radius * 0.4, cy - radius * 0.05, radius * 0.1, 0, Math.PI * 2);
    ctx.fill();
    if (enemy.type === 'fygar') {
      ctx.fillStyle = 'rgba(101, 229, 239, 0.85)';
      ctx.beginPath();
      ctx.moveTo(cx - radius * 0.5, cy + radius * 0.4);
      ctx.lineTo(cx, cy + radius * 0.8);
      ctx.lineTo(cx + radius * 0.5, cy + radius * 0.4);
      ctx.closePath();
      ctx.fill();
    }
    if (enemy.inflate > 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawEnemy(enemy) {
    const cx = cellX(enemy.x) + CELL / 2;
    const cy = cellY(enemy.y) + CELL / 2;
    const scale = Math.min(1, enemy.inflate / enemy.maxHp);
    drawPooka(enemy, cx, cy, scale);
  }

  function drawPlayer() {
    const player = state.game.player;
    const cx = cellX(player.x) + CELL / 2;
    const cy = cellY(player.y) + CELL / 2;
    const blink = player.invulnerable > 0 && Math.floor(performance.now() / 120) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.45 : 1;
    ctx.fillStyle = '#65e5ef';
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(cx, cy - 6, 8, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff1b8';
    ctx.fillRect(cx - 7, cy - 8, 14, 3);
    ctx.fillStyle = '#17220f';
    ctx.beginPath();
    ctx.arc(cx - 3, cy + 1, 1.8, 0, Math.PI * 2);
    ctx.arc(cx + 3, cy + 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
    const dx = player.dirX || 0;
    const dy = player.dirY || -1;
    ctx.strokeStyle = '#c7f36b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + dx * 8, cy + dy * 8);
    ctx.lineTo(cx + dx * 16, cy + dy * 16);
    ctx.stroke();
    ctx.restore();
  }

  function drawPumpEffect() {
    const effect = state.game.pumpEffect;
    if (!effect) {
      return;
    }
    const startX = cellX(state.game.player.x) + CELL / 2;
    const startY = cellY(state.game.player.y) + CELL / 2;
    const endX = startX + effect.dx * CELL * Core.PUMP_RANGE;
    const endY = startY + effect.dy * CELL * Core.PUMP_RANGE;
    ctx.save();
    ctx.strokeStyle = effect.hit ? 'rgba(199, 243, 107, 0.9)' : 'rgba(101, 229, 239, 0.65)';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = effect.hit ? '#c7f36b' : '#65e5ef';
    ctx.beginPath();
    ctx.arc(endX, endY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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
      ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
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
    const height = 84;
    const x = (W - width) / 2;
    const y = 262;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(12, 8, 15, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.62)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f7f1e3';
    ctx.font = '900 28px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 33);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.92)';
    ctx.font = '800 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 61);
    ctx.globalAlpha = 1;
  }

  function draw() {
    const now = performance.now();
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();

    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 260) * 5;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }

    const boardW = Core.COLS * CELL;
    const boardH = Core.ROWS * CELL;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    roundRect(BOARD_X - 12, BOARD_Y - 12, boardW + 24, boardH + 24, 20);
    ctx.fill();
    ctx.fillStyle = 'rgba(17, 10, 12, 0.94)';
    roundRect(BOARD_X - 8, BOARD_Y - 8, boardW + 16, boardH + 16, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (let y = 0; y < Core.ROWS; y += 1) {
      for (let x = 0; x < Core.COLS; x += 1) {
        if (state.game.grid[y][x] === Core.TILE.TUNNEL) {
          drawTunnel(x, y);
        } else {
          drawDirt(x, y);
        }
      }
    }

    state.game.rocks.forEach((rock) => {
      drawRock(rock);
    });

    state.game.enemies.forEach((enemy) => {
      drawEnemy(enemy);
    });

    drawPumpEffect();
    drawPlayer();
    drawEffects();
    drawBanner();
    ctx.restore();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 160, W / 2, H / 2, 450);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('dug.readyStatus');
    }
    if (game.phase === 'won') {
      return t('dug.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('dug.lostStatus');
    }
    return format(t('dug.playingStatus'), {
      stage: game.stage,
      count: game.enemies.length
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.lives <= 1 ? 'danger' : game.phase;
    statusDot.className = `dig-dug-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    stageEl.textContent = format(t('dug.stageValue'), {
      stage: game.stage,
      max: game.maxStage
    });
    livesEl.textContent = String(game.lives);
    enemiesEl.textContent = String(game.enemies.length);
    bestEl.textContent = state.best === null
      ? t('dug.bestNone')
      : format(t('dug.bestLine'), { best: state.best });
  }

  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
    pumpButton.disabled = !playing;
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
      line.className = 'dig-dug-line is-system';
      line.textContent = t('dug.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `dig-dug-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('dug.readyTitle');
      journeyText.textContent = t('dug.readyText');
      journeyNext.textContent = t('dug.enterStage');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('dug.wonTitle');
      journeyText.textContent = format(t('dug.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best,
        stage: game.stage
      });
      journeyNext.textContent = t('dug.playAgain');
    } else {
      journeyTitle.textContent = t('dug.lostTitle');
      journeyText.textContent = format(t('dug.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best,
        stage: game.stage
      });
      journeyNext.textContent = t('dug.playAgain');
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

  function spawnBurst(x, y, color, count) {
    const cx = cellX(x) + CELL / 2;
    const cy = cellY(y) + CELL / 2;
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 25 + Math.random() * 90;
      const life = 0.3 + Math.random() * 0.3;
      state.particles.push({
        x: cx,
        y: cy,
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
      x: cellX(x) + CELL / 2,
      y: cellY(y) + CELL / 2 - 8,
      text,
      life: 0.9,
      maxLife: 0.9
    });
  }

  function updateEffects(dt) {
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 160 * dt;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.popups.forEach((popup) => {
      popup.y -= 26 * dt;
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
  }

  function processLogEffects() {
    const log = state.game.log;
    if (log.length < state.effectLogLength) {
      state.effectLogLength = 0;
    }
    const fresh = log.slice(state.effectLogLength);
    state.effectLogLength = log.length;
    fresh.forEach((entry) => {
      if ((entry.key === 'dug.pop' || entry.key === 'dug.crush') && entry.values) {
        const color = entry.key === 'dug.crush' ? '#c9a96f' : '#ffd166';
        spawnBurst(entry.values.x, entry.values.y, color, 8);
        spawnPopup(entry.values.x, entry.values.y, `+${entry.values.score}`);
      } else if (entry.key === 'dug.rockBreak' && entry.values) {
        spawnBurst(entry.values.x, entry.values.y, '#c9a96f', 10);
      } else if (entry.key === 'dug.hit') {
        state.shakeUntil = performance.now() + 280;
      }
    });
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'stageClear') {
        state.banner = {
          title: t('dug.stageClearBanner'),
          sub: format(t('dug.stageClearSub'), { bonus: event.bonus }),
          until: now + 1500
        };
      } else if (event.type === 'stageStart') {
        state.banner = {
          title: format(t('dug.stageBanner'), { stage: event.stage }),
          sub: t('dug.stageStartSub'),
          until: now + 1200
        };
      } else if (event.type === 'won' || event.type === 'lost') {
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
      processLogEffects();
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
    state.banner = null;
    state.shakeUntil = 0;
    state.effectLogLength = state.game.log.length;
    state.logLang = null;
    state.logLength = -1;
    renderAll();
    canvas.focus({ preventScroll: true });
  }

  function setDirection(dx, dy) {
    Core.setDirection(state.game, dx, dy);
  }

  function clearDirection() {
    Core.clearDirection(state.game);
  }

  function pump() {
    if (Core.pump(state.game)) {
      processLogEffects();
      draw();
    }
  }

  moveButtons.forEach((button) => {
    const [dx, dy] = button.dataset.dugMove.split(',').map(Number);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      setDirection(dx, dy);
      canvas.focus({ preventScroll: true });
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => {
      button.addEventListener(name, () => clearDirection());
    });
  });

  pumpButton.addEventListener('click', () => {
    pump();
    canvas.focus({ preventScroll: true });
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
    let dx = 0;
    let dy = 0;
    if (key === 'ArrowUp' || key === 'w' || key === 'W') {
      dy = -1;
    } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
      dy = 1;
    } else if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
      dx = -1;
    } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      dx = 1;
    } else if (key === ' ' || key === 'Enter') {
      if (target && target.closest && target.closest('button, a')) {
        return;
      }
      event.preventDefault();
      pump();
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
    const key = event.key;
    const index = state.keyStack.findIndex((entry) => entry.key === key);
    if (index === -1) {
      return;
    }
    state.keyStack.splice(index, 1);
    const last = state.keyStack[state.keyStack.length - 1];
    if (last) {
      setDirection(last.dx, last.dy);
    } else {
      clearDirection();
    }
  });

  window.addEventListener('blur', () => {
    state.keyStack = [];
    clearDirection();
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

  window.DigDugGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
