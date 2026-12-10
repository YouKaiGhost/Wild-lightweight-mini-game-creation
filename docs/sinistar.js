(function () {
  const Core = window.SinistarCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('sinistar-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('sinistar-journey');
  const journeyTitle = document.getElementById('sinistar-journey-title');
  const journeyText = document.getElementById('sinistar-journey-text');
  const journeyNext = document.getElementById('sinistar-journey-next');
  const logEl = document.getElementById('sinistar-log');
  const statusDot = document.getElementById('sinistar-status-dot');
  const statusText = document.getElementById('sinistar-status-text');
  const scoreEl = document.getElementById('sinistar-score');
  const sectorEl = document.getElementById('sinistar-sector');
  const livesEl = document.getElementById('sinistar-lives');
  const crystalsEl = document.getElementById('sinistar-crystals');
  const bestEl = document.getElementById('sinistar-best');
  const newButton = document.getElementById('sinistar-new');
  const fireButton = document.getElementById('sinistar-fire');
  const moveButtons = Array.from(document.querySelectorAll('[data-sinistar-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-sinistar-best';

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

  const starfield = Array.from({ length: 80 }, (_, index) => ({
    x: (index * 149.7 + 13) % W,
    y: HEADER_H + (index * 89.1) % (H - HEADER_H),
    alpha: 0.06 + (index % 5) * 0.04,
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
      if (typeof value === 'string' && value.startsWith('sinistar.')) {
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
    sky.addColorStop(0, '#0a0714');
    sky.addColorStop(0.55, '#140b1e');
    sky.addColorStop(1, '#06050c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const nebula = ctx.createRadialGradient(360, 330, 30, 360, 330, 360);
    nebula.addColorStop(0, 'rgba(255, 84, 112, 0.1)');
    nebula.addColorStop(0.5, 'rgba(139, 92, 246, 0.08)');
    nebula.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    starfield.forEach((star) => {
      ctx.fillStyle = `rgba(230, 220, 255, ${star.alpha})`;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    });
  }

  function drawArenaFrame() {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 84, 112, 0.16)';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 9]);
    roundRect(Core.MIN_X, Core.MIN_Y, Core.MAX_X - Core.MIN_X, Core.MAX_Y - Core.MIN_Y, 18);
    ctx.stroke();
    ctx.restore();
  }

  function drawCrystals() {
    const game = state.game;
    game.crystals.forEach((crystal, index) => {
      const pulse = 0.85 + Math.sin(game.time * 4 + index) * 0.15;
      ctx.save();
      ctx.translate(crystal.x, crystal.y);
      ctx.rotate(game.time * 0.8 + index);
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#e9d5ff';
      ctx.beginPath();
      ctx.moveTo(0, -13 * pulse);
      ctx.lineTo(9 * pulse, 0);
      ctx.lineTo(0, 13 * pulse);
      ctx.lineTo(-9 * pulse, 0);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#7c3aed';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-4, 0);
      ctx.closePath();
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
    ctx.translate(game.player.x, game.player.y);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(140, 246, 255, 0.9)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#bdfaff';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-8, 11);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, -11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#13364a';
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
    ctx.lineTo(-19 - Math.random() * 6, 0);
    ctx.lineTo(-9, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawWarriors() {
    const game = state.game;
    game.warriors.forEach((warrior, index) => {
      const pulse = 0.9 + Math.sin(game.time * 6 + index) * 0.1;
      ctx.save();
      ctx.translate(warrior.x, warrior.y);
      ctx.rotate(warrior.angle);
      ctx.shadowColor = '#ff5470';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ff5470';
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.lineTo(-7, 9 * pulse);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-7, -9 * pulse);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#2a0a12';
      ctx.beginPath();
      ctx.arc(4, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(4, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawBoss() {
    const game = state.game;
    const boss = game.boss;
    if (!boss) {
      if (game.build > 0.08) {
        const alpha = 0.08 + game.build * 0.4;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(360, 320);
        ctx.rotate(game.time * 0.5);
        ctx.strokeStyle = '#ff5470';
        ctx.lineWidth = 2;
        for (let index = 0; index < 6; index += 1) {
          const angle = index * (Math.PI * 2 / 6);
          const radius = 20 + game.build * 26;
          ctx.beginPath();
          ctx.arc(Math.cos(angle) * radius, Math.sin(angle) * radius, 8 + game.build * 5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
      return;
    }
    const pulse = 1 + Math.sin(game.time * 3) * 0.03;
    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.rotate(boss.angle + Math.PI / 2);
    ctx.shadowColor = 'rgba(255, 84, 112, 0.85)';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#4a1020';
    ctx.beginPath();
    ctx.arc(0, 0, 42 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ff5470';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Teeth and eye.
    ctx.fillStyle = '#ff8a9a';
    for (let index = 0; index < 10; index += 1) {
      const angle = -Math.PI / 2 + (index - 4.5) * 0.18;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 30, Math.sin(angle) * 30);
      ctx.lineTo(Math.cos(angle + 0.06) * 38, Math.sin(angle + 0.06) * 38);
      ctx.lineTo(Math.cos(angle + 0.12) * 30, Math.sin(angle + 0.12) * 30);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ffe9ef';
    ctx.beginPath();
    ctx.arc(0, -6, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a0810';
    ctx.beginPath();
    ctx.arc(0, -6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5470';
    ctx.beginPath();
    ctx.arc(0, -6, 3, 0, Math.PI * 2);
    ctx.fill();
    // Hull ring.
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 48, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * boss.hp) / boss.maxHp);
    ctx.stroke();
    ctx.restore();
  }

  function drawShots() {
    state.game.shots.forEach((shot) => {
      const angle = Math.atan2(shot.vy, shot.vx);
      ctx.save();
      ctx.translate(shot.x, shot.y);
      ctx.rotate(angle);
      ctx.shadowColor = '#8cf5ff';
      ctx.shadowBlur = 9;
      ctx.fillStyle = '#d8ffff';
      roundRect(-8, -2, 16, 4, 2);
      ctx.fill();
      ctx.restore();
    });
    state.game.enemyBullets.forEach((bullet) => {
      ctx.save();
      ctx.shadowColor = '#ff5470';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ffb36b';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(bullet.x - 1, bullet.y - 1, 1.6, 0, Math.PI * 2);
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
      ctx.fillStyle = popup.color || '#ffe9ef';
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
    header.addColorStop(0, '#160b1c');
    header.addColorStop(1, '#06050c');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(255, 84, 112, 0.3)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe9ef';
    ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('sinistar.logo'), 26, 26);
    ctx.fillStyle = 'rgba(255, 233, 239, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('sinistar.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffe9ef';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('sinistar.sectorShort'), { wave: game.wave, max: game.maxWave }), W - 26, 21);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(format(t('sinistar.crystalsShort'), { crystals: game.crystals.length }), W - 26, 38);
    ctx.fillStyle = game.boss ? '#ff8a9a' : 'rgba(255, 233, 239, 0.65)';
    ctx.fillText(
      game.boss
        ? format(t('sinistar.hullShort'), { hp: game.boss.hp, max: game.boss.maxHp })
        : format(t('sinistar.buildShort'), { percent: Math.floor(game.build * 100) }),
      W - 26,
      55
    );
    const barX = 26;
    const barY = HEADER_H - 6;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(255, 84, 112, 0.16)';
    roundRect(barX, barY, barW, 3, 1.5);
    ctx.fill();
    const ratio = game.boss ? game.boss.hp / game.boss.maxHp : game.build;
    ctx.fillStyle = game.boss ? '#ff8a9a' : '#c084fc';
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
    const width = 410;
    const height = 88;
    const x = (W - width) / 2;
    const y = 280;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(6, 3, 10, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 84, 112, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffe9ef';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(255, 210, 225, 0.8)';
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
    drawCrystals();
    drawBoss();
    drawShots();
    drawWarriors();
    drawPlayer();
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
    if (game.phase === 'ready') {
      return t('sinistar.readyStatus');
    }
    if (game.phase === 'won') {
      return t('sinistar.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('sinistar.lostStatus');
    }
    if (game.boss) {
      return format(t('sinistar.bossStatus'), { wave: game.wave, hp: game.boss.hp, max: game.boss.maxHp });
    }
    return format(t('sinistar.playingStatus'), { wave: game.wave, percent: Math.floor(game.build * 100) });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    statusDot.className = `sinistar-status-dot ${game.boss ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    sectorEl.textContent = format(t('sinistar.sectorValue'), { wave: game.wave, max: game.maxWave });
    livesEl.textContent = String(game.lives);
    crystalsEl.textContent = String(Core.counts(game).collected);
    bestEl.textContent = state.best === null
      ? t('sinistar.bestNone')
      : format(t('sinistar.bestLine'), { best: state.best });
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
      line.className = 'sinistar-line is-system';
      line.textContent = t('sinistar.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `sinistar-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('sinistar.readyTitle');
      journeyText.textContent = t('sinistar.readyText');
      journeyNext.textContent = t('sinistar.enterSector');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('sinistar.wonTitle');
      journeyText.textContent = format(t('sinistar.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('sinistar.playAgain');
    } else {
      journeyTitle.textContent = t('sinistar.lostTitle');
      journeyText.textContent = format(t('sinistar.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('sinistar.playAgain');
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
      color: color || '#ffe9ef',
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
      if (event.type === 'crystal') {
        spawnBurst(event.x, event.y, '#c084fc', 10, 90);
        spawnPopup(event.x, event.y - 18, `+${event.points}`, '#c084fc');
      } else if (event.type === 'warriorKill') {
        spawnBurst(event.x, event.y, '#ff5470', 14, 130);
        spawnPopup(event.x, event.y - 18, `+${event.points}`, '#ff8a9a');
        state.shakeUntil = now + 100;
      } else if (event.type === 'bossSpawn') {
        spawnBurst(event.x, event.y, '#ff5470', 30, 180);
        spawnRing(event.x, event.y, 'rgba(255, 84, 112, ALPHA)', 0.9);
        state.banner = {
          title: t('sinistar.bossBanner'),
          sub: t('sinistar.bossSub'),
          until: now + 1300
        };
        state.flashUntil = now + 280;
        state.flashColor = 'rgba(255, 84, 112, 0.28)';
        state.shakeUntil = now + 400;
      } else if (event.type === 'bossHit') {
        spawnBurst(event.x, event.y, '#ff8a9a', 10, 110);
        spawnPopup(event.x, event.y - 40, `${event.hp}`, '#ffd166');
      } else if (event.type === 'bossKill') {
        spawnBurst(event.x, event.y, '#ffd166', 36, 190);
        spawnRing(event.x, event.y, 'rgba(255, 209, 102, ALPHA)', 0.9);
        spawnPopup(event.x, event.y - 50, `+${event.points}`, '#ffd166');
        state.flashUntil = now + 320;
        state.flashColor = 'rgba(255, 255, 255, 0.3)';
        state.shakeUntil = now + 420;
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'cancel') {
        spawnBurst(event.x, event.y, '#8cf5ff', 5, 70);
        spawnPopup(event.x, event.y - 12, `+${event.points}`, '#8cf5ff');
      } else if (event.type === 'sectorClear') {
        state.banner = {
          title: format(t('sinistar.sectorClearBanner'), { wave: event.wave }),
          sub: format(t('sinistar.sectorClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
      } else if (event.type === 'sectorStart') {
        state.banner = {
          title: format(t('sinistar.sectorBanner'), { wave: event.wave }),
          sub: t('sinistar.sectorStartSub'),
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
      title: format(t('sinistar.sectorBanner'), { wave: 1 }),
      sub: t('sinistar.sectorStartSub'),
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
    const [dx, dy] = button.dataset.sinistarMove.split(',').map(Number);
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

  window.SinistarGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
