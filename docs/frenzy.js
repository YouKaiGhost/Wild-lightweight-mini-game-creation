(function () {
  const Core = window.FrenzyCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('frenzy-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('frenzy-journey');
  const journeyTitle = document.getElementById('frenzy-journey-title');
  const journeyText = document.getElementById('frenzy-journey-text');
  const journeyNext = document.getElementById('frenzy-journey-next');
  const logEl = document.getElementById('frenzy-log');
  const statusDot = document.getElementById('frenzy-status-dot');
  const statusText = document.getElementById('frenzy-status-text');
  const scoreEl = document.getElementById('frenzy-score');
  const roomEl = document.getElementById('frenzy-room');
  const livesEl = document.getElementById('frenzy-lives');
  const robotsEl = document.getElementById('frenzy-robots');
  const bestEl = document.getElementById('frenzy-best');
  const newButton = document.getElementById('frenzy-new');
  const fireButton = document.getElementById('frenzy-fire');
  const moveButtons = Array.from(document.querySelectorAll('[data-frenzy-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FOOTER_Y = 512;
  const FOOTER_H = 92;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-frenzy-best';

  const ROBOT_COLORS = [
    { main: '#fb7185', dark: '#7f1d3d' },
    { main: '#fbbf24', dark: '#78350f' },
    { main: '#c084fc', dark: '#4c1d95' }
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
      if (typeof value === 'string' && value.startsWith('frenzy.')) {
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
    sky.addColorStop(0, '#0b0f14');
    sky.addColorStop(0.55, '#111a20');
    sky.addColorStop(1, '#070a0d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 300, 40, 360, 300, 360);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.07)');
    glow.addColorStop(0.6, 'rgba(251, 191, 36, 0.04)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, FOOTER_Y - HEADER_H);
  }

  function drawBoardFrame() {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 8, 10, 0.9)';
    roundRect(Core.BOARD_X - 9, Core.BOARD_Y - 9, Core.BOARD_W + 18, Core.BOARD_H + 18, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawTiles() {
    const broken = new Set(state.game.brokenWalls);
    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let col = 0; col < Core.COLS; col += 1) {
        const base = Core.LAYOUT[row][col];
        const isBroken = base === 'B' && broken.has(`${col},${row}`);
        const cell = isBroken ? '.' : base;
        const x = Core.BOARD_X + col * Core.CELL;
        const y = Core.BOARD_Y + row * Core.CELL;
        if (cell === '.' || cell === 'D') {
          ctx.fillStyle = (col + row) % 2 === 0 ? '#122229' : '#14262e';
          ctx.fillRect(x, y, Core.CELL, Core.CELL);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.045)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, Core.CELL - 1, Core.CELL - 1);
          if (isBroken) {
            ctx.fillStyle = 'rgba(251, 191, 36, 0.12)';
            for (let bit = 0; bit < 4; bit += 1) {
              const bx = x + 5 + ((col * 11 + row * 7 + bit * 9) % 20);
              const by = y + 5 + ((col * 5 + row * 13 + bit * 7) % 20);
              ctx.fillRect(bx, by, 3, 2);
            }
          }
        } else if (cell === '#') {
          const metal = ctx.createLinearGradient(x, y, x, y + Core.CELL);
          metal.addColorStop(0, '#3c4a54');
          metal.addColorStop(0.5, '#26323a');
          metal.addColorStop(1, '#182128');
          ctx.fillStyle = metal;
          roundRect(x + 1, y + 1, Core.CELL - 2, Core.CELL - 2, 3);
          ctx.fill();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.fillRect(x + 5, y + 4, Core.CELL - 10, 2);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
          ctx.fillRect(x + 6, y + Core.CELL - 7, 3, 2);
          ctx.fillRect(x + Core.CELL - 9, y + Core.CELL - 7, 3, 2);
        } else if (cell === 'B') {
          const cracked = ctx.createLinearGradient(x, y, x, y + Core.CELL);
          cracked.addColorStop(0, '#b45309');
          cracked.addColorStop(0.5, '#7c2d12');
          cracked.addColorStop(1, '#431407');
          ctx.fillStyle = cracked;
          roundRect(x + 1, y + 1, Core.CELL - 2, Core.CELL - 2, 3);
          ctx.fill();
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(254, 215, 170, 0.5)';
          ctx.beginPath();
          ctx.moveTo(x + 7, y + 5);
          ctx.lineTo(x + 13, y + 13);
          ctx.lineTo(x + 9, y + 19);
          ctx.lineTo(x + 16, y + 26);
          ctx.stroke();
          ctx.fillStyle = 'rgba(251, 191, 36, 0.3)';
          ctx.fillRect(x + 5, y + 4, Core.CELL - 10, 2);
        }
      }
    }
  }

  function drawDoors() {
    Core.DOORS.forEach((door) => {
      const center = Core.cellCenter(door.col, door.row);
      const left = door.side === 'west';
      const x = center.x;
      const y = center.y;
      const pulse = 0.65 + Math.sin(state.game.time * 5) * 0.2;
      ctx.save();
      ctx.shadowColor = 'rgba(94, 234, 212, 0.8)';
      ctx.shadowBlur = 12 * pulse;
      ctx.fillStyle = 'rgba(94, 234, 212, 0.22)';
      roundRect(x - 12, y - 15, 24, 30, 5);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      if (left) {
        ctx.moveTo(x - 6, y);
        ctx.lineTo(x + 4, y - 7);
        ctx.lineTo(x + 4, y + 7);
      } else {
        ctx.moveTo(x + 6, y);
        ctx.lineTo(x - 4, y - 7);
        ctx.lineTo(x - 4, y + 7);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  function drawRobot(robot, index) {
    const center = Core.cellCenter(robot.col, robot.row);
    const colors = ROBOT_COLORS[robot.color] || ROBOT_COLORS[0];
    const bob = Math.sin(state.game.time * 5 + index) * 1.4;
    ctx.save();
    ctx.translate(center.x, center.y + bob);
    ctx.shadowColor = colors.main;
    ctx.shadowBlur = 9;
    ctx.fillStyle = colors.dark;
    roundRect(-11, -9, 22, 19, 4);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = colors.main;
    roundRect(-9, -11, 18, 15, 4);
    ctx.fill();
    ctx.fillStyle = '#0b0f14';
    roundRect(-6, -8, 12, 7, 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(-3, -4.5, 1.6, 0, Math.PI * 2);
    ctx.arc(3, -4.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.main;
    ctx.fillRect(-2, -15, 4, 5);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, -16, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = colors.main;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, 9);
    ctx.lineTo(-7, 13);
    ctx.moveTo(0, 9);
    ctx.lineTo(0, 13);
    ctx.moveTo(7, 9);
    ctx.lineTo(7, 13);
    ctx.stroke();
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
    state.game.enemyBullets.forEach((bullet) => {
      const angle = Math.atan2(bullet.vy, bullet.vx);
      ctx.save();
      ctx.translate(bullet.x, bullet.y);
      ctx.rotate(angle);
      ctx.shadowColor = 'rgba(251, 113, 133, 0.9)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#fb7185';
      roundRect(-6, -2, 12, 4, 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawHunter() {
    const game = state.game;
    const center = Core.cellCenter(game.player.col, game.player.row);
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const angle = Math.atan2(game.player.facingY, game.player.facingX || 1);
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(center.x, center.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 11, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(224, 242, 254, 0.75)';
    ctx.shadowBlur = 9;
    ctx.fillStyle = '#e0f2fe';
    roundRect(-10, -9, 16, 18, 5);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#0e7490';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-10, 1, 16, 3);
    ctx.fillStyle = '#f1c27d';
    ctx.beginPath();
    ctx.arc(4, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.arc(5, -1.5, 5.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b0f14';
    ctx.beginPath();
    ctx.arc(6.5, 0.5, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    roundRect(7, 2, 14, 4, 1.5);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(19, 1.5, 4, 5);
    ctx.restore();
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
    ctx.fillStyle = 'rgba(4, 8, 10, 0.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('frenzy.fireLabel'), Core.BOARD_X + 18, FOOTER_Y + 18);
    const ready = game.fireCooldown <= 0;
    const barW = 140;
    ctx.fillStyle = 'rgba(253, 230, 138, 0.14)';
    roundRect(Core.BOARD_X + 18, FOOTER_Y + 30, barW, 6, 3);
    ctx.fill();
    ctx.fillStyle = ready ? '#5eead4' : '#fbbf24';
    const fill = ready ? 1 : 1 - game.fireCooldown / Core.FIRE_COOLDOWN;
    roundRect(Core.BOARD_X + 18, FOOTER_Y + 30, Math.max(3, barW * fill), 6, 3);
    ctx.fill();
    ctx.fillStyle = ready ? '#5eead4' : 'rgba(253, 230, 138, 0.55)';
    ctx.font = '900 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t(ready ? 'frenzy.fireReady' : 'frenzy.fireCooling'), Core.BOARD_X + 18, FOOTER_Y + 50);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('frenzy.roomLabel'), Core.BOARD_X + 205, FOOTER_Y + 18);
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('frenzy.roomShort'), { room: game.room, max: game.maxRoom }), Core.BOARD_X + 205, FOOTER_Y + 40);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('frenzy.roomHint'), Core.BOARD_X + 205, FOOTER_Y + 56);

    ctx.fillStyle = 'rgba(251, 113, 133, 0.75)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('frenzy.robotsLeft'), { robots: game.robots.length }), Core.BOARD_X + 355, FOOTER_Y + 18);
    ctx.fillStyle = '#fb7185';
    ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(String(game.robots.length), Core.BOARD_X + 355, FOOTER_Y + 40);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.42)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('frenzy.robotsHint'), Core.BOARD_X + 355, FOOTER_Y + 56);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('frenzy.doorLabel'), W - 68, FOOTER_Y + 18);
    ctx.fillStyle = '#5eead4';
    ctx.font = '900 15px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('frenzy.doorOpen'), W - 68, FOOTER_Y + 38);
    ctx.fillStyle = 'rgba(94, 234, 212, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('frenzy.doorHint'), W - 68, FOOTER_Y + 54);
    ctx.restore();
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#1a232a');
    header.addColorStop(1, '#070a0d');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('frenzy.logo'), 26, 26);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('frenzy.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('frenzy.headerRoom'), { room: game.room, max: game.maxRoom }), W - 26, 21);
    ctx.fillStyle = '#fb7185';
    ctx.fillText(format(t('frenzy.headerRobots'), { robots: game.robots.length }), W - 26, 38);
    ctx.fillStyle = '#5eead4';
    ctx.fillText(t('frenzy.headerDoors'), W - 26, 55);
    const total = Core.DOORS.length;
    const collected = game.robots.length === 0 ? total : 1;
    const barX = 26;
    const barY = HEADER_H - 6;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.12)';
    roundRect(barX, barY, barW, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#5eead4';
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
    ctx.fillStyle = 'rgba(4, 8, 10, 0.94)';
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
    roundRect(Core.BOARD_X - 9, Core.BOARD_Y - 9, Core.BOARD_W + 18, Core.BOARD_H + 18, 14);
    ctx.clip();
    drawTiles();
    drawDoors();
    state.game.robots.forEach((robot, index) => drawRobot(robot, index));
    drawBullets();
    drawHunter();
    drawEffects();
    ctx.restore();
    ctx.restore();
    drawFooter();
    drawHeader();
    drawBanner();
    drawFlash();

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 500);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const game = state.game;
    if (game.phase === 'ready') {
      return t('frenzy.readyStatus');
    }
    if (game.phase === 'won') {
      return t('frenzy.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('frenzy.lostStatus');
    }
    if (game.robots.length === 0) {
      return format(t('frenzy.clearStatus'), { room: game.room });
    }
    return format(t('frenzy.playingStatus'), {
      room: game.room,
      robots: game.robots.length
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const danger = game.robots.some((robot) => (
      Math.abs(robot.col - game.player.col) + Math.abs(robot.row - game.player.row) <= 3
    )) || game.enemyBullets.length > 0;
    statusDot.className = `frenzy-status-dot ${game.phase === 'playing' && danger ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    roomEl.textContent = format(t('frenzy.roomValue'), { room: game.room, max: game.maxRoom });
    livesEl.textContent = String(game.lives);
    robotsEl.textContent = String(game.robots.length);
    bestEl.textContent = state.best === null
      ? t('frenzy.bestNone')
      : format(t('frenzy.bestLine'), { best: state.best });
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
      line.className = 'frenzy-line is-system';
      line.textContent = t('frenzy.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `frenzy-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('frenzy.readyTitle');
      journeyText.textContent = t('frenzy.readyText');
      journeyNext.textContent = t('frenzy.startRun');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('frenzy.wonTitle');
      journeyText.textContent = format(t('frenzy.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('frenzy.playAgain');
    } else {
      journeyTitle.textContent = t('frenzy.lostTitle');
      journeyText.textContent = format(t('frenzy.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('frenzy.playAgain');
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
      if (event.type === 'robotKill') {
        spawnBurst(event.x, event.y, '#fb7185', 16, 130);
        spawnRing(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55);
        spawnPopup(event.x, event.y - 18, `+${event.points}`, '#fda4af');
        state.shakeUntil = now + 120;
      } else if (event.type === 'wallBreak') {
        spawnBurst(event.x, event.y, '#fbbf24', 10, 110);
        spawnPopup(event.x, event.y - 14, t('frenzy.wallBreak'), '#fde68a');
      } else if (event.type === 'fire') {
        spawnBurst(event.x, event.y, '#fef3c7', 2, 40);
      } else if (event.type === 'enemyFire') {
        spawnBurst(event.x, event.y, '#fb7185', 3, 60);
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'roomClear') {
        spawnBurst(W / 2, 300, '#fbbf24', 26, 160);
        state.banner = {
          title: format(t('frenzy.roomClearBanner'), { room: event.room }),
          sub: format(t('frenzy.roomClearSub'), { bonus: event.bonus }),
          until: now + 1300
        };
        state.flashUntil = now + 220;
        state.flashColor = 'rgba(255, 255, 255, 0.2)';
        state.shakeUntil = now + 260;
      } else if (event.type === 'roomStart') {
        state.banner = {
          title: format(t('frenzy.roomBanner'), { room: event.room }),
          sub: t('frenzy.roomStartSub'),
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
      title: format(t('frenzy.roomBanner'), { room: 1 }),
      sub: t('frenzy.roomStartSub'),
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
    const [dx, dy] = button.dataset.frenzyMove.split(',').map(Number);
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

  window.FrenzyGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
