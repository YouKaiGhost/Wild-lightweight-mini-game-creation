(function () {
  const Core = window.BosconianCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('bosconian-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('bosconian-journey');
  const journeyTitle = document.getElementById('bosconian-journey-title');
  const journeyText = document.getElementById('bosconian-journey-text');
  const journeyNext = document.getElementById('bosconian-journey-next');
  const logEl = document.getElementById('bosconian-log');
  const statusDot = document.getElementById('bosconian-status-dot');
  const statusText = document.getElementById('bosconian-status-text');
  const scoreEl = document.getElementById('bosconian-score');
  const sectorEl = document.getElementById('bosconian-sector');
  const livesEl = document.getElementById('bosconian-lives');
  const stationsEl = document.getElementById('bosconian-stations');
  const bestEl = document.getElementById('bosconian-best');
  const newButton = document.getElementById('bosconian-new');
  const fireButton = document.getElementById('bosconian-fire');
  const moveButtons = Array.from(document.querySelectorAll('[data-bosconian-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const CENTER = { x: 360, y: 352 };
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-bosconian-best';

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

  const stars = Array.from({ length: 80 }, (_, index) => ({
    x: (index * 151.3 + 19) % W,
    y: HEADER_H + (index * 83.7) % (H - HEADER_H),
    alpha: 0.06 + (index % 5) * 0.04,
    size: index % 13 === 0 ? 2 : 1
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
      if (typeof value === 'string' && value.startsWith('bosconian.')) {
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
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#071018');
    sky.addColorStop(0.55, '#0a1b26');
    sky.addColorStop(1, '#040a0e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 300, 30, 360, 300, 360);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.1)');
    glow.addColorStop(0.6, 'rgba(20, 184, 166, 0.04)');
    glow.addColorStop(1, 'rgba(20, 184, 166, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    stars.forEach((star) => {
      ctx.fillStyle = `rgba(210, 245, 255, ${star.alpha})`;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    });
  }

  function drawStations() {
    state.game.stations.forEach((station, index) => {
      const point = screenPoint(station.x, station.y);
      if (!onScreen(point, 50)) {
        return;
      }
      const pulse = 1 + Math.sin(state.game.time * 2 + index) * 0.05;
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(state.game.time * 0.4 + index);
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 16;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let corner = 0; corner < 6; corner += 1) {
        const angle = corner * (Math.PI / 3);
        const x = Math.cos(angle) * 24 * pulse;
        const y = Math.sin(angle) * 24 * pulse;
        if (corner === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.closePath();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.fill();
      ctx.rotate(-state.game.time * 0.8);
      ctx.fillStyle = '#bae6fd';
      for (let pips = 0; pips < station.hp; pips += 1) {
        const angle = -Math.PI / 2 + (pips - (station.hp - 1) / 2) * 0.5;
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * 7, Math.sin(angle) * 7, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawEnemies() {
    state.game.enemies.forEach((enemy) => {
      const point = screenPoint(enemy.x, enemy.y);
      if (!onScreen(point, 40)) {
        return;
      }
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(enemy.angle);
      ctx.shadowColor = '#fb7185';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-8, 9);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-8, -9);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1a0a10';
      ctx.beginPath();
      ctx.arc(3, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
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
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#e8ffff';
      roundRect(-8, -2, 16, 4, 2);
      ctx.fill();
      ctx.restore();
    });
    state.game.enemyBullets.forEach((bullet) => {
      const point = screenPoint(bullet.x, bullet.y);
      if (!onScreen(point, 20)) {
        return;
      }
      ctx.save();
      ctx.shadowColor = '#fb7185';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffb36b';
      ctx.beginPath();
      ctx.arc(point.x, point.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawPlayer() {
    const blink = state.game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const angle = Math.atan2(state.game.player.dirY || -1, state.game.player.dirX || 0);
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(CENTER.x, CENTER.y);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(140, 245, 255, 0.9)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#bdfaff';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-8, 11);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, -11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0e3341';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-3, 4);
    ctx.lineTo(-1, 0);
    ctx.lineTo(-3, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.moveTo(-9, -3);
    ctx.lineTo(-20 - Math.random() * 6, 0);
    ctx.lineTo(-9, 3);
    ctx.closePath();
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
      ctx.fillStyle = popup.color || '#d8ffff';
      ctx.font = '900 15px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawRadar() {
    const game = state.game;
    const radar = Core.counts(game).radar;
    ctx.save();
    roundRect(radar.x, radar.y, radar.width, radar.height, 8);
    ctx.fillStyle = 'rgba(4, 12, 16, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.6)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(t('bosconian.radar'), radar.x + 8, radar.y + 5);
    const dot = (x, y, color, size) => {
      const px = radar.x + 8 + (x / Core.WORLD_W) * (radar.width - 16);
      const py = radar.y + 14 + (y / Core.WORLD_H) * (radar.height - 18);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, size, 0, Math.PI * 2);
      ctx.fill();
    };
    game.stations.forEach((station) => dot(station.x, station.y, '#38bdf8', 3));
    game.enemies.forEach((enemy) => dot(enemy.x, enemy.y, '#fb7185', 2.2));
    dot(game.player.x, game.player.y, '#8cf5ff', 3);
    ctx.restore();
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#0a1923');
    header.addColorStop(1, '#040a0e');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8f8ff';
    ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('bosconian.logo'), 26, 26);
    ctx.fillStyle = 'rgba(232, 248, 255, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('bosconian.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e8f8ff';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('bosconian.sectorShort'), { sector: game.sector, max: game.maxSector }), W - 26, 21);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(format(t('bosconian.stationsShort'), { stations: game.stations.length }), W - 26, 38);
    ctx.fillStyle = 'rgba(232, 248, 255, 0.62)';
    ctx.fillText(format(t('bosconian.fightersShort'), { fighters: game.enemies.length }), W - 26, 55);
    const barX = 26;
    const barY = HEADER_H - 6;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    roundRect(barX, barY, barW, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    roundRect(barX, barY, Math.max(3, barW * (1 - game.stations.length / Core.STATIONS)), 3, 1.5);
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
    ctx.fillStyle = 'rgba(3, 10, 14, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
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
    drawStations();
    drawShots();
    drawEnemies();
    drawPlayer();
    drawEffects();
    ctx.restore();
    drawRadar();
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
      return t('bosconian.readyStatus');
    }
    if (game.phase === 'won') {
      return t('bosconian.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('bosconian.lostStatus');
    }
    return format(t('bosconian.playingStatus'), {
      sector: game.sector,
      stations: game.stations.length,
      fighters: game.enemies.length
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.lives === 1 ? 'danger' : game.phase;
    statusDot.className = `bosconian-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    sectorEl.textContent = format(t('bosconian.sectorValue'), { sector: game.sector, max: game.maxSector });
    livesEl.textContent = String(game.lives);
    stationsEl.textContent = String(game.stations.length);
    bestEl.textContent = state.best === null
      ? t('bosconian.bestNone')
      : format(t('bosconian.bestLine'), { best: state.best });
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
      line.className = 'bosconian-line is-system';
      line.textContent = t('bosconian.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `bosconian-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('bosconian.readyTitle');
      journeyText.textContent = t('bosconian.readyText');
      journeyNext.textContent = t('bosconian.launch');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('bosconian.wonTitle');
      journeyText.textContent = format(t('bosconian.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('bosconian.playAgain');
    } else {
      journeyTitle.textContent = t('bosconian.lostTitle');
      journeyText.textContent = format(t('bosconian.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('bosconian.playAgain');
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
      color: color || '#d8ffff',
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
      const point = event.x !== undefined ? screenPoint(event.x, event.y) : null;
      if (event.type === 'enemyKill') {
        spawnBurst(point.x, point.y, '#fb7185', 14, 120);
        spawnPopup(point.x, point.y - 18, `+${event.points}`, '#ffb36b');
        state.shakeUntil = now + 100;
      } else if (event.type === 'stationHit') {
        spawnBurst(point.x, point.y, '#38bdf8', 8, 100);
        spawnPopup(point.x, point.y - 26, `${event.hp}`, '#bae6fd');
      } else if (event.type === 'stationKill') {
        spawnBurst(point.x, point.y, '#38bdf8', 26, 170);
        spawnRing(point.x, point.y, 'rgba(56, 189, 248, ALPHA)', 0.8);
        spawnPopup(point.x, point.y - 32, `+${event.points}`, '#38bdf8');
        state.flashUntil = now + 220;
        state.flashColor = 'rgba(56, 189, 248, 0.22)';
        state.shakeUntil = now + 260;
      } else if (event.type === 'hit') {
        spawnBurst(point.x, point.y, '#ff7b9c', 22, 150);
        spawnRing(point.x, point.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'enemyFire' || event.type === 'stationFire') {
        spawnBurst(point.x, point.y, '#ff7b54', 3, 60);
      } else if (event.type === 'sectorClear') {
        spawnBurst(W / 2, 300, '#8cf5ff', 30, 170);
        state.banner = {
          title: format(t('bosconian.sectorClearBanner'), { sector: event.sector }),
          sub: format(t('bosconian.sectorClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 255, 255, 0.24)';
        state.shakeUntil = now + 300;
      } else if (event.type === 'sectorStart') {
        state.banner = {
          title: format(t('bosconian.sectorBanner'), { sector: event.sector }),
          sub: t('bosconian.sectorStartSub'),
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
      title: format(t('bosconian.sectorBanner'), { sector: 1 }),
      sub: t('bosconian.sectorStartSub'),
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
    const [dx, dy] = button.dataset.bosconianMove.split(',').map(Number);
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

  window.BosconianGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
