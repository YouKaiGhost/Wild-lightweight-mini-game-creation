(function () {
  const Core = window.LoloCore;
  if (!Core) return;
  const canvas = document.getElementById('lolo-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('lolo-journey'), journeyTitle = $('lolo-journey-title'), journeyText = $('lolo-journey-text'), journeyNext = $('lolo-journey-next');
  const logEl = $('lolo-log'), statusDot = $('lolo-status-dot'), statusText = $('lolo-status-text');
  const scoreEl = $('lolo-score'), livesEl = $('lolo-lives'), stageEl = $('lolo-stage'), heartsEl = $('lolo-hearts'), roomEl = $('lolo-room'), bestEl = $('lolo-best');
  const newButton = $('lolo-new'), castButton = $('lolo-cast');
  const dirButtons = { up: $('lolo-up'), down: $('lolo-down'), left: $('lolo-left'), right: $('lolo-right') };
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, COLS = Core.COLS, ROWS = Core.ROWS, CELL = Core.CELL, GX = Core.GRID_X, GY = Core.GRID_Y;
  const FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-lolo-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], beams: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastPointerAt: 0, pulseDir: null, pulseDirUntil: 0, castActiveUntil: 0, castFlashUntil: 0
  };
  const heldDirs = [], pointerSteer = new Map();
  const PALETTES = {
    1: { bgA: '#1e1b4b', bgB: '#4c1d95', floorA: '#ede9fe', floorB: '#ddd6fe', floorEdge: 'rgba(76, 29, 149, 0.16)', wallA: '#8b5cf6', wallB: '#3b0764', wallTop: '#c4b5fd', frame: 'rgba(196, 181, 253, 0.55)', accent: '#f472b6', gold: '#fde047' },
    2: { bgA: '#042f2e', bgB: '#115e59', floorA: '#d1fae5', floorB: '#a7f3d0', floorEdge: 'rgba(19, 78, 74, 0.16)', wallA: '#2dd4bf', wallB: '#134e4a', wallTop: '#99f6e4', frame: 'rgba(153, 246, 228, 0.5)', accent: '#f472b6', gold: '#fde047' },
    3: { bgA: '#451a03', bgB: '#78350f', floorA: '#fef3c7', floorB: '#fde68a', floorEdge: 'rgba(120, 53, 15, 0.16)', wallA: '#d97706', wallB: '#78350f', wallTop: '#fcd34d', frame: 'rgba(253, 230, 138, 0.55)', accent: '#e879f9', gold: '#fef08a' }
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
  function cellX(c) { return GX + c * CELL + CELL / 2; }
  function cellY(r) { return GY + r * CELL + CELL / 2; }
  function roomForStage(n) { return t(n === 1 ? 'lolo.roomGate' : n === 2 ? 'lolo.roomVault' : 'lolo.roomChamber'); }
  function roomName(g) { return roomForStage(g.stage); }
  function dirFromKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; if (k === 'ArrowUp' || k === 'w') return 'up'; if (k === 'ArrowDown' || k === 's') return 'down'; return null; }
  function isCastKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === 'x' || k === 'c' || k === 'k'; }
  function activeDir() {
    if (pointerSteer.size) { let last = null; for (const v of pointerSteer.values()) last = v; return last; }
    if (heldDirs.length) return heldDirs[heldDirs.length - 1];
    if (state.pulseDir && performance.now() < state.pulseDirUntil) return state.pulseDir;
    return null;
  }

  function drawBackdrop(now, g, pal) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H); bg.addColorStop(0, pal.bgA); bg.addColorStop(1, pal.bgB);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // side drapes / banners
    for (const side of [-1, 1]) {
      const x = side < 0 ? 0 : W - 44;
      const grd = ctx.createLinearGradient(x, 0, x + 44, 0); grd.addColorStop(0, 'rgba(15, 23, 42, 0.35)'); grd.addColorStop(0.5, 'rgba(255, 255, 255, 0.08)'); grd.addColorStop(1, 'rgba(15, 23, 42, 0.3)');
      ctx.fillStyle = grd; ctx.fillRect(x, HEADER_H, 44, H - HEADER_H);
      for (let i = 0; i < 4; i += 1) { const ty = HEADER_H + 60 + i * 132; const glow = ctx.createRadialGradient(side < 0 ? 26 : W - 26, ty, 2, side < 0 ? 26 : W - 26, ty, 28); glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)'); glow.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(side < 0 ? 26 : W - 26, ty, 28, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(side < 0 ? 26 : W - 26, ty + Math.sin(now / 160 + i) * 2, 5, 0, Math.PI * 2); ctx.fill(); }
    }
    // top curtain swag under header
    ctx.fillStyle = 'rgba(15, 10, 35, 0.28)'; ctx.beginPath(); ctx.moveTo(0, HEADER_H); ctx.quadraticCurveTo(W / 2, HEADER_H + 34, W, HEADER_H); ctx.lineTo(W, HEADER_H + 12); ctx.quadraticCurveTo(W / 2, HEADER_H + 46, 0, HEADER_H + 12); ctx.closePath(); ctx.fill();
    // grid frame shadow + border
    ctx.fillStyle = 'rgba(2, 6, 23, 0.4)'; rr(GX - 10, GY - 8, COLS * CELL + 20, ROWS * CELL + 24, 18); ctx.fill();
    ctx.strokeStyle = pal.frame; ctx.lineWidth = 4; rr(GX - 8, GY - 8, COLS * CELL + 16, ROWS * CELL + 16, 16); ctx.stroke();
  }

  function drawGrid(now, g, pal) {
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const x = GX + c * CELL, y = GY + r * CELL;
        if (!g.walls[r][c]) {
          ctx.fillStyle = (r + c) % 2 === 0 ? pal.floorA : pal.floorB; rr(x + 1.5, y + 1.5, CELL - 3, CELL - 3, 8); ctx.fill();
          ctx.strokeStyle = pal.floorEdge; ctx.lineWidth = 1.2; rr(x + 1.5, y + 1.5, CELL - 3, CELL - 3, 8); ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'; rr(x + 8, y + 7, 14, 3, 1.5); ctx.fill();
        } else {
          const wg = ctx.createLinearGradient(0, y, 0, y + CELL); wg.addColorStop(0, pal.wallA); wg.addColorStop(0.55, pal.wallB); wg.addColorStop(1, '#0f0a1e');
          ctx.fillStyle = wg; rr(x + 1, y + 1, CELL - 2, CELL - 2, 7); ctx.fill();
          ctx.fillStyle = pal.wallTop; rr(x + 3, y + 2, CELL - 6, 5, 2.5); ctx.fill();
          ctx.strokeStyle = 'rgba(10, 6, 24, 0.32)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(x + 2, y + 27); ctx.lineTo(x + CELL - 2, y + 27); ctx.moveTo(x + 26, y + 27); ctx.lineTo(x + 26, y + CELL - 2); ctx.moveTo(x + 2, y + 40); ctx.lineTo(x + 26, y + 40); ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'; rr(x + 7, y + 11, 12, 3, 1.5); ctx.fill();
        }
      }
    }
  }

  function drawHeartTile(h, now, pal) {
    const x = cellX(h.c), y = cellY(h.r), bob = Math.sin(now / 260 + h.id * 1.4) * 2;
    ctx.save(); ctx.translate(x, y + bob);
    if (h.special) { const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 30); glow.addColorStop(0, 'rgba(253, 224, 71, 0.6)'); glow.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)'; rr(-18, -10, 38, 32, 9); ctx.fill();
    ctx.fillStyle = h.special ? '#fef9c3' : '#ffffff'; ctx.strokeStyle = h.special ? '#f59e0b' : '#c4b5fd'; ctx.lineWidth = h.special ? 3 : 2;
    rr(-19, -19, 38, 38, 9); ctx.fill(); ctx.stroke();
    if (h.special) { ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.5; rr(-15, -15, 30, 30, 6); ctx.stroke(); }
    const hy = 1, col = h.special ? '#f59e0b' : '#fb7185';
    ctx.fillStyle = col; ctx.strokeStyle = h.special ? '#b45309' : '#9d174d'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, hy + 9); ctx.bezierCurveTo(-15, hy - 2, -10, hy - 13, 0, hy - 5); ctx.bezierCurveTo(10, hy - 13, 15, hy - 2, 0, hy + 9); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'; ctx.beginPath(); ctx.ellipse(-5, hy - 5, 3, 2, -0.4, 0, Math.PI * 2); ctx.fill();
    if (h.special) { ctx.fillStyle = '#b45309'; ctx.font = '900 8px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+2', 0, 12); }
    ctx.restore();
  }

  function drawBlock(b, pal) {
    const x = cellX(b.c), y = cellY(b.r);
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.32)'; rr(-17, -12, 38, 34, 9); ctx.fill();
    const g = ctx.createLinearGradient(0, -20, 0, 20); g.addColorStop(0, '#6ee7b7'); g.addColorStop(0.45, '#10b981'); g.addColorStop(1, '#065f46');
    ctx.fillStyle = g; ctx.strokeStyle = '#064e3b'; ctx.lineWidth = 2.2; rr(-19, -19, 38, 38, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(209, 250, 229, 0.75)'; ctx.beginPath(); ctx.moveTo(-13, -13); ctx.lineTo(2, -15); ctx.lineTo(-4, -3); ctx.lineTo(-15, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(6, 78, 59, 0.4)'; ctx.beginPath(); ctx.moveTo(15, 14); ctx.lineTo(15, -2); ctx.lineTo(3, 4); ctx.lineTo(2, 15); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-12, -9); ctx.lineTo(-5, -4); ctx.lineTo(-12, 0); ctx.lineTo(-5, 5); ctx.stroke();
    ctx.restore();
  }

  function drawChest(g, now, pal) {
    const x = cellX(g.chest.c), y = cellY(g.chest.r);
    ctx.save(); ctx.translate(x, y);
    if (g.chestOpen) {
      const glow = ctx.createRadialGradient(0, -4, 4, 0, -4, 36); glow.addColorStop(0, 'rgba(253, 224, 71, 0.85)'); glow.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -4, 36, 0, Math.PI * 2); ctx.fill();
      const pulse = 1 + Math.sin(now / 180) * 0.06; ctx.save(); ctx.scale(pulse, pulse);
      const gem = ctx.createLinearGradient(0, -26, 0, -4); gem.addColorStop(0, '#a5f3fc'); gem.addColorStop(1, '#0ea5e9'); ctx.fillStyle = gem; ctx.strokeStyle = '#0c4a6e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(11, -15); ctx.lineTo(0, -4); ctx.lineTo(-11, -15); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'; ctx.beginPath(); ctx.moveTo(-2, -24); ctx.lineTo(4, -17); ctx.lineTo(-2, -12); ctx.lineTo(-6, -17); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#78350f'; ctx.strokeStyle = '#3f1d0c'; ctx.lineWidth = 2.2; rr(-19, -6, 38, 15, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.moveTo(-19, -6); ctx.quadraticCurveTo(-20, -24, 0, -27); ctx.quadraticCurveTo(20, -24, 19, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbbf24'; rr(-4, -6, 8, 10, 3); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.3)'; rr(-17, -10, 38, 32, 8); ctx.fill();
      ctx.fillStyle = '#92400e'; ctx.strokeStyle = '#3f1d0c'; ctx.lineWidth = 2.2; rr(-19, -6, 38, 20, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.moveTo(-19, -6); ctx.quadraticCurveTo(-20, -24, 0, -27); ctx.quadraticCurveTo(20, -24, 19, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(-19, -8, 38, 4); ctx.fillRect(-4, -8, 8, 18); ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(0, 2, 3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(-1, 1, 1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawEnemy(e, now, pal) {
    const x = cellX(e.c), y = cellY(e.r), bob = Math.sin(now / 170 + e.id * 1.8) * 2;
    ctx.save(); ctx.translate(x, y);
    if (e.state === 'gone') {
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.45)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(0, 0, 15, now / 400, now / 400 + Math.PI * 1.7); ctx.stroke(); ctx.restore(); return;
    }
    ctx.fillStyle = 'rgba(2, 6, 23, 0.28)'; ctx.beginPath(); ctx.ellipse(0, 17, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, bob - 2);
    if (e.state === 'egg') {
      const eg = ctx.createLinearGradient(0, -20, 0, 20); eg.addColorStop(0, '#fff7ed'); eg.addColorStop(1, '#fdba74'); ctx.fillStyle = eg; ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, 0, 15, 19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.ellipse(-5, -6, 3.4, 4.4, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(6, 4, 3, 3.8, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(-3, 9, 2.4, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'; ctx.beginPath(); ctx.ellipse(-6, -9, 2.4, 4, 0.4, 0, Math.PI * 2); ctx.fill();
      if (e.eggTimer < 2.2) { ctx.strokeStyle = e.eggTimer < 1.1 ? '#fb7185' : '#fbbf24'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(e.eggTimer / 2.2, 0, 1)); ctx.stroke(); }
    } else {
      const colors = e.type === 'imp' ? ['#fda4af', '#e11d48', '#881337'] : e.type === 'goblin' ? ['#bef264', '#65a30d', '#365314'] : ['#d8b4fe', '#9333ea', '#581c87'];
      const body = ctx.createRadialGradient(-5, -7, 2, 0, -2, 20); body.addColorStop(0, colors[0]); body.addColorStop(0.5, colors[1]); body.addColorStop(1, colors[2]);
      ctx.fillStyle = body; ctx.strokeStyle = colors[2]; ctx.lineWidth = 2.2;
      if (e.type === 'shade') { ctx.beginPath(); ctx.moveTo(-16, 8); ctx.quadraticCurveTo(-19, -18, 0, -20); ctx.quadraticCurveTo(19, -18, 16, 8); ctx.lineTo(12, 15); ctx.lineTo(6, 9); ctx.lineTo(0, 16); ctx.lineTo(-6, 9); ctx.lineTo(-12, 15); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      else { ctx.beginPath(); ctx.ellipse(0, 0, 16, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      if (e.type === 'imp') { ctx.fillStyle = colors[1]; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 8, -12); ctx.lineTo(sx * 13, -24); ctx.lineTo(sx * 3, -14); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
      if (e.type === 'goblin') { ctx.fillStyle = colors[1]; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 12, -4); ctx.lineTo(sx * 23, -12); ctx.lineTo(sx * 14, 2); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
      ctx.fillStyle = '#f8fafc'; for (const ox of [-6, 6]) { ctx.beginPath(); ctx.arc(ox, -4, 4.6, 0, Math.PI * 2); ctx.fill(); }
      const look = Math.sin(now / 900 + e.id) * 1.6; ctx.fillStyle = '#0f172a'; for (const ox of [-6, 6]) { ctx.beginPath(); ctx.arc(ox + look, -3.6, 2.1, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = colors[2]; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(0, 4, 4.2, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
      ctx.fillStyle = colors[2]; rr(-11, 13, 8, 5, 2.5); ctx.fill(); rr(3, 13, 8, 5, 2.5); ctx.fill();
    }
    ctx.restore();
  }

  function drawLolo(now, g, pal) {
    const p = g.player, x = cellX(p.c), y = cellY(p.r);
    if (p.invuln > 0 && g.phase === 'playing' && Math.floor(now / 65) % 2 === 0) return;
    const bob = Math.sin(now / 190) * 2, look = p.facing === 'left' ? -2.5 : p.facing === 'right' ? 2.5 : 0, lookY = p.facing === 'up' ? -2.5 : p.facing === 'down' ? 2 : 0;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.32)'; ctx.beginPath(); ctx.ellipse(0, 18, 16, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, bob - 2);
    // feet
    ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.8; rr(-13, 11, 11, 7, 3.5); ctx.fill(); ctx.stroke(); rr(2, 11, 11, 7, 3.5); ctx.fill(); ctx.stroke();
    // body
    const body = ctx.createRadialGradient(-6, -8, 2, 0, 0, 23); body.addColorStop(0, '#bfdbfe'); body.addColorStop(0.5, '#3b82f6'); body.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = body; ctx.strokeStyle = '#172554'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'; ctx.beginPath(); ctx.ellipse(-7, -9, 5, 3.2, -0.5, 0, Math.PI * 2); ctx.fill();
    // face
    ctx.fillStyle = '#f8fafc'; for (const ox of [-7, 7]) { ctx.beginPath(); ctx.ellipse(ox, -3, 6.2, 7, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#0f172a'; for (const ox of [-7, 7]) { ctx.beginPath(); ctx.arc(ox + look, -3 + lookY, 3.1, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'; for (const ox of [-7, 7]) { ctx.beginPath(); ctx.arc(ox + look - 1, -4 + lookY, 1.1, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(251, 113, 133, 0.45)'; ctx.beginPath(); ctx.arc(-13, 4, 3.2, 0, Math.PI * 2); ctx.arc(13, 4, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#172554'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 4, 4.2, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
    // little hands when pushing or casting
    ctx.fillStyle = '#93c5fd'; ctx.strokeStyle = '#172554'; ctx.lineWidth = 1.6;
    const handOff = now < state.castFlashUntil ? 8 : 0;
    ctx.beginPath(); ctx.arc(-19 - handOff, 4, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(19 + handOff, 4, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    if (p.invuln > 0 && g.phase === 'playing') { ctx.save(); ctx.strokeStyle = pal.gold; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(x, y, 27, now / 250, now / 250 + Math.PI * 1.7); ctx.stroke(); ctx.restore(); }
  }

  function drawBeams() {
    state.beams.forEach((b) => {
      const a = Math.max(0, b.life / b.maxLife), x1 = cellX(b.from.c), y1 = cellY(b.from.r), x2 = cellX(b.to.c), y2 = cellY(b.to.r);
      ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)'; ctx.lineWidth = 16 * a + 4; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = '#f472b6'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.translate(x2, y2); ctx.rotate(b.life * 12); ctx.fillStyle = '#fef9c3'; ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? 15 : 6, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill();
      ctx.restore();
    });
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); } else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); } ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 24px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#312e81'); header.addColorStop(0.55, '#3b0764'); header.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.78)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 21px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('lolo.logo'), 24, 21);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.78)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('lolo.logoSub'), 25, 41);
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('lolo.headerRoom'), { stage: g.stage, max: g.maxStage }), W - 26, 13);
    ctx.fillStyle = '#fbcfe8'; ctx.fillText(format(t('lolo.headerLives'), { lives: g.lives }), W - 26, 27);
    ctx.fillStyle = '#fef08a'; ctx.fillText(format(t('lolo.headerHearts'), { found: g.heartsCollected, total: g.totalHearts }), W - 26, 41);
    const bx = 268, bw = W - 176 - bx, by = 40, bh = 7, ratio = g.totalHearts ? g.heartsCollected / g.totalHearts : 0;
    ctx.textAlign = 'left'; ctx.fillStyle = g.shots > 0 ? '#fef08a' : 'rgba(253, 230, 138, 0.62)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('lolo.headerMagic'), { shots: g.shots }), bx, 31);
    rr(bx, by, bw, bh, 3.5); ctx.fillStyle = 'rgba(254, 243, 199, 0.16)'; ctx.fill();
    if (ratio > 0) { rr(bx, by, Math.max(5, bw * ratio), bh, 3.5); const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, '#fb7185'); pg.addColorStop(1, g.chestOpen ? '#fde047' : '#f9a8d4'); ctx.fillStyle = pg; ctx.fill(); }
    const chestProgress = g.chestOpen ? 1 : ratio;
    ctx.textAlign = 'center'; ctx.fillStyle = g.chestOpen ? '#fde047' : 'rgba(253, 230, 138, 0.7)'; ctx.font = '900 11px "Trebuchet MS", sans-serif';
    ctx.fillText(g.chestOpen ? '★' : '◇', bx + bw * chestProgress, by + bh / 2 + 0.5);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.9)'; rr(bx + bw - 3, by - 3, 4, bh + 6, 2); ctx.fill();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 560, height = 82, x = (W - width) / 2, y = 232;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(30, 18, 56, 0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 30);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.94)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 57);
    ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game, pal = PALETTES[g.stage] || PALETTES[1];
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now, g, pal); drawGrid(now, g, pal);
    drawChest(g, now, pal);
    for (const h of g.hearts) if (!h.taken) drawHeartTile(h, now, pal);
    for (const b of g.blocks) drawBlock(b, pal);
    for (const e of g.enemies) drawEnemy(e, now, pal);
    drawLolo(now, g, pal); drawBeams(); drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('lolo.readyStatus');
    if (g.phase === 'won') return t('lolo.wonStatus');
    if (g.phase === 'lost') return t('lolo.lostStatus');
    if (g.chestOpen) return format(t('lolo.chestStatus'), { stage: g.stage, max: g.maxStage, name: roomName(g) });
    return format(t('lolo.playingStatus'), { stage: g.stage, max: g.maxStage, name: roomName(g), found: g.heartsCollected, total: g.totalHearts });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); stageEl.textContent = `${g.stage} / ${g.maxStage}`; heartsEl.textContent = `${g.heartsCollected} / ${g.totalHearts}`; roomEl.textContent = roomName(g);
    bestEl.textContent = state.best === null ? t('lolo.bestNone') : format(t('lolo.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', now = performance.now(), dir = activeDir();
    [dirButtons.up, dirButtons.down, dirButtons.left, dirButtons.right, castButton].forEach((b) => { if (b) b.disabled = !playing; });
    Object.keys(dirButtons).forEach((key) => { if (dirButtons[key]) dirButtons[key].classList.toggle('is-active', dir === key); });
    castButton.classList.toggle('is-active', now < state.castActiveUntil);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('lolo.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('lolo.readyTitle'); journeyText.textContent = t('lolo.readyText'); journeyNext.textContent = t('lolo.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('lolo.readyTitle'); journeyText.textContent = t('lolo.readyText'); journeyNext.textContent = t('lolo.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('lolo.wonTitle'); journeyText.textContent = format(t('lolo.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('lolo.playAgain'); }
    else { journeyTitle.textContent = t('lolo.lostTitle'); journeyText.textContent = format(t('lolo.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('lolo.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0.3 + Math.random() * 0.4, maxLife: 0.7, color, size: 1.7 + Math.random() * 2.5, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 80, W - 80), y: clamp(y, HEADER_H + 28, H - 28), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
    state.beams.forEach((b) => { b.life -= dt; }); state.beams = state.beams.filter((b) => b.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'step') burst(cellX(event.c), cellY(event.r) + 14, 'rgba(255, 255, 255, 0.75)', 3, 45);
      else if (event.type === 'push') burst(cellX(event.c), cellY(event.r) + 12, 'rgba(255, 255, 255, 0.75)', 5, 60);
      else if (event.type === 'heart') {
        const x = cellX(event.c), y = cellY(event.r);
        burst(x, y, event.special ? '#fde047' : '#fb7185', 18, 170, true); burst(x, y, '#fef3c7', 8, 120); ring(x, y, event.special ? 'rgba(253, 224, 71, ALPHA)' : 'rgba(251, 113, 133, ALPHA)', 0.45);
        popup(x, y - 28, `+${event.points}`, event.special ? '#fef08a' : '#fecdd3', false, 0.85);
        if (event.special) popup(x, y - 50, format(t('lolo.magicPopup'), { shots: 2 }), '#fde047', false, 1.0);
        state.flashUntil = now + 60; state.flashColor = 'rgba(254, 240, 138, 0.12)';
      }
      else if (event.type === 'chestOpen') { const x = cellX(event.c), y = cellY(event.r); burst(x, y, '#fde047', 26, 220, true); ring(x, y, 'rgba(253, 224, 71, ALPHA)', 0.65); popup(x, y - 34, t('lolo.chestPopup'), '#fef08a', true, 1.15); }
      else if (event.type === 'cast') {
        state.castActiveUntil = now + 150; state.castFlashUntil = now + 170;
        const from = event.from, to = event.to || event.from;
        state.beams.push({ from: { c: from.c, r: from.r }, to: { c: to.c, r: to.r }, life: 0.24, maxLife: 0.24 });
        if (!event.hit) popup(cellX(to.c), cellY(to.r), t('lolo.missPopup'), '#e9d5ff', false, 0.55);
      }
      else if (event.type === 'egg') { const x = cellX(event.c), y = cellY(event.r); burst(x, y, '#fbcfe8', 16, 160, true); ring(x, y, 'rgba(244, 114, 182, ALPHA)', 0.45); popup(x, y - 30, t('lolo.eggPopup'), '#fbcfe8', false, 0.8); }
      else if (event.type === 'blast') { const x = cellX(event.c), y = cellY(event.r); burst(x, y, '#fde047', 22, 210, true); burst(x, y, '#c084fc', 12, 150); ring(x, y, 'rgba(253, 224, 71, ALPHA)', 0.55); popup(x, y - 30, t('lolo.blastPopup'), '#fef08a', false, 0.9); state.shakeUntil = Math.max(state.shakeUntil, now + 140); }
      else if (event.type === 'revert') { const x = cellX(event.c), y = cellY(event.r); burst(x, y, '#c084fc', 14, 150); ring(x, y, 'rgba(192, 132, 252, ALPHA)', 0.4); popup(x, y - 28, t('lolo.revertPopup'), '#e9d5ff', false, 0.65); }
      else if (event.type === 'respawnEnemy') { const x = cellX(event.c), y = cellY(event.r); burst(x, y, '#a855f7', 14, 150); ring(x, y, 'rgba(168, 85, 247, ALPHA)', 0.45); }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 26, 210); burst(event.x, event.y, '#fde68a', 12, 150); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55); popup(W / 2, 300, t('lolo.hitPopup'), '#fecaca', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300;
      }
      else if (event.type === 'respawn') { burst(event.x, event.y, '#bae6fd', 10, 90); ring(event.x, event.y - 4, 'rgba(147, 197, 253, ALPHA)', 0.55); }
      else if (event.type === 'stageClear') { burst(W / 2, 300, '#fde047', 30, 240, true); burst(W / 2, 300, '#fb7185', 16, 190); popup(W / 2, 198, format(t('lolo.stageClearPopup'), { stage: event.stage, bonus: event.bonus }), '#fef08a', true, 1.25); }
      else if (event.type === 'stageStart') { state.banner = { title: format(t('lolo.stageBanner'), { stage: event.stage, name: roomForStage(event.stage) }), sub: t('lolo.stageBannerSub'), until: now + 1350 }; state.logLang = null; state.logLength = -1; renderLog(); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 300, '#fde047', 50, 260, true); burst(W / 2, 300, '#fb7185', 28, 210); state.banner = { title: t('lolo.wonBanner'), sub: format(t('lolo.wonBannerSub'), { bonus: event.bonus }), until: now + 1950 }; }
        else { state.banner = { title: t('lolo.lostBanner'), sub: format(t('lolo.lostBannerSub'), { score: event.score }), until: now + 1600 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function pressCast() { if (state.game.phase !== 'playing') return; state.castActiveUntil = performance.now() + 150; Core.cast(state.game); updateButtonStates(); }
  function clearInputState() {
    heldDirs.length = 0; pointerSteer.clear(); state.pulseDir = null; state.pulseDirUntil = 0; state.castActiveUntil = 0; state.accumulator = 0;
    if (state.game && state.game.phase === 'playing') Core.setMove(state.game, null);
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
    state.particles = []; state.rings = []; state.popups = []; state.beams = []; state.flashUntil = 0; state.shakeUntil = 0; state.castFlashUntil = 0;
    state.banner = { title: t('lolo.bannerTitle'), sub: t('lolo.bannerSub'), until: performance.now() + 1300 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); return; }
    if (isCastKey(raw)) { event.preventDefault(); if (!event.repeat) pressCast(); }
  });
  document.addEventListener('keyup', (event) => { const dir = dirFromKey(event.key); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); } });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindDirButton(btn, dir) {
    if (!btn) return;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerSteer.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) updateButtonStates(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseDir = dir; state.pulseDirUntil = performance.now() + 190; updateButtonStates(); } });
  }
  Object.keys(dirButtons).forEach((key) => bindDirButton(dirButtons[key], key));
  castButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase !== 'playing') return; pressCast(); canvas.focus({ preventScroll: true }); });
  castButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressCast(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.LoloGame = { getState: () => state.game, getBest: () => state.best };
})();
