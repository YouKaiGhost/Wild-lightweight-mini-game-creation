(function () {
  const Core = window.GalagaCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('galaga-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('galaga-journey');
  const journeyTitle = document.getElementById('galaga-journey-title');
  const journeyText = document.getElementById('galaga-journey-text');
  const journeyNext = document.getElementById('galaga-journey-next');
  const logEl = document.getElementById('galaga-log');
  const statusDot = document.getElementById('galaga-status-dot');
  const statusText = document.getElementById('galaga-status-text');
  const scoreEl = document.getElementById('galaga-score');
  const waveEl = document.getElementById('galaga-wave');
  const livesEl = document.getElementById('galaga-lives');
  const enemiesEl = document.getElementById('galaga-enemies');
  const bestEl = document.getElementById('galaga-best');
  const newButton = document.getElementById('galaga-new');
  const fireButton = document.getElementById('galaga-fire');
  const moveButtons = Array.from(document.querySelectorAll('[data-galaga-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-galaga-best';
  const ROW_COLORS = ['#c084fc', '#f472b6', '#67e8f9'];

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

  const stars = Array.from({ length: 90 }, (_, index) => ({
    x: (index * 149.1 + 21) % W,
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
      if (typeof value === 'string' && value.startsWith('galaga.')) {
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
    sky.addColorStop(0, '#070b1a');
    sky.addColorStop(0.55, '#0b1226');
    sky.addColorStop(1, '#05070f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const nebula = ctx.createRadialGradient(360, 240, 20, 360, 240, 330);
    nebula.addColorStop(0, 'rgba(192, 132, 252, 0.12)');
    nebula.addColorStop(0.55, 'rgba(96, 165, 250, 0.05)');
    nebula.addColorStop(1, 'rgba(96, 165, 250, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    stars.forEach((star) => {
      ctx.fillStyle = `rgba(225, 235, 255, ${star.alpha})`;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    });
    ctx.strokeStyle = 'rgba(140, 245, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 8]);
    ctx.beginPath();
    ctx.moveTo(24, Core.PLAYER_Y + 36);
    ctx.lineTo(W - 24, Core.PLAYER_Y + 36);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawEnemy(enemy) {
    const color = enemy.boss ? '#c084fc' : ROW_COLORS[enemy.row % ROW_COLORS.length];
    const scale = enemy.boss ? 1.35 : 1;
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.shadowColor = color;
    ctx.shadowBlur = enemy.boss ? 18 : 10;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12 * scale, 9 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Wings.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-9 * scale, -3);
    ctx.lineTo(-17 * scale, -10 * scale);
    ctx.lineTo(-4 * scale, -7 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(9 * scale, -3);
    ctx.lineTo(17 * scale, -10 * scale);
    ctx.lineTo(4 * scale, -7 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#111225';
    ctx.beginPath();
    ctx.arc(-4 * scale, -2, 2.2 * scale, 0, Math.PI * 2);
    ctx.arc(4 * scale, -2, 2.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8f5ff';
    ctx.beginPath();
    ctx.arc(-4 * scale, -2, 0.9 * scale, 0, Math.PI * 2);
    ctx.arc(4 * scale, -2, 0.9 * scale, 0, Math.PI * 2);
    ctx.fill();
    if (enemy.boss) {
      ctx.strokeStyle = '#f0abfc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.lineTo(-13, -18);
      ctx.moveTo(8, -10);
      ctx.lineTo(13, -18);
      ctx.stroke();
    }
    ctx.restore();
    if (enemy.boss && state.game.captured && state.game.captorId === enemy.id) {
      ctx.save();
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = '#8cf5ff';
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y - 22);
      ctx.lineTo(enemy.x - 6, enemy.y - 12);
      ctx.lineTo(enemy.x + 6, enemy.y - 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    if (state.game.captured && state.game.captorId === enemy.id) {
      // Tractor beam when the boss dives.
      ctx.save();
      ctx.globalAlpha = enemy.state === 'dive' ? 0.22 : 0.08;
      const beam = ctx.createLinearGradient(enemy.x, enemy.y, Core.PLAYER_Y - 40, 0);
      beam.addColorStop(0, 'rgba(240, 171, 252, 0.9)');
      beam.addColorStop(1, 'rgba(140, 245, 255, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(enemy.x - 8, enemy.y + 8);
      ctx.lineTo(enemy.x + 8, enemy.y + 8);
      ctx.lineTo(enemy.x + 40, Core.PLAYER_Y);
      ctx.lineTo(enemy.x - 40, Core.PLAYER_Y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPlayer() {
    const game = state.game;
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const drawShip = (x, alpha) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, Core.PLAYER_Y);
      ctx.shadowColor = 'rgba(140, 245, 255, 0.9)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#bdfaff';
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(8, 5);
      ctx.lineTo(18, 12);
      ctx.lineTo(0, 8);
      ctx.lineTo(-18, 12);
      ctx.lineTo(-8, 5);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1a4b5e';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(4, -1);
      ctx.lineTo(-4, -1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(-2, 12, 4, 5);
      ctx.restore();
    };
    const alpha = blink ? 0.35 : 1;
    drawShip(game.player.x, alpha);
    if (game.wingman) {
      drawShip(game.player.x - 18, alpha);
      drawShip(game.player.x + 18, alpha);
    }
  }

  function drawShots() {
    state.game.shots.forEach((shot) => {
      ctx.save();
      ctx.shadowColor = '#8cf5ff';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#e8ffff';
      roundRect(shot.x - 2, shot.y - 10, 4, 16, 2);
      ctx.fill();
      ctx.restore();
    });
    state.game.enemyBullets.forEach((bullet) => {
      ctx.save();
      ctx.shadowColor = '#ff7b54';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffb36b';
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
    const counts = Core.counts(game);
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#0c1024');
    header.addColorStop(1, '#05070f');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(140, 245, 255, 0.24)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8f8ff';
    ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('galaga.logo'), 26, 26);
    ctx.fillStyle = 'rgba(232, 248, 255, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('galaga.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e8f8ff';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('galaga.waveShort'), { wave: game.wave, max: game.maxWave }), W - 26, 21);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(format(t('galaga.enemiesShort'), { enemies: counts.enemiesLeft }), W - 26, 38);
    ctx.fillStyle = game.captured ? '#f0abfc' : 'rgba(232, 248, 255, 0.62)';
    ctx.fillText(game.captured ? t('galaga.capturedShort') : (game.wingman ? t('galaga.wingmanShort') : t('galaga.laneShort')), W - 26, 55);
    const barX = 26;
    const barY = HEADER_H - 6;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(140, 245, 255, 0.12)';
    roundRect(barX, barY, barW, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#8cf5ff';
    roundRect(barX, barY, Math.max(3, barW * (1 - counts.enemiesLeft / 18)), 3, 1.5);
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
    ctx.fillStyle = 'rgba(4, 7, 16, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 245, 255, 0.65)';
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
    const counts = Core.counts(game);
    if (game.phase === 'ready') {
      return t('galaga.readyStatus');
    }
    if (game.phase === 'won') {
      return t('galaga.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('galaga.lostStatus');
    }
    if (game.captured) {
      return t('galaga.capturedStatus');
    }
    return format(t('galaga.playingStatus'), { wave: game.wave, enemies: counts.enemiesLeft });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const danger = game.phase === 'playing' && (game.captured || game.enemies.some((enemy) => enemy.state === 'dive'));
    statusDot.className = `galaga-status-dot ${danger ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    const counts = Core.counts(game);
    scoreEl.textContent = String(game.score);
    waveEl.textContent = format(t('galaga.waveValue'), { wave: game.wave, max: game.maxWave });
    livesEl.textContent = String(game.lives);
    enemiesEl.textContent = String(counts.enemiesLeft);
    bestEl.textContent = state.best === null
      ? t('galaga.bestNone')
      : format(t('galaga.bestLine'), { best: state.best });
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
      line.className = 'galaga-line is-system';
      line.textContent = t('galaga.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `galaga-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('galaga.readyTitle');
      journeyText.textContent = t('galaga.readyText');
      journeyNext.textContent = t('galaga.launch');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('galaga.wonTitle');
      journeyText.textContent = format(t('galaga.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('galaga.playAgain');
    } else {
      journeyTitle.textContent = t('galaga.lostTitle');
      journeyText.textContent = format(t('galaga.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('galaga.playAgain');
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
      if (event.type === 'kill') {
        spawnBurst(event.x, event.y, '#67e8f9', 14, 120);
        spawnPopup(event.x, event.y - 16, `+${event.points}`, '#8cf5ff');
        state.shakeUntil = now + 100;
      } else if (event.type === 'bossKill') {
        spawnBurst(event.x, event.y, '#c084fc', 22, 150);
        spawnPopup(event.x, event.y - 20, `+${event.points}`, '#e9d5ff');
        state.shakeUntil = now + 160;
      } else if (event.type === 'capture') {
        spawnBurst(event.x, event.y, '#f0abfc', 26, 160);
        spawnRing(event.x, event.y, 'rgba(240, 171, 252, ALPHA)', 0.8);
        state.banner = {
          title: t('galaga.captureBanner'),
          sub: t('galaga.captureSub'),
          until: now + 1200
        };
        state.flashUntil = now + 260;
        state.flashColor = 'rgba(240, 171, 252, 0.26)';
        state.shakeUntil = now + 360;
      } else if (event.type === 'rescue') {
        spawnBurst(event.x, event.y, '#8cf5ff', 26, 170);
        spawnRing(event.x, event.y, 'rgba(140, 245, 255, ALPHA)', 0.8);
        spawnPopup(event.x, event.y - 25, `+${event.points}`, '#8cf5ff');
        state.banner = {
          title: t('galaga.rescueBanner'),
          sub: t('galaga.rescueSub'),
          until: now + 1200
        };
        state.flashUntil = now + 260;
        state.flashColor = 'rgba(140, 245, 255, 0.22)';
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'enemyFire') {
        spawnBurst(event.x, event.y, '#ff7b54', 3, 60);
      } else if (event.type === 'waveClear') {
        spawnBurst(W / 2, 300, '#8cf5ff', 30, 170);
        state.banner = {
          title: format(t('galaga.waveClearBanner'), { wave: event.wave }),
          sub: format(t('galaga.waveClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 255, 255, 0.24)';
      } else if (event.type === 'waveStart') {
        state.banner = {
          title: format(t('galaga.waveBanner'), { wave: event.wave }),
          sub: t('galaga.waveStartSub'),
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
      title: format(t('galaga.waveBanner'), { wave: 1 }),
      sub: t('galaga.waveStartSub'),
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
    const dir = Number(button.dataset.galagaMove);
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
    if (key === 'arrowleft' || key === 'a') {
      dir = -1;
    } else if (key === 'arrowright' || key === 'd') {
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
    if ((key === 'arrowleft' || key === 'a') && state.moveDir === -1) {
      state.moveDir = 0;
      Core.clearMove(state.game);
    } else if ((key === 'arrowright' || key === 'd') && state.moveDir === 1) {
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

  window.GalagaGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
