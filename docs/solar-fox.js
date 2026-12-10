(function () {
  const Core = window.SolarFoxCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('solar-fox-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('solar-fox-journey');
  const journeyTitle = document.getElementById('solar-fox-journey-title');
  const journeyText = document.getElementById('solar-fox-journey-text');
  const journeyNext = document.getElementById('solar-fox-journey-next');
  const logEl = document.getElementById('solar-fox-log');
  const statusDot = document.getElementById('solar-fox-status-dot');
  const statusText = document.getElementById('solar-fox-status-text');
  const scoreEl = document.getElementById('solar-fox-score');
  const waveEl = document.getElementById('solar-fox-wave');
  const livesEl = document.getElementById('solar-fox-lives');
  const starsEl = document.getElementById('solar-fox-stars');
  const bestEl = document.getElementById('solar-fox-best');
  const newButton = document.getElementById('solar-fox-new');
  const fireButton = document.getElementById('solar-fox-fire');
  const moveButtons = Array.from(document.querySelectorAll('[data-solar-fox-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-solar-fox-best';
  const FOX_COLORS = ['#ffb703', '#ff7b54', '#ffd166'];

  const state = {
    game: Core.create(),
    best: loadBest(),
    dpr: 1,
    lastPhase: null,
    lastTime: performance.now(),
    accumulator: 0,
    hudTimer: 0,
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

  const stars = Array.from({ length: 70 }, (_, index) => ({
    x: (index * 151.3 + 19) % W,
    y: HEADER_H + (index * 83.7) % (H - HEADER_H),
    size: index % 13 === 0 ? 2 : 1,
    alpha: 0.06 + (index % 5) * 0.045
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
      if (typeof value === 'string' && value.startsWith('solarfox.')) {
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
    sky.addColorStop(0, '#160f08');
    sky.addColorStop(0.5, '#0c1024');
    sky.addColorStop(1, '#070a18');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const sun = ctx.createRadialGradient(360, 170, 20, 360, 170, 300);
    sun.addColorStop(0, 'rgba(255, 183, 3, 0.2)');
    sun.addColorStop(0.5, 'rgba(255, 123, 84, 0.08)');
    sun.addColorStop(1, 'rgba(255, 123, 84, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);

    stars.forEach((star) => {
      ctx.fillStyle = `rgba(255, 236, 210, ${star.alpha})`;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    });
  }

  function drawBoard() {
    const x = Core.BOARD_X;
    const y = Core.BOARD_Y;
    const width = Core.COLS * Core.CELL;
    const height = Core.ROWS * Core.CELL;
    ctx.save();
    roundRect(x - 10, y - 10, width + 20, height + 20, 18);
    ctx.fillStyle = 'rgba(9, 13, 27, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 183, 3, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.shadowColor = 'rgba(255, 183, 3, 0.25)';
    ctx.shadowBlur = 18;
    ctx.strokeStyle = 'rgba(255, 183, 3, 0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.shadowBlur = 0;
    for (let col = 1; col < Core.COLS; col += 1) {
      ctx.strokeStyle = 'rgba(255, 214, 140, 0.06)';
      ctx.beginPath();
      ctx.moveTo(x + col * Core.CELL, y);
      ctx.lineTo(x + col * Core.CELL, y + height);
      ctx.stroke();
    }
    for (let row = 1; row < Core.ROWS; row += 1) {
      ctx.strokeStyle = 'rgba(255, 214, 140, 0.06)';
      ctx.beginPath();
      ctx.moveTo(x, y + row * Core.CELL);
      ctx.lineTo(x + width, y + row * Core.CELL);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStars() {
    const game = state.game;
    const keys = Core.counts(game).stars;
    keys.forEach((cell, index) => {
      const point = Core.cellCenter(cell.col, cell.row);
      const pulse = 0.8 + Math.sin(game.time * 4 + index * 0.7) * 0.2;
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(Math.PI / 4);
      ctx.shadowColor = '#ffe08a';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffe08a';
      const size = 5.5 * pulse;
      ctx.fillRect(-size / 2, -size / 2, size, size);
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
    ctx.shadowColor = 'rgba(140, 246, 255, 0.9)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#bdfaff';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, 12);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, -12);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#123044';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-4, 5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-4, -5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 183, 3, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-11, -3);
    ctx.lineTo(-20 - Math.random() * 5, 0);
    ctx.lineTo(-11, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFoxes() {
    const game = state.game;
    game.foxes.forEach((fox, index) => {
      const color = FOX_COLORS[index % FOX_COLORS.length];
      const angle = Math.atan2(fox.vy, fox.vx);
      ctx.save();
      ctx.translate(fox.x, fox.y);
      ctx.rotate(angle);
      const tail = 28 + Math.sin(game.time * 6 + index) * 5;
      const tailGradient = ctx.createLinearGradient(-tail, 0, 0, 0);
      tailGradient.addColorStop(0, 'rgba(255, 183, 3, 0)');
      tailGradient.addColorStop(1, color);
      ctx.strokeStyle = tailGradient;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-tail, 0);
      ctx.lineTo(-4, 0);
      ctx.stroke();
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#201007';
      ctx.beginPath();
      ctx.arc(-2, -3, 2.2, 0, Math.PI * 2);
      ctx.arc(3, 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(16, -5);
      ctx.lineTo(14, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  function drawShots() {
    state.game.shots.forEach((shot) => {
      const angle = Math.atan2(shot.vy, shot.vx);
      ctx.save();
      ctx.translate(shot.x, shot.y);
      ctx.rotate(angle);
      ctx.shadowColor = '#8cf5ff';
      ctx.shadowBlur = 9;
      ctx.fillStyle = '#d8ffff';
      roundRect(-8, -2, 16, 4, 2);
      ctx.fill();
      ctx.restore();
    });
    state.game.foxShots.forEach((shot) => {
      ctx.save();
      ctx.shadowColor = '#ff7b54';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ffb36b';
      ctx.beginPath();
      ctx.arc(shot.x, shot.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(shot.x - 1, shot.y - 1, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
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
      ctx.fillStyle = popup.color || '#ffe7b0';
      ctx.font = '900 16px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#1a1208');
    header.addColorStop(1, '#090c19');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(255, 183, 3, 0.28)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff1cf';
    ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('solarfox.logo'), 26, 27);
    ctx.fillStyle = 'rgba(255, 241, 207, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('solarfox.logoSub'), 27, 46);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff1cf';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('solarfox.waveShort'), { wave: game.wave, max: game.maxWave }), W - 26, 22);
    ctx.fillStyle = 'rgba(255, 241, 207, 0.68)';
    ctx.fillText(format(t('solarfox.starsShort'), { stars: Core.counts(game).starsLeft }), W - 26, 39);
    ctx.fillStyle = '#ffb703';
    ctx.fillText(format(t('solarfox.foxesShort'), { foxes: game.foxes.length }), W - 26, 56);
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
    ctx.fillStyle = 'rgba(9, 8, 16, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 183, 3, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff1cf';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(255, 222, 166, 0.8)';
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
    drawBoard();
    drawStars();
    drawShots();
    drawFoxes();
    drawPlayer();
    drawEffects();
    ctx.restore();
    drawHeader();
    drawBanner();
    drawFlash();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 500);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.46)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('solarfox.readyStatus');
    }
    if (game.phase === 'won') {
      return t('solarfox.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('solarfox.lostStatus');
    }
    return format(t('solarfox.playingStatus'), {
      wave: game.wave,
      stars: Core.counts(game).starsLeft,
      foxes: game.foxes.length
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.foxes.length >= 1 + game.wave ? 'danger' : game.phase;
    statusDot.className = `solar-fox-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    waveEl.textContent = format(t('solarfox.waveValue'), { wave: game.wave, max: game.maxWave });
    livesEl.textContent = String(game.lives);
    starsEl.textContent = String(Core.counts(game).starsLeft);
    bestEl.textContent = state.best === null
      ? t('solarfox.bestNone')
      : format(t('solarfox.bestLine'), { best: state.best });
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
      line.className = 'solar-fox-line is-system';
      line.textContent = t('solarfox.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `solar-fox-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('solarfox.readyTitle');
      journeyText.textContent = t('solarfox.readyText');
      journeyNext.textContent = t('solarfox.enterGrid');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('solarfox.wonTitle');
      journeyText.textContent = format(t('solarfox.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('solarfox.playAgain');
    } else {
      journeyTitle.textContent = t('solarfox.lostTitle');
      journeyText.textContent = format(t('solarfox.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('solarfox.playAgain');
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
      color: color || '#ffe7b0',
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
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 20 * dt;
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
      if (event.type === 'star') {
        const point = Core.cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#ffe08a', 7, 80);
        spawnPopup(point.x, point.y - 14, `+${event.points}`, '#ffe08a');
      } else if (event.type === 'foxKill') {
        spawnBurst(event.x, event.y, '#ffb703', 16, 130);
        spawnRing(event.x, event.y, 'rgba(255, 183, 3, ALPHA)', 0.5);
        spawnPopup(event.x, event.y - 18, `+${event.points}`, '#ffb703');
        state.shakeUntil = now + 120;
      } else if (event.type === 'cancel') {
        spawnBurst(event.x, event.y, '#8cf5ff', 6, 80);
        spawnPopup(event.x, event.y - 12, `+${event.points}`, '#8cf5ff');
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b54', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 123, 84, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 84, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'waveClear') {
        spawnBurst(W / 2, 300, '#ffe08a', 30, 160);
        state.banner = {
          title: format(t('solarfox.waveClearBanner'), { wave: event.wave }),
          sub: format(t('solarfox.waveClearSub'), { bonus: event.bonus }),
          until: now + 1300
        };
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 255, 255, 0.24)';
        state.shakeUntil = now + 300;
      } else if (event.type === 'waveStart') {
        state.banner = {
          title: format(t('solarfox.waveBanner'), { wave: event.wave }),
          sub: t('solarfox.waveStartSub'),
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
    state.particles = [];
    state.rings = [];
    state.popups = [];
    state.banner = {
      title: format(t('solarfox.waveBanner'), { wave: 1 }),
      sub: t('solarfox.waveStartSub'),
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
    const [dx, dy] = button.dataset.solarFoxMove.split(',').map(Number);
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

  window.SolarFoxGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
