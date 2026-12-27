(function () {
  const Core = window.VideoPinballCore; if (!Core) return;
  const canvas = document.getElementById('pinball-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('pinball-journey'), journeyTitle = $('pinball-journey-title'), journeyText = $('pinball-journey-text'), journeyNext = $('pinball-journey-next');
  const logEl = $('pinball-log'), statusDot = $('pinball-status-dot'), statusText = $('pinball-status-text');
  const scoreEl = $('pinball-score'), livesEl = $('pinball-lives'), targetsEl = $('pinball-targets'), bestEl = $('pinball-best');
  const flipperEl = $('pinball-flipper-status'), ballEl = $('pinball-ball-status'), leftTargetsEl = $('pinball-targets-left'), newButton = $('pinball-new');
  const launchBtn = $('pinball-launch'), leftBtn = $('pinball-btn-left'), rightBtn = $('pinball-btn-right');
  const W = Core.W, H = Core.H, HH = Core.HH, T = Core.TABLE, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-video-pinball-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.25)', shakeUntil: 0, logLang: null, logLength: -1, laneFlash: {} };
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

  function drawTable(now, g) {
    // outer cabinet
    rr(T.x - 18, T.y - 16, T.w + 36, T.h + 26, 30); const cab = ctx.createLinearGradient(0, T.y - 16, 0, T.y + T.h + 10); cab.addColorStop(0, '#3b0764'); cab.addColorStop(0.5, '#1e1b4b'); cab.addColorStop(1, '#0f172a'); ctx.fillStyle = cab; ctx.fill(); ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 3; ctx.shadowColor = '#a855f7'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0;
    rr(T.x, T.y, T.w, T.h, 24); const field = ctx.createLinearGradient(T.x, T.y, T.x + T.w, T.y + T.h); field.addColorStop(0, '#09132b'); field.addColorStop(0.45, '#111c44'); field.addColorStop(1, '#0b1029'); ctx.fillStyle = field; ctx.fill();
    ctx.save(); rr(T.x, T.y, T.w, T.h, 24); ctx.clip();
    // decorative playfield art
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)'; ctx.lineWidth = 2; for (let i = 0; i < 7; i += 1) { ctx.beginPath(); ctx.arc(360, 560, 80 + i * 58, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); }
    const topGlow = ctx.createLinearGradient(0, T.y, 0, T.y + 150); topGlow.addColorStop(0, 'rgba(168, 85, 247, 0.28)'); topGlow.addColorStop(1, 'rgba(168, 85, 247, 0)'); ctx.fillStyle = topGlow; ctx.fillRect(T.x, T.y, T.w, 150);
    ctx.save(); ctx.globalAlpha = 0.22; ctx.textAlign = 'center'; ctx.fillStyle = '#c4b5fd'; ctx.font = '900 46px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('pinball.logo'), 360, 372); ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(t('pinball.logoSub'), 360, 396); ctx.restore();
    // launch lane rail visual
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(571, 330); ctx.lineTo(571, 610); ctx.stroke(); rr(579, 420, 36, 188, 16); ctx.fillStyle = 'rgba(30, 41, 59, 0.5)'; ctx.fill(); ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)'; ctx.lineWidth = 2; ctx.stroke();
    // guides
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)'; ctx.lineWidth = 8; ctx.lineCap = 'round'; for (const gd of Core.GUIDES) { ctx.beginPath(); ctx.moveTo(gd.ax, gd.ay); ctx.lineTo(gd.bx, gd.by); ctx.stroke(); ctx.strokeStyle = 'rgba(224, 242, 254, 0.35)'; ctx.lineWidth = 2; ctx.stroke(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)'; ctx.lineWidth = 8; }
    // slingshot posts near bottom for visual interest
    for (const [px, py, col] of [[188, 465, '#f472b6'], [532, 465, '#f472b6']]) { ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(px, py, 11, 0, TAU); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); }
    // drop targets
    for (const tg of g.targets) { const down = tg.down; ctx.save(); rr(tg.x, tg.y, tg.w, tg.h, 4); if (down) { ctx.fillStyle = 'rgba(15, 23, 42, 0.8)'; ctx.fill(); ctx.strokeStyle = 'rgba(100, 116, 139, 0.5)'; ctx.lineWidth = 1.5; ctx.stroke(); } else { ctx.shadowColor = '#fde047'; ctx.shadowBlur = 10 + 4 * Math.sin(now / 150 + tg.id); ctx.fillStyle = '#facc15'; ctx.fill(); ctx.strokeStyle = '#fef9c3'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = '#78350f'; ctx.font = '900 8px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('★', tg.x + tg.w / 2, tg.y + tg.h / 2 + 1); } ctx.restore(); }
    // bumpers
    for (const b of g.bumpers) { const pulse = b.flash > 0 ? b.flash / 0.18 : 0; const glowCol = b.id === 1 ? '#22d3ee' : b.id === 2 ? '#fb7185' : '#fbbf24'; ctx.save(); ctx.shadowColor = glowCol; ctx.shadowBlur = 12 + pulse * 22; const rg = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.35, 2, b.x, b.y, b.r); rg.addColorStop(0, '#f8fafc'); rg.addColorStop(0.28, glowCol); rg.addColorStop(1, '#1e1b4b'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.52, 0, TAU); ctx.stroke(); ctx.fillStyle = '#fefce8'; ctx.beginPath(); ctx.arc(b.x, b.y, 4 + pulse * 3, 0, TAU); ctx.fill(); ctx.restore(); }
    // flippers
    for (const [side, def] of [['left', Core.FLIPPERS.left], ['right', Core.FLIPPERS.right]]) { const f = g.flippers[side], active = side === 'left' ? leftActive() : rightActive(); const ex = def.px + Math.cos(f.angle) * Core.FLIPPER_LEN, ey = def.py + Math.sin(f.angle) * Core.FLIPPER_LEN; ctx.save(); ctx.lineCap = 'round'; ctx.shadowColor = active ? '#fde047' : '#f472b6'; ctx.shadowBlur = active ? 18 : 8; ctx.strokeStyle = active ? '#fef08a' : '#fb7185'; ctx.lineWidth = 18; ctx.beginPath(); ctx.moveTo(def.px, def.py); ctx.lineTo(ex, ey); ctx.stroke(); ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255, 247, 237, 0.72)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(def.px, def.py); ctx.lineTo(ex, ey); ctx.stroke(); ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(def.px, def.py, 7, 0, TAU); ctx.fill(); ctx.restore(); }
    // plunger glow / waiting hint
    if (g.ball.waiting) { const pulse = 0.55 + 0.45 * Math.sin(now / 170); ctx.save(); ctx.globalAlpha = 0.9; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = `rgba(253, 224, 71, ${0.55 + pulse * 0.4})`; ctx.font = '900 15px "Trebuchet MS", sans-serif'; ctx.fillText(t('pinball.launchHint'), 360, 492); ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(360, 545); ctx.lineTo(360, 512); ctx.moveTo(350, 523); ctx.lineTo(360, 512); ctx.lineTo(370, 523); ctx.stroke(); ctx.restore(); }
    // spring under ball
    if (g.ball.waiting) { ctx.save(); ctx.strokeStyle = 'rgba(203, 213, 225, 0.7)'; ctx.lineWidth = 3; for (let i = 0; i < 4; i += 1) { ctx.beginPath(); ctx.moveTo(352, 578 + i * 7); ctx.lineTo(368, 582 + i * 7); ctx.stroke(); } ctx.restore(); }
    // ball
    const b = g.ball; ctx.save(); ctx.shadowColor = '#e0f2fe'; ctx.shadowBlur = 14; const bg = ctx.createRadialGradient(b.x - 4, b.y - 4, 1, b.x, b.y, Core.BALL_R); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.35, '#cbd5e1'); bg.addColorStop(0.8, '#64748b'); bg.addColorStop(1, '#1e293b'); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(b.x, b.y, Core.BALL_R, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(248, 250, 252, 0.7)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
    ctx.restore();
    // inner rim
    rr(T.x, T.y, T.w, T.h, 24); ctx.strokeStyle = 'rgba(196, 181, 253, 0.55)'; ctx.lineWidth = 2; ctx.stroke();
  }
  function drawHeader(g) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#2e1065'); hd.addColorStop(0.55, '#4c1d95'); hd.addColorStop(1, '#1e1b4b'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#22d3ee'); line.addColorStop(0.5, '#f472b6'); line.addColorStop(1, '#fde047'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#f472b6'; ctx.shadowBlur = 12; ctx.fillStyle = '#fdf4ff'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('pinball.logo'), 20, 21); ctx.restore(); ctx.fillStyle = 'rgba(125, 211, 252, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('pinball.logoSub'), 21, 43);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('pinball.headerGoal'), { down: g.targets.filter(x => x.down).length, lives: g.lives }), 360, 20);
    const segs = 4, sw = 42, sx0 = 360 - (segs * sw + (segs - 1) * 6) / 2; for (let i = 0; i < segs; i += 1) { rr(sx0 + i * (sw + 6), 38, sw, 8, 4); ctx.fillStyle = g.targets[i].down ? '#fde047' : 'rgba(226, 232, 240, 0.2)'; ctx.fill(); }
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fef3c7'; ctx.fillText(format(t('pinball.headerScore'), { score: g.score }), W - 20, 13); ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('pinball.headerLives'), { lives: g.lives }), W - 20, 27); ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('pinball.headerTargets'), { down: g.targets.filter(x => x.down).length }), W - 20, 41);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.font = `${p.big ? '900 24px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 600, h = 86, x = (W - w) / 2, y = 268; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(15, 10, 36, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(248, 113, 113, 0.95)' : 'rgba(244, 114, 182, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#ef4444' : '#e879f9'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, HH, 0, H); bg.addColorStop(0, '#090b1c'); bg.addColorStop(0.5, '#11102e'); bg.addColorStop(1, '#080812'); ctx.fillStyle = bg; ctx.fillRect(0, HH, W, H - HH);
    // star sparkle dust
    for (let i = 0; i < 26; i += 1) { const x = (i * 197 + 53) % W, y = HH + 8 + ((i * 131) % (H - HH - 16)); ctx.fillStyle = `rgba(196, 181, 253, ${0.08 + 0.08 * Math.sin(now / 700 + i)})`; ctx.beginPath(); ctx.arc(x, y, 1.5, 0, TAU); ctx.fill(); }
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawTable(now, g); drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.45, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function flipperText() { const l = leftActive(), r = rightActive(); return l && r ? t('pinball.flipperBoth') : l ? t('pinball.flipperLeft') : r ? t('pinball.flipperRight') : t('pinball.flipperRest'); }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('pinball.readyStatus'); if (g.phase === 'lost') return t('pinball.lostStatus'); if (g.ball.waiting) return t('pinball.waitingStatus'); return format(t('pinball.playingStatus'), { score: g.score, lives: g.lives, down: g.targets.filter(x => x.down).length }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const g = state.game, playing = g.phase === 'playing'; if (launchBtn) { launchBtn.disabled = !playing || !g.ball.waiting; launchBtn.classList.toggle('is-active', playing && !g.ball.waiting && performance.now() - (state.launchFlash || 0) < 160); } if (leftBtn) { leftBtn.disabled = !playing; leftBtn.classList.toggle('is-active', leftActive()); } if (rightBtn) { rightBtn.disabled = !playing; rightBtn.classList.toggle('is-active', rightActive()); } }
  function renderStats() {
    const g = state.game; updateButtons(); const down = g.targets.filter(x => x.down).length; scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); targetsEl.textContent = `${down} / 4`; bestEl.textContent = state.best === null ? t('pinball.bestNone') : format(t('pinball.bestLine'), { best: state.best });
    flipperEl.textContent = flipperText(); flipperEl.className = leftActive() || rightActive() ? 'is-calm' : ''; ballEl.textContent = t(g.ball.waiting ? 'pinball.ballReady' : 'pinball.ballPlay'); ballEl.className = g.ball.waiting ? '' : 'is-calm'; leftTargetsEl.textContent = String(4 - down); leftTargetsEl.className = down === 4 ? 'is-calm' : '';
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', len = state.game.log.length; if (state.logLang === lang && state.logLength === len) return; state.logLang = lang; state.logLength = len; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('pinball.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('pinball.readyTitle'); journeyText.textContent = t('pinball.readyText'); journeyNext.textContent = t('pinball.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('pinball.readyTitle'); journeyText.textContent = t('pinball.readyText'); journeyNext.textContent = t('pinball.startRun'); }
    else { journeyTitle.textContent = t('pinball.lostTitle'); journeyText.textContent = format(t('pinball.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('pinball.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed, opts) { const o = opts || {}; for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 140) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift === undefined ? 14 : o.lift), life: (o.life || 0.5) * (0.5 + Math.random() * 0.6), maxLife: o.life || 0.5, color, size: (o.size || 2.6) * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 110, W - 110), y: clamp(y, HH + 26, H - 26), text, color: color || '#fef08a', life: life || 0.95, maxLife: life || 0.95, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.4, maxLife: maxLife || 0.4, radius: radius || 12, speed: speed || 150 }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 240 * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 150) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 30 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'launch') { state.launchFlash = now; burst(ev.x, ev.y, '#fef08a', 12, 130); ring(ev.x, ev.y, 'rgba(253, 224, 71, ALPHA)', 0.35, 8, 140); }
      else if (ev.type === 'bumper') { const col = ev.id === 1 ? '#22d3ee' : ev.id === 2 ? '#fb7185' : '#fbbf24'; burst(ev.x, ev.y, col, 16, 190); burst(ev.x, ev.y, '#fefce8', 6, 130); ring(ev.x, ev.y, 'rgba(248, 250, 252, ALPHA)', 0.36, 16, 150); popup(ev.x, ev.y - 42, format(t('pinball.bumperPopup'), { points: ev.points }), '#fef08a', false, 0.85); state.shakeUntil = Math.max(state.shakeUntil, now + 70); }
      else if (ev.type === 'target') { burst(ev.x, ev.y, '#fde047', 18, 180); ring(ev.x, ev.y, 'rgba(253, 224, 71, ALPHA)', 0.42, 10, 140); popup(ev.x, ev.y - 26, format(t('pinball.targetPopup'), { points: ev.points }), '#fef08a', false, 0.95); state.shakeUntil = Math.max(state.shakeUntil, now + 110); }
      else if (ev.type === 'bonus') { burst(360, 240, '#fde047', 34, 260); burst(360, 240, '#f472b6', 20, 200); popup(360, 240, format(t('pinball.bonusPopup'), { bonus: ev.bonus }), '#fef08a', true, 1.25); state.flashUntil = now + 220; state.flashColor = 'rgba(253, 224, 71, 0.22)'; state.shakeUntil = now + 260; }
      else if (ev.type === 'targetsReset') { for (const tgt of g.targets) burst(tgt.x + tgt.w / 2, tgt.y + tgt.h / 2, '#fef08a', 5, 80); }
      else if (ev.type === 'drain') { burst(ev.x, ev.y - 20, '#fb7185', 20, 190); popup(W / 2, 478, t('pinball.drainPopup'), '#fecaca', true, 1.05); state.flashUntil = now + 220; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300; clearInput(); }
      else if (ev.type === 'wait') { state.shakeUntil = 0; }
      else if (ev.type === 'matchEnd') { clearInput(); syncBest(); state.banner = { title: t('pinball.lostBanner'), sub: format(t('pinball.lostBannerSub'), { score: ev.score }), until: now + 1900, lost: true }; renderAll(); window.setTimeout(() => { if (state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { keyLeft.clear(); keyRight.clear(); ptrLeft.clear(); ptrRight.clear(); state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setFlippers(state.game, { left: false, right: false }); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') {
      Core.setFlippers(g, { left: leftActive(), right: rightActive() });
      state.acc += delta; let steps = 0;
      while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; }
      if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0;
    } else state.acc = 0;
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.banner = { title: t('pinball.bannerTitle'), sub: t('pinball.bannerSub'), until: now + 1500, lost: false }; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function launchBall() { if (Core.launch(state.game)) { state.launchFlash = performance.now(); renderStatus(); renderStats(); } }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; if (key === 'ArrowLeft' || key === 'a') { event.preventDefault(); keyLeft.add(key); updateButtons(); return; } if (key === 'ArrowRight' || key === 'd') { event.preventDefault(); keyRight.add(key); updateButtons(); return; }
    if (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'x') { event.preventDefault(); if (!event.repeat) launchBall(); }
  });
  document.addEventListener('keyup', (event) => { const key = keyName(event.key); keyLeft.delete(key); keyRight.delete(key); updateButtons(); });
  window.addEventListener('blur', () => { clearInput(); });
  function bindHold(btn, set) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; set.add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (set.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); btn.addEventListener('click', (event) => { if (event.detail === 0 && state.game.phase === 'playing') { set.add('kbd'); window.setTimeout(() => { set.delete('kbd'); updateButtons(); }, 180); } }); }
  bindHold(leftBtn, ptrLeft); bindHold(rightBtn, ptrRight);
  if (launchBtn) { launchBtn.addEventListener('pointerdown', (event) => { event.preventDefault(); launchBall(); }); launchBtn.addEventListener('click', (event) => { if (event.detail === 0) launchBall(); }); }
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.VideoPinballGame = { getState: () => state.game, getBest: () => state.best };
})();
