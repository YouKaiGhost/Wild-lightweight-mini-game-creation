(function () {
  const Core = window.VentureCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('venture-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('venture-journey');
  const journeyTitle = document.getElementById('venture-journey-title');
  const journeyText = document.getElementById('venture-journey-text');
  const journeyNext = document.getElementById('venture-journey-next');
  const logEl = document.getElementById('venture-log');
  const statusDot = document.getElementById('venture-status-dot');
  const statusText = document.getElementById('venture-status-text');
  const scoreEl = document.getElementById('venture-score');
  const floorEl = document.getElementById('venture-floor');
  const livesEl = document.getElementById('venture-lives');
  const treasureEl = document.getElementById('venture-treasure');
  const bestEl = document.getElementById('venture-best');
  const newButton = document.getElementById('venture-new');
  const fireButton = document.getElementById('venture-fire');
  const moveButtons = Array.from(document.querySelectorAll('[data-venture-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FOOTER_Y = 546;
  const FOOTER_H = 78;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-venture-best';

  const ROOM_COLORS = {
    north: { main: '#a78bfa', dark: '#4c1d95' },
    south: { main: '#fb7185', dark: '#881337' },
    west: { main: '#86efac', dark: '#14532d' },
    east: { main: '#67e8f9', dark: '#164e63' }
  };

  const TORCHES = [
    { col: 7, row: 1 }, { col: 13, row: 1 },
    { col: 7, row: 10 }, { col: 13, row: 10 },
    { col: 1, row: 6 }, { col: 5, row: 8 },
    { col: 15, row: 6 }, { col: 19, row: 8 }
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
    flashes: [],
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
      if (typeof value === 'string' && value.startsWith('venture.')) {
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
    sky.addColorStop(0, '#0b1218');
    sky.addColorStop(0.55, '#101a22');
    sky.addColorStop(1, '#070c11');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 320, 40, 360, 320, 380);
    glow.addColorStop(0, 'rgba(94, 234, 212, 0.07)');
    glow.addColorStop(0.6, 'rgba(251, 191, 36, 0.04)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, FOOTER_Y - HEADER_H);
  }

  function drawBoardFrame() {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 10, 14, 0.9)';
    roundRect(Core.BOARD_X - 9, Core.BOARD_Y - 9, Core.BOARD_W + 18, Core.BOARD_H + 18, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function adjacentToFloor(col, row) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const cell = Core.cellAt(col + dx, row + dy);
        if (cell === '.' || cell === 'D') {
          return true;
        }
      }
    }
    return false;
  }

  function drawFloorAndWalls() {
    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let col = 0; col < Core.COLS; col += 1) {
        const cell = Core.cellAt(col, row);
        const x = Core.BOARD_X + col * Core.CELL;
        const y = Core.BOARD_Y + row * Core.CELL;
        if (cell === '.' || cell === 'D') {
          const shade = (col + row) % 2 === 0 ? '#1b2632' : '#1e2a37';
          ctx.fillStyle = shade;
          ctx.fillRect(x, y, Core.CELL, Core.CELL);
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, Core.CELL - 1, Core.CELL - 1);
          if ((col * 7 + row * 11) % 13 === 0) {
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
            ctx.beginPath();
            ctx.moveTo(x + 6, y + 8);
            ctx.lineTo(x + 13, y + 17);
            ctx.lineTo(x + 10, y + 24);
            ctx.stroke();
          }
        } else if (adjacentToFloor(col, row)) {
          const stone = ctx.createLinearGradient(x, y, x, y + Core.CELL);
          stone.addColorStop(0, '#4b4158');
          stone.addColorStop(0.5, '#342c40');
          stone.addColorStop(1, '#211b2a');
          ctx.fillStyle = stone;
          roundRect(x + 1, y + 1, Core.CELL - 2, Core.CELL - 2, 3);
          ctx.fill();
          ctx.strokeStyle = 'rgba(180, 160, 200, 0.1)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
          ctx.fillRect(x + 4, y + 3, Core.CELL - 8, 2);
        }
      }
    }
  }

  function drawTorches() {
    const time = state.game.time;
    TORCHES.forEach((torch, index) => {
      const center = Core.cellCenter(torch.col, torch.row);
      const x = center.x;
      const y = center.y - 8;
      const flicker = 0.7 + Math.sin(time * 11 + index * 1.7) * 0.3;
      ctx.save();
      ctx.shadowColor = 'rgba(251, 146, 60, 0.8)';
      ctx.shadowBlur = 14 * flicker;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.ellipse(x, y - 5, 3.2, 6 * flicker, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.ellipse(x, y - 3, 1.6, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#6b4a2f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 3, y + 4);
      ctx.lineTo(x - 2, y + 11);
      ctx.moveTo(x + 3, y + 4);
      ctx.lineTo(x + 2, y + 11);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawStairs() {
    const center = Core.cellCenter(Core.STAIRS.col, Core.STAIRS.row);
    const open = state.game.stairsOpen;
    const x = center.x;
    const y = center.y;
    ctx.save();
    if (open) {
      ctx.shadowColor = 'rgba(94, 234, 212, 0.85)';
      ctx.shadowBlur = 16;
    }
    ctx.fillStyle = open ? 'rgba(13, 148, 136, 0.2)' : 'rgba(8, 15, 22, 0.9)';
    roundRect(x - 13, y - 13, 26, 26, 5);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = open ? 'rgba(94, 234, 212, 0.75)' : 'rgba(251, 191, 36, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    for (let step = 0; step < 3; step += 1) {
      const width = 20 - step * 5;
      const sy = y - 8 + step * 5;
      ctx.fillStyle = open
        ? ['#99f6e4', '#5eead4', '#2dd4bf'][step]
        : ['#64748b', '#475569', '#334155'][step];
      roundRect(x - width / 2, sy, width, 4, 1.5);
      ctx.fill();
    }
    ctx.strokeStyle = open ? '#5eead4' : 'rgba(251, 191, 36, 0.8)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 5, y + 6);
    ctx.lineTo(x, y + 10);
    ctx.lineTo(x + 5, y + 6);
    ctx.stroke();
    if (!open) {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.8)';
      ctx.beginPath();
      ctx.arc(x + 8, y - 8, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x + 6.8, y - 8, 2.4, 5);
    }
    ctx.restore();
  }

  function drawChests() {
    const time = state.game.time;
    state.game.treasures.forEach((chestKey) => {
      const [col, row] = chestKey.split(',').map(Number);
      const center = Core.cellCenter(col, row);
      const bob = Math.sin(time * 3 + col + row) * 1.2;
      ctx.save();
      ctx.translate(center.x, center.y - 2 + bob);
      ctx.shadowColor = 'rgba(251, 191, 36, 0.8)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#a16207';
      roundRect(-11, -4, 22, 14, 3);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fbbf24';
      roundRect(-11, -8, 22, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(-9, -7, 18, 2);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-2, -8, 4, 18);
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(0, 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawDoors() {
    Object.entries(state.game.doors).forEach(([room, door]) => {
      const center = Core.cellCenter(door.col, door.row);
      const x = center.x;
      const y = center.y;
      const verticalPassage = room === 'north' || room === 'south';
      ctx.save();
      if (door.sealed) {
        ctx.fillStyle = 'rgba(127, 29, 29, 0.45)';
        roundRect(x - 13, y - 13, 26, 26, 4);
        ctx.fill();
        ctx.shadowColor = 'rgba(251, 113, 133, 0.85)';
        ctx.shadowBlur = 10;
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 2.5;
        for (let bar = -1; bar <= 1; bar += 1) {
          ctx.beginPath();
          if (verticalPassage) {
            ctx.moveTo(x + bar * 7, y - 13);
            ctx.lineTo(x + bar * 7, y + 13);
          } else {
            ctx.moveTo(x - 13, y + bar * 7);
            ctx.lineTo(x + 13, y + bar * 7);
          }
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = 'rgba(94, 234, 212, 0.55)';
        if (verticalPassage) {
          ctx.fillRect(x - 14, y - 14, 4, 12);
          ctx.fillRect(x + 10, y - 14, 4, 12);
          ctx.fillRect(x - 14, y + 2, 4, 12);
          ctx.fillRect(x + 10, y + 2, 4, 12);
        } else {
          ctx.fillRect(x - 14, y - 14, 12, 4);
          ctx.fillRect(x + 2, y - 14, 12, 4);
          ctx.fillRect(x - 14, y + 10, 12, 4);
          ctx.fillRect(x + 2, y + 10, 12, 4);
        }
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.25)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        if (verticalPassage) {
          ctx.moveTo(x, y - 12);
          ctx.lineTo(x, y + 12);
        } else {
          ctx.moveTo(x - 12, y);
          ctx.lineTo(x + 12, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    });
  }

  function drawGhoul(monster, index) {
    const center = Core.cellCenter(monster.col, monster.row);
    const colors = ROOM_COLORS[monster.room] || { main: '#a78bfa', dark: '#4c1d95' };
    const bob = Math.sin(state.game.time * 4 + index * 1.3) * 2;
    ctx.save();
    ctx.translate(center.x, center.y + bob);
    ctx.shadowColor = colors.main;
    ctx.shadowBlur = 10;
    ctx.fillStyle = colors.dark;
    ctx.beginPath();
    ctx.arc(0, -2, 11, Math.PI, 0);
    ctx.lineTo(11, 7);
    ctx.lineTo(6, 4);
    ctx.lineTo(2, 9);
    ctx.lineTo(-2, 5);
    ctx.lineTo(-6, 9);
    ctx.lineTo(-11, 5);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = colors.main;
    ctx.beginPath();
    ctx.arc(0, -3, 8, Math.PI, 0);
    ctx.lineTo(8, 5);
    ctx.lineTo(4, 2);
    ctx.lineTo(0, 6);
    ctx.lineTo(-4, 2);
    ctx.lineTo(-8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0b1218';
    ctx.beginPath();
    ctx.arc(-3.5, -3, 2.2, 0, Math.PI * 2);
    ctx.arc(3.5, -3, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(-3.5, -3, 0.9, 0, Math.PI * 2);
    ctx.arc(3.5, -3, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0b1218';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4, 2);
    ctx.lineTo(-1.5, 3.5);
    ctx.lineTo(1.5, 2);
    ctx.lineTo(4, 3.5);
    ctx.stroke();
    ctx.restore();
  }

  function drawArrows() {
    state.game.arrows.forEach((arrow) => {
      const angle = Math.atan2(arrow.vy, arrow.vx);
      ctx.save();
      ctx.translate(arrow.x, arrow.y);
      ctx.rotate(angle);
      ctx.shadowColor = 'rgba(253, 230, 138, 0.8)';
      ctx.shadowBlur = 7;
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(7, 0);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(5, -3);
      ctx.lineTo(5, 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(-7, -3);
      ctx.moveTo(-10, 0);
      ctx.lineTo(-7, 3);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawHero() {
    const game = state.game;
    const center = Core.cellCenter(game.player.col, game.player.row);
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const angle = Math.atan2(game.player.facingY, game.player.facingX || 1);
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(center.x, center.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 9, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'rgba(253, 230, 138, 0.6)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#d6b36a';
    roundRect(-8, -6, 16, 16, 5);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-8, 1, 16, 3);
    ctx.fillStyle = '#f1c27d';
    ctx.beginPath();
    ctx.arc(0, -9, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7c4a1e';
    ctx.beginPath();
    ctx.ellipse(0, -12, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a16207';
    ctx.beginPath();
    ctx.moveTo(-5, -13);
    ctx.lineTo(0, -20);
    ctx.lineTo(5, -13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(3, -9, 1.1, 0, Math.PI * 2);
    ctx.fill();
    const bowX = Math.cos(angle) * 13;
    const bowY = Math.sin(angle) * 13;
    ctx.save();
    ctx.translate(bowX, bowY);
    ctx.rotate(angle);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 8, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(0, 8);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  function drawEffects() {
    state.flashes.forEach((flash) => {
      const alpha = Math.max(0, flash.life / flash.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = flash.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(flash.x, flash.y, 8 + (1 - alpha) * 20, 0, Math.PI * 2);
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
    const room = Core.roomOf(game.player.col, game.player.row);
    const roomMonsters = game.monsters.filter((monster) => monster.room === room).length;
    const sealedDoors = Object.values(game.doors).filter((door) => door.sealed).length;
    ctx.save();
    roundRect(Core.BOARD_X, FOOTER_Y, Core.BOARD_W, FOOTER_H - 8, 14);
    ctx.fillStyle = 'rgba(5, 10, 14, 0.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('venture.fireLabel'), Core.BOARD_X + 18, FOOTER_Y + 18);
    const ready = game.fireCooldown <= 0;
    const barW = 130;
    ctx.fillStyle = 'rgba(253, 230, 138, 0.16)';
    roundRect(Core.BOARD_X + 18, FOOTER_Y + 30, barW, 6, 3);
    ctx.fill();
    ctx.fillStyle = ready ? '#5eead4' : '#fbbf24';
    const fill = ready ? 1 : 1 - game.fireCooldown / Core.FIRE_COOLDOWN;
    roundRect(Core.BOARD_X + 18, FOOTER_Y + 30, Math.max(3, barW * fill), 6, 3);
    ctx.fill();
    ctx.fillStyle = ready ? '#5eead4' : 'rgba(253, 230, 138, 0.55)';
    ctx.font = '900 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t(ready ? 'venture.fireReady' : 'venture.fireCooling'), Core.BOARD_X + 18, FOOTER_Y + 50);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('venture.roomLabel'), Core.BOARD_X + 190, FOOTER_Y + 18);
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t(`venture.room.${room || 'door'}`), Core.BOARD_X + 190, FOOTER_Y + 38);
    ctx.fillStyle = 'rgba(251, 113, 133, 0.7)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('venture.monstersHere'), { monsters: roomMonsters }), Core.BOARD_X + 190, FOOTER_Y + 54);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('venture.treasureLabel'), Core.BOARD_X + 340, FOOTER_Y + 18);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(String(game.treasures.size), Core.BOARD_X + 340, FOOTER_Y + 38);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.42)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('venture.doorsSealed'), { doors: sealedDoors }), Core.BOARD_X + 340, FOOTER_Y + 54);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('venture.stairsLabel'), W - 72, FOOTER_Y + 18);
    ctx.fillStyle = game.stairsOpen ? '#5eead4' : '#fbbf24';
    ctx.font = '900 14px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t(game.stairsOpen ? 'venture.stairsOpenLabel' : 'venture.stairsSealed'), W - 72, FOOTER_Y + 38);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.42)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('venture.stairsHint'), W - 72, FOOTER_Y + 54);
    ctx.restore();
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#16222c');
    header.addColorStop(1, '#070c11');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(94, 234, 212, 0.22)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('venture.logo'), 26, 26);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('venture.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('venture.floorShort'), { stage: game.stage, max: game.maxStage }), W - 26, 21);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(format(t('venture.treasureShort'), { treasure: game.treasures.size }), W - 26, 38);
    ctx.fillStyle = game.stairsOpen ? '#5eead4' : 'rgba(251, 113, 133, 0.85)';
    ctx.fillText(format(t('venture.stairsShort'), { stairs: t(game.stairsOpen ? 'venture.stairsOpenShort' : 'venture.stairsSealedShort') }), W - 26, 55);
    const total = 4;
    const collected = total - game.treasures.size;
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
    const width = 420;
    const height = 88;
    const x = (W - width) / 2;
    const y = 280;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(5, 10, 14, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.65)';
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
    drawFloorAndWalls();
    drawTorches();
    drawStairs();
    drawChests();
    drawDoors();
    state.game.monsters.forEach((monster, index) => drawGhoul(monster, index));
    drawArrows();
    drawHero();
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
      return t('venture.readyStatus');
    }
    if (game.phase === 'won') {
      return t('venture.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('venture.lostStatus');
    }
    const room = Core.roomOf(game.player.col, game.player.row);
    return format(t('venture.playingStatus'), {
      stage: game.stage,
      room: t(`venture.room.${room || 'door'}`),
      treasure: game.treasures.size,
      stairs: t(game.stairsOpen ? 'venture.stairsOpenShort' : 'venture.stairsSealedShort')
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const room = Core.roomOf(game.player.col, game.player.row);
    const danger = game.monsters.some((monster) => (
      monster.room === room
      && Math.abs(monster.col - game.player.col) + Math.abs(monster.row - game.player.row) <= 3
    ));
    statusDot.className = `venture-status-dot ${game.phase === 'playing' && danger ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    floorEl.textContent = format(t('venture.floorValue'), { stage: game.stage, max: game.maxStage });
    livesEl.textContent = String(game.lives);
    treasureEl.textContent = String(game.treasures.size);
    bestEl.textContent = state.best === null
      ? t('venture.bestNone')
      : format(t('venture.bestLine'), { best: state.best });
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
      line.className = 'venture-line is-system';
      line.textContent = t('venture.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `venture-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('venture.readyTitle');
      journeyText.textContent = t('venture.readyText');
      journeyNext.textContent = t('venture.startRaid');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('venture.wonTitle');
      journeyText.textContent = format(t('venture.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('venture.playAgain');
    } else {
      journeyTitle.textContent = t('venture.lostTitle');
      journeyText.textContent = format(t('venture.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('venture.playAgain');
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
    state.flashes.forEach((flash) => {
      flash.life -= dt;
    });
    state.flashes = state.flashes.filter((flash) => flash.life > 0);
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
      if (event.type === 'treasure') {
        const point = Core.cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#fbbf24', 16, 120);
        spawnRing(point.x, point.y, 'rgba(251, 191, 36, ALPHA)', 0.6);
        spawnPopup(point.x, point.y - 20, `+${event.points}`, '#fbbf24');
        state.flashUntil = now + 160;
        state.flashColor = 'rgba(251, 191, 36, 0.14)';
      } else if (event.type === 'monsterKill') {
        const colors = ROOM_COLORS[event.room] || { main: '#a78bfa' };
        spawnBurst(event.x, event.y, colors.main, 16, 130);
        spawnPopup(event.x, event.y - 18, `+${event.points}`, colors.main);
        state.shakeUntil = now + 120;
      } else if (event.type === 'doorSeal') {
        state.banner = {
          title: t('venture.doorSealBanner'),
          sub: t('venture.doorSealSub'),
          until: now + 1000
        };
        state.flashUntil = now + 180;
        state.flashColor = 'rgba(251, 113, 133, 0.2)';
        state.shakeUntil = now + 220;
      } else if (event.type === 'doorOpen') {
        state.flashes.push({ x: 0, y: 0, color: 'rgba(94, 234, 212, 0)', life: 0.01, maxLife: 0.01 });
        state.banner = {
          title: t('venture.doorOpenBanner'),
          sub: t('venture.doorOpenSub'),
          until: now + 900
        };
        state.flashUntil = now + 160;
        state.flashColor = 'rgba(94, 234, 212, 0.16)';
      } else if (event.type === 'stairsOpen') {
        const point = Core.cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#5eead4', 24, 150);
        spawnRing(point.x, point.y, 'rgba(94, 234, 212, ALPHA)', 0.8);
        state.banner = {
          title: t('venture.stairsBanner'),
          sub: t('venture.stairsSub'),
          until: now + 1200
        };
        state.flashUntil = now + 220;
        state.flashColor = 'rgba(94, 234, 212, 0.2)';
      } else if (event.type === 'fire') {
        state.flashes.push({ x: event.x, y: event.y, color: 'rgba(253, 230, 138, 0.7)', life: 0.12, maxLife: 0.12 });
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#ff7b9c', 22, 150);
        spawnRing(event.x, event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
      } else if (event.type === 'stageClear') {
        spawnBurst(W / 2, 300, '#fbbf24', 30, 170);
        state.banner = {
          title: format(t('venture.stageClearBanner'), { stage: event.stage }),
          sub: format(t('venture.stageClearSub'), { bonus: event.bonus }),
          until: now + 1400
        };
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 255, 255, 0.24)';
        state.shakeUntil = now + 300;
      } else if (event.type === 'stageStart') {
        state.banner = {
          title: format(t('venture.stageBanner'), { stage: event.stage }),
          sub: t('venture.stageStartSub'),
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
    state.flashes = [];
    state.banner = {
      title: format(t('venture.stageBanner'), { stage: 1 }),
      sub: t('venture.stageStartSub'),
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
    const [dx, dy] = button.dataset.ventureMove.split(',').map(Number);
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

  window.VentureGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
