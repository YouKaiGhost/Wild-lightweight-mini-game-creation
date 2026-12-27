(function () {
  const Core = window.OmegaRaceCore; if (!Core) return;
  const canvas = document.getElementById('omega-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('omega-journey'), journeyTitle = $('omega-journey-title'), journeyText = $('omega-journey-text'), journeyNext = $('omega-journey-next');
  const logEl = $('omega-log'), statusDot = $('omega-status-dot'), statusText = $('omega-status-text');
  const scoreEl = $('omega-score'), livesEl = $('omega-lives'), waveEl = $('omega-wave'), shotsEl = $('omega-shots');
  const waveNameEl = $('omega-wave-name'), enemiesEl = $('omega-enemies'), thrustEl = $('omega-thrust-status'), bestEl = $('omega-best'), newButton = $('omega-new');
  const leftBtn = $('omega-btn-left'), rightBtn = $('omega-btn-right'), thrustBtn = $('omega-btn-thrust'), fireBtn = $('omega-fire');
  const W = Core.W, H = Core.H, HH = Core.HEADER_H, AR = Core.ARENA, IN = Core.INNER, CX = Core.CX, CY = Core.CY, MAXW = Core.MAX_WAVE, BMAX = Core.MAX_BULLETS;
  const TAU = Math.PI * 2, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-omega-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hudTimer: 0, particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1 };
  const keyDirs = new Map(), pointerDirs = new Map(), thrustKeys = new Set(), pointerThrust = new Set(), fireKeys = new Set(), pointerFire = new Set(); let pulseFireUntil = 0, pulseThrustUntil = 0;
  const STARS = []; (function () { let s = 991; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; for (let i = 0; i < 80; i += 1) STARS.push({ x: r() * W, y: HH + 4 + r() * (H - HH - 8), r: 0.4 + r() * 1.3, p: r() * TAU }); })();
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function dirFromKey(raw) { const k = keyName(raw); if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function isThrustKey(raw) { const k = keyName(raw); return k === 'ArrowUp' || k === 'w'; }
  function isFireKey(raw) { const k = keyName(raw); return k === ' ' || k === 'x' || k === 'k'; }
  function activeDir() { if (pointerDirs.size) { let l = null; for (const v of pointerDirs.values()) l = v; return l; } if (keyDirs.size) { let l = null; for (const v of keyDirs.values()) l = v; return l; } return null; }
  function thrustActive() { return thrustKeys.size > 0 || pointerThrust.size > 0 || performance.now() < pulseThrustUntil; }
  function fireActive() { return fireKeys.size > 0 || pointerFire.size > 0 || performance.now() < pulseFireUntil; }
  function enemiesLeft(g) { return g.enemies ? g.enemies.length : 0; }

  function drawBackdrop(now) {
    const bg = ctx.createLinearGradient(0, HH, 0, H); bg.addColorStop(0, '#050817'); bg.addColorStop(0.5, '#0b0d2a'); bg.addColorStop(1, '#050713'); ctx.fillStyle = bg; ctx.fillRect(0, HH, W, H - HH);
    for (const s of STARS) { const a = 0.16 + 0.35 * (0.5 + 0.5 * Math.sin(now / 1000 + s.p)); ctx.fillStyle = `rgba(147, 197, 253, ${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill(); }
    // arena field
    const field = ctx.createLinearGradient(AR.x, AR.y, AR.x + AR.w, AR.y + AR.h); field.addColorStop(0, 'rgba(15, 23, 62, 0.75)'); field.addColorStop(0.5, 'rgba(8, 15, 40, 0.9)'); field.addColorStop(1, 'rgba(18, 12, 48, 0.8)'); ctx.fillStyle = field; ctx.fillRect(AR.x, AR.y, AR.w, AR.h);
    // faint grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.055)'; ctx.lineWidth = 1; for (let x = AR.x + 30; x < AR.x + AR.w; x += 42) { ctx.beginPath(); ctx.moveTo(x, AR.y); ctx.lineTo(x, AR.y + AR.h); ctx.stroke(); } for (let y = AR.y + 30; y < AR.y + AR.h; y += 42) { ctx.beginPath(); ctx.moveTo(AR.x, y); ctx.lineTo(AR.x + AR.w, y); ctx.stroke(); }
    // outer force field glow
    ctx.save(); ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 16; ctx.strokeStyle = `rgba(103, 232, 249, ${(0.75 + 0.2 * Math.sin(now / 300)).toFixed(3)})`; ctx.lineWidth = 3; ctx.strokeRect(AR.x, AR.y, AR.w, AR.h); ctx.shadowColor = '#a855f7'; ctx.shadowBlur = 12; ctx.strokeStyle = 'rgba(168, 85, 247, 0.7)'; ctx.lineWidth = 1.4; ctx.strokeRect(AR.x + 5, AR.y + 5, AR.w - 10, AR.h - 10); ctx.restore();
    // corner brackets
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.lineCap = 'round'; for (const [cx, cy, sx, sy] of [[AR.x, AR.y, 1, 1], [AR.x + AR.w, AR.y, -1, 1], [AR.x, AR.y + AR.h, 1, -1], [AR.x + AR.w, AR.y + AR.h, -1, -1]]) { ctx.beginPath(); ctx.moveTo(cx + sx * 20, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * 20); ctx.stroke(); }
    // central block
    const bg2 = ctx.createLinearGradient(IN.x, IN.y, IN.x + IN.w, IN.y + IN.h); bg2.addColorStop(0, 'rgba(15, 23, 42, 0.96)'); bg2.addColorStop(0.5, 'rgba(30, 27, 75, 0.96)'); bg2.addColorStop(1, 'rgba(12, 20, 48, 0.96)'); rr(IN.x, IN.y, IN.w, IN.h, 18); ctx.fillStyle = bg2; ctx.fill(); ctx.save(); ctx.shadowColor = '#818cf8'; ctx.shadowBlur = 14; ctx.strokeStyle = 'rgba(129, 140, 248, 0.9)'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.restore(); rr(IN.x + 8, IN.y + 8, IN.w - 16, IN.h - 16, 12); ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  function drawCenter(g, now) {
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // rotating omega emblem
    ctx.save(); ctx.translate(CX, IN.y + 52); ctx.rotate(now / 5000); ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 20, 0.35, TAU - 0.55); ctx.stroke(); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(14, 10); ctx.lineTo(22, 16); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#fef08a'; ctx.font = '900 21px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.shadowColor = '#fde047'; ctx.shadowBlur = 10; ctx.fillText(t('omega.logo'), CX, IN.y + 99); ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(125, 211, 252, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('omega.logoSub'), CX, IN.y + 117);
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(IN.x + 28, IN.y + 130); ctx.lineTo(IN.x + IN.w - 28, IN.y + 130); ctx.stroke();
    ctx.fillStyle = '#e0e7ff'; ctx.font = '900 11px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('omega.rackLabel'), { wave: g.wave, max: MAXW }), CX, IN.y + 149);
    ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 10px "Trebuchet MS", sans-serif'; ctx.fillText(rackName(g), CX, IN.y + 166);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)'; ctx.font = '800 9px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('omega.centerLeft'), { left: enemiesLeft(g) }), CX, IN.y + 184);
    ctx.restore();
  }
  function rackName(g) { return t('omega.wave' + g.wave); }
  function drawShip(g, now) {
    const p = g.player, blink = p.invuln > 0 && Math.floor(now / 80) % 2 === 0;
    ctx.save(); ctx.translate(p.x, p.y);
    const gl = ctx.createRadialGradient(0, 0, 1, 0, 0, 28); gl.addColorStop(0, 'rgba(103, 232, 249, 0.35)'); gl.addColorStop(1, 'rgba(103, 232, 249, 0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 28, 0, TAU); ctx.fill();
    if (blink) ctx.globalAlpha = 0.45;
    ctx.rotate(p.angle);
    // thrust flame
    if (g.thrusting) { const fl = 10 + Math.sin(now / 45) * 4; const fg = ctx.createLinearGradient(-10, 0, -18 - fl, 0); fg.addColorStop(0, 'rgba(103, 232, 249, 0.95)'); fg.addColorStop(0.5, 'rgba(251, 146, 60, 0.75)'); fg.addColorStop(1, 'rgba(251, 146, 60, 0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-9, -5); ctx.lineTo(-18 - fl, 0); ctx.lineTo(-9, 5); ctx.closePath(); ctx.fill(); }
    // ship hull
    ctx.shadowColor = '#67e8f9'; ctx.shadowBlur = 12; ctx.fillStyle = '#0e7490'; ctx.strokeStyle = '#f0f9ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-10, -10); ctx.lineTo(-5, 0); ctx.lineTo(-10, 10); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, 0); ctx.stroke(); ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(3, 0, 2.6, 0, TAU); ctx.fill();
    ctx.restore();
    if (p.invuln > 0) { ctx.save(); ctx.strokeStyle = 'rgba(103, 232, 249, 0.9)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(p.x, p.y, 23, now / 250, now / 250 + TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
  }
  function drawEnemy(e, now) {
    ctx.save(); ctx.translate(e.x, e.y); const pulse = 0.75 + 0.25 * Math.sin(now / 160 + e.id);
    if (e.type === 'droid') {
      ctx.save(); ctx.rotate(e.angle * 2 + now / 900); ctx.shadowColor = '#f97316'; ctx.shadowBlur = 10; ctx.strokeStyle = '#fdba74'; ctx.fillStyle = 'rgba(124, 45, 18, 0.75)'; ctx.lineWidth = 2.2; ctx.beginPath(); for (let i = 0; i < 6; i += 1) { const a = (i / 6) * TAU, r = i % 2 === 0 ? 16 : 10; if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, 0, 3.2 * pulse, 0, TAU); ctx.fill();
    } else if (e.type === 'command') {
      ctx.save(); ctx.rotate(e.angle + Math.PI / 2 + Math.sin(now / 300) * 0.08); ctx.shadowColor = '#f472b6'; ctx.shadowBlur = 12; ctx.fillStyle = 'rgba(131, 24, 67, 0.85)'; ctx.strokeStyle = '#fbcfe8'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(14, 8); ctx.lineTo(0, 3); ctx.lineTo(-14, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -3, 3.6 * pulse, 0, TAU); ctx.fill(); ctx.restore();
    } else {
      ctx.save(); ctx.rotate(now / 1300 + e.id); ctx.shadowColor = '#facc15'; ctx.shadowBlur = 10; ctx.strokeStyle = '#fde047'; ctx.fillStyle = 'rgba(66, 32, 6, 0.85)'; ctx.lineWidth = 2; for (let i = 0; i < 8; i += 1) { const a = (i / 8) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7); ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); ctx.stroke(); } ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore(); ctx.fillStyle = `rgba(248, 113, 113, ${pulse.toFixed(3)})`; ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function drawHeader(g) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#071028'); hd.addColorStop(0.55, '#1e1b4b'); hd.addColorStop(1, '#070b1f'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH);
    const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#22d3ee'); line.addColorStop(0.5, '#a855f7'); line.addColorStop(1, '#fde047'); ctx.fillStyle = line; ctx.fillRect(0, HH - 2, W, 2);
    ctx.save(); ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 12; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#a5f3fc'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('omega.logo'), 20, 21); ctx.restore();
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(244, 114, 182, 0.92)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('omega.logoSub'), 21, 43);
    const bx = 242, bw = 248, by = 39, bh = 10, seg = (bw - 8) / 3;
    ctx.fillStyle = 'rgba(253, 224, 71, 0.92)'; ctx.font = '800 9px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('omega.headerGoal'), { wave: g.wave, max: MAXW, name: rackName(g), left: enemiesLeft(g) }), bx, 26);
    for (let i = 0; i < 3; i += 1) { const x = bx + i * (seg + 4); rr(x, by, seg, bh, 4); ctx.fillStyle = i < g.wave - 1 ? '#fbbf24' : i === g.wave - 1 ? (g.phase === 'ready' ? 'rgba(103, 232, 249, 0.45)' : '#a855f7') : 'rgba(226, 232, 240, 0.14)'; ctx.fill(); }
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('omega.headerScore'), { score: g.score }), W - 20, 12);
    ctx.fillStyle = '#fbcfe8'; ctx.fillText(format(t('omega.headerLives'), { lives: g.lives }), W - 20, 26);
    ctx.fillStyle = '#a5f3fc'; ctx.fillText(format(t('omega.headerRack'), { wave: g.wave, max: MAXW }), W - 20, 40);
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230); const w = 610, h = 86, x = (W - w) / 2, y = 258;
    rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(6, 10, 28, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(251, 113, 133, 0.95)' : 'rgba(103, 232, 249, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#fb7185' : '#22d3ee'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color; ctx.font = `${p.big ? '900 24px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now); drawCenter(g, now);
    g.enemies.forEach((e) => drawEnemy(e, now));
    // player bullets
    g.bullets.forEach((b) => { ctx.save(); const tx = b.x - b.vx * 0.03, ty = b.y - b.vy * 0.03; ctx.strokeStyle = 'rgba(103, 232, 249, 0.5)'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.strokeStyle = '#f0fdff'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, 3.2, 0, TAU); ctx.fill(); ctx.restore(); });
    // enemy bullets
    g.enemyBullets.forEach((b) => { ctx.save(); const gl = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, 15); gl.addColorStop(0, 'rgba(255, 247, 237, 0.95)'); gl.addColorStop(0.45, 'rgba(251, 113, 133, 0.85)'); gl.addColorStop(1, 'rgba(244, 63, 94, 0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(b.x, b.y, 15, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffe4e6'; ctx.beginPath(); ctx.arc(b.x, b.y, 3.6, 0, TAU); ctx.fill(); ctx.restore(); });
    drawShip(g, now); drawEffects(); ctx.restore(); drawHeader(g); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.5, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('omega.readyStatus');
    if (g.phase === 'won') return t('omega.wonStatus');
    if (g.phase === 'lost') return t('omega.lostStatus');
    return format(t('omega.playingStatus'), { wave: g.wave, max: MAXW, name: rackName(g), left: enemiesLeft(g), lives: g.lives });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); waveEl.textContent = `${g.wave} / ${MAXW}`; shotsEl.textContent = `${g.bullets.length} / ${BMAX}`;
    waveNameEl.textContent = rackName(g); enemiesEl.textContent = String(enemiesLeft(g)); thrustEl.textContent = t(g.thrusting && g.phase === 'playing' ? 'omega.thrustOn' : 'omega.thrustOff'); thrustEl.className = g.thrusting && g.phase === 'playing' ? 'is-gas' : '';
    bestEl.textContent = state.best === null ? t('omega.bestNone') : format(t('omega.bestLine'), { best: state.best });
  }
  function updateButtons() { const playing = state.game.phase === 'playing', dir = activeDir(); [[leftBtn, 'left'], [rightBtn, 'right']].forEach(([b, k]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', dir === k); } }); if (thrustBtn) { thrustBtn.disabled = !playing; thrustBtn.classList.toggle('is-active', thrustActive()); } if (fireBtn) { fireBtn.disabled = !playing; fireBtn.classList.toggle('is-active', fireActive()); } }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', len = state.game.log.length; if (state.logLang === lang && state.logLength === len) return;
    state.logLang = lang; state.logLength = len; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('omega.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; const vals = Object.assign({}, en.values || {}); if (vals.wave) vals.name = rackName({ wave: vals.wave }); p.textContent = format(t(en.key), vals); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('omega.readyTitle'); journeyText.textContent = t('omega.readyText'); journeyNext.textContent = t('omega.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('omega.readyTitle'); journeyText.textContent = t('omega.readyText'); journeyNext.textContent = t('omega.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('omega.wonTitle'); journeyText.textContent = format(t('omega.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('omega.playAgain'); }
    else { journeyTitle.textContent = t('omega.lostTitle'); journeyText.textContent = format(t('omega.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('omega.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); updateButtons(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, n, speed, opts) { const o = opts || {}; for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift === undefined ? 12 : o.lift), life: (o.life || 0.6) * (0.5 + Math.random() * 0.6), maxLife: o.life || 0.6, color, size: (o.size || 2.5) * (0.6 + Math.random()) }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 120, W - 120), y: clamp(y, HH + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.45, maxLife: maxLife || 0.45, radius: radius || 12, speed: speed || 140 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += (r.speed || 140) * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 24 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function killColor(type) { return type === 'command' ? '#f472b6' : type === 'mine' ? '#fde047' : '#fb923c'; }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'shoot') { burst(ev.x, ev.y, '#a5f3fc', 5, 70, { lift: 2, size: 2.1, life: 0.3 }); }
      else if (ev.type === 'enemyKilled') { const col = killColor(ev.enemyType); burst(ev.x, ev.y, col, ev.enemyType === 'command' ? 22 : 15, 190, { lift: 14, size: 2.8 }); burst(ev.x, ev.y, '#fef3c7', 8, 140, { lift: 10, size: 2.2 }); ring(ev.x, ev.y, ev.enemyType === 'command' ? 'rgba(244, 114, 182, ALPHA)' : ev.enemyType === 'mine' ? 'rgba(253, 224, 71, ALPHA)' : 'rgba(251, 146, 60, ALPHA)', 0.44, 10, 140); popup(ev.x, ev.y - 26, format(t('omega.killPopup'), { points: ev.points }), '#fef08a', false, 0.9); state.shakeUntil = Math.max(state.shakeUntil, now + (ev.enemyType === 'command' ? 130 : 80)); }
      else if (ev.type === 'enemyShoot') { burst(ev.x, ev.y, '#fb7185', 6, 90, { lift: 0, size: 2.2, life: 0.3 }); ring(ev.x, ev.y, 'rgba(251, 113, 133, ALPHA)', 0.3, 6, 90); }
      else if (ev.type === 'bulletEnd') { burst(ev.x, ev.y, '#93c5fd', 3, 55, { lift: 2, size: 1.7, life: 0.3 }); }
      else if (ev.type === 'hit') { burst(ev.x, ev.y, '#fb7185', 26, 220, { lift: 16, size: 3 }); burst(ev.x, ev.y, '#fde68a', 12, 160, { lift: 12 }); ring(ev.x, ev.y, 'rgba(251, 113, 133, ALPHA)', 0.58, 16, 180); popup(W / 2, 470, t('omega.hitPopup'), '#fecaca', true, 1.1); state.flashUntil = now + 240; state.flashColor = 'rgba(251, 113, 133, 0.25)'; state.shakeUntil = now + 360; clearInputState(); }
      else if (ev.type === 'respawn') { burst(ev.x, ev.y, '#a5f3fc', 14, 110, { lift: 10 }); ring(ev.x, ev.y, 'rgba(103, 232, 249, ALPHA)', 0.55, 16, 140); }
      else if (ev.type === 'waveClear') { burst(CX, CY, '#fde047', 26, 240, { lift: 20, size: 2.9 }); burst(CX, CY, '#c084fc', 16, 190, { lift: 16, size: 2.5 }); popup(CX, 168, format(t('omega.clearPopup'), { bonus: ev.bonus }), '#fef08a', true, 1.2); state.flashUntil = now + 140; state.flashColor = 'rgba(254, 240, 138, 0.20)'; clearInputState(); }
      else if (ev.type === 'waveStart') { state.banner = { title: format(t('omega.waveBanner'), { wave: ev.wave, name: rackName({ wave: ev.wave }) }), sub: format(t('omega.waveBannerSub'), { enemies: ev.enemies }), until: now + 1600, lost: false }; state.logLang = null; state.logLength = -1; renderLog(); clearInputState(); }
      else if (ev.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (ev.won) { burst(CX, CY, '#fde047', 42, 260, { lift: 22, size: 3 }); burst(CX, CY, '#22d3ee', 26, 210, { lift: 16, size: 2.6 }); state.banner = { title: t('omega.wonBanner'), sub: format(t('omega.wonBannerSub'), { bonus: ev.bonus }), until: now + 2100, lost: false }; }
        else { burst(CX, CY, '#fb7185', 32, 230, { lift: 18, size: 2.8 }); burst(CX, CY, '#fde68a', 18, 180, { lift: 14, size: 2.4 }); state.banner = { title: t('omega.lostBanner'), sub: format(t('omega.lostBannerSub'), { score: ev.score }), until: now + 1800, lost: true }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }
  function clearInputState() { keyDirs.clear(); pointerDirs.clear(); thrustKeys.clear(); pointerThrust.clear(); fireKeys.clear(); pointerFire.clear(); pulseFireUntil = 0; pulseThrustUntil = 0; state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setMove(state.game, { left: false, right: false, thrust: false }); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); Core.setMove(g, { left: dir === 'left', right: dir === 'right', thrust: thrustActive() }); if (fireActive()) Core.fire(g);
      state.acc += delta; let steps = 0;
      while (state.acc >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev); state.acc -= FIXED_STEP; steps += 1; }
      if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; updateButtons();
    } else state.acc = 0;
    state.hudTimer += delta; if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); updateButtons(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInputState(); const now = performance.now(); state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.acc = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0;
    state.banner = { title: t('omega.bannerTitle'), sub: t('omega.bannerSub'), until: now + 1500, lost: false };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return; const dir = dirFromKey(event.key); if (dir) { event.preventDefault(); keyDirs.set(key, dir); updateButtons(); return; }
    if (isThrustKey(event.key)) { event.preventDefault(); thrustKeys.add(key); updateButtons(); return; }
    if (isFireKey(event.key)) { event.preventDefault(); fireKeys.add(event.key === ' ' ? 'Space' : key); updateButtons(); }
  });
  document.addEventListener('keyup', (event) => { const key = keyName(event.key); const dir = dirFromKey(event.key); if (dir) keyDirs.delete(key); if (isThrustKey(event.key)) thrustKeys.delete(key); if (isFireKey(event.key)) fireKeys.delete(event.key === ' ' ? 'Space' : key); updateButtons(); });
  window.addEventListener('blur', () => { clearInputState(); updateButtons(); });
  function bindHold(btn, set, key) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; set.add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (set.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); if (key === 'fire') btn.addEventListener('click', (event) => { if (event.detail === 0 && state.game.phase === 'playing') { pulseFireUntil = performance.now() + 350; updateButtons(); } }); if (key === 'thrust') btn.addEventListener('click', (event) => { if (event.detail === 0 && state.game.phase === 'playing') { pulseThrustUntil = performance.now() + 500; updateButtons(); } }); }
  function bindDir(btn, dir) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerDirs.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (pointerDirs.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); }
  bindDir(leftBtn, 'left'); bindDir(rightBtn, 'right'); bindHold(thrustBtn, pointerThrust, 'thrust'); bindHold(fireBtn, pointerFire, 'fire');
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.OmegaGame = { getState: () => state.game, getBest: () => state.best };
})();
