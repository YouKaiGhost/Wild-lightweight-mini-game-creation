(function () {
  const Core = window.AntarcticCore;
  if (!Core) return;
  const canvas = document.getElementById('antarctic-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('antarctic-journey'), journeyTitle = $('antarctic-journey-title'), journeyText = $('antarctic-journey-text'), journeyNext = $('antarctic-journey-next');
  const logEl = $('antarctic-log'), statusDot = $('antarctic-status-dot'), statusText = $('antarctic-status-text');
  const scoreEl = $('antarctic-score'), timeEl = $('antarctic-time'), stageEl = $('antarctic-stage'), flagsEl = $('antarctic-flags'), baseEl = $('antarctic-base'), bestEl = $('antarctic-best');
  const newButton = $('antarctic-new'), leftButton = $('antarctic-left'), rightButton = $('antarctic-right'), speedButton = $('antarctic-speed'), brakeButton = $('antarctic-brake'), jumpButton = $('antarctic-jump');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, HORIZON = Core.HORIZON_Y, GROUND = Core.GROUND_Y, HALF = Core.TRACK_HALF, PERSPECTIVE = Core.PERSPECTIVE;
  const FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-antarctic-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastPointerAt: 0, pulseSteer: null, pulseSteerUntil: 0, pulseAccelUntil: 0, pulseBrakeUntil: 0, jumpActiveUntil: 0
  };
  const heldSteer = [], pointerSteer = new Map(), actionKeys = new Set(), pointerAccel = new Set(), pointerBrake = new Set();
  const PALETTES = {
    1: { skyTop: '#0c4a6e', skyHigh: '#38bdf8', skyLow: '#e0f2fe', orb: '#fef9c3', halo: 'rgba(254, 240, 138, 0.55)', far: '#bae6fd', near: '#7dd3fc', sea: '#0ea5e9', iceTop: '#e0f2fe', iceLow: '#93c5fd', track: '#f8fafc', trackEdge: '#38bdf8', snow: '#ffffff', cloud: 'rgba(255, 255, 255, 0.55)' },
    2: { skyTop: '#3b0764', skyHigh: '#be185d', skyLow: '#fed7aa', orb: '#fff7ed', halo: 'rgba(253, 186, 116, 0.55)', far: '#f9a8d4', near: '#c084fc', sea: '#6b21a8', iceTop: '#fce7f3', iceLow: '#c4b5fd', track: '#fff1f2', trackEdge: '#f472b6', snow: '#ffe4e6', cloud: 'rgba(255, 228, 230, 0.4)' },
    3: { skyTop: '#020617', skyHigh: '#1e1b4b', skyLow: '#0f766e', orb: '#e0e7ff', halo: 'rgba(191, 219, 254, 0.4)', far: '#1e293b', near: '#334155', sea: '#0e7490', iceTop: '#cbd5e1', iceLow: '#64748b', track: '#e2e8f0', trackEdge: '#38bdf8', snow: '#f1f5f9', cloud: 'rgba(148, 163, 184, 0.18)' }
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
  function baseForStage(n) { return t(n === 1 ? 'antarctic.baseAustralia' : n === 2 ? 'antarctic.baseFrance' : 'antarctic.baseNewZealand'); }
  function baseName(g) { return baseForStage(g.stage); }
  function normalizeKey(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function steerFromKey(raw) { const k = normalizeKey(raw); if (k === 'ArrowLeft' || k === 'a') return -1; if (k === 'ArrowRight' || k === 'd') return 1; return 0; }
  function activeSteer() {
    if (pointerSteer.size) { let last = 0; for (const v of pointerSteer.values()) last = v; return last; }
    if (heldSteer.length) return heldSteer[heldSteer.length - 1];
    if (state.pulseSteer && performance.now() < state.pulseSteerUntil) return state.pulseSteer;
    return 0;
  }
  function activeAccel() { return actionKeys.has('ArrowUp') || actionKeys.has('w') || pointerAccel.size > 0 || performance.now() < state.pulseAccelUntil; }
  function activeBrake() { return actionKeys.has('ArrowDown') || actionKeys.has('s') || pointerBrake.size > 0 || performance.now() < state.pulseBrakeUntil; }

  function scaleAt(d) { return 1 / (1 + Math.max(-20, d) / PERSPECTIVE); }
  function proj(d, u) { const scale = scaleAt(d); return { x: W / 2 + u * HALF * scale, y: HORIZON + (GROUND - HORIZON) * scale, scale }; }

  function drawSky(now, g, pal) {
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, HORIZON + 20);
    sky.addColorStop(0, pal.skyTop); sky.addColorStop(0.55, pal.skyHigh); sky.addColorStop(1, pal.skyLow);
    ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    if (g.stage === 3) {
      for (let i = 0; i < 48; i += 1) { const sx = (i * 137.3 + 17) % W, sy = HEADER_H + ((i * 53.7) % 130); const a = 0.3 + 0.55 * Math.abs(Math.sin(now / 700 + i * 1.6)); ctx.fillStyle = `rgba(224, 231, 255, ${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(sx, sy, i % 6 === 0 ? 1.7 : 1, 0, Math.PI * 2); ctx.fill(); }
      for (let band = 0; band < 3; band += 1) {
        ctx.save(); const grd = ctx.createLinearGradient(0, 74 + band * 26, 0, 150 + band * 26);
        grd.addColorStop(0, 'rgba(74, 222, 128, 0)'); grd.addColorStop(0.5, band === 1 ? 'rgba(192, 132, 252, 0.3)' : 'rgba(74, 222, 128, 0.28)'); grd.addColorStop(1, 'rgba(74, 222, 128, 0)');
        ctx.fillStyle = grd; ctx.beginPath(); ctx.moveTo(0, 104 + band * 24);
        for (let x = 0; x <= W; x += 24) ctx.lineTo(x, 104 + band * 24 + Math.sin(x / 95 + now / 1600 + band * 1.7) * 16);
        for (let x = W; x >= 0; x -= 24) ctx.lineTo(x, 142 + band * 20 + Math.sin(x / 120 + now / 1900 + band * 2.1) * 10);
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
    } else {
      for (let i = 0; i < 4; i += 1) {
        const cx = mod(i * 220 + now / 1000 * (5 + i * 2), W + 180) - 90, cy = HEADER_H + 36 + (i * 29) % 86;
        ctx.fillStyle = pal.cloud; for (const [dx, dy, r] of [[-30, 6, 17], [0, -4, 23], [28, 5, 19], [52, 12, 13]]) { ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    const ox = 578, oy = 122, halo = ctx.createRadialGradient(ox, oy, 6, ox, oy, 82);
    halo.addColorStop(0, pal.halo); halo.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(ox, oy, 82, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.orb; ctx.beginPath(); ctx.arc(ox, oy, g.stage === 3 ? 22 : 28, 0, Math.PI * 2); ctx.fill();
    if (g.stage === 3) { ctx.fillStyle = 'rgba(148, 163, 184, 0.35)'; for (const [cx, cy, cr] of [[-7, -4, 4.5], [6, 5, 3.4], [-2, 8, 2.4]]) { ctx.beginPath(); ctx.arc(ox + cx, oy + cy, cr, 0, Math.PI * 2); ctx.fill(); } }
    // distant mountains
    for (let layer = 0; layer < 2; layer += 1) {
      ctx.fillStyle = layer === 0 ? pal.far : pal.near; ctx.beginPath(); ctx.moveTo(-10, HORIZON + 6);
      const baseH = layer === 0 ? 74 : 46, step = layer === 0 ? 78 : 62;
      for (let x = -20; x <= W + 40; x += step) { const peak = HORIZON - baseH * (0.45 + 0.55 * Math.abs(Math.sin((x + layer * 41) * 0.017 + layer))); ctx.lineTo(x, HORIZON + 4); ctx.lineTo(x + step * 0.5, peak); ctx.lineTo(x + step, HORIZON + 4); }
      ctx.lineTo(W + 20, HORIZON + 8); ctx.closePath(); ctx.fill();
      if (layer === 0) { ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'; for (let x = 20; x <= W + 40; x += step) { const peak = HORIZON - baseH * (0.45 + 0.55 * Math.abs(Math.sin((x - step * 0.5 + layer * 41) * 0.017 + layer))); ctx.beginPath(); ctx.moveTo(x + step * 0.5, peak); ctx.lineTo(x + step * 0.62, peak + 18); ctx.lineTo(x + step * 0.46, peak + 13); ctx.lineTo(x + step * 0.36, peak + 20); ctx.closePath(); ctx.fill(); } }
    }
    const sea = ctx.createLinearGradient(0, HORIZON, 0, HORIZON + 26); sea.addColorStop(0, pal.sea); sea.addColorStop(1, 'rgba(255,255,255,0.2)');
    ctx.fillStyle = sea; ctx.fillRect(0, HORIZON + 2, W, 26);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 7; i += 1) { const wx = 44 + i * 104 + Math.sin(now / 900 + i) * 12; ctx.fillRect(wx, HORIZON + 8 + (i % 3) * 5, 34, 2); }
  }

  function drawIce(now, g, pal, pal2) {
    const ice = ctx.createLinearGradient(0, HORIZON + 18, 0, H);
    ice.addColorStop(0, pal.iceTop); ice.addColorStop(0.45, pal.iceLow); ice.addColorStop(1, pal.track);
    ctx.fillStyle = ice; ctx.fillRect(0, HORIZON + 18, W, H - HORIZON - 18);
    // track surface
    const d0 = Math.max(-20, -(GROUND - HORIZON + 40)), top = proj(900, 0), bot = proj(-20, 0);
    const edgeFarL = proj(900, -1.08), edgeFarR = proj(900, 1.08), edgeNearL = proj(-20, -1.08), edgeNearR = proj(-20, 1.08);
    ctx.fillStyle = pal.track; ctx.beginPath(); ctx.moveTo(edgeFarL.x, edgeFarL.y); ctx.lineTo(edgeFarR.x, edgeFarR.y); ctx.lineTo(edgeNearR.x + 60, H); ctx.lineTo(edgeNearL.x - 60, H); ctx.closePath(); ctx.fill();
    // moving perspective stripes on the track
    const spacing = 120, offset = mod(g.distance, spacing);
    for (let k = 0; k < 9; k += 1) {
      const d = k * spacing - offset; if (d < -35 || d > 860) continue;
      const l = proj(d, -1.08), r = proj(d, 1.08), a = clamp(1 - d / 900, 0.15, 0.75);
      ctx.strokeStyle = `rgba(56, 189, 248, ${(a * 0.32).toFixed(3)})`; ctx.lineWidth = Math.max(1, 3 * l.scale); ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(r.x, r.y); ctx.stroke();
    }
    // track edge rails
    ctx.strokeStyle = pal.trackEdge; ctx.lineWidth = 4; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(edgeFarL.x, edgeFarL.y); ctx.lineTo(edgeNearL.x - 60, H); ctx.moveTo(edgeFarR.x, edgeFarR.y); ctx.lineTo(edgeNearR.x + 60, H); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(edgeFarL.x + 3, edgeFarL.y); ctx.lineTo(edgeNearL.x - 54, H); ctx.moveTo(edgeFarR.x - 3, edgeFarR.y); ctx.lineTo(edgeNearR.x + 54, H); ctx.stroke();
    // roadside ice shards scrolling with distance
    for (let i = 0; i < 10; i += 1) {
      const side = i % 2 === 0 ? -1 : 1, d = i * 165 - mod(g.distance, 330);
      if (d < -10 || d > 820) continue;
      const scale = scaleAt(d), u = side * (1.28 + ((i * 7) % 3) * 0.12), pr = proj(d, u);
      const h = (26 + (i % 3) * 16) * scale;
      ctx.fillStyle = side < 0 ? 'rgba(255,255,255,0.82)' : 'rgba(224, 242, 254, 0.82)';
      ctx.beginPath(); ctx.moveTo(pr.x - 14 * scale, pr.y); ctx.lineTo(pr.x - 3 * scale, pr.y - h); ctx.lineTo(pr.x + 5 * scale, pr.y - h * 0.55); ctx.lineTo(pr.x + 14 * scale, pr.y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.4)'; ctx.beginPath(); ctx.moveTo(pr.x - 3 * scale, pr.y - h); ctx.lineTo(pr.x + 3 * scale, pr.y - h * 0.5); ctx.lineTo(pr.x + 2 * scale, pr.y); ctx.lineTo(pr.x - 4 * scale, pr.y); ctx.closePath(); ctx.fill();
    }
    // thruster/speed streaks near the bottom when fast
    if (g.speed > 190) {
      const a = clamp((g.speed - 190) / 110, 0, 1) * 0.3; ctx.strokeStyle = `rgba(255,255,255,${(a * 0.7).toFixed(3)})`; ctx.lineWidth = 2;
      for (let i = 0; i < 9; i += 1) { const sx = 80 + i * 72 + Math.sin(now / 300 + i) * 6, sy = HORIZON + 70 + ((i * 67 + now / 12) % 320); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + (sx - W / 2) * 0.06, sy + 34); ctx.stroke(); }
    }
  }

  function drawBase(now, g, pal, d) {
    if (d > 780 || d < -20) return;
    const pr = proj(d, 0), s = Math.max(0.28, pr.scale), x = pr.x, y = pr.y;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)'; ctx.beginPath(); ctx.ellipse(0, 4, 96, 20, 0, 0, Math.PI * 2); ctx.fill();
    const igloo = ctx.createLinearGradient(0, -96, 0, 0); igloo.addColorStop(0, '#ffffff'); igloo.addColorStop(1, '#bae6fd');
    ctx.fillStyle = igloo; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 92, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.ellipse(0, 0, 92 - i * 4, 30 + i * 26, 0, Math.PI, 0); ctx.stroke(); }
    for (const bx of [-56, -20, 20, 56]) { ctx.beginPath(); ctx.moveTo(bx, -Math.sqrt(Math.max(0, 92 * 92 - bx * bx)) + 4); ctx.lineTo(bx * 1.08, 0); ctx.stroke(); }
    ctx.fillStyle = '#0c4a6e'; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-24, -30); ctx.quadraticCurveTo(0, -58, 24, -30); ctx.lineTo(24, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fbbf24'; rr(-4, -12, 8, 12, 3); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -92); ctx.lineTo(0, -128); ctx.stroke();
    const wave = Math.sin(now / 180) * 5; ctx.fillStyle = g.stage === 3 ? '#38bdf8' : '#ef4444'; ctx.beginPath(); ctx.moveTo(0, -128); ctx.quadraticCurveTo(22, -124 + wave, 44, -118); ctx.quadraticCurveTo(22, -108 - wave, 0, -108); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawObstacle(o, now, g, d) {
    const pr = proj(d, o.u), s = Math.max(0.24, pr.scale), x = pr.x, y = pr.y;
    if (o.type === 'flag') {
      if (o.outcome === 'collected') return;
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)'; ctx.beginPath(); ctx.ellipse(0, 2, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
      const glow = ctx.createRadialGradient(0, -42, 4, 0, -42, 46); glow.addColorStop(0, 'rgba(253, 224, 71, 0.42)'); glow.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -42, 46, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -74); ctx.stroke();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-2, -74); ctx.stroke();
      const wave = Math.sin(now / 190 + o.id) * 6; const col = o.id % 3 === 0 ? '#22c55e' : o.id % 3 === 1 ? '#f97316' : '#38bdf8';
      ctx.fillStyle = col; ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(4, -72); ctx.quadraticCurveTo(32, -66 + wave, 56, -56); ctx.quadraticCurveTo(30, -44 - wave, 4, -42); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -78, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (o.type === 'seal') {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      const holeW = (o.w / 2) * HALF * 0.98;
      ctx.fillStyle = '#0c4a6e'; ctx.beginPath(); ctx.ellipse(0, 0, holeW * 1.3, holeW * 0.46, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, 0, holeW * 1.3, holeW * 0.46, 0, 0, Math.PI * 2); ctx.stroke();
      const bob = Math.sin(now / 180 + o.id) * 3;
      ctx.fillStyle = '#64748b'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, -20 + bob, 28, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const sg = ctx.createRadialGradient(-8, -34 + bob, 4, 0, -28 + bob, 36); sg.addColorStop(0, '#e2e8f0'); sg.addColorStop(0.6, '#94a3b8'); sg.addColorStop(1, '#475569');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(0, -28 + bob, 34, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f8fafc'; for (const ox of [-12, 12]) { ctx.beginPath(); ctx.arc(ox, -34 + bob, 7.5, 0, Math.PI * 2); ctx.fill(); } ctx.fillStyle = '#0f172a'; const look = Math.sin(now / 700 + o.id) * 2; for (const ox of [-12, 12]) { ctx.beginPath(); ctx.arc(ox + look, -33 + bob, 3.6, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(0, -22 + bob, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; for (const side of [-1, 1]) { for (let k = 0; k < 3; k += 1) { ctx.beginPath(); ctx.moveTo(side * 8, -20 + bob); ctx.lineTo(side * 38, -30 + k * 9 + bob); ctx.stroke(); } }
      ctx.restore();
    } else {
      const crevasse = o.type === 'crevasse';
      ctx.save(); ctx.translate(x, y);
      const rx = Math.max(8, (o.w / 2) * HALF * s * 1.12), ry = rx * (crevasse ? 0.42 : 0.34);
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.ellipse(0, 3, rx * 1.14, ry * 1.2, 0, 0, Math.PI * 2); ctx.fill();
      const water = ctx.createLinearGradient(0, -ry, 0, ry); water.addColorStop(0, crevasse ? '#0f172a' : '#0c4a6e'); water.addColorStop(0.6, crevasse ? '#1e1b4b' : '#0369a1'); water.addColorStop(1, crevasse ? '#312e81' : '#38bdf8');
      ctx.fillStyle = water; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = crevasse ? 'rgba(196, 181, 253, 0.65)' : 'rgba(186, 230, 253, 0.8)'; ctx.lineWidth = Math.max(1.4, 2.6 * s); ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.86, ry * 0.82, 0, 0, Math.PI * 2); ctx.stroke();
      if (crevasse) { ctx.strokeStyle = '#0f172a'; ctx.lineWidth = Math.max(1.6, 3 * s); for (let k = -1; k <= 1; k += 1) { ctx.beginPath(); ctx.moveTo(k * rx * 0.4, -ry * 0.7); ctx.lineTo(k * rx * 0.4 + rx * 0.12, -ry * 0.2); ctx.lineTo(k * rx * 0.4 - rx * 0.05, ry * 0.25); ctx.lineTo(k * rx * 0.4 + rx * 0.1, ry * 0.6); ctx.stroke(); } }
      else { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(-rx * 0.3, -ry * 0.25, rx * 0.22, ry * 0.22, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
  }

  function drawPenta(now, g, pal) {
    const p = g.player, x = W / 2 + p.u * HALF, lift = p.height * Core.JUMP_HEIGHT_PX, y = GROUND - lift;
    const sh = clamp(1 - p.height * 0.45, 0.45, 1);
    ctx.fillStyle = `rgba(15, 23, 42, ${(0.28 * sh).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(x, GROUND + 4, 27 * sh, 8 * sh, 0, 0, Math.PI * 2); ctx.fill();
    if (g.crevasse > 0) { ctx.fillStyle = 'rgba(12, 74, 110, 0.82)'; ctx.beginPath(); ctx.ellipse(x, GROUND + 8, 38, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.stroke(); }
    ctx.save(); ctx.translate(x, y + (g.crevasse > 0 ? 20 : 0));
    const wob = g.crevasse > 0 ? Math.sin(now / 90) * 0.12 : g.stun > 0 ? Math.sin(now / 55) * 0.16 : clamp(g.steer * 0.16, -0.2, 0.2);
    ctx.rotate(wob);
    const step = g.stun > 0 || g.crevasse > 0 ? 0 : Math.sin(g.distance / 13) * 4;
    // feet
    ctx.fillStyle = '#f97316'; ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 2;
    rr(-17 + step, -7, 15, 8, 4); ctx.fill(); ctx.stroke(); rr(2 - step, -7, 15, 8, 4); ctx.fill(); ctx.stroke();
    // tail + flippers
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(0, -2); ctx.lineTo(9, -12); ctx.closePath(); ctx.fill();
    ctx.save(); const flap = p.grounded ? Math.sin(g.distance / 13) * 0.18 : 0.55; ctx.translate(-22, -36); ctx.rotate(-0.35 - flap); ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#020617'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 10, 8, 18, 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.translate(22, -36); ctx.rotate(0.35 + flap); ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#020617'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 10, 8, 18, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    // body (rear view)
    const bg = ctx.createLinearGradient(0, -66, 0, -6); bg.addColorStop(0, '#334155'); bg.addColorStop(0.5, '#0f172a'); bg.addColorStop(1, '#020617');
    ctx.fillStyle = bg; ctx.strokeStyle = '#020617'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(0, -38, 26, 33, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(-14, -34, 9, 21, 0.16, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(14, -34, 9, 21, -0.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.32)'; ctx.beginPath(); ctx.ellipse(0, -38, 11, 25, 0, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#020617'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, -72, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(0, -68, 15, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e293b'; for (const ox of [-6.5, 6.5]) { ctx.beginPath(); ctx.arc(ox, -72, 2.6, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(-5, -65); ctx.lineTo(5, -65); ctx.lineTo(0, -59); ctx.closePath(); ctx.fill();
    // yellow hard hat + propeller
    ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, -86, 20, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047'; rr(-25, -89, 50, 7, 3.5); ctx.fill(); ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.8; rr(-25, -89, 50, 7, 3.5); ctx.stroke();
    ctx.fillStyle = '#475569'; rr(-3, -101, 6, 10, 2); ctx.fill();
    const spin = now / 38; ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 2; i += 1) { const a = spin + i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(-Math.cos(a) * 26, -104 - Math.sin(a) * 3); ctx.lineTo(Math.cos(a) * 26, -104 + Math.sin(a) * 3); ctx.stroke(); }
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(0, -104, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (g.stun > 0) { for (let i = 0; i < 3; i += 1) { const a = now / 160 + i * 2.1; ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 28, y - 104 + Math.sin(a) * 8, 4.2, 0, Math.PI * 2); ctx.fill(); } }
    if (g.crevasse > 0) {
      ctx.save(); ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)'; ctx.fillStyle = '#fef08a';
      const msg = t('antarctic.escapeHint'), yy = 512 + Math.sin(now / 90) * 4; ctx.strokeText(msg, clamp(x, 100, W - 100), yy); ctx.fillText(msg, clamp(x, 100, W - 100), yy); ctx.restore();
    }
    if (p.invuln) { /* no invulnerability in this game */ }
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); } else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); } ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 25px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(15, 35, 52, 0.92)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#0c4a6e'); header.addColorStop(0.55, '#075985'); header.addColorStop(1, '#082f49');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.8)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f0f9ff'; ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('antarctic.logo'), 24, 21);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.78)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('antarctic.logoSub'), 25, 41);
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('antarctic.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 13);
    ctx.fillStyle = '#bae6fd'; ctx.fillText(format(t('antarctic.headerBase'), { distance: Math.max(0, Math.ceil(g.def.length - g.distance)) }), W - 26, 27);
    ctx.fillStyle = '#fef08a'; ctx.fillText(format(t('antarctic.headerFlags'), { found: g.flagsCollected, total: g.totalFlags }), W - 26, 41);
    const bx = 278, bw = W - 176 - bx, by = 40, bh = 7, ratio = clamp(g.timeLeft / g.def.timeLimit, 0, 1), low = g.timeLeft < 3;
    ctx.textAlign = 'left'; ctx.fillStyle = low ? '#fca5a5' : 'rgba(224, 242, 254, 0.9)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('antarctic.headerTime'), { time: Math.max(0, g.timeLeft).toFixed(1) }), bx, 31);
    rr(bx, by, bw, bh, 3.5); ctx.fillStyle = 'rgba(224, 242, 254, 0.18)'; ctx.fill();
    if (ratio > 0) {
      rr(bx, by, Math.max(5, bw * ratio), bh, 3.5);
      const tg = ctx.createLinearGradient(bx, 0, bx + bw, 0); if (low) { tg.addColorStop(0, '#ef4444'); tg.addColorStop(1, '#fb923c'); } else { tg.addColorStop(0, '#38bdf8'); tg.addColorStop(1, '#bae6fd'); }
      ctx.fillStyle = tg; ctx.fill();
    }
    const distRatio = clamp(g.distance / g.def.length, 0, 1);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.95)'; ctx.beginPath(); ctx.arc(bx + bw * distRatio, by + bh / 2, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.9)'; rr(bx + bw - 3, by - 2, 4, bh + 4, 2); ctx.fill();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 560, height = 82, x = (W - width) / 2, y = 236;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(8, 30, 46, 0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#f0f9ff'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 30);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.95)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 57);
    ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game, pal = PALETTES[g.stage] || PALETTES[1];
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawSky(now, g, pal); drawIce(now, g, pal, g.stage);
    const items = [];
    for (const o of g.obstacles) { const d = o.z - g.distance; if (d < -20 || d > 850) continue; items.push({ kind: 'obs', o, d }); }
    items.push({ kind: 'base', d: g.def.length - g.distance });
    items.sort((a, b) => b.d - a.d);
    for (const it of items) { if (it.kind === 'base') drawBase(now, g, pal, it.d); else drawObstacle(it.o, now, g, it.d); }
    drawPenta(now, g, pal); drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('antarctic.readyStatus');
    if (g.phase === 'won') return t('antarctic.wonStatus');
    if (g.phase === 'lost') return t('antarctic.lostStatus');
    if (g.crevasse > 0) return t('antarctic.stuckStatus');
    if (g.timeLeft < 3) return format(t('antarctic.lowTimeStatus'), { time: Math.max(0, g.timeLeft).toFixed(1) });
    return format(t('antarctic.playingStatus'), { stage: g.stage, max: g.maxStage, base: baseName(g), found: g.flagsCollected, total: g.totalFlags });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); timeEl.textContent = `${Math.max(0, g.timeLeft).toFixed(1)}s`; stageEl.textContent = `${g.stage} / ${g.maxStage}`; flagsEl.textContent = `${g.flagsCollected} / ${g.totalFlags}`; baseEl.textContent = baseName(g);
    bestEl.textContent = state.best === null ? t('antarctic.bestNone') : format(t('antarctic.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', now = performance.now(), steer = activeSteer();
    [leftButton, rightButton, speedButton, brakeButton, jumpButton].forEach((b) => { if (b) b.disabled = !playing; });
    leftButton.classList.toggle('is-active', steer === -1); rightButton.classList.toggle('is-active', steer === 1);
    speedButton.classList.toggle('is-active', activeAccel()); brakeButton.classList.toggle('is-active', activeBrake());
    jumpButton.classList.toggle('is-active', now < state.jumpActiveUntil);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('antarctic.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('antarctic.readyTitle'); journeyText.textContent = t('antarctic.readyText'); journeyNext.textContent = t('antarctic.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('antarctic.readyTitle'); journeyText.textContent = t('antarctic.readyText'); journeyNext.textContent = t('antarctic.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('antarctic.wonTitle'); journeyText.textContent = format(t('antarctic.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('antarctic.playAgain'); }
    else { journeyTitle.textContent = t('antarctic.lostTitle'); journeyText.textContent = format(t('antarctic.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('antarctic.playAgain'); }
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

  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'jump') burst(W / 2 + g.player.u * HALF, GROUND - 2, 'rgba(255, 255, 255, 0.9)', 8, 80);
      else if (event.type === 'land') burst(W / 2 + g.player.u * HALF, GROUND - 2, 'rgba(255, 255, 255, 0.85)', 7, 65);
      else if (event.type === 'flag') { burst(event.x, event.y, '#fde047', 20, 190, true); burst(event.x, event.y, '#38bdf8', 10, 130); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.45); popup(event.x, event.y - 34, `+${event.points}`, '#fef08a', true, 0.9); }
      else if (event.type === 'hop') { burst(event.x, event.y, '#bae6fd', 8, 90); popup(event.x, event.y - 16, `+${event.points}`, '#e0f2fe', false, 0.65); }
      else if (event.type === 'trip') {
        burst(event.x, event.y, '#fb7185', 22, 200); burst(event.x, event.y, '#f8fafc', 14, 160); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.5);
        popup(W / 2, 500, format(t('antarctic.tripPopup'), { penalty: event.penalty }), '#fecaca', true, 1.05);
        state.flashUntil = now + 240; state.flashColor = 'rgba(251, 113, 133, 0.22)'; state.shakeUntil = now + (event.reason === 'crevasse' ? 360 : 260);
      }
      else if (event.type === 'escaped') ring(event.x, event.y - 20, 'rgba(186, 230, 253, ALPHA)', 0.45);
      else if (event.type === 'stageClear') { burst(W / 2, 300, '#fde047', 28, 230, true); burst(W / 2, 300, '#38bdf8', 16, 190); popup(W / 2, 202, format(t('antarctic.stageClearPopup'), { stage: event.stage, bonus: event.bonus }), '#fef08a', true, 1.25); }
      else if (event.type === 'stageStart') { state.banner = { title: format(t('antarctic.stageBanner'), { stage: event.stage, base: baseForStage(event.stage) }), sub: t('antarctic.stageBannerSub'), until: now + 1350 }; state.logLang = null; state.logLength = -1; renderLog(); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 300, '#fde047', 50, 260, true); burst(W / 2, 300, '#38bdf8', 28, 210); state.banner = { title: t('antarctic.wonBanner'), sub: format(t('antarctic.wonBannerSub'), { bonus: event.bonus }), until: now + 1950 }; }
        else { state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.2)'; state.banner = { title: t('antarctic.lostBanner'), sub: format(t('antarctic.lostBannerSub'), { score: event.score }), until: now + 1600 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function pressJump() { if (state.game.phase !== 'playing') return; state.jumpActiveUntil = performance.now() + 150; Core.jump(state.game); updateButtonStates(); }
  function clearInputState() {
    heldSteer.length = 0; pointerSteer.clear(); actionKeys.clear(); pointerAccel.clear(); pointerBrake.clear();
    state.pulseSteer = null; state.pulseSteerUntil = 0; state.pulseAccelUntil = 0; state.pulseBrakeUntil = 0; state.jumpActiveUntil = 0; state.accumulator = 0;
    if (state.game && state.game.phase === 'playing') { Core.setSteer(state.game, 0); Core.setAccel(state.game, false); Core.setBrake(state.game, false); }
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      Core.setSteer(g, activeSteer()); Core.setAccel(g, activeAccel()); Core.setBrake(g, activeBrake());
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
    state.banner = { title: t('antarctic.bannerTitle'), sub: t('antarctic.bannerSub'), until: performance.now() + 1300 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = normalizeKey(raw);
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = steerFromKey(raw);
    if (dir) { event.preventDefault(); if (!heldSteer.includes(dir)) heldSteer.push(dir); return; }
    if (key === 'ArrowUp' || key === 'w' || key === 'ArrowDown' || key === 's') { event.preventDefault(); actionKeys.add(key); return; }
    if (key === ' ' || key === 'Spacebar') { if (target && target.closest && target.closest('button, a')) return; event.preventDefault(); if (!event.repeat) pressJump(); }
  });
  document.addEventListener('keyup', (event) => {
    const raw = event.key, key = normalizeKey(raw);
    const dir = steerFromKey(raw); if (dir) { const i = heldSteer.lastIndexOf(dir); if (i >= 0) heldSteer.splice(i, 1); }
    actionKeys.delete(key);
  });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindSteerButton(btn, dir) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerSteer.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) updateButtonStates(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseSteer = dir; state.pulseSteerUntil = performance.now() + 190; updateButtonStates(); } });
  }
  function bindHoldButton(btn, set, pulseKey) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; set.add(event.pointerId); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (set.delete(event.pointerId)) updateButtonStates(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state[pulseKey] = performance.now() + 420; updateButtonStates(); } });
  }
  bindSteerButton(leftButton, -1); bindSteerButton(rightButton, 1); bindHoldButton(speedButton, pointerAccel, 'pulseAccelUntil'); bindHoldButton(brakeButton, pointerBrake, 'pulseBrakeUntil');
  jumpButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase !== 'playing') return; pressJump(); canvas.focus({ preventScroll: true }); });
  jumpButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressJump(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.AntarcticGame = { getState: () => state.game, getBest: () => state.best };
})();
