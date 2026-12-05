(function () {
  const Core = window.PunchOutCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('punch-out-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('punch-out-overlay');
  const overlayTitle = document.getElementById('punch-out-overlay-title');
  const overlayText = document.getElementById('punch-out-overlay-text');
  const overlayNext = document.getElementById('punch-out-overlay-next');
  const statusDot = document.getElementById('punch-out-status-dot');
  const statusText = document.getElementById('punch-out-status-text');
  const youFill = document.getElementById('punch-you-fill');
  const cpuFill = document.getElementById('punch-cpu-fill');
  const youEl = document.getElementById('punch-you');
  const cpuEl = document.getElementById('punch-cpu');
  const recordEl = document.getElementById('punch-record');
  const youTrack = youFill.parentElement;
  const cpuTrack = cpuFill.parentElement;
  const punchButton = document.getElementById('punch-punch');
  const defenseButtons = Array.from(document.querySelectorAll('[data-defense]'));
  const newButton = document.getElementById('punch-new');

  const STORAGE_KEY = 'wlmg-punchout-record';
  const W = 900;
  const H = 500;
  const state = {
    core: Core.create(),
    record: loadRecord(),
    overlayShown: false,
    notice: null,
    noticeUntil: 0,
    flashUntil: 0,
    flashColor: 'rgba(255, 90, 70, 0.3)',
    shakeUntil: 0,
    punchUntil: 0,
    defenseUntil: 0,
    matchRecorded: false,
    dpr: 1,
    clock: 0,
    lastTime: 0,
    lastHud: 0,
    lastPhase: ''
  };

  function t(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    ));
  }

  function loadRecord() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!parsed || typeof parsed !== 'object') {
        return { wins: 0, losses: 0 };
      }
      const wins = Number(parsed.wins);
      const losses = Number(parsed.losses);
      return {
        wins: Number.isFinite(wins) && wins >= 0 ? Math.floor(wins) : 0,
        losses: Number.isFinite(losses) && losses >= 0 ? Math.floor(losses) : 0
      };
    } catch (error) {
      return { wins: 0, losses: 0 };
    }
  }

  function saveRecord() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.record));
    } catch (error) {
      // The game still runs if storage is unavailable.
    }
  }

  function recordMatch(winner) {
    if (state.matchRecorded) {
      return;
    }
    state.matchRecorded = true;
    if (winner === 'player') {
      state.record.wins += 1;
    } else {
      state.record.losses += 1;
    }
    saveRecord();
  }

  function statusMessage() {
    const core = state.core;
    if (core.phase === 'ready') {
      return t('punchOut.readyStatus');
    }
    if (core.phase === 'won') {
      return t('punchOut.wonStatus');
    }
    if (core.phase === 'lost') {
      return t('punchOut.lostStatus');
    }
    if (state.notice && performance.now() < state.noticeUntil) {
      return t(state.notice);
    }
    if (core.opponentState === 'tell') {
      return t('punchOut.tellStatus');
    }
    if (core.opponentState === 'stunned') {
      return t('punchOut.counterStatus');
    }
    if (core.opponentState === 'recover') {
      return t('punchOut.recoverStatus');
    }
    return t('punchOut.idleStatus');
  }

  function updateHUD() {
    const core = state.core;
    const playerPercent = Math.max(0, (core.playerHealth / Core.MAX_HEALTH) * 100);
    const opponentPercent = Math.max(0, (core.opponentHealth / Core.MAX_HEALTH) * 100);
    youEl.textContent = String(core.playerHealth);
    cpuEl.textContent = String(core.opponentHealth);
    youFill.style.width = `${playerPercent}%`;
    cpuFill.style.width = `${opponentPercent}%`;
    youTrack.setAttribute('aria-valuenow', String(core.playerHealth));
    cpuTrack.setAttribute('aria-valuenow', String(core.opponentHealth));
    recordEl.textContent = format(t('punchOut.recordLine'), {
      wins: state.record.wins,
      losses: state.record.losses
    });
    statusText.textContent = statusMessage();
    let dotClass = core.phase;
    if (core.phase === 'playing') {
      dotClass = core.opponentState === 'stunned' ? 'counter' : 'playing';
    }
    statusDot.className = `punch-out-status-dot ${dotClass}`;
    punchButton.classList.toggle('is-open', core.phase === 'playing' && core.opponentState === 'stunned');
    canvas.setAttribute('aria-busy', core.phase === 'won' || core.phase === 'lost' ? 'true' : 'false');
  }

  function renderOverlay() {
    const phase = state.core.phase;
    if (phase !== 'ready' && phase !== 'won' && phase !== 'lost') {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      state.overlayShown = false;
      return;
    }
    if (phase === 'ready') {
      overlayTitle.textContent = t('punchOut.readyTitle');
      overlayText.textContent = t('punchOut.readyText');
      overlayNext.textContent = t('punchOut.startMatch');
    } else {
      overlayTitle.textContent = phase === 'won'
        ? t('punchOut.wonTitle')
        : t('punchOut.lostTitle');
      overlayText.textContent = format(t('punchOut.matchOverText'), {
        wins: state.record.wins,
        losses: state.record.losses
      });
      overlayNext.textContent = t('punchOut.nextMatch');
    }
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (!state.overlayShown) {
      state.overlayShown = true;
      overlayNext.focus({ preventScroll: true });
    }
  }

  function startMatch() {
    Core.startMatch(state.core);
    state.overlayShown = false;
    state.matchRecorded = false;
    state.notice = null;
    state.noticeUntil = 0;
    state.flashUntil = 0;
    state.shakeUntil = 0;
    state.punchUntil = 0;
    state.defenseUntil = 0;
    state.lastPhase = '';
    updateHUD();
    renderOverlay();
    draw();
    canvas.focus({ preventScroll: true });
  }

  function setNotice(key, duration) {
    state.notice = key;
    state.noticeUntil = performance.now() + (duration || 1000);
  }

  function handleEvents(events) {
    events.forEach((event) => {
      if (event.type === 'tell') {
        state.notice = null;
      } else if (event.type === 'hitPlayer') {
        setNotice('punchOut.hitPlayerStatus', 900);
        state.flashColor = 'rgba(255, 70, 55, 0.3)';
        state.flashUntil = performance.now() + 180;
        state.shakeUntil = performance.now() + 240;
      } else if (event.type === 'hitOpponent') {
        setNotice('punchOut.hitOpponentStatus', 900);
        state.flashColor = 'rgba(255, 246, 204, 0.32)';
        state.flashUntil = performance.now() + 160;
        state.shakeUntil = performance.now() + 200;
      } else if (event.type === 'counterMissed') {
        setNotice('punchOut.counterMissedStatus', 900);
      } else if (event.type === 'win') {
        recordMatch('player');
      } else if (event.type === 'lose') {
        recordMatch('ai');
      }
    });
  }

  function defend(type) {
    const result = Core.defend(state.core, type);
    if (result.ok) {
      state.defenseUntil = performance.now() + 300;
      updateHUD();
      draw();
    }
  }

  function punch() {
    const result = Core.punch(state.core);
    if (!result.ok) {
      if (result.error === 'noOpening') {
        setNotice('punchOut.noOpeningStatus', 800);
        updateHUD();
      }
      return;
    }
    state.punchUntil = performance.now() + 280;
    handleEvents(result.events);
    updateHUD();
    renderOverlay();
    draw();
  }

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#101d18');
    bg.addColorStop(0.55, '#08130e');
    bg.addColorStop(1, '#030906');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const spot = ctx.createRadialGradient(W / 2, 50, 30, W / 2, 120, 380);
    spot.addColorStop(0, 'rgba(255, 244, 200, 0.18)');
    spot.addColorStop(0.5, 'rgba(255, 244, 200, 0.06)');
    spot.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(24, 46, 35, 0.85)';
    ctx.fillRect(0, 0, W, 145);
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 38; col += 1) {
        const x = 8 + col * 24 + (row % 2) * 10;
        const y = 26 + row * 26;
        ctx.fillStyle = ['#c7f36b', '#f6d365', '#ff9e6d', '#65e5ef'][(row + col) % 4];
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#0c1a13';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, 390);
    ctx.quadraticCurveTo(W / 2, 350, W, 390);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    const floor = ctx.createLinearGradient(0, 390, 0, H);
    floor.addColorStop(0, '#183326');
    floor.addColorStop(1, '#0a1710');
    ctx.fillStyle = floor;
    ctx.beginPath();
    ctx.ellipse(W / 2, 450, 390, 100, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(224, 184, 106, 0.25)';
    ctx.lineWidth = 4;
    for (let line = 0; line < 3; line += 1) {
      ctx.beginPath();
      ctx.moveTo(50, 315 + line * 28);
      ctx.quadraticCurveTo(W / 2, 300 + line * 28, W - 50, 315 + line * 28);
      ctx.stroke();
    }
    ctx.fillStyle = '#c9a45e';
    [50, W - 50].forEach((x) => {
      ctx.fillRect(x - 5, 290, 10, 160);
    });
  }

  function drawStars() {
    const t = state.clock * 3;
    ctx.save();
    ctx.fillStyle = '#f6d365';
    for (let index = 0; index < 3; index += 1) {
      const angle = t + (index * Math.PI * 2) / 3;
      const x = W / 2 + Math.cos(angle) * 74;
      const y = 152 + Math.sin(angle) * 16;
      ctx.beginPath();
      for (let point = 0; point < 5; point += 1) {
        const a = -Math.PI / 2 + (point * Math.PI * 2) / 5;
        const b = a + Math.PI / 5;
        ctx.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8);
        ctx.lineTo(x + Math.cos(b) * 3.5, y + Math.sin(b) * 3.5);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawOpponent() {
    const core = state.core;
    const counts = Core.counts(core);
    const idleBob = core.opponentState === 'idle' || core.opponentState === 'recover'
      ? Math.sin(state.clock * 3) * 4
      : 0;
    const required = counts.required;
    const stunned = core.opponentState === 'stunned';
    const tell = core.opponentState === 'tell';
    const striking = tell && core.timer < 0.24;

    ctx.save();
    ctx.translate(W / 2, 300 + idleBob);
    if (stunned) {
      ctx.rotate(Math.sin(state.clock * 8) * 0.04);
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 140, 120, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2f6b4f';
    ctx.beginPath();
    ctx.roundRect(-88, -18, 176, 148, 38);
    ctx.fill();
    ctx.strokeStyle = '#1b4330';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#c7f36b';
    ctx.fillRect(-88, 58, 176, 8);
    ctx.fillStyle = '#1b4330';
    ctx.fillRect(-30, 72, 60, 10);

    const leftGlove = { x: -92, y: 16 };
    const rightGlove = { x: 92, y: 16 };
    if (tell) {
      if (required === 'left') {
        rightGlove.x = 78;
        rightGlove.y = striking ? 82 : -20;
      } else if (required === 'right') {
        leftGlove.x = -78;
        leftGlove.y = striking ? 82 : -20;
      } else {
        leftGlove.y = striking ? 76 : -28;
        rightGlove.y = striking ? 76 : -28;
      }
    }
    if (stunned) {
      leftGlove.y = 72;
      rightGlove.y = 72;
    }

    ctx.strokeStyle = '#d99a67';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-64, -6);
    ctx.lineTo(leftGlove.x * 0.8, leftGlove.y - 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(64, -6);
    ctx.lineTo(rightGlove.x * 0.8, rightGlove.y - 10);
    ctx.stroke();

    function glove(x, y) {
      ctx.fillStyle = '#e4572e';
      ctx.beginPath();
      ctx.arc(x, y, 31, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9d2f1e';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#f7f1e3';
      ctx.beginPath();
      ctx.arc(x, y + 25, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.arc(x - 9, y - 9, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    glove(leftGlove.x, leftGlove.y);
    glove(rightGlove.x, rightGlove.y);

    ctx.fillStyle = '#d99a67';
    ctx.beginPath();
    ctx.arc(0, -88, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9c603f';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#1d2a21';
    ctx.beginPath();
    ctx.arc(0, -103, 58, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-58, -104, 18, 40);
    ctx.fillRect(40, -104, 18, 40);

    ctx.fillStyle = '#f7f1e3';
    ctx.beginPath();
    ctx.ellipse(-22, -94, 15, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(22, -94, 15, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#17231c';
    ctx.beginPath();
    ctx.arc(-20, -94, 5, 0, Math.PI * 2);
    ctx.arc(20, -94, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#3d2a1f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-38, -112);
    ctx.lineTo(-9, -104);
    ctx.moveTo(38, -112);
    ctx.lineTo(9, -104);
    ctx.stroke();

    ctx.fillStyle = '#9c603f';
    ctx.beginPath();
    ctx.ellipse(0, -78, 10, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#6d3528';
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (stunned) {
      ctx.arc(0, -65, 16, 0.1, Math.PI - 0.1);
    } else {
      ctx.moveTo(-14, -65);
      ctx.quadraticCurveTo(0, -55, 14, -65);
    }
    ctx.stroke();

    if (stunned) {
      drawStars();
    }
    ctx.restore();
  }

  function drawPlayerGloves() {
    const core = state.core;
    const counts = Core.counts(core);
    const defense = counts.defense;
    const punchActive = performance.now() < state.punchUntil;
    const baseY = 446;
    let leftX = 310;
    let rightX = 590;
    let leftY = baseY;
    let rightY = baseY;
    if (defense === 'left' || (performance.now() < state.defenseUntil && state.core.defense === 'left')) {
      leftX -= 34;
      rightX -= 34;
    } else if (defense === 'right') {
      leftX += 34;
      rightX += 34;
    } else if (defense === 'duck') {
      leftY += 26;
      rightY += 26;
    }
    if (punchActive) {
      rightX = 450;
      rightY = 356;
    }

    function glove(x, y, scale) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = '#e4572e';
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9d2f1e';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#f7f1e3';
      ctx.beginPath();
      ctx.roundRect(-34, 34, 68, 24, 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.arc(-14, -16, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    glove(leftX, leftY, 1);
    glove(rightX, rightY, punchActive ? 1.1 : 1);
  }

  function drawTell() {
    const counts = Core.counts(state.core);
    if (state.core.phase === 'playing' && state.core.opponentState === 'tell') {
      const required = counts.required;
      const pulse = 0.8 + 0.2 * Math.sin(state.clock * 8);
      ctx.save();
      ctx.translate(W / 2, 86);
      ctx.fillStyle = 'rgba(10, 24, 16, 0.72)';
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(246, 211, 101, ${pulse})`;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = '#f6d365';
      ctx.fillStyle = '#f6d365';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      if (required === 'left') {
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.lineTo(-18, 0);
        ctx.lineTo(-6, -12);
        ctx.moveTo(-18, 0);
        ctx.lineTo(-6, 12);
        ctx.stroke();
      } else if (required === 'right') {
        ctx.beginPath();
        ctx.moveTo(-20, 0);
        ctx.lineTo(18, 0);
        ctx.lineTo(6, -12);
        ctx.moveTo(18, 0);
        ctx.lineTo(6, 12);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -20);
        ctx.lineTo(0, 18);
        ctx.lineTo(-12, 6);
        ctx.moveTo(0, 18);
        ctx.lineTo(12, 6);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (state.core.phase === 'playing' && state.core.opponentState === 'stunned') {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 34px "DejaVu Sans", sans-serif';
      ctx.fillStyle = 'rgba(10, 24, 16, 0.7)';
      ctx.fillRect(W / 2 - 95, 54, 190, 58);
      ctx.fillStyle = '#c7f36b';
      ctx.fillText('PUNCH!', W / 2, 84);
      ctx.restore();
    }
  }

  function draw() {
    const dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const shake = performance.now() < state.shakeUntil ? 5 : 0;
    ctx.save();
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawBackground();
    drawOpponent();
    drawPlayerGloves();
    drawTell();
    ctx.restore();

    if (performance.now() < state.flashUntil) {
      ctx.fillStyle = state.flashColor;
      ctx.fillRect(0, 0, W, H);
    }

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 280, W / 2, H / 2, 560);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.3)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const pixelsW = Math.round(W * dpr);
    const pixelsH = Math.round(H * dpr);
    if (canvas.width !== pixelsW || canvas.height !== pixelsH) {
      canvas.width = pixelsW;
      canvas.height = pixelsH;
    }
    draw();
  }

  function bindDefense(button) {
    const type = button.dataset.defense;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      defend(type);
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) {
        defend(type);
      }
    });
  }

  defenseButtons.forEach(bindDefense);
  punchButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    punch();
  });
  punchButton.addEventListener('click', (event) => {
    if (event.detail === 0) {
      punch();
    }
  });
  newButton.addEventListener('click', startMatch);
  overlayNext.addEventListener('click', startMatch);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    if (event.repeat) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'a') {
      event.preventDefault();
      defend('left');
    } else if (key === 'arrowright' || key === 'd') {
      event.preventDefault();
      defend('right');
    } else if (key === 'arrowdown' || key === 's') {
      event.preventDefault();
      defend('duck');
    } else if (key === ' ' || key === 'j') {
      if (target && target.closest('button')) {
        return;
      }
      event.preventDefault();
      punch();
    } else if (key === 'r') {
      event.preventDefault();
      startMatch();
    }
  });

  document.addEventListener('languagechange', () => {
    updateHUD();
    renderOverlay();
    draw();
  });

  window.addEventListener('resize', setupCanvas);

  let lastTime = performance.now();
  let accumulator = 0;
  const FIXED_STEP = 1 / 120;

  function frame(now) {
    const delta = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    state.clock = now / 1000;
    accumulator = Math.min(accumulator + delta, 0.2);
    let steps = 0;
    while (accumulator >= FIXED_STEP && steps < 20) {
      const result = Core.update(state.core, FIXED_STEP);
      if (result.events.length > 0) {
        handleEvents(result.events);
      }
      accumulator -= FIXED_STEP;
      steps += 1;
    }

    if (state.notice && performance.now() >= state.noticeUntil) {
      state.notice = null;
    }

    if (state.core.phase !== state.lastPhase || now - state.lastHud > 80) {
      state.lastPhase = state.core.phase;
      state.lastHud = now;
      updateHUD();
      renderOverlay();
    }

    draw();
    window.requestAnimationFrame(frame);
  }

  setupCanvas();
  updateHUD();
  renderOverlay();
  window.requestAnimationFrame(frame);
})();
