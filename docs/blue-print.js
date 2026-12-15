(function () {
  const Core = window.BluePrintCore;
  if (!Core) return;
  const canvas = document.getElementById('blueprint-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('blueprint-journey'), journeyTitle = $('blueprint-journey-title'), journeyText = $('blueprint-journey-text'), journeyNext = $('blueprint-journey-next');
  const logEl = $('blueprint-log'), statusDot = $('blueprint-status-dot'), statusText = $('blueprint-status-text');
  const scoreEl = $('blueprint-score'), stageEl = $('blueprint-stage'), partsEl = $('blueprint-parts'), livesEl = $('blueprint-lives'), exitEl = $('blueprint-exit'), bestEl = $('blueprint-best');
  const newButton = $('blueprint-new'), assembleButton = $('blueprint-assemble');
  const moveButtons = Array.from(document.querySelectorAll('[data-blueprint-move]'));
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-blue-print-best';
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
  function partsLeft(game) { return game.parts.filter((p) => !p.collected).length; }
  function tileCenter(x, y) { return { x: Core.GRID_LEFT + x * Core.CELL + Core.CELL / 2, y: Core.GRID_TOP + y * Core.CELL + Core.CELL / 2 }; }
  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function drawBackground(game) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H);
    bg.addColorStop(0, '#07162f'); bg.addColorStop(0.55, '#0a2145'); bg.addColorStop(1, '#041022');
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.07)'; ctx.lineWidth = 1;
    for (let x = 10; x < W; x += 24) { ctx.beginPath(); ctx.moveTo(x, HEADER_H); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = HEADER_H + 10; y < H; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    // blueprint doodles in the margins
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.22)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(112, 108, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(86, 108); ctx.lineTo(138, 108); ctx.moveTo(112, 82); ctx.lineTo(112, 134); ctx.stroke();
    ctx.strokeRect(586, 84, 64, 38); ctx.beginPath(); ctx.moveTo(618, 84); ctx.lineTo(618, 122); ctx.moveTo(586, 103); ctx.lineTo(650, 103); ctx.stroke();
    ctx.fillStyle = 'rgba(147, 197, 253, 0.3)'; ctx.font = '700 9px "Courier New", monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('PLAN A-118', 590, 93);
    // house pad
    const hx = Core.GRID_LEFT - 12, hy = Core.GRID_TOP - 12, hw = Core.COLS * Core.CELL + 24, hh = Core.ROWS * Core.CELL + 24;
    rr(hx + 4, hy + 8, hw, hh, 16); ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fill();
    rr(hx, hy, hw, hh, 16); ctx.fillStyle = '#0a2246'; ctx.fill(); ctx.strokeStyle = 'rgba(147, 197, 253, 0.42)'; ctx.lineWidth = 2.5; ctx.stroke();
    for (let y = 0; y < Core.ROWS; y += 1) for (let x = 0; x < Core.COLS; x += 1) {
      const px = Core.GRID_LEFT + x * Core.CELL, py = Core.GRID_TOP + y * Core.CELL;
      if (game.walls[y][x] === 1) {
        const g = ctx.createLinearGradient(px, py, px, py + Core.CELL); g.addColorStop(0, '#234a95'); g.addColorStop(1, '#122f68');
        rr(px + 1, py + 1, Core.CELL - 2, Core.CELL - 2, 5); ctx.fillStyle = g; ctx.fill();
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.42)'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.strokeStyle = 'rgba(191, 219, 254, 0.14)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(px + 6, py + 33); ctx.lineTo(px + 33, py + 6); ctx.moveTo(px + 16, py + 36); ctx.lineTo(px + 36, py + 16); ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(15, 48, 99, 0.58)'; ctx.fillRect(px, py, Core.CELL, Core.CELL);
        ctx.strokeStyle = 'rgba(96, 165, 250, 0.14)'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, Core.CELL - 1, Core.CELL - 1);
      }
    }
    // bench tile
    const bench = tileCenter(Core.BENCH.x, Core.BENCH.y);
    rr(bench.x - 18, bench.y - 18, 36, 36, 8); ctx.fillStyle = 'rgba(56, 189, 248, 0.12)'; ctx.fill();
    ctx.strokeStyle = game.exitOpen ? 'rgba(134, 239, 172, 0.55)' : 'rgba(125, 211, 252, 0.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(191, 219, 254, 0.7)'; ctx.font = '800 7px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('BENCH', bench.x, bench.y + 27);
    // exit tile
    const exit = tileCenter(Core.EXIT.x, Core.EXIT.y);
    ctx.save();
    if (game.exitOpen) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 170);
      ctx.fillStyle = 'rgba(134, 239, 172, 0.18)'; ctx.beginPath(); ctx.arc(exit.x, exit.y, 26 + pulse * 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(134, 239, 172, ${0.45 + pulse * 0.4})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(exit.x, exit.y, 21 + pulse * 2, 0, Math.PI * 2); ctx.stroke();
    }
    rr(exit.x - 15, exit.y - 18, 30, 36, 6); ctx.fillStyle = game.exitOpen ? '#15803d' : '#334155'; ctx.fill();
    ctx.strokeStyle = game.exitOpen ? '#86efac' : '#64748b'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = game.exitOpen ? '#052e16' : '#0f172a'; rr(exit.x - 9, exit.y - 11, 18, 23, 4); ctx.fill();
    if (game.exitOpen) { ctx.fillStyle = '#a7f3d0'; ctx.beginPath(); ctx.moveTo(exit.x - 4, exit.y - 4); ctx.lineTo(exit.x + 5, exit.y); ctx.lineTo(exit.x - 4, exit.y + 4); ctx.closePath(); ctx.fill(); }
    else { ctx.fillStyle = '#94a3b8'; rr(exit.x - 4, exit.y - 1, 8, 8, 2); ctx.fill(); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(exit.x, exit.y - 1, 4, Math.PI, 0); ctx.stroke(); }
    ctx.restore();
    const vig = ctx.createRadialGradient(360, 340, 230, 360, 340, 570);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.36)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }
  function drawPart(part, game) {
    if (part.collected) return;
    const c = tileCenter(part.x, part.y), bob = Math.sin(game.time * 4 + part.id) * 2.5;
    ctx.save(); ctx.translate(c.x, c.y + bob); ctx.rotate(game.time * 1.2 + part.id);
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 5 + part.id);
    ctx.fillStyle = `rgba(251, 191, 36, ${0.12 + pulse * 0.12})`; ctx.beginPath(); ctx.arc(0, 0, 19 + pulse * 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fbbf24';
    for (let i = 0; i < 8; i += 1) { ctx.save(); ctx.rotate(i * Math.PI / 4); rr(-3, -15, 6, 7, 2); ctx.fill(); ctx.restore(); }
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawMonster(game) {
    const m = game.monster, c = tileCenter(m.x, m.y), bob = Math.sin(game.time * 6) * 1.8, face = game.player.x >= m.x ? 1 : -1;
    ctx.save(); ctx.translate(c.x, c.y + 17 + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 1 - bob, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.scale(face, 1);
    // feet and arms
    ctx.fillStyle = '#6d28d9'; ctx.beginPath(); ctx.ellipse(-8, -5, 7, 5, 0, 0, Math.PI * 2); ctx.ellipse(8, -5, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
    // body
    ctx.fillStyle = '#7c3aed'; ctx.beginPath(); ctx.ellipse(0, -22, 17, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#c4b5fd'; ctx.beginPath(); ctx.ellipse(0, -18, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
    // horns and arms
    ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.moveTo(-13, -35); ctx.lineTo(-17, -47); ctx.lineTo(-6, -39); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(13, -35); ctx.lineTo(17, -47); ctx.lineTo(6, -39); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-14, -24); ctx.lineTo(-22, -13); ctx.moveTo(14, -24); ctx.lineTo(22, -13); ctx.stroke();
    // eyes
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.ellipse(-6, -28, 5.5, 6, 0, 0, Math.PI * 2); ctx.ellipse(6, -28, 5.5, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-4.5, -28, 2.4, 0, Math.PI * 2); ctx.arc(7.5, -28, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2e1065'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-11, -35); ctx.lineTo(-2, -32); ctx.moveTo(11, -35); ctx.lineTo(2, -32); ctx.stroke();
    ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.ellipse(0, -17, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawPlayer(game) {
    const p = game.player, c = tileCenter(p.x, p.y);
    const moving = p.stepTimer > 0 && (p.dirX || p.dirY);
    const bob = moving ? Math.sin(game.time * 18) * 1.5 : Math.sin(game.time * 3) * 0.7;
    const blink = game.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.27)'; ctx.beginPath(); ctx.ellipse(c.x, c.y + 18, 15, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = blink ? 0.42 : 1; ctx.translate(c.x, c.y + 17 + bob); ctx.scale(p.face < 0 ? -1 : 1, 1);
    // satchel
    ctx.fillStyle = '#92400e'; rr(-16, -24, 9, 15, 3); ctx.fill();
    // legs / boots
    ctx.fillStyle = '#0f766e'; rr(-10, -14, 8, 14, 3); ctx.fill(); rr(2, -14, 8, 14, 3); ctx.fill();
    ctx.fillStyle = '#422006'; rr(-12, -3, 11, 5, 2); ctx.fill(); rr(1, -3, 11, 5, 2); ctx.fill();
    // jumpsuit body
    ctx.fillStyle = '#0d9488'; rr(-13, -31, 26, 21, 7); ctx.fill();
    ctx.fillStyle = '#fbbf24'; rr(-13, -22, 26, 4, 2); ctx.fill();
    ctx.fillStyle = '#fef3c7'; rr(-5, -29, 10, 8, 2); ctx.fill();
    ctx.fillStyle = '#0f766e'; ctx.fillRect(-2, -27, 4, 4);
    // arms and wrench
    ctx.strokeStyle = '#0d9488'; ctx.lineWidth = 5.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-12, -27); ctx.lineTo(-18, -15); ctx.moveTo(12, -27); ctx.lineTo(19, -15); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(-18, -14, 3.5, 0, Math.PI * 2); ctx.arc(19, -14, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(19, -13); ctx.lineTo(24, -2); ctx.stroke();
    // head, goggles, cap
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -43, 11.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#134e4a'; ctx.beginPath(); ctx.arc(0, -48, 12.5, Math.PI, 0); ctx.lineTo(12.5, -46); ctx.lineTo(-12.5, -46); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0f766e'; rr(1, -50, 20, 5, 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(0, -44, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(0, -44, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(-1.5, -45.5, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#92400e'; ctx.beginPath(); ctx.ellipse(0, -33, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = p.color || '#fde68a'; ctx.font = '900 18px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y); });
    ctx.globalAlpha = 1;
  }
  function drawHeader() {
    const g = state.game, got = g.partsTotal - partsLeft(g);
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#0d2d5e'); header.addColorStop(1, '#06152d');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(96, 165, 250, 0.5)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#dbeafe'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('blueprint.logo'), 26, 24);
    ctx.fillStyle = 'rgba(219, 234, 254, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('blueprint.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#dbeafe'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('blueprint.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('blueprint.headerParts'), { got, total: g.partsTotal }), W - 26, 32);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('blueprint.headerLives'), { lives: g.lives }), W - 26, 48);
    const progress = g.partsTotal ? got / g.partsTotal : 0;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#38bdf8'; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * progress), 3, 1.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 240;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(4, 14, 32, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(96, 165, 250, 0.75)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#dbeafe'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(219, 234, 254, 0.84)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.save();
    if (now < state.shakeUntil) { const strength = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength); }
    drawBackground(g); g.parts.forEach((part) => drawPart(part, g)); drawMonster(g); drawPlayer(g); drawEffects(); ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
  }
  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('blueprint.readyStatus');
    if (g.phase === 'won') return t('blueprint.wonStatus');
    if (g.phase === 'lost') return t('blueprint.lostStatus');
    const left = partsLeft(g);
    if (g.exitOpen) return t('blueprint.exitStatus');
    if (left === 0) return t('blueprint.readyToAssemble');
    return format(t('blueprint.playingStatus'), { left, total: g.partsTotal });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, got = g.partsTotal - partsLeft(g);
    scoreEl.textContent = String(g.score); stageEl.textContent = format(t('blueprint.stageValue'), { stage: g.stage, max: g.maxStage });
    partsEl.textContent = `${got}/${g.partsTotal}`; livesEl.textContent = String(g.lives);
    exitEl.textContent = t(g.exitOpen ? 'blueprint.exitReady' : 'blueprint.exitClosed'); exitEl.classList.toggle('blueprint-open', g.exitOpen);
    bestEl.textContent = state.best === null ? t('blueprint.bestNone') : format(t('blueprint.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((b) => { const dir = b.dataset.blueprintMove; b.disabled = !playing; b.classList.toggle('is-active', playing && (state.keys.has(dir) || state.touchDir === dir)); });
    assembleButton.disabled = !playing;
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en'; const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('blueprint.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('blueprint.readyTitle'); journeyText.textContent = t('blueprint.readyText'); journeyNext.textContent = t('blueprint.startSearch'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('blueprint.wonTitle'); journeyText.textContent = format(t('blueprint.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('blueprint.playAgain'); }
    else { journeyTitle.textContent = t('blueprint.lostTitle'); journeyText.textContent = format(t('blueprint.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('blueprint.playAgain'); }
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
      if (event.type === 'part') { burst(center.x, center.y, '#fbbf24', 16, 140); ring(center.x, center.y, 'rgba(251, 191, 36, ALPHA)', 0.55); popup(center.x, center.y - 28, `+${event.points}`, '#fde047'); }
      else if (event.type === 'partsDone') { state.banner = { title: t('blueprint.partsBanner'), sub: t('blueprint.partsBannerSub'), until: now + 1400 }; }
      else if (event.type === 'need') { const bench = tileCenter(Core.BENCH.x, Core.BENCH.y); ring(bench.x, bench.y, 'rgba(251, 113, 133, ALPHA)', 0.5); popup(bench.x, bench.y - 34, t('blueprint.needPopup'), '#fda4af'); }
      else if (event.type === 'assemble') { const bench = tileCenter(Core.BENCH.x, Core.BENCH.y); burst(bench.x, bench.y, '#86efac', 24, 180); ring(bench.x, bench.y, 'rgba(134, 239, 172, ALPHA)', 0.7); popup(bench.x, bench.y - 34, `+${event.points}`, '#86efac'); state.banner = { title: t('blueprint.assembleBanner'), sub: t('blueprint.assembleBannerSub'), until: now + 1400 }; }
      else if (event.type === 'hit') { burst(center.x, center.y, '#fb7185', 24, 170); ring(center.x, center.y, 'rgba(251, 113, 133, ALPHA)', 0.65); popup(center.x, center.y - 32, t('blueprint.hitPopup'), '#fda4af'); state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320; resetInput(); syncDir(); }
      else if (event.type === 'stageClear') { burst(360, 340, '#86efac', 26, 190); popup(360, 308, `+${event.bonus}`, '#86efac'); }
      else if (event.type === 'stageStart') { resetInput(); syncDir(); state.banner = { title: format(t('blueprint.stageBanner'), { stage: state.game.stage }), sub: t('blueprint.stageBannerSub'), until: now + 1400 }; }
      else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) { burst(360, 340, '#fbbf24', 42, 220); state.banner = { title: t('blueprint.wonBanner'), sub: format(t('blueprint.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 }; }
        else { state.banner = { title: t('blueprint.lostBanner'), sub: format(t('blueprint.lostBannerSub'), { score: event.score }), until: now + 1500 }; }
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
    if (state.keys.has('up')) dy -= 1; if (state.keys.has('down')) dy += 1;
    if (dx === 0 && dy === 0 && state.touchDir) { if (state.touchDir === 'left') dx = -1; else if (state.touchDir === 'right') dx = 1; else if (state.touchDir === 'up') dy = -1; else if (state.touchDir === 'down') dy = 1; }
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
    state.banner = { title: format(t('blueprint.stageBanner'), { stage: 1 }), sub: t('blueprint.stageBannerSub'), until: performance.now() + 1400 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; Core.setDir(state.game, 0, 0); renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function doAssemble() { if (state.game.phase !== 'playing') return; const e = Core.assemble(state.game); if (e.length) handleEvents(e); renderAll(); canvas.focus({ preventScroll: true }); }
  moveButtons.forEach((button) => {
    const dir = button.dataset.blueprintMove;
    button.addEventListener('pointerdown', (event) => { event.preventDefault(); if (state.game.phase !== 'playing') return; beginDirection(); state.touchDir = dir; syncDir(); canvas.focus({ preventScroll: true }); });
    const stop = () => { if (state.touchDir === dir) { state.touchDir = null; releaseDirection(); } };
    button.addEventListener('pointerup', stop); button.addEventListener('pointercancel', stop); button.addEventListener('pointerleave', stop);
  });
  window.addEventListener('pointerup', () => { if (state.touchDir) { state.touchDir = null; releaseDirection(); } });
  window.addEventListener('pointercancel', () => { if (state.touchDir) { state.touchDir = null; releaseDirection(); } });
  assembleButton.addEventListener('pointerdown', (event) => { event.preventDefault(); doAssemble(); });
  assembleButton.addEventListener('click', (event) => { if (event.detail === 0) doAssemble(); });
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
    if (dir) { event.preventDefault(); if (!event.repeat && !state.keys.has(dir)) { beginDirection(); state.keys.add(dir); syncDir(); } return; }
    if (key === ' ' || key === 'Enter') { event.preventDefault(); if (!event.repeat) doAssemble(); }
  });
  document.addEventListener('keyup', (event) => { const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw; const dir = KEY_DIRS[raw] || KEY_DIRS[key]; if (dir && state.keys.delete(dir)) releaseDirection(); });
  window.addEventListener('blur', () => { if (state.keys.size || state.touchDir || state.latchDir || state.trackActive) { resetInput(); syncDir(); } });
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.BluePrintGame = { getState: () => state.game, getBest: () => state.best };
})();
