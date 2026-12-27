(function () {
  const Core = window.OctopusCore; if (!Core) return;
  const canvas = document.getElementById('octopus-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('octopus-journey'), journeyTitle = $('octopus-journey-title'), journeyText = $('octopus-journey-text'), journeyNext = $('octopus-journey-next');
  const logEl = $('octopus-log'), statusDot = $('octopus-status-dot'), statusText = $('octopus-status-text');
  const scoreEl = $('octopus-score'), livesEl = $('octopus-lives'), carriedEl = $('octopus-carried'), bankedEl = $('octopus-banked'), bestEl = $('octopus-best');
  const depthEl = $('octopus-depth'), chestEl = $('octopus-chest-status'), newButton = $('octopus-new');
  const btns = { up: $('octopus-btn-up'), down: $('octopus-btn-down'), left: $('octopus-btn-left'), right: $('octopus-btn-right') };
  const W = Core.W, H = Core.H, HH = Core.HH, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-octopus-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.25)', shakeUntil: 0, logLang: null, logLength: -1, logSig: null };
  const keyDirs = new Map(), ptrDirs = new Map();
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function activeDirs() { const d = { left: false, right: false, up: false, down: false }; for (const v of keyDirs.values()) d[v] = true; for (const v of ptrDirs.values()) d[v] = true; return d; }

  function drawUnderwater(now, g) {
    const water = ctx.createLinearGradient(0, HH, 0, H); water.addColorStop(0, '#0ea5e9'); water.addColorStop(0.25, '#0369a1'); water.addColorStop(0.65, '#0c4a6e'); water.addColorStop(1, '#082f49'); ctx.fillStyle = water; ctx.fillRect(0, HH, W, H - HH);
    // surface band & waves
    const surf = ctx.createLinearGradient(0, HH, 0, 150); surf.addColorStop(0, '#bae6fd'); surf.addColorStop(0.35, '#38bdf8'); surf.addColorStop(1, 'rgba(3, 105, 161, 0)'); ctx.fillStyle = surf; ctx.fillRect(0, HH, W, 100);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.75)'; ctx.lineWidth = 3; ctx.beginPath(); for (let x = 0; x <= W; x += 12) { const y = 128 + Math.sin(x / 46 + now / 420) * 6; if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke();
    ctx.fillStyle = 'rgba(224, 242, 254, 0.16)'; ctx.fillRect(0, 140, W, 24);
    // light shafts
    for (let i = 0; i < 5; i += 1) { ctx.save(); ctx.globalAlpha = 0.06 + 0.02 * Math.sin(now / 900 + i); ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.moveTo(90 + i * 140, 140); ctx.lineTo(150 + i * 140, 140); ctx.lineTo(250 + i * 140, 560); ctx.lineTo(30 + i * 140, 560); ctx.closePath(); ctx.fill(); ctx.restore(); }
    // bubbles
    for (let i = 0; i < 26; i += 1) { const bx = (i * 197 + 41) % W, by = H - ((i * 73 + (now / 28 + i * 90) % (H - HH))) % (H - HH - 50), br = 1.5 + (i % 4); ctx.strokeStyle = `rgba(186, 230, 253, ${0.16 + 0.12 * Math.sin(now / 500 + i)})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.stroke(); }
    // seabed
    const bed = ctx.createLinearGradient(0, 555, 0, H); bed.addColorStop(0, '#92400e'); bed.addColorStop(0.4, '#78350f'); bed.addColorStop(1, '#451a03'); ctx.fillStyle = bed; ctx.beginPath(); ctx.moveTo(0, 580); for (let x = 0; x <= W; x += 60) ctx.lineTo(x, 562 + Math.sin(x * 0.017) * 10); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    // seaweed & rocks
    for (const [sx, h, c] of [[70, 90, '#16a34a'], [120, 64, '#22c55e'], [600, 104, '#16a34a'], [650, 76, '#22c55e']]) { ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx, 575); ctx.quadraticCurveTo(sx + Math.sin(now / 900 + sx) * 18, 575 - h * 0.55, sx + Math.sin(now / 700 + sx) * 25, 575 - h); ctx.stroke(); }
    for (const [rx, ry, rr0] of [[160, 575, 30], [555, 580, 36], [250, 590, 20]]) { ctx.fillStyle = 'rgba(68, 64, 60, 0.7)'; ctx.beginPath(); ctx.ellipse(rx, ry, rr0, rr0 * 0.45, 0, 0, TAU); ctx.fill(); }
    // treasure chest
    const ch = Core.CHEST; ctx.save(); ctx.translate(ch.x, ch.y); ctx.shadowColor = '#fde047'; ctx.shadowBlur = g.carried < Core.CAPACITY ? 16 : 6; ctx.fillStyle = '#7c2d12'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; rr(-36, -12, 72, 40, 6); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, -12, 36, 22, 0, Math.PI, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-32, 8); ctx.lineTo(32, 8); ctx.moveTo(-30, -12); ctx.lineTo(30, -12); ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = '#facc15'; rr(-7, -6, 14, 16, 3); ctx.fill(); ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(0, 2, 4, 0, TAU); ctx.fill(); if (g.carried < Core.CAPACITY) { for (const [px, py, r] of [[-14, -24, 4], [8, -28, 5], [20, -20, 3]]) { ctx.fillStyle = '#fefce8'; ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill(); } } ctx.restore();
    // octopus
    drawOctopus(now, g);
  }
  function drawOctopus(now, g) {
    const c = Core.counts(g); const headX = 360, headY = 330 + Math.sin(now / 600) * 5;
    // tentacles
    for (const tent of c.tentacles) { ctx.save(); ctx.lineCap = 'round'; const x1 = tent.cx - tent.half, x2 = tent.cx + tent.half; ctx.shadowColor = '#c084fc'; ctx.shadowBlur = 10; ctx.strokeStyle = '#7e22ce'; ctx.lineWidth = tent.thick * 2; ctx.beginPath(); ctx.moveTo(x1, tent.y); for (let x = x1; x <= x2; x += 20) { ctx.lineTo(x, tent.y + Math.sin(x / 28 + now / 220 + tent.i) * 9); } ctx.stroke(); ctx.shadowBlur = 0; ctx.strokeStyle = '#d8b4fe'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x1 + 8, tent.y); for (let x = x1 + 8; x <= x2 - 8; x += 24) { ctx.lineTo(x, tent.y + Math.sin(x / 28 + now / 220 + tent.i) * 9 - 5); } ctx.stroke(); for (let x = x1 + 20; x < x2 - 10; x += 30) { ctx.fillStyle = 'rgba(250, 204, 249, 0.75)'; ctx.beginPath(); ctx.arc(x, tent.y + Math.sin(x / 28 + now / 220 + tent.i) * 9 + 5, 4, 0, TAU); ctx.fill(); } ctx.restore(); }
    // head
    ctx.save(); ctx.translate(headX, headY); const hg = ctx.createRadialGradient(-14, -18, 6, 0, 0, 62); hg.addColorStop(0, '#e9d5ff'); hg.addColorStop(0.35, '#a855f7'); hg.addColorStop(1, '#581c87'); ctx.shadowColor = '#a855f7'; ctx.shadowBlur = 18; ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(0, -10, 58, 52, 0, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#f3e8ff'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.ellipse(-21, -16, 14, 17, 0, 0, TAU); ctx.ellipse(21, -16, 14, 17, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.ellipse(-19, -14, 6, 9, 0, 0, TAU); ctx.ellipse(19, -14, 6, 9, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(-21, -18, 2, 0, TAU); ctx.arc(17, -18, 2, 0, TAU); ctx.fill(); ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 4, 18, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); ctx.fillStyle = 'rgba(244, 114, 182, 0.5)'; ctx.beginPath(); ctx.arc(-38, -2, 6, 0, TAU); ctx.arc(38, -2, 6, 0, TAU); ctx.fill(); ctx.restore();
  }
  function drawDiver(g, now) {
    const d = g.diver, blink = d.invuln > 0 && Math.floor(now / 80) % 2 === 0; ctx.save(); ctx.translate(d.x, d.y);
    // carried pearls floating above
    for (let i = 0; i < g.carried; i += 1) { const px = -12 + i * 12, py = -30 - Math.sin(now / 260 + i) * 3; ctx.save(); ctx.shadowColor = '#fefce8'; ctx.shadowBlur = 10; ctx.fillStyle = '#fefce8'; ctx.beginPath(); ctx.arc(px, py, 5, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(186, 230, 253, 0.8)'; ctx.beginPath(); ctx.arc(px - 1.5, py - 1.5, 1.8, 0, TAU); ctx.fill(); ctx.restore(); }
    if (blink) ctx.globalAlpha = 0.42;
    // swim bubbles
    for (let i = 0; i < 3; i += 1) { const a = now / 500 + i * 2.1; ctx.strokeStyle = 'rgba(186, 230, 253, 0.5)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(Math.cos(a) * 26, Math.sin(a) * 20, 2 + i, 0, TAU); ctx.stroke(); }
    ctx.rotate(clamp((g.input.left ? -1 : 0) + (g.input.right ? 1 : 0), -1, 1) * 0.2);
    // flippers
    ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.ellipse(-14, 20, 9, 5, -0.5, 0, TAU); ctx.ellipse(14, 20, 9, 5, 0.5, 0, TAU); ctx.fill();
    // body wetsuit
    ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; rr(-12, -12, 24, 30, 9); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#0ea5e9'; rr(-12, 2, 24, 5, 2); ctx.fill();
    // air tank
    ctx.fillStyle = '#94a3b8'; rr(-18, -10, 7, 22, 3); ctx.fill(); ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.5; ctx.stroke();
    // head & mask
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -22, 11, 0, TAU); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.stroke(); ctx.fillStyle = '#0ea5e9'; rr(-10, -27, 20, 9, 4); ctx.fill(); ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(-4, -22.5, 1.6, 0, TAU); ctx.arc(4, -22.5, 1.6, 0, TAU); ctx.fill(); ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(2, -16); ctx.lineTo(8, -4); ctx.stroke(); ctx.restore();
    if (d.invuln > 0) { ctx.save(); ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.arc(d.x, d.y, 28, now / 250, now / 250 + TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
  }
  function drawHeader(g) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#082f49'); hd.addColorStop(0.55, '#075985'); hd.addColorStop(1, '#0c4a6e'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#38bdf8'); line.addColorStop(0.5, '#c084fc'); line.addColorStop(1, '#fde047'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#c084fc'; ctx.shadowBlur = 10; ctx.fillStyle = '#f5f3ff'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('octopus.logo'), 20, 21); ctx.restore(); ctx.fillStyle = 'rgba(125, 211, 252, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('octopus.logoSub'), 21, 43);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('octopus.headerGoal'), { banked: g.banked, carried: g.carried, capacity: Core.CAPACITY }), 360, 19);
    for (let i = 0; i < Core.CAPACITY; i += 1) { rr(360 - 55 + i * 38, 35, 32, 9, 4.5); ctx.fillStyle = i < g.carried ? '#fefce8' : 'rgba(226,232,240,0.16)'; ctx.fill(); }
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fef3c7'; ctx.fillText(format(t('octopus.headerScore'), { score: g.score }), W - 20, 13); ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('octopus.headerLives'), { lives: g.lives }), W - 20, 27); ctx.fillStyle = '#a5f3fc'; ctx.fillText(format(t('octopus.headerCarried'), { carried: g.carried, capacity: Core.CAPACITY }), W - 20, 41);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.font = `${p.big ? '900 24px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 610, h = 86, x = (W - w) / 2, y = 258; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(6, 18, 32, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(248, 113, 113, 0.95)' : 'rgba(103, 232, 249, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#ef4444' : '#22d3ee'; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawUnderwater(now, g); drawDiver(g, now); drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.45, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('octopus.readyStatus'); if (g.phase === 'lost') return t('octopus.lostStatus'); return format(t('octopus.playingStatus'), { carried: g.carried, capacity: Core.CAPACITY, banked: g.banked, lives: g.lives }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing', dirs = activeDirs(); Object.entries(btns).forEach(([k, b]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', playing && dirs[k]); } }); }
  function renderStats() {
    const g = state.game; updateButtons(); scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); carriedEl.textContent = `${g.carried} / ${Core.CAPACITY}`; carriedEl.className = g.carried >= Core.CAPACITY ? 'is-warn' : g.carried > 0 ? 'is-calm' : ''; bankedEl.textContent = String(g.banked); bestEl.textContent = state.best === null ? t('octopus.bestNone') : format(t('octopus.bestLine'), { best: state.best }); depthEl.textContent = format(t('octopus.depthValue'), { depth: Math.round((g.diver.y - 150) / 4.2) }); depthEl.className = g.diver.y > 380 ? 'is-warn' : 'is-calm';
    const chest = g.carried >= Core.CAPACITY ? 'octopus.chestFull' : g.pickCooldown > 0 ? 'octopus.chestOpening' : 'octopus.chestReady'; chestEl.textContent = t(chest); chestEl.className = chest === 'octopus.chestReady' ? 'is-calm' : chest === 'octopus.chestFull' ? 'is-warn' : '';
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', log = state.game.log, len = log.length, last = log[len - 1], sig = lang + '|' + len + '|' + (last ? last.key : ''); if (state.logSig === sig) return; state.logSig = sig; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('octopus.logReady'); logEl.appendChild(p); return; }
    log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('octopus.readyTitle'); journeyText.textContent = t('octopus.readyText'); journeyNext.textContent = t('octopus.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('octopus.readyTitle'); journeyText.textContent = t('octopus.readyText'); journeyNext.textContent = t('octopus.startRun'); }
    else { journeyTitle.textContent = t('octopus.lostTitle'); journeyText.textContent = format(t('octopus.lostText'), { score: g.score, banked: g.banked, best }); journeyNext.textContent = t('octopus.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 130) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 0.55 * (0.5 + Math.random() * 0.6), maxLife: 0.55, color, size: 2.5 * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 100, W - 100), y: clamp(y, HH + 26, H - 26), text, color: color || '#fef08a', life: life || 0.95, maxLife: life || 0.95, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.4, maxLife: maxLife || 0.4, radius: radius || 10, speed: speed || 150 }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 30 * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 150) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'pickup') { burst(ev.x, ev.y - 10, '#fefce8', 10, 120); ring(ev.x, ev.y - 10, 'rgba(254, 249, 195, ALPHA)', 0.4, 10, 120); popup(ev.x, ev.y - 42, t('octopus.pickupPopup'), '#fefce8', false, 0.8); }
      else if (ev.type === 'bank') { const x = ev.x, y = 148; burst(x, y, '#fde047', ev.count * 6 + 8, 190); burst(x, y, '#38bdf8', 10, 150); ring(x, y, 'rgba(253, 224, 71, ALPHA)', 0.5, 14, 160); popup(x, y + 26, format(t('octopus.bankPopup'), { points: ev.points }), '#fef08a', true, 1.05); }
      else if (ev.type === 'hit') { const c = Core.counts(g), headY = 330; burst(ev.x, headY, '#fb7185', 26, 210); burst(ev.x, headY, '#e9d5ff', 12, 160); popup(W / 2, 468, t('octopus.hitPopup'), '#fecaca', true, 1.05); state.flashUntil = now + 240; state.flashColor = 'rgba(251, 113, 133, 0.25)'; state.shakeUntil = now + 350; clearInput(); void c; }
      else if (ev.type === 'matchEnd') { clearInput(); syncBest(); burst(360, 520, '#fb7185', 28, 220); state.banner = { title: t('octopus.lostBanner'), sub: format(t('octopus.lostBannerSub'), { score: ev.score }), until: now + 1900, lost: true }; renderAll(); window.setTimeout(() => { if (state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { keyDirs.clear(); ptrDirs.clear(); state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setMove(state.game, { left: false, right: false, up: false, down: false }); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') { Core.setMove(g, activeDirs()); state.acc += delta; let steps = 0; while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; } if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; updateButtons(); } else state.acc = 0;
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; state.logSig = null; state.banner = { title: t('octopus.bannerTitle'), sub: t('octopus.bannerSub'), until: now + 1500, lost: false }; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; let dir = null; if (key === 'ArrowUp' || key === 'w') dir = 'up'; else if (key === 'ArrowDown' || key === 's') dir = 'down'; else if (key === 'ArrowLeft' || key === 'a') dir = 'left'; else if (key === 'ArrowRight' || key === 'd') dir = 'right';
    if (dir) { event.preventDefault(); keyDirs.set(key, dir); updateButtons(); }
  });
  document.addEventListener('keyup', (event) => { keyDirs.delete(keyName(event.key)); updateButtons(); });
  window.addEventListener('blur', () => { clearInput(); updateButtons(); });
  Object.entries(btns).forEach(([dir, btn]) => { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; ptrDirs.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (ptrDirs.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; state.logSig = null; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.OctopusGame = { getState: () => state.game, getBest: () => state.best };
})();
