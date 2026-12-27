(function () {
  const Core = window.FireCore; if (!Core) return;
  const canvas = document.getElementById('fire-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('fire-journey'), journeyTitle = $('fire-journey-title'), journeyText = $('fire-journey-text'), journeyNext = $('fire-journey-next');
  const logEl = $('fire-log'), statusDot = $('fire-status-dot'), statusText = $('fire-status-text');
  const scoreEl = $('fire-score'), livesEl = $('fire-lives'), savedEl = $('fire-saved'), missedEl = $('fire-missed'), bestEl = $('fire-best');
  const trampEl = $('fire-tramp-status'), timeEl = $('fire-time'), newButton = $('fire-new');
  const leftBtn = $('fire-btn-left'), rightBtn = $('fire-btn-right');
  const W = Core.W, H = Core.H, HH = Core.HH, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-fire-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.25)', shakeUntil: 0, logLang: null, logLength: -1, logSig: null, trampBounceUntil: 0 };
  const keyLeft = new Set(), keyRight = new Set(), ptrLeft = new Set(), ptrRight = new Set();
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function leftActive() { return keyLeft.size > 0 || ptrLeft.size > 0; } function rightActive() { return keyRight.size > 0 || ptrRight.size > 0; }

  function drawScene(now, g) {
    // night sky
    const sky = ctx.createLinearGradient(0, HH, 0, H); sky.addColorStop(0, '#1e1b4b'); sky.addColorStop(0.55, '#7c2d12'); sky.addColorStop(1, '#431407'); ctx.fillStyle = sky; ctx.fillRect(0, HH, W, H - HH);
    for (let i = 0; i < 42; i += 1) { const sx = (i * 173 + 19) % W, sy = HH + 8 + ((i * 83) % 170); ctx.fillStyle = `rgba(226,232,240,${0.2 + 0.25 * Math.sin(now / 650 + i)})`; ctx.beginPath(); ctx.arc(sx, sy, 1.1, 0, TAU); ctx.fill(); }
    // distant buildings
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'; for (let i = 0; i < 8; i += 1) { const bx = 30 + i * 92, bh = 70 + ((i * 47) % 100); ctx.fillRect(bx, 420 - bh, 72, bh + 40); }
    // burning building
    const bx = 70, bw = 580, by = 92, bh = 448; const wall = ctx.createLinearGradient(bx, by, bx + bw, by + bh); wall.addColorStop(0, '#7f1d1d'); wall.addColorStop(0.5, '#991b1b'); wall.addColorStop(1, '#450a0a'); ctx.fillStyle = wall; ctx.fill(); ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 3; ctx.strokeRect(bx, by, bw, bh);
    // brick lines
    ctx.strokeStyle = 'rgba(254, 202, 202, 0.09)'; ctx.lineWidth = 1; for (let y = by + 22; y < by + bh; y += 26) { ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + bw, y); ctx.stroke(); }
    // roof flames
    for (let i = 0; i < 9; i += 1) { const fx = bx + 34 + i * 66, fh = 24 + Math.sin(now / 130 + i * 1.7) * 12; ctx.save(); ctx.globalAlpha = 0.85; ctx.fillStyle = i % 2 ? '#f97316' : '#fbbf24'; ctx.beginPath(); ctx.moveTo(fx - 14, by); ctx.quadraticCurveTo(fx - 10, by - fh * 0.6, fx + Math.sin(now / 180 + i) * 8, by - 18 - fh); ctx.quadraticCurveTo(fx + 15, by - fh * 0.55, fx + 14, by); ctx.closePath(); ctx.fill(); ctx.restore(); }
    // window grid (3 rows) aligned with spawn windows
    for (let row = 0; row < 3; row += 1) for (let c = 0; c < Core.WINDOWS.length; c += 1) { const wx = Core.WINDOWS[c] - 32, wy = 150 + row * 118, ww = 64, wh = 66; rr(wx, wy, ww, wh, 8); ctx.fillStyle = '#0f172a'; ctx.fill(); const burning = (row + c) % 2 === 0; ctx.fillStyle = burning ? 'rgba(251, 146, 60, 0.78)' : 'rgba(56, 189, 248, 0.35)'; rr(wx + 5, wy + 5, ww - 10, wh - 10, 5); ctx.fill(); ctx.strokeStyle = 'rgba(254, 226, 226, 0.55)'; ctx.lineWidth = 2; ctx.strokeRect(wx + 5, wy + 5, ww - 10, wh - 10); ctx.beginPath(); ctx.moveTo(Core.WINDOWS[c], wy + 5); ctx.lineTo(Core.WINDOWS[c], wy + wh - 5); ctx.moveTo(wx + 5, wy + wh / 2); ctx.lineTo(wx + ww - 5, wy + wh / 2); ctx.stroke(); if (burning) { ctx.save(); ctx.globalAlpha = 0.7 + 0.2 * Math.sin(now / 120 + c + row); ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.moveTo(wx + 16, wy + wh - 8); ctx.quadraticCurveTo(wx + 22, wy + 28, wx + 32, wy + wh - 8); ctx.quadraticCurveTo(wx + 44, wy + 22, wx + 48, wy + wh - 8); ctx.closePath(); ctx.fill(); ctx.restore(); } }
    // smoke plumes
    for (let i = 0; i < 7; i += 1) { const t = ((now / 3800 + i / 7) % 1), sx = 120 + i * 82 + Math.sin(now / 600 + i) * 18, sy = by - 20 - t * 80; ctx.fillStyle = `rgba(148, 163, 184, ${0.18 * (1 - t)})`; ctx.beginPath(); ctx.arc(sx, sy, 16 + t * 26, 0, TAU); ctx.fill(); }
    // ground
    const gg = ctx.createLinearGradient(0, Core.GROUND_Y - 8, 0, H); gg.addColorStop(0, '#1f2937'); gg.addColorStop(1, '#0b1120'); ctx.fillStyle = gg; ctx.fillRect(0, Core.GROUND_Y - 4, W, H - Core.GROUND_Y + 4); ctx.fillStyle = 'rgba(251, 191, 36, 0.35)'; ctx.fillRect(0, Core.GROUND_Y - 4, W, 3);
    // fire truck hint / hydrant
    rr(590, 560, 60, 34, 8); ctx.fillStyle = '#b91c1c'; ctx.fill(); ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(614, 558, 6, 0, TAU); ctx.arc(630, 558, 6, 0, TAU); ctx.fill(); ctx.fillStyle = '#38bdf8'; rr(596, 566, 18, 10, 3); ctx.fill();
  }
  function drawJumper(j, now) {
    const x = j.x, y = j.y, flail = Math.sin(now / 70 + j.wobble) * 0.5, gold = j.kind === 'gold'; ctx.save(); ctx.translate(x, y);
    // shadow on ground grows as they fall
    const sy = Core.GROUND_Y - y; ctx.save(); ctx.globalAlpha = 0.18 + Math.max(0, 1 - sy / 350) * 0.22; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(0, sy, 16, 4, 0, 0, TAU); ctx.fill(); ctx.restore();
    // trail
    ctx.strokeStyle = gold ? 'rgba(253, 224, 71, 0.45)' : 'rgba(226, 232, 240, 0.25)'; ctx.lineWidth = 3; ctx.setLineDash([5, 8]); ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(0, -16); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.rotate(flail * 0.25);
    if (gold) { ctx.shadowColor = '#fde047'; ctx.shadowBlur = 16; }
    // legs
    ctx.strokeStyle = gold ? '#b45309' : '#1e3a8a'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(-13, 28 + Math.sin(now / 95 + j.wobble) * 5); ctx.moveTo(6, 12); ctx.lineTo(13, 26 - Math.sin(now / 95 + j.wobble) * 5); ctx.stroke();
    // body
    ctx.fillStyle = gold ? '#facc15' : '#ef4444'; ctx.strokeStyle = gold ? '#fef9c3' : '#fee2e2'; ctx.lineWidth = 2; rr(-13, -16, 26, 30, 9); ctx.fill(); ctx.stroke(); ctx.fillStyle = gold ? '#fef08a' : '#fde68a'; rr(-13, -4, 26, 5, 2); ctx.fill();
    // arms up
    ctx.strokeStyle = gold ? '#f59e0b' : '#ef4444'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-11, -10); ctx.lineTo(-24, -30 - Math.sin(now / 90 + j.wobble) * 7); ctx.moveTo(11, -10); ctx.lineTo(24, -28 + Math.sin(now / 90 + j.wobble) * 7); ctx.stroke(); ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(-24, -31, 5, 0, TAU); ctx.arc(24, -29, 5, 0, TAU); ctx.fill();
    // head
    ctx.shadowBlur = 0; ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -27, 11, 0, TAU); ctx.fill(); ctx.strokeStyle = gold ? '#b45309' : '#7c2d12'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = gold ? '#fbbf24' : '#7c2d12'; ctx.beginPath(); ctx.arc(0, -35, 11.5, Math.PI, TAU); ctx.fill(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-4, -27, 1.8, 0, TAU); ctx.arc(4, -27, 1.8, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, -20, 3.5, 4, 0, 0, TAU); ctx.fill(); // open mouth
    ctx.restore(); ctx.restore();
  }
  function drawTrampoline(g, now) {
    const x = g.trampoline.x, y = Core.TRAMP_Y, bounce = now < state.trampBounceUntil ? Math.sin(((state.trampBounceUntil - now) / 160) * Math.PI) * 12 : 0, active = leftActive() || rightActive();
    // legs/base
    ctx.save(); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 45, y + 10); ctx.lineTo(x - 54, y + 62); ctx.moveTo(x + 45, y + 10); ctx.lineTo(x + 54, y + 62); ctx.stroke(); ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.ellipse(x, y + 64, 66, 8, 0, 0, TAU); ctx.fill();
    // firefighters at ends
    for (const side of [-1, 1]) { const fx = x + side * 74, fy = y + 24; ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(fx, fy - 34, 9, 0, TAU); ctx.fill(); ctx.fillStyle = '#dc2626'; rr(fx - 10, fy - 26, 20, 26, 7); ctx.fill(); ctx.fillStyle = '#fde047'; rr(fx - 12, fy - 28, 24, 5, 2); ctx.fill(); ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(fx - 6 * side, fy - 4); ctx.lineTo(fx - 6 * side, fy + 22); ctx.stroke(); ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(fx - side * 4, fy - 18); ctx.lineTo(x + side * (Core.TRAMP_HALF - 2), y - 2 - bounce); ctx.stroke(); }
    // trampoline mat
    ctx.shadowColor = active ? '#38bdf8' : '#fde047'; ctx.shadowBlur = 12; ctx.fillStyle = '#0ea5e9'; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - Core.TRAMP_HALF, y - bounce); ctx.quadraticCurveTo(x, y + 9 - bounce, x + Core.TRAMP_HALF, y - bounce); ctx.quadraticCurveTo(x, y + 21 - bounce, x - Core.TRAMP_HALF, y - bounce); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
    // perfect zone marker
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(x - 12, y - 12); ctx.lineTo(x + 12, y - 12); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  function drawHeader(g) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#450a0a'); hd.addColorStop(0.55, '#7c2d12'); hd.addColorStop(1, '#1f2937'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#fde047'); line.addColorStop(0.5, '#fb923c'); line.addColorStop(1, '#f87171'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#fb923c'; ctx.shadowBlur = 10; ctx.fillStyle = '#fef3c7'; ctx.font = '900 25px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('fire.logo'), 20, 21); ctx.restore(); ctx.fillStyle = 'rgba(253, 186, 116, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('fire.logoSub'), 21, 43);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('fire.headerGoal'), { saves: g.saves, lives: g.lives }), 360, 19);
    // save gauge: 3 heart/life blocks
    for (let i = 0; i < 3; i += 1) { rr(360 - 75 + i * 52, 35, 46, 9, 4); ctx.fillStyle = i < g.lives ? '#fb7185' : 'rgba(226,232,240,0.16)'; ctx.fill(); }
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fef3c7'; ctx.fillText(format(t('fire.headerScore'), { score: g.score }), W - 20, 13); ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('fire.headerLives'), { lives: g.lives }), W - 20, 27); ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('fire.headerSaved'), { saves: g.saves }), W - 20, 41);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.font = `${p.big ? '900 23px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 600, h = 86, x = (W - w) / 2, y = 258; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(30, 12, 8, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(248, 113, 113, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#ef4444' : '#fbbf24'; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawScene(now, g); for (const j of g.jumpers) drawJumper(j, now); drawTrampoline(g, now); drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.45, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('fire.readyStatus'); if (g.phase === 'lost') return t('fire.lostStatus'); return format(t('fire.playingStatus'), { score: g.score, saves: g.saves, lives: g.lives }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing'; [[leftBtn, leftActive()], [rightBtn, rightActive()]].forEach(([b, act]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', playing && act); } }); }
  function renderStats() {
    const g = state.game; updateButtons(); scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); savedEl.textContent = String(g.saves); missedEl.textContent = String(g.misses); bestEl.textContent = state.best === null ? t('fire.bestNone') : format(t('fire.bestLine'), { best: state.best });
    trampEl.textContent = g.trampoline.x < 250 ? t('fire.trampLeft') : g.trampoline.x > 470 ? t('fire.trampRight') : t('fire.trampCenter'); trampEl.className = g.phase === 'playing' ? 'is-calm' : ''; timeEl.textContent = `${Math.floor(g.time)}s`;
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', log = state.game.log, len = log.length, last = log[len - 1], sig = lang + '|' + len + '|' + (last ? last.key : ''); if (state.logSig === sig) return; state.logSig = sig; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('fire.logReady'); logEl.appendChild(p); return; }
    log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('fire.readyTitle'); journeyText.textContent = t('fire.readyText'); journeyNext.textContent = t('fire.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('fire.readyTitle'); journeyText.textContent = t('fire.readyText'); journeyNext.textContent = t('fire.startRun'); }
    else { journeyTitle.textContent = t('fire.lostTitle'); journeyText.textContent = format(t('fire.lostText'), { score: g.score, saves: g.saves, best }); journeyNext.textContent = t('fire.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 150) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.55 * (0.5 + Math.random() * 0.6), maxLife: 0.55, color, size: 2.5 * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 100, W - 100), y: clamp(y, HH + 26, H - 30), text, color: color || '#fef08a', life: life || 0.95, maxLife: life || 0.95, big: !!big }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.popups.forEach(p => { p.y -= 30 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'catch') { state.trampBounceUntil = now + 160; const gold = ev.kind === 'gold'; const col = gold ? '#fde047' : ev.perfect ? '#fef08a' : '#a5f3fc'; burst(ev.x, ev.y - 12, col, ev.perfect ? 20 : 13, ev.perfect ? 190 : 150); burst(ev.x, ev.y - 12, '#fef3c7', 6, 110); popup(ev.x, ev.y - 46, format(t(ev.perfect ? 'fire.perfectPopup' : 'fire.catchPopup'), { points: ev.points }), col, ev.perfect || gold, 1.0); }
      else if (ev.type === 'miss') { burst(ev.x, ev.y - 10, '#fb7185', 22, 200); burst(ev.x, ev.y - 10, '#fde68a', 8, 130); popup(W / 2, 468, t('fire.missPopup'), '#fecaca', true, 1.0); state.flashUntil = now + 230; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 330; }
      else if (ev.type === 'matchEnd') { syncBest(); burst(360, 520, '#fb7185', 30, 230); state.banner = { title: t('fire.lostBanner'), sub: format(t('fire.lostBannerSub'), { score: ev.score }), until: now + 1900, lost: true }; renderAll(); window.setTimeout(() => { if (state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { keyLeft.clear(); keyRight.clear(); ptrLeft.clear(); ptrRight.clear(); state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setMove(state.game, { left: false, right: false }); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') { Core.setMove(g, { left: leftActive(), right: rightActive() }); state.acc += delta; let steps = 0; while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; } if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; updateButtons(); } else state.acc = 0;
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.trampBounceUntil = 0; state.logLang = null; state.logLength = -1; state.logSig = null; state.banner = { title: t('fire.bannerTitle'), sub: t('fire.bannerSub'), until: now + 1500, lost: false }; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; if (key === 'ArrowLeft' || key === 'a') { event.preventDefault(); keyLeft.add(key); updateButtons(); return; } if (key === 'ArrowRight' || key === 'd') { event.preventDefault(); keyRight.add(key); updateButtons(); }
  });
  document.addEventListener('keyup', (event) => { const key = keyName(event.key); if (key === 'ArrowLeft' || key === 'a') keyLeft.delete(key); else if (key === 'ArrowRight' || key === 'd') keyRight.delete(key); updateButtons(); });
  window.addEventListener('blur', () => { clearInput(); updateButtons(); });
  function bindHold(btn, set) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; set.add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (set.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); btn.addEventListener('click', (event) => { if (event.detail === 0 && state.game.phase === 'playing') { set.add('kbd'); window.setTimeout(() => { set.delete('kbd'); updateButtons(); }, 150); } }); }
  bindHold(leftBtn, ptrLeft); bindHold(rightBtn, ptrRight);
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; state.logSig = null; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.FireGame = { getState: () => state.game, getBest: () => state.best };
})();
