(function () {
  const Core = window.StarCastleCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('star-castle-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('star-castle-journey');
  const journeyTitle = document.getElementById('star-castle-journey-title');
  const journeyText = document.getElementById('star-castle-journey-text');
  const journeyNext = document.getElementById('star-castle-journey-next');
  const logEl = document.getElementById('star-castle-log');
  const statusDot = document.getElementById('star-castle-status-dot');
  const statusText = document.getElementById('star-castle-status-text');
  const scoreEl = document.getElementById('star-castle-score');
  const castleEl = document.getElementById('star-castle-castle');
  const livesEl = document.getElementById('star-castle-lives');
  const shieldsEl = document.getElementById('star-castle-shields');
  const bestEl = document.getElementById('star-castle-best');
  const newButton = document.getElementById('star-castle-new');
  const fireButton = document.getElementById('star-castle-fire');
  const moveButtons = Array.from(document.querySelectorAll('[data-star-castle-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-star-castle-best';
  const RING_COLORS = ['#7fe7ff', '#a78bfa', '#ff8bd1'];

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

  const stars = Array.from({ length: 90 }, (_, index) => ({
    x: (index * 137.7 + 31) % W,
    y: HEADER_H + (index * 91.3) % (H - HEADER_H),
    size: index % 11 === 0 ? 2 : 1,
    alpha: 0.08 + (index % 5) * 0.05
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
      if (typeof value === 'string' && value.startsWith('starcastle.')) {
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
    sky.addColorStop(0, '#070b1d');
    sky.addColorStop(0.52, '#0c1231');
    sky.addColorStop(1, '#050712');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const nebula = ctx.createRadialGradient(Core.CENTER.x, Core.CENTER.y, 20, Core.CENTER.x, Core.CENTER.y, 330);
    nebula.addColorStop(0, 'rgba(124, 92, 255, 0.18)');
    nebula.addColorStop(0.55, 'rgba(68, 120, 255, 0.08)');
    nebula.addColorStop(1, 'rgba(68, 120, 255, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);

    stars.forEach((star) => {
      ctx.fillStyle = `rgba(214, 236, 255, ${star.alpha})`;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    });
  }

  function drawArena() {
    ctx.save();
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 8]);
    ctx.beginPath();
    ctx.arc(Core.CENTER.x, Core.CENTER.y, Core.MAX_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.05)';
    ctx.beginPath();
    ctx.arc(Core.CENTER.x, Core.CENTER.y, Core.MIN_RADIUS - 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawRings() {
    const game = state.game;
    game.rings.forEach((ring, ringIndex) => {
      const step = (Math.PI * 2) / Core.SEGMENTS;
      const gap = step * 0.16;
      const color = RING_COLORS[ringIndex % RING_COLORS.length];
      ctx.save();
      ctx.lineCap = 'butt';
      for (let index = 0; index < Core.SEGMENTS; index += 1) {
        if (!ring.alive[index]) {
          continue;
        }
        const start = ring.angle + index * step + gap / 2;
        const end = start + step - gap;
        ctx.strokeStyle = color;
        ctx.lineWidth = 8 + ringIndex;
        ctx.shadowColor = color;
        ctx.shadowBlur = 9;
        ctx.beginPath();
        ctx.arc(Core.CENTER.x, Core.CENTER.y, ring.radius, start, end);
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(Core.CENTER.x, Core.CENTER.y, ring.radius - 2.5, start + gap / 2, end - gap / 2);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  function drawCore() {
    const game = state.game;
    const point = Core.CENTER;
    const pulse = 1 + Math.sin(game.time * 5) * 0.06;
    const hpColor = game.coreHp >= 3 ? '#ffd166' : game.coreHp === 2 ? '#ff9f43' : '#ff6b6b';
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.shadowColor = hpColor;
    ctx.shadowBlur = 26;
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, Core.CORE_RADIUS * 2.4);
    glow.addColorStop(0, 'rgba(255, 240, 200, 0.95)');
    glow.addColorStop(0.45, hpColor);
    glow.addColorStop(1, 'rgba(255, 107, 107, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, Core.CORE_RADIUS * 2.4 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1b1026';
    ctx.beginPath();
    ctx.arc(0, 0, Core.CORE_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hpColor;
    ctx.lineWidth = 3;
    ctx.stroke();
    // The cannon points at the player.
    const angle = Math.atan2(game.player.y - point.y, game.player.x - point.x);
    ctx.rotate(angle);
    ctx.fillStyle = hpColor;
    roundRect(8, -6, 20, 12, 4);
    ctx.fill();
    ctx.fillStyle = '#2a1720';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hpColor;
    for (let index = 0; index < game.coreHp; index += 1) {
      const pipAngle = -Math.PI / 2 + (index - (game.coreHp - 1) / 2) * 0.55;
      ctx.beginPath();
      ctx.arc(Math.cos(pipAngle) * 4, Math.sin(pipAngle) * 4, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPlayer() {
    const player = state.game.player;
    const blink = player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const angle = Math.atan2(player.dirY || -1, player.dirX || 0);
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(player.x, player.y);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(160, 255, 220, 0.9)';
    ctx.shadowBlur = 15;
    ctx.fillStyle = '#b6ffe3';
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(-11, 11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-11, -11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0c2030';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-5, 5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-5, -5);
    ctx.closePath();
    ctx.fill();
    if (state.game.moveX || state.game.moveY) {
      ctx.fillStyle = 'rgba(127, 231, 255, 0.65)';
      ctx.beginPath();
      ctx.moveTo(-12, -4);
      ctx.lineTo(-22 - Math.random() * 6, 0);
      ctx.lineTo(-12, 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBullets() {
    const now = performance.now();
    state.game.playerBullets.forEach((bullet) => {
      const angle = Math.atan2(bullet.vy, bullet.vx);
      ctx.save();
      ctx.translate(bullet.x, bullet.y);
      ctx.rotate(angle);
      ctx.shadowColor = '#b6ffe3';
      ctx.shadowBlur = 9;
      ctx.fillStyle = '#eafff8';
      roundRect(-7, -2, 14, 4, 2);
      ctx.fill();
      ctx.restore();
    });
    state.game.coreBullets.forEach((bullet) => {
      ctx.save();
      ctx.shadowColor = '#ff6b6b';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ffb36b';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(bullet.x - 1, bullet.y - 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    if (now < state.shakeUntil) {
      // The shake is applied to the whole scene; this branch keeps the timer warm.
      state.shakeUntil = Math.max(state.shakeUntil, now);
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
      ctx.fillStyle = popup.color || '#d8fbff';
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
    header.addColorStop(0, '#0a0e26');
    header.addColorStop(1, '#050814');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(127, 231, 255, 0.22)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.fillStyle = '#e6f6ff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('starcastle.logo'), 26, 27);
    ctx.fillStyle = 'rgba(230, 246, 255, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('starcastle.logoSub'), 27, 46);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e6f6ff';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('starcastle.castleShort'), { castle: game.castle, max: game.maxCastle }), W - 26, 22);
    ctx.fillStyle = 'rgba(230, 246, 255, 0.65)';
    ctx.fillText(format(t('starcastle.coreShort'), { hp: game.coreHp }), W - 26, 40);
    ctx.fillStyle = game.phase === 'playing' && game.rings.reduce((total, ring) => total + ring.alive.filter(Boolean).length, 0) < 60 ? '#ffd166' : 'rgba(230, 246, 255, 0.45)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('starcastle.shieldsShort'), { shields: game.rings.reduce((total, ring) => total + ring.alive.filter(Boolean).length, 0) }), W - 26, 56);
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
    ctx.fillStyle = 'rgba(4, 8, 20, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e6f6ff';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(180, 236, 255, 0.75)';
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
    drawArena();
    drawRings();
    drawCore();
    drawBullets();
    drawPlayer();
    drawEffects();
    ctx.restore();
    drawHeader();
    drawBanner();
    drawFlash();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 240, W / 2, H / 2, 500);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('starcastle.readyStatus');
    }
    if (game.phase === 'won') {
      return t('starcastle.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('starcastle.lostStatus');
    }
    return format(t('starcastle.playingStatus'), {
      castle: game.castle,
      hp: game.coreHp,
      shields: game.rings.reduce((total, ring) => total + ring.alive.filter(Boolean).length, 0)
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.coreHp === 1 ? 'danger' : game.phase;
    statusDot.className = `star-castle-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    castleEl.textContent = format(t('starcastle.castleValue'), { castle: game.castle, max: game.maxCastle });
    livesEl.textContent = String(game.lives);
    shieldsEl.textContent = String(Core.counts(game).segmentsLeft);
    bestEl.textContent = state.best === null
      ? t('starcastle.bestNone')
      : format(t('starcastle.bestLine'), { best: state.best });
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
      line.className = 'star-castle-line is-system';
      line.textContent = t('starcastle.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `star-castle-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('starcastle.readyTitle');
      journeyText.textContent = t('starcastle.readyText');
      journeyNext.textContent = t('starcastle.enterCastle');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('starcastle.wonTitle');
      journeyText.textContent = format(t('starcastle.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('starcastle.playAgain');
    } else {
      journeyTitle.textContent = t('starcastle.lostTitle');
      journeyText.textContent = format(t('starcastle.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('starcastle.playAgain');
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
        size: 1.5 + Math.random() * 2.5
      });
    }
  }

  function spawnPopup(x, y, text, color) {
    state.popups.push({
      x,
      y,
      text,
      color: color || '#e6f6ff',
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
      particle.vy += 30 * dt;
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
      if (event.type === 'segment') {
        spawnBurst(event.x, event.y, RING_COLORS[event.ring % RING_COLORS.length], 10, 110);
        spawnPopup(event.x, event.y - 14, `+${event.points}`, '#d8fbff');
        state.shakeUntil = now + 90;
      } else if (event.type === 'core') {
        spawnBurst(Core.CENTER.x, Core.CENTER.y, '#ffd166', 16, 120);
        spawnRing(Core.CENTER.x, Core.CENTER.y, 'rgba(255, 209, 102, ALPHA)', 0.5);
        spawnPopup(Core.CENTER.x, Core.CENTER.y - 30, `+${event.points}`, '#ffd166');
        state.flashUntil = now + 150;
        state.flashColor = 'rgba(255, 209, 102, 0.22)';
        state.shakeUntil = now + 180;
      } else if (event.type === 'castleClear') {
        spawnBurst(Core.CENTER.x, Core.CENTER.y, '#ff8bd1', 34, 180);
        spawnRing(Core.CENTER.x, Core.CENTER.y, 'rgba(255, 139, 209, ALPHA)', 0.9);
        state.banner = {
          title: format(t('starcastle.castleClearBanner'), { castle: event.castle }),
          sub: format(t('starcastle.castleClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.flashUntil = now + 300;
        state.flashColor = 'rgba(255, 255, 255, 0.3)';
        state.shakeUntil = now + 380;
      } else if (event.type === 'castleStart') {
        state.banner = {
          title: format(t('starcastle.castleBanner'), { castle: event.castle }),
          sub: t('starcastle.castleStartSub'),
          until: now + 1100
        };
      } else if (event.type === 'coreFire') {
        spawnBurst(event.x + event.dir.dx * 24, event.y + event.dir.dy * 24, '#ff6b6b', 6, 90);
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff8a7a', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 107, 107, ALPHA)', 0.7);
        state.flashUntil = now + 260;
        state.flashColor = 'rgba(255, 107, 107, 0.3)';
        state.shakeUntil = now + 360;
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
      title: format(t('starcastle.castleBanner'), { castle: 1 }),
      sub: t('starcastle.castleStartSub'),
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
    const [dx, dy] = button.dataset.starCastleMove.split(',').map(Number);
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

  window.StarCastleGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
