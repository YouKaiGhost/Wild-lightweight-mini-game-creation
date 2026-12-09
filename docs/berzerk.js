(function () {
  const Core = window.BerzerkCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('berzerk-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('berzerk-journey');
  const journeyTitle = document.getElementById('berzerk-journey-title');
  const journeyText = document.getElementById('berzerk-journey-text');
  const journeyNext = document.getElementById('berzerk-journey-next');
  const logEl = document.getElementById('berzerk-log');
  const statusDot = document.getElementById('berzerk-status-dot');
  const statusText = document.getElementById('berzerk-status-text');
  const scoreEl = document.getElementById('berzerk-score');
  const roomEl = document.getElementById('berzerk-room');
  const livesEl = document.getElementById('berzerk-lives');
  const robotsEl = document.getElementById('berzerk-robots');
  const bestEl = document.getElementById('berzerk-best');
  const newButton = document.getElementById('berzerk-new');
  const fireButton = document.getElementById('berzerk-fire');
  const moveButtons = Array.from(document.querySelectorAll('[data-berzerk-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 80;
  const CELL = 44;
  const BOARD_X = 30;
  const BOARD_Y = 90;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-berzerk-best';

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
    popups: [],
    rings: [],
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
      if (typeof value === 'string' && value.startsWith('berzerk.')) {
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

  function cellX(col) {
    return BOARD_X + col * CELL;
  }

  function cellY(row) {
    return BOARD_Y + row * CELL;
  }

  function cellCenter(col, row) {
    return {
      x: cellX(col) + CELL / 2,
      y: cellY(row) + CELL / 2
    };
  }

  function wallSet() {
    return new Set(state.game.walls);
  }

  function drawBackground() {
    const space = ctx.createLinearGradient(0, 0, 0, H);
    space.addColorStop(0, '#06101e');
    space.addColorStop(0.5, '#0b1a2c');
    space.addColorStop(1, '#050a13');
    ctx.fillStyle = space;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(360, 320, 40, 360, 320, 400);
    glow.addColorStop(0, 'rgba(65, 226, 255, 0.1)');
    glow.addColorStop(1, 'rgba(65, 226, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    for (let index = 0; index < 60; index += 1) {
      const x = (index * 137.7 + 23) % W;
      const y = 90 + (index * 91.3) % 500;
      ctx.fillStyle = `rgba(190, 240, 255, ${0.04 + (index % 4) * 0.02})`;
      ctx.fillRect(x, y, index % 9 === 0 ? 2 : 1, index % 9 === 0 ? 2 : 1);
    }
  }

  function drawFloor(walls) {
    const floor = ctx.createLinearGradient(0, BOARD_Y, 0, BOARD_Y + Core.ROWS * CELL);
    floor.addColorStop(0, '#0d2033');
    floor.addColorStop(1, '#071421');
    ctx.fillStyle = floor;
    ctx.fillRect(BOARD_X, BOARD_Y, Core.COLS * CELL, Core.ROWS * CELL);
    ctx.strokeStyle = 'rgba(106, 225, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let col = 1; col < Core.COLS; col += 1) {
      ctx.beginPath();
      ctx.moveTo(cellX(col), BOARD_Y);
      ctx.lineTo(cellX(col), BOARD_Y + Core.ROWS * CELL);
      ctx.stroke();
    }
    for (let row = 1; row < Core.ROWS; row += 1) {
      ctx.beginPath();
      ctx.moveTo(BOARD_X, cellY(row));
      ctx.lineTo(BOARD_X + Core.COLS * CELL, cellY(row));
      ctx.stroke();
    }
  }

  function drawWalls(walls) {
    walls.forEach((key) => {
      const [col, row] = key.split(',').map(Number);
      const x = cellX(col);
      const y = cellY(row);
      const wall = ctx.createLinearGradient(x, y, x, y + CELL);
      wall.addColorStop(0, '#2b6f91');
      wall.addColorStop(0.45, '#15445f');
      wall.addColorStop(1, '#0a2539');
      ctx.fillStyle = wall;
      ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
      ctx.fillStyle = 'rgba(126, 238, 255, 0.42)';
      ctx.fillRect(x + 4, y + 4, CELL - 8, 2);
      ctx.fillRect(x + 4, y + 4, 2, CELL - 8);
      ctx.strokeStyle = 'rgba(106, 225, 255, 0.18)';
      ctx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3);
    });
  }

  function drawExit() {
    const x = cellX(Core.EXIT.col);
    const y = cellY(Core.EXIT.row);
    const open = state.game.robots.length === 0;
    ctx.save();
    ctx.shadowColor = open ? 'rgba(139, 255, 154, 0.8)' : 'rgba(255, 118, 102, 0.55)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = open ? 'rgba(70, 190, 120, 0.22)' : 'rgba(165, 55, 60, 0.22)';
    roundRect(x + 5, y + 3, CELL - 10, CELL - 6, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = open ? '#8bff9a' : '#ff7666';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = open ? '#8bff9a' : '#ff7666';
    ctx.font = '900 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t(open ? 'berzerk.exitOpen' : 'berzerk.exitLocked'), x + CELL / 2, y + CELL / 2);
    ctx.restore();
  }

  function drawPlayer() {
    const player = state.game.player;
    const point = cellCenter(player.col, player.row);
    const blink = player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.4 : 1;
    ctx.translate(point.x, point.y);
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 15, 14, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = '#eafcff';
    roundRect(-10, -8, 20, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#2c7fa4';
    ctx.fillRect(-7, 3, 14, 5);
    // Helmet.
    ctx.fillStyle = '#d8fbff';
    ctx.beginPath();
    ctx.arc(0, -17, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#17314a';
    ctx.beginPath();
    ctx.arc(2, -17, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(160, 238, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(0, -17, 7, Math.PI, Math.PI * 2);
    ctx.fill();
    // Gun in facing direction.
    const dx = player.dirX;
    const dy = player.dirY;
    ctx.save();
    ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = '#8cf5ff';
    ctx.fillRect(6, -3, 16, 6);
    ctx.fillStyle = '#eafcff';
    ctx.fillRect(20, -2, 5, 4);
    ctx.restore();
    ctx.restore();
  }

  function drawRobot(robot, index) {
    const sameCell = state.game.robots
      .slice(0, index)
      .filter((other) => other.col === robot.col && other.row === robot.row).length;
    const point = cellCenter(robot.col, robot.row);
    const x = point.x + sameCell * 6;
    const y = point.y + sameCell * 3;
    const colors = ['#ff7666', '#d573ff', '#ffcf4d', '#6ee7d5', '#8bff9a'];
    const color = colors[index % colors.length];
    ctx.save();
    if (robot.aim > 0) {
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(Math.atan2(robot.aimDir.dy, robot.aimDir.dx));
      ctx.strokeStyle = `rgba(255, 118, 102, ${0.35 + Math.sin(performance.now() / 80) * 0.2})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(CELL * 3.2, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    ctx.translate(x, y);
    const wobble = Math.sin(state.game.time * 6 + index) * 1.2;
    ctx.fillStyle = color;
    roundRect(-12, -12 + wobble, 24, 22, 5);
    ctx.fill();
    ctx.fillStyle = '#0b1722';
    ctx.fillRect(-8, -6 + wobble, 16, 6);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-4, -3 + wobble, 1.7, 0, Math.PI * 2);
    ctx.arc(4, -3 + wobble, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b1722';
    ctx.fillRect(-6, 7 + wobble, 12, 3);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -13 + wobble);
    ctx.lineTo(0, -21 + wobble);
    ctx.moveTo(-4, -19 + wobble);
    ctx.lineTo(4, -19 + wobble);
    ctx.stroke();
    ctx.fillStyle = '#ffcf4d';
    ctx.beginPath();
    ctx.arc(0, -22 + wobble, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawOtto() {
    const otto = state.game.otto;
    if (!otto) {
      return;
    }
    const point = cellCenter(otto.col, otto.row);
    const bob = Math.sin(state.game.time * 8) * 2;
    ctx.save();
    ctx.shadowColor = 'rgba(255, 207, 77, 0.85)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffcf4d';
    ctx.beginPath();
    ctx.arc(point.x, point.y + bob, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#2a1720';
    ctx.beginPath();
    ctx.arc(point.x - 6, point.y - 4 + bob, 2.5, 0, Math.PI * 2);
    ctx.arc(point.x + 6, point.y - 4 + bob, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2a1720';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(point.x, point.y + 3 + bob, 9, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.restore();
  }

  function drawBeams() {
    state.beams.forEach((beam) => {
      const alpha = Math.max(0, beam.life / beam.maxLife);
      const from = cellCenter(beam.from.col, beam.from.row);
      const last = beam.path.length ? beam.path[beam.path.length - 1] : beam.from;
      const to = cellCenter(last.col, last.row);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.shadowColor = beam.color;
      ctx.shadowBlur = 10;
      ctx.strokeStyle = beam.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const alpha = Math.max(0, ring.life / ring.maxLife);
      ctx.save();
      ctx.strokeStyle = ring.color.replace('ALPHA', String(alpha * 0.7));
      ctx.lineWidth = 2 + (1 - alpha) * 2;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius * (1.1 - alpha * 0.5), 0, Math.PI * 2);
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
      ctx.font = '900 17px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawHeader() {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#0a1627');
    header.addColorStop(1, '#050c16');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(140, 245, 255, 0.18)';
    ctx.fillRect(0, HEADER_H - 3, W, 3);
    ctx.fillStyle = '#d8fbff';
    ctx.font = '900 25px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(t('berzerk.logo'), 28, 31);
    ctx.fillStyle = 'rgba(216, 251, 255, 0.55)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('berzerk.logoSub'), 29, 52);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#d8fbff';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('berzerk.roomShort'), { room: state.game.room, max: state.game.maxRoom }), W - 28, 25);
    ctx.fillStyle = state.game.otto ? '#ff7666' : 'rgba(216, 251, 255, 0.65)';
    ctx.fillText(
      state.game.otto
        ? t('berzerk.ottoLoose')
        : format(t('berzerk.ottoIn'), { seconds: Math.max(0, Math.ceil(state.game.ottoTimer)) }),
      W - 28,
      46
    );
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
    const width = 370;
    const height = 84;
    const x = (W - width) / 2;
    const y = 286;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(4, 12, 21, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 245, 255, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#d8fbff';
    ctx.font = '900 27px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 31);
    ctx.fillStyle = 'rgba(160, 238, 255, 0.75)';
    ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 60);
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
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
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
    const walls = wallSet();
    drawFloor(walls);
    drawWalls(walls);
    drawExit();
    drawBeams();
    state.game.robots.forEach(drawRobot);
    drawOtto();
    drawPlayer();
    drawEffects();
    ctx.restore();
    drawHeader();
    drawBanner();
    drawFlash();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 230, W / 2, H / 2, 480);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('berzerk.readyStatus');
    }
    if (game.phase === 'won') {
      return t('berzerk.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('berzerk.lostStatus');
    }
    if (game.otto) {
      return format(t('berzerk.playingOtto'), {
        room: game.room,
        robots: game.robots.length
      });
    }
    return format(t('berzerk.playingStatus'), {
      room: game.room,
      robots: game.robots.length,
      seconds: Math.max(0, Math.ceil(game.ottoTimer))
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.otto ? 'danger' : game.phase;
    statusDot.className = `berzerk-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    roomEl.textContent = format(t('berzerk.roomValue'), { room: game.room, max: game.maxRoom });
    livesEl.textContent = String(game.lives);
    robotsEl.textContent = String(game.robots.length);
    bestEl.textContent = state.best === null
      ? t('berzerk.bestNone')
      : format(t('berzerk.bestLine'), { best: state.best });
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
      line.className = 'berzerk-line is-system';
      line.textContent = t('berzerk.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `berzerk-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('berzerk.readyTitle');
      journeyText.textContent = t('berzerk.readyText');
      journeyNext.textContent = t('berzerk.enterRoom');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('berzerk.wonTitle');
      journeyText.textContent = format(t('berzerk.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('berzerk.playAgain');
    } else {
      journeyTitle.textContent = t('berzerk.lostTitle');
      journeyText.textContent = format(t('berzerk.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('berzerk.playAgain');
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
      const velocity = (speed || 60) * (0.35 + Math.random());
      const life = 0.3 + Math.random() * 0.35;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - 15,
        life,
        maxLife: 0.7,
        color,
        size: 1.5 + Math.random() * 3
      });
    }
  }

  function spawnPopup(x, y, text, color) {
    state.popups.push({
      x,
      y,
      text,
      color: color || '#d8fbff',
      life: 0.95,
      maxLife: 0.95
    });
  }

  function spawnRing(x, y, color, maxLife) {
    state.rings.push({
      x,
      y,
      color,
      life: maxLife || 0.4,
      maxLife: maxLife || 0.4,
      radius: 16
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
      particle.vy += 90 * dt;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.popups.forEach((popup) => {
      popup.y -= 22 * dt;
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
    state.rings.forEach((ring) => {
      ring.radius += 80 * dt;
      ring.life -= dt;
    });
    state.rings = state.rings.filter((ring) => ring.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'fire') {
        state.beams.push({
          from: event.from,
          path: event.path,
          color: '#8cf5ff',
          life: 0.14,
          maxLife: 0.14
        });
      } else if (event.type === 'robotFire') {
        state.beams.push({
          from: event.from,
          path: event.path,
          color: '#ff7666',
          life: 0.22,
          maxLife: 0.22
        });
        if (event.hitPlayer) {
          state.shakeUntil = now + 160;
        }
      } else if (event.type === 'kill') {
        const point = cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#ffcf4d', 14, 120);
        spawnRing(point.x, point.y, 'rgba(255, 207, 77, ALPHA)', 0.45);
        spawnPopup(point.x, point.y - 18, `+${event.points}`, '#ffcf4d');
        state.shakeUntil = now + 150;
      } else if (event.type === 'hit') {
        const point = cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#ff7666', 20, 140);
        spawnRing(point.x, point.y, 'rgba(255, 118, 102, ALPHA)', 0.6);
        state.flashUntil = now + 240;
        state.flashColor = 'rgba(255, 118, 102, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'otto') {
        const point = cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#ffcf4d', 18, 110);
        state.banner = {
          title: t('berzerk.ottoBanner'),
          sub: t('berzerk.ottoSub'),
          until: now + 1300
        };
        state.flashUntil = now + 260;
        state.flashColor = 'rgba(255, 207, 77, 0.25)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'exit') {
        if (event.bonus) {
          state.banner = {
            title: format(t('berzerk.roomClearBanner'), { room: event.room }),
            sub: format(t('berzerk.roomClearSub'), { bonus: event.bonus }),
            until: now + 1300
          };
        } else {
          state.banner = {
            title: format(t('berzerk.roomClearBanner'), { room: event.room }),
            sub: '',
            until: now + 1000
          };
        }
        state.shakeUntil = now + 180;
      } else if (event.type === 'roomStart') {
        if (!state.banner || now >= state.banner.until) {
          state.banner = {
            title: format(t('berzerk.roomBanner'), { room: event.room }),
            sub: t('berzerk.roomStartSub'),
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
    state.beams = [];
    state.particles = [];
    state.popups = [];
    state.rings = [];
    state.banner = null;
    state.flashUntil = 0;
    state.shakeUntil = 0;
    state.logLang = null;
    state.logLength = -1;
    state.keys = [];
    state.banner = {
      title: format(t('berzerk.roomBanner'), { room: 1 }),
      sub: t('berzerk.roomStartSub'),
      until: performance.now() + 1200
    };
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
    const [dx, dy] = button.dataset.berzerkMove.split(',').map(Number);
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

  window.BerzerkGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
