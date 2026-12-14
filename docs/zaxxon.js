(function () {
  const Core = window.ZaxxonCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('zaxxon-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('zaxxon-journey');
  const journeyTitle = document.getElementById('zaxxon-journey-title');
  const journeyText = document.getElementById('zaxxon-journey-text');
  const journeyNext = document.getElementById('zaxxon-journey-next');
  const logEl = document.getElementById('zaxxon-log');
  const statusDot = document.getElementById('zaxxon-status-dot');
  const statusText = document.getElementById('zaxxon-status-text');
  const scoreEl = document.getElementById('zaxxon-score');
  const sectorEl = document.getElementById('zaxxon-sector');
  const livesEl = document.getElementById('zaxxon-lives');
  const fuelEl = document.getElementById('zaxxon-fuel');
  const bestEl = document.getElementById('zaxxon-best');
  const newButton = document.getElementById('zaxxon-new');
  const fireButton = document.getElementById('zaxxon-fire');
  const moveButtons = Array.from(document.querySelectorAll('[data-zaxxon-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FOOTER_Y = 540;
  const FOOTER_H = 84;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-zaxxon-best';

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
      if (typeof value === 'string' && value.startsWith('zaxxon.')) {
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

  function altitudeLabel(altitude) {
    return t(['zaxxon.altitude.low', 'zaxxon.altitude.mid', 'zaxxon.altitude.high'][altitude] || 'zaxxon.altitude.low');
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0a0d12');
    sky.addColorStop(0.4, '#161a2a');
    sky.addColorStop(0.7, '#2a1726');
    sky.addColorStop(1, '#120b12');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 260, 40, 360, 260, 380);
    glow.addColorStop(0, 'rgba(251, 113, 133, 0.08)');
    glow.addColorStop(0.55, 'rgba(251, 191, 36, 0.04)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, FOOTER_Y - HEADER_H);
  }

  function drawGround() {
    const top = Core.ARENA.top;
    const bottom = Core.ARENA.bottom;
    const vanishX = 360;
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.2)';
    ctx.lineWidth = 1;
    for (let index = -8; index <= 8; index += 1) {
      ctx.beginPath();
      ctx.moveTo(vanishX + index * 10, top);
      ctx.lineTo(vanishX + index * 90, bottom + 60);
      ctx.stroke();
    }
    const offset = (state.game.distance * 0.8) % 42;
    for (let index = 0; index < 14; index += 1) {
      const y = top + ((index * 42 + offset) % (bottom - top + 42));
      const spread = (y - top) / (bottom - top);
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.07 + spread * 0.12})`;
      ctx.beginPath();
      ctx.moveTo(60, y);
      ctx.lineTo(660, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(28, 20, 30, 0.9)';
    for (let index = 0; index < 7; index += 1) {
      const bx = 60 + index * 92;
      const bh = 18 + (index % 3) * 12;
      ctx.fillRect(bx, top - bh, 54, bh + 4);
      ctx.fillRect(bx + 8, top - bh - 8, 8, 10);
      ctx.fillRect(bx + 32, top - bh - 6, 10, 8);
    }
    const floor = ctx.createLinearGradient(0, top, 0, bottom + 40);
    floor.addColorStop(0, 'rgba(20, 18, 30, 0)');
    floor.addColorStop(0.3, 'rgba(34, 24, 34, 0.18)');
    floor.addColorStop(1, 'rgba(20, 12, 18, 0.55)');
    ctx.fillStyle = floor;
    ctx.fillRect(40, top, 640, bottom - top + 40);
    ctx.restore();
  }

  function drawObstacle(obstacle) {
    const x = obstacle.x;
    const y = obstacle.y;
    const width = obstacle.width;
    const heightPx = [12, 30, 52][obstacle.height] || 12;
    const topY = y - heightPx;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x + 5, y + 8, width * 0.5, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    if (obstacle.type === 'fuel') {
      const glow = 0.65 + Math.sin(state.game.time * 8 + obstacle.x) * 0.2;
      ctx.shadowColor = 'rgba(94, 234, 212, 0.9)';
      ctx.shadowBlur = 16 * glow;
      ctx.fillStyle = '#5eead4';
      roundRect(x - width / 2, topY - 8, width, 18, 8);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0f766e';
      ctx.fillRect(x - 3, topY - 6, 6, 14);
      ctx.fillStyle = '#ecfeff';
      ctx.fillRect(x - width / 2 + 4, topY - 5, 6, 3);
      ctx.restore();
      return;
    }
    if (obstacle.type === 'turret') {
      ctx.fillStyle = '#334155';
      roundRect(x - width / 2, y - 10, width, 16, 3);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      roundRect(x - 12, y - 22, 24, 14, 5);
      ctx.fill();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(x, y - 15, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y - 22);
      ctx.lineTo(x + Math.sign(state.game.player.x - x || 1) * 14, y - 34);
      ctx.stroke();
      ctx.restore();
      return;
    }
    const colors = obstacle.height === 2
      ? { face: '#7c2d12', top: '#c2410c', side: '#431407' }
      : obstacle.height === 1
        ? { face: '#713f12', top: '#b45309', side: '#422006' }
        : { face: '#3f3f46', top: '#71717a', side: '#27272a' };
    ctx.fillStyle = colors.side;
    roundRect(x - width / 2, topY, width, heightPx + 8, 3);
    ctx.fill();
    ctx.fillStyle = colors.face;
    roundRect(x - width / 2, topY + 4, width, heightPx, 3);
    ctx.fill();
    ctx.fillStyle = colors.top;
    roundRect(x - width / 2 + 5, topY, width - 10, 7, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.lineWidth = 1;
    for (let panel = -width / 2 + 12; panel < width / 2 - 8; panel += 18) {
      ctx.beginPath();
      ctx.moveTo(x + panel, topY + 8);
      ctx.lineTo(x + panel, y + 2);
      ctx.stroke();
    }
    for (let pip = 0; pip < obstacle.height + 1; pip += 1) {
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x - 4, topY + 10 + pip * 8, 8, 3);
    }
    ctx.restore();
  }

  function drawPlayer() {
    const game = state.game;
    const x = game.player.x;
    const shipY = Core.PLAYER_BASE_Y - game.player.altitude * Core.ALT_STEP;
    const groundY = Core.PLAYER_BASE_Y;
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const altitude = game.player.altitude;
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x, groundY + 8, 22 - altitude * 4, 7 - altitude, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x, shipY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(x, shipY);
    ctx.shadowColor = 'rgba(251, 191, 36, 0.8)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.lineTo(20, 14);
    ctx.lineTo(6, 8);
    ctx.lineTo(0, 18);
    ctx.lineTo(-6, 8);
    ctx.lineTo(-20, 14);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0e7490';
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(9, 7);
    ctx.lineTo(0, 3);
    ctx.lineTo(-9, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(-5, 12, 3, 10 + altitude * 3);
    ctx.fillRect(2, 12, 3, 10 + altitude * 3);
    ctx.restore();
  }

  function drawBullets() {
    state.game.bullets.forEach((bullet) => {
      ctx.save();
      ctx.shadowColor = 'rgba(253, 230, 138, 0.9)';
      ctx.shadowBlur = 7;
      ctx.fillStyle = '#fef3c7';
      roundRect(bullet.x - 2, bullet.y - 8, 4, 16, 2);
      ctx.fill();
      ctx.restore();
    });
    state.game.enemyBullets.forEach((bullet) => {
      ctx.save();
      ctx.shadowColor = 'rgba(251, 113, 133, 0.9)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const alpha = Math.max(0, ring.life / ring.maxLife);
      ctx.save();
      ctx.strokeStyle = ring.color.replace('ALPHA', String(alpha * 0.8));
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
      ctx.fillStyle = popup.color || '#fde68a';
      ctx.font = '900 15px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawFooter() {
    const game = state.game;
    const progress = Math.min(1, game.distance / Core.SECTOR_LENGTH);
    ctx.save();
    roundRect(40, FOOTER_Y, W - 80, FOOTER_H - 8, 14);
    ctx.fillStyle = 'rgba(5, 7, 10, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.7)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('zaxxon.fireLabel'), 58, FOOTER_Y + 18);
    const ready = game.fireCooldown <= 0;
    ctx.fillStyle = 'rgba(253, 230, 138, 0.14)';
    roundRect(58, FOOTER_Y + 30, 120, 6, 3);
    ctx.fill();
    ctx.fillStyle = ready ? '#fbbf24' : '#fb7185';
    const fill = ready ? 1 : 1 - game.fireCooldown / 0.18;
    roundRect(58, FOOTER_Y + 30, Math.max(3, 120 * fill), 6, 3);
    ctx.fill();
    ctx.fillStyle = ready ? '#5eead4' : 'rgba(253, 230, 138, 0.5)';
    ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t(ready ? 'zaxxon.fireReady' : 'zaxxon.fireCooling'), 58, FOOTER_Y + 50);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.7)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('zaxxon.altitudeLabel'), 205, FOOTER_Y + 18);
    for (let level = 0; level < 3; level += 1) {
      ctx.fillStyle = level <= game.player.altitude ? '#67e8f9' : 'rgba(103, 232, 249, 0.12)';
      roundRect(205 + level * 30, FOOTER_Y + 30, 24, 9, 4);
      ctx.fill();
    }
    ctx.fillStyle = '#67e8f9';
    ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(altitudeLabel(game.player.altitude), 205, FOOTER_Y + 50);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.7)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('zaxxon.fuelLabel'), 320, FOOTER_Y + 18);
    const fuelW = 150;
    ctx.fillStyle = 'rgba(94, 234, 212, 0.14)';
    roundRect(320, FOOTER_Y + 30, fuelW, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = game.fuel / Core.FUEL_MAX > 0.3 ? '#5eead4' : '#fb7185';
    roundRect(320, FOOTER_Y + 30, Math.max(3, fuelW * (game.fuel / Core.FUEL_MAX)), 7, 3.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(94, 234, 212, 0.65)';
    ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(`${Math.ceil(game.fuel)}`, 320, FOOTER_Y + 50);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.7)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('zaxxon.distanceLabel'), 500, FOOTER_Y + 18);
    const distanceW = 150;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
    roundRect(500, FOOTER_Y + 30, distanceW, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    roundRect(500, FOOTER_Y + 30, Math.max(3, distanceW * progress), 7, 3.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(253, 230, 138, 0.65)';
    ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(`${Math.round(progress * 100)}%`, 500, FOOTER_Y + 50);
    ctx.restore();
  }

  function drawHeader() {
    const game = state.game;
    const progress = Math.min(1, game.distance / Core.SECTOR_LENGTH);
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#231722');
    header.addColorStop(1, '#080a0e');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('zaxxon.logo'), 26, 26);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('zaxxon.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('zaxxon.headerSector'), { sector: game.sector, max: game.maxSector }), W - 26, 21);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(format(t('zaxxon.headerDistance'), { distance: Math.round(progress * 100) }), W - 26, 38);
    ctx.fillStyle = game.fuel / Core.FUEL_MAX > 0.3 ? '#5eead4' : '#fb7185';
    ctx.fillText(format(t('zaxxon.headerFuel'), { fuel: Math.ceil(game.fuel) }), W - 26, 55);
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
    const width = 420;
    const height = 88;
    const x = (W - width) / 2;
    const y = 280;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(5, 7, 10, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(255, 235, 190, 0.8)';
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
    drawGround();
    const obstacles = state.game.obstacles.slice().sort((a, b) => a.y - b.y);
    obstacles.forEach(drawObstacle);
    drawBullets();
    drawPlayer();
    drawEffects();
    ctx.restore();
    drawFooter();
    drawHeader();
    drawBanner();
    drawFlash();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 520);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('zaxxon.readyStatus');
    }
    if (game.phase === 'won') {
      return t('zaxxon.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('zaxxon.lostStatus');
    }
    return format(t('zaxxon.playingStatus'), {
      sector: game.sector,
      altitude: altitudeLabel(game.player.altitude),
      fuel: Math.ceil(game.fuel),
      progress: Math.round(Math.min(1, game.distance / Core.SECTOR_LENGTH) * 100)
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const danger = game.obstacles.some((obstacle) => (
      Math.abs(obstacle.y - Core.PLAYER_BASE_Y) < 150
      && Math.abs(obstacle.x - game.player.x) < 70
      && obstacle.type !== 'fuel'
      && (obstacle.type === 'turret' || game.player.altitude <= obstacle.height)
    ));
    statusDot.className = `zaxxon-status-dot ${game.phase === 'playing' && danger ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    sectorEl.textContent = format(t('zaxxon.sectorValue'), { sector: game.sector, max: game.maxSector });
    livesEl.textContent = String(game.lives);
    fuelEl.textContent = String(Math.ceil(game.fuel));
    bestEl.textContent = state.best === null
      ? t('zaxxon.bestNone')
      : format(t('zaxxon.bestLine'), { best: state.best });
  }

  function renderActions() {
    const game = state.game;
    const playing = game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
    fireButton.disabled = !playing;
    fireButton.classList.toggle('is-active', playing && game.firing);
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
      line.className = 'zaxxon-line is-system';
      line.textContent = t('zaxxon.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `zaxxon-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('zaxxon.readyTitle');
      journeyText.textContent = t('zaxxon.readyText');
      journeyNext.textContent = t('zaxxon.launch');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('zaxxon.wonTitle');
      journeyText.textContent = format(t('zaxxon.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('zaxxon.playAgain');
    } else {
      journeyTitle.textContent = t('zaxxon.lostTitle');
      journeyText.textContent = format(t('zaxxon.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('zaxxon.playAgain');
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
      color: color || '#fde68a',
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
      if (event.type === 'targetKill') {
        const color = event.target === 'fuel' ? '#5eead4' : '#fbbf24';
        spawnBurst(event.x, event.y, color, 16, 130);
        spawnPopup(event.x, event.y - 18, `+${event.points}`, color);
        state.shakeUntil = now + 110;
      } else if (event.type === 'fuel') {
        spawnBurst(event.x, event.y, '#5eead4', 18, 140);
        spawnPopup(event.x, event.y - 20, t('zaxxon.fuelGain'), '#5eead4');
      } else if (event.type === 'fire') {
        spawnBurst(event.x, event.y, '#fef3c7', 2, 40);
      } else if (event.type === 'turretFire') {
        spawnBurst(event.x, event.y, '#fb7185', 3, 60);
      } else if (event.type === 'altitude') {
        const y = Core.PLAYER_BASE_Y;
        spawnBurst(state.game.player.x, y, '#67e8f9', 5, 50);
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 24, 160);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'sectorClear') {
        spawnBurst(W / 2, 300, '#fbbf24', 28, 170);
        state.banner = {
          title: format(t('zaxxon.sectorClearBanner'), { sector: event.sector }),
          sub: format(t('zaxxon.sectorClearSub'), { bonus: event.bonus }),
          until: now + 1300
        };
        state.flashUntil = now + 220;
        state.flashColor = 'rgba(255, 255, 255, 0.2)';
        state.shakeUntil = now + 260;
      } else if (event.type === 'sectorStart') {
        state.banner = {
          title: format(t('zaxxon.sectorBanner'), { sector: event.sector }),
          sub: t('zaxxon.sectorStartSub'),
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
      title: format(t('zaxxon.sectorBanner'), { sector: 1 }),
      sub: t('zaxxon.sectorStartSub'),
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
    const [dx, dy] = button.dataset.zaxxonMove.split(',').map(Number);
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

  window.ZaxxonGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
