(function () {
  const Core = window.SpeedRaceCore; if (!Core) return;
  const canvas = document.getElementById('speedrace-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('speedrace-journey'), journeyTitle = $('speedrace-journey-title'), journeyText = $('speedrace-journey-text'), journeyNext = $('speedrace-journey-next');
  const logEl = $('speedrace-log'), statusDot = $('speedrace-status-dot'), statusText = $('speedrace-status-text');
  const scoreEl = $('speedrace-score'), speedEl = $('speedrace-speed'), livesEl = $('speedrace-lives'), passedEl = $('speedrace-passed');
  const throttleEl = $('speedrace-throttle-status'), steerEl = $('speedrace-steer-status'), roadEl = $('speedrace-road-status'), bestEl = $('speedrace-best');
  const btnLeft = $('speedrace-btn-left'), btnRight = $('speedrace-btn-right'), gasBtn = $('speedrace-gas'), brakeBtn = $('speedrace-brake'), newButton = $('speedrace-new');
  const W = Core.W, H = Core.H, HH = Core.HH, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-speed-race-best';
  const TRAFFIC_PALETTES = {
    '#38bdf8': { body: '#38bdf8', dark: '#0369a1', light: '#e0f2fe', stripe: '#f8fafc' }, '#fb7185': { body: '#fb7185', dark: '#9f1239', light: '#ffe4e6', stripe: '#fff1f2' }, '#facc15': { body: '#facc15', dark: '#a16207', light: '#fef9c3', stripe: '#1f2937' }, '#c084fc': { body: '#c084fc', dark: '#6b21a8', light: '#f3e8ff', stripe: '#faf5ff' }, '#4ade80': { body: '#4ade80', dark: '#15803d', light: '#dcfce7', stripe: '#f0fdf4' }
  };
  const PLAYER_PALETTE = { body: '#0ea5e9', dark: '#075985', light: '#e0f2fe', stripe: '#fef08a' };
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.22)', shakeUntil: 0, logSig: null };
  const keysDown = new Set(), ptrLeft = new Set(), ptrRight = new Set(), ptrGas = new Set(), ptrBrake = new Set();
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest(value) { if (value > 0 && (state.best === null || value > state.best)) { state.best = value; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function active(token) {
    if (token === 'left') return keysDown.has('a') || keysDown.has('ArrowLeft') || ptrLeft.size > 0; if (token === 'right') return keysDown.has('d') || keysDown.has('ArrowRight') || ptrRight.size > 0; if (token === 'gas') return keysDown.has('w') || keysDown.has('ArrowUp') || ptrGas.size > 0; return keysDown.has('s') || keysDown.has('ArrowDown') || ptrBrake.size > 0;
  }

  function drawPost(x, y) { ctx.save(); ctx.fillStyle = 'rgba(10, 8, 20, 0.35)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 13, 8, 4, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#e7e5e4'; rr(x - 5, y - 15, 10, 28, 3); ctx.fill(); ctx.fillStyle = '#dc2626'; ctx.fillRect(x - 5, y - 10, 10, 7); ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(x, y - 2, 2.4, 0, TAU); ctx.fill(); ctx.restore(); }
  function drawScene(now, c) {
    const scroll = c.distance / Core.DISTANCE_RATE, bodyTop = HH, bodyH = H - HH;
    // shoulders
    const sg = ctx.createLinearGradient(0, 0, W, 0); sg.addColorStop(0, '#2f2a22'); sg.addColorStop(0.18, '#54422e'); sg.addColorStop(0.5, '#2c2620'); sg.addColorStop(0.82, '#54422e'); sg.addColorStop(1, '#2f2a22'); ctx.fillStyle = sg; ctx.fillRect(0, bodyTop, W, bodyH);
    // shoulder texture (scrolling pebbles / tufts)
    ctx.save(); ctx.beginPath(); ctx.rect(0, bodyTop, W, bodyH); ctx.clip();
    for (let i = 0; i < 26; i += 1) { const side = i % 2, sx = side === 0 ? 10 + ((i * 37 + 11) % 98) : Core.ROAD_RIGHT + 14 + ((i * 43 + 7) % 96), y = bodyTop - 60 + ((i * 83 + scroll * (0.85 + (i % 3) * 0.07)) % (bodyH + 120)); ctx.fillStyle = i % 3 === 0 ? 'rgba(190, 160, 110, 0.35)' : 'rgba(22, 17, 12, 0.38)'; ctx.beginPath(); ctx.ellipse(sx, y, 3 + (i % 4) * 1.6, 2 + (i % 2), i * 0.7, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = 'rgba(120, 142, 70, 0.55)'; ctx.lineWidth = 1.6; for (let i = 0; i < 14; i += 1) { const side = i % 2, sx = side === 0 ? 24 + ((i * 53 + 19) % 70) : Core.ROAD_RIGHT + 28 + ((i * 59 + 13) % 68), y = bodyTop - 50 + ((i * 127 + scroll * 1.05) % (bodyH + 100)); ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx - 5, y - 8); ctx.moveTo(sx, y); ctx.lineTo(sx + 1, y - 10); ctx.moveTo(sx, y); ctx.lineTo(sx + 6, y - 7); ctx.stroke(); }
    // posts scrolling on both shoulders
    const postPhase = scroll % 170; for (let y = bodyTop - 170 + postPhase; y < H + 170; y += 170) { drawPost(74, y); drawPost(W - 74, y + 85 > H + 100 ? y - 85 : y + 85); }
    // speed streaks on shoulders when fast
    if (c.speed > 330) { const a = Math.min(0.38, ((c.speed - 330) / 100) * 0.38); ctx.strokeStyle = `rgba(255, 247, 214, ${a.toFixed(3)})`; ctx.lineWidth = 1.6; for (let i = 0; i < 12; i += 1) { const side = i % 2, sx = side === 0 ? 16 + ((i * 41 + 9) % 92) : Core.ROAD_RIGHT + 14 + ((i * 47 + 21) % 96), y = bodyTop - 140 + ((i * 131 + scroll * 1.7) % (bodyH + 180)); ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx, y + 34); ctx.stroke(); } }
    ctx.restore();
    // road
    const rg = ctx.createLinearGradient(0, bodyTop, 0, H); rg.addColorStop(0, '#36465a'); rg.addColorStop(0.5, '#2c394a'); rg.addColorStop(1, '#222d3b'); ctx.fillStyle = rg; ctx.fillRect(Core.ROAD_LEFT, bodyTop, Core.ROAD_WIDTH, bodyH);
    ctx.save(); ctx.beginPath(); ctx.rect(Core.ROAD_LEFT, bodyTop, Core.ROAD_WIDTH, bodyH); ctx.clip();
    // asphalt streaks scrolling
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)'; ctx.lineWidth = 2; for (let i = 0; i < 24; i += 1) { const sx = Core.ROAD_LEFT + 12 + ((i * 79 + 17) % (Core.ROAD_WIDTH - 24)), y = bodyTop - 80 + ((i * 149 + scroll * 1.02) % (bodyH + 140)); ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx + 1, y + 46); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)'; for (let i = 0; i < 12; i += 1) { const sx = Core.ROAD_LEFT + 20 + ((i * 107 + 31) % (Core.ROAD_WIDTH - 70)), y = bodyTop - 60 + ((i * 173 + scroll * 0.95) % (bodyH + 120)); ctx.beginPath(); ctx.ellipse(sx, y, 22 + (i % 3) * 8, 5, 0, 0, TAU); ctx.fill(); }
    // rumble strips
    const rPhase = scroll % 64; let idx = Math.floor(scroll / 64); for (let y = bodyTop - 64 + rPhase; y < H + 64; y += 64) { const red = (idx % 2) === 0; ctx.fillStyle = red ? '#dc2626' : '#f8fafc'; ctx.fillRect(Core.ROAD_LEFT - 13, y, 13, 32); ctx.fillRect(Core.ROAD_RIGHT, y, 13, 32); idx += 1; }
    // edge lines
    ctx.fillStyle = '#fde047'; ctx.fillRect(Core.ROAD_LEFT, bodyTop, 4, bodyH); ctx.fillRect(Core.ROAD_RIGHT - 4, bodyTop, 4, bodyH); ctx.fillStyle = 'rgba(15, 23, 42, 0.35)'; ctx.fillRect(Core.ROAD_LEFT + 4, bodyTop, 2, bodyH); ctx.fillRect(Core.ROAD_RIGHT - 6, bodyTop, 2, bodyH);
    // lane dashes
    const lanePhase = scroll % 96; for (const lx of [Core.LANE_X[0] + 57.5, W / 2, Core.LANE_X[2] + 57.5]) { for (let y = bodyTop - 96 + lanePhase; y < H + 96; y += 96) { rr(lx - 2.5, y, 5, 42, 2.5); ctx.fillStyle = 'rgba(248, 250, 252, 0.86)'; ctx.fill(); } }
    // player headlight cone
    if (c.phase === 'playing' && c.crashTimer <= 0) { const lg = ctx.createLinearGradient(c.player.x, c.player.y - 24, c.player.x, c.player.y - 180); lg.addColorStop(0, 'rgba(253, 230, 138, 0.17)'); lg.addColorStop(1, 'rgba(253, 230, 138, 0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(c.player.x - 14, c.player.y - 24); ctx.lineTo(c.player.x + 14, c.player.y - 24); ctx.lineTo(c.player.x + 72, c.player.y - 190); ctx.lineTo(c.player.x - 72, c.player.y - 190); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  function drawCar(x, y, angle, pal, opts) {
    opts = opts || {}; ctx.save(); ctx.translate(x, y); ctx.rotate(angle || 0);
    // shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.4)'; rr(-15 + 3, -27 + 6, 30, 54, 8); ctx.fill();
    // wheels
    ctx.fillStyle = '#0f172a'; for (const sy of [-19, 9]) { rr(-20, sy, 6, 12, 2); ctx.fill(); rr(14, sy, 6, 12, 2); ctx.fill(); }
    // body
    const g = ctx.createLinearGradient(-16, 0, 16, 0); g.addColorStop(0, pal.dark); g.addColorStop(0.32, pal.body); g.addColorStop(0.55, pal.light); g.addColorStop(0.74, pal.body); g.addColorStop(1, pal.dark); rr(-15, -27, 30, 54, 8); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(2, 6, 23, 0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    // stripe
    ctx.fillStyle = pal.stripe; ctx.globalAlpha = 0.9; ctx.fillRect(-3, -24, 6, 13); ctx.fillRect(-3, 17, 6, 8); ctx.globalAlpha = 1;
    // glass
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.moveTo(-11, -11); ctx.lineTo(11, -11); ctx.lineTo(9, -3); ctx.lineTo(-9, -3); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(125, 211, 252, 0.35)'; ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(2, -10); ctx.lineTo(0, -4); ctx.lineTo(-7, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1e293b'; rr(-10, -2, 20, 13, 3); ctx.fill(); ctx.fillStyle = pal.body; rr(-9, -1, 18, 4, 2); ctx.fill(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.moveTo(-9, 11); ctx.lineTo(9, 11); ctx.lineTo(11, 18); ctx.lineTo(-11, 18); ctx.closePath(); ctx.fill();
    if (opts.player) { ctx.fillStyle = pal.stripe; ctx.beginPath(); ctx.arc(0, 5, 5.2, 0, TAU); ctx.fill(); ctx.fillStyle = '#0f172a'; ctx.font = '900 7px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('7', 0, 5.4); ctx.fillStyle = pal.dark; rr(-17, 22, 34, 6, 2); ctx.fill(); }
    // lights
    ctx.fillStyle = '#fef9c3'; rr(-12, -28, 7, 4, 2); ctx.fill(); rr(5, -28, 7, 4, 2); ctx.fill(); ctx.fillStyle = '#fb7185'; rr(-12, 25, 7, 3.5, 1.5); ctx.fill(); rr(5, 25, 7, 3.5, 1.5); ctx.fill();
    if (opts.boost) { ctx.fillStyle = `rgba(253, 224, 71, ${opts.boost.toFixed(3)})`; ctx.beginPath(); ctx.moveTo(-5, 29); ctx.lineTo(-2, 42 + opts.boost * 12); ctx.lineTo(2, 42 + opts.boost * 12); ctx.lineTo(5, 29); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  function drawCars(now, c) {
    for (const tr of c.traffic) { const pal = TRAFFIC_PALETTES[Core.CAR_COLORS[tr.color % Core.CAR_COLORS.length]] || TRAFFIC_PALETTES['#fb7185']; drawCar(tr.x, tr.y, 0, pal, { counted: tr.counted }); if (tr.counted) { ctx.save(); ctx.strokeStyle = 'rgba(134, 239, 172, 0.75)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(tr.x, tr.y, 27, 0, TAU); ctx.stroke(); ctx.restore(); } }
    const p = c.player; let angle = 0, alpha = 1; if (c.crashTimer > 0) { const prog = 1 - c.crashTimer / Core.CRASH_DELAY; angle = prog * TAU * 1.45; } if (c.invuln > 0 && c.crashTimer <= 0) { alpha = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(now / 55)); }
    ctx.save(); ctx.globalAlpha = alpha; const boost = c.speed > Core.CRUISE_SPEED + 80 ? clamp((c.speed - Core.CRUISE_SPEED - 80) / 160, 0.1, 1) : 0; drawCar(p.x, p.y, angle, PLAYER_PALETTE, { player: true, boost }); ctx.restore();
    if (c.invuln > 0 && c.crashTimer <= 0) { ctx.save(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc(p.x, p.y, 35, 0, TAU); ctx.stroke(); ctx.restore(); }
    if (c.scraping) { ctx.save(); const sx = p.x >= Core.PLAYER_MAX_X - 1 ? Core.PLAYER_MAX_X + 16 : Core.PLAYER_MIN_X - 16; for (let i = 0; i < 4; i += 1) { const fy = p.y + 22 - i * 7, fx = sx + (i % 2 === 0 ? 4 : 10); ctx.fillStyle = `rgba(253, 224, 71, ${(0.95 - i * 0.2).toFixed(2)})`; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 10 + i * 2, fy - 4); ctx.lineTo(fx + 9 + i * 3, fy + 3); ctx.closePath(); ctx.fill(); } ctx.restore(); }
  }
  function drawHeader(c) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#1e1b4b'); hd.addColorStop(0.55, '#312e81'); hd.addColorStop(1, '#1e1b4b'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#fb923c'); line.addColorStop(0.5, '#fde047'); line.addColorStop(1, '#38bdf8'); ctx.fillStyle = line; ctx.fillRect(0, HH - 3, W, 3);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.transform(1, 0, -0.08, 1, 0, 0); ctx.shadowColor = '#f97316'; ctx.shadowBlur = 12; ctx.fillStyle = '#fef08a'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('speedrace.logo'), 24, 22); ctx.restore(); ctx.fillStyle = 'rgba(186, 230, 253, 0.95)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('speedrace.logoSub'), 24, 44);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('speedrace.headerGoal'), { score: c.score, passed: c.passed }), 360, 19);
    const pct = (c.score % 250) / 250; rr(276, 34, 168, 8, 4); ctx.fillStyle = 'rgba(2, 6, 23, 0.55)'; ctx.fill(); if (pct > 0.01) { rr(276, 34, Math.max(7, 168 * pct), 8, 4); const pg = ctx.createLinearGradient(276, 0, 444, 0); pg.addColorStop(0, '#38bdf8'); pg.addColorStop(0.55, '#fde047'); pg.addColorStop(1, '#fb923c'); ctx.fillStyle = pg; ctx.fill(); } ctx.strokeStyle = 'rgba(254, 240, 138, 0.4)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = 'right'; ctx.fillStyle = '#fef3c7'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('speedrace.headerScore'), { score: c.score }), W - 20, 15);
    for (let i = 0; i < 3; i += 1) { const hx = W - 26 - i * 16, on = i < c.lives; ctx.fillStyle = on ? '#38bdf8' : 'rgba(186, 230, 253, 0.2)'; rr(hx - 5, 27, 10, 15, 3); ctx.fill(); if (on) { ctx.fillStyle = '#e0f2fe'; ctx.fillRect(hx - 4, 31, 8, 2); } ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)'; ctx.lineWidth = 1; rr(hx - 5, 27, 10, 15, 3); ctx.stroke(); }
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.7); ctx.font = `${p.big ? '900 23px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(15, 23, 42, 0.96)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 200); const w = 560, h = 86, x = (W - w) / 2, y = 236; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(15, 23, 42, 0.92)'; ctx.fill(); ctx.strokeStyle = state.banner.style === 'lost' ? 'rgba(248, 113, 113, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.style === 'lost' ? '#ef4444' : '#fbbf24'; ctx.shadowBlur = 15; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 25px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 230, 138, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game, c = Core.counts(g); ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); drawScene(now, c);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    ctx.save(); ctx.beginPath(); ctx.rect(0, HH, W, H - HH); ctx.clip(); drawCars(now, c); drawEffects(); ctx.restore(); ctx.restore(); drawHeader(c); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.36, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function statusMessage() { const g = state.game, c = Core.counts(g); if (g.phase === 'ready') return t('speedrace.readyStatus'); if (g.phase === 'lost') return format(t('speedrace.lostStatus'), { score: c.score, passed: c.passed }); if (g.crashTimer > 0) return format(t('speedrace.crashStatus'), { lives: c.lives }); return format(t('speedrace.playingStatus'), { score: c.score, speed: c.speedKmh, lives: c.lives, passed: c.passed }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing'; [[btnLeft, 'left'], [btnRight, 'right'], [gasBtn, 'gas'], [brakeBtn, 'brake']].forEach(([b, token]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', playing && active(token)); } }); }
  function renderStats() {
    const g = state.game, c = Core.counts(g); updateButtons(); scoreEl.textContent = format(t('speedrace.scoreValue'), { score: c.score }); speedEl.textContent = format(t('speedrace.speedValue'), { speed: c.speedKmh }); livesEl.textContent = String(c.lives); passedEl.textContent = String(c.passed);
    const thMap = { gas: ['speedrace.throttleGas', 'is-calm'], brake: ['speedrace.throttleBrake', 'is-warn'], coast: ['speedrace.throttleCoast', ''], crash: ['speedrace.throttleCrash', 'is-warn'] }; const th = thMap[c.throttle] || thMap.coast; throttleEl.textContent = t(th[0]); throttleEl.className = th[1];
    if (c.steer < 0) { steerEl.textContent = t('speedrace.steerLeft'); steerEl.className = 'is-warn'; } else if (c.steer > 0) { steerEl.textContent = t('speedrace.steerRight'); steerEl.className = 'is-warn'; } else { steerEl.textContent = t('speedrace.steerStraight'); steerEl.className = ''; }
    roadEl.textContent = t(c.scraping ? 'speedrace.roadScrape' : 'speedrace.roadClear'); roadEl.className = c.scraping ? 'is-warn' : 'is-calm';
    bestEl.textContent = state.best === null ? t('speedrace.bestNone') : format(t('speedrace.bestLine'), { best: state.best });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', log = state.game.log, len = log.length, last = log[len - 1], sig = lang + '|' + len + '|' + (last ? last.key + JSON.stringify(last.values || {}) : ''); if (state.logSig === sig) return; state.logSig = sig; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('speedrace.logReady'); logEl.appendChild(p); return; }
    log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('speedrace.readyTitle'); journeyText.textContent = t('speedrace.readyText'); journeyNext.textContent = t('speedrace.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('speedrace.readyTitle'); journeyText.textContent = t('speedrace.readyText'); journeyNext.textContent = t('speedrace.startRun'); }
    else { journeyTitle.textContent = t('speedrace.lostTitle'); journeyText.textContent = format(t('speedrace.lostText'), { score: g.score, passed: g.passed, best }); journeyNext.textContent = t('speedrace.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed, gravity, size) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 150) * (0.35 + Math.random()); state.particles.push({ x: clamp(x, 20, W - 20), y: clamp(y, HH + 10, H - 10), vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 * (0.5 + Math.random() * 0.6), maxLife: 0.5, color, size: (size || 2.6) * (0.6 + Math.random()), gravity: gravity === undefined ? 80 : gravity }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 100, W - 100), y: clamp(y, HH + 30, H - 30), text, color: color || '#fef08a', life: life || 0.85, maxLife: life || 0.85, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.4, maxLife: maxLife || 0.4, radius: radius || 10, speed: speed || 160 }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 160) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 24 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((ev) => {
      if (ev.type === 'pass') { popup(ev.x, ev.y - 26, t('speedrace.popupPass') + ' ' + ev.passed, '#86efac', false, 0.75); burst(ev.x, ev.y, '#86efac', 8, 100, 20, 2.4); ring(ev.x, ev.y, 'rgba(134, 239, 172, ALPHA)', 0.32, 26, 80); }
      else if (ev.type === 'scrape') { burst(ev.x, Core.PLAYER_Y, '#fde047', 10, 160, 40, 2.6); burst(ev.x, Core.PLAYER_Y, '#fb923c', 6, 110, 30, 2.2); ring(ev.x, Core.PLAYER_Y, 'rgba(253, 224, 71, ALPHA)', 0.3, 14, 130); state.shakeUntil = now + 80; }
      else if (ev.type === 'crash') { state.flashUntil = now + 220; state.flashColor = 'rgba(248, 113, 113, 0.32)'; state.shakeUntil = now + 260; burst(ev.x, ev.y, '#fb7185', 26, 240, 120, 3.4); burst(ev.x, ev.y, '#fde047', 14, 180, 100, 2.6); burst(ev.x, ev.y, '#fff7ed', 10, 130, 80, 2); ring(ev.x, ev.y, 'rgba(251, 113, 133, ALPHA)', 0.5, 18, 200); popup(ev.x, ev.y - 48, t('speedrace.popupCrash'), '#fecaca', true, 0.9); state.banner = { title: t('speedrace.bannerCrash'), sub: format(t('speedrace.bannerCrashSub'), { lives: ev.lives }), until: now + 760, style: 'lost' }; }
      else if (ev.type === 'respawn') { ring(ev.x, ev.y, 'rgba(125, 211, 252, ALPHA)', 0.45, 20, 170); burst(ev.x, ev.y, '#7dd3fc', 10, 110, 40, 2.4); }
      else if (ev.type === 'matchEnd') { syncBest(ev.score); state.banner = { title: t('speedrace.bannerOut'), sub: format(t('speedrace.bannerOutSub'), { score: ev.score, passed: ev.passed }), until: now + 4200, style: 'lost' }; state.flashUntil = now + 240; state.flashColor = 'rgba(248, 113, 113, 0.3)'; renderAll(); window.setTimeout(() => { if (state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { keysDown.clear(); ptrLeft.clear(); ptrRight.clear(); ptrGas.clear(); ptrBrake.clear(); state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setInput(state.game, { left: false, right: false, gas: false, brake: false }); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') { Core.setInput(g, { left: active('left'), right: active('right'), gas: active('gas'), brake: active('brake') }); state.acc += delta; let steps = 0; while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; } if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; updateButtons(); } else { state.acc = 0; updateButtons(); }
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.logSig = null; state.banner = { title: t('speedrace.bannerStart'), sub: t('speedrace.bannerStartSub'), until: now + 1500, style: 'normal' }; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  const KEY_DIR = { w: 'gas', ArrowUp: 'gas', s: 'brake', ArrowDown: 'brake', a: 'left', ArrowLeft: 'left', d: 'right', ArrowRight: 'right' };
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; if (KEY_DIR[key]) { event.preventDefault(); keysDown.add(key); updateButtons(); }
  });
  document.addEventListener('keyup', (event) => { const key = keyName(event.key); if (keysDown.delete(key)) updateButtons(); });
  window.addEventListener('blur', () => { clearInput(); updateButtons(); });
  function bindHold(btn, set) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; set.add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (set.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); }
  bindHold(btnLeft, ptrLeft); bindHold(btnRight, ptrRight); bindHold(gasBtn, ptrGas); bindHold(brakeBtn, ptrBrake);
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logSig = null; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.SpeedRaceGame = { getState: () => state.game, getBest: () => state.best };
})();
