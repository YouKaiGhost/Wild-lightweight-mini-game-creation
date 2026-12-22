(function () {
  const Core = window.NutsMilkCore;
  if (!Core) return;
  const canvas = document.getElementById('nutsmilk-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('nutsmilk-journey'), journeyTitle = $('nutsmilk-journey-title'), journeyText = $('nutsmilk-journey-text'), journeyNext = $('nutsmilk-journey-next');
  const logEl = $('nutsmilk-log'), statusDot = $('nutsmilk-status-dot'), statusText = $('nutsmilk-status-text');
  const scoreEl = $('nutsmilk-score'), livesEl = $('nutsmilk-lives'), stageEl = $('nutsmilk-stage'), itemsEl = $('nutsmilk-items'), themeEl = $('nutsmilk-theme'), bestEl = $('nutsmilk-best');
  const newButton = $('nutsmilk-new'), leftButton = $('nutsmilk-left'), rightButton = $('nutsmilk-right'), jumpButton = $('nutsmilk-jump');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-nuts-milk-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, jumpActiveUntil: 0
  };
  const heldDirs = [], pointerSteer = new Map();
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function activeDir() { if (pointerSteer.size) { let last = null; for (const v of pointerSteer.values()) last = v; return last; } if (heldDirs.length) return heldDirs[heldDirs.length - 1]; if (state.pulseSteer && performance.now() < state.pulseUntil) return state.pulseSteer; return null; }
  function dirFromKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function isJumpKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w'; }
  function themeName(g) { return g.theme === 'orchard' ? t('nutsmilk.themeOrchard') : t('nutsmilk.themeMeadow'); }

  function drawScene(now, g) {
    const orchard = g.theme === 'orchard';
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, H);
    if (orchard) { sky.addColorStop(0, '#3b1d5c'); sky.addColorStop(0.35, '#be185d'); sky.addColorStop(0.7, '#fb923c'); sky.addColorStop(1, '#fde68a'); }
    else { sky.addColorStop(0, '#1d4ed8'); sky.addColorStop(0.45, '#38bdf8'); sky.addColorStop(0.8, '#bae6fd'); sky.addColorStop(1, '#86efac'); }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const sx = orchard ? 580 : 130, sy = 140;
    const halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 95); halo.addColorStop(0, orchard ? 'rgba(254, 240, 138, 0.55)' : 'rgba(254, 240, 138, 0.45)'); halo.addColorStop(1, 'rgba(254, 240, 138, 0)'); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sx, sy, 95, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fill();
    // clouds
    for (let i = 0; i < 4; i += 1) { const cx = ((i * 210 + now / 1000 * (9 + i * 3)) % (W + 160)) - 80, cy = HEADER_H + 40 + (i * 41) % 130; ctx.fillStyle = orchard ? 'rgba(255, 237, 213, 0.22)' : 'rgba(255, 255, 255, 0.35)'; for (const [ox, oy, r] of [[-30, 8, 22], [0, -4, 28], [32, 8, 22], [58, 16, 16]]) { ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2); ctx.fill(); } }
    // distant hills
    for (const [hx, hw, hh, col] of [[100, 230, 150, orchard ? 'rgba(120, 53, 15, 0.3)' : 'rgba(22, 101, 52, 0.35)'], [400, 300, 210, orchard ? 'rgba(124, 45, 18, 0.25)' : 'rgba(21, 128, 61, 0.3)'], [650, 200, 160, orchard ? 'rgba(120, 53, 15, 0.28)' : 'rgba(22, 101, 52, 0.32)']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(hx, 590, hw / 2, hh, 0, Math.PI, 0); ctx.fill(); }
    // trees
    for (let i = 0; i < 6; i += 1) { const tx = 48 + i * 128 + (i % 2) * 18, base = 588, th = orchard ? 94 : 70; ctx.fillStyle = orchard ? '#78350f' : '#166534'; ctx.fillRect(tx - 5, base - 26, 10, 28); ctx.fillStyle = orchard ? 'rgba(234, 88, 12, 0.65)' : 'rgba(22, 163, 74, 0.75)'; ctx.beginPath(); ctx.arc(tx, base - 26 - th * 0.45, orchard ? 32 : 26, 0, Math.PI * 2); ctx.arc(tx - 20, base - 26 - th * 0.3, orchard ? 22 : 18, 0, Math.PI * 2); ctx.arc(tx + 20, base - 26 - th * 0.3, orchard ? 22 : 18, 0, Math.PI * 2); ctx.fill(); if (orchard) { ctx.fillStyle = '#fecaca'; for (const [ox, oy] of [[-12, -50], [10, -40], [22, -58], [-22, -34]]) { ctx.beginPath(); ctx.arc(tx + ox, base - 26 + oy, 4.5, 0, Math.PI * 2); ctx.fill(); } } }
    // drifting petals / leaves
    for (let i = 0; i < 20; i += 1) { const fx = ((i * 163 + now / 1000 * (14 + (i % 4) * 5)) % (W + 30)) - 15, fy = HEADER_H + ((i * 97 + now / 1000 * (20 + (i % 3) * 9)) % 420); ctx.fillStyle = orchard ? `rgba(254, 215, 170, ${0.35 + 0.3 * Math.abs(Math.sin(now / 700 + i))})` : `rgba(255, 255, 255, ${0.35 + 0.3 * Math.abs(Math.sin(now / 700 + i))})`; ctx.beginPath(); ctx.ellipse(fx, fy, 3, 1.6, now / 900 + i, 0, Math.PI * 2); ctx.fill(); }
  }

  function drawPlatforms(g) {
    const orchard = g.theme === 'orchard';
    for (const pl of g.platforms) {
      const x = pl.x, y = pl.y, w = pl.w, h = pl.ground ? 40 : 24;
      if (!pl.ground) { ctx.fillStyle = 'rgba(20, 30, 20, 0.25)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + 30, w * 0.4, 9, 0, 0, Math.PI * 2); ctx.fill(); }
      const body = ctx.createLinearGradient(0, y + 6, 0, y + h);
      if (orchard) { body.addColorStop(0, '#b45309'); body.addColorStop(0.5, '#7c2d12'); body.addColorStop(1, '#3f1d0c'); }
      else { body.addColorStop(0, '#a16207'); body.addColorStop(0.5, '#713f12'); body.addColorStop(1, '#3f2412'); }
      ctx.fillStyle = body; rr(x, y + 6, w, h, pl.ground ? 0 : 10); ctx.fill();
      ctx.fillStyle = 'rgba(30, 20, 10, 0.22)'; for (let i = 0; i < Math.max(1, Math.floor(w / 90)); i += 1) { ctx.beginPath(); ctx.ellipse(x + 24 + i * 74, y + 17 + (i % 2) * 4, 8, 3, 0.2, 0, Math.PI * 2); ctx.fill(); }
      const grass = ctx.createLinearGradient(0, y, 0, y + 14); grass.addColorStop(0, orchard ? '#fb923c' : '#4ade80'); grass.addColorStop(0.5, orchard ? '#f97316' : '#22c55e'); grass.addColorStop(1, orchard ? '#c2410c' : '#15803d');
      ctx.fillStyle = grass; rr(x - 3, y, w + 6, 14, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)'; rr(x + 6, y + 2, Math.max(10, w - 12), 3, 1.5); ctx.fill();
      for (let i = 0; i < Math.max(1, Math.floor(w / 86)); i += 1) { const tx = x + 26 + i * 74; if (tx > x + w - 12) continue; ctx.strokeStyle = orchard ? '#fed7aa' : '#bbf7d0'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(tx, y + 1); ctx.lineTo(tx - 4, y - 5); ctx.moveTo(tx, y + 1); ctx.lineTo(tx, y - 7); ctx.moveTo(tx, y + 1); ctx.lineTo(tx + 4, y - 5); ctx.stroke(); }
    }
  }

  function drawItems(g, now) {
    const orchard = g.theme === 'orchard';
    for (const it of g.items) {
      if (it.taken) continue; const bob = Math.sin(now / 250 + it.id) * 3, x = it.x, y = it.y + bob;
      ctx.save(); ctx.translate(x, y);
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 26); glow.addColorStop(0, orchard ? 'rgba(254, 202, 202, 0.55)' : 'rgba(224, 242, 254, 0.6)'); glow.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
      if (orchard) {
        ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(-4, 1, 10, 0, Math.PI * 2); ctx.arc(5, 2, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(2, -15); ctx.stroke(); ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.ellipse(7, -13, 6, 3, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'; ctx.beginPath(); ctx.ellipse(-6, -3, 2.4, 3.6, -0.4, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(6, -4); ctx.lineTo(8, 12); ctx.lineTo(-8, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e0f2fe'; rr(-4, -11, 8, 8, 2); ctx.fill(); ctx.strokeStyle = '#60a5fa'; rr(-4, -11, 8, 8, 2); ctx.stroke(); ctx.fillStyle = '#3b82f6'; rr(-5, -15, 10, 4.5, 2); ctx.fill();
        ctx.fillStyle = '#bfdbfe'; ctx.beginPath(); ctx.ellipse(-3, -2, 1.6, 4, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawEnemies(g, now) {
    for (const e of g.enemies) {
      if (!e.alive) continue; const bob = Math.sin(now / 120 + e.id) * 2, dir = e.dir >= 0 ? 1 : -1, col = g.theme === 'orchard' ? '#a16207' : '#7c3aed';
      ctx.save(); ctx.translate(e.x, e.y + bob);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.3)'; ctx.beginPath(); ctx.ellipse(0, 2 - bob, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
      const bg = ctx.createRadialGradient(-5, -18, 2, 0, -16, 18); bg.addColorStop(0, '#fff'); bg.addColorStop(0.35, col); bg.addColorStop(1, '#1e1b4b'); ctx.fillStyle = bg; ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -17, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = g.theme === 'orchard' ? '#fed7aa' : '#c4b5fd'; ctx.beginPath(); ctx.ellipse(-12, -32, 6, 8, -0.4, 0, Math.PI * 2); ctx.ellipse(12, -32, 6, 8, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(-7, -3, 6, 4, 0, 0, Math.PI * 2); ctx.ellipse(7, -3, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.scale(dir, 1); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-5, -19, 4.2, 0, Math.PI * 2); ctx.arc(5, -19, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(-4, -19, 2, 0, Math.PI * 2); ctx.arc(6, -19, 2, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, -11, 3.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-3, -8); ctx.lineTo(-2, -5); ctx.lineTo(-1, -8); ctx.closePath(); ctx.fill(); ctx.restore(); ctx.restore();
    }
  }

  function drawPlayer(g, now) {
    const p = g.player;
    if (g.phase === 'playing' && p.invuln > 0 && Math.floor(now / 65) % 2 === 0) return;
    const facing = p.facing >= 0 ? 1 : -1, air = !p.grounded, run = Math.abs(p.vx) > 20 && p.grounded, bob = air ? 0 : Math.abs(Math.sin(now / 95)) * (run ? 3 : 1);
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)'; ctx.beginPath(); ctx.ellipse(0, 2, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, -bob); ctx.scale(facing, 1);
    const step = run ? Math.sin(now / 70) * 4 : 0;
    ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-4, -16); ctx.lineTo(-5 + step, -3); ctx.moveTo(4, -16); ctx.lineTo(5 - step, -3); ctx.stroke();
    ctx.fillStyle = '#fef3c7'; rr(-10 + step, -5, 10, 5, 2); ctx.fill(); rr(0 - step, -5, 10, 5, 2); ctx.fill();
    const og = ctx.createLinearGradient(0, -33, 0, -12); og.addColorStop(0, '#60a5fa'); og.addColorStop(1, '#1d4ed8'); ctx.fillStyle = og; ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 1.8; rr(-10, -33, 20, 21, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -24, 3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ef4444'; ctx.fillRect(-8, -31, 16, 4);
    ctx.strokeStyle = '#f5cfa0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(7, -28); ctx.lineTo(13 + (air ? 3 : 0), -20); ctx.stroke();
    ctx.fillStyle = '#f5cfa0'; ctx.strokeStyle = '#7c4a1e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -40, 8.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(4, -41, 1.7, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#7c4a1e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(3, -36, 3, 0.1 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, -47, 9.5, Math.PI, 0); ctx.lineTo(9, -44); ctx.lineTo(-9, -44); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#fca5a5'; rr(4, -45, 10, 4, 2); ctx.fill();
    ctx.restore();
    if (p.invuln > 0 && g.phase === 'playing') { ctx.save(); ctx.strokeStyle = 'rgba(254, 240, 138, 0.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(p.x, p.y - 20, 23, now / 300, now / 300 + Math.PI * 1.7); ctx.stroke(); ctx.restore(); }
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); } else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); } ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fef08a'; ctx.font = `${p.big ? '900 25px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(15, 23, 42, 0.86)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, g.theme === 'orchard' ? '#7c2d12' : '#166534'); header.addColorStop(1, g.theme === 'orchard' ? '#431407' : '#052e16');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.65)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fefce8'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('nutsmilk.logo'), 26, 23);
    ctx.fillStyle = 'rgba(254, 249, 195, 0.72)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('nutsmilk.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('nutsmilk.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 15);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('nutsmilk.headerLives'), { lives: g.lives }), W - 26, 31);
    ctx.fillStyle = '#bae6fd'; ctx.fillText(format(t('nutsmilk.headerItems'), { found: g.collected, total: g.totalItems }), W - 26, 47);
    const bw = W - 250, seg = (bw - 12) / g.totalItems;
    for (let i = 0; i < g.totalItems; i += 1) { ctx.fillStyle = i < g.collected ? (g.theme === 'orchard' ? '#fb923c' : '#4ade80') : 'rgba(254, 249, 195, 0.18)'; rr(26 + i * (seg + 4), HEADER_H - 10, seg, 5, 2.5); ctx.fill(); }
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 520, height = 78, x = (W - width) / 2, y = 240;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(15, 30, 25, 0.92)'; ctx.fill(); ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(254, 249, 195, 0.9)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawScene(now, g); drawPlatforms(g); drawItems(g, now); drawEnemies(g, now); drawPlayer(g, now); drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('nutsmilk.readyStatus');
    if (g.phase === 'won') return t('nutsmilk.wonStatus');
    if (g.phase === 'lost') return t('nutsmilk.lostStatus');
    return format(t('nutsmilk.playingStatus'), { stage: g.stage, max: g.maxStage, found: g.collected, total: g.totalItems, theme: themeName(g) });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); stageEl.textContent = `${g.stage} / ${g.maxStage}`; itemsEl.textContent = `${g.collected} / ${g.totalItems}`; themeEl.textContent = themeName(g);
    bestEl.textContent = state.best === null ? t('nutsmilk.bestNone') : format(t('nutsmilk.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir();
    [leftButton, rightButton, jumpButton].forEach((b) => { b.disabled = !playing; });
    leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right'); jumpButton.classList.toggle('is-active', performance.now() < state.jumpActiveUntil);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('nutsmilk.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('nutsmilk.readyTitle'); journeyText.textContent = t('nutsmilk.readyText'); journeyNext.textContent = t('nutsmilk.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('nutsmilk.readyTitle'); journeyText.textContent = t('nutsmilk.readyText'); journeyNext.textContent = t('nutsmilk.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('nutsmilk.wonTitle'); journeyText.textContent = format(t('nutsmilk.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('nutsmilk.playAgain'); }
    else { journeyTitle.textContent = t('nutsmilk.lostTitle'); journeyText.textContent = format(t('nutsmilk.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('nutsmilk.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0.3 + Math.random() * 0.4, maxLife: 0.7, color, size: 1.7 + Math.random() * 2.5, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 84, W - 84), y: clamp(y, HEADER_H + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'jump') burst(event.x, event.y - 2, 'rgba(254, 249, 195, 0.85)', 7, 65);
      else if (event.type === 'collect') { burst(event.x, event.y, g.theme === 'orchard' ? '#fca5a5' : '#bae6fd', 18, 170, true); ring(event.x, event.y, g.theme === 'orchard' ? 'rgba(252, 165, 165, ALPHA)' : 'rgba(186, 230, 253, ALPHA)', 0.42); popup(event.x, event.y - 24, `+${event.points}`, g.theme === 'orchard' ? '#fecaca' : '#e0f2fe', false, 0.85); state.flashUntil = now + 70; state.flashColor = 'rgba(254, 240, 138, 0.12)'; }
      else if (event.type === 'stageClear') { burst(W / 2, 320, '#fde047', 26, 220, true); if (event.nextStage) popup(W / 2, 210, format(t('nutsmilk.stageClearPopup'), { stage: event.stage, bonus: event.bonus }), '#fef08a', true, 1.2); }
      else if (event.type === 'stageStart') { state.banner = { title: format(t('nutsmilk.stageBanner'), { stage: event.stage, theme: event.stage % 2 === 1 ? t('nutsmilk.themeMeadow') : t('nutsmilk.themeOrchard') }), sub: t('nutsmilk.stageBannerSub'), until: now + 1300 }; state.logLang = null; state.logLength = -1; renderLog(); }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 24, 200); burst(event.x, event.y, '#fde68a', 12, 140); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55); popup(event.x, event.y - 28, t('nutsmilk.hitPopup'), '#fda4af', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300;
      }
      else if (event.type === 'respawn') ring(event.x, event.y - 20, 'rgba(254, 240, 138, ALPHA)', 0.55);
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 320, '#fde047', 46, 250, true); burst(W / 2, 320, '#4ade80', 24, 200); state.banner = { title: t('nutsmilk.wonBanner'), sub: format(t('nutsmilk.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 }; }
        else { state.banner = { title: t('nutsmilk.lostBanner'), sub: format(t('nutsmilk.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; pointerSteer.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; if (state.game) Core.setMove(state.game, null); }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function pressJump() { if (state.game.phase !== 'playing') return; state.jumpActiveUntil = performance.now() + 150; Core.jump(state.game); updateButtonStates(); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); if (state.lastSteer !== dir) { Core.setMove(g, dir || null); state.lastSteer = dir; updateButtonStates(); }
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev); state.accumulator -= FIXED_STEP; steps += 1; }
      if (steps >= 12 || state.game.phase !== 'playing') state.accumulator = 0;
      updateButtonStates();
    } else state.accumulator = 0;
    state.hudTimer += delta;
    if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInputState(); state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.jumpActiveUntil = 0;
    state.banner = { title: t('nutsmilk.bannerTitle'), sub: t('nutsmilk.bannerSub'), until: performance.now() + 1250 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return; }
    if (isJumpKey(raw)) { if (target && target.closest && target.closest('button, a') && key === ' ') return; event.preventDefault(); if (!event.repeat) pressJump(); }
  });
  document.addEventListener('keyup', (event) => { const dir = dirFromKey(event.key); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); syncMove(); } });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindMove(btn, dir) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerSteer.set(event.pointerId, dir); syncMove(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) syncMove(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseSteer = dir; state.pulseUntil = performance.now() + 190; syncMove(); updateButtonStates(); } });
  }
  bindMove(leftButton, 'left'); bindMove(rightButton, 'right');
  jumpButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase !== 'playing') return; pressJump(); canvas.focus({ preventScroll: true }); });
  jumpButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressJump(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.NutsMilkGame = { getState: () => state.game, getBest: () => state.best };
})();
