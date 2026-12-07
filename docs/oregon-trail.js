(function () {
  const Core = window.OregonTrailCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('oregon-trail-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('oregon-trail-overlay');
  const overlayTitle = document.getElementById('oregon-trail-overlay-title');
  const overlayText = document.getElementById('oregon-trail-overlay-text');
  const overlayNext = document.getElementById('oregon-trail-overlay-next');
  const statusDot = document.getElementById('oregon-trail-status-dot');
  const statusText = document.getElementById('oregon-trail-status-text');
  const distanceEl = document.getElementById('oregon-trail-distance');
  const dayEl = document.getElementById('oregon-trail-day');
  const foodEl = document.getElementById('oregon-trail-food');
  const healthEl = document.getElementById('oregon-trail-health');
  const bestEl = document.getElementById('oregon-trail-best');
  const logEl = document.getElementById('oregon-trail-log');
  const eventPanel = document.getElementById('oregon-trail-event');
  const eventTitle = document.getElementById('oregon-trail-event-title');
  const eventText = document.getElementById('oregon-trail-event-text');
  const eventOptions = document.getElementById('oregon-trail-event-options');
  const travelButton = document.getElementById('oregon-trail-travel');
  const restButton = document.getElementById('oregon-trail-rest');
  const huntButton = document.getElementById('oregon-trail-hunt');
  const newButton = document.getElementById('oregon-trail-new');
  const paceButtons = Array.from(document.querySelectorAll('[data-pace]'));
  const rationButtons = Array.from(document.querySelectorAll('[data-rations]'));

  const W = 900;
  const H = 360;
  const STORAGE_KEY = 'wlmg-oregon-trail-best';
  const LANDMARKS = [
    { key: 'oregon.landmark.independence', at: 0, major: true },
    { key: 'oregon.landmark.fortKearny', at: 0.15, major: false },
    { key: 'oregon.landmark.chimneyRock', at: 0.35, major: true },
    { key: 'oregon.landmark.fortLaramie', at: 0.45, major: false },
    { key: 'oregon.landmark.southPass', at: 0.55, major: true },
    { key: 'oregon.landmark.snakeRiver', at: 0.72, major: true },
    { key: 'oregon.landmark.blueMountains', at: 0.86, major: false },
    { key: 'oregon.landmark.oregonCity', at: 1, major: true }
  ];

  const state = {
    game: Core.create(),
    best: loadBest(),
    overlayShown: false,
    status: null,
    statusTimer: null,
    dpr: 1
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
      return Number.isFinite(value) && value >= 0 ? value : null;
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
    if (state.best === null || state.game.score > state.best) {
      state.best = state.game.score;
      saveBest();
    }
  }

  function clearStatusTimer() {
    if (state.statusTimer) {
      window.clearTimeout(state.statusTimer);
      state.statusTimer = null;
    }
  }

  function setStatus(key, values, seconds) {
    clearStatusTimer();
    state.status = {
      key,
      values: values || {},
      until: performance.now() + seconds * 1000
    };
    renderStatus();
    state.statusTimer = window.setTimeout(() => {
      state.status = null;
      state.statusTimer = null;
      renderStatus();
    }, seconds * 1000);
  }

  function statusMessage() {
    const game = state.game;
    if (state.status && performance.now() < state.status.until) {
      return format(t(state.status.key), state.status.values);
    }
    state.status = null;
    if (game.phase === 'ready') {
      return t('oregon.readyStatus');
    }
    if (game.phase === 'event') {
      return t('oregon.eventStatus');
    }
    if (game.phase === 'won') {
      return t('oregon.wonStatus');
    }
    if (game.phase === 'lost') {
      return game.lossReason === 'days' ? t('oregon.lostDaysStatus') : t('oregon.lostHealthStatus');
    }
    return format(t('oregon.playingStatus'), {
      day: game.days,
      miles: Math.max(0, Math.round(Core.TOTAL_MILES - game.distance))
    });
  }

  function renderStatus() {
    statusDot.className = `oregon-trail-status-dot ${state.game.phase}`;
    statusText.textContent = statusMessage();
  }

  function renderLog() {
    logEl.innerHTML = '';
    if (!state.game.log.length) {
      const item = document.createElement('li');
      item.textContent = t('oregon.noLog');
      logEl.appendChild(item);
      return;
    }
    state.game.log.slice().reverse().forEach((entry, index) => {
      const item = document.createElement('li');
      item.textContent = format(t(entry.key), entry.values || {});
      if (index === 0) {
        item.className = 'is-latest';
      }
      logEl.appendChild(item);
    });
  }

  function updateHUD() {
    const game = state.game;
    distanceEl.textContent = format(t('oregon.distanceLabel'), {
      miles: Math.round(game.distance),
      total: Core.TOTAL_MILES
    });
    dayEl.textContent = format(t('oregon.daysLabel'), {
      day: game.days,
      max: Core.MAX_DAYS
    });
    foodEl.textContent = format(t('oregon.foodLabel'), {
      food: Math.max(0, Math.round(game.food))
    });
    healthEl.textContent = format(t('oregon.healthLabel'), {
      health: Math.max(0, Math.round(game.health))
    });
    bestEl.textContent = state.best === null
      ? t('oregon.bestNone')
      : format(t('oregon.bestLine'), { best: state.best });
    statusDot.className = `oregon-trail-status-dot ${game.phase}`;
    statusText.textContent = statusMessage();

    const playing = game.phase === 'playing';
    [travelButton, restButton, huntButton].forEach((button) => {
      button.disabled = !playing;
    });
    paceButtons.forEach((button) => {
      const active = game.pace === button.dataset.pace;
      button.disabled = !playing;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    rationButtons.forEach((button) => {
      const active = game.rations === button.dataset.rations;
      button.disabled = !playing;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    renderLog();
  }

  function renderEvent() {
    const game = state.game;
    if (game.phase !== 'event' || !game.pendingEvent) {
      if (!eventPanel.classList.contains('is-hidden')) {
        eventPanel.classList.add('is-hidden');
        eventPanel.setAttribute('aria-hidden', 'true');
        if (eventPanel.contains(document.activeElement)) {
          travelButton.focus({ preventScroll: true });
        }
      }
      return;
    }
    const pending = game.pendingEvent;
    eventTitle.textContent = t(pending.titleKey);
    eventText.textContent = t(pending.textKey);
    eventOptions.innerHTML = '';
    pending.options.forEach((option, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'oregon-trail-event-option';
      const number = document.createElement('span');
      number.className = 'oregon-trail-event-number';
      number.textContent = String(index + 1);
      const label = document.createElement('span');
      label.className = 'oregon-trail-event-label';
      label.textContent = t(option.labelKey);
      button.appendChild(number);
      button.appendChild(label);
      button.addEventListener('click', () => chooseOption(option.id));
      eventOptions.appendChild(button);
    });
    eventPanel.classList.remove('is-hidden');
    eventPanel.setAttribute('aria-hidden', 'false');
    if (!eventPanel.contains(document.activeElement)) {
      const first = eventOptions.querySelector('button');
      if (first) {
        first.focus({ preventScroll: true });
        eventPanel.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  function renderOverlay() {
    const game = state.game;
    if (game.phase === 'playing' || game.phase === 'event') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    if (game.phase === 'ready') {
      overlayTitle.textContent = t('oregon.readyTitle');
      overlayText.textContent = t('oregon.readyText');
      overlayNext.textContent = t('oregon.startJourney');
    } else if (game.phase === 'won') {
      overlayTitle.textContent = t('oregon.wonTitle');
      overlayText.textContent = format(t('oregon.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best,
        days: game.days
      });
      overlayNext.textContent = t('oregon.playAgain');
    } else if (game.lossReason === 'days') {
      overlayTitle.textContent = t('oregon.lostDaysTitle');
      overlayText.textContent = format(t('oregon.lostDaysText'), {
        miles: Math.round(game.distance),
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('oregon.playAgain');
    } else {
      overlayTitle.textContent = t('oregon.lostHealthTitle');
      overlayText.textContent = format(t('oregon.lostHealthText'), {
        miles: Math.round(game.distance),
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('oregon.playAgain');
    }
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function handleEvents(events) {
    events.forEach((event) => {
      if (event.type === 'travel') {
        setStatus('oregon.travelStatus', { miles: event.miles }, 2.4);
      } else if (event.type === 'rest') {
        setStatus('oregon.restStatus', {}, 2.2);
      } else if (event.type === 'hunt') {
        setStatus('oregon.huntStatus', { food: event.food }, 2.2);
      } else if (event.type === 'choice') {
        setStatus('oregon.choiceStatus', {}, 2.2);
      } else if (event.type === 'event') {
        setStatus('oregon.eventStatus', {}, 0);
      }
    });
  }

  function finishAction() {
    if (state.game.phase === 'won' || state.game.phase === 'lost') {
      syncBest();
    }
    updateHUD();
    renderEvent();
    renderOverlay();
    draw();
  }

  function takeAction(action) {
    if (state.game.phase !== 'playing') {
      return;
    }
    let result = null;
    if (action === 'travel') {
      result = Core.travel(state.game);
    } else if (action === 'rest') {
      result = Core.rest(state.game);
    } else if (action === 'hunt') {
      result = Core.hunt(state.game);
    }
    if (!result || !result.ok) {
      return;
    }
    handleEvents(result.events);
    finishAction();
  }

  function chooseOption(optionId) {
    const result = Core.chooseEvent(state.game, optionId);
    if (!result.ok) {
      return;
    }
    handleEvents(result.events);
    finishAction();
  }

  function setPace(pace) {
    if (Core.setPace(state.game, pace)) {
      updateHUD();
      draw();
    }
  }

  function setRations(rations) {
    if (Core.setRations(state.game, rations)) {
      updateHUD();
      draw();
    }
  }

  function startJourney() {
    clearStatusTimer();
    state.game = Core.create();
    Core.start(state.game);
    state.status = null;
    state.overlayShown = false;
    updateHUD();
    renderEvent();
    renderOverlay();
    draw();
    travelButton.focus({ preventScroll: true });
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

  function drawSky() {
    const sky = ctx.createLinearGradient(0, 0, 0, 236);
    sky.addColorStop(0, '#f6c453');
    sky.addColorStop(0.52, '#f7dfa5');
    sky.addColorStop(1, '#f3e7c9');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, 236);

    const glow = ctx.createRadialGradient(748, 66, 8, 748, 66, 116);
    glow.addColorStop(0, 'rgba(255, 248, 205, 0.95)');
    glow.addColorStop(0.45, 'rgba(255, 236, 160, 0.35)');
    glow.addColorStop(1, 'rgba(255, 236, 160, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(620, 0, 260, 210);

    ctx.fillStyle = '#fff2b0';
    ctx.beginPath();
    ctx.arc(748, 66, 26, 0, Math.PI * 2);
    ctx.fill();

    drawCloud(190, 78, 1);
    drawCloud(444, 52, 0.78);
    drawCloud(660, 112, 0.6);

    ctx.strokeStyle = 'rgba(90, 76, 52, 0.5)';
    ctx.lineWidth = 1.5;
    [[505, 92, 8], [526, 82, 6], [548, 96, 5]].forEach(([x, y, size]) => {
      ctx.beginPath();
      ctx.moveTo(x - size, y);
      ctx.quadraticCurveTo(x, y - size * 0.8, x + size, y);
      ctx.stroke();
    });
  }

  function drawCloud(x, y, scale) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 250, 235, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x, y, 46 * scale, 13 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 22 * scale, y + 2 * scale, 24 * scale, 10 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 24 * scale, y + 3 * scale, 28 * scale, 11 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMountains() {
    ctx.fillStyle = '#b7a48a';
    ctx.beginPath();
    ctx.moveTo(0, 236);
    ctx.lineTo(70, 205);
    ctx.lineTo(136, 226);
    ctx.lineTo(216, 178);
    ctx.lineTo(290, 228);
    ctx.lineTo(372, 194);
    ctx.lineTo(438, 230);
    ctx.lineTo(520, 184);
    ctx.lineTo(592, 226);
    ctx.lineTo(676, 196);
    ctx.lineTo(744, 228);
    ctx.lineTo(818, 202);
    ctx.lineTo(900, 232);
    ctx.lineTo(900, 246);
    ctx.lineTo(0, 246);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#a28e75';
    ctx.beginPath();
    ctx.moveTo(0, 246);
    ctx.lineTo(96, 218);
    ctx.lineTo(180, 240);
    ctx.lineTo(286, 210);
    ctx.lineTo(392, 244);
    ctx.lineTo(500, 214);
    ctx.lineTo(604, 242);
    ctx.lineTo(720, 216);
    ctx.lineTo(820, 242);
    ctx.lineTo(900, 224);
    ctx.lineTo(900, 252);
    ctx.lineTo(0, 252);
    ctx.closePath();
    ctx.fill();

    [[216, 178, 28], [372, 194, 22], [520, 184, 26], [676, 196, 20], [818, 202, 16]].forEach(([x, y, size]) => {
      ctx.fillStyle = 'rgba(247, 241, 227, 0.82)';
      ctx.beginPath();
      ctx.moveTo(x - size, y + size * 0.55);
      ctx.lineTo(x, y);
      ctx.lineTo(x + size, y + size * 0.55);
      ctx.lineTo(x + size * 0.42, y + size * 0.34);
      ctx.lineTo(x, y + size * 0.55);
      ctx.lineTo(x - size * 0.4, y + size * 0.3);
      ctx.closePath();
      ctx.fill();
    });

    ctx.fillStyle = 'rgba(95, 74, 48, 0.16)';
    ctx.fillRect(0, 246, W, 8);
  }

  function drawPrairie() {
    const ground = ctx.createLinearGradient(0, 246, 0, H);
    ground.addColorStop(0, '#d9c08a');
    ground.addColorStop(0.34, '#c9a96f');
    ground.addColorStop(1, '#947044');
    ctx.fillStyle = ground;
    ctx.fillRect(0, 246, W, H - 246);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    for (let index = 0; index < 4; index += 1) {
      const y = 258 + index * 14;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(180, y - 6, 360, y + 5, 540, y - 2);
      ctx.bezierCurveTo(680, y - 6, 790, y + 4, 900, y);
      ctx.stroke();
    }

    for (let index = 0; index < 76; index += 1) {
      const x = (index * 137 + 31) % W;
      const y = 252 + ((index * 89 + 17) % 96);
      if (y > 295) {
        continue;
      }
      ctx.strokeStyle = index % 3 === 0 ? 'rgba(72, 103, 58, 0.42)' : 'rgba(105, 120, 62, 0.3)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y - 5);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 2, y - 6);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 5, y - 3);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(88, 66, 42, 0.28)';
    [[112, 286, 5], [238, 300, 4], [610, 292, 4], [788, 282, 3], [356, 314, 3]].forEach(([x, y, size]) => {
      ctx.beginPath();
      ctx.ellipse(x, y, size * 1.7, size, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawTrail() {
    const points = [];
    for (let x = -20; x <= W + 20; x += 12) {
      const y = 286 + Math.sin((x / W) * Math.PI * 2.2 + 0.7) * 7;
      points.push([x, y]);
    }
    const stroke = (width, color, offset) => {
      ctx.beginPath();
      points.forEach(([x, y], index) => {
        if (index === 0) {
          ctx.moveTo(x, y + offset);
        } else {
          ctx.lineTo(x, y + offset);
        }
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    stroke(28, 'rgba(120, 82, 44, 0.35)', 0);
    stroke(20, '#c49a63', 0);
    stroke(13, '#d7b27a', 0);
    ctx.setLineDash([9, 9]);
    stroke(2, 'rgba(121, 82, 44, 0.6)', -4);
    stroke(2, 'rgba(121, 82, 44, 0.6)', 4);
    ctx.setLineDash([]);
  }

  function drawChimneyRock() {
    const x = 336;
    const base = 254;
    ctx.fillStyle = 'rgba(81, 58, 36, 0.2)';
    ctx.beginPath();
    ctx.ellipse(x, base + 1, 22, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#907455';
    ctx.beginPath();
    ctx.moveTo(x - 15, base);
    ctx.lineTo(x - 9, 198);
    ctx.lineTo(x - 5, 176);
    ctx.lineTo(x + 1, 190);
    ctx.lineTo(x + 6, 178);
    ctx.lineTo(x + 11, 202);
    ctx.lineTo(x + 16, base);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ab8d68';
    ctx.beginPath();
    ctx.moveTo(x - 15, base);
    ctx.lineTo(x - 9, 198);
    ctx.lineTo(x - 5, 176);
    ctx.lineTo(x - 1, 196);
    ctx.lineTo(x + 4, 218);
    ctx.lineTo(x + 6, base);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(247, 241, 227, 0.2)';
    ctx.beginPath();
    ctx.ellipse(x + 2, 194, 7, 2, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFort(x, scale) {
    ctx.save();
    ctx.translate(x, 255);
    ctx.fillStyle = 'rgba(81, 58, 36, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 24 * scale, 4 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b6641';
    ctx.fillRect(-20 * scale, -18 * scale, 40 * scale, 18 * scale);
    ctx.fillStyle = '#d2b184';
    for (let index = 0; index < 6; index += 1) {
      ctx.fillRect((-20 + index * 7) * scale, -20 * scale, 4 * scale, 20 * scale);
    }
    ctx.fillStyle = '#6e4b2f';
    ctx.fillRect(-4 * scale, -12 * scale, 8 * scale, 12 * scale);
    ctx.strokeStyle = '#5b3d25';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(12 * scale, -20 * scale);
    ctx.lineTo(12 * scale, -34 * scale);
    ctx.stroke();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(12 * scale, -34 * scale);
    ctx.lineTo(22 * scale, -30 * scale);
    ctx.lineTo(12 * scale, -26 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawRiver() {
    ctx.save();
    ctx.strokeStyle = 'rgba(105, 167, 184, 0.85)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(604, 276);
    ctx.bezierCurveTo(628, 254, 654, 286, 682, 266);
    ctx.bezierCurveTo(708, 248, 736, 282, 770, 262);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 248, 250, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(608, 272);
    ctx.bezierCurveTo(630, 252, 654, 282, 682, 262);
    ctx.bezierCurveTo(708, 246, 736, 278, 766, 259);
    ctx.stroke();
    ctx.restore();
  }

  function drawOregonCity() {
    const drawCabin = (x, y, scale) => {
      ctx.fillStyle = '#8b5a36';
      ctx.fillRect(x - 14 * scale, y - 12 * scale, 28 * scale, 12 * scale);
      ctx.fillStyle = '#6e4528';
      ctx.beginPath();
      ctx.moveTo(x - 19 * scale, y - 12 * scale);
      ctx.lineTo(x, y - 24 * scale);
      ctx.lineTo(x + 19 * scale, y - 12 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(x - 4 * scale, y - 8 * scale, 6 * scale, 5 * scale);
    };
    drawCabin(812, 256, 1);
    drawCabin(846, 259, 0.8);
    for (let index = 0; index < 3; index += 1) {
      const x = 780 + index * 24;
      ctx.fillStyle = '#4f6b45';
      ctx.beginPath();
      ctx.moveTo(x, 250);
      ctx.lineTo(x - 10, 250);
      ctx.lineTo(x - 5, 232);
      ctx.lineTo(x, 238);
      ctx.lineTo(x + 5, 230);
      ctx.lineTo(x + 10, 250);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawOx(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#6b4a32';
    ctx.beginPath();
    ctx.roundRect(-13 * scale, -8 * scale, 24 * scale, 12 * scale, 5 * scale);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(8 * scale, -12 * scale, 10 * scale, 9 * scale, 4 * scale);
    ctx.fill();
    ctx.fillStyle = '#5a3c28';
    ctx.fillRect(-10 * scale, 3 * scale, 3 * scale, 7 * scale);
    ctx.fillRect(-3 * scale, 3 * scale, 3 * scale, 7 * scale);
    ctx.fillRect(6 * scale, 3 * scale, 3 * scale, 7 * scale);
    ctx.fillRect(12 * scale, 3 * scale, 3 * scale, 7 * scale);
    ctx.strokeStyle = '#e8dcc4';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(11 * scale, -12 * scale);
    ctx.lineTo(7 * scale, -17 * scale);
    ctx.moveTo(15 * scale, -12 * scale);
    ctx.lineTo(19 * scale, -17 * scale);
    ctx.stroke();
    ctx.fillStyle = '#2f241c';
    ctx.beginPath();
    ctx.arc(15 * scale, -9 * scale, 1.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawWagon(progress) {
    const x = 64 + progress * (W - 128);
    const y = 282 + Math.sin(progress * Math.PI * 3.2) * 5;

    ctx.fillStyle = 'rgba(111, 82, 52, 0.16)';
    for (let index = 0; index < 3; index += 1) {
      ctx.beginPath();
      ctx.arc(x - 34 - index * 9, y - 2 + index * 2, 8 - index * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    drawOx(x + 38, y - 2, 0.9);
    drawOx(x + 55, y - 4, 0.78);

    ctx.strokeStyle = '#5b3d25';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 20, y - 10);
    ctx.lineTo(x + 36, y - 10);
    ctx.stroke();

    ctx.fillStyle = '#8b5a36';
    ctx.beginPath();
    ctx.roundRect(x - 22, y - 20, 44, 17, 4);
    ctx.fill();
    ctx.fillStyle = '#b98a5d';
    ctx.fillRect(x - 18, y - 17, 36, 4);
    ctx.strokeStyle = 'rgba(75, 49, 29, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 22, y - 20, 44, 17);

    ctx.fillStyle = '#f4ecd9';
    ctx.beginPath();
    ctx.moveTo(x - 22, y - 20);
    ctx.bezierCurveTo(x - 24, y - 42, x + 24, y - 42, x + 22, y - 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(119, 91, 59, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(133, 101, 65, 0.35)';
    ctx.lineWidth = 1;
    for (let index = -2; index <= 2; index += 1) {
      ctx.beginPath();
      ctx.moveTo(x + index * 8, y - 21);
      ctx.quadraticCurveTo(x + index * 10, y - 33, x + index * 4, y - 38);
      ctx.stroke();
    }

    ctx.fillStyle = '#4d3320';
    [x - 14, x + 14].forEach((wheelX) => {
      ctx.beginPath();
      ctx.arc(wheelX, y - 2, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c49a63';
      ctx.beginPath();
      ctx.arc(wheelX, y - 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(247, 241, 227, 0.5)';
      ctx.lineWidth = 1;
      for (let spoke = 0; spoke < 4; spoke += 1) {
        const angle = (Math.PI / 4) * spoke;
        ctx.beginPath();
        ctx.moveTo(wheelX - Math.cos(angle) * 6.5, y - 2 - Math.sin(angle) * 6.5);
        ctx.lineTo(wheelX + Math.cos(angle) * 6.5, y - 2 + Math.sin(angle) * 6.5);
        ctx.stroke();
      }
      ctx.fillStyle = '#4d3320';
    });

    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(x - 20, y - 24, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRouteStrip() {
    const progress = Math.min(1, state.game.distance / Core.TOTAL_MILES);
    ctx.save();
    ctx.fillStyle = 'rgba(8, 20, 14, 0.62)';
    ctx.beginPath();
    ctx.roundRect(22, 302, W - 44, 46, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(247, 241, 227, 0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const x0 = 56;
    const x1 = W - 56;
    const y = 316;
    ctx.strokeStyle = 'rgba(247, 241, 227, 0.18)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();

    if (progress > 0) {
      const gradient = ctx.createLinearGradient(x0, 0, x1, 0);
      gradient.addColorStop(0, '#8ce99a');
      gradient.addColorStop(0.55, '#ffd166');
      gradient.addColorStop(1, '#ff9d5c');
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + (x1 - x0) * progress, y);
      ctx.stroke();
    }

    LANDMARKS.forEach((landmark) => {
      const x = x0 + (x1 - x0) * landmark.at;
      const reached = progress >= landmark.at - 0.0001;
      ctx.strokeStyle = reached ? 'rgba(199, 243, 107, 0.9)' : 'rgba(247, 241, 227, 0.35)';
      ctx.lineWidth = landmark.major ? 2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y - 7);
      ctx.lineTo(x, y + 5);
      ctx.stroke();
      if (!landmark.major) {
        return;
      }
      ctx.fillStyle = reached ? '#c7f36b' : 'rgba(247, 241, 227, 0.62)';
      ctx.font = '800 12px "Trebuchet MS", "Segoe UI", "PingFang SC", sans-serif';
      ctx.textBaseline = 'middle';
      if (landmark.at === 0) {
        ctx.textAlign = 'left';
      } else if (landmark.at === 1) {
        ctx.textAlign = 'right';
      } else {
        ctx.textAlign = 'center';
      }
      ctx.fillText(t(landmark.key), x, 338);
    });

    const markerX = x0 + (x1 - x0) * progress;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(markerX, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawSky();
    drawMountains();
    drawPrairie();
    drawRiver();
    drawChimneyRock();
    drawFort(154, 0.85);
    drawFort(414, 0.68);
    drawOregonCity();
    drawTrail();
    drawWagon(Math.min(1, state.game.distance / Core.TOTAL_MILES));
    drawRouteStrip();
  }

  travelButton.addEventListener('click', () => takeAction('travel'));
  restButton.addEventListener('click', () => takeAction('rest'));
  huntButton.addEventListener('click', () => takeAction('hunt'));
  newButton.addEventListener('click', startJourney);
  overlayNext.addEventListener('click', startJourney);
  paceButtons.forEach((button) => {
    button.addEventListener('click', () => setPace(button.dataset.pace));
  });
  rationButtons.forEach((button) => {
    button.addEventListener('click', () => setRations(button.dataset.rations));
  });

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
      startJourney();
      return;
    }
    if (state.game.phase === 'event') {
      const choice = Number.parseInt(event.key, 10);
      if (Number.isInteger(choice) && choice >= 1 && choice <= state.game.pendingEvent.options.length) {
        event.preventDefault();
        chooseOption(state.game.pendingEvent.options[choice - 1].id);
      }
      return;
    }
    if (state.game.phase !== 'playing') {
      return;
    }
    if (event.key === 't' || event.key === 'T') {
      event.preventDefault();
      takeAction('travel');
    } else if (event.key === 'e' || event.key === 'E') {
      event.preventDefault();
      takeAction('rest');
    } else if (event.key === 'h' || event.key === 'H') {
      event.preventDefault();
      takeAction('hunt');
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderEvent();
    renderOverlay();
    draw();
  });

  window.addEventListener('resize', setupCanvas);

  setupCanvas();
  updateHUD();
  renderEvent();
  renderOverlay();

  window.OregonTrailGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
