(function () {
  const Core = window.QixCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('qix-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('qix-journey');
  const journeyTitle = document.getElementById('qix-journey-title');
  const journeyText = document.getElementById('qix-journey-text');
  const journeyNext = document.getElementById('qix-journey-next');
  const logEl = document.getElementById('qix-log');
  const statusDot = document.getElementById('qix-status-dot');
  const statusText = document.getElementById('qix-status-text');
  const scoreEl = document.getElementById('qix-score');
  const roundEl = document.getElementById('qix-round');
  const livesEl = document.getElementById('qix-lives');
  const claimedEl = document.getElementById('qix-claimed');
  const bestEl = document.getElementById('qix-best');
  const newButton = document.getElementById('qix-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-qix-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-qix-best';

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
    flashCells: [],
    flashCellsUntil: 0,
    logLang: null,
    logLength: -1,
    keys: []
  };

  const specks = Array.from({ length: 60 }, (_, index) => ({
    x: (index * 149.3 + 23) % W,
    y: HEADER_H + (index * 79.9) % (H - HEADER_H),
    alpha: 0.04 + (index % 4) * 0.03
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
      if (typeof value === 'string' && value.startsWith('qix.')) {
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
    sky.addColorStop(0, '#061514');
    sky.addColorStop(0.55, '#081a22');
    sky.addColorStop(1, '#050d14');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 340, 30, 360, 340, 380);
    glow.addColorStop(0, 'rgba(52, 211, 153, 0.12)');
    glow.addColorStop(0.55, 'rgba(45, 212, 191, 0.05)');
    glow.addColorStop(1, 'rgba(45, 212, 191, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    specks.forEach((speck) => {
      ctx.fillStyle = `rgba(190, 255, 235, ${speck.alpha})`;
      ctx.fillRect(speck.x, speck.y, 1, 1);
    });
  }

  function cellRect(col, row) {
    return {
      x: Core.BOARD_X + col * Core.CELL,
      y: Core.BOARD_Y + row * Core.CELL,
      size: Core.CELL
    };
  }

  function drawBoard() {
    const game = state.game;
    const x = Core.BOARD_X;
    const y = Core.BOARD_Y;
    const width = Core.COLS * Core.CELL;
    const height = Core.ROWS * Core.CELL;
    const flashSet = new Set();
    if (performance.now() < state.flashCellsUntil) {
      state.flashCells.forEach((cell) => flashSet.add(`${cell.col},${cell.row}`));
    }
    ctx.save();
    ctx.fillStyle = '#07111c';
    ctx.fillRect(x, y, width, height);
    for (let col = 0; col < Core.COLS; col += 1) {
      for (let row = 0; row < Core.ROWS; row += 1) {
        const key = `${col},${row}`;
        const rect = cellRect(col, row);
        const claimed = game.claimed.has(key);
        const trail = game.trailSet.has(key);
        const border = col === 0 || col === Core.COLS - 1 || row === 0 || row === Core.ROWS - 1;
        if (trail) {
          ctx.fillStyle = flashSet.has(key) ? '#f7ffc2' : '#d9ff7a';
          ctx.shadowColor = '#d9ff7a';
          ctx.shadowBlur = 10;
          ctx.fillRect(rect.x + 3, rect.y + 3, rect.size - 6, rect.size - 6);
          ctx.shadowBlur = 0;
        } else if (claimed) {
          ctx.fillStyle = border ? '#12564e' : '#0f403a';
          ctx.fillRect(rect.x + 0.5, rect.y + 0.5, rect.size - 1, rect.size - 1);
          if (flashSet.has(key)) {
            ctx.fillStyle = 'rgba(217, 255, 122, 0.45)';
            ctx.fillRect(rect.x + 2, rect.y + 2, rect.size - 4, rect.size - 4);
          }
          ctx.strokeStyle = 'rgba(132, 255, 214, 0.14)';
          ctx.lineWidth = 1;
          ctx.strokeRect(rect.x + 4.5, rect.y + 4.5, rect.size - 9, rect.size - 9);
        } else {
          ctx.fillStyle = '#07111c';
          ctx.fillRect(rect.x + 1, rect.y + 1, rect.size - 2, rect.size - 2);
          ctx.fillStyle = 'rgba(132, 255, 214, 0.09)';
          ctx.beginPath();
          ctx.arc(rect.x + rect.size / 2, rect.y + rect.size / 2, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(132, 255, 214, 0.08)';
        ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.size - 1, rect.size - 1);
      }
    }
    ctx.strokeStyle = 'rgba(132, 255, 214, 0.55)';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(52, 211, 153, 0.35)';
    ctx.shadowBlur = 14;
    roundRect(x - 6, y - 6, width + 12, height + 12, 14);
    ctx.stroke();
    ctx.restore();
  }

  function drawTrailHead() {
    const game = state.game;
    if (!game.trail.length) {
      return;
    }
    const head = game.trail[game.trail.length - 1];
    const point = Core.cellCenter(head.col, head.row);
    ctx.save();
    ctx.strokeStyle = 'rgba(217, 255, 122, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 14 + Math.sin(game.time * 8) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayer() {
    const game = state.game;
    const point = Core.cellCenter(game.player.col, game.player.row);
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const angle = Math.atan2(game.player.dirY || 0, game.player.dirX || 1);
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(point.x, point.y);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(240, 255, 235, 0.9)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#f2fff0';
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-8, 9);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, -9);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a2a24';
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(-4, 4);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-4, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawQix() {
    const game = state.game;
    if (!game.qix) {
      return;
    }
    const qix = game.qix;
    const hue = (game.time * 70) % 360;
    ctx.save();
    ctx.translate(qix.x, qix.y);
    ctx.shadowColor = `hsl(${hue}, 90%, 65%)`;
    ctx.shadowBlur = 22;
    ctx.rotate(game.time * 1.7);
    ctx.fillStyle = `hsl(${hue}, 85%, 62%)`;
    ctx.beginPath();
    ctx.moveTo(0, -19);
    ctx.lineTo(14, 0);
    ctx.lineTo(0, 19);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-game.time * 3.1);
    ctx.fillStyle = 'rgba(10, 20, 25, 0.78)';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(7, 0);
    ctx.lineTo(0, 12);
    ctx.lineTo(-7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f4fff8';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    for (let index = 0; index < 3; index += 1) {
      const angle = game.time * 2 + index * (Math.PI * 2 / 3);
      const radius = 26 + Math.sin(game.time * 4 + index) * 3;
      ctx.fillStyle = `hsl(${(hue + index * 50) % 360}, 90%, 70%)`;
      ctx.beginPath();
      ctx.arc(qix.x + Math.cos(angle) * radius, qix.y + Math.sin(angle) * radius, 2, 0, Math.PI * 2);
      ctx.fill();
    }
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
      ctx.fillStyle = popup.color || '#f2fff0';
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
    header.addColorStop(0, '#051b17');
    header.addColorStop(1, '#040d0c');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#eafff4';
    ctx.font = '900 25px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('qix.logo'), 26, 26);
    ctx.fillStyle = 'rgba(234, 255, 244, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('qix.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#eafff4';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('qix.roundShort'), { round: game.round, max: game.maxRound }), W - 26, 22);
    ctx.fillStyle = '#d9ff7a';
    ctx.fillText(format(t('qix.claimedShort'), { percent: counts.percent }), W - 26, 39);
    // Claim progress bar along the header base.
    const barX = 26;
    const barY = HEADER_H - 7;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(132, 255, 214, 0.15)';
    roundRect(barX, barY, barW, 3, 1.5);
    ctx.fill();
    const ratio = Math.min(1, counts.percent / 80);
    ctx.fillStyle = ratio >= 1 ? '#d9ff7a' : '#34d399';
    roundRect(barX, barY, Math.max(3, barW * ratio), 3, 1.5);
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
    ctx.fillStyle = 'rgba(3, 12, 10, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(132, 255, 214, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#eafff4';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(190, 255, 235, 0.78)';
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
    drawTrailHead();
    drawQix();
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
    const percent = Core.counts(game).percent;
    if (game.phase === 'ready') {
      return t('qix.readyStatus');
    }
    if (game.phase === 'won') {
      return t('qix.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('qix.lostStatus');
    }
    return format(t('qix.playingStatus'), { round: game.round, percent });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    let dotPhase = game.phase;
    if (game.phase === 'playing' && game.trail.length) {
      dotPhase = 'danger';
    }
    statusDot.className = `qix-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    const counts = Core.counts(game);
    scoreEl.textContent = String(game.score);
    roundEl.textContent = format(t('qix.roundValue'), { round: game.round, max: game.maxRound });
    livesEl.textContent = String(game.lives);
    claimedEl.textContent = format(t('qix.claimedValue'), { percent: counts.percent });
    bestEl.textContent = state.best === null
      ? t('qix.bestNone')
      : format(t('qix.bestLine'), { best: state.best });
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
      line.className = 'qix-line is-system';
      line.textContent = t('qix.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `qix-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('qix.readyTitle');
      journeyText.textContent = t('qix.readyText');
      journeyNext.textContent = t('qix.startDrawing');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('qix.wonTitle');
      journeyText.textContent = format(t('qix.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('qix.playAgain');
    } else {
      journeyTitle.textContent = t('qix.lostTitle');
      journeyText.textContent = format(t('qix.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('qix.playAgain');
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
      color: color || '#f2fff0',
      life: 0.95,
      maxLife: 0.95
    });
  }

  function spawnRing(x, y, color, maxLife) {
    state.rings.push({
      x,
      y,
      color,
      life: maxLife || 0.45,
      maxLife: maxLife || 0.45,
      radius: 12
    });
  }

  function updateEffects(dt) {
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
      if (event.type === 'claim') {
        state.flashCells = event.cells.slice();
        state.flashCellsUntil = now + 380;
        const sample = event.cells.slice(0, 12);
        sample.forEach((cell, index) => {
          const point = Core.cellCenter(cell.col, cell.row);
          spawnBurst(point.x, point.y, index % 2 ? '#d9ff7a' : '#34d399', 2, 60);
        });
        const playerPoint = Core.cellCenter(state.game.player.col, state.game.player.row);
        spawnRing(playerPoint.x, playerPoint.y, 'rgba(217, 255, 122, ALPHA)', 0.55);
        spawnPopup(playerPoint.x, playerPoint.y - 24, `+${event.points}`, '#d9ff7a');
        state.shakeUntil = now + 110;
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'roundClear') {
        spawnBurst(W / 2, 300, '#d9ff7a', 34, 170);
        state.banner = {
          title: format(t('qix.roundClearBanner'), { round: event.round }),
          sub: format(t('qix.roundClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.flashUntil = now + 260;
        state.flashColor = 'rgba(255, 255, 255, 0.26)';
        state.shakeUntil = now + 320;
      } else if (event.type === 'roundStart') {
        state.banner = {
          title: format(t('qix.roundBanner'), { round: event.round }),
          sub: t('qix.roundStartSub'),
          until: now + 1100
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
    state.flashCells = [];
    state.flashCellsUntil = 0;
    state.banner = {
      title: format(t('qix.roundBanner'), { round: 1 }),
      sub: t('qix.roundStartSub'),
      until: performance.now() + 1100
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
    const [dx, dy] = button.dataset.qixMove.split(',').map(Number);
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

  window.QixGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
