(function () {
  const Core = window.OilWellCore;
  if (!Core) return;
  const canvas = document.getElementById('oilswell-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('oilswell-journey'), journeyTitle = $('oilswell-journey-title'), journeyText = $('oilswell-journey-text'), journeyNext = $('oilswell-journey-next');
  const logEl = $('oilswell-log'), statusDot = $('oilswell-status-dot'), statusText = $('oilswell-status-text');
  const scoreEl = $('oilswell-score'), livesEl = $('oilswell-lives'), stageEl = $('oilswell-stage'), oilEl = $('oilswell-oil'), fieldEl = $('oilswell-field'), bestEl = $('oilswell-best');
  const newButton = $('oilswell-new'), retractButton = $('oilswell-retract');
  const dirButtons = { up: $('oilswell-up'), down: $('oilswell-down'), left: $('oilswell-left'), right: $('oilswell-right') };
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, CELL = Core.CELL, GRID_X = Core.GRID_X, GRID_Y = Core.GRID_Y, COLS = Core.COLS, ROWS = Core.ROWS;
  const FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-oils-well-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastPointerAt: 0, pulseDir: null, pulseDirUntil: 0, retractPulseUntil: 0
  };
  const heldDirs = [], pointerDirs = new Map(), retractKeys = new Set(), retractPointers = new Set();
  const PALETTES = {
    1: { skyTop: '#38bdf8', skyLow: '#bae6fd', orb: '#fef9c3', hillFar: '#86efac', hillNear: '#22c55e', grassTop: '#4ade80', grassLow: '#15803d', rockTop: '#92400e', rockMid: '#6b3410', rockDark: '#3b1d0a', tunnel: '#231209', tunnelShade: 'rgba(255, 214, 150, 0.08)', depth: 'rgba(254, 243, 199, 0.55)', pipeMain: '#94a3b8', accent: '#fbbf24', glow: 'rgba(251, 191, 36, 0.42)' },
    2: { skyTop: '#fb923c', skyLow: '#fde68a', orb: '#fff7ed', hillFar: '#fdba74', hillNear: '#c2410c', grassTop: '#f59e0b', grassLow: '#b45309', rockTop: '#b45309', rockMid: '#7c2d12', rockDark: '#3f1d0c', tunnel: '#281007', tunnelShade: 'rgba(253, 186, 116, 0.09)', depth: 'rgba(254, 215, 170, 0.55)', pipeMain: '#cbd5e1', accent: '#fb923c', glow: 'rgba(251, 146, 60, 0.42)' },
    3: { skyTop: '#0f172a', skyLow: '#312e81', orb: '#e0e7ff', hillFar: '#1e293b', hillNear: '#0f172a', grassTop: '#475569', grassLow: '#1e293b', rockTop: '#334155', rockMid: '#1e293b', rockDark: '#0b1120', tunnel: '#080d1a', tunnelShade: 'rgba(125, 211, 252, 0.07)', depth: 'rgba(191, 219, 254, 0.5)', pipeMain: '#94a3b8', accent: '#38bdf8', glow: 'rgba(56, 189, 248, 0.35)' }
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
  function fieldForStage(n) { return t(n === 1 ? 'oilswell.fieldBackyard' : n === 2 ? 'oilswell.fieldCopper' : 'oilswell.fieldDeep'); }
  function themeName(g) { return fieldForStage(g.stage); }
  function dirFromKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; if (k === 'ArrowUp' || k === 'w') return 'up'; if (k === 'ArrowDown' || k === 's') return 'down'; return null; }
  function activeDir() {
    if (pointerDirs.size) { let last = null; for (const v of pointerDirs.values()) last = v; return last; }
    if (heldDirs.length) return heldDirs[heldDirs.length - 1];
    if (state.pulseDir && performance.now() < state.pulseDirUntil) return state.pulseDir;
    return null;
  }
  function activeRetract() { return retractKeys.size > 0 || retractPointers.size > 0 || performance.now() < state.retractPulseUntil; }

  function drawSurface(now, g, pal) {
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, 112);
    sky.addColorStop(0, pal.skyTop); sky.addColorStop(1, pal.skyLow);
    ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, 54);
    if (g.stage === 3) {
      for (let i = 0; i < 24; i += 1) { const sx = (i * 137.3 + 23) % W, sy = HEADER_H + 4 + ((i * 19.7) % 38); const a = 0.3 + 0.5 * Math.abs(Math.sin(now / 800 + i * 1.6)); ctx.fillStyle = `rgba(224, 231, 255, ${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(sx, sy, i % 6 === 0 ? 1.6 : 0.9, 0, Math.PI * 2); ctx.fill(); }
    }
    const ox = 596, oy = 82, halo = ctx.createRadialGradient(ox, oy, 4, ox, oy, 48);
    halo.addColorStop(0, g.stage === 3 ? 'rgba(191, 219, 254, 0.45)' : 'rgba(254, 240, 138, 0.55)'); halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(ox, oy, 48, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.orb; ctx.beginPath(); ctx.arc(ox, oy, g.stage === 3 ? 14 : 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.hillFar;
    ctx.beginPath(); ctx.ellipse(120, 108, 150, 28, 0, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.ellipse(630, 108, 180, 34, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = pal.hillNear;
    ctx.beginPath(); ctx.ellipse(360, 112, 260, 22, 0, Math.PI, 0); ctx.fill();
    const ground = ctx.createLinearGradient(0, 102, 0, 112);
    ground.addColorStop(0, pal.grassTop); ground.addColorStop(1, pal.grassLow);
    ctx.fillStyle = ground; ctx.fillRect(0, 102, W, 10);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)'; ctx.fillRect(0, 102, W, 2);
    for (let i = 0; i < 14; i += 1) { const gx = 18 + i * 54; ctx.strokeStyle = pal.grassLow; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(gx, 102); ctx.lineTo(gx - 2, 98); ctx.moveTo(gx, 102); ctx.lineTo(gx + 3, 98); ctx.stroke(); }
    // storage tank and barrel
    ctx.fillStyle = '#475569'; rr(472, 82, 46, 26, 6); ctx.fill();
    ctx.fillStyle = '#64748b'; rr(472, 82, 46, 8, 5); ctx.fill();
    ctx.fillStyle = '#cbd5e1'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('OIL', 495, 99);
    ctx.fillStyle = '#b45309'; rr(214, 88, 18, 20, 4); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.24)'; ctx.fillRect(214, 94, 18, 2); ctx.fillRect(214, 101, 18, 2);
    ctx.fillStyle = '#f59e0b'; rr(238, 94, 14, 14, 3); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(238, 99, 14, 2);
    // derrick
    const rx = 360;
    ctx.fillStyle = '#334155'; rr(rx - 48, 100, 96, 12, 3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(rx - 44, 101, 88, 2);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(rx - 32, 100); ctx.lineTo(rx - 12, 64); ctx.moveTo(rx + 32, 100); ctx.lineTo(rx + 12, 64); ctx.stroke();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(rx - 27, 92); ctx.lineTo(rx + 20, 78); ctx.moveTo(rx + 27, 92); ctx.lineTo(rx - 20, 78); ctx.moveTo(rx - 20, 78); ctx.lineTo(rx + 15, 66); ctx.moveTo(rx + 20, 78); ctx.lineTo(rx - 15, 66); ctx.stroke();
    ctx.fillStyle = pal.accent; rr(rx - 22, 58, 44, 7, 2); ctx.fill();
    ctx.fillStyle = '#78350f'; rr(rx - 16, 64, 32, 5, 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(rx, 71, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(rx, 71, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(rx + 28, 60, 2.6, 0, Math.PI * 2); ctx.fill();
  }

  function drawRock(now, g, pal) {
    const rg = ctx.createLinearGradient(0, 112, 0, H);
    rg.addColorStop(0, pal.rockTop); rg.addColorStop(0.45, pal.rockMid); rg.addColorStop(1, pal.rockDark);
    ctx.fillStyle = rg; ctx.fillRect(0, 112, W, H - 112);
    for (let i = 0; i < 9; i += 1) {
      const y = 136 + i * 57; ctx.strokeStyle = i % 2 ? 'rgba(0, 0, 0, 0.16)' : 'rgba(255, 255, 255, 0.05)'; ctx.lineWidth = 2 + (i % 3);
      ctx.beginPath();
      for (let x = -12; x <= W + 12; x += 28) { const yy = y + Math.sin((x + i * 97) / 88) * 6 + Math.sin((x + i * 31) / 37) * 2; if (x === -12) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
      ctx.stroke();
    }
    for (let i = 0; i < 90; i += 1) {
      const x = (i * 137.3 + 29) % W, y = 116 + ((i * 83.7) % (H - 120)), r = 1 + (i % 3) * 0.8;
      ctx.fillStyle = i % 4 === 0 ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.14)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(8, 12, 16, 0.6)'; ctx.lineWidth = 4;
    rr(GRID_X - 6, GRID_Y - 6, COLS * CELL + 12, ROWS * CELL + 12, 12); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)'; ctx.lineWidth = 2;
    rr(GRID_X - 4, GRID_Y - 4, COLS * CELL + 8, ROWS * CELL + 8, 10); ctx.stroke();
  }

  function drawTunnels(now, g, pal) {
    ctx.fillStyle = pal.tunnel;
    for (let r = 1; r < ROWS; r += 2) {
      for (const c of g.def.shafts[r] || []) ctx.fillRect(Core.cellX(c) - CELL * 0.37, Core.cellY(r) - CELL, CELL * 0.74, CELL * 2);
    }
    for (let r = 0; r < ROWS; r += 2) { rr(GRID_X + 2, Core.cellY(r) - CELL * 0.37, COLS * CELL - 4, CELL * 0.74, 15); ctx.fill(); }
    // soft inner edges and depth marks
    for (let r = 0; r < ROWS; r += 2) {
      const top = Core.cellY(r) - CELL * 0.37, bot = Core.cellY(r) + CELL * 0.37;
      const hg = ctx.createLinearGradient(0, top, 0, top + 14); hg.addColorStop(0, 'rgba(0, 0, 0, 0.35)'); hg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = hg; rr(GRID_X + 3, top, COLS * CELL - 6, 14, 12); ctx.fill();
      ctx.fillStyle = pal.tunnelShade; ctx.fillRect(GRID_X + 10, bot - 5, COLS * CELL - 20, 2.5);
      ctx.fillStyle = pal.depth; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${r * 10}m`, 21, Core.cellY(r));
      ctx.strokeStyle = pal.depth; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(34, Core.cellY(r)); ctx.lineTo(42, Core.cellY(r)); ctx.stroke();
    }
    for (let r = 1; r < ROWS; r += 2) {
      for (const c of g.def.shafts[r] || []) {
        const x = Core.cellX(c);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'; ctx.fillRect(x + CELL * 0.37 - 5, Core.cellY(r) - CELL, 5, CELL * 2);
        ctx.fillStyle = pal.tunnelShade; ctx.fillRect(x - CELL * 0.37, Core.cellY(r) - CELL, 2.5, CELL * 2);
      }
    }
    // faint drill guides on horizontal tunnels
    ctx.save(); ctx.setLineDash([2, 12]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
    for (let r = 0; r < ROWS; r += 2) { ctx.beginPath(); ctx.moveTo(GRID_X + 16, Core.cellY(r) + 12); ctx.lineTo(GRID_X + COLS * CELL - 16, Core.cellY(r) + 12); ctx.stroke(); }
    ctx.restore();
  }

  function drawPellets(now, g, pal) {
    for (const p of g.pellets) {
      if (p.taken) continue;
      const x = Core.cellX(p.c), y = Core.cellY(p.r) + Math.sin(now / 280 + p.id * 1.7) * 2;
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 21);
      glow.addColorStop(0, pal.glow); glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 21, 0, Math.PI * 2); ctx.fill();
      const og = ctx.createRadialGradient(x - 3, y - 4, 1, x, y, 11);
      og.addColorStop(0, '#fef9c3'); og.addColorStop(0.4, '#fbbf24'); og.addColorStop(1, '#b45309');
      ctx.fillStyle = og; ctx.strokeStyle = 'rgba(120, 53, 15, 0.85)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(x, y, 9.5, 8.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'; ctx.beginPath(); ctx.ellipse(x - 3.4, y - 3.4, 3.1, 2, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.85)'; ctx.beginPath(); ctx.arc(x + 4.5, y + 3.2, 1.3, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawMines(now, g, pal) {
    for (const m of g.mines) {
      const x = Core.cellX(m.c), y = Core.cellY(m.r);
      if (!m.armed) { ctx.fillStyle = 'rgba(2, 6, 12, 0.55)'; ctx.beginPath(); ctx.ellipse(x, y + 5, 15, 6, 0, 0, Math.PI * 2); ctx.fill(); continue; }
      const pulse = 0.55 + 0.45 * Math.abs(Math.sin(now / 180 + m.id));
      const glow = ctx.createRadialGradient(x, y, 3, x, y, 26);
      glow.addColorStop(0, `rgba(248, 113, 113, ${(0.36 * pulse).toFixed(3)})`); glow.addColorStop(1, 'rgba(248, 113, 113, 0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(x, y); ctx.rotate(now / 900 + m.id);
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let i = 0; i < 8; i += 1) { const a = (i * Math.PI) / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); ctx.stroke(); }
      ctx.restore();
      const mg = ctx.createRadialGradient(x - 4, y - 4, 1, x, y, 12);
      mg.addColorStop(0, '#94a3b8'); mg.addColorStop(0.5, '#475569'); mg.addColorStop(1, '#1e293b');
      ctx.fillStyle = mg; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(x, y, 10.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = `rgba(248, 113, 113, ${pulse.toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'; ctx.beginPath(); ctx.arc(x - 3.6, y - 3.6, 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawPipeline(now, g, pal) {
    const pts = [{ x: Core.cellX(Core.START_COL), y: 92 }];
    for (const p of g.path) pts.push({ x: Core.cellX(p.c), y: Core.cellY(p.r) });
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i], b = pts[i + 1];
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = pal.pipeMain; ctx.lineWidth = 6.5; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.save(); ctx.setLineDash([5, 7]); ctx.lineDashOffset = -mod(now / 35, 12); ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x, a.y - 1); ctx.lineTo(b.x, b.y - 1); ctx.stroke(); ctx.restore();
    }
    for (let i = 1; i < g.path.length - 1; i += 1) {
      const p = g.path[i], x = Core.cellX(p.c), y = Core.cellY(p.r);
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawOozies(now, g) {
    for (const o of g.oozies) {
      if (!o.active) continue;
      const x = Core.cellX(o.x), y = Core.cellY(o.row) + Math.sin(now / 150 + o.id * 1.9) * 1.8;
      const squash = 1 + Math.sin(now / 130 + o.id) * 0.07;
      ctx.fillStyle = 'rgba(2, 6, 12, 0.35)'; ctx.beginPath(); ctx.ellipse(x, y + 10, 14, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      const bg = ctx.createRadialGradient(x - 4, y - 5, 2, x, y, 17);
      bg.addColorStop(0, '#d9f99d'); bg.addColorStop(0.45, '#4ade80'); bg.addColorStop(1, '#15803d');
      ctx.fillStyle = bg; ctx.strokeStyle = '#14532d'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y - 1, 14 / squash, 12.5 * squash, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'; ctx.beginPath(); ctx.ellipse(x - 5, y - 7, 4, 2.4, -0.4, 0, Math.PI * 2); ctx.fill();
      // googly eyes look toward travel direction
      const ex = o.dir * 2.1;
      for (const ox of [-5.5, 5.5]) {
        ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(x + ox, y - 3, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(x + ox + ex, y - 2.6, 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#14532d'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y + 2.5, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      for (let i = 0; i < 2; i += 1) { const bx = x - 15 - i * 5 + Math.sin(now / 260 + i * 2 + o.id) * 2, by = y - 4 - i * 7 - mod(now / 22 + i * 18, 12); ctx.fillStyle = `rgba(134, 239, 172, ${(0.5 - i * 0.18).toFixed(2)})`; ctx.beginPath(); ctx.arc(bx, by, 2.4 - i * 0.6, 0, Math.PI * 2); ctx.fill(); }
    }
  }

  function drawDrill(now, g, pal) {
    const h = g.head, x = Core.cellX(h.c), y = Core.cellY(h.r);
    let dr = 1, dc = 0;
    if (g.path.length >= 2) { const prev = g.path[g.path.length - 2]; dr = h.r - prev.r; dc = h.c - prev.c; }
    const angle = dc === 1 ? 0 : dc === -1 ? Math.PI : dr === 1 ? Math.PI / 2 : -Math.PI / 2;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 30);
    glow.addColorStop(0, pal.glow); glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(x, y);
    if (g.retract && g.path.length > 1) { ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)'; ctx.lineWidth = 2; for (let i = 0; i < 3; i += 1) { const a = now / 45 + i * 2.1; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20); ctx.lineTo(Math.cos(a) * 28, Math.sin(a) * 28); ctx.stroke(); } }
    ctx.rotate(angle);
    // drill cone
    const cg = ctx.createLinearGradient(8, 0, 24, 0);
    cg.addColorStop(0, '#fbbf24'); cg.addColorStop(0.5, '#f59e0b'); cg.addColorStop(1, '#fef3c7');
    ctx.fillStyle = cg; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(7, -8); ctx.lineTo(24, 0); ctx.lineTo(7, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.75)'; ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i += 1) { const off = mod(now / 60 + i, 3); const tx = 9 + off * 4.5; ctx.beginPath(); ctx.moveTo(tx, -5.2 + off * 1.2); ctx.lineTo(tx + 3, 4.8 - off * 1.2); ctx.stroke(); }
    // spinning gear collar
    ctx.save(); ctx.rotate(now / 220);
    ctx.fillStyle = '#1e293b';
    for (let i = 0; i < 10; i += 1) { const a = (i * Math.PI) / 5; ctx.save(); ctx.rotate(a); rr(12, -2.6, 5, 5.2, 1.5); ctx.fill(); ctx.restore(); }
    ctx.restore();
    const bg = ctx.createRadialGradient(-4, -5, 2, 0, 0, 15);
    bg.addColorStop(0, '#e2e8f0'); bg.addColorStop(0.55, '#64748b'); bg.addColorStop(1, '#1e293b');
    ctx.fillStyle = bg; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, 13.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = pal.accent; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, 6.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'; ctx.beginPath(); ctx.arc(-3.8, -4.2, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const a = Math.max(0, ring.life / ring.maxLife);
      ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5;
      ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color;
      if (p.star) {
        ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath();
        for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); }
        ctx.closePath(); ctx.fill();
      } else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
    state.popups.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fde68a';
      ctx.font = `${p.big ? '900 25px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore();
    });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#0f3d3e'); header.addColorStop(0.55, '#082f49'); header.addColorStop(1, '#0b1220');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.75)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('oilswell.logo'), 26, 21);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('oilswell.logoSub'), 27, 41);
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('oilswell.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 13);
    ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('oilswell.headerBits'), { lives: g.lives }), W - 26, 27);
    ctx.fillStyle = '#fcd34d'; ctx.fillText(format(t('oilswell.headerOil'), { found: g.collected, total: g.totalPellets }), W - 26, 41);
    const pct = Math.round(clamp(g.pressure / g.maxPressure, 0, 1) * 100), len = g.path.length - 1;
    ctx.textAlign = 'left'; ctx.fillStyle = g.pressure < 30 ? '#fca5a5' : 'rgba(254, 243, 199, 0.85)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('oilswell.headerPressure'), { pct, len, max: g.maxPipe }), 214, 31);
    const bx = 214, bw = W - 176 - bx, by = 40, bh = 7, ratio = clamp(g.pressure / g.maxPressure, 0, 1);
    rr(bx, by, bw, bh, 3.5); ctx.fillStyle = 'rgba(254, 243, 199, 0.16)'; ctx.fill();
    if (ratio > 0) {
      rr(bx, by, Math.max(5, bw * ratio), bh, 3.5);
      const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      if (g.pressure < 30) { pg.addColorStop(0, '#ef4444'); pg.addColorStop(1, '#fb923c'); } else { pg.addColorStop(0, '#f59e0b'); pg.addColorStop(1, '#fde047'); }
      ctx.fillStyle = pg; ctx.fill();
    }
    // pipe fill marker
    const pipeRatio = clamp(len / Math.max(1, g.maxPipe), 0, 1);
    ctx.fillStyle = len >= g.maxPipe ? '#fca5a5' : 'rgba(125, 211, 252, 0.8)';
    ctx.fillRect(bx + bw * pipeRatio - 1.2, by - 3, 2.4, bh + 6);
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 560, height = 82, x = (W - width) / 2, y = 236;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(8, 22, 30, 0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 30);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.92)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 57);
    ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game, pal = PALETTES[g.stage] || PALETTES[1];
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawSurface(now, g, pal); drawRock(now, g, pal); drawTunnels(now, g, pal); drawPellets(now, g, pal); drawMines(now, g, pal); drawPipeline(now, g, pal); drawOozies(now, g); drawDrill(now, g, pal); drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('oilswell.readyStatus');
    if (g.phase === 'won') return t('oilswell.wonStatus');
    if (g.phase === 'lost') return t('oilswell.lostStatus');
    if (g.collected >= g.totalPellets) return format(t('oilswell.returnStatus'), { stage: g.stage, max: g.maxStage, name: themeName(g) });
    return format(t('oilswell.playingStatus'), { stage: g.stage, max: g.maxStage, name: themeName(g), collected: g.collected, total: g.totalPellets });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); stageEl.textContent = `${g.stage} / ${g.maxStage}`; oilEl.textContent = `${g.collected} / ${g.totalPellets}`; fieldEl.textContent = themeName(g);
    bestEl.textContent = state.best === null ? t('oilswell.bestNone') : format(t('oilswell.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', dir = activeDir(), ret = activeRetract();
    [dirButtons.up, dirButtons.down, dirButtons.left, dirButtons.right, retractButton].forEach((b) => { if (b) b.disabled = !playing; });
    Object.keys(dirButtons).forEach((key) => { if (dirButtons[key]) dirButtons[key].classList.toggle('is-active', dir === key); });
    retractButton.classList.toggle('is-active', ret);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('oilswell.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('oilswell.readyTitle'); journeyText.textContent = t('oilswell.readyText'); journeyNext.textContent = t('oilswell.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('oilswell.readyTitle'); journeyText.textContent = t('oilswell.readyText'); journeyNext.textContent = t('oilswell.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('oilswell.wonTitle'); journeyText.textContent = format(t('oilswell.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('oilswell.playAgain'); }
    else { journeyTitle.textContent = t('oilswell.lostTitle'); journeyText.textContent = format(t('oilswell.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('oilswell.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0.3 + Math.random() * 0.4, maxLife: 0.7, color, size: 1.7 + Math.random() * 2.5, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 100, W - 100), y: clamp(y, HEADER_H + 28, H - 28), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function hitPopupKey(reason) { return reason === 'mine' ? 'oilswell.hitMinePopup' : reason === 'oozie' ? 'oilswell.hitOoziePopup' : 'oilswell.hitPressurePopup'; }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'step') burst(Core.cellX(event.c), Core.cellY(event.r) + 10, 'rgba(214, 180, 140, 0.75)', 3, 45);
      else if (event.type === 'retract') burst(Core.cellX(event.c), Core.cellY(event.r), 'rgba(203, 213, 225, 0.7)', 2, 40);
      else if (event.type === 'oil') { burst(event.x, event.y, '#fbbf24', 14, 140, true); burst(event.x, event.y, '#fef3c7', 6, 90); ring(event.x, event.y, 'rgba(251, 191, 36, ALPHA)', 0.4); popup(event.x, event.y - 16, `+${event.points}`, '#fef08a', false, 0.8); state.flashUntil = now + 60; state.flashColor = 'rgba(251, 191, 36, 0.1)'; }
      else if (event.type === 'dock') { ring(event.x, event.y - 20, 'rgba(125, 211, 252, ALPHA)', 0.5); popup(event.x, event.y - 44, t('oilswell.dockPopup'), '#bae6fd', false, 0.8); }
      else if (event.type === 'mine') { burst(event.x, event.y, '#fb923c', 20, 190); burst(event.x, event.y, '#f8fafc', 10, 150); ring(event.x, event.y, 'rgba(251, 146, 60, ALPHA)', 0.5); }
      else if (event.type === 'cut') { burst(event.x, event.y, '#4ade80', 16, 170); burst(event.x, event.y, '#cbd5e1', 8, 130); ring(event.x, event.y, 'rgba(74, 222, 128, ALPHA)', 0.5); }
      else if (event.type === 'eat') { burst(event.x, event.y, '#86efac', 16, 170); burst(event.x, event.y, '#fde047', 8, 120, true); ring(event.x, event.y, 'rgba(134, 239, 172, ALPHA)', 0.42); popup(event.x, event.y - 18, `+${event.points}`, '#bbf7d0', false, 0.9); }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 26, 210); burst(event.x, event.y, '#fde68a', 12, 150); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55); popup(Core.cellX(Core.START_COL), 300, t(hitPopupKey(event.reason)), '#fecaca', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300;
      }
      else if (event.type === 'respawn') ring(Core.cellX(Core.START_COL), Core.cellY(Core.START_ROW) - 20, 'rgba(125, 211, 252, ALPHA)', 0.55);
      else if (event.type === 'stageClear') { burst(W / 2, 320, '#fde047', 28, 230, true); burst(W / 2, 320, '#4ade80', 14, 180); popup(W / 2, 202, format(t('oilswell.stageClearPopup'), { stage: event.stage, bonus: event.bonus }), '#fef08a', true, 1.25); }
      else if (event.type === 'stageStart') { state.banner = { title: format(t('oilswell.stageBanner'), { stage: event.stage, name: fieldForStage(event.stage) }), sub: t('oilswell.stageBannerSub'), until: now + 1350 }; state.logLang = null; state.logLength = -1; renderLog(); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 320, '#fde047', 50, 260, true); burst(W / 2, 320, '#4ade80', 28, 210); state.banner = { title: t('oilswell.wonBanner'), sub: format(t('oilswell.wonBannerSub'), { bonus: event.bonus }), until: now + 1950 }; }
        else { state.banner = { title: t('oilswell.lostBanner'), sub: format(t('oilswell.lostBannerSub'), { score: event.score }), until: now + 1600 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() {
    heldDirs.length = 0; pointerDirs.clear(); retractKeys.clear(); retractPointers.clear(); state.pulseDir = null; state.pulseDirUntil = 0; state.retractPulseUntil = 0; state.accumulator = 0;
    if (state.game && state.game.phase === 'playing') { Core.setIntent(state.game, null); Core.setRetract(state.game, false); }
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      Core.setIntent(g, activeDir()); Core.setRetract(g, activeRetract());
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
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0;
    state.banner = { title: t('oilswell.bannerTitle'), sub: t('oilswell.bannerSub'), until: performance.now() + 1300 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); return; }
    if (key === ' ' || key === 'Spacebar') { if (target && target.closest && target.closest('button, a')) return; event.preventDefault(); retractKeys.add(' '); }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key);
    if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); }
    const raw = event.key; if (raw === ' ' || raw === 'Spacebar') retractKeys.delete(' ');
  });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindDirButton(btn, dir) {
    if (!btn) return;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerDirs.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); });
    const release = (event) => { pointerDirs.delete(event.pointerId); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseDir = dir; state.pulseDirUntil = performance.now() + 190; } });
  }
  Object.keys(dirButtons).forEach((key) => bindDirButton(dirButtons[key], key));
  retractButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { retractButton.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; retractPointers.add(event.pointerId); canvas.focus({ preventScroll: true }); });
  const releaseRetract = (event) => { retractPointers.delete(event.pointerId); };
  retractButton.addEventListener('pointerup', releaseRetract); retractButton.addEventListener('pointercancel', releaseRetract); retractButton.addEventListener('lostpointercapture', releaseRetract);
  retractButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') state.retractPulseUntil = performance.now() + 320; });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.OilWellGame = { getState: () => state.game, getBest: () => state.best };
})();
