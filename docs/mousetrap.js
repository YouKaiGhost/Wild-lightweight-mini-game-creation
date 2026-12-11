(function () {
  const Core = window.MousetrapCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('mousetrap-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('mousetrap-journey');
  const journeyTitle = document.getElementById('mousetrap-journey-title');
  const journeyText = document.getElementById('mousetrap-journey-text');
  const journeyNext = document.getElementById('mousetrap-journey-next');
  const logEl = document.getElementById('mousetrap-log');
  const statusDot = document.getElementById('mousetrap-status-dot');
  const statusText = document.getElementById('mousetrap-status-text');
  const scoreEl = document.getElementById('mousetrap-score');
  const stageEl = document.getElementById('mousetrap-stage');
  const livesEl = document.getElementById('mousetrap-lives');
  const cheeseEl = document.getElementById('mousetrap-cheese');
  const bestEl = document.getElementById('mousetrap-best');
  const newButton = document.getElementById('mousetrap-new');
  const gateButton = document.getElementById('mousetrap-gates');
  const moveButtons = Array.from(document.querySelectorAll('[data-mousetrap-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FOOTER_Y = 496;
  const FOOTER_H = 122;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-mousetrap-best';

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

  const dust = Array.from({ length: 46 }, (_, index) => ({
    x: (index * 137.7 + 31) % W,
    y: HEADER_H + (index * 71.3) % (H - HEADER_H),
    alpha: 0.03 + (index % 4) * 0.02,
    size: index % 9 === 0 ? 2 : 1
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
      if (typeof value === 'string' && value.startsWith('mousetrap.')) {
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
    sky.addColorStop(0, '#1b1220');
    sky.addColorStop(0.55, '#221728');
    sky.addColorStop(1, '#0e0a12');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 300, 40, 360, 300, 380);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.08)');
    glow.addColorStop(0.55, 'rgba(168, 85, 247, 0.05)');
    glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    dust.forEach((speck) => {
      ctx.fillStyle = `rgba(255, 240, 200, ${speck.alpha})`;
      ctx.fillRect(speck.x, speck.y, speck.size, speck.size);
    });
  }

  function drawFloor() {
    ctx.save();
    ctx.fillStyle = '#160f1c';
    roundRect(Core.BOARD_X, Core.BOARD_Y, Core.COLS * Core.CELL, Core.ROWS * Core.CELL, 14);
    ctx.fill();
    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let col = 0; col < Core.COLS; col += 1) {
        const x = Core.BOARD_X + col * Core.CELL;
        const y = Core.BOARD_Y + row * Core.CELL;
        ctx.fillStyle = (col + row) % 2 === 0 ? 'rgba(255, 255, 255, 0.018)' : 'rgba(0, 0, 0, 0.06)';
        ctx.fillRect(x + 1, y + 1, Core.CELL - 2, Core.CELL - 2);
      }
    }
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 2;
    roundRect(Core.BOARD_X - 7, Core.BOARD_Y - 7, Core.COLS * Core.CELL + 14, Core.ROWS * Core.CELL + 14, 18);
    ctx.stroke();
    ctx.restore();
  }

  function drawWalls() {
    Core.LAYOUT.forEach((line, row) => {
      for (let col = 0; col < line.length; col += 1) {
        if (line[col] !== '#') {
          continue;
        }
        const x = Core.BOARD_X + col * Core.CELL;
        const y = Core.BOARD_Y + row * Core.CELL;
        const stone = ctx.createLinearGradient(x, y, x, y + Core.CELL);
        stone.addColorStop(0, '#523664');
        stone.addColorStop(0.5, '#342142');
        stone.addColorStop(1, '#22152c');
        ctx.fillStyle = stone;
        roundRect(x + 1.5, y + 1.5, Core.CELL - 3, Core.CELL - 3, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(216, 180, 254, 0.13)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = 'rgba(253, 230, 255, 0.16)';
        ctx.fillRect(x + 7, y + 6, Core.CELL - 14, 2);
      }
    });
  }

  function drawGates() {
    const gates = state.game.gates;
    gates.cells.forEach((cell) => {
      const center = Core.cellCenter(cell.col, cell.row);
      const x = center.x;
      const y = center.y;
      ctx.save();
      if (gates.closed) {
        ctx.fillStyle = 'rgba(103, 232, 249, 0.18)';
        roundRect(x - 15, y - 15, 30, 30, 5);
        ctx.fill();
        ctx.shadowColor = 'rgba(103, 232, 249, 0.9)';
        ctx.shadowBlur = 12;
        ctx.strokeStyle = '#a5f3fc';
        ctx.lineWidth = 3;
        for (let bar = -1; bar <= 1; bar += 1) {
          ctx.beginPath();
          ctx.moveTo(x + bar * 8, y - 13);
          ctx.lineTo(x + bar * 8, y + 13);
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = 'rgba(103, 232, 249, 0.55)';
        ctx.fillRect(x - 14, y - 14, 4, 9);
        ctx.fillRect(x + 10, y - 14, 4, 9);
        ctx.fillRect(x - 14, y + 5, 4, 9);
        ctx.fillRect(x + 10, y + 5, 4, 9);
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.18)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        ctx.moveTo(x - 12, y);
        ctx.lineTo(x + 12, y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    });
  }

  function drawCheese() {
    const time = state.game.time;
    state.game.cheeses.forEach((cellKey) => {
      const [col, row] = cellKey.split(',').map(Number);
      const center = Core.cellCenter(col, row);
      const bob = Math.sin(time * 3 + col * 0.7 + row) * 1.6;
      ctx.save();
      ctx.translate(center.x, center.y + bob);
      ctx.shadowColor = 'rgba(251, 191, 36, 0.75)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(-9, 7);
      ctx.lineTo(9, 7);
      ctx.lineTo(3, -8);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(-2, 3, 1.8, 0, Math.PI * 2);
      ctx.arc(4, 5, 1.1, 0, Math.PI * 2);
      ctx.arc(1.5, -1.5, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 250, 220, 0.55)';
      ctx.beginPath();
      ctx.moveTo(3, -8);
      ctx.lineTo(9, 7);
      ctx.lineTo(5.5, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  function drawCat(cat, index) {
    const center = Core.cellCenter(cat.col, cat.row);
    const player = state.game.player;
    const angle = Math.atan2(player.row - cat.row, player.col - cat.col);
    const body = index % 2 === 0 ? '#fb7185' : '#f97316';
    const dark = index % 2 === 0 ? '#7f1d3a' : '#7c2d12';
    const bounce = Math.sin(state.game.time * 8 + index) * 1.2;
    ctx.save();
    ctx.translate(center.x, center.y + bounce);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(251, 113, 133, 0.6)';
    ctx.shadowBlur = 9;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(-1, 0, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#3b0a1e';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(4, -8);
    ctx.lineTo(8, -17);
    ctx.lineTo(11, -6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(-4, -18);
    ctx.lineTo(1, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(6, -3.5, 1.8, 0, Math.PI * 2);
    ctx.arc(6, 3.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(11, -2);
    ctx.lineTo(17, -5);
    ctx.moveTo(11, 2);
    ctx.lineTo(17, 5);
    ctx.stroke();
    ctx.strokeStyle = body;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-11, 2);
    ctx.quadraticCurveTo(-18, 8, -15, -3);
    ctx.stroke();
    ctx.restore();
  }

  function drawMouse() {
    const game = state.game;
    const center = Core.cellCenter(game.player.col, game.player.row);
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const angle = Math.atan2(game.player.dirY || -1, game.player.dirX || 0);
    const bob = Math.sin(game.time * 9) * 1.2;
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(center.x, center.y + bob);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'rgba(248, 250, 252, 0.8)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-1, 0, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(-4, -7, 4.5, 0, Math.PI * 2);
    ctx.arc(-4, 7, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.arc(-4, -7, 2.2, 0, Math.PI * 2);
    ctx.arc(-4, 7, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(9, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(4, -3, 1.6, 0, Math.PI * 2);
    ctx.arc(4, 3, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.quadraticCurveTo(-20, -2, -20, 6);
    ctx.stroke();
    ctx.restore();
  }

  function drawEffects() {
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
    const gates = game.gates;
    ctx.save();
    roundRect(Core.BOARD_X, FOOTER_Y, Core.COLS * Core.CELL, FOOTER_H - 8, 16);
    ctx.fillStyle = 'rgba(10, 6, 14, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.75)';
    ctx.font = '800 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('mousetrap.gateCharges'), Core.BOARD_X + 18, FOOTER_Y + 22);

    for (let index = 0; index < Core.GATE_MAX; index += 1) {
      const x = Core.BOARD_X + 20 + index * 42;
      const y = FOOTER_Y + 44;
      roundRect(x, y, 32, 14, 7);
      ctx.fillStyle = index < gates.charges ? '#67e8f9' : 'rgba(103, 232, 249, 0.12)';
      ctx.fill();
      if (index < gates.charges) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillRect(x + 5, y + 3, 22, 2);
      }
    }

    if (gates.closed) {
      const remaining = Math.max(0, gates.closedTimer);
      ctx.fillStyle = '#a5f3fc';
      ctx.font = '900 12px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.fillText(format(t('mousetrap.gatesShut'), { seconds: remaining.toFixed(1) }), Core.BOARD_X + 18, FOOTER_Y + 82);
      const barX = Core.BOARD_X + 18;
      const barY = FOOTER_Y + 96;
      const barW = 250;
      ctx.fillStyle = 'rgba(103, 232, 249, 0.16)';
      roundRect(barX, barY, barW, 5, 2.5);
      ctx.fill();
      ctx.fillStyle = '#67e8f9';
      roundRect(barX, barY, Math.max(3, barW * (remaining / Core.GATE_CLOSED_TIME)), 5, 2.5);
      ctx.fill();
    } else if (gates.charges <= 0) {
      ctx.fillStyle = '#fca5a5';
      ctx.font = '900 12px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.fillText(t('mousetrap.gatesEmpty'), Core.BOARD_X + 18, FOOTER_Y + 82);
      ctx.fillStyle = 'rgba(252, 165, 165, 0.5)';
      ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.fillText(t('mousetrap.gatesRecharge'), Core.BOARD_X + 18, FOOTER_Y + 98);
    } else {
      ctx.fillStyle = 'rgba(165, 243, 252, 0.75)';
      ctx.font = '900 12px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.fillText(t('mousetrap.gatesReady'), Core.BOARD_X + 18, FOOTER_Y + 82);
      ctx.fillStyle = 'rgba(165, 243, 252, 0.45)';
      ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.fillText(t('mousetrap.gatesHint'), Core.BOARD_X + 18, FOOTER_Y + 98);
    }

    const rightX = W - 70;
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.75)';
    ctx.font = '800 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('mousetrap.pantryLabel'), rightX, FOOTER_Y + 22);
    ctx.fillStyle = '#fde68a';
    ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(String(game.cheeses.size), rightX, FOOTER_Y + 46);
    ctx.fillStyle = 'rgba(251, 113, 133, 0.8)';
    ctx.font = '800 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('mousetrap.catsLeft'), { cats: game.cats.length }), rightX, FOOTER_Y + 70);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.45)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('mousetrap.cheeseLeft'), { cheese: game.cheeses.size }), rightX, FOOTER_Y + 90);
    ctx.restore();
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#2a1b33');
    header.addColorStop(1, '#0e0a12');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('mousetrap.logo'), 26, 26);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('mousetrap.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('mousetrap.stageShort'), { stage: game.stage, max: game.maxStage }), W - 26, 21);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(format(t('mousetrap.cheeseShort'), { cheese: game.cheeses.size }), W - 26, 38);
    ctx.fillStyle = 'rgba(251, 113, 133, 0.85)';
    ctx.fillText(format(t('mousetrap.catsShort'), { cats: game.cats.length }), W - 26, 55);
    const total = game.stage === 1 ? 8 : game.stage === 2 ? 9 : 10;
    const collected = Math.max(0, total - game.cheeses.size);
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
    ctx.fillStyle = 'rgba(14, 8, 18, 0.94)';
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
    drawFloor();
    drawWalls();
    drawGates();
    drawCheese();
    state.game.cats.forEach((cat, index) => drawCat(cat, index));
    drawMouse();
    drawEffects();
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
      return t('mousetrap.readyStatus');
    }
    if (game.phase === 'won') {
      return t('mousetrap.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('mousetrap.lostStatus');
    }
    if (game.gates.closed) {
      return format(t('mousetrap.closedStatus'), {
        stage: game.stage,
        cheese: game.cheeses.size,
        seconds: game.gates.closedTimer.toFixed(1)
      });
    }
    return format(t('mousetrap.playingStatus'), {
      stage: game.stage,
      cheese: game.cheeses.size
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const danger = game.cats.some((cat) => (
      Math.abs(cat.col - game.player.col) + Math.abs(cat.row - game.player.row) <= 2
    ));
    statusDot.className = `mousetrap-status-dot ${game.phase === 'playing' && danger ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    stageEl.textContent = format(t('mousetrap.stageValue'), { stage: game.stage, max: game.maxStage });
    livesEl.textContent = String(game.lives);
    cheeseEl.textContent = String(game.cheeses.size);
    bestEl.textContent = state.best === null
      ? t('mousetrap.bestNone')
      : format(t('mousetrap.bestLine'), { best: state.best });
  }

  function renderActions() {
    const game = state.game;
    const playing = game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
    gateButton.disabled = !playing || (!game.gates.closed && game.gates.charges <= 0);
    gateButton.classList.toggle('is-active', game.gates.closed);
    gateButton.classList.toggle('is-empty', !game.gates.closed && game.gates.charges <= 0);
    const label = game.gates.closed
      ? format(t('mousetrap.gatesOpen'), { seconds: game.gates.closedTimer.toFixed(1) })
      : format(t('mousetrap.gates'), { charges: game.gates.charges });
    if (gateButton.textContent !== label) {
      gateButton.textContent = label;
    }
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
      line.className = 'mousetrap-line is-system';
      line.textContent = t('mousetrap.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `mousetrap-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('mousetrap.readyTitle');
      journeyText.textContent = t('mousetrap.readyText');
      journeyNext.textContent = t('mousetrap.startRaid');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('mousetrap.wonTitle');
      journeyText.textContent = format(t('mousetrap.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('mousetrap.playAgain');
    } else {
      journeyTitle.textContent = t('mousetrap.lostTitle');
      journeyText.textContent = format(t('mousetrap.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('mousetrap.playAgain');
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
      const point = event.col !== undefined ? Core.cellCenter(event.col, event.row) : null;
      if (event.type === 'cheese') {
        spawnBurst(point.x, point.y, '#fbbf24', 10, 90);
        spawnPopup(point.x, point.y - 18, `+${event.points}`, '#fbbf24');
      } else if (event.type === 'trap') {
        spawnBurst(point.x, point.y, '#fb7185', 18, 130);
        spawnRing(point.x, point.y, 'rgba(251, 113, 133, ALPHA)', 0.7);
        spawnPopup(point.x, point.y - 20, `+${event.points}`, '#fda4af');
        state.flashUntil = now + 180;
        state.flashColor = 'rgba(103, 232, 249, 0.2)';
        state.shakeUntil = now + 220;
      } else if (event.type === 'gateClose') {
        state.flashUntil = now + 160;
        state.flashColor = 'rgba(103, 232, 249, 0.14)';
      } else if (event.type === 'gateEmpty') {
        const player = Core.cellCenter(state.game.player.col, state.game.player.row);
        spawnPopup(player.x, player.y - 22, t('mousetrap.noCharges'), '#fca5a5');
        state.shakeUntil = now + 120;
      } else if (event.type === 'hit') {
        if (point) {
          spawnBurst(point.x, point.y, '#ff7b9c', 22, 150);
          spawnRing(point.x, point.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        }
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'stageClear') {
        spawnBurst(W / 2, 300, '#fbbf24', 30, 170);
        state.banner = {
          title: format(t('mousetrap.stageClearBanner'), { stage: event.stage }),
          sub: format(t('mousetrap.stageClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 255, 255, 0.24)';
        state.shakeUntil = now + 300;
      } else if (event.type === 'stageStart') {
        state.banner = {
          title: format(t('mousetrap.stageBanner'), { stage: event.stage }),
          sub: t('mousetrap.stageStartSub'),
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
      title: format(t('mousetrap.stageBanner'), { stage: 1 }),
      sub: t('mousetrap.stageStartSub'),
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

  function useGates() {
    if (state.game.phase !== 'playing') {
      return;
    }
    const events = Core.toggleGates(state.game);
    handleEvents(events);
    renderAll();
  }

  moveButtons.forEach((button) => {
    const [dx, dy] = button.dataset.mousetrapMove.split(',').map(Number);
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

  gateButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    useGates();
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
        useGates();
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

  window.MousetrapGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
