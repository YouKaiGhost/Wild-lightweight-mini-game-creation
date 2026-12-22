(function () {
  const Core = window.HunchbackCore;
  if (!Core) return;
  const canvas = document.getElementById('hunchback-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('hunchback-journey'), journeyTitle = $('hunchback-journey-title'), journeyText = $('hunchback-journey-text'), journeyNext = $('hunchback-journey-next');
  const logEl = $('hunchback-log'), statusDot = $('hunchback-status-dot'), statusText = $('hunchback-status-text');
  const scoreEl = $('hunchback-score'), livesEl = $('hunchback-lives'), stageEl = $('hunchback-stage'), leapsEl = $('hunchback-leaps'), themeEl = $('hunchback-theme'), bestEl = $('hunchback-best');
  const newButton = $('hunchback-new'), jumpButton = $('hunchback-jump');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-hunchback-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastPointerAt: 0, jumpActiveUntil: 0
  };
  const PALETTES = {
    1: { top: '#1e1b4b', mid: '#7e22ce', low: '#f59e0b', orb: '#fef3c7', halo: 'rgba(254, 240, 138, 0.5)', cloud: 'rgba(255, 237, 213, 0.32)', towerFar: 'rgba(30, 27, 75, 0.55)', towerNear: 'rgba(15, 23, 42, 0.4)', window: 'rgba(253, 224, 71, 0.75)', haze: 'rgba(251, 146, 60, 0.2)', wallLight: '#a8a29e', wallMid: '#57534e', wallDark: '#292524', coping: '#d6d3d1' },
    2: { top: '#3b0764', mid: '#9d174d', low: '#fb923c', orb: '#ffedd5', halo: 'rgba(253, 186, 116, 0.5)', cloud: 'rgba(255, 228, 196, 0.28)', towerFar: 'rgba(59, 7, 100, 0.6)', towerNear: 'rgba(28, 13, 38, 0.48)', window: 'rgba(254, 215, 170, 0.8)', haze: 'rgba(249, 115, 22, 0.2)', wallLight: '#a8a29e', wallMid: '#57534e', wallDark: '#292524', coping: '#e7e5e4' },
    3: { top: '#020617', mid: '#1e1b4b', low: '#4338ca', orb: '#e0e7ff', halo: 'rgba(191, 219, 254, 0.38)', cloud: 'rgba(148, 163, 184, 0.15)', towerFar: 'rgba(2, 6, 23, 0.72)', towerNear: 'rgba(10, 12, 30, 0.58)', window: 'rgba(253, 224, 71, 0.85)', haze: 'rgba(99, 102, 241, 0.2)', wallLight: '#94a3b8', wallMid: '#475569', wallDark: '#1e293b', coping: '#cbd5e1' }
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
  function isJumpKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w'; }
  function themeName(g) { return t(g.stage === 1 ? 'hunchback.themeOuter' : g.stage === 2 ? 'hunchback.themeGate' : 'hunchback.themeGreat'); }
  function themeForStage(n) { return t(n === 1 ? 'hunchback.themeOuter' : n === 2 ? 'hunchback.themeGate' : 'hunchback.themeGreat'); }

  function drawBackdrop(now, g) {
    const pal = PALETTES[g.stage] || PALETTES[1];
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, H);
    sky.addColorStop(0, pal.top); sky.addColorStop(0.55, pal.mid); sky.addColorStop(1, pal.low);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    if (g.stage === 3) {
      for (let i = 0; i < 56; i += 1) {
        const sx = (i * 137.3 + 31) % W, sy = HEADER_H + ((i * 83.7) % 310);
        const a = 0.28 + 0.5 * Math.abs(Math.sin(now / 720 + i * 1.7));
        ctx.fillStyle = `rgba(224, 231, 255, ${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(sx, sy, i % 7 === 0 ? 1.8 : 1, 0, Math.PI * 2); ctx.fill();
      }
    }
    const ox = g.stage === 3 ? 574 : 560, oy = 148;
    const halo = ctx.createRadialGradient(ox, oy, 8, ox, oy, 98);
    halo.addColorStop(0, pal.halo); halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(ox, oy, 98, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.orb; ctx.beginPath(); ctx.arc(ox, oy, g.stage === 3 ? 30 : 35, 0, Math.PI * 2); ctx.fill();
    if (g.stage === 3) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      for (const [cx, cy, cr] of [[-10, -6, 6], [8, 7, 4.5], [-2, 12, 3]]) { ctx.beginPath(); ctx.arc(ox + cx, oy + cy, cr, 0, Math.PI * 2); ctx.fill(); }
    }
    if (g.stage < 3) {
      for (let i = 0; i < 4; i += 1) {
        const cx = mod(i * 228 + now / 1000 * (8 + i * 3) + g.scroll * 0.03, W + 190) - 95, cy = HEADER_H + 42 + (i * 47) % 118;
        ctx.fillStyle = pal.cloud;
        for (const [dx, dy, r] of [[-34, 8, 20], [-4, -4, 27], [30, 6, 22], [58, 15, 15]]) { ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    const heights = [150, 214, 118, 184, 142, 226, 162];
    const farOffset = -mod(g.scroll * 0.16, 1140);
    for (let i = 0; i < 8; i += 1) {
      const x = farOffset + i * 190 - 100, h = heights[i % 7], w = 62 + (i % 3) * 18, top = 602 - h;
      ctx.fillStyle = pal.towerFar;
      ctx.fillRect(x, top, w, h);
      for (let k = 0; k < Math.floor(w / 15); k += 1) ctx.fillRect(x + k * 15, top - 10, 9, 10);
      ctx.beginPath(); ctx.moveTo(x - 5, top); ctx.lineTo(x + w / 2, top - 26 - (i % 3) * 9); ctx.lineTo(x + w + 5, top); ctx.closePath(); ctx.fill();
      ctx.fillStyle = pal.window;
      for (let k = 0; k < 2; k += 1) { const wx = x + w / 2 - 3 + (k ? 11 : -11), wy = top + 38 + k * 34; if (wy < 590) { rr(wx, wy, 5, 10, 2.5); ctx.fill(); } }
    }
    const nearOffset = -mod(g.scroll * 0.32, 860);
    for (let i = 0; i < 6; i += 1) {
      const x = nearOffset + i * 172 - 60, h = [70, 98, 62, 112, 82, 90][i % 6], top = 602 - h;
      ctx.fillStyle = pal.towerNear;
      ctx.fillRect(x, top, 96, h);
      for (let k = 0; k < 6; k += 1) ctx.fillRect(x + k * 16, top - 9, 10, 9);
      ctx.fillStyle = pal.window;
      rr(x + 38, top + 22, 9, 16, 4); ctx.fill();
      rr(x + 18, top + 44, 6, 10, 3); ctx.fill();
      rr(x + 64, top + 40, 6, 10, 3); ctx.fill();
    }
    const mist = ctx.createLinearGradient(0, 470, 0, 600);
    mist.addColorStop(0, 'rgba(255,255,255,0)'); mist.addColorStop(0.7, pal.haze); mist.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = mist; ctx.fillRect(0, 470, W, 130);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.65)';
    for (let i = 0; i < 9; i += 1) {
      const mx = mod(i * 97 + 40 - g.scroll * 0.05, W + 40) - 20, my = 240 + (i * 53) % 220;
      const a = 0.18 + 0.22 * Math.abs(Math.sin(now / 800 + i * 1.3));
      ctx.fillStyle = `rgba(253, 230, 138, ${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(mx, my, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawRampart(now, g, pal) {
    ctx.fillStyle = pal.wallMid; ctx.fillRect(0, 600, W, H - 600);
    const wg = ctx.createLinearGradient(0, 600, 0, H);
    wg.addColorStop(0, pal.wallLight); wg.addColorStop(0.3, pal.wallMid); wg.addColorStop(1, pal.wallDark);
    ctx.fillStyle = wg; ctx.fillRect(0, 600, W, H - 600);
    ctx.fillStyle = pal.coping; ctx.fillRect(0, 597, W, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(0, 597, W, 1.5);
    ctx.fillStyle = 'rgba(15, 10, 8, 0.35)'; ctx.fillRect(0, 603, W, 2);
    const seam = 72, off = -mod(g.scroll, seam);
    for (let row = 0; row < 2; row += 1) {
      const y = 616 + row * 14;
      ctx.strokeStyle = 'rgba(15, 10, 8, 0.28)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      const ox = off + (row % 2 ? seam / 2 : 0);
      for (let x = ox - seam; x < W + seam; x += seam) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 14); ctx.stroke(); }
    }
    for (let i = 0; i < 14; i += 1) {
      const bx = mod(i * 113 + 30 - g.scroll, W + 100) - 50, by = 608 + (i * 7) % 27;
      if (i % 3 === 0) { ctx.fillStyle = 'rgba(74, 222, 128, 0.2)'; ctx.beginPath(); ctx.ellipse(bx, by, 13, 3.5, 0, 0, Math.PI * 2); ctx.fill(); }
      else { ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(bx, by, 8, 3); }
    }
    for (const o of g.obstacles) {
      if (o.type !== 'pit') continue;
      const sx = o.x - g.scroll; if (sx > W + 40 || sx + o.w < -40) continue;
      const gap = ctx.createLinearGradient(0, 596, 0, H);
      gap.addColorStop(0, '#100a16'); gap.addColorStop(0.65, '#3b0a12'); gap.addColorStop(1, '#c2410c');
      ctx.fillStyle = gap; ctx.fillRect(sx, 596, o.w, H - 596);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.8)'; ctx.fillRect(sx + 5, H - 5, o.w - 10, 5);
      ctx.fillStyle = 'rgba(255, 247, 237, 0.55)'; ctx.fillRect(sx + 10, H - 6, Math.max(4, o.w - 26), 2);
      for (let i = 0; i < 3; i += 1) {
        const wx = sx + 15 + i * (o.w - 30) / 2 + Math.sin(now / 460 + i * 1.9) * 4;
        const wy = 630 - mod(now / 11 + i * 57, 78);
        const a = 0.32 * clamp((wy - 548) / 70, 0, 1);
        ctx.fillStyle = `rgba(254, 215, 170, ${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(wx, wy, 6 + i * 1.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = pal.wallMid;
      ctx.beginPath(); ctx.moveTo(sx, 598); ctx.lineTo(sx + 11, 608); ctx.lineTo(sx + 4, 621); ctx.lineTo(sx + 12, 640); ctx.lineTo(sx, 640); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(sx + o.w, 598); ctx.lineTo(sx + o.w - 11, 609); ctx.lineTo(sx + o.w - 4, 622); ctx.lineTo(sx + o.w - 12, 640); ctx.lineTo(sx + o.w, 640); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(231, 229, 228, 0.4)';
      ctx.beginPath(); ctx.moveTo(sx, 598); ctx.lineTo(sx + 6, 598); ctx.lineTo(sx + 1, 603); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(sx + o.w, 598); ctx.lineTo(sx + o.w - 6, 598); ctx.lineTo(sx + o.w - 1, 603); ctx.closePath(); ctx.fill();
    }
  }

  function drawBell(now, g) {
    const sx = g.bellX - g.scroll; if (sx < -150 || sx > W + 150) return;
    const glow = ctx.createRadialGradient(sx, 500, 8, sx, 500, 116);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.36)'); glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sx, 500, 116, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#78350f'; ctx.fillRect(sx - 66, 436, 15, 164); ctx.fillRect(sx + 51, 436, 15, 164);
    ctx.fillStyle = '#451a03'; ctx.fillRect(sx - 60, 436, 4, 164); ctx.fillRect(sx + 57, 436, 4, 164);
    ctx.fillStyle = '#92400e'; rr(sx - 82, 420, 164, 19, 6); ctx.fill();
    ctx.fillStyle = '#f59e0b'; rr(sx - 84, 418, 20, 8, 4); ctx.fill(); rr(sx + 64, 418, 20, 8, 4); ctx.fill();
    ctx.fillStyle = '#451a03'; rr(sx - 74, 436, 148, 5, 2); ctx.fill();
    // hanging cage with a tiny captive
    ctx.save(); ctx.translate(sx - 38, 470);
    ctx.strokeStyle = '#d6d3d1'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(0, 0); ctx.stroke();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.6)'; rr(-11, 0, 22, 30, 6); ctx.fill();
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, 11, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(-2, 10, 1.2, 0, Math.PI * 2); ctx.arc(2, 10, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = 2;
    for (let i = -7; i <= 7; i += 7) { ctx.beginPath(); ctx.moveTo(i, 2); ctx.lineTo(i, 30); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-11, 8); ctx.lineTo(11, 8); ctx.stroke();
    ctx.strokeStyle = '#a16207'; ctx.lineWidth = 2.5; rr(-11, 0, 22, 30, 6); ctx.stroke();
    ctx.restore();
    // rope + yoke + bell
    ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx, 439); ctx.lineTo(sx, 468); ctx.stroke();
    ctx.fillStyle = '#b45309'; rr(sx - 15, 464, 30, 9, 4); ctx.fill();
    ctx.save(); ctx.translate(sx, 470); ctx.rotate(Math.sin(now / 650) * 0.05);
    const bg = ctx.createLinearGradient(-26, 0, 26, 50);
    bg.addColorStop(0, '#fef08a'); bg.addColorStop(0.45, '#f59e0b'); bg.addColorStop(1, '#b45309');
    ctx.fillStyle = bg; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-12, 4); ctx.quadraticCurveTo(-14, 14, -25, 46); ctx.quadraticCurveTo(0, 55, 25, 46); ctx.quadraticCurveTo(14, 14, 12, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)'; ctx.beginPath(); ctx.ellipse(-8, 21, 4, 10, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(0, 50, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(254, 240, 138, 0.8)';
    for (let i = 0; i < 4; i += 1) { const a = now / 500 + i * Math.PI / 2, rr2 = 40 + Math.sin(now / 260 + i) * 5; ctx.beginPath(); ctx.arc(sx + Math.cos(a) * rr2, 500 + Math.sin(a) * rr2 * 0.7, 2, 0, Math.PI * 2); ctx.fill(); }
  }

  function drawFires(now, g) {
    const cy = Core.FIRE_CENTER_Y;
    for (const o of g.obstacles) {
      if (o.type !== 'fire') continue;
      const sx = o.x - g.scroll; if (sx < -55 || sx > W + 55) continue;
      const gg = ctx.createRadialGradient(sx, 598, 4, sx, 598, 44);
      gg.addColorStop(0, 'rgba(251, 146, 60, 0.55)'); gg.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(sx, 598, 44, 12, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 4; i += 1) {
        const tx = sx + 17 + i * 8 + Math.sin(now / 90 + i + o.id) * 2;
        const ty = cy - 2 + Math.sin(now / 120 + i * 2) * 5 - i * 1.5;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.7)' : 'rgba(249, 115, 22, 0.6)';
        ctx.beginPath(); ctx.arc(tx, ty, 4.6 - i * 0.9, 0, Math.PI * 2); ctx.fill();
      }
      ctx.save(); ctx.translate(sx, cy); ctx.rotate(-now / 95 + o.id);
      for (let i = 0; i < 7; i += 1) {
        const a = (i * Math.PI * 2) / 7, len = 23 + Math.sin(now / 70 + i * 1.9) * 4;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(249, 115, 22, 0.85)' : 'rgba(251, 191, 36, 0.85)';
        ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.34) * 10, Math.sin(a - 0.34) * 10); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.lineTo(Math.cos(a + 0.34) * 10, Math.sin(a + 0.34) * 10); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      const fg = ctx.createRadialGradient(sx - 5, cy - 6, 2, sx, cy, 19);
      fg.addColorStop(0, '#fffbeb'); fg.addColorStop(0.35, '#fde047'); fg.addColorStop(0.75, '#f97316'); fg.addColorStop(1, '#b91c1c');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(sx, cy, 18, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(127, 29, 29, 0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.save(); ctx.translate(sx, cy); ctx.rotate(now / 150 + o.id);
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.55)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0.2, Math.PI * 1.3); ctx.stroke(); ctx.restore();
      for (let i = 0; i < 3; i += 1) {
        const px = sx - 8 + i * 8 + Math.sin(now / 170 + i * 2.1) * 4;
        const py = cy - 23 - mod(now / 15 + i * 47, 34);
        const a = 0.2 + 0.45 * Math.abs(Math.sin(now / 180 + i * 1.7));
        ctx.fillStyle = `rgba(253, 224, 71, ${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(px, py, 2.1, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawPlayer(g, now) {
    const p = g.player;
    if (g.phase === 'playing' && p.invuln > 0 && Math.floor(now / 65) % 2 === 0) return;
    const air = !p.grounded, height = Math.max(0, Core.GROUND_Y - p.y), shadowScale = 1 - Math.min(0.55, height / 180);
    ctx.fillStyle = `rgba(12, 10, 9, ${(0.3 * shadowScale).toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(p.x, Core.GROUND_Y + 2, 20 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2); ctx.fill();
    const step = Math.sin(now / 70), bob = air ? 0 : Math.abs(Math.sin(now / 90)) * 2;
    ctx.save(); ctx.translate(p.x, p.y);
    if (air) ctx.rotate(clamp(p.vy / 2400, -0.17, 0.2));
    ctx.translate(0, -bob);
    const legLift = air ? 6 : Math.max(0, step) * 6, legBack = air ? 2 : Math.max(0, -step) * 6;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b2a1a'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-5, -18); ctx.lineTo(-8 - legBack, -3); ctx.stroke();
    ctx.fillStyle = '#1c1917'; rr(-15 - legBack, -4, 12, 6, 3); ctx.fill();
    ctx.strokeStyle = '#4b3621'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(4, -18); ctx.lineTo(7 + legLift, -3); ctx.stroke();
    ctx.fillStyle = '#292524'; rr(2 + legLift, -4, 13, 6, 3); ctx.fill();
    const tunic = ctx.createLinearGradient(0, -48, 0, -14);
    tunic.addColorStop(0, '#b91c1c'); tunic.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = tunic; ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(-7, -30, 16, 19, -0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#991b1b'; ctx.beginPath(); ctx.ellipse(7, -27, 12, 15, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-13, -17); ctx.quadraticCurveTo(0, -13, 13, -18); ctx.stroke();
    const handX = air ? 23 : 17 + Math.cos(now / 70) * 4, handY = air ? -43 : -21;
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(8, -32); ctx.lineTo(handX, handY); ctx.stroke();
    ctx.fillStyle = '#f5cfa0'; ctx.beginPath(); ctx.arc(handX, handY, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5cfa0'; ctx.strokeStyle = '#7c4a1e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(13, -42, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(11, -45, 9.5, Math.PI * 1.02, Math.PI * 1.95); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.ellipse(15, -51, 8, 4, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.arc(22, -50, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(18, -43, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(15, -47); ctx.lineTo(21, -45.5); ctx.stroke();
    ctx.fillStyle = '#f0b27a'; ctx.beginPath(); ctx.ellipse(23, -40, 3.2, 2.6, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7c4a1e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(18, -37, 3.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.restore();
    if (p.invuln > 0 && g.phase === 'playing') {
      ctx.save(); ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(p.x, p.y - 28, 27, now / 250, now / 250 + Math.PI * 1.7); ctx.stroke(); ctx.restore();
    }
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
      ctx.strokeStyle = 'rgba(28, 10, 10, 0.88)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore();
    });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#7f1d1d'); header.addColorStop(0.55, '#450a0a'); header.addColorStop(1, '#1c0a0a');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.72)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('hunchback.logo'), 26, 22);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.72)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('hunchback.logoSub'), 27, 42);
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('hunchback.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 14);
    ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('hunchback.headerLives'), { lives: g.lives }), W - 26, 29);
    ctx.fillStyle = '#fcd34d'; ctx.fillText(format(t('hunchback.headerLeaps'), { passed: g.passedCount, total: g.obstacles.length }), W - 26, 44);
    const bx = 26, bw = W - 250, by = HEADER_H - 11, bh = 6, denom = Math.max(1, g.bellX - Core.PLAYER_X - 22), prog = clamp(g.scroll / denom, 0, 1);
    rr(bx, by, bw, bh, 3); ctx.fillStyle = 'rgba(254, 243, 199, 0.18)'; ctx.fill();
    if (prog > 0) { rr(bx, by, Math.max(6, bw * prog), bh, 3); const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, '#f59e0b'); pg.addColorStop(1, '#fde047'); ctx.fillStyle = pg; ctx.fill(); }
    for (const o of g.obstacles) {
      const worldPos = o.type === 'pit' ? o.x + o.w / 2 : o.baseX;
      const frac = clamp((worldPos - (Core.PLAYER_X + 22)) / Math.max(1, g.bellX - (Core.PLAYER_X + 22)), 0, 1);
      ctx.fillStyle = o.passed ? 'rgba(254, 243, 199, 0.5)' : 'rgba(15, 23, 42, 0.6)';
      ctx.fillRect(bx + bw * frac - 1, by - 2, 2, bh + 4);
    }
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(bx + bw, by + bh / 2, 4, 0, Math.PI * 2); ctx.fill();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 540, height = 80, x = (W - width) / 2, y = 236;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(28, 10, 10, 0.92)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(253, 230, 138, 0.92)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 56);
    ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game, pal = PALETTES[g.stage] || PALETTES[1];
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now, g); drawRampart(now, g, pal); drawBell(now, g); drawFires(now, g); drawPlayer(g, now); drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('hunchback.readyStatus');
    if (g.phase === 'won') return t('hunchback.wonStatus');
    if (g.phase === 'lost') return t('hunchback.lostStatus');
    return format(t('hunchback.playingStatus'), { stage: g.stage, max: g.maxStage, theme: themeName(g), passed: g.passedCount, total: g.obstacles.length });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); stageEl.textContent = `${g.stage} / ${g.maxStage}`; leapsEl.textContent = `${g.passedCount} / ${g.obstacles.length}`; themeEl.textContent = themeName(g);
    bestEl.textContent = state.best === null ? t('hunchback.bestNone') : format(t('hunchback.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing';
    jumpButton.disabled = !playing;
    jumpButton.classList.toggle('is-active', performance.now() < state.jumpActiveUntil);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('hunchback.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('hunchback.readyTitle'); journeyText.textContent = t('hunchback.readyText'); journeyNext.textContent = t('hunchback.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('hunchback.readyTitle'); journeyText.textContent = t('hunchback.readyText'); journeyNext.textContent = t('hunchback.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('hunchback.wonTitle'); journeyText.textContent = format(t('hunchback.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('hunchback.playAgain'); }
    else { journeyTitle.textContent = t('hunchback.lostTitle'); journeyText.textContent = format(t('hunchback.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('hunchback.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0.3 + Math.random() * 0.4, maxLife: 0.7, color, size: 1.7 + Math.random() * 2.5, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 90, W - 90), y: clamp(y, HEADER_H + 28, H - 28), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'jump') burst(Core.PLAYER_X, Core.GROUND_Y - 2, 'rgba(231, 229, 228, 0.85)', 8, 70);
      else if (event.type === 'pass') { burst(event.x, event.y, '#fde047', 8, 120, true); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.38); popup(event.x, event.y - 6, `+${event.points}`, '#fef08a', false, 0.8); }
      else if (event.type === 'stageClear') { burst(W / 2, 320, '#fde047', 28, 230, true); popup(W / 2, 204, format(t('hunchback.stageClearPopup'), { stage: event.stage, bonus: event.bonus }), '#fef08a', true, 1.25); }
      else if (event.type === 'stageStart') { state.banner = { title: format(t('hunchback.stageBanner'), { stage: event.stage, theme: themeForStage(event.stage) }), sub: t('hunchback.stageBannerSub'), until: now + 1300 }; state.logLang = null; state.logLength = -1; renderLog(); }
      else if (event.type === 'hit') {
        burst(event.x, event.y - 24, '#fb7185', 26, 210); burst(event.x, event.y - 24, '#fde68a', 12, 150); ring(event.x, event.y - 24, 'rgba(251, 113, 133, ALPHA)', 0.55); popup(Core.PLAYER_X + 30, 500, t('hunchback.hitPopup'), '#fecaca', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300;
      }
      else if (event.type === 'respawn') ring(event.x, event.y - 24, 'rgba(253, 224, 71, ALPHA)', 0.55);
      else if (event.type === 'matchEnd') {
        state.jumpActiveUntil = 0; syncBest();
        if (event.won) { burst(W / 2, 320, '#fde047', 48, 260, true); burst(W / 2, 320, '#fb7185', 24, 200); state.banner = { title: t('hunchback.wonBanner'), sub: format(t('hunchback.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 }; }
        else { state.banner = { title: t('hunchback.lostBanner'), sub: format(t('hunchback.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function pressJump() { if (state.game.phase !== 'playing') return; state.jumpActiveUntil = performance.now() + 150; Core.jump(state.game); updateButtonStates(); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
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
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.jumpActiveUntil = 0;
    state.banner = { title: t('hunchback.bannerTitle'), sub: t('hunchback.bannerSub'), until: performance.now() + 1250 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    if (isJumpKey(raw)) { if (target && target.closest && target.closest('button, a') && key === ' ') return; event.preventDefault(); if (!event.repeat) pressJump(); }
  });
  jumpButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase !== 'playing') return; pressJump(); canvas.focus({ preventScroll: true }); });
  jumpButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressJump(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.HunchbackGame = { getState: () => state.game, getBest: () => state.best };
})();
