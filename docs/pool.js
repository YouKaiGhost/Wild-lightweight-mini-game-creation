(function () {
  const Core = window.PoolCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('pool-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('pool-overlay');
  const overlayTitle = document.getElementById('pool-overlay-title');
  const overlayText = document.getElementById('pool-overlay-text');
  const overlayNewButton = document.getElementById('pool-overlay-new');
  const modePractice = document.getElementById('pool-mode-practice');
  const modeAI = document.getElementById('pool-mode-ai');
  const turnCard = document.getElementById('pool-turn-card');
  const turnDot = document.getElementById('pool-turn-dot');
  const turnText = document.getElementById('pool-turn-text');
  const stat1Label = document.getElementById('pool-stat1-label');
  const stat2Label = document.getElementById('pool-stat2-label');
  const stat3Label = document.getElementById('pool-stat3-label');
  const stat1 = document.getElementById('pool-stat1');
  const stat2 = document.getElementById('pool-stat2');
  const stat3 = document.getElementById('pool-stat3');
  const powerValue = document.getElementById('pool-power-value');
  const powerTrack = document.getElementById('pool-power-track');
  const powerFill = document.getElementById('pool-power-fill');
  const statusText = document.getElementById('pool-status');
  const newGameButton = document.getElementById('pool-new');

  const STORAGE_KEY = 'wlmg-pool-best-shots';
  const STEP = 1 / 240;
  const MAX_PULL = 240;
  const DEFAULT_POWER = 0.6;
  const AI_DELAY = 300;
  const AI_AIM_DELAY = 420;
  const SOLIDS = 'solids';
  const STRIPES = 'stripes';

  const state = {
    mode: 'ai',
    balls: Core.createRack('eightball'),
    turn: 'human',
    phase: 'ready',
    winner: null,
    resultReason: null,
    shots: 0,
    best: loadBest(),
    aim: 0,
    power: DEFAULT_POWER,
    dragging: false,
    dragStart: null,
    maxDrag: 0,
    aimBeforeDrag: 0,
    powerBeforeDrag: DEFAULT_POWER,
    shotScratch: false,
    pottedThisShot: [],
    shooter: null,
    beforeGroups: { solids: 7, stripes: 7 },
    message: null,
    newBest: false,
    aiThinking: false,
    aiAiming: false,
    aiTimer: null,
    aiRequest: 0,
    accumulator: 0,
    lastTime: 0
  };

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
      // The game still works if storage is unavailable.
    }
  }

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function cueBall() {
    return state.balls.find((current) => current.isCue);
  }

  function isPractice() {
    return state.mode === 'practice';
  }

  function canHumanShoot() {
    return state.phase === 'ready'
      && !state.aiThinking
      && (isPractice() || state.turn === 'human');
  }

  function pointFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * Core.TABLE.width,
      y: ((event.clientY - rect.top) / rect.height) * Core.TABLE.height
    };
  }

  function setAimFromPoint(point) {
    const cue = cueBall();
    if (!cue || !cue.active) {
      return;
    }
    const dx = cue.x - point.x;
    const dy = cue.y - point.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 3) {
      state.aim = Math.atan2(dy, dx);
    }
    state.power = Math.max(0, Math.min(1, (distance - 20) / MAX_PULL));
  }

  function cancelAI() {
    state.aiRequest += 1;
    state.aiThinking = false;
    state.aiAiming = false;
    if (state.aiTimer !== null) {
      window.clearTimeout(state.aiTimer);
      state.aiTimer = null;
    }
  }

  function armAI() {
    if (!window.PoolAI
      || state.mode !== 'ai'
      || state.phase !== 'ready'
      || state.turn !== 'ai'
      || state.aiThinking
      || state.aiTimer !== null) {
      return;
    }

    const request = state.aiRequest;
    state.aiThinking = true;
    state.aiAiming = false;
    state.message = null;
    updateUI();

    state.aiTimer = window.setTimeout(() => {
      state.aiTimer = null;
      if (request !== state.aiRequest
        || state.mode !== 'ai'
        || state.phase !== 'ready'
        || state.turn !== 'ai') {
        return;
      }

      const group = Core.ballsLeft(state.balls, STRIPES) > 0 ? STRIPES : 'eight';
      const shot = window.PoolAI.chooseShot(state.balls, { group });
      if (!shot) {
        state.aiThinking = false;
        state.aiAiming = false;
        state.turn = 'human';
        state.message = t('pool.aiNoShot');
        updateUI();
        return;
      }

      state.aim = shot.angle;
      state.power = shot.power;
      state.aiAiming = true;
      updateUI();

      state.aiTimer = window.setTimeout(() => {
        state.aiTimer = null;
        if (request !== state.aiRequest
          || state.mode !== 'ai'
          || state.phase !== 'ready'
          || state.turn !== 'ai') {
          return;
        }
        state.aiThinking = false;
        state.aiAiming = false;
        shoot();
      }, AI_AIM_DELAY);
    }, AI_DELAY);
  }

  function shoot() {
    const cue = cueBall();
    if (state.phase !== 'ready' || !cue || !cue.active || state.power < 0.06) {
      return;
    }

    state.shooter = state.mode === 'ai' ? state.turn : 'human';
    state.beforeGroups = {
      solids: Core.ballsLeft(state.balls, SOLIDS),
      stripes: Core.ballsLeft(state.balls, STRIPES)
    };
    state.pottedThisShot = [];
    state.shotScratch = false;
    state.aiThinking = false;
    state.aiAiming = false;
    state.shots += 1;
    state.phase = 'rolling';
    state.message = null;
    state.newBest = false;
    state.accumulator = 0;
    Core.shoot(cue, state.aim, state.power);
    updateUI();
  }

  function finishPractice() {
    if (state.shotScratch) {
      state.shots += 1;
      Core.respawnCue(state.balls);
      state.shotScratch = false;
      state.message = format(t('pool.scratch'), { shots: state.shots });
    }

    if (Core.ballsLeft(state.balls) === 0) {
      state.phase = 'won';
      state.winner = 'human';
      state.resultReason = 'practice';
      state.newBest = state.best === null || state.shots < state.best;
      if (state.newBest) {
        state.best = state.shots;
        saveBest();
      }
      updateUI();
      overlayNewButton.focus({ preventScroll: true });
      return;
    }

    state.phase = 'ready';
    state.turn = 'human';
    updateUI();
  }

  function finishMatch() {
    const shooter = state.shooter;
    const opponent = shooter === 'human' ? 'ai' : 'human';
    const shooterGroup = shooter === 'human' ? SOLIDS : STRIPES;
    const beforeOwn = shooter === 'human'
      ? state.beforeGroups.solids
      : state.beforeGroups.stripes;
    const potted = state.pottedThisShot;
    const ownPotted = potted.filter((ball) => (
      ball.number !== 8 && Core.groupOf(ball.number) === shooterGroup
    )).length;
    const opponentPotted = potted.filter((ball) => (
      ball.number >= 1
      && ball.number !== 8
      && Core.groupOf(ball.number)
      && Core.groupOf(ball.number) !== shooterGroup
    )).length;
    const eightPotted = potted.some((ball) => ball.number === 8);
    const scratch = state.shotScratch;
    const foul = scratch || opponentPotted > 0;

    if (eightPotted) {
      const legal = beforeOwn === 0 && !foul;
      state.phase = 'won';
      state.winner = legal ? shooter : opponent;
      state.resultReason = legal ? 'eight' : (beforeOwn === 0 ? 'foul' : 'early');
      state.aiThinking = false;
      state.aiAiming = false;
      updateUI();
      overlayNewButton.focus({ preventScroll: true });
      return;
    }

    if (scratch) {
      Core.respawnCue(state.balls);
    }
    state.shotScratch = false;

    if (!foul && ownPotted > 0) {
      state.turn = shooter;
      state.message = shooter === 'human' ? t('pool.shootAgain') : null;
      state.phase = 'ready';
      updateUI();
      if (state.turn === 'ai') {
        armAI();
      }
      return;
    }

    state.turn = opponent;
    state.phase = 'ready';
    if (state.turn === 'human') {
      if (shooter === 'ai') {
        state.message = foul ? t('pool.aiFouled') : t('pool.aiMissed');
      } else {
        state.message = foul
          ? (scratch ? t('pool.foulScratch') : t('pool.foulOpponent'))
          : null;
      }
    } else {
      state.message = null;
    }

    updateUI();
    if (state.turn === 'ai') {
      armAI();
    }
  }

  function finishShot() {
    if (state.phase !== 'rolling') {
      return;
    }
    state.accumulator = 0;
    if (isPractice()) {
      finishPractice();
    } else {
      finishMatch();
    }
  }

  function newGame() {
    cancelAI();
    state.balls = Core.createRack(state.mode === 'ai' ? 'eightball' : 'practice');
    state.turn = 'human';
    state.phase = 'ready';
    state.winner = null;
    state.resultReason = null;
    state.shots = 0;
    state.aim = 0;
    state.power = DEFAULT_POWER;
    state.dragging = false;
    state.dragStart = null;
    state.maxDrag = 0;
    state.shotScratch = false;
    state.pottedThisShot = [];
    state.shooter = null;
    state.beforeGroups = {
      solids: Core.ballsLeft(state.balls, SOLIDS),
      stripes: Core.ballsLeft(state.balls, STRIPES)
    };
    state.message = null;
    state.newBest = false;
    state.aiThinking = false;
    state.aiAiming = false;
    state.accumulator = 0;
    updateUI();
    draw();
  }

  function setMode(mode) {
    if (mode !== 'practice' && mode !== 'ai') {
      return;
    }
    if (state.mode === mode) {
      return;
    }
    state.mode = mode;
    newGame();
  }

  function groupTurnText() {
    if (state.turn === 'human') {
      return Core.ballsLeft(state.balls, SOLIDS) === 0
        ? t('pool.yourEight')
        : t('pool.yourTurn');
    }
    return Core.ballsLeft(state.balls, STRIPES) === 0
      ? t('pool.aiEight')
      : t('pool.aiTurn');
  }

  function updateUI() {
    modePractice.classList.toggle('is-active', state.mode === 'practice');
    modePractice.setAttribute('aria-pressed', state.mode === 'practice' ? 'true' : 'false');
    modeAI.classList.toggle('is-active', state.mode === 'ai');
    modeAI.setAttribute('aria-pressed', state.mode === 'ai' ? 'true' : 'false');

    turnCard.classList.toggle('is-hidden', state.mode !== 'ai');
    turnDot.className = 'pool-turn-dot';
    if (state.phase === 'won') {
      turnDot.classList.add(state.winner === 'ai' ? 'ai' : 'human');
      turnText.textContent = t('pool.gameOver');
    } else if (state.mode === 'ai') {
      turnDot.classList.add(state.turn === 'ai' ? 'ai' : 'human');
      turnText.textContent = groupTurnText();
    }

    if (isPractice()) {
      stat1Label.textContent = t('pool.shots');
      stat2Label.textContent = t('pool.balls');
      stat3Label.textContent = t('pool.best');
      stat1.textContent = String(state.shots);
      stat2.textContent = String(Core.ballsLeft(state.balls));
      stat3.textContent = state.best === null ? '—' : String(state.best);
    } else {
      stat1Label.textContent = t('pool.you');
      stat2Label.textContent = t('pool.ai');
      stat3Label.textContent = t('pool.shots');
      stat1.textContent = String(Core.ballsLeft(state.balls, SOLIDS));
      stat2.textContent = String(Core.ballsLeft(state.balls, STRIPES));
      stat3.textContent = String(state.shots);
    }

    const percent = Math.round(state.power * 100);
    powerFill.style.width = `${percent}%`;
    powerValue.textContent = `${percent}%`;
    powerTrack.setAttribute('aria-valuenow', String(percent));

    if (state.phase === 'won') {
      statusText.textContent = isPractice()
        ? format(t('pool.winStatus'), { shots: state.shots })
        : (state.winner === 'human' ? t('pool.youWinStatus') : t('pool.aiWinStatus'));
    } else if (state.phase === 'rolling') {
      statusText.textContent = t('pool.rolling');
    } else if (state.aiThinking) {
      statusText.textContent = state.aiAiming ? t('pool.aiAiming') : t('pool.aiThinking');
    } else if (isPractice()) {
      statusText.textContent = state.dragging
        ? t('pool.charging')
        : (state.message || t('pool.ready'));
    } else if (state.turn === 'human') {
      if (state.dragging) {
        statusText.textContent = t('pool.charging');
      } else if (state.message) {
        statusText.textContent = state.message;
      } else {
        statusText.textContent = Core.ballsLeft(state.balls, SOLIDS) === 0
          ? t('pool.yourEightStatus')
          : t('pool.yourTurnStatus');
      }
    } else {
      statusText.textContent = t('pool.aiTurnStatus');
    }

    if (state.phase === 'won') {
      if (isPractice()) {
        overlayTitle.textContent = state.newBest ? t('pool.newBestTitle') : t('pool.winTitle');
        overlayText.textContent = format(t('pool.winText'), {
          shots: state.shots,
          best: state.best
        });
      } else {
        overlayTitle.textContent = state.winner === 'human' ? t('pool.youWin') : t('pool.aiWins');
        const key = state.resultReason === 'eight'
          ? 'pool.matchWinText'
          : (state.resultReason === 'foul' ? 'pool.matchFoulText' : 'pool.matchEarlyText');
        overlayText.textContent = format(t(key), { shots: state.shots });
      }
      overlay.classList.remove('is-hidden');
      overlay.setAttribute('aria-hidden', 'false');
    } else {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
    }

    canvas.setAttribute('aria-busy', state.phase === 'rolling' ? 'true' : 'false');
  }

  function drawBall(ball) {
    const radius = Core.TABLE.ballRadius;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = ball.stripe ? '#f7f1e3' : ball.color;
    ctx.fill();
    ctx.restore();

    if (ball.stripe) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = ball.color;
      ctx.fillRect(ball.x - radius, ball.y - radius * 0.36, radius * 2, radius * 0.72);
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(ball.x, ball.y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(ball.x - radius * 0.32, ball.y - radius * 0.38, radius * 0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fill();

    if (ball.isCue) {
      ctx.beginPath();
      ctx.arc(ball.x + 5, ball.y - 2, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#e4572e';
      ctx.fill();
      return;
    }

    ctx.beginPath();
    ctx.arc(ball.x, ball.y, radius * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = '#f7f1e3';
    ctx.fill();

    ctx.fillStyle = '#1f2a24';
    ctx.font = `800 ${ball.number >= 10 ? 15 : 18}px "DejaVu Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(ball.number), ball.x, ball.y + 1);
  }

  function drawAim(cue) {
    const radius = Core.TABLE.ballRadius;
    const dx = Math.cos(state.aim);
    const dy = Math.sin(state.aim);
    const hit = Core.raycast(state.balls, cue, state.aim);

    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = 'rgba(247, 241, 227, 0.82)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cue.x + dx * (radius + 2), cue.y + dy * (radius + 2));
    ctx.lineTo(hit.x, hit.y);
    ctx.stroke();

    if (hit.ball) {
      ctx.beginPath();
      ctx.arc(hit.x, hit.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(199, 243, 107, 0.82)';
      ctx.setLineDash([4, 5]);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(hit.x, hit.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(247, 241, 227, 0.72)';
      ctx.fill();
    }

    const gap = radius + 8 + state.power * 42;
    const startX = cue.x - dx * gap;
    const startY = cue.y - dy * gap;
    const endX = startX - dx * 95;
    const endY = startY - dy * 95;

    ctx.setLineDash([]);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#c58b00';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.strokeStyle = '#f7f1e3';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(startX - dx * 8, startY - dy * 8);
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    const table = Core.TABLE;
    ctx.clearRect(0, 0, table.width, table.height);

    ctx.fillStyle = '#173d2b';
    ctx.fillRect(0, 0, table.width, table.height);
    ctx.fillStyle = '#2f6b4f';
    ctx.fillRect(table.left, table.top, table.right - table.left, table.bottom - table.top);

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.lineWidth = 4;
    ctx.strokeRect(table.left, table.top, table.right - table.left, table.bottom - table.top);

    ctx.strokeStyle = 'rgba(247, 241, 227, 0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(220, table.top);
    ctx.lineTo(220, table.bottom);
    ctx.stroke();
    ctx.fillStyle = 'rgba(247, 241, 227, 0.18)';
    ctx.beginPath();
    ctx.arc(220, 300, 3, 0, Math.PI * 2);
    ctx.arc(560, 300, 3, 0, Math.PI * 2);
    ctx.fill();

    table.pockets.forEach((pocket) => {
      ctx.beginPath();
      ctx.arc(pocket.x, pocket.y, table.pocketRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#08150f';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.lineWidth = 3;
      ctx.stroke();
    });

    const cue = cueBall();
    if (state.phase === 'ready' && cue && cue.active && (isPractice() || state.turn === 'human' || state.aiAiming)) {
      drawAim(cue);
    }

    state.balls.forEach((ball) => {
      if (ball.active) {
        drawBall(ball);
      }
    });
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - state.lastTime) / 1000);
    state.lastTime = now;

    if (state.phase === 'rolling') {
      state.accumulator += dt;
      let steps = 0;
      let pocketed = false;
      while (state.accumulator >= STEP && steps < 40) {
        const events = Core.step(state.balls, STEP);
        events.pocketed.forEach((ball) => {
          pocketed = true;
          state.pottedThisShot.push(ball);
          if (ball.isCue) {
            state.shotScratch = true;
          }
        });
        state.accumulator -= STEP;
        steps += 1;
        if (Core.allStopped(state.balls)) {
          break;
        }
      }
      if (pocketed) {
        updateUI();
      }
      if (Core.allStopped(state.balls)) {
        finishShot();
      }
    }

    draw();
    window.requestAnimationFrame(frame);
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (!canHumanShoot()) {
      return;
    }
    const cue = cueBall();
    if (!cue || !cue.active) {
      return;
    }

    const point = pointFromEvent(event);
    state.dragging = true;
    state.dragStart = point;
    state.maxDrag = 0;
    state.aimBeforeDrag = state.aim;
    state.powerBeforeDrag = state.power;
    setAimFromPoint(point);
    updateUI();
    if (canvas.setPointerCapture) {
      canvas.setPointerCapture(event.pointerId);
    }
    event.preventDefault();
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!state.dragging) {
      return;
    }
    const point = pointFromEvent(event);
    state.maxDrag = Math.max(
      state.maxDrag,
      Math.hypot(point.x - state.dragStart.x, point.y - state.dragStart.y)
    );
    setAimFromPoint(point);
    updateUI();
    event.preventDefault();
  });

  canvas.addEventListener('pointerup', (event) => {
    if (!state.dragging) {
      return;
    }

    const point = pointFromEvent(event);
    state.maxDrag = Math.max(
      state.maxDrag,
      Math.hypot(point.x - state.dragStart.x, point.y - state.dragStart.y)
    );
    setAimFromPoint(point);
    state.dragging = false;

    if (state.maxDrag < 8 || state.power < 0.06) {
      state.aim = state.aimBeforeDrag;
      state.power = state.powerBeforeDrag;
      updateUI();
      return;
    }

    shoot();
  });

  canvas.addEventListener('pointercancel', () => {
    if (!state.dragging) {
      return;
    }
    state.dragging = false;
    state.aim = state.aimBeforeDrag;
    state.power = state.powerBeforeDrag;
    updateUI();
  });

  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }

    const key = event.key.toLowerCase();

    if (key === 'r') {
      event.preventDefault();
      if (!event.repeat) {
        newGame();
      }
      return;
    }

    if (!canHumanShoot()) {
      return;
    }

    if (key === 'arrowleft' || key === 'a') {
      event.preventDefault();
      state.aim -= 0.035;
      updateUI();
      return;
    }
    if (key === 'arrowright' || key === 'd') {
      event.preventDefault();
      state.aim += 0.035;
      updateUI();
      return;
    }
    if (key === 'arrowup' || key === 'w') {
      event.preventDefault();
      state.power = Math.min(1, state.power + 0.05);
      updateUI();
      return;
    }
    if (key === 'arrowdown' || key === 's') {
      event.preventDefault();
      state.power = Math.max(0.05, state.power - 0.05);
      updateUI();
      return;
    }
    if (key === ' ') {
      if (target && target.tagName === 'BUTTON') {
        return;
      }
      event.preventDefault();
      if (!event.repeat && !state.dragging) {
        shoot();
      }
    }
  });

  document.addEventListener('languagechange', () => {
    updateUI();
  });

  modePractice.addEventListener('click', () => setMode('practice'));
  modeAI.addEventListener('click', () => setMode('ai'));
  overlayNewButton.addEventListener('click', () => newGame());
  newGameButton.addEventListener('click', () => newGame());

  state.lastTime = performance.now();
  newGame();
  window.requestAnimationFrame(frame);
})();
