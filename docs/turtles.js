(function () {
  const Core = window.TurtlesCore; if (!Core) return;
  const canvas = document.getElementById('turtles-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('turtles-journey'), journeyTitle = $('turtles-journey-title'), journeyText = $('turtles-journey-text'), journeyNext = $('turtles-journey-next');
  const logEl = $('turtles-log'), statusDot = $('turtles-status-dot'), statusText = $('turtles-status-text');
  const scoreEl = $('turtles-score'), livesEl = $('turtles-lives'), rescuedEl = $('turtles-rescued'), carriedEl = $('turtles-carried'), bestEl = $('turtles-best');
  const fieldEl = $('turtles-field-left'), capEl = $('turtles-capacity'), enemiesEl = $('turtles-enemy-count'), newButton = $('turtles-new');
  const btns = { up: $('turtles-btn-up'), down: $('turtles-btn-down'), left: $('turtles-btn-left'), right: $('turtles-btn-right') };
  const W = Core.W, H = Core.H, HH = Core.HH, TILE = Core.TILE, OX = Core.OX, OY = Core.OY, COLS = Core.COLS, ROWS = Core.ROWS, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-turtles-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.25)', shakeUntil: 0, logLang: null, logLength: -1 };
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
  function activeDir() { let last = null; for (const v of ptrDirs.values()) last = v; if (last) return last; for (const v of keyDirs.values()) last = v; return last; }
  function tx(x) { return OX + x * TILE; } function ty(y) { return OY + y * TILE; }

  function drawWall(x, y, px, py) {
    const g = ctx.createLinearGradient(px, py, px + TILE, py + TILE); g.addColorStop(0, '#0f766e'); g.addColorStop(0.5, '#115e59'); g.addColorStop(1, '#134e4a'); ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE); ctx.fillStyle = 'rgba(94, 234, 212, 0.22)'; ctx.fillRect(px, py, TILE, 4); ctx.strokeStyle = 'rgba(3, 24, 26, 0.55)'; ctx.lineWidth = 1.5; ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1); ctx.fillStyle = 'rgba(45, 212, 191, 0.18)'; ctx.beginPath(); ctx.arc(px + 12, py + 26, 4, 0, TAU); ctx.arc(px + 31, py + 14, 3, 0, TAU); ctx.fill(); // coral bubbles
    void x; void y;
  }
  function drawFloor(px, py, x, y, now) { const alt = (x + y) % 2 === 0; ctx.fillStyle = alt ? '#164e63' : '#155e75'; ctx.fillRect(px, py, TILE, TILE); ctx.strokeStyle = 'rgba(103, 232, 249, 0.1)'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1); if ((x * 7 + y * 11) % 9 === 0) { ctx.fillStyle = `rgba(125, 211, 252, ${0.14 + 0.06 * Math.sin(now / 500 + x + y)})`; ctx.beginPath(); ctx.arc(px + 22, py + 24, 2, 0, TAU); ctx.fill(); } }
  function drawExit(px, py, now) {
    const cx = px + TILE / 2, cy = py + TILE / 2, pulse = 0.65 + 0.35 * Math.sin(now / 240); ctx.save(); ctx.shadowColor = '#fde047'; ctx.shadowBlur = 14 * pulse; ctx.fillStyle = 'rgba(250, 204, 21, 0.3)'; ctx.beginPath(); ctx.arc(cx, cy, 18, 0, TAU); ctx.fill(); ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(cx, cy, 17, 0, TAU); ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx + 11, cy + 7); ctx.lineTo(cx - 11, cy + 7); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#78350f'; ctx.fillRect(cx - 3.5, cy - 1, 7, 9); ctx.restore();
  }
  function drawBaby(b, now) { const px = tx(b.x) + TILE / 2, py = ty(b.y) + TILE / 2 + Math.sin(now / 300 + b.id) * 1.6; ctx.save(); ctx.translate(px, py); ctx.shadowColor = '#4ade80'; ctx.shadowBlur = 8; ctx.fillStyle = '#86efac'; ctx.beginPath(); ctx.ellipse(-12, 0, 5, 3.4, 0.3, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, 2, 12, 9, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#16a34a'; ctx.strokeStyle = '#bbf7d0'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(187, 247, 208, 0.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.moveTo(0, -9); ctx.lineTo(0, 9); ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = '#bbf7d0'; ctx.beginPath(); ctx.arc(11, -5, 4.6, 0, TAU); ctx.fill(); ctx.fillStyle = '#052e16'; ctx.beginPath(); ctx.arc(12.5, -6, 1.3, 0, TAU); ctx.fill(); ctx.restore(); }
  function drawMother(g, now) {
    const p = g.player, c = Core.counts(g), px = tx(p.x) + TILE / 2, py = ty(p.y) + TILE / 2 + Math.sin(now / 180) * 1.6, blink = p.invuln > 0 && Math.floor(now / 85) % 2 === 0; ctx.save(); ctx.translate(px, py); if (blink) ctx.globalAlpha = 0.42;
    ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 10; ctx.fillStyle = '#5eead4'; ctx.beginPath(); ctx.ellipse(0, 1, 17, 13, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#0f766e'; ctx.strokeStyle = '#ccfbf1'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(204, 251, 241, 0.75)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.moveTo(0, -14); ctx.lineTo(0, 14); ctx.stroke();
    // flippers & head
    ctx.fillStyle = '#99f6e4'; ctx.beginPath(); ctx.ellipse(-16, 10, 7, 4, -0.5, 0, TAU); ctx.ellipse(16, 10, 7, 4, 0.5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(15, -10, 6.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#042f2e'; ctx.beginPath(); ctx.arc(17, -11, 1.6, 0, TAU); ctx.fill();
    // carried babies as tiny shells on back
    for (let i = 0; i < c.carried; i += 1) { const bx = -11 + (i % 2) * 11, by = -9 + Math.floor(i / 2) * 9; ctx.fillStyle = '#4ade80'; ctx.strokeStyle = '#dcfce7'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(bx, by, 4.8, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.restore();
    if (p.invuln > 0) { ctx.save(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.arc(px, py, 28, now / 250, now / 250 + TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
  }
  function drawEnemy(e, now) { const px = tx(e.x) + TILE / 2, py = ty(e.y) + TILE / 2 + Math.sin(now / 200 + e.id) * 2; ctx.save(); ctx.translate(px, py); ctx.shadowColor = e.color; ctx.shadowBlur = 10; ctx.fillStyle = e.color; ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 2, 15, 11, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(-15, -5, 5, 0, TAU); ctx.arc(15, -5, 5, 0, TAU); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-5, -2, 2.4, 0, TAU); ctx.arc(5, -2, 2.4, 0, TAU); ctx.fill(); ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-4, 6); ctx.lineTo(0, 9); ctx.lineTo(4, 6); ctx.stroke(); ctx.restore(); }
  function drawHeader(g) {
    const c = Core.counts(g); const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#082f49'); hd.addColorStop(0.55, '#155e75'); hd.addColorStop(1, '#082f49'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#2dd4bf'); line.addColorStop(0.5, '#38bdf8'); line.addColorStop(1, '#fde047'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#2dd4bf'; ctx.shadowBlur = 10; ctx.fillStyle = '#ecfeff'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('turtles.logo'), 20, 21); ctx.restore(); ctx.fillStyle = 'rgba(134, 239, 172, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('turtles.logoSub'), 21, 43);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('turtles.headerGoal'), { delivered: c.delivered, carried: c.carried, capacity: c.capacity }), 360, 19);
    // carry pips
    const segs = c.capacity, sw = 32, gap = 5, sx0 = 360 - (segs * sw + (segs - 1) * gap) / 2; for (let i = 0; i < segs; i += 1) { rr(sx0 + i * (sw + gap), 35, sw, 8, 4); ctx.fillStyle = i < c.carried ? '#4ade80' : 'rgba(226,232,240,0.16)'; ctx.fill(); }
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fef3c7'; ctx.fillText(format(t('turtles.headerScore'), { score: g.score }), W - 20, 13); ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('turtles.headerLives'), { lives: g.lives }), W - 20, 27); ctx.fillStyle = '#a5f3fc'; ctx.fillText(format(t('turtles.headerCarry'), { carried: c.carried, capacity: c.capacity }), W - 20, 41);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.font = `${p.big ? '900 24px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 610, h = 86, x = (W - w) / 2, y = 258; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(6, 20, 28, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(248, 113, 113, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#ef4444' : '#fbbf24'; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game, c = Core.counts(g); ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, HH, 0, H); bg.addColorStop(0, '#031b2b'); bg.addColorStop(0.5, '#052e3f'); bg.addColorStop(1, '#02131f'); ctx.fillStyle = bg; ctx.fillRect(0, HH, W, H - HH);
    for (let i = 0; i < 34; i += 1) { const bx = (i * 191 + 37) % W, by = H - ((i * 97 + ((now / 45 + i * 80) % (H - HH))) % (H - HH - 8)); ctx.fillStyle = `rgba(125, 211, 252, ${0.1 + 0.05 * Math.sin(now / 600 + i)})`; ctx.beginPath(); ctx.arc(bx, by, 1.5 + (i % 3), 0, TAU); ctx.fill(); }
    rr(OX - 12, OY - 12, COLS * TILE + 24, ROWS * TILE + 24, 16); ctx.fillStyle = '#082f49'; ctx.fill(); ctx.strokeStyle = 'rgba(94, 234, 212, 0.55)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    for (let y = 0; y < ROWS; y += 1) for (let x = 0; x < COLS; x += 1) { const ch = Core.MAP[y][x], px = tx(x), py = ty(y); if (ch === '#') drawWall(x, y, px, py); else { drawFloor(px, py, x, y, now); if (x === Core.EXIT.x && y === Core.EXIT.y) drawExit(px, py, now); } }
    for (const b of c.babies) if (b.state === 'field') drawBaby(b, now);
    for (const e of c.enemies) drawEnemy(e, now);
    drawMother(g, now); drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.45, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function statusMessage() { const g = state.game, c = Core.counts(g); if (g.phase === 'ready') return t('turtles.readyStatus'); if (g.phase === 'won') return t('turtles.wonStatus'); if (g.phase === 'lost') return t('turtles.lostStatus'); return format(t('turtles.playingStatus'), { carried: c.carried, capacity: c.capacity, delivered: c.delivered, total: c.total, lives: g.lives }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing'; Object.values(btns).forEach(b => { if (b) b.disabled = !playing; }); }
  function renderStats() {
    const g = state.game, c = Core.counts(g); updateButtons(); scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); rescuedEl.textContent = `${c.delivered} / ${c.total}`; carriedEl.textContent = `${c.carried} / ${c.capacity}`; carriedEl.className = c.carried >= c.capacity ? 'is-warn' : c.carried > 0 ? 'is-calm' : ''; bestEl.textContent = state.best === null ? t('turtles.bestNone') : format(t('turtles.bestLine'), { best: state.best }); fieldEl.textContent = String(c.remainingField); fieldEl.className = c.remainingField === 0 ? 'is-calm' : ''; capEl.textContent = String(c.capacity); enemiesEl.textContent = String(c.enemies.length);
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', len = state.game.log.length, last = state.game.log[len - 1], sig = lang + '|' + len + '|' + (last ? last.key : ''); if (state.logSig === sig) return; state.logSig = sig; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('turtles.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('turtles.readyTitle'); journeyText.textContent = t('turtles.readyText'); journeyNext.textContent = t('turtles.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('turtles.readyTitle'); journeyText.textContent = t('turtles.readyText'); journeyNext.textContent = t('turtles.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('turtles.wonTitle'); journeyText.textContent = format(t('turtles.wonText'), { score: g.score, best }); journeyNext.textContent = t('turtles.playAgain'); }
    else { journeyTitle.textContent = t('turtles.lostTitle'); journeyText.textContent = format(t('turtles.lostText'), { score: g.score, best, delivered: g.delivered }); journeyNext.textContent = t('turtles.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 120) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 * (0.5 + Math.random() * 0.6), maxLife: 0.5, color, size: 2.4 * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 100, W - 100), y: clamp(y, HH + 26, H - 26), text, color: color || '#fef08a', life: life || 0.95, maxLife: life || 0.95, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.4, maxLife: maxLife || 0.4, radius: radius || 10, speed: speed || 150 }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 150) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      const px = tx(ev.x !== undefined ? ev.x : g.player.x) + TILE / 2, py = ty(ev.y !== undefined ? ev.y : g.player.y) + TILE / 2;
      if (ev.type === 'pickup') { burst(px, py, '#86efac', 12, 120); ring(px, py, 'rgba(134, 239, 172, ALPHA)', 0.4, 10, 120); popup(px, py - 28, t('turtles.pickupPopup'), '#bbf7d0', false, 0.8); }
      else if (ev.type === 'dropoff') { burst(px, py, '#fde047', ev.count * 6 + 8, 190); burst(px, py, '#4ade80', 10, 140); ring(px, py, 'rgba(253, 224, 71, ALPHA)', 0.5, 14, 160); popup(px, py - 36, format(t('turtles.dropoffPopup'), { points: ev.points }), '#fef08a', true, 1.05); }
      else if (ev.type === 'hit') { burst(px, py, '#fb7185', 26, 210); burst(px, py, '#fde68a', 12, 150); popup(W / 2, 468, t('turtles.hitPopup'), '#fecaca', true, 1.05); state.flashUntil = now + 240; state.flashColor = 'rgba(251, 113, 133, 0.25)'; state.shakeUntil = now + 350; clearInput(); }
      else if (ev.type === 'respawn') { const rx = tx(ev.x) + TILE / 2, ry = ty(ev.y) + TILE / 2; burst(rx, ry, '#7dd3fc', 14, 110); ring(rx, ry, 'rgba(125, 211, 252, ALPHA)', 0.5, 12, 130); }
      else if (ev.type === 'win') { burst(px, py, '#fde047', 36, 240); burst(px, py, '#22d3ee', 20, 180); state.banner = { title: t('turtles.winBanner'), sub: format(t('turtles.winBannerSub'), { score: ev.score }), until: now + 2000, lost: false }; state.flashUntil = now + 220; state.flashColor = 'rgba(253, 224, 71, 0.2)'; }
      else if (ev.type === 'matchEnd') { clearInput(); syncBest(); if (ev.won) { state.banner = { title: t('turtles.winBanner'), sub: format(t('turtles.winBannerSub'), { score: ev.score }), until: now + 2000, lost: false }; } else { burst(px, py, '#fb7185', 28, 220); state.banner = { title: t('turtles.lostBanner'), sub: format(t('turtles.lostBannerSub'), { score: ev.score }), until: now + 1800, lost: true }; } renderAll(); window.setTimeout(() => { if (state.game.phase !== 'playing') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { keyDirs.clear(); ptrDirs.clear(); state.acc = 0; }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); if (dir) Core.move(g, dir);
      if (g.phase !== 'playing') { const tail = Core.update(g, 0.0001); if (tail.length) handleEvents(tail); }
      else { state.acc += delta; let steps = 0; while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; } if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; }
    } else state.acc = 0;
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; state.logSig = null; state.banner = { title: t('turtles.bannerTitle'), sub: t('turtles.bannerSub'), until: now + 1500, lost: false }; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; let dir = null; if (key === 'ArrowUp' || key === 'w') dir = 'up'; else if (key === 'ArrowDown' || key === 's') dir = 'down'; else if (key === 'ArrowLeft' || key === 'a') dir = 'left'; else if (key === 'ArrowRight' || key === 'd') dir = 'right';
    if (dir) { event.preventDefault(); keyDirs.set(key, dir); }
  });
  document.addEventListener('keyup', (event) => { keyDirs.delete(keyName(event.key)); });
  window.addEventListener('blur', () => { clearInput(); });
  Object.entries(btns).forEach(([dir, btn]) => { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; ptrDirs.set(event.pointerId, dir); btn.classList.add('is-active'); canvas.focus({ preventScroll: true }); }); const rel = (event) => { if (ptrDirs.delete(event.pointerId)) btn.classList.remove('is-active'); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; state.logSig = null; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.TurtlesGame = { getState: () => state.game, getBest: () => state.best };
})();
