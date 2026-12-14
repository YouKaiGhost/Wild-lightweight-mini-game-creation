(function () {
  const Core = window.JungleHuntCore;
  if (!Core) {
    return;
  }

  const canvas = document.getElementById('jungle-canvas');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('jungle-journey');
  const journeyTitle = document.getElementById('jungle-journey-title');
  const journeyText = document.getElementById('jungle-journey-text');
  const journeyNext = document.getElementById('jungle-journey-next');
  const logEl = document.getElementById('jungle-log');
  const statusDot = document.getElementById('jungle-status-dot');
  const statusText = document.getElementById('jungle-status-text');
  const scoreEl = document.getElementById('jungle-score');
  const stageEl = document.getElementById('jungle-stage');
  const livesEl = document.getElementById('jungle-lives');
  const bananasEl = document.getElementById('jungle-bananas');
  const bestEl = document.getElementById('jungle-best');
  const newButton = document.getElementById('jungle-new');
  const jumpButton = document.getElementById('jungle-jump');
  const moveButtons = Array.from(document.querySelectorAll('[data-jungle-move]'));

  const W = 720;
  const H = 640;
  const HEADER_H = 64;
  const FOOTER_Y = 544;
  const FOOTER_H = 80;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-jungle-hunt-best';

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
      if (typeof value === 'string' && value.startsWith('jungle.')) {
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

  function screenX(worldX) {
    return worldX - state.game.camera;
  }

  function segment() {
    return Core.segmentAt(state.game.player.x);
  }

  function segmentKey(index) {
    return ['jungle.stage.jungle', 'jungle.stage.river', 'jungle.stage.mountain'][index - 1];
  }

  function drawBackground() {
    const seg = segment();
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    if (seg === 2) {
      sky.addColorStop(0, '#0b2430');
      sky.addColorStop(0.55, '#155e63');
      sky.addColorStop(1, '#082028');
    } else if (seg === 3) {
      sky.addColorStop(0, '#24101a');
      sky.addColorStop(0.55, '#5c2a1f');
      sky.addColorStop(1, '#180b0e');
    } else {
      sky.addColorStop(0, '#0b1a12');
      sky.addColorStop(0.55, '#17452a');
      sky.addColorStop(1, '#08140c');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const sunX = 600 - state.game.camera * 0.05;
    ctx.save();
    ctx.shadowColor = 'rgba(253, 224, 71, 0.7)';
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(sunX, 140, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // parallax hills and trees
    const offset = state.game.camera * 0.35;
    ctx.fillStyle = seg === 3 ? 'rgba(80, 35, 30, 0.65)' : 'rgba(12, 45, 28, 0.75)';
    for (let index = -1; index < 8; index += 1) {
      const x = index * 150 - (offset % 150);
      ctx.beginPath();
      ctx.moveTo(x, 420);
      ctx.quadraticCurveTo(x + 70, 260, x + 140, 420);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = seg === 3 ? 'rgba(40, 20, 22, 0.8)' : 'rgba(8, 30, 18, 0.85)';
    for (let index = -1; index < 12; index += 1) {
      const x = index * 110 - ((offset * 1.5) % 110);
      ctx.fillRect(x + 20, 390, 8, 50);
      ctx.beginPath();
      ctx.arc(x + 24, 378, 22, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGround() {
    const seg = segment();
    const gy = Core.GROUND_Y;
    if (seg === 2) {
      ctx.fillStyle = 'rgba(14, 116, 144, 0.7)';
      ctx.fillRect(0, gy, W, FOOTER_Y - gy);
      ctx.strokeStyle = 'rgba(165, 243, 252, 0.28)';
      ctx.lineWidth = 2;
      for (let index = 0; index < 9; index += 1) {
        const y = gy + 8 + index * 6;
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= W; x += 40) {
          ctx.lineTo(x, y + Math.sin((x + state.game.time * 180) / 40) * 2);
        }
        ctx.stroke();
      }
    } else {
      const ground = ctx.createLinearGradient(0, gy, 0, FOOTER_Y);
      ground.addColorStop(0, seg === 3 ? '#7c2d12' : '#5b3a1e');
      ground.addColorStop(0.25, seg === 3 ? '#431407' : '#31200f');
      ground.addColorStop(1, '#140c06');
      ctx.fillStyle = ground;
      ctx.fillRect(0, gy, W, FOOTER_Y - gy);
    }
    ctx.fillStyle = seg === 3 ? '#b45309' : '#65a30d';
    ctx.fillRect(0, gy - 5, W, 7);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    for (let x = 0; x < W; x += 26) {
      const px = (x - (state.game.camera % 26));
      ctx.fillRect(px, gy + 14 + ((x / 26) % 3) * 8, 3, 2);
    }
  }

  function drawCheckpointMarkers() {
    [800, 1600].forEach((worldX) => {
      const x = screenX(worldX);
      if (x < -30 || x > W + 30) {
        return;
      }
      ctx.save();
      ctx.fillStyle = '#5b3a1e';
      ctx.fillRect(x - 2, Core.GROUND_Y - 76, 4, 76);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(x + 2, Core.GROUND_Y - 74);
      ctx.lineTo(x + 40, Core.GROUND_Y - 64);
      ctx.lineTo(x + 2, Core.GROUND_Y - 54);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  function drawRescue() {
    const x = screenX(Core.RESCUE_X);
    if (x < -80 || x > W + 80) {
      return;
    }
    const y = Core.GROUND_Y;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    roundRect(x - 12, y - 34, 24, 28, 7);
    ctx.fill();
    ctx.fillStyle = '#f1c27d';
    ctx.beginPath();
    ctx.arc(x, y - 40, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a3e635';
    ctx.beginPath();
    ctx.ellipse(x, y - 47, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x - 12, y - 22, 24, 5);
    ctx.strokeStyle = '#f1c27d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 10, y - 26);
    ctx.lineTo(x + 25, y - 38);
    ctx.stroke();
    ctx.restore();
  }

  function drawHazard(hazard) {
    const x = screenX(hazard.x);
    if (x < -80 || x > W + 80) {
      return;
    }
    const y = Core.GROUND_Y;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, hazard.w / 2, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (hazard.type === 'boulder') {
      ctx.translate(x, y - hazard.h / 2);
      ctx.rotate((state.game.player.x + hazard.x) * 0.02);
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(0, 0, hazard.h / 2 + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, -6);
      ctx.lineTo(0, -1);
      ctx.lineTo(-3, 8);
      ctx.stroke();
    } else if (hazard.type === 'log') {
      ctx.fillStyle = '#92400e';
      roundRect(x - hazard.w / 2, y - hazard.h, hazard.w, hazard.h, hazard.h / 2);
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x - hazard.w / 2 + 5, y - hazard.h / 2, 5, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
    } else if (hazard.type === 'croc') {
      ctx.fillStyle = '#15803d';
      roundRect(x - hazard.w / 2, y - hazard.h, hazard.w, hazard.h, 7);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.moveTo(x + hazard.w / 2 - 4, y - hazard.h);
      ctx.lineTo(x + hazard.w / 2 + 14, y - hazard.h + 4);
      ctx.lineTo(x + hazard.w / 2 - 4, y - 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      for (let tooth = 0; tooth < 4; tooth += 1) {
        ctx.beginPath();
        ctx.moveTo(x - 12 + tooth * 8, y - hazard.h + 4);
        ctx.lineTo(x - 8 + tooth * 8, y - hazard.h + 10);
        ctx.lineTo(x - 4 + tooth * 8, y - hazard.h + 4);
        ctx.fill();
      }
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(x - 10, y - hazard.h - 4, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.moveTo(x - hazard.w / 2, y);
      ctx.lineTo(x - hazard.w / 3, y - hazard.h);
      ctx.lineTo(x + hazard.w / 4, y - hazard.h - 2);
      ctx.lineTo(x + hazard.w / 2, y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#44403c';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBananas() {
    state.game.bananas.forEach((banana) => {
      const x = screenX(banana.x);
      if (x < -30 || x > W + 30) {
        return;
      }
      const bob = Math.sin(state.game.time * 3 + banana.x) * 2;
      ctx.save();
      ctx.translate(x, banana.y + bob);
      ctx.shadowColor = 'rgba(253, 224, 71, 0.8)';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 9, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, -5);
      ctx.lineTo(-10, -9);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawPlayer() {
    const game = state.game;
    const x = screenX(game.player.x);
    const y = game.player.y;
    const blink = game.player.invulnerable > 0 && Math.floor(performance.now() / 100) % 2 === 0;
    const run = game.player.onGround && game.player.dirX !== 0;
    const leg = run ? Math.sin(game.time * 14) * 6 : 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x, Core.GROUND_Y + 4, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (game.player.facing < 0) {
      ctx.translate(x, y);
      ctx.scale(-1, 1);
      ctx.translate(-x, -y);
    }
    ctx.fillStyle = '#f8fafc';
    roundRect(x - 11, y - 34, 22, 26, 7);
    ctx.fill();
    ctx.fillStyle = '#a3e635';
    roundRect(x - 13, y - 24, 26, 6, 2);
    ctx.fill();
    ctx.fillStyle = '#f1c27d';
    ctx.beginPath();
    ctx.arc(x, y - 39, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a16207';
    ctx.beginPath();
    ctx.ellipse(x, y - 46, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 2, y - 48, 7, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b1a12';
    ctx.beginPath();
    ctx.arc(x + 4, y - 39, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f1c27d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 10);
    ctx.lineTo(x - 5 + leg, y);
    ctx.moveTo(x + 5, y - 10);
    ctx.lineTo(x + 5 - leg, y);
    ctx.stroke();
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
    roundRect(30, FOOTER_Y, W - 60, FOOTER_H - 8, 14);
    ctx.fillStyle = 'rgba(5, 10, 7, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(163, 230, 53, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('jungle.timeLabel'), 48, FOOTER_Y + 18);
    ctx.fillStyle = game.timeLeft < 15 ? '#fb7185' : '#fbbf24';
    ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(`${Math.ceil(game.timeLeft)}s`, 48, FOOTER_Y + 40);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('jungle.progressLabel'), 190, FOOTER_Y + 18);
    const barW = 210;
    ctx.fillStyle = 'rgba(163, 230, 53, 0.14)';
    roundRect(190, FOOTER_Y + 32, barW, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = '#a3e635';
    const progress = Math.min(1, game.player.x / Core.RESCUE_X);
    roundRect(190, FOOTER_Y + 32, Math.max(3, barW * progress), 7, 3.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(163, 230, 53, 0.65)';
    ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(`${Math.round(progress * 100)}%`, 190, FOOTER_Y + 52);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('jungle.jumpLabel'), 450, FOOTER_Y + 18);
    ctx.fillStyle = game.player.onGround ? '#a3e635' : '#fbbf24';
    ctx.font = '900 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t(game.player.onGround ? 'jungle.jumpReady' : 'jungle.jumpAir'), 450, FOOTER_Y + 40);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('jungle.bananasLabel'), W - 48, FOOTER_Y + 18);
    ctx.fillStyle = '#fde047';
    ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(String(game.bananas.length), W - 48, FOOTER_Y + 40);
    ctx.restore();
  }

  function drawHeader() {
    const game = state.game;
    const seg = segment();
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#16301f');
    header.addColorStop(1, '#070d09');
    ctx.fillStyle = header;
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(163, 230, 53, 0.22)';
    ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f7fee7';
    ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('jungle.logo'), 26, 26);
    ctx.fillStyle = 'rgba(247, 254, 231, 0.5)';
    ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('jungle.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f7fee7';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('jungle.headerStage'), { stage: t(segmentKey(seg)) }), W - 26, 21);
    ctx.fillStyle = game.timeLeft < 15 ? '#fb7185' : '#fbbf24';
    ctx.fillText(format(t('jungle.headerTime'), { time: Math.ceil(game.timeLeft) }), W - 26, 38);
    ctx.fillStyle = '#a3e635';
    ctx.fillText(format(t('jungle.headerProgress'), { progress: Math.round(Math.min(1, game.player.x / Core.RESCUE_X) * 100) }), W - 26, 55);
    const barX = 26;
    const barY = HEADER_H - 6;
    const barW = W - 52;
    ctx.fillStyle = 'rgba(163, 230, 53, 0.12)';
    roundRect(barX, barY, barW, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#a3e635';
    roundRect(barX, barY, Math.max(3, barW * Math.min(1, game.player.x / Core.RESCUE_X)), 3, 1.5);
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
    const width = 400;
    const height = 84;
    const x = (W - width) / 2;
    const y = 280;
    roundRect(x, y, width, height, 18);
    ctx.fillStyle = 'rgba(5, 10, 7, 0.94)';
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
    ctx.fillText(state.banner.sub, W / 2, y + 60);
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
    drawGround();
    drawCheckpointMarkers();
    drawRescue();
    state.game.hazards.forEach(drawHazard);
    drawBananas();
    drawPlayer();
    drawEffects();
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
      return t('jungle.readyStatus');
    }
    if (game.phase === 'won') {
      return t('jungle.wonStatus');
    }
    if (game.phase === 'lost') {
      return t('jungle.lostStatus');
    }
    return format(t('jungle.playingStatus'), {
      stage: t(segmentKey(segment())),
      progress: Math.round(Math.min(1, game.player.x / Core.RESCUE_X) * 100),
      time: Math.ceil(game.timeLeft)
    });
  }

  function renderStatus() {
    const game = state.game;
    statusText.textContent = statusMessage();
    const danger = game.hazards.some((hazard) => (
      Math.abs(hazard.x - game.player.x) < 110 && game.player.onGround
    )) || game.timeLeft < 15;
    statusDot.className = `jungle-status-dot ${game.phase === 'playing' && danger ? 'danger' : game.phase}`;
  }

  function renderStats() {
    const game = state.game;
    scoreEl.textContent = String(game.score);
    stageEl.textContent = t(segmentKey(segment()));
    livesEl.textContent = String(game.lives);
    bananasEl.textContent = String(game.bananas.length);
    bestEl.textContent = state.best === null
      ? t('jungle.bestNone')
      : format(t('jungle.bestLine'), { best: state.best });
  }

  function renderActions() {
    const game = state.game;
    const playing = game.phase === 'playing';
    moveButtons.forEach((button) => {
      button.disabled = !playing;
    });
    jumpButton.disabled = !playing;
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
      line.className = 'jungle-line is-system';
      line.textContent = t('jungle.logReady');
      logEl.appendChild(line);
      return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p');
      line.className = `jungle-line is-${entry.kind || 'narration'}`;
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
      journeyTitle.textContent = t('jungle.readyTitle');
      journeyText.textContent = t('jungle.readyText');
      journeyNext.textContent = t('jungle.startRun');
    } else if (game.phase === 'won') {
      journeyTitle.textContent = t('jungle.wonTitle');
      journeyText.textContent = format(t('jungle.wonText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('jungle.playAgain');
    } else {
      journeyTitle.textContent = t('jungle.lostTitle');
      journeyText.textContent = format(t('jungle.lostText'), {
        score: game.score,
        best: state.best === null ? '—' : state.best
      });
      journeyNext.textContent = t('jungle.playAgain');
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
      color: color || '#fde047',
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
      if (event.type === 'jump') {
        spawnBurst(screenX(event.x), Core.GROUND_Y, '#a3e635', 6, 70);
      } else if (event.type === 'banana') {
        spawnBurst(screenX(event.x), event.y, '#fde047', 10, 100);
        spawnPopup(screenX(event.x), event.y - 18, `+${event.points}`, '#fde047');
      } else if (event.type === 'checkpoint') {
        const label = t(segmentKey(event.segment));
        state.banner = {
          title: label.toUpperCase(),
          sub: format(t('jungle.checkpointSub'), { bonus: event.points }),
          until: now + 1100
        };
        state.flashUntil = now + 180;
        state.flashColor = 'rgba(163, 230, 53, 0.16)';
      } else if (event.type === 'hit') {
        spawnBurst(screenX(event.x), event.y, '#ff7b9c', 22, 150);
        spawnRing(screenX(event.x), event.y, 'rgba(255, 123, 156, ALPHA)', 0.7);
        state.flashUntil = now + 250;
        state.flashColor = 'rgba(255, 123, 156, 0.28)';
        state.shakeUntil = now + 340;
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
      title: t('jungle.stage.jungle').toUpperCase(),
      sub: t('jungle.stageStartSub'),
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
    Core.setDirection(state.game, last.dx);
  }

  moveButtons.forEach((button) => {
    const dx = Number(button.dataset.jungleMove);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      Core.setDirection(state.game, dx);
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

  jumpButton.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const events = Core.jump(state.game);
    handleEvents(events);
    renderAll();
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
        const events = Core.jump(state.game);
        handleEvents(events);
      }
      return;
    }
    let dx = 0;
    if (key === 'arrowleft' || key === 'a') {
      dx = -1;
    } else if (key === 'arrowright' || key === 'd') {
      dx = 1;
    } else {
      return;
    }
    event.preventDefault();
    if (!state.keys.some((entry) => entry.key === key)) {
      state.keys.push({ key, dx });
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

  window.JungleHuntGame = {
    getState: () => state.game,
    getBest: () => state.best
  };
})();
