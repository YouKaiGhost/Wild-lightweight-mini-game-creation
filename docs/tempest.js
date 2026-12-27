(function () {
  const Core = window.TempestCore;
  if (!Core) return;
  const canvas = document.getElementById('tempest-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('tempest-journey'), journeyTitle = $('tempest-journey-title'), journeyText = $('tempest-journey-text'), journeyNext = $('tempest-journey-next');
  const logEl = $('tempest-log'), statusDot = $('tempest-status-dot'), statusText = $('tempest-status-text');
  const scoreEl = $('tempest-score'), livesEl = $('tempest-lives'), waveEl = $('tempest-wave'), leftEl = $('tempest-left');
  const webEl = $('tempest-web'), zapEl = $('tempest-zap-status'), activeEl = $('tempest-active'), bestEl = $('tempest-best');
  const newButton = $('tempest-new'), fireButton = $('tempest-fire'), zapButton = $('tempest-zap');
  const dirButtons = { left: $('tempest-rotate-left'), right: $('tempest-rotate-right') };
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, CX = Core.CX, CY = Core.CY, RIM_RX = Core.RIM_RX, RIM_RY = Core.RIM_RY;
  const FAR_FACTOR = Core.FAR_FACTOR, MAX_BULLETS = Core.MAX_BULLETS, MAX_ACTIVE = Core.MAX_ACTIVE;
  const TAU = Math.PI * 2, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-tempest-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0, warpUntil: 0,
    logLang: null, logLength: -1, lastPointerAt: 0
  };
  const heldDirs = [], pointerDirs = new Map(), fireKeys = new Set(), pointerFiring = new Set(); let pulseFireUntil = 0, zapFlashUntil = 0;
  const STARS = [];
  (function () {
    let seed = 90210;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 110; i += 1) STARS.push({ x: rnd() * W, y: HEADER_H + 6 + rnd() * (H - HEADER_H - 12), r: 0.45 + rnd() * 1.5, p: rnd() * TAU, s: 0.5 + rnd() * 1.7 });
  })();
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function mod(v, n) { return ((v % n) + n) % n; }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function starPath(cx, cy, r, inner, points, rot) { ctx.beginPath(); for (let i = 0; i < points * 2; i += 1) { const rad = i % 2 === 0 ? r : inner, a = (i * Math.PI) / points + (rot || 0); const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.closePath(); }
  function poly(points, rot) { ctx.beginPath(); points.forEach(([px, py], i) => { const c = Math.cos(rot || 0), s = Math.sin(rot || 0), x = px * c - py * s, y = px * s + py * c; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }); ctx.closePath(); }
  function bolt(cx, cy, s) { ctx.beginPath(); const pts = [[0.12, -1], [-0.58, 0.05], [-0.1, 0.05], [-0.26, 1], [0.58, -0.18], [0.08, -0.18], [0.36, -1]]; pts.forEach(([px, py], i) => { if (i === 0) ctx.moveTo(cx + px * s, cy + py * s); else ctx.lineTo(cx + px * s, cy + py * s); }); ctx.closePath(); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function webName(g) { const k = g.def ? g.def.key : 'circle'; return t('tempest.web' + k.charAt(0).toUpperCase() + k.slice(1)); }
  function enemiesLeft(g) { return (g.def.queue.length - g.spawnedCount) + g.enemies.length; }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function dirFromKey(raw) { const k = keyName(raw); if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function isFireKey(raw) { const k = keyName(raw); return k === ' ' || k === 'x' || k === 'k'; }
  function isZapKey(raw) { const k = keyName(raw); return k === 'z' || k === 'Shift'; }
  function activeDir() { if (pointerDirs.size) { let last = null; for (const v of pointerDirs.values()) last = v; return last; } if (heldDirs.length) return heldDirs[heldDirs.length - 1]; return null; }
  function fireActive() { return fireKeys.size > 0 || pointerFiring.size > 0 || performance.now() < pulseFireUntil; }
  function activeDirSet() { const out = new Set(); heldDirs.forEach(d => out.add(d)); pointerDirs.forEach(d => out.add(d)); return out; }

  function drawBackdrop(now, g) {
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#050816'); bg.addColorStop(0.48, '#100a2c'); bg.addColorStop(1, '#050816'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // starfield
    for (const s of STARS) { const a = 0.28 + 0.52 * (0.5 + 0.5 * Math.sin(now / 900 * s.s + s.p)); ctx.fillStyle = `rgba(224, 231, 255, ${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill(); }
    // nebula glow behind the tube
    const neb = ctx.createRadialGradient(CX, CY, 40, CX, CY, 390); neb.addColorStop(0, 'rgba(124, 58, 237, 0.30)'); neb.addColorStop(0.5, 'rgba(30, 64, 175, 0.16)'); neb.addColorStop(1, 'rgba(5, 8, 22, 0)'); ctx.fillStyle = neb; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // side panels
    for (const px of [8, 654]) { rr(px, 70, 58, 556, 10); ctx.fillStyle = 'rgba(10, 14, 38, 0.82)'; ctx.fill(); ctx.strokeStyle = 'rgba(129, 140, 248, 0.32)'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.strokeStyle = 'rgba(34, 211, 238, 0.16)'; ctx.lineWidth = 1; rr(px + 3, 73, 52, 550, 8); ctx.stroke(); }
    // left panel: inbound queue
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(103, 232, 249, 0.9)'; ctx.font = '900 7px "Trebuchet MS", sans-serif'; ctx.fillText(t('tempest.queueLabel'), 37, 86);
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(17, 95); ctx.lineTo(57, 95); ctx.stroke();
    const queue = g.def ? g.def.queue.slice(g.spawnedCount) : [];
    queue.forEach((type, i) => { if (i < 13) drawMiniEnemy(type, 37, 114 + i * 27, now, i); });
    ctx.fillStyle = queue.length ? '#fde68a' : 'rgba(148, 163, 184, 0.6)'; ctx.font = '900 13px "Trebuchet MS", sans-serif'; ctx.fillText(String(queue.length), 37, 604);
    // right panel: superzapper + lanes + ships
    ctx.fillStyle = 'rgba(253, 224, 71, 0.92)'; ctx.font = '900 7px "Trebuchet MS", sans-serif'; ctx.fillText(t('tempest.zapPanelLabel'), 683, 86);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.32)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(663, 95); ctx.lineTo(703, 95); ctx.stroke();
    const zapOn = g.zapAvailable && g.phase !== 'ready';
    ctx.save(); if (zapOn) { ctx.shadowColor = '#fde047'; ctx.shadowBlur = 16; ctx.fillStyle = '#fde047'; } else { ctx.fillStyle = g.phase === 'ready' ? 'rgba(148, 163, 184, 0.65)' : 'rgba(100, 116, 139, 0.55)'; } bolt(683, 129, 20); ctx.fill(); ctx.restore();
    ctx.fillStyle = g.zapAvailable ? (g.phase === 'ready' ? 'rgba(148, 163, 184, 0.8)' : '#fde68a') : 'rgba(148, 163, 184, 0.55)'; ctx.font = '900 8px "Trebuchet MS", sans-serif'; ctx.fillText(g.zapAvailable ? t('tempest.zapReady') : t('tempest.zapUsed'), 683, 172);
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.28)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(663, 188); ctx.lineTo(703, 188); ctx.stroke();
    ctx.fillStyle = 'rgba(196, 181, 253, 0.88)'; ctx.font = '800 7px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('tempest.lanesLabel'), { lanes: g.lanes || 12 }), 683, 203);
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.28)'; ctx.beginPath(); ctx.moveTo(663, 215); ctx.lineTo(703, 215); ctx.stroke();
    ctx.fillStyle = 'rgba(253, 186, 116, 0.9)'; ctx.font = '900 7px "Trebuchet MS", sans-serif'; ctx.fillText(t('tempest.livesPanelLabel'), 683, 233);
    for (let i = 0; i < 3; i += 1) { const alive = i < (g.lives || 0); ctx.save(); ctx.globalAlpha = alive ? 1 : 0.22; drawMiniClaw(683, 262 + i * 30, alive ? '#fbbf24' : '#64748b'); ctx.restore(); }
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.28)'; ctx.beginPath(); ctx.moveTo(663, 356); ctx.lineTo(703, 356); ctx.stroke();
    ctx.fillStyle = 'rgba(103, 232, 249, 0.72)'; ctx.font = '800 7px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('tempest.activeLabel'), {}), 683, 374);
    ctx.fillStyle = '#e0e7ff'; ctx.font = '900 11px "Trebuchet MS", sans-serif'; ctx.fillText(`${g.enemies ? g.enemies.length : 0}/${MAX_ACTIVE}`, 683, 392);
  }
  function drawMiniEnemy(type, x, y, now, seed) {
    ctx.save(); ctx.translate(x, y);
    if (type === 'flipper') { ctx.fillStyle = '#2dd4bf'; ctx.strokeStyle = '#ccfbf1'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(7, 0); ctx.lineTo(0, 7); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (type === 'pulsar') { ctx.fillStyle = '#c084fc'; ctx.strokeStyle = '#f3e8ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(192, 132, 252, 0.6)'; ctx.beginPath(); ctx.arc(0, 0, 8.5, now / 400 + seed, now / 400 + seed + Math.PI * 1.3); ctx.stroke(); }
    else { ctx.fillStyle = '#fb7185'; ctx.strokeStyle = '#ffe4e6'; ctx.lineWidth = 1; starPath(0, 0, 8, 3.6, 5, now / 800 + seed); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  function drawMiniClaw(x, y, color) {
    ctx.save(); ctx.translate(x, y); ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-6, -7); ctx.quadraticCurveTo(-9, 0, 0, 3); ctx.quadraticCurveTo(9, 0, 6, -7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-6, -7); ctx.lineTo(-2, -3); ctx.moveTo(6, -7); ctx.lineTo(2, -3); ctx.stroke(); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 4, 2.4, 0, TAU); ctx.fill(); ctx.restore();
  }

  function drawTube(now, g) {
    const lanes = g.lanes || 12, warp = now < state.warpUntil ? (state.warpUntil - now) / 750 : 0, activeLane = g.player ? mod(Math.round(g.player.pos), lanes) : 0;
    // interior fill
    ctx.save(); ctx.beginPath(); ctx.ellipse(CX, CY, RIM_RX, RIM_RY, 0, 0, TAU); ctx.clip();
    const fill = ctx.createLinearGradient(0, CY - RIM_RY, 0, CY + RIM_RY); fill.addColorStop(0, '#1b0c3d'); fill.addColorStop(0.5, '#090f2c'); fill.addColorStop(1, '#081a3a'); ctx.fillStyle = fill; ctx.fillRect(CX - RIM_RX, CY - RIM_RY, RIM_RX * 2, RIM_RY * 2);
    const hole = ctx.createRadialGradient(CX, CY, 3, CX, CY, 150); hole.addColorStop(0, 'rgba(2, 3, 14, 0.98)'); hole.addColorStop(0.4, 'rgba(12, 8, 42, 0.78)'); hole.addColorStop(1, 'rgba(30, 64, 175, 0)'); ctx.fillStyle = hole; ctx.fillRect(CX - RIM_RX, CY - RIM_RY, RIM_RX * 2, RIM_RY * 2);
    // drifting fog glints
    const gl = ctx.createLinearGradient(CX - RIM_RX, 0, CX + RIM_RX, 0); gl.addColorStop(0, 'rgba(34, 211, 238, 0.06)'); gl.addColorStop(0.5, 'rgba(168, 85, 247, 0.10)'); gl.addColorStop(1, 'rgba(244, 114, 182, 0.06)'); ctx.fillStyle = gl; ctx.fillRect(CX - RIM_RX, CY - RIM_RY, RIM_RX * 2, RIM_RY * 2);
    ctx.restore();
    // spokes
    ctx.save(); ctx.lineCap = 'round';
    ctx.beginPath();
    for (let lane = 0; lane < lanes; lane += 1) { const a = Core.laneAngle(lane, lanes); const far = FAR_FACTOR * 1.02; ctx.moveTo(CX + Math.cos(a) * RIM_RX * far, CY + Math.sin(a) * RIM_RY * far); ctx.lineTo(CX + Math.cos(a) * RIM_RX, CY + Math.sin(a) * RIM_RY); }
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.22)'; ctx.lineWidth = 1.2; ctx.stroke();
    // highlighted active lane
    {
      const a = Core.laneAngle(activeLane, lanes);
      ctx.strokeStyle = g.phase === 'playing' ? 'rgba(253, 224, 71, 0.34)' : 'rgba(103, 232, 249, 0.22)'; ctx.lineWidth = 2.4; ctx.shadowColor = g.phase === 'playing' ? '#fde047' : '#22d3ee'; ctx.shadowBlur = 9;
      ctx.beginPath(); ctx.moveTo(CX + Math.cos(a) * RIM_RX * FAR_FACTOR, CY + Math.sin(a) * RIM_RY * FAR_FACTOR); ctx.lineTo(CX + Math.cos(a) * RIM_RX, CY + Math.sin(a) * RIM_RY); ctx.stroke(); ctx.shadowBlur = 0;
    }
    // concentric rings
    for (let k = 1; k <= 10; k += 1) {
      const d = k / 10, f = FAR_FACTOR + (1 - FAR_FACTOR) * d, wob = warp ? Math.sin(d * 17 + now / 55) * 0.014 * warp : 0;
      const mix = 1 - d;
      const red = Math.round(168 + (34 - 168) * (1 - mix * 0.35)), green = Math.round(85 + (211 - 85) * (1 - mix * 0.2)), blue = 247 - Math.round(10 * (1 - d));
      const rim = k === 10;
      ctx.save();
      if (rim) { ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 18; ctx.strokeStyle = 'rgba(103, 232, 249, 0.98)'; ctx.lineWidth = 3.2; }
      else { ctx.strokeStyle = `rgba(${red}, ${green}, ${blue}, ${(0.16 + 0.44 * d).toFixed(3)})`; ctx.lineWidth = 1 + 0.9 * d; }
      ctx.beginPath(); ctx.ellipse(CX, CY, RIM_RX * (f + wob), RIM_RY * (f + wob), 0, 0, TAU); ctx.stroke();
      if (rim) { ctx.shadowBlur = 8; ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(CX, CY, RIM_RX - 4, RIM_RY - 4, 0, 0, TAU); ctx.stroke(); }
      ctx.restore();
    }
    // far hole rim and glow
    ctx.save(); ctx.shadowColor = '#a855f7'; ctx.shadowBlur = 14; ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(CX, CY, RIM_RX * FAR_FACTOR, RIM_RY * FAR_FACTOR, 0, 0, TAU); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#02030e'; ctx.beginPath(); ctx.ellipse(CX, CY, RIM_RX * FAR_FACTOR - 1.5, RIM_RY * FAR_FACTOR - 1.5, 0, 0, TAU); ctx.fill();
    // lane ticks on the rim
    for (let lane = 0; lane < lanes; lane += 1) {
      const a = Core.laneAngle(lane, lanes), cos = Math.cos(a), sin = Math.sin(a), hot = lane === activeLane && g.phase === 'playing';
      ctx.strokeStyle = hot ? '#fef08a' : 'rgba(165, 243, 252, 0.75)'; ctx.lineWidth = hot ? 2.6 : 1.6; ctx.beginPath(); ctx.moveTo(CX + cos * (RIM_RX + 4), CY + sin * (RIM_RY + 4)); ctx.lineTo(CX + cos * (RIM_RX - 7), CY + sin * (RIM_RY - 7)); ctx.stroke();
    }
  }

  function drawEnemy(e, now, g) {
    if (!e || e.state !== 'active') return;
    const pt = Core.pointAt(e.lane, e.depth, g.lanes), sc = 0.34 + 0.72 * clamp(e.depth, 0, 1.05);
    const col = e.type === 'spiker' ? ['#ffe4e6', '#fb7185', '#9f1239'] : e.type === 'flipper' ? ['#ccfbf1', '#2dd4bf', '#0f766e'] : ['#f3e8ff', '#c084fc', '#6b21a8'];
    ctx.save(); ctx.translate(pt.x, pt.y);
    const gl = ctx.createRadialGradient(0, 0, 1, 0, 0, 30 * sc); gl.addColorStop(0, col[1] + '88'); gl.addColorStop(1, col[1] + '00'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 30 * sc, 0, TAU); ctx.fill();
    ctx.scale(sc, sc);
    if (e.type === 'spiker') {
      const rot = now / 620 + e.id * 1.1;
      ctx.save(); ctx.shadowColor = col[1]; ctx.shadowBlur = 12; ctx.fillStyle = col[1]; ctx.strokeStyle = col[0]; ctx.lineWidth = 1.6; starPath(0, 0, 16, 7, 6, rot); ctx.fill(); ctx.stroke(); ctx.restore();
      ctx.fillStyle = col[2]; ctx.beginPath(); ctx.arc(0, 0, 6.2, 0, TAU); ctx.fill(); ctx.fillStyle = col[0]; ctx.beginPath(); ctx.arc(-2, -1.5, 1.7, 0, TAU); ctx.arc(2, -1.5, 1.7, 0, TAU); ctx.fill();
    } else if (e.type === 'flipper') {
      const flip = Math.cos(now / 130 + e.id * 1.7), wing = 0.35 + 0.65 * Math.abs(flip);
      ctx.save(); ctx.shadowColor = col[1]; ctx.shadowBlur = 12;
      for (const sx of [-1, 1]) { ctx.save(); ctx.scale(sx * wing, 1); ctx.fillStyle = col[1]; ctx.strokeStyle = col[0]; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(2, 0); ctx.quadraticCurveTo(9, -14, 19, -10); ctx.quadraticCurveTo(15, -2, 19, 7); ctx.quadraticCurveTo(8, 10, 2, 2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
      ctx.restore();
      ctx.fillStyle = col[2]; ctx.strokeStyle = col[0]; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 5.8, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = col[0]; ctx.beginPath(); ctx.arc(0, 0, 2, 0, TAU); ctx.fill();
    } else {
      const pulse = 0.5 + 0.5 * Math.sin(now / 105 + e.id * 1.3), stopped = e.stopDepth !== null && e.depth >= e.stopDepth - 0.005;
      ctx.save(); ctx.shadowColor = col[1]; ctx.shadowBlur = stopped ? 18 + pulse * 8 : 12;
      const rg = ctx.createRadialGradient(-3, -3, 1, 0, 0, 11); rg.addColorStop(0, '#fdf4ff'); rg.addColorStop(0.45, col[1]); rg.addColorStop(1, col[2]); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, 10 + pulse * 1.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = col[0]; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 15 + pulse * 2.4, now / 380, now / 380 + Math.PI * 1.45); ctx.stroke(); ctx.strokeStyle = col[1]; ctx.lineWidth = 1.4; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(0, 0, 19 + pulse * 2, -now / 300, -now / 300 + Math.PI * 1.6); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
      ctx.fillStyle = col[0]; ctx.beginPath(); ctx.arc(-3, -1, 1.7, 0, TAU); ctx.arc(3, -1, 1.7, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawBullets(now, g) {
    g.bullets.forEach((b) => {
      const tip = Core.pointAt(b.lane, b.depth, g.lanes), tail = Core.pointAt(b.lane, Math.min(1.13, b.depth + 0.095), g.lanes);
      ctx.save(); ctx.lineCap = 'round';
      const gr = ctx.createLinearGradient(tail.x, tail.y, tip.x, tip.y); gr.addColorStop(0, 'rgba(251, 146, 60, 0)'); gr.addColorStop(0.55, 'rgba(253, 186, 116, 0.75)'); gr.addColorStop(1, '#fffbeb');
      ctx.strokeStyle = gr; ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 14; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.moveTo(tail.x, tail.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
      ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(tail.x, tail.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(tip.x, tip.y, 2.8, 0, TAU); ctx.fill(); ctx.restore();
    });
  }

  function drawPlayer(now, g) {
    const p = g.player; if (!p) return;
    const lanes = g.lanes || 12, a = Core.laneAngle(p.pos, lanes), x = CX + Math.cos(a) * RIM_RX, y = CY + Math.sin(a) * RIM_RY;
    const rot = Math.atan2(CY - y, CX - x) + Math.PI / 2;
    const blink = p.invuln > 0 && Math.floor(now / 80) % 2 === 0, firing = p.fireCooldown > Core.FIRE_COOLDOWN - 0.07, active = g.phase === 'playing';
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    // rim halo
    const halo = ctx.createRadialGradient(0, 2, 2, 0, 2, 34); halo.addColorStop(0, 'rgba(253, 224, 71, 0.36)'); halo.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 2, 34, 0, TAU); ctx.fill();
    if (blink) ctx.globalAlpha = 0.55;
    // thruster flame
    const flame = 10 + Math.sin(now / 55) * 3 + (active ? 0 : -3);
    const fg = ctx.createLinearGradient(0, 8, 0, 8 + flame); fg.addColorStop(0, 'rgba(103, 232, 249, 0.95)'); fg.addColorStop(0.5, 'rgba(59, 130, 246, 0.65)'); fg.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-5, 8); ctx.quadraticCurveTo(0, 8 + flame, 5, 8); ctx.closePath(); ctx.fill();
    // claw arms
    ctx.save(); ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = firing ? 18 : 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const sx of [-1, 1]) {
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 6.4; ctx.beginPath(); ctx.moveTo(sx * 5, 4); ctx.quadraticCurveTo(sx * 15, -4, sx * 9, -16); ctx.stroke();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(sx * 5, 4); ctx.quadraticCurveTo(sx * 15, -4, sx * 9, -16); ctx.stroke();
      ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(sx * 8, -13); ctx.lineTo(sx * 4, -16); ctx.moveTo(sx * 8, -13); ctx.lineTo(sx * 12, -10); ctx.stroke();
    }
    ctx.restore();
    // hull and cockpit
    const hg = ctx.createLinearGradient(-9, -4, 9, 12); hg.addColorStop(0, '#fef08a'); hg.addColorStop(0.5, '#f59e0b'); hg.addColorStop(1, '#92400e'); rr(-8.5, -1, 17, 13, 6); ctx.fillStyle = hg; ctx.fill(); ctx.strokeStyle = '#451a03'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#0ea5e9'; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 3.5, 4.4, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'; ctx.beginPath(); ctx.arc(-1.4, 2.2, 1.3, 0, TAU); ctx.fill();
    if (firing) { const mg = ctx.createRadialGradient(0, -17, 1, 0, -17, 11); mg.addColorStop(0, 'rgba(255, 255, 255, 0.95)'); mg.addColorStop(0.5, 'rgba(253, 224, 71, 0.8)'); mg.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, -17, 11, 0, TAU); ctx.fill(); }
    if (p.invuln > 0) {
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.9)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.ellipse(0, -2, 23, 25, 0, now / 250, now / 250 + TAU); ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.shadowColor = ring.color.replace('ALPHA', '0.8'); ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); starPath(0, 0, p.size * 2.2, p.size, 4, 0); ctx.fill(); } else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); } ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 24px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#0b1030'); header.addColorStop(0.55, '#23124d'); header.addColorStop(1, '#070b1f'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#22d3ee'); line.addColorStop(0.5, '#a855f7'); line.addColorStop(1, '#f472b6'); ctx.fillStyle = line; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 14; ctx.fillStyle = '#f0abfc'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('tempest.logo'), 24, 21); ctx.restore();
    ctx.fillStyle = 'rgba(103, 232, 249, 0.92)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('tempest.logoSub'), 25, 43);
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('tempest.headerScore'), { score: g.score }), W - 26, 13);
    ctx.fillStyle = '#ddd6fe'; ctx.fillText(format(t('tempest.headerWave'), { wave: g.wave, max: g.maxWave }), W - 26, 27);
    ctx.fillStyle = '#a5f3fc'; ctx.fillText(format(t('tempest.headerLives'), { lives: g.lives }), W - 26, 41);
    const total = g.def ? g.def.queue.length : 0, left = enemiesLeft(g), destroyed = Math.max(0, total - left), ratio = clamp(total ? destroyed / total : 0, 0, 1);
    const bx = 236, bw = W - 192 - bx, by = 40, bh = 9;
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(196, 181, 253, 0.92)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('tempest.headerGoal'), { wave: g.wave, left, total }), bx, 29);
    rr(bx, by, bw, bh, 4.5); ctx.fillStyle = 'rgba(226, 232, 240, 0.14)'; ctx.fill();
    if (ratio > 0) { rr(bx, by, Math.max(5, bw * ratio), bh, 4.5); const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, '#f472b6'); pg.addColorStop(0.55, '#fbbf24'); pg.addColorStop(1, '#22d3ee'); ctx.fillStyle = pg; ctx.fill(); }
    drawMiniEnemy(g.def ? g.def.queue[Math.min(g.spawnedCount, total - 1)] : 'spiker', bx + bw + 17, by + bh / 2, performance.now(), 0);
  }

  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 600, height = 86, x = (W - width) / 2, y = 240;
    rr(x, y, width, height, 16); ctx.fillStyle = 'rgba(8, 10, 30, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(168, 85, 247, 0.95)'; ctx.lineWidth = 2.5; ctx.shadowColor = '#a855f7'; ctx.shadowBlur = 18; ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#f5f3ff'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(103, 232, 249, 0.95)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now, g);
    drawTube(now, g);
    if (g.enemies) g.enemies.forEach((e) => drawEnemy(e, now, g));
    if (g.bullets) drawBullets(now, g);
    if (g.player) drawPlayer(now, g);
    drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('tempest.readyStatus');
    if (g.phase === 'won') return t('tempest.wonStatus');
    if (g.phase === 'lost') return t('tempest.lostStatus');
    return format(t('tempest.playingStatus'), { wave: g.wave, max: g.maxWave, name: webName(g), left: enemiesLeft(g), lives: g.lives });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); waveEl.textContent = `${g.wave} / ${g.maxWave}`; leftEl.textContent = String(enemiesLeft(g));
    webEl.textContent = webName(g);
    zapEl.textContent = g.zapAvailable ? t('tempest.zapReady') : t('tempest.zapUsed');
    zapEl.className = g.zapAvailable ? 'is-ready' : 'is-spent';
    activeEl.textContent = `${g.enemies ? g.enemies.length : 0} / ${MAX_ACTIVE}`;
    bestEl.textContent = state.best === null ? t('tempest.bestNone') : format(t('tempest.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const g = state.game, playing = g.phase === 'playing', dirs = activeDirSet(), now = performance.now();
    [dirButtons.left, dirButtons.right, fireButton].forEach((b) => { if (b) b.disabled = !playing; });
    if (zapButton) { zapButton.disabled = !playing || !g.zapAvailable; zapButton.classList.toggle('is-active', playing && (now < zapFlashUntil || !g.zapAvailable && now < zapFlashUntil)); }
    Object.keys(dirButtons).forEach((key) => { if (dirButtons[key]) dirButtons[key].classList.toggle('is-active', dirs.has(key)); });
    if (fireButton) fireButton.classList.toggle('is-active', fireActive());
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('tempest.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('tempest.readyTitle'); journeyText.textContent = t('tempest.readyText'); journeyNext.textContent = t('tempest.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('tempest.readyTitle'); journeyText.textContent = t('tempest.readyText'); journeyNext.textContent = t('tempest.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('tempest.wonTitle'); journeyText.textContent = format(t('tempest.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('tempest.playAgain'); }
    else { journeyTitle.textContent = t('tempest.lostTitle'); journeyText.textContent = format(t('tempest.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('tempest.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); updateButtonStates(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, opts) { const o = opts || {}; for (let i = 0; i < count; i += 1) { const a = Math.random() * TAU, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift === undefined ? 12 : o.lift), life: (o.life || 0.7) * (0.5 + Math.random() * 0.6), maxLife: o.life || 0.7, color, size: (o.size || 2.6) * (0.6 + Math.random()), star: !!o.star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 100, W - 100), y: clamp(y, HEADER_H + 28, H - 28), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: radius || 16, speed: speed || 170 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 70 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += (r.speed || 170) * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 24 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }
  const TYPE_COLORS = { spiker: ['#fb7185', '#fecdd3'], flipper: ['#2dd4bf', '#ccfbf1'], pulsar: ['#c084fc', '#f3e8ff'] };
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'shoot') { burst(event.x, event.y, '#fde68a', 3, 65, { lift: 4, size: 1.9, life: 0.35 }); }
      else if (event.type === 'enemySpawn') { ring(event.x, event.y, 'rgba(244, 114, 182, ALPHA)', 0.45, 3, 42); burst(event.x, event.y, '#f472b6', 5, 55, { lift: 4, size: 1.8 }); }
      else if (event.type === 'enemyHop') { ring(event.x, event.y, 'rgba(103, 232, 249, ALPHA)', 0.26, 4, 55); burst(event.x, event.y, '#67e8f9', 4, 55, { lift: 4, size: 1.7, life: 0.35 }); }
      else if (event.type === 'bulletEnd') { burst(event.x, event.y, '#a5b4fc', 3, 55, { lift: 3, size: 1.6, life: 0.3 }); }
      else if (event.type === 'breachBlocked') { ring(event.x, event.y, 'rgba(103, 232, 249, ALPHA)', 0.4, 10, 120); burst(event.x, event.y, '#67e8f9', 12, 130, { lift: 8 }); popup(event.x, event.y - 38, t('tempest.blockPopup'), '#a5f3fc', false, 0.9); }
      else if (event.type === 'enemyKilled') {
        const col = TYPE_COLORS[event.enemyType] || TYPE_COLORS.spiker;
        burst(event.x, event.y, col[0], event.source === 'zap' ? 12 : 18, 175, { lift: 10, size: 2.6, star: true }); burst(event.x, event.y, '#fef3c7', 8, 130, { lift: 8, size: 2.2 }); ring(event.x, event.y, col[0] === '#fb7185' ? 'rgba(251, 113, 133, ALPHA)' : col[0] === '#2dd4bf' ? 'rgba(45, 212, 191, ALPHA)' : 'rgba(192, 132, 252, ALPHA)', 0.42, 10, 130);
        if (event.source !== 'zap') popup(event.x, event.y - 30, format(t('tempest.killPopup'), { points: event.points }), col[1], false, 0.9);
        if (event.source !== 'zap') { state.shakeUntil = Math.max(state.shakeUntil, now + 90); state.flashUntil = Math.max(state.flashUntil, now + 55); state.flashColor = 'rgba(254, 240, 138, 0.10)'; }
      }
      else if (event.type === 'superzapper') {
        ring(CX, CY, 'rgba(253, 224, 71, ALPHA)', 0.55, 40, 520); ring(CX, CY, 'rgba(103, 232, 249, ALPHA)', 0.7, 20, 420); ring(CX, CY, 'rgba(244, 114, 182, ALPHA)', 0.62, 90, 380);
        for (let i = 0; i < 26; i += 1) { const a = Math.random() * TAU, rr0 = 0.2 + Math.random() * 0.85; burst(CX + Math.cos(a) * RIM_RX * rr0, CY + Math.sin(a) * RIM_RY * rr0, i % 2 ? '#fde047' : '#67e8f9', 3, 150, { lift: 6, size: 2.2, star: true, life: 0.55 }); }
        popup(W / 2, 196, event.count > 0 ? format(t('tempest.zapPopup'), { count: event.count }) : t('tempest.zapEmptyPopup'), '#fef08a', true, 1.15);
        state.flashUntil = now + 190; state.flashColor = 'rgba(103, 232, 249, 0.26)'; state.shakeUntil = now + 340;
      }
      else if (event.type === 'hit') {
        const hx = event.x, hy = event.y;
        burst(hx, hy, '#fb7185', 26, 220, { lift: 12, size: 3 }); burst(hx, hy, '#fde68a', 12, 160, { lift: 10, star: true }); ring(hx, hy, 'rgba(251, 113, 133, ALPHA)', 0.58, 14, 190); popup(W / 2, 180, t('tempest.hitPopup'), '#fecaca', true, 1.05);
        state.flashUntil = now + 230; state.flashColor = 'rgba(251, 113, 133, 0.25)'; state.shakeUntil = now + 320; clearInputState();
      }
      else if (event.type === 'respawn') { burst(event.x, event.y, '#a5f3fc', 12, 100, { lift: 8 }); ring(event.x, event.y, 'rgba(103, 232, 249, ALPHA)', 0.55, 13, 140); }
      else if (event.type === 'waveClear') {
        burst(W / 2, 300, '#fde047', 30, 230, { star: true, size: 2.9 }); burst(W / 2, 300, '#c084fc', 20, 190, { star: true, size: 2.5 }); popup(W / 2, 184, format(t('tempest.waveClearPopup'), { wave: event.wave, bonus: event.bonus }), '#fef08a', true, 1.25);
        state.warpUntil = now + 750; state.flashUntil = now + 140; state.flashColor = 'rgba(254, 240, 138, 0.20)'; clearInputState();
      }
      else if (event.type === 'waveStart') { state.banner = { title: format(t('tempest.waveBanner'), { wave: event.wave, name: webName(g) }), sub: format(t('tempest.waveBannerSub'), { enemies: event.enemies }), until: now + 1600 }; state.warpUntil = now + 850; state.logLang = null; state.logLength = -1; renderLog(); clearInputState(); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 300, '#fde047', 46, 250, { star: true, size: 2.9 }); burst(W / 2, 300, '#c084fc', 30, 210, { star: true, size: 2.6 }); ring(CX, CY, 'rgba(103, 232, 249, ALPHA)', 0.9, 70, 420); state.banner = { title: t('tempest.wonBanner'), sub: format(t('tempest.wonBannerSub'), { bonus: event.bonus }), until: now + 2000 }; }
        else { burst(W / 2, 300, '#fb7185', 36, 230, { star: true, size: 2.8 }); burst(W / 2, 300, '#c084fc', 20, 190, { star: true, size: 2.4 }); state.banner = { title: t('tempest.lostBanner'), sub: format(t('tempest.lostBannerSub'), { score: event.score }), until: now + 1700 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; pointerDirs.clear(); fireKeys.clear(); pointerFiring.clear(); pulseFireUntil = 0; state.accumulator = 0; if (state.game && state.game.phase === 'playing') { Core.setMove(state.game, 0); } }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); Core.setMove(g, dir === 'right' ? 1 : dir === 'left' ? -1 : 0);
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
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.warpUntil = now + 900; zapFlashUntil = 0;
    state.banner = { title: t('tempest.bannerTitle'), sub: t('tempest.bannerSub'), until: now + 1500 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function triggerZap() {
    const g = state.game; if (g.phase !== 'playing' || !g.zapAvailable) return false;
    const count = Core.superzapper(g); zapFlashUntil = performance.now() + 180; updateButtonStates(); return count;
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = keyName(raw);
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); heldDirs.push(dir); updateButtonStates(); return; }
    if (isFireKey(raw)) { event.preventDefault(); fireKeys.add(key === ' ' ? 'Space' : key); updateButtonStates(); return; }
    if (isZapKey(raw)) { event.preventDefault(); if (!event.repeat) triggerZap(); }
  });
  document.addEventListener('keyup', (event) => { const raw = event.key, key = keyName(raw); const dir = dirFromKey(raw); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); } if (isFireKey(raw)) fireKeys.delete(key === ' ' ? 'Space' : key); updateButtonStates(); });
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
  if (zapButton) {
    zapButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); triggerZap(); });
    zapButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450) triggerZap(); });
  }
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.TempestGame = { getState: () => state.game, getBest: () => state.best };
})();
