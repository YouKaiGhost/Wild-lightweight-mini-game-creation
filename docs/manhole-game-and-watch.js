(function () {
  const Core = window.ManholeCore; if (!Core) return;
  const canvas = document.getElementById('manhole-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('manhole-journey'), journeyTitle = $('manhole-journey-title'), journeyText = $('manhole-journey-text'), journeyNext = $('manhole-journey-next');
  const logEl = $('manhole-log'), statusDot = $('manhole-status-dot'), statusText = $('manhole-status-text');
  const scoreEl = $('manhole-score'), livesEl = $('manhole-lives'), savedEl = $('manhole-saved'), missedEl = $('manhole-missed'), bestEl = $('manhole-best');
  const coverEl = $('manhole-cover-status'), timeEl = $('manhole-time'), newButton = $('manhole-new');
  const upBtn = $('manhole-btn-up'), downBtn = $('manhole-btn-down');
  const W = Core.W, H = Core.H, HH = Core.HH, LANES = Core.LANES, GAP_X = Core.GAP_X, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-manhole-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.25)', shakeUntil: 0, logLang: null, logLength: -1, logSig: null };
  const keyUp = new Set(), keyDown = new Set(), ptrUp = new Set(), ptrDown = new Set();
  const WALKER_COLORS = ['#f97316', '#22d3ee', '#f472b6', '#a3e635', '#facc15'];
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function upActive() { return keyUp.size > 0 || ptrUp.size > 0; } function downActive() { return keyDown.size > 0 || ptrDown.size > 0; }

  function drawBackdrop(now, g) {
    const bg = ctx.createLinearGradient(0, HH, 0, H); bg.addColorStop(0, '#0f172a'); bg.addColorStop(0.45, '#1e293b'); bg.addColorStop(1, '#0b1120'); ctx.fillStyle = bg; ctx.fillRect(0, HH, W, H - HH);
    // city silhouettes top and bottom
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'; for (let i = 0; i < 10; i += 1) { const bh = 26 + ((i * 37) % 30); ctx.fillRect(i * 78 - 12, H - bh, 68, bh); ctx.fillStyle = `rgba(253, 224, 71, ${0.18 + 0.12 * Math.sin(now / 600 + i)})`; for (let j = 0; j < 3; j += 1) ctx.fillRect(i * 78 - 2 + j * 16, H - bh + 8, 8, 10); ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'; }
    for (let i = 0; i < 26; i += 1) { const sx = (i * 191 + 23) % W, sy = HH + 6 + ((i * 71) % 70); ctx.fillStyle = `rgba(226,232,240,${0.14 + 0.12 * Math.sin(now / 800 + i)})`; ctx.beginPath(); ctx.arc(sx, sy, 1.1, 0, TAU); ctx.fill(); }
    // street lamps
    for (const lx of [32, 688]) { ctx.fillStyle = '#475569'; ctx.fillRect(lx - 2, HH + 12, 4, 540); ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(lx, HH + 14, 6, 0, TAU); ctx.fill(); const gl = ctx.createRadialGradient(lx, HH + 14, 2, lx, HH + 14, 60); gl.addColorStop(0, 'rgba(253,224,71,0.22)'); gl.addColorStop(1, 'rgba(253,224,71,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(lx, HH + 14, 60, 0, TAU); ctx.fill(); }
  }
  function drawLanes(now, g) {
    const c = Core.counts(g);
    for (let i = 0; i < LANES.length; i += 1) {
      const y = LANES[i], top = y - 38, h = 76;
      // walkway slab
      rr(24, top, W - 48, h, 14); const slab = ctx.createLinearGradient(0, top, 0, top + h); slab.addColorStop(0, '#94a3b8'); slab.addColorStop(0.18, '#64748b'); slab.addColorStop(1, '#334155'); ctx.fillStyle = slab; ctx.fill(); ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)'; ctx.lineWidth = 2; ctx.stroke();
      // curb stripes / seams
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)'; ctx.lineWidth = 1.5; for (let x = 60; x < W - 30; x += 58) { ctx.beginPath(); ctx.moveTo(x, top + 5); ctx.lineTo(x, top + h - 5); ctx.stroke(); }
      // lane tag
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)'; rr(34, y - 11, 24, 22, 6); ctx.fill(); ctx.fillStyle = '#e2e8f0'; ctx.font = '900 12px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), 46, y + 1);
      // gap (open manhole)
      const covered = Math.abs(g.coverY - y) <= Core.COVER_HALF; const danger = !covered && c.walkers.some(w => !w.crossed && w.lane === i && Math.abs(w.x - GAP_X) < 190);
      ctx.save(); ctx.fillStyle = '#020617'; rr(GAP_X - 34, y - 28, 68, 56, 8); ctx.fill(); ctx.strokeStyle = danger ? '#fb7185' : 'rgba(148, 163, 184, 0.7)'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = danger ? `rgba(251, 113, 133, ${0.22 + 0.15 * Math.sin(now / 150)})` : 'rgba(251, 191, 36, 0.14)'; rr(GAP_X - 28, y - 22, 56, 44, 6); ctx.fill();
      // hazard stripes inside gap
      ctx.save(); rr(GAP_X - 28, y - 22, 56, 44, 6); ctx.clip(); ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)'; ctx.lineWidth = 4; for (let k = -2; k < 6; k += 1) { ctx.beginPath(); ctx.moveTo(GAP_X - 34 + k * 16, y + 24); ctx.lineTo(GAP_X - 6 + k * 16, y - 24); ctx.stroke(); } ctx.restore(); ctx.restore();
    }
    // cover lid drawn above gap
    const cy = g.coverY; ctx.save(); ctx.shadowColor = '#fde047'; ctx.shadowBlur = 12; const lid = ctx.createRadialGradient(GAP_X - 12, cy - 10, 4, GAP_X, cy, 38); lid.addColorStop(0, '#e2e8f0'); lid.addColorStop(0.5, '#94a3b8'); lid.addColorStop(1, '#475569'); ctx.fillStyle = lid; ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3; rr(GAP_X - 38, cy - 29, 76, 58, 9); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
    // lid pattern
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)'; ctx.lineWidth = 1.5; for (let r = 0; r < 3; r += 1) for (let c2 = 0; c2 < 4; c2 += 1) { ctx.strokeRect(GAP_X - 28 + c2 * 14, cy - 21 + r * 14, 10, 10); }
    ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.arc(GAP_X, cy, 5, 0, TAU); ctx.fill(); ctx.restore();
  }
  function drawWalker(w, now, g) {
    const x = w.x, y = w.y - 4 + Math.sin(now / 130 + w.wobble) * 1.5, col = WALKER_COLORS[(w.id - 1) % WALKER_COLORS.length]; ctx.save(); ctx.translate(x, y);
    // shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.35)'; ctx.beginPath(); ctx.ellipse(0, 26, 16, 5, 0, 0, TAU); ctx.fill();
    // legs
    const step = Math.sin(now / 110 + w.wobble) * 7; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-5, 8); ctx.lineTo(-7 + step * w.dir, 25); ctx.moveTo(5, 8); ctx.lineTo(7 - step * w.dir, 25); ctx.stroke();
    // body
    ctx.fillStyle = col; ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)'; ctx.lineWidth = 2; rr(-12, -22, 24, 34, 9); ctx.fill(); ctx.stroke();
    // arms swinging
    ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(-19, -2 + step * w.dir * 0.5); ctx.moveTo(10, -14); ctx.lineTo(19, -2 - step * w.dir * 0.5); ctx.stroke();
    // head
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -34, 11, 0, TAU); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.stroke(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(4 * w.dir, -35, 1.8, 0, TAU); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, -40, 11, Math.PI, TAU); ctx.fill(); // hair/cap
    // crossed check
    if (w.crossed) { ctx.fillStyle = 'rgba(74, 222, 128, 0.95)'; ctx.beginPath(); ctx.arc(14, -30, 5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#052e16'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(11.5, -30); ctx.lineTo(13.5, -28); ctx.lineTo(17, -32); ctx.stroke(); }
    ctx.restore();
  }
  function drawHeader(g) {
    const c = Core.counts(g); const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#0f172a'); hd.addColorStop(0.55, '#334155'); hd.addColorStop(1, '#1e293b'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#fbbf24'); line.addColorStop(0.5, '#38bdf8'); line.addColorStop(1, '#fde047'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 10; ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('manhole.logo'), 20, 21); ctx.restore(); ctx.fillStyle = 'rgba(147, 197, 253, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('manhole.logoSub'), 21, 43);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('manhole.headerGoal'), { saved: g.saved, lives: g.lives }), 360, 19);
    for (let i = 0; i < 4; i += 1) { rr(360 - 110 + i * 56, 35, 50, 9, 4.5); ctx.fillStyle = i === c.coverLane ? '#fbbf24' : 'rgba(226,232,240,0.16)'; ctx.fill(); }
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fef3c7'; ctx.fillText(format(t('manhole.headerScore'), { score: g.score }), W - 20, 13); ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('manhole.headerLives'), { lives: g.lives }), W - 20, 27); ctx.fillStyle = '#86efac'; ctx.fillText(format(t('manhole.headerSaved'), { saved: g.saved }), W - 20, 41);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.font = `${p.big ? '900 24px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 600, h = 86, x = (W - w) / 2, y = 258; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(10, 14, 28, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(248, 113, 113, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#ef4444' : '#fbbf24'; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now, g); drawLanes(now, g); const c = Core.counts(g); for (const w of c.walkers) drawWalker(w, now, g); drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.45, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function statusMessage() { const g = state.game, c = Core.counts(g); if (g.phase === 'ready') return t('manhole.readyStatus'); if (g.phase === 'lost') return t('manhole.lostStatus'); return format(t('manhole.playingStatus'), { lane: c.coverLane + 1, saved: g.saved, lives: g.lives }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing'; [[upBtn, upActive()], [downBtn, downActive()]].forEach(([b, act]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', playing && act); } }); }
  function renderStats() {
    const g = state.game, c = Core.counts(g); updateButtons(); scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); savedEl.textContent = String(g.saved); missedEl.textContent = String(g.misses); bestEl.textContent = state.best === null ? t('manhole.bestNone') : format(t('manhole.bestLine'), { best: state.best }); coverEl.textContent = format(t('manhole.coverValue'), { lane: c.coverLane + 1 }); coverEl.className = g.phase === 'playing' ? 'is-calm' : ''; timeEl.textContent = `${Math.floor(g.time)}s`;
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', log = state.game.log, len = log.length, last = log[len - 1], sig = lang + '|' + len + '|' + (last ? last.key : ''); if (state.logSig === sig) return; state.logSig = sig; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('manhole.logReady'); logEl.appendChild(p); return; }
    log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('manhole.readyTitle'); journeyText.textContent = t('manhole.readyText'); journeyNext.textContent = t('manhole.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('manhole.readyTitle'); journeyText.textContent = t('manhole.readyText'); journeyNext.textContent = t('manhole.startRun'); }
    else { journeyTitle.textContent = t('manhole.lostTitle'); journeyText.textContent = format(t('manhole.lostText'), { score: g.score, saved: g.saved, best }); journeyNext.textContent = t('manhole.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 140) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 0.55 * (0.5 + Math.random() * 0.6), maxLife: 0.55, color, size: 2.5 * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 100, W - 100), y: clamp(y, HH + 26, H - 26), text, color: color || '#fef08a', life: life || 0.95, maxLife: life || 0.95, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.4, maxLife: maxLife || 0.4, radius: radius || 10, speed: speed || 150 }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 100 * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 150) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'cover') { burst(ev.x, ev.y, '#4ade80', 8, 110); ring(ev.x, ev.y, 'rgba(74, 222, 128, ALPHA)', 0.36, 22, 130); }
      else if (ev.type === 'saved') { const sx = ev.dir === 1 ? W - 86 : 86, sy = LANES[ev.lane]; burst(sx, sy, '#fde047', 14, 160); ring(sx, sy, 'rgba(253, 224, 71, ALPHA)', 0.4, 10, 130); popup(sx, sy - 36, format(t('manhole.savedPopup'), { points: ev.points }), '#fef08a', true, 0.95); }
      else if (ev.type === 'fall') { burst(ev.x, ev.y, '#fb7185', 22, 200); burst(ev.x, ev.y, '#fde68a', 8, 130); popup(ev.x, ev.y - 40, t('manhole.fallPopup'), '#fecaca', true, 1.05); state.flashUntil = now + 220; state.flashColor = 'rgba(251, 113, 133, 0.23)'; state.shakeUntil = now + 320; }
      else if (ev.type === 'matchEnd') { clearInput(); syncBest(); burst(GAP_X, 360, '#fb7185', 28, 220); state.banner = { title: t('manhole.lostBanner'), sub: format(t('manhole.lostBannerSub'), { score: ev.score }), until: now + 1900, lost: true }; renderAll(); window.setTimeout(() => { if (state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { keyUp.clear(); keyDown.clear(); ptrUp.clear(); ptrDown.clear(); state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setMove(state.game, { up: false, down: false }); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') { Core.setMove(g, { up: upActive(), down: downActive() }); state.acc += delta; let steps = 0; while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; } if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; updateButtons(); } else state.acc = 0;
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; state.logSig = null; state.banner = { title: t('manhole.bannerTitle'), sub: t('manhole.bannerSub'), until: now + 1500, lost: false }; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; if (key === 'ArrowUp' || key === 'w') { event.preventDefault(); keyUp.add(key); updateButtons(); return; } if (key === 'ArrowDown' || key === 's') { event.preventDefault(); keyDown.add(key); updateButtons(); }
  });
  document.addEventListener('keyup', (event) => { const key = keyName(event.key); if (key === 'ArrowUp' || key === 'w') keyUp.delete(key); else if (key === 'ArrowDown' || key === 's') keyDown.delete(key); updateButtons(); });
  window.addEventListener('blur', () => { clearInput(); updateButtons(); });
  function bindHold(btn, set) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; set.add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (set.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); btn.addEventListener('click', (event) => { if (event.detail === 0 && state.game.phase === 'playing') { set.add('kbd'); window.setTimeout(() => { set.delete('kbd'); updateButtons(); }, 150); } }); }
  bindHold(upBtn, ptrUp); bindHold(downBtn, ptrDown);
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; state.logSig = null; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.ManholeGame = { getState: () => state.game, getBest: () => state.best };
})();
