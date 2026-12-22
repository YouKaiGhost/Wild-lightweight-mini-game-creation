(function () {
  const Core = window.BalloonFightCore;
  if (!Core) return;
  const canvas = document.getElementById('balloon-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('balloon-journey'), journeyTitle = $('balloon-journey-title'), journeyText = $('balloon-journey-text'), journeyNext = $('balloon-journey-next');
  const logEl = $('balloon-log'), statusDot = $('balloon-status-dot'), statusText = $('balloon-status-text');
  const scoreEl = $('balloon-score'), livesEl = $('balloon-lives'), waveEl = $('balloon-wave'), balloonsEl = $('balloon-balloons'), enemiesEl = $('balloon-enemies'), bestEl = $('balloon-best');
  const newButton = $('balloon-new'), leftButton = $('balloon-left'), rightButton = $('balloon-right'), thrustButton = $('balloon-thrust');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-balloon-fight-best';
  const PLAYER_COLORS = ['#fb7185', '#38bdf8'], ENEMY_COLORS = ['#4ade80', '#fbbf24', '#c084fc', '#fb923c'];
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0,
    thrustKeys: new Set(), pointerThrust: false, pulseThrustUntil: 0, thrustActiveUntil: 0
  };
  const heldDirs = [], pointerSteer = new Map();
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function activeDir() { if (pointerSteer.size) { let last = null; for (const v of pointerSteer.values()) last = v; return last; } if (heldDirs.length) return heldDirs[heldDirs.length - 1]; if (state.pulseSteer && performance.now() < state.pulseUntil) return state.pulseSteer; return null; }
  function dirFromKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function thrustKeyId(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return (k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w') ? k : null; }
  function thrustWanted() { return state.game.phase === 'playing' && (state.thrustKeys.size > 0 || state.pointerThrust || performance.now() < state.pulseThrustUntil); }
  function syncThrust() { if (state.game) Core.setThrust(state.game, thrustWanted()); }

  function drawSkyAndSea(now, g) {
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, g.waterY);
    sky.addColorStop(0, '#172554'); sky.addColorStop(0.35, '#1d4ed8'); sky.addColorStop(0.72, '#38bdf8'); sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // sun
    const sx = 120, sy = 150, halo = ctx.createRadialGradient(sx, sy, 10, sx, sy, 110);
    halo.addColorStop(0, 'rgba(254, 240, 138, 0.55)'); halo.addColorStop(1, 'rgba(254, 240, 138, 0)'); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sx, sy, 110, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(sx, sy, 32, 0, Math.PI * 2); ctx.fill();
    // clouds
    for (let i = 0; i < 6; i += 1) {
      const cx = ((i * 173 + now / 1000 * (10 + i * 4)) % (W + 180)) - 90, cy = HEADER_H + 36 + ((i * 53) % 260), s = 0.7 + (i % 3) * 0.25;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.17)';
      for (const [ox, oy, r] of [[-34, 8, 24], [0, -4, 32], [36, 8, 26], [70, 16, 18], [-66, 18, 17]]) { ctx.beginPath(); ctx.arc(cx + ox * s, cy + oy * s, r * s, 0, Math.PI * 2); ctx.fill(); }
    }
    // distant dirigibles and birds
    for (const [ax, ay, sc] of [[590, 170, 0.8], [330, 132, 0.55]]) {
      const drift = Math.sin(now / 2600 + ax) * 10;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.25)'; ctx.beginPath(); ctx.ellipse(ax + drift, ay, 34 * sc, 12 * sc, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)'; rr(ax + drift - 5 * sc, ay + 11 * sc, 10 * sc, 7 * sc, 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i += 1) { const bx = ((i * 167 + now / 55) % (W + 60)) - 30, by = HEADER_H + 90 + (i * 59) % 240, w = 8 + (i % 2) * 3, flap = Math.sin(now / 150 + i) * 4; ctx.beginPath(); ctx.moveTo(bx - w, by - flap); ctx.quadraticCurveTo(bx - w / 2, by - 3, bx, by); ctx.quadraticCurveTo(bx + w / 2, by - 3, bx + w, by - flap); ctx.stroke(); }
    // water
    const wy = g.waterY, sea = ctx.createLinearGradient(0, wy, 0, H);
    sea.addColorStop(0, 'rgba(56, 189, 248, 0.78)'); sea.addColorStop(0.35, 'rgba(14, 116, 144, 0.9)'); sea.addColorStop(1, 'rgba(8, 47, 73, 0.97)');
    ctx.fillStyle = sea; ctx.fillRect(0, wy, W, H - wy);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.8)';
    for (let x = 0; x <= W; x += 18) { const wave = Math.sin(x / 34 + now / 420) * 4 + Math.sin(x / 15 - now / 300) * 2; ctx.fillRect(x, wy - 2 + wave, 19, 6); }
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i += 1) { const yy = wy + 16 + i * 13; if (yy > H - 4) break; const off = (now / (30 + i * 5) + i * 41) % 110; ctx.beginPath(); ctx.moveTo(off - 110, yy); ctx.lineTo(off - 30, yy); ctx.moveTo(off + 80, yy); ctx.lineTo(off + 170, yy); ctx.stroke(); }
    // bubbles
    for (let i = 0; i < 16; i += 1) { const bx = (i * 97 + 23) % W, by = H - ((now / 18 + i * 53) % Math.max(1, H - wy)); const a = clamp((by - wy) / 40, 0, 1); ctx.fillStyle = `rgba(224, 242, 254, ${(0.25 * a).toFixed(2)})`; ctx.beginPath(); ctx.arc(bx + Math.sin(now / 500 + i) * 8, by, 2 + (i % 3), 0, Math.PI * 2); ctx.fill(); }
    // water warning shimmer at top edge
    if (g.waterY <= 560) { ctx.fillStyle = `rgba(254, 240, 138, ${(0.1 + 0.08 * Math.sin(now / 200)).toFixed(2)})`; ctx.fillRect(0, wy - 4, W, 8); }
  }

  function drawBalloon(x, y, r, color, now, phase, tied) {
    ctx.save();
    const sway = Math.sin(now / 360 + phase) * 3;
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.8)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x + sway * 0.2, y + r); ctx.quadraticCurveTo(x + sway, y + r + 13, tied.x, tied.y); ctx.stroke();
    const bx = x + sway, by = y;
    const g = ctx.createRadialGradient(bx - r * 0.35, by - r * 0.4, r * 0.15, bx, by, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, color); g.addColorStop(1, 'rgba(30, 27, 75, 0.55)');
    ctx.fillStyle = g; ctx.strokeStyle = 'rgba(15, 23, 42, 0.4)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(bx, by, r * 0.9, r, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'; ctx.beginPath(); ctx.ellipse(bx - r * 0.32, by - r * 0.4, r * 0.22, r * 0.3, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(bx - 3.5, by + r); ctx.lineTo(bx + 3.5, by + r); ctx.lineTo(bx, by + r + 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawFighter(x, y, balloons, colors, now, opts) {
    const o = opts || {}, air = o.thrusting, falling = o.falling, face = o.face || 1, invuln = o.invuln || 0, blink = o.blink || false;
    if (blink) return;
    ctx.save(); ctx.translate(x, y);
    if (!falling) {
      const anchors = balloons === 2 ? [{ x: -17, y: -46, c: colors[0] }, { x: 17, y: -46, c: colors[1] }] : balloons === 1 ? [{ x: 0, y: -48, c: colors[0] }] : [];
      for (let i = 0; i < anchors.length; i += 1) { const a = anchors[i]; drawBalloon(a.x, a.y, 14, a.c, now, i + x * 0.01, { x: i === 0 ? -5 : 5, y: -13 }); }
    }
    // thruster flame
    if (air) { const fl = 10 + Math.sin(now / 40) * 5; ctx.fillStyle = 'rgba(254, 240, 138, 0.85)'; ctx.beginPath(); ctx.moveTo(-6, 15); ctx.quadraticCurveTo(0, 15 + fl, 6, 15); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(251, 146, 60, 0.85)'; ctx.beginPath(); ctx.moveTo(-3, 15); ctx.lineTo(0, 15 + fl * 0.6); ctx.lineTo(3, 15); ctx.closePath(); ctx.fill(); }
    if (falling) ctx.rotate(now / 130);
    // body
    const bodyCol = o.bodyColor || '#fbbf24';
    const bg = ctx.createRadialGradient(-5, -5, 2, 0, 0, 17); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.35, bodyCol); bg.addColorStop(1, o.bodyDark || '#b45309');
    ctx.fillStyle = bg; ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // arms/feet
    ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-12, 2); ctx.lineTo(-20, 8 + Math.sin(now / 100) * 2); ctx.moveTo(12, 2); ctx.lineTo(20, 8 - Math.sin(now / 100) * 2); ctx.stroke();
    ctx.fillStyle = '#1e3a8a'; ctx.beginPath(); ctx.ellipse(-6, 16, 6, 4, 0, 0, Math.PI * 2); ctx.ellipse(6, 16, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
    // face
    ctx.save(); ctx.scale(face, 1);
    if (falling) { ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(-1, 2); ctx.moveTo(-1, -4); ctx.lineTo(-7, 2); ctx.moveTo(3, -4); ctx.lineTo(9, 2); ctx.moveTo(9, -4); ctx.lineTo(3, 2); ctx.stroke(); }
    else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-5, -3, 4.2, 0, Math.PI * 2); ctx.arc(5, -3, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#0f172a'; const look = face >= 0 ? 1.2 : -1.2; ctx.beginPath(); ctx.arc(-5 + look, -3, 2, 0, Math.PI * 2); ctx.arc(5 + look, -3, 2, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 4, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.restore();
    ctx.restore();
    if (invuln > 0 && !falling) { ctx.save(); ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(x, y, 25, now / 300, now / 300 + Math.PI * 1.7); ctx.stroke(); ctx.restore(); }
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color;
      if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fef08a'; ctx.font = `${p.big ? '900 25px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(8, 15, 40, 0.85)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#1e3a8a'); header.addColorStop(1, '#0f1c4d');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.65)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f0f9ff'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('balloon.logo'), 26, 23);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.72)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('balloon.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('balloon.headerWave'), { wave: g.wave, max: g.maxWave }), W - 26, 15);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('balloon.headerLives'), { lives: g.lives }), W - 26, 31);
    ctx.fillStyle = '#bae6fd'; ctx.fillText(format(t('balloon.headerBalloons'), { balloons: g.player.balloons }), W - 26, 47);
    const bw = W - 250, seg = (bw - 8) / g.maxWave;
    for (let i = 0; i < g.maxWave; i += 1) { ctx.fillStyle = i < g.wave - 1 ? '#4ade80' : i === g.wave - 1 ? '#fde047' : 'rgba(186, 230, 253, 0.2)'; rr(26 + i * (seg + 4), HEADER_H - 10, seg, 5, 2.5); ctx.fill(); }
  }
  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 510, height = 78, x = (W - width) / 2, y = 250;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(15, 23, 50, 0.92)'; ctx.fill(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#f0f9ff'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.92)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawSkyAndSea(now, g);
    const p = g.player;
    drawFighter(p.x, p.y, p.balloons, PLAYER_COLORS, now, { thrusting: g.thrust, bodyColor: '#fde047', bodyDark: '#b45309', face: p.vx >= 0 ? 1 : -1, invuln: p.invuln, blink: g.phase === 'playing' && p.invuln > 0 && Math.floor(now / 65) % 2 === 0 });
    for (const e of g.enemies) {
      if (!e.alive) continue;
      const col = ENEMY_COLORS[(e.id - 1) % ENEMY_COLORS.length];
      drawFighter(e.x, e.y, e.balloons, [col, ENEMY_COLORS[(e.id + 1) % ENEMY_COLORS.length]], now, { falling: e.state === 'fall', bodyColor: col, bodyDark: '#312e81', face: e.vx >= 0 ? 1 : -1 });
    }
    drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('balloon.readyStatus');
    if (g.phase === 'won') return t('balloon.wonStatus');
    if (g.phase === 'lost') return t('balloon.lostStatus');
    return format(t('balloon.playingStatus'), { wave: g.wave, max: g.maxWave, enemies: Core.enemiesLeft(g) });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); waveEl.textContent = `${g.wave} / ${g.maxWave}`; balloonsEl.textContent = `${g.player.balloons} / 2`; enemiesEl.textContent = String(Core.enemiesLeft(g));
    bestEl.textContent = state.best === null ? t('balloon.bestNone') : format(t('balloon.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir(), now = performance.now();
    [leftButton, rightButton, thrustButton].forEach((b) => { b.disabled = !playing; });
    leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right'); thrustButton.classList.toggle('is-active', thrustWanted() || now < state.thrustActiveUntil);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('balloon.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') {
      journeyTitle.textContent = t('balloon.readyTitle'); journeyText.textContent = t('balloon.readyText'); journeyNext.textContent = t('balloon.startRun');
      journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return;
    }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('balloon.readyTitle'); journeyText.textContent = t('balloon.readyText'); journeyNext.textContent = t('balloon.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('balloon.wonTitle'); journeyText.textContent = format(t('balloon.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('balloon.playAgain'); }
    else { journeyTitle.textContent = t('balloon.lostTitle'); journeyText.textContent = format(t('balloon.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('balloon.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0.3 + Math.random() * 0.4, maxLife: 0.7, color, size: 1.7 + Math.random() * 2.5, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 80, W - 80), y: clamp(y, HEADER_H + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'bump') { burst(event.x, event.y, event.good ? '#fde047' : '#fda4af', 10, 140); ring(event.x, event.y, event.good ? 'rgba(253, 224, 71, ALPHA)' : 'rgba(251, 113, 133, ALPHA)', 0.35); if (event.good) state.shakeUntil = Math.max(state.shakeUntil, now + 70); }
      else if (event.type === 'popEnemy') { burst(event.x, event.y - 40, ENEMY_COLORS[(event.id - 1) % ENEMY_COLORS.length], 16, 180, true); popup(event.x, event.y - 56, `+${event.points}`, '#fef08a', false, 0.8); }
      else if (event.type === 'popPlayer') { burst(event.px, event.py - 40, '#fb7185', 16, 170, true); popup(event.px, event.py - 56, t('balloon.popPlayerPopup'), '#fecdd3', true, 0.95); state.flashUntil = now + 150; state.flashColor = 'rgba(251, 113, 133, 0.2)'; state.shakeUntil = now + 180; }
      else if (event.type === 'killEnemy') { burst(event.x, event.y, '#7dd3fc', 22, 210, true); burst(event.x, event.y, '#f8fafc', 12, 150); ring(event.x, event.y, 'rgba(125, 211, 252, ALPHA)', 0.5); popup(event.x, event.y - 24, `+${event.points}`, '#bae6fd', false, 0.9); }
      else if (event.type === 'waveClear') { burst(W / 2, 300, '#fde047', 30, 230, true); if (event.nextWave) popup(W / 2, 220, format(t('balloon.waveClearPopup'), { wave: event.wave, bonus: event.bonus }), '#fef08a', true, 1.2); }
      else if (event.type === 'waveStart') { state.banner = { title: format(t('balloon.waveBanner'), { wave: event.wave }), sub: t('balloon.waveBannerSub'), until: now + 1300 }; state.logLang = null; state.logLength = -1; renderLog(); }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 26, 210); burst(event.x, event.y, '#bae6fd', 14, 160); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.6);
        popup(event.x, event.y - 30, t('balloon.hitPopup'), '#fda4af', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320;
      }
      else if (event.type === 'respawn') { ring(event.x, event.y, 'rgba(254, 240, 138, ALPHA)', 0.6); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 320, '#fde047', 46, 250, true); burst(W / 2, 320, '#38bdf8', 26, 210); state.banner = { title: t('balloon.wonBanner'), sub: format(t('balloon.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 }; }
        else { state.banner = { title: t('balloon.lostBanner'), sub: format(t('balloon.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; pointerSteer.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; state.thrustKeys.clear(); state.pointerThrust = false; state.pulseThrustUntil = 0; if (state.game) { Core.setMove(state.game, null); Core.setThrust(state.game, false); } }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function pressThrustPulse() { if (state.game.phase !== 'playing') return; state.pulseThrustUntil = performance.now() + 260; state.thrustActiveUntil = state.pulseThrustUntil; syncThrust(); updateButtonStates(); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); if (state.lastSteer !== dir) { Core.setMove(g, dir || null); state.lastSteer = dir; updateButtonStates(); }
      syncThrust();
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev); state.accumulator -= FIXED_STEP; steps += 1; }
      if (steps >= 12 || state.game.phase !== 'playing') state.accumulator = 0;
      updateButtonStates();
    } else { state.accumulator = 0; }
    state.hudTimer += delta;
    if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInputState(); state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.thrustActiveUntil = 0;
    state.banner = { title: t('balloon.bannerTitle'), sub: t('balloon.bannerSub'), until: performance.now() + 1250 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return; }
    const tid = thrustKeyId(raw); if (tid) { if (target && target.closest && target.closest('button, a') && key === ' ') return; event.preventDefault(); state.thrustKeys.add(tid); syncThrust(); updateButtonStates(); }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); syncMove(); }
    const tid = thrustKeyId(event.key); if (tid) { state.thrustKeys.delete(tid); syncThrust(); updateButtonStates(); }
  });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindMove(btn, dir) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerSteer.set(event.pointerId, dir); syncMove(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) syncMove(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseSteer = dir; state.pulseUntil = performance.now() + 190; syncMove(); updateButtonStates(); } });
  }
  bindMove(leftButton, 'left'); bindMove(rightButton, 'right');
  thrustButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { thrustButton.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; state.pointerThrust = true; state.thrustActiveUntil = performance.now() + 150; syncThrust(); updateButtonStates(); canvas.focus({ preventScroll: true }); });
  const thrustRelease = () => { state.pointerThrust = false; syncThrust(); updateButtonStates(); };
  thrustButton.addEventListener('pointerup', thrustRelease); thrustButton.addEventListener('pointercancel', thrustRelease); thrustButton.addEventListener('lostpointercapture', thrustRelease);
  thrustButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressThrustPulse(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.BalloonFightGame = { getState: () => state.game, getBest: () => state.best };
})();
