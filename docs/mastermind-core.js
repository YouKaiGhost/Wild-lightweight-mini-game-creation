(function () {
  // Mastermind v0.1: fixed four-slot code, ten guesses, exact/near feedback. No DOM.
  const COLORS = [
    { key: 'red', label: 'Red' },
    { key: 'yellow', label: 'Yellow' },
    { key: 'green', label: 'Green' },
    { key: 'blue', label: 'Blue' },
    { key: 'purple', label: 'Purple' },
    { key: 'orange', label: 'Orange' }
  ];
  const SLOTS = 4;
  const MAX_GUESSES = 10;

  function create(secret) {
    const code = Array.isArray(secret) && secret.length === SLOTS
      ? secret.map((value) => Math.max(0, Math.min(COLORS.length - 1, Number(value))))
      : Array.from({ length: SLOTS }, () => Math.floor(Math.random() * COLORS.length));
    return {
      secret: code,
      guesses: [],
      current: [],
      phase: 'playing'
    };
  }

  function scoreGuess(guess, secret) {
    let exact = 0;
    const secretCounts = Array(COLORS.length).fill(0);
    const guessCounts = Array(COLORS.length).fill(0);
    for (let index = 0; index < SLOTS; index += 1) {
      if (guess[index] === secret[index]) {
        exact += 1;
      } else {
        secretCounts[secret[index]] += 1;
        guessCounts[guess[index]] += 1;
      }
    }
    let near = 0;
    for (let index = 0; index < COLORS.length; index += 1) {
      near += Math.min(secretCounts[index], guessCounts[index]);
    }
    return { exact, near };
  }

  function addColor(state, color) {
    const value = Number(color);
    if (state.phase !== 'playing' || state.current.length >= SLOTS) {
      return false;
    }
    if (!Number.isInteger(value) || value < 0 || value >= COLORS.length) {
      return false;
    }
    state.current.push(value);
    return true;
  }

  function removeLast(state) {
    if (state.phase !== 'playing' || state.current.length === 0) {
      return false;
    }
    state.current.pop();
    return true;
  }

  function submit(state) {
    if (state.phase !== 'playing' || state.current.length !== SLOTS) {
      return null;
    }
    const guess = state.current.slice();
    const feedback = scoreGuess(guess, state.secret);
    state.guesses.push({ guess, exact: feedback.exact, near: feedback.near });
    state.current = [];
    if (feedback.exact === SLOTS) {
      state.phase = 'won';
    } else if (state.guesses.length >= MAX_GUESSES) {
      state.phase = 'lost';
    }
    return {
      guess,
      exact: feedback.exact,
      near: feedback.near,
      phase: state.phase
    };
  }

  function reset(state) {
    return create(state.secret);
  }

  function colorName(index) {
    return COLORS[index] ? COLORS[index].label : '';
  }

  window.MastermindCore = {
    COLORS,
    SLOTS,
    MAX_GUESSES,
    create,
    scoreGuess,
    addColor,
    removeLast,
    submit,
    reset,
    colorName
  };
})();
