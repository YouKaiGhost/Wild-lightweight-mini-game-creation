(function () {
  const Core = window.PooyanCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('pooyan-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('pooyan-journey');
  const journeyTitle = document.getElementById('pooyan-journey-title');
  const journeyText = document.getElementById('pooyan-journey-text');
  const journeyNext = document.getElementById('pooyan-journey-next');
  const logEl = document.getElementById('pooyan-log');
  const statusDot = document.getElementById('pooyan-status-dot');
  const statusText = document.getElementById('pooyan-status-text');
  const scoreEl = document.getElementById('pooyan-score');
  const waveEl = document.getElementById('pooyan-wave');
  const livesEl = document.getElementById('pooyan-lives');
  const wolvesEl = document.getElementById('pooyan-wolves');
  const bestEl = document.getElementById('pooyan-best');
  const newButton = document.getElementById('pooyan-new');
  const fireButton = document.getElementById('pooyan-fire');
  const moveButtons = Array.from(document.querySelectorAll('[data-pooyan-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-pooyan-best';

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
    moveDir: 0
  };

  const stars = Array.from({ length: 80 }, (_, index) => ({
    x: (index * 141.3 + 17) % W,
    y: HEADER_H + (index * 79.7) % (H - HEADER_H),
    alpha: 0.06 + (index % 5) * 0.035,
    size: index % 11 === 0 ? 2 : 1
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
      if (typeof value === 'string' && value.startsWith('pooyan.')) {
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
    sky.addColorStop(0, '#0c0a1c');
    sky.addColorStop(0.55, '#171130');
    sky.addColorStop(1, '#0a0814');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    stars.forEach((star) => {
      ctx.fillStyle = `rgba(230, 225, 255, ${star.alpha})`;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    });
    // Moon.
    const moon = ctx.createRadialGradient(560, 150, 8, 560, 150, 90);
    moon.addColorStop(0, 'rgba(255, 244, 214, 0.85)');
    moon.addColorStop(0.3, 'rgba(255, 228, 170, 0.3)');
    moon.addColorStop(1, 'rgba(255, 228, 170, 0)');
    ctx.fillStyle = moon;
    ctx.beginPath();
    ctx.arc(560, 150, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff4d6';
    ctx.beginPath();
    ctx.arc(560, 150, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(196, 181, 253, 0.16)';
    ctx.beginPath();
    ctx.arc(548, 142, 7, 0, Math.PI * 2);
    ctx.arc(568, 160, 5, 0, Math.PI * 2);
    ctx.fill();
    // Cliff on the left.
    const cliff = ctx.createLinearGradient(0, 0, 130, 0);
    cliff.addColorStop(0, '#241b38');
    cliff.addColorStop(0.7, '#1a1429');
    cliff.addColorStop(1, 'rgba(26, 20, 41, 0)');
    ctx.fillStyle = cliff;
    ctx.beginPath();
    ctx.moveTo(0, HEADER_H);
    ctx.lineTo(132, HEADER_H);
    ctx.lineTo(104, 210);
    ctx.lineTo(124, 300);
    ctx.lineTo(96, 410);
    ctx.lineTo(122, 520);
    ctx.lineTo(88, 640);
    ctx.lineTo(0, 640);
    ctx.closePath();
    ctx.fill();
    // Bottom ledge.
    const ledge = ctx.createLinearGradient(0, 600, 0, H);
    ledge.addColorStop(0, 'rgba(60, 48, 84, 0.5)');
    ledge.addColorStop(1, 'rgba(15, 10, 24, 0.9)');
    ctx.fillStyle = ledge;
    ctx.fillRect(0, 600, W, 40);
  }

  function drawElevator() {
    const y = state.game.player.y;
    ctx.save();
    // Ropes.
    ctx.strokeStyle = 'rgba(220, 220, 255, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(166, HEADER_H);
    ctx.lineTo(166, y - 12);
    ctx.moveTo(214, HEADER_H);
    ctx.lineTo(214, y - 12);
    ctx.stroke();
    // Platform.
    ctx.fillStyle = '#4c3b6b';
    roundRect(148, y - 12, 84, 12, 5);
    ctx.fill();
    ctx.fillStyle = '#79639d';
    ctx.fillRect(154, y - 16, 72, 5);
    // Pulley.
    ctx.fillStyle = '#8b7bb0';
    ctx.beginPath();
    ctx.arc(190, HEADER_H + 10, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPig() {
    const y = state.game.player.y;
    const blink = state.game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(190, y - 28);
    ctx.shadowColor = 'rgba(255, 166, 190, 0.8)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ff9fb8';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Ears.
    ctx.fillStyle = '#f08aa6';
    ctx.beginPath();
    ctx.moveTo(-12, -12);
    ctx.lineTo(-17, -24);
    ctx.lineTo(-5, -18);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, -12);
    ctx.lineTo(17, -24);
    ctx.lineTo(5, -18);
    ctx.closePath();
    ctx.fill();
    // Snout and eyes.
    ctx.fillStyle = '#ffd3de';
    ctx.beginPath();
    ctx.ellipse(6, 5, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a1f3a';
    ctx.beginPath();
    ctx.arc(4, 4, 1.3, 0, Math.PI * 2);
    ctx.arc(9, 4, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1020';
    ctx.beginPath();
    ctx.arc(-5, -3, 2, 0, Math.PI * 2);
    ctx.arc(4, -4, 2, 0, Math.PI * 2);
    ctx.fill();
    // Bow.
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(22, 0, 15, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath();
    ctx.moveTo(22, -15);
    ctx.lineTo(22, 15);
    ctx.stroke();
    ctx.restore();
  }

  function drawWolves() {
    const game = state.game;
    game.wolves.forEach((wolf, index) => {
      const bob = Math.sin(game.time * 2 + wolf.phase) * 3;
      ctx.save();
      ctx.translate(wolf.x, wolf.y + bob);
      // Balloon.
      const balloon = ctx.createRadialGradient(-4, -30, 3, 0, -28, 22);
      balloon.addColorStop(0, '#ffd9e5');
      balloon.addColorStop(1, '#d65a7a');
      ctx.fillStyle = balloon;
      ctx.beginPath();
      ctx.ellipse(0, -28, 20, 23, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-12, -28);
      ctx.quadraticCurveTo(-4, -46, 8, -34);
      ctx.stroke();
      // Ropes.
      ctx.strokeStyle = 'rgba(240, 230, 255, 0.55)';
      ctx.beginPath();
      ctx.moveTo(-8, -8);
      ctx.lineTo(-6, 6);
      ctx.moveTo(8, -8);
      ctx.lineTo(6, 6);
      ctx.stroke();
      // Wolf body.
      ctx.fillStyle = index % 2 === 0 ? '#9ca3af' : '#c4b5a0';
      ctx.beginPath();
      ctx.ellipse(0, 12, 13, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Head.
      ctx.beginPath();
      ctx.arc(0, 2, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b2f2a';
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-12, -12);
      ctx.lineTo(-3, -8);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(8, -4);
      ctx.lineTo(12, -12);
      ctx.lineTo(3, -8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8f5ff';
      ctx.beginPath();
      ctx.arc(-3, 1, 1.8, 0, Math.PI * 2);
      ctx.arc(3, 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a1420';
      ctx.beginPath();
      ctx.arc(-3, 1, 0.8, 0, Math.PI * 2);
      ctx.arc(3, 1, 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4b2f39';
      ctx.beginPath();
      ctx.arc(0, 6, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawArrows() {
    state.game.arrows.forEach((arrow) => {
      ctx.save();
      ctx.translate(arrow.x, arrow.y);
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 8;
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(12, 0);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(8, -4);
      ctx.lineTo(8, 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(-18, -4);
      ctx.moveTo(-14, 0);
      ctx.lineTo(-18, 4);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawRocks() {
    state.game.rocks.forEach((rock) => {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.fillStyle = '#8b8b9e';
      ctx.shadowColor = 'rgba(200, 200, 220, 0.5)';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#5a5a6e';
      ctx.beginPath();
      ctx.arc(-2, -1, 2, 0, Math.PI * 2);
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
      ctx.fillStyle = popup.color || '#ffd166';
      ctx.font = '900 15px "Trebuchet MS", "Segoe UI", sans-serif';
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
    header.addColorStop(0, '#18112e');
    header.addColorStop(1, '#080612');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(244, 114, 182, 0.24)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff1f6';
    ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('pooyan.logo'), 26, 26);
    ctx.fillStyle = 'rgba(255, 241, 246, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('pooyan.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff1f6';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('pooyan.waveShort'), { wave: game.wave, max: game.maxWave }), W - 26, 21);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(format(t('pooyan.killsShort'), { kills: game.kills, quota: game.quota }), W - 26, 38);
    ctx.fillStyle = 'rgba(255, 241, 246, 0.62)';
    ctx.fillText(format(t('pooyan.wolvesShort'), { wolves: counts.wolves.length }), W - 26, 55);
    const barX = 26;
    const barY = HEADER_H - 6;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(244, 114, 182, 0.14)';
    roundRect(barX, barY, barW, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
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
    ctx.fillStyle = 'rgba(8, 4, 12, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff1f6';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(255, 220, 235, 0.78)';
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
    drawElevator();
    drawWolves();
    drawArrows();
    drawRocks();
    drawPig();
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
      return t('pooyan.readyStatus');
    }
    if (game.phase === 'won') {
      return t('pooyan.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('pooyan.lostStatus');
    }
    return format(t('pooyan.playingStatus'), {
      wave: game.wave,
      kills: game.kills,
      quota: game.quota,
      wolves: counts.wolves.length
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const danger = game.wolves.some((wolf) => wolf.y < 220);
    statusDot.className = `pooyan-status-dot ${danger && game.phase === 'playing' ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    waveEl.textContent = format(t('pooyan.waveValue'), { wave: game.wave, max: game.maxWave });
    livesEl.textContent = String(game.lives);
    wolvesEl.textContent = format(t('pooyan.wolvesValue'), { kills: game.kills, quota: game.quota });
    bestEl.textContent = state.best === null
      ? t('pooyan.bestNone')
      : format(t('pooyan.bestLine'), { best: state.best });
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
      line.className = 'pooyan-line is-system';
      line.textContent = t('pooyan.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `pooyan-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('pooyan.readyTitle');
      journeyText.textContent = t('pooyan.readyText');
      journeyNext.textContent = t('pooyan.ride');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('pooyan.wonTitle');
      journeyText.textContent = format(t('pooyan.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('pooyan.playAgain');
    } else {
      journeyTitle.textContent = t('pooyan.lostTitle');
      journeyText.textContent = format(t('pooyan.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('pooyan.playAgain');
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
      color: color || '#ffd166',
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
      if (event.type === 'wolfKill') {
        spawnBurst(event.x, event.y, '#ffb4c8', 14, 120);
        spawnPopup(event.x, event.y - 24, `+${event.points}`, '#ffd166');
        state.shakeUntil = now + 100;
      } else if (event.type === 'rockThrow') {
        spawnBurst(event.x, event.y, '#a1a1b5', 4, 60);
      } else if (event.type === 'rockCancel') {
        spawnBurst(event.x, event.y, '#a1a1b5', 6, 80);
        spawnPopup(event.x, event.y - 12, `+${event.points}`, '#d8d8e8');
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'wolfEscape') {
        spawnBurst(event.x, event.y, '#ff7b9c', 16, 140);
      } else if (event.type === 'waveClear') {
        spawnBurst(W / 2, 300, '#ffd166', 30, 160);
        state.banner = {
          title: format(t('pooyan.waveClearBanner'), { wave: event.wave }),
          sub: format(t('pooyan.waveClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 255, 255, 0.24)';
        state.shakeUntil = now + 300;
      } else if (event.type === 'waveStart') {
        state.banner = {
          title: format(t('pooyan.waveBanner'), { wave: event.wave }),
          sub: t('pooyan.waveStartSub'),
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
      title: format(t('pooyan.waveBanner'), { wave: 1 }),
      sub: t('pooyan.waveStartSub'),
      until: performance.now() + 1000
    };
    state.flashUntil = 0;
    state.shakeUntil = 0;
    state.logLang = null;
    state.logLength = -1;
    state.moveDir = 0;
    renderAll();
    canvas.focus({ preventScroll: true });
    scrollBoardIntoView();
  }

  moveButtons.forEach((button) => {
    const dir = Number(button.dataset.pooyanMove);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      state.moveDir = dir;
      Core.setMove(state.game, dir);
      button.classList.add('is-active');
      if (button.setPointerCapture) {
        button.setPointerCapture(event.pointerId);
      }
      canvas.focus({ preventScroll: true });
    });
    const release = () => {
      button.classList.remove('is-active');
      if (state.moveDir === dir) {
        state.moveDir = 0;
        Core.clearMove(state.game);
      }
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
    let dir = 0;
    if (key === 'arrowup' || key === 'w') {
      dir = -1;
    } else if (key === 'arrowdown' || key === 's') {
      dir = 1;
    } else {
      return;
    }
    event.preventDefault();
    state.moveDir = dir;
    Core.setMove(state.game, dir);
  });

  document.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      Core.setFiring(state.game, false);
      return;
    }
    if ((key === 'arrowup' || key === 'w') && state.moveDir === -1) {
      state.moveDir = 0;
      Core.clearMove(state.game);
    } else if ((key === 'arrowdown' || key === 's') && state.moveDir === 1) {
      state.moveDir = 0;
      Core.clearMove(state.game);
    }
  });

  window.addEventListener('blur', () => {
    state.moveDir = 0;
    Core.clearMove(state.game);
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

  window.PooyanGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
