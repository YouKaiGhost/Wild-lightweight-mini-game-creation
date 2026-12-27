(function () {
  const Core = window.NightDriverCore; if (!Core) return;
  const canvas = document.getElementById('night-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('night-journey'), journeyTitle = $('night-journey-title'), journeyText = $('night-journey-text'), journeyNext = $('night-journey-next');
  const logEl = $('night-log'), statusDot = $('night-status-dot'), statusText = $('night-status-text');
  const scoreEl = $('night-score'), timeEl = $('night-time'), speedEl = $('night-speed'), passedEl = $('night-passed');
  const laneEl = $('night-lane'), throttleEl = $('night-throttle'), trafficEl = $('night-traffic'), bestEl = $('night-best'), newButton = $('night-new');
  const leftBtn = $('night-btn-left'), rightBtn = $('night-btn-right'), gasBtn = $('night-gas');
  const W = Core.W, H = Core.H, HH = Core.HEADER_H, CX = W / 2, HORIZON = 232, BOTTOM = 622, CAM = 260, LAT = 250, TAU = Math.PI * 2, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-night-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hudTimer: 0, particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1, tickFlash: 0 };
  const keyDirs = new Map(), pointerDirs = new Map(), gasKeys = new Set(), pointerGas = new Set(); let pulseGasUntil = 0;
  const STARS = []; (function () { let s = 42; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; for (let i = 0; i < 70; i += 1) STARS.push({ x: r() * W, y: HH + 4 + r() * 150, r: 0.5 + r() * 1.5, p: r() * TAU }); })();
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function dirFromKey(raw) { const k = keyName(raw); if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function isGasKey(raw) { const k = keyName(raw); return k === ' ' || k === 'x' || k === 'k' || k === 'ArrowUp' || k === 'w'; }
  function activeDir() { if (pointerDirs.size) { let l = null; for (const v of pointerDirs.values()) l = v; return l; } if (keyDirs.size) { let l = null; for (const v of keyDirs.values()) l = v; return l; } return null; }
  function gasActive() { return gasKeys.size > 0 || pointerGas.size > 0 || performance.now() < pulseGasUntil; }
  function currentInput() { const d = activeDir(); return { left: d === 'left', right: d === 'right', gas: gasActive() }; }
  function latScale(z) { return LAT * CAM / (z + CAM); }
  function projY(z) { return HORIZON + (BOTTOM - HORIZON) * CAM / (z + CAM); }
  function project(g, z, worldX) { return { x: CX + (worldX - g.playerX) * latScale(z), y: projY(z) }; }

  function drawSky(now) {
    const sky = ctx.createLinearGradient(0, HH, 0, HORIZON + 30); sky.addColorStop(0, '#030617'); sky.addColorStop(0.55, '#0b1236'); sky.addColorStop(1, '#241040'); ctx.fillStyle = sky; ctx.fillRect(0, HH, W, HORIZON + 40 - HH);
    for (const s of STARS) { const a = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(now / 900 + s.p)); ctx.fillStyle = `rgba(224, 231, 255, ${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill(); }
    ctx.save(); ctx.shadowColor = '#fef3c7'; ctx.shadowBlur = 22; ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(592, 120, 26, 0, TAU); ctx.fill(); ctx.restore(); ctx.fillStyle = '#0b1236'; ctx.beginPath(); ctx.arc(604, 111, 23, 0, TAU); ctx.fill();
    // horizon glow and hills
    const hg = ctx.createLinearGradient(0, HORIZON - 50, 0, HORIZON + 30); hg.addColorStop(0, 'rgba(124, 58, 237, 0)'); hg.addColorStop(1, 'rgba(192, 132, 252, 0.22)'); ctx.fillStyle = hg; ctx.fillRect(0, HORIZON - 50, W, 80);
    ctx.fillStyle = '#080b22'; ctx.beginPath(); ctx.moveTo(0, HORIZON + 18); for (let x = 0; x <= W; x += 40) ctx.lineTo(x, HORIZON - 4 - Math.abs(Math.sin(x / 170)) * 34 - Math.sin(x / 61) * 10); ctx.lineTo(W, HORIZON + 18); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  }
  function drawRoad(g) {
    // dark ground fill
    ctx.fillStyle = '#050714'; ctx.fillRect(0, HORIZON + 10, W, H - HORIZON - 10);
    const zFar = 1350, stepZ = 36;
    // draw from far to near so nearer quads overlap
    for (let z = zFar; z >= 0; z -= stepZ) {
      const z1 = z, z0 = Math.max(0, z - stepZ);
      const c1 = Core.roadCenter(g.dist + z1), c0 = Core.roadCenter(g.dist + z0);
      const q = [project(g, z1, c1 - 1), project(g, z1, c1 + 1), project(g, z0, c0 + 1), project(g, z0, c0 - 1)];
      const shade = Math.round((z1 / zFar) * 2) % 2 === 0 ? '#161f33' : '#111829'; ctx.fillStyle = shade; ctx.beginPath(); ctx.moveTo(q[0].x, q[0].y); ctx.lineTo(q[1].x, q[1].y); ctx.lineTo(q[2].x, q[2].y); ctx.lineTo(q[3].x, q[3].y); ctx.closePath(); ctx.fill();
      // edges bright strip
      for (const sx of [-1, 1]) { const a1 = project(g, z1, c1 + sx * 1), a0 = project(g, z0, c0 + sx * 1), b1 = project(g, z1, c1 + sx * 0.965), b0 = project(g, z0, c0 + sx * 0.965); ctx.fillStyle = Math.floor(z1 / 144) % 2 === 0 ? 'rgba(186, 230, 253, 0.72)' : 'rgba(125, 211, 252, 0.35)'; ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a0.x, a0.y); ctx.lineTo(b0.x, b0.y); ctx.lineTo(b1.x, b1.y); ctx.closePath(); ctx.fill(); }
      // center dashed lane guide very subtle
      if (Math.floor(z1 / 72) % 2 === 0) { const m1 = project(g, z1, c1), m0 = project(g, z0, c0); ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)'; ctx.lineWidth = Math.max(0.8, 2.2 * CAM / (z1 + CAM)); ctx.beginPath(); ctx.moveTo(m1.x, m1.y); ctx.lineTo(m0.x, m0.y); ctx.stroke(); }
    }
    // reflector posts on both edges every 64 units
    const k0 = Math.floor(g.dist / 64);
    for (let k = k0 + 20; k >= k0 + 1; k -= 1) {
      const z = k * 64 - g.dist; if (z < 8 || z > 1300) continue; const c = Core.roadCenter(g.dist + z), y = projY(z), sc = CAM / (z + CAM), h = 5 + 22 * sc, w = 1.6 + 4.4 * sc;
      for (const sx of [-1, 1]) { const p = project(g, z, c + sx * 1.03); const col = sx < 0 ? '#e0f2fe' : '#fde68a'; ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 6 + 12 * sc; ctx.fillStyle = 'rgba(15, 23, 42, 0.8)'; ctx.fillRect(p.x - w * 0.8, y - h, w * 1.6, h); ctx.fillStyle = col; ctx.fillRect(p.x - w / 2, y - h, w, h * 0.44); ctx.restore(); }
    }
    // oncoming cars sorted far to near
    const cars = g.cars.slice().sort((a, b) => b.gap - a.gap);
    for (const car of cars) {
      const z = car.gap; if (z < 6 || z > 1300) continue; const sc = CAM / (z + CAM), c = Core.roadCenter(g.dist + z), p = project(g, z, c + car.lane), sz = 0.35 + sc * 3.4;
      ctx.save(); ctx.translate(p.x, p.y);
      // headlight beams
      const beam = ctx.createRadialGradient(0, -sz * 2, 1, 0, -sz * 2, 60 * sz); beam.addColorStop(0, 'rgba(254, 249, 195, 0.45)'); beam.addColorStop(1, 'rgba(254, 249, 195, 0)'); ctx.fillStyle = beam; ctx.beginPath(); ctx.ellipse(0, -sz * 4, 32 * sz, 42 * sz, 0, 0, TAU); ctx.fill();
      // body silhouette
      ctx.fillStyle = '#7f1d1d'; ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 1.2 + sc; rr(-16 * sz, -10 * sz, 32 * sz, 20 * sz, 5 * sz); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#1e293b'; rr(-11 * sz, -10 * sz, 22 * sz, 8 * sz, 3 * sz); ctx.fill();
      // headlights
      for (const sx of [-1, 1]) { ctx.fillStyle = '#fffbeb'; ctx.shadowColor = '#fde047'; ctx.shadowBlur = 8 + 14 * sc; ctx.beginPath(); ctx.arc(sx * 11 * sz, 4 * sz, 3.4 * sz + 1.2, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
  }
  function drawHood(g, now) {
    const tilt = clamp(g.roadOffset || 0, -1, 1) * 6, y = BOTTOM - 4;
    ctx.save(); ctx.translate(CX + tilt, y);
    // hood body
    const bg = ctx.createLinearGradient(0, -54, 0, 40); bg.addColorStop(0, '#ef4444'); bg.addColorStop(0.4, '#b91c1c'); bg.addColorStop(1, '#450a0a'); ctx.fillStyle = bg; ctx.strokeStyle = '#1f0505'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-190, 40); ctx.quadraticCurveTo(-150, -22, -96, -42); ctx.quadraticCurveTo(0, -58, 96, -42); ctx.quadraticCurveTo(150, -22, 190, 40); ctx.closePath(); ctx.fill(); ctx.stroke();
    // racing stripes
    ctx.fillStyle = 'rgba(255, 247, 237, 0.85)'; ctx.beginPath(); ctx.moveTo(-40, -46); ctx.quadraticCurveTo(-36, -6, -50, 40); ctx.lineTo(-22, 40); ctx.quadraticCurveTo(-18, -6, -22, -47); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(40, -46); ctx.quadraticCurveTo(36, -6, 50, 40); ctx.lineTo(22, 40); ctx.quadraticCurveTo(18, -6, 22, -47); ctx.closePath(); ctx.fill();
    // windshield reflection at bottom edge
    const wg = ctx.createLinearGradient(0, -6, 0, 40); wg.addColorStop(0, 'rgba(30, 58, 138, 0.92)'); wg.addColorStop(1, 'rgba(2, 6, 23, 0.98)'); ctx.fillStyle = wg; rr(-160, 6, 320, 40, 18); ctx.fill(); ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.25)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-110, 14); ctx.lineTo(40, 14); ctx.stroke();
    // hood vents
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)'; for (const sx of [-120, 120]) { rr(sx - 26, -18, 52, 7, 3); ctx.fill(); rr(sx - 26, -7, 52, 7, 3); ctx.fill(); }
    // speed glow at edges
    if (g.speed > 0.72) { ctx.strokeStyle = `rgba(253, 224, 71, ${((g.speed - 0.72) / 0.28 * 0.5).toFixed(2)})`; ctx.lineWidth = 2; for (const sx of [-1, 1]) { for (let i = 0; i < 3; i += 1) { const ly = -30 - i * 14, off = Math.sin(now / 80 + i + sx) * 8; ctx.beginPath(); ctx.moveTo(sx * (150 + i * 20), ly); ctx.lineTo(sx * (206 + i * 16), ly + off); ctx.stroke(); } } }
    ctx.restore();
  }
  function drawHeader(g) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#050818'); hd.addColorStop(0.55, '#1e1b4b'); hd.addColorStop(1, '#070b1f'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH);
    const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#38bdf8'); line.addColorStop(0.5, '#f472b6'); line.addColorStop(1, '#fde047'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.save(); ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 10; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e0f2fe'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('night.logo'), 20, 21); ctx.restore();
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(244, 114, 182, 0.92)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('night.logoSub'), 21, 43);
    const bx = 248, bw = 234, by = 39, bh = 10, ratio = clamp(g.timeLeft / Core.TIME_LIMIT, 0, 1);
    ctx.fillStyle = g.crashTimer > 0 ? '#fca5a5' : '#fde68a'; ctx.font = '800 9px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('night.headerGoal'), { time: Math.ceil(g.timeLeft), cars: g.cars.length }), bx, 26);
    rr(bx, by, bw, bh, 5); ctx.fillStyle = 'rgba(226, 232, 240, 0.14)'; ctx.fill(); if (ratio > 0) { rr(bx, by, Math.max(5, bw * ratio), bh, 5); const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, ratio < 0.25 ? '#fb7185' : '#38bdf8'); pg.addColorStop(1, ratio < 0.25 ? '#fbbf24' : '#a855f7'); ctx.fillStyle = pg; ctx.fill(); }
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('night.headerScore'), { score: Math.floor(g.dist / Core.DIST_PER_POINT) }), W - 20, 12);
    ctx.fillStyle = '#fbcfe8'; ctx.fillText(format(t('night.headerTime'), { time: Math.ceil(g.timeLeft) }), W - 20, 26);
    ctx.fillStyle = '#a5f3fc'; ctx.fillText(format(t('night.headerSpeed'), { speed: Math.round(g.speed * 240) }), W - 20, 40);
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 600, h = 86, x = (W - w) / 2, y = 262;
    rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(6, 10, 26, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(251, 113, 133, 0.95)' : 'rgba(103, 232, 249, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#fb7185' : '#22d3ee'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color; ctx.font = `${p.big ? '900 24px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 260) * 7; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawSky(now); drawRoad(g); drawHood(g, now); drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.5, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('night.readyStatus');
    if (g.phase === 'lost') return t('night.lostStatus');
    return format(t('night.playingStatus'), { time: Math.ceil(g.timeLeft), score: Math.floor(g.dist / Core.DIST_PER_POINT), speed: Math.round(g.speed * 240), crashes: g.crashes, passed: g.passed });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, c = Core.counts(g);
    scoreEl.textContent = String(c.score); timeEl.textContent = `${Math.ceil(g.timeLeft)}s`; speedEl.textContent = `${c.speedKph} km/h`; passedEl.textContent = String(g.passed);
    laneEl.textContent = t('night.lane' + (c.lane === 'left' ? 'Left' : c.lane === 'right' ? 'Right' : 'Center')); laneEl.className = c.lane === 'center' ? 'is-calm' : 'is-warn';
    throttleEl.textContent = t(c.gas && g.crashTimer <= 0 ? 'night.throttleGas' : 'night.throttleCoast'); throttleEl.className = c.gas && g.crashTimer <= 0 ? 'is-gas' : '';
    trafficEl.textContent = String(g.cars.length);
    bestEl.textContent = state.best === null ? t('night.bestNone') : format(t('night.bestLine'), { best: state.best });
  }
  function updateButtons() { const playing = state.game.phase === 'playing', inp = currentInput(); [[leftBtn, 'left'], [rightBtn, 'right'], [gasBtn, 'gas']].forEach(([b, k]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', !!inp[k]); } }); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', len = state.game.log.length; if (state.logLang === lang && state.logLength === len) return;
    state.logLang = lang; state.logLength = len; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('night.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; const vals = Object.assign({}, en.values || {}); if (en.key === 'night.crash') vals.reason = t('night.reason' + (en.values.reason === 'car' ? 'Car' : 'Pylon')); p.textContent = format(t(en.key), vals); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('night.readyTitle'); journeyText.textContent = t('night.readyText'); journeyNext.textContent = t('night.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('night.readyTitle'); journeyText.textContent = t('night.readyText'); journeyNext.textContent = t('night.startRun'); }
    else { journeyTitle.textContent = t('night.lostTitle'); journeyText.textContent = format(t('night.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('night.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); updateButtons(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, n, speed, opts) { const o = opts || {}; for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift === undefined ? 14 : o.lift), life: (o.life || 0.6) * (0.5 + Math.random() * 0.6), maxLife: o.life || 0.6, color, size: (o.size || 2.5) * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 120, W - 120), y: clamp(y, HH + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.45, maxLife: maxLife || 0.45, radius: radius || 12, speed: speed || 130 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 100 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += (r.speed || 130) * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 24 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function crashText(reason) { return reason === 'car' ? t('night.crashCarPopup') : t('night.crashPylonPopup'); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'crash') { burst(W / 2, 520, '#fb7185', 28, 220, { lift: 26, size: 3 }); burst(W / 2, 520, '#fde68a', 14, 160, { lift: 20, size: 2.6 }); ring(W / 2, 520, 'rgba(251, 113, 133, ALPHA)', 0.6, 16, 210); popup(W / 2, 196, crashText(ev.reason), '#fecaca', true, 1.15); state.flashUntil = now + 200; state.flashColor = 'rgba(251, 113, 133, 0.22)'; state.shakeUntil = now + 420; clearInputState(); }
      else if (ev.type === 'recover') { popup(W / 2, 206, t('night.goPopup'), '#a5f3fc', false, 0.85); burst(W / 2, 560, '#7dd3fc', 10, 120, { lift: 18, size: 2.4 }); state.tickFlash = now + 150; }
      else if (ev.type === 'carPassed') { popup(W / 2, 180, format(t('night.passPopup'), { streak: ev.streak }), '#a5f3fc', false, 0.8); ring(W / 2, 520, 'rgba(103, 232, 249, ALPHA)', 0.35, 22, 160); }
      else if (ev.type === 'scoreTick') { state.tickFlash = now + 90; }
      else if (ev.type === 'matchEnd') {
        clearInputState(); syncBest(); burst(W / 2, 360, '#fde047', 26, 220, { lift: 20, size: 2.8 }); burst(W / 2, 360, '#38bdf8', 16, 180, { lift: 16, size: 2.5 });
        state.banner = { title: t('night.lostBanner'), sub: format(t('night.lostBannerSub'), { score: ev.score }), until: now + 1900, lost: true };
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }
  function clearInputState() { keyDirs.clear(); pointerDirs.clear(); gasKeys.clear(); pointerGas.clear(); pulseGasUntil = 0; state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setMove(state.game, { left: false, right: false, gas: false }); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') {
      Core.setMove(g, currentInput()); state.acc += delta; let steps = 0;
      while (state.acc >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev); state.acc -= FIXED_STEP; steps += 1; }
      if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; updateButtons();
    } else state.acc = 0;
    state.hudTimer += delta; if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); updateButtons(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInputState(); const now = performance.now(); state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.acc = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0;
    state.banner = { title: t('night.bannerTitle'), sub: t('night.bannerSub'), until: now + 1500, lost: false };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return; const dir = dirFromKey(event.key); if (dir) { event.preventDefault(); keyDirs.set(key, dir); updateButtons(); return; }
    if (isGasKey(event.key)) { event.preventDefault(); gasKeys.add(event.key === ' ' ? 'Space' : key); updateButtons(); }
  });
  document.addEventListener('keyup', (event) => { const key = keyName(event.key); const dir = dirFromKey(event.key); if (dir) keyDirs.delete(key); if (isGasKey(event.key)) gasKeys.delete(event.key === ' ' ? 'Space' : key); updateButtons(); });
  window.addEventListener('blur', () => { clearInputState(); updateButtons(); });
  function bindDir(btn, dir) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerDirs.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (pointerDirs.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); }
  bindDir(leftBtn, 'left'); bindDir(rightBtn, 'right');
  if (gasBtn) { gasBtn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { gasBtn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerGas.add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (pointerGas.delete(event.pointerId)) updateButtons(); }; gasBtn.addEventListener('pointerup', rel); gasBtn.addEventListener('pointercancel', rel); gasBtn.addEventListener('lostpointercapture', rel); gasBtn.addEventListener('click', (event) => { if (event.detail === 0 && state.game.phase === 'playing') { pulseGasUntil = performance.now() + 600; updateButtons(); } }); }
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.NightGame = { getState: () => state.game, getBest: () => state.best };
})();
