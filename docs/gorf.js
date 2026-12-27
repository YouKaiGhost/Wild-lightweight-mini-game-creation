(function () {
  const Core = window.GorfCore; if (!Core) return;
  const canvas = document.getElementById('gorf-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('gorf-journey'), journeyTitle = $('gorf-journey-title'), journeyText = $('gorf-journey-text'), journeyNext = $('gorf-journey-next');
  const logEl = $('gorf-log'), statusDot = $('gorf-status-dot'), statusText = $('gorf-status-text');
  const scoreEl = $('gorf-score'), livesEl = $('gorf-lives'), missionEl = $('gorf-mission'), enemiesEl = $('gorf-enemies'), bestEl = $('gorf-best');
  const missionNameEl = $('gorf-mission-name'), cannonEl = $('gorf-cannon-status'), bonusEl = $('gorf-bonus-info'), newButton = $('gorf-new');
  const leftBtn = $('gorf-btn-left'), rightBtn = $('gorf-btn-right'), fireBtn = $('gorf-fire');
  const W = Core.W, H = Core.H, HH = Core.HH, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-gorf-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.25)', shakeUntil: 0, logLang: null, logLength: -1, missionFlashUntil: 0 };
  const keyLeft = new Set(), keyRight = new Set(), keyFire = new Set(), ptrLeft = new Set(), ptrRight = new Set(), ptrFire = new Set();
  const STARS = []; (function () { let s = 4242; const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; for (let i = 0; i < 80; i += 1) STARS.push({ x: r() * W, y: HH + 4 + r() * (H - HH - 8), r: 0.4 + r() * 1.4, p: r() * TAU }); })();
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function leftActive() { return keyLeft.size > 0 || ptrLeft.size > 0; } function rightActive() { return keyRight.size > 0 || ptrRight.size > 0; } function fireActive() { return keyFire.size > 0 || ptrFire.size > 0; }
  const MISSION_COLORS = ['#22d3ee', '#fb7185', '#fde047', '#c084fc', '#fb923c'];
  function missionTint(g) { return MISSION_COLORS[clamp(g.mission, 1, 5) - 1]; }

  function drawBackdrop(now, g) {
    const bg = ctx.createLinearGradient(0, HH, 0, H); bg.addColorStop(0, '#050817'); bg.addColorStop(0.5, '#0d1230'); bg.addColorStop(1, '#070a18'); ctx.fillStyle = bg; ctx.fillRect(0, HH, W, H - HH);
    const tint = missionTint(g); const neb = ctx.createRadialGradient(360, 260, 20, 360, 260, 340); neb.addColorStop(0, tint + '22'); neb.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = neb; ctx.fillRect(0, HH, W, H - HH);
    for (const s of STARS) { const a = 0.2 + 0.4 * (0.5 + 0.5 * Math.sin(now / 1000 + s.p)); ctx.fillStyle = `rgba(191, 219, 254, ${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill(); }
    // mission stage pillars / planet
    const px = 610, py = 130 + Math.sin(now / 4000) * 6; ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(px, py, 46, 0, TAU); ctx.fill(); ctx.strokeStyle = tint; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    // bottom defense line
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)'; ctx.fillRect(0, 610, W, 30); ctx.fillStyle = 'rgba(56, 189, 248, 0.35)'; ctx.fillRect(0, 610, W, 2);
  }
  function drawEnemy(e, now, g) {
    const x = e.x, y = e.y, bob = Math.sin(now / 220 + e.id) * 2; ctx.save(); ctx.translate(x, y + bob);
    if (e.flash > 0) ctx.globalAlpha = 0.75;
    if (e.kind === 'astro') {
      const col = e.by < 180 ? '#fb7185' : e.by < 200 ? '#fbbf24' : '#22d3ee'; ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, e.r, e.r * 0.78, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(0, 2, e.r * 0.55, e.r * 0.42, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(-5, -1, 2.4, 0, TAU); ctx.arc(5, -1, 2.4, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-e.r, 0); ctx.lineTo(-e.r - 10, -6); ctx.moveTo(e.r, 0); ctx.lineTo(e.r + 10, -6); ctx.stroke();
    } else if (e.kind === 'laser') {
      ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 14; ctx.fillStyle = '#7f1d1d'; ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, -e.r - 8); ctx.lineTo(e.r, -e.r * 0.25); ctx.lineTo(e.r * 0.7, e.r * 0.7); ctx.lineTo(0, e.r); ctx.lineTo(-e.r * 0.7, e.r * 0.7); ctx.lineTo(-e.r, -e.r * 0.25); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(0, 0, e.r * 0.36, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill(); // hp pips
      for (let i = 0; i < e.maxHp; i += 1) { ctx.fillStyle = i < e.hp ? '#fde047' : 'rgba(148,163,184,0.35)'; ctx.fillRect(-e.r + i * 13, -e.r - 16, 10, 4); }
    } else if (e.kind === 'galaxian') {
      const diving = e.diving; const col = diving ? '#fb923c' : '#fde047'; ctx.shadowColor = col; ctx.shadowBlur = diving ? 16 : 8; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, e.r); ctx.lineTo(e.r, -e.r * 0.6); ctx.lineTo(e.r * 0.4, -e.r); ctx.lineTo(0, -e.r * 0.35); ctx.lineTo(-e.r * 0.4, -e.r); ctx.lineTo(-e.r, -e.r * 0.6); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
    } else if (e.kind === 'warp') {
      ctx.save(); ctx.rotate(now / 480 + e.baseAngle); ctx.shadowColor = '#c084fc'; ctx.shadowBlur = 12; ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 3; for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.arc(0, 0, e.r, i * TAU / 3, i * TAU / 3 + 1.3); ctx.stroke(); } ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill(); ctx.restore();
    } else {
      ctx.shadowColor = '#fb923c'; ctx.shadowBlur = 18; const w = e.r * 2.2, h = e.r * 1.25; const hull = ctx.createLinearGradient(0, -h, 0, h); hull.addColorStop(0, '#7c2d12'); hull.addColorStop(0.5, '#f97316'); hull.addColorStop(1, '#7f1d1d'); ctx.fillStyle = hull; ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, h * 0.15); ctx.lineTo(w * 0.72, -h * 0.6); ctx.lineTo(w * 0.25, -h); ctx.lineTo(-w * 0.25, -h); ctx.lineTo(-w * 0.72, -h * 0.6); ctx.lineTo(-w, h * 0.15); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fee2e2'; ctx.beginPath(); ctx.arc(0, 0, e.r * 0.4, 0, TAU); ctx.fill(); ctx.fillStyle = '#b91c1c'; ctx.beginPath(); ctx.arc(0, 0, e.r * 0.2, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#fde68a'; for (const sx of [-w * 0.6, w * 0.6, 0]) { ctx.beginPath(); ctx.arc(sx, h * 0.35, 4, 0, TAU); ctx.fill(); } // hp bar
      const hpW = 100, hpX = -50, hpY = -h - 14; rr(hpX, hpY, hpW, 7, 3.5); ctx.fillStyle = 'rgba(15,23,42,0.8)'; ctx.fill(); rr(hpX, hpY, hpW * e.hp / e.maxHp, 7, 3.5); ctx.fillStyle = e.hp > 4 ? '#fb923c' : '#fb7185'; ctx.fill();
    }
    ctx.restore();
  }
  function drawPlayer(g, now) {
    const p = g.player, blink = p.invuln > 0 && Math.floor(now / 85) % 2 === 0, x = p.x, y = p.y; ctx.save(); ctx.translate(x, y); if (blink) ctx.globalAlpha = 0.42;
    // shield
    if (p.invuln > 0) { ctx.save(); ctx.strokeStyle = 'rgba(103, 232, 249, 0.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(0, 0, 25, now / 240, now / 240 + TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
    // thruster
    const fl = 8 + Math.sin(now / 50) * 4; const fg = ctx.createLinearGradient(0, 14, 0, 24 + fl); fg.addColorStop(0, 'rgba(103,232,249,0.95)'); fg.addColorStop(1, 'rgba(59,130,246,0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-7, 13); ctx.lineTo(0, 24 + fl); ctx.lineTo(7, 13); ctx.closePath(); ctx.fill();
    ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 12; ctx.fillStyle = '#0e7490'; ctx.strokeStyle = '#f0f9ff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(12, 6); ctx.lineTo(22, 14); ctx.lineTo(6, 12); ctx.lineTo(0, 18); ctx.lineTo(-6, 12); ctx.lineTo(-22, 14); ctx.lineTo(-12, 6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -7, 4, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawShots(g) {
    for (const b of g.shots) { ctx.save(); ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 12; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x, b.y + 14); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore(); }
    for (const b of g.enemyBullets) { ctx.save(); const col = b.kind === 'spread' ? '#fb923c' : '#f472b6'; const gl = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, 12); gl.addColorStop(0, '#fff7ed'); gl.addColorStop(0.4, col); gl.addColorStop(1, 'rgba(244,63,94,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(b.x, b.y, 12, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffe4e6'; ctx.beginPath(); ctx.arc(b.x, b.y, 3.4, 0, TAU); ctx.fill(); ctx.restore(); }
  }
  function drawHeader(g) {
    const tint = missionTint(g); const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#071028'); hd.addColorStop(0.55, '#1e1b4b'); hd.addColorStop(1, '#070b1f'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#22d3ee'); line.addColorStop(0.5, tint); line.addColorStop(1, '#fde047'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 10; ctx.fillStyle = '#f0f9ff'; ctx.font = '900 25px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('gorf.logo'), 20, 21); ctx.restore(); ctx.fillStyle = 'rgba(244, 114, 182, 0.92)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('gorf.logoSub'), 21, 43);
    const left = g.enemies.filter(e => e.alive).length; ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('gorf.headerGoal'), { wave: g.mission, enemies: left }), 360, 19);
    const segs = 5, sw = 42, gap = 6, sx0 = 360 - (segs * sw + (segs - 1) * gap) / 2; for (let i = 0; i < segs; i += 1) { rr(sx0 + i * (sw + gap), 35, sw, 9, 4); ctx.fillStyle = i < g.mission - 1 ? '#fbbf24' : i === g.mission - 1 ? (g.phase === 'ready' ? 'rgba(103,232,249,0.45)' : tint) : 'rgba(226,232,240,0.14)'; ctx.fill(); }
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('gorf.headerScore'), { score: g.score }), W - 20, 13); ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('gorf.headerLives'), { lives: g.lives }), W - 20, 27); ctx.fillStyle = tint; ctx.fillText(format(t('gorf.headerMission'), { wave: g.mission }), W - 20, 41);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.font = `${p.big ? '900 24px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 600, h = 86, x = (W - w) / 2, y = 270; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(6, 10, 28, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(251, 113, 133, 0.95)' : state.banner.win ? 'rgba(253, 224, 71, 0.95)' : 'rgba(103, 232, 249, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#fb7185' : state.banner.win ? '#fde047' : '#22d3ee'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now, g); for (const e of g.enemies) if (e.alive) drawEnemy(e, now, g); drawShots(g); drawPlayer(g, now); drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.45, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function missionTitle(n) { const names = ['astro', 'laser', 'galaxian', 'warp', 'flagship']; return t('gorf.mission' + n); }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('gorf.readyStatus'); if (g.phase === 'won') return t('gorf.wonStatus'); if (g.phase === 'lost') return t('gorf.lostStatus'); return format(t('gorf.playingStatus'), { wave: g.mission, name: missionTitle(g.mission), enemies: g.enemies.filter(e => e.alive).length, lives: g.lives }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing'; [[leftBtn, leftActive()], [rightBtn, rightActive()], [fireBtn, fireActive()]].forEach(([b, act]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', playing && act); } }); }
  function renderStats() {
    const g = state.game, left = g.enemies.filter(e => e.alive).length; updateButtons(); scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); missionEl.textContent = `${g.mission} / 5`; enemiesEl.textContent = String(left); bestEl.textContent = state.best === null ? t('gorf.bestNone') : format(t('gorf.bestLine'), { best: state.best });
    missionNameEl.textContent = missionTitle(g.mission); missionNameEl.className = 'is-calm'; const cannon = g.phase === 'playing' && g.shots.length >= Core.MAX_SHOTS ? 'gorf.cannonFull' : g.phase === 'playing' && g.player.cooldown > 0 ? 'gorf.cannonCooling' : 'gorf.cannonReady'; cannonEl.textContent = t(cannon); cannonEl.className = g.phase === 'ready' || (g.phase === 'playing' && g.player.cooldown <= 0 && g.shots.length < Core.MAX_SHOTS) ? 'is-calm' : ''; bonusEl.textContent = '500';
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', len = state.game.log.length; if (state.logLang === lang && state.logLength === len) return; state.logLang = lang; state.logLength = len; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('gorf.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; const vals = Object.assign({}, en.values || {}); if (vals.wave) vals.name = missionTitle(vals.wave); p.textContent = format(t(en.key), vals); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('gorf.readyTitle'); journeyText.textContent = t('gorf.readyText'); journeyNext.textContent = t('gorf.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('gorf.readyTitle'); journeyText.textContent = t('gorf.readyText'); journeyNext.textContent = t('gorf.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('gorf.wonTitle'); journeyText.textContent = format(t('gorf.wonText'), { score: g.score, best }); journeyNext.textContent = t('gorf.playAgain'); }
    else { journeyTitle.textContent = t('gorf.lostTitle'); journeyText.textContent = format(t('gorf.lostText'), { score: g.score, best }); journeyNext.textContent = t('gorf.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 130) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 * (0.5 + Math.random() * 0.6), maxLife: 0.5, color, size: 2.4 * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 100, W - 100), y: clamp(y, HH + 26, H - 26), text, color: color || '#fef08a', life: life || 0.95, maxLife: life || 0.95, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.4, maxLife: maxLife || 0.4, radius: radius || 10, speed: speed || 150 }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 150) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function killColor(kind) { return kind === 'laser' ? '#fb7185' : kind === 'galaxian' ? '#fde047' : kind === 'warp' ? '#c084fc' : kind === 'flagship' ? '#fb923c' : '#22d3ee'; }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'shoot') { burst(ev.x, ev.y - 8, '#a5f3fc', 3, 60); }
      else if (ev.type === 'enemyKilled') { const col = killColor(ev.kind); const big = ev.kind === 'flagship' || ev.kind === 'laser'; burst(ev.x, ev.y, col, big ? 30 : 16, big ? 240 : 180); burst(ev.x, ev.y, '#fef3c7', big ? 12 : 7, 140); ring(ev.x, ev.y, 'rgba(253, 224, 71, ALPHA)', 0.42, big ? 20 : 10, 160); popup(ev.x, ev.y - 28, format(t('gorf.killPopup'), { points: ev.points }), '#fef08a', big, 1.0); state.shakeUntil = Math.max(state.shakeUntil, now + (ev.kind === 'flagship' ? 320 : 90)); }
      else if (ev.type === 'shieldHit') { burst(ev.x, ev.y, '#fde047', 8, 130); ring(ev.x, ev.y, 'rgba(253, 224, 71, ALPHA)', 0.3, 8, 120); popup(ev.x, ev.y - 22, t('gorf.shieldPopup'), '#fde68a', false, 0.55); }
      else if (ev.type === 'enemyShoot') { burst(ev.x, ev.y + 10, '#fb7185', 4, 70); }
      else if (ev.type === 'dive') { ring(ev.x, ev.y, 'rgba(251, 146, 60, ALPHA)', 0.4, 12, 160); }
      else if (ev.type === 'hit') { burst(ev.x, ev.y, '#fb7185', 26, 220); burst(ev.x, ev.y, '#fde68a', 12, 160); ring(ev.x, ev.y, 'rgba(251, 113, 133, ALPHA)', 0.55, 16, 180); popup(W / 2, 470, t('gorf.hitPopup'), '#fecaca', true, 1.1); state.flashUntil = now + 240; state.flashColor = 'rgba(251, 113, 133, 0.25)'; state.shakeUntil = now + 360; clearInput(); }
      else if (ev.type === 'respawn') { burst(ev.x, ev.y, '#a5f3fc', 14, 110); ring(ev.x, ev.y, 'rgba(103, 232, 249, ALPHA)', 0.5, 14, 140); }
      else if (ev.type === 'waveClear') { burst(360, 300, '#fde047', 32, 240); burst(360, 300, missionTint(g), 18, 190); popup(360, 210, format(t('gorf.clearPopup'), { bonus: ev.bonus }), '#fef08a', true, 1.25); state.flashUntil = now + 200; state.flashColor = 'rgba(253, 224, 71, 0.2)'; state.shakeUntil = now + 200; clearInput(); }
      else if (ev.type === 'waveStart') { state.banner = { title: format(t('gorf.waveBanner'), { wave: ev.wave, name: missionTitle(ev.wave) }), sub: format(t('gorf.waveBannerSub'), { enemies: ev.enemies }), until: now + 1500, lost: false }; state.logLang = null; state.logLength = -1; clearInput(); }
      else if (ev.type === 'matchEnd') { clearInput(); syncBest(); if (ev.won) { burst(360, 300, '#fde047', 46, 280); burst(360, 300, '#22d3ee', 28, 220); state.banner = { title: t('gorf.winBanner'), sub: format(t('gorf.winBannerSub'), { score: ev.score }), until: now + 2100, lost: false, win: true }; state.flashUntil = now + 260; state.flashColor = 'rgba(253, 224, 71, 0.22)'; } else { burst(360, 300, '#fb7185', 32, 230); state.banner = { title: t('gorf.lostBanner'), sub: format(t('gorf.lostBannerSub'), { score: ev.score }), until: now + 1900, lost: true }; } renderAll(); window.setTimeout(() => { if (state.game.phase !== 'playing') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { keyLeft.clear(); keyRight.clear(); keyFire.clear(); ptrLeft.clear(); ptrRight.clear(); ptrFire.clear(); state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setMove(state.game, { left: false, right: false }); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') {
      Core.setMove(g, { left: leftActive(), right: rightActive() }); if (fireActive()) Core.fire(g);
      state.acc += delta; let steps = 0;
      while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; }
      if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; updateButtons();
    } else state.acc = 0;
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; state.banner = { title: t('gorf.bannerTitle'), sub: t('gorf.bannerSub'), until: now + 1500, lost: false }; renderAll(); const p = state.game.pendingEvents.splice(0); if (p.length) handleEvents(p); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; if (key === 'ArrowLeft' || key === 'a') { event.preventDefault(); keyLeft.add(key); updateButtons(); return; } if (key === 'ArrowRight' || key === 'd') { event.preventDefault(); keyRight.add(key); updateButtons(); return; }
    if (key === ' ' || key === 'x' || key === 'k') { event.preventDefault(); keyFire.add(event.key === ' ' ? 'Space' : key); updateButtons(); }
  });
  document.addEventListener('keyup', (event) => { const key = keyName(event.key); if (key === 'ArrowLeft' || key === 'a') keyLeft.delete(key); else if (key === 'ArrowRight' || key === 'd') keyRight.delete(key); else if (key === ' ' || key === 'x' || key === 'k') keyFire.delete(event.key === ' ' ? 'Space' : key); updateButtons(); });
  window.addEventListener('blur', () => { clearInput(); updateButtons(); });
  function bindHold(btn, set) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; set.add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (set.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); btn.addEventListener('click', (event) => { if (event.detail === 0 && state.game.phase === 'playing') { set.add('kbd'); window.setTimeout(() => { set.delete('kbd'); updateButtons(); }, 160); } }); }
  bindHold(leftBtn, ptrLeft); bindHold(rightBtn, ptrRight); bindHold(fireBtn, ptrFire);
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.GorfGame = { getState: () => state.game, getBest: () => state.best };
})();
