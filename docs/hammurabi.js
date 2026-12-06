(function () {
  const Core = window.HammurabiCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('hammurabi-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('hammurabi-overlay');
  const overlayTitle = document.getElementById('hammurabi-overlay-title');
  const overlayText = document.getElementById('hammurabi-overlay-text');
  const overlayNext = document.getElementById('hammurabi-overlay-next');
  const statusDot = document.getElementById('hammurabi-status-dot');
  const statusText = document.getElementById('hammurabi-status-text');
  const yearEl = document.getElementById('hammurabi-year');
  const priceEl = document.getElementById('hammurabi-price');
  const peopleEl = document.getElementById('hammurabi-people');
  const acresEl = document.getElementById('hammurabi-acres');
  const bushelsEl = document.getElementById('hammurabi-bushels');
  const bestEl = document.getElementById('hammurabi-best');
  const buyInput = document.getElementById('hammurabi-buy');
  const sellInput = document.getElementById('hammurabi-sell');
  const feedInput = document.getElementById('hammurabi-feed');
  const seedInput = document.getElementById('hammurabi-seed');
  const usedEl = document.getElementById('hammurabi-used');
  const leftEl = document.getElementById('hammurabi-left');
  const errorEl = document.getElementById('hammurabi-error');
  const nextButton = document.getElementById('hammurabi-next');
  const newButton = document.getElementById('hammurabi-new');
  const reportTitle = document.querySelector('.hammurabi-chronicle-title');
  const reportEl = document.getElementById('hammurabi-report');

  const STORAGE_KEY = 'wlmg-hammurabi-best';
  const state = {
    core: Core.create(),
    best: loadBest(),
    overlayShown: false,
    reportYear: null,
    reportEvents: [],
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
    if (state.best === null || state.core.score > state.best) {
      state.best = state.core.score;
      saveBest();
    }
  }

  function statusMessage() {
    const core = state.core;
    if (core.phase === 'ready') {
      return t('hammurabi.readyStatus');
    }
    if (core.phase === 'finished') {
      return t('hammurabi.finishedStatus');
    }
    if (core.phase === 'impeached') {
      return t('hammurabi.impeachedStatus');
    }
    return format(t('hammurabi.yearStatus'), {
      year: core.year,
      years: Core.YEARS,
      price: core.landPrice
    });
  }

  function updateHUD() {
    const core = state.core;
    const counts = Core.counts(core);
    yearEl.textContent = format(t('hammurabi.yearLabel'), {
      year: Math.min(core.year, Core.YEARS),
      years: Core.YEARS
    });
    priceEl.textContent = format(t('hammurabi.priceLabel'), { price: core.landPrice });
    peopleEl.textContent = String(counts.population);
    acresEl.textContent = String(counts.acres);
    bushelsEl.textContent = String(counts.bushels);
    bestEl.textContent = state.best === null
      ? t('hammurabi.bestNone')
      : format(t('hammurabi.bestLine'), { best: state.best });
    statusText.textContent = statusMessage();
    statusDot.className = `hammurabi-status-dot ${core.phase}`;
    const playing = core.phase === 'playing';
    [buyInput, sellInput, feedInput, seedInput, nextButton].forEach((el) => {
      el.disabled = !playing;
    });
    canvas.setAttribute('aria-busy', playing ? 'false' : 'true');
  }

  function renderReport() {
    reportEl.innerHTML = '';
    if (!state.reportEvents.length) {
      reportTitle.textContent = t('hammurabi.chronicle');
      const item = document.createElement('li');
      item.textContent = t('hammurabi.noReport');
      reportEl.appendChild(item);
      return;
    }
    reportTitle.textContent = format(t('hammurabi.yearReport'), { year: state.reportYear });
    state.reportEvents.forEach((event) => {
      let line = '';
      if (event.type === 'harvest') {
        line = format(t('hammurabi.harvestReport'), {
          harvest: event.harvest,
          seed: event.seed,
          yield: event.yield
        });
      } else if (event.type === 'rats') {
        line = format(t('hammurabi.ratsReport'), { amount: event.amount });
      } else if (event.type === 'births') {
        line = format(t('hammurabi.birthsReport'), { count: event.count });
      } else if (event.type === 'starvation') {
        line = format(t('hammurabi.starvationReport'), { count: event.count });
      } else if (event.type === 'impeached') {
        line = t('hammurabi.impeachedReport');
      } else if (event.type === 'finished') {
        line = t('hammurabi.termReport');
      }
      if (line) {
        const item = document.createElement('li');
        item.textContent = line;
        reportEl.appendChild(item);
      }
    });
  }

  function renderOverlay() {
    const phase = state.core.phase;
    if (phase === 'playing') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    if (phase === 'ready') {
      overlayTitle.textContent = t('hammurabi.readyTitle');
      overlayText.textContent = t('hammurabi.readyText');
      overlayNext.textContent = t('hammurabi.beginReign');
    } else if (phase === 'finished') {
      overlayTitle.textContent = t('hammurabi.finishTitle');
      overlayText.textContent = format(t('hammurabi.finishText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best,
        years: Core.YEARS
      });
      overlayNext.textContent = t('hammurabi.playAgain');
    } else {
      overlayTitle.textContent = t('hammurabi.impeachedTitle');
      overlayText.textContent = format(t('hammurabi.impeachedText'), {
        score: state.core.score,
        best: state.best === null ? '—' : state.best
      });
      overlayNext.textContent = t('hammurabi.playAgain');
    }
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function readAllocation() {
    return {
      buy: Number.parseInt(buyInput.value, 10) || 0,
      sell: Number.parseInt(sellInput.value, 10) || 0,
      feed: Number.parseInt(feedInput.value, 10) || 0,
      seed: Number.parseInt(seedInput.value, 10) || 0
    };
  }

  function updateBudget() {
    const core = state.core;
    if (core.phase === 'finished' || core.phase === 'impeached') {
      usedEl.textContent = format(t('hammurabi.finalStockLabel'), {
        bushels: core.bushels
      });
      leftEl.textContent = t('hammurabi.dash');
      errorEl.textContent = '';
      nextButton.disabled = true;
      return;
    }
    const values = readAllocation();
    const landCost = values.buy * core.landPrice - values.sell * core.landPrice;
    const used = values.feed + values.seed + landCost;
    const left = core.bushels - used;
    usedEl.textContent = format(t('hammurabi.usedLabel'), {
      used,
      bushels: core.bushels
    });
    leftEl.textContent = format(t('hammurabi.leftLabel'), { left });
    if (core.phase !== 'playing') {
      errorEl.textContent = '';
      nextButton.disabled = true;
      return;
    }
    const check = Core.validate(core, values);
    if (check.ok) {
      errorEl.textContent = '';
      nextButton.disabled = false;
    } else {
      errorEl.textContent = t(`hammurabi.error.${check.error}`);
      nextButton.disabled = true;
    }
  }

  function applySuggestion() {
    const suggestion = Core.suggestion(state.core);
    buyInput.value = String(suggestion.buy);
    sellInput.value = String(suggestion.sell);
    feedInput.value = String(suggestion.feed);
    seedInput.value = String(suggestion.seed);
    updateBudget();
  }

  function startReign() {
    state.core = Core.create();
    Core.start(state.core);
    state.overlayShown = false;
    state.reportYear = null;
    state.reportEvents = [];
    updateHUD();
    applySuggestion();
    renderReport();
    renderOverlay();
    draw();
  }

  function submitYear() {
    if (state.core.phase !== 'playing') {
      return;
    }
    const year = state.core.year;
    const result = Core.submitYear(state.core, readAllocation());
    if (!result.ok) {
      errorEl.textContent = t(`hammurabi.error.${result.error}`);
      return;
    }
    state.reportYear = year;
    state.reportEvents = state.core.lastReport;
    if (state.core.phase === 'finished' || state.core.phase === 'impeached') {
      syncBest();
      updateHUD();
      updateBudget();
      renderReport();
      renderOverlay();
      draw();
      return;
    }
    updateHUD();
    applySuggestion();
    renderReport();
    renderOverlay();
    draw();
  }

  function drawCity() {
    const core = state.core;
    const W = 900;
    const H = 260;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#f6d365');
    sky.addColorStop(0.55, '#f7e4b3');
    sky.addColorStop(1, '#d7c08f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const sun = ctx.createRadialGradient(760, 58, 8, 760, 58, 90);
    sun.addColorStop(0, 'rgba(255, 250, 205, 0.95)');
    sun.addColorStop(0.45, 'rgba(255, 235, 150, 0.35)');
    sun.addColorStop(1, 'rgba(255, 235, 150, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(650, 0, 220, 180);
    ctx.fillStyle = '#fff2b0';
    ctx.beginPath();
    ctx.arc(760, 58, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#c9a96f';
    ctx.beginPath();
    ctx.moveTo(-40, 210);
    for (let x = -40; x <= W + 40; x += 30) {
      ctx.lineTo(x, 160 + Math.sin(x * 0.01) * 24 + Math.sin(x * 0.026) * 9);
    }
    ctx.lineTo(W + 40, 210);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#a98255';
    ctx.fillRect(0, 210, W, 50);
    ctx.fillStyle = '#5b8f9d';
    ctx.beginPath();
    ctx.moveTo(0, 226);
    for (let x = 0; x <= W; x += 30) {
      ctx.lineTo(x, 226 + Math.sin(x * 0.02) * 4);
    }
    ctx.lineTo(W, 246);
    ctx.lineTo(0, 246);
    ctx.closePath();
    ctx.fill();

    const fieldCount = Math.min(7, Math.max(2, Math.floor(core.acres / 200)));
    for (let index = 0; index < fieldCount; index += 1) {
      ctx.fillStyle = index % 2 === 0 ? '#8fae5c' : '#7d9e4e';
      ctx.fillRect(24 + index * 12, 188 - index * 2, 120, 24);
      ctx.strokeStyle = 'rgba(90, 120, 55, 0.65)';
      ctx.lineWidth = 1;
      for (let row = 0; row < 3; row += 1) {
        ctx.beginPath();
        ctx.moveTo(28 + index * 12, 194 + row * 6 - index * 2);
        ctx.lineTo(140 + index * 12, 194 + row * 6 - index * 2);
        ctx.stroke();
      }
    }

    ctx.fillStyle = '#d8b47a';
    ctx.beginPath();
    ctx.moveTo(410, 204);
    ctx.lineTo(490, 204);
    ctx.lineTo(480, 180);
    ctx.lineTo(420, 180);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c89f66';
    ctx.fillRect(430, 154, 40, 28);
    ctx.fillStyle = '#b98e59';
    ctx.fillRect(438, 132, 24, 24);
    ctx.strokeStyle = 'rgba(90, 60, 30, 0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(430, 154, 40, 28);
    ctx.strokeRect(438, 132, 24, 24);
    ctx.fillStyle = '#6f4b2f';
    ctx.fillRect(446, 190, 8, 14);

    const houses = Math.min(14, Math.max(3, Math.floor(core.population / 9)));
    for (let index = 0; index < houses; index += 1) {
      const x = 500 + (index % 7) * 46;
      const y = 188 - Math.floor(index / 7) * 26;
      ctx.fillStyle = index % 2 === 0 ? '#e0b87b' : '#d2a66b';
      ctx.fillRect(x, y, 26, 18);
      ctx.fillStyle = '#8b5a36';
      ctx.beginPath();
      ctx.moveTo(x - 4, y);
      ctx.lineTo(x + 13, y - 12);
      ctx.lineTo(x + 30, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6a4528';
      ctx.fillRect(x + 10, y + 8, 6, 10);
    }

    const granaryX = 800;
    ctx.fillStyle = '#b98e59';
    ctx.beginPath();
    ctx.roundRect(granaryX - 34, 142, 68, 68, 12);
    ctx.fill();
    ctx.fillStyle = '#3f5b45';
    ctx.fillRect(granaryX - 24, 154, 48, 48);
    const fill = Math.min(1, core.bushels / 6000);
    ctx.fillStyle = '#e0c25e';
    ctx.fillRect(granaryX - 24, 202 - fill * 48, 48, fill * 48);
    ctx.strokeStyle = '#6f4b2f';
    ctx.lineWidth = 2;
    ctx.strokeRect(granaryX - 24, 154, 48, 48);

    ctx.fillStyle = '#7a5637';
    ctx.fillRect(0, 254, W, 6);
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const pixelsW = Math.round(900 * dpr);
    const pixelsH = Math.round(260 * dpr);
    if (canvas.width !== pixelsW || canvas.height !== pixelsH) {
      canvas.width = pixelsW;
      canvas.height = pixelsH;
    }
    draw();
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, 900, 260);
    drawCity();
  }

  [buyInput, sellInput, feedInput, seedInput].forEach((input) => {
    input.addEventListener('input', updateBudget);
  });
  nextButton.addEventListener('click', submitYear);
  newButton.addEventListener('click', startReign);
  overlayNext.addEventListener('click', startReign);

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
      startReign();
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderReport();
    renderOverlay();
    updateBudget();
    draw();
  });

  window.addEventListener('resize', setupCanvas);

  setupCanvas();
  updateHUD();
  updateBudget();
  renderReport();
  renderOverlay();
})();
