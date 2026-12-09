(function () {
  const Core = window.DefenderCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('defender-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('defender-journey');
  const journeyTitle = document.getElementById('defender-journey-title');
  const journeyText = document.getElementById('defender-journey-text');
  const journeyNext = document.getElementById('defender-journey-next');
  const logEl = document.getElementById('defender-log');
  const statusDot = document.getElementById('defender-status-dot');
  const statusText = document.getElementById('defender-status-text');
  const scoreEl = document.getElementById('defender-score');
  const waveEl = document.getElementById('defender-wave');
  const livesEl = document.getElementById('defender-lives');
  const bombsEl = document.getElementById('defender-bombs');
  const bestEl = document.getElementById('defender-best');
  const newButton = document.getElementById('defender-new');
  const fireButton = document.getElementById('defender-fire');
  const bombButton = document.getElementById('defender-bomb');
  const moveButtons = Array.from(document.querySelectorAll('[data-defender-move]'));

  const W = 720;
  const H = 640;
  const PLAY_TOP = 80;
  const RADAR_X = 12;
  const RADAR_Y = 9;
  const RADAR_W = W - 24;
  const RADAR_H = 58;
  const RADAR_DOT_TOP = RADAR_Y + 20;
  const RADAR_DOT_H = RADAR_H - 24;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-defender-best';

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
    flashColor: 'rgba(255, 255, 255, 0.45)',
    shakeUntil: 0,
    scroll: 0,
    lastPlayerX: 0,
    logLang: null,
    logLength: -1,
    keys: new Set()
  };
  state.lastPlayerX = state.game.player.x;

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
      if (typeof value === 'string' && value.startsWith('defender.')) {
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

  function screenX(worldX) {
    return W / 2 + Core.wrapDelta(worldX, state.game.player.x);
  }

  function screenY(worldY) {
    return PLAY_TOP + worldY;
  }

  function radarMapX(worldX) {
    return RADAR_X + (Core.wrapX(worldX) / Core.WORLD_WIDTH) * RADAR_W;
  }

  function starfield(offset, count, color, size, seed) {
    for (let index = 0; index < count; index += 1) {
      const x = ((index * 173.3 + seed * 53.7 - offset) % W + W) % W;
      const y = PLAY_TOP + 18 + ((index * 97.7 + seed * 31.1) % 470);
      const alpha = 0.18 + ((index * 13) % 5) * 0.1;
      ctx.fillStyle = color.replace('ALPHA', String(alpha));
      ctx.fillRect(x, y, index % 11 === 0 ? 2 : 1, index % 11 === 0 ? 2 : 1);
    }
  }

  function drawBackground() {
    const space = ctx.createLinearGradient(0, 0, 0, H);
    space.addColorStop(0, '#050914');
    space.addColorStop(0.55, '#0a1226');
    space.addColorStop(1, '#071321');
    ctx.fillStyle = space;
    ctx.fillRect(0, 0, W, H);

    const nebula = ctx.createRadialGradient(530, 240, 20, 530, 240, 430);
    nebula.addColorStop(0, 'rgba(57, 123, 190, 0.14)');
    nebula.addColorStop(0.55, 'rgba(95, 54, 163, 0.08)');
    nebula.addColorStop(1, 'rgba(8, 12, 28, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, PLAY_TOP, W, H - PLAY_TOP);

    const offset = state.scroll * 0.26;
    starfield(offset, 80, 'rgba(255, 255, 255, ALPHA)', 1, 1);
    starfield(offset * 0.55, 34, 'rgba(156, 224, 255, ALPHA)', 2, 7);

    const horizon = PLAY_TOP + Core.GROUND_Y;
    const terrain = ctx.createLinearGradient(0, horizon - 10, 0, H);
    terrain.addColorStop(0, '#154b47');
    terrain.addColorStop(0.35, '#0f3739');
    terrain.addColorStop(1, '#071a20');
    ctx.fillStyle = terrain;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 12) {
      const worldX = state.scroll + x - W / 2;
      const hill = 5 + Math.sin(worldX * 0.011) * 4 + Math.sin(worldX * 0.027 + 1.2) * 2;
      ctx.lineTo(x, horizon + hill);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(117, 255, 211, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 12) {
      const worldX = state.scroll + x - W / 2;
      const hill = 5 + Math.sin(worldX * 0.011) * 4 + Math.sin(worldX * 0.027 + 1.2) * 2;
      if (x === 0) {
        ctx.moveTo(x, horizon + hill);
      } else {
        ctx.lineTo(x, horizon + hill);
      }
    }
    ctx.stroke();

    for (let index = 0; index < 22; index += 1) {
      const raw = (index * 197.3 + 41) % Core.WORLD_WIDTH;
      const x = screenX(raw);
      if (x < -10 || x > W + 10) {
        continue;
      }
      const y = horizon + 13 + (index % 3) * 5;
      ctx.fillStyle = index % 2 === 0 ? 'rgba(129, 255, 207, 0.2)' : 'rgba(255, 209, 102, 0.16)';
      ctx.fillRect(x, y, index % 4 === 0 ? 5 : 2, 1);
    }
  }

  function drawHuman(human) {
    if (human.state === 'rescued' || human.state === 'lost') {
      return;
    }
    const x = screenX(human.x);
    if (x < -20 || x > W + 20) {
      return;
    }
    const base = screenY(human.y + 14);
    const falling = human.state === 'falling';
    ctx.save();
    if (falling) {
      const pulse = 0.55 + Math.sin(performance.now() / 90) * 0.25;
      ctx.shadowColor = 'rgba(139, 255, 154, 0.9)';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = `rgba(139, 255, 154, ${pulse})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, base - 9, 15, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#8bff9a';
    ctx.fillStyle = '#8bff9a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, base - 20, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, base - 15);
    ctx.lineTo(x, base - 6);
    ctx.moveTo(x - 5, base - 11);
    ctx.lineTo(x + 5, base - 11);
    ctx.moveTo(x, base - 6);
    ctx.lineTo(x - 4, base);
    ctx.moveTo(x, base - 6);
    ctx.lineTo(x + 4, base);
    ctx.stroke();
    if (human.state === 'ground') {
      ctx.fillStyle = 'rgba(139, 255, 154, 0.25)';
      ctx.beginPath();
      ctx.ellipse(x, base + 1, 9, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLander(enemy) {
    const x = screenX(enemy.x);
    if (x < -30 || x > W + 30) {
      return;
    }
    const y = screenY(enemy.y);
    ctx.save();
    if (enemy.carrying) {
      const human = state.game.humans.find((entry) => entry.id === enemy.carriedId);
      if (human) {
        const hx = screenX(human.x);
        const hy = screenY(human.y + 14);
        ctx.fillStyle = 'rgba(255, 118, 84, 0.18)';
        ctx.beginPath();
        ctx.moveTo(x - 9, y + 4);
        ctx.lineTo(hx - 8, hy);
        ctx.lineTo(hx + 8, hy);
        ctx.lineTo(x + 9, y + 4);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.translate(x, y);
    ctx.fillStyle = '#e05a47';
    ctx.beginPath();
    ctx.ellipse(0, 2, 19, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9b69';
    ctx.beginPath();
    ctx.arc(0, -5, 9, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 236, 184, 0.85)';
    ctx.beginPath();
    ctx.arc(-3, -7, 2, 0, Math.PI * 2);
    ctx.arc(3, -7, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 155, 105, 0.58)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-13, 8);
    ctx.lineTo(-9, 15);
    ctx.moveTo(13, 8);
    ctx.lineTo(9, 15);
    ctx.stroke();
    ctx.restore();
  }

  function drawMutant(enemy) {
    const x = screenX(enemy.x);
    if (x < -30 || x > W + 30) {
      return;
    }
    const y = screenY(enemy.y);
    const flap = Math.sin(state.game.time * 7 + enemy.phase) * 4;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#c25bff';
    ctx.strokeStyle = '#ff9de2';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(6, -2);
    ctx.lineTo(22, -8 + flap);
    ctx.lineTo(10, 6);
    ctx.lineTo(0, 16);
    ctx.lineTo(-10, 6);
    ctx.lineTo(-22, -8 + flap);
    ctx.lineTo(-6, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2a0e3c';
    ctx.beginPath();
    ctx.arc(-4, -3, 2, 0, Math.PI * 2);
    ctx.arc(4, -3, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawRaider(enemy) {
    const x = screenX(enemy.x);
    if (x < -30 || x > W + 30) {
      return;
    }
    const y = screenY(enemy.y);
    const tilt = Math.sin(state.game.time * 4 + enemy.phase) * 0.08;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.fillStyle = '#ffcf4d';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -8);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.arc(2, -1, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawEnemy(enemy) {
    if (enemy.type === 'lander') {
      drawLander(enemy);
    } else if (enemy.type === 'mutant') {
      drawMutant(enemy);
    } else {
      drawRaider(enemy);
    }
  }

  function drawPlayer() {
    const player = state.game.player;
    const x = screenX(player.x);
    const y = screenY(player.y);
    const blink = player.invulnerable > 0 && Math.floor(performance.now() / 110) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.4 : 1;
    ctx.translate(x, y);
    ctx.scale(player.dir, 1);
    if (state.game.firing) {
      const flicker = 0.6 + Math.random() * 0.35;
      ctx.fillStyle = `rgba(104, 235, 255, ${flicker})`;
      ctx.beginPath();
      ctx.moveTo(-17, -6);
      ctx.lineTo(-29 - Math.random() * 8, 0);
      ctx.lineTo(-17, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#8cf5ff';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#eafcff';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(82, 196, 255, 0.55)';
    ctx.fillRect(-5, -2, 12, 4);
    ctx.restore();
  }

  function drawHumans() {
    state.game.humans.forEach(drawHuman);
  }

  function drawLasers() {
    state.game.lasers.forEach((laser) => {
      const x = screenX(laser.x);
      const y = screenY(laser.y);
      if (x < -40 || x > W + 40) {
        return;
      }
      ctx.save();
      ctx.shadowColor = '#8cf5ff';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#bdfaff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - Math.sign(laser.vx) * 14, y);
      ctx.lineTo(x + Math.sign(laser.vx) * 4, y);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawBullets() {
    state.game.bullets.forEach((bullet) => {
      const x = screenX(bullet.x);
      const y = screenY(bullet.y);
      if (x < -20 || x > W + 20) {
        return;
      }
      ctx.save();
      ctx.shadowColor = '#ff9b69';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffb86b';
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 84, 74, 0.8)';
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const alpha = Math.max(0, ring.life / ring.maxLife);
      const x = screenX(ring.x);
      const y = screenY(ring.y);
      ctx.strokeStyle = ring.color.replace('ALPHA', String(alpha * 0.75));
      ctx.lineWidth = 2 + (1 - alpha) * 3;
      ctx.beginPath();
      ctx.arc(x, y, ring.radius * (1.1 - alpha * 0.6), 0, Math.PI * 2);
      ctx.stroke();
    });
    state.particles.forEach((particle) => {
      const alpha = Math.max(0, particle.life / particle.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(screenX(particle.x), screenY(particle.y), particle.size, 0, Math.PI * 2);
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
      ctx.fillText(popup.text, screenX(popup.x), screenY(popup.y));
    });
    ctx.globalAlpha = 1;
  }

  function drawRadar() {
    ctx.save();
    ctx.fillStyle = 'rgba(3, 8, 17, 0.92)';
    roundRect(RADAR_X, RADAR_Y, RADAR_W, RADAR_H, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 245, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(140, 245, 255, 0.65)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(t('defender.radar'), RADAR_X + 10, RADAR_Y + 11);
    ctx.textAlign = 'right';
    ctx.fillText(format(t('defender.waveShort'), { wave: state.game.wave }), RADAR_X + RADAR_W - 10, RADAR_Y + 11);

    for (let index = 1; index < 8; index += 1) {
      const x = RADAR_X + (index / 8) * RADAR_W;
      ctx.strokeStyle = 'rgba(140, 245, 255, 0.06)';
      ctx.beginPath();
      ctx.moveTo(x, RADAR_DOT_TOP);
      ctx.lineTo(x, RADAR_DOT_TOP + RADAR_DOT_H);
      ctx.stroke();
    }

    const leftWorld = state.game.player.x - Core.VIEW_WIDTH / 2;
    const leftPx = ((leftWorld / Core.WORLD_WIDTH) % 1 + 1) % 1 * RADAR_W;
    const viewWidth = (Core.VIEW_WIDTH / Core.WORLD_WIDTH) * RADAR_W;
    ctx.fillStyle = 'rgba(140, 245, 255, 0.08)';
    if (leftPx + viewWidth <= RADAR_W) {
      ctx.fillRect(RADAR_X + leftPx, RADAR_DOT_TOP, viewWidth, RADAR_DOT_H);
    } else {
      ctx.fillRect(RADAR_X + leftPx, RADAR_DOT_TOP, RADAR_W - leftPx, RADAR_DOT_H);
      ctx.fillRect(RADAR_X, RADAR_DOT_TOP, leftPx + viewWidth - RADAR_W, RADAR_DOT_H);
    }
    ctx.strokeStyle = 'rgba(140, 245, 255, 0.35)';
    if (leftPx + viewWidth <= RADAR_W) {
      ctx.strokeRect(RADAR_X + leftPx, RADAR_DOT_TOP, viewWidth, RADAR_DOT_H);
    } else {
      ctx.strokeRect(RADAR_X + leftPx, RADAR_DOT_TOP, RADAR_W - leftPx, RADAR_DOT_H);
      ctx.strokeRect(RADAR_X, RADAR_DOT_TOP, leftPx + viewWidth - RADAR_W, RADAR_DOT_H);
    }

    state.game.humans.forEach((human) => {
      if (human.state === 'rescued' || human.state === 'lost') {
        return;
      }
      ctx.fillStyle = human.state === 'falling' ? '#d8ff9a' : '#8bff9a';
      ctx.fillRect(radarMapX(human.x) - 1.5, RADAR_DOT_TOP + RADAR_DOT_H / 2 - 1.5, 3, 3);
    });
    state.game.enemies.forEach((enemy) => {
      const y = RADAR_DOT_TOP + RADAR_DOT_H / 2 + Math.sin(enemy.phase) * 5;
      ctx.fillStyle = enemy.type === 'lander' ? '#ff7666' : enemy.type === 'mutant' ? '#d573ff' : '#ffcf4d';
      ctx.fillRect(radarMapX(enemy.x) - 1.5, y - 1.5, 3, 3);
    });
    ctx.fillStyle = '#eafcff';
    ctx.beginPath();
    ctx.arc(radarMapX(state.game.player.x), RADAR_DOT_TOP + RADAR_DOT_H / 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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
    const width = 360;
    const height = 86;
    const x = (W - width) / 2;
    const y = 270;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(3, 8, 17, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 245, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#eafcff';
    ctx.font = '900 28px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 33);
    ctx.fillStyle = 'rgba(140, 245, 255, 0.85)';
    ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 62);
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
    ctx.fillRect(0, PLAY_TOP, W, H - PLAY_TOP);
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
    drawHumans();
    state.game.enemies.forEach(drawEnemy);
    drawLasers();
    drawBullets();
    drawPlayer();
    drawEffects();
    ctx.restore();
    drawRadar();
    drawBanner();
    drawFlash();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 230, W / 2, H / 2, 470);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.38)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('defender.readyStatus');
    }
    if (game.phase === 'won') {
      return t('defender.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('defender.lostStatus');
    }
    return format(t('defender.playingStatus'), {
      wave: game.wave,
      humans: game.humans.filter((human) => human.state !== 'lost').length,
      enemies: game.enemies.length
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.lives <= 1 ? 'danger' : game.phase;
    statusDot.className = `defender-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    waveEl.textContent = format(t('defender.waveValue'), { wave: game.wave, max: game.maxWave });
    livesEl.textContent = String(game.lives);
    bombsEl.textContent = String(game.bombs);
    bestEl.textContent = state.best === null
      ? t('defender.bestNone')
      : format(t('defender.bestLine'), { best: state.best });
  }

  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
    fireButton.disabled = !playing;
    bombButton.disabled = !playing || state.game.bombs <= 0;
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
      line.className = 'defender-line is-system';
      line.textContent = t('defender.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `defender-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('defender.readyTitle');
      journeyText.textContent = t('defender.readyText');
      journeyNext.textContent = t('defender.enterSpace');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('defender.wonTitle');
      journeyText.textContent = format(t('defender.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('defender.playAgain');
    } else {
      journeyTitle.textContent = t('defender.lostTitle');
      journeyText.textContent = format(t('defender.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('defender.playAgain');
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

  function spawnBurst(worldX, worldY, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = (speed || 60) * (0.35 + Math.random());
      const life = 0.3 + Math.random() * 0.35;
      state.particles.push({
        x: worldX,
        y: worldY,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life,
        maxLife: 0.7,
        color,
        size: 1.5 + Math.random() * 3
      });
    }
  }

  function spawnPopup(worldX, worldY, text, color) {
    state.popups.push({
      x: worldX,
      y: worldY,
      text,
      color: color || '#d8fbff',
      life: 0.95,
      maxLife: 0.95
    });
  }

  function spawnRing(worldX, worldY, color, maxLife) {
    state.rings.push({
      x: worldX,
      y: worldY,
      color,
      life: maxLife || 0.45,
      maxLife: maxLife || 0.45,
      radius: 18
    });
  }

  function updateEffects(dt) {
    state.particles.forEach((particle) => {
      particle.x = Core.wrapX(particle.x + particle.vx * dt);
      particle.y += particle.vy * dt;
      particle.vy += 30 * dt;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.popups.forEach((popup) => {
      popup.y -= 20 * dt;
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
    state.rings.forEach((ring) => {
      ring.radius += 90 * dt;
      ring.life -= dt;
    });
    state.rings = state.rings.filter((ring) => ring.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'shot') {
        spawnBurst(event.x, event.y, '#8cf5ff', 2, 35);
      } else if (event.type === 'kill') {
        const color = event.kind === 'mutant' ? '#d573ff'
          : event.kind === 'raider' ? '#ffcf4d' : '#ff7666';
        spawnBurst(event.x, event.y, color, 12, 100);
        spawnRing(event.x, event.y, 'rgba(255, 255, 255, ALPHA)', 0.35);
        if (event.points) {
          spawnPopup(event.x, event.y - 14, `+${event.points}`, color);
        }
      } else if (event.type === 'grab') {
        spawnBurst(event.x, event.y, '#ff7666', 8, 55);
        state.shakeUntil = now + 160;
      } else if (event.type === 'release') {
        spawnBurst(event.x, event.y, '#8bff9a', 8, 55);
      } else if (event.type === 'rescue') {
        spawnBurst(event.x, event.y, '#8bff9a', 14, 110);
        spawnRing(event.x, event.y, 'rgba(139, 255, 154, ALPHA)', 0.5);
        spawnPopup(event.x, event.y - 20, format(t('defender.rescuePopup'), { points: event.points }), '#8bff9a');
      } else if (event.type === 'humanLost' || event.type === 'abduct') {
        spawnBurst(event.x, event.y, '#ff7666', 10, 80);
        state.shakeUntil = now + 180;
      } else if (event.type === 'mutant') {
        spawnBurst(event.x, event.y, '#d573ff', 12, 100);
        spawnPopup(event.x, event.y - 18, t('defender.mutantPopup'), '#d573ff');
        state.flashUntil = now + 160;
        state.flashColor = 'rgba(197, 91, 255, 0.25)';
      } else if (event.type === 'playerHit') {
        spawnBurst(event.x, event.y, '#ffcf4d', 18, 140);
        spawnRing(event.x, event.y, 'rgba(255, 118, 102, ALPHA)', 0.6);
        state.flashUntil = now + 220;
        state.flashColor = 'rgba(255, 118, 102, 0.3)';
        state.shakeUntil = now + 300;
      } else if (event.type === 'planetLost') {
        state.flashUntil = now + 380;
        state.flashColor = 'rgba(255, 90, 70, 0.35)';
        state.shakeUntil = now + 420;
        state.banner = {
          title: t('defender.planetLostBanner'),
          sub: t('defender.planetLostSub'),
          until: now + 1300
        };
      } else if (event.type === 'smartBomb') {
        spawnRing(event.x, event.y, 'rgba(255, 255, 255, ALPHA)', 0.8);
        spawnBurst(event.x, event.y, '#ffffff', 24, 170);
        spawnPopup(event.x, event.y - 26, format(t('defender.smartBombPopup'), { points: event.points }), '#ffffff');
        state.flashUntil = now + 240;
        state.flashColor = 'rgba(255, 255, 255, 0.62)';
        state.shakeUntil = now + 300;
      } else if (event.type === 'waveClear') {
        state.banner = {
          title: format(t('defender.waveClearBanner'), { wave: event.wave }),
          sub: format(t('defender.waveClearSub'), { bonus: event.bonus }),
          until: now + 1500
        };
        state.shakeUntil = now + 220;
      } else if (event.type === 'waveStart') {
        if (!state.banner || now >= state.banner.until) {
          state.banner = {
            title: format(t('defender.waveBanner'), { wave: event.wave }),
            sub: t('defender.waveStartSub'),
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
    const scrollDelta = Core.wrapDelta(state.game.player.x, state.lastPlayerX);
    state.scroll += scrollDelta;
    state.lastPlayerX = state.game.player.x;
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
    state.scroll = 0;
    state.lastPlayerX = state.game.player.x;
    state.keys.clear();
    state.banner = {
      title: format(t('defender.waveBanner'), { wave: 1 }),
      sub: t('defender.waveStartSub'),
      until: performance.now() + 1200
    };
    renderAll();
    canvas.focus({ preventScroll: true });
    scrollBoardIntoView();
  }

  function smartBomb() {
    const result = Core.smartBomb(state.game);
    if (result.ok) {
      handleEvents(result.events);
      renderStatus();
      renderStats();
      renderActions();
      renderLog();
      draw();
    } else {
      renderLog();
    }
    canvas.focus({ preventScroll: true });
  }

  function updateKeyboardMove() {
    let dx = 0;
    let dy = 0;
    if (state.keys.has('arrowup') || state.keys.has('w')) {
      dy -= 1;
    }
    if (state.keys.has('arrowdown') || state.keys.has('s')) {
      dy += 1;
    }
    if (state.keys.has('arrowleft') || state.keys.has('a')) {
      dx -= 1;
    }
    if (state.keys.has('arrowright') || state.keys.has('d')) {
      dx += 1;
    }
    Core.setMove(state.game, dx, dy);
  }

  moveButtons.forEach((button) => {
    const [dx, dy] = button.dataset.defenderMove.split(',').map(Number);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      Core.setMove(state.game, dx, dy);
      button.classList.add('is-active');
      if (button.setPointerCapture) {
        button.setPointerCapture(event.pointerId);
      }
      canvas.focus({ preventScroll: true });
    });
    const release = () => {
      button.classList.remove('is-active');
      Core.setMove(state.game, 0, 0);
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

  bombButton.addEventListener('click', smartBomb);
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
    if (key === 'b') {
      event.preventDefault();
      if (!event.repeat) {
        smartBomb();
      }
      return;
    }
    if (!['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(key)) {
      return;
    }
    event.preventDefault();
    state.keys.add(key);
    updateKeyboardMove();
  });

  document.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      Core.setFiring(state.game, false);
      return;
    }
    if (!state.keys.has(key)) {
      return;
    }
    state.keys.delete(key);
    updateKeyboardMove();
  });

  window.addEventListener('blur', () => {
    state.keys.clear();
    Core.setMove(state.game, 0, 0);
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

  window.DefenderGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
