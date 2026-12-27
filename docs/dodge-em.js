(function () {
  const Core = window.DodgeEmCore; if (!Core) return;
  const canvas = document.getElementById('dodge-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('dodge-journey'), journeyTitle = $('dodge-journey-title'), journeyText = $('dodge-journey-text'), journeyNext = $('dodge-journey-next');
  const logEl = $('dodge-log'), statusDot = $('dodge-status-dot'), statusText = $('dodge-status-text');
  const scoreEl = $('dodge-score'), turnsEl = $('dodge-turns'), dotsEl = $('dodge-dots'), setsEl = $('dodge-sets');
  const gapEl = $('dodge-gap-status'), speedEl = $('dodge-speed-status'), rivalsEl = $('dodge-rivals'), bestEl = $('dodge-best'), newButton = $('dodge-new');
  const inBtn = $('dodge-btn-in'), outBtn = $('dodge-btn-out'), gasBtn = $('dodge-gas');
  const W = Core.W, H = Core.H, HH = Core.HEADER_H, CX = Core.CENTER_X, CY = Core.CENTER_Y;
  const TAU = Math.PI * 2, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-dodge-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hudTimer: 0, particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1 };
  const held = { inward: false, outward: false, gas: false }, pointer = { inward: new Set(), outward: new Set(), gas: new Set() }; let pulseGasUntil = 0, tapDir = null, tapDirUntil = 0;
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function dirAction(raw) { const k = keyName(raw); if (k === 'ArrowUp' || k === 'w') return 'inward'; if (k === 'ArrowDown' || k === 's') return 'outward'; return null; }
  function isGasKey(raw) { const k = keyName(raw); return k === ' ' || k === 'x' || k === 'Shift' || k === 'ArrowRight' || k === 'd'; }
  function currentInput() { const now = performance.now(); return { inward: held.inward || pointer.inward.size > 0 || (tapDir === 'inward' && now < tapDirUntil), outward: held.outward || pointer.outward.size > 0 || (tapDir === 'outward' && now < tapDirUntil), gas: held.gas || pointer.gas.size > 0 || now < pulseGasUntil }; }
  function shapePoint(h, pos) { const a = -((Core.mod(pos, Core.LAP) / Core.LAP) * TAU), c = Math.cos(a), s = Math.sin(a), e = 0.5; return { x: CX + Math.sign(c) * Math.pow(Math.abs(c), e) * h, y: CY + Math.sign(s) * Math.pow(Math.abs(s), e) * h }; }
  function shapePath(h) { ctx.beginPath(); for (let i = 0; i <= 120; i += 1) { const p = shapePoint(h, (i / 120) * Core.LAP); if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); } ctx.closePath(); }
  function drawBackground(now) {
    const bg = ctx.createLinearGradient(0, HH, 0, H); bg.addColorStop(0, '#07131c'); bg.addColorStop(0.5, '#0b1e2b'); bg.addColorStop(1, '#071019'); ctx.fillStyle = bg; ctx.fillRect(0, HH, W, H - HH);
    // grass texture + distant lights
    for (let i = 0; i < 70; i += 1) { const x = (i * 113 + 29) % W, y = HH + 8 + ((i * 79 + 11) % (H - HH - 16)); ctx.fillStyle = `rgba(74, 222, 128, ${0.04 + (i % 3) * 0.03})`; ctx.beginPath(); ctx.arc(x, y, 1.2 + (i % 2), 0, TAU); ctx.fill(); }
    // outer road shoulders
    shapePath(248); ctx.fillStyle = 'rgba(2, 6, 23, 0.55)'; ctx.fill();
    shapePath(240); const road = ctx.createLinearGradient(CX - 240, CY - 240, CX + 240, CY + 240); road.addColorStop(0, '#1b2437'); road.addColorStop(0.5, '#111a2b'); road.addColorStop(1, '#1e293b'); ctx.fillStyle = road; ctx.fill(); ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)'; ctx.lineWidth = 2.5; ctx.stroke();
    // lane divider rings
    for (let l = 0; l < 4; l += 1) { shapePath(Core.LANE_HALF[l]); ctx.strokeStyle = 'rgba(148, 163, 184, 0.10)'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 9]); ctx.stroke(); ctx.setLineDash([]); }
    // infield
    shapePath(78); const grass = ctx.createLinearGradient(0, CY - 78, 0, CY + 78); grass.addColorStop(0, '#123a2b'); grass.addColorStop(1, '#0a221b'); ctx.fillStyle = grass; ctx.fill(); ctx.strokeStyle = 'rgba(74, 222, 128, 0.35)'; ctx.lineWidth = 2; ctx.stroke();
    // gap connectors at pos 0, 20, 40, 60
    for (const gp of [0, 20, 40, 60]) {
      const a = Core.segmentPoint(0, gp), b = Core.segmentPoint(3, gp); const gl = ctx.createLinearGradient(a.x, a.y, b.x, b.y); gl.addColorStop(0, 'rgba(56, 189, 248, 0.35)'); gl.addColorStop(0.5, 'rgba(253, 224, 71, 0.55)'); gl.addColorStop(1, 'rgba(56, 189, 248, 0.35)'); ctx.strokeStyle = gl; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
      for (let l = 0; l < 4; l += 1) { const p = Core.segmentPoint(l, gp); ctx.fillStyle = 'rgba(253, 224, 71, 0.5)'; ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, TAU); ctx.fill(); }
    }
  }
  function drawDots(g, now) {
    for (let l = 0; l < 4; l += 1) for (let k = 0; k < 20; k += 1) { if (!g.dots[l][k]) continue; const p = Core.segmentPoint(l, k * 4 + 2); const pulse = 0.82 + 0.18 * Math.sin(now / 380 + l + k); ctx.save(); ctx.fillStyle = '#fef3c7'; ctx.shadowColor = '#fde68a'; ctx.shadowBlur = 5; ctx.beginPath(); ctx.arc(p.x, p.y, 2.7 * pulse, 0, TAU); ctx.fill(); ctx.restore(); }
  }
  function drawCar(lane, pos, cols, isPlayer, scale, blink) {
    const p = Core.segmentPoint(lane, pos), q = Core.segmentPoint(lane, pos + 0.4), ang = Math.atan2(q.y - p.y, q.x - p.x);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang); if (blink) ctx.globalAlpha = 0.5; ctx.scale(scale || 1, scale || 1);
    const gl = ctx.createRadialGradient(0, 0, 2, 0, 0, 28); gl.addColorStop(0, cols.glow); gl.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 28, 0, TAU); ctx.fill();
    // wheels
    ctx.fillStyle = '#020617'; rr(-10, -9, 7, 4, 2); ctx.fill(); rr(-10, 5, 7, 4, 2); ctx.fill(); rr(4, -9, 7, 4, 2); ctx.fill(); rr(4, 5, 7, 4, 2); ctx.fill();
    // body
    const bg = ctx.createLinearGradient(0, -7, 0, 7); bg.addColorStop(0, cols.light); bg.addColorStop(0.5, cols.base); bg.addColorStop(1, cols.dark); rr(-13, -6.5, 26, 13, 4.5); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = '#020617'; ctx.lineWidth = 1.6; ctx.stroke();
    // stripe + windshield
    ctx.fillStyle = cols.stripe; ctx.fillRect(-11, -1.4, 22, 2.8); ctx.fillStyle = 'rgba(224, 242, 254, 0.8)'; rr(1, -4.5, 5, 9, 1.5); ctx.fill(); ctx.fillStyle = 'rgba(15, 23, 42, 0.75)'; rr(-8, -4.2, 4, 8.4, 1.4); ctx.fill();
    // lights
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(12, -4.2, 1.7, 0, TAU); ctx.arc(12, 4.2, 1.7, 0, TAU); ctx.fill(); ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(-12.5, -4.2, 1.5, 0, TAU); ctx.arc(-12.5, 4.2, 1.5, 0, TAU); ctx.fill();
    if (isPlayer) { ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function drawCenter(g) {
    const open = Core.counts(g).gapOpen;
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef08a'; ctx.font = '900 16px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.shadowColor = '#fde047'; ctx.shadowBlur = 10; ctx.fillText(t('dodge.logo'), CX, CY - 22); ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(253, 186, 116, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('dodge.centerSub'), CX, CY - 4);
    const label = open ? t('dodge.gapOpen') : t('dodge.gapClosed'); ctx.fillStyle = open ? '#fde047' : 'rgba(148, 163, 184, 0.65)'; ctx.font = '900 10px "Trebuchet MS", sans-serif'; ctx.fillText(label, CX, CY + 18);
    ctx.fillStyle = g.player.gas ? '#fb923c' : '#7dd3fc'; ctx.font = '900 9px "Trebuchet MS", sans-serif'; ctx.fillText(g.player.gas ? t('dodge.speedGas') : t('dodge.speedCruise'), CX, CY + 36);
    if (open) { ctx.strokeStyle = `rgba(253, 224, 71, ${0.5 + 0.3 * Math.sin(performance.now() / 130)})`; ctx.lineWidth = 2.5; shapePath(78); ctx.stroke(); }
    ctx.restore();
  }
  function drawHeader(g) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#081426'); hd.addColorStop(0.55, '#1e1b4b'); hd.addColorStop(1, '#07101e'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH);
    const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#fde047'); line.addColorStop(0.5, '#fb923c'); line.addColorStop(1, '#38bdf8'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.save(); ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 12; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('dodge.logo'), 20, 21); ctx.restore();
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(125, 211, 252, 0.92)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('dodge.logoSub'), 21, 43);
    const bx = 252, bw = 232, by = 39, bh = 10, ratio = clamp(1 - g.dotsLeft / Core.TOTAL_DOTS, 0, 1);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.92)'; ctx.font = '800 9px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('dodge.headerGoal'), { sets: g.setsCleared, max: Core.MAX_SETS, left: g.dotsLeft }), bx, 26);
    rr(bx, by, bw, bh, 5); ctx.fillStyle = 'rgba(226, 232, 240, 0.14)'; ctx.fill();
    if (ratio > 0) { rr(bx, by, Math.max(5, bw * ratio), bh, 5); const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, '#38bdf8'); pg.addColorStop(1, '#fde047'); ctx.fillStyle = pg; ctx.fill(); }
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('dodge.headerScore'), { score: g.score }), W - 20, 12);
    ctx.fillStyle = '#fbcfe8'; ctx.fillText(format(t('dodge.headerTurns'), { turns: g.turns }), W - 20, 26);
    ctx.fillStyle = '#a5f3fc'; ctx.fillText(format(t('dodge.headerSets'), { sets: g.setsCleared, max: Core.MAX_SETS }), W - 20, 40);
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 600, h = 86, x = (W - w) / 2, y = 260;
    rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(6, 12, 26, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(251, 113, 133, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#fb7185' : '#fde047'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0;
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
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(now); drawDots(g, now); drawCenter(g);
    g.cars.forEach((c, i) => drawCar(c.lane, c.pos, i === 0 ? { light: '#bae6fd', base: '#38bdf8', dark: '#0369a1', glow: 'rgba(56, 189, 248, 0.35)', stripe: '#f8fafc' } : { light: '#f5d0fe', base: '#c084fc', dark: '#7e22ce', glow: 'rgba(192, 132, 252, 0.35)', stripe: '#fef08a' }, false, 1, false));
    const blink = (g.player.invuln || 0) > 0 && Math.floor(now / 80) % 2 === 0;
    drawCar(g.player.lane, g.player.pos, { light: '#fecaca', base: '#ef4444', dark: '#991b1b', glow: 'rgba(248, 113, 113, 0.4)', stripe: '#fef08a' }, true, 1.15, blink);
    drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.5, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('dodge.readyStatus');
    if (g.phase === 'lost') return t('dodge.lostStatus');
    return format(t('dodge.playingStatus'), { turns: g.turns, score: g.score, sets: g.setsCleared, max: Core.MAX_SETS, left: g.dotsLeft });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, co = Core.counts(g);
    scoreEl.textContent = String(g.score); turnsEl.textContent = String(g.turns); dotsEl.textContent = String(g.dotsLeft); setsEl.textContent = `${g.setsCleared} / ${Core.MAX_SETS}`;
    gapEl.textContent = t(co.gapOpen ? 'dodge.gapOpen' : 'dodge.gapClosed'); gapEl.className = co.gapOpen ? 'is-open' : '';
    speedEl.textContent = t(g.player.gas ? 'dodge.speedGas' : 'dodge.speedCruise'); speedEl.className = g.player.gas ? 'is-gas' : '';
    rivalsEl.textContent = String(g.cars.length);
    bestEl.textContent = state.best === null ? t('dodge.bestNone') : format(t('dodge.bestLine'), { best: state.best });
  }
  function updateButtons() { const playing = state.game.phase === 'playing', inp = currentInput(); [[inBtn, 'inward'], [outBtn, 'outward'], [gasBtn, 'gas']].forEach(([b, k]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', inp[k]); } }); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', len = state.game.log.length; if (state.logLang === lang && state.logLength === len) return;
    state.logLang = lang; state.logLength = len; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('dodge.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('dodge.readyTitle'); journeyText.textContent = t('dodge.readyText'); journeyNext.textContent = t('dodge.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('dodge.readyTitle'); journeyText.textContent = t('dodge.readyText'); journeyNext.textContent = t('dodge.startRun'); }
    else { journeyTitle.textContent = t('dodge.lostTitle'); journeyText.textContent = format(t('dodge.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('dodge.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); updateButtons(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, n, speed, opts) { const o = opts || {}; for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift === undefined ? 14 : o.lift), life: (o.life || 0.6) * (0.5 + Math.random() * 0.6), maxLife: o.life || 0.6, color, size: (o.size || 2.5) * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 120, W - 120), y: clamp(y, HH + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.45, maxLife: maxLife || 0.45, radius: radius || 12, speed: speed || 130 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 100 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += (r.speed || 130) * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 24 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'dot') { if (ev.index % 4 === 0) { const p = Core.segmentPoint(ev.lane, ev.index * 4 + 2); burst(p.x, p.y, '#fef3c7', 3, 55, { lift: 4, size: 1.8, life: 0.3 }); } }
      else if (ev.type === 'setClear') { const p = Core.segmentPoint(g.player.lane, g.player.pos); burst(p.x, p.y, '#fde047', 22, 190, { lift: 18, size: 2.8 }); burst(p.x, p.y, '#38bdf8', 12, 150, { lift: 12, size: 2.4 }); ring(p.x, p.y, 'rgba(253, 224, 71, ALPHA)', 0.5, 14, 160); popup(W / 2, 176, format(t('dodge.setPopup'), { bonus: ev.bonus }), '#fef08a', true, 1.15); state.flashUntil = now + 120; state.flashColor = 'rgba(254, 240, 138, 0.18)'; }
      else if (ev.type === 'extraCar') { popup(W / 2, 202, t('dodge.extraPopup'), '#f0abfc', true, 1.2); }
      else if (ev.type === 'crash') { burst(ev.x, ev.y, '#fb7185', 26, 220, { lift: 16, size: 3 }); burst(ev.x, ev.y, '#fde68a', 12, 160, { lift: 12 }); ring(ev.x, ev.y, 'rgba(251, 113, 133, ALPHA)', 0.6, 16, 190); popup(W / 2, 196, t('dodge.crashPopup'), '#fecaca', true, 1.15); state.flashUntil = now + 240; state.flashColor = 'rgba(251, 113, 133, 0.26)'; state.shakeUntil = now + 340; clearInputState(); }
      else if (ev.type === 'heatEnd') { popup(W / 2, 224, format(t('dodge.heatPopup'), { turns: ev.turns }), '#fde68a', false, 1.15); }
      else if (ev.type === 'restart') { burst(ev.x, ev.y, '#a5f3fc', 12, 110, { lift: 10 }); ring(ev.x, ev.y, 'rgba(103, 232, 249, ALPHA)', 0.55, 14, 140); }
      else if (ev.type === 'matchEnd') {
        clearInputState(); syncBest(); burst(W / 2, 320, '#fb7185', 32, 230, { lift: 20, size: 2.8 }); burst(W / 2, 320, '#fde68a', 18, 180, { lift: 14, size: 2.4 });
        state.banner = { title: t('dodge.lostBanner'), sub: format(t('dodge.lostBannerSub'), { score: ev.score }), until: now + 1800, lost: true };
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }
  function clearInputState() { held.inward = false; held.outward = false; held.gas = false; pointer.inward.clear(); pointer.outward.clear(); pointer.gas.clear(); pulseGasUntil = 0; tapDir = null; tapDirUntil = 0; state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setMove(state.game, { inward: false, outward: false, gas: false }); }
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
    state.banner = { title: t('dodge.bannerTitle'), sub: t('dodge.bannerSub'), until: now + 1500, lost: false };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return; const act = dirAction(event.key); if (act) { event.preventDefault(); held[act] = true; tapDir = act; tapDirUntil = performance.now() + 100; updateButtons(); return; }
    if (isGasKey(event.key)) { event.preventDefault(); held.gas = true; updateButtons(); }
  });
  document.addEventListener('keyup', (event) => { const act = dirAction(event.key); if (act) held[act] = false; if (isGasKey(event.key)) held.gas = false; updateButtons(); });
  window.addEventListener('blur', () => { clearInputState(); updateButtons(); });
  function bindHold(btn, key) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointer[key].add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (pointer[key].delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); if (key === 'gas') btn.addEventListener('click', (event) => { if (event.detail === 0 && state.game.phase === 'playing') { pulseGasUntil = performance.now() + 600; updateButtons(); } }); }
  bindHold(inBtn, 'inward'); bindHold(outBtn, 'outward'); bindHold(gasBtn, 'gas');
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.DodgeGame = { getState: () => state.game, getBest: () => state.best };
})();
