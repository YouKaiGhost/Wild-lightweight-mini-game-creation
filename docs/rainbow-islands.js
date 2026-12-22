(function () {
  const Core = window.RainbowIslandsCore;
  if (!Core) return;
  const canvas = document.getElementById('rainbow-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('rainbow-journey'), journeyTitle = $('rainbow-journey-title'), journeyText = $('rainbow-journey-text'), journeyNext = $('rainbow-journey-next');
  const logEl = $('rainbow-log'), statusDot = $('rainbow-status-dot'), statusText = $('rainbow-status-text');
  const scoreEl = $('rainbow-score'), livesEl = $('rainbow-lives'), dropsEl = $('rainbow-drops'), bowsEl = $('rainbow-bows'), gateEl = $('rainbow-gate-state'), bestEl = $('rainbow-best');
  const newButton = $('rainbow-new'), leftButton = $('rainbow-left'), rightButton = $('rainbow-right'), jumpButton = $('rainbow-jump'), makeButton = $('rainbow-make'), dropButton = $('rainbow-drop');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-rainbow-islands-best';
  const BANDS = ['#fb7185', '#fb923c', '#fde047', '#4ade80', '#38bdf8', '#a78bfa'];
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], stars: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0,
    jumpActiveUntil: 0, makeActiveUntil: 0, dropActiveUntil: 0, gateFlashUntil: 0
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
  function isMakeKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === 'x' || k === 'c' || k === 'k'; }
  function isDropKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === 'z' || k === 'v' || k === 'ArrowDown' || k === 's'; }
  function rainbowGradient(x, y, w, h) {
    const g = ctx.createLinearGradient(x, y, x + w, y);
    BANDS.forEach((c, i) => g.addColorStop(i / (BANDS.length - 1), c)); return g;
  }

  function drawSky(now) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1e1b4b'); sky.addColorStop(0.28, '#4c1d95'); sky.addColorStop(0.55, '#db2777'); sky.addColorStop(0.76, '#fb923c'); sky.addColorStop(0.9, '#fde68a'); sky.addColorStop(1, '#0ea5e9');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // sun
    const halo = ctx.createRadialGradient(595, 138, 16, 595, 138, 150);
    halo.addColorStop(0, 'rgba(254, 240, 138, 0.55)'); halo.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(595, 138, 150, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(595, 138, 38, 0, Math.PI * 2); ctx.fill();
    // clouds
    for (let i = 0; i < 5; i += 1) {
      const cx = ((i * 193 + now / 140 * (0.35 + (i % 3) * 0.2)) % (W + 180)) - 90, cy = 120 + ((i * 47) % 170), s = 0.75 + (i % 3) * 0.22;
      ctx.fillStyle = 'rgba(255, 245, 235, 0.16)';
      for (const [ox, oy, r] of [[-34, 8, 24], [0, -4, 32], [36, 8, 26], [70, 16, 18], [-66, 18, 17]]) { ctx.beginPath(); ctx.arc(cx + ox * s, cy + oy * s, r * s, 0, Math.PI * 2); ctx.fill(); }
    }
    // tiny stars high in the sky
    for (let i = 0; i < 22; i += 1) { const sx = (i * 181 + 31) % W, sy = HEADER_H + 12 + ((i * 73) % 190), tw = 0.25 + 0.45 * Math.abs(Math.sin(now / 650 + i * 1.4)); ctx.fillStyle = `rgba(255, 251, 235, ${tw.toFixed(2)})`; ctx.beginPath(); ctx.arc(sx, sy, 1 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill(); }
    // distant islands on horizon
    for (const [ix, iw, ih] of [[90, 170, 44], [370, 220, 52], [640, 190, 40]]) {
      ctx.fillStyle = 'rgba(49, 46, 129, 0.45)'; ctx.beginPath(); ctx.ellipse(ix, 566, iw, ih, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)'; ctx.fillRect(ix - 4, 520, 8, 52);
      ctx.fillStyle = 'rgba(74, 222, 128, 0.35)'; ctx.beginPath(); ctx.ellipse(ix, 520, 44, 12, -0.45, 0, Math.PI); ctx.fill();
    }
    // sea
    const sea = ctx.createLinearGradient(0, 558, 0, H);
    sea.addColorStop(0, 'rgba(56, 189, 248, 0.45)'); sea.addColorStop(0.5, 'rgba(14, 165, 233, 0.5)'); sea.addColorStop(1, 'rgba(3, 105, 161, 0.7)');
    ctx.fillStyle = sea; ctx.fillRect(0, 562, W, H - 562);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) { const y = 574 + i * 10, off = (now / 22 + i * 47) % 80; ctx.beginPath(); ctx.moveTo(off - 80, y); ctx.lineTo(off + 40, y); ctx.moveTo(off + 120, y); ctx.lineTo(off + 210, y); ctx.stroke(); }
    // drifting sparkles
    for (let i = 0; i < 28; i += 1) {
      const fx = ((i * 167 + now / 1000 * (14 + (i % 5) * 5)) % (W + 30)) - 15;
      const fy = HEADER_H + ((i * 113 + now / 1000 * (16 + (i % 4) * 8)) % (H - HEADER_H - 30));
      const a = 0.25 + 0.5 * Math.abs(Math.sin(now / 700 + i * 1.9)); ctx.fillStyle = `rgba(254, 240, 138, ${a.toFixed(2)})`;
      ctx.save(); ctx.translate(fx, fy); ctx.rotate(now / 1000 + i); ctx.fillRect(-2.5, -0.8, 5, 1.6); ctx.fillRect(-0.8, -2.5, 1.6, 5); ctx.restore();
    }
  }

  function drawIsland(pl) {
    const x = pl.x, y = pl.y, w = pl.w, h = pl.ground ? Math.min(40, H - pl.y) : 24;
    ctx.save();
    if (!pl.ground) { ctx.fillStyle = 'rgba(30, 27, 75, 0.25)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + 30, w * 0.42, 10, 0, 0, Math.PI * 2); ctx.fill(); }
    // soil body
    const soil = ctx.createLinearGradient(0, y + 6, 0, y + h);
    soil.addColorStop(0, '#b45309'); soil.addColorStop(0.5, '#7c3f16'); soil.addColorStop(1, '#3f2412');
    ctx.fillStyle = soil; rr(x, y + 5, w, h, pl.ground ? 0 : 10); ctx.fill();
    if (!pl.ground) {
      ctx.fillStyle = 'rgba(30, 20, 12, 0.25)';
      for (let i = 0; i < 4; i += 1) { const sx = x + 18 + ((i * 83) % Math.max(20, w - 36)); ctx.beginPath(); ctx.ellipse(sx, y + 15 + (i % 2) * 5, 8, 3, 0.2, 0, Math.PI * 2); ctx.fill(); }
    }
    // grass top
    const grass = ctx.createLinearGradient(0, y, 0, y + 14); grass.addColorStop(0, '#4ade80'); grass.addColorStop(0.5, '#22c55e'); grass.addColorStop(1, '#15803d');
    ctx.fillStyle = grass; rr(x - 3, y, w + 6, 13, 7); ctx.fill();
    ctx.fillStyle = 'rgba(220, 252, 231, 0.35)'; rr(x + 6, y + 2, Math.max(10, w - 12), 3, 1.5); ctx.fill();
    // little grass tufts and flowers
    for (let i = 0; i < Math.max(1, Math.floor(w / 80)); i += 1) {
      const tx = x + 30 + i * 72 + ((i * 29) % 20); if (tx > x + w - 14) continue;
      ctx.strokeStyle = '#bbf7d0'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(tx, y + 1); ctx.lineTo(tx - 4, y - 5); ctx.moveTo(tx, y + 1); ctx.lineTo(tx, y - 7); ctx.moveTo(tx, y + 1); ctx.lineTo(tx + 4, y - 5); ctx.stroke();
      if (!pl.ground) { ctx.fillStyle = i % 2 ? '#fde047' : '#f9a8d4'; ctx.beginPath(); ctx.arc(tx + 16, y - 2, 2.5, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }

  function drawGate(g, now) {
    const gx = Core.GATE.x, base = Core.GATE.y, open = g.drops >= g.totalDrops;
    ctx.save(); ctx.translate(gx, base);
    const glow = ctx.createRadialGradient(0, -34, 4, 0, -34, 58);
    glow.addColorStop(0, open ? 'rgba(254, 240, 138, 0.55)' : 'rgba(129, 140, 248, 0.2)'); glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -34, 58, 0, Math.PI * 2); ctx.fill();
    // pillars
    ctx.fillStyle = '#fef3c7'; rr(-42, -62, 12, 62, 4); ctx.fill(); rr(30, -62, 12, 62, 4); ctx.fill();
    ctx.fillStyle = '#fbbf24'; rr(-45, -64, 18, 7, 3); ctx.fill(); rr(27, -64, 18, 7, 3); ctx.fill();
    // arch
    ctx.lineWidth = 9; ctx.lineCap = 'round';
    for (let i = 0; i < BANDS.length; i += 1) { ctx.strokeStyle = BANDS[i]; ctx.globalAlpha = open ? 0.95 : 0.45; ctx.beginPath(); ctx.arc(0, -58, 36 - i * 3.6, Math.PI, 0); ctx.stroke(); }
    ctx.globalAlpha = 1;
    if (!open) {
      ctx.fillStyle = 'rgba(30, 27, 75, 0.72)'; rr(-28, -52, 56, 52, 8); ctx.fill();
      ctx.fillStyle = '#c7d2fe'; rr(-12, -34, 24, 20, 4); ctx.fill(); ctx.strokeStyle = '#c7d2fe'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, -34, 8, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#312e81'; ctx.beginPath(); ctx.arc(0, -25, 3, 0, Math.PI * 2); ctx.fill();
    } else {
      const pulse = 0.7 + 0.3 * Math.sin(now / 220);
      const portal = ctx.createLinearGradient(0, -54, 0, 0); portal.addColorStop(0, `rgba(255,255,255,${0.8 * pulse})`); portal.addColorStop(0.5, '#fde047'); portal.addColorStop(1, '#38bdf8');
      ctx.fillStyle = portal; ctx.beginPath(); ctx.moveTo(-29, 0); ctx.lineTo(-29, -28); ctx.quadraticCurveTo(0, -66, 29, -28); ctx.lineTo(29, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawRainbow(rb, now) {
    ctx.save();
    if (rb.falling) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.moveTo(rb.x + 14 + i * (rb.w - 28) / 2, rb.y - 8); ctx.lineTo(rb.x + 14 + i * (rb.w - 28) / 2, rb.y - 22 - i * 3); ctx.stroke(); }
    }
    const fade = (!rb.falling && rb.life < 1.2) ? (0.45 + 0.4 * Math.abs(Math.sin(now / 80))) : 1;
    ctx.globalAlpha = fade;
    ctx.shadowColor = 'rgba(253, 224, 71, 0.65)'; ctx.shadowBlur = 12;
    if (!rb.air && !rb.falling) {
      // cloud anchors for bridges
      for (const cx of [rb.x + 2, rb.x + rb.w - 2]) { ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(cx - 6, rb.y - 7, 9, 0, Math.PI * 2); ctx.arc(cx + 6, rb.y - 7, 9, 0, Math.PI * 2); ctx.arc(cx, rb.y - 13, 10, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.fillStyle = rainbowGradient(rb.x, rb.y, rb.w, 14); rr(rb.x, rb.y, rb.w, 14, 7); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)'; ctx.lineWidth = 1.5; rr(rb.x + 1, rb.y + 1, rb.w - 2, 12, 6); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'; rr(rb.x + 8, rb.y + 3, rb.w * 0.42, 2.5, 1.5); ctx.fill();
    // cloud puffs at air rainbow ends
    if (rb.air) {
      for (const cx of [rb.x, rb.x + rb.w]) { ctx.fillStyle = '#f0f9ff'; ctx.beginPath(); ctx.arc(cx - 5, rb.y + 5, 8, 0, Math.PI * 2); ctx.arc(cx + 5, rb.y + 5, 8, 0, Math.PI * 2); ctx.arc(cx, rb.y, 8, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }

  function drawDrop(it, now) {
    if (it.taken) return;
    const bob = Math.sin(now / 260 + it.id) * 3, x = it.x, y = it.y + bob;
    ctx.save(); ctx.translate(x, y);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 26); glow.addColorStop(0, 'rgba(254, 240, 138, 0.6)'); glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.sin(now / 500 + it.id) * 0.18);
    const g = ctx.createLinearGradient(0, -15, 0, 14); g.addColorStop(0, '#fef9c3'); g.addColorStop(0.35, '#fb7185'); g.addColorStop(0.65, '#38bdf8'); g.addColorStop(1, '#818cf8');
    ctx.fillStyle = g; ctx.strokeStyle = '#fefce8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.quadraticCurveTo(13, -2, 11, 6); ctx.quadraticCurveTo(8, 15, 0, 15); ctx.quadraticCurveTo(-8, 15, -11, 6); ctx.quadraticCurveTo(-13, -2, 0, -16); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)'; ctx.beginPath(); ctx.ellipse(-3.5, 0, 2.8, 5, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawEnemy(e, now) {
    if (!e.alive) return;
    const colors = ['#a78bfa', '#f472b6', '#fbbf24'];
    const col = colors[(e.id - 1) % colors.length], bob = Math.sin(now / 160 + e.id) * 2.5, face = e.dir >= 0 ? 1 : -1;
    ctx.save(); ctx.translate(e.x, e.y + bob);
    ctx.fillStyle = 'rgba(30, 27, 75, 0.3)'; ctx.beginPath(); ctx.ellipse(0, -bob + 2, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    // wings
    const flap = Math.sin(now / 55 + e.id) * 0.5;
    ctx.fillStyle = 'rgba(224, 231, 255, 0.8)'; ctx.strokeStyle = 'rgba(79, 70, 229, 0.6)'; ctx.lineWidth = 1.6;
    for (const side of [-1, 1]) { ctx.save(); ctx.scale(side, 1); ctx.rotate(-flap); ctx.beginPath(); ctx.moveTo(11, -26); ctx.quadraticCurveTo(28, -40, 24, -20); ctx.quadraticCurveTo(18, -16, 11, -20); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    // body
    const bg = ctx.createRadialGradient(-4, -27, 3, 0, -22, 18); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.25, col); bg.addColorStop(1, '#4c1d95');
    ctx.fillStyle = bg; ctx.strokeStyle = 'rgba(30, 27, 75, 0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -22, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // feet
    ctx.fillStyle = '#312e81'; ctx.beginPath(); ctx.ellipse(-7, -6, 6, 4, 0, 0, Math.PI * 2); ctx.ellipse(7, -6, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.scale(face, 1);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-4, -25, 4.2, 0, Math.PI * 2); ctx.arc(5, -25, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(-3, -24, 2, 0, Math.PI * 2); ctx.arc(6, -24, 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#312e81'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(1, -17, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    // little horns
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.moveTo(-9, -35); ctx.lineTo(-10, -43); ctx.lineTo(-3, -37); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(9, -35); ctx.lineTo(10, -43); ctx.lineTo(3, -37); ctx.closePath(); ctx.fill();
    ctx.restore(); ctx.restore();
  }

  function drawPlayer(g, now) {
    const p = g.player;
    if (g.phase === 'playing' && p.invuln > 0 && Math.floor(now / 65) % 2 === 0) return;
    const facing = p.facing >= 0 ? 1 : -1, air = !p.grounded, run = Math.abs(p.vx) > 20 && p.grounded;
    const bob = air ? 0 : Math.abs(Math.sin(now / 95)) * (run ? 3 : 1);
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(30, 27, 75, 0.28)'; ctx.beginPath(); ctx.ellipse(0, 2, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, -bob); ctx.scale(facing, 1);
    // legs/boots
    const step = run ? Math.sin(now / 70) * 4 : 0;
    ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-5, -17); ctx.lineTo(-5 + step, -3); ctx.moveTo(5, -17); ctx.lineTo(5 - step, -3); ctx.stroke();
    ctx.fillStyle = '#fef3c7'; rr(-10 + step, -5, 10, 5, 2); ctx.fill(); rr(1 - step, -5, 10, 5, 2); ctx.fill();
    // torso
    const shirt = ctx.createLinearGradient(0, -36, 0, -16); shirt.addColorStop(0, '#38bdf8'); shirt.addColorStop(1, '#2563eb');
    ctx.fillStyle = shirt; ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 1.8; rr(-10, -36, 20, 21, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -27, 3.2, 0, Math.PI * 2); ctx.fill();
    // cape/scarf
    ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.moveTo(-9, -35); ctx.quadraticCurveTo(-24, -30 - step, -18, -18); ctx.lineTo(-8, -24); ctx.closePath(); ctx.fill();
    // arm + star wand
    ctx.strokeStyle = '#fcd34d'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(7, -30); ctx.lineTo(19, -25); ctx.stroke();
    ctx.fillStyle = '#fef08a'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.4;
    ctx.beginPath(); for (let i = 0; i < 10; i += 1) { const r = i % 2 === 0 ? 8 : 3.6, a = (i * Math.PI) / 5 - Math.PI / 2; const sx = 24 + Math.cos(a) * r, sy = -25 + Math.sin(a) * r; if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); } ctx.closePath(); ctx.fill(); ctx.stroke();
    // head
    ctx.fillStyle = '#f5cfa0'; ctx.strokeStyle = '#7c4a1e'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, -44, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(3.5, -45, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7c4a1e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(3, -40, 3, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    // rainbow cap
    ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(0, -50, 9.8, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.fillRect(-9.6, -51, 19.2, 3.4);
    ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.moveTo(5, -51); ctx.quadraticCurveTo(18, -49, 15, -58); ctx.quadraticCurveTo(10, -55, 4, -53); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (p.invuln > 0 && g.phase === 'playing') {
      ctx.save(); ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(p.x, p.y - 22, 24, now / 300, now / 300 + Math.PI * 1.7); ctx.stroke(); ctx.restore();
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
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fef08a'; ctx.font = `${p.big ? '900 25px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(30, 20, 60, 0.85)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#312e81'); header.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(196, 181, 253, 0.65)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5f3ff'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('rainbow.logo'), 26, 23);
    ctx.fillStyle = 'rgba(221, 214, 254, 0.72)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('rainbow.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('rainbow.headerDrops'), { drops: g.drops, total: g.totalDrops }), W - 26, 15);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('rainbow.headerLives'), { lives: g.lives }), W - 26, 31);
    ctx.fillStyle = '#bae6fd'; ctx.fillText(format(t('rainbow.headerBows'), { bows: g.rainbows.length, max: Core.MAX_RAINBOWS }), W - 26, 47);
    const bw = W - 230, seg = (bw - 8) / g.totalDrops;
    for (let i = 0; i < g.totalDrops; i += 1) { ctx.fillStyle = i < g.drops ? BANDS[i % BANDS.length] : 'rgba(221, 214, 254, 0.18)'; rr(26 + i * (seg + 4), HEADER_H - 10, seg, 5, 2.5); ctx.fill(); }
  }
  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 500, height = 78, x = (W - width) / 2, y = 246;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(30, 17, 60, 0.92)'; ctx.fill(); ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(221, 214, 254, 0.92)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawSky(now);
    for (const pl of Core.PLATFORMS) drawIsland(pl);
    drawGate(g, now);
    for (const rb of g.rainbows) if (rb.falling) drawRainbow(rb, now);
    for (const rb of g.rainbows) if (!rb.falling) drawRainbow(rb, now);
    for (const it of g.items) drawDrop(it, now);
    for (const e of g.enemies) drawEnemy(e, now);
    drawPlayer(g, now);
    drawEffects();
    // gate arrow indicator when all drops collected
    if (g.drops >= g.totalDrops && g.phase === 'playing') {
      const bob = Math.sin(now / 220) * 5; ctx.fillStyle = '#fef08a'; ctx.strokeStyle = 'rgba(30, 20, 60, 0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(Core.GATE.x, 78 + bob); ctx.lineTo(Core.GATE.x - 10, 64 + bob); ctx.lineTo(Core.GATE.x + 10, 64 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('rainbow.readyStatus');
    if (g.phase === 'won') return t('rainbow.wonStatus');
    if (g.phase === 'lost') return t('rainbow.lostStatus');
    return format(t('rainbow.playingStatus'), { drops: g.drops, total: g.totalDrops, bows: g.rainbows.length, max: Core.MAX_RAINBOWS });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); dropsEl.textContent = `${g.drops} / ${g.totalDrops}`; bowsEl.textContent = `${g.rainbows.length} / ${Core.MAX_RAINBOWS}`;
    gateEl.textContent = g.drops >= g.totalDrops ? t('rainbow.gateOpen') : t('rainbow.gateClosed');
    bestEl.textContent = state.best === null ? t('rainbow.bestNone') : format(t('rainbow.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir(), now = performance.now();
    [leftButton, rightButton, jumpButton, makeButton, dropButton].forEach((b) => { b.disabled = !playing; });
    leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right');
    jumpButton.classList.toggle('is-active', now < state.jumpActiveUntil); makeButton.classList.toggle('is-active', now < state.makeActiveUntil); dropButton.classList.toggle('is-active', now < state.dropActiveUntil);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('rainbow.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') {
      journeyTitle.textContent = t('rainbow.readyTitle'); journeyText.textContent = t('rainbow.readyText'); journeyNext.textContent = t('rainbow.startRun');
      journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return;
    }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('rainbow.readyTitle'); journeyText.textContent = t('rainbow.readyText'); journeyNext.textContent = t('rainbow.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('rainbow.wonTitle'); journeyText.textContent = format(t('rainbow.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('rainbow.playAgain'); }
    else { journeyTitle.textContent = t('rainbow.lostTitle'); journeyText.textContent = format(t('rainbow.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('rainbow.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0.3 + Math.random() * 0.4, maxLife: 0.7, color, size: 1.7 + Math.random() * 2.5, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 80, W - 80), y: clamp(y, HEADER_H + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function rainbowBurst(x, y) { BANDS.forEach((c, i) => burst(x + (i - 2.5) * 10, y, c, 4, 130, true)); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'jump') burst(event.x, event.y - 2, 'rgba(254, 240, 138, 0.9)', 7, 65);
      else if (event.type === 'rainbowMake') {
        rainbowBurst(event.x, event.y); rainbowBurst(event.x + event.w, event.y); ring(event.x + event.w / 2, event.y, 'rgba(253, 224, 71, ALPHA)', 0.4);
        if (event.air) popup(event.x + event.w / 2, event.y - 18, t('rainbow.stepPopup'), '#fef08a', false, 0.55);
      }
      else if (event.type === 'rainbowFade') { burst(event.x + event.w / 2, event.y, '#c4b5fd', 10, 90); }
      else if (event.type === 'rainbowDrop') { burst(event.x + event.w / 2, event.y, '#fef08a', 12, 110); ring(event.x + event.w / 2, event.y, 'rgba(251, 113, 133, ALPHA)', 0.35); }
      else if (event.type === 'rainbowGone') { burst(event.x + event.w / 2, event.y, '#fef3c7', 16, 150, true); }
      else if (event.type === 'killEnemy') { burst(event.x, event.y, '#c4b5fd', 20, 200, true); burst(event.x, event.y, '#fde047', 12, 160); ring(event.x, event.y, 'rgba(196, 181, 253, ALPHA)', 0.5); popup(event.x, event.y - 26, `+${event.points}`, '#fef08a', false, 0.95); state.shakeUntil = now + 150; }
      else if (event.type === 'collect') {
        rainbowBurst(event.x, event.y); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.55);
        popup(event.x, event.y - 26, `${t('rainbow.dropPopup')} +${event.points}`, '#fef08a', true, 1.05);
        state.flashUntil = now + 120; state.flashColor = 'rgba(254, 240, 138, 0.18)';
      }
      else if (event.type === 'gateLocked') {
        state.gateFlashUntil = now + 900; popup(event.x, event.y - 30, format(t('rainbow.gateLockedPopup'), { found: event.found, total: event.total }), '#e0e7ff', false, 1.1); burst(event.x, event.y, '#c7d2fe', 10, 90);
      }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 24, 200); burst(event.x, event.y, '#fde047', 12, 140); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55);
        popup(event.x, event.y - 30, t('rainbow.hitPopup'), '#fda4af', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320;
      }
      else if (event.type === 'respawn') { ring(event.x, event.y - 22, 'rgba(253, 224, 138, ALPHA)', 0.55); }
      else if (event.type === 'exit') { rainbowBurst(event.x, event.y); burst(event.x, event.y, '#fef08a', 36, 240, true); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.8); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 320, '#fde047', 46, 250, true); burst(W / 2, 320, '#f472b6', 26, 210); state.banner = { title: t('rainbow.wonBanner'), sub: format(t('rainbow.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 }; }
        else { state.banner = { title: t('rainbow.lostBanner'), sub: format(t('rainbow.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; pointerSteer.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; if (state.game) Core.setMove(state.game, null); }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function pressJump() { if (state.game.phase !== 'playing') return; state.jumpActiveUntil = performance.now() + 150; Core.jump(state.game); updateButtonStates(); }
  function pressMake() { if (state.game.phase !== 'playing') return; state.makeActiveUntil = performance.now() + 160; const ev = Core.makeRainbow(state.game); if (ev.length) handleEvents(ev); updateButtonStates(); }
  function pressDrop() { if (state.game.phase !== 'playing') return; state.dropActiveUntil = performance.now() + 160; const ev = Core.dropRainbow(state.game); if (ev.length) handleEvents(ev); updateButtonStates(); }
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
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.jumpActiveUntil = 0; state.makeActiveUntil = 0; state.dropActiveUntil = 0;
    state.banner = { title: t('rainbow.bannerTitle'), sub: t('rainbow.bannerSub'), until: performance.now() + 1300 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return; }
    if (isJumpKey(raw)) { if (target && target.closest && target.closest('button, a') && key === ' ') return; event.preventDefault(); if (!event.repeat) pressJump(); return; }
    if (isMakeKey(raw)) { event.preventDefault(); if (!event.repeat) pressMake(); return; }
    if (isDropKey(raw)) { event.preventDefault(); if (!event.repeat) pressDrop(); }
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
  function bindAction(btn, fn) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase !== 'playing') return; fn(); canvas.focus({ preventScroll: true }); });
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') fn(); });
  }
  bindAction(jumpButton, pressJump); bindAction(makeButton, pressMake); bindAction(dropButton, pressDrop);
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.RainbowIslandsGame = { getState: () => state.game, getBest: () => state.best };
})();
