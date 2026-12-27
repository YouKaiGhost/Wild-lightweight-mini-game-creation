(function () {
  const Core = window.SeaquestCore;
  if (!Core) return;
  const canvas = document.getElementById('seaquest-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('seaquest-journey'), journeyTitle = $('seaquest-journey-title'), journeyText = $('seaquest-journey-text'), journeyNext = $('seaquest-journey-next');
  const logEl = $('seaquest-log'), statusDot = $('seaquest-status-dot'), statusText = $('seaquest-status-text');
  const scoreEl = $('seaquest-score'), livesEl = $('seaquest-lives'), oxygenEl = $('seaquest-oxygen'), cargoEl = $('seaquest-cargo');
  const zoneEl = $('seaquest-zone'), torpedoesEl = $('seaquest-torpedoes'), savedEl = $('seaquest-saved'), bestEl = $('seaquest-best');
  const newButton = $('seaquest-new'), fireButton = $('seaquest-fire');
  const dirButtons = { up: $('seaquest-up'), down: $('seaquest-down'), left: $('seaquest-left'), right: $('seaquest-right') };
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, SEA_TOP = Core.SEA_TOP, WAVE_Y = Core.WAVE_Y, SURF_Y = Core.SURF_Y, SEABED_Y = Core.SEABED_Y;
  const O2_MAX = Core.O2_MAX, O2_WARN = Core.O2_WARN, CARGO_MAX = Core.CARGO_MAX, TORPEDO_MAX = Core.TORPEDO_MAX, TORPEDO_COOLDOWN = Core.TORPEDO_COOLDOWN;
  const TAU = Math.PI * 2, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-seaquest-best';
  const EMPTY_INPUT = { left: false, right: false, up: false, down: false };
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastPointerAt: 0
  };
  const keyDirs = new Map(), pointerDirs = new Map(), fireKeys = new Set(), pointerFiring = new Set(); let pulseFireUntil = 0;
  const STARS = [];
  (function () {
    let seed = 424242; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 30; i += 1) STARS.push({ x: 20 + rnd() * (W - 40), y0: 130 + rnd() * 430, speed: 14 + rnd() * 30, r: 1.2 + rnd() * 3.2, phase: rnd() * TAU });
  })();
  const CORALS = [[86, '#f472b6'], [168, '#fb923c'], [258, '#a78bfa'], [474, '#f472b6'], [566, '#fb923c'], [638, '#c084fc']];
  const SEAWEED = [52, 122, 212, 316, 420, 506, 598, 676];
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
  function dirFromKey(raw) { const k = keyName(raw); if (k === 'ArrowUp' || k === 'w') return 'up'; if (k === 'ArrowDown' || k === 's') return 'down'; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function isFireKey(raw) { const k = keyName(raw); return k === ' ' || k === 'x' || k === 'k'; }
  function fireKeyId(raw) { return raw === ' ' ? 'Space' : keyName(raw); }
  function activeDirs() { const out = new Set(); keyDirs.forEach((d) => out.add(d)); pointerDirs.forEach((d) => out.add(d)); return out; }
  function currentInput() { const dirs = activeDirs(); return { left: dirs.has('left'), right: dirs.has('right'), up: dirs.has('up'), down: dirs.has('down') }; }
  function fireActive() { return fireKeys.size > 0 || pointerFiring.size > 0 || performance.now() < pulseFireUntil; }

  function drawBackground(now, g) {
    // sky strip
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, WAVE_Y + 4); sky.addColorStop(0, '#1d4ed8'); sky.addColorStop(0.55, '#38bdf8'); sky.addColorStop(1, '#fde68a'); ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, WAVE_Y + 4 - HEADER_H);
    const sun = ctx.createRadialGradient(640, 82, 3, 640, 82, 44); sun.addColorStop(0, 'rgba(255, 251, 235, 0.98)'); sun.addColorStop(0.35, 'rgba(253, 224, 71, 0.75)'); sun.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(640, 82, 44, 0, TAU); ctx.fill(); ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(640, 82, 13, 0, TAU); ctx.fill();
    // clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'; for (const [cx, cy, s] of [[244, 78, 1], [300, 86, 0.75], [470, 79, 0.85]]) { ctx.beginPath(); ctx.arc(cx, cy, 11 * s, 0, TAU); ctx.arc(cx + 14 * s, cy - 5 * s, 13 * s, 0, TAU); ctx.arc(cx + 30 * s, cy, 10 * s, 0, TAU); ctx.rect(cx - 2 * s, cy, 36 * s, 9 * s); ctx.fill(); }
    // ocean
    const sea = ctx.createLinearGradient(0, WAVE_Y, 0, SEABED_Y); sea.addColorStop(0, '#0e7490'); sea.addColorStop(0.22, '#0c6a8a'); sea.addColorStop(0.5, '#0c4a6e'); sea.addColorStop(0.78, '#14305e'); sea.addColorStop(1, '#111c44'); ctx.fillStyle = sea; ctx.fillRect(0, WAVE_Y, W, SEABED_Y - WAVE_Y + 6);
    // light shafts
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i += 1) { const sx = 470 + i * 46, drift = Math.sin(now / 2600 + i * 1.3) * 16; const rg = ctx.createLinearGradient(sx, WAVE_Y, sx - 170, 520); rg.addColorStop(0, 'rgba(186, 230, 253, 0.13)'); rg.addColorStop(1, 'rgba(186, 230, 253, 0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(sx - 16, WAVE_Y); ctx.lineTo(sx + 22, WAVE_Y); ctx.lineTo(sx - 120 + drift, 540); ctx.lineTo(sx - 190 + drift, 540); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    // depth guide lines and labels
    for (let i = 1; i <= 4; i += 1) { const y = 170 + i * 88; ctx.strokeStyle = 'rgba(186, 230, 253, 0.055)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(26, y); ctx.lineTo(W - 10, y); ctx.stroke(); ctx.fillStyle = 'rgba(186, 230, 253, 0.28)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(`${i * 10}m`, 8, y - 6); }
    // background bubbles
    for (const b of STARS) { const span = SEABED_Y - 130, y = SEABED_Y - ((((b.y0 - 130) + (now / 1000) * b.speed) % span + span) % span), x = b.x + Math.sin(now / 1200 + b.phase) * 7; ctx.strokeStyle = 'rgba(186, 230, 253, 0.30)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(x, y, b.r, 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(224, 242, 254, 0.12)'; ctx.fill(); }
    // waves (back layer)
    drawWaves(now, false);
    // sky HUD chips
    drawSkyChips(g, now);
    // seabed
    drawSeabed(now);
  }
  function drawWaves(now, front) {
    for (let layer = 0; layer < 2; layer += 1) {
      const base = (front ? 126 : WAVE_Y - 2) + layer * 5, amp = front ? 2.6 : 3.4, freq = front ? 28 : 46, speed = (front ? -0.9 : 0.6) + layer * 0.3;
      ctx.beginPath(); ctx.moveTo(0, base);
      for (let x = 0; x <= W; x += 12) ctx.lineTo(x, base + Math.sin(x / freq + (now / 1000) * speed + layer * 1.7) * amp);
      ctx.lineTo(W, base + 16); ctx.lineTo(0, base + 16); ctx.closePath();
      if (!front) { ctx.fillStyle = layer === 0 ? 'rgba(8, 51, 68, 0.55)' : 'rgba(14, 116, 144, 0.35)'; ctx.fill(); }
      ctx.strokeStyle = front ? `rgba(224, 242, 254, ${0.42 - layer * 0.12})` : `rgba(186, 230, 253, ${0.55 - layer * 0.15})`; ctx.lineWidth = front ? 1.6 : 2; ctx.beginPath(); ctx.moveTo(0, base); for (let x = 0; x <= W; x += 12) ctx.lineTo(x, base + Math.sin(x / freq + (now / 1000) * speed + layer * 1.7) * amp); ctx.stroke();
    }
  }
  function drawSkyChips(g, now) {
    const oxygen = g.oxygen === undefined ? 100 : g.oxygen, ammo = g.ammo || 0, cargo = g.cargo || 0;
    // torpedoes chip
    rr(12, 64, 198, 34, 10); ctx.fillStyle = 'rgba(4, 20, 38, 0.78)'; ctx.fill(); ctx.strokeStyle = 'rgba(103, 232, 249, 0.45)'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(165, 243, 252, 0.95)'; ctx.font = '900 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('seaquest.panelTorpedoes'), 22, 81);
    for (let i = 0; i < TORPEDO_MAX; i += 1) { const x = 118 + i * 21, y = 81, on = i < ammo; rr(x, y - 4, 15, 8, 4); ctx.fillStyle = on ? '#fbbf24' : 'rgba(148, 163, 184, 0.24)'; ctx.fill(); if (on) { ctx.fillStyle = 'rgba(255, 251, 235, 0.85)'; rr(x + 2, y - 2.5, 5, 2.2, 1.1); ctx.fill(); } else { ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)'; ctx.lineWidth = 1; ctx.stroke(); } }
    // cargo chip
    const cx = W - 210; rr(cx, 64, 198, 34, 10); ctx.fillStyle = 'rgba(4, 20, 38, 0.78)'; ctx.fill(); ctx.strokeStyle = cargo >= CARGO_MAX ? 'rgba(253, 224, 71, 0.95)' : 'rgba(103, 232, 249, 0.45)'; ctx.lineWidth = cargo >= CARGO_MAX ? 2 : 1.3; if (cargo >= CARGO_MAX) { ctx.save(); ctx.shadowColor = '#fde047'; ctx.shadowBlur = 12; ctx.stroke(); ctx.restore(); }
    ctx.fillStyle = cargo >= CARGO_MAX ? '#fef08a' : 'rgba(165, 243, 252, 0.95)'; ctx.font = '900 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('seaquest.panelCargo'), cx + 10, 81);
    for (let i = 0; i < CARGO_MAX; i += 1) { const dx = cx + 88 + i * 17, dy = 81, on = i < cargo; ctx.beginPath(); ctx.arc(dx, dy, 5.2, 0, TAU); if (on) { ctx.fillStyle = cargo >= CARGO_MAX && Math.floor(now / 160) % 2 === 0 ? '#fef08a' : '#fbbf24'; ctx.fill(); ctx.strokeStyle = '#fffbeb'; ctx.lineWidth = 1.2; ctx.stroke(); } else { ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)'; ctx.lineWidth = 1.2; ctx.stroke(); } }
  }
  function drawSeabed(now) {
    ctx.fillStyle = '#0a1226'; ctx.fillRect(0, SEABED_Y, W, H - SEABED_Y);
    ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, SEABED_Y + 8); for (let x = 0; x <= W; x += 24) ctx.lineTo(x, SEABED_Y + 6 + Math.sin(x / 55) * 5); ctx.lineTo(W, H); ctx.closePath(); const sand = ctx.createLinearGradient(0, SEABED_Y, 0, H); sand.addColorStop(0, '#4b5563'); sand.addColorStop(0.35, '#3f3a35'); sand.addColorStop(1, '#1c1917'); ctx.fillStyle = sand; ctx.fill();
    for (const [x, col] of CORALS) { const sway = Math.sin(now / 1100 + x) * 3; ctx.save(); ctx.translate(x, SEABED_Y + 10); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.globalAlpha = 0.85; for (const [a, len] of [[-0.5, 22], [0, 30], [0.45, 20]]) { ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(a * 12, -len * 0.55, a * 18 + sway, -len); ctx.stroke(); ctx.beginPath(); ctx.arc(a * 18 + sway, -len, 3.2, 0, TAU); ctx.fillStyle = col; ctx.fill(); } ctx.restore(); }
    for (const x of SEAWEED) { ctx.save(); ctx.strokeStyle = '#15803d'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i <= 12; i += 1) { const yy = SEABED_Y + 14 - i * 5, xx = x + Math.sin(now / 800 + i * 0.7 + x) * (1.5 + i * 0.35); if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy); } ctx.stroke(); ctx.restore(); }
    // seabed rocks
    for (const [rx, rw, rh] of [[150, 42, 16], [338, 30, 12], [528, 48, 18]]) { ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.ellipse(rx, SEABED_Y + 16, rw, rh, 0, Math.PI, TAU); ctx.fill(); ctx.fillStyle = 'rgba(148, 163, 184, 0.2)'; ctx.beginPath(); ctx.ellipse(rx - rw * 0.2, SEABED_Y + 10, rw * 0.45, rh * 0.35, 0, Math.PI, TAU); ctx.fill(); }
  }

  function drawHazard(h, now) {
    if (h.type === 'shark') {
      ctx.save(); ctx.translate(h.x, h.y); ctx.scale(h.dir, 1);
      const wag = Math.sin(now / 105 + h.id * 1.7) * 5;
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 38); glow.addColorStop(0, 'rgba(251, 113, 133, 0.20)'); glow.addColorStop(1, 'rgba(251, 113, 133, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 38, 0, TAU); ctx.fill();
      // tail
      ctx.fillStyle = '#64748b'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-34, -10 + wag); ctx.lineTo(-29, 0); ctx.lineTo(-35, 10 + wag); ctx.closePath(); ctx.fill(); ctx.stroke();
      // dorsal fin
      ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.moveTo(-4, -8); ctx.quadraticCurveTo(2, -22, 12, -7); ctx.closePath(); ctx.fill(); ctx.stroke();
      // body
      const bg = ctx.createLinearGradient(0, -12, 0, 12); bg.addColorStop(0, '#94a3b8'); bg.addColorStop(0.55, '#64748b'); bg.addColorStop(1, '#cbd5e1'); ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.quadraticCurveTo(-8, -15, 14, -10); ctx.quadraticCurveTo(30, -5, 31, 2); ctx.quadraticCurveTo(18, 13, -4, 11); ctx.quadraticCurveTo(-16, 9, -22, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      // gills and belly line
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)'; ctx.lineWidth = 1.3; for (const gx of [0, 5, 10]) { ctx.beginPath(); ctx.moveTo(gx, -3); ctx.quadraticCurveTo(gx - 2, 2, gx, 7); ctx.stroke(); }
      // mouth and teeth
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(17, 4); ctx.quadraticCurveTo(24, 7, 30, 3); ctx.stroke();
      ctx.fillStyle = '#f8fafc'; for (let i = 0; i < 4; i += 1) { ctx.beginPath(); ctx.moveTo(19 + i * 3, 4.5 + i * 0.3); ctx.lineTo(21 + i * 3, 1.2); ctx.lineTo(22.5 + i * 3, 5); ctx.closePath(); ctx.fill(); }
      // eye
      ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(17, -4, 3.2, 0, TAU); ctx.fill(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(18, -4, 1.6, 0, TAU); ctx.fill();
      // pectoral fin
      ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.moveTo(2, 6); ctx.lineTo(-4, 17); ctx.lineTo(9, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else if (h.type === 'sub') {
      ctx.save(); ctx.translate(h.x, h.y); ctx.scale(h.dir, 1);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 46); glow.addColorStop(0, 'rgba(248, 113, 113, 0.22)'); glow.addColorStop(1, 'rgba(248, 113, 113, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 46, 0, TAU); ctx.fill();
      // propeller
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3; ctx.lineCap = 'round'; const p = Math.sin(now / 60 + h.id) * 5; ctx.beginPath(); ctx.moveTo(-27, 0); ctx.lineTo(-36, -7 + p); ctx.moveTo(-27, 0); ctx.lineTo(-36, 7 - p); ctx.stroke();
      // hull
      const hg = ctx.createLinearGradient(0, -12, 0, 12); hg.addColorStop(0, '#64748b'); hg.addColorStop(0.5, '#334155'); hg.addColorStop(1, '#1e293b'); rr(-28, -10, 56, 20, 9); ctx.fillStyle = hg; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ef4444'; ctx.fillRect(-20, -2, 38, 4);
      // tower
      ctx.fillStyle = '#475569'; rr(-10, -20, 18, 11, 4); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, -30); ctx.stroke(); ctx.fillStyle = '#ef4444'; rr(-5, -31, 10, 4, 2); ctx.fill();
      // portholes
      for (const px of [-15, 0, 15]) { ctx.fillStyle = '#7f1d1d'; ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(px, 0, 3.1, 0, TAU); ctx.fill(); ctx.stroke(); }
      // tail fins
      ctx.fillStyle = '#334155'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-26, -4); ctx.lineTo(-36, -12); ctx.lineTo(-34, -2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-26, 4); ctx.lineTo(-36, 12); ctx.lineTo(-34, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else if (h.type === 'mine') {
      ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(now / 1700 + h.id);
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 30); glow.addColorStop(0, 'rgba(251, 146, 60, 0.25)'); glow.addColorStop(1, 'rgba(251, 146, 60, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; for (let i = 0; i < 8; i += 1) { const a = (i / 8) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16); ctx.stroke(); }
      ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.fill(); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)'; ctx.beginPath(); ctx.arc(-3, -3, 3, 0, TAU); ctx.fill();
      ctx.rotate(-(now / 1700 + h.id));
      const blink = 0.55 + 0.45 * Math.sin(now / 140 + h.id);
      ctx.fillStyle = `rgba(248, 113, 113, ${blink.toFixed(3)})`; ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
  function drawDiver(d, now, g) {
    const bob = Math.sin(now / 260 + d.id * 1.3) * 2, full = g.cargo >= CARGO_MAX;
    ctx.save(); ctx.translate(d.x, d.y + bob);
    if (!full) { const gl = ctx.createRadialGradient(0, 0, 2, 0, 0, 26); gl.addColorStop(0, 'rgba(103, 232, 249, 0.26)'); gl.addColorStop(1, 'rgba(103, 232, 249, 0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill(); }
    ctx.scale(d.dir, 1);
    ctx.globalAlpha = full ? 0.7 : 1;
    // fins
    ctx.fillStyle = '#0ea5e9'; ctx.strokeStyle = '#082f49'; ctx.lineWidth = 1.2; const kick = Math.sin(now / 150 + d.id) * 2.5;
    ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(-19, -2 + kick); ctx.lineTo(-17, 4 + kick); ctx.closePath(); ctx.fill(); ctx.stroke();
    // tank
    ctx.fillStyle = '#cbd5e1'; rr(-10, -5, 6, 10, 2.5); ctx.fill(); ctx.strokeStyle = '#475569'; ctx.stroke();
    // body
    ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.4; rr(-8, -4, 13, 9, 4); ctx.fill(); ctx.stroke();
    // arm reaching forward
    ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(3, 0); ctx.lineTo(12, 1 + Math.sin(now / 200 + d.id) * 1.5); ctx.stroke();
    // head, mask, snorkel
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(7, -5, 4.6, 0, TAU); ctx.fill(); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#0ea5e9'; rr(6, -7.2, 5.5, 3.6, 1.6); ctx.fill(); ctx.fillStyle = '#e0f2fe'; rr(7.2, -6.4, 2, 1.6, 0.7); ctx.fill();
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(10, -8); ctx.lineTo(12, -12); ctx.stroke();
    // small bubbles
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.6)'; ctx.lineWidth = 1; for (let i = 0; i < 2; i += 1) { const b = ((now / 700 + i * 0.46 + d.id * 0.21) % 1); ctx.beginPath(); ctx.arc(11 + i * 2.5, -12 - b * 14, 1.2 + b * 1.2, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }
  function drawTorpedo(tor, now) {
    ctx.save(); ctx.translate(tor.x, tor.y); ctx.scale(tor.dx, 1);
    const tail = ctx.createLinearGradient(-28, 0, 8, 0); tail.addColorStop(0, 'rgba(103, 232, 249, 0)'); tail.addColorStop(0.55, 'rgba(103, 232, 249, 0.4)'); tail.addColorStop(1, 'rgba(253, 224, 71, 0.25)'); ctx.strokeStyle = tail; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-28, 0); ctx.lineTo(4, 0); ctx.stroke();
    ctx.save(); ctx.shadowColor = '#fde047'; ctx.shadowBlur = 14; rr(-8, -3, 18, 6, 3); const g = ctx.createLinearGradient(0, -3, 0, 3); g.addColorStop(0, '#fffbeb'); g.addColorStop(0.5, '#fde047'); g.addColorStop(1, '#f59e0b'); ctx.fillStyle = g; ctx.fill(); ctx.restore();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.moveTo(10, -3); ctx.lineTo(15, 0); ctx.lineTo(10, 3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.arc(-5, 0, 1.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)'; ctx.lineWidth = 1; for (let i = 0; i < 2; i += 1) { const b = ((now / 500 + i * 0.5) % 1); ctx.beginPath(); ctx.arc(-14 - b * 12, -2 - b * 5, 1 + b * 1.3, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }
  function drawPlayerSub(g, now) {
    const p = g;
    ctx.save(); ctx.translate(p.x, p.y);
    // headlight cone
    if (!p.surfaced) { ctx.save(); ctx.scale(p.facing, 1); const cone = ctx.createLinearGradient(28, 0, 150, 0); cone.addColorStop(0, 'rgba(253, 224, 71, 0.18)'); cone.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(28, -5); ctx.lineTo(156, -40); ctx.lineTo(156, 40); ctx.lineTo(28, 5); ctx.closePath(); ctx.fill(); ctx.restore(); }
    const blink = p.invuln > 0 && Math.floor(now / 80) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.55;
    ctx.scale(p.facing, 1);
    // propeller
    const spin = Math.sin(now / 55) * 5 + (Math.abs(p.x || 0) * 0) + 0; ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-31, 0); ctx.lineTo(-40, -8 + spin); ctx.moveTo(-31, 0); ctx.lineTo(-40, 8 - spin); ctx.stroke();
    // hull
    const hg = ctx.createLinearGradient(0, -12, 0, 12); hg.addColorStop(0, '#fef08a'); hg.addColorStop(0.45, '#fbbf24'); hg.addColorStop(1, '#b45309'); rr(-31, -11, 62, 22, 11); ctx.fillStyle = hg; ctx.fill(); ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = 'rgba(255, 251, 235, 0.35)'; rr(-22, -8.5, 32, 3.2, 1.6); ctx.fill();
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.55)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-25, 5); ctx.lineTo(24, 5); ctx.stroke();
    // rivets
    ctx.fillStyle = 'rgba(69, 26, 3, 0.6)'; for (const rx of [-22, -8, 6, 20]) { ctx.beginPath(); ctx.arc(rx, 8, 1.2, 0, TAU); ctx.fill(); }
    // conning tower
    const tg = ctx.createLinearGradient(0, -23, 0, -8); tg.addColorStop(0, '#fde047'); tg.addColorStop(1, '#d97706'); rr(-10, -23, 21, 14, 5); ctx.fillStyle = tg; ctx.fill(); ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2; ctx.stroke();
    // periscope
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(2, -23); ctx.lineTo(2, -32); ctx.lineTo(9, -32); ctx.stroke(); ctx.fillStyle = '#38bdf8'; rr(8, -35, 5, 5, 1.5); ctx.fill();
    // portholes
    for (const px of [-16, -2, 12]) { ctx.fillStyle = '#0c4a6e'; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(px, 0, 3.6, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(224, 242, 254, 0.65)'; ctx.beginPath(); ctx.arc(px - 1.1, -1.1, 1.1, 0, TAU); ctx.fill(); }
    // front tube
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(27, 0, 3.2, 0, TAU); ctx.fill(); ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.4; ctx.stroke();
    if (p.fireCooldown > TORPEDO_COOLDOWN - 0.07) { const mg = ctx.createRadialGradient(30, 0, 1, 30, 0, 13); mg.addColorStop(0, 'rgba(255, 255, 255, 0.95)'); mg.addColorStop(0.5, 'rgba(253, 224, 71, 0.75)'); mg.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(30, 0, 13, 0, TAU); ctx.fill(); }
    ctx.restore();
    // shield bubble around body
    if (p.invuln > 0) { ctx.save(); ctx.translate(p.x, p.y); ctx.strokeStyle = 'rgba(103, 232, 249, 0.9)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.ellipse(0, -2, 42, 30, 0, now / 250, now / 250 + TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); if (p.bubble) { ctx.strokeStyle = p.color; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.8, p.size * a), 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(224, 242, 254, 0.12)'; ctx.fill(); } else { ctx.fillStyle = p.color; if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); starPath(0, 0, p.size * 2.2, p.size, 4, 0); ctx.fill(); } else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); } } ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 24px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 8, 20, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#06182e'); header.addColorStop(0.55, '#0c3b5e'); header.addColorStop(1, '#071528'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#22d3ee'); line.addColorStop(0.5, '#fbbf24'); line.addColorStop(1, '#fb7185'); ctx.fillStyle = line; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 12; ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('seaquest.logo'), 22, 21); ctx.restore();
    ctx.fillStyle = 'rgba(103, 232, 249, 0.92)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('seaquest.logoSub'), 23, 43);
    // oxygen bar
    const bx = 234, bw = 258, by = 38, bh = 11, oxygen = clamp(g.oxygen === undefined ? 100 : g.oxygen, 0, O2_MAX), ratio = oxygen / O2_MAX;
    const low = g.phase === 'playing' && oxygen <= O2_WARN, col = oxygen > 50 ? '#34d399' : oxygen > O2_WARN ? '#fbbf24' : '#fb7185';
    ctx.fillStyle = low && Math.floor(performance.now() / 180) % 2 === 0 ? '#fecaca' : col; ctx.font = '900 9px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('seaquest.headerOxygen'), { oxygen: Math.round(oxygen) }), bx, 25);
    if (g.phase === 'playing' && g.surfaced) { ctx.fillStyle = 'rgba(165, 243, 252, 0.85)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'right'; ctx.fillText(oxygen >= O2_MAX - 0.01 ? t('seaquest.zoneDive') : t('seaquest.zoneRefill'), bx + bw, 25); ctx.textAlign = 'left'; }
    rr(bx, by, bw, bh, 5.5); ctx.fillStyle = 'rgba(226, 232, 240, 0.14)'; ctx.fill();
    if (ratio > 0) { rr(bx, by, Math.max(5, bw * ratio), bh, 5.5); const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, oxygen > O2_WARN ? '#0ea5e9' : '#ef4444'); pg.addColorStop(1, col); ctx.fillStyle = pg; ctx.fill(); }
    if (low && ratio > 0) { ctx.strokeStyle = 'rgba(254, 202, 202, 0.9)'; ctx.lineWidth = 1.6; rr(bx - 1, by - 1, bw + 2, bh + 2, 6.5); ctx.stroke(); }
    // right stats
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('seaquest.headerScore'), { score: g.score }), W - 22, 12);
    ctx.fillStyle = '#fbcfe8'; ctx.fillText(format(t('seaquest.headerShips'), { lives: g.lives }), W - 22, 26);
    ctx.fillStyle = '#a5f3fc'; ctx.fillText(format(t('seaquest.headerCargo'), { cargo: g.cargo || 0, max: CARGO_MAX }), W - 22, 40);
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 600, height = 86, x = (W - width) / 2, y = 248;
    rr(x, y, width, height, 16); ctx.fillStyle = 'rgba(4, 16, 34, 0.95)'; ctx.fill(); ctx.strokeStyle = state.banner.lost ? 'rgba(251, 113, 133, 0.95)' : 'rgba(251, 191, 36, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.lost ? '#fb7185' : '#fbbf24'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#fefce8'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(165, 243, 252, 0.95)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(now, g);
    if (g.hazards) g.hazards.forEach((h) => drawHazard(h, now));
    if (g.divers) g.divers.forEach((d) => drawDiver(d, now, g));
    if (g.torpedoes) g.torpedoes.forEach((tor) => drawTorpedo(tor, now));
    if (g.x !== undefined) drawPlayerSub(g, now);
    drawWaves(now, true);
    drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function zoneInfo(g) {
    if (!g.surfaced) return { key: 'zoneUnder', className: 'is-under' };
    if (g.oxygen < O2_MAX - 0.01) return { key: 'zoneRefill', className: 'is-refill' };
    return { key: 'zoneDive', className: 'is-dive' };
  }
  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('seaquest.readyStatus');
    if (g.phase === 'lost') return t('seaquest.lostStatus');
    return format(t('seaquest.playingStatus'), { cargo: g.cargo, max: CARGO_MAX, oxygen: Math.round(g.oxygen), ammo: g.ammo, torpMax: TORPEDO_MAX, lives: g.lives, ships: g.lives });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, zone = zoneInfo(g);
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); oxygenEl.textContent = `${Math.round(g.oxygen)}%`; cargoEl.textContent = `${g.cargo} / ${CARGO_MAX}`;
    zoneEl.textContent = t('seaquest.' + zone.key); zoneEl.className = zone.className;
    torpedoesEl.textContent = `${g.ammo} / ${TORPEDO_MAX}`; savedEl.textContent = String(g.saved);
    bestEl.textContent = state.best === null ? t('seaquest.bestNone') : format(t('seaquest.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const g = state.game, playing = g.phase === 'playing', dirs = activeDirs();
    [dirButtons.up, dirButtons.down, dirButtons.left, dirButtons.right, fireButton].forEach((b) => { if (b) b.disabled = !playing; });
    Object.keys(dirButtons).forEach((key) => { if (dirButtons[key]) dirButtons[key].classList.toggle('is-active', dirs.has(key)); });
    if (fireButton) fireButton.classList.toggle('is-active', fireActive());
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('seaquest.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('seaquest.readyTitle'); journeyText.textContent = t('seaquest.readyText'); journeyNext.textContent = t('seaquest.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('seaquest.readyTitle'); journeyText.textContent = t('seaquest.readyText'); journeyNext.textContent = t('seaquest.startRun'); }
    else { journeyTitle.textContent = t('seaquest.lostTitle'); journeyText.textContent = format(t('seaquest.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('seaquest.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); updateButtonStates(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, opts) { const o = opts || {}; for (let i = 0; i < count; i += 1) { const a = Math.random() * TAU, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift === undefined ? 18 : o.lift), life: (o.life || 0.7) * (0.5 + Math.random() * 0.6), maxLife: o.life || 0.7, color, size: (o.size || 2.6) * (0.6 + Math.random()), star: !!o.star, bubble: !!o.bubble, rot: Math.random() * Math.PI }); } }
  function bubbles(x, y, color, count, speed) { for (let i = 0; i < count; i += 1) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = (speed || 55) * (0.4 + Math.random()); state.particles.push({ x: x + (Math.random() - 0.5) * 16, y, vx: Math.cos(a) * v * 0.5, vy: Math.sin(a) * v, life: 0.6 + Math.random() * 0.6, maxLife: 1.1, color, size: 1.4 + Math.random() * 2.4, bubble: true, rot: 0 }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 110, W - 110), y: clamp(y, HEADER_H + 30, H - 30), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: radius || 16, speed: speed || 170 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.bubble ? -40 : 90) * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += (r.speed || 170) * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 24 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }
  const HAZ_COLORS = { shark: ['#fb7185', '#fecdd3'], sub: ['#f87171', '#fecaca'], mine: ['#fb923c', '#ffedd5'] };
  function hitReasonKey(reason) { return reason === 'emptySurface' ? 'emptySurfacePopup' : reason === 'oxygen' ? 'outOfAirPopup' : reason === 'shark' ? 'sharkPopup' : reason === 'sub' ? 'enemySubPopup' : 'minePopup'; }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'shoot') { burst(event.x, event.y, '#fde68a', 4, 65, { lift: 4, size: 1.9, life: 0.35 }); bubbles(event.x, event.y, 'rgba(224, 242, 254, 0.8)', 2, 35); }
      else if (event.type === 'torpedoEnd') { bubbles(event.x, event.y, 'rgba(224, 242, 254, 0.7)', 3, 35); }
      else if (event.type === 'surface') { ring(event.x, event.y, 'rgba(103, 232, 249, ALPHA)', 0.45, 22, 140); bubbles(event.x, event.y + 6, 'rgba(224, 242, 254, 0.8)', 6, 55); }
      else if (event.type === 'dive') { bubbles(event.x, event.y + 6, 'rgba(224, 242, 254, 0.85)', 8, 65); ring(event.x, event.y, 'rgba(103, 232, 249, ALPHA)', 0.35, 16, 110); }
      else if (event.type === 'deliver') {
        burst(event.x, event.y, '#fde047', 26, 220, { lift: 26, size: 2.9, star: true }); burst(event.x, event.y, '#67e8f9', 16, 170, { lift: 18, size: 2.5 }); bubbles(event.x, event.y, 'rgba(224, 242, 254, 0.9)', 14, 80); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.6, 26, 220);
        popup(W / 2, 182, format(t('seaquest.deliverPopup'), { points: event.points, value: event.value, bonus: event.bonus }), '#fef08a', true, 1.35);
        state.flashUntil = now + 160; state.flashColor = 'rgba(254, 240, 138, 0.22)'; state.shakeUntil = now + 240;
      }
      else if (event.type === 'partialSurface') { burst(event.x, event.y, '#fbbf24', 14, 140, { lift: 18, size: 2.4 }); ring(event.x, event.y, 'rgba(251, 191, 36, ALPHA)', 0.45, 20, 150); popup(W / 2, 194, t('seaquest.partialPopup'), '#fcd34d', true, 1.15); state.flashUntil = now + 120; state.flashColor = 'rgba(251, 191, 36, 0.16)'; state.shakeUntil = now + 150; }
      else if (event.type === 'emptySurface') { ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55, 20, 180); }
      else if (event.type === 'diverPickup') {
        burst(event.x, event.y, '#67e8f9', 10, 125, { lift: 14, size: 2.3 }); bubbles(event.x, event.y, 'rgba(224, 242, 254, 0.85)', 5, 50); ring(event.x, event.y, 'rgba(103, 232, 249, ALPHA)', 0.38, 12, 130);
        popup(event.x, event.y - 28, format(t('seaquest.diverPopup'), { cargo: event.cargo, max: CARGO_MAX }), '#a5f3fc', false, 0.95);
      }
      else if (event.type === 'cargoFull') {
        burst(event.x, event.y, '#fde047', 22, 190, { lift: 24, size: 2.7, star: true }); burst(event.x, event.y, '#67e8f9', 12, 150, { lift: 16, size: 2.4 }); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.55, 26, 200);
        popup(W / 2, 190, t('seaquest.cargoFullPopup'), '#fef08a', true, 1.3); state.flashUntil = now + 130; state.flashColor = 'rgba(253, 224, 71, 0.16)';
      }
      else if (event.type === 'hazardKilled') {
        const col = HAZ_COLORS[event.hazardType] || HAZ_COLORS.mine;
        burst(event.x, event.y, col[0], 18, 175, { lift: 18, size: 2.7, star: true }); burst(event.x, event.y, '#fef3c7', 10, 140, { lift: 12, size: 2.3 }); bubbles(event.x, event.y, 'rgba(224, 242, 254, 0.85)', 9, 70);
        ring(event.x, event.y, event.hazardType === 'shark' ? 'rgba(251, 113, 133, ALPHA)' : event.hazardType === 'sub' ? 'rgba(248, 113, 113, ALPHA)' : 'rgba(251, 146, 60, ALPHA)', 0.45, 14, 150);
        popup(event.x, event.y - 30, format(t('seaquest.killPopup'), { points: event.points }), col[1], false, 0.95); state.shakeUntil = Math.max(state.shakeUntil, now + 110); state.flashUntil = Math.max(state.flashUntil, now + 60); state.flashColor = 'rgba(254, 240, 138, 0.10)';
      }
      else if (event.type === 'lowOxygen') {
        popup(W / 2, 172, t('seaquest.lowOxygenPopup'), '#fcd34d', false, 1.25); state.flashUntil = now + 180; state.flashColor = 'rgba(251, 191, 36, 0.16)'; state.shakeUntil = now + 180;
      }
      else if (event.type === 'refilled') {
        ring(event.x, event.y, 'rgba(103, 232, 249, ALPHA)', 0.45, 20, 140); bubbleBurstAt(event.x, event.y); popup(event.x, event.y - 42, t('seaquest.refilledPopup'), '#a5f3fc', false, 0.95);
      }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 24, 210, { lift: 18, size: 3 }); burst(event.x, event.y, '#fde68a', 12, 160, { lift: 14, star: true }); bubbles(event.x, event.y, 'rgba(224, 242, 254, 0.9)', 12, 80); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.58, 16, 190);
        popup(W / 2, 194, t('seaquest.' + hitReasonKey(event.reason)), '#fecaca', true, 1.15); popup(W / 2, 222, t('seaquest.hitPopup'), '#fde68a', false, 1.05);
        state.flashUntil = now + 240; state.flashColor = 'rgba(251, 113, 133, 0.26)'; state.shakeUntil = now + 360; clearInputState();
      }
      else if (event.type === 'respawn') { burst(event.x, event.y, '#a5f3fc', 12, 110, { lift: 8 }); bubbles(event.x, event.y, 'rgba(224, 242, 254, 0.85)', 8, 60); ring(event.x, event.y, 'rgba(103, 232, 249, ALPHA)', 0.55, 16, 140); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        burst(W / 2, 340, '#fb7185', 34, 230, { lift: 20, star: true, size: 2.8 }); burst(W / 2, 340, '#67e8f9', 24, 190, { bubble: true, lift: 10, size: 4.2, life: 1.0 }); state.banner = { title: t('seaquest.lostBanner'), sub: format(t('seaquest.lostBannerSub'), { score: event.score }), until: now + 1800, lost: true };
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }
  function bubbleBurstAt(x, y) { bubbles(x, y, 'rgba(224, 242, 254, 0.85)', 6, 60); }

  function clearInputState() { keyDirs.clear(); pointerDirs.clear(); fireKeys.clear(); pointerFiring.clear(); pulseFireUntil = 0; state.accumulator = 0; if (state.game && state.game.phase === 'playing') { Core.setMove(state.game, EMPTY_INPUT); } }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      Core.setMove(g, currentInput());
      if (fireActive()) Core.fire(g);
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
    const now = performance.now();
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0;
    state.banner = { title: t('seaquest.bannerTitle'), sub: t('seaquest.bannerSub'), until: now + 1550, lost: false };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = keyName(raw);
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); keyDirs.set(key, dir); updateButtonStates(); return; }
    if (isFireKey(raw)) { event.preventDefault(); fireKeys.add(fireKeyId(raw)); updateButtonStates(); }
  });
  document.addEventListener('keyup', (event) => { const raw = event.key, key = keyName(raw); if (dirFromKey(raw)) keyDirs.delete(key); if (isFireKey(raw)) fireKeys.delete(fireKeyId(raw)); updateButtonStates(); });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindDirButton(btn, dir) {
    if (!btn) return;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerDirs.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); updateButtonStates(); });
    const release = (event) => { if (pointerDirs.delete(event.pointerId)) updateButtonStates(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
  }
  Object.keys(dirButtons).forEach((key) => bindDirButton(dirButtons[key], key));
  if (fireButton) {
    fireButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { fireButton.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerFiring.add(event.pointerId); Core.fire(state.game); canvas.focus({ preventScroll: true }); updateButtonStates(); });
    const release = (event) => { if (pointerFiring.delete(event.pointerId)) updateButtonStates(); };
    fireButton.addEventListener('pointerup', release); fireButton.addEventListener('pointercancel', release); fireButton.addEventListener('lostpointercapture', release);
    fireButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { pulseFireUntil = performance.now() + 300; updateButtonStates(); } });
  }
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.SeaquestGame = { getState: () => state.game, getBest: () => state.best };
})();
