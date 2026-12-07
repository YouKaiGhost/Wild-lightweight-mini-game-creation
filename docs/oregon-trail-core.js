(function () {
  // Oregon Trail v0.1: a small resource journey with pace, rations, events, and choices.
  const TOTAL_MILES = 2000;
  const MAX_DAYS = 130;
  const PARTY = 5;
  const START_FOOD = 700;
  const START_HEALTH = 100;
  const PACES = {
    slow: { miles: 16, health: 1, key: 'oregon.pace.slow' },
    steady: { miles: 20, health: 0, key: 'oregon.pace.steady' },
    fast: { miles: 26, health: -2, key: 'oregon.pace.fast' }
  };
  const RATIONS = {
    meager: { lbs: 1.4, health: -3, key: 'oregon.ration.meager' },
    normal: { lbs: 1.8, health: 0, key: 'oregon.ration.normal' },
    filling: { lbs: 2.4, health: 2, key: 'oregon.ration.filling' }
  };

  const EVENTS = [
    {
      id: 'river',
      titleKey: 'oregon.event.riverTitle',
      textKey: 'oregon.event.riverText',
      options: [
        { id: 'ford', labelKey: 'oregon.event.riverFord', resultKey: 'oregon.event.riverFordResult', effects: { health: -10, food: -20, days: 1 } },
        { id: 'wait', labelKey: 'oregon.event.riverWait', resultKey: 'oregon.event.riverWaitResult', effects: { days: 3, food: -25, health: 2 } },
        { id: 'caulk', labelKey: 'oregon.event.riverCaulk', resultKey: 'oregon.event.riverCaulkResult', effects: { days: 2, food: -10, health: -2 } }
      ]
    },
    {
      id: 'storm',
      titleKey: 'oregon.event.stormTitle',
      textKey: 'oregon.event.stormText',
      options: [
        { id: 'shelter', labelKey: 'oregon.event.stormShelter', resultKey: 'oregon.event.stormShelterResult', effects: { days: 2, food: -12, health: 2 } },
        { id: 'push', labelKey: 'oregon.event.stormPush', resultKey: 'oregon.event.stormPushResult', effects: { health: -12, miles: 8, food: -5 } }
      ]
    },
    {
      id: 'illness',
      titleKey: 'oregon.event.illnessTitle',
      textKey: 'oregon.event.illnessText',
      options: [
        { id: 'rest', labelKey: 'oregon.event.illnessRest', resultKey: 'oregon.event.illnessRestResult', effects: { days: 2, health: 12, food: -20 } },
        { id: 'push', labelKey: 'oregon.event.illnessPush', resultKey: 'oregon.event.illnessPushResult', effects: { health: -16, days: 1 } }
      ]
    },
    {
      id: 'wagon',
      titleKey: 'oregon.event.wagonTitle',
      textKey: 'oregon.event.wagonText',
      options: [
        { id: 'repair', labelKey: 'oregon.event.wagonRepair', resultKey: 'oregon.event.wagonRepairResult', effects: { days: 2, food: -15, health: -2 } },
        { id: 'abandon', labelKey: 'oregon.event.wagonAbandon', resultKey: 'oregon.event.wagonAbandonResult', effects: { food: -60, health: -5, days: 1 } }
      ]
    },
    {
      id: 'wildlife',
      titleKey: 'oregon.event.wildlifeTitle',
      textKey: 'oregon.event.wildlifeText',
      options: [
        { id: 'hunt', labelKey: 'oregon.event.wildlifeHunt', resultKey: 'oregon.event.wildlifeHuntResult', effects: { food: 70, health: -4, days: 1 } },
        { id: 'scare', labelKey: 'oregon.event.wildlifeScare', resultKey: 'oregon.event.wildlifeScareResult', effects: { days: 1, health: 1 } }
      ]
    },
    {
      id: 'traveler',
      titleKey: 'oregon.event.travelerTitle',
      textKey: 'oregon.event.travelerText',
      options: [
        { id: 'share', labelKey: 'oregon.event.travelerShare', resultKey: 'oregon.event.travelerShareResult', effects: { food: -35, health: 6 } },
        { id: 'pass', labelKey: 'oregon.event.travelerPass', resultKey: 'oregon.event.travelerPassResult', effects: { days: 1 } }
      ]
    }
  ];

  function makeRng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let result = Math.imul(value ^ (value >>> 15), 1 | value);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function scoreFor(state, won) {
    const base = Math.round(state.distance) + Math.max(0, state.health) * 10 + Math.floor(state.food / 2);
    return won ? base + 5000 + Math.max(0, MAX_DAYS - state.days) * 10 : base;
  }

  function create(seed) {
    const actualSeed = Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0);
    return {
      seed: actualSeed,
      rng: makeRng(actualSeed),
      phase: 'ready',
      time: 0,
      distance: 0,
      days: 0,
      food: START_FOOD,
      health: START_HEALTH,
      pace: 'steady',
      rations: 'normal',
      score: 0,
      pendingEvent: null,
      log: [],
      lossReason: '',
      won: false
    };
  }

  function start(state) {
    state.rng = makeRng(state.seed);
    state.phase = 'playing';
    state.time = 0;
    state.distance = 0;
    state.days = 0;
    state.food = START_FOOD;
    state.health = START_HEALTH;
    state.pace = 'steady';
    state.rations = 'normal';
    state.score = 0;
    state.pendingEvent = null;
    state.log = [{ key: 'oregon.log.start' }];
    state.lossReason = '';
    state.won = false;
    return [{ type: 'start' }];
  }

  function setPace(state, pace) {
    if (state.phase !== 'playing' || !PACES[pace]) {
      return false;
    }
    state.pace = pace;
    return true;
  }

  function setRations(state, rations) {
    if (state.phase !== 'playing' || !RATIONS[rations]) {
      return false;
    }
    state.rations = rations;
    return true;
  }

  function pushLog(state, key, values) {
    state.log.push({ key, values: values || {} });
    if (state.log.length > 8) {
      state.log.shift();
    }
  }

  function consumeFood(state) {
    const needed = PARTY * RATIONS[state.rations].lbs;
    const eaten = Math.min(state.food, needed);
    state.food -= eaten;
    if (eaten < needed) {
      state.health -= 12;
      pushLog(state, 'oregon.log.hungry');
    }
    return eaten;
  }

  function checkOutcome(state, events) {
    if (state.health <= 0) {
      state.phase = 'lost';
      state.lossReason = 'health';
      state.score = scoreFor(state, false);
      events.push({ type: 'lost', score: state.score });
      return true;
    }
    if (state.distance >= TOTAL_MILES) {
      state.phase = 'won';
      state.won = true;
      state.score = scoreFor(state, true);
      events.push({ type: 'won', score: state.score });
      return true;
    }
    if (state.days >= MAX_DAYS) {
      state.phase = 'lost';
      state.lossReason = 'days';
      state.score = scoreFor(state, false);
      events.push({ type: 'lost', score: state.score });
      return true;
    }
    return false;
  }

  function clampStats(state) {
    state.health = Math.min(100, state.health);
    state.food = Math.max(0, state.food);
    state.distance = Math.min(TOTAL_MILES, state.distance);
  }

  function chooseEvent(state, optionId) {
    if (state.phase !== 'event' || !state.pendingEvent) {
      return { ok: false, error: 'phase', events: [] };
    }
    const option = state.pendingEvent.options.find((candidate) => candidate.id === optionId);
    if (!option) {
      return { ok: false, error: 'option', events: [] };
    }
    const effects = option.effects || {};
    state.health += effects.health || 0;
    state.food += effects.food || 0;
    state.days += effects.days || 0;
    state.distance += effects.miles || 0;
    clampStats(state);
    pushLog(state, option.resultKey);
    state.pendingEvent = null;
    state.phase = 'playing';
    const events = [{ type: 'choice', option: optionId }];
    checkOutcome(state, events);
    return { ok: true, events };
  }

  function maybeStartEvent(state, events) {
    if (state.rng() >= 0.28) {
      return false;
    }
    const template = EVENTS[Math.floor(state.rng() * EVENTS.length)];
    state.pendingEvent = {
      id: template.id,
      titleKey: template.titleKey,
      textKey: template.textKey,
      options: template.options.map((option) => ({ ...option }))
    };
    state.phase = 'event';
    events.push({ type: 'event', eventId: template.id });
    return true;
  }

  function travel(state) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'phase', events: [] };
    }
    const events = [];
    state.days += 1;
    consumeFood(state);
    const pace = PACES[state.pace];
    const ration = RATIONS[state.rations];
    const miles = pace.miles + Math.floor(state.rng() * 7) - 3;
    state.distance += miles;
    state.health += pace.health + ration.health;
    clampStats(state);
    pushLog(state, 'oregon.log.travel', { miles, days: state.days });
    events.push({ type: 'travel', miles });
    if (checkOutcome(state, events)) {
      return { ok: true, events };
    }
    if (!maybeStartEvent(state, events)) {
      events.push({ type: 'day' });
    }
    return { ok: true, events };
  }

  function rest(state) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'phase', events: [] };
    }
    const events = [];
    state.days += 1;
    consumeFood(state);
    state.health += 8 + RATIONS[state.rations].health;
    clampStats(state);
    pushLog(state, 'oregon.log.rest');
    events.push({ type: 'rest' });
    checkOutcome(state, events);
    return { ok: true, events };
  }

  function hunt(state) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'phase', events: [] };
    }
    const events = [];
    state.days += 1;
    consumeFood(state);
    const gained = 50 + Math.floor(state.rng() * 41);
    state.food += gained;
    state.health -= 2;
    clampStats(state);
    pushLog(state, 'oregon.log.hunt', { food: gained });
    events.push({ type: 'hunt', food: gained });
    checkOutcome(state, events);
    return { ok: true, events };
  }

  function counts(state) {
    return {
      phase: state.phase,
      time: state.time,
      distance: state.distance,
      days: state.days,
      maxDays: MAX_DAYS,
      food: state.food,
      health: state.health,
      pace: state.pace,
      rations: state.rations,
      score: state.score,
      pendingEvent: state.pendingEvent ? {
        ...state.pendingEvent,
        options: state.pendingEvent.options.map((option) => ({ ...option }))
      } : null,
      log: state.log.map((entry) => ({ ...entry, values: entry.values ? { ...entry.values } : {} })),
      lossReason: state.lossReason,
      won: state.won
    };
  }

  window.OregonTrailCore = {
    TOTAL_MILES,
    MAX_DAYS,
    PARTY,
    START_FOOD,
    START_HEALTH,
    PACES,
    RATIONS,
    EVENTS,
    create,
    start,
    setPace,
    setRations,
    travel,
    rest,
    hunt,
    chooseEvent,
    counts,
    scoreFor
  };
})();
