(function () {
  const Core = window.TicTacToe3DCore; if (!Core) return;
  const canvas = document.getElementById('ttt-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('ttt-journey'), journeyTitle = $('ttt-journey-title'), journeyText = $('ttt-journey-text'), journeyNext = $('ttt-journey-next');
  const logEl = $('ttt-log'), statusDot = $('ttt-status-dot'), statusText = $('ttt-status-text');
  const scoreEl = $('ttt-score'), youEl = $('ttt-you'), aiEl = $('ttt-ai'), recordEl = $('ttt-record'), bestEl = $('ttt-best');
  const turnEl = $('ttt-turn-status'), lastAiEl = $('ttt-last-ai'), linesEl = $('ttt-lines-info'), newButton = $('ttt-new');
  const prevBtn = $('ttt-layer-prev'), nextBtn = $('ttt-layer-next'), placeBtn = $('ttt-place');
  const W = Core.W, H = Core.H, HH = Core.HH, TAU = Math.PI * 2, UX = 38, UY = 14, BASE_Y = 520, GAP = 100, KEY = 'wlmg-ttt-best', AI_DELAY = 0.42;
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, aiTimer: 0, cursor: { x: 1, y: 1, z: 0 }, hoverCell: null, particles: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.25)', shakeUntil: 0, logLang: null, logLength: -1 };
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function proj(x, y, z) { return { x: 360 + (x - 1.5) * UX - (y - 1.5) * UX, y: BASE_Y - z * GAP + (x - 1.5) * UY + (y - 1.5) * UY }; }
  function cellAt(px, py) { for (let z = 3; z >= 0; z -= 1) { for (let y = 0; y < 4; y += 1) for (let x = 0; x < 4; x += 1) { const c = proj(x, y, z), rx = px - c.x, ry = py - c.y; const A = (rx * UY + UX * ry) / (2 * UX * UY), B = (UX * ry - UY * rx) / (2 * UX * UY); if (Math.abs(A) <= 0.5 && Math.abs(B) <= 0.5) return { x, y, z }; } } return null; }
  function cellPath(c, scale) { const s = scale || 0.46; ctx.beginPath(); ctx.moveTo(c.x, c.y - UY * s * 2); ctx.lineTo(c.x + UX * s * 2, c.y); ctx.lineTo(c.x, c.y + UY * s * 2); ctx.lineTo(c.x - UX * s * 2, c.y); ctx.closePath(); }
  function drawMark(value, c, now, winGlow) {
    ctx.save(); ctx.translate(c.x, c.y);
    if (value === Core.HUMAN) { ctx.strokeStyle = winGlow ? '#fef08a' : '#22d3ee'; ctx.shadowColor = winGlow ? '#fde047' : '#22d3ee'; ctx.shadowBlur = winGlow ? 16 : 9; ctx.lineWidth = 4.2; ctx.lineCap = 'round'; const r = 11; ctx.beginPath(); ctx.moveTo(-r, -r * 0.55); ctx.lineTo(r, r * 0.55); ctx.moveTo(r, -r * 0.55); ctx.lineTo(-r, r * 0.55); ctx.stroke(); }
    else if (value === Core.AI) { ctx.strokeStyle = winGlow ? '#fef08a' : '#fbbf24'; ctx.shadowColor = winGlow ? '#fde047' : '#f59e0b'; ctx.shadowBlur = winGlow ? 16 : 9; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.ellipse(0, 0, 12, 8.5, 0, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }
  function drawBoard(now, g) {
    // vertical depth pillars between layers
    ctx.save(); ctx.strokeStyle = 'rgba(129, 140, 248, 0.22)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]); for (const [ox, oy] of [[0, -56], [152, 0], [0, 56], [-152, 0]]) { ctx.beginPath(); ctx.moveTo(360 + ox, BASE_Y - 0 * GAP + oy); ctx.lineTo(360 + ox, BASE_Y - 3 * GAP + oy); ctx.stroke(); } ctx.setLineDash([]); ctx.restore();
    const winSet = new Set(g.winLine);
    for (let z = 0; z < 4; z += 1) {
      const base = { x: 360, y: BASE_Y - z * GAP }, active = state.cursor.z === z, isAI = g.lastAi !== null && Math.floor(g.lastAi / 16) === z;
      // layer diamond platform
      ctx.save(); ctx.beginPath(); ctx.moveTo(base.x, base.y - 56); ctx.lineTo(base.x + 152, base.y); ctx.lineTo(base.x, base.y + 56); ctx.lineTo(base.x - 152, base.y); ctx.closePath();
      const pf = ctx.createLinearGradient(base.x - 150, base.y - 50, base.x + 150, base.y + 50); pf.addColorStop(0, z % 2 === 0 ? 'rgba(30, 27, 75, 0.82)' : 'rgba(15, 23, 42, 0.82)'); pf.addColorStop(1, z % 2 === 0 ? 'rgba(49, 46, 129, 0.75)' : 'rgba(30, 41, 59, 0.8)'); ctx.fillStyle = pf; ctx.fill(); ctx.strokeStyle = active ? 'rgba(103, 232, 249, 0.85)' : 'rgba(129, 140, 248, 0.35)'; ctx.lineWidth = active ? 2.4 : 1.5; ctx.shadowColor = active ? '#22d3ee' : 'transparent'; ctx.shadowBlur = active ? 10 : 0; ctx.stroke(); ctx.shadowBlur = 0; ctx.restore();
      // layer labels
      ctx.save(); ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.textBaseline = 'middle'; ctx.fillStyle = active ? '#fef08a' : 'rgba(165, 180, 252, 0.75)'; ctx.textAlign = 'right'; ctx.fillText(format(t('ttt.layerName'), { layer: z + 1 }), base.x - 164, base.y); ctx.textAlign = 'left'; if (isAI) ctx.fillText(t('ttt.aiLastTag'), base.x + 164, base.y); else if (z === state.cursor.z) ctx.fillText(t('ttt.cursorTag'), base.x + 164, base.y); ctx.restore();
      // cells
      for (let y = 0; y < 4; y += 1) for (let x = 0; x < 4; x += 1) {
        const i = z * 16 + y * 4 + x, c = proj(x, y, z), v = g.board[i], hovered = state.hoverCell === i, isCursor = state.cursor.x === x && state.cursor.y === y && state.cursor.z === z, canPlay = g.phase === 'playing' && g.turn === 'human' && v === 0;
        cellPath(c); ctx.fillStyle = v === Core.HUMAN ? 'rgba(8, 47, 73, 0.9)' : v === Core.AI ? 'rgba(69, 26, 3, 0.72)' : winSet.has(i) ? 'rgba(253, 224, 71, 0.35)' : hovered && canPlay ? 'rgba(103, 232, 249, 0.3)' : 'rgba(15, 23, 42, 0.62)'; ctx.fill();
        ctx.strokeStyle = winSet.has(i) ? '#fde047' : isCursor ? '#fef3c7' : canPlay && hovered ? '#67e8f9' : 'rgba(129, 140, 248, 0.38)'; ctx.lineWidth = winSet.has(i) ? 2.2 : isCursor ? 2 : 1; ctx.stroke();
        if (v) drawMark(v, c, now, winSet.has(i));
        else if (isCursor && g.phase === 'playing' && g.turn === 'human') { ctx.save(); ctx.globalAlpha = 0.45 + 0.35 * Math.sin(now / 200); cellPath(c, 0.25); ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore(); }
      }
    }
  }
  function drawHeader(g) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#1e1b4b'); hd.addColorStop(0.55, '#312e81'); hd.addColorStop(1, '#0f172a'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#22d3ee'); line.addColorStop(0.5, '#a855f7'); line.addColorStop(1, '#fde047'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 10; ctx.fillStyle = '#e0f2fe'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('ttt.logo'), 20, 21); ctx.restore(); ctx.fillStyle = 'rgba(196, 181, 253, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('ttt.logoSub'), 21, 43);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('ttt.headerGoal'), { layer: state.cursor.z + 1, human: Core.counts(g).humanCount, ai: Core.counts(g).aiCount }), 360, 20);
    ctx.fillStyle = '#a5f3fc'; ctx.font = '800 9px "Trebuchet MS", sans-serif'; ctx.fillText(t('ttt.headerHint'), 360, 38);
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fef3c7'; ctx.fillText(format(t('ttt.headerScore'), { score: g.score }), W - 20, 13); ctx.fillStyle = '#67e8f9'; ctx.fillText(format(t('ttt.headerYou'), { count: Core.counts(g).humanCount }), W - 20, 27); ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('ttt.headerAI'), { count: Core.counts(g).aiCount }), W - 20, 41);
  }
  function drawEffects() {
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.font = `${p.big ? '900 24px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 610, h = 86, x = (W - w) / 2, y = 258; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(10, 12, 34, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(248, 113, 113, 0.95)' : state.banner.draw ? 'rgba(165, 180, 252, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#ef4444' : state.banner.draw ? '#a5b4fc' : '#fbbf24'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, HH, 0, H); bg.addColorStop(0, '#070b1c'); bg.addColorStop(0.5, '#0d1230'); bg.addColorStop(1, '#050713'); ctx.fillStyle = bg; ctx.fillRect(0, HH, W, H - HH);
    for (let i = 0; i < 46; i += 1) { const x = (i * 181 + 37) % W, y = HH + 8 + ((i * 137) % (H - HH - 16)); ctx.fillStyle = `rgba(165, 180, 252, ${0.1 + 0.12 * Math.sin(now / 800 + i)})`; ctx.beginPath(); ctx.arc(x, y, 1.4, 0, TAU); ctx.fill(); }
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBoard(now, g); drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.4, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function turnText(g) { if (g.phase === 'won') return t('ttt.turnWon'); if (g.phase === 'lost') return t('ttt.turnLost'); if (g.phase === 'draw') return t('ttt.turnDraw'); if (g.phase === 'ready') return t('ttt.turnReady'); return t(g.turn === 'human' ? 'ttt.turnYou' : 'ttt.turnAI'); }
  function statusMessage() {
    const g = state.game; if (g.phase === 'ready') return t('ttt.readyStatus'); if (g.phase === 'won') return format(t('ttt.wonStatus'), { score: g.score }); if (g.phase === 'lost') return t('ttt.lostStatus'); if (g.phase === 'draw') return t('ttt.drawStatus'); return t(g.turn === 'human' ? 'ttt.yourTurnStatus' : 'ttt.aiTurnStatus');
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const g = state.game, canAct = g.phase === 'playing' && g.turn === 'human'; [prevBtn, nextBtn, placeBtn].forEach(b => { if (b) b.disabled = !canAct; }); }
  function renderStats() {
    const g = state.game, c = Core.counts(g); updateButtons(); scoreEl.textContent = String(g.score); youEl.textContent = String(c.humanCount); aiEl.textContent = String(c.aiCount); recordEl.textContent = `${c.record.wins}W · ${c.record.draws}D · ${c.record.losses}L`; bestEl.textContent = state.best === null ? t('ttt.bestNone') : format(t('ttt.bestLine'), { best: state.best });
    turnEl.textContent = turnText(g); turnEl.className = g.phase === 'won' ? 'is-calm' : g.phase === 'lost' ? 'is-warn' : g.phase === 'playing' && g.turn === 'ai' ? 'is-warn' : ''; lastAiEl.textContent = g.lastAi === null ? '—' : format(t('ttt.cellFormat'), { layer: Math.floor(g.lastAi / 16) + 1, row: Math.floor(g.lastAi / 4) % 4 + 1, column: g.lastAi % 4 + 1 }); lastAiEl.className = g.lastAi === null ? '' : 'is-calm'; linesEl.textContent = '76';
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', len = state.game.log.length; if (state.logLang === lang && state.logLength === len) return; state.logLang = lang; state.logLength = len; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('ttt.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), en.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('ttt.readyTitle'); journeyText.textContent = t('ttt.readyText'); journeyNext.textContent = t('ttt.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('ttt.readyTitle'); journeyText.textContent = t('ttt.readyText'); journeyNext.textContent = t('ttt.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('ttt.wonTitle'); journeyText.textContent = format(t('ttt.wonText'), { score: g.score, best }); journeyNext.textContent = t('ttt.playAgain'); }
    else if (g.phase === 'draw') { journeyTitle.textContent = t('ttt.drawTitle'); journeyText.textContent = format(t('ttt.drawText'), { score: g.score, best }); journeyNext.textContent = t('ttt.playAgain'); }
    else { journeyTitle.textContent = t('ttt.lostTitle'); journeyText.textContent = format(t('ttt.lostText'), { score: g.score, best }); journeyNext.textContent = t('ttt.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 120) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 * (0.5 + Math.random() * 0.6), maxLife: 0.5, color, size: 2.4 * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big) { state.popups.push({ x, y, text, color: color || '#fef08a', life: 1.1, maxLife: 1.1, big: !!big }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 80 * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.popups.forEach(p => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'placed') { const c = proj(ev.x, ev.y, ev.z); const col = ev.player === 'human' ? '#22d3ee' : '#fbbf24'; burst(c.x, c.y, col, ev.win ? 22 : 9, ev.win ? 200 : 110); }
      else if (ev.type === 'matchEnd') {
        syncBest(); const c = proj(2, 2, 3); if (ev.result === 'win') { burst(360, 330, '#fde047', 42, 260); burst(360, 330, '#22d3ee', 22, 200); state.banner = { title: t('ttt.winBanner'), sub: format(t('ttt.winBannerSub'), { score: ev.score }), until: now + 2000, lost: false }; state.flashUntil = now + 220; state.flashColor = 'rgba(253, 224, 71, 0.2)'; state.shakeUntil = now + 260; popup(360, 400, t('ttt.winPopup'), '#fef08a', true); }
        else if (ev.result === 'loss') { burst(360, 330, '#fb7185', 28, 220); state.banner = { title: t('ttt.lossBanner'), sub: format(t('ttt.lossBannerSub'), { score: ev.score }), until: now + 1800, lost: true }; state.flashUntil = now + 220; state.flashColor = 'rgba(251, 113, 133, 0.22)'; state.shakeUntil = now + 300; popup(360, 400, t('ttt.lossPopup'), '#fecaca', true); }
        else { burst(360, 330, '#a5b4fc', 26, 200); state.banner = { title: t('ttt.drawBanner'), sub: format(t('ttt.drawBannerSub'), { score: ev.score }), until: now + 1800, draw: true }; state.flashUntil = now + 200; state.flashColor = 'rgba(165, 180, 248, 0.2)'; popup(360, 400, t('ttt.drawPopup'), '#e0e7ff', true); }
        renderAll(); window.setTimeout(() => { if (state.game.phase !== 'playing') scrollJourney(); }, 40);
      }
    });
  }
  function flushEvents() { const ev = Core.update(state.game, 0.001); if (ev.length) handleEvents(ev); }
  function tryPlace(cell) { const g = state.game; if (g.phase !== 'playing' || g.turn !== 'human') return false; const res = Core.humanMove(g, cell); if (!res) return false; flushEvents(); if (state.game.phase === 'playing') { state.aiTimer = AI_DELAY; renderStats(); } return true; }
  function placeAtCursor() { const i = state.cursor.z * 16 + state.cursor.y * 4 + state.cursor.x; tryPlace(i); }
  function moveCursor(dx, dy, dz) { if (state.game.phase !== 'playing' || state.game.turn !== 'human') return; state.cursor.x = clamp(state.cursor.x + dx, 0, 3); state.cursor.y = clamp(state.cursor.y + dy, 0, 3); state.cursor.z = clamp(state.cursor.z + dz, 0, 3); renderStats(); draw(); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing' && g.turn === 'ai') { state.aiTimer -= delta; if (state.aiTimer <= 0) { Core.aiTurn(g); flushEvents(); if (state.game.phase === 'playing') state.aiTimer = 0; } }
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    const now = performance.now(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.aiTimer = 0; state.lastTime = performance.now(); state.cursor = { x: 1, y: 1, z: 0 }; state.hoverCell = null; state.particles = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.banner = { title: t('ttt.bannerTitle'), sub: t('ttt.bannerSub'), until: now + 1500, lost: false }; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing' || state.game.turn !== 'human') return;
    if (key === 'ArrowLeft' || key === 'a') { event.preventDefault(); moveCursor(-1, 0, 0); return; } if (key === 'ArrowRight' || key === 'd') { event.preventDefault(); moveCursor(1, 0, 0); return; }
    if (key === 'ArrowUp' || key === 'w') { event.preventDefault(); moveCursor(0, -1, 0); return; } if (key === 'ArrowDown' || key === 's') { event.preventDefault(); moveCursor(0, 1, 0); return; }
    if (key === 'q' || key === 'PageUp') { event.preventDefault(); moveCursor(0, 0, 1); return; } if (key === 'e' || key === 'PageDown') { event.preventDefault(); moveCursor(0, 0, -1); return; }
    if (key === 'Enter' || key === ' ') { event.preventDefault(); placeAtCursor(); }
  });
  function pickFromEvent(event) { const rect = canvas.getBoundingClientRect(); if (!rect.width || !rect.height) return null; const px = (event.clientX - rect.left) * (W / rect.width), py = (event.clientY - rect.top) * (H / rect.height); return cellAt(px, py); }
  canvas.addEventListener('pointermove', (event) => { if (event.pointerType === 'touch') return; const hit = pickFromEvent(event); state.hoverCell = hit ? hit.z * 16 + hit.y * 4 + hit.x : null; });
  canvas.addEventListener('pointerleave', () => { state.hoverCell = null; });
  canvas.addEventListener('pointerdown', (event) => { event.preventDefault(); const hit = pickFromEvent(event); if (!hit) return; state.cursor = { x: hit.x, y: hit.y, z: hit.z }; const cell = hit.z * 16 + hit.y * 4 + hit.x; if (!tryPlace(cell)) renderStats(); canvas.focus({ preventScroll: true }); });
  prevBtn.addEventListener('click', () => moveCursor(0, 0, -1)); nextBtn.addEventListener('click', () => moveCursor(0, 0, 1)); placeBtn.addEventListener('click', placeAtCursor);
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.TicTacToe3DGame = { getState: () => state.game, getBest: () => state.best, getCursor: () => Object.assign({}, state.cursor) };
})();
