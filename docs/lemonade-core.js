(function () {
  // Lemonade Stand v0.1: ten days of price, stock, weather, and one transaction per day. No DOM.
  const DAYS = 10;
  const START_CASH = 2000;
  const COST_PER_CUP = 12;
  const MAX_CUPS = 100;
  const BASE_DEMAND = 48;

  const WEATHERS = [
    { key: 'hot', factor: 1.5, weight: 0.18 },
    { key: 'sunny', factor: 1.2, weight: 0.42 },
    { key: 'cloudy', factor: 0.9, weight: 0.28 },
    { key: 'rainy', factor: 0.55, weight: 0.12 }
  ];

  function weatherByKey(key) {
    return WEATHERS.find((weather) => weather.key === key) || WEATHERS[1];
  }

  function randomWeather() {
    const roll = Math.random();
    let total = 0;
    for (let index = 0; index < WEATHERS.length; index += 1) {
      total += WEATHERS[index].weight;
      if (roll <= total) {
        return { ...WEATHERS[index] };
      }
    }
    return { ...WEATHERS[WEATHERS.length - 1] };
  }

  function create(weatherKey) {
    return {
      day: 1,
      cash: START_CASH,
      weather: weatherKey ? weatherByKey(weatherKey) : randomWeather(),
      phase: 'deciding',
      history: [],
      totalSold: 0,
      totalProfit: 0,
      lastResult: null
    };
  }

  function maxCups(state) {
    return Math.min(MAX_CUPS, Math.max(0, Math.floor(state.cash / COST_PER_CUP)));
  }

  function priceFactor(price) {
    return Math.max(0.15, 1.25 - (price / 100) * 0.55);
  }

  function demandFor(state, price) {
    const noise = 0.85 + Math.random() * 0.3;
    return Math.max(
      0,
      Math.round(BASE_DEMAND * state.weather.factor * priceFactor(price) * noise)
    );
  }

  function sell(state, price, cups) {
    if (state.phase !== 'deciding') {
      return null;
    }
    const safePrice = Math.max(25, Math.min(200, Math.round(Number(price) || 0)));
    const safeCups = Math.max(0, Math.min(maxCups(state), Math.floor(Number(cups) || 0)));
    const cost = safeCups * COST_PER_CUP;
    const demand = demandFor(state, safePrice);
    const sold = Math.min(safeCups, demand);
    const revenue = sold * safePrice;
    const profit = revenue - cost;
    const day = state.day;
    const weather = { ...state.weather };

    state.cash += profit;
    state.totalSold += sold;
    state.totalProfit += profit;
    state.lastResult = {
      day,
      weather,
      price: safePrice,
      made: safeCups,
      demand,
      sold,
      revenue,
      cost,
      profit,
      cash: state.cash
    };
    state.history.push(state.lastResult);

    if (state.day >= DAYS) {
      state.phase = 'over';
    } else {
      state.day += 1;
      state.weather = randomWeather();
    }
    return state.lastResult;
  }

  window.LemonadeCore = {
    DAYS,
    START_CASH,
    COST_PER_CUP,
    MAX_CUPS,
    BASE_DEMAND,
    WEATHERS,
    create,
    sell,
    maxCups,
    demandFor,
    priceFactor,
    weatherByKey
  };
})();
