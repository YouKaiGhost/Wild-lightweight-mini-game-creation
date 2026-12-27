(function () {
  const Core = window.HeroCore;
  if (!Core) return;
  const canvas = document.getElementById('hero-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('hero-journey'), journeyTitle = $('hero-journey-title'), journeyText = $('hero-journey-text'), journeyNext = $('hero-journey-next');
  const logEl = $('hero-log'), statusDot = $('hero-status-dot'), statusText = $('hero-status-text');
  const scoreEl = $('hero-score'), livesEl = $('hero-lives'), stageEl = $('hero-stage'), tntEl = $('hero-tnt-count'), powerEl = $('hero-power-count'), roomEl = $('hero-room'), minerEl = $('hero-miner'), bestEl = $('hero-best');
  const newButton = $('hero-new'), tntButton = $('hero-tnt'), laserButton = $('hero-laser');
  const dirButtons = { up: $('hero-up'), down: $('hero-down'), left: $('hero-left'), right: $('hero-right') };
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, COLS = Core.COLS, ROWS = Core.ROWS, CELL = Core.CELL, GX = Core.GRID_X, GY = Core.GRID_Y;
  const TNT_RADIUS = Core.TNT_RADIUS, TNT_FUSE = Core.TNT_FUSE, POWER_MAX = Core.POWER_MAX, CELL_PAD = 8;
  const FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-hero-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastPointerAt: 0, tntActiveUntil: 0, laserActiveUntil: 0
  };
  const heldDirs = new Set(), pointerDirs = new Map(), laserKeys = new Set(), pointerFiring = new Set(); const pulseUntil = {};
  const EMBERS = Array.from({ length: 24 }, (_, i) => ({ x: 20 + ((i * 173) % 680), base: 90 + ((i * 271) % 500), r: 1.2 + (i % 3) * 0.7, speed: 14 + (i % 4) * 7, phase: i * 1.9 }));
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function starPath(cx, cy, r, inner, points, rot) { ctx.beginPath(); for (let i = 0; i < points * 2; i += 1) { const rad = i % 2 === 0 ? r : inner, a = (i * Math.PI) / points + (rot || 0); const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.closePath(); }
  function heartPath(cx, cy, s) { ctx.beginPath(); ctx.moveTo(cx, cy + s * 0.9); ctx.bezierCurveTo(cx - s * 1.5, cy - s * 0.1, cx - s * 1.0, cy - s * 1.3, cx, cy - s * 0.5); ctx.bezierCurveTo(cx + s * 1.0, cy - s * 1.3, cx + s * 1.5, cy - s * 0.1, cx, cy + s * 0.9); ctx.closePath(); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function roomKey(n) { return n === 1 ? 'Shaft' : n === 2 ? 'Fork' : 'Vault'; }
  function roomName(g) { return t('heroe.room' + roomKey(g.stage)); }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function dirFromKey(raw) { const k = keyName(raw); if (k === 'ArrowUp' || k === 'w') return 'up'; if (k === 'ArrowDown' || k === 's') return 'down'; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function isLaserKey(raw) { const k = keyName(raw); return k === ' ' || k === 'x' || k === 'k'; }
  function isTntKey(raw) { const k = keyName(raw); return k === 'z' || k === 'b'; }
  function inputVector() {
    const now = performance.now(); let left = heldDirs.has('left'), right = heldDirs.has('right'), up = heldDirs.has('up'), down = heldDirs.has('down');
    for (const v of pointerDirs.values()) { if (v === 'left') left = true; else if (v === 'right') right = true; else if (v === 'up') up = true; else if (v === 'down') down = true; }
    for (const d of ['left', 'right', 'up', 'down']) { if (pulseUntil[d] && now < pulseUntil[d]) { if (d === 'left') left = true; else if (d === 'right') right = true; else if (d === 'up') up = true; else down = true; } }
    return { dx: (right ? 1 : 0) - (left ? 1 : 0), dy: (down ? 1 : 0) - (up ? 1 : 0) };
  }
  function fireActive() { return laserKeys.size > 0 || pointerFiring.size > 0 || performance.now() < state.laserActiveUntil; }
  function activeDirSet() { const out = new Set(); const now = performance.now(); for (const d of heldDirs) out.add(d); for (const d of pointerDirs.values()) out.add(d); for (const d of ['left', 'right', 'up', 'down']) if (pulseUntil[d] && now < pulseUntil[d]) out.add(d); return out; }

  function drawBackdrop(now, g) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H); bg.addColorStop(0, '#160f24'); bg.addColorStop(0.55, '#241322'); bg.addColorStop(1, '#33131a');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // surface twilight strip above the cave grid
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, GY); sky.addColorStop(0, '#181633'); sky.addColorStop(0.62, '#3b1b3f'); sky.addColorStop(1, '#7c2d12');
    ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, GY - HEADER_H);
    for (let i = 0; i < 16; i += 1) { const sx = 20 + ((i * 97) % 680), sy = HEADER_H + 6 + ((i * 37) % 24); ctx.fillStyle = `rgba(254, 240, 138, ${0.35 + Math.sin(now / 900 + i) * 0.25})`; ctx.beginPath(); ctx.arc(sx, sy, 1.2, 0, Math.PI * 2); ctx.fill(); }
    // volcano silhouette
    ctx.fillStyle = '#1c1024'; ctx.beginPath(); ctx.moveTo(20, GY); ctx.lineTo(120, 68); ctx.lineTo(168, 88); ctx.lineTo(240, 62); ctx.lineTo(300, GY); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(251, 146, 60, 0.65)'; ctx.beginPath(); ctx.moveTo(230, 66); ctx.lineTo(240, 62); ctx.lineTo(252, 72); ctx.lineTo(246, 78); ctx.lineTo(236, 75); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1c1024'; ctx.beginPath(); ctx.moveTo(360, GY); ctx.lineTo(470, 86); ctx.lineTo(560, GY); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)'; ctx.fillRect(0, GY - 6, W, 6);
    // side rock walls with glowing veins
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? 0 : W - GX;
      const sg = ctx.createLinearGradient(x0, 0, x0 + GX, 0); sg.addColorStop(0, '#0f0b18'); sg.addColorStop(1, '#2b1a2d');
      ctx.fillStyle = sg; ctx.fillRect(x0, GY - 4, GX, H - GY + 4);
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.4)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i += 1) { const yy = 180 + i * 130, bx = side < 0 ? 18 + i * 9 : W - 18 - i * 9; ctx.beginPath(); ctx.moveTo(bx, yy); ctx.lineTo(bx + (side < 0 ? 12 : -12), yy + 22); ctx.lineTo(bx + (side < 0 ? 2 : -2), yy + 46); ctx.stroke(); }
    }
    // bottom magma-lit cavern floor
    const floor = ctx.createLinearGradient(0, GY + ROWS * CELL, 0, H); floor.addColorStop(0, '#260f16'); floor.addColorStop(0.55, '#43121a'); floor.addColorStop(1, '#7c2d12');
    ctx.fillStyle = floor; ctx.fillRect(0, GY + ROWS * CELL + 4, W, H - (GY + ROWS * CELL + 4));
    const glow = ctx.createRadialGradient(W / 2, H + 6, 10, W / 2, H + 6, 260); glow.addColorStop(0, 'rgba(251, 146, 60, 0.42)'); glow.addColorStop(1, 'rgba(251, 146, 60, 0)'); ctx.fillStyle = glow; ctx.fillRect(0, GY + ROWS * CELL, W, H - GY - ROWS * CELL);
    ctx.strokeStyle = 'rgba(253, 186, 116, 0.45)'; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = 0; x <= W; x += 24) { const y = GY + ROWS * CELL + 26 + Math.sin(x / 34 + now / 700) * 5; if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke();
    for (let i = 0; i < 6; i += 1) { const px = 70 + i * 112, pr = 28 + (i % 3) * 8; ctx.fillStyle = '#1a0d15'; ctx.beginPath(); ctx.ellipse(px, H + 4, pr, 22, 0, Math.PI, Math.PI * 2); ctx.fill(); }
    // rising embers
    EMBERS.forEach((e, i) => { const yy = H - (((H - e.base - now / 1000 * e.speed) % (H - 70)) + (H - 70)) % (H - 70) - 4, xx = e.x + Math.sin(now / 1100 + e.phase) * 10; ctx.fillStyle = `rgba(253, 186, 116, ${0.22 + (i % 3) * 0.1})`; ctx.beginPath(); ctx.arc(xx, yy, e.r, 0, Math.PI * 2); ctx.fill(); });
    // grid frame
    ctx.fillStyle = 'rgba(2, 4, 10, 0.55)'; rr(GX - 10, GY - 8, COLS * CELL + 20, ROWS * CELL + 20, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)'; ctx.lineWidth = 3; rr(GX - 6, GY - 5, COLS * CELL + 12, ROWS * CELL + 12, 10); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'; ctx.lineWidth = 1; rr(GX - 2, GY - 1, COLS * CELL + 4, ROWS * CELL + 4, 7); ctx.stroke();
    for (const [rx, ry] of [[GX - 6, GY - 5], [GX + COLS * CELL + 6, GY - 5], [GX - 6, GY + ROWS * CELL + 5], [GX + COLS * CELL + 6, GY + ROWS * CELL + 5]]) { ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(rx, ry, 4, 0, Math.PI * 2); ctx.fill(); }
  }

  function drawTile(ch, c, r, now, g) {
    const x = GX + c * CELL, y = GY + r * CELL;
    if (ch === ' ') return;
    if (ch === '.') {
      ctx.fillStyle = (c + r) % 2 === 0 ? '#1b1326' : '#1e162b'; rr(x + 1, y + 1, CELL - 2, CELL - 2, 5); ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)'; ctx.lineWidth = 1; rr(x + 1, y + 1, CELL - 2, CELL - 2, 5); ctx.stroke();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.12)'; ctx.beginPath(); ctx.arc(x + 9 + ((c * 7 + r * 3) % 20), y + 28 - ((c * 3 + r * 5) % 14), 1.1, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (ch === '#') {
      const bg = ctx.createLinearGradient(x, y, x + CELL, y + CELL); bg.addColorStop(0, '#57416a'); bg.addColorStop(0.45, '#33233f'); bg.addColorStop(1, '#180f24');
      rr(x + 1, y + 1, CELL - 2, CELL - 2, 5); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = '#0b0714'; ctx.lineWidth = 2; rr(x + 1, y + 1, CELL - 2, CELL - 2, 5); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'; rr(x + 5, y + 4, 18, 3, 1.5); ctx.fill();
      ctx.strokeStyle = 'rgba(8, 4, 16, 0.5)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x + 10, y + 16); ctx.lineTo(x + 18, y + 22); ctx.lineTo(x + 14, y + 31); ctx.moveTo(x + 28, y + 10); ctx.lineTo(x + 25, y + 19); ctx.lineTo(x + 32, y + 24); ctx.stroke();
      ctx.fillStyle = 'rgba(196, 181, 253, 0.26)'; ctx.beginPath(); ctx.arc(x + 8, y + 30, 2, 0, Math.PI * 2); ctx.arc(x + 31, y + 33, 1.5, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (ch === 'B') {
      // brick wall with cracks based on remaining hp
      const hp = g.brickHp[r][c];
      ctx.save(); rr(x + 1, y + 1, CELL - 2, CELL - 2, 4); ctx.clip();
      const bg = ctx.createLinearGradient(0, y, 0, y + CELL); bg.addColorStop(0, hp <= 1 ? '#c2410c' : '#b45309'); bg.addColorStop(1, hp <= 1 ? '#7c2d12' : '#78350f');
      ctx.fillStyle = bg; ctx.fillRect(x, y, CELL, CELL);
      ctx.strokeStyle = 'rgba(41, 18, 6, 0.55)'; ctx.lineWidth = 1.6;
      for (let row = 0; row < 4; row += 1) { const by = y + row * 10; ctx.beginPath(); ctx.moveTo(x, by + 10); ctx.lineTo(x + CELL, by + 10); ctx.stroke(); const off = row % 2 === 0 ? 0 : 10; for (let bx = x + off; bx < x + CELL; bx += 20) { ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + 10); ctx.stroke(); } }
      ctx.fillStyle = 'rgba(255, 237, 213, 0.18)'; ctx.fillRect(x, y, CELL, 3);
      if (hp <= 2) { ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 12, y + 6); ctx.lineTo(x + 20, y + 16); ctx.lineTo(x + 14, y + 25); ctx.lineTo(x + 22, y + 34); ctx.stroke(); }
      if (hp <= 1) { ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 31, y + 4); ctx.lineTo(x + 25, y + 15); ctx.lineTo(x + 32, y + 24); ctx.lineTo(x + 27, y + 35); ctx.stroke(); ctx.fillStyle = 'rgba(254, 240, 138, 0.55)'; ctx.beginPath(); ctx.arc(x + 21, y + 18, 4, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      ctx.strokeStyle = '#3f1d0c'; ctx.lineWidth = 1.8; rr(x + 1, y + 1, CELL - 2, CELL - 2, 4); ctx.stroke();
      // hp pips
      for (let i = 0; i < 3; i += 1) { ctx.fillStyle = i < hp ? 'rgba(254, 240, 138, 0.9)' : 'rgba(15, 23, 42, 0.6)'; ctx.beginPath(); ctx.arc(x + 8 + i * 6, y + CELL - 6, 1.8, 0, Math.PI * 2); ctx.fill(); }
      return;
    }
    if (ch === 'R') {
      const bg = ctx.createLinearGradient(x, y, x + CELL, y + CELL); bg.addColorStop(0, '#94a3b8'); bg.addColorStop(0.45, '#475569'); bg.addColorStop(1, '#1e293b');
      rr(x + 1, y + 1, CELL - 2, CELL - 2, 7); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; rr(x + 1, y + 1, CELL - 2, CELL - 2, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(226, 232, 240, 0.28)'; rr(x + 6, y + 4, 16, 3, 1.5); ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x + 9, y + 28); ctx.lineTo(x + 17, y + 22); ctx.lineTo(x + 25, y + 27); ctx.lineTo(x + 32, y + 20); ctx.stroke();
      // gold ore flecks
      for (const [ox, oy, rr2] of [[11, 12, 2.6], [26, 10, 2], [20, 31, 2.2], [31, 30, 1.7]]) { ctx.fillStyle = '#fbbf24'; starPath(x + ox, y + oy, rr2 * 1.8, rr2 * 0.7, 4, 0.4); ctx.fill(); }
      // tiny red charge marker
      ctx.fillStyle = '#ef4444'; rr(x + 16, y + 13, 8, 10, 2); ctx.fill(); ctx.fillStyle = '#fef3c7'; ctx.fillRect(x + 19, y + 9, 2, 5); ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(x + 20, y + 8, 1.8, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (ch === 'L') {
      const glow = ctx.createRadialGradient(x + CELL / 2, y + CELL / 2, 4, x + CELL / 2, y + CELL / 2, 31); glow.addColorStop(0, 'rgba(251, 146, 60, 0.55)'); glow.addColorStop(1, 'rgba(251, 146, 60, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x + CELL / 2, y + CELL / 2, 31, 0, Math.PI * 2); ctx.fill();
      const bg = ctx.createLinearGradient(0, y, 0, y + CELL); bg.addColorStop(0, '#fde047'); bg.addColorStop(0.35, '#fb923c'); bg.addColorStop(1, '#b91c1c');
      rr(x + 1, y + 1, CELL - 2, CELL - 2, 6); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.8; rr(x + 1, y + 1, CELL - 2, CELL - 2, 6); ctx.stroke();
      ctx.strokeStyle = 'rgba(254, 249, 195, 0.85)'; ctx.lineWidth = 2.2; ctx.beginPath(); for (let i = 0; i <= 8; i += 1) { const xx = x + 4 + i * 4, yy = y + 10 + Math.sin(now / 150 + i * 0.9 + c + r) * 2.2; if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy); } ctx.stroke();
      for (let i = 0; i < 2; i += 1) { const ph = ((now / 800 + i * 0.47 + c * 0.21 + r * 0.13) % 1); ctx.fillStyle = `rgba(254, 240, 138, ${0.75 * (1 - ph)})`; ctx.beginPath(); ctx.arc(x + 12 + i * 14 + Math.sin(ph * 6) * 2, y + 30 - ph * 16, 2.4 * (1 - ph * 0.4), 0, Math.PI * 2); ctx.fill(); }
      return;
    }
  }

  function drawExit(now, g) {
    const x = GX + g.exit.c * CELL, y = GY + g.exit.r * CELL, active = g.miner.rescued;
    ctx.save();
    if (active) {
      const glow = ctx.createRadialGradient(x + 20, y + 20, 4, x + 20, y + 20, 54); glow.addColorStop(0, 'rgba(110, 231, 183, 0.7)'); glow.addColorStop(1, 'rgba(110, 231, 183, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x + 20, y + 20, 54, 0, Math.PI * 2); ctx.fill();
      const pg = ctx.createLinearGradient(0, y, 0, y + CELL); pg.addColorStop(0, '#fef9c3'); pg.addColorStop(0.4, '#6ee7b7'); pg.addColorStop(1, '#047857'); rr(x + 3, y + 3, CELL - 6, CELL - 6, 7); ctx.fillStyle = pg; ctx.fill(); ctx.strokeStyle = '#ecfdf5'; ctx.lineWidth = 2.4; rr(x + 3, y + 3, CELL - 6, CELL - 6, 7); ctx.stroke();
      const rise = (now / 160) % 8; ctx.strokeStyle = 'rgba(6, 78, 59, 0.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; for (let i = 0; i < 2; i += 1) { const yy = y + 28 - i * 11 - rise * 0.4; ctx.beginPath(); ctx.moveTo(x + 14, yy + 5); ctx.lineTo(x + 20, yy); ctx.lineTo(x + 26, yy + 5); ctx.stroke(); }
      ctx.fillStyle = '#064e3b'; ctx.font = '900 7px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('EXIT', x + 20, y + 33);
    } else {
      rr(x + 3, y + 3, CELL - 6, CELL - 6, 6); ctx.fillStyle = '#1f2937'; ctx.fill(); ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2; rr(x + 3, y + 3, CELL - 6, CELL - 6, 6); ctx.stroke();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)'; ctx.lineWidth = 2.2; for (let i = 1; i <= 3; i += 1) { const bx = x + (CELL * i) / 4; ctx.beginPath(); ctx.moveTo(bx, y + 8); ctx.lineTo(bx, y + CELL - 8); ctx.stroke(); }
      ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(x + 20, y + 19, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fecdd3'; ctx.beginPath(); ctx.arc(x + 18.6, y + 17.6, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24'; rr(x + 17, y + 23, 6, 6, 1.5); ctx.fill();
    }
    ctx.restore();
  }

  function drawMiner(now, g) {
    const m = g.miner, x = m.x, y = m.y, saved = m.rescued, bob = Math.sin(now / 300 + 1) * 1.5;
    ctx.save(); ctx.translate(x, y + bob);
    if (!saved) {
      const pulse = 0.55 + Math.sin(now / 260) * 0.25; ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`; ctx.lineWidth = 2.2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(0, 0, 21, now / 700, now / 700 + Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.fillStyle = 'rgba(2, 4, 10, 0.35)'; ctx.beginPath(); ctx.ellipse(0, 17, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
    // rubble behind
    ctx.fillStyle = '#3f3a4a'; ctx.beginPath(); ctx.arc(-13, 11, 6, 0, Math.PI * 2); ctx.arc(13, 12, 5, 0, Math.PI * 2); ctx.fill();
    // body (overalls)
    const body = ctx.createLinearGradient(0, -4, 0, 16); body.addColorStop(0, '#3b82f6'); body.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = body; ctx.strokeStyle = '#172554'; ctx.lineWidth = 1.8; rr(-9, -2, 18, 18, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; rr(-9, 6, 18, 3, 1.5); ctx.fill();
    // waving arm
    const wave = Math.sin(now / 170) * 0.35; ctx.save(); ctx.translate(9, 1); ctx.rotate(-0.9 + wave); ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -8); ctx.stroke(); ctx.fillStyle = '#fde68a'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, -11, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    // head
    ctx.fillStyle = '#fde68a'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, -9, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // hard hat
    ctx.fillStyle = saved ? '#86efac' : '#fbbf24'; ctx.strokeStyle = saved ? '#166534' : '#78350f'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, -12, 8.6, Math.PI, Math.PI * 2); ctx.lineTo(9.5, -10.5); ctx.lineTo(-9.5, -10.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(0, -17, 2.4, 0, Math.PI * 2); ctx.fill();
    // face
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-3, -8, 1.2, 0, Math.PI * 2); ctx.arc(3, -8, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, -5.5, 2.6, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    if (saved) { ctx.fillStyle = '#22c55e'; ctx.strokeStyle = '#14532d'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(15, -15, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#f0fdf4'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(11.5, -15); ctx.lineTo(14, -12.4); ctx.lineTo(18.5, -17.5); ctx.stroke(); }
    ctx.restore();
  }

  function drawBats(now, g) {
    g.creatures.forEach((u) => {
      if (u.state !== 'active') return;
      const bob = Math.sin(now / 140 + u.wing) * 2.6, flap = Math.sin(u.wing * 1.7);
      ctx.save(); ctx.translate(u.x, u.y + bob);
      ctx.fillStyle = 'rgba(2, 4, 10, 0.25)'; ctx.beginPath(); ctx.ellipse(0, 15 - bob, 11, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.scale(u.dir < 0 ? -1 : 1, 1);
      // wings
      ctx.fillStyle = '#9333ea'; ctx.strokeStyle = '#3b0764'; ctx.lineWidth = 1.8;
      for (const sx of [-1, 1]) { ctx.save(); ctx.scale(sx, 1); ctx.rotate(flap * 0.28 * sx); ctx.beginPath(); ctx.moveTo(6, -2); ctx.quadraticCurveTo(16, -15, 25, -8); ctx.quadraticCurveTo(20, -3, 22, 3); ctx.quadraticCurveTo(15, -1, 12, 5); ctx.quadraticCurveTo(10, 1, 6, 3); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
      // body
      const bg = ctx.createRadialGradient(-3, -4, 1, 0, 0, 14); bg.addColorStop(0, '#d8b4fe'); bg.addColorStop(0.55, '#7c3aed'); bg.addColorStop(1, '#4c1d95');
      ctx.fillStyle = bg; ctx.strokeStyle = '#2e1065'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, 10.5, 11.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // ears
      ctx.fillStyle = '#7c3aed'; ctx.beginPath(); ctx.moveTo(-7, -8); ctx.lineTo(-9, -17); ctx.lineTo(-2, -11); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(7, -8); ctx.lineTo(9, -17); ctx.lineTo(2, -11); ctx.closePath(); ctx.fill(); ctx.stroke();
      // eyes + fangs
      ctx.fillStyle = '#fef9c3'; for (const ox of [-3.6, 3.6]) { ctx.beginPath(); ctx.arc(ox, -2, 3.2, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#1e1b4b'; for (const ox of [-3.6, 3.6]) { ctx.beginPath(); ctx.arc(ox + 1, -1.8, 1.6, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(-3.2, 5); ctx.lineTo(-1.8, 8.5); ctx.lineTo(-0.4, 5.4); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(3.2, 5); ctx.lineTo(1.8, 8.5); ctx.lineTo(0.4, 5.4); ctx.closePath(); ctx.fill();
      ctx.restore();
    });
  }

  function drawTnt(now, g) {
    const tn = g.tnt; if (!tn) return;
    const urg = tn.fuse < 0.55, pulse = 0.5 + Math.sin(now / (urg ? 60 : 140)) * 0.5;
    ctx.save(); ctx.setLineDash([6, 6]); ctx.strokeStyle = `rgba(251, 146, 60, ${0.28 + pulse * 0.32})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(tn.x, tn.y, TNT_RADIUS, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.translate(tn.x, tn.y);
    ctx.fillStyle = 'rgba(2, 4, 10, 0.35)'; ctx.beginPath(); ctx.ellipse(0, 12, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      const ox = (i - 1) * 6.5, tilt = (i - 1) * 0.22;
      ctx.save(); ctx.translate(ox, 0); ctx.rotate(tilt);
      const sg = ctx.createLinearGradient(-3, 0, 3, 0); sg.addColorStop(0, '#ef4444'); sg.addColorStop(0.5, '#fca5a5'); sg.addColorStop(1, '#b91c1c');
      ctx.fillStyle = sg; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.5; rr(-3.2, -10, 6.4, 21, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fef3c7'; ctx.fillRect(-3.2, -2, 6.4, 2.5); ctx.fillRect(-3.2, 5, 6.4, 2);
      ctx.restore();
    }
    ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(6, -10); ctx.quadraticCurveTo(12, -17, 8, -21); ctx.stroke();
    const spark = 2.4 + Math.sin(now / (urg ? 26 : 55)) * 1.1; ctx.fillStyle = urg ? '#fb7185' : '#fde047'; ctx.beginPath(); ctx.arc(8, -21, spark, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(8, -21, spark * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = urg ? '#fb7185' : '#fde047'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(tn.fuse / TNT_FUSE, 0, 1)); ctx.stroke();
    ctx.restore();
  }

  function drawHero(now, g) {
    const p = g.player; if (!p) return;
    const flip = p.facing === 'left' ? -1 : 1;
    if (p.invuln > 0 && Math.floor(now / 65) % 2 === 0) {
      ctx.save(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)'; ctx.lineWidth = 2.2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(p.x, p.y, 23, now / 240, now / 240 + Math.PI * 2); ctx.stroke(); ctx.restore(); return;
    }
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(2, 4, 10, 0.28)'; ctx.beginPath(); ctx.ellipse(0, 15, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
    if (p.invuln > 0) { ctx.save(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)'; ctx.lineWidth = 2.2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(0, 0, 23, now / 240, now / 240 + Math.PI * 2); ctx.stroke(); ctx.restore(); }
    // spinning rotor above the backpack
    ctx.save(); ctx.translate(0, -17); ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(0, 0, 14, 3.2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.rotate(now / 28); ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(15, 0); ctx.stroke(); ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(0, 0, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-6, -7); ctx.lineTo(-6, -16); ctx.stroke();
    ctx.scale(flip, 1);
    // prop-pack on the back
    ctx.fillStyle = '#475569'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.8; rr(-15, -7, 8, 16, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(-11, 1, 2, 0, Math.PI * 2); ctx.fill();
    // legs/boots
    ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 4.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-3, 8); ctx.lineTo(-4, 13); ctx.moveTo(4, 8); ctx.lineTo(5, 13); ctx.stroke();
    ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.ellipse(-4, 14, 3.6, 2.2, 0, 0, Math.PI * 2); ctx.ellipse(5, 14, 3.6, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    // torso
    const body = ctx.createLinearGradient(0, -5, 0, 11); body.addColorStop(0, '#fb923c'); body.addColorStop(0.5, '#f97316'); body.addColorStop(1, '#c2410c');
    ctx.fillStyle = body; ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2; rr(-7, -5, 14, 15, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef3c7'; rr(-7, 4, 14, 2.4, 1.2); ctx.fill();
    ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(6, 4, 1.8, 0, Math.PI * 2); ctx.fill();
    // arm holding the helmet laser
    ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 4.6; ctx.beginPath(); ctx.moveTo(5, -1); ctx.lineTo(12, 2); ctx.stroke(); ctx.fillStyle = '#fde68a'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(13, 2.5, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // helmet
    const helm = ctx.createRadialGradient(-2, -12, 1, 0, -9, 12); helm.addColorStop(0, '#fff7ed'); helm.addColorStop(0.6, '#fde68a'); helm.addColorStop(1, '#d97706');
    ctx.fillStyle = helm; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -9, 7.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, -9, 7.6, Math.PI * 1.12, Math.PI * 1.88); ctx.lineTo(0, -11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0ea5e9'; ctx.strokeStyle = '#0c4a6e'; ctx.lineWidth = 1.4; rr(1, -11.5, 7.2, 4.6, 2.2); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255, 255, 255, 0.75)'; rr(2.6, -10.8, 2.8, 1.4, 0.7); ctx.fill();
    ctx.fillStyle = '#fde68a'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(-1, -3.5, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawBeamsAndExplosions(now, g) {
    // live laser beams (core keeps each beam for 0.1s)
    g.beams.forEach((b) => {
      const a = clamp(b.life / b.maxLife, 0, 1);
      ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.8); ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.38)'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
      ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
      ctx.strokeStyle = '#fef9c3'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
      ctx.fillStyle = '#fff7ed'; starPath(b.x2, b.y2, 7 + (1 - a) * 4, 2.6, 4, now / 90); ctx.fill();
      ctx.restore();
    });
    g.explosions.forEach((ex) => {
      const a = clamp(ex.life / ex.maxLife, 0, 1), prog = 1 - a, r = 18 + prog * (TNT_RADIUS + 8);
      ctx.save();
      const rg = ctx.createRadialGradient(ex.x, ex.y, 2, ex.x, ex.y, r); rg.addColorStop(0, `rgba(255, 251, 235, ${0.95 * a})`); rg.addColorStop(0.35, `rgba(253, 224, 71, ${0.8 * a})`); rg.addColorStop(0.68, `rgba(251, 113, 60, ${0.55 * a})`); rg.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(ex.x, ex.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(255, 247, 237, ${a * 0.85})`; ctx.lineWidth = 2 + prog * 3; ctx.beginPath(); ctx.arc(ex.x, ex.y, r * 0.9, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 5; i += 1) { const ang = (i / 5) * Math.PI * 2 + ex.x * 0.013, pr = r * (0.45 + 0.16 * (i % 2)); ctx.fillStyle = `rgba(71, 85, 105, ${0.32 * a})`; ctx.beginPath(); ctx.arc(ex.x + Math.cos(ang) * pr, ex.y + Math.sin(ang) * pr - prog * 9, 5 + prog * 7, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); starPath(0, 0, p.size * 2.2, p.size, 4, 0); ctx.fill(); } else if (p.heart) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); heartPath(0, 0, p.size); ctx.fill(); } else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); } ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 24px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 4, 10, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#0f172a'); header.addColorStop(0.55, '#334155'); header.addColorStop(1, '#1e293b');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.85)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff7ed'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('heroe.logo'), 24, 22);
    ctx.fillStyle = 'rgba(253, 186, 116, 0.88)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('heroe.logoSub'), 25, 43);
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('heroe.headerRoom'), { stage: g.stage, max: g.maxStage }), W - 26, 13);
    ctx.fillStyle = '#fecaca'; ctx.fillText(format(t('heroe.headerLives'), { lives: g.lives }), W - 26, 27);
    ctx.fillStyle = '#fdba74'; ctx.fillText(format(t('heroe.headerTnt'), { tnt: g.tntSticks }), W - 26, 41);
    const bx = 246, bw = W - 176 - bx, by = 40, bh = 9, ratio = clamp(g.power / POWER_MAX, 0, 1), pct = Math.round(g.power);
    ctx.textAlign = 'left'; ctx.fillStyle = g.miner.rescued ? '#86efac' : 'rgba(253, 186, 116, 0.9)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(g.miner.rescued ? t('heroe.headerRescued') : format(t('heroe.headerPower'), { power: pct }), bx, 29);
    rr(bx, by, bw, bh, 4.5); ctx.fillStyle = 'rgba(255, 247, 237, 0.14)'; ctx.fill();
    if (ratio > 0) { rr(bx, by, Math.max(5, bw * ratio), bh, 4.5); const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, ratio > 0.3 ? '#34d399' : '#f87171'); pg.addColorStop(1, ratio > 0.3 ? '#fde047' : '#fb923c'); ctx.fillStyle = pg; ctx.fill(); }
    // miner helmet marker beside the bar
    ctx.fillStyle = g.miner.rescued ? '#86efac' : '#fbbf24'; ctx.beginPath(); ctx.arc(bx + bw + 12, by + bh / 2, 6, Math.PI, Math.PI * 2); ctx.lineTo(bx + bw + 18, by + bh / 2 + 3); ctx.lineTo(bx + bw + 6, by + bh / 2 + 3); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(bx + bw + 12, by + bh / 2 - 4, 1.8, 0, Math.PI * 2); ctx.fill();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 570, height = 86, x = (W - width) / 2, y = 268;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(20, 14, 28, 0.95)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.92)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fff7ed'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59);
    ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now, g);
    if (g.tiles) for (let r = 0; r < ROWS; r += 1) for (let c = 0; c < COLS; c += 1) drawTile(g.tiles[r] && g.tiles[r][c], c, r, now, g);
    if (g.exit) drawExit(now, g);
    if (g.miner) drawMiner(now, g);
    drawTnt(now, g);
    if (g.creatures) drawBats(now, g);
    if (g.player) drawHero(now, g);
    drawBeamsAndExplosions(now, g);
    drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('heroe.readyStatus');
    if (g.phase === 'won') return t('heroe.wonStatus');
    if (g.phase === 'lost') return t('heroe.lostStatus');
    const values = { stage: g.stage, max: g.maxStage, name: roomName(g), power: Math.round(g.power) };
    return g.miner.rescued ? format(t('heroe.rescuedStatus'), values) : format(t('heroe.playingStatus'), values);
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); stageEl.textContent = `${g.stage} / ${g.maxStage}`; tntEl.textContent = String(g.tntSticks); powerEl.textContent = `${Math.round(g.power)}%`; roomEl.textContent = roomName(g); minerEl.textContent = g.miner && g.miner.rescued ? t('heroe.minerRescued') : t('heroe.minerTrapped');
    bestEl.textContent = state.best === null ? t('heroe.bestNone') : format(t('heroe.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const g = state.game, playing = g.phase === 'playing', now = performance.now(), dirs = activeDirSet();
    [dirButtons.up, dirButtons.down, dirButtons.left, dirButtons.right, tntButton, laserButton].forEach((b) => { if (b) b.disabled = !playing; });
    Object.keys(dirButtons).forEach((key) => { if (dirButtons[key]) dirButtons[key].classList.toggle('is-active', dirs.has(key)); });
    if (laserButton) laserButton.classList.toggle('is-active', fireActive());
    if (tntButton) tntButton.classList.toggle('is-active', now < state.tntActiveUntil);
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('heroe.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('heroe.readyTitle'); journeyText.textContent = t('heroe.readyText'); journeyNext.textContent = t('heroe.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('heroe.readyTitle'); journeyText.textContent = t('heroe.readyText'); journeyNext.textContent = t('heroe.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('heroe.wonTitle'); journeyText.textContent = format(t('heroe.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('heroe.playAgain'); }
    else { journeyTitle.textContent = t('heroe.lostTitle'); journeyText.textContent = format(t('heroe.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('heroe.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); updateButtonStates(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, opts) {
    const o = opts || {};
    for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift === undefined ? 25 : o.lift), life: (o.life || 0.7) * (0.5 + Math.random() * 0.6), maxLife: o.life || 0.7, color, size: (o.size || 2.6) * (0.6 + Math.random()), star: !!o.star, heart: !!o.heart, rot: Math.random() * Math.PI }); }
  }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 96, W - 96), y: clamp(y, HEADER_H + 28, H - 28), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleTntPlace(e) {
    ring(e.x, e.y, 'rgba(251, 146, 60, ALPHA)', 0.4); burst(e.x, e.y, '#fde047', 8, 95, { lift: 12, size: 2 });
    popup(e.x, e.y - 26, t('heroe.tntPopup'), '#fecaca', false, 0.75);
  }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'laser') {
        if (event.hit !== 'none') { burst(event.x2, event.y2, '#fef3c7', 5, 95, { lift: 10, size: 1.9 }); }
      }
      else if (event.type === 'brickHit') { burst(event.x, event.y, '#fdba74', 8, 110, { lift: 12, size: 2.2 }); ring(event.x, event.y, 'rgba(253, 186, 116, ALPHA)', 0.28); state.shakeUntil = Math.max(state.shakeUntil, now + 45); }
      else if (event.type === 'brickBreak') { burst(event.x, event.y, '#fb923c', 16, 175, { lift: 22, size: 2.6 }); burst(event.x, event.y, '#fde68a', 8, 125, { lift: 14, size: 2.2 }); ring(event.x, event.y, 'rgba(253, 186, 116, ALPHA)', 0.4); popup(event.x, event.y - 22, format(t('heroe.wallPopup'), { points: event.points }), '#fdba74', false, 0.75); state.shakeUntil = Math.max(state.shakeUntil, now + 90); }
      else if (event.type === 'creatureKO') { burst(event.x, event.y, '#c084fc', 20, 185, { star: true, size: 2.8 }); burst(event.x, event.y, '#fde047', 10, 130, { star: true, size: 2.2 }); ring(event.x, event.y, 'rgba(192, 132, 252, ALPHA)', 0.5); popup(event.x, event.y - 26, format(t('heroe.creaturePopup'), { points: event.points }), '#e9d5ff', false, 0.9); }
      else if (event.type === 'tntExplode') {
        burst(event.x, event.y, '#fde047', 30, 250, { lift: 34, size: 3 }); burst(event.x, event.y, '#fb923c', 24, 200, { lift: 26, size: 2.8 }); burst(event.x, event.y, '#ef4444', 14, 150, { lift: 16, size: 2.4 });
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.62); if (event.points > 0) popup(event.x, event.y - 34, format(t('heroe.pointsPopup'), { points: event.points }), '#fef08a', false, 1.0);
        state.flashUntil = Math.max(state.flashUntil, now + 130); state.flashColor = 'rgba(254, 240, 138, 0.28)'; state.shakeUntil = Math.max(state.shakeUntil, now + 280);
      }
      else if (event.type === 'rescue') {
        burst(event.x, event.y, '#fde047', 26, 210, { star: true, size: 2.9 }); burst(event.x, event.y, '#fb7185', 16, 165, { heart: true, size: 3.4 }); burst(event.x, event.y, '#86efac', 12, 130, { star: true, size: 2.4 });
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.65); popup(event.x, event.y - 32, format(t('heroe.rescuePopup'), { points: event.points }), '#fef08a', true, 1.25);
        state.banner = { title: t('heroe.rescueBanner'), sub: t('heroe.rescueBannerSub'), until: now + 1750 }; state.flashUntil = now + 130; state.flashColor = 'rgba(134, 239, 172, 0.2)';
      }
      else if (event.type === 'hit') {
        const key = event.reason === 'lava' ? 'heroe.hitLavaPopup' : event.reason === 'creature' ? 'heroe.hitCreaturePopup' : event.reason === 'tnt' ? 'heroe.hitTntPopup' : 'heroe.hitPowerPopup';
        burst(event.x || event.x === 0 ? event.x : g.player.x, event.y || event.y === 0 ? event.y : g.player.y, '#fb7185', 26, 210); burst(Math.max(90, Math.min(W - 90, event.x || 0)), event.y || 300, '#fde68a', 12, 150);
        ring(Math.max(90, Math.min(W - 90, event.x || 0)), event.y || 300, 'rgba(251, 113, 133, ALPHA)', 0.55); popup(W / 2, 300, t(key), '#fecaca', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300; clearInputState();
      }
      else if (event.type === 'respawn') { burst(event.x, event.y, '#bae6fd', 10, 90, { lift: 10 }); ring(event.x, event.y, 'rgba(147, 197, 253, ALPHA)', 0.55); }
      else if (event.type === 'stageClear') { burst(W / 2, 300, '#fde047', 30, 240, { star: true, size: 2.8 }); burst(W / 2, 300, '#fb923c', 18, 190, { star: true, size: 2.4 }); popup(W / 2, 194, format(t('heroe.stageClearPopup'), { stage: event.stage, bonus: event.bonus }), '#fef08a', true, 1.25); clearInputState(); }
      else if (event.type === 'stageStart') { state.banner = { title: format(t('heroe.stageBanner'), { stage: event.stage, name: roomName(g) }), sub: t('heroe.stageBannerSub'), until: now + 1500 }; state.logLang = null; state.logLength = -1; renderLog(); clearInputState(); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 300, '#fde047', 50, 260, { star: true, size: 2.8 }); burst(W / 2, 300, '#fb923c', 30, 210, { star: true, size: 2.6 }); state.banner = { title: t('heroe.wonBanner'), sub: format(t('heroe.wonBannerSub'), { bonus: event.bonus }), until: now + 1950 }; }
        else { state.banner = { title: t('heroe.lostBanner'), sub: format(t('heroe.lostBannerSub'), { score: event.score }), until: now + 1600 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function pressTnt() {
    const g = state.game; if (g.phase !== 'playing') return false;
    const r = Core.placeTnt(g);
    if (r) { state.tntActiveUntil = performance.now() + 200; handleTntPlace(r); updateButtonStates(); return true; }
    updateButtonStates(); return false;
  }
  function clearInputState() {
    heldDirs.clear(); pointerDirs.clear(); laserKeys.clear(); pointerFiring.clear(); for (const d of ['left', 'right', 'up', 'down']) delete pulseUntil[d]; state.accumulator = 0; state.laserActiveUntil = 0;
    if (state.game && state.game.phase === 'playing') { Core.setMove(state.game, 0, 0); Core.setFire(state.game, false); }
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const vec = inputVector(); Core.setMove(g, vec.dx, vec.dy); Core.setFire(g, fireActive());
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev); state.accumulator -= FIXED_STEP; steps += 1; }
      if (steps >= 12 || state.game.phase !== 'playing') state.accumulator = 0;
      updateButtonStates();
    } else state.accumulator = 0;
    state.hudTimer += delta;
    if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); updateButtonStates(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInputState();
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.tntActiveUntil = 0; state.laserActiveUntil = 0;
    state.banner = { title: t('heroe.bannerTitle'), sub: t('heroe.bannerSub'), until: performance.now() + 1400 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = keyName(raw);
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); heldDirs.add(dir); return; }
    if (isLaserKey(raw)) { event.preventDefault(); laserKeys.add(key === ' ' ? 'Space' : key); return; }
    if (isTntKey(raw)) { event.preventDefault(); if (!event.repeat) pressTnt(); }
  });
  document.addEventListener('keyup', (event) => {
    const raw = event.key, key = keyName(raw);
    const dir = dirFromKey(raw); if (dir) heldDirs.delete(dir);
    if (isLaserKey(raw)) laserKeys.delete(key === ' ' ? 'Space' : key);
    updateButtonStates();
  });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindDirButton(btn, dir) {
    if (!btn) return;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerDirs.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); updateButtonStates(); });
    const release = (event) => { if (pointerDirs.delete(event.pointerId)) updateButtonStates(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { pulseUntil[dir] = performance.now() + 280; updateButtonStates(); } });
  }
  Object.keys(dirButtons).forEach((key) => bindDirButton(dirButtons[key], key));
  if (laserButton) {
    laserButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { laserButton.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerFiring.add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtonStates(); });
    const release = (event) => { if (pointerFiring.delete(event.pointerId)) updateButtonStates(); };
    laserButton.addEventListener('pointerup', release); laserButton.addEventListener('pointercancel', release); laserButton.addEventListener('lostpointercapture', release);
    laserButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.laserActiveUntil = performance.now() + 260; updateButtonStates(); } });
  }
  if (tntButton) {
    tntButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase === 'playing') { pressTnt(); canvas.focus({ preventScroll: true }); } updateButtonStates(); });
    tntButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressTnt(); });
  }
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.HeroGame = { getState: () => state.game, getBest: () => state.best };
})();
