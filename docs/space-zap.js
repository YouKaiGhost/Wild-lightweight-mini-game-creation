(function () {
  const Core = window.SpaceZapCore;
  if (!Core) return;
  const canvas = document.getElementById('spzap-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('spzap-journey'), journeyTitle = $('spzap-journey-title'), journeyText = $('spzap-journey-text'), journeyNext = $('spzap-journey-next');
  const logEl = $('spzap-log'), statusDot = $('spzap-status-dot'), statusText = $('spzap-status-text');
  const scoreEl = $('spzap-score'), stageEl = $('spzap-stage'), killsEl = $('spzap-kills'), livesEl = $('spzap-lives'), incomingEl = $('spzap-incoming'), bestEl = $('spzap-best');
  const newButton = $('spzap-new');
  const fireButtons = { up: $('spzap-up'), down: $('spzap-down'), left: $('spzap-left'), right: $('spzap-right') };
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-space-zap-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1,
    heldDir: null, touchDir: null, muzzleUntil: 0, muzzleDir: 'up'
  };
  const heldStack = [];
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function dirAngle(dir) { if (dir === 'up') return -Math.PI / 2; if (dir === 'down') return Math.PI / 2; if (dir === 'left') return Math.PI; return 0; }
  function dirVec(dir) { if (dir === 'up') return { x: 0, y: -1 }; if (dir === 'down') return { x: 0, y: 1 }; if (dir === 'left') return { x: -1, y: 0 }; return { x: 1, y: 0 }; }
  function lanePoint(lane, radius) { return Core.lanePos(lane, radius); }
  function drawBackground(game, now) {
    const bg = ctx.createRadialGradient(Core.CX, Core.CY, 40, Core.CX, Core.CY, 430); bg.addColorStop(0, '#231446'); bg.addColorStop(0.5, '#0e0a24'); bg.addColorStop(1, '#04020c'); ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    for (let i = 0; i < 44; i += 1) { const x = (i * 109 + 23) % W, y = HEADER_H + 10 + (i * 61) % 530; const tw = 0.25 + 0.4 * Math.abs(Math.sin(now / 900 + i)); ctx.fillStyle = `rgba(224, 242, 254, ${tw})`; ctx.beginPath(); ctx.arc(x, y, i % 6 === 0 ? 2 : 1.1, 0, Math.PI * 2); ctx.fill(); }
    // four lane corridors
    const lanes = [{ x: Core.CX - 38, y: HEADER_H, w: 76, h: Core.CY - HEADER_H, c: 'up' }, { x: Core.CX - 38, y: Core.CY, w: 76, h: H - Core.CY, c: 'down' }, { x: 0, y: Core.CY - 38, w: Core.CX, h: 76, c: 'left' }, { x: Core.CX, y: Core.CY - 38, w: W - Core.CX, h: 76, c: 'right' }];
    lanes.forEach((l, i) => { const g = ctx.createLinearGradient(l.x + (i < 2 ? 0 : (i === 2 ? 0 : l.w)), l.y + (i < 2 ? (i === 0 ? 0 : l.h) : 0), l.x + (i < 2 ? 0 : (i === 2 ? l.w : 0)), l.y + (i < 2 ? (i === 0 ? l.h : 0) : 0)); const active = game.player.aim === l.c; g.addColorStop(0, active ? 'rgba(56, 189, 248, 0.10)' : 'rgba(56, 189, 248, 0.04)'); g.addColorStop(1, 'rgba(56, 189, 248, 0.015)'); ctx.fillStyle = g; ctx.fillRect(l.x, l.y, l.w, l.h); });
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.16)'; ctx.lineWidth = 1.5; ctx.setLineDash([10, 14]);
    [[Core.CX - 38, HEADER_H, Core.CX - 38, Core.CY], [Core.CX + 38, HEADER_H, Core.CX + 38, Core.CY], [Core.CX - 38, Core.CY, Core.CX - 38, H], [Core.CX + 38, Core.CY, Core.CX + 38, H], [0, Core.CY - 38, Core.CX, Core.CY - 38], [0, Core.CY + 38, Core.CX, Core.CY + 38], [Core.CX, Core.CY - 38, W, Core.CY - 38], [Core.CX, Core.CY + 38, W, Core.CY + 38]].forEach((s) => { ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke(); });
    ctx.setLineDash([]);
    // edge warning chevrons
    const pulse = 0.4 + 0.3 * Math.abs(Math.sin(now / 380));
    ctx.strokeStyle = `rgba(251, 113, 133, ${pulse})`; ctx.lineWidth = 3;
    const chev = (x, y, ang) => { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(-9, -7); ctx.lineTo(0, 0); ctx.lineTo(-9, 7); ctx.stroke(); ctx.restore(); };
    chev(Core.CX, HEADER_H + 12, Math.PI / 2); chev(Core.CX, H - 12, -Math.PI / 2); chev(26, Core.CY, 0); chev(W - 26, Core.CY, Math.PI);
    // orbit rings
    [108, 184, 248].forEach((r) => { ctx.strokeStyle = 'rgba(139, 92, 246, 0.10)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(Core.CX, Core.CY, r, 0, Math.PI * 2); ctx.stroke(); });
    const vig = ctx.createRadialGradient(Core.CX, Core.CY, 250, Core.CX, Core.CY, 480); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.46)'); ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawBase(game, now) {
    const p = game.player, x = Core.CX, y = Core.CY;
    ctx.save(); ctx.translate(x, y);
    // outer rotating shield ring
    ctx.save(); ctx.rotate(now / 2600); ctx.strokeStyle = p.invuln > 0 ? 'rgba(125, 211, 252, 0.85)' : 'rgba(251, 191, 36, 0.55)'; ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); ctx.setLineDash([]);
    if (p.invuln > 0) { const a = 0.25 + 0.25 * Math.abs(Math.sin(now / 90)); ctx.fillStyle = `rgba(56, 189, 248, ${a})`; ctx.beginPath(); ctx.arc(0, 0, 50, 0, Math.PI * 2); ctx.fill(); }
    // octagon base
    ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const a = Math.PI / 8 + (i / 8) * Math.PI * 2; const px = Math.cos(a) * 42, py = Math.sin(a) * 42; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.closePath();
    const body = ctx.createRadialGradient(0, -8, 4, 0, 0, 46); body.addColorStop(0, '#334155'); body.addColorStop(1, '#0f172a'); ctx.fillStyle = body; ctx.fill(); ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 3; ctx.stroke();
    // inner panel
    ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const a = Math.PI / 8 + (i / 8) * Math.PI * 2; const px = Math.cos(a) * 28, py = Math.sin(a) * 28; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.closePath(); ctx.fillStyle = 'rgba(30, 41, 59, 0.9)'; ctx.fill(); ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    // four turret nubs
    ['up', 'down', 'left', 'right'].forEach((dir) => { const ang = dirAngle(dir), active = p.aim === dir; ctx.save(); ctx.rotate(ang); ctx.fillStyle = active ? '#fde047' : '#64748b'; rr(24, -6, 16, 12, 4); ctx.fill(); ctx.strokeStyle = active ? '#fff7ed' : '#94a3b8'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore(); });
    // pulsing core
    const beat = 1 + Math.sin(now / 180) * 0.07; const core = ctx.createRadialGradient(0, 0, 2, 0, 0, 22 * beat); core.addColorStop(0, '#fffbeb'); core.addColorStop(0.45, '#fde047'); core.addColorStop(1, 'rgba(251, 146, 60, 0)'); ctx.fillStyle = core; ctx.beginPath(); ctx.arc(0, 0, 24 * beat, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(0, 0, 11 * beat, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    // active aim pointer
    ctx.save(); ctx.rotate(dirAngle(p.aim)); ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(46, 0); ctx.lineTo(62, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(56, -6); ctx.lineTo(64, 0); ctx.lineTo(56, 6); ctx.stroke(); ctx.restore();
    ctx.restore();
    if (performance.now() < state.muzzleUntil) { const v = dirVec(state.muzzleDir); const fx = x + v.x * 62, fy = y + v.y * 62; ctx.save(); ctx.fillStyle = 'rgba(254, 240, 138, 0.9)'; ctx.beginPath(); ctx.arc(fx, fy, 9 + Math.random() * 3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.arc(fx, fy, 4, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  }
  function drawBullets(game) {
    game.bullets.forEach((b) => { const v = dirVec(b.lane); const tx = b.x - v.x * 15, ty = b.y - v.y * 15; ctx.save(); ctx.shadowColor = 'rgba(56, 189, 248, 0.95)'; ctx.shadowBlur = 12; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.strokeStyle = '#f0f9ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(b.x, b.y, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.restore(); });
  }
  function drawEnemy(e, game, now) {
    const angle = dirAngle(e.lane) + Math.PI; // point toward the core
    const radius = e.type === 'heavy' ? 19 : 14;
    ctx.save(); ctx.translate(e.x, e.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)'; ctx.beginPath(); ctx.ellipse(0, radius + 5, radius * 0.9, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(angle);
    if (e.type === 'heavy') {
      const flash = e.hitFlash > 0 && Math.floor(now / 40) % 2 === 0;
      ctx.shadowColor = 'rgba(251, 146, 60, 0.9)'; ctx.shadowBlur = 14; ctx.fillStyle = flash ? '#fff7ed' : '#fb923c';
      ctx.beginPath(); for (let i = 0; i < 6; i += 1) { const a = (i / 6) * Math.PI * 2; const px = Math.cos(a) * 19, py = Math.sin(a) * 19; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#431407'; rr(-8, -8, 16, 16, 4); ctx.fill(); ctx.fillStyle = flash ? '#fb923c' : '#fde047'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
      // armor pips
      ctx.fillStyle = e.hp >= 2 ? '#fef3c7' : '#7c2d12'; ctx.beginPath(); ctx.arc(-11, 0, 2.4, 0, Math.PI * 2); ctx.arc(11, 0, 2.4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.shadowColor = 'rgba(244, 114, 182, 0.9)'; ctx.shadowBlur = 12; ctx.fillStyle = '#f472b6';
      ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-10, -13); ctx.lineTo(-4, 0); ctx.lineTo(-10, 13); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#fdf2f8'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#7e22ce'; ctx.beginPath(); ctx.arc(-3, 0, 4, 0, Math.PI * 2); ctx.fill();
    }
    // thruster
    const fl = 7 + Math.sin(now / 55 + e.id) * 3; ctx.fillStyle = 'rgba(253, 224, 71, 0.7)'; ctx.beginPath(); ctx.moveTo(-radius - 1, -4); ctx.lineTo(-radius - 1 - fl, 0); ctx.lineTo(-radius - 1, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; if (p.square) ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); } }); ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 25px' : '900 18px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); }); ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, pct = g.goal ? Math.min(1, g.kills / g.goal) : 0;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#1a1446'); header.addColorStop(1, '#070415'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.5)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#7dd3fc'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('spzap.logo'), 26, 23);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.65)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('spzap.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#e0f2fe'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('spzap.headerSector'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('spzap.headerKills'), { kills: g.kills, goal: g.goal }), W - 26, 32); ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('spzap.headerLives'), { lives: g.lives }), W - 26, 48);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill(); ctx.fillStyle = '#38bdf8'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * pct), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const remaining = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 480, height = 80, x = (W - width) / 2, y = 238; rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(8, 4, 22, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#e0f2fe'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29); ctx.fillStyle = 'rgba(186, 230, 253, 0.85)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game; ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(g, now); drawBase(g, now); drawBullets(g); g.enemies.forEach((e) => drawEnemy(e, g, now)); drawEffects(); ctx.restore(); drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('spzap.readyStatus'); if (g.phase === 'won') return t('spzap.wonStatus'); if (g.phase === 'lost') return t('spzap.lostStatus'); return format(t('spzap.playingStatus'), { stage: g.stage, kills: g.kills, goal: g.goal }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game; scoreEl.textContent = String(g.score); stageEl.textContent = format(t('spzap.stageValue'), { stage: g.stage, max: g.maxStage }); killsEl.textContent = format(t('spzap.killsValue'), { kills: g.kills, goal: g.goal }); livesEl.textContent = String(g.lives);
    incomingEl.textContent = `${g.enemies.length} / ${Math.max(0, g.spawned - g.kills)}`; bestEl.textContent = state.best === null ? t('spzap.bestNone') : format(t('spzap.bestLine'), { best: state.best });
  }
  function renderActions() { const playing = state.game.phase === 'playing'; Object.values(fireButtons).forEach((b) => { b.disabled = !playing; }); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length; if (state.logLang === lang && state.logLength === length) return; state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('spzap.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; } journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('spzap.readyTitle'); journeyText.textContent = t('spzap.readyText'); journeyNext.textContent = t('spzap.startDefense'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('spzap.wonTitle'); journeyText.textContent = format(t('spzap.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('spzap.playAgain'); }
    else { journeyTitle.textContent = t('spzap.lostTitle'); journeyText.textContent = format(t('spzap.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('spzap.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed, square) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6, square: !!square }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x, y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 50 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += 150 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function clearInputs() {
    heldStack.length = 0; state.heldDir = null; state.touchDir = null;
    Object.values(fireButtons).forEach((b) => b.classList.remove('is-active'));
  }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'shoot') { state.muzzleUntil = now + 80; state.muzzleDir = event.dir; burst(event.x, event.y, '#7dd3fc', 4, 70); }
      else if (event.type === 'kill') { const col = event.kind === 'heavy' ? '#fb923c' : '#f472b6'; burst(event.x, event.y, col, 18, 160); burst(event.x, event.y, '#fde047', 8, 120); ring(event.x, event.y, 'rgba(244, 114, 182, ALPHA)', 0.46); popup(event.x, event.y - 24, `+${event.points}`, '#fde047'); }
      else if (event.type === 'armor') { burst(event.x, event.y, '#ffedd5', 9, 110, true); popup(event.x, event.y - 24, t('spzap.armorPopup'), '#fed7aa'); ring(event.x, event.y, 'rgba(251, 146, 60, ALPHA)', 0.32); }
      else if (event.type === 'hit') { burst(Core.CX, Core.CY, '#fb7185', 30, 200); ring(Core.CX, Core.CY, 'rgba(251, 113, 133, ALPHA)', 0.7); popup(Core.CX, Core.CY - 70, t('spzap.hitPopup'), '#fda4af', true); state.flashUntil = now + 280; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 350; }
      else if (event.type === 'stageClear') { burst(Core.CX, Core.CY, '#7dd3fc', 32, 210, true); ring(Core.CX, Core.CY, 'rgba(125, 211, 252, ALPHA)', 0.7); popup(Core.CX, Core.CY - 64, `+${event.bonus}`, '#7dd3fc', true); }
      else if (event.type === 'stageStart') { clearInputs(); state.popups = []; state.banner = { title: format(t('spzap.stageBanner'), { stage: state.game.stage }), sub: format(t('spzap.stageBannerSub'), { goal: state.game.goal }), until: now + 1450 }; }
      else if (event.type === 'matchEnd') {
        syncBest(); if (event.won) { burst(Core.CX, Core.CY, '#fbbf24', 46, 240, true); state.banner = { title: t('spzap.wonBanner'), sub: format(t('spzap.wonBannerSub'), { bonus: event.bonus }), until: now + 1750 }; }
        else { state.banner = { title: t('spzap.lostBanner'), sub: format(t('spzap.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    if (state.game.phase === 'playing') {
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12) {
        const ev = [];
        const dir = state.touchDir || state.heldDir;
        if (dir) { const shot = Core.fire(state.game, dir); if (shot) ev.push(shot); }
        const up = Core.update(state.game, FIXED_STEP); if (up.length) ev.push(...up);
        if (ev.length) handleEvents(ev);
        state.accumulator -= FIXED_STEP; steps += 1;
      }
      if (steps >= 12) state.accumulator = 0;
    }
    state.hudTimer += delta; if (state.hudTimer >= 0.08) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.muzzleUntil = 0;
    clearInputs();
    state.banner = { title: format(t('spzap.stageBanner'), { stage: 1 }), sub: format(t('spzap.stageBannerSub'), { goal: state.game.goal }), until: performance.now() + 1450 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doFire(dir) { if (state.game.phase !== 'playing') return; const shot = Core.fire(state.game, dir); if (shot) handleEvents([shot]); canvas.focus({ preventScroll: true }); }
  Object.entries(fireButtons).forEach(([dir, btn]) => {
    let active = false;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; active = true; btn.classList.add('is-active'); state.touchDir = dir; doFire(dir); });
    const release = (event) => { if (!active) return; if (event) event.preventDefault(); active = false; btn.classList.remove('is-active'); if (state.touchDir === dir) state.touchDir = null; };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('pointerleave', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0) doFire(dir); });
  });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  function dirFromKey(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'ArrowUp' || key === 'w') return 'up'; if (key === 'ArrowDown' || key === 's') return 'down'; if (key === 'ArrowLeft' || key === 'a') return 'left'; if (key === 'ArrowRight' || key === 'd') return 'right'; return null; }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return; if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'r') { event.preventDefault(); startGame(); return; } if (state.game.phase !== 'playing') return; if (target && target.closest && target.closest('button, a')) return;
    const dir = dirFromKey(raw); if (!dir) return; event.preventDefault(); if (event.repeat && heldStack.some((h) => h.key === raw)) return;
    if (!heldStack.some((h) => h.key === raw)) heldStack.push({ key: raw, dir });
    state.heldDir = dir; doFire(dir);
  });
  document.addEventListener('keyup', (event) => {
    const raw = event.key; const idx = heldStack.findIndex((h) => h.key === raw); if (idx >= 0) heldStack.splice(idx, 1);
    state.heldDir = heldStack.length ? heldStack[heldStack.length - 1].dir : null;
  });
  window.addEventListener('blur', () => { clearInputs(); });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); }); window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame); window.SpaceZapGame = { getState: () => state.game, getBest: () => state.best };
})();
