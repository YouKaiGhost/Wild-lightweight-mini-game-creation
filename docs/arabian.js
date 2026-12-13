(function () {
  const Core = window.ArabianCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('arabian-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('arabian-journey');
  const journeyTitle = document.getElementById('arabian-journey-title');
  const journeyText = document.getElementById('arabian-journey-text');
  const journeyNext = document.getElementById('arabian-journey-next');
  const logEl = document.getElementById('arabian-log');
  const statusDot = document.getElementById('arabian-status-dot');
  const statusText = document.getElementById('arabian-status-text');
  const scoreEl = document.getElementById('arabian-score');
  const palaceEl = document.getElementById('arabian-palace');
  const livesEl = document.getElementById('arabian-lives');
  const lampsEl = document.getElementById('arabian-lamps');
  const bestEl = document.getElementById('arabian-best');
  const newButton = document.getElementById('arabian-new');
  const kickButton = document.getElementById('arabian-kick');
  const moveButtons = Array.from(document.querySelectorAll('[data-arabian-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FOOTER_Y = 536;
  const FOOTER_H = 82;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-arabian-best';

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
    kicks: [],
    banner: null,
    flashUntil: 0,
    flashColor: 'rgba(255, 255, 255, 0.35)',
    shakeUntil: 0,
    logLang: null,
    logLength: -1,
    keys: []
  };

  const stars = Array.from({ length: 52 }, (_, index) => ({
    x: (index * 149.7 + 23) % W,
    y: HEADER_H + (index * 67.9) % (FOOTER_Y - HEADER_H),
    alpha: 0.04 + (index % 5) * 0.025,
    size: index % 11 === 0 ? 2 : 1
  }));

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
      if (typeof value === 'string' && value.startsWith('arabian.')) {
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
    sky.addColorStop(0, '#0d1a2b');
    sky.addColorStop(0.55, '#122b38');
    sky.addColorStop(1, '#08131d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 300, 40, 360, 300, 380);
    glow.addColorStop(0, 'rgba(45, 212, 191, 0.09)');
    glow.addColorStop(0.6, 'rgba(251, 191, 36, 0.05)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, FOOTER_Y - HEADER_H);
    stars.forEach((star) => {
      ctx.fillStyle = `rgba(214, 245, 255, ${star.alpha})`;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    });
    // Distant palace arches.
    ctx.save();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.07)';
    ctx.lineWidth = 2;
    for (let index = 0; index < 3; index += 1) {
      const x = 120 + index * 200;
      ctx.beginPath();
      ctx.moveTo(x, FOOTER_Y - 10);
      ctx.lineTo(x, HEADER_H + 160);
      ctx.quadraticCurveTo(x + 70, HEADER_H + 70, x + 140, HEADER_H + 160);
      ctx.lineTo(x + 140, FOOTER_Y - 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBoardFrame() {
    ctx.save();
    const board = ctx.createLinearGradient(0, Core.BOARD_Y, 0, Core.BOARD_Y + Core.BOARD_H);
    board.addColorStop(0, 'rgba(8, 20, 30, 0.92)');
    board.addColorStop(1, 'rgba(12, 31, 40, 0.92)');
    ctx.fillStyle = board;
    roundRect(Core.BOARD_X - 10, Core.BOARD_Y - 10, Core.BOARD_W + 20, Core.BOARD_H + 20, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawLadder(col, top, bottom) {
    const x = Core.BOARD_X + col * Core.CELL + Core.CELL / 2;
    const y1 = Core.BOARD_Y + top * Core.CELL + Core.CELL * 0.8;
    const y2 = Core.BOARD_Y + bottom * Core.CELL + Core.CELL * 0.8;
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 121, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 11, y1);
    ctx.lineTo(x - 11, y2);
    ctx.moveTo(x + 11, y1);
    ctx.lineTo(x + 11, y2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(250, 204, 121, 0.45)';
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
    Core.LADDERS.forEach((ladder) => drawLadder(ladder.col, ladder.top, ladder.bottom));
    Core.PLATFORM_ROWS.forEach((row, index) => {
      const y = Core.BOARD_Y + row * Core.CELL + Core.CELL * 0.8;
      const x1 = Core.BOARD_X + Core.CELL * 0.9;
      const x2 = Core.BOARD_X + (Core.COLS - 1) * Core.CELL - Core.CELL * 0.1;
      const slab = ctx.createLinearGradient(0, y - 9, 0, y + 10);
      slab.addColorStop(0, '#d9a85c');
      slab.addColorStop(0.4, '#a9743a');
      slab.addColorStop(1, '#5c3b1e');
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = slab;
      roundRect(x1, y - 9, x2 - x1, 18, 7);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255, 246, 214, 0.35)';
      ctx.fillRect(x1 + 10, y - 7, x2 - x1 - 20, 2);
      ctx.fillStyle = 'rgba(88, 55, 24, 0.4)';
      for (let x = x1 + 26; x < x2 - 14; x += 44) {
        ctx.fillRect(x, y - 1, 2, 7);
      }
      ctx.restore();
      if (index === 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
        ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(t('arabian.topFloor'), (x1 + x2) / 2, y - 16);
        ctx.restore();
      }
    });
  }

  function drawDoor() {
    const game = state.game;
    const center = Core.cellCenter(Core.EXIT.col, Core.EXIT.row);
    const x = center.x;
    const bottom = Core.BOARD_Y + Core.EXIT.row * Core.CELL + Core.CELL * 0.8;
    ctx.save();
    if (game.exitOpen) {
      ctx.shadowColor = 'rgba(94, 234, 212, 0.85)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      ctx.moveTo(x - 16, bottom);
      ctx.lineTo(x - 16, bottom - 26);
      ctx.quadraticCurveTo(x, bottom - 48, x + 16, bottom - 26);
      ctx.lineTo(x + 16, bottom);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(8, 30, 34, 0.55)';
      ctx.beginPath();
      ctx.moveTo(x - 10, bottom);
      ctx.lineTo(x - 10, bottom - 24);
      ctx.quadraticCurveTo(x, bottom - 39, x + 10, bottom - 24);
      ctx.lineTo(x + 10, bottom);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(t('arabian.openShort'), x, bottom - 12);
    } else {
      ctx.fillStyle = '#5b3a1e';
      ctx.beginPath();
      ctx.moveTo(x - 16, bottom);
      ctx.lineTo(x - 16, bottom - 26);
      ctx.quadraticCurveTo(x, bottom - 48, x + 16, bottom - 26);
      ctx.lineTo(x + 16, bottom);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(x, bottom - 18, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 2, bottom - 18, 4, 9);
    }
    ctx.restore();
  }

  function drawLamps() {
    const time = state.game.time;
    state.game.lamps.forEach((lampKey) => {
      const [col, row] = lampKey.split(',').map(Number);
      const center = Core.cellCenter(col, row);
      const bob = Math.sin(time * 3.2 + col + row) * 1.5;
      const x = center.x;
      const y = center.y - 5 + bob;
      ctx.save();
      ctx.translate(x, y);
      ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.ellipse(-1, 4, 9, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(8, 2);
      ctx.lineTo(15, -1);
      ctx.lineTo(10, 7);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-2, -3, 6, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      const flame = 1 + Math.sin(time * 12 + col) * 0.12;
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(-1, -9);
      ctx.quadraticCurveTo(4, -4, 1, -1);
      ctx.quadraticCurveTo(-4, -3, -1, -9);
      ctx.fill();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.ellipse(-0.5, -2, 1.8, 2.6 * flame, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawFalcon(bird, index) {
    const flap = Math.sin(state.game.time * 13 + bird.phase) * 0.7;
    const facing = bird.vx >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.scale(facing, 1);
    ctx.rotate(flap * 0.12);
    ctx.shadowColor = 'rgba(251, 113, 133, 0.55)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-3, -3);
    ctx.lineTo(-16, -14 - flap * 8);
    ctx.lineTo(-6, 1);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-3, 3);
    ctx.lineTo(-16, 14 + flap * 8);
    ctx.lineTo(-6, -1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(5, 1, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(18, 2);
    ctx.lineTo(11, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.arc(7, -2, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(7.5, -2, 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPrince() {
    const game = state.game;
    const center = Core.cellCenter(game.player.col, game.player.row);
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const facing = game.player.facing >= 0 ? 1 : -1;
    const bob = Math.sin(game.time * 9) * 1.2;
    const kicking = game.player.kickTimer > 0.2;
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(center.x, center.y - 6 + bob);
    ctx.scale(facing, 1);
    ctx.shadowColor = 'rgba(254, 243, 199, 0.7)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-9, 16);
    ctx.lineTo(-7, -4);
    ctx.quadraticCurveTo(0, -10, 7, -4);
    ctx.lineTo(9, 16);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(8, 0);
    ctx.lineTo(6, 5);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f1c27d';
    ctx.beginPath();
    ctx.arc(0, -13, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, -17, 8, Math.PI, Math.PI * 2);
    ctx.lineTo(8, -14);
    ctx.lineTo(-8, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-1, -24);
    ctx.quadraticCurveTo(6, -30, 10, -24);
    ctx.quadraticCurveTo(5, -22, 2, -18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(3, -13, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f1c27d';
    ctx.lineWidth = 2.4;
    if (kicking) {
      ctx.beginPath();
      ctx.moveTo(6, 15);
      ctx.lineTo(18, 11);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-1, 16);
      ctx.lineTo(-5, 20);
      ctx.moveTo(3, 16);
      ctx.lineTo(7, 20);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEffects() {
    state.kicks.forEach((kick) => {
      const alpha = Math.max(0, kick.life / kick.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      if (kick.dir > 0) {
        ctx.arc(kick.x + 6, kick.y, 30, -1.1, 1.1);
      } else {
        ctx.arc(kick.x - 6, kick.y, 30, Math.PI - 1.1, Math.PI + 1.1);
      }
      ctx.stroke();
      ctx.restore();
    });
    state.rings.forEach((ring) => {
      const alpha = Math.max(0, ring.life / ring.maxLife);
      ctx.save();
      ctx.strokeStyle = ring.color.replace('ALPHA', String(alpha * 0.75));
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
    ctx.fillStyle = 'rgba(6, 16, 24, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('arabian.kickLabel'), Core.BOARD_X + 18, FOOTER_Y + 18);
    const ready = game.player.kickTimer <= 0;
    const barW = 150;
    ctx.fillStyle = 'rgba(253, 230, 138, 0.16)';
    roundRect(Core.BOARD_X + 18, FOOTER_Y + 30, barW, 6, 3);
    ctx.fill();
    ctx.fillStyle = ready ? '#5eead4' : '#fbbf24';
    const fill = ready ? 1 : 1 - game.player.kickTimer / 0.5;
    roundRect(Core.BOARD_X + 18, FOOTER_Y + 30, Math.max(3, barW * fill), 6, 3);
    ctx.fill();
    ctx.fillStyle = ready ? '#5eead4' : 'rgba(253, 230, 138, 0.55)';
    ctx.font = '900 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t(ready ? 'arabian.kickReady' : 'arabian.kickCooling'), Core.BOARD_X + 18, FOOTER_Y + 50);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('arabian.doorLabel'), Core.BOARD_X + 232, FOOTER_Y + 18);
    ctx.fillStyle = game.exitOpen ? '#5eead4' : '#fbbf24';
    ctx.font = '900 15px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t(game.exitOpen ? 'arabian.doorOpenLabel' : 'arabian.doorSealed'), Core.BOARD_X + 232, FOOTER_Y + 38);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.42)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('arabian.doorHint'), Core.BOARD_X + 232, FOOTER_Y + 54);

    const rightX = W - 80;
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('arabian.lampsLabel'), rightX, FOOTER_Y + 18);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(String(game.lamps.size), rightX, FOOTER_Y + 40);
    ctx.fillStyle = 'rgba(251, 113, 133, 0.75)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('arabian.falconsLeft'), { falcons: game.birds.length }), rightX, FOOTER_Y + 55);
    ctx.restore();
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#123041');
    header.addColorStop(1, '#08131d');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('arabian.logo'), 26, 26);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('arabian.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('arabian.palaceShort'), { stage: game.stage, max: game.maxStage }), W - 26, 21);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(format(t('arabian.lampsShort'), { lamps: game.lamps.size }), W - 26, 38);
    ctx.fillStyle = 'rgba(251, 113, 133, 0.85)';
    ctx.fillText(format(t('arabian.falconsShort'), { falcons: game.birds.length }), W - 26, 55);
    const total = game.stage === 1 ? 6 : game.stage === 2 ? 7 : 8;
    const collected = Math.max(0, total - game.lamps.size);
    const barX = 26;
    const barY = HEADER_H - 6;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.12)';
    roundRect(barX, barY, barW, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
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
    const width = 410;
    const height = 88;
    const x = (W - width) / 2;
    const y = 280;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(8, 20, 30, 0.94)';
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
    roundRect(Core.BOARD_X - 10, Core.BOARD_Y - 10, Core.BOARD_W + 20, Core.BOARD_H + 20, 18);
    ctx.clip();
    drawPlatforms();
    drawDoor();
    drawLamps();
    state.game.birds.forEach((bird, index) => drawFalcon(bird, index));
    drawPrince();
    drawEffects();
    ctx.restore();
    ctx.restore();
    drawFooter();
    drawHeader();
    drawBanner();
    drawFlash();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 500);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.46)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('arabian.readyStatus');
    }
    if (game.phase === 'won') {
      return t('arabian.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('arabian.lostStatus');
    }
    return format(t('arabian.playingStatus'), {
      stage: game.stage,
      lamps: game.lamps.size,
      door: t(game.exitOpen ? 'arabian.doorOpenShort' : 'arabian.doorSealedShort')
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const center = Core.cellCenter(game.player.col, game.player.row);
    const danger = game.birds.some((bird) => Math.hypot(bird.x - center.x, bird.y - center.y) < 90);
    statusDot.className = `arabian-status-dot ${game.phase === 'playing' && danger ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    palaceEl.textContent = format(t('arabian.palaceValue'), { stage: game.stage, max: game.maxStage });
    livesEl.textContent = String(game.lives);
    lampsEl.textContent = String(game.lamps.size);
    bestEl.textContent = state.best === null
      ? t('arabian.bestNone')
      : format(t('arabian.bestLine'), { best: state.best });
  }

  function renderActions() {
    const game = state.game;
    const playing = game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
    const cooling = game.player.kickTimer > 0.01;
    kickButton.disabled = !playing || cooling;
    kickButton.classList.toggle('is-cooling', playing && cooling);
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
      line.className = 'arabian-line is-system';
      line.textContent = t('arabian.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `arabian-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('arabian.readyTitle');
      journeyText.textContent = t('arabian.readyText');
      journeyNext.textContent = t('arabian.startClimb');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('arabian.wonTitle');
      journeyText.textContent = format(t('arabian.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('arabian.playAgain');
    } else {
      journeyTitle.textContent = t('arabian.lostTitle');
      journeyText.textContent = format(t('arabian.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('arabian.playAgain');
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
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life,
        maxLife: 0.7,
        color,
        size: 1.4 + Math.random() * 2.4
      });
    }
  }

  function spawnPopup(x, y, text, color) {
    state.popups.push({
      x,
      y,
      text,
      color: color || '#fde68a',
      life: 0.9,
      maxLife: 0.9
    });
  }

  function spawnRing(x, y, color, maxLife) {
    state.rings.push({
      x,
      y,
      color,
      life: maxLife || 0.45,
      maxLife: maxLife || 0.45,
      radius: 12
    });
  }

  function updateEffects(dt) {
    state.kicks.forEach((kick) => {
      kick.life -= dt;
    });
    state.kicks = state.kicks.filter((kick) => kick.life > 0);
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
      if (event.type === 'lamp') {
        const point = Core.cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#fbbf24', 10, 90);
        spawnPopup(point.x, point.y - 20, `+${event.points}`, '#fbbf24');
      } else if (event.type === 'birdKill') {
        spawnBurst(event.x, event.y, '#fb7185', 16, 130);
        spawnRing(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.6);
        spawnPopup(event.x, event.y - 18, `+${event.points}`, '#fda4af');
        state.shakeUntil = now + 140;
      } else if (event.type === 'kick') {
        state.kicks.push({
          x: event.x,
          y: event.y,
          dir: event.dir,
          life: 0.18,
          maxLife: 0.18
        });
      } else if (event.type === 'doorOpen') {
        const point = Core.cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#5eead4', 24, 150);
        spawnRing(point.x, point.y, 'rgba(94, 234, 212, ALPHA)', 0.8);
        state.banner = {
          title: t('arabian.doorBanner'),
          sub: t('arabian.doorSub'),
          until: now + 1300
        };
        state.flashUntil = now + 220;
        state.flashColor = 'rgba(94, 234, 212, 0.2)';
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'stageClear') {
        spawnBurst(W / 2, 300, '#fbbf24', 30, 170);
        state.banner = {
          title: format(t('arabian.stageClearBanner'), { stage: event.stage }),
          sub: format(t('arabian.stageClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 255, 255, 0.24)';
        state.shakeUntil = now + 300;
      } else if (event.type === 'stageStart') {
        state.banner = {
          title: format(t('arabian.stageBanner'), { stage: event.stage }),
          sub: t('arabian.stageStartSub'),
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
    state.kicks = [];
    state.banner = {
      title: format(t('arabian.stageBanner'), { stage: 1 }),
      sub: t('arabian.stageStartSub'),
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

  function useKick() {
    if (state.game.phase !== 'playing') {
      return;
    }
    const events = Core.kick(state.game);
    handleEvents(events);
    renderAll();
  }

  moveButtons.forEach((button) => {
    const [dx, dy] = button.dataset.arabianMove.split(',').map(Number);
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

  kickButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    useKick();
    canvas.focus({ preventScroll: true });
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
      if (!event.repeat) {
        useKick();
      }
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

  window.ArabianGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
