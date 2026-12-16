(function () {
  const Core = window.RiverRaidCore;
  if (!Core) return;
  const canvas = document.getElementById('river-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('river-journey'), journeyTitle = $('river-journey-title'), journeyText = $('river-journey-text'), journeyNext = $('river-journey-next');
  const logEl = $('river-log'), statusDot = $('river-status-dot'), statusText = $('river-status-text');
  const scoreEl = $('river-score'), stageEl = $('river-stage'), livesEl = $('river-lives'), fuelEl = $('river-fuel'), bridgeEl = $('river-bridge'), bestEl = $('river-best');
  const newButton = $('river-new'), leftButton = $('river-left'), rightButton = $('river-right'), fireButton = $('river-fire');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, PLAYER_Y = Core.PLAYER_Y, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-river-raid-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, muzzleUntil: 0
  };
  const heldDirs = [], heldFire = new Set(), pointerSteer = new Map(), pointerFire = new Set();
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function activeDir() { if (pointerSteer.size) { let last = null; for (const v of pointerSteer.values()) last = v; return last; } if (heldDirs.length) return heldDirs[heldDirs.length - 1]; if (state.pulseSteer && performance.now() < state.pulseUntil) return state.pulseSteer; return null; }
  function firingHeld() { return heldFire.size > 0 || pointerFire.size > 0; }
  function dirFromKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function isFireKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === ' ' || k === 'Spacebar' || k === 'f' || k === 'j'; }
  function objScreenY(game, o) { return PLAYER_Y - (o.u - game.dist); }
  function boundsAt(game, screenY) { return Core.riverBounds(game, game.dist + (PLAYER_Y - screenY)); }

  function drawBackground(game, now) {
    const land = ctx.createLinearGradient(0, HEADER_H, 0, H);
    land.addColorStop(0, '#213d28'); land.addColorStop(0.5, '#2c4d2a'); land.addColorStop(1, '#182a1d');
    ctx.fillStyle = land; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // land texture rows/trees
    const scrollOff = (game.dist * 0.7) % 84;
    for (let row = -1; row < 9; row += 1) {
      const y = HEADER_H + row * 84 + scrollOff;
      if (y < HEADER_H - 30 || y > H + 30) continue;
      for (const tx of [46, 124, 214, 516, 606, 674]) {
        const b = boundsAt(game, y);
        if (tx > b.left - 34 && tx < b.right + 34) continue;
        ctx.fillStyle = 'rgba(12, 28, 17, 0.65)'; ctx.beginPath(); ctx.arc(tx, y - 12, 17, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(52, 92, 48, 0.85)'; ctx.beginPath(); ctx.arc(tx - 3, y - 17, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(30, 24, 18, 0.8)'; ctx.fillRect(tx - 3, y - 6, 6, 14);
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, y + 20); ctx.lineTo(W, y + 20); ctx.stroke();
    }
    // river polygon
    const leftPts = [], rightPts = [];
    for (let y = HEADER_H; y <= H + 12; y += 12) {
      const b = boundsAt(game, Math.min(y, H));
      const waveL = Math.sin((game.dist + (PLAYER_Y - y)) * 0.09 + now / 240) * 2;
      const waveR = Math.cos((game.dist + (PLAYER_Y - y)) * 0.08 + now / 260) * 2;
      leftPts.push([b.left + waveL, y]); rightPts.push([b.right + waveR, y]);
    }
    ctx.beginPath(); ctx.moveTo(leftPts[0][0], leftPts[0][1]);
    for (const p of leftPts) ctx.lineTo(p[0], p[1]);
    for (let i = rightPts.length - 1; i >= 0; i -= 1) ctx.lineTo(rightPts[i][0], rightPts[i][1]);
    ctx.closePath();
    const water = ctx.createLinearGradient(0, HEADER_H, 0, H);
    water.addColorStop(0, '#0e4f78'); water.addColorStop(0.5, '#146b96'); water.addColorStop(1, '#0b3a62');
    ctx.fillStyle = water; ctx.fill();
    ctx.strokeStyle = 'rgba(250, 232, 170, 0.8)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
    ctx.beginPath(); leftPts.forEach((p, i) => { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); }); ctx.stroke();
    ctx.beginPath(); rightPts.forEach((p, i) => { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); }); ctx.stroke();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.33)'; ctx.lineWidth = 2;
    for (let i = 0; i < 26; i += 1) {
      const u = i * 67;
      const sy = PLAYER_Y - (u - game.dist);
      if (sy < HEADER_H || sy > H) continue;
      const b = boundsAt(game, sy), frac = ((i * 37) % 100) / 100 * 2 - 1;
      const x = b.center + frac * (b.half - 18), len = 10 + (i % 4) * 6;
      ctx.beginPath(); ctx.moveTo(x - len, sy); ctx.lineTo(x + len, sy); ctx.stroke();
    }
    const vig = ctx.createRadialGradient(360, 350, 250, 360, 350, 600);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawBridge(game, now) {
    const br = game.bridge; if (!br) return;
    const sy = objScreenY(game, br);
    if (sy < HEADER_H - 40 || sy > H + 40) return;
    const x0 = br.x0, x1 = br.x1, w = x1 - x0, h = 18;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
    ctx.fillStyle = '#7c4a24'; rr(x0, sy - h / 2, w, h, 5); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = '#f5d6a0'; ctx.lineWidth = 2; ctx.stroke();
    for (let x = x0 + 10; x < x1; x += 22) { ctx.strokeStyle = 'rgba(40, 20, 8, 0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, sy - h / 2 + 2); ctx.lineTo(x, sy + h / 2 - 2); ctx.stroke(); }
    ctx.fillStyle = '#5b3418'; rr(x0 - 10, sy - 18, 14, 34, 3); ctx.fill(); rr(x1 - 4, sy - 18, 14, 34, 3); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(x0 - 3, sy - 18, 4, 0, Math.PI * 2); ctx.arc(x1 + 3, sy - 18, 4, 0, Math.PI * 2); ctx.fill();
    // hp bar
    const bw = 88, bx = (x0 + x1) / 2 - bw / 2, by = sy - 32;
    ctx.fillStyle = 'rgba(8, 12, 24, 0.78)'; rr(bx - 3, by - 3, bw + 6, 9, 4); ctx.fill();
    ctx.fillStyle = '#fb923c'; rr(bx, by, Math.max(3, bw * clamp(br.hp / br.maxHp, 0, 1)), 3, 1.5); ctx.fill();
    ctx.restore();
  }

  function drawObjects(game, now) {
    for (const o of game.objects) {
      const sy = objScreenY(game, o);
      if (sy < HEADER_H - 50 || sy > H + 50) continue;
      ctx.save(); ctx.translate(o.x, sy);
      if (o.type === 'ship') {
        ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#64748b'; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-12, -9); ctx.lineTo(14, -9); ctx.lineTo(24, 0); ctx.lineTo(14, 9); ctx.lineTo(-12, 9); ctx.closePath(); ctx.fill();
        ctx.shadowColor = 'transparent'; ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-10, -13, 18, 8); ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(-14, 0, 5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-24, 11); ctx.lineTo(18, 11); ctx.stroke();
      } else if (o.type === 'tank') {
        ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#3f6212'; rr(-20, -9, 40, 18, 5); ctx.fill(); ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#65a30d'; rr(-12, -16, 24, 12, 4); ctx.fill();
        ctx.strokeStyle = '#1a2e05'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(2, -14); ctx.lineTo(24, -20); ctx.stroke();
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-11, 9, 5, 0, Math.PI * 2); ctx.arc(11, 9, 5, 0, Math.PI * 2); ctx.fill();
      } else if (o.type === 'fuel') {
        const pulse = 0.78 + 0.22 * Math.sin(now / 170 + o.id);
        ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 16;
        ctx.fillStyle = 'rgba(251, 191, 36, 0.2)'; ctx.beginPath(); ctx.arc(0, 0, 30 * pulse, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.ellipse(0, 4, 25, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fbbf24'; rr(-13, -15, 26, 20, 6); ctx.fill(); ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#7c2d12'; ctx.fillRect(-4, -21, 8, 7); ctx.fillStyle = '#fef9c3'; ctx.font = '900 11px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('F', 0, -5);
      }
      ctx.restore();
    }
  }

  function drawPlayer(game, now) {
    const p = game.player, x = p.x, y = PLAYER_Y;
    ctx.save(); ctx.translate(x, y);
    if (game.phase === 'playing' && p.invuln > 0) ctx.globalAlpha = 0.58 + 0.3 * Math.abs(Math.sin(now / 55));
    // flame
    const fl = 0.72 + 0.28 * Math.sin(now / 45);
    const fg = ctx.createLinearGradient(0, 24, 0, 64 + fl * 10);
    fg.addColorStop(0, '#fef9c3'); fg.addColorStop(0.35, '#fb923c'); fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-8, 22); ctx.lineTo(0, 60 + fl * 12); ctx.lineTo(8, 22); ctx.closePath(); ctx.fill();
    // wings
    ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#1d4ed8'; ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(24, -12); ctx.lineTo(16, 12); ctx.lineTo(8, 18); ctx.lineTo(6, 6); ctx.lineTo(0, 4); ctx.lineTo(-6, 6); ctx.lineTo(-8, 18); ctx.lineTo(-16, 12); ctx.lineTo(-24, -12); ctx.lineTo(0, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
    // body
    const bg = ctx.createLinearGradient(0, -30, 0, 24);
    bg.addColorStop(0, '#f8fafc'); bg.addColorStop(0.5, '#93c5fd'); bg.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(8, -12); ctx.lineTo(9, 12); ctx.lineTo(4, 22); ctx.lineTo(-4, 22); ctx.lineTo(-9, 12); ctx.lineTo(-8, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.ellipse(0, -12, 5, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fecdd3'; ctx.beginPath(); ctx.ellipse(-1.5, -15, 2, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    const firing = firingHeld() || now < state.muzzleUntil;
    if (firing) {
      ctx.save(); ctx.globalAlpha = 0.85; const mg = ctx.createRadialGradient(0, -38, 1, 0, -38, 20);
      mg.addColorStop(0, 'rgba(254, 249, 195, 0.95)'); mg.addColorStop(0.5, 'rgba(56, 189, 248, 0.5)'); mg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, -38, 20, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }

  function drawBullets(game) {
    ctx.save(); ctx.shadowColor = '#fde047'; ctx.shadowBlur = 14;
    for (const b of game.bullets) {
      const g = ctx.createLinearGradient(0, b.y - 16, 0, b.y + 10);
      g.addColorStop(0, '#fef9c3'); g.addColorStop(0.45, '#fde047'); g.addColorStop(1, '#38bdf8');
      ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(b.x - 3, b.y - 14, 6, 22, 3); ctx.fill();
    }
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color;
      if (p.star) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }
    });
    ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fef08a'; ctx.font = `${p.big ? '900 25px' : '900 17px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); });
    ctx.globalAlpha = 1;
  }

  function drawHeader(game) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#12324a'); header.addColorStop(1, '#081a2b');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e0f2fe'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('river.logo'), 26, 23);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.65)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('river.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('river.headerStage'), { stage: game.stage, max: game.maxStage }), W - 26, 15);
    ctx.fillStyle = game.fuel > 50 ? '#86efac' : game.fuel > 25 ? '#fde047' : '#fca5a5';
    ctx.fillText(format(t('river.headerFuel'), { fuel: Math.round(game.fuel) }), W - 26, 31);
    ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('river.headerLives'), { lives: game.lives }), W - 26, 47);
    // fuel bar
    const frac = clamp(game.fuel / Core.MAX_FUEL, 0, 1), bw = W - 190;
    ctx.fillStyle = 'rgba(186, 230, 253, 0.16)'; rr(26, HEADER_H - 10, bw, 5, 2.5); ctx.fill();
    ctx.fillStyle = game.fuel > 50 ? '#22c55e' : game.fuel > 25 ? '#eab308' : '#ef4444'; rr(26, HEADER_H - 10, Math.max(3, bw * frac), 5, 2.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 250;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(5, 16, 28, 0.93)'; ctx.fill(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#e0f2fe'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.86)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(g, now); drawBridge(g, now); drawObjects(g, now); drawBullets(g);
    if (g.phase !== 'ready') drawPlayer(g, now);
    else drawPlayer({ phase: 'ready', player: { x: W / 2, invuln: 0 } }, now);
    drawEffects(); ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('river.readyStatus');
    if (g.phase === 'won') return t('river.wonStatus');
    if (g.phase === 'lost') return t('river.lostStatus');
    return g.bridgeHeld ? format(t('river.bridgePlaying'), { stage: g.stage }) : format(t('river.playingStatus'), { stage: g.stage });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score);
    stageEl.textContent = format(t('river.stageValue'), { stage: g.stage, max: g.maxStage });
    livesEl.textContent = String(g.lives);
    fuelEl.textContent = format(t('river.fuelValue'), { fuel: Math.round(g.fuel) });
    bridgeEl.textContent = g.bridgeHeld && g.bridge ? format(t('river.bridgeValue'), { hp: g.bridge.hp, max: g.bridge.maxHp }) : t('river.bridgeNone');
    bestEl.textContent = state.best === null ? t('river.bestNone') : format(t('river.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir();
    [leftButton, rightButton, fireButton].forEach((b) => { b.disabled = !playing; });
    leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right'); fireButton.classList.toggle('is-active', firingHeld());
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('river.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('river.readyTitle'); journeyText.textContent = t('river.readyText'); journeyNext.textContent = t('river.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('river.readyTitle'); journeyText.textContent = t('river.readyText'); journeyNext.textContent = t('river.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('river.wonTitle'); journeyText.textContent = format(t('river.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('river.playAgain'); }
    else { journeyTitle.textContent = t('river.lostTitle'); journeyText.textContent = format(t('river.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('river.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.36 + Math.random() * 0.44, maxLife: 0.8, color, size: 1.6 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 70, W - 70), y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += 155 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }

  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'shoot') { state.muzzleUntil = now + 80; state.particles.push({ x: event.x, y: event.y, vx: (Math.random() - 0.5) * 20, vy: -50 - Math.random() * 30, life: 0.12, maxLife: 0.12, color: '#fef08a', size: 1.8, star: false, rot: 0 }); }
      else if (event.type === 'hitTarget') { burst(event.x, event.y, '#fde68a', 10, 120, true); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.28); }
      else if (event.type === 'kill') { const col = event.kind === 'tank' ? '#84cc16' : '#fb7185'; burst(event.x, event.y, col, 22, 170, true); burst(event.x, event.y, '#fde68a', 8, 110); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.45); popup(event.x, event.y - 26, `+${event.points}`, '#fde047'); state.shakeUntil = Math.max(state.shakeUntil, now + 90); }
      else if (event.type === 'refuel') { burst(event.x, event.y - 14, '#fde047', 22, 170, true); burst(event.x, event.y - 14, '#7dd3fc', 10, 120); ring(event.x, event.y - 10, 'rgba(253, 224, 71, ALPHA)', 0.55); popup(event.x, event.y - 54, `+${event.points}`, '#fef9c3'); state.flashUntil = now + 120; state.flashColor = 'rgba(253, 224, 71, 0.16)'; }
      else if (event.type === 'bridgeHit') { burst(event.x, event.y, '#f5d6a0', 10, 130); ring(event.x, event.y, 'rgba(251, 146, 60, ALPHA)', 0.3); state.shakeUntil = Math.max(state.shakeUntil, now + 70); }
      else if (event.type === 'bridgeHold') { ring((g.bridge.x0 + g.bridge.x1) / 2, event.y, 'rgba(251, 146, 60, ALPHA)', 0.8); }
      else if (event.type === 'bridgeDestroyed') { burst(event.x, event.y, '#fb923c', 34, 230, true); burst(event.x, event.y, '#fde047', 22, 190, true); burst(event.x, event.y, '#f5d6a0', 16, 150); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.78); popup(event.x, event.y - 52, `+${event.points}`, '#fde047', true, 1.1); state.flashUntil = now + 200; state.flashColor = 'rgba(253, 224, 71, 0.2)'; state.shakeUntil = now + 300; }
      else if (event.type === 'hit') { burst(event.x, event.y, '#fb7185', 28, 190); burst(event.x, event.y, '#bae6fd', 14, 140); popup(event.x, event.y - 64, t('river.hitPopup'), '#fda4af', true); state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.26)'; state.shakeUntil = now + 320; }
      else if (event.type === 'stageClear') { burst(W / 2, 300, '#fde047', 38, 230, true); burst(W / 2, 300, '#38bdf8', 18, 180); ring(W / 2, 300, 'rgba(253, 224, 71, ALPHA)', 0.72); popup(W / 2, 282, `+${event.bonus}`, '#fde047', true); }
      else if (event.type === 'stageStart') { state.banner = { title: format(t('river.stageBanner'), { stage: event.stage }), sub: format(t('river.stageBannerSub'), { length: g.def.length }), until: now + 1100 }; }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 320, '#fde047', 50, 250, true); burst(W / 2, 320, '#38bdf8', 24, 200); state.banner = { title: t('river.wonBanner'), sub: format(t('river.wonBannerSub'), { bonus: event.bonus }), until: now + 1800 }; }
        else { state.banner = { title: t('river.lostBanner'), sub: format(t('river.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; heldFire.clear(); pointerSteer.clear(); pointerFire.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function fireOnce() { if (state.game.phase !== 'playing') return; const ev = Core.fire(state.game); if (ev.length) handleEvents(ev); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); if (state.lastSteer !== dir) { Core.setMove(g, dir || null); state.lastSteer = dir; updateButtonStates(); }
      if (firingHeld()) { const ev = Core.fire(g); if (ev.length) handleEvents(ev); }
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev); state.accumulator -= FIXED_STEP; steps += 1; }
      if (steps >= 12) state.accumulator = 0;
    } else state.accumulator = 0;
    state.hudTimer += delta;
    if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInputState(); state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.muzzleUntil = 0;
    state.banner = { title: format(t('river.stageBanner'), { stage: 1 }), sub: format(t('river.stageBannerSub'), { length: state.game.def.length }), until: performance.now() + 1100 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return; }
    if (isFireKey(raw)) { if (target && target.closest && target.closest('button, a') && key === ' ') return; event.preventDefault(); heldFire.add(event.code || key); updateButtonStates(); if (!event.repeat) fireOnce(); }
  });
  document.addEventListener('keyup', (event) => { const dir = dirFromKey(event.key); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); syncMove(); } if (isFireKey(event.key)) { heldFire.delete(event.code || event.key); updateButtonStates(); } });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindMove(btn, dir) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerSteer.set(event.pointerId, dir); syncMove(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) syncMove(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseSteer = dir; state.pulseUntil = performance.now() + 190; syncMove(); updateButtonStates(); } });
  }
  bindMove(leftButton, 'left'); bindMove(rightButton, 'right');
  fireButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { fireButton.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerFire.add(event.pointerId); updateButtonStates(); fireOnce(); canvas.focus({ preventScroll: true }); });
  const releaseFire = (event) => { if (pointerFire.delete(event.pointerId)) updateButtonStates(); };
  fireButton.addEventListener('pointerup', releaseFire); fireButton.addEventListener('pointercancel', releaseFire); fireButton.addEventListener('lostpointercapture', releaseFire);
  fireButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') fireOnce(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.RiverRaidGame = { getState: () => state.game, getBest: () => state.best };
})();
