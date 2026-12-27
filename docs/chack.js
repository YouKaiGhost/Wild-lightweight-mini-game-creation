(function () {
  const Core = window.ChackCore;
  if (!Core) return;
  const canvas = document.getElementById('chack-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('chack-journey'), journeyTitle = $('chack-journey-title'), journeyText = $('chack-journey-text'), journeyNext = $('chack-journey-next');
  const logEl = $('chack-log'), statusDot = $('chack-status-dot'), statusText = $('chack-status-text');
  const scoreEl = $('chack-score'), livesEl = $('chack-lives'), stageEl = $('chack-stage'), heartsEl = $('chack-hearts'), roomEl = $('chack-room'), perchEl = $('chack-perch'), bestEl = $('chack-best');
  const newButton = $('chack-new');
  const dirButtons = { left: $('chack-left'), right: $('chack-right') };
  const upButton = $('chack-up'), downButton = $('chack-down');
  const bombButtons = { left: $('chack-bomb-left'), right: $('chack-bomb-right') };
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, ROOM_X0 = Core.ROOM_X0, ROOM_X1 = Core.ROOM_X1, FLOOR_Y = Core.FLOOR_Y, CEILING_Y = Core.CEILING_Y;
  const GATE_X = Core.GATE_X, GATE_W = Core.GATE_W, GATE_H = Core.GATE_H, BLAST_RADIUS = Core.BLAST_RADIUS, MONSTA_RESPAWN = Core.MONSTA_RESPAWN;
  const FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-chack-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], blasts: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastPointerAt: 0, pulseDir: null, pulseDirUntil: 0, pulseClimbUntil: 0,
    bombActiveUntil: { left: 0, right: 0 }, dropFlashUntil: 0, climbPose: false
  };
  const heldDirs = [], pointerSteer = new Map(), pointerClimb = new Set(), heldClimbKeys = new Set();
  const MONSTA_COLORS = [
    { light: '#f9a8d4', base: '#ec4899', dark: '#831843' },
    { light: '#c4b5fd', base: '#8b5cf6', dark: '#4c1d95' },
    { light: '#86efac', base: '#22c55e', dark: '#14532d' },
    { light: '#fdba74', base: '#f97316', dark: '#7c2d12' }
  ];
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function heartPath(cx, cy, s) {
    ctx.beginPath(); ctx.moveTo(cx, cy + s * 0.9);
    ctx.bezierCurveTo(cx - s * 1.5, cy - s * 0.1, cx - s * 1.0, cy - s * 1.3, cx, cy - s * 0.5);
    ctx.bezierCurveTo(cx + s * 1.0, cy - s * 1.3, cx + s * 1.5, cy - s * 0.1, cx, cy + s * 0.9);
    ctx.closePath();
  }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function roomKey(n) { return n === 1 ? 'first' : n === 2 ? 'lanes' : 'hive'; }
  function roomName(g) { return t('chack.room' + roomKey(g.stage).charAt(0).toUpperCase() + roomKey(g.stage).slice(1)); }
  function perchKey(g) {
    const p = g.player;
    if (!p) return 'Floor';
    if (p.state === 'climb') return 'Climbing';
    if (p.state === 'drop') return 'Dropping';
    return p.surface === 'ceiling' ? 'Ceiling' : 'Floor';
  }
  function perchName(g) { return t('chack.perch' + perchKey(g)); }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function dirFromKey(raw) { const k = keyName(raw); if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function climbKey(raw) { const k = keyName(raw); return k === 'ArrowUp' || k === 'w' || k === ' '; }
  function dropKey(raw) { const k = keyName(raw); return k === 'ArrowDown' || k === 's'; }
  function bombSide(raw) { const k = keyName(raw); if (k === 'z' || k === 'j') return 'left'; if (k === 'x' || k === 'k' || k === 'c') return 'right'; return null; }
  function activeDir() {
    if (pointerSteer.size) { let last = null; for (const v of pointerSteer.values()) last = v; return last; }
    if (heldDirs.length) return heldDirs[heldDirs.length - 1];
    if (state.pulseDir && performance.now() < state.pulseDirUntil) return state.pulseDir;
    return null;
  }
  function climbActive() { return pointerClimb.size > 0 || heldClimbKeys.size > 0 || performance.now() < state.pulseClimbUntil; }

  function drawBackdrop(now, pal) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H); bg.addColorStop(0, '#082f3b'); bg.addColorStop(0.45, '#0f5b5c'); bg.addColorStop(1, '#115e59');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // upper atrium windows
    for (let i = 0; i < 5; i += 1) {
      const wx = 74 + i * 120, ww = 92, wy = 86, wb = 182, arch = 32, wx2 = wx + ww / 2;
      const sky = ctx.createLinearGradient(0, wy, 0, wb); sky.addColorStop(0, pal.skyA); sky.addColorStop(0.55, pal.skyB); sky.addColorStop(1, pal.skyC);
      ctx.save(); ctx.beginPath(); ctx.moveTo(wx, wb); ctx.lineTo(wx, wy + arch); ctx.quadraticCurveTo(wx, wy, wx2, wy); ctx.quadraticCurveTo(wx + ww, wy, wx + ww, wy + arch); ctx.lineTo(wx + ww, wb); ctx.closePath();
      ctx.fillStyle = sky; ctx.fill(); ctx.clip();
      // sun + cloud + skyline silhouette
      ctx.fillStyle = pal.sun; ctx.beginPath(); ctx.arc(wx + 58, 124, 17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)'; ctx.beginPath(); ctx.ellipse(wx + 28, 118, 18, 7, 0, 0, Math.PI * 2); ctx.ellipse(wx + 44, 112, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.hill; ctx.beginPath(); ctx.moveTo(wx, wb); ctx.lineTo(wx, 162); ctx.quadraticCurveTo(wx + 26, 142, wx + 52, 162); ctx.quadraticCurveTo(wx + 72, 150, wx + ww, 166); ctx.lineTo(wx + ww, wb); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(8, 47, 59, 0.5)'; ctx.fillRect(wx + 18, 158, 9, 24); ctx.fillRect(wx + 34, 148, 7, 34); ctx.fillRect(wx + 62, 154, 10, 28);
      // mullions
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(wx2, wy); ctx.lineTo(wx2, wb); ctx.moveTo(wx, 140); ctx.lineTo(wx + ww, 140); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = '#fcd34d'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(wx, wb); ctx.lineTo(wx, wy + arch); ctx.quadraticCurveTo(wx, wy, wx2, wy); ctx.quadraticCurveTo(wx + ww, wy, wx + ww, wy + arch); ctx.lineTo(wx + ww, wb); ctx.stroke();
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.65)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(wx, wb); ctx.lineTo(wx, wy + arch); ctx.quadraticCurveTo(wx, wy, wx2, wy); ctx.quadraticCurveTo(wx + ww, wy, wx + ww, wy + arch); ctx.lineTo(wx + ww, wb); ctx.stroke();
      // window sill
      ctx.fillStyle = '#b45309'; rr(wx - 6, wb - 2, ww + 12, 8, 3); ctx.fill();
      ctx.fillStyle = '#fde68a'; rr(wx - 4, wb - 2, ww + 8, 2.5, 1.2); ctx.fill();
    }
    // bunting under header
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.65)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(18, 64); ctx.quadraticCurveTo(W / 2, 82, W - 18, 64); ctx.stroke();
    const flagColors = ['#fb7185', '#fbbf24', '#34d399', '#60a5fa', '#f472b6'];
    for (let i = 0; i < 16; i += 1) {
      const u = (i + 0.5) / 16, fx = 18 + (W - 36) * u, curve = 64 + 4 * 18 * u * (1 - u) * 0.75;
      ctx.fillStyle = flagColors[i % flagColors.length]; ctx.beginPath(); ctx.moveTo(fx - 9, curve); ctx.lineTo(fx + 9, curve); ctx.lineTo(fx, curve + 15); ctx.closePath(); ctx.fill();
    }
    // main wall stripes + glow
    ctx.save(); ctx.beginPath(); ctx.rect(0, CEILING_Y, W, FLOOR_Y - CEILING_Y); ctx.clip();
    for (let x = 0; x < W; x += 48) { ctx.fillStyle = ((x / 48) % 2 === 0) ? 'rgba(255, 255, 255, 0.045)' : 'rgba(0, 0, 0, 0.055)'; ctx.fillRect(x, CEILING_Y, 48, FLOOR_Y - CEILING_Y); }
    const glow = ctx.createRadialGradient(W / 2, 382, 20, W / 2, 382, 300); glow.addColorStop(0, 'rgba(254, 240, 138, 0.16)'); glow.addColorStop(1, 'rgba(254, 240, 138, 0)'); ctx.fillStyle = glow; ctx.fillRect(0, CEILING_Y, W, FLOOR_Y - CEILING_Y);
    // frieze diamonds
    for (let x = 48; x <= W - 48; x += 78) { ctx.save(); ctx.translate(x, 236); ctx.rotate(Math.PI / 4); ctx.fillStyle = 'rgba(253, 224, 71, 0.14)'; ctx.fillRect(-5, -5, 10, 10); ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)'; ctx.lineWidth = 1.2; ctx.strokeRect(-5, -5, 10, 10); ctx.restore(); }
    // floor base shadow
    const sh = ctx.createLinearGradient(0, FLOOR_Y - 40, 0, FLOOR_Y); sh.addColorStop(0, 'rgba(2, 6, 23, 0)'); sh.addColorStop(1, 'rgba(2, 6, 23, 0.32)'); ctx.fillStyle = sh; ctx.fillRect(0, FLOOR_Y - 40, W, 40);
    ctx.restore();
    // side pillars
    for (const side of [-1, 1]) {
      const px = side < 0 ? 0 : W - 26;
      const pg = ctx.createLinearGradient(px, 0, px + 26, 0); pg.addColorStop(0, '#3b0a12'); pg.addColorStop(0.5, '#7c2d12'); pg.addColorStop(1, '#3b0a12');
      ctx.fillStyle = pg; ctx.fillRect(px, 182, 26, H - 182);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.55)'; ctx.fillRect(px + (side < 0 ? 23 : 1), 182, 2, H - 182);
      for (let i = 0; i < 5; i += 1) { ctx.fillStyle = 'rgba(253, 224, 71, 0.3)'; ctx.beginPath(); ctx.arc(px + 13, 250 + i * 84, 4, 0, Math.PI * 2); ctx.fill(); }
    }
  }

  function drawCeilingSlab(pal) {
    const top = CEILING_Y - 26;
    const g = ctx.createLinearGradient(0, top, 0, CEILING_Y); g.addColorStop(0, '#78350f'); g.addColorStop(0.55, '#431407'); g.addColorStop(1, '#2a0b06');
    ctx.fillStyle = g; ctx.fillRect(0, top, W, 26);
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(0, top, W, 4);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.35)'; ctx.fillRect(0, top, W, 1.5);
    // surface lip
    const lip = ctx.createLinearGradient(0, CEILING_Y - 5, 0, CEILING_Y + 2); lip.addColorStop(0, '#9a3412'); lip.addColorStop(0.5, '#fb923c'); lip.addColorStop(1, 'rgba(15, 23, 42, 0.25)');
    ctx.fillStyle = lip; ctx.fillRect(0, CEILING_Y - 5, W, 7);
    for (let x = 40; x < W; x += 60) { ctx.fillStyle = 'rgba(15, 23, 42, 0.28)'; ctx.beginPath(); ctx.arc(x, CEILING_Y - 13, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(253, 224, 71, 0.55)'; ctx.beginPath(); ctx.arc(x - 1, CEILING_Y - 14, 1, 0, Math.PI * 2); ctx.fill(); }
    // decorative hanging lanterns in upper corners
    for (const lx of [50, 670]) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx, CEILING_Y); ctx.lineTo(lx, CEILING_Y + 14); ctx.stroke();
      const lg = ctx.createRadialGradient(lx, CEILING_Y + 22, 2, lx, CEILING_Y + 22, 24); lg.addColorStop(0, 'rgba(254, 240, 138, 0.75)'); lg.addColorStop(1, 'rgba(254, 240, 138, 0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, CEILING_Y + 22, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.ellipse(lx, CEILING_Y + 22, 4.5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawFloorSlab(pal) {
    const g = ctx.createLinearGradient(0, FLOOR_Y, 0, H); g.addColorStop(0, '#7c2d12'); g.addColorStop(0.55, '#431407'); g.addColorStop(1, '#24080a');
    ctx.fillStyle = g; ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(0, FLOOR_Y, W, 4);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)'; ctx.fillRect(0, FLOOR_Y, W, 1.5);
    ctx.fillStyle = 'rgba(253, 186, 116, 0.35)'; ctx.fillRect(0, FLOOR_Y + 4, W, 2.5);
    for (let row = 0; row < 3; row += 1) {
      const y = FLOOR_Y + 20 + row * 18;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      for (let x = (row % 2 === 0 ? 30 : 90); x < W; x += 120) { ctx.beginPath(); ctx.moveTo(x, y - 16); ctx.lineTo(x, y); ctx.stroke(); }
    }
    // little star inlays along the stage front
    for (let x = 54; x < W; x += 102) { ctx.fillStyle = 'rgba(253, 224, 71, 0.55)'; ctx.save(); ctx.translate(x, FLOOR_Y + 12); ctx.rotate(Math.PI / 4); ctx.fillRect(-2.6, -2.6, 5.2, 5.2); ctx.restore(); }
  }

  function drawGate(now, g, pal) {
    const x = GATE_X, y = CEILING_Y, w = GATE_W, h = GATE_H, open = g.exitOpen;
    const doorPath = () => {
      ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.lineTo(x + w, y + 8); ctx.lineTo(x + w, y + h - 10); ctx.quadraticCurveTo(x + w, y + h, x + w - 10, y + h); ctx.lineTo(x + 10, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - 10); ctx.closePath();
    };
    ctx.save();
    // hanging brackets
    ctx.fillStyle = '#78350f'; rr(x - 6, y, w + 12, 9, 3); ctx.fill();
    ctx.fillStyle = '#fbbf24'; rr(x - 6, y, w + 12, 3, 1.5); ctx.fill();
    if (open) {
      const glow = ctx.createRadialGradient(x + w / 2, y + h / 2, 4, x + w / 2, y + h / 2, 74); glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)'); glow.addColorStop(0.55, 'rgba(52, 211, 153, 0.22)'); glow.addColorStop(1, 'rgba(52, 211, 153, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 74, 0, Math.PI * 2); ctx.fill();
      doorPath();
      const pg = ctx.createLinearGradient(0, y, 0, y + h); pg.addColorStop(0, '#065f46'); pg.addColorStop(0.5, '#34d399'); pg.addColorStop(1, '#fef08a');
      ctx.fillStyle = pg; ctx.fill();
      ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'; ctx.beginPath(); ctx.arc(x + 18, y + 28, 3.2, 0, Math.PI * 2); ctx.arc(x + 38, y + 46, 2.2, 0, Math.PI * 2); ctx.fill();
      const nudge = Math.sin(now / 160) * 2.5;
      ctx.fillStyle = '#064e3b'; ctx.font = '900 22px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('»', x + w / 2 + nudge, y + h / 2 - 4);
      ctx.font = '900 8px "Trebuchet MS", sans-serif'; ctx.fillText('EXIT', x + w / 2, y + h - 15);
    } else {
      doorPath();
      const dg = ctx.createLinearGradient(0, y, 0, y + h); dg.addColorStop(0, '#334155'); dg.addColorStop(0.5, '#1e293b'); dg.addColorStop(1, '#0f172a');
      ctx.fillStyle = dg; ctx.fill(); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.8)'; ctx.lineWidth = 2.2; for (let i = 1; i <= 3; i += 1) { const bx = x + (w * i) / 4; ctx.beginPath(); ctx.moveTo(bx, y + 14); ctx.lineTo(bx, y + h - 6); ctx.stroke(); }
      ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(x + w / 2, y + 22, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fecdd3'; ctx.beginPath(); ctx.arc(x + w / 2 - 1.4, y + 20.6, 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(x + w / 2, y + 48, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#78350f'; rr(x + w / 2 - 3, y + 48, 6, 9, 1.5); ctx.fill(); ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(x + w / 2, y + 51, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#cbd5e1'; ctx.font = '900 8px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('LOCKED', x + w / 2, y + h - 12);
    }
    ctx.restore();
  }

  function drawCage(c, now, g, pal) {
    const x = c.x, w = c.w, h = c.h, y = c.surface === 'floor' ? FLOOR_Y - h : CEILING_Y;
    const cx = x + w / 2, cy = y + h / 2;
    ctx.save();
    // floor/ceiling contact shadow
    if (c.surface === 'floor') { ctx.fillStyle = 'rgba(2, 6, 23, 0.3)'; ctx.beginPath(); ctx.ellipse(cx, FLOOR_Y + 1, w / 2 + 6, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    if (c.freed) {
      ctx.globalAlpha = 0.9;
      const fg = ctx.createLinearGradient(0, y, 0, y + h); fg.addColorStop(0, '#fde68a'); fg.addColorStop(0.5, '#d97706'); fg.addColorStop(1, '#78350f');
      ctx.fillStyle = fg; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2;
      rr(x, c.surface === 'floor' ? y + h - 10 : y, w, 10, 4); ctx.fill(); ctx.stroke();
      // two bent-open bars
      ctx.strokeStyle = '#fcd34d'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + 4, c.surface === 'floor' ? y + h - 10 : y + 10); ctx.quadraticCurveTo(x - 6, cy, x + 2, c.surface === 'floor' ? y + 10 : y + h - 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w - 4, c.surface === 'floor' ? y + h - 10 : y + 10); ctx.quadraticCurveTo(x + w + 6, cy, x + w - 2, c.surface === 'floor' ? y + 10 : y + h - 10); ctx.stroke();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.75)'; ctx.globalAlpha = 0.55 + Math.sin(now / 240 + c.id) * 0.25; heartPath(cx, cy, 7); ctx.fill();
      ctx.restore(); return;
    }
    // cage plates
    const plate = ctx.createLinearGradient(0, y, 0, y + 10); plate.addColorStop(0, '#fef08a'); plate.addColorStop(0.5, '#f59e0b'); plate.addColorStop(1, '#92400e');
    // rear frame
    rr(x, y, w, h, 10); ctx.fillStyle = '#3b0764'; ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.5; ctx.stroke();
    // glowing inside
    const gl = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30); gl.addColorStop(0, 'rgba(251, 113, 133, 0.5)'); gl.addColorStop(1, 'rgba(251, 113, 133, 0)'); ctx.fillStyle = gl; ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
    // heart
    const pulse = 1 + Math.sin(now / 190 + c.id * 1.7) * 0.07;
    ctx.save(); ctx.translate(cx, cy + 1); ctx.scale(pulse, pulse);
    const hg = ctx.createLinearGradient(0, -13, 0, 13); hg.addColorStop(0, '#fda4af'); hg.addColorStop(0.5, '#fb7185'); hg.addColorStop(1, '#be123c');
    heartPath(0, 0, 11); ctx.fillStyle = hg; ctx.fill(); ctx.strokeStyle = '#881337'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'; ctx.beginPath(); ctx.ellipse(-4.5, -5, 2.4, 3.2, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // bars
    ctx.strokeStyle = '#fcd34d'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const ox of [-13, 0, 13]) { const bx = cx + ox; ctx.beginPath(); ctx.moveTo(bx, y + 6); ctx.lineTo(bx * 0.999 + 0, y + h - 6); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.7)'; ctx.lineWidth = 1; for (const ox of [-13, 0, 13]) { ctx.beginPath(); ctx.moveTo(cx + ox + 1.4, y + 6); ctx.lineTo(cx + ox + 1.4, y + h - 6); ctx.stroke(); }
    // top & bottom plates
    ctx.fillStyle = plate; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2;
    rr(x - 2, c.surface === 'floor' ? y + h - 9 : y - 2, w + 4, 11, 4); ctx.fill(); ctx.stroke();
    rr(x - 2, y - 2, w + 4, 8, 3); ctx.fill(); ctx.stroke();
    // rivets + lock
    const plateY = c.surface === 'floor' ? y + h - 3.5 : y + 3.5;
    ctx.fillStyle = '#fef3c7'; for (const rx of [x + 6, x + w - 6]) { ctx.beginPath(); ctx.arc(rx, plateY, 1.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(cx, plateY, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#78350f'; rr(cx - 1.2, plateY - 2, 2.4, 4, 1); ctx.fill();
    ctx.restore();
  }

  function drawBlock(b) {
    const x = b.x, w = b.w, h = b.h, y = b.surface === 'floor' ? FLOOR_Y - h : CEILING_Y;
    ctx.save();
    if (b.surface === 'floor') { ctx.fillStyle = 'rgba(2, 6, 23, 0.3)'; ctx.beginPath(); ctx.ellipse(x + w / 2, FLOOR_Y + 1, w / 2 + 5, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#64748b'); g.addColorStop(0.45, '#475569'); g.addColorStop(1, '#1e293b');
    rr(x, y, w, h, 7); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)'; rr(x + 4, y + 4, w - 8, 4, 2); ctx.fill();
    // slats + hazard band
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)'; ctx.lineWidth = 2;
    const slat = 28;
    for (let yy = y + slat; yy < y + h - 6; yy += slat) { ctx.beginPath(); ctx.moveTo(x + 3, yy); ctx.lineTo(x + w - 3, yy); ctx.stroke(); }
    // brace X in the middle section
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 7, y + 34); ctx.lineTo(x + w - 7, y + Math.min(h - 34, 104)); ctx.moveTo(x + w - 7, y + 34); ctx.lineTo(x + 7, y + Math.min(h - 34, 104)); ctx.stroke();
    // hazard stripe near top
    const hy = y + 13, hh = 12;
    ctx.save(); rr(x + 4, hy, w - 8, hh, 3); ctx.clip(); ctx.fillStyle = '#fbbf24'; ctx.fillRect(x + 4, hy, w - 8, hh);
    ctx.fillStyle = '#1e293b'; for (let sx = x - 10; sx < x + w + 10; sx += 14) { ctx.beginPath(); ctx.moveTo(sx, hy + hh); ctx.lineTo(sx + 7, hy + hh); ctx.lineTo(sx + 17, hy); ctx.lineTo(sx + 10, hy); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    // rivets
    ctx.fillStyle = '#cbd5e1'; for (const cx of [x + 7, x + w - 7]) for (const cy of [y + 8, y + h - 8]) { ctx.beginPath(); ctx.arc(cx, cy, 2, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  function drawBombs(now, g) {
    g.bombs.forEach((b) => {
      const by = b.surface === 'floor' ? FLOOR_Y - 12 : CEILING_Y + 12;
      const surfY = b.surface === 'floor' ? FLOOR_Y : CEILING_Y;
      ctx.save();
      // shadow on surface
      ctx.fillStyle = 'rgba(2, 6, 23, 0.35)'; ctx.beginPath(); ctx.ellipse(b.x, surfY, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
      // speed streaks behind
      const dir = b.vx >= 0 ? -1 : 1;
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.35)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.moveTo(b.x + dir * (11 + i * 5), by - 2 + i * 2); ctx.lineTo(b.x + dir * (17 + i * 6), by - 2 + i * 2); ctx.stroke(); }
      // body
      const bg = ctx.createRadialGradient(b.x - 3, by - 3.5, 1, b.x, by, 10); bg.addColorStop(0, '#64748b'); bg.addColorStop(0.55, '#1e293b'); bg.addColorStop(1, '#020617');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(b.x, by, 9.2, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#020617'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'; ctx.beginPath(); ctx.ellipse(b.x - 3.2, by - 3.4, 2.4, 1.5, -0.6, 0, Math.PI * 2); ctx.fill();
      // cap + fuse + spark
      ctx.fillStyle = '#fbbf24'; rr(b.x - 3.2, by - 12, 6.4, 4.5, 1.5); ctx.fill();
      ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(b.x, by - 12); ctx.quadraticCurveTo(b.x + 4, by - 17, b.x + 1, by - 19); ctx.stroke();
      const urgent = b.fuse < 0.35, spark = 2.4 + Math.sin(now / (urgent ? 28 : 55) + b.id * 2) * 1.1;
      ctx.fillStyle = urgent ? '#fb7185' : '#fde047'; ctx.beginPath(); ctx.arc(b.x + 1, by - 19, spark, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = urgent ? '#fef08a' : '#fb923c'; ctx.beginPath(); ctx.arc(b.x + 1, by - 19, spark * 0.5, 0, Math.PI * 2); ctx.fill();
      // fuse timer ring
      ctx.strokeStyle = urgent ? 'rgba(251, 113, 133, 0.9)' : 'rgba(253, 224, 71, 0.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, by, 13.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(b.fuse / Core.BOMB_FUSE, 0, 1)); ctx.stroke();
      ctx.restore();
    });
  }

  function drawMonsta(m, now, g) {
    const cy = m.surface === 'floor' ? FLOOR_Y - 14 : CEILING_Y + 14;
    if (m.state === 'ko') {
      const prog = clamp(1 - m.respawnTimer / MONSTA_RESPAWN, 0, 1);
      ctx.save(); ctx.translate(m.x, cy);
      ctx.globalAlpha = 0.32; ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.8; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog); ctx.stroke();
      ctx.fillStyle = '#94a3b8'; ctx.font = '900 10px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('×_×', 0, 1);
      ctx.fillStyle = '#f8fafc'; ctx.font = '900 9px "Trebuchet MS", sans-serif'; ctx.fillText(String(Math.ceil(m.respawnTimer)), 0, 28);
      ctx.restore(); return;
    }
    const c = MONSTA_COLORS[(g.stage + m.id + 1) % MONSTA_COLORS.length];
    const bob = Math.sin(now / 170 + m.id * 1.9) * 2;
    ctx.save(); ctx.translate(m.x, cy + bob * (m.surface === 'floor' ? 0.6 : -0.6));
    if (m.surface === 'ceiling') ctx.scale(1, -1);
    // shadow only for floor-facing
    if (m.surface === 'floor') { ctx.fillStyle = 'rgba(2, 6, 23, 0.26)'; ctx.beginPath(); ctx.ellipse(0, 15 - bob * 0.6, 14, 4, 0, 0, Math.PI * 2); ctx.fill(); }
    // feet
    ctx.fillStyle = c.dark; ctx.beginPath(); ctx.ellipse(-7, 13.5, 6, 4.2, 0, 0, Math.PI * 2); ctx.ellipse(7, 13.5, 6, 4.2, 0, 0, Math.PI * 2); ctx.fill();
    // horns
    ctx.fillStyle = c.base; ctx.strokeStyle = c.dark; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-10, -9); ctx.lineTo(-13, -20); ctx.lineTo(-3, -13); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, -9); ctx.lineTo(13, -20); ctx.lineTo(3, -13); ctx.closePath(); ctx.fill(); ctx.stroke();
    // fuzzy body
    const body = ctx.createRadialGradient(-5, -6, 2, 0, 0, 18); body.addColorStop(0, c.light); body.addColorStop(0.55, c.base); body.addColorStop(1, c.dark);
    ctx.fillStyle = body; ctx.strokeStyle = c.dark; ctx.lineWidth = 2.2; ctx.beginPath();
    for (let i = 0; i < 14; i += 1) { const a = (i * Math.PI * 2) / 14, r = i % 2 === 0 ? 15.5 : 13.2, px = Math.cos(a) * r, py = Math.sin(a) * r; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)'; ctx.beginPath(); ctx.ellipse(-5, -7, 5, 3, -0.5, 0, Math.PI * 2); ctx.fill();
    // eyes
    const look = m.dir * 2.1;
    ctx.fillStyle = '#f8fafc'; for (const ox of [-5.5, 5.5]) { ctx.beginPath(); ctx.ellipse(ox, -2.5, 4.6, 5.4, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#0f172a'; for (const ox of [-5.5, 5.5]) { ctx.beginPath(); ctx.arc(ox + look, -2, 2.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#ffffff'; for (const ox of [-5.5, 5.5]) { ctx.beginPath(); ctx.arc(ox + look - 0.8, -3.1, 0.9, 0, Math.PI * 2); ctx.fill(); }
    // mouth + fangs
    ctx.strokeStyle = c.dark; ctx.lineWidth = 1.9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 4.5, 4.4, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.moveTo(-3.6, 6.7); ctx.lineTo(-2.1, 10.4); ctx.lineTo(-0.6, 7.6); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(3.6, 6.7); ctx.lineTo(2.1, 10.4); ctx.lineTo(0.6, 7.6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function chackPose(g) {
    const p = g.player;
    if (p.state === 'climb') return { cy: FLOOR_Y - p.extend - 20, flip: false, climbing: true };
    if (p.state === 'drop') { const k = clamp(p.dropT / Core.DROP_TIME, 0, 1); return { cy: (CEILING_Y + 20) + (FLOOR_Y - (CEILING_Y + 20)) * k, flip: false, climbing: false }; }
    if (p.surface === 'ceiling') return { cy: CEILING_Y + 20, flip: true, climbing: false };
    return { cy: FLOOR_Y - 20, flip: false, climbing: false };
  }

  function drawChackSprite(cx, cy, flip, facing, withLegs, walking, bob, now) {
    ctx.save(); ctx.translate(cx, cy); if (flip) ctx.scale(1, -1);
    const dir = facing < 0 ? -1 : 1;
    if (withLegs) {
      const swing = walking ? Math.sin(now / 70) * 2.4 : 0;
      for (const sx of [-1, 1]) {
        const fx = sx * 7 + (sx > 0 ? swing : -swing) * 0.5, fy = 16 + Math.max(0, sx * swing) * 0.25;
        ctx.strokeStyle = '#92400e'; ctx.lineWidth = 7.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx * 5, 9); ctx.lineTo(fx, fy - 1); ctx.stroke();
        ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(sx * 5, 9); ctx.lineTo(fx, fy - 1); ctx.stroke();
        ctx.fillStyle = '#c2410c'; ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.ellipse(fx + dir * 1.2, fy, 7, 4.3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
    // little arms behind body
    ctx.fillStyle = '#fcd34d'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.9;
    ctx.beginPath(); ctx.arc(-15.5, 3, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(15.5, 3, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // body
    const body = ctx.createRadialGradient(-5, -6, 2, 0, 0, 21); body.addColorStop(0, '#fef9c3'); body.addColorStop(0.5, '#fbbf24'); body.addColorStop(1, '#d97706');
    ctx.fillStyle = body; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(0, 0, 15, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)'; ctx.beginPath(); ctx.ellipse(-5.5, -8, 4.6, 2.8, -0.5, 0, Math.PI * 2); ctx.fill();
    // coral crest/tuft
    ctx.fillStyle = '#fb7185'; ctx.strokeStyle = '#9f1239'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-7, -14.5); ctx.quadraticCurveTo(-10, -23, -2, -19.5); ctx.quadraticCurveTo(1, -25, 4, -19); ctx.quadraticCurveTo(10, -23, 8, -14.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    // eyes
    const lookX = facing < 0 ? -1.6 : facing > 0 ? 1.6 : 0;
    const lookY = 0;
    const blinking = Math.floor(now / 2200 + 0.4) % 4 === 0 && (now % 2200) < 110;
    ctx.fillStyle = '#fffbeb'; for (const ox of [-5.6, 5.6]) { ctx.beginPath(); ctx.ellipse(ox, -3, 4.7, blinking ? 0.9 : 5.6, 0, 0, Math.PI * 2); ctx.fill(); }
    if (!blinking) { ctx.fillStyle = '#0f172a'; for (const ox of [-5.6, 5.6]) { ctx.beginPath(); ctx.arc(ox + lookX, -2.4 + lookY, 2.5, 0, Math.PI * 2); ctx.fill(); } ctx.fillStyle = '#ffffff'; for (const ox of [-5.6, 5.6]) { ctx.beginPath(); ctx.arc(ox + lookX - 0.8, -3.5, 1, 0, Math.PI * 2); ctx.fill(); } }
    // cheeks + smile
    ctx.fillStyle = 'rgba(251, 113, 133, 0.55)'; ctx.beginPath(); ctx.arc(-10.6, 4, 2.9, 0, Math.PI * 2); ctx.arc(10.6, 4, 2.9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 4.6, 3.8, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
    ctx.restore();
  }

  function drawChack(now, g, pal) {
    const p = g.player, pose = chackPose(g), x = p.x;
    if (p.invuln > 0 && g.phase === 'playing') { ctx.save(); ctx.strokeStyle = pal.gold; ctx.lineWidth = 2.2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(x, pose.cy, 25, now / 240, now / 240 + Math.PI * 1.7); ctx.stroke(); ctx.restore(); if (Math.floor(now / 65) % 2 === 0) return; }
    if (!pose.climbing) {
      // floor shadow (scaled by height)
      const h = clamp((FLOOR_Y - pose.cy) / (FLOOR_Y - 20), 0, 1);
      ctx.save(); ctx.fillStyle = `rgba(2, 6, 23, ${0.28 * (1 - h * 0.6)})`; ctx.beginPath(); ctx.ellipse(x, FLOOR_Y + 1, 16 * (1 - h * 0.35), 4.5 * (1 - h * 0.4), 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    if (pose.climbing) {
      const ext = p.extend, bodyCy = pose.cy, swing = Math.sin(now / 44) * 2.2 * clamp(ext / 80, 0, 1);
      // long stretchy legs from body to floor
      for (const sx of [-1, 1]) {
        const fx = x + sx * 8 + swing * sx, fy = FLOOR_Y - 3;
        ctx.strokeStyle = '#92400e'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + sx * 5, bodyCy + 10); ctx.lineTo(fx, fy); ctx.stroke();
        ctx.strokeStyle = sx < 0 ? '#fbbf24' : '#f59e0b'; ctx.lineWidth = 4.6; ctx.beginPath(); ctx.moveTo(x + sx * 5, bodyCy + 10); ctx.lineTo(fx, fy); ctx.stroke();
        ctx.fillStyle = '#c2410c'; ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(fx, FLOOR_Y - 3.5, 7.5, 4.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // stretch motion lines
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.45)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i += 1) { const yy = bodyCy + 26 + i * 46 + ((now / 10) % 40); if (yy < FLOOR_Y - 12) { ctx.beginPath(); ctx.moveTo(x - 20, yy); ctx.lineTo(x - 25, yy + 6); ctx.moveTo(x + 20, yy); ctx.lineTo(x + 25, yy + 6); ctx.stroke(); } }
    }
    drawChackSprite(x, pose.cy, pose.flip, p.facing, !pose.climbing, p.state === 'walk' && activeDir() !== null, Math.sin(now / 150) * 1.5, now);
  }

  function drawEffects() {
    state.blasts.forEach((b) => {
      const a = Math.max(0, b.life / b.maxLife), prog = 1 - a, r = 16 + prog * (BLAST_RADIUS - 14);
      ctx.save();
      const bg = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, r); bg.addColorStop(0, `rgba(255, 251, 235, ${0.85 * a})`); bg.addColorStop(0.45, `rgba(253, 224, 71, ${0.7 * a})`); bg.addColorStop(0.8, `rgba(251, 146, 60, ${0.45 * a})`); bg.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(255, 247, 237, ${0.85 * a})`; ctx.lineWidth = 2 + prog * 3; ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.86, 0, Math.PI * 2); ctx.stroke();
      // smoke puffs
      for (let i = 0; i < 5; i += 1) { const ang = (i / 5) * Math.PI * 2 + b.seed, pr = r * (0.4 + 0.15 * (i % 2)); const px = b.x + Math.cos(ang) * pr, py = b.y + Math.sin(ang) * pr - prog * 12; ctx.fillStyle = `rgba(226, 232, 240, ${0.28 * a})`; ctx.beginPath(); ctx.arc(px, py, 5 + prog * 7, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); } else if (p.heart) { heartbeat(p.x, p.y, p.size, p.color, p.rot || 0); } else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); } ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 24px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function heartbeat(cx, cy, s, color, rot) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot || 0); heartPath(0, 0, s); ctx.fillStyle = color; ctx.fill(); ctx.restore(); }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#3b0d2e'); header.addColorStop(0.55, '#831843'); header.addColorStop(1, '#4c0519');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.8)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('chack.logo'), 24, 21);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.78)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('chack.logoSub'), 25, 41);
    const total = g.cages.length || 1;
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('chack.headerRoom'), { stage: g.stage, max: g.maxStage }), W - 26, 13);
    ctx.fillStyle = '#fbcfe8'; ctx.fillText(format(t('chack.headerLives'), { lives: g.lives }), W - 26, 27);
    ctx.fillStyle = '#fef08a'; ctx.fillText(format(t('chack.headerHearts'), { found: g.heartsFreed, total }), W - 26, 41);
    const bx = 252, bw = W - 176 - bx, by = 40, bh = 8, ratio = clamp(g.heartsFreed / total, 0, 1);
    ctx.textAlign = 'left'; ctx.fillStyle = g.exitOpen ? '#86efac' : 'rgba(253, 230, 138, 0.72)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(g.exitOpen ? t('chack.headerExitOpen') : t('chack.headerExitLocked'), bx, 30);
    rr(bx, by, bw, bh, 4); ctx.fillStyle = 'rgba(254, 243, 199, 0.16)'; ctx.fill();
    if (ratio > 0) { rr(bx, by, Math.max(6, bw * ratio), bh, 4); const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, '#fb7185'); pg.addColorStop(1, g.exitOpen ? '#34d399' : '#fde047'); ctx.fillStyle = pg; ctx.fill(); }
    // cage markers
    for (let i = 0; i < total; i += 1) { const px = bx + (bw * i) / Math.max(1, total - 1 || 1) + (total === 1 ? bw / 2 : 0); ctx.fillStyle = 'rgba(15, 23, 42, 0.45)'; ctx.beginPath(); ctx.arc(px, by + bh / 2, 4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = i < g.heartsFreed ? '#fef08a' : 'rgba(254, 243, 199, 0.35)'; ctx.beginPath(); ctx.arc(px, by + bh / 2, 2.3, 0, Math.PI * 2); ctx.fill(); }
    // gate indicator at right end
    const gx = bx + bw + 10;
    ctx.fillStyle = g.exitOpen ? '#34d399' : 'rgba(148, 163, 184, 0.7)'; rr(gx - 5, by - 3, 10, bh + 6, 3); ctx.fill();
    ctx.strokeStyle = g.exitOpen ? '#fef3c7' : '#475569'; ctx.lineWidth = 1.6; rr(gx - 5, by - 3, 10, bh + 6, 3); ctx.stroke();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 560, height = 86, x = (W - width) / 2, y = 286;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(30, 15, 40, 0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.92)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.94)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59);
    ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game;
    const pal = g.stage === 1
      ? { skyA: '#f472b6', skyB: '#fb923c', skyC: '#fde68a', sun: '#fffbeb', hill: '#9d174d', gold: '#fde047' }
      : g.stage === 2
        ? { skyA: '#38bdf8', skyB: '#818cf8', skyC: '#fbcfe8', sun: '#fef9c3', hill: '#3730a3', gold: '#fde047' }
        : { skyA: '#34d399', skyB: '#fbbf24', skyC: '#fb7185', sun: '#fff7ed', hill: '#065f46', gold: '#fde047' };
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now, pal); drawCeilingSlab(pal); drawFloorSlab(pal); drawGate(now, g, pal);
    g.cages.forEach((c) => drawCage(c, now, g, pal));
    g.blocks.forEach((b) => drawBlock(b));
    drawBombs(now, g);
    g.monstas.forEach((m) => drawMonsta(m, now, g));
    if (g.player) drawChack(now, g, pal);
    drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('chack.readyStatus');
    if (g.phase === 'won') return t('chack.wonStatus');
    if (g.phase === 'lost') return t('chack.lostStatus');
    const values = { stage: g.stage, max: g.maxStage, name: roomName(g), found: g.heartsFreed, total: g.cages.length };
    return g.exitOpen ? format(t('chack.exitStatus'), values) : format(t('chack.playingStatus'), values);
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); stageEl.textContent = `${g.stage} / ${g.maxStage}`; heartsEl.textContent = `${g.heartsFreed} / ${g.cages.length}`; roomEl.textContent = roomName(g); perchEl.textContent = perchName(g);
    bestEl.textContent = state.best === null ? t('chack.bestNone') : format(t('chack.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const g = state.game, playing = g.phase === 'playing', now = performance.now(), dir = activeDir();
    [dirButtons.left, dirButtons.right, upButton, downButton, bombButtons.left, bombButtons.right].forEach((b) => { if (b) b.disabled = !playing; });
    Object.keys(dirButtons).forEach((key) => { if (dirButtons[key]) dirButtons[key].classList.toggle('is-active', dir === key); });
    if (upButton) upButton.classList.toggle('is-active', climbActive() || (g.player && g.player.state === 'climb'));
    if (downButton) downButton.classList.toggle('is-active', now < state.dropFlashUntil);
    Object.keys(bombButtons).forEach((side) => { if (bombButtons[side]) bombButtons[side].classList.toggle('is-active', now < state.bombActiveUntil[side]); });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('chack.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('chack.readyTitle'); journeyText.textContent = t('chack.readyText'); journeyNext.textContent = t('chack.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('chack.readyTitle'); journeyText.textContent = t('chack.readyText'); journeyNext.textContent = t('chack.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('chack.wonTitle'); journeyText.textContent = format(t('chack.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('chack.playAgain'); }
    else { journeyTitle.textContent = t('chack.lostTitle'); journeyText.textContent = format(t('chack.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('chack.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); updateButtonStates(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, opts) {
    const o = opts || {};
    for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift === undefined ? 25 : o.lift), life: (o.life || 0.7) * (0.5 + Math.random() * 0.6), maxLife: o.life || 0.7, color, size: (o.size || 2.6) * (0.6 + Math.random()), star: !!o.star, heart: !!o.heart, rot: Math.random() * Math.PI }); }
  }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 90, W - 90), y: clamp(y, HEADER_H + 28, H - 28), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.blasts.forEach((b) => { b.life -= dt; }); state.blasts = state.blasts.filter((b) => b.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'explode') {
        state.blasts.push({ x: event.x, y: event.y, life: 0.38, maxLife: 0.38, seed: Math.random() * 6.28 });
        burst(event.x, event.y, '#fde047', 18, 180, { lift: 30, size: 2.4 });
        burst(event.x, event.y, '#fb923c', 10, 130, { lift: 20, size: 2 });
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.45); state.shakeUntil = Math.max(state.shakeUntil, now + 120); state.flashUntil = Math.max(state.flashUntil, now + 70); state.flashColor = 'rgba(254, 240, 138, 0.18)';
      }
      else if (event.type === 'heart') {
        burst(event.x, event.y, '#fb7185', 18, 170, { star: true, size: 2.8 }); burst(event.x, event.y, '#fef3c7', 8, 110, { heart: true, size: 3.2 });
        ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.5); popup(event.x, event.y - 26, format(t('chack.heartPopup'), { points: event.points }), '#fecdd3', false, 0.95);
      }
      else if (event.type === 'exitOpen') {
        const gx = GATE_X + GATE_W / 2, gy = CEILING_Y + GATE_H + 34;
        burst(gx, gy - 26, '#34d399', 22, 190, { star: true, size: 2.8 }); burst(gx, gy - 26, '#fde047', 16, 150, { star: true, size: 2.4 });
        ring(gx, gy - 26, 'rgba(52, 211, 153, ALPHA)', 0.65); state.flashUntil = now + 140; state.flashColor = 'rgba(134, 239, 172, 0.18)'; state.banner = { title: t('chack.exitBanner'), sub: t('chack.exitBannerSub'), until: now + 1500 };
      }
      else if (event.type === 'monstaKO') {
        burst(event.x, event.y, '#fde047', 16, 180, { star: true, size: 2.8 }); burst(event.x, event.y, '#c4b5fd', 10, 130, { size: 2.2 });
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.45); popup(event.x, event.y - 28, format(t('chack.koPopup'), { points: event.points }), '#fef08a', false, 0.95);
      }
      else if (event.type === 'flip') { burst(event.x, CEILING_Y, '#fef3c7', 8, 70, { lift: 6, size: 2.2 }); ring(event.x, CEILING_Y, 'rgba(254, 243, 199, ALPHA)', 0.35); }
      else if (event.type === 'land') { ring(event.x, FLOOR_Y - 2, 'rgba(254, 243, 199, ALPHA)', 0.35); burst(event.x, FLOOR_Y - 4, '#fde68a', 8, 70, { lift: 10, size: 2.2 }); }
      else if (event.type === 'monstaRespawn') { burst(event.x, event.surface === 'floor' ? FLOOR_Y - 18 : CEILING_Y + 18, '#c4b5fd', 10, 100, { lift: 10, size: 2.2 }); }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 26, 210); burst(event.x, event.y, '#fde68a', 12, 150); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55);
        popup(W / 2, 300, t(event.reason === 'time' ? 'chack.timePopup' : 'chack.hitPopup'), '#fecaca', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300; clearInputState();
      }
      else if (event.type === 'respawn') { burst(event.x, event.y - 24, '#bae6fd', 10, 90); ring(event.x, event.y - 24, 'rgba(147, 197, 253, ALPHA)', 0.55); }
      else if (event.type === 'stageClear') { burst(W / 2, 300, '#fde047', 30, 240, { star: true, size: 2.8 }); burst(W / 2, 300, '#fb7185', 16, 190, { star: true, size: 2.4 }); popup(W / 2, 198, format(t('chack.stageClearPopup'), { stage: event.stage, bonus: event.bonus }), '#fef08a', true, 1.25); clearInputState(); }
      else if (event.type === 'stageStart') { state.banner = { title: format(t('chack.stageBanner'), { stage: event.stage, name: roomName(g) }), sub: t('chack.stageBannerSub'), until: now + 1400 }; state.logLang = null; state.logLength = -1; renderLog(); clearInputState(); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 300, '#fde047', 50, 260, { star: true, size: 2.8 }); burst(W / 2, 300, '#fb7185', 28, 210, { star: true, size: 2.6 }); state.banner = { title: t('chack.wonBanner'), sub: format(t('chack.wonBannerSub'), { bonus: event.bonus }), until: now + 1950 }; }
        else { state.banner = { title: t('chack.lostBanner'), sub: format(t('chack.lostBannerSub'), { score: event.score }), until: now + 1600 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function pressBomb(side) { const g = state.game; if (g.phase !== 'playing') return; if (Core.throwBomb(g, side)) { state.bombActiveUntil[side] = performance.now() + 180; updateButtonStates(); } }
  function pressDrop() { const g = state.game; if (g.phase !== 'playing') return; if (Core.drop(g)) { state.dropFlashUntil = performance.now() + 180; updateButtonStates(); } }
  function clearInputState() {
    heldDirs.length = 0; pointerSteer.clear(); pointerClimb.clear(); heldClimbKeys.clear(); state.pulseDir = null; state.pulseDirUntil = 0; state.pulseClimbUntil = 0; state.accumulator = 0;
    if (state.game && state.game.phase === 'playing') { Core.setMove(state.game, null); Core.setClimb(state.game, false); }
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      Core.setMove(g, activeDir()); Core.setClimb(g, climbActive());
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
    state.particles = []; state.rings = []; state.popups = []; state.blasts = []; state.flashUntil = 0; state.shakeUntil = 0; state.bombActiveUntil.left = 0; state.bombActiveUntil.right = 0; state.dropFlashUntil = 0;
    state.banner = { title: t('chack.bannerTitle'), sub: t('chack.bannerSub'), until: performance.now() + 1300 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = keyName(raw);
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); return; }
    if (climbKey(raw)) { event.preventDefault(); heldClimbKeys.add(key === ' ' ? 'Space' : key); return; }
    if (dropKey(raw)) { event.preventDefault(); if (!event.repeat) pressDrop(); return; }
    const side = bombSide(raw);
    if (side) { event.preventDefault(); if (!event.repeat) pressBomb(side); }
  });
  document.addEventListener('keyup', (event) => {
    const raw = event.key, key = keyName(raw);
    const dir = dirFromKey(raw); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); return; }
    if (climbKey(raw)) heldClimbKeys.delete(key === ' ' ? 'Space' : key);
  });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindDirButton(btn, dir) {
    if (!btn) return;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerSteer.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); updateButtonStates(); });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) updateButtonStates(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseDir = dir; state.pulseDirUntil = performance.now() + 200; updateButtonStates(); } });
  }
  Object.keys(dirButtons).forEach((key) => bindDirButton(dirButtons[key], key));
  if (upButton) {
    upButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { upButton.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerClimb.add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtonStates(); });
    const release = (event) => { if (pointerClimb.delete(event.pointerId)) updateButtonStates(); };
    upButton.addEventListener('pointerup', release); upButton.addEventListener('pointercancel', release); upButton.addEventListener('lostpointercapture', release);
    upButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseClimbUntil = performance.now() + 1200; updateButtonStates(); } });
  }
  function bindTrigger(btn, action) {
    if (!btn) return;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase === 'playing') { action(); canvas.focus({ preventScroll: true }); } updateButtonStates(); });
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') action(); });
  }
  bindTrigger(downButton, pressDrop); bindTrigger(bombButtons.left, () => pressBomb('left')); bindTrigger(bombButtons.right, () => pressBomb('right'));
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.ChackGame = { getState: () => state.game, getBest: () => state.best };
})();
