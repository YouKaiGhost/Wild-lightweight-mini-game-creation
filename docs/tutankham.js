(function () {
  const Core = window.TutankhamCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('tutankham-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('tutankham-journey');
  const journeyTitle = document.getElementById('tutankham-journey-title');
  const journeyText = document.getElementById('tutankham-journey-text');
  const journeyNext = document.getElementById('tutankham-journey-next');
  const logEl = document.getElementById('tutankham-log');
  const statusDot = document.getElementById('tutankham-status-dot');
  const statusText = document.getElementById('tutankham-status-text');
  const scoreEl = document.getElementById('tutankham-score');
  const chamberEl = document.getElementById('tutankham-chamber');
  const livesEl = document.getElementById('tutankham-lives');
  const lootEl = document.getElementById('tutankham-loot');
  const bestEl = document.getElementById('tutankham-best');
  const newButton = document.getElementById('tutankham-new');
  const fireButton = document.getElementById('tutankham-fire');
  const moveButtons = Array.from(document.querySelectorAll('[data-tutankham-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-tutankham-best';

  const state = {
    game: Core.create(),
    best: loadBest(),
    dpr: 1,
    lastPhase: null,
    lastTime: performance.now(),
    accumulator: 0,
    hudTimer: 0,
    beams: [],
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
      if (typeof value === 'string' && value.startsWith('tutankham.')) {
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

  function cellCenter(col, row) {
    return Core.cellCenter(col, row);
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1a1106');
    sky.addColorStop(0.55, '#241708');
    sky.addColorStop(1, '#0d0903');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 320, 30, 360, 320, 380);
    glow.addColorStop(0, 'rgba(250, 204, 21, 0.1)');
    glow.addColorStop(0.6, 'rgba(217, 119, 6, 0.05)');
    glow.addColorStop(1, 'rgba(217, 119, 6, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawMaze() {
    const game = state.game;
    const counts = Core.counts(game);
    const width = Core.COLS * Core.CELL;
    const height = Core.ROWS * Core.CELL;
    ctx.save();
    ctx.fillStyle = '#120c05';
    ctx.fillRect(Core.BOARD_X, Core.BOARD_Y, width, height);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(250, 204, 21, 0.25)';
    ctx.shadowBlur = 12;
    roundRect(Core.BOARD_X - 6, Core.BOARD_Y - 6, width + 12, height + 12, 12);
    ctx.stroke();
    ctx.restore();
    counts.walls.forEach((cell) => {
      const x = Core.BOARD_X + cell.col * Core.CELL;
      const y = Core.BOARD_Y + cell.row * Core.CELL;
      const stone = ctx.createLinearGradient(x, y, x, y + Core.CELL);
      stone.addColorStop(0, '#7a5a2a');
      stone.addColorStop(0.5, '#4a3418');
      stone.addColorStop(1, '#2a1c0a');
      ctx.fillStyle = stone;
      roundRect(x + 1, y + 1, Core.CELL - 2, Core.CELL - 2, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.12)';
      ctx.stroke();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
      ctx.fillRect(x + 7, y + 6, Core.CELL - 14, 2);
    });
    // Floor hieroglyphs.
    for (let row = 1; row < Core.ROWS - 1; row += 1) {
      for (let col = 1; col < Core.COLS - 1; col += 1) {
        if (counts.walls.some((cell) => cell.col === col && cell.row === row)) {
          continue;
        }
        const x = Core.BOARD_X + col * Core.CELL;
        const y = Core.BOARD_Y + row * Core.CELL;
        ctx.fillStyle = 'rgba(250, 204, 21, 0.06)';
        ctx.fillRect(x + 10, y + 10, 3, 3);
        ctx.fillRect(x + 24, y + 22, 4, 2);
      }
    }
    // Door.
    const door = cellCenter(Core.DOOR.col, Core.DOOR.row);
    ctx.save();
    ctx.translate(door.x, door.y);
    ctx.fillStyle = counts.doorOpen ? 'rgba(74, 222, 128, 0.2)' : 'rgba(250, 204, 21, 0.18)';
    roundRect(-15, -18, 30, 36, 5);
    ctx.fill();
    ctx.strokeStyle = counts.doorOpen ? '#4ade80' : '#facc15';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = counts.doorOpen ? '#4ade80' : '#facc15';
    ctx.font = '900 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t(counts.doorOpen ? 'tutankham.doorOpenShort' : 'tutankham.doorShort'), 0, 0);
    if (!counts.doorOpen) {
      ctx.beginPath();
      ctx.arc(0, -6, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-2, -4, 4, 9);
    }
    ctx.restore();
    // Exit.
    const exit = cellCenter(Core.EXIT.col, Core.EXIT.row);
    ctx.save();
    ctx.translate(exit.x, exit.y);
    ctx.shadowColor = 'rgba(140, 246, 255, 0.9)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#8cf5ff';
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(12, 8);
    ctx.lineTo(-12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawItems() {
    const game = state.game;
    Core.counts(game).keys.forEach((cell) => {
      const point = cellCenter(cell.col, cell.row);
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.shadowColor = 'rgba(250, 204, 21, 0.9)';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -4, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(0, 13);
      ctx.moveTo(0, 8);
      ctx.lineTo(6, 8);
      ctx.stroke();
      ctx.restore();
    });
    Core.counts(game).treasures.forEach((cell) => {
      const point = cellCenter(cell.col, cell.row);
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.shadowColor = 'rgba(140, 246, 255, 0.8)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#67e8f9';
      roundRect(-10, -7, 20, 15, 3);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#0e4b57';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.moveTo(0, -7);
      ctx.lineTo(0, 8);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawEnemies() {
    const game = state.game;
    game.enemies.forEach((enemy, index) => {
      const point = cellCenter(enemy.col, enemy.row);
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.shadowColor = 'rgba(74, 222, 128, 0.7)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = index % 2 === 0 ? '#a3e635' : '#86efac';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1a2e0c';
      ctx.beginPath();
      ctx.arc(-4, -3, 2.2, 0, Math.PI * 2);
      ctx.arc(4, -3, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1a2e0c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-7, 5);
      ctx.lineTo(7, 5);
      ctx.stroke();
      ctx.fillStyle = 'rgba(26, 46, 12, 0.65)';
      ctx.fillRect(-10, -13, 20, 4);
      ctx.restore();
    });
  }

  function drawBeams() {
    state.beams.forEach((beam) => {
      if (!beam.path.length) {
        return;
      }
      const alpha = Math.max(0, beam.life / beam.maxLife);
      const from = cellCenter(beam.from.col, beam.from.row);
      const last = beam.path[beam.path.length - 1];
      const to = cellCenter(last.col, last.row);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#facc15';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawPlayer() {
    const game = state.game;
    const point = cellCenter(game.player.col, game.player.row);
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const angle = Math.atan2(game.player.dirY || -1, game.player.dirX || 0);
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(point.x, point.y);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(253, 224, 71, 0.85)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-7, 9);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-7, -9);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#5b3a12';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8cf5ff';
    ctx.fillRect(-12, -2, 3, 4);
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
      ctx.fillStyle = popup.color || '#fde047';
      ctx.font = '900 15px "Trebuchet MS", "Segoe UI", sans-serif';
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
    header.addColorStop(0, '#2a1b08');
    header.addColorStop(1, '#0d0903');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff7dc';
    ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('tutankham.logo'), 26, 26);
    ctx.fillStyle = 'rgba(255, 247, 220, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('tutankham.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff7dc';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('tutankham.chamberShort'), { stage: game.stage, max: game.maxStage }), W - 26, 21);
    ctx.fillStyle = '#facc15';
    ctx.fillText(format(t('tutankham.keysShort'), { keys: counts.keys.length }), W - 26, 38);
    ctx.fillStyle = '#8cf5ff';
    ctx.fillText(format(t('tutankham.treasuresShort'), { treasures: counts.treasures.length }), W - 26, 55);
    const barX = 26;
    const barY = HEADER_H - 6;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
    roundRect(barX, barY, barW, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = counts.doorOpen ? '#4ade80' : '#facc15';
    roundRect(barX, barY, Math.max(3, barW * (1 - (counts.keys.length + counts.treasures.length) / 6)), 3, 1.5);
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
    const width = 400;
    const height = 88;
    const x = (W - width) / 2;
    const y = 280;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(13, 8, 3, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff7dc';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(255, 230, 180, 0.8)';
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
    drawMaze();
    drawItems();
    drawBeams();
    drawEnemies();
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
    const counts = Core.counts(game);
    if (game.phase === 'ready') {
      return t('tutankham.readyStatus');
    }
    if (game.phase === 'won') {
      return t('tutankham.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('tutankham.lostStatus');
    }
    return format(t('tutankham.playingStatus'), {
      stage: game.stage,
      keys: counts.keys.length,
      treasures: counts.treasures.length,
      door: t(counts.doorOpen ? 'tutankham.doorOpenShort' : 'tutankham.doorShort')
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const danger = game.enemies.some((enemy) => (
      Math.abs(enemy.col - game.player.col) + Math.abs(enemy.row - game.player.row) <= 3
    ));
    statusDot.className = `tutankham-status-dot ${game.phase === 'playing' && danger ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    const counts = Core.counts(game);
    scoreEl.textContent = String(game.score);
    chamberEl.textContent = format(t('tutankham.chamberValue'), { stage: game.stage, max: game.maxStage });
    livesEl.textContent = String(game.lives);
    lootEl.textContent = String(counts.keys.length + counts.treasures.length);
    bestEl.textContent = state.best === null
      ? t('tutankham.bestNone')
      : format(t('tutankham.bestLine'), { best: state.best });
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
      line.className = 'tutankham-line is-system';
      line.textContent = t('tutankham.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `tutankham-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('tutankham.readyTitle');
      journeyText.textContent = t('tutankham.readyText');
      journeyNext.textContent = t('tutankham.enterTomb');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('tutankham.wonTitle');
      journeyText.textContent = format(t('tutankham.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('tutankham.playAgain');
    } else {
      journeyTitle.textContent = t('tutankham.lostTitle');
      journeyText.textContent = format(t('tutankham.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('tutankham.playAgain');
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
      color: color || '#fde047',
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
    state.beams.forEach((beam) => {
      beam.life -= dt;
    });
    state.beams = state.beams.filter((beam) => beam.life > 0);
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
      if (event.type === 'fire') {
        state.beams.push({
          from: event.from,
          path: event.path,
          life: 0.13,
          maxLife: 0.13
        });
      } else if (event.type === 'key') {
        const point = cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#facc15', 8, 80);
        spawnPopup(point.x, point.y - 16, `+${event.points}`, '#facc15');
      } else if (event.type === 'treasure') {
        const point = cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#67e8f9', 12, 100);
        spawnPopup(point.x, point.y - 16, `+${event.points}`, '#67e8f9');
      } else if (event.type === 'enemyKill') {
        const point = cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#a3e635', 14, 120);
        spawnPopup(point.x, point.y - 16, `+${event.points}`, '#a3e635');
        state.shakeUntil = now + 100;
      } else if (event.type === 'doorOpen') {
        const point = cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#4ade80', 18, 130);
        spawnRing(point.x, point.y, 'rgba(74, 222, 128, ALPHA)', 0.7);
        state.banner = {
          title: t('tutankham.doorBanner'),
          sub: t('tutankham.doorSub'),
          until: now + 1200
        };
        state.flashUntil = now + 220;
        state.flashColor = 'rgba(74, 222, 128, 0.22)';
      } else if (event.type === 'hit') {
        const point = cellCenter(event.x, event.y);
        spawnBurst(point.x, point.y, '#ff7b9c', 22, 150);
        spawnRing(point.x, point.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'stageClear') {
        spawnBurst(W / 2, 300, '#facc15', 30, 160);
        state.banner = {
          title: format(t('tutankham.stageClearBanner'), { stage: event.stage }),
          sub: format(t('tutankham.stageClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 255, 255, 0.24)';
        state.shakeUntil = now + 300;
      } else if (event.type === 'stageStart') {
        state.banner = {
          title: format(t('tutankham.chamberBanner'), { stage: event.stage }),
          sub: t('tutankham.chamberStartSub'),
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
    state.beams = [];
    state.particles = [];
    state.rings = [];
    state.popups = [];
    state.banner = {
      title: format(t('tutankham.chamberBanner'), { stage: 1 }),
      sub: t('tutankham.chamberStartSub'),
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
    const [dx, dy] = button.dataset.tutankhamMove.split(',').map(Number);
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

  window.TutankhamGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
