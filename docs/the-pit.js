(function () {
  const Core = window.ThePitCore;
  if (!Core) return;
  const canvas = document.getElementById('pit-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('pit-journey'), journeyTitle = $('pit-journey-title'), journeyText = $('pit-journey-text'), journeyNext = $('pit-journey-next');
  const logEl = $('pit-log'), statusDot = $('pit-status-dot'), statusText = $('pit-status-text');
  const scoreEl = $('pit-score'), stageEl = $('pit-stage'), treasureEl = $('pit-treasure'), livesEl = $('pit-lives'), exitEl = $('pit-exit'), bestEl = $('pit-best');
  const newButton = $('pit-new');
  const moveButtons = Array.from(document.querySelectorAll('[data-pit-move]'));
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-the-pit-best';
  const KEY_DIRS = {
    ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right',
    ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down'
  };
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, keys: new Set(), touchDir: null, latchDir: null, latchUntil: 0, trackActive: false, latchBase: null, lastActiveDir: { dx: 0, dy: 0 }
  };
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function treasuresLeft(game) { return game.treasures.filter((tr) => !tr.collected).length; }
  function tileCenter(x, y) { return { x: Core.GRID_LEFT + x * Core.CELL + Core.CELL / 2, y: Core.GRID_TOP + y * Core.CELL + Core.CELL / 2 }; }
  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function treasureAt(game, x, y) { return game.treasures.find((tr) => !tr.collected && tr.x === x && tr.y === y); }
  function drawBackground(game) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H);
    bg.addColorStop(0, '#241426'); bg.addColorStop(0.45, '#1a1020'); bg.addColorStop(1, '#0a0710');
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // upper mine gallery glow and timbers
    ctx.fillStyle = 'rgba(251, 146, 60, 0.1)'; ctx.beginPath(); ctx.arc(360, 108, 150, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3b2318';
    for (let x = 36; x <= 684; x += 72) { ctx.fillRect(x - 5, HEADER_H + 4, 10, 62); }
    const beam = ctx.createLinearGradient(0, 112, 0, 132); beam.addColorStop(0, '#7c4a2a'); beam.addColorStop(1, '#42261a');
    ctx.fillStyle = beam; rr(28, 112, 664, 18, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(253, 186, 116, 0.25)'; ctx.lineWidth = 2; ctx.stroke();
    // lanterns on the top beam
    [120, 360, 600].forEach((x, i) => {
      const glow = 0.55 + 0.25 * Math.sin(game.time * 4 + i);
      ctx.fillStyle = `rgba(251, 191, 36, ${0.12 + glow * 0.12})`; ctx.beginPath(); ctx.arc(x, 134, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24'; rr(x - 5, 124, 10, 14, 3); ctx.fill(); ctx.fillStyle = '#78350f'; rr(x - 7, 121, 14, 4, 2); ctx.fill();
    });
    // outer frame
    const gx = Core.GRID_LEFT, gy = Core.GRID_TOP, gw = Core.COLS * Core.CELL, gh = Core.ROWS * Core.CELL;
    rr(gx - 10, gy - 10, gw + 20, gh + 20, 14); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
    rr(gx - 8, gy - 8, gw + 16, gh + 16, 12); ctx.fillStyle = '#120b16'; ctx.fill(); ctx.strokeStyle = 'rgba(180, 83, 9, 0.55)'; ctx.lineWidth = 3; ctx.stroke();
    // tiles
    for (let y = 0; y < Core.ROWS; y += 1) for (let x = 0; x < Core.COLS; x += 1) {
      const px = gx + x * Core.CELL, py = gy + y * Core.CELL, tile = game.tiles[y][x];
      if (tile === 0) {
        const shade = (x * 7 + y * 13) % 3;
        const dg = ctx.createLinearGradient(px, py, px, py + Core.CELL);
        dg.addColorStop(0, shade === 0 ? '#88532a' : shade === 1 ? '#7c4a25' : '#754420'); dg.addColorStop(1, shade === 0 ? '#653c1d' : shade === 1 ? '#5d3519' : '#573116');
        ctx.fillStyle = dg; ctx.fillRect(px, py, Core.CELL, Core.CELL);
        ctx.strokeStyle = 'rgba(34, 18, 8, 0.22)'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, Core.CELL - 1, Core.CELL - 1);
        ctx.fillStyle = 'rgba(255, 214, 170, 0.08)';
        ctx.beginPath(); ctx.arc(px + 11 + (x * 13) % 22, py + 14 + (y * 17) % 20, 2.2, 0, Math.PI * 2); ctx.arc(px + 30 - (x * 7) % 14, py + 34 - (y * 5) % 16, 1.7, 0, Math.PI * 2); ctx.fill();
      } else {
        const tg = ctx.createLinearGradient(px, py, px, py + Core.CELL); tg.addColorStop(0, '#0d0917'); tg.addColorStop(1, '#171022');
        ctx.fillStyle = tg; ctx.fillRect(px, py, Core.CELL, Core.CELL);
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.07)'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, Core.CELL - 1, Core.CELL - 1);
      }
      // rocks
      if (tile === 2) {
        const cx = px + 25, cy = py + 25;
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(cx, cy + 17, 19, 5, 0, 0, Math.PI * 2); ctx.fill();
        const rg = ctx.createRadialGradient(cx - 6, cy - 8, 3, cx, cy, 21); rg.addColorStop(0, '#c7b299'); rg.addColorStop(0.55, '#8b765f'); rg.addColorStop(1, '#574737');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#3b2f26'; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.strokeStyle = 'rgba(59, 47, 38, 0.55)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(cx - 8, cy - 6); ctx.lineTo(cx - 1, cy - 1); ctx.lineTo(cx - 5, cy + 7); ctx.moveTo(cx + 4, cy - 10); ctx.lineTo(cx + 8, cy - 2); ctx.lineTo(cx + 3, cy + 5); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.ellipse(cx - 7, cy - 9, 5, 3, -0.5, 0, Math.PI * 2); ctx.fill();
      }
      // treasures in dirt
      const treasure = treasureAt(game, x, y);
      if (treasure) {
        const cx = px + 25, cy = py + 25, pulse = 0.5 + 0.5 * Math.sin(game.time * 5 + x + y), bob = Math.sin(game.time * 3 + x) * 1.5;
        ctx.fillStyle = `rgba(253, 224, 71, ${0.14 + pulse * 0.14})`; ctx.beginPath(); ctx.arc(cx, cy + bob, 19 + pulse * 2, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.translate(cx, cy + bob);
        // gem/nugget
        ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(12, -3); ctx.lineTo(8, 10); ctx.lineTo(-8, 10); ctx.lineTo(-12, -3); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(4, -2); ctx.lineTo(0, 4); ctx.lineTo(-4, -2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(-4, -3, 1.7, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      // exit
      if (x === Core.EXIT.x && y === Core.EXIT.y) {
        const cx = px + 25, cy = py + 25, open = treasuresLeft(game) === 0;
        ctx.save();
        if (open) {
          const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 160);
          ctx.fillStyle = `rgba(134, 239, 172, ${0.15 + pulse * 0.1})`; ctx.beginPath(); ctx.arc(cx, cy, 23, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = `rgba(134, 239, 172, ${0.5 + pulse * 0.4})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 21, 0, Math.PI * 2); ctx.stroke();
        }
        rr(cx - 16, cy - 18, 32, 36, 6); ctx.fillStyle = open ? '#166534' : '#3f3f46'; ctx.fill();
        ctx.strokeStyle = open ? '#86efac' : '#71717a'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = open ? '#052e16' : '#18181b'; rr(cx - 10, cy - 12, 20, 25, 4); ctx.fill();
        if (open) { ctx.fillStyle = '#a7f3d0'; ctx.beginPath(); ctx.moveTo(cx - 5, cy - 4); ctx.lineTo(cx + 5, cy); ctx.lineTo(cx - 5, cy + 4); ctx.closePath(); ctx.fill(); }
        else { ctx.fillStyle = '#a1a1aa'; rr(cx - 5, cy - 1, 10, 9, 2); ctx.fill(); ctx.strokeStyle = '#a1a1aa'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy - 1, 5, Math.PI, 0); ctx.stroke(); }
        ctx.restore();
      }
    }
    const vig = ctx.createRadialGradient(360, 350, 230, 360, 350, 570);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawPlayer(game) {
    const p = game.player, c = tileCenter(p.x, p.y);
    const moving = p.stepTimer > 0 && (p.dirX || p.dirY);
    const bob = moving ? Math.sin(game.time * 18) * 1.6 : Math.sin(game.time * 3) * 0.8;
    const blink = game.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(c.x, c.y + 21, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = blink ? 0.42 : 1; ctx.translate(c.x, c.y + 20 + bob); ctx.scale(p.face < 0 ? -1 : 1, 1);
    // pickaxe behind shoulder
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(15, -30); ctx.lineTo(25, -3); ctx.stroke();
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(10, -36); ctx.quadraticCurveTo(24, -43, 34, -32); ctx.stroke();
    // boots and legs
    ctx.fillStyle = '#1e3a8a'; rr(-11, -16, 9, 15, 4); ctx.fill(); rr(2, -16, 9, 15, 4); ctx.fill();
    ctx.fillStyle = '#3f2312'; rr(-14, -3, 13, 6, 3); ctx.fill(); rr(1, -3, 13, 6, 3); ctx.fill();
    // torso: shirt and vest
    ctx.fillStyle = '#b45309'; rr(-14, -34, 28, 22, 8); ctx.fill();
    ctx.fillStyle = '#f97316'; rr(-11, -32, 9, 18, 4); ctx.fill(); rr(2, -32, 9, 18, 4); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -25, 2.4, 0, Math.PI * 2); ctx.fill();
    // arms
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-13, -30); ctx.lineTo(-20, -14); ctx.moveTo(13, -30); ctx.lineTo(22, -16); ctx.stroke();
    ctx.fillStyle = '#d6a35c'; ctx.beginPath(); ctx.arc(-20, -13, 4, 0, Math.PI * 2); ctx.arc(23, -15, 4, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -47, 11.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b3f1e'; ctx.beginPath(); ctx.ellipse(1, -40, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(4, -48, 1.8, 0, Math.PI * 2); ctx.fill();
    // hard hat and lamp
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(0, -54, 13, Math.PI, 0); ctx.lineTo(13, -51); ctx.lineTo(-13, -51); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eab308'; rr(-16, -53, 32, 5, 2.5); ctx.fill();
    ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(0, -58, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -58, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = '900 19px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); });
    ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, left = treasuresLeft(g), got = g.treasuresTotal - left;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#3a1d18'); header.addColorStop(1, '#190d12');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.48)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffedd5'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('thepit.logo'), 26, 24);
    ctx.fillStyle = 'rgba(255, 237, 213, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('thepit.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffedd5'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('thepit.headerMine'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('thepit.headerTreasure'), { got, total: g.treasuresTotal }), W - 26, 32);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('thepit.headerLives'), { lives: g.lives }), W - 26, 48);
    const progress = g.treasuresTotal ? got / g.treasuresTotal : 0;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#fbbf24'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * progress), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 240;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(20, 10, 12, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(251, 146, 60, 0.75)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#ffedd5'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(255, 237, 213, 0.84)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.save();
    if (now < state.shakeUntil) { const strength = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength); }
    drawBackground(g); drawPlayer(g); drawEffects(); ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('thepit.readyStatus');
    if (g.phase === 'won') return t('thepit.wonStatus');
    if (g.phase === 'lost') return t('thepit.lostStatus');
    const left = treasuresLeft(g);
    if (left === 0) return t('thepit.allFoundStatus');
    return format(t('thepit.playingStatus'), { left, total: g.treasuresTotal });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `kangaroo-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, got = g.treasuresTotal - treasuresLeft(g);
    scoreEl.textContent = String(g.score); stageEl.textContent = format(t('thepit.stageValue'), { stage: g.stage, max: g.maxStage });
    treasureEl.textContent = `${got}/${g.treasuresTotal}`; livesEl.textContent = String(g.lives);
    const open = treasuresLeft(g) === 0; exitEl.textContent = t(open ? 'thepit.exitOpenLabel' : 'thepit.exitLocked'); exitEl.classList.toggle('pit-open', open);
    bestEl.textContent = state.best === null ? t('thepit.bestNone') : format(t('thepit.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((b) => { const dir = b.dataset.pitMove; b.disabled = !playing || dir === 'up'; b.classList.toggle('is-active', playing && dir !== 'up' && (state.keys.has(dir) || state.touchDir === dir)); });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'kangaroo-line is-system'; p.textContent = t('thepit.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `kangaroo-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('thepit.readyTitle'); journeyText.textContent = t('thepit.readyText'); journeyNext.textContent = t('thepit.startDescent'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('thepit.wonTitle'); journeyText.textContent = format(t('thepit.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('thepit.playAgain'); }
    else { journeyTitle.textContent = t('thepit.lostTitle'); journeyText.textContent = format(t('thepit.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('thepit.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, count, speed) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6 }); } }
  function popup(x, y, text, color) { state.popups.push({ x, y, text, color: color || '#fde68a', life: 1, maxLife: 1 }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 70 * dt; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 130 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }
  function resetInput() {
    state.keys.clear(); state.touchDir = null; state.latchDir = null; state.latchUntil = 0;
    state.trackActive = false; state.latchBase = null; state.lastActiveDir = { dx: 0, dy: 0 };
  }
  function beginDirection() {
    if (!state.keys.size && !state.touchDir) { const p = state.game.player; state.latchBase = { x: p.x, y: p.y }; state.trackActive = true; }
    state.latchDir = null; state.latchUntil = 0;
  }
  function syncDir() {
    const d = computeDir();
    if (state.game.phase === 'playing') Core.setDir(state.game, d.dx, d.dy);
    if (d.dx || d.dy) state.lastActiveDir = d;
    renderActions();
  }
  function releaseDirection() {
    if (state.keys.size || state.touchDir) { syncDir(); return; }
    const p = state.game.player;
    if (state.game.phase === 'playing' && state.trackActive && state.latchBase && p.x === state.latchBase.x && p.y === state.latchBase.y && (state.lastActiveDir.dx || state.lastActiveDir.dy)) {
      state.latchDir = state.lastActiveDir; state.latchUntil = performance.now() + 220; syncDir();
    } else {
      state.latchDir = null; state.latchUntil = 0; state.trackActive = false; syncDir();
    }
  }
  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      const center = event.x !== undefined && event.y !== undefined ? tileCenter(event.x, event.y) : { x: 360, y: 330 };
      if (event.type === 'treasure') { burst(center.x, center.y, '#fbbf24', 16, 140); ring(center.x, center.y, 'rgba(251, 191, 36, ALPHA)', 0.55); popup(center.x, center.y - 28, `+${event.points}`, '#fde047'); }
      else if (event.type === 'allTreasure') { state.banner = { title: t('thepit.allTreasureBanner'), sub: t('thepit.allTreasureBannerSub'), until: now + 1400 }; }
      else if (event.type === 'locked') { burst(center.x, center.y, '#fb7185', 18, 140); ring(center.x, center.y, 'rgba(251, 113, 133, ALPHA)', 0.55); popup(center.x, center.y - 30, t('thepit.lockedPopup'), '#fda4af'); state.flashUntil = now + 220; state.flashColor = 'rgba(251, 113, 133, 0.22)'; state.shakeUntil = now + 280; resetInput(); syncDir(); }
      else if (event.type === 'hit') { burst(center.x, center.y, '#fb7185', 24, 170); ring(center.x, center.y, 'rgba(251, 113, 133, ALPHA)', 0.65); popup(center.x, center.y - 32, t('thepit.hitPopup'), '#fda4af'); state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320; resetInput(); syncDir(); }
      else if (event.type === 'stageClear') { burst(360, 340, '#86efac', 26, 190); popup(360, 308, `+${event.bonus}`, '#86efac'); }
      else if (event.type === 'stageStart') { resetInput(); syncDir(); state.banner = { title: format(t('thepit.stageBanner'), { stage: state.game.stage }), sub: t('thepit.stageBannerSub'), until: now + 1400 }; }
      else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) { burst(360, 340, '#fbbf24', 42, 220); state.banner = { title: t('thepit.wonBanner'), sub: format(t('thepit.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 }; }
        else { state.banner = { title: t('thepit.lostBanner'), sub: format(t('thepit.lostBannerSub'), { score: event.score }), until: now + 1500 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    if (state.game.phase === 'playing') { state.accumulator += delta; let steps = 0; while (state.accumulator >= FIXED_STEP && steps < 12) { const e = Core.update(state.game, FIXED_STEP); if (e.length) handleEvents(e); state.accumulator -= FIXED_STEP; steps += 1; } if (steps >= 12) state.accumulator = 0; }
    if (state.latchDir && (now >= state.latchUntil || !state.latchBase || state.game.player.x !== state.latchBase.x || state.game.player.y !== state.latchBase.y)) { state.latchDir = null; state.latchUntil = 0; state.trackActive = false; syncDir(); }
    state.hudTimer += delta; if (state.hudTimer >= 0.08) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function activeDir() {
    let dx = 0, dy = 0;
    if (state.keys.has('left')) dx -= 1; if (state.keys.has('right')) dx += 1;
    if (state.keys.has('down')) dy += 1;
    if (dx === 0 && dy === 0 && state.touchDir) { if (state.touchDir === 'left') dx = -1; else if (state.touchDir === 'right') dx = 1; else if (state.touchDir === 'down') dy = 1; }
    return { dx, dy };
  }
  function computeDir() {
    const d = activeDir(); if (d.dx || d.dy) return d;
    if (state.latchDir && performance.now() < state.latchUntil) return state.latchDir;
    return { dx: 0, dy: 0 };
  }
  function startGame() {
    resetInput(); state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('thepit.stageBanner'), { stage: 1 }), sub: t('thepit.stageBannerSub'), until: performance.now() + 1400 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; Core.setDir(state.game, 0, 0); renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  moveButtons.forEach((button) => {
    const dir = button.dataset.pitMove;
    button.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing' || dir === 'up') return; beginDirection(); state.touchDir = dir; syncDir(); canvas.focus({ preventScroll: true }); });
    const stop = () => { if (state.touchDir === dir) { state.touchDir = null; releaseDirection(); } };
    button.addEventListener('pointerup', stop); button.addEventListener('pointercancel', stop); button.addEventListener('pointerleave', stop);
  });
  window.addEventListener('pointerup', () => { if (state.touchDir) { state.touchDir = null; releaseDirection(); } });
  window.addEventListener('pointercancel', () => { if (state.touchDir) { state.touchDir = null; releaseDirection(); } });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (target && target.isContentEditable) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    if (target && target.closest && target.closest('button, a')) return;
    const dir = KEY_DIRS[raw] || KEY_DIRS[key];
    if (dir) { event.preventDefault(); if (dir === 'up') return; if (!event.repeat && !state.keys.has(dir)) { beginDirection(); state.keys.add(dir); syncDir(); } }
  });
  document.addEventListener('keyup', (event) => { const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; const dir = KEY_DIRS[raw] || KEY_DIRS[key]; if (dir && dir !== 'up' && state.keys.delete(dir)) releaseDirection(); });
  window.addEventListener('blur', () => { if (state.keys.size || state.touchDir || state.latchDir || state.trackActive) { resetInput(); syncDir(); } });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.ThePitGame = { getState: () => state.game, getBest: () => state.best };
})();
