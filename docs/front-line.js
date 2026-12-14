(function () {
  const Core = window.FrontLineCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('front-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('front-journey');
  const journeyTitle = document.getElementById('front-journey-title');
  const journeyText = document.getElementById('front-journey-text');
  const journeyNext = document.getElementById('front-journey-next');
  const logEl = document.getElementById('front-log');
  const statusDot = document.getElementById('front-status-dot');
  const statusText = document.getElementById('front-status-text');
  const scoreEl = document.getElementById('front-score');
  const stageEl = document.getElementById('front-stage');
  const livesEl = document.getElementById('front-lives');
  const grenadesEl = document.getElementById('front-grenades');
  const bestEl = document.getElementById('front-best');
  const newButton = document.getElementById('front-new');
  const fireButton = document.getElementById('front-fire');
  const grenadeButton = document.getElementById('front-grenade');
  const moveButtons = Array.from(document.querySelectorAll('[data-front-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FOOTER_Y = 560;
  const FOOTER_H = 72;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-front-line-best';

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
    explosions: [],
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
      if (typeof value === 'string' && value.startsWith('front.')) {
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
    sky.addColorStop(0, '#11130d');
    sky.addColorStop(0.55, '#1b1d13');
    sky.addColorStop(1, '#0a0b07');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(360, 300, 40, 360, 300, 360);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.07)');
    glow.addColorStop(0.6, 'rgba(163, 230, 53, 0.04)');
    glow.addColorStop(1, 'rgba(163, 230, 53, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HEADER_H, W, FOOTER_Y - HEADER_H);
  }

  function drawBoardFrame() {
    ctx.save();
    ctx.fillStyle = 'rgba(6, 7, 4, 0.9)';
    roundRect(Core.BOARD_X - 9, Core.BOARD_Y - 9, Core.BOARD_W + 18, Core.BOARD_H + 18, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawTiles() {
    for (let row = 0; row < Core.ROWS; row += 1) {
      for (let col = 0; col < Core.COLS; col += 1) {
        const cell = Core.tile(state.game, col, row);
        const x = Core.BOARD_X + col * Core.CELL;
        const y = Core.BOARD_Y + row * Core.CELL;
        if (cell === '#') {
          const stone = ctx.createLinearGradient(x, y, x, y + Core.CELL);
          stone.addColorStop(0, '#4b4a36');
          stone.addColorStop(0.5, '#343326');
          stone.addColorStop(1, '#1c1b14');
          ctx.fillStyle = stone;
          roundRect(x + 1, y + 1, Core.CELL - 2, Core.CELL - 2, 3);
          ctx.fill();
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.1)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
          ctx.fillRect(x + 5, y + 4, Core.CELL - 10, 2);
        } else if (cell === 'S') {
          ctx.fillStyle = '#3b2f1d';
          ctx.fillRect(x, y, Core.CELL, Core.CELL);
          ctx.fillStyle = '#a16207';
          roundRect(x + 2, y + 4, Core.CELL - 4, 12, 5);
          ctx.fill();
          roundRect(x + 4, y + 18, Core.CELL - 8, 12, 5);
          ctx.fill();
          ctx.strokeStyle = 'rgba(253, 230, 138, 0.28)';
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (cell === 'B') {
          const bunker = ctx.createLinearGradient(x, y, x, y + Core.CELL);
          bunker.addColorStop(0, '#6b5b4a');
          bunker.addColorStop(0.5, '#493d31');
          bunker.addColorStop(1, '#2b241c');
          ctx.fillStyle = bunker;
          roundRect(x + 1, y + 1, Core.CELL - 2, Core.CELL - 2, 4);
          ctx.fill();
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#fb7185';
          ctx.fillRect(x + 8, y + 8, Core.CELL - 16, 3);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
          ctx.fillRect(x + 10, y + 16, 5, 5);
          ctx.fillRect(x + Core.CELL - 15, y + 16, 5, 5);
        } else {
          ctx.fillStyle = (col + row) % 2 === 0 ? '#171910' : '#1b1d14';
          ctx.fillRect(x, y, Core.CELL, Core.CELL);
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.04)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, Core.CELL - 1, Core.CELL - 1);
          if (cell === 'T') {
            ctx.fillStyle = 'rgba(163, 230, 53, 0.12)';
            ctx.fillRect(x + 2, y + 2, Core.CELL - 4, Core.CELL - 4);
          }
        }
      }
    }
  }

  function drawExit() {
    const center = Core.cellCenter(Core.EXIT.col, Core.EXIT.row);
    const open = state.game.exitOpen;
    ctx.save();
    ctx.translate(center.x, center.y);
    if (open) {
      ctx.shadowColor = 'rgba(94, 234, 212, 0.9)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#5eead4';
      roundRect(-14, -12, 28, 24, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#083344';
      ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t('front.exitShort'), 0, 0);
    } else {
      ctx.fillStyle = '#2f2b22';
      roundRect(-14, -12, 28, 24, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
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

  function drawTankPickup() {
    if (state.game.tank) {
      return;
    }
    const center = Core.cellCenter(Core.TANK.col, Core.TANK.row);
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.shadowColor = 'rgba(163, 230, 53, 0.8)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#1a2e05';
    roundRect(-16, -10, 32, 7, 3);
    ctx.fill();
    roundRect(-16, 5, 32, 7, 3);
    ctx.fill();
    ctx.fillStyle = '#4d7c0f';
    roundRect(-13, -5, 26, 12, 4);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#a3e635';
    roundRect(-6, -10, 12, 9, 3);
    ctx.fill();
    ctx.fillStyle = '#365314';
    ctx.fillRect(-2, -16, 4, 8);
    ctx.fillStyle = '#d9f99d';
    ctx.fillRect(-11, -2, 4, 3);
    ctx.fillRect(7, -2, 4, 3);
    ctx.restore();
  }

  function drawEnemy(enemy, index) {
    const center = Core.cellCenter(enemy.col, enemy.row);
    const bob = Math.sin(state.game.time * 6 + index) * 1.2;
    ctx.save();
    ctx.translate(center.x, center.y + bob);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 11, 9, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b91c1c';
    roundRect(-8, -8, 16, 17, 5);
    ctx.fill();
    ctx.fillStyle = '#f1c27d';
    ctx.beginPath();
    ctx.arc(0, -10, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(0, -13, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b0f14';
    ctx.beginPath();
    ctx.arc(2, -10, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    roundRect(5, -6, 10, 3, 1);
    ctx.fill();
    ctx.restore();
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
    ctx.ellipse(0, 11, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    if (game.tank) {
      ctx.rotate(angle);
      ctx.fillStyle = '#3f6212';
      roundRect(-15, -11, 30, 22, 5);
      ctx.fill();
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#65a30d';
      roundRect(-7, -15, 14, 10, 4);
      ctx.fill();
      ctx.fillStyle = '#1a2e05';
      ctx.fillRect(-2, -20, 4, 8);
      ctx.fillStyle = '#d9f99d';
      ctx.fillRect(-12, -7, 5, 4);
      ctx.fillRect(7, -7, 5, 4);
    } else {
      ctx.rotate(angle);
      ctx.fillStyle = '#d6d3d1';
      roundRect(-8, -9, 15, 18, 5);
      ctx.fill();
      ctx.strokeStyle = '#57534e';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#f1c27d';
      ctx.beginPath();
      ctx.arc(3, -1, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#365314';
      ctx.beginPath();
      ctx.ellipse(2, -5, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0b0f14';
      ctx.beginPath();
      ctx.arc(5, -1, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      roundRect(7, 2, 13, 4, 1.5);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBullets() {
    state.game.bullets.forEach((bullet) => {
      const angle = Math.atan2(bullet.vy, bullet.vx);
      ctx.save();
      ctx.translate(bullet.x, bullet.y);
      ctx.rotate(angle);
      ctx.shadowColor = bullet.tank ? 'rgba(251, 191, 36, 0.9)' : 'rgba(253, 230, 138, 0.8)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = bullet.tank ? '#f59e0b' : '#fef3c7';
      roundRect(-7, -2, 14, bullet.tank ? 6 : 4, 2);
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

  function drawGrenades() {
    state.game.grenades.forEach((grenade) => {
      const pulse = 0.7 + Math.sin(state.game.time * 14) * 0.25;
      ctx.save();
      ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(grenade.x, grenade.y, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath();
      ctx.arc(grenade.x, grenade.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawEffects() {
    state.explosions.forEach((explosion) => {
      const alpha = Math.max(0, explosion.life / explosion.maxLife);
      ctx.save();
      const radius = 20 + (1 - alpha) * 55;
      const glow = ctx.createRadialGradient(explosion.x, explosion.y, 2, explosion.x, explosion.y, radius);
      glow.addColorStop(0, `rgba(254, 240, 138, ${alpha})`);
      glow.addColorStop(0.5, `rgba(251, 146, 60, ${alpha * 0.7})`);
      glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(explosion.x, explosion.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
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
    ctx.fillStyle = 'rgba(6, 7, 4, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('front.fireLabel'), Core.BOARD_X + 16, FOOTER_Y + 18);
    const ready = game.fireCooldown <= 0;
    ctx.fillStyle = 'rgba(253, 230, 138, 0.14)';
    roundRect(Core.BOARD_X + 16, FOOTER_Y + 30, 100, 6, 3);
    ctx.fill();
    ctx.fillStyle = ready ? '#5eead4' : '#fbbf24';
    const fill = ready ? 1 : 1 - game.fireCooldown / Core.FIRE_COOLDOWN;
    roundRect(Core.BOARD_X + 16, FOOTER_Y + 30, Math.max(3, 100 * fill), 6, 3);
    ctx.fill();

    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('front.grenadeLabel'), Core.BOARD_X + 160, FOOTER_Y + 18);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(String(game.grenadeCount), Core.BOARD_X + 160, FOOTER_Y + 40);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('front.bunkerLabel'), Core.BOARD_X + 290, FOOTER_Y + 18);
    ctx.fillStyle = game.exitOpen ? '#5eead4' : '#fb7185';
    ctx.font = '900 14px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(game.exitOpen ? t('front.exitOpenLabel') : `${game.brokenBunker.size}/3`, Core.BOARD_X + 290, FOOTER_Y + 38);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('front.tankLabel'), W - 70, FOOTER_Y + 18);
    ctx.fillStyle = game.tank ? '#a3e635' : 'rgba(163, 230, 53, 0.45)';
    ctx.font = '900 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(game.tank ? `${game.tankArmor} / ${game.tankTimer.toFixed(1)}s` : t('front.tankReady'), W - 70, FOOTER_Y + 38);
    ctx.restore();
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#232418');
    header.addColorStop(1, '#0a0b07');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('front.logo'), 26, 26);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('front.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('front.headerStage'), { stage: game.stage, max: game.maxStage }), W - 26, 21);
    ctx.fillStyle = '#fb7185';
    ctx.fillText(format(t('front.headerBunker'), { bunker: 3 - game.brokenBunker.size }), W - 26, 38);
    ctx.fillStyle = game.tank ? '#a3e635' : '#fbbf24';
    ctx.fillText(game.tank ? t('front.headerTank') : format(t('front.headerGrenades'), { grenades: game.grenadeCount }), W - 26, 55);
    const total = 3;
    const collected = game.brokenBunker.size;
    const barX = 26;
    const barY = HEADER_H - 6;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(251, 113, 133, 0.14)';
    roundRect(barX, barY, barW, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#fb7185';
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
    ctx.fillStyle = 'rgba(6, 7, 4, 0.94)';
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
    drawExit();
    drawTankPickup();
    state.game.enemies.forEach((enemy, index) => drawEnemy(enemy, index));
    drawGrenades();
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
      return t('front.readyStatus');
    }
    if (game.phase === 'won') {
      return t('front.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('front.lostStatus');
    }
    if (game.tank) {
      return format(t('front.tankStatus'), {
        armor: game.tankArmor,
        time: game.tankTimer.toFixed(1),
        bunker: 3 - game.brokenBunker.size
      });
    }
    return format(t('front.playingStatus'), {
      stage: game.stage,
      bunker: 3 - game.brokenBunker.size,
      grenades: game.grenadeCount
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const danger = game.enemies.some((enemy) => (
      Math.abs(enemy.col - game.player.col) + Math.abs(enemy.row - game.player.row) <= 3
    )) || game.enemyBullets.length > 0;
    statusDot.className = `front-status-dot ${game.phase === 'playing' && danger ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    stageEl.textContent = format(t('front.stageValue'), { stage: game.stage, max: game.maxStage });
    livesEl.textContent = String(game.lives);
    grenadesEl.textContent = String(game.grenadeCount);
    bestEl.textContent = state.best === null
      ? t('front.bestNone')
      : format(t('front.bestLine'), { best: state.best });
  }

  function renderActions() {
    const game = state.game;
    const playing = game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
    fireButton.disabled = !playing;
    fireButton.classList.toggle('is-active', playing && game.firing);
    grenadeButton.disabled = !playing || game.grenadeCount <= 0;
    grenadeButton.textContent = format(t('front.grenade'), { count: game.grenadeCount });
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
      line.className = 'front-line is-system';
      line.textContent = t('front.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `front-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('front.readyTitle');
      journeyText.textContent = t('front.readyText');
      journeyNext.textContent = t('front.startAssault');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('front.wonTitle');
      journeyText.textContent = format(t('front.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('front.playAgain');
    } else {
      journeyTitle.textContent = t('front.lostTitle');
      journeyText.textContent = format(t('front.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('front.playAgain');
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
    state.explosions.forEach((explosion) => {
      explosion.life -= dt;
    });
    state.explosions = state.explosions.filter((explosion) => explosion.life > 0);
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
      if (event.type === 'grenadeThrow') {
        spawnBurst(event.x, event.y, '#fbbf24', 4, 60);
      } else if (event.type === 'explosion') {
        state.explosions.push({ x: event.x, y: event.y, life: 0.35, maxLife: 0.35 });
        spawnBurst(event.x, event.y, '#fb923c', 22, 160);
        spawnRing(event.x, event.y, 'rgba(251, 146, 60, ALPHA)', 0.65);
        state.shakeUntil = now + 220;
      } else if (event.type === 'bunkerBreak') {
        spawnBurst(event.x, event.y, '#fb7185', 16, 130);
        spawnPopup(event.x, event.y - 18, `+${event.points}`, '#fda4af');
      } else if (event.type === 'sandBreak') {
        spawnBurst(event.x, event.y, '#a16207', 10, 100);
      } else if (event.type === 'enemyKill') {
        spawnBurst(event.x, event.y, '#fb7185', 14, 130);
        spawnPopup(event.x, event.y - 18, `+${event.points}`, '#fda4af');
        state.shakeUntil = now + 100;
      } else if (event.type === 'fire') {
        spawnBurst(event.x, event.y, '#fef3c7', 2, 40);
      } else if (event.type === 'enemyFire') {
        spawnBurst(event.x, event.y, '#fb7185', 3, 60);
      } else if (event.type === 'tank') {
        const point = Core.cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#a3e635', 18, 140);
        state.banner = {
          title: t('front.tankBanner'),
          sub: t('front.tankSub'),
          until: now + 1000
        };
        state.flashUntil = now + 160;
        state.flashColor = 'rgba(163, 230, 53, 0.18)';
      } else if (event.type === 'tankEnd') {
        spawnBurst(event.x, event.y, '#a3e635', 14, 120);
        spawnPopup(event.x, event.y - 20, t('front.tankOver'), '#d9f99d');
      } else if (event.type === 'tankBreak') {
        spawnBurst(event.x, event.y, '#fbbf24', 20, 150);
        state.shakeUntil = now + 250;
      } else if (event.type === 'exitOpen') {
        const point = Core.cellCenter(event.col, event.row);
        spawnBurst(point.x, point.y, '#5eead4', 20, 150);
        state.banner = {
          title: t('front.exitBanner'),
          sub: t('front.exitSub'),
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
          title: format(t('front.stageClearBanner'), { stage: event.stage }),
          sub: format(t('front.stageClearSub'), { bonus: event.bonus }),
          until: now + 1300
        };
        state.flashUntil = now + 220;
        state.flashColor = 'rgba(255, 255, 255, 0.2)';
      } else if (event.type === 'stageStart') {
        state.banner = {
          title: format(t('front.stageBanner'), { stage: event.stage }),
          sub: t('front.stageStartSub'),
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
    state.explosions = [];
    state.banner = {
      title: format(t('front.stageBanner'), { stage: 1 }),
      sub: t('front.stageStartSub'),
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

  function useGrenade() {
    if (state.game.phase !== 'playing') {
      return;
    }
    const events = Core.throwGrenade(state.game);
    handleEvents(events);
    renderAll();
  }

  moveButtons.forEach((button) => {
    const [dx, dy] = button.dataset.frontMove.split(',').map(Number);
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

  grenadeButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    useGrenade();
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
    if (key === 'g') {
      event.preventDefault();
      if (!event.repeat) {
        useGrenade();
      }
      return;
    }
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

  window.FrontLineGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
