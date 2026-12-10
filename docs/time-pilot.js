(function () {
  const Core = window.TimePilotCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('time-pilot-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('time-pilot-journey');
  const journeyTitle = document.getElementById('time-pilot-journey-title');
  const journeyText = document.getElementById('time-pilot-journey-text');
  const journeyNext = document.getElementById('time-pilot-journey-next');
  const logEl = document.getElementById('time-pilot-log');
  const statusDot = document.getElementById('time-pilot-status-dot');
  const statusText = document.getElementById('time-pilot-status-text');
  const scoreEl = document.getElementById('time-pilot-score');
  const eraEl = document.getElementById('time-pilot-era');
  const livesEl = document.getElementById('time-pilot-lives');
  const killsEl = document.getElementById('time-pilot-kills');
  const bestEl = document.getElementById('time-pilot-best');
  const newButton = document.getElementById('time-pilot-new');
  const fireButton = document.getElementById('time-pilot-fire');
  const moveButtons = Array.from(document.querySelectorAll('[data-time-pilot-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const CENTER = { x: 360, y: 352 };
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-time-pilot-best';
  const ERA_SKIES = [
    ['#251a2e', '#b06a3c'],
    ['#142742', '#3d7f9c'],
    ['#15261f', '#4f8a55'],
    ['#111a33', '#6b5aa6'],
    ['#160f2b', '#6d2d72']
  ];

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

  const clouds = Array.from({ length: 18 }, (_, index) => ({
    x: (index * 173.3 + 41) % Core.WORLD_W,
    y: (index * 211.7 + 77) % Core.WORLD_H,
    scale: 0.7 + (index % 4) * 0.18,
    alpha: 0.05 + (index % 3) * 0.025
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
      if (typeof value === 'string' && value.startsWith('timepilot.')) {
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

  function screenPoint(x, y) {
    const player = state.game.player;
    return {
      x: CENTER.x + Core.wrapDelta(x, player.x, Core.WORLD_W),
      y: CENTER.y + Core.wrapDelta(y, player.y, Core.WORLD_H)
    };
  }

  function onScreen(point, margin) {
    return point.x > -margin && point.x < W + margin && point.y > HEADER_H - margin && point.y < H + margin;
  }

  function drawBackground() {
    const era = state.game.era;
    const colors = ERA_SKIES[(era - 1) % ERA_SKIES.length];
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#080d19');
    sky.addColorStop(0.42, colors[0]);
    sky.addColorStop(1, colors[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const sun = ctx.createRadialGradient(520, 190, 10, 520, 190, 260);
    sun.addColorStop(0, 'rgba(255, 230, 170, 0.35)');
    sun.addColorStop(0.4, 'rgba(255, 170, 100, 0.12)');
    sun.addColorStop(1, 'rgba(255, 170, 100, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);

    clouds.forEach((cloud) => {
      const point = screenPoint(Core.wrap(cloud.x + state.game.time * 6, Core.WORLD_W), cloud.y);
      if (!onScreen(point, 90)) {
        return;
      }
      ctx.save();
      ctx.globalAlpha = cloud.alpha;
      ctx.fillStyle = '#f6fbff';
      ctx.beginPath();
      ctx.ellipse(point.x, point.y, 44 * cloud.scale, 16 * cloud.scale, 0, 0, Math.PI * 2);
      ctx.ellipse(point.x + 30 * cloud.scale, point.y + 4, 28 * cloud.scale, 12 * cloud.scale, 0, 0, Math.PI * 2);
      ctx.ellipse(point.x - 32 * cloud.scale, point.y + 5, 24 * cloud.scale, 10 * cloud.scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawPlayer() {
    const game = state.game;
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const angle = Math.atan2(game.player.dirY || -1, game.player.dirX || 0);
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(CENTER.x, CENTER.y);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(160, 255, 255, 0.9)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#e8ffff';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-4, 7);
    ctx.lineTo(-12, 15);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-12, -15);
    ctx.lineTo(-4, -7);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1a5b74';
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-3, 4);
    ctx.lineTo(-1, 0);
    ctx.lineTo(-3, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7fe7ff';
    ctx.beginPath();
    ctx.moveTo(-11, -4);
    ctx.lineTo(-23 - Math.random() * 8, 0);
    ctx.lineTo(-11, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.fillRect(2, -2, 8, 4);
    ctx.restore();
  }

  function drawEnemy(enemy) {
    const game = state.game;
    const point = screenPoint(enemy.x, enemy.y);
    if (!onScreen(point, 40)) {
      return;
    }
    const color = Core.ERA_COLORS[(game.era - 1) % Core.ERA_COLORS.length];
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(enemy.angle);
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = color;
    if (game.era === 1) {
      // Biplane: stacked wings.
      ctx.fillRect(-11, -9, 20, 4);
      ctx.fillRect(-11, 5, 20, 4);
      ctx.fillRect(-2, -6, 9, 12);
      ctx.fillStyle = '#2a1a12';
      ctx.beginPath();
      ctx.arc(9, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (game.era === 2) {
      // Fighter: swept wings.
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-4, 6);
      ctx.lineTo(-12, 14);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-12, -14);
      ctx.lineTo(-4, -6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#17222e';
      ctx.fillRect(-2, -3, 8, 6);
    } else if (game.era === 3) {
      // Chopper: body and spinning rotor.
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, -10);
      ctx.lineTo(14, -10);
      ctx.moveTo(0, -10);
      ctx.lineTo(0, -3);
      ctx.stroke();
      ctx.fillStyle = '#17222e';
      ctx.beginPath();
      ctx.arc(10, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (game.era === 4) {
      // Jet: narrow arrow.
      ctx.beginPath();
      ctx.moveTo(19, 0);
      ctx.lineTo(-6, 8);
      ctx.lineTo(-13, 4);
      ctx.lineTo(-9, 0);
      ctx.lineTo(-13, -4);
      ctx.lineTo(-6, -8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.fillRect(1, -2, 8, 4);
    } else {
      // UFO: saucer and dome.
      ctx.beginPath();
      ctx.ellipse(0, 2, 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -2, 8, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(-5, -2, 2, 0, Math.PI * 2);
      ctx.arc(5, -2, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawShots() {
    state.game.shots.forEach((shot) => {
      const point = screenPoint(shot.x, shot.y);
      if (!onScreen(point, 20)) {
        return;
      }
      const angle = Math.atan2(shot.vy, shot.vx);
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(angle);
      ctx.shadowColor = '#8cf5ff';
      ctx.shadowBlur = 9;
      ctx.fillStyle = '#d8ffff';
      roundRect(-9, -2, 18, 4, 2);
      ctx.fill();
      ctx.restore();
    });
    state.game.enemyBullets.forEach((bullet) => {
      const point = screenPoint(bullet.x, bullet.y);
      if (!onScreen(point, 20)) {
        return;
      }
      ctx.save();
      ctx.shadowColor = '#ff7b54';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ffb36b';
      ctx.beginPath();
      ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(point.x - 1, point.y - 1, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawParachute() {
    const chute = state.game.parachute;
    if (!chute) {
      return;
    }
    const point = screenPoint(chute.x, chute.y);
    if (!onScreen(point, 40)) {
      return;
    }
    const bob = Math.sin(state.game.time * 4) * 2;
    ctx.save();
    ctx.translate(point.x, point.y + bob);
    ctx.strokeStyle = 'rgba(240, 255, 255, 0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-13, -6);
    ctx.lineTo(-4, 8);
    ctx.moveTo(13, -6);
    ctx.lineTo(4, 8);
    ctx.stroke();
    ctx.shadowColor = 'rgba(255, 230, 170, 0.8)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, -8, 14, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff8a7a';
    ctx.beginPath();
    ctx.arc(0, -10, 4, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2fff0';
    ctx.beginPath();
    ctx.arc(0, 9, 4, 0, Math.PI * 2);
    ctx.fill();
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
      ctx.fillStyle = popup.color || '#e8ffff';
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
    header.addColorStop(0, '#0a1224');
    header.addColorStop(1, '#050a14');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8f8ff';
    ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('timepilot.logo'), 26, 26);
    ctx.fillStyle = 'rgba(232, 248, 255, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('timepilot.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e8f8ff';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('timepilot.eraShort'), { era: game.era, max: game.maxEra }), W - 26, 21);
    ctx.fillStyle = Core.ERA_COLORS[(game.era - 1) % Core.ERA_COLORS.length];
    ctx.fillText(t(`timepilot.era${game.era}`), W - 26, 38);
    ctx.fillStyle = 'rgba(232, 248, 255, 0.68)';
    ctx.fillText(format(t('timepilot.killsShort'), { kills: game.kills, quota: game.quota }), W - 26, 55);
    const barX = 26;
    const barY = HEADER_H - 6;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(127, 231, 255, 0.14)';
    roundRect(barX, barY, barW, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#7fe7ff';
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
    const width = 410;
    const height = 88;
    const x = (W - width) / 2;
    const y = 280;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(4, 8, 16, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e8f8ff';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(200, 240, 255, 0.8)';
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
    state.game.enemies.forEach(drawEnemy);
    drawShots();
    drawParachute();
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
      return t('timepilot.readyStatus');
    }
    if (game.phase === 'won') {
      return t('timepilot.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('timepilot.lostStatus');
    }
    return format(t('timepilot.playingStatus'), {
      era: game.era,
      kills: game.kills,
      quota: game.quota
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.lives === 1 ? 'danger' : game.phase;
    statusDot.className = `time-pilot-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    eraEl.textContent = format(t('timepilot.eraValue'), { era: game.era, max: game.maxEra });
    livesEl.textContent = String(game.lives);
    killsEl.textContent = format(t('timepilot.killsValue'), { kills: game.kills, quota: game.quota });
    bestEl.textContent = state.best === null
      ? t('timepilot.bestNone')
      : format(t('timepilot.bestLine'), { best: state.best });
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
      line.className = 'time-pilot-line is-system';
      line.textContent = t('timepilot.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `time-pilot-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('timepilot.readyTitle');
      journeyText.textContent = t('timepilot.readyText');
      journeyNext.textContent = t('timepilot.takeOff');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('timepilot.wonTitle');
      journeyText.textContent = format(t('timepilot.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('timepilot.playAgain');
    } else {
      journeyTitle.textContent = t('timepilot.lostTitle');
      journeyText.textContent = format(t('timepilot.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('timepilot.playAgain');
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
      color: color || '#e8ffff',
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
      const point = event.x !== undefined ? screenPoint(event.x, event.y) : null;
      if (event.type === 'fire') {
        const dir = event.dir;
        const muzzle = screenPoint(event.x + dir.dx * 20, event.y + dir.dy * 20);
        spawnBurst(muzzle.x, muzzle.y, '#8cf5ff', 3, 60);
      } else if (event.type === 'enemyKill') {
        spawnBurst(point.x, point.y, '#ffb36b', 16, 140);
        spawnRing(point.x, point.y, 'rgba(255, 179, 107, ALPHA)', 0.5);
        spawnPopup(point.x, point.y - 18, `+${event.points}`, '#ffb36b');
        state.shakeUntil = now + 110;
      } else if (event.type === 'cancel') {
        spawnBurst(point.x, point.y, '#8cf5ff', 5, 70);
        spawnPopup(point.x, point.y - 12, `+${event.points}`, '#8cf5ff');
      } else if (event.type === 'rescue') {
        spawnBurst(point.x, point.y, '#ffd166', 22, 150);
        spawnRing(point.x, point.y, 'rgba(255, 209, 102, ALPHA)', 0.7);
        spawnPopup(point.x, point.y - 26, `+${event.points}`, '#ffd166');
        state.flashUntil = now + 180;
        state.flashColor = 'rgba(255, 209, 102, 0.2)';
      } else if (event.type === 'parachuteSpawn') {
        if (point) {
          spawnRing(point.x, point.y, 'rgba(255, 230, 170, ALPHA)', 0.6);
        }
      } else if (event.type === 'enemyFire') {
        spawnBurst(point.x, point.y, '#ff7b54', 3, 60);
      } else if (event.type === 'hit') {
        spawnBurst(point.x, point.y, '#ff7b9c', 24, 160);
        spawnRing(point.x, point.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'eraClear') {
        spawnBurst(W / 2, 300, '#ffe9a8', 32, 170);
        state.banner = {
          title: format(t('timepilot.eraClearBanner'), { era: event.era }),
          sub: format(t('timepilot.eraClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 255, 255, 0.24)';
        state.shakeUntil = now + 320;
      } else if (event.type === 'eraStart') {
        state.banner = {
          title: format(t('timepilot.eraBanner'), { era: event.era }),
          sub: t(`timepilot.era${event.era}`),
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
    state.banner = {
      title: format(t('timepilot.eraBanner'), { era: 1 }),
      sub: t('timepilot.era1'),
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
    const [dx, dy] = button.dataset.timePilotMove.split(',').map(Number);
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

  window.TimePilotGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
