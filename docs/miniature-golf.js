(function () {
  const Core = window.MiniGolfCore; if (!Core) return;
  const canvas = document.getElementById('golf-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('golf-journey'), journeyTitle = $('golf-journey-title'), journeyText = $('golf-journey-text'), journeyNext = $('golf-journey-next');
  const logEl = $('golf-log'), statusDot = $('golf-status-dot'), statusText = $('golf-status-text');
  const strokesEl = $('golf-strokes'), parEl = $('golf-par'), holeEl = $('golf-hole'), roundParEl = $('golf-round-par'), bestEl = $('golf-best');
  const aimEl = $('golf-aim-status'), powerEl = $('golf-power-status'), ballEl = $('golf-ball-status'), newButton = $('golf-new');
  const leftBtn = $('golf-btn-left'), rightBtn = $('golf-btn-right'), puttBtn = $('golf-putt');
  const W = Core.W, H = Core.H, HH = Core.HH, OX = Core.OX, OY = Core.OY, FW = Core.FW, FH = Core.FH, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-miniature-golf-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.25)', shakeUntil: 0, logLang: null, logLength: -1, logSig: null };
  const keyLeft = new Set(), keyRight = new Set(), ptrLeft = new Set(), ptrRight = new Set(); let keyCharging = false, ptrCharging = new Set();
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest(lowerIsBetter, value) { if (value > 0 && (state.best === null || value < state.best)) { state.best = value; saveBest(); } void lowerIsBetter; }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function leftActive() { return keyLeft.size > 0 || ptrLeft.size > 0; } function rightActive() { return keyRight.size > 0 || ptrRight.size > 0; }
  function fx(x) { return OX + x; } function fy(y) { return OY + y; }

  function drawCourse(now, g) {
    // backdrop
    const bg = ctx.createLinearGradient(0, HH, 0, H); bg.addColorStop(0, '#052e16'); bg.addColorStop(0.5, '#064e3b'); bg.addColorStop(1, '#022c22'); ctx.fillStyle = bg; ctx.fillRect(0, HH, W, H - HH);
    // outer wooden frame
    rr(OX - 16, OY - 16, FW + 32, FH + 32, 18); const wood = ctx.createLinearGradient(0, OY - 16, 0, OY + FH + 16); wood.addColorStop(0, '#b45309'); wood.addColorStop(0.5, '#92400e'); wood.addColorStop(1, '#78350f'); ctx.fillStyle = wood; ctx.fill(); ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 3; ctx.shadowColor = '#f59e0b'; ctx.shadowBlur = 12; ctx.stroke(); ctx.shadowBlur = 0;
    // felt field
    ctx.save(); rr(OX, OY, FW, FH, 8); ctx.clip(); const felt = ctx.createLinearGradient(OX, OY, OX + FW, OY + FH); felt.addColorStop(0, '#22c55e'); felt.addColorStop(0.5, '#16a34a'); felt.addColorStop(1, '#15803d'); ctx.fillStyle = felt; ctx.fillRect(OX, OY, FW, FH);
    // mowing stripes
    for (let i = 0; i < 14; i += 1) { ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)'; ctx.fillRect(OX + i * 40, OY, 40, FH); }
    // felt texture
    ctx.fillStyle = 'rgba(240, 253, 244, 0.08)'; for (let i = 0; i < 70; i += 1) { const px = OX + ((i * 97 + 13) % FW), py = OY + ((i * 61 + 7) % FH); ctx.fillRect(px, py, 2, 2); }
    // decorative fringe border
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.35)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]); ctx.strokeRect(OX + 6, OY + 6, FW - 12, FH - 12); ctx.setLineDash([]); ctx.restore();
    const c = Core.counts(g);
    // cup + flag
    const cx = fx(c.cup.x), cy = fy(c.cup.y); ctx.save(); ctx.fillStyle = '#020617'; ctx.beginPath(); ctx.arc(cx, cy, Core.CUP_R, 0, TAU); ctx.fill(); ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, cy, Core.CUP_R, 0, TAU); ctx.stroke(); ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, Core.CUP_R - 5, 0, TAU); ctx.stroke(); ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 58); ctx.stroke(); ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.moveTo(cx + 1, cy - 58); ctx.lineTo(cx + 32 + Math.sin(now / 300) * 3, cy - 49); ctx.lineTo(cx + 1, cy - 38); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#78350f'; ctx.font = '900 12px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(c.hole), cx + 14, cy - 48); ctx.restore();
    // walls / bumpers
    for (const w of c.walls) { const wx = fx(w.x), wy = fy(w.y); ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 4; rr(wx, wy, w.w, w.h, 6); const wg = ctx.createLinearGradient(wx, wy, wx, wy + w.h); wg.addColorStop(0, '#fbbf24'); wg.addColorStop(0.35, '#d97706'); wg.addColorStop(1, '#92400e'); ctx.fillStyle = wg; ctx.fill(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = 'rgba(120, 53, 15, 0.45)'; for (let s = 14; s < w.w - 8; s += 28) ctx.fillRect(wx + s, wy + 4, 2, w.h - 8); ctx.restore(); }
    // tee marker
    const tx = fx(c.tee.x), ty = fy(c.tee.y); ctx.save(); ctx.fillStyle = '#fef3c7'; rr(tx - 22, ty - 8, 44, 16, 8); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#92400e'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t('golf.teeTag'), tx, ty + 1); ctx.restore();
    // aim guide
    const b = c.ball; if (c.phase === 'playing' && c.holeDelay <= 0 && !b.moving && !b.holed) {
      const len = 46 + c.power * 110 + (c.charging ? 0 : 28), bx = fx(b.x), by = fy(b.y), ex = bx + c.aimVec.x * len, ey = by + c.aimVec.y * len; ctx.save(); ctx.strokeStyle = c.charging ? (c.power > 0.75 ? '#fb7185' : c.power > 0.45 ? '#fde047' : '#86efac') : 'rgba(254, 249, 195, 0.75)'; ctx.lineWidth = c.charging ? 4 : 2.5; ctx.setLineDash(c.charging ? [] : [7, 7]); ctx.beginPath(); ctx.moveTo(bx + c.aimVec.x * 14, by + c.aimVec.y * 14); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]); const ah = 11; const nx = -c.aimVec.y, ny = c.aimVec.x; ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.moveTo(ex + c.aimVec.x * 8, ey + c.aimVec.y * 8); ctx.lineTo(ex + nx * ah * 0.6, ey + ny * ah * 0.6); ctx.lineTo(ex - nx * ah * 0.6, ey - ny * ah * 0.6); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    // ball with shadow
    if (!b.holed) { const bx = fx(b.x), by = fy(b.y); ctx.save(); ctx.fillStyle = 'rgba(2, 6, 23, 0.35)'; ctx.beginPath(); ctx.ellipse(bx + 3, by + 6, 10, 5, 0, 0, TAU); ctx.fill(); ctx.shadowColor = '#f8fafc'; ctx.shadowBlur = 10; const bg2 = ctx.createRadialGradient(bx - 3, by - 4, 1, bx, by, Core.BALL_R); bg2.addColorStop(0, '#ffffff'); bg2.addColorStop(0.65, '#f1f5f9'); bg2.addColorStop(1, '#cbd5e1'); ctx.fillStyle = bg2; ctx.beginPath(); ctx.arc(bx, by, Core.BALL_R, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = 'rgba(148, 163, 184, 0.65)'; ctx.beginPath(); ctx.arc(bx + 2, by + 2, 1.3, 0, TAU); ctx.fill(); ctx.restore(); }
    // power meter under course
    const pw = 260, px = 360 - pw / 2, py = 598; rr(px - 4, py - 4, pw + 8, 20, 10); ctx.fillStyle = 'rgba(2, 6, 23, 0.7)'; ctx.fill(); ctx.strokeStyle = 'rgba(226,232,240,0.35)'; ctx.lineWidth = 1.5; ctx.stroke(); if (c.power > 0 || c.charging) { rr(px, py, pw * clamp(c.power, 0, 1), 12, 6); const pg = ctx.createLinearGradient(px, 0, px + pw, 0); pg.addColorStop(0, '#4ade80'); pg.addColorStop(0.55, '#fde047'); pg.addColorStop(1, '#fb7185'); ctx.fillStyle = pg; ctx.fill(); } ctx.fillStyle = 'rgba(226,232,240,0.7)'; ctx.font = '800 9px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t('golf.powerTag'), 360, 619);
    void g;
  }
  function drawHeader(g, c) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#052e16'); hd.addColorStop(0.55, '#166534'); hd.addColorStop(1, '#052e16'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#4ade80'); line.addColorStop(0.5, '#fde047'); line.addColorStop(1, '#fb923c'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 10; ctx.fillStyle = '#fefce8'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('golf.logo'), 20, 21); ctx.restore(); ctx.fillStyle = 'rgba(134, 239, 172, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('golf.logoSub'), 21, 43);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('golf.headerGoal'), { hole: c.hole, par: c.par, strokes: c.combinedStrokes }), 360, 19);
    // hole progress dots
    for (let i = 0; i < 9; i += 1) { ctx.beginPath(); ctx.arc(360 - 64 + i * 16, 38, i + 1 < c.hole ? 4.5 : 5, 0, TAU); ctx.fillStyle = i + 1 < c.hole ? '#fbbf24' : i + 1 === c.hole ? '#4ade80' : 'rgba(226,232,240,0.2)'; ctx.fill(); }
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fef3c7'; ctx.fillText(format(t('golf.headerStrokes'), { strokes: c.combinedStrokes }), W - 20, 13); ctx.fillStyle = '#86efac'; ctx.fillText(format(t('golf.headerPar'), { par: c.par }), W - 20, 27); ctx.fillStyle = '#a5f3fc'; ctx.fillText(format(t('golf.headerHole'), { hole: c.hole }), W - 20, 41);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.font = `${p.big ? '900 24px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 600, h = 86, x = (W - w) / 2, y = 258; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(6, 24, 16, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(248, 113, 113, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#ef4444' : '#fbbf24'; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game, c = Core.counts(g); ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawCourse(now, g); drawEffects(); ctx.restore(); drawHeader(g, c); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.4, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function ballStateKey(g, c) { if (g.holeDelay > 0) return g.pickedUp ? 'golf.ballPicked' : 'golf.ballHoled'; if (c.ball.holed) return 'golf.ballHoled'; if (c.ball.moving) return 'golf.ballRolling'; return 'golf.ballReady'; }
  function statusMessage() { const g = state.game, c = Core.counts(g); if (g.phase === 'ready') return t('golf.readyStatus'); if (g.phase === 'won') return format(t('golf.wonStatus'), { strokes: g.totalStrokes, par: g.totalPar }); return format(t('golf.playingStatus'), { hole: g.hole, par: c.par, strokes: g.strokes }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing'; [[leftBtn, leftActive()], [rightBtn, rightActive()], [puttBtn, keyCharging || ptrCharging.size > 0]].forEach(([b, act]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', playing && act); } }); }
  function renderStats() {
    const g = state.game, c = Core.counts(g); updateButtons(); strokesEl.textContent = String(c.combinedStrokes); parEl.textContent = String(c.par); holeEl.textContent = `${c.hole} / 9`; roundParEl.textContent = String(c.totalPar); bestEl.textContent = state.best === null ? t('golf.bestNone') : format(t('golf.bestLine'), { best: state.best });
    const deg = Math.round(c.aim * 180 / Math.PI); aimEl.textContent = format(t('golf.aimValue'), { deg: deg > 0 ? '+' + deg : String(deg) }); aimEl.className = c.aim === 0 ? '' : 'is-calm'; powerEl.textContent = `${Math.round(c.power * 100)}%`; powerEl.className = c.charging ? 'is-warn' : ''; ballEl.textContent = t(ballStateKey(g, c)); ballEl.className = c.ball.moving ? 'is-warn' : c.ball.holed || g.holeDelay > 0 ? 'is-calm' : '';
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', log = state.game.log, len = log.length, last = log[len - 1], sig = lang + '|' + len + '|' + (last ? last.key : ''); if (state.logSig === sig) return; state.logSig = sig; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('golf.logReady'); logEl.appendChild(p); return; }
    log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('golf.readyTitle'); journeyText.textContent = t('golf.readyText'); journeyNext.textContent = t('golf.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('golf.readyTitle'); journeyText.textContent = t('golf.readyText'); journeyNext.textContent = t('golf.startRun'); }
    else { journeyTitle.textContent = t('golf.wonTitle'); journeyText.textContent = format(t('golf.wonText'), { strokes: g.totalStrokes, par: g.totalPar, best }); journeyNext.textContent = t('golf.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 140) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.55 * (0.5 + Math.random() * 0.6), maxLife: 0.55, color, size: 2.5 * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 100, W - 100), y: clamp(y, HH + 26, H - 26), text, color: color || '#fef08a', life: life || 1.05, maxLife: life || 1.05, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.45, maxLife: maxLife || 0.45, radius: radius || 10, speed: speed || 150 }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 150) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game, c = Core.counts(g);
    events.forEach((ev) => {
      if (ev.type === 'putt') { burst(fx(ev.x), fy(ev.y), '#fef3c7', 10, 120); ring(fx(ev.x), fy(ev.y), 'rgba(254, 249, 195, ALPHA)', 0.34, 12, 130); }
      else if (ev.type === 'bounce') { burst(fx(ev.x), fy(ev.y), '#fde68a', 4, 80, 0.3); }
      else if (ev.type === 'holed') { const x = fx(ev.x), y = fy(ev.y); burst(x, y, '#fde047', 26, 210); burst(x, y, '#4ade80', 14, 160); ring(x, y, 'rgba(253, 224, 71, ALPHA)', 0.55, 14, 170); popup(x, y - 46, t('golf.holedPopup'), '#fef08a', true, 1.1); state.flashUntil = now + 180; state.flashColor = 'rgba(253, 224, 71, 0.18)'; state.shakeUntil = now + 180; }
      else if (ev.type === 'holeEnd') { popup(360, 300, format(ev.pickedUp ? t('golf.pickedPopup') : t('golf.holeDonePopup'), { hole: ev.hole, strokes: ev.strokes, par: ev.par }), ev.pickedUp ? '#fecaca' : '#bbf7d0', true, 1.35); }
      else if (ev.type === 'holeStart') { state.banner = { title: format(t('golf.holeBanner'), { hole: ev.hole, par: ev.par }), sub: t('golf.holeBannerSub'), until: now + 1500, lost: false }; state.logSig = null; }
      else if (ev.type === 'matchEnd') { syncBest(true, ev.strokes); burst(fx(c.cup.x), fy(c.cup.y), '#fde047', 42, 250); burst(fx(c.cup.x), fy(c.cup.y), '#4ade80', 24, 200); state.banner = { title: t('golf.roundBanner'), sub: format(t('golf.roundBannerSub'), { strokes: ev.strokes, par: ev.par }), until: now + 2300, lost: false }; state.flashUntil = now + 240; state.flashColor = 'rgba(253, 224, 71, 0.22)'; renderAll(); window.setTimeout(() => { if (state.game.phase === 'won') scrollJourney(); }, 40); }
    });
  }
  function flush() { const ev = Core.update(state.game, 0.0001); if (ev.length) handleEvents(ev); }
  function clearInput() { keyLeft.clear(); keyRight.clear(); ptrLeft.clear(); ptrRight.clear(); keyCharging = false; ptrCharging.clear(); state.acc = 0; if (state.game && state.game.phase === 'playing') { Core.setAim(state.game, { left: false, right: false }); Core.setCharge(state.game, false); } }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') { Core.setAim(g, { left: leftActive(), right: rightActive() }); state.acc += delta; let steps = 0; while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; } if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; updateButtons(); } else state.acc = 0;
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; state.logSig = null; state.banner = { title: t('golf.bannerTitle'), sub: t('golf.bannerSub'), until: now + 1500, lost: false }; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; if (key === 'ArrowLeft' || key === 'a') { event.preventDefault(); keyLeft.add(key); updateButtons(); return; } if (key === 'ArrowRight' || key === 'd') { event.preventDefault(); keyRight.add(key); updateButtons(); return; }
    if (key === ' ' || key === 'Enter') { event.preventDefault(); if (!event.repeat && !keyCharging) { keyCharging = Core.setCharge(state.game, true); updateButtons(); } }
  });
  document.addEventListener('keyup', (event) => {
    const key = keyName(event.key); if (key === 'ArrowLeft' || key === 'a') keyLeft.delete(key); else if (key === 'ArrowRight' || key === 'd') keyRight.delete(key); else if (key === ' ' || key === 'Enter') { if (keyCharging) { keyCharging = false; if (ptrCharging.size === 0) { Core.setCharge(state.game, false); flush(); } } } updateButtons();
  });
  window.addEventListener('blur', () => { clearInput(); updateButtons(); });
  function bindAim(btn, set) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; set.add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (set.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); }
  bindAim(leftBtn, ptrLeft); bindAim(rightBtn, ptrRight);
  if (puttBtn) { puttBtn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { puttBtn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; if (Core.setCharge(state.game, true)) { ptrCharging.add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtons(); } }); const rel = (event) => { if (ptrCharging.delete(event.pointerId)) { if (!keyCharging && ptrCharging.size === 0) { Core.setCharge(state.game, false); flush(); } updateButtons(); } }; puttBtn.addEventListener('pointerup', rel); puttBtn.addEventListener('pointercancel', rel); puttBtn.addEventListener('lostpointercapture', rel); puttBtn.addEventListener('click', (event) => { if (event.detail === 0 && state.game.phase === 'playing') { if (Core.setCharge(state.game, true)) { Core.setCharge(state.game, false); flush(); } } }); }
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; state.logSig = null; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.MiniGolfGame = { getState: () => state.game, getBest: () => state.best };
})();
