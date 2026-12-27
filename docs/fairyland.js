(function () {
  const Core = window.FairylandCore;
  if (!Core) return;
  const canvas = document.getElementById('fairyland-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('fairyland-journey'), journeyTitle = $('fairyland-journey-title'), journeyText = $('fairyland-journey-text'), journeyNext = $('fairyland-journey-next');
  const logEl = $('fairyland-log'), statusDot = $('fairyland-status-dot'), statusText = $('fairyland-status-text');
  const scoreEl = $('fairyland-score'), livesEl = $('fairyland-lives'), stageEl = $('fairyland-stage'), foesEl = $('fairyland-foes'), hallEl = $('fairyland-hall'), bestEl = $('fairyland-best');
  const newButton = $('fairyland-new'), leftButton = $('fairyland-left'), rightButton = $('fairyland-right'), jumpButton = $('fairyland-jump'), spellButton = $('fairyland-spell');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-fairyland-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastPointerAt: 0, pulseDir: null, pulseDirUntil: 0, jumpActiveUntil: 0, spellActiveUntil: 0, castFlashUntil: 0
  };
  const heldDirs = [], pointerSteer = new Map();
  const PALETTES = {
    1: { top: '#2e1065', mid: '#7e22ce', low: '#f472b6', wallA: '#fdf2f8', wallB: '#db2777', skyTop: '#312e81', skyLow: '#f9a8d4', frame: '#fef3c7', platformBody: '#ec4899', platformDark: '#9d174d', platformTop: '#f9a8d4', icing: '#fff7ed', accent: '#fbbf24', star: 'rgba(254, 240, 138, 0.8)' },
    2: { top: '#083344', mid: '#0e7490', low: '#67e8f9', wallA: '#ecfeff', wallB: '#0e7490', skyTop: '#1e3a8a', skyLow: '#a5f3fc', frame: '#fef9c3', platformBody: '#06b6d4', platformDark: '#155e75', platformTop: '#67e8f9', icing: '#fefce8', accent: '#f472b6', star: 'rgba(207, 250, 254, 0.85)' },
    3: { top: '#4a044e', mid: '#be185d', low: '#fbbf24', wallA: '#fff7ed', wallB: '#b45309', skyTop: '#4c1d95', skyLow: '#fde68a', frame: '#fef3c7', platformBody: '#d97706', platformDark: '#78350f', platformTop: '#fbbf24', icing: '#fff7ed', accent: '#e879f9', star: 'rgba(254, 240, 138, 0.85)' }
  };
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function mod(v, n) { return ((v % n) + n) % n; }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function hallForStage(n) { return t(n === 1 ? 'fairyland.hallCandy' : n === 2 ? 'fairyland.hallFrosting' : 'fairyland.hallBakery'); }
  function hallName(g) { return hallForStage(g.stage); }
  function aliveCount(g) { return g.enemies.filter(e => e.state !== 'dead').length; }
  function dirFromKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; if (k === 'ArrowLeft' || k === 'a') return -1; if (k === 'ArrowRight' || k === 'd') return 1; return 0; }
  function isJumpKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w'; }
  function isSpellKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === 'x' || k === 'c' || k === 'k'; }
  function activeDir() {
    if (pointerSteer.size) { let last = 0; for (const v of pointerSteer.values()) last = v; return last; }
    if (heldDirs.length) return heldDirs[heldDirs.length - 1];
    if (state.pulseDir && performance.now() < state.pulseDirUntil) return state.pulseDir;
    return 0;
  }

  function drawBackdrop(now, g, pal) {
    const wall = ctx.createLinearGradient(0, HEADER_H, 0, H);
    wall.addColorStop(0, pal.top); wall.addColorStop(0.5, pal.mid); wall.addColorStop(1, pal.low);
    ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H);
    // three arched castle windows
    for (let i = 0; i < 3; i += 1) {
      const cx = 170 + i * 190, wx = cx - 56, wy = 94, ww = 112, wh = 228;
      ctx.save();
      ctx.beginPath(); ctx.moveTo(wx, wy + wh); ctx.lineTo(wx, wy + 56); ctx.quadraticCurveTo(wx, wy, cx, wy); ctx.quadraticCurveTo(wx + ww, wy, wx + ww, wy + 56); ctx.lineTo(wx + ww, wy + wh); ctx.closePath();
      const sky = ctx.createLinearGradient(0, wy, 0, wy + wh); sky.addColorStop(0, pal.skyTop); sky.addColorStop(1, pal.skyLow);
      ctx.fillStyle = sky; ctx.fill(); ctx.clip();
      for (let k = 0; k < 10; k += 1) { const sx = wx + ((k * 47 + i * 23) % ww), sy = wy + 12 + ((k * 37) % 110); const a = 0.35 + 0.5 * Math.abs(Math.sin(now / 800 + k * 1.4 + i)); ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(sx, sy, k % 4 === 0 ? 2 : 1.2, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath(); ctx.ellipse(wx + 34 + Math.sin(now / 2600 + i) * 8, wy + 140, 26, 10, 0, 0, Math.PI * 2); ctx.ellipse(wx + 58 + Math.sin(now / 2600 + i) * 8, wy + 132, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.star; ctx.beginPath(); ctx.arc(wx + 78, wy + 54, 10, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = pal.frame; ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, wy + 2); ctx.lineTo(cx, wy + wh); ctx.moveTo(wx, wy + 120); ctx.lineTo(wx + ww, wy + 120); ctx.stroke();
    }
    // side pillars
    for (const px of [8, W - 32]) {
      const pg = ctx.createLinearGradient(px, 0, px + 24, 0); pg.addColorStop(0, 'rgba(255,255,255,0.25)'); pg.addColorStop(0.5, 'rgba(255,255,255,0.08)'); pg.addColorStop(1, 'rgba(0,0,0,0.25)');
      ctx.fillStyle = pg; ctx.fillRect(px, HEADER_H, 24, H - HEADER_H);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)'; ctx.fillRect(px + 20, HEADER_H, 4, H - HEADER_H);
    }
    // bunting
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(20, 68); ctx.quadraticCurveTo(W / 2, 104, W - 20, 68); ctx.stroke();
    const flagCols = ['#f472b6', '#fbbf24', '#34d399', '#60a5fa', '#c084fc'];
    for (let i = 0; i < 12; i += 1) {
      const x = 48 + i * 57, y = 70 + Math.sin((i / 11) * Math.PI) * 17;
      ctx.fillStyle = flagCols[i % flagCols.length]; ctx.beginPath(); ctx.moveTo(x - 11, y); ctx.lineTo(x + 11, y); ctx.lineTo(x + Math.sin(now / 900 + i) * 2, y + 20); ctx.closePath(); ctx.fill();
    }
    // deep pit below the platforms
    const pit = ctx.createLinearGradient(0, 520, 0, H);
    pit.addColorStop(0, 'rgba(15, 8, 30, 0)'); pit.addColorStop(0.55, 'rgba(15, 8, 30, 0.5)'); pit.addColorStop(1, 'rgba(8, 4, 18, 0.92)');
    ctx.fillStyle = pit; ctx.fillRect(0, 520, W, H - 520);
    for (let i = 0; i < 9; i += 1) {
      const bx = 50 + i * 78 + Math.sin(now / 1300 + i) * 10, by = 600 + Math.sin(now / 900 + i * 2) * 6;
      const a = 0.2 + 0.25 * Math.abs(Math.sin(now / 700 + i)); ctx.fillStyle = `rgba(244, 114, 182, ${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(bx, by, 3 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawPlatforms(g, pal) {
    for (let i = 0; i < g.platforms.length; i += 1) {
      const seg = g.platforms[i], x = seg.x, y = seg.y, w = seg.w;
      ctx.fillStyle = 'rgba(10, 6, 24, 0.3)'; rr(x + 4, y + 14, w - 8, 14, 8); ctx.fill();
      const bg = ctx.createLinearGradient(0, y, 0, y + 24); bg.addColorStop(0, pal.platformBody); bg.addColorStop(1, pal.platformDark);
      ctx.fillStyle = bg; rr(x, y, w, 24, 9); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'; rr(x + 6, y + 12, w - 12, 4, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(30, 10, 30, 0.45)'; ctx.lineWidth = 1.6; rr(x, y, w, 24, 9); ctx.stroke();
      ctx.fillStyle = pal.icing; rr(x - 2, y - 5, w + 4, 12, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.25)'; ctx.lineWidth = 1.3; rr(x - 2, y - 5, w + 4, 12, 7); ctx.stroke();
      for (let k = 12; k < w - 8; k += 24) {
        const dr = 4.5 + ((k + i * 7) % 3) * 1.3; ctx.fillStyle = pal.icing; ctx.beginPath(); ctx.arc(x + k, y + 6, dr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = (k / 24 + i) % 3 === 0 ? '#f472b6' : (k / 24 + i) % 3 === 1 ? '#38bdf8' : '#fbbf24';
        ctx.beginPath(); ctx.ellipse(x + k + 7, y - 2, 3.2, 1.4, (k + i) % 2 ? 0.5 : -0.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'; rr(x + 8, y - 3.5, Math.min(w - 16, 120), 2.5, 1.2); ctx.fill();
    }
  }

  function drawEnemy(e, now) {
    const x = e.x, y = e.y, bob = Math.sin(now / 160 + e.id * 1.9) * 1.8, look = e.dir >= 0 ? 1 : -1;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(10, 6, 24, 0.32)'; ctx.beginPath(); ctx.ellipse(0, 2, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, -bob);
    if (e.type === 'wizard') {
      const rg = ctx.createLinearGradient(0, -40, 0, 0); rg.addColorStop(0, '#60a5fa'); rg.addColorStop(1, '#1d4ed8');
      ctx.fillStyle = rg; ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(16, -2); ctx.lineTo(-16, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -15, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5cfa0'; ctx.beginPath(); ctx.arc(0, -35, 10, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(-7, -31); ctx.quadraticCurveTo(0, -20, 7, -31); ctx.quadraticCurveTo(0, -27, -7, -31); ctx.fill();
      ctx.fillStyle = '#1e293b'; for (const ox of [-3.3, 3.3]) { ctx.beginPath(); ctx.arc(ox, -36, 1.7, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#6d28d9'; ctx.strokeStyle = '#3b0764'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-12, -42); ctx.lineTo(0, -62); ctx.lineTo(12, -42); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -42, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(14, -10); ctx.lineTo(16 + look * 3, -40); ctx.stroke(); ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(16 + look * 3, -42, 4, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'imp') {
      const rg = ctx.createRadialGradient(-5, -18, 2, 0, -16, 20); rg.addColorStop(0, '#e9d5ff'); rg.addColorStop(0.45, '#c084fc'); rg.addColorStop(1, '#7e22ce');
      ctx.fillStyle = rg; ctx.strokeStyle = '#581c87'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -15, 15, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a855f7'; ctx.strokeStyle = '#581c87';
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 8, -26); ctx.lineTo(sx * 13, -37); ctx.lineTo(sx * 3, -28); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = '#f8fafc'; for (const ox of [-5.5, 5.5]) { ctx.beginPath(); ctx.arc(ox, -18, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(ox + look * 1.8, -17.5, 2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#f8fafc'; }
      ctx.strokeStyle = '#3b0764'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, -10, 4.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.fillStyle = '#581c87'; rr(-10, -5, 8, 6, 3); ctx.fill(); rr(2, -5, 8, 6, 3); ctx.fill();
    } else {
      const rg = ctx.createRadialGradient(-5, -17, 2, 0, -15, 19); rg.addColorStop(0, '#ecfccb'); rg.addColorStop(0.45, '#84cc16'); rg.addColorStop(1, '#3f6212');
      ctx.fillStyle = rg; ctx.strokeStyle = '#1a2e05'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -15, 16, 13.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#65a30d'; ctx.strokeStyle = '#1a2e05';
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 11, -22); ctx.lineTo(sx * 20, -30); ctx.lineTo(sx * 13, -17); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = '#f8fafc'; for (const ox of [-5.5, 5.5]) { ctx.beginPath(); ctx.arc(ox, -17, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(ox + look * 1.8, -16.5, 2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#f8fafc'; }
      ctx.strokeStyle = '#1a2e05'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, -9.5, 4.4, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
      ctx.fillStyle = '#365314'; rr(-11, -5, 8, 6, 3); ctx.fill(); rr(3, -5, 8, 6, 3); ctx.fill();
    }
    ctx.restore();
  }

  function drawCake(e, now) {
    const x = e.x, y = e.y, wob = e.falling ? Math.sin(now / 70 + e.id) * 0.09 : 0;
    ctx.save(); ctx.translate(x, y);
    if (!e.falling) { ctx.fillStyle = 'rgba(10, 6, 24, 0.3)'; ctx.beginPath(); ctx.ellipse(0, 2, 21, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    if (e.falling) ctx.rotate(wob);
    const body = ctx.createLinearGradient(0, -30, 0, 0); body.addColorStop(0, '#fde68a'); body.addColorStop(0.55, '#f59e0b'); body.addColorStop(1, '#b45309');
    ctx.fillStyle = body; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; rr(-19, -27, 38, 25, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(-17, -17, 34, 5);
    ctx.fillStyle = '#ec4899'; ctx.beginPath(); ctx.moveTo(-21, -26); ctx.quadraticCurveTo(-21, -36, -8, -36); ctx.quadraticCurveTo(0, -41, 8, -36); ctx.quadraticCurveTo(21, -36, 21, -26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#9d174d'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#fdf2f8';
    for (let i = 0; i < 5; i += 1) { const dx = -15 + i * 7.5; ctx.beginPath(); ctx.arc(dx, -23, 4.2 + (i % 2) * 1.2, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, -39, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = '#15803d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -44); ctx.quadraticCurveTo(4, -49, 7, -47); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'; ctx.beginPath(); ctx.ellipse(-13, -12, 3, 6, 0.2, 0, Math.PI * 2); ctx.fill();
    if (e.hp <= 1) { ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-7, -25); ctx.lineTo(-2, -15); ctx.lineTo(-8, -8); ctx.moveTo(8, -24); ctx.lineTo(4, -16); ctx.stroke(); }
    if (!e.falling && e.cakeTimer < 2.4) {
      ctx.strokeStyle = e.cakeTimer < 1.2 ? 'rgba(254, 202, 202, 0.95)' : 'rgba(253, 230, 138, 0.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -18, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(e.cakeTimer / 2.4, 0, 1)); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBolt(b, now) {
    ctx.save();
    const glow = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, 26); glow.addColorStop(0, 'rgba(253, 230, 138, 0.7)'); glow.addColorStop(1, 'rgba(244, 114, 182, 0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(b.x, b.y, 26, 0, Math.PI * 2); ctx.fill();
    for (let i = 1; i <= 3; i += 1) { ctx.fillStyle = `rgba(244, 114, 182, ${(0.42 - i * 0.1).toFixed(2)})`; ctx.beginPath(); ctx.arc(b.x - b.dir * (i * 9), b.y + Math.sin(now / 60 + i) * 2, 7 - i * 1.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.translate(b.x, b.y); ctx.rotate(now / 90);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? 14 : 6, a = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawPlayer(now, g) {
    const p = g.player, pal = PALETTES[g.stage] || PALETTES[1];
    if (p.invuln > 0 && g.phase === 'playing' && Math.floor(now / 65) % 2 === 0) return;
    const air = !p.grounded, moving = Math.abs(g.moveDir) > 0 && !air, stride = moving ? Math.sin(now / 70) * 4 : 0, bob = moving ? Math.abs(Math.sin(now / 90)) * 2 : 0;
    const facing = p.facing >= 0 ? 1 : -1;
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(10, 6, 24, 0.3)'; ctx.beginPath(); ctx.ellipse(0, 2, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, -bob); if (air) ctx.rotate(clamp(p.vy / 2600, -0.14, 0.18)); ctx.scale(facing, 1);
    ctx.lineCap = 'round';
    // legs
    ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-4, -12); ctx.lineTo(-6 + stride, -2); ctx.moveTo(4, -12); ctx.lineTo(6 - stride, -2); ctx.stroke();
    ctx.fillStyle = '#3b0764'; rr(-11 + stride, -4, 10, 5, 2.5); ctx.fill(); rr(2 - stride, -4, 10, 5, 2.5); ctx.fill();
    // dress / body
    const dg = ctx.createLinearGradient(0, -36, 0, -8); dg.addColorStop(0, '#e879f9'); dg.addColorStop(1, '#9333ea');
    ctx.fillStyle = dg; ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-8, -32); ctx.quadraticCurveTo(-18, -18, -17, -8); ctx.quadraticCurveTo(0, -3, 17, -8); ctx.quadraticCurveTo(18, -18, 8, -32); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -24, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(0, -31, 6, 0, Math.PI); ctx.fill();
    // arms + wand
    const armY = air ? -36 : -25 + stride * 0.5;
    ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-7, -28); ctx.lineTo(-15, air ? -36 : -20); ctx.stroke();
    ctx.strokeStyle = '#f5cfa0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(8, -27); ctx.lineTo(15, armY); ctx.stroke();
    const wandX = 18, wandY = armY - (air ? 12 : 4);
    ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(16, armY + 2); ctx.lineTo(wandX + 3, wandY - 8); ctx.stroke();
    const castFl = now < state.castFlashUntil;
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(wandX + 3, wandY - 10, castFl ? 6 : 4, 0, Math.PI * 2); ctx.fill();
    if (castFl) { ctx.strokeStyle = 'rgba(253, 230, 138, 0.9)'; ctx.lineWidth = 2; for (let i = 0; i < 4; i += 1) { const a = Math.PI / 4 + i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(wandX + 3 + Math.cos(a) * 8, wandY - 10 + Math.sin(a) * 8); ctx.lineTo(wandX + 3 + Math.cos(a) * 13, wandY - 10 + Math.sin(a) * 13); ctx.stroke(); } }
    // head
    ctx.fillStyle = '#f5cfa0'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, -40, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(-7, -38, 5.5, 0, Math.PI * 2); ctx.arc(8, -37, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(3.6, -41, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(3, -35, 3.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.fillStyle = 'rgba(244, 114, 182, 0.35)'; ctx.beginPath(); ctx.arc(6, -36, 2.2, 0, Math.PI * 2); ctx.fill();
    // witch hat
    ctx.fillStyle = '#7e22ce'; ctx.strokeStyle = '#3b0764'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-15, -47); ctx.quadraticCurveTo(0, -54, 15, -47); ctx.quadraticCurveTo(4, -50, 6, -78); ctx.quadraticCurveTo(-2, -56, -15, -47); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f472b6'; rr(-15, -50, 30, 6, 3); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); for (let i = 0; i < 10; i += 1) { const r = i % 2 === 0 ? 4.4 : 2, a = -Math.PI / 2 + (i * Math.PI) / 5; if (i === 0) ctx.moveTo(2 + Math.cos(a) * r, -56 + Math.sin(a) * r); else ctx.lineTo(2 + Math.cos(a) * r, -56 + Math.sin(a) * r); } ctx.closePath(); ctx.fill();
    ctx.restore();
    if (p.invuln > 0 && g.phase === 'playing') {
      ctx.save(); ctx.strokeStyle = pal.star; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(p.x, p.y - 30, 27, now / 250, now / 250 + Math.PI * 1.7); ctx.stroke(); ctx.restore();
    }
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color;
      if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 25px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(30, 10, 35, 0.9)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#581c87'); header.addColorStop(0.55, '#701a75'); header.addColorStop(1, '#3b0764');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.78)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('fairyland.logo'), 26, 21);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.76)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('fairyland.logoSub'), 27, 41);
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    const alive = aliveCount(g), total = g.enemies.length;
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('fairyland.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 13);
    ctx.fillStyle = '#f9a8d4'; ctx.fillText(format(t('fairyland.headerLives'), { lives: g.lives }), W - 26, 27);
    ctx.fillStyle = '#fef08a'; ctx.fillText(format(t('fairyland.headerFoes'), { foes: alive, total }), W - 26, 41);
    const bx = 214, bw = W - 176 - bx, by = 40, bh = 7, ratio = total ? (total - alive) / total : 0;
    rr(bx, by, bw, bh, 3.5); ctx.fillStyle = 'rgba(254, 243, 199, 0.16)'; ctx.fill();
    if (ratio > 0) { rr(bx, by, Math.max(5, bw * ratio), bh, 3.5); const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, '#f472b6'); pg.addColorStop(1, '#fde047'); ctx.fillStyle = pg; ctx.fill(); }
    for (let i = 1; i < total; i += 1) { ctx.fillStyle = 'rgba(30, 10, 35, 0.55)'; ctx.fillRect(bx + (bw * i) / total - 1, by - 2, 2, bh + 4); }
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(254, 243, 199, 0.85)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('fairyland.headerCleared'), { cleared: total - alive, total }), bx, 31);
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 560, height = 82, x = (W - width) / 2, y = 236;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(38, 12, 52, 0.93)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 30);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.93)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 57);
    ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game, pal = PALETTES[g.stage] || PALETTES[1];
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now, g, pal); drawPlatforms(g, pal);
    for (const e of g.enemies) { if (e.state === 'active') drawEnemy(e, now); else if (e.state === 'cake') drawCake(e, now); }
    if (g.bolt) drawBolt(g.bolt, now);
    drawPlayer(now, g); drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('fairyland.readyStatus');
    if (g.phase === 'won') return t('fairyland.wonStatus');
    if (g.phase === 'lost') return t('fairyland.lostStatus');
    return format(t('fairyland.playingStatus'), { stage: g.stage, max: g.maxStage, name: hallName(g), foes: aliveCount(g), total: g.enemies.length });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); stageEl.textContent = `${g.stage} / ${g.maxStage}`; foesEl.textContent = `${aliveCount(g)} / ${g.enemies.length}`; hallEl.textContent = hallName(g);
    bestEl.textContent = state.best === null ? t('fairyland.bestNone') : format(t('fairyland.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', now = performance.now(), dir = activeDir();
    [leftButton, rightButton, jumpButton, spellButton].forEach((b) => { if (b) b.disabled = !playing; });
    leftButton.classList.toggle('is-active', dir === -1); rightButton.classList.toggle('is-active', dir === 1);
    jumpButton.classList.toggle('is-active', now < state.jumpActiveUntil); spellButton.classList.toggle('is-active', now < state.spellActiveUntil);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('fairyland.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('fairyland.readyTitle'); journeyText.textContent = t('fairyland.readyText'); journeyNext.textContent = t('fairyland.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('fairyland.readyTitle'); journeyText.textContent = t('fairyland.readyText'); journeyNext.textContent = t('fairyland.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('fairyland.wonTitle'); journeyText.textContent = format(t('fairyland.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('fairyland.playAgain'); }
    else { journeyTitle.textContent = t('fairyland.lostTitle'); journeyText.textContent = format(t('fairyland.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('fairyland.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0.3 + Math.random() * 0.4, maxLife: 0.7, color, size: 1.7 + Math.random() * 2.5, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 90, W - 90), y: clamp(y, HEADER_H + 28, H - 28), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'jump') burst(event.x, event.y - 2, 'rgba(253, 230, 138, 0.85)', 7, 65);
      else if (event.type === 'land') burst(event.x, event.y - 2, 'rgba(255, 247, 237, 0.85)', 6, 55);
      else if (event.type === 'cast') { state.castFlashUntil = now + 140; burst(event.x, event.y, '#f9a8d4', 6, 80, true); }
      else if (event.type === 'transform') { burst(event.x, event.y - 20, '#f472b6', 18, 170, true); burst(event.x, event.y - 20, '#fde047', 10, 120); ring(event.x, event.y - 20, 'rgba(244, 114, 182, ALPHA)', 0.45); popup(event.x, event.y - 48, t('fairyland.cakePopup'), '#fbcfe8', true, 0.85); }
      else if (event.type === 'crack') { burst(event.x, event.y - 18, '#fcd34d', 10, 120); popup(event.x, event.y - 46, t('fairyland.crackPopup'), '#fef3c7', false, 0.6); }
      else if (event.type === 'cakeBreak') { burst(event.x, event.y - 18, '#fbbf24', 20, 190, true); burst(event.x, event.y - 18, '#f472b6', 10, 140); ring(event.x, event.y - 18, 'rgba(251, 191, 36, ALPHA)', 0.42); popup(event.x, event.y - 30, `+${event.points}`, '#fef08a', false, 0.9); state.flashUntil = now + 70; state.flashColor = 'rgba(254, 243, 199, 0.12)'; }
      else if (event.type === 'squash') { burst(event.x, event.y - 16, '#f472b6', 22, 210, true); burst(event.x, event.y - 16, '#fde047', 12, 160); ring(event.x, event.y - 16, 'rgba(253, 224, 71, ALPHA)', 0.5); popup(event.x, event.y - 34, `+${event.points}`, event.combo > 1 ? '#fef08a' : '#fbcfe8', event.combo > 1, 1); if (event.combo > 1) { state.flashUntil = now + 120; state.flashColor = 'rgba(253, 224, 71, 0.18)'; state.shakeUntil = Math.max(state.shakeUntil, now + 140); } }
      else if (event.type === 'cakeOut') { burst(event.x, event.y, '#fbbf24', 18, 190, true); popup(event.x, H - 82, `+${event.points}`, '#fef08a', false, 0.9); }
      else if (event.type === 'cakeLand') burst(event.x, event.y - 2, 'rgba(255, 247, 237, 0.85)', 8, 70);
      else if (event.type === 'revert') { burst(event.x, event.y - 18, '#c084fc', 14, 150); popup(event.x, event.y - 46, t('fairyland.revertPopup'), '#e9d5ff', false, 0.7); }
      else if (event.type === 'hit') {
        burst(event.x, event.y - 16, '#fb7185', 26, 210); burst(event.x, event.y - 16, '#fde68a', 12, 150); ring(event.x, event.y - 16, 'rgba(251, 113, 133, ALPHA)', 0.55); popup(Core.W / 2, 300, t('fairyland.hitPopup'), '#fecaca', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300;
      }
      else if (event.type === 'respawn') ring(event.x, event.y - 24, 'rgba(253, 230, 138, ALPHA)', 0.55);
      else if (event.type === 'stageClear') { burst(W / 2, 300, '#fde047', 30, 240, true); burst(W / 2, 300, '#f472b6', 16, 190); popup(W / 2, 202, format(t('fairyland.stageClearPopup'), { stage: event.stage, bonus: event.bonus }), '#fef08a', true, 1.25); }
      else if (event.type === 'stageStart') { state.banner = { title: format(t('fairyland.stageBanner'), { stage: event.stage, name: hallForStage(event.stage) }), sub: t('fairyland.stageBannerSub'), until: now + 1350 }; state.logLang = null; state.logLength = -1; renderLog(); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 300, '#fde047', 50, 260, true); burst(W / 2, 300, '#f472b6', 28, 210); state.banner = { title: t('fairyland.wonBanner'), sub: format(t('fairyland.wonBannerSub'), { bonus: event.bonus }), until: now + 1950 }; }
        else { state.banner = { title: t('fairyland.lostBanner'), sub: format(t('fairyland.lostBannerSub'), { score: event.score }), until: now + 1600 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function pressJump() { if (state.game.phase !== 'playing') return; state.jumpActiveUntil = performance.now() + 150; Core.jump(state.game); updateButtonStates(); }
  function pressSpell() { if (state.game.phase !== 'playing') return; state.spellActiveUntil = performance.now() + 150; Core.cast(state.game); updateButtonStates(); }
  function clearInputState() {
    heldDirs.length = 0; pointerSteer.clear(); state.pulseDir = null; state.pulseDirUntil = 0; state.jumpActiveUntil = 0; state.spellActiveUntil = 0; state.accumulator = 0;
    if (state.game && state.game.phase === 'playing') Core.setMove(state.game, 0);
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      Core.setMove(g, activeDir());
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
    clearInputState();
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.castFlashUntil = 0;
    state.banner = { title: t('fairyland.bannerTitle'), sub: t('fairyland.bannerSub'), until: performance.now() + 1300 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); return; }
    if (isJumpKey(raw)) { if (target && target.closest && target.closest('button, a') && key === ' ') return; event.preventDefault(); if (!event.repeat) pressJump(); return; }
    if (isSpellKey(raw)) { event.preventDefault(); if (!event.repeat) pressSpell(); }
  });
  document.addEventListener('keyup', (event) => { const dir = dirFromKey(event.key); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); } });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindDirButton(btn, dir) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerSteer.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) updateButtonStates(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseDir = dir; state.pulseDirUntil = performance.now() + 190; updateButtonStates(); } });
  }
  bindDirButton(leftButton, -1); bindDirButton(rightButton, 1);
  jumpButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase !== 'playing') return; pressJump(); canvas.focus({ preventScroll: true }); });
  jumpButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressJump(); });
  spellButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase !== 'playing') return; pressSpell(); canvas.focus({ preventScroll: true }); });
  spellButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressSpell(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.FairylandGame = { getState: () => state.game, getBest: () => state.best };
})();
