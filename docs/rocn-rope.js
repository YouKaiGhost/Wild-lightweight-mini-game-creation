(function () {
  const Core = window.RocNRopeCore;
  if (!Core) return;
  const canvas = document.getElementById('roc-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('roc-journey');
  const journeyTitle = document.getElementById('roc-journey-title');
  const journeyText = document.getElementById('roc-journey-text');
  const journeyNext = document.getElementById('roc-journey-next');
  const logEl = document.getElementById('roc-log');
  const statusDot = document.getElementById('roc-status-dot');
  const statusText = document.getElementById('roc-status-text');
  const scoreEl = document.getElementById('roc-score');
  const stageEl = document.getElementById('roc-stage');
  const anchorEl = document.getElementById('roc-anchor');
  const livesEl = document.getElementById('roc-lives');
  const bestEl = document.getElementById('roc-best');
  const newButton = document.getElementById('roc-new');
  const releaseButton = document.getElementById('roc-release');

  const W = 720, H = 640, HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-rocn-rope-best';
  const STARS = [
    [48, 92, 1.6], [96, 140, 1.1], [180, 96, 1.3], [242, 132, 1.7], [318, 84, 1.1],
    [402, 138, 1.4], [478, 102, 1.2], [538, 152, 1.6], [666, 108, 1.2], [690, 192, 1.1],
    [72, 220, 1.2], [688, 288, 1.4], [34, 372, 1.1], [692, 430, 1.2], [58, 500, 1.3]
  ];

  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null,
    lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    trail: [], particles: [], rings: [], popups: [], banner: null,
    flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1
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

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#07161f'); sky.addColorStop(0.55, '#0d2833'); sky.addColorStop(1, '#153c44');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // stars
    STARS.forEach(([x, y, r], i) => {
      const twinkle = 0.45 + 0.35 * Math.sin(performance.now() / 700 + i * 1.3);
      ctx.fillStyle = `rgba(207, 250, 254, ${twinkle})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
    // moon
    const moonGlow = ctx.createRadialGradient(600, 138, 10, 600, 138, 110);
    moonGlow.addColorStop(0, 'rgba(224, 242, 254, 0.3)'); moonGlow.addColorStop(1, 'rgba(224, 242, 254, 0)');
    ctx.fillStyle = moonGlow; ctx.fillRect(480, 20, 240, 240);
    ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.arc(600, 138, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(590, 128, 7, 0, Math.PI * 2); ctx.arc(614, 148, 5, 0, Math.PI * 2); ctx.fill();
    // far mountains
    ctx.fillStyle = 'rgba(12, 38, 48, 0.9)';
    ctx.beginPath(); ctx.moveTo(0, 520); ctx.lineTo(110, 388); ctx.lineTo(210, 478); ctx.lineTo(320, 356); ctx.lineTo(444, 470); ctx.lineTo(575, 374); ctx.lineTo(720, 505); ctx.lineTo(720, 640); ctx.lineTo(0, 640); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(8, 27, 35, 0.9)';
    ctx.beginPath(); ctx.moveTo(0, 565); ctx.lineTo(150, 452); ctx.lineTo(282, 532); ctx.lineTo(430, 438); ctx.lineTo(582, 540); ctx.lineTo(720, 468); ctx.lineTo(720, 640); ctx.lineTo(0, 640); ctx.closePath(); ctx.fill();
    // central cliff face
    const cliff = ctx.createLinearGradient(0, HEADER_H, 0, H);
    cliff.addColorStop(0, '#1b3a46'); cliff.addColorStop(0.55, '#122b35'); cliff.addColorStop(1, '#0a1a21');
    ctx.fillStyle = cliff;
    ctx.beginPath();
    ctx.moveTo(155, HEADER_H); ctx.lineTo(565, HEADER_H); ctx.lineTo(620, 200); ctx.lineTo(585, 360);
    ctx.lineTo(640, 500); ctx.lineTo(610, H); ctx.lineTo(110, H); ctx.lineTo(86, 505); ctx.lineTo(138, 360); ctx.lineTo(104, 200); ctx.closePath(); ctx.fill();
    // rock strata
    ctx.strokeStyle = 'rgba(148, 197, 210, 0.09)'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      for (let x = 120; x <= 610; x += 14) {
        const y = 110 + i * 86 + Math.sin(x * 0.035 + i * 1.8) * 12;
        if (x === 120) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // side walls cracks
    ctx.strokeStyle = 'rgba(2, 10, 14, 0.45)'; ctx.lineWidth = 3;
    [[176, 140, 206, 196, 190, 244], [560, 154, 530, 208, 548, 262], [128, 380, 166, 430, 142, 482], [598, 388, 562, 440, 586, 486]].forEach(([x1, y1, x2, y2, x3, y3]) => {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
    });
    // abyss mist
    const mist = ctx.createLinearGradient(0, 540, 0, H);
    mist.addColorStop(0, 'rgba(21, 60, 68, 0)'); mist.addColorStop(1, 'rgba(21, 60, 68, 0.85)');
    ctx.fillStyle = mist; ctx.fillRect(0, 520, W, 120);
    // side rock silhouettes
    ctx.fillStyle = '#07151b';
    ctx.beginPath(); ctx.moveTo(0, 64); ctx.lineTo(86, 64); ctx.lineTo(120, 200); ctx.lineTo(76, 360); ctx.lineTo(108, 500); ctx.lineTo(78, 640); ctx.lineTo(0, 640); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(720, 64); ctx.lineTo(634, 64); ctx.lineTo(600, 200); ctx.lineTo(644, 360); ctx.lineTo(612, 500); ctx.lineTo(642, 640); ctx.lineTo(720, 640); ctx.closePath(); ctx.fill();
  }

  function drawAnchor(anchor, index, game) {
    const isSummit = index === game.anchors.length - 1;
    const passed = index < game.currentAnchor;
    const isNext = index === game.currentAnchor + 1;
    const active = index === game.currentAnchor;
    ctx.save();
    // rock bracket
    ctx.fillStyle = '#24424e'; roundRect(anchor.x - 32, anchor.y + 8, 64, 13, 6); ctx.fill();
    ctx.fillStyle = '#3c6473'; roundRect(anchor.x - 26, anchor.y + 8, 52, 4, 2); ctx.fill();
    if (isSummit) {
      ctx.strokeStyle = '#d6a35c'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(anchor.x + 18, anchor.y + 10); ctx.lineTo(anchor.x + 18, anchor.y - 36); ctx.stroke();
      ctx.fillStyle = passed ? '#52616b' : '#86efac';
      ctx.beginPath(); ctx.moveTo(anchor.x + 18, anchor.y - 36); ctx.lineTo(anchor.x + 54, anchor.y - 25); ctx.lineTo(anchor.x + 18, anchor.y - 14); ctx.closePath(); ctx.fill();
    }
    // hook ring
    const pulse = isNext ? 0.5 + 0.5 * Math.sin(performance.now() / 180) : 0;
    if (isNext) {
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.35 + pulse * 0.45})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(anchor.x, anchor.y, 21 + pulse * 4, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.25)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(anchor.x, anchor.y, 31 + pulse * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = passed ? '#52616b' : active ? '#fef3c7' : isSummit ? '#86efac' : '#fbbf24';
    ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(anchor.x, anchor.y, 11, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#0b1d24'; ctx.beginPath(); ctx.arc(anchor.x, anchor.y, 5, 0, Math.PI * 2); ctx.fill();
    if (!passed) { ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(anchor.x - 3, anchor.y - 3, 2, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  function drawRoc(bird) {
    const flap = Math.sin(state.game.time * 11 + (bird.phase || 0));
    ctx.save(); ctx.translate(bird.x, bird.y); ctx.scale(bird.dir < 0 ? -1 : 1, 1);
    // body
    ctx.fillStyle = '#7f1d1d'; ctx.beginPath(); ctx.ellipse(0, 2, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b91c1c'; ctx.beginPath(); ctx.ellipse(6, -2, 13, 7, -0.15, 0, Math.PI * 2); ctx.fill();
    // head/beak
    ctx.fillStyle = '#991b1b'; ctx.beginPath(); ctx.arc(20, -4, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.moveTo(28, -5); ctx.lineTo(43, -1); ctx.lineTo(28, 3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(22, -8, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(22.8, -8, 1.1, 0, Math.PI * 2); ctx.fill();
    // wings
    ctx.fillStyle = '#450a0a';
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(-28, -28 - flap * 16, -52, -8 - flap * 20); ctx.quadraticCurveTo(-30, -2, -8, 7); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(2, 3); ctx.quadraticCurveTo(-4, 24 + flap * 10, -26, 26 + flap * 12); ctx.quadraticCurveTo(-14, 10, -4, 1); ctx.closePath(); ctx.fill();
    // tail
    ctx.fillStyle = '#7f1d1d'; ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-36, 8); ctx.lineTo(-20, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawPlayerAndRope(game) {
    // rope
    if (game.attached) {
      const anchor = game.anchors[game.currentAnchor];
      if (anchor) {
        ctx.save();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(anchor.x, anchor.y + 2); ctx.lineTo(game.x, game.y - 2); ctx.stroke();
        ctx.strokeStyle = '#d6a35c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(anchor.x, anchor.y); ctx.lineTo(game.x, game.y); ctx.stroke();
        ctx.restore();
      }
    }
    // trail
    state.trail.forEach((dot) => {
      const a = Math.max(0, dot.life / dot.maxLife);
      ctx.fillStyle = `rgba(165, 243, 252, ${a * 0.42})`;
      ctx.beginPath(); ctx.arc(dot.x, dot.y, 2 + a * 2.5, 0, Math.PI * 2); ctx.fill();
    });
    // player
    const blink = game.invuln > 0 && Math.floor(performance.now() / 80) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.4 : 1;
    ctx.translate(game.x, game.y);
    if (!game.attached) ctx.rotate(Math.max(-0.45, Math.min(0.45, game.vx / 420)));
    const lean = game.attached ? Math.max(-0.28, Math.min(0.28, game.angle * 0.3)) : 0;
    ctx.rotate(lean);
    // harness line
    ctx.strokeStyle = '#d6a35c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, 2); ctx.stroke();
    // backpack
    ctx.fillStyle = '#92400e'; roundRect(-17, -10, 12, 24, 5); ctx.fill();
    // legs
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, 17); ctx.lineTo(-7, 29); ctx.moveTo(5, 17); ctx.lineTo(8, 29); ctx.stroke();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(-7, 31, 6, 3, 0, 0, Math.PI * 2); ctx.ellipse(9, 31, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
    // torso
    ctx.fillStyle = '#0f766e'; roundRect(-12, -11, 24, 30, 8); ctx.fill();
    ctx.fillStyle = '#14b8a6'; ctx.fillRect(-12, -2, 24, 4);
    // arms gripping rope
    ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-9, -6); ctx.lineTo(-4, -18); ctx.moveTo(9, -6); ctx.lineTo(4, -18); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(-4, -20, 4, 0, Math.PI * 2); ctx.arc(4, -20, 4, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -25, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(3, -26, 1.5, 0, Math.PI * 2); ctx.fill();
    // explorer hat
    ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.ellipse(0, -32, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
    roundRect(-8, -41, 16, 10, 4); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-8, -34, 16, 3);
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
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#0a222b'); header.addColorStop(1, '#061319');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.36)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('roc.logo'), 26, 25);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('roc.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('roc.headerCliff'), { stage: game.stage, max: game.maxStage }), W - 26, 17);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(format(t('roc.headerAnchor'), { anchor: Math.min(game.currentAnchor + 1, game.anchors.length), total: game.anchors.length }), W - 26, 33);
    ctx.fillStyle = '#fda4af';
    ctx.fillText(format(t('roc.headerLives'), { lives: game.lives }), W - 26, 49);
    const progress = game.anchors.length > 1 ? game.currentAnchor / (game.anchors.length - 1) : 0;
    ctx.fillStyle = 'rgba(250, 204, 21, 0.12)'; roundRect(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#fbbf24'; roundRect(26, HEADER_H - 7, Math.max(3, (W - 52) * Math.min(1, progress)), 3, 1.5); ctx.fill();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 470, height = 84, x = (W - width) / 2, y = 78;
    roundRect(x, y, width, height, 20); ctx.fillStyle = 'rgba(5, 16, 21, 0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.62)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 31);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.82)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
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
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 240) * 6;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawBackground();
    game.anchors.forEach((anchor, index) => drawAnchor(anchor, index, game));
    game.birds.forEach((bird) => drawRoc(bird));
    drawPlayerAndRope(game);
    drawEffects();
    ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 560);
    vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('roc.readyStatus');
    if (g.phase === 'won') return t('roc.wonStatus');
    if (g.phase === 'lost') return t('roc.lostStatus');
    return format(t('roc.playingStatus'), { stage: g.stage, anchor: Math.min(g.currentAnchor + 1, g.anchors.length), total: g.anchors.length });
  }
  function renderStatus() {
    statusText.textContent = statusMessage();
    statusDot.className = `roc-status-dot ${state.game.phase}`;
  }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score);
    stageEl.textContent = format(t('roc.stageValue'), { stage: g.stage, max: g.maxStage });
    anchorEl.textContent = format(t('roc.anchorValue'), { anchor: Math.min(g.currentAnchor + 1, g.anchors.length), total: g.anchors.length });
    livesEl.textContent = String(g.lives);
    bestEl.textContent = state.best === null ? t('roc.bestNone') : format(t('roc.bestLine'), { best: state.best });
  }
  function renderActions() {
    const g = state.game;
    releaseButton.disabled = !(g.phase === 'playing' && g.attached);
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) {
      const line = document.createElement('p'); line.className = 'roc-line is-system'; line.textContent = t('roc.logReady'); logEl.appendChild(line); return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p'); line.className = `roc-line is-${entry.kind || 'narration'}`; line.textContent = formatEntry(entry); logEl.appendChild(line);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') {
      journeyTitle.textContent = t('roc.readyTitle'); journeyText.textContent = t('roc.readyText'); journeyNext.textContent = t('roc.startClimb');
    } else if (g.phase === 'won') {
      journeyTitle.textContent = t('roc.wonTitle');
      journeyText.textContent = format(t('roc.wonText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('roc.playAgain');
    } else {
      journeyTitle.textContent = t('roc.lostTitle');
      journeyText.textContent = format(t('roc.lostText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('roc.playAgain');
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
    state.trail.forEach((dot) => { dot.life -= dt; });
    state.trail = state.trail.filter((dot) => dot.life > 0);
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 130 * dt; r.life -= dt; });
    state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 26 * dt; p.life -= dt; });
    state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'release') {
        spawnBurst(state.game.x, state.game.y, '#fde68a', 5, 55);
      } else if (event.type === 'grab') {
        spawnBurst(event.x, event.y, '#fbbf24', 18, 150);
        spawnRing(event.x, event.y, 'rgba(250, 204, 21, ALPHA)', 0.6);
        spawnPopup(event.x, event.y - 34, `+${event.points}`, '#fde68a');
        state.shakeUntil = now + 110;
      } else if (event.type === 'stageClear') {
        spawnBurst(360, 320, '#86efac', 24, 180);
        spawnPopup(360, 292, `+${event.bonus}`, '#86efac');
        state.flashUntil = now + 200; state.flashColor = 'rgba(255, 255, 255, 0.18)';
      } else if (event.type === 'stageStart') {
        state.banner = { title: format(t('roc.stageBanner'), { stage: event.stage }), sub: t('roc.stageBannerSub'), until: now + 1100 };
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, event.source === 'fall' ? '#94a3b8' : '#fb7185', 22, 160);
        spawnRing(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.6);
        spawnPopup(360, 302, t(event.source === 'fall' ? 'roc.fallPopup' : 'roc.hitPopup'), '#fda4af');
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320;
      } else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) {
          spawnBurst(360, 300, '#fbbf24', 42, 220);
          state.banner = { title: t('roc.wonBanner'), sub: format(t('roc.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 };
        } else {
          state.banner = { title: t('roc.lostBanner'), sub: format(t('roc.lostBannerSub'), { score: event.score }), until: now + 1400 };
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
        if (state.game.phase === 'playing') {
          state.trail.push({ x: state.game.x, y: state.game.y, life: 0.42, maxLife: 0.42 });
          if (state.trail.length > 48) state.trail.shift();
        }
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
  function startGame() {
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.trail = []; state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('roc.stageBanner'), { stage: 1 }), sub: t('roc.stageBannerSub'), until: performance.now() + 1100 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1;
    renderAll(); canvas.focus({ preventScroll: true }); scrollBoardIntoView();
  }

  function release() {
    if (state.game.phase !== 'playing') return;
    const events = Core.release(state.game);
    if (!events.length) return;
    handleEvents(events); renderAll();
  }

  releaseButton.addEventListener('pointerdown', (event) => { event.preventDefault(); release(); canvas.focus({ preventScroll: true }); });
  releaseButton.addEventListener('click', (event) => { if (event.detail === 0) { release(); canvas.focus({ preventScroll: true }); } });
  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (target && target.isContentEditable) return;
    if (event.key === 'r' || event.key === 'R') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      if (target && target.closest && target.closest('button, a')) return;
      event.preventDefault(); if (!event.repeat) release(); return;
    }
  });

  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);

  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.RocNRopeGame = { getState: () => state.game, getBest: () => state.best };
})();
