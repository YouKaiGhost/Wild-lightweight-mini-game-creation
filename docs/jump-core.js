(function () {
  // Jump core v0.1: endless platform generation and landing checks. No DOM.
  const MIN_JUMP = 58;
  const MAX_JUMP = 300;
  const PERFECT = 12;
  const PALETTE = [
    { top: '#f7f1e3', left: '#d9cdb6', right: '#b9ab91' },
    { top: '#f4b183', left: '#d18a5f', right: '#a96b48' },
    { top: '#c7f36b', left: '#9bc84a', right: '#7ba13a' },
    { top: '#f6d365', left: '#d4ac41', right: '#ad872f' },
    { top: '#8fd3c7', left: '#63a99e', right: '#4b887f' },
    { top: '#e8a0bf', left: '#c07a97', right: '#9c5c77' }
  ];

  function between(min, max) {
    return min + Math.random() * (max - min);
  }

  function makePlatform(u, halfLength, halfWidth, color) {
    return { u, halfLength, halfWidth, color };
  }

  function addNext(run) {
    const current = run.platforms[run.currentIndex];
    const halfLength = between(44, 64);
    const halfWidth = between(52, 70);
    const gap = between(42, 126);
    const distance = current.halfLength + halfLength + gap;
    let color = Math.floor(Math.random() * PALETTE.length);
    if (color === current.color) {
      color = (color + 1) % PALETTE.length;
    }
    const platform = makePlatform(current.u + distance, halfLength, halfWidth, color);
    run.platforms.push(platform);
    return platform;
  }

  function createRun() {
    const previous = makePlatform(-250, 52, 58, 4);
    const first = makePlatform(0, 58, 64, 0);
    const run = {
      platforms: [previous, first],
      currentIndex: 1,
      playerU: 0,
      score: 0,
      perfects: 0
    };
    addNext(run);
    return run;
  }

  function nextPlatform(run) {
    return run.platforms[run.currentIndex + 1] || null;
  }

  function chargeDistance(charge) {
    const clamped = Math.max(0, Math.min(1, charge));
    return MIN_JUMP + (MAX_JUMP - MIN_JUMP) * clamped;
  }

  function attemptJump(run, distance) {
    const next = nextPlatform(run);
    if (!next) {
      return { success: false, perfect: false, reason: 'none', target: 0, diff: 0 };
    }
    const target = next.u - run.playerU;
    const diff = distance - target;
    const success = Math.abs(diff) <= next.halfLength;
    return {
      success,
      perfect: success && Math.abs(diff) <= PERFECT,
      reason: success ? 'land' : (diff < 0 ? 'short' : 'far'),
      target,
      diff,
      next,
      distance
    };
  }

  function commitLanding(run, perfect) {
    const next = nextPlatform(run);
    if (!next) {
      return null;
    }
    run.currentIndex += 1;
    run.playerU = next.u;
    run.score += perfect ? 2 : 1;
    if (perfect) {
      run.perfects += 1;
    }
    addNext(run);
    return next;
  }

  window.JumpCore = {
    MIN_JUMP,
    MAX_JUMP,
    PERFECT,
    PALETTE,
    createRun,
    nextPlatform,
    chargeDistance,
    attemptJump,
    commitLanding
  };
})();
