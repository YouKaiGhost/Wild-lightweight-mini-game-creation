(function () {
  const Core = window.ScrambleCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('scramble-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('scramble-journey');
  const journeyTitle = document.getElementById('scramble-journey-title');
  const journeyText = document.getElementById('scramble-journey-text');
  const journeyNext = document.getElementById('scramble-journey-next');
  const logEl = document.getElementById('scramble-log');
  const statusDot = document.getElementById('scramble-status-dot');
  const statusText = document.getElementById('scramble-status-text');
  const scoreEl = document.getElementById('scramble-score');
  const stageEl = document.getElementById('scramble-stage');
  const livesEl = document.getElementById('scramble-lives');
  const fuelEl = document.getElementById('scramble-fuel');
  const bestEl = document.getElementById('scramble-best');
  const newButton = document.getElementById('scramble-new');
  const fireButton = document.getElementById('scramble-fire');
  const bombButton = document.getElementById('scramble-bomb');
  const moveButtons = Array.from(document.querySelectorAll('[data-scramble-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-scramble-best';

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

  const stars = Array.from({ length: 50 }, (_, index) => ({
    x: (index * 149.7 + 13) % W,
    y: HEADER_H + (index * 83.1) % (H - HEADER_H),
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
      if (typeof value === 'string' && value.startsWith('scramble.')) {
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
    sky.addColorStop(0, '#0a0f14');
    sky.addColorStop(0.5, '#0c1a1b');
    sky.addColorStop(1, '#050a08');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 330, 30, 360, 330, 380);
    glow.addColorStop(0, 'rgba(52, 211, 153, 0.1)');
    glow.addColorStop(0.6, 'rgba(20, 184, 166, 0.04)');
    glow.addColorStop(1, 'rgba(20, 184, 166, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    stars.forEach((star) => {
      ctx.fillStyle = `rgba(200, 255, 235, ${star.alpha})`;
      ctx.fillRect(star.x, star.y, 1, 1);
    });
  }

  function drawCave() {
    const game = state.game;
    const scroll = game.scroll;
    game.obstacles.forEach((rock) => {
      const x = rock.x - scroll;
      if (x > W + 40 || x + rock.w < -40) {
        return;
      }
      const ceiling = rock.type === 'ceiling';
      const gradient = ctx.createLinearGradient(0, rock.y, 0, rock.y + rock.h);
      gradient.addColorStop(0, ceiling ? '#1a2c2c' : '#20352f');
      gradient.addColorStop(1, ceiling ? '#0a1212' : '#0b1511');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      if (ceiling) {
        ctx.moveTo(x, rock.y);
        ctx.lineTo(x + rock.w, rock.y);
        ctx.lineTo(x + rock.w - 12, rock.y + rock.h * 0.55);
        ctx.lineTo(x + rock.w * 0.72, rock.y + rock.h);
        ctx.lineTo(x + rock.w * 0.45, rock.y + rock.h * 0.72);
        ctx.lineTo(x + rock.w * 0.22, rock.y + rock.h);
        ctx.lineTo(x, rock.y + rock.h * 0.5);
      } else {
        ctx.moveTo(x, rock.y + rock.h);
        ctx.lineTo(x + rock.w, rock.y + rock.h);
        ctx.lineTo(x + rock.w - 10, rock.y + rock.h * 0.4);
        ctx.lineTo(x + rock.w * 0.7, rock.y);
        ctx.lineTo(x + rock.w * 0.48, rock.y + rock.h * 0.32);
        ctx.lineTo(x + rock.w * 0.2, rock.y + rock.h * 0.08);
        ctx.lineTo(x, rock.y + rock.h * 0.55);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.12)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Moss speckles.
      ctx.fillStyle = 'rgba(110, 231, 183, 0.14)';
      for (let index = 0; index < 4; index += 1) {
        const speckX = x + 18 + ((index * 37) % Math.max(24, rock.w - 36));
        const speckY = ceiling ? rock.y + rock.h * 0.25 + index * 8 : rock.y + rock.h * 0.55 - index * 8;
        ctx.fillRect(speckX, speckY, 2, 2);
      }
    });
  }

  function drawTanks() {
    state.game.tanks.forEach((tank) => {
      if (!tank.alive) {
        return;
      }
      const x = tank.x - state.game.scroll;
      if (x < -40 || x > W + 40) {
        return;
      }
      ctx.save();
      ctx.translate(x, tank.y);
      ctx.shadowColor = '#ff7b54';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ff7b54';
      roundRect(-12, -18, 24, 36, 5);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffe3d1';
      ctx.fillRect(-8, -12, 16, 5);
      ctx.fillStyle = '#4a1710';
      ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('F', 0, 5);
      ctx.restore();
    });
  }

  function drawEnemies() {
    state.game.enemies.forEach((enemy, index) => {
      const x = enemy.x - state.game.scroll;
      if (x < -40 || x > W + 40) {
        return;
      }
      const color = index % 2 === 0 ? '#f472b6' : '#facc15';
      ctx.save();
      ctx.translate(x, enemy.y);
      ctx.rotate(Math.PI);
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-6, 9);
      ctx.lineTo(-12, 0);
      ctx.lineTo(-6, -9);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#111a18';
      ctx.beginPath();
      ctx.arc(3, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fff8';
      ctx.beginPath();
      ctx.arc(3, 0, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawBullets() {
    state.game.bullets.forEach((bullet) => {
      const x = bullet.x - state.game.scroll;
      ctx.save();
      ctx.shadowColor = '#8cf5ff';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#e8ffff';
      roundRect(x - 8, bullet.y - 2, 16, 4, 2);
      ctx.fill();
      ctx.restore();
    });
    state.game.enemyBullets.forEach((bullet) => {
      const x = bullet.x - state.game.scroll;
      ctx.save();
      ctx.shadowColor = '#ff7b54';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffb36b';
      ctx.beginPath();
      ctx.arc(x, bullet.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawBombs() {
    state.game.bombs.forEach((bomb) => {
      const x = bomb.x - state.game.scroll;
      ctx.save();
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(x, bomb.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(x - 1, bomb.y - 1, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.beginPath();
      ctx.moveTo(x, bomb.y - 8);
      ctx.lineTo(x, bomb.y - 16);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawPlayer() {
    const game = state.game;
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(Core.PLAYER_SCREEN_X, game.player.y);
    ctx.shadowColor = 'rgba(140, 246, 255, 0.9)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#bdfaff';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-6, 8);
    ctx.lineTo(-14, 14);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-14, -14);
    ctx.lineTo(-6, -8);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#134051';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-3, 4);
    ctx.lineTo(-1, 0);
    ctx.lineTo(-3, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.moveTo(-13, -3);
    ctx.lineTo(-23 - Math.random() * 5, 0);
    ctx.lineTo(-13, 3);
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
      ctx.fillStyle = popup.color || '#e8ffff';
      ctx.font = '900 15px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#0d1c1a');
    header.addColorStop(1, '#050a08');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(110, 231, 183, 0.24)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#eafff8';
    ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('scramble.logo'), 26, 26);
    ctx.fillStyle = 'rgba(234, 255, 248, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('scramble.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#eafff8';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('scramble.stageShort'), { stage: game.stage, max: game.maxStage }), W - 26, 21);
    ctx.fillStyle = '#8cf5ff';
    ctx.fillText(format(t('scramble.distanceShort'), { percent: Math.floor((game.scroll / Core.STAGE_LENGTH) * 100) }), W - 26, 38);
    const fuelColor = game.fuel < 25 ? '#ff7b54' : game.fuel < 55 ? '#facc15' : '#8ce99a';
    ctx.fillStyle = fuelColor;
    ctx.fillText(format(t('scramble.fuelShort'), { fuel: Math.ceil(game.fuel) }), W - 26, 55);
    // Fuel bar.
    const barX = 26;
    const barY = HEADER_H - 7;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(140, 245, 255, 0.12)';
    roundRect(barX, barY, barW, 4, 2);
    ctx.fill();
    ctx.fillStyle = fuelColor;
    roundRect(barX, barY, Math.max(3, barW * (game.fuel / Core.FUEL_MAX)), 4, 2);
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
    ctx.fillStyle = 'rgba(4, 10, 8, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#eafff8';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(200, 255, 235, 0.8)';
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
    drawCave();
    drawTanks();
    drawEnemies();
    drawBullets();
    drawBombs();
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
    const percent = Math.floor((game.scroll / Core.STAGE_LENGTH) * 100);
    if (game.phase === 'ready') {
      return t('scramble.readyStatus');
    }
    if (game.phase === 'won') {
      return t('scramble.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('scramble.lostStatus');
    }
    return format(t('scramble.playingStatus'), {
      stage: game.stage,
      percent,
      fuel: Math.ceil(game.fuel)
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.fuel < 25 ? 'danger' : game.phase;
    statusDot.className = `scramble-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    stageEl.textContent = format(t('scramble.stageValue'), { stage: game.stage, max: game.maxStage });
    livesEl.textContent = String(game.lives);
    fuelEl.textContent = String(Math.ceil(game.fuel));
    bestEl.textContent = state.best === null
      ? t('scramble.bestNone')
      : format(t('scramble.bestLine'), { best: state.best });
  }

  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
    fireButton.disabled = !playing;
    bombButton.disabled = !playing;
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
      line.className = 'scramble-line is-system';
      line.textContent = t('scramble.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `scramble-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('scramble.readyTitle');
      journeyText.textContent = t('scramble.readyText');
      journeyNext.textContent = t('scramble.takeOff');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('scramble.wonTitle');
      journeyText.textContent = format(t('scramble.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('scramble.playAgain');
    } else {
      journeyTitle.textContent = t('scramble.lostTitle');
      journeyText.textContent = format(t('scramble.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('scramble.playAgain');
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
      if (event.type === 'kill') {
        const x = event.x - state.game.scroll;
        spawnBurst(x, event.y, '#f472b6', 14, 120);
        spawnPopup(x, event.y - 18, `+${event.points}`, '#facc15');
        state.shakeUntil = now + 100;
      } else if (event.type === 'tank') {
        const x = event.x - state.game.scroll;
        spawnBurst(x, event.y, '#ff7b54', 12, 100);
        spawnPopup(x, event.y - 20, `+${event.points}`, '#ffb36b');
      } else if (event.type === 'explode') {
        const x = event.x - state.game.scroll;
        spawnBurst(x, event.y, '#facc15', 10, 100);
        spawnRing(x, event.y, 'rgba(250, 204, 21, ALPHA)', 0.5);
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'enemyFire') {
        spawnBurst(event.x - state.game.scroll, event.y, '#ff7b54', 3, 60);
      } else if (event.type === 'stageClear') {
        spawnBurst(W / 2, 300, '#8cf5ff', 30, 170);
        state.banner = {
          title: format(t('scramble.stageClearBanner'), { stage: event.stage }),
          sub: format(t('scramble.stageClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 255, 255, 0.24)';
        state.shakeUntil = now + 300;
      } else if (event.type === 'stageStart') {
        state.banner = {
          title: format(t('scramble.stageBanner'), { stage: event.stage }),
          sub: t('scramble.stageStartSub'),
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
      title: format(t('scramble.stageBanner'), { stage: 1 }),
      sub: t('scramble.stageStartSub'),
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
    const dir = Number(button.dataset.scrambleMove);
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

  bombButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    Core.setBombing(state.game, true);
    bombButton.classList.add('is-active');
    if (bombButton.setPointerCapture) {
      bombButton.setPointerCapture(event.pointerId);
    }
    canvas.focus({ preventScroll: true });
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => {
    bombButton.addEventListener(name, () => {
      bombButton.classList.remove('is-active');
      Core.setBombing(state.game, false);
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
    if (key === ' ') {
      if (target && target.closest && target.closest('button, a')) {
        return;
      }
      event.preventDefault();
      Core.setFiring(state.game, true);
      return;
    }
    if (key === 'b') {
      event.preventDefault();
      Core.setBombing(state.game, true);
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
    if (key === ' ') {
      Core.setFiring(state.game, false);
      return;
    }
    if (key === 'b') {
      Core.setBombing(state.game, false);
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
    Core.setBombing(state.game, false);
    fireButton.classList.remove('is-active');
    bombButton.classList.remove('is-active');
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

  window.ScrambleGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
