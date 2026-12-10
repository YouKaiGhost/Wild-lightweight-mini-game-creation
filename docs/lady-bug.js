(function () {
  const Core = window.LadyBugCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('lady-bug-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('lady-bug-journey');
  const journeyTitle = document.getElementById('lady-bug-journey-title');
  const journeyText = document.getElementById('lady-bug-journey-text');
  const journeyNext = document.getElementById('lady-bug-journey-next');
  const logEl = document.getElementById('lady-bug-log');
  const statusDot = document.getElementById('lady-bug-status-dot');
  const statusText = document.getElementById('lady-bug-status-text');
  const scoreEl = document.getElementById('lady-bug-score');
  const roundEl = document.getElementById('lady-bug-round');
  const livesEl = document.getElementById('lady-bug-lives');
  const flowersEl = document.getElementById('lady-bug-flowers');
  const bestEl = document.getElementById('lady-bug-best');
  const newButton = document.getElementById('lady-bug-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-lady-bug-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-lady-bug-best';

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

  const specks = Array.from({ length: 50 }, (_, index) => ({
    x: (index * 157.1 + 13) % W,
    y: HEADER_H + (index * 89.7) % (H - HEADER_H),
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
      if (typeof value === 'string' && value.startsWith('ladybug.')) {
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

  function gateOpen(gate) {
    const turn = ((state.game.time + gate.phase) % Core.GATE_PERIOD + Core.GATE_PERIOD) % Core.GATE_PERIOD;
    return turn < Core.GATE_OPEN;
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#160a16');
    sky.addColorStop(0.5, '#0d111c');
    sky.addColorStop(1, '#070b10');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 340, 30, 360, 340, 380);
    glow.addColorStop(0, 'rgba(244, 114, 182, 0.12)');
    glow.addColorStop(0.6, 'rgba(52, 211, 153, 0.05)');
    glow.addColorStop(1, 'rgba(52, 211, 153, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    specks.forEach((speck) => {
      ctx.fillStyle = `rgba(255, 220, 240, ${speck.alpha})`;
      ctx.fillRect(speck.x, speck.y, 1, 1);
    });
  }

  function drawBoard() {
    const game = state.game;
    const width = Core.COLS * Core.CELL;
    const height = Core.ROWS * Core.CELL;
    ctx.save();
    ctx.fillStyle = '#0c1512';
    ctx.fillRect(Core.BOARD_X, Core.BOARD_Y, width, height);
    ctx.strokeStyle = 'rgba(244, 114, 182, 0.55)';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(244, 114, 182, 0.35)';
    ctx.shadowBlur = 15;
    roundRect(Core.BOARD_X - 6, Core.BOARD_Y - 6, width + 12, height + 12, 16);
    ctx.stroke();
    ctx.restore();
    const walls = Core.counts(game).walls;
    walls.forEach((cell) => {
      const x = Core.BOARD_X + cell.col * Core.CELL;
      const y = Core.BOARD_Y + cell.row * Core.CELL;
      const hedge = ctx.createLinearGradient(x, y, x, y + Core.CELL);
      hedge.addColorStop(0, '#3a2048');
      hedge.addColorStop(0.5, '#261532');
      hedge.addColorStop(1, '#170d20');
      ctx.fillStyle = hedge;
      roundRect(x + 2, y + 2, Core.CELL - 4, Core.CELL - 4, 9);
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(244, 114, 182, 0.28)';
      ctx.fillRect(x + 8, y + 7, Core.CELL - 16, 2);
    });
    // Subtle floor dots for the open lanes.
    for (let row = 1; row < Core.ROWS - 1; row += 1) {
      for (let col = 1; col < Core.COLS - 1; col += 1) {
        if (walls.some((cell) => cell.col === col && cell.row === row)) {
          continue;
        }
        const x = Core.BOARD_X + col * Core.CELL + Core.CELL / 2;
        const y = Core.BOARD_Y + row * Core.CELL + Core.CELL / 2;
        ctx.fillStyle = 'rgba(255, 224, 180, 0.08)';
        ctx.beginPath();
        ctx.arc(x, y, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawFlowers() {
    const game = state.game;
    const flowers = Core.counts(game).flowers;
    flowers.forEach((cell, index) => {
      const point = Core.cellCenter(cell.col, cell.row);
      const pulse = 0.85 + Math.sin(game.time * 3 + index * 0.6) * 0.15;
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.shadowColor = 'rgba(255, 224, 130, 0.8)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = index % 3 === 0 ? '#ffd166' : '#ffe9a8';
      for (let petal = 0; petal < 5; petal += 1) {
        const angle = petal * (Math.PI * 2 / 5) + game.time * 0.1;
        ctx.beginPath();
        ctx.ellipse(Math.cos(angle) * 5.5, Math.sin(angle) * 5.5, 3.4 * pulse, 2.2 * pulse, angle, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawGates() {
    const game = state.game;
    const gates = Core.counts(game).gates;
    gates.forEach((gate) => {
      const point = Core.cellCenter(gate.col, gate.row);
      const open = gate.open;
      const angle = game.time * 2.4 + gate.phase;
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.strokeStyle = open ? 'rgba(167, 243, 208, 0.4)' : 'rgba(255, 123, 156, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(angle);
      ctx.shadowColor = open ? 'rgba(52, 211, 153, 0.9)' : 'rgba(255, 123, 156, 0.9)';
      ctx.shadowBlur = 9;
      ctx.strokeStyle = open ? '#a7f3d0' : '#ff7b9c';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(13, 0);
      ctx.moveTo(0, -13);
      ctx.lineTo(0, 13);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = open ? '#a7f3d0' : '#ff7b9c';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawLadyBug() {
    const game = state.game;
    const point = Core.cellCenter(game.player.col, game.player.row);
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const angle = Math.atan2(game.player.dirY || 0, game.player.dirX || 1);
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(point.x, point.y);
    ctx.rotate(angle + Math.PI / 2);
    ctx.shadowColor = 'rgba(255, 99, 132, 0.85)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ff5c7a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#24101a';
    ctx.beginPath();
    ctx.arc(0, -13, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(-4, -15, 1.6, 0, Math.PI * 2);
    ctx.arc(4, -15, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#24101a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(0, 10);
    ctx.stroke();
    ctx.fillStyle = '#24101a';
    [[-5, -4], [5, -4], [-5, 4], [5, 4], [0, 8]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 2.1, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.strokeStyle = '#ff5c7a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-3, -18);
    ctx.lineTo(-8, -23);
    ctx.moveTo(3, -18);
    ctx.lineTo(8, -23);
    ctx.stroke();
    ctx.restore();
  }

  function drawBugs() {
    const game = state.game;
    game.bugs.forEach((bug, index) => {
      const point = Core.cellCenter(bug.col, bug.row);
      const bob = Math.sin(game.time * 6 + index) * 1.4;
      const color = index % 2 === 0 ? '#8b5cf6' : '#2dd4bf';
      ctx.save();
      ctx.translate(point.x, point.y + bob);
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#10121e';
      ctx.beginPath();
      ctx.arc(0, -9, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fffa';
      ctx.beginPath();
      ctx.arc(-2, -10, 1.4, 0, Math.PI * 2);
      ctx.arc(2, -10, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      for (let leg = -1; leg <= 1; leg += 1) {
        ctx.beginPath();
        ctx.moveTo(-8, leg * 5);
        ctx.lineTo(-14, leg * 5 - 3);
        ctx.moveTo(8, leg * 5);
        ctx.lineTo(14, leg * 5 - 3);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-3, -13);
      ctx.lineTo(-7, -18);
      ctx.moveTo(3, -13);
      ctx.lineTo(7, -18);
      ctx.stroke();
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
      ctx.fillStyle = popup.color || '#ffe9a8';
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
    header.addColorStop(0, '#1c0c1e');
    header.addColorStop(1, '#080a12');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(244, 114, 182, 0.3)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe9f4';
    ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('ladybug.logo'), 26, 27);
    ctx.fillStyle = 'rgba(255, 233, 244, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('ladybug.logoSub'), 27, 46);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffe9f4';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('ladybug.roundShort'), { round: game.round, max: game.maxRound }), W - 26, 22);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(format(t('ladybug.flowersShort'), { flowers: counts.flowersLeft }), W - 26, 39);
    const open = counts.gates.filter((gate) => gate.open).length;
    ctx.fillStyle = open > 1 ? '#a7f3d0' : '#ff9db6';
    ctx.fillText(format(t('ladybug.gatesShort'), { open, total: counts.gates.length }), W - 26, 56);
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
    ctx.fillStyle = 'rgba(12, 5, 12, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 114, 182, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffe9f4';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(255, 215, 235, 0.8)';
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
    drawBoard();
    drawFlowers();
    drawGates();
    drawBugs();
    drawLadyBug();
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
      return t('ladybug.readyStatus');
    }
    if (game.phase === 'won') {
      return t('ladybug.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('ladybug.lostStatus');
    }
    const open = counts.gates.filter((gate) => gate.open).length;
    return format(t('ladybug.playingStatus'), {
      round: game.round,
      flowers: counts.flowersLeft,
      open,
      total: counts.gates.length
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const counts = Core.counts(game);
    const close = game.bugs.some((bug) => (
      Math.abs(bug.col - game.player.col) + Math.abs(bug.row - game.player.row) <= 3
    ));
    const dotPhase = game.phase === 'playing' && close ? 'danger' : game.phase;
    statusDot.className = `lady-bug-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    const counts = Core.counts(game);
    scoreEl.textContent = String(game.score);
    roundEl.textContent = format(t('ladybug.roundValue'), { round: game.round, max: game.maxRound });
    livesEl.textContent = String(game.lives);
    flowersEl.textContent = String(counts.flowersLeft);
    bestEl.textContent = state.best === null
      ? t('ladybug.bestNone')
      : format(t('ladybug.bestLine'), { best: state.best });
  }

  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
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
      line.className = 'lady-bug-line is-system';
      line.textContent = t('ladybug.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `lady-bug-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('ladybug.readyTitle');
      journeyText.textContent = t('ladybug.readyText');
      journeyNext.textContent = t('ladybug.enterGarden');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('ladybug.wonTitle');
      journeyText.textContent = format(t('ladybug.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('ladybug.playAgain');
    } else {
      journeyTitle.textContent = t('ladybug.lostTitle');
      journeyText.textContent = format(t('ladybug.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('ladybug.playAgain');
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
      color: color || '#ffe9a8',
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
      if (event.type === 'flower') {
        const point = Core.cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#ffe9a8', 8, 80);
        spawnPopup(point.x, point.y - 14, `+${event.points}`, '#ffe9a8');
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'roundClear') {
        spawnBurst(W / 2, 300, '#ffd166', 30, 160);
        state.banner = {
          title: format(t('ladybug.roundClearBanner'), { round: event.round }),
          sub: format(t('ladybug.roundClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 255, 255, 0.24)';
        state.shakeUntil = now + 300;
      } else if (event.type === 'roundStart') {
        state.banner = {
          title: format(t('ladybug.roundBanner'), { round: event.round }),
          sub: t('ladybug.roundStartSub'),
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
      title: format(t('ladybug.roundBanner'), { round: 1 }),
      sub: t('ladybug.roundStartSub'),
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
    const [dx, dy] = button.dataset.ladyBugMove.split(',').map(Number);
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

  window.LadyBugGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
