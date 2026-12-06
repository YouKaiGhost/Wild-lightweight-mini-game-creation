(function () {
  // Hammurabi v0.1: ten years of land, food, seed, harvest, and royal survival. No DOM.
  const YEARS = 10;
  const POPULATION = 100;
  const ACRES = 1000;
  const BUSHELS = 2800;
  const FOOD_PER_PERSON = 20;
  const GROWTH_RATE = 0.05;

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    return {
      seed: actualSeed,
      phase: 'ready',
      year: 1,
      population: POPULATION,
      acres: ACRES,
      bushels: BUSHELS,
      landPrice: 20,
      score: 0,
      lastReport: [],
      rng: makeRng(actualSeed)
    };
  }

  function start(state) {
    state.phase = 'playing';
    state.year = 1;
    state.population = POPULATION;
    state.acres = ACRES;
    state.bushels = BUSHELS;
    state.score = 0;
    state.lastReport = [];
    state.rng = makeRng(state.seed);
    state.landPrice = 17 + Math.floor(state.rng() * 10);
    return { ok: true, events: [{ type: 'start' }] };
  }

  function scoreFor(state) {
    return state.population + Math.floor(state.acres / 10) + Math.floor(state.bushels / 100);
  }

  function suggestion(state) {
    const need = state.population * FOOD_PER_PERSON;
    let bushels = state.bushels;
    let sell = 0;
    if (bushels < need && state.acres > 0) {
      sell = Math.min(state.acres, Math.ceil((need - bushels) / state.landPrice));
      bushels += sell * state.landPrice;
    }
    const feed = Math.min(need, bushels);
    const seed = Math.max(0, Math.min(state.acres - sell, bushels - feed));
    return {
      buy: 0,
      sell,
      feed,
      seed
    };
  }

  function validate(state, allocation) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'phase' };
    }
    const buy = Number(allocation.buy || 0);
    const sell = Number(allocation.sell || 0);
    const feed = Number(allocation.feed || 0);
    const seed = Number(allocation.seed || 0);
    if (![buy, sell, feed, seed].every((value) => Number.isInteger(value) && value >= 0)) {
      return { ok: false, error: 'integer' };
    }
    if (buy > 0 && sell > 0) {
      return { ok: false, error: 'both' };
    }
    if (buy * state.landPrice > state.bushels) {
      return { ok: false, error: 'buyCost' };
    }
    if (sell > state.acres) {
      return { ok: false, error: 'sellAcres' };
    }
    const acresAfter = state.acres + buy - sell;
    if (seed > acresAfter) {
      return { ok: false, error: 'seedAcres' };
    }
    const bushelsAfterLand = state.bushels - buy * state.landPrice + sell * state.landPrice;
    if (feed + seed > bushelsAfterLand) {
      return { ok: false, error: 'budget' };
    }
    return {
      ok: true,
      values: { buy, sell, feed, seed }
    };
  }

  function submitYear(state, allocation) {
    const check = validate(state, allocation);
    if (!check.ok) {
      return { ok: false, error: check.error, events: [] };
    }
    const { buy, sell, feed, seed } = check.values;
    const events = [];
    const year = state.year;
    state.acres = state.acres + buy - sell;
    state.bushels = state.bushels - buy * state.landPrice + sell * state.landPrice;
    state.bushels -= feed + seed;

    const yieldPerAcre = 1 + Math.floor(state.rng() * 6);
    const harvest = seed * yieldPerAcre;
    const rats = Math.floor(harvest * state.rng() * 0.25);
    state.bushels += harvest - rats;
    events.push({ type: 'harvest', harvest, seed, yield: yieldPerAcre });
    events.push({ type: 'rats', amount: rats });

    const peopleBefore = state.population;
    if (feed >= peopleBefore * FOOD_PER_PERSON) {
      const births = Math.floor(peopleBefore * GROWTH_RATE);
      state.population += births;
      events.push({ type: 'births', count: births });
    } else {
      const shortfall = peopleBefore * FOOD_PER_PERSON - feed;
      const starved = Math.min(peopleBefore, Math.ceil(shortfall / FOOD_PER_PERSON));
      state.population -= starved;
      events.push({ type: 'starvation', count: starved });
      if (state.population <= 0 || starved > peopleBefore * 0.45) {
        state.phase = 'impeached';
        state.score = scoreFor(state);
        events.push({
          type: 'impeached',
          score: state.score,
          year
        });
        state.lastReport = events;
        return { ok: true, events, phase: state.phase };
      }
    }

    state.year += 1;
    if (state.year > YEARS) {
      state.phase = 'finished';
      state.score = scoreFor(state);
      events.push({
        type: 'finished',
        score: state.score,
        years: YEARS
      });
    } else {
      state.landPrice = 17 + Math.floor(state.rng() * 10);
    }
    state.lastReport = events;
    return { ok: true, events, phase: state.phase };
  }

  function counts(state) {
    return {
      phase: state.phase,
      year: state.year,
      years: YEARS,
      population: state.population,
      acres: state.acres,
      bushels: state.bushels,
      landPrice: state.landPrice,
      score: state.score,
      foodPerPerson: FOOD_PER_PERSON,
      suggestion: suggestion(state)
    };
  }

  window.HammurabiCore = {
    YEARS,
    POPULATION,
    ACRES,
    BUSHELS,
    FOOD_PER_PERSON,
    GROWTH_RATE,
    create,
    start,
    validate,
    submitYear,
    suggestion,
    scoreFor,
    counts
  };
})();
