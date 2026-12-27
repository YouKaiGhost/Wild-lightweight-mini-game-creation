(function () {
  const Core = window.KaboomCore;
  if (!Core) return;
  const canvas = document.getElementById('kaboom-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('kaboom-journey'), journeyTitle = $('kaboom-journey-title'), journeyText = $('kaboom-journey-text'), journeyNext = $('kaboom-journey-next');
  const logEl = $('kaboom-log'), statusDot = $('kaboom-status-dot'), statusText = $('kaboom-status-text');
  const scoreEl = $('kaboom-score'), bucketsEl = $('kaboom-buckets'), groupEl = $('kaboom-group'), multEl = $('kaboom-multiplier'), progressEl = $('kaboom-progress'), nextEl = $('kaboom-next-bucket'), bestEl = $('kaboom-best');
  const newButton = $('kaboom-new');
  const dirButtons = { left: $('kaboom-left'), right: $('kaboom-right') };
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, GROUND_Y = Core.GROUND_Y, BUCKET_H = Core.BUCKET_H, STACK_TOP = Core.STACK_TOP, CATCH_Y = Core.CATCH_Y, MISS_Y = Core.MISS_Y, CATCH_HALF = Core.CATCH_HALF;
  const SPAWN_Y = Core.SPAWN_Y, BOMBER_Y = Core.BOMBER_Y, BOMBER_MIN_X = Core.BOMBER_MIN_X, BOMBER_MAX_X = Core.BOMBER_MAX_X, BUCKET_MIN_X = Core.BUCKET_MIN_X, BUCKET_MAX_X = Core.BUCKET_MAX_X;
  const FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-kaboom-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], blasts: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastPointerAt: 0, laughUntil: 0, shockUntil: 0, bucketWobbleUntil: 0, bucketWobbleDir: 1, restoreUntil: 0
  };
  const heldDirs = new Set(), pointerDirs = new Map(); const pulseUntil = {};
  const STARS = Array.from({ length: 34 }, (_, i) => ({ x: 14 + ((i * 197) % 692), y: 66 + ((i * 97) % 360), r: 1 + (i % 3) * 0.7, phase: i * 1.37 }));
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function starPath(cx, cy, r, inner, points, rot) { ctx.beginPath(); for (let i = 0; i < points * 2; i += 1) { const rad = i % 2 === 0 ? r : inner, a = (i * Math.PI) / points + (rot || 0); const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.closePath(); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function dirFromKey(raw) { const k = keyName(raw); if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function activeDir() { if (pointerDirs.size) { let last = null; for (const v of pointerDirs.values()) last = v; return last; } if (heldDirs.size) { let last = null; for (const d of heldDirs) last = d; return last; } const now = performance.now(); for (const d of ['left', 'right']) if (pulseUntil[d] && now < pulseUntil[d]) return d; return null; }
  function moveAxis() { const d = activeDir(); return d === 'left' ? -1 : d === 'right' ? 1 : 0; }

  function drawBackdrop(now, g) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H); bg.addColorStop(0, '#10123d'); bg.addColorStop(0.42, '#2d1b69'); bg.addColorStop(0.78, '#1e3a8a'); bg.addColorStop(1, '#1b1238');
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // twinkling stars
    STARS.forEach((s) => { ctx.fillStyle = `rgba(254, 243, 199, ${0.35 + Math.sin(now / 1100 + s.phase) * 0.28})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); });
    // moon with soft halo
    const mg = ctx.createRadialGradient(598, 126, 8, 598, 126, 90); mg.addColorStop(0, 'rgba(254, 240, 138, 0.55)'); mg.addColorStop(1, 'rgba(254, 240, 138, 0)'); ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(598, 126, 90, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(598, 126, 38, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(217, 119, 6, 0.2)'; ctx.beginPath(); ctx.arc(586, 114, 7, 0, Math.PI * 2); ctx.arc(610, 138, 5, 0, Math.PI * 2); ctx.arc(604, 110, 3.5, 0, Math.PI * 2); ctx.fill();
    // bunting under header
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.6)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(10, 62); ctx.quadraticCurveTo(W / 2, 84, W - 10, 62); ctx.stroke();
    const cols = ['#fb7185', '#fbbf24', '#38bdf8', '#a78bfa', '#34d399'];
    for (let i = 0; i < 18; i += 1) { const u = (i + 0.5) / 18, fx = 10 + (W - 20) * u, cy = 62 + 4 * 22 * u * (1 - u) * 0.5; ctx.fillStyle = cols[i % cols.length]; ctx.beginPath(); ctx.moveTo(fx - 8, cy); ctx.lineTo(fx + 8, cy); ctx.lineTo(fx, cy + 15); ctx.closePath(); ctx.fill(); }
    // skyline silhouettes behind the roof
    ctx.fillStyle = 'rgba(10, 10, 35, 0.55)';
    const buildings = [[0, 112, 96], [112, 74, 190], [314, 92, 150], [430, 60, 210], [506, 104, 128], [626, 126, 176]];
    buildings.forEach(([bx, bh, top], bi) => { ctx.fillRect(bx, top, bw(bi), bh); });
    function bw(i) { return [110, 132, 100, 74, 112, 94][i]; }
    for (let i = 0; i < 26; i += 1) { const wx = 18 + ((i * 91) % 680), wy = 135 + ((i * 53) % 70); if ((i % 3) !== 0) { ctx.fillStyle = 'rgba(253, 224, 71, 0.35)'; ctx.fillRect(wx, wy, 7, 9); } }
    // string of fairy lights behind the bomber
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 108); ctx.quadraticCurveTo(W / 2, 158, W, 108); ctx.stroke();
    for (let i = 0; i < 13; i += 1) { const u = (i + 0.5) / 13, lx = W * u, ly = 108 + 4 * 50 * u * (1 - u) * 0.5 + 3; const on = (Math.floor(now / 450 + i) % 2) === 0; ctx.fillStyle = on ? cols[i % cols.length] : 'rgba(148, 163, 184, 0.5)'; ctx.beginPath(); ctx.arc(lx, ly, 4, 0, Math.PI * 2); ctx.fill(); }
    // steel girder ledge
    const gg = ctx.createLinearGradient(0, 192, 0, 218); gg.addColorStop(0, '#64748b'); gg.addColorStop(0.45, '#334155'); gg.addColorStop(1, '#0f172a');
    ctx.fillStyle = gg; ctx.fillRect(0, 194, W, 24); ctx.fillStyle = '#fbbf24'; ctx.fillRect(0, 194, W, 3.5); ctx.strokeStyle = 'rgba(15, 23, 42, 0.6)'; ctx.lineWidth = 2;
    for (let x = 0; x < W; x += 46) { ctx.beginPath(); ctx.moveTo(x, 197); ctx.lineTo(x + 24, 215); ctx.moveTo(x + 24, 197); ctx.lineTo(x, 215); ctx.stroke(); }
    for (let x = 16; x < W; x += 44) { ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(x, 205.5, 2.2, 0, Math.PI * 2); ctx.fill(); }
    // side fire escapes
    for (const side of [-1, 1]) { const sx = side < 0 ? 12 : W - 34; ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'; ctx.fillRect(sx, 218, 22, GROUND_Y - 218); ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)'; ctx.lineWidth = 2; for (let yy = 250; yy < GROUND_Y - 20; yy += 64) { ctx.beginPath(); ctx.moveTo(sx, yy); ctx.lineTo(sx + 22, yy); ctx.stroke(); } }
    // rooftop floor with hazard trim
    const fg = ctx.createLinearGradient(0, GROUND_Y, 0, H); fg.addColorStop(0, '#3b2f52'); fg.addColorStop(0.5, '#231a35'); fg.addColorStop(1, '#120c1f');
    ctx.fillStyle = fg; ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.save(); ctx.beginPath(); ctx.rect(0, GROUND_Y, W, 9); ctx.clip(); ctx.fillStyle = '#fbbf24'; ctx.fillRect(0, GROUND_Y, W, 9); ctx.fillStyle = '#1e1b4b'; for (let x = -20; x < W + 20; x += 30) { ctx.beginPath(); ctx.moveTo(x, GROUND_Y + 9); ctx.lineTo(x + 10, GROUND_Y + 9); ctx.lineTo(x + 22, GROUND_Y); ctx.lineTo(x + 12, GROUND_Y); ctx.closePath(); ctx.fill(); } ctx.restore();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'; ctx.fillRect(0, GROUND_Y, W, 2);
    // soft spotlight behind bucket stack
    const sg = ctx.createRadialGradient(g.bucketX, 540, 10, g.bucketX, 540, 150); sg.addColorStop(0, 'rgba(253, 224, 71, 0.12)'); sg.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(g.bucketX, 540, 150, 0, Math.PI * 2); ctx.fill();
  }

  function drawBomber(now, g) {
    const b = g.bomber, laughing = now < state.laughUntil, shocked = now < state.shockUntil, bouncing = laughing ? Math.abs(Math.sin(now / 90)) * 5 : Math.sin(now / 300) * 1.6;
    const flip = b.dir < 0 ? -1 : 1;
    ctx.save(); ctx.translate(b.x, BOMBER_Y - bouncing);
    ctx.fillStyle = 'rgba(2, 4, 16, 0.35)'; ctx.beginPath(); ctx.ellipse(0, 31 + bouncing, 24, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.scale(flip, 1);
    // legs
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-7, 14); ctx.lineTo(-8, 27); ctx.moveTo(7, 14); ctx.lineTo(9, 27); ctx.stroke();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(-9, 29, 8, 4, 0, 0, Math.PI * 2); ctx.ellipse(10, 29, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
    // striped shirt torso
    ctx.save(); rr(-17, -6, 34, 25, 9); ctx.fillStyle = '#f8fafc'; ctx.fill(); ctx.clip();
    ctx.fillStyle = '#ef4444'; for (let y = -6; y < 20; y += 8) ctx.fillRect(-18, y, 36, 4.2);
    ctx.restore(); ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2.4; rr(-17, -6, 34, 25, 9); ctx.stroke();
    // belt
    ctx.fillStyle = '#1e293b'; rr(-17, 13, 34, 5, 2); ctx.fill(); ctx.fillStyle = '#fbbf24'; rr(-3.5, 13, 7, 5, 1.5); ctx.fill();
    // arms holding a bomb up
    const armBob = laughing ? Math.sin(now / 80) * 2 : 0;
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-13, -2); ctx.lineTo(-23, -13 + armBob); ctx.stroke();
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 7; ctx.setLineDash([3, 6]); ctx.beginPath(); ctx.moveTo(-13, -2); ctx.lineTo(-23, -13 + armBob); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-13, -2); ctx.lineTo(-23, -13 + armBob); ctx.stroke();
    ctx.fillStyle = '#fde68a'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(-24, -15 + armBob, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // bomb in hand
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-26, -25 + armBob, 10, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fbbf24'; rr(-29, -36 + armBob, 6, 4, 1.5); ctx.fill(); ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-26, -36 + armBob); ctx.quadraticCurveTo(-22, -42 + armBob, -27, -45 + armBob); ctx.stroke(); ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(-27, -45 + armBob, 2.2 + Math.sin(now / 45) * 0.8, 0, Math.PI * 2); ctx.fill();
    // other arm on hip
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(13, -1); ctx.lineTo(21, 8); ctx.lineTo(17, 14); ctx.stroke();
    ctx.fillStyle = '#fde68a'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(16, 16, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // head
    const hg = ctx.createRadialGradient(-3, -25, 2, 0, -19, 19); hg.addColorStop(0, '#fef3c7'); hg.addColorStop(0.65, '#fcd34d'); hg.addColorStop(1, '#d97706');
    ctx.fillStyle = hg; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, -20, 13.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // beanie cap
    ctx.fillStyle = '#1e3a8a'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -24, 14, Math.PI, Math.PI * 2); ctx.lineTo(13.5, -22); ctx.lineTo(-13.5, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(0, -39, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.4; ctx.stroke();
    // mask band + eyes
    ctx.fillStyle = '#0f172a'; rr(-13.2, -24.5, 26.4, 9, 3); ctx.fill();
    ctx.fillStyle = '#f8fafc'; for (const ox of [-5.4, 5.4]) { ctx.beginPath(); ctx.ellipse(ox, -20, 4.4, laughing ? 2.2 : shocked ? 5.4 : 4.4, 0, 0, Math.PI * 2); ctx.fill(); }
    if (!laughing) { ctx.fillStyle = '#0f172a'; for (const ox of [-5.4, 5.4]) { ctx.beginPath(); ctx.arc(ox + 1.2, -19.6, shocked ? 1.8 : 2.2, 0, Math.PI * 2); ctx.fill(); } }
    // mouth
    if (laughing) { ctx.fillStyle = '#7f1d1d'; ctx.beginPath(); ctx.ellipse(0, -8.2, 7.2, 5.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#fecdd3'; ctx.beginPath(); ctx.ellipse(0, -5.8, 4.2, 2.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#f8fafc'; ctx.fillRect(-4.5, -12.8, 9, 2.2); }
    else if (shocked) { ctx.fillStyle = '#7f1d1d'; ctx.beginPath(); ctx.ellipse(0, -9, 3.2, 4, 0, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, -10, 6, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke(); }
    ctx.restore();
    if (laughing) { ctx.save(); ctx.fillStyle = '#fde047'; ctx.font = '900 14px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)'; ctx.lineWidth = 3.5; const txt = t('kaboom.laugh'); const lx = b.x + (b.dir > 0 ? 46 : -46), ly = BOMBER_Y - 46 - ((now / 14) % 12); ctx.strokeText(txt, lx, ly); ctx.fillText(txt, lx, ly); ctx.restore(); }
  }

  function drawBuckets(now, g) {
    const x = g.bucketX, active = g.buckets;
    ctx.save();
    // rolling cart post + base beneath the stack
    ctx.fillStyle = 'rgba(2, 4, 16, 0.4)'; ctx.beginPath(); ctx.ellipse(x, GROUND_Y + 3, 42, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#334155'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; rr(x - 5, STACK_TOP + (active > 0 ? active * BUCKET_H - 6 : 0), 10, active > 0 ? GROUND_Y - (STACK_TOP + active * BUCKET_H - 6) : 60, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1e293b'; rr(x - 32, GROUND_Y - 7, 64, 9, 4); ctx.fill(); ctx.stroke();
    for (const wx of [-22, 22]) { ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(x + wx, GROUND_Y + 1, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.arc(x + wx, GROUND_Y + 1, 1.8, 0, Math.PI * 2); ctx.fill(); }
    const wob = now < state.bucketWobbleUntil ? Math.sin((state.bucketWobbleUntil - now) / 24) * 0.035 : 0;
    ctx.translate(x, GROUND_Y); ctx.rotate(wob); ctx.translate(-x, -GROUND_Y);
    // draw bottom bucket upward so the top bucket rim overlaps cleanly
    for (let i = active - 1; i >= 0; i -= 1) {
      const yb = STACK_TOP + i * BUCKET_H;
      ctx.save();
      if (i === active - 1 && now < state.restoreUntil) { const gl = ctx.createRadialGradient(x, yb + 16, 4, x, yb + 16, 46); gl.addColorStop(0, 'rgba(134, 239, 172, 0.65)'); gl.addColorStop(1, 'rgba(134, 239, 172, 0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, yb + 16, 46, 0, Math.PI * 2); ctx.fill(); }
      // bucket body trapezoid
      const bg = ctx.createLinearGradient(x - 28, yb, x + 28, yb + BUCKET_H); bg.addColorStop(0, '#fef08a'); bg.addColorStop(0.45, '#f59e0b'); bg.addColorStop(1, '#b45309');
      ctx.fillStyle = bg; ctx.strokeStyle = '#78350f'; ctx.lineJoin = 'round'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(x - 27, yb + 5); ctx.lineTo(x + 27, yb + 5); ctx.lineTo(x + 21, yb + BUCKET_H - 1); ctx.lineTo(x - 21, yb + BUCKET_H - 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      // bucket rim + water
      ctx.fillStyle = '#fde68a'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(x, yb + 5, 27, 6.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (i === 0) {
        const wg = ctx.createLinearGradient(0, yb, 0, yb + 12); wg.addColorStop(0, '#a5f3fc'); wg.addColorStop(1, '#0ea5e9'); ctx.fillStyle = wg; ctx.beginPath(); ctx.ellipse(x, yb + 5.6, 21.5, 4.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let k = -2; k <= 2; k += 1) { const wx = x + k * 8, ph = now / 180 + k + i; ctx.moveTo(wx - 3, yb + 5.6 + Math.sin(ph) * 1.1); ctx.lineTo(wx + 3, yb + 5.6 - Math.sin(ph) * 1.1); } ctx.stroke();
      }
      // metal bands + highlight
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 25, yb + 15); ctx.lineTo(x + 25, yb + 15); ctx.moveTo(x - 23, yb + 25); ctx.lineTo(x + 23, yb + 25); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 251, 235, 0.45)'; rr(x - 19, yb + 9, 6, 14, 3); ctx.fill();
      ctx.restore();
    }
    // catch line guide (subtle) at the top bucket rim
    if (active > 0) {
      const near = g.bombs.some(b => !b.passed && b.y > CATCH_Y - 75);
      ctx.save(); ctx.globalAlpha = near ? 0.9 : 0.35; ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 2; ctx.setLineDash([7, 6]); ctx.beginPath(); ctx.moveTo(x - 42, CATCH_Y - 1); ctx.lineTo(x + 42, CATCH_Y - 1); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(165, 243, 252, 0.85)'; for (const sx of [-42, 42]) { ctx.beginPath(); ctx.moveTo(x + sx, CATCH_Y - 1); ctx.lineTo(x + sx + (sx < 0 ? 7 : -7), CATCH_Y - 6); ctx.lineTo(x + sx + (sx < 0 ? 7 : -7), CATCH_Y + 4); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawBombs(now, g) {
    g.bombs.forEach((b) => {
      const x = b.x, y = b.y; if (y < SPAWN_Y - 12) return;
      ctx.save();
      // speed trail
      const tg = ctx.createLinearGradient(0, y - 38, 0, y - 8); tg.addColorStop(0, 'rgba(15, 23, 42, 0)'); tg.addColorStop(1, 'rgba(15, 23, 42, 0.35)'); ctx.fillStyle = tg; rr(x - 5, y - 38, 10, 30, 5); ctx.fill();
      if (b.passed) { const gl = ctx.createRadialGradient(x, y, 4, x, y, 24); gl.addColorStop(0, 'rgba(251, 113, 133, 0.55)'); gl.addColorStop(1, 'rgba(251, 113, 133, 0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, 24, 0, Math.PI * 2); ctx.fill(); }
      const bg = ctx.createRadialGradient(x - 3.5, y - 4, 1, x, y, 13); bg.addColorStop(0, '#64748b'); bg.addColorStop(0.5, '#1e293b'); bg.addColorStop(1, '#020617');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y, 10.5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = b.passed ? '#fb7185' : '#020617'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'; ctx.beginPath(); ctx.ellipse(x - 3.6, y - 4, 2.8, 1.7, -0.6, 0, Math.PI * 2); ctx.fill();
      // cap + fuse + spark
      ctx.fillStyle = '#fbbf24'; rr(x - 3.6, y - 14, 7.2, 5, 1.6); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.quadraticCurveTo(x + 5, y - 20, x + 1, y - 23); ctx.stroke();
      const spark = 3 + Math.sin(now / 45 + b.id * 1.7) * 1.2; ctx.fillStyle = b.passed ? '#fb7185' : '#fde047'; ctx.beginPath(); ctx.arc(x + 1, y - 23, spark, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.arc(x + 1, y - 23, spark * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  function drawBlasts(now) {
    state.blasts.forEach((b) => {
      const a = clamp(b.life / b.maxLife, 0, 1), prog = 1 - a, r = 14 + prog * b.r;
      ctx.save();
      const rg = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, r); rg.addColorStop(0, `rgba(255, 251, 235, ${0.95 * a})`); rg.addColorStop(0.32, `rgba(253, 224, 71, ${0.85 * a})`); rg.addColorStop(0.66, `rgba(251, 113, 60, ${0.6 * a})`); rg.addColorStop(1, 'rgba(190, 24, 93, 0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(255, 247, 237, ${a * 0.8})`; ctx.lineWidth = 2 + prog * 3; ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.85, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 4; i += 1) { const ang = (i / 4) * Math.PI * 2 + b.seed, pr = r * 0.55; ctx.fillStyle = `rgba(51, 65, 85, ${0.3 * a})`; ctx.beginPath(); ctx.arc(b.x + Math.cos(ang) * pr, b.y + Math.sin(ang) * pr - prog * 10, 5 + prog * 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); starPath(0, 0, p.size * 2.2, p.size, 4, 0); ctx.fill(); } else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); } ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 26px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 4, 16, 0.94)'; ctx.lineWidth = 4.5; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#171447'); header.addColorStop(0.55, '#3b1d76'); header.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.85)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('kaboom.logo'), 24, 21);
    ctx.fillStyle = 'rgba(253, 186, 116, 0.9)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('kaboom.logoSub'), 25, 42);
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('kaboom.headerScore'), { score: String(g.score).padStart(4, '0') }), W - 26, 13);
    ctx.fillStyle = '#fbcfe8'; ctx.fillText(format(t('kaboom.headerBuckets'), { buckets: g.buckets }), W - 26, 27);
    ctx.fillStyle = '#fef08a'; ctx.fillText(format(t('kaboom.headerGroup'), { group: g.group }), W - 26, 41);
    const bx = 236, bw = W - 176 - bx, by = 40, bh = 9, ratio = clamp(g.groupCaught / Math.max(1, g.groupTotal), 0, 1);
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(253, 224, 71, 0.88)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('kaboom.headerGoal'), { group: g.group, points: g.groupPoints }), bx, 29);
    rr(bx, by, bw, bh, 4.5); ctx.fillStyle = 'rgba(254, 243, 199, 0.16)'; ctx.fill();
    if (ratio > 0) { rr(bx, by, Math.max(5, bw * ratio), bh, 4.5); const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, '#38bdf8'); pg.addColorStop(0.55, '#fde047'); pg.addColorStop(1, '#fb7185'); ctx.fillStyle = pg; ctx.fill(); }
    // mini bucket marker at the end of the bar
    ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(bx + bw + 9, by - 4); ctx.lineTo(bx + bw + 23, by - 4); ctx.lineTo(bx + bw + 20, by + 9); ctx.lineTo(bx + bw + 12, by + 9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.ellipse(bx + bw + 16, by - 4, 6.4, 1.8, 0, 0, Math.PI * 2); ctx.fill();
    if (g.buckets > 0) { ctx.textAlign = 'center'; ctx.fillStyle = '#fef9c3'; ctx.font = '900 9px "Trebuchet MS", sans-serif'; for (let i = 0; i < g.buckets; i += 1) { ctx.beginPath(); ctx.arc(bx + 10 + i * 12, 15, 3.4, 0, Math.PI * 2); ctx.fill(); } }
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 580, height = 86, x = (W - width) / 2, y = 276;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(15, 14, 48, 0.95)'; ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59);
    ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 300) * 7; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now, g); drawBomber(now, g); drawBuckets(now, g); drawBombs(now, g); drawBlasts(now); drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('kaboom.readyStatus');
    if (g.phase === 'lost') return t('kaboom.lostStatus');
    return format(t('kaboom.playingStatus'), { group: g.group, points: g.groupPoints, caught: g.groupCaught, total: g.groupTotal, buckets: g.buckets });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); bucketsEl.textContent = String(g.buckets); groupEl.textContent = String(g.group); multEl.textContent = `×${g.groupPoints}`; progressEl.textContent = `${g.groupCaught} / ${g.groupTotal}`; nextEl.textContent = format(t('kaboom.nextBucketValue'), { points: g.nextBucketAt.toLocaleString('en-US') });
    bestEl.textContent = state.best === null ? t('kaboom.bestNone') : format(t('kaboom.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const g = state.game, playing = g.phase === 'playing', dir = activeDir();
    [dirButtons.left, dirButtons.right].forEach((b) => { if (b) b.disabled = !playing; });
    Object.keys(dirButtons).forEach((key) => { if (dirButtons[key]) dirButtons[key].classList.toggle('is-active', dir === key); });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('kaboom.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('kaboom.readyTitle'); journeyText.textContent = t('kaboom.readyText'); journeyNext.textContent = t('kaboom.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('kaboom.readyTitle'); journeyText.textContent = t('kaboom.readyText'); journeyNext.textContent = t('kaboom.startRun'); }
    else { journeyTitle.textContent = t('kaboom.lostTitle'); journeyText.textContent = format(t('kaboom.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('kaboom.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); updateButtonStates(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, opts) {
    const o = opts || {};
    for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift === undefined ? 25 : o.lift), life: (o.life || 0.7) * (0.5 + Math.random() * 0.6), maxLife: o.life || 0.7, color, size: (o.size || 2.6) * (0.6 + Math.random()), star: !!o.star, rot: Math.random() * Math.PI }); }
  }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 110, W - 110), y: clamp(y, HEADER_H + 28, H - 28), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.blasts.forEach((b) => { b.life -= dt; }); state.blasts = state.blasts.filter((b) => b.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'catch') {
        burst(event.x, event.y, '#38bdf8', 14, 150, { lift: 70, size: 2.6 }); burst(event.x, event.y, '#e0f2fe', 10, 110, { lift: 80, size: 2.2 }); burst(event.x, event.y, '#fde047', 5, 90, { lift: 60, size: 2, star: true });
        ring(event.x, event.y, 'rgba(56, 189, 248, ALPHA)', 0.42); popup(event.x, event.y - 30, format(t('kaboom.catchPopup'), { points: event.points }), '#bae6fd', false, 0.85);
        state.shockUntil = now + 220; state.bucketWobbleUntil = now + 190; state.bucketWobbleDir = event.x >= g.bucketX ? -1 : 1;
      }
      else if (event.type === 'bucketRestore') {
        state.restoreUntil = now + 1400; burst(g.bucketX, STACK_TOP - 10, '#86efac', 24, 190, { lift: 50, size: 2.8, star: true }); burst(g.bucketX, STACK_TOP - 10, '#fde047', 14, 150, { lift: 40, size: 2.4, star: true });
        ring(g.bucketX, STACK_TOP, 'rgba(134, 239, 172, ALPHA)', 0.6); popup(W / 2, 300, t('kaboom.restorePopup'), '#bbf7d0', true, 1.15); state.flashUntil = now + 120; state.flashColor = 'rgba(134, 239, 172, 0.2)';
      }
      else if (event.type === 'groupClear') {
        burst(W / 2, 300, '#fde047', 26, 230, { star: true, size: 2.8 }); burst(W / 2, 300, '#38bdf8', 16, 190, { star: true, size: 2.4 }); ring(W / 2, 300, 'rgba(253, 224, 71, ALPHA)', 0.55);
        state.banner = { title: format(t('kaboom.groupClearBanner'), { group: event.group }), sub: format(t('kaboom.groupClearSub'), { nextGroup: event.nextGroup, bombs: event.bombs, points: event.points }), until: now + 1650 };
      }
      else if (event.type === 'miss') {
        const positions = event.exploded && event.exploded.length ? event.exploded : [{ x: event.x, y: event.y }];
        positions.forEach((p, i) => { const by = Math.min(p.y, MISS_Y - 16); state.blasts.push({ x: p.x, y: by, life: 0.45 + i * 0.05, maxLife: 0.6, r: 66 + (i % 3) * 10, seed: i * 1.7 }); burst(p.x, by, '#f97316', 12, 190, { lift: 30, size: 2.8 }); burst(p.x, by, '#fde047', 8, 150, { lift: 26, size: 2.4 }); });
        state.blasts.push({ x: event.x, y: MISS_Y - 8, life: 0.6, maxLife: 0.65, r: 86, seed: 0.7 });
        burst(event.x, MISS_Y - 8, '#ef4444', 16, 200, { lift: 40, size: 3 });
        popup(W / 2, 300, t('kaboom.missPopup'), '#fecaca', true, 1.1); if (event.buckets > 0) popup(g.bucketX, STACK_TOP - 30, t('kaboom.bucketLostPopup'), '#fecaca', false, 1.0);
        state.flashUntil = now + 240; state.flashColor = 'rgba(251, 113, 133, 0.28)'; state.shakeUntil = now + 380; state.laughUntil = now + 1350; state.bucketWobbleUntil = now + 320; state.bucketWobbleDir = event.x >= g.bucketX ? -1 : 1;
      }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest(); state.laughUntil = now + 2400;
        burst(W / 2, 300, '#fb7185', 36, 240, { star: true, size: 2.8 }); burst(W / 2, 300, '#fde047', 24, 200, { star: true, size: 2.4 });
        state.banner = { title: t('kaboom.lostBanner'), sub: format(t('kaboom.lostBannerSub'), { score: event.score }), until: now + 1800 };
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.clear(); pointerDirs.clear(); for (const d of ['left', 'right']) delete pulseUntil[d]; state.accumulator = 0; if (state.game && state.game.phase === 'playing') Core.setMoveAxis(state.game, 0); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      Core.setMoveAxis(g, moveAxis());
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
    state.particles = []; state.rings = []; state.popups = []; state.blasts = []; state.flashUntil = 0; state.shakeUntil = 0; state.laughUntil = 0; state.shockUntil = 0; state.bucketWobbleUntil = 0; state.restoreUntil = 0;
    state.banner = { title: t('kaboom.bannerTitle'), sub: t('kaboom.bannerSub'), until: performance.now() + 1400 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = keyName(raw);
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); heldDirs.add(dir); }
  });
  document.addEventListener('keyup', (event) => { const dir = dirFromKey(event.key); if (dir) { heldDirs.delete(dir); updateButtonStates(); } });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindDirButton(btn, dir) {
    if (!btn) return;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerDirs.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); updateButtonStates(); });
    const release = (event) => { if (pointerDirs.delete(event.pointerId)) updateButtonStates(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { pulseUntil[dir] = performance.now() + 220; updateButtonStates(); } });
  }
  Object.keys(dirButtons).forEach((key) => bindDirButton(dirButtons[key], key));
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.KaboomGame = { getState: () => state.game, getBest: () => state.best };
})();
