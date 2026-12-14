(function () {
  const Core = window.JunoFirstCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('juno-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('juno-journey');
  const journeyTitle = document.getElementById('juno-journey-title');
  const journeyText = document.getElementById('juno-journey-text');
  const journeyNext = document.getElementById('juno-journey-next');
  const logEl = document.getElementById('juno-log');
  const statusDot = document.getElementById('juno-status-dot');
  const statusText = document.getElementById('juno-status-text');
  const scoreEl = document.getElementById('juno-score');
  const waveEl = document.getElementById('juno-wave');
  const livesEl = document.getElementById('juno-lives');
  const warpsEl = document.getElementById('juno-warps');
  const bestEl = document.getElementById('juno-best');
  const newButton = document.getElementById('juno-new');
  const fireButton = document.getElementById('juno-fire');
  const warpButton = document.getElementById('juno-warp');
  const moveButtons = Array.from(document.querySelectorAll('[data-juno-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FOOTER_Y = 536;
  const FOOTER_H = 84;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-juno-first-best';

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
    warps: [],
    banner: null,
    flashUntil: 0,
    flashColor: 'rgba(255, 255, 255, 0.35)',
    shakeUntil: 0,
    logLang: null,
    logLength: -1,
    keys: []
  };

  const stars = Array.from({ length: 90 }, (_, index) => ({
    x: (index * 173.3 + 41) % W,
    y: HEADER_H + (index * 97.7) % (FOOTER_Y - HEADER_H),
    depth: 0.3 + (index % 5) * 0.18,
    size: index % 17 === 0 ? 2 : 1,
    alpha: 0.18 + (index % 6) * 0.1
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
      if (typeof value === 'string' && value.startsWith('juno.')) {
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
    sky.addColorStop(0, '#080d1a');
    sky.addColorStop(0.55, '#10162b');
    sky.addColorStop(1, '#05070f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const nebula = ctx.createRadialGradient(190, 230, 20, 190, 230, 300);
    nebula.addColorStop(0, 'rgba(129, 140, 248, 0.11)');
    nebula.addColorStop(0.6, 'rgba(56, 189, 248, 0.04)');
    nebula.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, HEADER_H, W, FOOTER_Y - HEADER_H);
    const nebula2 = ctx.createRadialGradient(560, 380, 20, 560, 380, 260);
    nebula2.addColorStop(0, 'rgba(251, 113, 133, 0.08)');
    nebula2.addColorStop(1, 'rgba(251, 113, 133, 0)');
    ctx.fillStyle = nebula2;
    ctx.fillRect(0, HEADER_H, W, FOOTER_Y - HEADER_H);
    stars.forEach((star) => {
      ctx.fillStyle = `rgba(214, 230, 255, ${star.alpha})`;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    });
  }

  function drawEnemy(enemy) {
    const angle = Math.atan2(state.game.player.y - enemy.y, state.game.player.x - enemy.x);
    const pulse = 1 + Math.sin(state.game.time * 7 + enemy.phase) * 0.08;
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(angle);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = 'rgba(251, 113, 133, 0.8)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(-7, 10);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-7, -10);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#7f1d3d';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-3, 4);
    ctx.lineTo(-1, 0);
    ctx.lineTo(-3, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fecdd3';
    ctx.beginPath();
    ctx.arc(5, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer() {
    const player = state.game.player;
    const blink = player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const angle = Math.atan2(player.facingY, player.facingX || 0.0001);
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(player.x, player.y);
    ctx.rotate(angle);
    const flame = 10 + Math.sin(state.game.time * 24) * 5;
    ctx.shadowColor = 'rgba(56, 189, 248, 0.8)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-10, -4);
    ctx.lineTo(-10 - flame, 0);
    ctx.lineTo(-10, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-9, 11);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-9, -11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0e7490';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-3, 4);
    ctx.lineTo(-1, 0);
    ctx.lineTo(-3, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.arc(3, 0, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBullets() {
    state.game.bullets.forEach((bullet) => {
      const angle = Math.atan2(bullet.vy, bullet.vx);
      ctx.save();
      ctx.translate(bullet.x, bullet.y);
      ctx.rotate(angle);
      ctx.shadowColor = 'rgba(165, 243, 252, 0.9)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#e0f2fe';
      roundRect(-8, -2, 16, 4, 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawEffects() {
    state.warps.forEach((warp) => {
      const alpha = Math.max(0, warp.life / warp.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.8;
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2 + (1 - alpha) * 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(warp.from.x, warp.from.y);
      ctx.lineTo(warp.to.x, warp.to.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    });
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
      ctx.fillStyle = popup.color || '#a5f3fc';
      ctx.font = '900 15px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawArenaFrame() {
    ctx.save();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.18)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 10]);
    ctx.strokeRect(Core.ARENA.left, Core.ARENA.top, Core.ARENA.right - Core.ARENA.left, Core.ARENA.bottom - Core.ARENA.top);
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawFooter() {
    const game = state.game;
    ctx.save();
    roundRect(26, FOOTER_Y, W - 52, FOOTER_H - 8, 14);
    ctx.fillStyle = 'rgba(5, 8, 16, 0.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('juno.fireLabel'), 42, FOOTER_Y + 18);
    const ready = game.fireCooldown <= 0;
    const barW = 140;
    ctx.fillStyle = 'rgba(103, 232, 249, 0.14)';
    roundRect(42, FOOTER_Y + 30, barW, 6, 3);
    ctx.fill();
    ctx.fillStyle = ready ? '#67e8f9' : '#fbbf24';
    const fill = ready ? 1 : 1 - game.fireCooldown / 0.14;
    roundRect(42, FOOTER_Y + 30, Math.max(3, barW * fill), 6, 3);
    ctx.fill();
    ctx.fillStyle = ready ? '#67e8f9' : 'rgba(224, 242, 254, 0.5)';
    ctx.font = '900 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t(ready ? 'juno.fireReady' : 'juno.fireCooling'), 42, FOOTER_Y + 50);

    ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('juno.warpLabel'), 220, FOOTER_Y + 18);
    for (let index = 0; index < Core.WARP_CHARGES; index += 1) {
      const x = 220 + index * 34;
      const y = FOOTER_Y + 34;
      roundRect(x, y, 26, 10, 5);
      ctx.fillStyle = index < game.warpCharges ? '#c4b5fd' : 'rgba(196, 181, 253, 0.12)';
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(196, 181, 253, 0.65)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('juno.warpLeft'), { warps: game.warpCharges }), 220, FOOTER_Y + 56);

    ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('juno.hostilesLabel'), 380, FOOTER_Y + 18);
    ctx.fillStyle = '#fb7185';
    ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(String(game.enemies.length), 380, FOOTER_Y + 40);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(game.waveDelay > 0 ? t('juno.warpingShort') : format(t('juno.waveShort'), { wave: game.wave, max: game.maxWave }), 380, FOOTER_Y + 56);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('juno.scoreLabel'), W - 42, FOOTER_Y + 18);
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(String(game.score), W - 42, FOOTER_Y + 40);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('juno.livesShort'), { lives: game.lives }), W - 42, FOOTER_Y + 56);
    ctx.restore();
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#141d33');
    header.addColorStop(1, '#05070f');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(103, 232, 249, 0.24)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('juno.logo'), 26, 26);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('juno.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('juno.headerWave'), { wave: game.wave, max: game.maxWave }), W - 26, 21);
    ctx.fillStyle = '#fb7185';
    ctx.fillText(format(t('juno.headerHostiles'), { hostiles: game.enemies.length }), W - 26, 38);
    ctx.fillStyle = '#c4b5fd';
    ctx.fillText(format(t('juno.headerWarps'), { warps: game.warpCharges }), W - 26, 55);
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
    ctx.fillStyle = 'rgba(5, 8, 16, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(200, 235, 255, 0.8)';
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
    drawArenaFrame();
    state.game.enemies.forEach(drawEnemy);
    drawBullets();
    drawPlayer();
    drawEffects();
    ctx.restore();
    drawFooter();
    drawHeader();
    drawBanner();
    drawFlash();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 520);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('juno.readyStatus');
    }
    if (game.phase === 'won') {
      return t('juno.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('juno.lostStatus');
    }
    if (game.waveDelay > 0) {
      return format(t('juno.warpingStatus'), { wave: game.wave + 1 });
    }
    return format(t('juno.playingStatus'), {
      wave: game.wave,
      enemies: game.enemies.length,
      warps: game.warpCharges
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const danger = game.enemies.some((enemy) => (
      Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y) < 90
    ));
    statusDot.className = `juno-status-dot ${game.phase === 'playing' && danger ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    waveEl.textContent = format(t('juno.waveValue'), { wave: game.wave, max: game.maxWave });
    livesEl.textContent = String(game.lives);
    warpsEl.textContent = String(game.warpCharges);
    bestEl.textContent = state.best === null
      ? t('juno.bestNone')
      : format(t('juno.bestLine'), { best: state.best });
  }

  function renderActions() {
    const game = state.game;
    const playing = game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
    fireButton.disabled = !playing;
    fireButton.classList.toggle('is-active', playing && game.firing);
    warpButton.disabled = !playing || game.warpCharges <= 0 || game.warpTimer > 0;
    warpButton.classList.toggle('is-empty', playing && game.warpCharges <= 0);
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
      line.className = 'juno-line is-system';
      line.textContent = t('juno.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `juno-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('juno.readyTitle');
      journeyText.textContent = t('juno.readyText');
      journeyNext.textContent = t('juno.launch');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('juno.wonTitle');
      journeyText.textContent = format(t('juno.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('juno.playAgain');
    } else {
      journeyTitle.textContent = t('juno.lostTitle');
      journeyText.textContent = format(t('juno.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('juno.playAgain');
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
      color: color || '#a5f3fc',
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
    stars.forEach((star) => {
      star.y += (28 + star.depth * 46) * dt;
      if (star.y > FOOTER_Y + 6) {
        star.y = HEADER_H - 6;
        star.x = (star.x + 137.5) % W;
      }
    });
    state.warps.forEach((warp) => {
      warp.life -= dt;
    });
    state.warps = state.warps.filter((warp) => warp.life > 0);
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
      if (event.type === 'enemyKill') {
        spawnBurst(event.x, event.y, '#fb7185', 14, 130);
        spawnRing(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.5);
        spawnPopup(event.x, event.y - 18, `+${event.points}`, '#fda4af');
        state.shakeUntil = now + 100;
      } else if (event.type === 'fire') {
        spawnBurst(event.x, event.y, '#67e8f9', 2, 40);
      } else if (event.type === 'warp') {
        spawnRing(event.from.x, event.from.y, 'rgba(196, 181, 253, ALPHA)', 0.7);
        spawnRing(event.to.x, event.to.y, 'rgba(103, 232, 249, ALPHA)', 0.7);
        spawnBurst(event.from.x, event.from.y, '#c4b5fd', 16, 150);
        spawnBurst(event.to.x, event.to.y, '#67e8f9', 20, 150);
        state.warps.push({
          from: event.from,
          to: event.to,
          life: 0.28,
          maxLife: 0.28
        });
        state.flashUntil = now + 160;
        state.flashColor = 'rgba(103, 232, 249, 0.18)';
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 24, 160);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'waveClear') {
        spawnBurst(W / 2, 300, '#67e8f9', 26, 160);
        state.banner = {
          title: format(t('juno.waveClearBanner'), { wave: event.wave }),
          sub: format(t('juno.waveClearSub'), { bonus: event.bonus }),
          until: now + 1100
        };
        state.flashUntil = now + 200;
        state.flashColor = 'rgba(103, 232, 249, 0.18)';
      } else if (event.type === 'waveStart') {
        state.banner = {
          title: format(t('juno.waveBanner'), { wave: event.wave }),
          sub: t('juno.waveStartSub'),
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
    state.warps = [];
    state.banner = {
      title: format(t('juno.waveBanner'), { wave: 1 }),
      sub: t('juno.waveStartSub'),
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
    let dx = 0;
    let dy = 0;
    state.keys.forEach((entry) => {
      dx += entry.dx;
      dy += entry.dy;
    });
    if (!dx && !dy) {
      Core.clearDirection(state.game);
      return;
    }
    Core.setDirection(state.game, Math.sign(dx), Math.sign(dy));
  }

  function useWarp() {
    if (state.game.phase !== 'playing') {
      return;
    }
    const events = Core.warp(state.game);
    handleEvents(events);
    renderAll();
  }

  moveButtons.forEach((button) => {
    const [dx, dy] = button.dataset.junoMove.split(',').map(Number);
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

  warpButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    useWarp();
    canvas.focus({ preventScroll: true });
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
    if (key === 'shift') {
      event.preventDefault();
      if (!event.repeat) {
        useWarp();
      }
      return;
    }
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

  window.JunoFirstGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
