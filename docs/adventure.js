(function () {
  const Core = window.AdventureCore; if (!Core) return;
  const canvas = document.getElementById('adventure-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('adventure-journey'), journeyTitle = $('adventure-journey-title'), journeyText = $('adventure-journey-text'), journeyNext = $('adventure-journey-next');
  const logEl = $('adventure-log'), statusDot = $('adventure-status-dot'), statusText = $('adventure-status-text');
  const scoreEl = $('adventure-score'), livesEl = $('adventure-lives'), keysEl = $('adventure-keys-count'), dragonsEl = $('adventure-dragons-count'), bestEl = $('adventure-best');
  const swordEl = $('adventure-sword-status'), chaliceEl = $('adventure-chalice-status'), goalEl = $('adventure-goal-status'), newButton = $('adventure-new');
  const btns = { up: $('adventure-btn-up'), down: $('adventure-btn-down'), left: $('adventure-btn-left'), right: $('adventure-btn-right') };
  const W = Core.W, H = Core.H, HH = Core.HH, TILE = Core.TILE, OX = Core.OX, OY = Core.OY, COLS = Core.COLS, ROWS = Core.ROWS, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-adventure-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.25)', shakeUntil: 0, logLang: null, logLength: -1 };
  const keyDirs = new Map(), pointerDirs = new Map();
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function activeDir() { let last = null; for (const v of pointerDirs.values()) last = v; if (last) return last; for (const v of keyDirs.values()) last = v; return last; }
  function tx(x) { return OX + x * TILE; } function ty(y) { return OY + y * TILE; }

  function drawFloorTile(x, y, ch, now) {
    const px = tx(x), py = ty(y);
    const g = ctx.createLinearGradient(px, py, px + TILE, py + TILE); g.addColorStop(0, '#1e293b'); g.addColorStop(1, '#141c2e'); ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.16)'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    if (ch === 'H') { const pulse = 0.55 + 0.25 * Math.sin(now / 260); ctx.fillStyle = `rgba(250, 204, 21, ${pulse * 0.36})`; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4); ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)'; ctx.lineWidth = 2; ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8); ctx.fillStyle = '#fef08a'; ctx.font = '900 15px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('H', px + TILE / 2, py + TILE / 2 + 1); }
  }
  function drawWallTile(x, y) {
    const px = tx(x), py = ty(y), g = ctx.createLinearGradient(px, py, px, py + TILE); g.addColorStop(0, '#64748b'); g.addColorStop(0.18, '#475569'); g.addColorStop(1, '#1e293b'); ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.16)'; ctx.fillRect(px, py, TILE, 4); ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)'; ctx.lineWidth = 1.5; ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1); ctx.fillStyle = 'rgba(15, 23, 42, 0.35)'; ctx.fillRect(px + 12, py + 14, 16, 2); ctx.fillRect(px + 9, py + 27, 22, 2);
  }
  function drawGate(ch, px, py, now) {
    const blue = ch === 'D', col = blue ? '#38bdf8' : '#fb7185', dark = blue ? '#075985' : '#7f1d1d'; ctx.save(); const pulse = 0.78 + 0.22 * Math.sin(now / 210); rr(px + 5, py + 4, TILE - 10, TILE - 8, 8); ctx.fillStyle = dark; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.shadowColor = col; ctx.shadowBlur = 8 * pulse; ctx.stroke(); ctx.shadowBlur = 0; ctx.strokeStyle = col; ctx.lineWidth = 3; for (let i = 0; i < 4; i += 1) { ctx.beginPath(); ctx.moveTo(px + 11 + i * 6, py + 8); ctx.lineTo(px + 11 + i * 6, py + TILE - 8); ctx.stroke(); } ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 5, 0, TAU); ctx.fill(); ctx.restore();
  }
  function drawItem(ch, px, py, now) {
    const cx = px + TILE / 2, cy = py + TILE / 2 + Math.sin(now / 260 + px) * 2;
    ctx.save(); ctx.translate(cx, cy);
    if (ch === 'B' || ch === 'R') { const col = ch === 'B' ? '#38bdf8' : '#fb7185'; ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-7, 0, 6, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(13, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(8, 6); ctx.moveTo(13, 0); ctx.lineTo(13, 5); ctx.stroke(); }
    else if (ch === 'T') { ctx.shadowColor = '#fde047'; ctx.shadowBlur = 12; ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(9, 0); ctx.lineTo(0, 12); ctx.lineTo(-9, 0); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fef9c3'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, TAU); ctx.fill(); }
    else if (ch === 'W') { ctx.shadowColor = '#e2e8f0'; ctx.shadowBlur = 10; ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-10, 9); ctx.lineTo(10, -11); ctx.stroke(); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(-4, 12); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-9, 8); ctx.lineTo(-13, 12); ctx.stroke(); }
    else if (ch === 'C') { ctx.shadowColor = '#fde047'; ctx.shadowBlur = 16; ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.moveTo(-11, -4); ctx.quadraticCurveTo(-9, 12, 0, 12); ctx.quadraticCurveTo(9, 12, 11, -4); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#f59e0b'; ctx.fillRect(-12, -7, 24, 4); ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(0, 2, 3, 0, TAU); ctx.fill(); ctx.fillStyle = '#fbbf24'; ctx.fillRect(-2, 12, 4, 4); ctx.fillRect(-7, 15, 14, 3); }
    ctx.restore();
  }
  function drawDragon(d, now) { const px = tx(d.x) + TILE / 2, py = ty(d.y) + TILE / 2 + Math.sin(now / 180 + d.id) * 2; const colors = { orange: ['#fb923c', '#9a3412'], green: ['#4ade80', '#166534'], red: ['#f87171', '#991b1b'] }[d.color] || ['#fb923c', '#9a3412'];
    ctx.save(); ctx.translate(px, py); ctx.shadowColor = colors[0]; ctx.shadowBlur = 9; const flap = Math.sin(now / 120 + d.id * 2) * 5; ctx.fillStyle = colors[1]; ctx.beginPath(); ctx.moveTo(-8, -2); ctx.quadraticCurveTo(-22, -12 - flap, -17, 5); ctx.quadraticCurveTo(-11, 2, -8, 3); ctx.fill(); ctx.beginPath(); ctx.moveTo(8, -2); ctx.quadraticCurveTo(22, -12 - flap, 17, 5); ctx.quadraticCurveTo(11, 2, 8, 3); ctx.fill(); ctx.fillStyle = colors[0]; ctx.beginPath(); ctx.ellipse(0, 2, 11, 12, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, -9, 9, 8, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(-4, -11, 2.2, 0, TAU); ctx.arc(4, -11, 2.2, 0, TAU); ctx.fill(); ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-4, -11, 1, 0, TAU); ctx.arc(4, -11, 1, 0, TAU); ctx.fill(); ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.moveTo(-7, -17); ctx.lineTo(-9, -23); ctx.lineTo(-3, -17); ctx.closePath(); ctx.moveTo(7, -17); ctx.lineTo(9, -23); ctx.lineTo(3, -17); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -3, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); ctx.restore();
  }
  function drawPlayer(g, now) {
    const p = g.player, px = tx(p.x) + TILE / 2, py = ty(p.y) + TILE / 2, blink = p.invuln > 0 && Math.floor(now / 85) % 2 === 0; ctx.save(); ctx.translate(px, py + Math.sin(now / 170) * 1.5); if (blink) ctx.globalAlpha = 0.4;
    if (g.hasChalice) { ctx.save(); ctx.shadowColor = '#fde047'; ctx.shadowBlur = 16; ctx.fillStyle = 'rgba(253, 224, 71, 0.28)'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill(); ctx.restore(); }
    ctx.shadowColor = '#60a5fa'; ctx.shadowBlur = 10; ctx.fillStyle = '#1d4ed8'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fill(); ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.2; ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -3, 6, 0, TAU); ctx.fill(); ctx.fillStyle = '#f8fafc'; ctx.fillRect(-8, -10, 16, 4); ctx.fillStyle = '#1e3a8a'; ctx.beginPath(); ctx.arc(-2.5, -3.5, 1.3, 0, TAU); ctx.arc(3, -3.5, 1.3, 0, TAU); ctx.fill();
    if (g.hasSword) { ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(9, 4); ctx.lineTo(19, -7); ctx.stroke(); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(8, -1); ctx.lineTo(14, 5); ctx.stroke(); }
    if (g.hasChalice) { ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.moveTo(7, 8); ctx.lineTo(13, 8); ctx.lineTo(12, 13); ctx.lineTo(8, 13); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  function drawHeader(g) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#0f172a'); hd.addColorStop(0.55, '#1e293b'); hd.addColorStop(1, '#0b1120'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#38bdf8'); line.addColorStop(0.5, '#a855f7'); line.addColorStop(1, '#fde047'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 10; ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('adventure.logo'), 20, 21); ctx.restore(); ctx.fillStyle = 'rgba(125, 211, 252, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('adventure.logoSub'), 21, 43);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('adventure.headerGoal'), { dragons: g.dragons.filter(d => !d.dead).length }), W / 2, 19);
    ctx.fillStyle = '#a5f3fc'; ctx.font = '800 9px "Trebuchet MS", sans-serif'; ctx.fillText(g.hasChalice ? t('adventure.headerChaliceGo') : t('adventure.headerFind'), W / 2, 37);
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fef3c7'; ctx.fillText(format(t('adventure.headerScore'), { score: g.score }), W - 20, 13); ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('adventure.headerLives'), { lives: g.lives }), W - 20, 27); ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('adventure.headerKeys'), { blue: g.keys.blue ? 1 : 0, red: g.keys.red ? 1 : 0 }), W - 20, 41);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.font = `${p.big ? '900 24px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 610, h = 86, x = (W - w) / 2, y = 280; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(7, 12, 28, 0.94)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(248, 113, 113, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#ef4444' : '#fbbf24'; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, HH, 0, H); bg.addColorStop(0, '#0b1120'); bg.addColorStop(0.5, '#111827'); bg.addColorStop(1, '#070b16'); ctx.fillStyle = bg; ctx.fillRect(0, HH, W, H - HH);
    // outer frame
    rr(OX - 10, OY - 10, COLS * TILE + 20, ROWS * TILE + 20, 12); ctx.fillStyle = '#0f172a'; ctx.fill(); ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    let dragonCount = 0;
    for (let y = 0; y < ROWS; y += 1) for (let x = 0; x < COLS; x += 1) {
      const ch = g.grid[y][x], px = tx(x), py = ty(y);
      if (ch === '#') drawWallTile(x, y); else drawFloorTile(x, y, ch, now);
      if (ch === 'D' || ch === 'G') drawGate(ch, px, py, now); else if (ch === 'B' || ch === 'R' || ch === 'T' || ch === 'W' || ch === 'C') drawItem(ch, px, py, now);
    }
    g.dragons.forEach(d => { if (!d.dead) { drawDragon(d, now); dragonCount += 1; } }); drawPlayer(g, now); drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.48, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function keyCount(g) { return (g.keys.blue ? 1 : 0) + (g.keys.red ? 1 : 0); }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('adventure.readyStatus'); if (g.phase === 'won') return t('adventure.wonStatus'); if (g.phase === 'lost') return t('adventure.lostStatus'); return format(t('adventure.playingStatus'), { score: g.score, lives: g.lives, dragons: g.dragons.filter(d => !d.dead).length }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing'; Object.values(btns).forEach(b => { if (b) b.disabled = !playing; }); }
  function renderStats() {
    const g = state.game; updateButtons(); scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); keysEl.textContent = String(keyCount(g)); dragonsEl.textContent = String(g.dragons.filter(d => !d.dead).length);
    swordEl.textContent = t(g.hasSword ? 'adventure.swordYes' : 'adventure.swordNo'); swordEl.className = g.hasSword ? 'is-calm' : '';
    chaliceEl.textContent = t(g.hasChalice ? 'adventure.chaliceYes' : 'adventure.chaliceNo'); chaliceEl.className = g.hasChalice ? 'is-calm' : '';
    goalEl.textContent = t(g.hasChalice ? 'adventure.goalReturn' : 'adventure.goalFind'); goalEl.className = g.hasChalice ? 'is-calm' : '';
    bestEl.textContent = state.best === null ? t('adventure.bestNone') : format(t('adventure.bestLine'), { best: state.best });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', len = state.game.log.length; if (state.logLang === lang && state.logLength === len) return; state.logLang = lang; state.logLength = len; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('adventure.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('adventure.readyTitle'); journeyText.textContent = t('adventure.readyText'); journeyNext.textContent = t('adventure.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('adventure.readyTitle'); journeyText.textContent = t('adventure.readyText'); journeyNext.textContent = t('adventure.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('adventure.wonTitle'); journeyText.textContent = format(t('adventure.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('adventure.playAgain'); }
    else { journeyTitle.textContent = t('adventure.lostTitle'); journeyText.textContent = format(t('adventure.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('adventure.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed, opts) { const o = opts || {}; for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift === undefined ? 12 : o.lift), life: (o.life || 0.55) * (0.5 + Math.random() * 0.6), maxLife: o.life || 0.55, color, size: (o.size || 2.5) * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 110, W - 110), y: clamp(y, HH + 26, H - 26), text, color: color || '#fef08a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.45, maxLife: maxLife || 0.45, radius: radius || 10, speed: speed || 130 }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 130) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function itemText(item, points) { return format(t('adventure.pickupPopup'), { points }); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      const cx = tx(ev.x) + TILE / 2, cy = ty(ev.y) + TILE / 2;
      if (ev.type === 'pickup') { const color = ev.item === 'blueKey' ? '#38bdf8' : ev.item === 'redKey' ? '#fb7185' : ev.item === 'sword' ? '#e2e8f0' : '#fde047'; burst(cx, cy, color, ev.item === 'chalice' ? 26 : 14, ev.item === 'chalice' ? 190 : 130); ring(cx, cy, ev.item === 'chalice' ? 'rgba(253, 224, 71, ALPHA)' : 'rgba(125, 211, 252, ALPHA)', 0.45, 10, 120); popup(cx, cy - 24, itemText(ev.item, ev.points), color, ev.item === 'chalice', 1.0); if (ev.item === 'chalice') { state.flashUntil = now + 220; state.flashColor = 'rgba(253, 224, 71, 0.2)'; state.shakeUntil = now + 180; } }
      else if (ev.type === 'gate') { const color = ev.color === 'blue' ? '#38bdf8' : '#fb7185'; burst(cx, cy, color, 18, 150); popup(cx, cy - 24, t('adventure.gatePopup'), color, false, 0.95); popup(cx, cy + 4, format(t('adventure.gatePopup'), {}), color, false, 0.01); state.shakeUntil = now + 120; }
      else if (ev.type === 'dragonKill') { const col = ev.color === 'green' ? '#4ade80' : ev.color === 'red' ? '#f87171' : '#fb923c'; burst(cx, cy, col, 22, 190); burst(cx, cy, '#fef3c7', 8, 130); ring(cx, cy, 'rgba(251, 146, 60, ALPHA)', 0.45, 12, 140); popup(cx, cy - 26, format(t('adventure.dragonPopup'), { points: ev.points }), '#fef08a', false, 1.0); state.shakeUntil = now + 160; }
      else if (ev.type === 'hit') { burst(cx, cy, '#fb7185', 24, 210); burst(cx, cy, '#fde68a', 10, 150); popup(W / 2, 470, t('adventure.hitPopup'), '#fecaca', true, 1.1); state.flashUntil = now + 240; state.flashColor = 'rgba(251, 113, 133, 0.27)'; state.shakeUntil = now + 350; clearInput(); }
      else if (ev.type === 'respawn') { const rx = tx(ev.x) + TILE / 2, ry = ty(ev.y) + TILE / 2; burst(rx, ry, '#7dd3fc', 14, 110); ring(rx, ry, 'rgba(125, 211, 252, ALPHA)', 0.5, 12, 130); }
      else if (ev.type === 'win') { burst(cx, cy, '#fde047', 36, 240); burst(cx, cy, '#38bdf8', 20, 180); state.banner = { title: t('adventure.winBanner'), sub: format(t('adventure.winBannerSub'), { score: ev.score }), until: now + 1900, lost: false }; state.flashUntil = now + 200; state.flashColor = 'rgba(253, 224, 71, 0.2)'; }
      else if (ev.type === 'matchEnd') { clearInput(); syncBest(); if (ev.won) { state.banner = { title: t('adventure.winBanner'), sub: format(t('adventure.winBannerSub'), { score: ev.score }), until: now + 2000, lost: false }; } else { burst(cx, cy, '#fb7185', 28, 220); state.banner = { title: t('adventure.lostBanner'), sub: format(t('adventure.lostBannerSub'), { score: ev.score }), until: now + 1800, lost: true }; } renderAll(); window.setTimeout(() => { if (state.game.phase !== 'playing') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { keyDirs.clear(); pointerDirs.clear(); state.acc = 0; }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); if (dir) Core.move(g, dir);
      if (g.phase !== 'playing') { const tail = Core.update(g, 0.0001); if (tail.length) handleEvents(tail); }
      else {
        state.acc += delta; let steps = 0;
        while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; }
        if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0;
      }
    } else state.acc = 0;
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.banner = { title: t('adventure.bannerTitle'), sub: t('adventure.bannerSub'), until: now + 1500, lost: false }; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return; let dir = null; if (key === 'ArrowUp' || key === 'w') dir = 'up'; else if (key === 'ArrowDown' || key === 's') dir = 'down'; else if (key === 'ArrowLeft' || key === 'a') dir = 'left'; else if (key === 'ArrowRight' || key === 'd') dir = 'right';
    if (dir) { event.preventDefault(); keyDirs.set(key, dir); }
  });
  document.addEventListener('keyup', (event) => { keyDirs.delete(keyName(event.key)); });
  window.addEventListener('blur', () => { clearInput(); });
  Object.entries(btns).forEach(([dir, btn]) => { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerDirs.set(event.pointerId, dir); btn.classList.add('is-active'); canvas.focus({ preventScroll: true }); }); const rel = (event) => { if (pointerDirs.delete(event.pointerId)) { btn.classList.remove('is-active'); } }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.AdventureGame = { getState: () => state.game, getBest: () => state.best };
})();
