(function () {
  const Core = window.LemonadeCore;
  if (!Core) {
    return;
  }

  const scene = document.getElementById('lemonade-scene');
  if (!scene) {
    return;
  }

  const overlay = document.getElementById('lemonade-overlay');
  const overlayTitle = document.getElementById('lemonade-overlay-title');
  const overlayText = document.getElementById('lemonade-overlay-text');
  const overlayNew = document.getElementById('lemonade-overlay-new');
  const statusDot = document.getElementById('lemonade-status-dot');
  const statusText = document.getElementById('lemonade-status-text');
  const bestEl = document.getElementById('lemonade-best');
  const cashEl = document.getElementById('lemonade-cash');
  const dayEl = document.getElementById('lemonade-day');
  const soldEl = document.getElementById('lemonade-sold');
  const weatherCard = document.getElementById('lemonade-weather-card');
  const weatherIcon = document.getElementById('lemonade-weather-icon');
  const weatherEl = document.getElementById('lemonade-weather');
  const demandEl = document.getElementById('lemonade-demand');
  const sceneDay = document.getElementById('lemonade-scene-day');
  const scenePrice = document.getElementById('lemonade-scene-price');
  const priceInput = document.getElementById('lemonade-price');
  const cupsInput = document.getElementById('lemonade-cups');
  const priceValue = document.getElementById('lemonade-price-value');
  const cupsValue = document.getElementById('lemonade-cups-value');
  const costEl = document.getElementById('lemonade-cost');
  const maxEl = document.getElementById('lemonade-max');
  const sellButton = document.getElementById('lemonade-sell');
  const resultEl = document.getElementById('lemonade-result');
  const resultTitle = document.getElementById('lemonade-result-title');
  const resultText = document.getElementById('lemonade-result-text');
  const newButton = document.getElementById('lemonade-new');

  const STORAGE_KEY = 'wlmg-lemonade-best';
  const WEATHER_ICONS = {
    hot: '☀',
    sunny: '☀',
    cloudy: '☁',
    rainy: '☂'
  };
  const WEATHER_KEYS = {
    hot: 'lemonade.weatherHot',
    sunny: 'lemonade.weatherSunny',
    cloudy: 'lemonade.weatherCloudy',
    rainy: 'lemonade.weatherRainy'
  };
  const DEMAND_KEYS = {
    hot: 'lemonade.demandHigh',
    sunny: 'lemonade.demandGood',
    cloudy: 'lemonade.demandMild',
    rainy: 'lemonade.demandLow'
  };

  const state = {
    core: Core.create('sunny'),
    best: loadBest(),
    price: 75,
    cups: 30,
    newBest: false,
    overlayShown: false
  };

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function money(cents) {
    const amount = Math.abs(Math.round(cents));
    return `${cents < 0 ? '-' : ''}$${(amount / 100).toFixed(2)}`;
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

  function statusMessage() {
    if (state.core.phase === 'over') {
      return t('lemonade.overStatus');
    }
    return format(t('lemonade.decidingStatus'), {
      day: state.core.day,
      total: Core.DAYS
    });
  }

  function updateControls() {
    const maxCups = Core.maxCups(state.core);
    if (state.cups > maxCups) {
      state.cups = maxCups;
    }
    cupsInput.max = String(maxCups);
    cupsInput.value = String(state.cups);
    priceInput.value = String(state.price);
    priceValue.textContent = money(state.price);
    cupsValue.textContent = String(state.cups);
    scenePrice.textContent = money(state.price);
    costEl.textContent = format(t('lemonade.supplies'), {
      cost: money(state.cups * Core.COST_PER_CUP)
    });
    maxEl.textContent = format(t('lemonade.maxCups'), { max: maxCups });
    priceInput.disabled = state.core.phase === 'over';
    cupsInput.disabled = state.core.phase === 'over';
    sellButton.disabled = state.core.phase === 'over';
  }

  function renderWeather() {
    const weather = state.core.weather;
    const key = weather.key;
    scene.className = `lemonade-scene weather-${key}`;
    weatherCard.className = `lemonade-weather-card weather-${key}`;
    weatherIcon.textContent = WEATHER_ICONS[key] || '☀';
    weatherEl.textContent = t(WEATHER_KEYS[key]);
    demandEl.textContent = t(DEMAND_KEYS[key]);
    sceneDay.textContent = String(state.core.day);
  }

  function renderResult() {
    const result = state.core.lastResult;
    if (!result) {
      resultEl.classList.add('is-hidden');
      return;
    }
    resultTitle.textContent = format(t('lemonade.resultTitle'), { day: result.day });
    resultText.textContent = format(t('lemonade.resultText'), {
      sold: result.sold,
      made: result.made,
      profit: money(result.profit),
      cash: money(result.cash)
    });
    resultEl.classList.remove('is-hidden');
  }

  function renderOverlay() {
    if (state.core.phase !== 'over') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }

    overlayTitle.textContent = state.newBest ? t('lemonade.newBestTitle') : t('lemonade.overTitle');
    overlayText.textContent = format(
      t(state.newBest ? 'lemonade.newBestText' : 'lemonade.overText'),
      {
        cash: money(state.core.cash),
        sold: state.core.totalSold,
        best: state.best === null ? '—' : money(state.best)
      }
    );
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNew.focus({ preventScroll: true });
    }
  }

  function renderHUD() {
    cashEl.textContent = money(state.core.cash);
    dayEl.textContent = `${Math.min(state.core.day, Core.DAYS)} / ${Core.DAYS}`;
    soldEl.textContent = String(state.core.totalSold);
    bestEl.textContent = format(t('lemonade.bestLine'), {
      best: state.best === null ? '—' : money(state.best)
    });
    statusDot.className = `lemonade-status-dot ${state.core.phase}`;
    statusText.textContent = statusMessage();
    renderWeather();
    updateControls();
    renderResult();
  }

  function render() {
    renderHUD();
    renderOverlay();
  }

  function sellDay() {
    if (state.core.phase !== 'deciding') {
      return;
    }
    const result = Core.sell(state.core, state.price, state.cups);
    if (!result) {
      return;
    }
    if (state.core.phase === 'over') {
      if (state.best === null || state.core.cash > state.best) {
        state.best = state.core.cash;
        state.newBest = true;
        saveBest();
      }
    }
    render();
    if (state.core.phase !== 'over') {
      sellButton.focus({ preventScroll: true });
    }
  }

  function newGame() {
    state.core = Core.create('sunny');
    state.price = 75;
    state.cups = 30;
    state.newBest = false;
    state.overlayShown = false;
    render();
    priceInput.focus({ preventScroll: true });
  }

  function onPriceInput() {
    state.price = Math.max(25, Math.min(200, Number(priceInput.value)));
    updateControls();
  }

  function onCupsInput() {
    state.cups = Math.max(0, Math.min(Core.maxCups(state.core), Number(cupsInput.value)));
    updateControls();
  }

  priceInput.addEventListener('input', onPriceInput);
  cupsInput.addEventListener('input', onCupsInput);
  sellButton.addEventListener('click', sellDay);
  newButton.addEventListener('click', newGame);
  overlayNew.addEventListener('click', newGame);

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

  document.addEventListener('languagechange', render);

  render();
})();
