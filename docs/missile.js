(function () {
  const Core = window.MissileCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('missile-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('missile-overlay');
  const overlayTitle = document.getElementById('missile-overlay-title');
  const overlayText = document.getElementById('missile-overlay-text');
  const overlayNext = document.getElementById('missile-overlay-next');
  const statusDot = document.getElementById('missile-status-dot');
  const statusText = document.getElementById('missile-status-text');
  const bestEl = document.getElementById('missile-best');
  const scoreEl = document.getElementById('missile-score');
  const citiesEl = document.getElementById('missile-cities');
  const ammoEl = document.getElementById('missile-ammo');
  const newButton = document.getElementById('missile-new');

  const STORAGE_KEY = 'wlmg-missile-best';
  const W = Core.W;
  const H = Core.H;
  const GROUND = Core.GROUND;
  const STARS = [];
  let starSeed = 9973;
  for (let index = 0; index < 76; index += 1) {
    starSeed = (starSeed * 16807) % 2147483647;
    const x = (starSeed / 2147483647) * W;
    starSeed = (starSeed * 16807) % 2147483647;
    const y = (starSeed / 2147483647) * (GROUND - 20);
    starSeed = (starSeed * 16807) % 2147483647;
    STARS.push({
      x,
      y,
      r: 0.5 + (starSeed / 2147483647) * 1.4,
      phase: (starSeed / 2147483647) * Math.PI * 2
    });
  }

  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    pointer: { x: W / 2, y: 220, active: false },
    notice: null,
    noticeUntil: 0,
    hitUntil: 0,
    lastPhase: '',
    lastHud: 0,
    dpr: 1,
    clock: 0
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
    if (state.core.score > (state.best === null ? 0 : state.best)) {
      state.best = state.core.score;
      saveBest();
    }
  }

  function noticeMessage() {
    return state.notice ? format(t(state.notice.key), state.notice.values || {}) : '';
  }

  function statusMessage() {
    if (state.core.phase === 'won') {
      return t('missile.wonStatus');
    }
    if (state.core.phase === 'over') {
      return t('missile.overStatus');
    }
    if (state.core.phase === 'intermission') {
      return format(t('missile.intermissionStatus'), { wave: state.core.waveIndex + 1 });
    }
    if (state.notice && performance.now() < state.noticeUntil) {
      return noticeMessage();
    }
    const counts = Core.counts(state.core);
    return format(t('missile.runningStatus'), {
      wave: counts.wave,
      total: counts.totalWaves,
      incoming: counts.incoming
    });
  }

  function updateHUD() {
    const counts = Core.counts(state.core);
    scoreEl.textContent = String(state.core.score);
    citiesEl.textContent = String(counts.cities);
    ammoEl.textContent = String(counts.ammo);
    bestEl.textContent = format(t('missile.bestLine'), {
      best: state.best === null ? '—' : state.best
    });
    statusText.textContent = statusMessage();
    statusDot.className = `missile-status-dot ${state.core.phase}`;
    canvas.setAttribute('aria-busy', state.core.phase === 'won' || state.core.phase === 'over' ? 'true' : 'false');
  }

  function renderOverlay() {
    const phase = state.core.phase;
    if (phase !== 'won' && phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    overlayTitle.textContent = phase === 'won' ? t('missile.wonTitle') : t('missile.overTitle');
    overlayText.textContent = format(
      phase === 'won' ? t('missile.wonText') : t('missile.overText'),
      {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      }
    );
    overlayNext.textContent = t('missile.playAgain');
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function setNotice(key, values, duration) {
    state.notice = { key, values: values || {} };
    state.noticeUntil = performance.now() + (duration || 1300);
  }

  function handleEvents(events) {
    events.forEach((event) => {
      if (event.type === 'cityLost') {
        state.hitUntil = performance.now() + 320;
        setNotice('missile.cityLostNotice', {}, 1400);
      } else if (event.type === 'batteryLost') {
        state.hitUntil = performance.now() + 260;
        setNotice('missile.batteryLostNotice', {}, 1400);
      } else if (event.type === 'win' || event.type === 'gameOver') {
        syncBest();
      }
    });
    if (events.length > 0) {
      syncBest();
      updateHUD();
      renderOverlay();
    }
  }

  function newGame() {
    state.core = Core.create();
    state.overlayShown = false;
    state.notice = null;
    state.noticeUntil = 0;
    state.hitUntil = 0;
    state.lastPhase = '';
    state.lastHud = 0;
    updateHUD();
    renderOverlay();
    draw();
  }

  function fireAt(x, y) {
    if (state.core.phase !== 'playing') {
      return;
    }
    const result = Core.fireAt(state.core, x, y);
    if (!result.ok) {
      if (result.error === 'noAmmo') {
        setNotice('missile.noAmmoNotice', {}, 1000);
      }
      updateHUD();
      return;
    }
    syncBest();
    updateHUD();
    draw();
  }

  function explosionRadius(explosion) {
    return Core.explosionRadius(explosion);
  }

  function enemyPosition(enemy) {
    const progress = Math.max(0, Math.min(1, enemy.t));
    return {
      x: enemy.x0 + (enemy.x1 - enemy.x0) * progress,
      y: enemy.y0 + (enemy.y1 - enemy.y0) * progress
    };
  }

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#04120f');
    bg.addColorStop(0.6, '#020b09');
    bg.addColorStop(1, '#010503');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    STARS.forEach((star) => {
      const alpha = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(state.clock * 1.1 + star.phase));
      ctx.fillStyle = `rgba(196, 239, 222, ${alpha})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.strokeStyle = 'rgba(101, 229, 239, 0.07)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, GROUND);
      ctx.stroke();
    }
    for (let y = 0; y <= GROUND; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(101, 229, 239, 0.1)';
    for (let ring = 1; ring <= 4; ring += 1) {
      ctx.beginPath();
      ctx.arc(W / 2, GROUND, ring * 105, Math.PI, 0);
      ctx.stroke();
    }

    const ground = ctx.createLinearGradient(0, GROUND, 0, H);
    ground.addColorStop(0, '#0c241a');
    ground.addColorStop(0.4, '#07130e');
    ground.addColorStop(1, '#030906');
    ctx.fillStyle = ground;
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.strokeStyle = 'rgba(199, 243, 107, 0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND);
    ctx.lineTo(W, GROUND);
    ctx.stroke();
  }

  function drawCity(city) {
    const x = city.x;
    const base = GROUND + 2;
    if (!city.alive) {
      ctx.fillStyle = 'rgba(91, 115, 108, 0.28)';
      ctx.beginPath();
      ctx.moveTo(x - 24, base);
      ctx.lineTo(x - 14, base - 8);
      ctx.lineTo(x - 6, base - 3);
      ctx.lineTo(x + 4, base - 10);
      ctx.lineTo(x + 18, base - 2);
      ctx.lineTo(x + 26, base);
      ctx.closePath();
      ctx.fill();
      return;
    }
    ctx.save();
    ctx.fillStyle = '#173a2d';
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.5)';
    ctx.lineWidth = 1;
    [[-24, 18, 26], [-7, 14, 38], [10, 16, 31]].forEach(([offset, width, height]) => {
      ctx.fillRect(x + offset, base - height, width, height);
      ctx.strokeRect(x + offset, base - height, width, height);
      ctx.fillStyle = 'rgba(246, 211, 101, 0.55)';
      for (let row = 0; row < Math.floor(height / 9); row += 1) {
        for (let col = 0; col < 2; col += 1) {
          ctx.fillRect(x + offset + 4 + col * 7, base - height + 6 + row * 8, 3, 3);
        }
      }
      ctx.fillStyle = '#173a2d';
    });
    ctx.restore();
  }

  function drawBattery(battery) {
    const x = battery.x;
    const y = GROUND - 2;
    ctx.save();
    if (!battery.alive) {
      ctx.fillStyle = 'rgba(91, 115, 108, 0.24)';
      ctx.beginPath();
      ctx.moveTo(x - 17, y);
      ctx.lineTo(x, y - 14);
      ctx.lineTo(x + 17, y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }
    ctx.fillStyle = 'rgba(101, 229, 239, 0.16)';
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y - 20);
    ctx.lineTo(x + 18, y);
    ctx.lineTo(x - 18, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#65e5ef';
    ctx.beginPath();
    ctx.arc(x, y - 14, 3.5, 0, Math.PI * 2);
    ctx.fill();
    for (let index = 0; index < 10; index += 1) {
      const col = index % 5;
      const row = Math.floor(index / 5);
      ctx.fillStyle = index < battery.ammo
        ? 'rgba(199, 243, 107, 0.85)'
        : 'rgba(91, 115, 108, 0.22)';
      ctx.fillRect(x - 13 + col * 6, y - 35 - row * 6, 3, 3);
    }
    ctx.restore();
  }

  function drawEnemies() {
    state.core.enemies.forEach((enemy) => {
      const point = enemyPosition(enemy);
      const trail = ctx.createLinearGradient(enemy.x0, enemy.y0, point.x, point.y);
      trail.addColorStop(0, 'rgba(255, 104, 86, 0.08)');
      trail.addColorStop(1, 'rgba(255, 104, 86, 0.72)');
      ctx.strokeStyle = trail;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(enemy.x0, enemy.y0);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
      ctx.fillStyle = '#ff8a6e';
      ctx.shadowColor = 'rgba(255, 104, 86, 0.8)';
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 138, 110, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(enemy.x1, GROUND, 8, Math.PI, 0);
      ctx.stroke();
    });
  }

  function drawInterceptors() {
    state.core.interceptors.forEach((shot) => {
      const progress = Math.max(0, Math.min(1, shot.t));
      const x = shot.x0 + (shot.x1 - shot.x0) * progress;
      const y = shot.y0 + (shot.y1 - shot.y0) * progress;
      ctx.strokeStyle = 'rgba(101, 229, 239, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(shot.x0, shot.y0);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = '#b9f4ff';
      ctx.shadowColor = 'rgba(101, 229, 239, 0.9)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    });
  }

  function drawExplosions() {
    state.core.explosions.forEach((explosion) => {
      const radius = explosionRadius(explosion);
      if (radius <= 0) {
        return;
      }
      const progress = Math.min(1, explosion.time / explosion.duration);
      const alpha = 1 - progress;
      const gradient = ctx.createRadialGradient(
        explosion.x,
        explosion.y,
        0,
        explosion.x,
        explosion.y,
        radius
      );
      gradient.addColorStop(0, `rgba(255, 240, 180, ${0.22 * alpha})`);
      gradient.addColorStop(0.6, `rgba(255, 174, 78, ${0.14 * alpha})`);
      gradient.addColorStop(1, `rgba(255, 104, 86, 0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(explosion.x, explosion.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 208, 116, ${0.8 * alpha})`;
      ctx.lineWidth = explosion.kind === 'intercept' ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.arc(explosion.x, explosion.y, radius, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  function drawCrosshair() {
    if (!state.pointer.active) {
      return;
    }
    const { x, y } = state.pointer;
    const pulse = 1 + Math.sin(state.clock * 6) * 0.08;
    ctx.strokeStyle = 'rgba(199, 243, 107, 0.9)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, 15 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 22, y);
    ctx.lineTo(x - 9, y);
    ctx.moveTo(x + 9, y);
    ctx.lineTo(x + 22, y);
    ctx.moveTo(x, y - 22);
    ctx.lineTo(x, y - 9);
    ctx.moveTo(x, y + 9);
    ctx.lineTo(x, y + 22);
    ctx.stroke();
    ctx.fillStyle = 'rgba(199, 243, 107, 0.8)';
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHitFlash() {
    if (performance.now() >= state.hitUntil) {
      return;
    }
    const alpha = Math.max(0, (state.hitUntil - performance.now()) / 320);
    const flash = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 480);
    flash.addColorStop(0, 'rgba(255, 90, 70, 0)');
    flash.addColorStop(1, `rgba(255, 90, 70, ${alpha * 0.36})`);
    ctx.fillStyle = flash;
    ctx.fillRect(0, 0, W, H);
  }

  function drawVignette() {
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 220, W / 2, H / 2, 520);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    state.core.cities.forEach(drawCity);
    state.core.batteries.forEach(drawBattery);
    drawEnemies();
    drawInterceptors();
    drawExplosions();
    drawCrosshair();
    drawHitFlash();
    drawVignette();
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const pixelsW = Math.round(W * dpr);
    const pixelsH = Math.round(H * dpr);
    if (canvas.width !== pixelsW || canvas.height !== pixelsH) {
      canvas.width = pixelsW;
      canvas.height = pixelsH;
    }
    draw();
  }

  function pointerPoint(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return { x: -1, y: -1 };
    }
    return {
      x: (event.clientX - rect.left) * (W / rect.width),
      y: (event.clientY - rect.top) * (H / rect.height)
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const point = pointerPoint(event);
    state.pointer = { x: point.x, y: point.y, active: true };
  });

  canvas.addEventListener('pointerleave', () => {
    state.pointer.active = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const point = pointerPoint(event);
    state.pointer = { x: point.x, y: point.y, active: true };
    fireAt(point.x, point.y);
  });

  newButton.addEventListener('click', newGame);
  overlayNext.addEventListener('click', newGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    if (event.key.toLowerCase() === 'r' && !event.repeat) {
      event.preventDefault();
      newGame();
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderOverlay();
    draw();
  });

  window.addEventListener('resize', setupCanvas);

  let lastTime = performance.now();
  let accumulator = 0;
  const FIXED_STEP = 1 / 120;

  function frame(now) {
    const delta = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    state.clock = now / 1000;
    accumulator = Math.min(accumulator + delta, 0.2);
    let steps = 0;
    while (accumulator >= FIXED_STEP && steps < 20) {
      const result = Core.update(state.core, FIXED_STEP);
      if (result.events.length > 0) {
        handleEvents(result.events);
      }
      accumulator -= FIXED_STEP;
      steps += 1;
    }

    if (state.notice && performance.now() >= state.noticeUntil) {
      state.notice = null;
      updateHUD();
    }

    if (state.core.phase !== state.lastPhase || now - state.lastHud > 250) {
      state.lastPhase = state.core.phase;
      state.lastHud = now;
      updateHUD();
      renderOverlay();
    }

    draw();
    window.requestAnimationFrame(frame);
  }

  setupCanvas();
  updateHUD();
  renderOverlay();
  window.requestAnimationFrame(frame);
})();
