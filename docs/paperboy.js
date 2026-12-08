(function () {
  const Core = window.PaperboyCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('paperboy-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('paperboy-journey');
  const journeyTitle = document.getElementById('paperboy-journey-title');
  const journeyText = document.getElementById('paperboy-journey-text');
  const journeyNext = document.getElementById('paperboy-journey-next');
  const logEl = document.getElementById('paperboy-log');
  const statusDot = document.getElementById('paperboy-status-dot');
  const statusText = document.getElementById('paperboy-status-text');
  const scoreEl = document.getElementById('paperboy-score');
  const dayEl = document.getElementById('paperboy-day');
  const livesEl = document.getElementById('paperboy-lives');
  const deliveriesEl = document.getElementById('paperboy-deliveries');
  const bestEl = document.getElementById('paperboy-best');
  const newButton = document.getElementById('paperboy-new');
  const leftButton = document.getElementById('paperboy-left');
  const rightButton = document.getElementById('paperboy-right');
  const throwLeftButton = document.getElementById('paperboy-throw-left');
  const throwRightButton = document.getElementById('paperboy-throw-right');

  const W = 720;
  const H = 640;
  const PLAYER_Y = Core.PLAYER_Y;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-paperboy-best';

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
    papers: [],
    banner: null,
    shakeUntil: 0,
    logLang: null,
    logLength: -1,
    keyStack: []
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
      if (typeof value === 'string' && value.startsWith('paper.')) {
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

  function hash(x, y) {
    let value = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
    value = Math.imul(value ^ (value >>> 13), 1274126177);
    return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
  }

  function drawGround() {
    const grass = ctx.createLinearGradient(0, 0, 0, H);
    grass.addColorStop(0, '#48663f');
    grass.addColorStop(1, '#344d32');
    ctx.fillStyle = grass;
    ctx.fillRect(0, 0, 120, H);
    ctx.fillRect(600, 0, 120, H);

    for (let side = 0; side < 2; side += 1) {
      const baseX = side === 0 ? 0 : 600;
      for (let index = 0; index < 30; index += 1) {
        const x = baseX + 8 + hash(index, side) * 104;
        const y = (index * 41 + state.game.dayDistance * 0.5) % H;
        ctx.strokeStyle = index % 3 === 0 ? 'rgba(168, 196, 116, 0.25)' : 'rgba(94, 132, 72, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3, y - 6);
        ctx.moveTo(x, y);
        ctx.lineTo(x + 2, y - 7);
        ctx.stroke();
      }
    }

    ctx.fillStyle = '#b7ad97';
    ctx.fillRect(120, 0, 100, H);
    ctx.fillRect(500, 0, 100, H);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(120, 0, 4, H);
    ctx.fillRect(596, 0, 4, H);
    ctx.fillRect(216, 0, 4, H);
    ctx.fillRect(500, 0, 4, H);
    ctx.strokeStyle = 'rgba(64, 58, 48, 0.18)';
    ctx.lineWidth = 1;
    const sidewalkOffset = state.game.dayDistance % 74;
    for (let y = -74 + sidewalkOffset; y < H; y += 74) {
      ctx.beginPath();
      ctx.moveTo(124, y);
      ctx.lineTo(216, y);
      ctx.moveTo(504, y);
      ctx.lineTo(596, y);
      ctx.stroke();
    }

    const road = ctx.createLinearGradient(220, 0, 500, 0);
    road.addColorStop(0, '#3e3b43');
    road.addColorStop(0.5, '#47434c');
    road.addColorStop(1, '#3a3740');
    ctx.fillStyle = road;
    ctx.fillRect(220, 0, 280, H);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    const dashOffset = state.game.dayDistance % 92;
    for (let y = -92 + dashOffset; y < H; y += 92) {
      ctx.fillRect(358, y, 4, 42);
    }
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(238, 0);
    ctx.lineTo(238, H);
    ctx.moveTo(482, 0);
    ctx.lineTo(482, H);
    ctx.stroke();
  }

  function drawHouse(house) {
    const y = Core.screenY(state.game, house.at);
    if (y < -120 || y > H + 120) {
      return;
    }
    const left = house.side < 0;
    const x = left ? 14 : 612;
    const bodyW = 94;
    const bodyH = 82;
    const bodyY = y - 42;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.ellipse(x + bodyW / 2, y + 42, 52, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = house.subscriber ? '#d8c5a3' : '#cbb9a0';
    ctx.fillRect(x, bodyY, bodyW, bodyH);
    ctx.strokeStyle = 'rgba(72, 52, 36, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, bodyY, bodyW, bodyH);

    ctx.fillStyle = '#7a4d3a';
    ctx.beginPath();
    ctx.moveTo(x - 8, bodyY);
    ctx.lineTo(x + bodyW / 2, bodyY - 38);
    ctx.lineTo(x + bodyW + 8, bodyY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(66, 38, 27, 0.5)';
    ctx.stroke();

    const windowY = bodyY + 18;
    [0, 1].forEach((windowIndex) => {
      const wx = x + 16 + windowIndex * 42;
      ctx.fillStyle = '#9fd1d8';
      ctx.fillRect(wx, windowY, 24, 22);
      ctx.strokeStyle = '#6b5540';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(wx, windowY, 24, 22);
      if (house.broken) {
        ctx.strokeStyle = '#e4572e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(wx + 4, windowY + 2);
        ctx.lineTo(wx + 14, windowY + 12);
        ctx.lineTo(wx + 8, windowY + 20);
        ctx.moveTo(wx + 14, windowY + 12);
        ctx.lineTo(wx + 22, windowY + 8);
        ctx.stroke();
      }
    });

    ctx.fillStyle = '#6b452f';
    ctx.fillRect(x + 38, bodyY + 50, 18, 32);
    ctx.fillStyle = '#e0b85f';
    ctx.beginPath();
    ctx.arc(x + 52, bodyY + 66, 2, 0, Math.PI * 2);
    ctx.fill();

    if (house.subscriber) {
      const mailboxX = left ? 124 : 596;
      const mailboxY = y + 10;
      ctx.strokeStyle = '#5c452f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(mailboxX, mailboxY + 16);
      ctx.lineTo(mailboxX, mailboxY - 2);
      ctx.stroke();
      ctx.fillStyle = house.delivered ? '#8ce99a' : '#65e5ef';
      ctx.beginPath();
      ctx.roundRect(mailboxX - 10, mailboxY - 16, 20, 16, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(3, 12, 20, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = house.delivered ? '#c7f36b' : '#d8f7fb';
      ctx.fillRect(mailboxX + 8, mailboxY - 22, 3, 12);
      ctx.fillRect(mailboxX + 8, mailboxY - 22, 8, 5);
    }
    ctx.restore();
  }

  function drawCar(hazard) {
    const y = Core.screenY(state.game, hazard.at);
    if (y < -100 || y > H + 100) {
      return;
    }
    const x = hazard.x;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y + 32, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hazard.id.includes('0') ? '#d94f4f' : '#5b8bd9';
    ctx.beginPath();
    ctx.roundRect(x - 22, y - 40, 44, 76, 8);
    ctx.fill();
    ctx.fillStyle = '#1a1a24';
    ctx.fillRect(x - 14, y - 28, 28, 14);
    ctx.fillStyle = '#b9d9e0';
    ctx.fillRect(x - 15, y - 23, 30, 9);
    ctx.fillStyle = '#24242c';
    ctx.fillRect(x - 26, y - 26, 5, 18);
    ctx.fillRect(x + 21, y - 26, 5, 18);
    ctx.fillRect(x - 26, y + 14, 5, 18);
    ctx.fillRect(x + 21, y + 14, 5, 18);
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.arc(x - 15, y + 34, 3, 0, Math.PI * 2);
    ctx.arc(x + 15, y + 34, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDog(hazard) {
    const y = Core.screenY(state.game, hazard.at);
    if (y < -80 || y > H + 80) {
      return;
    }
    const x = hazard.x;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 18, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a77b4d';
    ctx.beginPath();
    ctx.ellipse(x, y, 18, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 14, y - 8, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b623b';
    ctx.beginPath();
    ctx.moveTo(x + 8, y - 15);
    ctx.lineTo(x + 4, y - 24);
    ctx.lineTo(x + 13, y - 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b1c12';
    ctx.beginPath();
    ctx.arc(x + 18, y - 9, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6f4a2c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 7);
    ctx.lineTo(x - 16, y + 18);
    ctx.moveTo(x + 6, y + 7);
    ctx.lineTo(x + 10, y + 18);
    ctx.stroke();
    ctx.strokeStyle = '#a77b4d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 18, y - 2);
    ctx.quadraticCurveTo(x - 26, y - 12, x - 20, y - 16);
    ctx.stroke();
    ctx.restore();
  }

  function drawBike() {
    const player = state.game.player;
    const x = player.x;
    const y = PLAYER_Y;
    const blink = player.invulnerable > 0 && Math.floor(performance.now() / 120) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.45 : 1;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 28, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e8dcc4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 14, y + 22);
    ctx.lineTo(x - 4, y - 2);
    ctx.lineTo(x + 10, y - 2);
    ctx.lineTo(x + 14, y + 22);
    ctx.lineTo(x - 14, y + 22);
    ctx.lineTo(x + 2, y + 6);
    ctx.stroke();

    ctx.strokeStyle = '#2b313a';
    ctx.lineWidth = 3;
    [-14, 14].forEach((wheelX) => {
      ctx.beginPath();
      ctx.arc(x + wheelX, y + 22, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      for (let spoke = 0; spoke < 4; spoke += 1) {
        const angle = (Math.PI / 4) * spoke;
        ctx.beginPath();
        ctx.moveTo(x + wheelX - Math.cos(angle) * 8, y + 22 - Math.sin(angle) * 8);
        ctx.lineTo(x + wheelX + Math.cos(angle) * 8, y + 22 + Math.sin(angle) * 8);
        ctx.stroke();
      }
      ctx.lineWidth = 3;
    });

    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.roundRect(x - 10, y - 20, 20, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(x, y - 30, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7f1e3';
    ctx.fillRect(x - 10, y - 36, 20, 4);
    ctx.fillStyle = '#1f2a24';
    ctx.beginPath();
    ctx.arc(x - 3, y - 30, 1.5, 0, Math.PI * 2);
    ctx.arc(x + 3, y - 30, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b623b';
    ctx.beginPath();
    ctx.roundRect(x - 13, y - 18, 8, 12, 3);
    ctx.fill();
    ctx.restore();
  }

  function drawPapers() {
    state.papers.forEach((paper) => {
      const alpha = Math.max(0, paper.life / paper.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#f7f1e3';
      ctx.translate(paper.x, paper.y);
      ctx.rotate(paper.rotation);
      ctx.fillRect(-5, -3, 10, 6);
      ctx.strokeStyle = 'rgba(60, 50, 35, 0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-5, -3, 10, 6);
      ctx.restore();
    });
  }

  function drawEffects() {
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
      ctx.fillStyle = popup.color || '#fff1b8';
      ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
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
    ctx.globalAlpha = Math.min(1, remaining / 220);
    const width = 330;
    const height = 82;
    const x = (W - width) / 2;
    const y = 250;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(10, 8, 12, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(101, 229, 239, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f7f1e3';
    ctx.font = '900 28px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(101, 229, 239, 0.9)';
    ctx.font = '800 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 60);
    ctx.globalAlpha = 1;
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
    drawGround();
    state.game.houses.forEach((house) => drawHouse(house));
    state.game.hazards.forEach((hazard) => {
      if (hazard.type === 'car') {
        drawCar(hazard);
      } else {
        drawDog(hazard);
      }
    });
    drawPapers();
    drawBike();
    drawEffects();
    drawBanner();
    ctx.restore();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 180, W / 2, H / 2, 470);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('paper.readyStatus');
    }
    if (game.phase === 'won') {
      return t('paper.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('paper.lostStatus');
    }
    return format(t('paper.playingStatus'), {
      day: game.day,
      deliveries: game.deliveries,
      lives: game.lives
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const dotPhase = game.phase === 'playing' && game.lives <= 1 ? 'danger' : game.phase;
    statusDot.className = `paperboy-status-dot ${dotPhase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    dayEl.textContent = format(t('paper.dayValue'), { day: game.day, max: game.maxDays });
    livesEl.textContent = String(game.lives);
    deliveriesEl.textContent = String(game.deliveries);
    bestEl.textContent = state.best === null
      ? t('paper.bestNone')
      : format(t('paper.bestLine'), { best: state.best });
  }

  function renderActions() {
    const playing = state.game.phase === 'playing';
    [leftButton, rightButton, throwLeftButton, throwRightButton].forEach((button) => {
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
      line.className = 'paperboy-line is-system';
      line.textContent = t('paper.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `paperboy-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('paper.readyTitle');
      journeyText.textContent = t('paper.readyText');
      journeyNext.textContent = t('paper.enterRoute');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('paper.wonTitle');
      journeyText.textContent = format(t('paper.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('paper.playAgain');
    } else {
      journeyTitle.textContent = t('paper.lostTitle');
      journeyText.textContent = format(t('paper.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('paper.playAgain');
    }
    if (state.lastPhase !== game.phase) {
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

  function spawnBurst(x, y, color, count) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 25 + Math.random() * 90;
      const life = 0.3 + Math.random() * 0.3;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: 0.65,
        color,
        size: 2 + Math.random() * 3.5
      });
    }
  }

  function spawnPopup(x, y, text, color) {
    state.popups.push({
      x,
      y,
      text,
      color: color || '#fff1b8',
      life: 0.9,
      maxLife: 0.9
    });
  }

  function updateEffects(dt) {
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 120 * dt;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.popups.forEach((popup) => {
      popup.y -= 24 * dt;
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
    state.papers.forEach((paper) => {
      paper.life -= dt;
      const progress = 1 - Math.max(0, paper.life / paper.maxLife);
      paper.x = paper.x + (paper.targetX - paper.x) * progress * 0.6;
      paper.y = paper.y + (paper.targetY - paper.y) * progress * 0.6;
    });
    state.papers = state.papers.filter((paper) => paper.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'dayClear') {
        state.banner = {
          title: format(t('paper.dayBanner'), { day: event.day + 1 <= state.game.maxDays ? event.day + 1 : event.day }),
          sub: format(t('paper.dayClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        spawnPopup(W / 2, 210, `+${event.bonus}`, '#c7f36b');
      } else if (event.type === 'dayStart') {
        if (!state.banner || now >= state.banner.until) {
          state.banner = {
            title: format(t('paper.dayBanner'), { day: event.day }),
            sub: t('paper.dayStartSub'),
            until: now + 1200
          };
        }
      } else if (event.type === 'matchEnd') {
        syncBest();
        renderAll();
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

  function startGame() {
    state.game = Core.create();
    Core.start(state.game);
    state.lastPhase = 'playing';
    state.accumulator = 0;
    state.hudTimer = 0;
    state.lastTime = performance.now();
    state.particles = [];
    state.popups = [];
    state.papers = [];
    state.banner = null;
    state.shakeUntil = 0;
    state.logLang = null;
    state.logLength = -1;
    renderAll();
    canvas.focus({ preventScroll: true });
  }

  function throwPaper(side) {
    const result = Core.throwPaper(state.game, side);
    if (!result.ok) {
      return;
    }
    const startX = state.game.player.x;
    const targetX = side < 0 ? 122 : 598;
    state.papers.push({
      x: startX,
      y: PLAYER_Y - 12,
      targetX,
      targetY: PLAYER_Y,
      life: 0.22,
      maxLife: 0.22,
      rotation: side < 0 ? -0.4 : 0.4
    });
    if (result.hit && result.house) {
      const targetY = Core.screenY(state.game, result.house.at);
      const color = result.delivered ? '#c7f36b' : '#ff6b6b';
      spawnBurst(targetX, targetY, color, 8);
      spawnPopup(targetX, targetY - 10, `${result.points > 0 ? '+' : ''}${result.points}`, color);
      if (!result.delivered) {
        state.shakeUntil = performance.now() + 220;
      }
    }
    renderStats();
    renderLog();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function setMove(direction) {
    Core.setMove(state.game, direction);
  }

  function bindHold(button, direction) {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      setMove(direction);
      canvas.focus({ preventScroll: true });
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => {
      button.addEventListener(name, () => setMove(0));
    });
  }

  bindHold(leftButton, -1);
  bindHold(rightButton, 1);

  throwLeftButton.addEventListener('click', () => throwPaper(-1));
  throwRightButton.addEventListener('click', () => throwPaper(1));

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
    if (key === 'arrowleft' || key === 'a') {
      event.preventDefault();
      if (!state.keyStack.some((entry) => entry.key === key)) {
        state.keyStack.push({ key, direction: -1 });
      }
      setMove(-1);
    } else if (key === 'arrowright' || key === 'd') {
      event.preventDefault();
      if (!state.keyStack.some((entry) => entry.key === key)) {
        state.keyStack.push({ key, direction: 1 });
      }
      setMove(1);
    } else if (key === 'q') {
      event.preventDefault();
      if (!event.repeat) {
        throwPaper(-1);
      }
    } else if (key === 'e') {
      event.preventDefault();
      if (!event.repeat) {
        throwPaper(1);
      }
    }
  });

  document.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    const index = state.keyStack.findIndex((entry) => entry.key === key);
    if (index === -1) {
      return;
    }
    state.keyStack.splice(index, 1);
    const last = state.keyStack[state.keyStack.length - 1];
    setMove(last ? last.direction : 0);
  });

  window.addEventListener('blur', () => {
    state.keyStack = [];
    setMove(0);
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

  window.PaperboyGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
