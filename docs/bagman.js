(function () {
  const Core = window.BagmanCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('bagman-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('bagman-journey');
  const journeyTitle = document.getElementById('bagman-journey-title');
  const journeyText = document.getElementById('bagman-journey-text');
  const journeyNext = document.getElementById('bagman-journey-next');
  const logEl = document.getElementById('bagman-log');
  const statusDot = document.getElementById('bagman-status-dot');
  const statusText = document.getElementById('bagman-status-text');
  const scoreEl = document.getElementById('bagman-score');
  const stageEl = document.getElementById('bagman-stage');
  const livesEl = document.getElementById('bagman-lives');
  const bagsEl = document.getElementById('bagman-bags');
  const carryHint = document.getElementById('bagman-carry-hint');
  const bestEl = document.getElementById('bagman-best');
  const newButton = document.getElementById('bagman-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-bagman-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FOOTER_Y = 536;
  const FOOTER_H = 88;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-bagman-best';

  const state = {
    game: Core.create(),
    best: loadBest(),
    dpr: 1,
    lastPhase: null,
    lastTime: performance.now(),
    accumulator: 0,
    hudTimer: 0,
    particles: [],
    rings: [],
    popups: [],
    banner: null,
    flashUntil: 0,
    flashColor: 'rgba(255, 255, 255, 0.35)',
    shakeUntil: 0,
    logLang: null,
    logLength: -1,
    keys: []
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
    if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) {
      state.best = state.game.score;
      saveBest();
    }
  }

  function formatEntry(entry) {
    const values = {};
    Object.entries(entry.values || {}).forEach(([key, value]) => {
      if (typeof value === 'string' && value.startsWith('bagman.')) {
        values[key] = t(value);
      } else {
        values[key] = value;
      }
    });
    return format(t(entry.key), values);
  }

  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const width = Math.round(W * dpr);
    const height = Math.round(H * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function roundRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#15100a');
    sky.addColorStop(0.55, '#20180f');
    sky.addColorStop(1, '#0b0805');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 300, 40, 360, 300, 380);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.07)');
    glow.addColorStop(0.6, 'rgba(163, 230, 53, 0.03)');
    glow.addColorStop(1, 'rgba(163, 230, 53, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, FOOTER_Y - HEADER_H);
  }

  function drawBoardFrame() {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 6, 3, 0.9)';
    roundRect(Core.BOARD_X - 9, Core.BOARD_Y - 9, Core.BOARD_W + 18, Core.BOARD_H + 18, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawLadder(ladder) {
    const x = Core.BOARD_X + ladder.col * Core.CELL + Core.CELL / 2;
    const y1 = Core.BOARD_Y + ladder.top * Core.CELL + Core.CELL * 0.8;
    const y2 = Core.BOARD_Y + ladder.bottom * Core.CELL + Core.CELL * 0.8;
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 121, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 11, y1);
    ctx.lineTo(x - 11, y2);
    ctx.moveTo(x + 11, y1);
    ctx.lineTo(x + 11, y2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(250, 204, 121, 0.4)';
    ctx.lineWidth = 2;
    for (let y = y1 + 8; y < y2; y += 12) {
      ctx.beginPath();
      ctx.moveTo(x - 11, y);
      ctx.lineTo(x + 11, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlatforms() {
    Core.LADDERS.forEach(drawLadder);
    Core.PLATFORM_ROWS.forEach((row, index) => {
      const y = Core.BOARD_Y + row * Core.CELL + Core.CELL * 0.8;
      const x1 = Core.BOARD_X + Core.CELL * 0.9;
      const x2 = Core.BOARD_X + (Core.COLS - 1) * Core.CELL - Core.CELL * 0.1;
      const slab = ctx.createLinearGradient(0, y - 9, 0, y + 10);
      slab.addColorStop(0, '#c08b4a');
      slab.addColorStop(0.4, '#8a5a2b');
      slab.addColorStop(1, '#4a2f16');
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = slab;
      roundRect(x1, y - 9, x2 - x1, 18, 7);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255, 246, 214, 0.28)';
      ctx.fillRect(x1 + 10, y - 7, x2 - x1 - 20, 2);
      ctx.fillStyle = 'rgba(74, 47, 22, 0.45)';
      for (let x = x1 + 26; x < x2 - 14; x += 44) {
        ctx.fillRect(x, y - 1, 2, 7);
      }
      ctx.restore();
      if (index === 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
        ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(t('bagman.surface'), (x1 + x2) / 2, y - 16);
        ctx.restore();
      }
    });
  }

  function drawExit() {
    const center = Core.cellCenter(Core.EXIT.col, Core.EXIT.row);
    const bottom = Core.BOARD_Y + Core.EXIT.row * Core.CELL + Core.CELL * 0.8;
    const x = center.x;
    const active = state.game.carrying !== null;
    ctx.save();
    ctx.shadowColor = active ? 'rgba(251, 191, 36, 0.9)' : 'rgba(163, 230, 53, 0.5)';
    ctx.shadowBlur = active ? 18 : 8;
    ctx.fillStyle = active ? '#fbbf24' : '#3f4a2a';
    ctx.beginPath();
    ctx.moveTo(x - 16, bottom);
    ctx.lineTo(x - 16, bottom - 26);
    ctx.quadraticCurveTo(x, bottom - 48, x + 16, bottom - 26);
    ctx.lineTo(x + 16, bottom);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = active ? '#3b2a08' : '#d9f99d';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t('bagman.exitShort'), x, bottom - 12);
    ctx.restore();
  }

  function drawBag(bag) {
    const center = Core.cellCenter(bag.col, bag.row);
    const bob = Math.sin(state.game.time * 3 + bag.col + bag.row) * 1.4;
    ctx.save();
    ctx.translate(center.x, center.y - 5 + bob);
    ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(-9, 8);
    ctx.quadraticCurveTo(-12, -4, -4, -8);
    ctx.lineTo(4, -8);
    ctx.quadraticCurveTo(12, -4, 9, 8);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-5, -11, 10, 4);
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 1);
    ctx.restore();
  }

  function drawGuard(enemy, index) {
    const center = Core.cellCenter(enemy.col, enemy.row);
    const bob = Math.sin(state.game.time * 7 + index) * 1.2;
    ctx.save();
    ctx.translate(center.x, center.y - 6 + bob);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 20, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = index % 2 === 0 ? '#1d4ed8' : '#b91c1c';
    roundRect(-9, -6, 18, 22, 5);
    ctx.fill();
    ctx.fillStyle = '#f1c27d';
    ctx.beginPath();
    ctx.arc(0, -12, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(0, -17, 9, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-5, -22, 10, 6);
    ctx.fillStyle = '#0b0f14';
    ctx.beginPath();
    ctx.arc(2, -12, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d6d3d1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(17, -6);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayer() {
    const game = state.game;
    const center = Core.cellCenter(game.player.col, game.player.row);
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const bob = Math.sin(game.time * 8) * 1.1;
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(center.x, center.y - 6 + bob);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 20, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    if (game.carrying) {
      ctx.save();
      ctx.translate(-14, -8);
      ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-4, -13, 8, 4);
      ctx.fillStyle = '#fef3c7';
      ctx.font = '900 9px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 0);
      ctx.restore();
    }
    ctx.fillStyle = '#1f2937';
    roundRect(-9, -6, 18, 22, 5);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-9, 2, 18, 4);
    ctx.fillStyle = '#f1c27d';
    ctx.beginPath();
    ctx.arc(0, -12, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    roundRect(-7, -16, 14, 7, 3);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-5, -14, 4, 2);
    ctx.fillRect(1, -14, 4, 2);
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const alpha = Math.max(0, ring.life / ring.maxLife);
      ctx.save();
      ctx.strokeStyle = ring.color.replace('ALPHA', String(alpha * 0.8));
      ctx.lineWidth = 2 + (1 - alpha) * 3;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius * (1.15 - alpha * 0.55), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
    state.particles.forEach((particle) => {
      const alpha = Math.max(0, particle.life / particle.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    state.popups.forEach((popup) => {
      const alpha = Math.max(0, popup.life / popup.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = popup.color || '#fde68a';
      ctx.font = '900 15px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawFooter() {
    const game = state.game;
    ctx.save();
    roundRect(Core.BOARD_X, FOOTER_Y, Core.BOARD_W, FOOTER_H - 8, 14);
    ctx.fillStyle = 'rgba(8, 6, 3, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('bagman.carryLabel'), Core.BOARD_X + 16, FOOTER_Y + 18);
    ctx.fillStyle = game.carrying ? '#fbbf24' : 'rgba(253, 230, 138, 0.5)';
    ctx.font = '900 14px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t(game.carrying ? 'bagman.carrying' : 'bagman.emptyHanded'), Core.BOARD_X + 16, FOOTER_Y + 40);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('bagman.deliveredLabel'), Core.BOARD_X + 200, FOOTER_Y + 18);
    ctx.fillStyle = '#5eead4';
    ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(`${game.delivered}/${game.bagsTotal}`, Core.BOARD_X + 200, FOOTER_Y + 40);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('bagman.exitLabel'), Core.BOARD_X + 370, FOOTER_Y + 18);
    ctx.fillStyle = game.carrying ? '#fbbf24' : 'rgba(163, 230, 53, 0.7)';
    ctx.font = '900 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t(game.carrying ? 'bagman.exitReady' : 'bagman.exitWaiting'), Core.BOARD_X + 370, FOOTER_Y + 40);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('bagman.bagsLeftLabel'), W - 76, FOOTER_Y + 18);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(String(game.bags.length), W - 76, FOOTER_Y + 40);
    ctx.restore();
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#2a1f12');
    header.addColorStop(1, '#0b0805');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('bagman.logo'), 26, 26);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('bagman.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('bagman.headerStage'), { stage: game.stage, max: game.maxStage }), W - 26, 21);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(format(t('bagman.headerBags'), { bags: `${game.delivered}/${game.bagsTotal}` }), W - 26, 38);
    ctx.fillStyle = game.carrying ? '#fbbf24' : 'rgba(163, 230, 53, 0.8)';
    ctx.fillText(game.carrying ? t('bagman.headerCarrying') : t('bagman.headerEmpty'), W - 26, 55);
    const progress = game.bagsTotal ? game.delivered / game.bagsTotal : 0;
    const barX = 26;
    const barY = HEADER_H - 6;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.12)';
    roundRect(barX, barY, barW, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    roundRect(barX, barY, Math.max(3, barW * progress), 3, 1.5);
    ctx.fill();
  }

  function drawBanner() {
    if (!state.banner) {
      return;
    }
    const now = performance.now();
    if (now >= state.banner.until) {
      state.banner = null;
      return;
    }
    const remaining = state.banner.until - now;
    ctx.save();
    ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 420;
    const height = 88;
    const x = (W - width) / 2;
    const y = 280;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(8, 6, 3, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(255, 235, 190, 0.8)';
    ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 62);
    ctx.restore();
  }

  function drawFlash() {
    const now = performance.now();
    if (now >= state.flashUntil) {
      return;
    }
    const remaining = state.flashUntil - now;
    ctx.save();
    ctx.globalAlpha = Math.min(0.6, remaining / 320);
    ctx.fillStyle = state.flashColor;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    ctx.restore();
  }

  function draw() {
    const now = performance.now();
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 240) * 5;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawBackground();
    drawBoardFrame();
    ctx.save();
    roundRect(Core.BOARD_X - 9, Core.BOARD_Y - 9, Core.BOARD_W + 18, Core.BOARD_H + 18, 16);
    ctx.clip();
    drawPlatforms();
    drawExit();
    state.game.bags.forEach(drawBag);
    state.game.enemies.forEach(drawGuard);
    drawPlayer();
    drawEffects();
    ctx.restore();
    ctx.restore();
    drawFooter();
    drawHeader();
    drawBanner();
    drawFlash();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 520);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('bagman.readyStatus');
    }
    if (game.phase === 'won') {
      return t('bagman.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('bagman.lostStatus');
    }
    if (game.carrying) {
      return format(t('bagman.carryStatus'), {
        stage: game.stage,
        delivered: game.delivered,
        total: game.bagsTotal
      });
    }
    return format(t('bagman.playingStatus'), {
      stage: game.stage,
      delivered: game.delivered,
      total: game.bagsTotal
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const danger = game.enemies.some((enemy) => (
      Math.abs(enemy.col - game.player.col) + Math.abs(enemy.row - game.player.row) <= 2
    ));
    statusDot.className = `bagman-status-dot ${game.phase === 'playing' && danger ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    stageEl.textContent = format(t('bagman.stageValue'), { stage: game.stage, max: game.maxStage });
    livesEl.textContent = String(game.lives);
    bagsEl.textContent = `${game.delivered}/${game.bagsTotal}`;
    bestEl.textContent = state.best === null
      ? t('bagman.bestNone')
      : format(t('bagman.bestLine'), { best: state.best });
    carryHint.textContent = format(t('bagman.carryHint'), {
      state: t(game.carrying ? 'bagman.hintCarrying' : 'bagman.hintEmpty'),
      delivered: game.delivered,
      total: game.bagsTotal
    });
  }

  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
  }

  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) {
      return;
    }
    state.logLang = lang;
    state.logLength = length;
    logEl.innerHTML = '';
    if (!length) {
      const line = document.createElement('p');
      line.className = 'bagman-line is-system';
      line.textContent = t('bagman.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `bagman-line is-${entry.kind || 'narration'}`;
      line.textContent = formatEntry(entry);
      logEl.appendChild(line);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }

  function renderJourney() {
    const game = state.game;
    if (game.phase === 'playing') {
      journey.classList.add('is-hidden');
      state.lastPhase = 'playing';
      return;
    }
    journey.classList.remove('is-hidden');
    if (game.phase === 'ready') {
      journeyTitle.textContent = t('bagman.readyTitle');
      journeyText.textContent = t('bagman.readyText');
      journeyNext.textContent = t('bagman.startHeist');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('bagman.wonTitle');
      journeyText.textContent = format(t('bagman.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('bagman.playAgain');
    } else {
      journeyTitle.textContent = t('bagman.lostTitle');
      journeyText.textContent = format(t('bagman.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('bagman.playAgain');
    }
    if (state.lastPhase !== null && state.lastPhase !== game.phase) {
      journeyNext.focus({ preventScroll: true });
    }
    state.lastPhase = game.phase;
  }

  function renderAll() {
    renderStatus();
    renderStats();
    renderActions();
    renderLog();
    renderJourney();
    draw();
  }

  function spawnBurst(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = (speed || 80) * (0.35 + Math.random());
      const life = 0.3 + Math.random() * 0.4;
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life, maxLife: 0.7, color,
        size: 1.4 + Math.random() * 2.4
      });
    }
  }

  function spawnPopup(x, y, text, color) {
    state.popups.push({
      x, y, text,
      color: color || '#fde68a',
      life: 0.9, maxLife: 0.9
    });
  }

  function spawnRing(x, y, color, maxLife) {
    state.rings.push({
      x, y, color,
      life: maxLife || 0.45,
      maxLife: maxLife || 0.45,
      radius: 12
    });
  }

  function updateEffects(dt) {
    state.particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 15 * dt;
      particle.life -= dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0);
    state.rings.forEach((ring) => {
      ring.radius += 90 * dt;
      ring.life -= dt;
    });
    state.rings = state.rings.filter((ring) => ring.life > 0);
    state.popups.forEach((popup) => {
      popup.y -= 22 * dt;
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'pickup') {
        spawnBurst(event.x, event.y, '#fbbf24', 8, 90);
        spawnPopup(event.x, event.y - 20, t('bagman.pickedUp'), '#fde68a');
      } else if (event.type === 'deliver') {
        spawnBurst(event.x, event.y, '#5eead4', 20, 150);
        spawnRing(event.x, event.y, 'rgba(94, 234, 212, ALPHA)', 0.7);
        spawnPopup(event.x, event.y - 26, `+${event.points}`, '#5eead4');
        state.banner = {
          title: format(t('bagman.deliverBanner'), { delivered: event.delivered }),
          sub: format(t('bagman.deliverSub'), { total: event.total }),
          until: now + 1000
        };
        state.flashUntil = now + 160;
        state.flashColor = 'rgba(94, 234, 212, 0.15)';
      } else if (event.type === 'drop') {
        const point = Core.cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#fbbf24', 10, 100);
        spawnPopup(point.x, point.y - 18, t('bagman.dropped'), '#fde68a');
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'stageClear') {
        spawnBurst(W / 2, 300, '#fbbf24', 28, 170);
        state.banner = {
          title: format(t('bagman.stageClearBanner'), { stage: event.stage }),
          sub: format(t('bagman.stageClearSub'), { bonus: event.bonus }),
          until: now + 1300
        };
        state.flashUntil = now + 220;
        state.flashColor = 'rgba(255, 255, 255, 0.2)';
      } else if (event.type === 'stageStart') {
        state.banner = {
          title: format(t('bagman.stageBanner'), { stage: event.stage }),
          sub: t('bagman.stageStartSub'),
          until: now + 1000
        };
      } else if (event.type === 'matchEnd') {
        syncBest();
        renderAll();
        window.setTimeout(() => {
          if (state.game.phase === 'won' || state.game.phase === 'lost') {
            scrollJourneyIntoView();
          }
        }, 30);
      }
    });
  }

  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1);
    state.lastTime = now;
    if (state.game.phase === 'playing') {
      state.accumulator += delta;
      let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12) {
        const events = Core.update(state.game, FIXED_STEP);
        if (events.length) {
          handleEvents(events);
        }
        state.accumulator -= FIXED_STEP;
        steps += 1;
      }
      if (steps >= 12) {
        state.accumulator = 0;
      }
    }
    state.hudTimer += delta;
    if (state.hudTimer >= 0.08) {
      state.hudTimer = 0;
      renderStatus();
      renderStats();
      renderActions();
      renderLog();
      renderJourney();
    }
    updateEffects(delta);
    draw();
    window.requestAnimationFrame(frame);
  }

  function scrollBoardIntoView() {
    const header = document.querySelector('.site-header');
    const offset = (header ? header.offsetHeight : 0) + 8;
    const top = canvas.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  function scrollJourneyIntoView() {
    const header = document.querySelector('.site-header');
    const offset = (header ? header.offsetHeight : 0) + 8;
    const top = journey.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  function startGame() {
    state.game = Core.create();
    Core.start(state.game);
    state.lastPhase = 'playing';
    state.accumulator = 0;
    state.hudTimer = 0;
    state.lastTime = performance.now();
    state.particles = [];
    state.rings = [];
    state.popups = [];
    state.banner = {
      title: format(t('bagman.stageBanner'), { stage: 1 }),
      sub: t('bagman.stageStartSub'),
      until: performance.now() + 1000
    };
    state.flashUntil = 0;
    state.shakeUntil = 0;
    state.logLang = null;
    state.logLength = -1;
    state.keys = [];
    renderAll();
    canvas.focus({ preventScroll: true });
    scrollBoardIntoView();
  }

  function updateKeyboardMove() {
    const last = state.keys[state.keys.length - 1];
    if (!last) {
      Core.clearDirection(state.game);
      return;
    }
    Core.setDirection(state.game, last.dx, last.dy);
  }

  moveButtons.forEach((button) => {
    const [dx, dy] = button.dataset.bagmanMove.split(',').map(Number);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      Core.setDirection(state.game, dx, dy);
      button.classList.add('is-active');
      if (button.setPointerCapture) {
        button.setPointerCapture(event.pointerId);
      }
      canvas.focus({ preventScroll: true });
    });
    const release = () => {
      button.classList.remove('is-active');
      Core.clearDirection(state.game);
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => {
      button.addEventListener(name, release);
    });
  });

  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
      return;
    }
    if (target && target.isContentEditable) {
      return;
    }
    if (event.key === 'r' || event.key === 'R') {
      event.preventDefault();
      startGame();
      return;
    }
    if (state.game.phase !== 'playing') {
      return;
    }
    const key = event.key.toLowerCase();
    let dx = 0;
    let dy = 0;
    if (key === 'arrowup' || key === 'w') {
      dy = -1;
    } else if (key === 'arrowdown' || key === 's') {
      dy = 1;
    } else if (key === 'arrowleft' || key === 'a') {
      dx = -1;
    } else if (key === 'arrowright' || key === 'd') {
      dx = 1;
    } else {
      return;
    }
    event.preventDefault();
    if (!state.keys.some((entry) => entry.key === key)) {
      state.keys.push({ key, dx, dy });
    }
    updateKeyboardMove();
  });

  document.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    const index = state.keys.findIndex((entry) => entry.key === key);
    if (index === -1) {
      return;
    }
    state.keys.splice(index, 1);
    updateKeyboardMove();
  });

  window.addEventListener('blur', () => {
    state.keys = [];
    Core.clearDirection(state.game);
    moveButtons.forEach((button) => button.classList.remove('is-active'));
  });

  document.addEventListener('languagechange', () => {
    renderAll();
    if (state.game.phase === 'playing') {
      canvas.focus({ preventScroll: true });
    }
  });

  window.addEventListener('resize', setupCanvas);

  setupCanvas();
  renderAll();
  window.requestAnimationFrame(frame);

  window.BagmanGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
