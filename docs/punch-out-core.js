(function () {
  // Punch-Out!! v0.1: read the tell, dodge the right way, and punch the opening. No DOM.
  const MAX_HEALTH = 100;
  const PUNCH_DAMAGE = 16;
  const HIT_DAMAGE = 12;
  const TELL_TIME = 0.8;
  const COUNTER_TIME = 0.9;
  const RECOVER_TIME = 0.5;
  const IDLE_MIN = 0.55;
  const IDLE_MAX = 1.0;
  const ATTACKS = ['left', 'right', 'uppercut'];
  const DEFENSES = ['left', 'right', 'duck'];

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
    return {
      seed: Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0),
      phase: 'ready',
      playerHealth: MAX_HEALTH,
      opponentHealth: MAX_HEALTH,
      opponentState: 'idle',
      timer: 0,
      tellType: '',
      defense: '',
      lastAttack: '',
      rng: makeRng(Number.isFinite(seed) ? seed >>> 0 : (Date.now() >>> 0))
    };
  }

  function startMatch(state) {
    state.phase = 'playing';
    state.playerHealth = MAX_HEALTH;
    state.opponentHealth = MAX_HEALTH;
    state.opponentState = 'idle';
    state.timer = 0.8;
    state.tellType = '';
    state.defense = '';
    state.lastAttack = '';
    return { ok: true, events: [{ type: 'start' }] };
  }

  function defenseFor(attack) {
    if (attack === 'left') {
      return 'right';
    }
    if (attack === 'right') {
      return 'left';
    }
    if (attack === 'uppercut') {
      return 'duck';
    }
    return '';
  }

  function chooseAttack(state) {
    const options = ATTACKS.filter((attack) => attack !== state.lastAttack);
    const attack = options[Math.floor(state.rng() * options.length)];
    state.lastAttack = attack;
    return attack;
  }

  function defend(state, type) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.opponentState !== 'tell') {
      return { ok: false, error: 'noTell', events: [] };
    }
    if (state.defense) {
      return { ok: false, error: 'already', events: [] };
    }
    if (!DEFENSES.includes(type)) {
      return { ok: false, error: 'type', events: [] };
    }
    state.defense = type;
    return { ok: true, events: [{ type: 'defend', defense: type }] };
  }

  function punch(state) {
    if (state.phase !== 'playing') {
      return { ok: false, error: 'over', events: [] };
    }
    if (state.opponentState !== 'stunned') {
      return { ok: false, error: 'noOpening', events: [] };
    }
    state.opponentHealth = Math.max(0, state.opponentHealth - PUNCH_DAMAGE);
    state.opponentState = 'recover';
    state.timer = RECOVER_TIME;
    state.defense = '';
    const events = [{
      type: 'hitOpponent',
      damage: PUNCH_DAMAGE,
      opponentHealth: state.opponentHealth
    }];
    if (state.opponentHealth <= 0) {
      state.phase = 'won';
      events.push({ type: 'win', opponentHealth: state.opponentHealth });
    }
    return { ok: true, events, phase: state.phase };
  }

  function update(state, dt) {
    const events = [];
    if (state.phase !== 'playing') {
      return { events, phase: state.phase };
    }
    const step = Math.min(dt, 0.05);
    state.timer -= step;
    if (state.timer > 0) {
      return { events, phase: state.phase, state: state.opponentState };
    }

    if (state.opponentState === 'idle') {
      state.tellType = chooseAttack(state);
      state.opponentState = 'tell';
      state.timer = TELL_TIME;
      state.defense = '';
      events.push({ type: 'tell', attack: state.tellType, defense: defenseFor(state.tellType) });
    } else if (state.opponentState === 'tell') {
      const required = defenseFor(state.tellType);
      if (state.defense === required) {
        state.opponentState = 'stunned';
        state.timer = COUNTER_TIME;
        state.defense = '';
        events.push({ type: 'counterOpen', attack: state.tellType });
      } else {
        state.playerHealth = Math.max(0, state.playerHealth - HIT_DAMAGE);
        state.opponentState = 'recover';
        state.timer = RECOVER_TIME;
        state.defense = '';
        events.push({
          type: 'hitPlayer',
          damage: HIT_DAMAGE,
          playerHealth: state.playerHealth
        });
        if (state.playerHealth <= 0) {
          state.phase = 'lost';
          events.push({ type: 'lose', playerHealth: state.playerHealth });
        }
      }
    } else if (state.opponentState === 'stunned') {
      state.opponentState = 'recover';
      state.timer = RECOVER_TIME;
      events.push({ type: 'counterMissed' });
    } else if (state.opponentState === 'recover') {
      state.opponentState = 'idle';
      state.timer = IDLE_MIN + state.rng() * (IDLE_MAX - IDLE_MIN);
      events.push({ type: 'idle' });
    }

    return { events, phase: state.phase, state: state.opponentState };
  }

  function counts(state) {
    return {
      phase: state.phase,
      playerHealth: state.playerHealth,
      opponentHealth: state.opponentHealth,
      opponentState: state.opponentState,
      timer: state.timer,
      tellType: state.tellType,
      defense: state.defense,
      required: state.opponentState === 'tell' ? defenseFor(state.tellType) : '',
      canDefend: state.phase === 'playing' && state.opponentState === 'tell' && !state.defense,
      canPunch: state.phase === 'playing' && state.opponentState === 'stunned',
      maxHealth: MAX_HEALTH
    };
  }

  window.PunchOutCore = {
    MAX_HEALTH,
    PUNCH_DAMAGE,
    HIT_DAMAGE,
    TELL_TIME,
    COUNTER_TIME,
    RECOVER_TIME,
    ATTACKS,
    DEFENSES,
    create,
    startMatch,
    defend,
    punch,
    update,
    counts,
    defenseFor
  };
})();
