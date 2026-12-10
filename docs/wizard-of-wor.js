(function () {
  const Core = window.WizardOfWorCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('wizard-of-wor-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('wizard-of-wor-journey');
  const journeyTitle = document.getElementById('wizard-of-wor-journey-title');
  const journeyText = document.getElementById('wizard-of-wor-journey-text');
  const journeyNext = document.getElementById('wizard-of-wor-journey-next');
  const logEl = document.getElementById('wizard-of-wor-log');
  const statusDot = document.getElementById('wizard-of-wor-status-dot');
  const statusText = document.getElementById('wizard-of-wor-status-text');
  const scoreEl = document.getElementById('wizard-of-wor-score');
  const waveEl = document.getElementById('wizard-of-wor-wave');
  const livesEl = document.getElementById('wizard-of-wor-lives');
  const killsEl = document.getElementById('wizard-of-wor-kills');
  const bestEl = document.getElementById('wizard-of-wor-best');
  const newButton = document.getElementById('wizard-of-wor-new');
  const fireButton = document.getElementById('wizard-of-wor-fire');
  const moveButtons = Array.from(document.querySelectorAll('[data-wizard-of-wor-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-wizard-of-wor-best';

  const state = {
    game: Core.create(),
    best: loadBest(),
    dpr: 1,
    lastPhase: null,
    lastTime: performance.now(),
    accumulator: 0,
    hudTimer: 0,
    beams: [],
    particles: [],
    rings: [],
    popups: [],
    banner: null,
    flashUntil: 0,
    flashColor: 'rgba(255, 255, 255, 0.35)',
    shakeUntil: 0,
    logLang: null,
    logLength: -1,
    keys: []
  };

  const specks = Array.from({ length: 50 }, (_, index) => ({
    x: (index * 139.1 + 21) % W,
    y: HEADER_H + (index * 87.3) % (H - HEADER_H),
    alpha: 0.04 + (index % 4) * 0.025
  }));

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
      if (typeof value === 'string' && value.startsWith('wizardofwor.')) {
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

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0e0a1e');
    sky.addColorStop(0.55, '#0c1020');
    sky.addColorStop(1, '#05070f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 300, 20, 360, 300, 360);
    glow.addColorStop(0, 'rgba(167, 139, 250, 0.12)');
    glow.addColorStop(0.6, 'rgba(96, 165, 250, 0.04)');
    glow.addColorStop(1, 'rgba(96, 165, 250, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    specks.forEach((speck) => {
      ctx.fillStyle = `rgba(220, 210, 255, ${speck.alpha})`;
      ctx.fillRect(speck.x, speck.y, 1, 1);
    });
  }

  function drawMaze() {
    const game = state.game;
    const counts = Core.counts(game);
    const width = Core.COLS * Core.CELL;
    const height = Core.ROWS * Core.CELL;
    ctx.save();
    ctx.fillStyle = '#080c17';
    ctx.fillRect(Core.BOARD_X, Core.BOARD_Y, width, height);
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.55)';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(167, 139, 250, 0.3)';
    ctx.shadowBlur = 14;
    roundRect(Core.BOARD_X - 6, Core.BOARD_Y - 6, width + 12, height + 12, 14);
    ctx.stroke();
    ctx.restore();
    counts.walls.forEach((cell) => {
      const x = Core.BOARD_X + cell.col * Core.CELL;
      const y = Core.BOARD_Y + cell.row * Core.CELL;
      const stone = ctx.createLinearGradient(x, y, x, y + Core.CELL);
      stone.addColorStop(0, '#3a2d5c');
      stone.addColorStop(0.5, '#241a3f');
      stone.addColorStop(1, '#150e28');
      ctx.fillStyle = stone;
      roundRect(x + 2, y + 2, Core.CELL - 4, Core.CELL - 4, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.15)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.18)';
      ctx.fillRect(x + 8, y + 7, Core.CELL - 16, 2);
    });
  }

  function drawBeams() {
    state.beams.forEach((beam) => {
      if (!beam.path.length) {
        return;
      }
      const alpha = Math.max(0, beam.life / beam.maxLife);
      const from = Core.cellCenter(beam.from.col, beam.from.row);
      const last = beam.path[beam.path.length - 1];
      const to = Core.cellCenter(last.col, last.row);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = beam.color;
      ctx.shadowColor = beam.color;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawPlayer() {
    const game = state.game;
    const point = Core.cellCenter(game.player.col, game.player.row);
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const angle = Math.atan2(game.player.dirY || -1, game.player.dirX || 0);
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(point.x, point.y);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(253, 224, 71, 0.9)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, 9);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, -9);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#2a143f';
    ctx.beginPath();
    ctx.moveTo(-2, -10);
    ctx.lineTo(0, -20);
    ctx.lineTo(6, -9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a78bfa';
    ctx.beginPath();
    ctx.arc(0, -16, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawEnemies() {
    const game = state.game;
    const time = performance.now() / 1000;
    game.enemies.forEach((enemy, index) => {
      const point = Core.cellCenter(enemy.col, enemy.row);
      if (enemy.hidden) {
        const shimmer = (Math.sin(time * 2 + index) + 1) / 2;
        if (shimmer < 0.55) {
          return;
        }
        ctx.save();
        ctx.globalAlpha = 0.12 + shimmer * 0.1;
        ctx.fillStyle = enemy.type === 'wizard' ? '#a78bfa' : '#67e8f9';
        ctx.beginPath();
        ctx.arc(point.x, point.y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }
      if (enemy.type === 'wizard') {
        // The wizard stays hidden until the radar catches him; draw his hat only.
        ctx.save();
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = '#a78bfa';
        ctx.beginPath();
        ctx.moveTo(point.x, point.y - 18);
        ctx.lineTo(point.x + 14, point.y + 10);
        ctx.lineTo(point.x - 14, point.y + 10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        return;
      }
      const colors = ['#f472b6', '#fb923c', '#34d399', '#60a5fa', '#c084fc'];
      const color = colors[index % colors.length];
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#120c20';
      ctx.beginPath();
      ctx.arc(-4, -2, 2.2, 0, Math.PI * 2);
      ctx.arc(4, -2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8f5ff';
      ctx.beginPath();
      ctx.arc(-4, -2, 0.9, 0, Math.PI * 2);
      ctx.arc(4, -2, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.lineTo(-11, -16);
      ctx.moveTo(8, -10);
      ctx.lineTo(11, -16);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawRadar() {
    const game = state.game;
    const radar = Core.counts(game).radar;
    ctx.save();
    roundRect(radar.x, radar.y, radar.width, radar.height, 8);
    ctx.fillStyle = 'rgba(6, 10, 18, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(103, 232, 249, 0.55)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(t('wizardofwor.radar'), radar.x + 8, radar.y + 5);
    const boardW = Core.COLS * Core.CELL;
    const boardH = Core.ROWS * Core.CELL;
    for (let col = 1; col < Core.COLS; col += 1) {
      const x = radar.x + (col / Core.COLS) * radar.width;
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.06)';
      ctx.beginPath();
      ctx.moveTo(x, radar.y + 14);
      ctx.lineTo(x, radar.y + radar.height - 4);
      ctx.stroke();
    }
    const px = radar.x + (game.player.col + 0.5) / Core.COLS * radar.width;
    const py = radar.y + 14 + (game.player.row + 0.5) / Core.ROWS * (radar.height - 18);
    ctx.fillStyle = '#8ce99a';
    ctx.shadowColor = '#8ce99a';
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.arc(px, py, 2.6, 0, Math.PI * 2);
    ctx.fill();
    const blink = Math.floor(performance.now() / 220) % 2 === 0;
    game.enemies.forEach((enemy) => {
      if (enemy.hidden && !blink) {
        return;
      }
      const x = radar.x + (enemy.col + 0.5) / Core.COLS * radar.width;
      const y = radar.y + 14 + (enemy.row + 0.5) / Core.ROWS * (radar.height - 18);
      ctx.fillStyle = enemy.type === 'wizard' ? '#a78bfa' : enemy.type === 'worluk' ? '#67e8f9' : '#f472b6';
      ctx.beginPath();
      ctx.arc(x, y, enemy.type === 'wizard' ? 3 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const alpha = Math.max(0, ring.life / ring.maxLife);
      ctx.save();
      ctx.strokeStyle = ring.color.replace('ALPHA', String(alpha * 0.75));
      ctx.lineWidth = 2 + (1 - alpha) * 3;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius * (1.15 - alpha * 0.55), 0, Math.PI * 2);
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
      ctx.fillStyle = popup.color || '#fde047';
      ctx.font = '900 16px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawHeader() {
    const game = state.game;
    const counts = Core.counts(game);
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#140f2a');
    header.addColorStop(1, '#070a14');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(167, 139, 250, 0.3)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f4f0ff';
    ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('wizardofwor.logo'), 26, 26);
    ctx.fillStyle = 'rgba(244, 240, 255, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('wizardofwor.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f4f0ff';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('wizardofwor.waveShort'), { wave: game.wave, max: game.maxWave }), W - 26, 21);
    ctx.fillStyle = '#fde047';
    ctx.fillText(format(t('wizardofwor.killsShort'), { kills: game.kills, quota: game.quota }), W - 26, 38);
    ctx.fillStyle = 'rgba(244, 240, 255, 0.62)';
    ctx.fillText(format(t('wizardofwor.enemiesShort'), { enemies: counts.enemies.length }), W - 26, 55);
    const barX = 26;
    const barY = HEADER_H - 6;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(167, 139, 250, 0.16)';
    roundRect(barX, barY, barW, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    roundRect(barX, barY, Math.max(3, barW * (game.kills / game.quota)), 3, 1.5);
    ctx.fill();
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
    ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 400;
    const height = 88;
    const x = (W - width) / 2;
    const y = 280;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(6, 4, 12, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f4f0ff';
    ctx.font = '900 25px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(220, 210, 255, 0.78)';
    ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 62);
    ctx.restore();
  }

  function drawFlash() {
    const now = performance.now();
    if (now >= state.flashUntil) {
      return;
    }
    const remaining = state.flashUntil - now;
    ctx.save();
    ctx.globalAlpha = Math.min(0.6, remaining / 320);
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
      const strength = ((state.shakeUntil - now) / 240) * 5;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawBackground();
    drawMaze();
    drawBeams();
    drawEnemies();
    drawPlayer();
    drawRadar();
    drawEffects();
    ctx.restore();
    drawHeader();
    drawBanner();
    drawFlash();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 500);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    const counts = Core.counts(game);
    if (game.phase === 'ready') {
      return t('wizardofwor.readyStatus');
    }
    if (game.phase === 'won') {
      return t('wizardofwor.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('wizardofwor.lostStatus');
    }
    return format(t('wizardofwor.playingStatus'), {
      wave: game.wave,
      kills: game.kills,
      quota: game.quota,
      enemies: counts.enemies.length
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const counts = Core.counts(game);
    const near = game.enemies.some((enemy) => (
      Math.abs(enemy.col - game.player.col) + Math.abs(enemy.row - game.player.row) <= 3
    ));
    const dotPhase = game.phase === 'playing' && (near || counts.enemies.some((enemy) => enemy.type === 'wizard')) ? 'danger' : game.phase;
    statusDot.className = `wizard-of-wor-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    waveEl.textContent = format(t('wizardofwor.waveValue'), { wave: game.wave, max: game.maxWave });
    livesEl.textContent = String(game.lives);
    killsEl.textContent = format(t('wizardofwor.killsValue'), { kills: game.kills, quota: game.quota });
    bestEl.textContent = state.best === null
      ? t('wizardofwor.bestNone')
      : format(t('wizardofwor.bestLine'), { best: state.best });
  }

  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
    fireButton.disabled = !playing;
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
      line.className = 'wizard-of-wor-line is-system';
      line.textContent = t('wizardofwor.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `wizard-of-wor-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('wizardofwor.readyTitle');
      journeyText.textContent = t('wizardofwor.readyText');
      journeyNext.textContent = t('wizardofwor.enterArena');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('wizardofwor.wonTitle');
      journeyText.textContent = format(t('wizardofwor.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('wizardofwor.playAgain');
    } else {
      journeyTitle.textContent = t('wizardofwor.lostTitle');
      journeyText.textContent = format(t('wizardofwor.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('wizardofwor.playAgain');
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
      const velocity = (speed || 80) * (0.35 + Math.random());
      const life = 0.3 + Math.random() * 0.4;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life,
        maxLife: 0.7,
        color,
        size: 1.4 + Math.random() * 2.4
      });
    }
  }

  function spawnPopup(x, y, text, color) {
    state.popups.push({
      x,
      y,
      text,
      color: color || '#fde047',
      life: 0.9,
      maxLife: 0.9
    });
  }

  function spawnRing(x, y, color, maxLife) {
    state.rings.push({
      x,
      y,
      color,
      life: maxLife || 0.45,
      maxLife: maxLife || 0.45,
      radius: 10
    });
  }

  function updateEffects(dt) {
    state.beams.forEach((beam) => {
      beam.life -= dt;
    });
    state.beams = state.beams.filter((beam) => beam.life > 0);
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 15 * dt;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.rings.forEach((ring) => {
      ring.radius += 90 * dt;
      ring.life -= dt;
    });
    state.rings = state.rings.filter((ring) => ring.life > 0);
    state.popups.forEach((popup) => {
      popup.y -= 22 * dt;
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'fire') {
        state.beams.push({
          from: event.from,
          path: event.path,
          color: '#fde047',
          life: 0.13,
          maxLife: 0.13
        });
      } else if (event.type === 'kill') {
        spawnBurst(event.x, event.y, '#f472b6', 14, 120);
        spawnPopup(event.x, event.y - 18, `+${event.points}`, '#fde047');
        state.shakeUntil = now + 100;
      } else if (event.type === 'worlukSpawn') {
        state.banner = {
          title: t('wizardofwor.worlukBanner'),
          sub: t('wizardofwor.worlukSub'),
          until: now + 1000
        };
      } else if (event.type === 'worlukKill') {
        spawnBurst(event.x, event.y, '#67e8f9', 20, 150);
        spawnPopup(event.x, event.y - 20, `+${event.points}`, '#67e8f9');
        state.flashUntil = now + 180;
        state.flashColor = 'rgba(103, 232, 249, 0.22)';
      } else if (event.type === 'wizardSpawn') {
        state.banner = {
          title: t('wizardofwor.wizardBanner'),
          sub: t('wizardofwor.wizardSub'),
          until: now + 1200
        };
        state.flashUntil = now + 220;
        state.flashColor = 'rgba(167, 139, 250, 0.22)';
      } else if (event.type === 'wizardHit') {
        spawnBurst(event.x, event.y, '#a78bfa', 10, 110);
        spawnPopup(event.x, event.y - 18, `${event.hp}`, '#a78bfa');
      } else if (event.type === 'wizardKill') {
        spawnBurst(event.x, event.y, '#a78bfa', 30, 170);
        spawnRing(event.x, event.y, 'rgba(167, 139, 250, ALPHA)', 0.8);
        spawnPopup(event.x, event.y - 26, `+${event.points}`, '#a78bfa');
        state.flashUntil = now + 300;
        state.flashColor = 'rgba(255, 255, 255, 0.28)';
        state.shakeUntil = now + 380;
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'waveClear') {
        spawnBurst(W / 2, 300, '#fde047', 32, 170);
        state.banner = {
          title: format(t('wizardofwor.waveClearBanner'), { wave: event.wave }),
          sub: format(t('wizardofwor.waveClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 255, 255, 0.24)';
        state.shakeUntil = now + 320;
      } else if (event.type === 'waveStart') {
        state.banner = {
          title: format(t('wizardofwor.waveBanner'), { wave: event.wave }),
          sub: t('wizardofwor.waveStartSub'),
          until: now + 1000
        };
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
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  function scrollJourneyIntoView() {
    const header = document.querySelector('.site-header');
    const offset = (header ? header.offsetHeight : 0) + 8;
    const top = journey.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  function startGame() {
    state.game = Core.create();
    Core.start(state.game);
    state.lastPhase = 'playing';
    state.accumulator = 0;
    state.hudTimer = 0;
    state.lastTime = performance.now();
    state.beams = [];
    state.particles = [];
    state.rings = [];
    state.popups = [];
    state.banner = {
      title: format(t('wizardofwor.waveBanner'), { wave: 1 }),
      sub: t('wizardofwor.waveStartSub'),
      until: performance.now() + 1000
    };
    state.flashUntil = 0;
    state.shakeUntil = 0;
    state.logLang = null;
    state.logLength = -1;
    state.keys = [];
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
    const [dx, dy] = button.dataset.wizardOfWorMove.split(',').map(Number);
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

  fireButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    Core.setFiring(state.game, true);
    fireButton.classList.add('is-active');
    if (fireButton.setPointerCapture) {
      fireButton.setPointerCapture(event.pointerId);
    }
    canvas.focus({ preventScroll: true });
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => {
    fireButton.addEventListener(name, () => {
      fireButton.classList.remove('is-active');
      Core.setFiring(state.game, false);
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
    if (key === ' ' || key === 'enter') {
      if (target && target.closest && target.closest('button, a')) {
        return;
      }
      event.preventDefault();
      Core.setFiring(state.game, true);
      return;
    }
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
    if (key === ' ' || key === 'enter') {
      Core.setFiring(state.game, false);
      return;
    }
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
    Core.setFiring(state.game, false);
    fireButton.classList.remove('is-active');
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

  window.WizardOfWorGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
