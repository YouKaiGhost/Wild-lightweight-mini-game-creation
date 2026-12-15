(function () {
  const Core = window.GyrussCore;
  if (!Core) return;
  const canvas = document.getElementById('gry-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('gry-journey'), journeyTitle = $('gry-journey-title'), journeyText = $('gry-journey-text'), journeyNext = $('gry-journey-next');
  const logEl = $('gry-log'), statusDot = $('gry-status-dot'), statusText = $('gry-status-text');
  const scoreEl = $('gry-score'), stageEl = $('gry-stage'), killsEl = $('gry-kills'), livesEl = $('gry-lives'), threatsEl = $('gry-threats'), bestEl = $('gry-best');
  const newButton = $('gry-new'), leftButton = $('gry-left'), rightButton = $('gry-right'), fireButton = $('gry-fire');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-gyruss-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, logLang: null, logLength: -1,
    firing: false, touchFiring: false, activeDir: null, muzzleUntil: 0
  };
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function pt(angle, radius) { return { x: Core.CX + Math.sin(angle) * radius, y: Core.CY + Math.cos(angle) * radius }; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function drawBackground(game) {
    const bg = ctx.createRadialGradient(Core.CX, Core.CY, 30, Core.CX, Core.CY, 420); bg.addColorStop(0, '#1c0b3a'); bg.addColorStop(0.45, '#0d0622'); bg.addColorStop(1, '#04020d'); ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // rotating tunnel spokes
    ctx.save(); ctx.translate(Core.CX, Core.CY); ctx.rotate(game.time * 0.09);
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.08)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 16; i += 1) { const a = (i / 16) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 34, Math.sin(a) * 34); ctx.lineTo(Math.cos(a) * 300, Math.sin(a) * 300); ctx.stroke(); }
    ctx.restore();
    // twinkling stars
    for (let i = 0; i < 48; i += 1) { const x = (i * 113 + 29) % W, y = HEADER_H + 12 + (i * 71) % 520; const tw = 0.35 + 0.45 * Math.abs(Math.sin(game.time * 1.4 + i * 0.7)); ctx.fillStyle = `rgba(224, 242, 254, ${tw})`; ctx.beginPath(); ctx.arc(x, y, i % 7 === 0 ? 2 : 1.2, 0, Math.PI * 2); ctx.fill(); }
    // rings
    [70, 128, 186, 236].forEach((r, i) => { ctx.strokeStyle = `rgba(139, 92, 246, ${0.12 - i * 0.018})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(Core.CX, Core.CY, r, 0, Math.PI * 2); ctx.stroke(); });
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)'; ctx.lineWidth = 2; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -game.time * 24; ctx.beginPath(); ctx.arc(Core.CX, Core.CY, Core.PLAYER_R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.16)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 9]); ctx.beginPath(); ctx.arc(Core.CX, Core.CY, Core.ENEMY_RING_R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    // central core
    const pulse = 0.85 + 0.15 * Math.sin(game.time * 5);
    const coreGrad = ctx.createRadialGradient(Core.CX, Core.CY, 2, Core.CX, Core.CY, 42 * pulse); coreGrad.addColorStop(0, 'rgba(254, 240, 138, 0.95)'); coreGrad.addColorStop(0.35, 'rgba(251, 146, 60, 0.55)'); coreGrad.addColorStop(1, 'rgba(251, 146, 60, 0)'); ctx.fillStyle = coreGrad; ctx.beginPath(); ctx.arc(Core.CX, Core.CY, 44 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(Core.CX, Core.CY, 15 * pulse, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(Core.CX, Core.CY, 7, 0, Math.PI * 2); ctx.fill();
    const vig = ctx.createRadialGradient(Core.CX, Core.CY, 250, Core.CX, Core.CY, 470); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.46)'); ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawBullets(game) {
    game.bullets.forEach((b) => { const outX = Math.sin(b.angle), outY = Math.cos(b.angle); const tx = b.x + outX * 14, ty = b.y + outY * 14; ctx.save(); ctx.shadowColor = 'rgba(56, 189, 248, 0.9)'; ctx.shadowBlur = 10; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.strokeStyle = '#f0f9ff'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore(); });
  }
  function drawEnemy(e, game, now) {
    ctx.save(); ctx.translate(e.x, e.y);
    if (e.state === 'spiral') {
      ctx.rotate(now / 260 + e.id); ctx.shadowColor = 'rgba(244, 114, 182, 0.85)'; ctx.shadowBlur = 12;
      ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(11, 0); ctx.lineTo(0, 13); ctx.lineTo(-11, 0); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = '#fdf2f8'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.rotate(now / 300 * e.orbitDir + e.id * 0.5); ctx.shadowColor = 'rgba(251, 146, 60, 0.9)'; ctx.shadowBlur = 13;
      ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(11, -5); ctx.lineTo(7, 12); ctx.lineTo(-7, 12); ctx.lineTo(-11, -5); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffedd5'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.arc(0, 1, 4.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function drawPlayer(game, now) {
    const p = game.player, a = p.angle, outX = Math.sin(a), outY = Math.cos(a), tanX = Math.cos(a), tanY = -Math.sin(a);
    const inv = p.invuln > 0 && Math.floor(now / 80) % 2 === 0;
    ctx.save(); ctx.globalAlpha = inv ? 0.5 : 1; ctx.translate(p.x, p.y);
    if (p.invuln > 0) { ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
    // thruster
    if (p.move !== 0) { const fl = 8 + Math.sin(now / 28) * 3; ctx.fillStyle = 'rgba(251, 191, 36, 0.85)'; ctx.beginPath(); ctx.moveTo(outX * 12, outY * 12); ctx.lineTo(outX * (12 + fl) + tanX * 5, outY * (12 + fl) + tanY * 5); ctx.lineTo(outX * (12 + fl) - tanX * 5, outY * (12 + fl) - tanY * 5); ctx.closePath(); ctx.fill(); }
    // ship hull
    const nose = { x: -outX * 21, y: -outY * 21 }, lw = { x: outX * 9 + tanX * 15, y: outY * 9 + tanY * 15 }, rw = { x: outX * 9 - tanX * 15, y: outY * 9 - tanY * 15 }, tail = { x: outX * 12, y: outY * 12 };
    const hull = ctx.createLinearGradient(nose.x, nose.y, tail.x, tail.y); hull.addColorStop(0, '#f0f9ff'); hull.addColorStop(0.55, '#7dd3fc'); hull.addColorStop(1, '#0284c7'); ctx.fillStyle = hull; ctx.shadowColor = 'rgba(56, 189, 248, 0.8)'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.moveTo(nose.x, nose.y); ctx.lineTo(lw.x, lw.y); ctx.lineTo(tail.x, tail.y); ctx.lineTo(rw.x, rw.y); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2; ctx.stroke();
    // cockpit
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(-outX * 4, -outY * 4, 4.6, 0, Math.PI * 2); ctx.fill();
    if (performance.now() < state.muzzleUntil) { ctx.fillStyle = 'rgba(254, 240, 138, 0.9)'; ctx.beginPath(); ctx.arc(-outX * 26, -outY * 26, 7, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.arc(-outX * 26, -outY * 26, 3.2, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }); ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 25px' : '900 18px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); }); ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, pct = g.goal ? Math.min(1, g.kills / g.goal) : 0;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#1b1240'); header.addColorStop(1, '#070414'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.5)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#7dd3fc'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('gyruss.logo'), 26, 23);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.65)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('gyruss.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#e0f2fe'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('gyruss.headerWarp'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('gyruss.headerKills'), { kills: g.kills, goal: g.goal }), W - 26, 32); ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('gyruss.headerLives'), { lives: g.lives }), W - 26, 48);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.16)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill(); ctx.fillStyle = '#fb923c'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * pct), 3, 1.5); ctx.fill();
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
    drawBackground(g); drawBullets(g); g.enemies.forEach((e) => drawEnemy(e, g, now)); drawPlayer(g, now); drawEffects(); ctx.restore(); drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() { const g = state.game; if (g.phase === 'ready') return t('gyruss.readyStatus'); if (g.phase === 'won') return t('gyruss.wonStatus'); if (g.phase === 'lost') return t('gyruss.lostStatus'); return format(t('gyruss.playingStatus'), { stage: g.stage, kills: g.kills, goal: g.goal }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game; scoreEl.textContent = String(g.score); stageEl.textContent = format(t('gyruss.stageValue'), { stage: g.stage, max: g.maxStage }); killsEl.textContent = format(t('gyruss.killsValue'), { kills: g.kills, goal: g.goal }); livesEl.textContent = String(g.lives);
    threatsEl.textContent = `${g.enemies.length} / ${Math.max(0, g.spawned - g.kills)}`; bestEl.textContent = state.best === null ? t('gyruss.bestNone') : format(t('gyruss.bestLine'), { best: state.best });
  }
  function renderActions() { const playing = state.game.phase === 'playing'; leftButton.disabled = !playing; rightButton.disabled = !playing; fireButton.disabled = !playing; }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length; if (state.logLang === lang && state.logLength === length) return; state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('gyruss.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; } journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('gyruss.readyTitle'); journeyText.textContent = t('gyruss.readyText'); journeyNext.textContent = t('gyruss.startDefense'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('gyruss.wonTitle'); journeyText.textContent = format(t('gyruss.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('gyruss.playAgain'); }
    else { journeyTitle.textContent = t('gyruss.lostTitle'); journeyText.textContent = format(t('gyruss.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('gyruss.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6 }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x, y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) { state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0); state.rings.forEach((r) => { r.radius += 150 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0); state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'shoot') { state.muzzleUntil = now + 90; }
      else if (event.type === 'kill') { burst(event.x, event.y, '#f472b6', 16, 150); burst(event.x, event.y, '#fb923c', 8, 120); ring(event.x, event.y, 'rgba(244, 114, 182, ALPHA)', 0.46); popup(event.x, event.y - 26, `+${event.points}`, '#fde047'); }
      else if (event.type === 'hit') { burst(event.x, event.y, '#fb7185', 26, 180); popup(event.x, event.y - 34, t('gyruss.hitPopup'), '#fda4af'); state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 330; }
      else if (event.type === 'stageClear') { burst(360, 330, '#7dd3fc', 30, 210); ring(360, 330, 'rgba(125, 211, 252, ALPHA)', 0.7); popup(360, 298, `+${event.bonus}`, '#7dd3fc', true); }
      else if (event.type === 'stageStart') { state.popups = []; state.banner = { title: format(t('gyruss.stageBanner'), { stage: state.game.stage }), sub: format(t('gyruss.stageBannerSub'), { goal: state.game.goal }), until: now + 1500 }; }
      else if (event.type === 'matchEnd') {
        syncBest(); if (event.won) { burst(360, 330, '#fbbf24', 46, 240); state.banner = { title: t('gyruss.wonBanner'), sub: format(t('gyruss.wonBannerSub'), { bonus: event.bonus }), until: now + 1750 }; }
        else { state.banner = { title: t('gyruss.lostBanner'), sub: format(t('gyruss.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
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
        if (state.firing || state.touchFiring) { const shot = Core.fire(state.game); if (shot) ev.push(shot); }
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
  function setMoveInput(dir) {
    state.activeDir = dir; Core.setMove(state.game, dir);
    leftButton.classList.toggle('is-active', dir === 'left'); rightButton.classList.toggle('is-active', dir === 'right');
  }
  function clearFireKeys() { fireKeys.clear(); state.firing = false; }
  function startGame() {
    state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = [];
    state.firing = false; state.touchFiring = false; fireKeys.clear(); state.muzzleUntil = 0; setMoveInput(null);
    state.banner = { title: format(t('gyruss.stageBanner'), { stage: 1 }), sub: format(t('gyruss.stageBannerSub'), { goal: state.game.goal }), until: performance.now() + 1500 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doFire() { if (state.game.phase !== 'playing') return; const shot = Core.fire(state.game); if (shot) handleEvents([shot]); canvas.focus({ preventScroll: true }); }
  function bindHold(btn, onDown, onUp) {
    let active = false;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; active = true; btn.classList.add('is-active'); onDown(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (!active) return; if (event) event.preventDefault(); active = false; btn.classList.remove('is-active'); onUp(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('pointerleave', release); btn.addEventListener('lostpointercapture', release);
  }
  bindHold(leftButton, () => { setMoveInput('left'); }, () => { if (state.activeDir === 'left') setMoveInput(null); });
  bindHold(rightButton, () => { setMoveInput('right'); }, () => { if (state.activeDir === 'right') setMoveInput(null); });
  bindHold(fireButton, () => { state.touchFiring = true; state.firing = true; doFire(); }, () => { state.touchFiring = false; state.firing = fireKeys.size > 0; });
  leftButton.addEventListener('click', (event) => { if (event.detail !== 0 || state.game.phase !== 'playing') return; Core.setMove(state.game, 'left'); window.setTimeout(() => { if (state.activeDir === null) Core.setMove(state.game, null); }, 160); });
  rightButton.addEventListener('click', (event) => { if (event.detail !== 0 || state.game.phase !== 'playing') return; Core.setMove(state.game, 'right'); window.setTimeout(() => { if (state.activeDir === null) Core.setMove(state.game, null); }, 160); });
  fireButton.addEventListener('click', (event) => { if (event.detail === 0) doFire(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  const heldDirs = [], fireKeys = new Set();
  function dirFromKey(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'ArrowLeft' || key === 'a') return 'left'; if (key === 'ArrowRight' || key === 'd') return 'right'; return null; }
  function fireKeyName(raw) { const key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === ' ' || key === 'Enter' || key === 'f' || key === 'x') return key; return null; }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return; if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; if (key === 'r') { event.preventDefault(); startGame(); return; } if (state.game.phase !== 'playing') return; if (target && target.closest && target.closest('button, a')) return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); setMoveInput(dir); return; }
    const fk = fireKeyName(raw);
    if (fk) { event.preventDefault(); fireKeys.add(fk); state.firing = true; if (!event.repeat) doFire(); }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key);
    if (dir) { const i = heldDirs.indexOf(dir); if (i >= 0) heldDirs.splice(i, 1); setMoveInput(heldDirs.length ? heldDirs[heldDirs.length - 1] : null); return; }
    const fk = fireKeyName(event.key); if (fk) { fireKeys.delete(fk); state.firing = fireKeys.size > 0 || state.touchFiring; }
  });
  window.addEventListener('blur', () => { heldDirs.length = 0; clearFireKeys(); state.touchFiring = false; setMoveInput(null); leftButton.classList.remove('is-active'); rightButton.classList.remove('is-active'); fireButton.classList.remove('is-active'); });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); }); window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame); window.GyrussGame = { getState: () => state.game, getBest: () => state.best };
})();
