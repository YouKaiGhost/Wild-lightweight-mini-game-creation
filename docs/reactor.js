(function () {
  const Core = window.ReactorCore; if (!Core) return;
  const canvas = document.getElementById('reactor-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('reactor-journey'), journeyTitle = $('reactor-journey-title'), journeyText = $('reactor-journey-text'), journeyNext = $('reactor-journey-next');
  const logEl = $('reactor-log'), statusDot = $('reactor-status-dot'), statusText = $('reactor-status-text');
  const scoreEl = $('reactor-score'), livesEl = $('reactor-lives'), waveEl = $('reactor-wave'), rodsEl = $('reactor-rods-left'), bestEl = $('reactor-best');
  const polarityEl = $('reactor-polarity-status'), coreEl = $('reactor-core-size'), timeEl = $('reactor-time-left'), newButton = $('reactor-new');
  const btns = { up: $('reactor-btn-up'), down: $('reactor-btn-down'), left: $('reactor-btn-left'), right: $('reactor-btn-right') }, polBtn = $('reactor-polarity');
  const W = Core.W, H = Core.H, HH = Core.HH, CX = Core.CX, CY = Core.CY, ARENA = Core.ARENA_R, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-reactor-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.25)', shakeUntil: 0, logLang: null, logLength: -1, polPulseUntil: 0 };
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

  function drawArena(now, g) {
    // outer casing
    ctx.save(); ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 18; ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(CX, CY, ARENA + 10, 0, TAU); ctx.stroke(); ctx.restore(); ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(CX, CY, ARENA + 19, 0, TAU); ctx.stroke();
    // interior
    const field = ctx.createRadialGradient(CX, CY, 30, CX, CY, ARENA); field.addColorStop(0, 'rgba(127, 29, 29, 0.36)'); field.addColorStop(0.35, 'rgba(30, 27, 75, 0.92)'); field.addColorStop(1, 'rgba(8, 20, 40, 0.96)'); ctx.fillStyle = field; ctx.beginPath(); ctx.arc(CX, CY, ARENA, 0, TAU); ctx.fill();
    // rotating grid rings
    ctx.save(); ctx.beginPath(); ctx.arc(CX, CY, ARENA - 2, 0, TAU); ctx.clip();
    for (const r of [78, 132, 196]) { ctx.strokeStyle = 'rgba(56, 189, 248, 0.13)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(CX, CY, r, 0, TAU); ctx.stroke(); }
    for (let i = 0; i < 18; i += 1) { const a = i / 18 * TAU + g.rodAngle * 0.25; ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(CX + Math.cos(a) * 58, CY + Math.sin(a) * 58); ctx.lineTo(CX + Math.cos(a) * ARENA, CY + Math.sin(a) * ARENA); ctx.stroke(); }
    // rod orbit path
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.2)'; ctx.lineWidth = 2; ctx.setLineDash([6, 10]); ctx.beginPath(); ctx.arc(CX, CY, Core.ROD_ORBIT, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    // deadly core
    const pulse = 0.82 + 0.18 * Math.sin(now / 130); const cg = ctx.createRadialGradient(CX - 12, CY - 14, 4, CX, CY, g.coreR); cg.addColorStop(0, '#fef08a'); cg.addColorStop(0.28, '#fb923c'); cg.addColorStop(0.7, '#b91c1c'); cg.addColorStop(1, '#450a0a'); ctx.save(); ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 20 * pulse; ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(CX, CY, g.coreR, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = `rgba(254, 226, 226, ${0.6 + 0.3 * pulse})`; ctx.lineWidth = 3; ctx.stroke();
    // hazard ring
    ctx.save(); ctx.beginPath(); ctx.arc(CX, CY, g.coreR, 0, TAU); ctx.clip(); ctx.strokeStyle = 'rgba(127, 29, 29, 0.55)'; ctx.lineWidth = 7; for (let i = -8; i < 12; i += 1) { ctx.beginPath(); ctx.moveTo(CX - g.coreR + i * 18, CY + g.coreR); ctx.lineTo(CX + i * 18, CY - g.coreR); ctx.stroke(); } ctx.restore(); ctx.restore();
    // warning core label
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(254, 240, 138, 0.9)'; ctx.font = '900 11px "Trebuchet MS", sans-serif'; ctx.fillText(t('reactor.coreTag'), CX, CY + 2); ctx.restore();
    // rods
    const c = Core.counts(g);
    for (const rod of c.rods) { ctx.save(); ctx.translate(rod.x, rod.y); ctx.rotate(rod.angle + Math.PI / 2); if (rod.active) { const fl = rod.flash > 0 ? rod.flash / 0.25 : 0; ctx.shadowColor = '#fde047'; ctx.shadowBlur = 12 + fl * 14; ctx.fillStyle = fl > 0 ? '#fef9c3' : '#facc15'; ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2.2; rr(-7, -19, 14, 38, 7); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill(); } else { ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); rr(-7, -19, 14, 38, 7); ctx.stroke(); ctx.setLineDash([]); } ctx.restore(); }
    // field link
    const p = g.particle; const attract = g.polarity === 'attract'; const col = attract ? '#38bdf8' : '#fb923c'; ctx.save(); ctx.strokeStyle = attract ? 'rgba(56, 189, 248, 0.45)' : 'rgba(251, 146, 60, 0.5)'; ctx.lineWidth = 2; ctx.setLineDash([5, 8]); ctx.lineDashOffset = attract ? -(now / 30) % 13 : (now / 30) % 13; ctx.beginPath(); ctx.moveTo(g.cursor.x, g.cursor.y); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    // cursor emitter
    const cpulse = performance.now() < state.polPulseUntil ? 1 : 0; ctx.save(); ctx.translate(g.cursor.x, g.cursor.y); ctx.shadowColor = col; ctx.shadowBlur = 14 + cpulse * 12; ctx.strokeStyle = col; ctx.fillStyle = attract ? 'rgba(8, 47, 73, 0.85)' : 'rgba(67, 20, 7, 0.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, Core.CURSOR_R, 0, TAU); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0; ctx.beginPath(); ctx.arc(0, 0, Core.CURSOR_R + 6, now / 700, now / 700 + TAU * 0.7); ctx.strokeStyle = col; ctx.globalAlpha = 0.45; ctx.stroke(); ctx.globalAlpha = 1; ctx.fillStyle = '#fefce8'; ctx.font = '900 18px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(attract ? '+' : '−', 0, 1); ctx.restore();
    // particle
    const blink = p.invuln > 0 && Math.floor(now / 80) % 2 === 0; ctx.save(); if (blink) ctx.globalAlpha = 0.45; ctx.shadowColor = '#fde047'; ctx.shadowBlur = 18; const pg = ctx.createRadialGradient(p.x - 3, p.y - 3, 1, p.x, p.y, Core.PARTICLE_R + 4); pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.4, '#fef08a'); pg.addColorStop(1, '#f59e0b'); ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(p.x, p.y, Core.PARTICLE_R + 2, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255, 247, 237, 0.9)'; ctx.beginPath(); ctx.arc(p.x - 2, p.y - 2, 3.2, 0, TAU); ctx.fill(); ctx.restore();
    if (p.invuln > 0) { ctx.save(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(p.x, p.y, 19, now / 240, now / 240 + TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
  }
  function drawHeader(g) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#071827'); hd.addColorStop(0.55, '#0f2a3d'); hd.addColorStop(1, '#06121e'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#22d3ee'); line.addColorStop(0.5, '#fbbf24'); line.addColorStop(1, '#fb7185'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 10; ctx.fillStyle = '#e0f2fe'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('reactor.logo'), 20, 21); ctx.restore(); ctx.fillStyle = 'rgba(253, 186, 116, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('reactor.logoSub'), 21, 43);
    const left = g.rods.filter(r => r.active).length; ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('reactor.headerGoal'), { wave: g.wave, rods: left }), 360, 19);
    const segs = 3, sw = 56, gap = 7, sx0 = 360 - (segs * sw + (segs - 1) * gap) / 2; for (let i = 0; i < segs; i += 1) { rr(sx0 + i * (sw + gap), 34, sw, 9, 4); ctx.fillStyle = i < g.wave - 1 ? '#fbbf24' : i === g.wave - 1 ? (g.phase === 'ready' ? 'rgba(103, 232, 249, 0.45)' : '#22d3ee') : 'rgba(226, 232, 240, 0.14)'; ctx.fill(); }
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fef3c7'; ctx.fillText(format(t('reactor.headerScore'), { score: g.score }), W - 20, 13); ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('reactor.headerLives'), { lives: g.lives }), W - 20, 27); ctx.fillStyle = '#a5f3fc'; ctx.fillText(format(t('reactor.headerWave'), { wave: g.wave }), W - 20, 41);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.font = `${p.big ? '900 24px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 600, h = 86, x = (W - w) / 2, y = 258; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(8, 14, 28, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(251, 113, 133, 0.95)' : state.banner.win ? 'rgba(253, 224, 71, 0.95)' : 'rgba(103, 232, 249, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#fb7185' : state.banner.win ? '#fde047' : '#22d3ee'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, HH, 0, H); bg.addColorStop(0, '#06121e'); bg.addColorStop(0.5, '#0b1c2e'); bg.addColorStop(1, '#050b14'); ctx.fillStyle = bg; ctx.fillRect(0, HH, W, H - HH);
    for (let i = 0; i < 24; i += 1) { const x = (i * 197 + 43) % W, y = HH + 10 + ((i * 139) % (H - HH - 20)); ctx.fillStyle = `rgba(125, 211, 252, ${0.07 + 0.05 * Math.sin(now / 800 + i)})`; ctx.beginPath(); ctx.arc(x, y, 1.4, 0, TAU); ctx.fill(); }
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawArena(now, g); drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.45, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('reactor.readyStatus'); if (g.phase === 'won') return t('reactor.wonStatus'); if (g.phase === 'lost') return t('reactor.lostStatus'); return format(t('reactor.playingStatus'), { wave: g.wave, rods: g.rods.filter(r => r.active).length, lives: g.lives, time: Math.ceil(g.timeLeft) }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing', dirs = activeDirs(); Object.entries(btns).forEach(([k, b]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', playing && dirs[k]); } }); if (polBtn) { polBtn.disabled = !playing; polBtn.classList.toggle('is-active', playing && performance.now() < state.polPulseUntil); } }
  function renderStats() {
    const g = state.game, left = g.rods.filter(r => r.active).length; updateButtons(); scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); waveEl.textContent = `${g.wave} / 3`; rodsEl.textContent = String(left); bestEl.textContent = state.best === null ? t('reactor.bestNone') : format(t('reactor.bestLine'), { best: state.best });
    const attract = g.polarity === 'attract'; polarityEl.textContent = t(attract ? 'reactor.polarityAttract' : 'reactor.polarityRepel'); polarityEl.className = attract ? 'is-calm' : 'is-warn'; coreEl.textContent = format(t('reactor.coreValue'), { r: g.coreR }); timeEl.textContent = `${Math.ceil(g.timeLeft)}s`; timeEl.className = g.timeLeft < 10 && g.phase === 'playing' ? 'is-warn' : '';
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', len = state.game.log.length; if (state.logLang === lang && state.logLength === len) return; state.logLang = lang; state.logLength = len; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('reactor.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('reactor.readyTitle'); journeyText.textContent = t('reactor.readyText'); journeyNext.textContent = t('reactor.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('reactor.readyTitle'); journeyText.textContent = t('reactor.readyText'); journeyNext.textContent = t('reactor.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('reactor.wonTitle'); journeyText.textContent = format(t('reactor.wonText'), { score: g.score, best }); journeyNext.textContent = t('reactor.playAgain'); }
    else { journeyTitle.textContent = t('reactor.lostTitle'); journeyText.textContent = format(t('reactor.lostText'), { score: g.score, best }); journeyNext.textContent = t('reactor.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 140) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 * (0.5 + Math.random() * 0.6), maxLife: 0.5, color, size: 2.5 * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 100, W - 100), y: clamp(y, HH + 26, H - 26), text, color: color || '#fef08a', life: life || 0.95, maxLife: life || 0.95, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.4, maxLife: maxLife || 0.4, radius: radius || 10, speed: speed || 150 }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 40 * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 150) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'rod') { burst(ev.x, ev.y, '#fde047', 20, 200); burst(ev.x, ev.y, '#fef3c7', 8, 140); ring(ev.x, ev.y, 'rgba(253, 224, 71, ALPHA)', 0.42, 12, 160); popup(ev.x, ev.y - 26, format(t('reactor.rodPopup'), { points: ev.points }), '#fef08a', true, 0.95); state.shakeUntil = Math.max(state.shakeUntil, now + 110); }
      else if (ev.type === 'hit') { burst(ev.x, ev.y, '#fb7185', 28, 230); burst(ev.x, ev.y, '#fde68a', 12, 170); ring(CX, CY, 'rgba(251, 113, 133, ALPHA)', 0.6, g.coreR, 220); popup(W / 2, 470, t('reactor.hitPopup'), '#fecaca', true, 1.1); state.flashUntil = now + 240; state.flashColor = 'rgba(251, 113, 133, 0.27)'; state.shakeUntil = now + 360; clearInput(); }
      else if (ev.type === 'respawn') { burst(ev.x, ev.y, '#a5f3fc', 14, 120); ring(ev.x, ev.y, 'rgba(103, 232, 249, ALPHA)', 0.5, 14, 140); }
      else if (ev.type === 'waveClear') { burst(CX, CY, '#fde047', 34, 260); burst(CX, CY, '#22d3ee', 20, 200); popup(CX, 200, format(t('reactor.clearPopup'), { bonus: ev.bonus }), '#fef08a', true, 1.25); state.flashUntil = now + 200; state.flashColor = 'rgba(253, 224, 71, 0.2)'; state.shakeUntil = now + 220; clearInput(); }
      else if (ev.type === 'waveStart') { state.banner = { title: format(t('reactor.waveBanner'), { wave: ev.wave }), sub: format(t('reactor.waveBannerSub'), { rods: ev.rods, core: ev.coreR }), until: now + 1500, lost: false }; state.logLang = null; state.logLength = -1; clearInput(); }
      else if (ev.type === 'matchEnd') { clearInput(); syncBest(); if (ev.won) { burst(CX, CY, '#fde047', 46, 280); burst(CX, CY, '#22d3ee', 28, 220); state.banner = { title: t('reactor.winBanner'), sub: format(t('reactor.winBannerSub'), { score: ev.score }), until: now + 2100, win: true }; state.flashUntil = now + 260; state.flashColor = 'rgba(253, 224, 71, 0.22)'; } else { burst(CX, CY, '#fb7185', 34, 240); state.banner = { title: t('reactor.lostBanner'), sub: format(t('reactor.lostBannerSub'), { score: ev.score }), until: now + 1900, lost: true }; } renderAll(); window.setTimeout(() => { if (state.game.phase !== 'playing') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { keyDirs.clear(); ptrDirs.clear(); state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setMove(state.game, { left: false, right: false, up: false, down: false }); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') {
      Core.setMove(g, activeDirs()); state.acc += delta; let steps = 0;
      while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; }
      if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; updateButtons();
    } else state.acc = 0;
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; state.polPulseUntil = 0; state.banner = { title: t('reactor.bannerTitle'), sub: t('reactor.bannerSub'), until: now + 1500, lost: false }; renderAll(); const p = state.game.pendingEvents.splice(0); if (p.length) handleEvents(p); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doPolarity() { if (state.game.phase !== 'playing') return; if (Core.togglePolarity(state.game)) { state.polPulseUntil = performance.now() + 240; renderStats(); } }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; let dir = null; if (key === 'ArrowLeft' || key === 'a') dir = 'left'; else if (key === 'ArrowRight' || key === 'd') dir = 'right'; else if (key === 'ArrowUp' || key === 'w') dir = 'up'; else if (key === 'ArrowDown' || key === 's') dir = 'down';
    if (dir) { event.preventDefault(); keyDirs.set(key, dir); updateButtons(); return; }
    if (key === ' ' || key === 'x' || key === 'k') { event.preventDefault(); if (!event.repeat) doPolarity(); }
  });
  document.addEventListener('keyup', (event) => { keyDirs.delete(keyName(event.key)); updateButtons(); });
  window.addEventListener('blur', () => { clearInput(); updateButtons(); });
  Object.entries(btns).forEach(([dir, btn]) => { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; ptrDirs.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (ptrDirs.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); });
  if (polBtn) { polBtn.addEventListener('pointerdown', (event) => { event.preventDefault(); doPolarity(); }); polBtn.addEventListener('click', (event) => { if (event.detail === 0) doPolarity(); }); }
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.ReactorGame = { getState: () => state.game, getBest: () => state.best };
})();
