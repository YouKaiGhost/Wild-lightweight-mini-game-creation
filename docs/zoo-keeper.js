(function () {
  const Core = window.ZooKeeperCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('zoo-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('zoo-journey');
  const journeyTitle = document.getElementById('zoo-journey-title');
  const journeyText = document.getElementById('zoo-journey-text');
  const journeyNext = document.getElementById('zoo-journey-next');
  const logEl = document.getElementById('zoo-log');
  const statusDot = document.getElementById('zoo-status-dot');
  const statusText = document.getElementById('zoo-status-text');
  const scoreEl = document.getElementById('zoo-score');
  const stageEl = document.getElementById('zoo-stage');
  const livesEl = document.getElementById('zoo-lives');
  const savedEl = document.getElementById('zoo-saved');
  const trainHint = document.getElementById('zoo-train-hint');
  const bestEl = document.getElementById('zoo-best');
  const newButton = document.getElementById('zoo-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-zoo-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FOOTER_Y = 560;
  const FOOTER_H = 72;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-zoo-keeper-best';

  const ANIMAL_COLORS = [
    { body: '#f8fafc', accent: '#0f172a' },
    { body: '#a16207', accent: '#fde68a' },
    { body: '#94a3b8', accent: '#e2e8f0' },
    { body: '#fbbf24', accent: '#92400e' },
    { body: '#38bdf8', accent: '#f8fafc' },
    { body: '#fb923c', accent: '#7c2d12' }
  ];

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
      if (typeof value === 'string' && value.startsWith('zoo.')) {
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
    sky.addColorStop(0, '#0c1a10');
    sky.addColorStop(0.55, '#12301c');
    sky.addColorStop(1, '#08120b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 300, 40, 360, 300, 380);
    glow.addColorStop(0, 'rgba(163, 230, 53, 0.08)');
    glow.addColorStop(0.6, 'rgba(251, 191, 36, 0.04)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, FOOTER_Y - HEADER_H);
  }

  function drawBoardFrame() {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 12, 7, 0.9)';
    roundRect(Core.BOARD_X - 9, Core.BOARD_Y - 9, Core.BOARD_W + 18, Core.BOARD_H + 18, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(163, 230, 53, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawTiles() {
    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let col = 0; col < Core.COLS; col += 1) {
        const cell = Core.cellAt(col, row);
        const x = Core.BOARD_X + col * Core.CELL;
        const y = Core.BOARD_Y + row * Core.CELL;
        if (cell === '#') {
          const hedge = ctx.createLinearGradient(x, y, x, y + Core.CELL);
          hedge.addColorStop(0, '#365314');
          hedge.addColorStop(0.5, '#1a2e05');
          hedge.addColorStop(1, '#0f1a03');
          ctx.fillStyle = hedge;
          roundRect(x + 1, y + 1, Core.CELL - 2, Core.CELL - 2, 4);
          ctx.fill();
          ctx.strokeStyle = 'rgba(163, 230, 53, 0.16)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = 'rgba(190, 242, 100, 0.25)';
          ctx.beginPath();
          ctx.arc(x + 9, y + 9, 3, 0, Math.PI * 2);
          ctx.arc(x + 24, y + 14, 2.5, 0, Math.PI * 2);
          ctx.arc(x + 16, y + 25, 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (cell === 'G') {
          ctx.fillStyle = '#2f2a12';
          ctx.fillRect(x, y, Core.CELL, Core.CELL);
        } else {
          ctx.fillStyle = (col + row) % 2 === 0 ? '#18301e' : '#1b3522';
          ctx.fillRect(x, y, Core.CELL, Core.CELL);
          ctx.strokeStyle = 'rgba(163, 230, 53, 0.045)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, Core.CELL - 1, Core.CELL - 1);
          if ((col * 5 + row * 7) % 11 === 0) {
            ctx.fillStyle = 'rgba(190, 242, 100, 0.08)';
            ctx.fillRect(x + 8, y + 20, 3, 2);
            ctx.fillRect(x + 22, y + 9, 2, 3);
          }
        }
      }
    }
  }

  function drawGate() {
    const center = Core.cellCenter(Core.EXIT.col, Core.EXIT.row);
    const ready = state.game.chain.length > 0;
    ctx.save();
    ctx.translate(center.x, center.y);
    if (ready) {
      ctx.shadowColor = 'rgba(94, 234, 212, 0.9)';
      ctx.shadowBlur = 16;
    }
    ctx.fillStyle = ready ? 'rgba(94, 234, 212, 0.35)' : 'rgba(120, 113, 108, 0.35)';
    roundRect(-15, -12, 30, 24, 6);
    ctx.fill();
    ctx.strokeStyle = ready ? '#5eead4' : '#a8a29e';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = ready ? '#5eead4' : '#a8a29e';
    ctx.font = '900 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t('zoo.exitShort'), 0, 0);
    ctx.restore();
  }

  function drawAnimal(animal, follower) {
    const center = Core.cellCenter(animal.col, animal.row);
    const colors = ANIMAL_COLORS[animal.kind % ANIMAL_COLORS.length];
    const bob = Math.sin(state.game.time * 4 + animal.kind) * 1.3;
    ctx.save();
    ctx.translate(center.x, center.y + bob);
    if (follower) {
      ctx.scale(0.85, 0.85);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 9, 10, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.arc(-4, -2, 2, 0, Math.PI * 2);
    ctx.arc(4, -2, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 3, 2.5, 0, Math.PI * 2);
    ctx.fill();
    if (animal.kind === 2) {
      ctx.fillStyle = colors.body;
      ctx.beginPath();
      ctx.ellipse(-12, 0, 5, 8, 0, 0, Math.PI * 2);
      ctx.ellipse(12, 0, 5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (animal.kind === 3) {
      ctx.strokeStyle = colors.body;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(0, -15);
      ctx.stroke();
    } else {
      ctx.fillStyle = colors.body;
      ctx.beginPath();
      ctx.arc(-7, -8, 3.5, 0, Math.PI * 2);
      ctx.arc(7, -8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (follower) {
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(0, -17, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRival(enemy) {
    const center = Core.cellCenter(enemy.col, enemy.row);
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 10, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b91c1c';
    roundRect(-8, -8, 16, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#f1c27d';
    ctx.beginPath();
    ctx.arc(0, -10, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(0, -14, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b0f14';
    ctx.beginPath();
    ctx.arc(2, -10, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d6d3d1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(6, -4);
    ctx.lineTo(15, -12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(17, -14, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawLion(enemy) {
    const center = Core.cellCenter(enemy.col, enemy.row);
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 11, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.arc(0, -2, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b0f14';
    ctx.beginPath();
    ctx.arc(-3, -2, 1.4, 0, Math.PI * 2);
    ctx.arc(3, -2, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7c2d12';
    ctx.beginPath();
    ctx.arc(0, 3, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer() {
    const game = state.game;
    const center = Core.cellCenter(game.player.col, game.player.row);
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(center.x, center.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 10, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#065f46';
    roundRect(-8, -8, 16, 18, 5);
    ctx.fill();
    ctx.strokeStyle = '#a7f3d0';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#f1c27d';
    ctx.beginPath();
    ctx.arc(0, -10, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a3e635';
    ctx.beginPath();
    ctx.ellipse(0, -14, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -15, 6, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b0f14';
    ctx.beginPath();
    ctx.arc(2, -10, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(7, 0, 9, 3);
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
      ctx.fillStyle = popup.color || '#bbf7d0';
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
    ctx.fillStyle = 'rgba(5, 12, 7, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(163, 230, 53, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('zoo.followingLabel'), Core.BOARD_X + 16, FOOTER_Y + 18);
    ctx.fillStyle = '#a3e635';
    ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(String(game.chain.length), Core.BOARD_X + 16, FOOTER_Y + 40);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('zoo.savedLabel'), Core.BOARD_X + 150, FOOTER_Y + 18);
    ctx.fillStyle = '#5eead4';
    ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(String(game.delivered), Core.BOARD_X + 150, FOOTER_Y + 40);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('zoo.gateLabel'), Core.BOARD_X + 280, FOOTER_Y + 18);
    ctx.fillStyle = game.chain.length > 0 ? '#5eead4' : 'rgba(253, 230, 138, 0.5)';
    ctx.font = '900 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(game.chain.length > 0 ? t('zoo.gateReady') : t('zoo.gateEmpty'), Core.BOARD_X + 280, FOOTER_Y + 38);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('zoo.animalsLabel'), W - 70, FOOTER_Y + 18);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(`${game.delivered + game.chain.length}/6`, W - 70, FOOTER_Y + 40);
    ctx.restore();
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#17311e');
    header.addColorStop(1, '#08120b');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(163, 230, 53, 0.24)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f7fee7';
    ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('zoo.logo'), 26, 26);
    ctx.fillStyle = 'rgba(247, 254, 231, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('zoo.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f7fee7';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('zoo.headerStage'), { stage: game.stage, max: game.maxStage }), W - 26, 21);
    ctx.fillStyle = '#a3e635';
    ctx.fillText(format(t('zoo.headerFollowing'), { following: game.chain.length }), W - 26, 38);
    ctx.fillStyle = '#5eead4';
    ctx.fillText(format(t('zoo.headerSaved'), { saved: game.delivered }), W - 26, 55);
    const total = 6;
    const progress = (game.delivered + game.chain.length) / total;
    const barX = 26;
    const barY = HEADER_H - 6;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(163, 230, 53, 0.12)';
    roundRect(barX, barY, barW, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#a3e635';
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
    ctx.fillStyle = 'rgba(5, 12, 7, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(163, 230, 53, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f7fee7';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(230, 255, 200, 0.8)';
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
    drawTiles();
    drawGate();
    state.game.animals.forEach((animal) => {
      if (animal.delivered) {
        return;
      }
      drawAnimal(animal, animal.rescued);
    });
    state.game.enemies.forEach((enemy) => {
      if (enemy.type === 'rival') {
        drawRival(enemy);
      } else {
        drawLion(enemy);
      }
    });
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
      return t('zoo.readyStatus');
    }
    if (game.phase === 'won') {
      return t('zoo.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('zoo.lostStatus');
    }
    if (game.chain.length > 0) {
      return format(t('zoo.deliverStatus'), {
        following: game.chain.length,
        saved: game.delivered,
        stage: game.stage
      });
    }
    return format(t('zoo.playingStatus'), {
      stage: game.stage,
      saved: game.delivered
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const danger = game.enemies.some((enemy) => (
      Math.abs(enemy.col - game.player.col) + Math.abs(enemy.row - game.player.row) <= 3
    ));
    statusDot.className = `zoo-status-dot ${game.phase === 'playing' && danger ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    stageEl.textContent = format(t('zoo.stageValue'), { stage: game.stage, max: game.maxStage });
    livesEl.textContent = String(game.lives);
    savedEl.textContent = String(game.delivered);
    bestEl.textContent = state.best === null
      ? t('zoo.bestNone')
      : format(t('zoo.bestLine'), { best: state.best });
    trainHint.textContent = format(t('zoo.trainHint'), {
      following: game.chain.length,
      saved: game.delivered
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
      line.className = 'zoo-line is-system';
      line.textContent = t('zoo.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `zoo-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('zoo.readyTitle');
      journeyText.textContent = t('zoo.readyText');
      journeyNext.textContent = t('zoo.startRescue');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('zoo.wonTitle');
      journeyText.textContent = format(t('zoo.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('zoo.playAgain');
    } else {
      journeyTitle.textContent = t('zoo.lostTitle');
      journeyText.textContent = format(t('zoo.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('zoo.playAgain');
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
      color: color || '#bbf7d0',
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
      if (event.type === 'rescue') {
        spawnBurst(event.x, event.y, '#fb7185', 10, 100);
        spawnPopup(event.x, event.y - 20, `+${event.points}`, '#fda4af');
      } else if (event.type === 'deliver') {
        const gate = Core.cellCenter(Core.EXIT.col, Core.EXIT.row);
        spawnBurst(gate.x, gate.y, '#5eead4', 24, 150);
        spawnRing(gate.x, gate.y, 'rgba(94, 234, 212, ALPHA)', 0.7);
        spawnPopup(gate.x, gate.y - 26, `+${event.points}`, '#5eead4');
        state.banner = {
          title: format(t('zoo.deliverBanner'), { count: event.count }),
          sub: format(t('zoo.deliverSub'), { saved: event.delivered }),
          until: now + 1000
        };
        state.flashUntil = now + 160;
        state.flashColor = 'rgba(94, 234, 212, 0.16)';
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'stageClear') {
        spawnBurst(W / 2, 300, '#fbbf24', 28, 170);
        state.banner = {
          title: format(t('zoo.stageClearBanner'), { stage: event.stage }),
          sub: format(t('zoo.stageClearSub'), { bonus: event.bonus }),
          until: now + 1300
        };
        state.flashUntil = now + 220;
        state.flashColor = 'rgba(255, 255, 255, 0.2)';
      } else if (event.type === 'stageStart') {
        state.banner = {
          title: format(t('zoo.stageBanner'), { stage: event.stage }),
          sub: t('zoo.stageStartSub'),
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
      title: format(t('zoo.stageBanner'), { stage: 1 }),
      sub: t('zoo.stageStartSub'),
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
    const [dx, dy] = button.dataset.zooMove.split(',').map(Number);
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

  window.ZooKeeperGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
