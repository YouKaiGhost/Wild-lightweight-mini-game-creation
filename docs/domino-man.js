(function () {
  const Core = window.DominoManCore;
  if (!Core) return;
  const canvas = document.getElementById('domino-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('domino-journey');
  const journeyTitle = document.getElementById('domino-journey-title');
  const journeyText = document.getElementById('domino-journey-text');
  const journeyNext = document.getElementById('domino-journey-next');
  const logEl = document.getElementById('domino-log');
  const statusDot = document.getElementById('domino-status-dot');
  const statusText = document.getElementById('domino-status-text');
  const scoreEl = document.getElementById('domino-score');
  const stageEl = document.getElementById('domino-stage');
  const spotsEl = document.getElementById('domino-spots');
  const livesEl = document.getElementById('domino-lives');
  const leftEl = document.getElementById('domino-left');
  const timeEl = document.getElementById('domino-time');
  const timeFillEl = document.getElementById('domino-time-fill');
  const bestEl = document.getElementById('domino-best');
  const newButton = document.getElementById('domino-new');
  const placeButton = document.getElementById('domino-place');
  const moveButtons = Array.from(document.querySelectorAll('[data-domino-move]'));

  const W = 720, H = 640, HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-domino-man-best';
  const KEY_DIR = {
    ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down',
    ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right'
  };

  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null,
    lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null,
    flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, keys: new Set(), touchDir: null
  };

  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m));
  }
  function loadBest() {
    try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; }
  }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() {
    if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) {
      state.best = state.game.score; saveBest();
    }
  }
  function formatEntry(entry) {
    const values = {};
    Object.entries(entry.values || {}).forEach(([k, v]) => { values[k] = v; });
    return format(t(entry.key), values);
  }
  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function nearestSpot(game) {
    let best = null, bestDist = Core.PLACE_RADIUS + 4;
    game.spots.forEach((spot) => {
      if (spot.placed) return;
      const d = Math.hypot(spot.x - game.x, spot.y - game.y);
      if (d < bestDist) { bestDist = d; best = spot; }
    });
    return best;
  }
  function drawFlower(x, y, color) {
    ctx.fillStyle = color;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  function drawBackground(game) {
    // sky and fence band
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, 170);
    sky.addColorStop(0, '#8bd0e8'); sky.addColorStop(1, '#c7e7c4');
    ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, 170 - HEADER_H);
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    roundRect(80, 88, 90, 10, 5); ctx.fill(); roundRect(100, 78, 48, 9, 4.5); ctx.fill();
    roundRect(500, 100, 104, 10, 5); ctx.fill(); roundRect(522, 90, 54, 9, 4.5); ctx.fill();
    // fence
    ctx.fillStyle = '#f8f0db';
    for (let x = 12; x < W; x += 42) { roundRect(x, 110, 9, 58, 3); ctx.fill(); ctx.fillStyle = '#e6d9bd'; roundRect(x + 9, 110, 2, 58, 1); ctx.fill(); ctx.fillStyle = '#f8f0db'; }
    roundRect(0, 128, W, 9, 4); ctx.fillStyle = '#f8f0db'; ctx.fill();
    roundRect(0, 151, W, 7, 3); ctx.fill();
    // hedge
    ctx.fillStyle = '#2f6b36';
    for (let x = -10; x < W; x += 30) { ctx.beginPath(); ctx.arc(x, 168, 22, Math.PI, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#1d4723'; ctx.fillRect(0, 166, W, 10);
    // flowers in hedge
    for (let i = 0; i < 12; i += 1) drawFlower(30 + i * 60, 156 + (i % 2) * 5, i % 3 === 0 ? '#fb7185' : i % 3 === 1 ? '#fde047' : '#f0abfc');
    // lawn
    const lawn = ctx.createLinearGradient(0, 176, 0, 560);
    lawn.addColorStop(0, '#4e9a4e'); lawn.addColorStop(1, '#2d6a35');
    ctx.fillStyle = lawn; ctx.fillRect(0, 176, W, 384);
    ctx.save();
    for (let i = 0; i < 9; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
      ctx.fillRect(0, 176 + i * 44, W, 22);
    }
    ctx.restore();
    // flower borders left/right
    for (let i = 0; i < 7; i += 1) {
      drawFlower(30, 218 + i * 52, i % 2 === 0 ? '#fb7185' : '#fde047');
      drawFlower(690, 230 + i * 48, i % 2 === 0 ? '#f0abfc' : '#fda4af');
    }
    // path border
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2;
    ctx.strokeRect(Core.PLAY.left - 8, Core.PLAY.top - 8, Core.PLAY.right - Core.PLAY.left + 16, Core.PLAY.bottom - Core.PLAY.top + 16);
    // bottom soil / bed
    const soil = ctx.createLinearGradient(0, 560, 0, H);
    soil.addColorStop(0, '#4a2e18'); soil.addColorStop(1, '#29170c');
    ctx.fillStyle = soil; ctx.fillRect(0, 560, W, H - 560);
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(0, 560, W, 3);
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#5f8f42' : '#487734';
      roundRect(24 + i * 58, 602, 32, 5, 2); ctx.fill();
    }
    // vignette
    const vig = ctx.createRadialGradient(360, 360, 230, 360, 360, 570);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawPad(spot, game, nearest) {
    ctx.save();
    // pad
    ctx.fillStyle = spot.placed ? 'rgba(24, 12, 5, 0.22)' : 'rgba(255, 246, 225, 0.22)';
    ctx.beginPath(); ctx.ellipse(spot.x, spot.y + 9, 21, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (!spot.placed) {
      ctx.strokeStyle = 'rgba(255, 246, 225, 0.48)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(spot.x, spot.y + 8, 17, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
      // ghost domino
      ctx.save(); ctx.globalAlpha = nearest === spot ? 0.85 : 0.36; ctx.translate(spot.x, spot.y - 17);
      ctx.strokeStyle = nearest === spot ? '#fde68a' : '#f8f0db'; ctx.lineWidth = 2;
      roundRect(-11, -22, 22, 44, 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.restore();
      if (nearest === spot) {
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 130);
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.55 + pulse * 0.35})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(spot.x, spot.y + 8, 25 + pulse * 3, 0, Math.PI * 2); ctx.stroke();
      }
    } else {
      // placed domino
      ctx.save(); ctx.translate(spot.x, spot.y - 20);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(-12, 17, 26, 6, 3); ctx.fill();
      const grad = ctx.createLinearGradient(-12, -24, 12, 24);
      grad.addColorStop(0, '#fffdf5'); grad.addColorStop(1, '#d7c9ae');
      roundRect(-12, -24, 24, 48, 4); ctx.fillStyle = grad; ctx.fill();
      ctx.strokeStyle = '#8b7355'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.stroke();
      const pips = [[-6, -15], [6, -15], [-6, -8], [6, -8], [-6, 8], [6, 8], [0, 15]];
      pips.forEach(([px, py], i) => {
        if (i >= (spot.id % 4) + 3 && i > 2) return;
        ctx.fillStyle = '#3b2a18'; ctx.beginPath(); ctx.arc(px, py, 2.1, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }
    ctx.restore();
  }

  function drawGardener(game) {
    const x = game.x, y = game.y;
    const blink = game.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    const moving = Math.abs(game.inputX || 0) + Math.abs(game.inputY || 0) > 0.01;
    const bob = moving ? Math.sin(game.time * 14) * 2 : 0;
    const wobble = game.stun > 0 ? Math.sin(performance.now() / 45) * 0.18 : 0;
    ctx.save(); ctx.globalAlpha = blink ? 0.42 : 1; ctx.translate(x, y + bob); ctx.rotate(wobble);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 17, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
    // legs
    const stride = moving ? Math.sin(game.time * 14) * 3 : 0;
    ctx.fillStyle = '#1e3a8a'; roundRect(-11 + stride, 6, 9, 16, 3); ctx.fill(); roundRect(2 - stride, 6, 9, 16, 3); ctx.fill();
    ctx.fillStyle = '#2b1a10'; roundRect(-14 + stride, 19, 13, 6, 3); ctx.fill(); roundRect(1 - stride, 19, 13, 6, 3); ctx.fill();
    // overalls
    ctx.fillStyle = '#3f6b2a'; roundRect(-16, -19, 32, 31, 9); ctx.fill();
    ctx.fillStyle = '#f8fafc'; roundRect(-16, -19, 32, 10, 5); ctx.fill();
    ctx.fillStyle = '#2f5220'; ctx.fillRect(-9, -18, 5, 30); ctx.fillRect(5, -18, 5, 30);
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(-6, -10, 1.8, 0, Math.PI * 2); ctx.arc(7, -10, 1.8, 0, Math.PI * 2); ctx.fill();
    // arms and domino
    ctx.strokeStyle = '#f5c18b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(-23, 2); ctx.moveTo(14, -8); ctx.lineTo(21, 1); ctx.stroke();
    ctx.save(); ctx.translate(23, -1); ctx.rotate(0.2);
    ctx.fillStyle = '#fffdf5'; roundRect(-6, -10, 12, 22, 3); ctx.fill(); ctx.strokeStyle = '#8b7355'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.stroke();
    ctx.fillStyle = '#3b2a18'; ctx.beginPath(); ctx.arc(-2, -5, 1.4, 0, Math.PI * 2); ctx.arc(2, 5, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // head
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -31, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-4, -32, 1.8, 0, Math.PI * 2); ctx.arc(4, -32, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, -26, 4, 0.1, Math.PI - 0.1); ctx.stroke();
    // straw hat
    ctx.fillStyle = '#d6a35c'; ctx.beginPath(); ctx.ellipse(0, -43, 22, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b45309'; roundRect(-11, -52, 22, 11, 5); ctx.fill();
    ctx.fillStyle = '#7c2d12'; ctx.fillRect(-11, -44, 22, 3);
    ctx.restore();
  }

  function drawBee(bee, game) {
    const bob = Math.sin(game.time * 12 + bee.phase) * 2;
    ctx.save(); ctx.translate(bee.x, bee.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(0, 12, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.ellipse(0, 0, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.fillRect(-3, -9, 4, 18); ctx.fillRect(5, -8, 3, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    const flap = Math.sin(game.time * 28 + bee.phase) * 4;
    ctx.beginPath(); ctx.ellipse(-7, -9 - flap, 7, 4, -0.5, 0, Math.PI * 2); ctx.ellipse(7, -9 - flap, 7, 4, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(10, -2, 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-17, -5); ctx.stroke();
    ctx.restore();
  }

  function drawSprinkler(s, game) {
    ctx.save(); ctx.translate(s.x, s.y);
    if (s.active) {
      const pulse = 0.5 + 0.5 * Math.sin(game.time * 15 + s.id);
      ctx.strokeStyle = `rgba(125, 211, 252, ${0.45 + pulse * 0.28})`; ctx.lineWidth = 3;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + game.time * 1.8;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.quadraticCurveTo(Math.cos(a + 0.3) * 26, Math.sin(a + 0.3) * 26, Math.cos(a + 0.5) * 38, Math.sin(a + 0.5) * 38); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(125, 211, 252, 0.16)'; ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#475569'; roundRect(-6, -4, 12, 12, 3); ctx.fill();
    ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.arc(0, -6, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(0, -7, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawTimerBar(game) {
    const ratio = Math.max(0, Math.min(1, game.timeLeft / game.timeLimit));
    const x = 80, y = 586, w = 560, h = 22;
    const danger = ratio <= 0.25;
    const pulse = danger ? 0.55 + 0.45 * Math.sin(performance.now() / 110) : 1;
    ctx.save();
    roundRect(x - 12, y - 16, w + 24, h + 32, 14); ctx.fillStyle = 'rgba(9, 22, 10, 0.84)'; ctx.fill();
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.25 + (danger ? pulse * 0.5 : 0)})`; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(254, 243, 199, 0.78)'; ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('domino.timeLabel'), x, y - 6);
    ctx.textAlign = 'right'; ctx.fillStyle = danger ? '#fda4af' : '#fef3c7'; ctx.font = '900 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(`${Math.max(0, game.timeLeft).toFixed(1)}s`, x + w, y - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; roundRect(x, y + 6, w, h, 11); ctx.fill();
    const color = ratio > 0.5 ? '#86efac' : ratio > 0.25 ? '#fbbf24' : '#fb7185';
    ctx.fillStyle = color; roundRect(x, y + 6, Math.max(6, w * ratio), h, 11); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(x + 4, y + 9, Math.max(4, w * ratio - 8), 5, 2.5); ctx.fill();
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const a = Math.max(0, ring.life / ring.maxLife);
      ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4;
      ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    state.popups.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5);
      ctx.fillStyle = p.color || '#fde68a'; ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawHeader() {
    const game = state.game;
    const placed = game.totalSpots - Core.spotsLeft(game);
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#1d3a20'); header.addColorStop(1, '#0b1a0d');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.4)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('domino.logo'), 26, 24);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('domino.logoSub'), 27, 43);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('domino.headerGarden'), { stage: game.stage, max: game.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('domino.headerDominoes'), { placed, total: game.totalSpots }), W - 26, 32);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('domino.headerLives'), { lives: game.lives }), W - 26, 48);
    const progress = game.totalSpots ? placed / game.totalSpots : 0;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'; roundRect(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#fbbf24'; roundRect(26, HEADER_H - 7, Math.max(3, (W - 52) * Math.min(1, progress)), 3, 1.5); ctx.fill();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 480, height = 80, x = (W - width) / 2, y = 250;
    roundRect(x, y, width, height, 20); ctx.fillStyle = 'rgba(9, 22, 10, 0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.82)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }

  function drawFlash() {
    const now = performance.now();
    if (now >= state.flashUntil) return;
    const remaining = state.flashUntil - now;
    ctx.save(); ctx.globalAlpha = Math.min(0.6, remaining / 320);
    ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore();
  }

  function draw() {
    const now = performance.now();
    const game = state.game;
    const nearest = nearestSpot(game);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 240) * 5;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawBackground(game);
    game.spots.forEach((spot) => drawPad(spot, game, nearest));
    game.sprinklers.forEach((s) => drawSprinkler(s, game));
    game.bees.forEach((bee) => drawBee(bee, game));
    drawGardener(game);
    drawTimerBar(game);
    drawEffects();
    ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('domino.readyStatus');
    if (g.phase === 'won') return t('domino.wonStatus');
    if (g.phase === 'lost') return t('domino.lostStatus');
    return format(t('domino.playingStatus'), { stage: g.stage, left: Core.spotsLeft(g), total: g.totalSpots });
  }
  function renderStatus() {
    statusText.textContent = statusMessage();
    statusDot.className = `domino-status-dot ${state.game.phase}`;
  }
  function renderStats() {
    const g = state.game;
    const left = Core.spotsLeft(g);
    const placed = g.totalSpots - left;
    const ratio = Math.max(0, Math.min(1, g.timeLeft / g.timeLimit));
    scoreEl.textContent = String(g.score);
    stageEl.textContent = format(t('domino.gardenValue'), { stage: g.stage, max: g.maxStage });
    spotsEl.textContent = `${placed}/${g.totalSpots}`;
    livesEl.textContent = String(g.lives);
    leftEl.textContent = String(left);
    timeEl.textContent = `${Math.max(0, g.timeLeft).toFixed(1)}s`;
    timeEl.classList.toggle('is-danger', ratio <= 0.25);
    timeFillEl.style.width = `${Math.round(ratio * 100)}%`;
    timeFillEl.classList.toggle('is-warn', ratio <= 0.5 && ratio > 0.25);
    timeFillEl.classList.toggle('is-danger', ratio <= 0.25);
    bestEl.textContent = state.best === null ? t('domino.bestNone') : format(t('domino.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((button) => {
      const dir = button.dataset.dominoMove;
      button.disabled = !playing;
      button.classList.toggle('is-active', playing && (state.keys.has(dir) || state.touchDir === dir));
    });
    placeButton.disabled = !playing;
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) {
      const line = document.createElement('p'); line.className = 'domino-line is-system'; line.textContent = t('domino.logReady'); logEl.appendChild(line); return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p'); line.className = `domino-line is-${entry.kind || 'narration'}`; line.textContent = formatEntry(entry); logEl.appendChild(line);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') {
      journeyTitle.textContent = t('domino.readyTitle'); journeyText.textContent = t('domino.readyText'); journeyNext.textContent = t('domino.startRoute');
    } else if (g.phase === 'won') {
      journeyTitle.textContent = t('domino.wonTitle');
      journeyText.textContent = format(t('domino.wonText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('domino.playAgain');
    } else {
      journeyTitle.textContent = t('domino.lostTitle');
      journeyText.textContent = format(t('domino.lostText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('domino.playAgain');
    }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function spawnBurst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random());
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6 });
    }
  }
  function spawnPopup(x, y, text, color) { state.popups.push({ x, y, text, color: color || '#fde68a', life: 1, maxLife: 1 }); }
  function spawnRing(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function updateEffects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 80 * dt; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 130 * dt; r.life -= dt; });
    state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 26 * dt; p.life -= dt; });
    state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'place') {
        spawnBurst(event.x, event.y, '#fde68a', 12, 120);
        spawnRing(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.5);
        spawnPopup(event.x, event.y - 30, `+${event.points}`, '#fde047');
        state.shakeUntil = now + 80;
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, event.source === 'sprinkler' ? '#7dd3fc' : '#fde047', 18, 150);
        spawnRing(event.x, event.y, event.source === 'sprinkler' ? 'rgba(125, 211, 252, ALPHA)' : 'rgba(253, 224, 71, ALPHA)', 0.6);
        spawnPopup(event.x, event.y - 34, format(t('domino.hitPopup'), { penalty: event.penalty }), event.source === 'sprinkler' ? '#7dd3fc' : '#fde047');
        state.flashUntil = now + 180; state.flashColor = 'rgba(251, 113, 133, 0.12)'; state.shakeUntil = now + 220;
      } else if (event.type === 'timeout') {
        spawnPopup(360, 310, t('domino.timeoutPopup'), '#fda4af');
        state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320;
        state.banner = { title: t('domino.timeoutBanner'), sub: format(t('domino.timeoutBannerSub'), { lives: event.lives }), until: now + 1200 };
        state.keys.clear(); state.touchDir = null; syncMove();
      } else if (event.type === 'retry') {
        state.banner = { title: t('domino.retryBanner'), sub: t('domino.retryBannerSub'), until: now + 1200 };
      } else if (event.type === 'stageClear') {
        spawnBurst(360, 320, '#86efac', 26, 190);
        spawnPopup(360, 292, `+${event.bonus}`, '#86efac');
      } else if (event.type === 'stageStart') {
        state.keys.clear(); state.touchDir = null; syncMove();
        state.banner = { title: format(t('domino.stageBanner'), { stage: state.game.stage }), sub: format(t('domino.stageBannerSub'), { spots: state.game.totalSpots, time: Math.round(state.game.timeLimit) }), until: now + 1400 };
      } else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) {
          spawnBurst(360, 320, '#fbbf24', 42, 220);
          state.banner = { title: t('domino.wonBanner'), sub: format(t('domino.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 };
        } else {
          state.banner = { title: t('domino.lostBanner'), sub: format(t('domino.lostBannerSub'), { score: event.score }), until: now + 1500 };
        }
        renderAll();
        window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourneyIntoView(); }, 40);
      }
    });
  }

  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1);
    state.lastTime = now;
    if (state.game.phase === 'playing') {
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12) {
        const events = Core.update(state.game, FIXED_STEP);
        if (events.length) handleEvents(events);
        state.accumulator -= FIXED_STEP; steps += 1;
      }
      if (steps >= 12) state.accumulator = 0;
    }
    state.hudTimer += delta;
    if (state.hudTimer >= 0.08) {
      state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney();
    }
    updateEffects(delta); draw(); window.requestAnimationFrame(frame);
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

  function computeMove() {
    let dx = 0, dy = 0;
    if (state.keys.has('left')) dx -= 1;
    if (state.keys.has('right')) dx += 1;
    if (state.keys.has('up')) dy -= 1;
    if (state.keys.has('down')) dy += 1;
    if (dx === 0 && dy === 0 && state.touchDir) {
      if (state.touchDir === 'left') dx = -1;
      else if (state.touchDir === 'right') dx = 1;
      else if (state.touchDir === 'up') dy = -1;
      else if (state.touchDir === 'down') dy = 1;
    }
    return { dx, dy };
  }
  function syncMove() {
    if (state.game.phase === 'playing') {
      const { dx, dy } = computeMove();
      Core.setMove(state.game, dx, dy);
    }
    renderActions();
  }

  function startGame() {
    state.keys.clear(); state.touchDir = null;
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('domino.stageBanner'), { stage: 1 }), sub: format(t('domino.stageBannerSub'), { spots: state.game.totalSpots, time: Math.round(state.game.timeLimit) }), until: performance.now() + 1400 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1;
    Core.setMove(state.game, 0, 0);
    renderAll(); canvas.focus({ preventScroll: true }); scrollBoardIntoView();
  }

  function doPlace() {
    if (state.game.phase !== 'playing') return;
    const events = Core.place(state.game);
    if (!events.length) return;
    handleEvents(events); renderAll();
  }

  moveButtons.forEach((button) => {
    const dir = button.dataset.dominoMove;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (state.game.phase !== 'playing') return;
      state.touchDir = dir; syncMove(); canvas.focus({ preventScroll: true });
    });
    const stop = () => { if (state.touchDir === dir) { state.touchDir = null; syncMove(); } };
    button.addEventListener('pointerup', stop);
    button.addEventListener('pointercancel', stop);
    button.addEventListener('pointerleave', stop);
  });
  window.addEventListener('pointerup', () => { if (state.touchDir) { state.touchDir = null; syncMove(); } });
  window.addEventListener('pointercancel', () => { if (state.touchDir) { state.touchDir = null; syncMove(); } });
  placeButton.addEventListener('pointerdown', (event) => { event.preventDefault(); doPlace(); canvas.focus({ preventScroll: true }); });
  placeButton.addEventListener('click', (event) => { if (event.detail === 0) { doPlace(); canvas.focus({ preventScroll: true }); } });
  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (target && target.isContentEditable) return;
    const raw = event.key;
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = KEY_DIR[key];
    if (dir) {
      if (target && target.closest && target.closest('button, a')) return;
      event.preventDefault();
      if (!state.keys.has(dir)) { state.keys.add(dir); syncMove(); }
      return;
    }
    if (key === ' ' || key === 'Enter') {
      if (target && target.closest && target.closest('button, a')) return;
      event.preventDefault(); if (!event.repeat) doPlace();
    }
  });
  document.addEventListener('keyup', (event) => {
    const raw = event.key;
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    const dir = KEY_DIR[key];
    if (dir && state.keys.delete(dir)) syncMove();
  });
  window.addEventListener('blur', () => {
    if (state.keys.size || state.touchDir) { state.keys.clear(); state.touchDir = null; syncMove(); }
  });

  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);

  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.DominoManGame = { getState: () => state.game, getBest: () => state.best };
})();
