(function () {
  const Core = window.MoonCrestaCore;
  if (!Core) return;
  const canvas = document.getElementById('mooncresta-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('mooncresta-journey'), journeyTitle = $('mooncresta-journey-title'), journeyText = $('mooncresta-journey-text'), journeyNext = $('mooncresta-journey-next');
  const logEl = $('mooncresta-log'), statusDot = $('mooncresta-status-dot'), statusText = $('mooncresta-status-text');
  const scoreEl = $('mooncresta-score'), stageEl = $('mooncresta-stage'), shipEl = $('mooncresta-ship'), livesEl = $('mooncresta-lives'), waveEl = $('mooncresta-wave'), bestEl = $('mooncresta-best');
  const newButton = $('mooncresta-new'), leftButton = $('mooncresta-left'), rightButton = $('mooncresta-right'), fireButton = $('mooncresta-fire');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-moon-cresta-best';
  const BUG_COLORS = [
    { main: '#f472b6', light: '#fbcfe8', dark: '#831843' },
    { main: '#c084fc', light: '#e9d5ff', dark: '#581c87' },
    { main: '#fb923c', light: '#fed7aa', dark: '#7c2d12' },
    { main: '#38bdf8', light: '#bae6fd', dark: '#0c4a6e' }
  ];
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, muzzleUntil: 0, lastSteer: null, pulseSteer: 0, pulseUntil: 0, pulseFireAt: 0, lastPointerAt: 0
  };
  const heldSteer = new Set();
  const heldFire = new Set();
  const pointerSteer = new Map();
  const pointerFire = new Set();

  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function currentSteer() {
    let s = 0;
    if (heldSteer.has('left')) s -= 1;
    if (heldSteer.has('right')) s += 1;
    for (const v of pointerSteer.values()) s += v;
    if (s === 0 && state.pulseSteer && performance.now() < state.pulseUntil) s = state.pulseSteer;
    return clamp(s, -1, 1);
  }
  function firingHeld() { return heldFire.size > 0 || pointerFire.size > 0; }

  function drawBackground(game, now) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H);
    bg.addColorStop(0, '#07122b'); bg.addColorStop(0.46, '#10183b'); bg.addColorStop(0.82, '#1b1742'); bg.addColorStop(1, '#090d1f');
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // soft nebula glows
    const n1 = ctx.createRadialGradient(140, 250, 12, 140, 250, 250);
    n1.addColorStop(0, 'rgba(56, 189, 248, 0.16)'); n1.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = n1; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    const n2 = ctx.createRadialGradient(590, 360, 12, 590, 360, 260);
    n2.addColorStop(0, 'rgba(192, 132, 252, 0.14)'); n2.addColorStop(1, 'rgba(192, 132, 252, 0)');
    ctx.fillStyle = n2; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // drifting star field
    for (let i = 0; i < 64; i += 1) {
      const sx = (i * 127 + 31) % W;
      const speed = 7 + (i % 5) * 3;
      const sy = HEADER_H + ((i * 83 + now / 1000 * speed) % (H - HEADER_H - 8));
      const tw = 0.25 + 0.55 * Math.abs(Math.sin(now / 680 + i * 0.9));
      ctx.fillStyle = `rgba(224, 242, 254, ${tw})`;
      ctx.beginPath(); ctx.arc(sx, sy, i % 9 === 0 ? 2.1 : 1.15, 0, Math.PI * 2); ctx.fill();
    }
    // crescent moon
    ctx.save();
    ctx.shadowColor = 'rgba(253, 230, 138, 0.6)'; ctx.shadowBlur = 24;
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(616, 132, 34, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#0b1433'; ctx.beginPath(); ctx.arc(630, 122, 31, 0, Math.PI * 2); ctx.fill();
    // distant moon horizon silhouette
    ctx.fillStyle = 'rgba(6, 10, 26, 0.85)';
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 36) ctx.lineTo(x, H - 34 - Math.sin(x * 0.014 + 0.5) * 16 - Math.sin(x * 0.037) * 6);
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    // docking altitude marker
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.13)'; ctx.lineWidth = 1; ctx.setLineDash([5, 10]);
    ctx.beginPath(); ctx.moveTo(34, Core.PLAYER_Y + 26); ctx.lineTo(W - 34, Core.PLAYER_Y + 26); ctx.stroke(); ctx.setLineDash([]);
    // vignette
    const vig = ctx.createRadialGradient(360, 340, 250, 360, 340, 580);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.46)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawEnemy(e, now) {
    const col = BUG_COLORS[e.variant % BUG_COLORS.length];
    const flap = Math.sin(now / 105 + e.phase * 2);
    ctx.save(); ctx.translate(e.x, e.y);
    ctx.shadowColor = col.main; ctx.shadowBlur = 14;
    // wings
    ctx.fillStyle = col.dark; ctx.strokeStyle = col.main; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-7, -6); ctx.quadraticCurveTo(-27, -20 - flap * 8, -35, -2 + flap * 3); ctx.quadraticCurveTo(-24, 12, -8, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, -6); ctx.quadraticCurveTo(27, -20 - flap * 8, 35, -2 + flap * 3); ctx.quadraticCurveTo(24, 12, 8, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    // body
    ctx.fillStyle = col.main; ctx.beginPath(); ctx.ellipse(0, 2, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = col.light; ctx.lineWidth = 2; ctx.stroke();
    // eyes
    ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.ellipse(-5, 0, 3.4, 4.4, 0, 0, Math.PI * 2); ctx.ellipse(5, 0, 3.4, 4.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(-5, 1, 1.5, 0, Math.PI * 2); ctx.arc(5, 1, 1.5, 0, Math.PI * 2); ctx.fill();
    // antennae
    ctx.strokeStyle = col.light; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-4, -13); ctx.lineTo(-8, -21); ctx.moveTo(4, -13); ctx.lineTo(8, -21); ctx.stroke();
    ctx.restore();
  }

  function drawDock(game, now) {
    const d = game.dock; if (!d) return;
    const p = game.player;
    const aligned = p.tier < Core.MAX_TIER && Math.abs(d.x - p.x) <= Core.DOCK_RADIUS && d.y > Core.HEADER_H && d.y < Core.PLAYER_Y + 34;
    // guide lane
    ctx.save();
    ctx.strokeStyle = aligned ? 'rgba(253, 224, 71, 0.58)' : 'rgba(253, 224, 71, 0.22)';
    ctx.lineWidth = aligned ? 2 : 1.4; ctx.setLineDash(aligned ? [7, 5] : [4, 9]);
    ctx.beginPath(); ctx.moveTo(d.x, d.y + 22); ctx.lineTo(d.x, Core.PLAYER_Y + 22); ctx.stroke(); ctx.setLineDash([]);
    // pod body
    ctx.translate(d.x, d.y);
    ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 18;
    const grad = ctx.createLinearGradient(0, -20, 0, 20);
    grad.addColorStop(0, '#fef08a'); grad.addColorStop(0.52, '#f59e0b'); grad.addColorStop(1, '#b45309');
    ctx.fillStyle = grad; ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(11, -7); ctx.lineTo(30, -1); ctx.lineTo(20, 10); ctx.lineTo(9, 8); ctx.lineTo(0, 18); ctx.lineTo(-9, 8); ctx.lineTo(-20, 10); ctx.lineTo(-30, -1); ctx.lineTo(-11, -7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0b2440'; ctx.beginPath(); ctx.ellipse(0, -2, 7, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7dd3fc'; ctx.beginPath(); ctx.ellipse(0, -4, 4, 5, 0, 0, Math.PI * 2); ctx.fill();
    // blinking docking lamp
    const blink = 0.45 + 0.55 * Math.abs(Math.sin(now / 180));
    ctx.fillStyle = `rgba(253, 224, 71, ${blink})`; ctx.beginPath(); ctx.arc(0, 12, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // label
    ctx.save();
    ctx.font = '900 11px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = aligned ? '#fef08a' : 'rgba(253, 224, 71, 0.75)';
    ctx.fillText(aligned ? t('mooncresta.aligned') : t('mooncresta.dockLabel'), d.x, d.y - 34);
    if (aligned) {
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.55 + 0.35 * Math.sin(now / 110)})`; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, Core.PLAYER_Y - 12, 38 + 4 * Math.sin(now / 140), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawShip(x, tier, now, invuln, firing) {
    ctx.save();
    ctx.translate(x, Core.PLAYER_Y);
    if (invuln > 0) ctx.globalAlpha = 0.58 + 0.3 * Math.abs(Math.sin(now / 60));
    // engine flames
    const flick = 0.72 + 0.28 * Math.sin(now / 42);
    ctx.save(); ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 18;
    for (const fx of tier === 1 ? [-13, 13] : tier === 2 ? [-16, 16] : [-20, 0, 20]) {
      const fg = ctx.createLinearGradient(0, 12, 0, 34 + 8 * flick);
      fg.addColorStop(0, '#e0f2fe'); fg.addColorStop(0.42, '#38bdf8'); fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(fx - 5, 11); ctx.lineTo(fx, 32 + 9 * flick); ctx.lineTo(fx + 5, 11); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // base hull
    const hull = ctx.createLinearGradient(0, 14, 0, -46);
    hull.addColorStop(0, '#0c4a6e'); hull.addColorStop(0.48, '#0284c7'); hull.addColorStop(1, '#bae6fd');
    ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 15;
    ctx.fillStyle = hull; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2;
    // base wings
    ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(16, -4); ctx.lineTo(43, 9); ctx.lineTo(34, 16); ctx.lineTo(13, 12); ctx.lineTo(0, 17); ctx.lineTo(-13, 12); ctx.lineTo(-34, 16); ctx.lineTo(-43, 9); ctx.lineTo(-16, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
    // base canopy
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.ellipse(0, 1, 7, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.ellipse(-2, -2, 2.4, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    if (tier >= 2) {
      // middle stage
      ctx.fillStyle = '#0ea5e9'; ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -27); ctx.lineTo(12, -20); ctx.lineTo(28, -10); ctx.lineTo(20, -3); ctx.lineTo(8, -7); ctx.lineTo(0, -5); ctx.lineTo(-8, -7); ctx.lineTo(-20, -3); ctx.lineTo(-28, -10); ctx.lineTo(-12, -20); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -14, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(-1.4, -15.4, 1.5, 0, Math.PI * 2); ctx.fill();
    }
    if (tier >= 3) {
      // top nose stage
      ctx.fillStyle = '#7dd3fc'; ctx.strokeStyle = '#f0f9ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -43); ctx.lineTo(9, -30); ctx.lineTo(15, -19); ctx.lineTo(7, -14); ctx.lineTo(0, -18); ctx.lineTo(-7, -14); ctx.lineTo(-15, -19); ctx.lineTo(-9, -30); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.ellipse(0, -27, 3.6, 6, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (firing) {
      ctx.save(); ctx.globalAlpha = 0.85;
      const mg = ctx.createRadialGradient(0, -44, 1, 0, -44, 22);
      mg.addColorStop(0, 'rgba(254, 249, 195, 0.95)'); mg.addColorStop(0.45, 'rgba(253, 224, 71, 0.55)'); mg.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, -44, 22, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const a = Math.max(0, ring.life / ring.maxLife);
      ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3)));
      ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a; ctx.fillStyle = p.color;
      if (p.star) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
        ctx.beginPath();
        for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size; const ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); }
        ctx.closePath(); ctx.fill(); ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
    state.popups.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.fillStyle = p.color || '#fde68a';
      ctx.font = `${p.big ? '900 25px' : '900 17px'} "Trebuchet MS", "Segoe UI", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(p.text, p.x, p.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawHeader(game) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#12254d'); header.addColorStop(1, '#071226');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#bae6fd'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('mooncresta.logo'), 26, 23);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.65)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('mooncresta.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('mooncresta.headerStage'), { stage: game.stage, max: game.maxStage }), W - 26, 15);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText(format(t('mooncresta.headerWave'), { wave: game.waveIndex + 1, total: game.waves.length }), W - 26, 31);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(format(t('mooncresta.headerShip'), { tier: game.player.tier }), W - 26, 47);
    // wave progress bar
    const wave = game.waves[game.waveIndex];
    const total = wave ? wave.count : 1;
    const frac = wave ? clamp((total - game.enemies.length) / total, 0, 1) : 0;
    ctx.fillStyle = 'rgba(125, 211, 252, 0.14)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#7dd3fc'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * frac), 3, 1.5); ctx.fill();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 224;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(5, 10, 26, 0.93)'; ctx.fill(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#e0f2fe'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.86)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 56);
    ctx.restore();
  }

  function drawFlash() {
    const now = performance.now(); if (now >= state.flashUntil) return;
    ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore();
  }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(g, now);
    for (const e of g.enemies) drawEnemy(e, now);
    drawDock(g, now);
    // enemy bullets
    ctx.save(); ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 12;
    for (const b of g.enemyBullets) {
      const grad = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, 8);
      grad.addColorStop(0, '#fff1f2'); grad.addColorStop(0.42, '#fb7185'); grad.addColorStop(1, '#9f1239');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // player bullets
    ctx.save(); ctx.shadowColor = '#7dd3fc'; ctx.shadowBlur = 14;
    for (const b of g.bullets) {
      const bg = ctx.createLinearGradient(0, b.y - 11, 0, b.y + 8);
      bg.addColorStop(0, '#fef9c3'); bg.addColorStop(0.4, '#fde047'); bg.addColorStop(1, '#38bdf8');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(b.x - 3, b.y - 11, 6, 19, 3); ctx.fill();
    }
    ctx.restore();
    if (g.phase !== 'ready') drawShip(g.player.x, g.player.tier, now, g.player.invuln, now < state.muzzleUntil || firingHeld());
    if (g.phase === 'ready') drawShip(g.player.x, 1, now, 0, false);
    drawEffects();
    ctx.restore();
    drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('mooncresta.readyStatus');
    if (g.phase === 'won') return t('mooncresta.wonStatus');
    if (g.phase === 'lost') return t('mooncresta.lostStatus');
    return format(t('mooncresta.playingStatus'), { stage: g.stage, wave: g.waveIndex + 1, waves: g.waves.length });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score);
    stageEl.textContent = format(t('mooncresta.stageValue'), { stage: g.stage, max: g.maxStage });
    shipEl.textContent = format(t('mooncresta.tierValue'), { tier: g.player.tier, max: Core.MAX_TIER });
    livesEl.textContent = String(g.lives);
    waveEl.textContent = format(t('mooncresta.waveValue'), { wave: g.waveIndex + 1, total: g.waves.length });
    bestEl.textContent = state.best === null ? t('mooncresta.bestNone') : format(t('mooncresta.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing';
    [leftButton, rightButton, fireButton].forEach((b) => { b.disabled = !playing; });
    leftButton.classList.toggle('is-active', pointerSteer.values().some((v) => v < 0) || heldSteer.has('left'));
    rightButton.classList.toggle('is-active', pointerSteer.values().some((v) => v > 0) || heldSteer.has('right'));
    fireButton.classList.toggle('is-active', pointerFire.size > 0 || heldFire.size > 0);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('mooncresta.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => {
      const p = document.createElement('p');
      p.className = `lock-line is-${entry.kind || 'narration'}`;
      p.textContent = format(t(entry.key), entry.values || {});
      logEl.appendChild(p);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') {
      journeyTitle.textContent = t('mooncresta.readyTitle');
      journeyText.textContent = t('mooncresta.readyText');
      journeyNext.textContent = t('mooncresta.startLaunch');
    } else if (g.phase === 'won') {
      journeyTitle.textContent = t('mooncresta.wonTitle');
      journeyText.textContent = format(t('mooncresta.wonText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('mooncresta.playAgain');
    } else {
      journeyTitle.textContent = t('mooncresta.lostTitle');
      journeyText.textContent = format(t('mooncresta.lostText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('mooncresta.playAgain');
    }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random());
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.38 + Math.random() * 0.42, maxLife: 0.8, color, size: 1.6 + Math.random() * 2.7, star: !!star, rot: Math.random() * Math.PI });
    }
  }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 70, W - 70), y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 48 * dt; p.rot += dt * 4; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 155 * dt; r.life -= dt; });
    state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; });
    state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'shoot') {
        state.muzzleUntil = now + 75;
        state.particles.push({ x: event.x, y: event.y, vx: (Math.random() - 0.5) * 26, vy: 70 + Math.random() * 30, life: 0.12, maxLife: 0.12, color: '#fef08a', size: 1.8, star: false, rot: 0 });
      } else if (event.type === 'dock') {
        burst(event.x, event.y, '#fde047', 26, 170, true); burst(event.x, event.y, '#7dd3fc', 12, 120);
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.62);
        popup(state.game.player.x, Core.PLAYER_Y - 72, format(t('mooncresta.dockPopup'), { tier: event.tier, points: event.points }), '#fde047', true, 1.15);
        state.flashUntil = now + 150; state.flashColor = 'rgba(253, 224, 71, 0.18)';
      } else if (event.type === 'kill') {
        burst(event.x, event.y, '#f472b6', 14, 130, true); burst(event.x, event.y, '#fde68a', 6, 95);
        ring(event.x, event.y, 'rgba(244, 114, 182, ALPHA)', 0.38);
        popup(event.x, event.y - 24, `+${event.points}`, '#fbcfe8');
      } else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 28, 190); burst(event.x, event.y, '#bae6fd', 14, 140);
        popup(event.x, event.y - 36, t('mooncresta.hitPopup'), '#fda4af', true);
        state.flashUntil = now + 270; state.flashColor = 'rgba(251, 113, 133, 0.26)'; state.shakeUntil = now + 330;
      } else if (event.type === 'waveClear') {
        popup(W / 2, 320, `+${event.bonus}`, '#fde047', true); ring(W / 2, 300, 'rgba(125, 211, 252, ALPHA)', 0.5);
      } else if (event.type === 'waveStart') {
        state.banner = { title: format(t('mooncresta.waveBanner'), { wave: event.wave, total: event.total }), sub: t('mooncresta.waveBannerSub'), until: now + 1000 };
      } else if (event.type === 'stageClear') {
        burst(W / 2, 300, '#fde047', 38, 230, true); burst(W / 2, 300, '#7dd3fc', 20, 190);
        ring(W / 2, 300, 'rgba(253, 224, 71, ALPHA)', 0.72); popup(W / 2, 280, `+${event.bonus}`, '#fde047', true);
      } else if (event.type === 'stageStart') {
        state.banner = { title: format(t('mooncresta.stageBanner'), { stage: event.stage }), sub: format(t('mooncresta.stageBannerSub'), { waves: state.game.waves.length }), until: now + 1200 };
      } else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) {
          burst(W / 2, 320, '#fde047', 48, 250, true); burst(W / 2, 320, '#7dd3fc', 24, 200);
          state.banner = { title: t('mooncresta.wonBanner'), sub: format(t('mooncresta.wonBannerSub'), { bonus: event.bonus }), until: now + 1800 };
        } else {
          state.banner = { title: t('mooncresta.lostBanner'), sub: format(t('mooncresta.lostBannerSub'), { score: event.score }), until: now + 1550 };
        }
        renderAll();
        window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const steer = currentSteer();
      if (steer !== state.lastSteer) { Core.setMove(g, steer < 0 ? 'left' : steer > 0 ? 'right' : null); state.lastSteer = steer; }
      if (firingHeld()) { const shots = Core.fire(g); if (shots.length) handleEvents(shots); }
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') {
        const ev = Core.update(state.game, FIXED_STEP);
        if (ev.length) handleEvents(ev);
        state.accumulator -= FIXED_STEP; steps += 1;
      }
      if (steps >= 12) state.accumulator = 0;
    } else {
      state.accumulator = 0;
    }
    state.hudTimer += delta;
    if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw();
    window.requestAnimationFrame(frame);
  }

  function scrollBoard() {
    const h = document.querySelector('.site-header');
    window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' });
  }
  function scrollJourney() {
    const h = document.querySelector('.site-header');
    window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' });
  }
  function clearInputState() {
    heldSteer.clear(); heldFire.clear(); pointerSteer.clear(); pointerFire.clear(); state.lastSteer = null; state.pulseSteer = 0; state.pulseUntil = 0; state.accumulator = 0;
  }
  function startGame() {
    clearInputState();
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.muzzleUntil = 0;
    state.banner = { title: t('mooncresta.stageBanner', { stage: 1 }), sub: t('mooncresta.stageBannerSub', { waves: state.game.waves.length }), until: performance.now() + 1300 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }

  function dirFromKey(raw) {
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'ArrowLeft' || key === 'a') return 'left';
    if (key === 'ArrowRight' || key === 'd') return 'right';
    return null;
  }
  function isFireKey(raw) {
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    return key === ' ' || key === 'Spacebar' || key === 'Enter' || key === 'f' || key === 'x';
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw);
    if (dir) {
      if (target && target.closest && target.closest('button, a') && (key === 'ArrowLeft' || key === 'ArrowRight')) return;
      event.preventDefault(); heldSteer.add(dir); updateButtonStates(); return;
    }
    if (isFireKey(raw)) {
      if (target && target.closest && target.closest('button, a')) return;
      event.preventDefault(); heldFire.add(event.code || key); updateButtonStates();
    }
  });
  document.addEventListener('keyup', (event) => {
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    const dir = dirFromKey(raw);
    if (dir) heldSteer.delete(dir);
    if (isFireKey(raw)) heldFire.delete(event.code || key);
    updateButtonStates();
  });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });

  function pulseSteer(dir) { state.pulseSteer = dir === 'left' ? -1 : 1; state.pulseUntil = performance.now() + 190; }
  function bindHoldButton(btn, dir) {
    btn.addEventListener('pointerdown', (event) => {
      event.preventDefault(); state.lastPointerAt = performance.now();
      try { btn.setPointerCapture(event.pointerId); } catch (e) {}
      if (state.game.phase !== 'playing') return;
      pointerSteer.set(event.pointerId, dir === 'left' ? -1 : 1);
      updateButtonStates(); canvas.focus({ preventScroll: true });
    });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) updateButtonStates(); };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { pulseSteer(dir); } });
  }
  bindHoldButton(leftButton, 'left');
  bindHoldButton(rightButton, 'right');
  fireButton.addEventListener('pointerdown', (event) => {
    event.preventDefault(); state.lastPointerAt = performance.now();
    try { fireButton.setPointerCapture(event.pointerId); } catch (e) {}
    if (state.game.phase !== 'playing') return;
    pointerFire.add(event.pointerId); updateButtonStates(); canvas.focus({ preventScroll: true });
    const shots = Core.fire(state.game); if (shots.length) handleEvents(shots);
  });
  const releaseFire = (event) => { if (pointerFire.delete(event.pointerId)) updateButtonStates(); };
  fireButton.addEventListener('pointerup', releaseFire);
  fireButton.addEventListener('pointercancel', releaseFire);
  fireButton.addEventListener('lostpointercapture', releaseFire);
  fireButton.addEventListener('click', (event) => {
    if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') {
      const shots = Core.fire(state.game); if (shots.length) handleEvents(shots);
    }
  });

  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);

  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.MoonCrestaGame = { getState: () => state.game, getBest: () => state.best };
})();
