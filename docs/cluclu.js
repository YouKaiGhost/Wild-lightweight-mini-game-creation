(function () {
  const Core = window.CluCluCore;
  if (!Core) return;
  const canvas = document.getElementById('cluclu-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('cluclu-journey'), journeyTitle = $('cluclu-journey-title'), journeyText = $('cluclu-journey-text'), journeyNext = $('cluclu-journey-next');
  const logEl = $('cluclu-log'), statusDot = $('cluclu-status-dot'), statusText = $('cluclu-status-text');
  const scoreEl = $('cluclu-score'), livesEl = $('cluclu-lives'), stageEl = $('cluclu-stage'), ingotsEl = $('cluclu-ingots'), roomEl = $('cluclu-room'), facingEl = $('cluclu-facing'), bestEl = $('cluclu-best');
  const newButton = $('cluclu-new'), waveButton = $('cluclu-wave');
  const dirButtons = { up: $('cluclu-up'), down: $('cluclu-down'), left: $('cluclu-left'), right: $('cluclu-right') };
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, COLS = Core.COLS, ROWS = Core.ROWS, CELL = Core.CELL, GX = Core.GRID_X, GY = Core.GRID_Y;
  const STEP_TIME = Core.STEP_TIME, SWING_TIME = Core.SWING_TIME, WAVE_RANGE = Core.WAVE_RANGE, STUN_TIME = Core.STUN_TIME, UNIRA_POINTS = Core.UNIRA_POINTS;
  const FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-cluclu-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], waves: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastPointerAt: 0, waveActiveUntil: 0, waveSeq: 1
  };
  const heldDirs = [], pointerDirs = new Map();
  const STAGE_PALETTES = [
    { waterA: '#041f33', waterB: '#0c4a6e', waterC: '#0e7490', tileA: '#0f6b82', tileB: '#0c5c72', tileEdge: 'rgba(186, 230, 253, 0.2)', blockA: '#0b4258', blockB: '#062c40', ray: 'rgba(125, 211, 252, 0.075)', frame: 'rgba(103, 232, 249, 0.55)', coral: '#fb7185', plant: '#34d399', accent: '#fbbf24', sea: '#0a3348' },
    { waterA: '#0a1638', waterB: '#1e3a8a', waterC: '#0e7490', tileA: '#1d4e89', tileB: '#184276', tileEdge: 'rgba(196, 181, 253, 0.24)', blockA: '#122f62', blockB: '#0a1d42', ray: 'rgba(196, 181, 253, 0.09)', frame: 'rgba(165, 180, 252, 0.6)', coral: '#f472b6', plant: '#5eead4', accent: '#fde047', sea: '#101f4a' },
    { waterA: '#03241f', waterB: '#065f46', waterC: '#0f766e', tileA: '#0f6b5c', tileB: '#0c5a4f', tileEdge: 'rgba(167, 243, 208, 0.22)', blockA: '#083f3b', blockB: '#042825', ray: 'rgba(167, 243, 208, 0.09)', frame: 'rgba(110, 231, 183, 0.58)', coral: '#fbbf24', plant: '#f9a8d4', accent: '#fef08a', sea: '#063b35' }
  ];
  const BUBBLES = Array.from({ length: 28 }, (_, i) => ({ x: 30 + ((i * 137) % 660), base: 60 + ((i * 211) % 520), r: 2.2 + (i % 5) * 1.25, speed: 8 + (i % 4) * 5, drift: 8 + (i % 3) * 6, phase: i * 1.7 }));
  const FISH = Array.from({ length: 7 }, (_, i) => ({ x: 60 + i * 96, y: 72 + (i % 3) * 13, s: 0.7 + (i % 3) * 0.2, speed: 10 + (i % 4) * 4, dir: i % 2 === 0 ? 1 : -1, phase: i * 2.1 }));
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function cellX(c) { return GX + c * CELL + CELL / 2; }
  function cellY(r) { return GY + r * CELL + CELL / 2; }
  function isPost(c, r) { return c % 2 === 1 && r % 2 === 1; }
  function isLane(c, r) { return c >= 0 && c < COLS && r >= 0 && r < ROWS && (c % 2 === 1 || r % 2 === 1); }
  function roomName(g) { const k = g.stage === 1 ? 'Gate' : g.stage === 2 ? 'Star' : 'Vault'; return t('cluclu.room' + k); }
  function dirLabel(dir) { return t('cluclu.dir' + dir.charAt(0).toUpperCase() + dir.slice(1)); }
  function dirAngle(dir) { return dir === 'right' ? 0 : dir === 'down' ? Math.PI / 2 : dir === 'left' ? Math.PI : -Math.PI / 2; }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function dirFromKey(raw) { const k = keyName(raw); if (k === 'ArrowUp' || k === 'w') return 'up'; if (k === 'ArrowDown' || k === 's') return 'down'; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function isWaveKey(raw) { const k = keyName(raw); return k === ' ' || k === 'x' || k === 'z' || k === 'k'; }
  function activeHeldDir() { if (pointerDirs.size) { let last = null; for (const v of pointerDirs.values()) last = v; return last; } return heldDirs.length ? heldDirs[heldDirs.length - 1] : null; }
  function heartPath(cx, cy, s) { ctx.beginPath(); ctx.moveTo(cx, cy + s * 0.9); ctx.bezierCurveTo(cx - s * 1.5, cy - s * 0.1, cx - s * 1.0, cy - s * 1.3, cx, cy - s * 0.5); ctx.bezierCurveTo(cx + s * 1.0, cy - s * 1.3, cx + s * 1.5, cy - s * 0.1, cx, cy + s * 0.9); ctx.closePath(); }
  function starPath(cx, cy, r, inner, points, rot) { ctx.beginPath(); for (let i = 0; i < points * 2; i += 1) { const rad = i % 2 === 0 ? r : inner, a = (i * Math.PI) / points + (rot || 0); const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.closePath(); }

  function drawBackdrop(now, g, pal) {
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, pal.waterA); bg.addColorStop(0.45, pal.waterB); bg.addColorStop(1, pal.waterC);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // light rays slanting down from the surface
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i += 1) {
      const sx = 90 + i * 170 + Math.sin(now / 5200 + i * 1.3) * 24, wTop = 46 + (i % 2) * 20, wBot = 120 + (i % 2) * 44, drift = Math.sin(now / 6400 + i) * 40;
      const rg = ctx.createLinearGradient(0, HEADER_H, 0, 610); rg.addColorStop(0, pal.ray); rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(sx - wTop / 2, HEADER_H); ctx.lineTo(sx + wTop / 2, HEADER_H); ctx.lineTo(sx + wBot / 2 + drift, 610); ctx.lineTo(sx - wBot / 2 + drift, 610); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // distant reefs / sea floor silhouettes
    ctx.fillStyle = pal.sea; ctx.beginPath(); ctx.moveTo(0, 592); ctx.quadraticCurveTo(120, 560, 230, 584); ctx.quadraticCurveTo(360, 602, 470, 578); ctx.quadraticCurveTo(600, 558, 720, 590); ctx.lineTo(720, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)'; ctx.beginPath(); ctx.moveTo(0, 604); ctx.quadraticCurveTo(160, 580, 310, 600); ctx.quadraticCurveTo(480, 616, 720, 598); ctx.lineTo(720, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    // tiny swimming fish in the top strip
    FISH.forEach((f) => {
      const fx = ((f.x + now / 1000 * f.speed * f.dir) % 780 + 780) % 780 - 30, fy = f.y + Math.sin(now / 1300 + f.phase) * 5, s = f.s;
      ctx.save(); ctx.translate(fx, fy); ctx.scale(f.dir < 0 ? -1 : 1, 1); ctx.globalAlpha = 0.55; ctx.fillStyle = i18nFishColor(FISH.indexOf(f));
      ctx.beginPath(); ctx.ellipse(0, 0, 10 * s, 4.2 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(-8 * s, 0); ctx.lineTo(-16 * s, -5 * s); ctx.lineTo(-16 * s, 5 * s); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#062133'; ctx.beginPath(); ctx.arc(5 * s, -1 * s, 1.1 * s, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    });
    // drifting bubbles
    BUBBLES.forEach((b, i) => {
      const yy = 610 - ((b.base - HEADER_H + now / 1000 * b.speed) % (H - HEADER_H - 10) + (H - HEADER_H - 10)) % (H - HEADER_H - 10) - 5;
      const xx = b.x + Math.sin(now / 1500 + b.phase) * b.drift;
      ctx.save(); ctx.globalAlpha = 0.26 + (i % 3) * 0.08; ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(xx, yy, b.r, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = 'rgba(224, 242, 254, 0.35)'; ctx.beginPath(); ctx.arc(xx - b.r * 0.3, yy - b.r * 0.3, b.r * 0.24, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    });
    // top decorative waterline / kelp fringe under header
    ctx.fillStyle = 'rgba(2, 12, 27, 0.35)'; ctx.fillRect(0, HEADER_H, W, 3);
    for (let i = 0; i < 9; i += 1) { const kx = 38 + i * 82, sway = Math.sin(now / 1700 + i * 1.4) * 6; ctx.strokeStyle = i % 2 === 0 ? pal.plant : pal.coral; ctx.globalAlpha = 0.38; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(kx, 96); ctx.quadraticCurveTo(kx + 8 + sway, 78, kx + 2 + sway, 62); ctx.stroke(); ctx.globalAlpha = 1; }
    // side coral clusters
    for (const side of [-1, 1]) {
      const bx = side < 0 ? 22 : W - 22;
      ctx.save(); ctx.strokeStyle = pal.coral; ctx.globalAlpha = 0.5; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i += 1) { const yy = 470 + i * 48, sw = Math.sin(now / 1600 + i + side) * 4; ctx.beginPath(); ctx.moveTo(bx + side * 12, yy + 30); ctx.quadraticCurveTo(bx + side * 2 + sw, yy, bx + side * 10 + sw, yy - 28); ctx.stroke(); ctx.beginPath(); ctx.moveTo(bx + side * 6 + sw, yy + 2); ctx.lineTo(bx - side * 4 + sw, yy - 12); ctx.stroke(); }
      ctx.restore();
    }
  }
  function i18nFishColor(i) { return ['#fda4af', '#fde047', '#7dd3fc', '#c4b5fd', '#86efac', '#fdba74', '#f9a8d4'][i % 7]; }

  function drawBoardBase(now, g, pal) {
    // board shadow and frame
    ctx.fillStyle = 'rgba(2, 8, 23, 0.48)'; rr(GX - 13, GY - 10, COLS * CELL + 26, ROWS * CELL + 24, 20); ctx.fill();
    ctx.fillStyle = 'rgba(3, 22, 38, 0.55)'; rr(GX - 8, GY - 8, COLS * CELL + 16, ROWS * CELL + 16, 16); ctx.fill();
    ctx.strokeStyle = pal.frame; ctx.lineWidth = 3.5; rr(GX - 8, GY - 8, COLS * CELL + 16, ROWS * CELL + 16, 16); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)'; ctx.lineWidth = 1.2; rr(GX - 3, GY - 3, COLS * CELL + 6, ROWS * CELL + 6, 12); ctx.stroke();
    // corner shells
    for (const [cx, cy] of [[GX - 8, GY - 8], [GX + COLS * CELL + 8, GY - 8], [GX - 8, GY + ROWS * CELL + 8], [GX + COLS * CELL + 8, GY + ROWS * CELL + 8]]) { ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(120, 53, 15, 0.65)'; ctx.beginPath(); ctx.arc(cx, cy, 2.4, 0, Math.PI * 2); ctx.fill(); }
    // tiles
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const x = GX + c * CELL, y = GY + r * CELL;
        if (isLane(c, r)) {
          ctx.fillStyle = (c + r) % 2 === 0 ? pal.tileA : pal.tileB; rr(x + 2, y + 2, CELL - 4, CELL - 4, 8); ctx.fill();
          ctx.strokeStyle = pal.tileEdge; ctx.lineWidth = 1.1; rr(x + 2, y + 2, CELL - 4, CELL - 4, 8); ctx.stroke();
          // little wave engraving
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.13)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x + 14, y + 39); ctx.quadraticCurveTo(x + 20, y + 35, x + 26, y + 39); ctx.quadraticCurveTo(x + 32, y + 43, x + 38, y + 39); ctx.stroke();
          if (isPost(c, r)) { ctx.fillStyle = 'rgba(2, 12, 27, 0.25)'; ctx.beginPath(); ctx.arc(x + CELL / 2, y + CELL / 2 + 3, 20, 0, Math.PI * 2); ctx.fill(); }
        } else {
          // coral blocks filling the non-lane squares
          const bg = ctx.createLinearGradient(x, y, x + CELL, y + CELL); bg.addColorStop(0, pal.blockA); bg.addColorStop(1, pal.blockB);
          rr(x + 3, y + 3, CELL - 6, CELL - 6, 10); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = 'rgba(2, 10, 24, 0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.06)'; rr(x + 7, y + 6, CELL - 14, 4, 2); ctx.fill();
          const kind = ((c / 2) + (r / 2) * 3) % 3 | 0, cx = x + CELL / 2, cy = y + CELL / 2;
          if (kind === 0) { ctx.fillStyle = 'rgba(251, 113, 133, 0.5)'; ctx.beginPath(); ctx.arc(cx - 5, cy + 2, 7, 0, Math.PI * 2); ctx.arc(cx + 6, cy - 3, 6, 0, Math.PI * 2); ctx.arc(cx + 2, cy + 8, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(255, 255, 255, 0.25)'; ctx.beginPath(); ctx.arc(cx - 6, cy, 2, 0, Math.PI * 2); ctx.fill(); }
          else if (kind === 1) { ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, cy + 14); ctx.quadraticCurveTo(cx - 10 + Math.sin(now / 900 + c) * 2, cy, cx - 2, cy - 13); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx, cy + 8); ctx.quadraticCurveTo(cx + 10, cy, cx + 7, cy - 10); ctx.stroke(); }
          else { ctx.fillStyle = 'rgba(253, 224, 71, 0.28)'; starPath(cx, cy, 13, 5, 5, Math.PI / 2); ctx.fill(); ctx.fillStyle = 'rgba(2, 12, 27, 0.35)'; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill(); }
        }
      }
    }
  }

  function drawHoles(now, g, pal) {
    g.holes.forEach((h) => {
      const x = cellX(h.c), y = cellY(h.r);
      ctx.save(); ctx.translate(x, y);
      if (h.open) {
        const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 27); glow.addColorStop(0, 'rgba(15, 23, 42, 0.95)'); glow.addColorStop(0.55, 'rgba(88, 28, 135, 0.55)'); glow.addColorStop(1, 'rgba(88, 28, 135, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#020617'; ctx.beginPath(); ctx.arc(0, 0, 19.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
        for (let arm = 0; arm < 3; arm += 1) { const a0 = now / 420 + (arm * Math.PI * 2) / 3; ctx.beginPath(); for (let k = 0; k <= 10; k += 1) { const rr2 = 2 + k * 1.6, aa = a0 + k * 0.34; const px = Math.cos(aa) * rr2, py = Math.sin(aa) * rr2; if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.stroke(); }
        ctx.strokeStyle = 'rgba(216, 180, 254, 0.8)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(0, 0, 22, -now / 900, -now / 900 + Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(224, 242, 254, 0.8)'; for (let i = 0; i < 3; i += 1) { const a = now / 380 + i * 2.1, rr2 = 20 - ((now / 22 + i * 13) % 16); ctx.beginPath(); ctx.arc(Math.cos(a) * rr2, Math.sin(a) * rr2, 1.7, 0, Math.PI * 2); ctx.fill(); }
      } else {
        const remain = Math.max(0, h.openAt - g.elapsed), totalT = Math.max(0.001, h.openAt), prog = clamp(1 - remain / totalT, 0, 1);
        ctx.fillStyle = 'rgba(2, 12, 27, 0.55)'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.7)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 8, now / 600, now / 600 + Math.PI * 1.4); ctx.stroke();
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(0, 0, 18.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog); ctx.stroke();
        ctx.fillStyle = '#fef3c7'; ctx.font = '900 9px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(`${Math.ceil(remain)}s`, 0, 1);
      }
      ctx.restore();
    });
  }

  function drawPosts(now, g, pal) {
    for (let r = 1; r < ROWS; r += 2) {
      for (let c = 1; c < COLS; c += 2) {
        const x = cellX(c), y = cellY(r), near = g.player && g.player.c === c && g.player.r === r && (g.wantDir || g.player.swing > 0);
        if (near) { const gl = ctx.createRadialGradient(x, y, 4, x, y, 32); gl.addColorStop(0, 'rgba(254, 240, 138, 0.55)'); gl.addColorStop(1, 'rgba(254, 240, 138, 0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, 32, 0, Math.PI * 2); ctx.fill(); }
        ctx.save(); ctx.translate(x, y);
        ctx.fillStyle = 'rgba(2, 8, 23, 0.35)'; ctx.beginPath(); ctx.ellipse(0, 15, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
        // base rim
        const base = ctx.createLinearGradient(0, -18, 0, 18); base.addColorStop(0, '#fef08a'); base.addColorStop(0.45, '#fbbf24'); base.addColorStop(1, '#b45309');
        ctx.fillStyle = base; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, 17.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // 4 little turn ticks
        ctx.strokeStyle = 'rgba(120, 53, 15, 0.6)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        for (let i = 0; i < 4; i += 1) { const a = i * Math.PI / 2 + Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 12.5, Math.sin(a) * 12.5); ctx.lineTo(Math.cos(a) * 15.5, Math.sin(a) * 15.5); ctx.stroke(); }
        // inner ring + glowing knob
        ctx.strokeStyle = 'rgba(255, 251, 235, 0.68)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, Math.PI * 2); ctx.stroke();
        const knob = ctx.createRadialGradient(-2.5, -3, 1, 0, 0, 8); knob.addColorStop(0, '#ecfeff'); knob.addColorStop(0.5, '#38bdf8'); knob.addColorStop(1, '#0369a1');
        ctx.fillStyle = knob; ctx.strokeStyle = '#0c4a6e'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, 6.4 + Math.sin(now / 420 + c + r) * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'; ctx.beginPath(); ctx.arc(-2.2, -2.4, 1.7, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawIngotBar(x, y, scale, now, phase) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.1 + Math.sin(now / 900 + phase) * 0.05); ctx.scale(scale, scale);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 24); glow.addColorStop(0, 'rgba(253, 224, 71, 0.45)'); glow.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createLinearGradient(0, -8, 0, 9); g.addColorStop(0, '#fef9c3'); g.addColorStop(0.45, '#fde047'); g.addColorStop(1, '#d97706');
    ctx.fillStyle = g; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2; rr(-15, -7, 30, 14, 3.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'; rr(-12, -5, 18, 2.6, 1.3); ctx.fill();
    ctx.fillStyle = '#b45309'; rr(-6, -7, 2.4, 14, 1); ctx.fill(); rr(4, -7, 2.4, 14, 1); ctx.fill();
    ctx.restore();
  }

  function drawIngots(now, g) {
    g.ingots.forEach((ing) => {
      const x = cellX(ing.c), y = cellY(ing.r);
      if (ing.taken) drawIngotBar(x, y - 1 + Math.sin(now / 600 + ing.id) * 1.5, 1, now, ing.id);
      else {
        const pulse = 0.45 + Math.sin(now / 360 + ing.id * 1.8) * 0.25;
        ctx.save(); ctx.translate(x, y); ctx.globalAlpha = pulse;
        ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.6; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#fef9c3'; starPath(0, 0, 6.5, 2.2, 4, now / 900); ctx.fill();
        ctx.restore();
      }
    });
  }

  function drawUnira(now, g, u) {
    if (u.state === 'gone') return;
    const x = cellX(u.c), y = cellY(u.r) + Math.sin(now / 260 + u.id * 1.7) * 1.6, stunned = u.state === 'stunned';
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(2, 8, 23, 0.3)'; ctx.beginPath(); ctx.ellipse(0, 17, 17, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.rotate(now / (stunned ? 1800 : 2600) + u.id);
    const spike = ctx.createLinearGradient(-22, -22, 22, 22);
    if (stunned) { spike.addColorStop(0, '#fef9c3'); spike.addColorStop(1, '#ca8a04'); ctx.fillStyle = spike; ctx.strokeStyle = '#854d0e'; }
    else { spike.addColorStop(0, '#c4b5fd'); spike.addColorStop(0.55, '#7c3aed'); spike.addColorStop(1, '#3b0764'); ctx.fillStyle = spike; ctx.strokeStyle = '#2e1065'; }
    ctx.lineWidth = 1.8; starPath(0, 0, 22, 13.5, 12, 0); ctx.fill(); ctx.stroke();
    ctx.restore();
    const body = ctx.createRadialGradient(-4, -5, 2, 0, 0, 17);
    if (stunned) { body.addColorStop(0, '#fefce8'); body.addColorStop(0.55, '#fde047'); body.addColorStop(1, '#ca8a04'); ctx.strokeStyle = '#854d0e'; }
    else { body.addColorStop(0, '#e9d5ff'); body.addColorStop(0.5, '#8b5cf6'); body.addColorStop(1, '#4c1d95'); ctx.strokeStyle = '#2e1065'; }
    ctx.fillStyle = body; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, 14.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'; ctx.beginPath(); ctx.ellipse(-5, -6.5, 4.4, 2.6, -0.5, 0, Math.PI * 2); ctx.fill();
    if (stunned) {
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      for (const ox of [-5.2, 5.2]) { ctx.beginPath(); ctx.moveTo(ox - 3.2, -5.4); ctx.lineTo(ox + 3.2, 0.4); ctx.moveTo(ox + 3.2, -5.4); ctx.lineTo(ox - 3.2, 0.4); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, 6, 2.8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      // orbiting dizzy stars
      for (let i = 0; i < 2; i += 1) { const a = now / 300 + i * Math.PI; ctx.fillStyle = '#fef9c3'; starPath(Math.cos(a) * 23, -20 + Math.sin(a) * 4, 4, 1.8, 4, 0); ctx.fill(); }
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(0, 0, 27, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(u.stunTimer / STUN_TIME, 0, 1)); ctx.stroke();
      ctx.fillStyle = '#fef9c3'; ctx.font = '900 9px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(`${Math.ceil(u.stunTimer)}s`, 0, 30);
    } else {
      const look = Core.DIRS[u.dir].c * 1.8, lookY = Core.DIRS[u.dir].r * 1.5;
      ctx.fillStyle = '#f8fafc'; for (const ox of [-5.4, 5.4]) { ctx.beginPath(); ctx.ellipse(ox, -2.5, 4.4, 5.2, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#1e1b4b'; for (const ox of [-5.4, 5.4]) { ctx.beginPath(); ctx.arc(ox + look, -2 + lookY, 2.3, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#ffffff'; for (const ox of [-5.4, 5.4]) { ctx.beginPath(); ctx.arc(ox + look - 0.8, -3 + lookY, 0.9, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = '#2e1065'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 7, 4, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
      ctx.strokeStyle = '#2e1065'; ctx.beginPath(); ctx.moveTo(-8.5, -7.5); ctx.lineTo(-3, -5.2); ctx.moveTo(8.5, -7.5); ctx.lineTo(3, -5.2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBubbles(now, g, pal) {
    const p = g.player; if (!p) return;
    let vx, vy, rot = 0;
    const swinging = p.swing > 0;
    if (swinging) {
      const spin = clamp(p.swing / SWING_TIME, 0, 1), ang = -spin * 1.35;
      vx = cellX(p.c) + Math.sin(ang) * 11; vy = cellY(p.r) - 2 + Math.cos(ang) * 11 - 11; rot = ang * 0.8;
    } else {
      const k = p.moving ? clamp(p.progress / STEP_TIME, 0, 1) : 0; vx = lerp(cellX(p.fromC), cellX(p.c), k); vy = lerp(cellY(p.fromR), cellY(p.r), k);
    }
    const fade = p.invuln > 0 && Math.floor(now / 70) % 2 === 0;
    // shadow on the sand
    if (!swinging) { ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#020617'; ctx.beginPath(); ctx.ellipse(vx, vy + 17, 16, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    ctx.save(); ctx.translate(vx, vy);
    if (swinging) { ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 1.6); ctx.stroke(); ctx.setLineDash([]); }
    if (p.invuln > 0) {
      ctx.save(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, 25 + Math.sin(now / 130) * 1.6, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 4; i += 1) { const a = now / 600 + (i * Math.PI) / 2; ctx.fillStyle = 'rgba(224, 242, 254, 0.8)'; ctx.beginPath(); ctx.arc(Math.cos(a) * 25, Math.sin(a) * 25, 2.4, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    if (fade) ctx.globalAlpha = 0.55;
    ctx.rotate(rot);
    const dirX = Core.DIRS[p.dir].c, dirY = Core.DIRS[p.dir].r;
    // tail fin behind facing direction
    const tailWag = Math.sin(now / 110) * 0.22, backX = -dirX, backY = -dirY;
    ctx.save(); ctx.translate(backX * 15, backY * 15); ctx.rotate(Math.atan2(dirY, dirX) + Math.PI + tailWag);
    ctx.fillStyle = '#fb7185'; ctx.strokeStyle = '#881337'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-8, -11, -17, -9); ctx.quadraticCurveTo(-11, 0, -17, 9); ctx.quadraticCurveTo(-8, 11, 0, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    // body
    const body = ctx.createRadialGradient(-5, -6, 2, 0, 0, 24); body.addColorStop(0, '#fecdd3'); body.addColorStop(0.45, '#fb7185'); body.addColorStop(1, '#9f1239');
    ctx.fillStyle = body; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(0, 0, 17, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // belly + highlight
    ctx.fillStyle = 'rgba(255, 241, 242, 0.5)'; ctx.beginPath(); ctx.ellipse(0, 6.5, 9.5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)'; ctx.beginPath(); ctx.ellipse(-6, -8.5, 5, 3, -0.5, 0, Math.PI * 2); ctx.fill();
    // crest / little fin on top
    ctx.fillStyle = '#f472b6'; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(-6, -14); ctx.quadraticCurveTo(-3, -24, 1, -16); ctx.quadraticCurveTo(6, -23, 8, -13); ctx.closePath(); ctx.fill(); ctx.stroke();
    // eyes track facing direction
    const lx = dirX * 2.3, ly = dirY * 2.1, blink = Math.floor(now / 2400 + 0.5) % 4 === 0 && (now % 2400) < 100;
    ctx.fillStyle = '#fffbeb'; for (const ox of [-6, 6]) { ctx.beginPath(); ctx.ellipse(ox, -3, 4.9, blink ? 0.9 : 5.7, 0, 0, Math.PI * 2); ctx.fill(); }
    if (!blink) { ctx.fillStyle = '#0f172a'; for (const ox of [-6, 6]) { ctx.beginPath(); ctx.arc(ox + lx, -2.6 + ly, 2.55, 0, Math.PI * 2); ctx.fill(); } ctx.fillStyle = '#ffffff'; for (const ox of [-6, 6]) { ctx.beginPath(); ctx.arc(ox + lx - 0.8, -3.8 + ly, 1.05, 0, Math.PI * 2); ctx.fill(); } }
    ctx.fillStyle = 'rgba(251, 113, 133, 0.5)'; ctx.beginPath(); ctx.arc(-11.2, 4, 2.8, 0, Math.PI * 2); ctx.arc(11.2, 4, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 4.8, 3.8, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
    // arms: extend toward the queued direction (or swing direction) while grabbing/turning
    const want = swinging ? p.dir : (g.wantDir || null);
    const armDirs = want ? [want] : [];
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 6.2; ctx.lineCap = 'round';
    for (const ad of armDirs) { const ax = Core.DIRS[ad].c, ay = Core.DIRS[ad].r; ctx.strokeStyle = '#9f1239'; ctx.lineWidth = 7.2; ctx.beginPath(); ctx.moveTo(ax * 8, ay * 8 + 2); ctx.lineTo(ax * 25, ay * 25 + 2); ctx.stroke(); ctx.strokeStyle = '#fecdd3'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(ax * 8, ay * 8 + 2); ctx.lineTo(ax * 24, ay * 24 + 2); ctx.stroke(); ctx.fillStyle = '#fffbeb'; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(ax * 26, ay * 26 + 2, 4.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    // idle side hands
    ctx.fillStyle = '#fda4af'; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.7;
    const sideA = Math.atan2(dirY, dirX) + Math.PI / 2; const hx = Math.cos(sideA) * 16.5, hy = 3 + Math.sin(sideA) * 16.5 * 0.4;
    if (!armDirs.length) { ctx.beginPath(); ctx.arc(hx, 4, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(-hx, 4, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }

  function drawWaves(now) {
    state.waves.forEach((w) => {
      const a = Math.max(0, w.life / w.maxLife), prog = 1 - a, ox = cellX(w.c), oy = cellY(w.r), ang = dirAngle(w.dir), R = 24 + prog * (WAVE_RANGE * CELL + 14);
      ctx.save(); ctx.globalAlpha = Math.min(1, a * 2.2);
      const rg = ctx.createRadialGradient(ox, oy, 2, ox, oy, 30); rg.addColorStop(0, 'rgba(224, 242, 254, 0.9)'); rg.addColorStop(1, 'rgba(103, 232, 249, 0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(ox, oy, 30, 0, Math.PI * 2); ctx.fill();
      for (let k = 0; k < 3; k += 1) {
        const r2 = R - k * 20; if (r2 <= 5) continue;
        const width = k === 0 ? 7 : k === 1 ? 4.5 : 3, alpha = (k === 0 ? 1 : k === 1 ? 0.75 : 0.5) * a;
        ctx.globalAlpha = Math.min(1, alpha * 1.8);
        ctx.strokeStyle = k === 0 ? '#a5f3fc' : k === 1 ? '#fef08a' : '#ffffff'; ctx.lineWidth = width; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(ox, oy, r2, ang - 0.62, ang + 0.62); ctx.stroke();
      }
      // sparkle at the leading edge
      const lx = ox + Math.cos(ang) * R, ly = oy + Math.sin(ang) * R; ctx.globalAlpha = Math.min(1, a * 2); ctx.fillStyle = '#fef9c3'; starPath(lx, ly, 9, 3.6, 4, now / 180); ctx.fill();
      ctx.restore();
    });
  }

  function drawEffects(now) {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    drawWaves(now);
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); starPath(0, 0, p.size * 2.2, p.size, 4, 0); ctx.fill(); } else if (p.bubble) { ctx.strokeStyle = p.color; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(p.x - p.size * 0.3, p.y - p.size * 0.3, p.size * 0.25, 0, Math.PI * 2); ctx.fill(); } else if (p.heart) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); heartPath(0, 0, p.size); ctx.fill(); } else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); } ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 24px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 8, 23, 0.92)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#0a1838'); header.addColorStop(0.55, '#1e3a8a'); header.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(103, 232, 249, 0.8)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('cluclu.logo'), 24, 21);
    ctx.fillStyle = 'rgba(165, 243, 252, 0.85)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('cluclu.logoSub'), 25, 41);
    const total = g.ingots.length || 1, found = g.ingots.filter(i => i.taken).length, ratio = clamp(found / total, 0, 1);
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('cluclu.headerRoom'), { stage: g.stage, max: g.maxStage }), W - 26, 13);
    ctx.fillStyle = '#fbcfe8'; ctx.fillText(format(t('cluclu.headerLives'), { lives: g.lives }), W - 26, 27);
    ctx.fillStyle = '#fef08a'; ctx.fillText(format(t('cluclu.headerIngots'), { found, total }), W - 26, 41);
    const bx = 246, bw = W - 176 - bx, by = 40, bh = 8;
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(165, 243, 252, 0.78)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('cluclu.headerGoal'), bx, 30);
    rr(bx, by, bw, bh, 4); ctx.fillStyle = 'rgba(224, 242, 254, 0.16)'; ctx.fill();
    if (ratio > 0) { rr(bx, by, Math.max(6, bw * ratio), bh, 4); const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, '#38bdf8'); pg.addColorStop(0.55, '#fde047'); pg.addColorStop(1, '#fb7185'); ctx.fillStyle = pg; ctx.fill(); }
    for (let i = 0; i < total; i += 1) { const px = bx + (bw * i) / Math.max(1, total - 1); ctx.fillStyle = 'rgba(2, 8, 23, 0.5)'; ctx.beginPath(); ctx.arc(px, by + bh / 2, 4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = i < found ? '#fef9c3' : (i === found ? '#fde047' : 'rgba(224, 242, 254, 0.35)'); ctx.beginPath(); ctx.arc(px, by + bh / 2, 2.4, 0, Math.PI * 2); ctx.fill(); }
    // gold bar icon at the end
    ctx.save(); ctx.translate(bx + bw + 15, by + bh / 2); ctx.rotate(-0.15); ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.5; rr(-7, -4, 14, 8, 2); ctx.fill(); ctx.stroke(); ctx.restore();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 560, height = 86, x = (W - width) / 2, y = 284;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(6, 20, 40, 0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.92)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(165, 243, 252, 0.95)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59);
    ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game, pal = STAGE_PALETTES[g.stage - 1] || STAGE_PALETTES[0];
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now, g, pal); drawBoardBase(now, g, pal); drawHoles(now, g, pal); drawPosts(now, g, pal); drawIngots(now, g);
    g.uniras.forEach((u) => drawUnira(now, g, u));
    drawBubbles(now, g, pal); drawEffects(now);
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('cluclu.readyStatus');
    if (g.phase === 'won') return t('cluclu.wonStatus');
    if (g.phase === 'lost') return t('cluclu.lostStatus');
    const found = g.ingots.filter(i => i.taken).length;
    return format(t('cluclu.playingStatus'), { stage: g.stage, max: g.maxStage, name: roomName(g), found, total: g.ingots.length });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, found = g.ingots.filter(i => i.taken).length;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); stageEl.textContent = `${g.stage} / ${g.maxStage}`; ingotsEl.textContent = `${found} / ${g.ingots.length}`; roomEl.textContent = roomName(g); facingEl.textContent = g.player ? dirLabel(g.player.dir) : '—';
    bestEl.textContent = state.best === null ? t('cluclu.bestNone') : format(t('cluclu.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const g = state.game, playing = g.phase === 'playing', now = performance.now(), held = activeHeldDir();
    [dirButtons.up, dirButtons.down, dirButtons.left, dirButtons.right, waveButton].forEach((b) => { if (b) b.disabled = !playing; });
    Object.keys(dirButtons).forEach((key) => { if (dirButtons[key]) dirButtons[key].classList.toggle('is-active', held === key || (g.wantDir === key && g.wantTimer > 0 && playing)); });
    if (waveButton) waveButton.classList.toggle('is-active', now < state.waveActiveUntil);
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('cluclu.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('cluclu.readyTitle'); journeyText.textContent = t('cluclu.readyText'); journeyNext.textContent = t('cluclu.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('cluclu.readyTitle'); journeyText.textContent = t('cluclu.readyText'); journeyNext.textContent = t('cluclu.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('cluclu.wonTitle'); journeyText.textContent = format(t('cluclu.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('cluclu.playAgain'); }
    else { journeyTitle.textContent = t('cluclu.lostTitle'); journeyText.textContent = format(t('cluclu.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('cluclu.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); updateButtonStates(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, opts) {
    const o = opts || {};
    for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift === undefined ? 25 : o.lift), life: (o.life || 0.7) * (0.5 + Math.random() * 0.6), maxLife: o.life || 0.7, color, size: (o.size || 2.6) * (0.6 + Math.random()), star: !!o.star, bubble: !!o.bubble, heart: !!o.heart, rot: Math.random() * Math.PI }); }
  }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 96, W - 96), y: clamp(y, HEADER_H + 28, H - 28), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.bubble ? -35 : 140) * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.waves.forEach((w) => { w.life -= dt; }); state.waves = state.waves.filter((w) => w.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleWave(w) {
    state.waves.push({ c: w.c, r: w.r, dir: w.dir, cells: w.cells, hits: w.hits, life: 0.42, maxLife: 0.42 });
    state.waveActiveUntil = performance.now() + 180;
    if (w.hits.length) {
      const first = w.cells.find((cell) => w.hits.some((id) => { const u = state.game.uniras.find((x) => x.id === id); return u && u.c === cell.c && u.r === cell.r; })) || { c: w.c + Core.DIRS[w.dir].c, r: w.r + Core.DIRS[w.dir].r };
      popup(cellX(first.c), cellY(first.r) - 26, format(t('cluclu.stunPopup'), { count: w.hits.length }), '#fef08a', false, 0.9);
      state.game.uniras.forEach((u) => { if (w.hits.includes(u.id)) { ring(cellX(u.c), cellY(u.r), 'rgba(253, 224, 71, ALPHA)', 0.45); burst(cellX(u.c), cellY(u.r), '#fde047', 8, 110, { star: true, size: 2.2 }); } });
    }
    updateButtonStates();
  }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'step') { if (Math.random() < 0.45) state.particles.push({ x: cellX(event.fromC) + (Math.random() - 0.5) * 18, y: cellY(event.fromR) + (Math.random() - 0.5) * 18, vx: (Math.random() - 0.5) * 14, vy: -16 - Math.random() * 16, life: 0.55, maxLife: 0.55, color: 'rgba(186, 230, 253, 0.75)', size: 2 + Math.random() * 2, bubble: true, rot: 0 }); }
      else if (event.type === 'turn') { burst(cellX(event.c), cellY(event.r), '#fde68a', 8, 90, { lift: 8, size: 2 }); ring(cellX(event.c), cellY(event.r), 'rgba(253, 224, 71, ALPHA)', 0.32); }
      else if (event.type === 'bounce') { burst(cellX(event.c), cellY(event.r), '#bae6fd', 6, 75, { lift: 8, size: 1.8, bubble: true }); }
      else if (event.type === 'ingot') {
        burst(event.x, event.y, '#fde047', 20, 180, { star: true, size: 2.8 }); burst(event.x, event.y, '#fff7ed', 9, 120, { star: true, size: 2.2 });
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.5); popup(event.x, event.y - 26, format(t('cluclu.ingotPopup'), { points: event.points }), '#fef08a', false, 0.95);
        state.flashUntil = Math.max(state.flashUntil, now + 70); state.flashColor = 'rgba(254, 240, 138, 0.12)';
      }
      else if (event.type === 'uniraKO') {
        burst(event.x, event.y, '#fde047', 22, 200, { star: true, size: 2.8 }); burst(event.x, event.y, '#c4b5fd', 14, 150, { size: 2.2 });
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.55); popup(event.x, event.y - 30, format(t('cluclu.koPopup'), { points: event.points }), '#fef08a', false, 1.0); state.shakeUntil = Math.max(state.shakeUntil, now + 150);
      }
      else if (event.type === 'push') { ring(event.x, event.y, 'rgba(226, 232, 240, ALPHA)', 0.32); burst(event.x, event.y, '#e2e8f0', 6, 80, { lift: 8, size: 1.9, bubble: true }); }
      else if (event.type === 'uniraWake') { ring(event.x, event.y, 'rgba(167, 139, 250, ALPHA)', 0.32); }
      else if (event.type === 'holeOpen') {
        burst(event.x, event.y, '#a855f7', 16, 150, { lift: 18, size: 2.4 }); burst(event.x, event.y, '#38bdf8', 8, 100, { lift: 10, size: 2, bubble: true });
        ring(event.x, event.y, 'rgba(168, 85, 247, ALPHA)', 0.55); popup(event.x, event.y - 32, t('cluclu.holePopup'), '#e9d5ff', false, 1.1); state.shakeUntil = Math.max(state.shakeUntil, now + 140);
      }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 26, 210); burst(event.x, event.y, '#fde68a', 12, 150); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55);
        const key = event.reason === 'time' ? 'cluclu.timePopup' : event.reason === 'hole' ? 'cluclu.hitHolePopup' : 'cluclu.hitUniraPopup';
        popup(W / 2, 300, t(key), '#fecaca', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300; clearInputState();
      }
      else if (event.type === 'respawn') { burst(event.x, event.y - 22, '#bae6fd', 10, 90, { bubble: true }); ring(event.x, event.y - 22, 'rgba(147, 197, 253, ALPHA)', 0.55); }
      else if (event.type === 'stageClear') { burst(W / 2, 300, '#fde047', 30, 240, { star: true, size: 2.8 }); burst(W / 2, 300, '#fb7185', 16, 190, { star: true, size: 2.4 }); popup(W / 2, 198, format(t('cluclu.stageClearPopup'), { stage: event.stage, bonus: event.bonus }), '#fef08a', true, 1.25); clearInputState(); }
      else if (event.type === 'stageStart') { state.banner = { title: format(t('cluclu.stageBanner'), { stage: event.stage, name: roomName(g) }), sub: t('cluclu.stageBannerSub'), until: now + 1450 }; state.logLang = null; state.logLength = -1; renderLog(); clearInputState(); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 300, '#fde047', 50, 260, { star: true, size: 2.8 }); burst(W / 2, 300, '#38bdf8', 28, 210, { star: true, size: 2.6 }); state.banner = { title: t('cluclu.wonBanner'), sub: format(t('cluclu.wonBannerSub'), { bonus: event.bonus }), until: now + 1950 }; }
        else { state.banner = { title: t('cluclu.lostBanner'), sub: format(t('cluclu.lostBannerSub'), { score: event.score }), until: now + 1600 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function pressWave() {
    const g = state.game; if (g.phase !== 'playing') return null;
    const w = Core.fireWave(g);
    if (w) { handleWave(w); return w; }
    return null;
  }
  function pressDir(dir) { const g = state.game; if (g.phase !== 'playing') return; Core.setTurn(g, dir); updateButtonStates(); }
  function clearInputState() { heldDirs.length = 0; pointerDirs.clear(); state.accumulator = 0; }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const held = activeHeldDir(); if (held) Core.setTurn(g, held);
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
    state.particles = []; state.rings = []; state.popups = []; state.waves = []; state.flashUntil = 0; state.shakeUntil = 0; state.waveActiveUntil = 0; state.waveSeq = 1;
    state.banner = { title: t('cluclu.bannerTitle'), sub: t('cluclu.bannerSub'), until: performance.now() + 1350 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = keyName(raw);
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); if (!event.repeat) pressDir(dir); return; }
    if (isWaveKey(raw)) { event.preventDefault(); if (!event.repeat) pressWave(); }
  });
  document.addEventListener('keyup', (event) => { const dir = dirFromKey(event.key); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); updateButtonStates(); } });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindDirButton(btn, dir) {
    if (!btn) return;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerDirs.set(event.pointerId, dir); pressDir(dir); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (pointerDirs.delete(event.pointerId)) updateButtonStates(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressDir(dir); });
  }
  Object.keys(dirButtons).forEach((key) => bindDirButton(dirButtons[key], key));
  if (waveButton) {
    waveButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase === 'playing') { pressWave(); canvas.focus({ preventScroll: true }); } updateButtonStates(); });
    waveButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressWave(); });
  }
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.CluCluGame = { getState: () => state.game, getBest: () => state.best, getFx: () => ({ waves: state.waves.map(w => Object.assign({}, w)), popups: state.popups.length, particles: state.particles.length }) };
})();
