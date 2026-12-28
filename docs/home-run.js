(function () {
  const Core = window.HomeRunCore; if (!Core) return;
  const canvas = document.getElementById('homerun-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('homerun-journey'), journeyTitle = $('homerun-journey-title'), journeyText = $('homerun-journey-text'), journeyNext = $('homerun-journey-next');
  const logEl = $('homerun-log'), statusDot = $('homerun-status-dot'), statusText = $('homerun-status-text');
  const scoreEl = $('homerun-score'), runsEl = $('homerun-runs'), hitsEl = $('homerun-hits'), outsEl = $('homerun-outs'), bestEl = $('homerun-best');
  const countEl = $('homerun-count'), basesEl = $('homerun-bases-status'), pitchEl = $('homerun-pitch-status'), newButton = $('homerun-new'), swingBtn = $('homerun-swing');
  const W = Core.W, H = Core.H, HH = Core.HH, Z = Core.ZONE, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-home-run-best', PLATE_Y = 520;
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.25)', shakeUntil: 0, logLang: null, logLength: -1, logSig: null, lastSwing: 0, swingQuality: null };
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }

  function drawStadium(now, g) {
    const sky = ctx.createLinearGradient(0, HH, 0, 260); sky.addColorStop(0, '#0c4a6e'); sky.addColorStop(0.6, '#0ea5e9'); sky.addColorStop(1, '#bae6fd'); ctx.fillStyle = sky; ctx.fillRect(0, HH, W, 230);
    // stadium lights & stands
    for (const lx of [70, 650]) { ctx.fillStyle = '#334155'; ctx.fillRect(lx - 4, 100, 8, 110); rr(lx - 40, 86, 80, 26, 6); ctx.fillStyle = '#475569'; ctx.fill(); for (let i = 0; i < 5; i += 1) { ctx.fillStyle = `rgba(254, 249, 195, ${0.65 + 0.25 * Math.sin(now / 300 + i)})`; ctx.beginPath(); ctx.arc(lx - 30 + i * 15, 99, 5, 0, TAU); ctx.fill(); } const gl = ctx.createRadialGradient(lx, 110, 4, lx, 110, 95); gl.addColorStop(0, 'rgba(254, 249, 195, 0.22)'); gl.addColorStop(1, 'rgba(254, 249, 195, 0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(lx, 110, 95, 0, TAU); ctx.fill(); }
    // stands crowd rows
    ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 190, W, 96); for (let r = 0; r < 5; r += 1) { ctx.fillStyle = r % 2 ? '#273449' : '#1b2536'; ctx.fillRect(0, 198 + r * 18, W, 16); for (let i = 0; i < 42; i += 1) { const cx = (i * 17.6 + r * 7) % W, cy = 204 + r * 18; ctx.fillStyle = ['#f87171', '#fbbf24', '#60a5fa', '#34d399', '#c084fc', '#f472b6'][(i + r) % 6]; ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, TAU); ctx.fill(); } }
    // outfield wall + field
    const field = ctx.createLinearGradient(0, 286, 0, H); field.addColorStop(0, '#16a34a'); field.addColorStop(0.55, '#15803d'); field.addColorStop(1, '#14532d'); ctx.fillStyle = field; ctx.fillRect(0, 286, W, H - 286);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 282, W, 10); ctx.fillStyle = '#fbbf24'; ctx.fillRect(0, 282, W, 3);
    // mowing stripes
    for (let i = 0; i < 9; i += 1) { ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)'; ctx.beginPath(); ctx.moveTo(360, 292); ctx.lineTo(-80 + i * 110, H); ctx.lineTo(-30 + i * 110, H); ctx.closePath(); ctx.fill(); }
    // pitcher's mound
    ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.ellipse(360, 274, 64, 20, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.ellipse(360, 270, 52, 15, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fef3c7'; ctx.fillRect(348, 266, 24, 4);
    // pitcher
    ctx.save(); ctx.translate(360, 252); ctx.fillStyle = '#f8fafc'; rr(-11, -10, 22, 34, 8); ctx.fill(); ctx.fillStyle = '#1d4ed8'; rr(-11, 10, 22, 6, 2); ctx.fill(); ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -20, 10, 0, TAU); ctx.fill(); ctx.fillStyle = '#1e3a8a'; ctx.beginPath(); ctx.arc(0, -26, 10, Math.PI, TAU); ctx.fill(); ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -20, 10, Math.PI, TAU); ctx.fill(); ctx.fillStyle = '#1e3a8a'; ctx.beginPath(); ctx.arc(0, -25, 10.5, Math.PI, TAU); ctx.fill(); ctx.restore();
    // home plate dirt
    ctx.fillStyle = '#92400e'; ctx.beginPath(); ctx.ellipse(360, 560, 190, 50, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.ellipse(360, 560, 165, 42, 0, 0, TAU); ctx.fill();
  }
  function drawZone(now, g) {
    // zone frame and 3x3 grid
    ctx.save(); ctx.shadowColor = 'rgba(255,255,255,0.35)'; ctx.shadowBlur = 8; ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)'; ctx.lineWidth = 3; rr(Z.x, Z.y, Z.w, Z.h, 10); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.22)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 7]); for (let i = 1; i < 3; i += 1) { ctx.beginPath(); ctx.moveTo(Z.x + (Z.w / 3) * i, Z.y + 6); ctx.lineTo(Z.x + (Z.w / 3) * i, Z.y + Z.h - 6); ctx.moveTo(Z.x + 6, Z.y + (Z.h / 3) * i); ctx.lineTo(Z.x + Z.w - 6, Z.y + (Z.h / 3) * i); ctx.stroke(); } ctx.setLineDash([]);
    // corner brackets
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; for (const [cx, cy, sx, sy] of [[Z.x, Z.y, 1, 1], [Z.x + Z.w, Z.y, -1, 1], [Z.x, Z.y + Z.h, 1, -1], [Z.x + Z.w, Z.y + Z.h, -1, -1]]) { ctx.beginPath(); ctx.moveTo(cx + sx * 20, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * 20); ctx.stroke(); }
  }
  function drawBatter(g, now) {
    // swing animation tracks recent swing
    const since = now - state.lastSwing; const anim = clamp(1 - since / 280, 0, 1); const swing = since < 280 ? Math.sin((since / 280) * Math.PI) : 0;
    ctx.save(); ctx.translate(530, 512);
    // shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.32)'; ctx.beginPath(); ctx.ellipse(0, 48, 36, 9, 0, 0, TAU); ctx.fill();
    // legs
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-10, 12); ctx.lineTo(-16, 46); ctx.moveTo(10, 12); ctx.lineTo(18, 46); ctx.stroke();
    // torso
    ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2; rr(-20, -30, 40, 46, 12); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fef3c7'; ctx.font = '900 15px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('7', 0, -8);
    // head with helmet
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(-4, -46, 15, 0, TAU); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.stroke(); ctx.fillStyle = '#1d4ed8'; ctx.beginPath(); ctx.arc(-4, -49, 16, Math.PI, TAU); ctx.fill(); ctx.fillRect(8, -52, 9, 5);
    // bat & arms: rotate back at rest, sweep across during swing
    const angle = -0.55 - swing * 2.25; ctx.save(); ctx.translate(-16, -18); ctx.rotate(angle); ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-14, 0); ctx.stroke(); ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-74, 0); ctx.stroke(); ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(-12, 0, 7, 0, TAU); ctx.fill(); ctx.restore(); ctx.restore();
    void anim;
  }
  function drawBallAndPitch(now, g, c) {
    if (!c.pitch) return; const p = c.pitch; ctx.save();
    if (!p.resolved) {
      // trail
      for (let i = 1; i <= 4; i += 1) { const k = Math.max(0, p.t - i * 0.035); const tx = Core.START_X + (p.targetX - Core.START_X) * k + (p.type === 'curve' ? Math.sin(k * Math.PI) * 34 * (p.u >= 0 ? 1 : -1) : 0); const ty = Core.START_Y + (p.targetY - Core.START_Y) * k * k + (p.type === 'curve' ? -Math.sin(k * Math.PI) * 18 : 0); ctx.fillStyle = `rgba(255,255,255,${0.16 - i * 0.03})`; ctx.beginPath(); ctx.arc(tx, ty, Math.max(2, p.radius - i * 2.5), 0, TAU); ctx.fill(); }
      // ball
      ctx.shadowColor = '#fef3c7'; ctx.shadowBlur = 12 + p.t * 16; const bg = ctx.createRadialGradient(p.x - p.radius * 0.35, p.y - p.radius * 0.35, 1, p.x, p.y, p.radius); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.65, '#f8fafc'); bg.addColorStop(1, '#cbd5e1'); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#dc2626'; ctx.lineWidth = Math.max(1, p.radius * 0.11); ctx.beginPath(); ctx.arc(p.x - p.radius * 0.4, p.y, p.radius * 0.85, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(p.x + p.radius * 0.4, p.y, p.radius * 0.85, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();
    }
    ctx.restore();
  }
  function drawBases(g, c) {
    // base diamond inset bottom-left
    const bx = 102, by = 566, d = 36; ctx.save(); ctx.globalAlpha = 0.92; rr(bx - 62, by - 56, 124, 112, 14); ctx.fillStyle = 'rgba(8, 18, 30, 0.72)'; ctx.fill(); ctx.strokeStyle = 'rgba(226,232,240,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    const pts = [[bx, by - d], [bx + d, by], [bx, by + d], [bx - d, by]]; ctx.strokeStyle = 'rgba(226,232,240,0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < 4; i += 1) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.stroke();
    for (let i = 0; i < 3; i += 1) { const [px, py] = pts[i]; ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI / 4); rr(-8, -8, 16, 16, 3); ctx.fillStyle = c.bases[i] ? '#fde047' : 'rgba(226,232,240,0.25)'; ctx.shadowColor = '#fde047'; ctx.shadowBlur = c.bases[i] ? 10 : 0; ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = c.bases[i] ? '#fef9c3' : 'rgba(226,232,240,0.45)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore(); }
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(bx, by + d + 8); ctx.lineTo(bx + 10, by + d + 2); ctx.lineTo(bx + 7, by + d - 3); ctx.lineTo(bx, by + d); ctx.lineTo(bx - 7, by + d - 3); ctx.lineTo(bx - 10, by + d + 2); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function drawHeader(g, c) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#0c1a33'); hd.addColorStop(0.55, '#1e3a5f'); hd.addColorStop(1, '#0f172a'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#38bdf8'); line.addColorStop(0.5, '#f8fafc'); line.addColorStop(1, '#ef4444'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#f87171'; ctx.shadowBlur = 10; ctx.fillStyle = '#fff7ed'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('homerun.logo'), 20, 21); ctx.restore(); ctx.fillStyle = 'rgba(147, 197, 253, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('homerun.logoSub'), 21, 43);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('homerun.headerGoal'), { runs: g.runs, hits: g.hits, outs: g.outs }), 360, 19);
    // count lights: 3 balls (green), 2 strikes (yellow), 2 outs (red)
    const groups = [[3, g.balls, '#4ade80'], [2, g.strikes, '#fde047'], [2, g.outs, '#fb7185']]; let lx = 292; for (const [total, on, col] of groups) { for (let i = 0; i < total; i += 1) { ctx.beginPath(); ctx.arc(lx, 38, 5, 0, TAU); ctx.fillStyle = i < on ? col : 'rgba(226,232,240,0.16)'; ctx.fill(); lx += 14; } lx += 10; }
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fef3c7'; ctx.fillText(format(t('homerun.headerScore'), { score: g.score }), W - 20, 13); ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('homerun.headerOuts'), { outs: g.outs }), W - 20, 27); ctx.fillStyle = '#86efac'; ctx.fillText(format(t('homerun.headerHits'), { hits: g.hits }), W - 20, 41);
    void c;
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.font = `${p.big ? '900 26px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 600, h = 86, x = (W - w) / 2, y = 258; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(10, 16, 30, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(248, 113, 113, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#ef4444' : '#fbbf24'; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game, c = Core.counts(g); ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawStadium(now, g); drawZone(now, g); drawBallAndPitch(now, g, c); drawBatter(g, now); drawBases(g, c); drawEffects(); ctx.restore(); drawHeader(g, c); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.45, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function basesKey(b) { if (!b[0] && !b[1] && !b[2]) return 'homerun.basesEmpty'; if (b[0] && b[1] && b[2]) return 'homerun.basesLoaded'; if (b[0] && b[1]) return 'homerun.basesFirstSecond'; if (b[0] && b[2]) return 'homerun.basesFirstThird'; if (b[1] && b[2]) return 'homerun.basesSecondThird'; if (b[0]) return 'homerun.baseFirst'; if (b[1]) return 'homerun.baseSecond'; return 'homerun.baseThird'; }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('homerun.readyStatus'); if (g.phase === 'lost') return t('homerun.lostStatus'); return format(t('homerun.playingStatus'), { score: g.score, runs: g.runs, hits: g.hits, outs: g.outs }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing'; if (swingBtn) swingBtn.disabled = !playing; }
  function renderStats() {
    const g = state.game, c = Core.counts(g); updateButtons(); scoreEl.textContent = String(g.score); runsEl.textContent = String(g.runs); hitsEl.textContent = String(g.hits); outsEl.textContent = String(g.outs); bestEl.textContent = state.best === null ? t('homerun.bestNone') : format(t('homerun.bestLine'), { best: state.best }); countEl.textContent = format(t('homerun.countValue'), { balls: g.balls, strikes: g.strikes }); countEl.className = g.strikes === 2 ? 'is-warn' : 'is-calm'; basesEl.textContent = t(basesKey(g.bases)); basesEl.className = g.bases.some(Boolean) ? 'is-calm' : ''; pitchEl.textContent = t(!c.pitch || c.pitch.resolved ? 'homerun.pitchWaiting' : c.pitch.type === 'curve' ? 'homerun.pitchCurve' : c.pitch.type === 'changeup' ? 'homerun.pitchChangeup' : 'homerun.pitchFastball'); pitchEl.className = c.pitch && !c.pitch.resolved ? 'is-calm' : '';
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', log = state.game.log, len = log.length, last = log[len - 1], sig = lang + '|' + len + '|' + (last ? last.key : ''); if (state.logSig === sig) return; state.logSig = sig; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('homerun.logReady'); logEl.appendChild(p); return; }
    log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('homerun.readyTitle'); journeyText.textContent = t('homerun.readyText'); journeyNext.textContent = t('homerun.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('homerun.readyTitle'); journeyText.textContent = t('homerun.readyText'); journeyNext.textContent = t('homerun.startRun'); }
    else { journeyTitle.textContent = t('homerun.lostTitle'); journeyText.textContent = format(t('homerun.lostText'), { score: g.score, runs: g.runs, hits: g.hits, best }); journeyNext.textContent = t('homerun.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 170) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.55 * (0.5 + Math.random() * 0.6), maxLife: 0.55, color, size: 2.6 * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 110, W - 110), y: clamp(y, HH + 32, H - 36), text, color: color || '#fef08a', life: life || 1.05, maxLife: life || 1.05, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.45, maxLife: maxLife || 0.45, radius: radius || 12, speed: speed || 160 }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985; p.vy *= 0.985; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 160) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game, c = Core.counts(g);
    events.forEach((ev) => {
      if (ev.type === 'swing') { state.lastSwing = now; state.swingQuality = ev.quality; }
      else if (ev.type === 'hit') { const hr = ev.bases === 4, key = ev.bases >= 4 ? 'homerun.hrPopup' : ev.bases === 3 ? 'homerun.triplePopup' : ev.bases === 2 ? 'homerun.doublePopup' : 'homerun.singlePopup'; const pts = ev.runs * Core.RUN_POINTS + 10; const col = hr ? '#fde047' : ev.bases >= 2 ? '#86efac' : '#a5f3fc'; const tx = c.pitch ? c.pitch.targetX : 360, ty = c.pitch ? c.pitch.targetY : 360; burst(tx, ty, col, hr ? 34 : 20, hr ? 260 : 200); burst(tx, ty, '#fff', 10, 160); ring(tx, ty, 'rgba(253, 224, 71, ALPHA)', 0.55, 16, 200); popup(360, 330, t(key), col, true, 1.25); popup(360, 372, format(t('homerun.pointsPopup'), { points: pts }), '#fef08a', false, 1.05); if (hr) { state.flashUntil = now + 260; state.flashColor = 'rgba(253, 224, 71, 0.22)'; state.shakeUntil = now + 280; } }
      else if (ev.type === 'strike') { popup(360, 360, t('homerun.strikePopup'), ev.swung ? '#fecaca' : '#fde68a', false, 0.85); if (ev.swung) burst(360, 360, '#f8fafc', 6, 90); }
      else if (ev.type === 'ball') { popup(360, 360, t('homerun.ballPopup'), '#bae6fd', false, 0.8); }
      else if (ev.type === 'walk') { burst(360, 470, '#86efac', 16, 160); popup(360, 420, ev.runs > 0 ? format(t('homerun.walkRunPopup'), { runs: ev.runs }) : t('homerun.walkPopup'), '#bbf7d0', ev.runs > 0, 1.1); }
      else if (ev.type === 'out') { burst(360, 380, '#fb7185', 18, 190); popup(360, 440, t('homerun.outPopup'), '#fecaca', true, 1.15); state.flashUntil = now + 220; state.flashColor = 'rgba(251, 113, 133, 0.22)'; state.shakeUntil = now + 260; }
      else if (ev.type === 'matchEnd') { syncBest(); burst(360, 400, '#fb7185', 30, 230); state.banner = { title: t('homerun.lostBanner'), sub: format(t('homerun.lostBannerSub'), { score: ev.score }), until: now + 1900, lost: true }; renderAll(); window.setTimeout(() => { if (state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') { state.acc += delta; let steps = 0; while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; } if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; } else state.acc = 0;
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.lastSwing = 0; state.swingQuality = null; state.logLang = null; state.logLength = -1; state.logSig = null; state.banner = { title: t('homerun.bannerTitle'), sub: t('homerun.bannerSub'), until: now + 1500, lost: false }; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doSwing() { if (state.game.phase !== 'playing') return; const ok = Core.swing(state.game); if (ok) { if (swingBtn) { swingBtn.classList.add('is-active'); window.setTimeout(() => swingBtn.classList.remove('is-active'), 140); } const ev = Core.update(state.game, 0.0001); if (ev.length) handleEvents(ev); renderStatus(); renderStats(); } }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; if (key === ' ' || key === 'Enter' || key === 'x' || key === 'k') { event.preventDefault(); if (!event.repeat) doSwing(); }
  });
  if (swingBtn) { swingBtn.addEventListener('pointerdown', (event) => { event.preventDefault(); doSwing(); }); swingBtn.addEventListener('click', (event) => { if (event.detail === 0) doSwing(); }); }
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; state.logSig = null; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.HomeRunGame = { getState: () => state.game, getBest: () => state.best };
})();
