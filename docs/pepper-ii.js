(function () {
  const Core = window.PepperCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('pepper-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('pepper-journey');
  const journeyTitle = document.getElementById('pepper-journey-title');
  const journeyText = document.getElementById('pepper-journey-text');
  const journeyNext = document.getElementById('pepper-journey-next');
  const logEl = document.getElementById('pepper-log');
  const statusDot = document.getElementById('pepper-status-dot');
  const statusText = document.getElementById('pepper-status-text');
  const scoreEl = document.getElementById('pepper-score');
  const stageEl = document.getElementById('pepper-stage');
  const livesEl = document.getElementById('pepper-lives');
  const peppersEl = document.getElementById('pepper-peppers');
  const bestEl = document.getElementById('pepper-best');
  const newButton = document.getElementById('pepper-new');
  const fireButton = document.getElementById('pepper-fire');
  const moveButtons = Array.from(document.querySelectorAll('[data-pepper-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FOOTER_Y = 560;
  const FOOTER_H = 72;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-pepper-ii-best';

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
      if (typeof value === 'string' && value.startsWith('pepper.')) {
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
    sky.addColorStop(0, '#150b1e');
    sky.addColorStop(0.55, '#1d1029');
    sky.addColorStop(1, '#0b0710');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 300, 40, 360, 300, 360);
    glow.addColorStop(0, 'rgba(192, 132, 252, 0.08)');
    glow.addColorStop(0.6, 'rgba(94, 234, 212, 0.04)');
    glow.addColorStop(1, 'rgba(94, 234, 212, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, FOOTER_Y - HEADER_H);
  }

  function drawBoardFrame() {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 4, 12, 0.9)';
    roundRect(Core.BOARD_X - 9, Core.BOARD_Y - 9, Core.BOARD_W + 18, Core.BOARD_H + 18, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.35)';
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
          const stone = ctx.createLinearGradient(x, y, x, y + Core.CELL);
          stone.addColorStop(0, '#4c3560');
          stone.addColorStop(0.5, '#33213f');
          stone.addColorStop(1, '#1d1226');
          ctx.fillStyle = stone;
          roundRect(x + 1, y + 1, Core.CELL - 2, Core.CELL - 2, 4);
          ctx.fill();
          ctx.strokeStyle = 'rgba(216, 180, 254, 0.12)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.fillRect(x + 6, y + 5, Core.CELL - 12, 2);
        } else {
          ctx.fillStyle = (col + row) % 2 === 0 ? '#171021' : '#1a1326';
          ctx.fillRect(x, y, Core.CELL, Core.CELL);
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.06)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, Core.CELL - 1, Core.CELL - 1);
        }
      }
    }
  }

  function drawShafts() {
    Core.HOLES.forEach((col) => {
      const x = Core.BOARD_X + col * Core.CELL + Core.CELL / 2;
      const y1 = Core.BOARD_Y + 5 * Core.CELL + Core.CELL / 2;
      const y2 = Core.BOARD_Y + 7 * Core.CELL + Core.CELL / 2;
      ctx.save();
      const beam = ctx.createLinearGradient(x - 12, 0, x + 12, 0);
      beam.addColorStop(0, 'rgba(88, 28, 135, 0)');
      beam.addColorStop(0.5, 'rgba(192, 132, 252, 0.22)');
      beam.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = beam;
      ctx.fillRect(x - 12, y1 - 8, 24, y2 - y1 + 16);
      ctx.strokeStyle = 'rgba(216, 180, 254, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(x, y1);
      ctx.lineTo(x, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const y of [y1, y2]) {
        ctx.strokeStyle = 'rgba(216, 180, 254, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x, y, 14, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(88, 28, 135, 0.4)';
        ctx.fill();
      }
      ctx.strokeStyle = '#e9d5ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 4, y1 + 8);
      ctx.lineTo(x, y1 + 13);
      ctx.lineTo(x + 4, y1 + 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 4, y2 - 8);
      ctx.lineTo(x, y2 - 13);
      ctx.lineTo(x + 4, y2 - 8);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawHatches() {
    Core.HATCHES.forEach((hatch) => {
      const center = Core.cellCenter(hatch.col, hatch.row);
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.fillStyle = 'rgba(127, 29, 29, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      ctx.stroke();
      for (let bar = -1; bar <= 1; bar += 1) {
        ctx.beginPath();
        ctx.moveTo(-10, bar * 5);
        ctx.lineTo(10, bar * 5);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  function drawExit() {
    const center = Core.cellCenter(Core.EXIT.col, Core.EXIT.row);
    const open = state.game.exitOpen;
    ctx.save();
    ctx.translate(center.x, center.y);
    if (open) {
      ctx.shadowColor = 'rgba(94, 234, 212, 0.9)';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#5eead4';
      roundRect(-13, -12, 26, 24, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#083344';
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.lineTo(0, 4);
      ctx.lineTo(6, -2);
      ctx.strokeStyle = '#083344';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else {
      ctx.fillStyle = '#3b2a4a';
      roundRect(-13, -12, 26, 24, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(216, 180, 254, 0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, -2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-1.5, -2, 3, 6);
    }
    ctx.restore();
  }

  function drawPeppers() {
    state.game.peppers.forEach((pepperKey) => {
      const [col, row] = pepperKey.split(',').map(Number);
      const center = Core.cellCenter(col, row);
      const bob = Math.sin(state.game.time * 4 + col + row) * 1.6;
      ctx.save();
      ctx.translate(center.x, center.y + bob);
      ctx.shadowColor = 'rgba(248, 113, 113, 0.9)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(-5, -8);
      ctx.quadraticCurveTo(8, -2, 4, 9);
      ctx.quadraticCurveTo(-6, 8, -7, -2);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-5, -8);
      ctx.lineTo(-2, -13);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.beginPath();
      ctx.arc(-1, -2, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawEnemy(enemy, index) {
    const center = Core.cellCenter(enemy.col, enemy.row);
    const bob = Math.sin(state.game.time * 6 + index) * 1.5;
    ctx.save();
    ctx.translate(center.x, center.y + bob);
    ctx.shadowColor = 'rgba(192, 132, 252, 0.8)';
    ctx.shadowBlur = 9;
    ctx.fillStyle = '#a855f7';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2;
    for (let leg = -1; leg <= 1; leg += 1) {
      ctx.beginPath();
      ctx.moveTo(leg * 6, 7);
      ctx.lineTo(leg * 9, 13);
      ctx.stroke();
    }
    ctx.fillStyle = '#f5d0fe';
    ctx.beginPath();
    ctx.arc(-4, -2, 2.6, 0, Math.PI * 2);
    ctx.arc(4, -2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b0764';
    ctx.beginPath();
    ctx.arc(-4, -2, 1.2, 0, Math.PI * 2);
    ctx.arc(4, -2, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBullets() {
    state.game.bullets.forEach((bullet) => {
      const angle = Math.atan2(bullet.vy, bullet.vx);
      ctx.save();
      ctx.translate(bullet.x, bullet.y);
      ctx.rotate(angle);
      ctx.shadowColor = 'rgba(253, 230, 138, 0.9)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#fef3c7';
      roundRect(-7, -2, 14, 4, 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawPlayer() {
    const game = state.game;
    const center = Core.cellCenter(game.player.col, game.player.row);
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const angle = Math.atan2(game.player.facingY, game.player.facingX || 0.0001);
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(center.x, center.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(224, 242, 254, 0.7)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#e0f2fe';
    roundRect(-8, -9, 15, 18, 5);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#7c3aed';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(-8, 1, 15, 3);
    ctx.fillStyle = '#f1c27d';
    ctx.beginPath();
    ctx.arc(3, -1, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(5, -1, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    roundRect(7, 2, 13, 4, 1.5);
    ctx.fill();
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
    ctx.fillStyle = 'rgba(8, 4, 12, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('pepper.fireLabel'), Core.BOARD_X + 16, FOOTER_Y + 18);
    const ready = game.fireCooldown <= 0;
    const barW = 100;
    ctx.fillStyle = 'rgba(253, 230, 138, 0.14)';
    roundRect(Core.BOARD_X + 16, FOOTER_Y + 30, barW, 6, 3);
    ctx.fill();
    ctx.fillStyle = ready ? '#5eead4' : '#fbbf24';
    const fill = ready ? 1 : 1 - game.fireCooldown / Core.FIRE_COOLDOWN;
    roundRect(Core.BOARD_X + 16, FOOTER_Y + 30, Math.max(3, barW * fill), 6, 3);
    ctx.fill();
    ctx.fillStyle = ready ? '#5eead4' : 'rgba(253, 230, 138, 0.55)';
    ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t(ready ? 'pepper.fireReady' : 'pepper.fireCooling'), Core.BOARD_X + 16, FOOTER_Y + 48);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('pepper.floorLabel'), Core.BOARD_X + 160, FOOTER_Y + 18);
    ctx.fillStyle = '#c084fc';
    ctx.font = '900 14px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t(game.player.level === 'upper' ? 'pepper.levelUpper' : 'pepper.levelLower'), Core.BOARD_X + 160, FOOTER_Y + 38);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('pepper.peppersLabel'), Core.BOARD_X + 290, FOOTER_Y + 18);
    ctx.fillStyle = '#ef4444';
    ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(String(game.peppers.size), Core.BOARD_X + 290, FOOTER_Y + 38);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('pepper.exitLabel'), Core.BOARD_X + 400, FOOTER_Y + 18);
    ctx.fillStyle = game.exitOpen ? '#5eead4' : '#fbbf24';
    ctx.font = '900 14px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t(game.exitOpen ? 'pepper.exitOpenLabel' : 'pepper.exitSealed'), Core.BOARD_X + 400, FOOTER_Y + 38);
    ctx.restore();
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#271534');
    header.addColorStop(1, '#0b0710');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(192, 132, 252, 0.24)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5e8ff';
    ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('pepper.logo'), 26, 26);
    ctx.fillStyle = 'rgba(245, 232, 255, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('pepper.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f5e8ff';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('pepper.headerStage'), { stage: game.stage, max: game.maxStage }), W - 26, 21);
    ctx.fillStyle = '#ef4444';
    ctx.fillText(format(t('pepper.headerPeppers'), { peppers: game.peppers.size }), W - 26, 38);
    ctx.fillStyle = game.exitOpen ? '#5eead4' : 'rgba(251, 191, 36, 0.8)';
    ctx.fillText(t(game.exitOpen ? 'pepper.headerExitOpen' : 'pepper.headerExitSealed'), W - 26, 55);
    const total = 6;
    const collected = total - game.peppers.size;
    const barX = 26;
    const barY = HEADER_H - 6;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
    roundRect(barX, barY, barW, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    roundRect(barX, barY, Math.max(3, barW * (collected / total)), 3, 1.5);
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
    ctx.fillStyle = 'rgba(8, 4, 12, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f5e8ff';
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(238, 220, 255, 0.8)';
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
    drawShafts();
    drawHatches();
    drawExit();
    drawPeppers();
    state.game.enemies.forEach((enemy, index) => drawEnemy(enemy, index));
    drawBullets();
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
      return t('pepper.readyStatus');
    }
    if (game.phase === 'won') {
      return t('pepper.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('pepper.lostStatus');
    }
    return format(t('pepper.playingStatus'), {
      stage: game.stage,
      floor: t(game.player.level === 'upper' ? 'pepper.floorUpper' : 'pepper.floorLower'),
      peppers: game.peppers.size,
      exit: t(game.exitOpen ? 'pepper.exitOpenShort' : 'pepper.exitSealedShort')
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const danger = game.enemies.some((enemy) => (
      enemy.level === game.player.level
      && Math.abs(enemy.col - game.player.col) + Math.abs(enemy.row - game.player.row) <= 3
    ));
    statusDot.className = `pepper-status-dot ${game.phase === 'playing' && danger ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    stageEl.textContent = format(t('pepper.stageValue'), { stage: game.stage, max: game.maxStage });
    livesEl.textContent = String(game.lives);
    peppersEl.textContent = String(game.peppers.size);
    bestEl.textContent = state.best === null
      ? t('pepper.bestNone')
      : format(t('pepper.bestLine'), { best: state.best });
  }

  function renderActions() {
    const game = state.game;
    const playing = game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
    fireButton.disabled = !playing;
    fireButton.classList.toggle('is-active', playing && game.firing);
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
      line.className = 'pepper-line is-system';
      line.textContent = t('pepper.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `pepper-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('pepper.readyTitle');
      journeyText.textContent = t('pepper.readyText');
      journeyNext.textContent = t('pepper.startRaid');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('pepper.wonTitle');
      journeyText.textContent = format(t('pepper.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('pepper.playAgain');
    } else {
      journeyTitle.textContent = t('pepper.lostTitle');
      journeyText.textContent = format(t('pepper.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('pepper.playAgain');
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
      if (event.type === 'pepper') {
        const point = Core.cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#ef4444', 12, 120);
        spawnPopup(point.x, point.y - 20, `+${event.points}`, '#fda4af');
      } else if (event.type === 'enemyKill') {
        spawnBurst(event.x, event.y, '#c084fc', 14, 130);
        spawnPopup(event.x, event.y - 18, `+${event.points}`, '#e9d5ff');
        state.shakeUntil = now + 100;
      } else if (event.type === 'shaft') {
        const point = Core.cellCenter(event.col, event.row);
        spawnRing(point.x, point.y, 'rgba(192, 132, 252, ALPHA)', 0.5);
        spawnBurst(point.x, point.y, '#c084fc', 10, 90);
      } else if (event.type === 'fire') {
        spawnBurst(event.x, event.y, '#fef3c7', 2, 40);
      } else if (event.type === 'exitOpen') {
        const point = Core.cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#5eead4', 20, 140);
        state.banner = {
          title: t('pepper.exitBanner'),
          sub: t('pepper.exitSub'),
          until: now + 1200
        };
        state.flashUntil = now + 200;
        state.flashColor = 'rgba(94, 234, 212, 0.18)';
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'stageClear') {
        spawnBurst(W / 2, 300, '#fbbf24', 28, 170);
        state.banner = {
          title: format(t('pepper.stageClearBanner'), { stage: event.stage }),
          sub: format(t('pepper.stageClearSub'), { bonus: event.bonus }),
          until: now + 1300
        };
        state.flashUntil = now + 220;
        state.flashColor = 'rgba(255, 255, 255, 0.2)';
      } else if (event.type === 'stageStart') {
        state.banner = {
          title: format(t('pepper.stageBanner'), { stage: event.stage }),
          sub: t('pepper.stageStartSub'),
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
      title: format(t('pepper.stageBanner'), { stage: 1 }),
      sub: t('pepper.stageStartSub'),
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
    const [dx, dy] = button.dataset.pepperMove.split(',').map(Number);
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

  fireButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    Core.setFiring(state.game, true);
    fireButton.classList.add('is-active');
    if (fireButton.setPointerCapture) {
      fireButton.setPointerCapture(event.pointerId);
    }
    canvas.focus({ preventScroll: true });
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => {
    fireButton.addEventListener(name, () => {
      fireButton.classList.remove('is-active');
      Core.setFiring(state.game, false);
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
    if (key === ' ' || key === 'enter') {
      if (target && target.closest && target.closest('button, a')) {
        return;
      }
      event.preventDefault();
      Core.setFiring(state.game, true);
      return;
    }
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
    if (key === ' ' || key === 'enter') {
      Core.setFiring(state.game, false);
      return;
    }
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
    Core.setFiring(state.game, false);
    fireButton.classList.remove('is-active');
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

  window.PepperGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
