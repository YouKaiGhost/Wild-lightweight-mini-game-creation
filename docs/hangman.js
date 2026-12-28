(function () {
  const Core = window.HangmanCore; if (!Core) return;
  const canvas = document.getElementById('hangman-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('hangman-journey'), journeyTitle = $('hangman-journey-title'), journeyText = $('hangman-journey-text'), journeyNext = $('hangman-journey-next');
  const logEl = $('hangman-log'), statusDot = $('hangman-status-dot'), statusText = $('hangman-status-text');
  const scoreEl = $('hangman-score'), wordsEl = $('hangman-words'), missesEl = $('hangman-misses'), leftEl = $('hangman-left');
  const categoryEl = $('hangman-category-status'), patternEl = $('hangman-pattern-status'), wrongEl = $('hangman-wrong-status'), bestEl = $('hangman-best');
  const keysEl = $('hangman-keys'), newButton = $('hangman-new');
  const W = Core.W, H = Core.H, HH = Core.HH, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-hangman-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.22)', shakeUntil: 0, logSig: null, tilePopUntil: 0, lastMissAt: -9999, lastMissCount: 0, letterButtons: {} };
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest(value) { if (value > 0 && (state.best === null || value > state.best)) { state.best = value; saveBest(); } }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(performance.now()); }
  function buildKeys() { keysEl.innerHTML = ''; Core.ALPHABET.forEach((letter) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'hangman-key'; b.dataset.letter = letter; b.textContent = letter; b.addEventListener('click', () => guessLetter(letter)); keysEl.appendChild(b); state.letterButtons[letter] = b; }); }
  function tileLayout(n) { const gap = 7, box = Math.min(54, Math.floor((664 - (n - 1) * gap) / n)), total = n * box + (n - 1) * gap, startX = (W - total) / 2; return { box, gap, startX, y: 502, h: 58 }; }
  function tileCenter(i, n) { const L = tileLayout(n); return { x: L.startX + i * (L.box + L.gap) + L.box / 2, y: L.y + L.h / 2 }; }

  function wrapText(text, maxWidth) { const words = text.indexOf(' ') !== -1 ? text.split(' ') : null, lines = []; let cur = ''; if (words) { for (const w of words) { const test = cur ? cur + ' ' + w : w; if (ctx.measureText(test).width > maxWidth && cur) { lines.push(cur); cur = w; } else cur = test; } if (cur) lines.push(cur); } else { for (const ch of text) { const test = cur + ch; if (ctx.measureText(test).width > maxWidth && cur) { lines.push(cur); cur = ch; } else cur = test; } if (cur) lines.push(cur); } return lines; }
  function drawSky(now, c) {
    const bg = ctx.createLinearGradient(0, HH, 0, H); bg.addColorStop(0, '#081226'); bg.addColorStop(0.5, '#172554'); bg.addColorStop(0.8, '#312e81'); bg.addColorStop(1, '#0f172a'); ctx.fillStyle = bg; ctx.fillRect(0, HH, W, H - HH);
    // stars
    for (let i = 0; i < 46; i += 1) { const x = (i * 173 + 29) % W, y = HH + 14 + ((i * 91 + 11) % 330), a = 0.25 + 0.4 * (0.5 + 0.5 * Math.sin(now / 800 + i * 1.3)); ctx.fillStyle = `rgba(224, 242, 254, ${a.toFixed(3)})`; if (i % 6 === 0) { ctx.save(); ctx.translate(x, y); ctx.rotate(0.6); ctx.fillRect(-2, -0.7, 4, 1.4); ctx.fillRect(-0.7, -2, 1.4, 4); ctx.restore(); } else { ctx.beginPath(); ctx.arc(x, y, i % 4 === 0 ? 1.7 : 1, 0, TAU); ctx.fill(); } }
    // moon with halo
    const mg = ctx.createRadialGradient(84, 134, 8, 84, 134, 86); mg.addColorStop(0, 'rgba(254, 249, 195, 0.35)'); mg.addColorStop(1, 'rgba(254, 249, 195, 0)'); ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(84, 134, 86, 0, TAU); ctx.fill(); ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(84, 134, 32, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(202, 138, 4, 0.22)'; ctx.beginPath(); ctx.arc(74, 124, 7, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(96, 146, 5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(95, 121, 3.5, 0, TAU); ctx.fill();
    // far hills
    ctx.fillStyle = '#111c3d'; ctx.beginPath(); ctx.moveTo(0, 452); ctx.quadraticCurveTo(120, 396, 260, 440); ctx.quadraticCurveTo(410, 384, 560, 432); ctx.quadraticCurveTo(650, 404, 720, 436); ctx.lineTo(720, 520); ctx.lineTo(0, 520); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0b1430'; ctx.beginPath(); ctx.moveTo(0, 486); ctx.quadraticCurveTo(180, 446, 370, 480); ctx.quadraticCurveTo(560, 446, 720, 478); ctx.lineTo(720, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    // foreground haze
    const hz = ctx.createLinearGradient(0, 430, 0, H); hz.addColorStop(0, 'rgba(15, 23, 42, 0)'); hz.addColorStop(1, 'rgba(2, 6, 23, 0.55)'); ctx.fillStyle = hz; ctx.fillRect(0, 430, W, H - 430);
  }
  function drawGallows(now, c) {
    // ground mound
    ctx.save(); ctx.fillStyle = '#0a1024'; ctx.beginPath(); ctx.ellipse(210, 466, 188, 30, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#111b36'; ctx.beginPath(); ctx.ellipse(210, 462, 152, 20, 0, 0, TAU); ctx.fill();
    // wooden beams
    const wood = (x, y, w, h, r) => { rr(x, y, w, h, r || 4); const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#9a5b2a'); g.addColorStop(0.5, '#7c431d'); g.addColorStop(1, '#4a2510'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#2f1708'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = 'rgba(254, 240, 138, 0.22)'; ctx.fillRect(x + 4, y + 3, Math.max(2, w - 8), 2); };
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'; ctx.fillRect(84, 448, 242, 12); wood(92, 434, 226, 18, 4); wood(140, 118, 17, 320, 4); wood(140, 118, 224, 18, 4); ctx.save(); ctx.strokeStyle = '#7c431d'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(154, 196); ctx.lineTo(212, 132); ctx.stroke(); ctx.strokeStyle = '#9a5b2a'; ctx.lineWidth = 5; ctx.stroke(); ctx.restore();
    // rope
    const sway = Math.sin(now / 900) * 2; ctx.strokeStyle = '#e7d8b0'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(324, 136); ctx.quadraticCurveTo(326 + sway * 0.4, 154, 324 + sway, 176); ctx.stroke(); ctx.strokeStyle = '#e7d8b0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(324 + sway, 184, 7, 0, TAU); ctx.stroke();
    // chalk figure
    const cx = 324 + sway, m = c.misses, chalk = m >= 6 ? '#fecaca' : '#fef3c7', glow = m >= 6 ? '#f87171' : '#fde68a';
    if (m >= 1) { ctx.save(); ctx.strokeStyle = chalk; ctx.fillStyle = 'rgba(15, 23, 42, 0.75)'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowColor = glow; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(cx, 196, 19, 0, TAU); ctx.fill(); ctx.stroke(); if (m >= 6) { ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 10, 190); ctx.lineTo(cx - 4, 196); ctx.moveTo(cx - 4, 190); ctx.lineTo(cx - 10, 196); ctx.moveTo(cx + 4, 190); ctx.lineTo(cx + 10, 196); ctx.moveTo(cx + 10, 190); ctx.lineTo(cx + 4, 196); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, 208, 7, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke(); } else { ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.arc(cx - 7, 193, 2.2, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(cx + 7, 193, 2.2, 0, TAU); ctx.fill(); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(cx, 201, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } ctx.restore(); }
    if (m >= 2) chalkLine(cx, 215, cx, 276, chalk, glow);
    if (m >= 3) chalkLine(cx, 226, cx - 38, 252, chalk, glow);
    if (m >= 4) chalkLine(cx, 226, cx + 38, 252, chalk, glow);
    if (m >= 5) chalkLine(cx, 276, cx - 32, 330, chalk, glow);
    if (m >= 6) chalkLine(cx, 276, cx + 32, 330, chalk, glow);
    if (now - state.lastMissAt < 320 && state.lastMissCount === m && m > 0) { ctx.save(); ctx.strokeStyle = `rgba(248, 113, 113, ${(0.7 * (1 - (now - state.lastMissAt) / 320)).toFixed(3)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, 238, 76 + (now - state.lastMissAt) * 0.06, 0, TAU); ctx.stroke(); ctx.restore(); }
    // grass tufts
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.35)'; ctx.lineWidth = 2; for (let i = 0; i < 7; i += 1) { const gx = 44 + i * 48 + (i % 3) * 9, gy = 480 + (i % 2) * 8; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 4, gy - 8); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy - 10); ctx.moveTo(gx, gy); ctx.lineTo(gx + 5, gy - 7); ctx.stroke(); }
    ctx.restore();
  }
  function chalkLine(x1, y1, x2, y2, color, glow) { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.shadowColor = glow; ctx.shadowBlur = 10; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore(); }
  function drawClueBoard(now, c) {
    ctx.save(); rr(394, 102, 296, 300, 16); ctx.fillStyle = 'rgba(8, 18, 38, 0.82)'; ctx.fill(); ctx.strokeStyle = 'rgba(94, 234, 212, 0.55)'; ctx.lineWidth = 2.5; ctx.shadowColor = '#14b8a6'; ctx.shadowBlur = 12; ctx.stroke(); ctx.shadowBlur = 0;
    for (const [px, py] of [[412, 120], [672, 120], [412, 384], [672, 384]]) { ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(px, py, 3.2, 0, TAU); ctx.fill(); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#5eead4'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(t('hangman.clueBoardTitle'), 542, 124);
    const cat = t(c.categoryKey); ctx.font = '900 15px "Trebuchet MS", "Segoe UI", sans-serif'; const cw = Math.max(96, ctx.measureText(cat).width + 36); rr(542 - cw / 2, 140, cw, 30, 15); ctx.fillStyle = 'rgba(15, 118, 110, 0.85)'; ctx.fill(); ctx.strokeStyle = '#99f6e4'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#f0fdfa'; ctx.fillText(cat, 542, 156);
    // hint text wrapped
    ctx.font = '700 14px "Trebuchet MS", "Segoe UI", "Noto Sans CJK SC", sans-serif'; ctx.fillStyle = '#e0f2fe'; const hint = t(c.hintKey), lines = wrapText(hint, 252).slice(0, 3), startY = lines.length >= 2 ? 194 : 206; lines.forEach((line, i) => ctx.fillText(line, 542, startY + i * 21));
    // wrong letters
    ctx.fillStyle = 'rgba(253, 230, 138, 0.85)'; ctx.font = '800 9px "Trebuchet MS", sans-serif'; ctx.fillText(t('hangman.clueWrongLabel'), 542, 296);
    if (!c.wrongLetters.length) { ctx.fillStyle = 'rgba(148, 163, 184, 0.6)'; ctx.font = '800 14px "Trebuchet MS", sans-serif'; ctx.fillText('—', 542, 326); }
    else { const n = c.wrongLetters.length, bw = 24, gap = 6, total = n * bw + (n - 1) * gap, sx = 542 - total / 2; c.wrongLetters.forEach((l, i) => { const x = sx + i * (bw + gap); rr(x, 312, bw, 28, 6); ctx.fillStyle = 'rgba(127, 29, 29, 0.85)'; ctx.fill(); ctx.strokeStyle = 'rgba(254, 202, 202, 0.75)'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = '#fee2e2'; ctx.font = '900 14px "Trebuchet MS", sans-serif'; ctx.fillText(l, x + bw / 2, 327); }); }
    // tiny progress dots for misses
    for (let i = 0; i < c.maxMisses; i += 1) { const px = 542 - 35 + i * 14; ctx.fillStyle = i < c.misses ? '#f87171' : 'rgba(148, 163, 184, 0.35)'; ctx.beginPath(); ctx.arc(px, 362, 4.2, 0, TAU); ctx.fill(); }
    ctx.restore(); void now;
  }
  function drawTiles(now, c) {
    const L = tileLayout(c.length), pop = Math.max(0, state.tilePopUntil - now) / 220, solved = c.roundDelay > 0, lost = c.phase === 'lost';
    for (let i = 0; i < c.length; i += 1) {
      const ch = c.pattern[i], revealed = ch !== '_', x = L.startX + i * (L.box + L.gap) + (revealed ? 0 : 0), scale = revealed ? 1 + pop * 0.05 : 1, cx = x + L.box / 2, cy = L.y + L.h / 2;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
      // shadow + tile
      rr(-L.box / 2 + 3, -L.h / 2 + 5, L.box, L.h, 10); ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'; ctx.fill();
      rr(-L.box / 2, -L.h / 2, L.box, L.h, 10);
      if (lost) { const g = ctx.createLinearGradient(0, -L.h / 2, 0, L.h / 2); g.addColorStop(0, '#7f1d1d'); g.addColorStop(1, '#450a0a'); ctx.fillStyle = g; } else if (solved) { const g = ctx.createLinearGradient(0, -L.h / 2, 0, L.h / 2); g.addColorStop(0, '#5eead4'); g.addColorStop(1, '#0f766e'); ctx.fillStyle = g; } else if (revealed) { const g = ctx.createLinearGradient(0, -L.h / 2, 0, L.h / 2); g.addColorStop(0, '#fff7ed'); g.addColorStop(1, '#fde68a'); ctx.fillStyle = g; } else { ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'; }
      ctx.fill(); ctx.strokeStyle = lost ? '#fca5a5' : solved ? '#ccfbf1' : revealed ? '#f59e0b' : 'rgba(148, 163, 184, 0.45)'; ctx.lineWidth = revealed ? 2.5 : 1.8; ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const fs = Math.min(31, Math.floor(L.box * 0.62)); ctx.font = `900 ${fs}px "Trebuchet MS", "Segoe UI", sans-serif`;
      if (revealed) { ctx.fillStyle = solved ? '#042f2e' : lost ? '#fee2e2' : '#1e1b4b'; ctx.fillText(ch, 0, 1); } else { ctx.fillStyle = 'rgba(148, 163, 184, 0.55)'; ctx.fillText('_', 0, 2); }
      ctx.restore();
    }
  }
  function drawHeader(c) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#081226'); hd.addColorStop(0.55, '#1d4ed8'); hd.addColorStop(1, '#0b1a3a'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#5eead4'); line.addColorStop(0.5, '#fde047'); line.addColorStop(1, '#fb7185'); ctx.fillStyle = line; ctx.fillRect(0, HH - 3, W, 3);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#5eead4'; ctx.shadowBlur = 12; ctx.fillStyle = '#fefce8'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('hangman.logo'), 20, 22); ctx.restore(); ctx.fillStyle = 'rgba(153, 246, 228, 0.95)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('hangman.logoSub'), 21, 44);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('hangman.headerGoal'), { words: c.wordsSolved, left: c.missesLeft }), 360, 19);
    for (let i = 0; i < c.maxMisses; i += 1) { const px = 360 - (c.maxMisses - 1) * 8 + i * 16; ctx.fillStyle = i < c.misses ? '#f87171' : 'rgba(153, 246, 228, 0.35)'; ctx.beginPath(); ctx.arc(px, 38, 4.6, 0, TAU); ctx.fill(); if (i >= c.misses) { ctx.strokeStyle = 'rgba(240, 253, 250, 0.75)'; ctx.lineWidth = 1.2; ctx.stroke(); } }
    ctx.textAlign = 'right'; ctx.fillStyle = '#fef3c7'; ctx.font = '800 13px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('hangman.headerScore'), { score: c.score }), W - 20, 22); ctx.fillStyle = '#99f6e4'; ctx.font = '800 9px "Trebuchet MS", sans-serif'; ctx.fillText('A · B · C', W - 20, 42);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.7); ctx.font = `${p.big ? '900 22px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(8, 18, 38, 0.96)'; ctx.lineWidth = 4.5; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 220); const w = 560, h = 86, x = (W - w) / 2, y = 240; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(8, 18, 38, 0.94)'; ctx.fill(); const col = state.banner.style === 'lost' ? 'rgba(248, 113, 113, 0.95)' : state.banner.style === 'win' ? 'rgba(94, 234, 212, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.style === 'lost' ? '#ef4444' : state.banner.style === 'win' ? '#14b8a6' : '#fbbf24'; ctx.shadowBlur = 15; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f8fafc'; ctx.font = '900 25px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(186, 230, 253, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw(now) {
    const c = Core.counts(state.game); ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); drawSky(now, c);
    ctx.save(); ctx.beginPath(); ctx.rect(0, HH, W, H - HH); ctx.clip(); ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawGallows(now, c); drawClueBoard(now, c); drawTiles(now, c); drawEffects(); ctx.restore(); ctx.restore(); drawHeader(c); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.34, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }

  function localizeLog(values) { const v = Object.assign({}, values || {}); if (v.category && t('hangman.category.' + v.category) !== 'hangman.category.' + v.category) v.category = t('hangman.category.' + v.category); return v; }
  function statusMessage() { const g = state.game, c = Core.counts(g); if (g.phase === 'ready') return t('hangman.readyStatus'); if (g.phase === 'lost') return format(t('hangman.lostStatus'), { word: c.word, words: c.wordsSolved, score: c.score }); if (c.roundDelay > 0) return format(t('hangman.solvedStatus'), { word: c.lastSolvedWord || c.word, bonus: c.lastSolvedBonus }); return format(t('hangman.playingStatus'), { score: c.score, words: c.wordsSolved, misses: c.misses, max: c.maxMisses }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderKeys() { const c = Core.counts(state.game), playing = c.phase === 'playing', reveal = c.phase === 'lost' || c.roundDelay > 0; Core.ALPHABET.forEach((letter) => { const b = state.letterButtons[letter]; if (!b) return; const inWord = c.word.indexOf(letter) !== -1, guessed = c.guessed.indexOf(letter) !== -1, shown = guessed || (reveal && inWord); b.disabled = !playing || c.roundDelay > 0 || guessed; b.classList.toggle('is-correct', shown && inWord); b.classList.toggle('is-wrong', shown && !inWord); }); }
  function renderStats() {
    const g = state.game, c = Core.counts(g); renderKeys(); scoreEl.textContent = String(c.score); wordsEl.textContent = String(c.wordsSolved); missesEl.textContent = format(t('hangman.missesValue'), { misses: c.misses, max: c.maxMisses }); leftEl.textContent = String(c.missesLeft);
    categoryEl.textContent = t(c.categoryKey); categoryEl.className = 'is-calm'; patternEl.textContent = c.patternText; patternEl.className = (c.roundDelay > 0 || c.phase === 'lost') ? 'is-calm' : ''; wrongEl.textContent = c.wrongLetters.length ? c.wrongLetters.join(' ') : t('hangman.wrongNone'); wrongEl.className = c.wrongLetters.length ? 'is-warn' : '';
    bestEl.textContent = state.best === null ? t('hangman.bestNone') : format(t('hangman.bestLine'), { best: state.best });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', log = state.game.log, len = log.length, last = log[len - 1], sig = lang + '|' + len + '|' + (last ? last.key + JSON.stringify(last.values || {}) : ''); if (state.logSig === sig) return; state.logSig = sig; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('hangman.logReady'); logEl.appendChild(p); return; }
    log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), localizeLog(en.values)); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('hangman.readyTitle'); journeyText.textContent = t('hangman.readyText'); journeyNext.textContent = t('hangman.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const c = Core.counts(g), best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('hangman.readyTitle'); journeyText.textContent = t('hangman.readyText'); journeyNext.textContent = t('hangman.startRun'); }
    else { journeyTitle.textContent = t('hangman.lostTitle'); journeyText.textContent = format(t('hangman.lostText'), { word: g.word, words: c.wordsSolved, score: c.score, best }); journeyNext.textContent = t('hangman.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(performance.now()); }
  function burst(x, y, color, n, speed, gravity, size) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 150) * (0.35 + Math.random()); state.particles.push({ x: clamp(x, 20, W - 20), y: clamp(y, HH + 10, H - 10), vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.55 * (0.5 + Math.random() * 0.6), maxLife: 0.55, color, size: (size || 2.6) * (0.6 + Math.random()), gravity: gravity === undefined ? 90 : gravity }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 90, W - 90), y: clamp(y, HH + 34, H - 30), text, color: color || '#fef08a', life: life || 0.95, maxLife: life || 0.95, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.42, maxLife: maxLife || 0.42, radius: radius || 12, speed: speed || 170 }); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 170) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 24 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'correct') { const c = Core.counts(g), first = tileCenter(ev.positions[0], c.length); state.tilePopUntil = now + 220; ev.positions.forEach((pos) => { const p = tileCenter(pos, c.length); ring(p.x, p.y, 'rgba(94, 234, 212, ALPHA)', 0.38, 18, 150); burst(p.x, p.y, '#5eead4', 10, 130, 40, 2.6); burst(p.x, p.y, '#fef3c7', 5, 90, 30, 2); }); popup(first.x, first.y - 44, format(t('hangman.popupCorrect'), { points: ev.points }), '#99f6e4', false, 0.8); }
      else if (ev.type === 'wrong') { state.lastMissAt = now; state.lastMissCount = ev.misses; state.shakeUntil = now + 160; state.flashUntil = now + 190; state.flashColor = 'rgba(248, 113, 113, 0.28)'; burst(324, 250, '#f87171', 16, 170, 80, 3); ring(324, 250, 'rgba(248, 113, 113, ALPHA)', 0.42, 18, 190); popup(324, 148, format(t('hangman.popupWrong'), { letter: ev.letter }), '#fecaca', false, 0.85); }
      else if (ev.type === 'wordSolved') { const c = Core.counts(g), center = tileCenter(Math.floor((c.length - 1) / 2), c.length); state.tilePopUntil = now + 320; state.banner = { title: t('hangman.bannerSolved'), sub: format(t('hangman.bannerSolvedSub'), { word: ev.word, bonus: ev.bonus }), until: now + 1200, style: 'win' }; state.flashUntil = now + 200; state.flashColor = 'rgba(94, 234, 212, 0.22)'; burst(center.x, center.y, '#5eead4', 34, 230, 90, 3.2); burst(center.x, center.y, '#fde047', 22, 190, 80, 2.8); burst(center.x, center.y, '#fff7ed', 14, 150, 70, 2.2); ring(center.x, center.y, 'rgba(94, 234, 212, ALPHA)', 0.6, 20, 260); popup(center.x, center.y - 58, format(t('hangman.popupSolved'), { bonus: ev.bonus }), '#fde047', true, 1.05); }
      else if (ev.type === 'newWord') { const nc = Core.counts(g); state.banner = { title: t('hangman.bannerNew'), sub: format(t('hangman.bannerNewSub'), { category: t(nc.categoryKey), length: ev.length }), until: now + 1500, style: 'normal' }; ring(360, 530, 'rgba(253, 224, 71, ALPHA)', 0.4, 24, 180); }
      else if (ev.type === 'matchEnd') { syncBest(ev.score); state.banner = { title: t('hangman.bannerLost'), sub: format(t('hangman.bannerLostSub'), { word: ev.word, score: ev.score }), until: now + 4500, style: 'lost' }; state.flashUntil = now + 240; state.flashColor = 'rgba(248, 113, 113, 0.3)'; state.shakeUntil = now + 220; renderAll(); window.setTimeout(() => { if (state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function guessLetter(letter) { if (state.game.phase !== 'playing' || state.game.roundDelay > 0) return; const ev = Core.guess(state.game, letter); if (ev.length) handleEvents(ev); renderAll(); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    if (state.game.phase === 'playing') { state.acc += delta; let steps = 0, changed = false; while (state.acc >= DT && steps < 8) { const ev = Core.update(state.game, DT); if (ev.length) { handleEvents(ev); changed = true; } state.acc -= DT; steps += 1; if (ev.length && ev[0].type === 'newWord') break; } if (steps >= 8) state.acc = 0; if (changed) renderAll(); } else state.acc = 0;
    effects(delta); draw(now); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    const now = performance.now(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.logSig = null; state.tilePopUntil = 0; state.lastMissAt = -9999; state.lastMissCount = 0; state.banner = { title: t('hangman.bannerStart'), sub: t('hangman.bannerStartSub'), until: now + 1500, style: 'normal' }; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return; if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = String(event.key || ''); if (key === 'Escape') { event.preventDefault(); event.stopPropagation(); startGame(); return; } if (key.length !== 1) return; const lower = key.toLowerCase(); if (/^[a-z]$/.test(lower)) { event.preventDefault(); if (!event.repeat) guessLetter(lower.toUpperCase()); }
  });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  document.addEventListener('languagechange', () => { state.logSig = null; renderAll(); });
  window.addEventListener('resize', setupCanvas);
  buildKeys(); setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.HangmanGame = { getState: () => state.game, getBest: () => state.best };
})();
