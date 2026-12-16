(function () {
  const Core = window.PitfallCore;
  if (!Core) return;
  const canvas = document.getElementById('pitfall-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('pitfall-journey'), journeyTitle = $('pitfall-journey-title'), journeyText = $('pitfall-journey-text'), journeyNext = $('pitfall-journey-next');
  const logEl = $('pitfall-log'), statusDot = $('pitfall-status-dot'), statusText = $('pitfall-status-text');
  const scoreEl = $('pitfall-score'), screenEl = $('pitfall-screen'), livesEl = $('pitfall-lives'), timeEl = $('pitfall-time'), treasureEl = $('pitfall-treasure'), bestEl = $('pitfall-best');
  const newButton = $('pitfall-new'), leftButton = $('pitfall-left'), rightButton = $('pitfall-right'), jumpButton = $('pitfall-jump');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, GROUND_Y = Core.GROUND_Y, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-pitfall-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastScreen: 1, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, jumpActiveUntil: 0
  };
  const heldDirs = [], heldJump = new Set(), pointerSteer = new Map(), pointerJump = new Set();
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function cameraX(g) { if (g.phase === 'ready') return 0; return clamp(g.player.x - W * 0.36, 0, Core.WORLD_W - W); }
  function clockText(sec) { const total = Math.max(0, Math.ceil(sec)); const m = Math.floor(total / 60), s = total % 60; return `${m}:${String(s).padStart(2, '0')}`; }
  function activeDir() { if (pointerSteer.size) { let last = null; for (const v of pointerSteer.values()) last = v; return last; } if (heldDirs.length) return heldDirs[heldDirs.length - 1]; if (state.pulseSteer && performance.now() < state.pulseUntil) return state.pulseSteer; return null; }
  function jumpHeld() { return heldJump.size > 0 || pointerJump.size > 0 || performance.now() < state.jumpActiveUntil; }
  function dirFromKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function isJumpKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w'; }

  function drawSky(camX, now) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#f7dfa0'); sky.addColorStop(0.38, '#d4e5a2'); sky.addColorStop(0.75, '#79ad73'); sky.addColorStop(1, '#2f583a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const sun = ctx.createRadialGradient(620, 120, 10, 620, 120, 260);
    sun.addColorStop(0, 'rgba(255, 247, 200, 0.85)'); sun.addColorStop(0.4, 'rgba(255, 232, 158, 0.35)'); sun.addColorStop(1, 'rgba(255, 232, 158, 0)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
    // far canopy silhouettes
    const off1 = (camX * 0.18) % 180;
    ctx.fillStyle = 'rgba(72, 116, 78, 0.45)';
    for (let i = -1; i < 7; i += 1) {
      const bx = i * 180 - off1 + 40;
      ctx.beginPath(); ctx.arc(bx, 330, 90, 0, Math.PI * 2); ctx.arc(bx + 64, 300, 70, 0, Math.PI * 2); ctx.arc(bx - 62, 310, 62, 0, Math.PI * 2); ctx.fill();
    }
    // mid trees
    const off2 = (camX * 0.42) % 240;
    for (let i = -1; i < 5; i += 1) {
      const bx = i * 240 - off2 + 80;
      ctx.fillStyle = 'rgba(88, 62, 34, 0.55)'; ctx.fillRect(bx - 12, 250, 24, 200);
      ctx.fillStyle = 'rgba(48, 96, 56, 0.72)';
      ctx.beginPath(); ctx.arc(bx, 230, 86, 0, Math.PI * 2); ctx.arc(bx + 70, 248, 62, 0, Math.PI * 2); ctx.arc(bx - 70, 252, 58, 0, Math.PI * 2); ctx.arc(bx + 20, 170, 58, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(118, 164, 84, 0.4)';
      ctx.beginPath(); ctx.arc(bx - 20, 206, 44, 0, Math.PI * 2); ctx.arc(bx + 44, 234, 32, 0, Math.PI * 2); ctx.fill();
    }
    // near foliage frame edges swaying
    ctx.fillStyle = 'rgba(26, 66, 38, 0.85)';
    const sway = Math.sin(now / 1400) * 6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(120, 0); ctx.quadraticCurveTo(70 + sway, 70, 0, 120); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W - 130, 0); ctx.quadraticCurveTo(W - 80 - sway, 70, W, 130); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255, 241, 190, 0.10)';
    for (let i = 0; i < 5; i += 1) { ctx.beginPath(); ctx.ellipse((i * 197 - camX * 0.1) % W, 150 + i * 32, 80, 14, -0.15, 0, Math.PI * 2); ctx.fill(); }
  }

  function drawGround(camX, now) {
    // pits first (dark hollows + water)
    for (const [a, b] of Core.PITS) {
      const x0 = a - camX, x1 = b - camX;
      if (x1 < -20 || x0 > W + 20) continue;
      const g = ctx.createLinearGradient(0, GROUND_Y, 0, H);
      g.addColorStop(0, '#0b1a12'); g.addColorStop(0.55, '#10281d'); g.addColorStop(1, '#07130e');
      ctx.fillStyle = g; ctx.fillRect(x0, GROUND_Y, x1 - x0, H - GROUND_Y);
      // water at the bottom
      const wg = ctx.createLinearGradient(0, H - 66, 0, H);
      wg.addColorStop(0, 'rgba(52, 132, 120, 0.65)'); wg.addColorStop(1, 'rgba(10, 34, 44, 0.95)');
      ctx.fillStyle = wg; ctx.fillRect(x0 + 3, H - 56, x1 - x0 - 6, 56);
      ctx.strokeStyle = 'rgba(150, 222, 200, 0.35)'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const wy = H - 46 + i * 14, wx = x0 + 16 + ((i * 23 + Math.sin(now / 400 + i) * 6 + 20) % Math.max(30, (x1 - x0 - 32)));
        ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 14, wy - 3, wx + 28, wy); ctx.stroke();
      }
      // earth lips
      ctx.fillStyle = '#4c2a12'; ctx.fillRect(x0 - 5, GROUND_Y, 7, 70); ctx.fillRect(x1 - 2, GROUND_Y, 7, 70);
      ctx.fillStyle = '#3d7f3b'; ctx.fillRect(x0 - 6, GROUND_Y - 3, 9, 9); ctx.fillRect(x1 - 3, GROUND_Y - 3, 9, 9);
    }
    for (const [a, b] of Core.GROUNDS) {
      const x0 = a - camX, x1 = b - camX;
      if (x1 < -40 || x0 > W + 40) continue;
      const dirt = ctx.createLinearGradient(0, GROUND_Y, 0, H);
      dirt.addColorStop(0, '#8a5a2c'); dirt.addColorStop(0.35, '#6c4120'); dirt.addColorStop(1, '#3a2110');
      ctx.fillStyle = dirt; ctx.fillRect(x0, GROUND_Y, x1 - x0, H - GROUND_Y);
      // grass cap
      const grass = ctx.createLinearGradient(0, GROUND_Y - 2, 0, GROUND_Y + 18);
      grass.addColorStop(0, '#6ec24c'); grass.addColorStop(1, '#2f7a34');
      ctx.fillStyle = grass; ctx.fillRect(x0, GROUND_Y - 4, x1 - x0, 20);
      ctx.fillStyle = 'rgba(20, 66, 28, 0.45)'; ctx.fillRect(x0, GROUND_Y + 14, x1 - x0, 5);
      // world-fixed details
      const first = Math.ceil(Math.max(a, camX - 30) / 36) * 36;
      for (let wx = first; wx < Math.min(b, camX + W + 40); wx += 36) {
        const sx = wx - camX, seedv = (wx * 37) % 100;
        ctx.fillStyle = seedv % 3 === 0 ? '#9bd45a' : '#56a840';
        ctx.beginPath(); ctx.moveTo(sx, GROUND_Y - 4); ctx.lineTo(sx + 3 + (seedv % 5), GROUND_Y - 13 - (seedv % 7)); ctx.lineTo(sx + 7 + (seedv % 4), GROUND_Y - 4); ctx.closePath(); ctx.fill();
        if (seedv % 4 === 0) {
          ctx.fillStyle = 'rgba(60, 32, 14, 0.5)'; rr(sx + 12, GROUND_Y + 26 + (seedv % 40), 16, 8, 4); ctx.fill();
          ctx.fillStyle = 'rgba(230, 190, 130, 0.18)'; ctx.fillRect(sx + 14, GROUND_Y + 28 + (seedv % 40), 10, 2);
        }
        if (seedv % 5 === 0) {
          ctx.fillStyle = 'rgba(30, 16, 8, 0.35)'; ctx.beginPath(); ctx.ellipse(sx + 20, GROUND_Y + 62 + (seedv % 30), 22, 6, 0.1, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }

  function drawExit(camX, now) {
    const gx = Core.EXIT_X - camX;
    if (gx < -120 || gx > W + 120) return;
    const base = GROUND_Y;
    ctx.save();
    // stone gateway
    ctx.fillStyle = '#6b6252'; rr(gx - 56, base - 118, 22, 118, 5); ctx.fill();
    ctx.fillStyle = '#857a66'; rr(gx + 20, base - 118, 22, 118, 5); ctx.fill();
    ctx.fillStyle = '#766c5a'; rr(gx - 68, base - 142, 122, 28, 8); ctx.fill();
    ctx.fillStyle = '#988d76'; rr(gx - 62, base - 136, 110, 8, 4); ctx.fill();
    ctx.fillStyle = 'rgba(30, 26, 18, 0.45)'; ctx.fillRect(gx - 34, base - 100, 4, 100); ctx.fillRect(gx + 20, base - 100, 4, 100);
    // glowing doorway
    const glow = ctx.createLinearGradient(0, base - 110, 0, base);
    glow.addColorStop(0, '#fef3c7'); glow.addColorStop(0.5, '#fbbf24'); glow.addColorStop(1, '#b45309');
    ctx.save(); ctx.shadowColor = '#fde047'; ctx.shadowBlur = 24 + 6 * Math.sin(now / 260);
    ctx.fillStyle = glow; ctx.beginPath(); ctx.moveTo(gx - 34, base); ctx.lineTo(gx - 34, base - 74); ctx.quadraticCurveTo(gx + 2, base - 112, gx + 38, base - 74); ctx.lineTo(gx + 38, base); ctx.closePath(); ctx.fill(); ctx.restore();
    // lintel sign
    ctx.fillStyle = 'rgba(20, 14, 8, 0.78)'; rr(gx - 44, base - 178, 92, 28, 8); ctx.fill();
    ctx.strokeStyle = '#f5d58a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 14px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t('pitfall.exitSign'), gx + 2, base - 163);
    // golden sparkles
    for (let i = 0; i < 4; i += 1) {
      const a = now / 520 + i * 1.7, px = gx + 2 + Math.cos(a) * 34, py = base - 58 + Math.sin(a * 1.4) * 32;
      ctx.fillStyle = 'rgba(254, 249, 195, 0.75)'; ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawVines(camX, now, g) {
    for (const v of g.vines) {
      const ax = v.anchorX - camX;
      if (ax < -180 || ax > W + 180) continue;
      // branch from canopy
      ctx.strokeStyle = '#5a3719'; ctx.lineWidth = 13; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ax - 128, 104); ctx.quadraticCurveTo(ax - 40, 124, ax, 140); ctx.quadraticCurveTo(ax + 46, 126, ax + 126, 108); ctx.stroke();
      ctx.strokeStyle = '#7c4d24'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(ax - 122, 102); ctx.quadraticCurveTo(ax - 40, 118, ax, 134); ctx.quadraticCurveTo(ax + 44, 120, ax + 120, 104); ctx.stroke();
      // leaves
      for (const [lx, ly, rot] of [[-104, 96, -0.4], [-66, 108, 0.2], [62, 108, -0.2], [102, 98, 0.4], [-20, 120, 0.5], [24, 118, -0.5]]) {
        ctx.save(); ctx.translate(ax + lx, ly); ctx.rotate(rot + Math.sin(now / 900 + lx) * 0.06);
        ctx.fillStyle = lx % 2 === 0 ? '#3f913f' : '#57ad4b'; ctx.beginPath(); ctx.ellipse(0, 0, 20, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      let angle;
      const p = g.player;
      if (g.phase === 'playing' && p.onVine && p.vineId === v.id) angle = p.swingAngle;
      else angle = Math.sin(now / 850 + v.id * 1.3) * 0.1;
      const ex = v.anchorX + Math.sin(angle) * Core.VINE_LEN, ey = Core.VINE_ANCHOR_Y + Math.cos(angle) * Core.VINE_LEN;
      const sx = ex - camX;
      // rope
      ctx.strokeStyle = '#d9b36b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ax, Core.VINE_ANCHOR_Y); ctx.lineTo(sx, ey); ctx.stroke();
      ctx.strokeStyle = 'rgba(92, 58, 22, 0.65)'; ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 7]); ctx.beginPath(); ctx.moveTo(ax, Core.VINE_ANCHOR_Y); ctx.lineTo(sx, ey); ctx.stroke(); ctx.setLineDash([]);
      // knots
      for (let i = 1; i <= 3; i += 1) {
        const kx = ax + (sx - ax) * (i / 4), ky = Core.VINE_ANCHOR_Y + (ey - Core.VINE_ANCHOR_Y) * (i / 4);
        ctx.fillStyle = '#b98a42'; ctx.beginPath(); ctx.arc(kx, ky, 3.5, 0, Math.PI * 2); ctx.fill();
      }
      // hanging loop
      ctx.strokeStyle = '#f0cd85'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(sx, ey + 5, 8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    }
  }

  function drawItems(camX, now, g) {
    for (const it of g.items) {
      if (it.collected) continue;
      const sx = it.x - camX, sy = it.y + Math.sin(now / 380 + it.id) * 2;
      if (sx < -50 || sx > W + 50) continue;
      const bob = 0.5 + 0.5 * Math.sin(now / 300 + it.id * 1.7);
      const glowCol = it.kind === 'diamond' ? 'rgba(103, 232, 249,' : it.kind === 'moneyBag' ? 'rgba(253, 224, 71,' : it.kind === 'goldBar' ? 'rgba(251, 191, 36,' : 'rgba(226, 232, 240,';
      const rad = ctx.createRadialGradient(sx, sy, 2, sx, sy, 30);
      rad.addColorStop(0, glowCol + (0.34 + bob * 0.12) + ')'); rad.addColorStop(1, glowCol + '0)');
      ctx.fillStyle = rad; ctx.beginPath(); ctx.arc(sx, sy, 30, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(sx, sy);
      if (it.kind === 'moneyBag') {
        ctx.fillStyle = '#b7791f'; ctx.beginPath(); ctx.ellipse(0, 4, 15, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d69e2e'; ctx.beginPath(); ctx.ellipse(-3, 2, 9, 9, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#7b4a12'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(-4, -15); ctx.moveTo(6, -8); ctx.lineTo(4, -15); ctx.stroke();
        ctx.fillStyle = '#fef3c7'; ctx.font = '900 13px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, 4);
      } else if (it.kind === 'silverBar') {
        ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-16, 9); ctx.lineTo(16, 9); ctx.lineTo(12, -5); ctx.lineTo(-12, -5); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.moveTo(-12, -5); ctx.lineTo(12, -5); ctx.lineTo(9, -10); ctx.lineTo(-9, -10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(-9, -1, 11, 2);
      } else if (it.kind === 'goldBar') {
        ctx.fillStyle = '#f6c343'; ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-17, 10); ctx.lineTo(17, 10); ctx.lineTo(13, -5); ctx.lineTo(-13, -5); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#d99a12'; ctx.beginPath(); ctx.moveTo(-13, -5); ctx.lineTo(13, -5); ctx.lineTo(10, -11); ctx.lineTo(-10, -11); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255, 251, 200, 0.85)'; ctx.fillRect(-10, -1, 12, 2);
      } else {
        ctx.fillStyle = '#22d3ee'; ctx.strokeStyle = '#ecfeff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(14, -2); ctx.lineTo(0, 16); ctx.lineTo(-14, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(5, -2); ctx.lineTo(0, 6); ctx.lineTo(-4, -2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(8, 51, 68, 0.45)'; ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(14, -2); ctx.lineTo(4, -1); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      // sparkle cross
      const sp = (now / 220 + it.id) % 3;
      if (sp < 1) {
        ctx.save(); ctx.globalAlpha = 1 - sp; ctx.strokeStyle = '#fff7cc'; ctx.lineWidth = 2;
        const px = sx + 16, py = sy - 14;
        ctx.beginPath(); ctx.moveTo(px - 5, py); ctx.lineTo(px + 5, py); ctx.moveTo(px, py - 5); ctx.lineTo(px, py + 5); ctx.stroke(); ctx.restore();
      }
    }
  }

  function drawLogs(camX, g) {
    for (const l of g.logs) {
      const sx = l.x - camX;
      if (sx < -80 || sx > W + 80) continue;
      const top = GROUND_Y - l.h;
      ctx.save(); ctx.translate(sx, GROUND_Y);
      ctx.fillStyle = 'rgba(15, 25, 15, 0.35)'; ctx.beginPath(); ctx.ellipse(0, 1, l.w * 0.62, 6, 0, 0, Math.PI * 2); ctx.fill();
      const bark = ctx.createLinearGradient(0, -l.h, 0, 0);
      bark.addColorStop(0, '#8f5c2f'); bark.addColorStop(0.5, '#6a3f1c'); bark.addColorStop(1, '#442510');
      ctx.fillStyle = bark; rr(-l.w / 2, -l.h, l.w, l.h, l.h / 2.4); ctx.fill();
      ctx.strokeStyle = 'rgba(38, 20, 8, 0.55)'; ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) { ctx.beginPath(); ctx.moveTo(-l.w / 2 + 8, -l.h * 0.5 + i * 6); ctx.lineTo(l.w / 2 - 8, -l.h * 0.5 + i * 6); ctx.stroke(); }
      // cut ends
      ctx.fillStyle = '#d8a867'; ctx.beginPath(); ctx.ellipse(-l.w / 2 + 5, -l.h / 2, 5, l.h / 2 - 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(l.w / 2 - 5, -l.h / 2, 5, l.h / 2 - 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#9b6a35'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(l.w / 2 - 5, -l.h / 2, 2.5, l.h / 4 - 1, 0, 0, Math.PI * 2); ctx.stroke();
      // notch highlights
      ctx.fillStyle = 'rgba(255, 226, 170, 0.25)'; rr(-l.w / 2 + 10, -l.h + 4, l.w - 20, 4, 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawPlayer(camX, now, g) {
    const p = g.player;
    const sx = p.x - camX, feet = p.y;
    const blink = g.phase === 'playing' && p.invuln > 0;
    if (blink && Math.floor(now / 70) % 2 === 0) return;
    // shadow when airborne
    if (p.grounded) { ctx.fillStyle = 'rgba(18, 28, 16, 0.3)'; ctx.beginPath(); ctx.ellipse(sx, GROUND_Y + 3, 16, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (!p.onVine) { ctx.fillStyle = 'rgba(18, 28, 16, 0.18)'; ctx.beginPath(); ctx.ellipse(sx, GROUND_Y + 3, 12, 4, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.save(); ctx.translate(sx, feet);
    ctx.scale(p.facing || 1, 1);
    const running = p.grounded && Math.abs(p.vx) > 20;
    const stride = running ? Math.sin(now / 55) * 0.6 : 0;
    // legs
    ctx.strokeStyle = '#3b2a1a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    if (p.onVine) {
      ctx.beginPath(); ctx.moveTo(-4, -20); ctx.lineTo(-8, -5); ctx.moveTo(4, -20); ctx.lineTo(9, -7); ctx.stroke();
      ctx.fillStyle = '#5b3b1e'; rr(-12, -9, 10, 5, 2); ctx.fill(); rr(6, -11, 10, 5, 2); ctx.fill();
    } else if (!p.grounded) {
      ctx.beginPath(); ctx.moveTo(-4, -20); ctx.lineTo(-10, -8); ctx.moveTo(4, -20); ctx.lineTo(10, -13); ctx.stroke();
      ctx.fillStyle = '#5b3b1e'; rr(-15, -11, 10, 5, 2); ctx.fill(); rr(8, -16, 10, 5, 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(-3, -20); ctx.lineTo(-4 + stride * 10, -2); ctx.moveTo(3, -20); ctx.lineTo(4 - stride * 10, -2); ctx.stroke();
      ctx.fillStyle = '#5b3b1e'; rr(-9 + stride * 10, -4, 11, 5, 2); ctx.fill(); rr(3 - stride * 10, -4, 11, 5, 2); ctx.fill();
    }
    // torso shirt
    ctx.fillStyle = '#e8d7a8'; rr(-11, -38, 22, 20, 6); ctx.fill();
    ctx.fillStyle = 'rgba(120, 82, 34, 0.35)'; ctx.fillRect(-10, -27, 20, 3);
    // arms
    ctx.strokeStyle = '#d9b98a'; ctx.lineWidth = 5;
    if (p.onVine) {
      ctx.beginPath(); ctx.moveTo(-8, -35); ctx.lineTo(-3, -47); ctx.moveTo(8, -35); ctx.lineTo(3, -47); ctx.stroke();
    } else if (!p.grounded) {
      ctx.beginPath(); ctx.moveTo(-8, -34); ctx.lineTo(-15, -27); ctx.moveTo(8, -34); ctx.lineTo(15, -27); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-8, -34); ctx.lineTo(-12 - stride * 5, -22); ctx.moveTo(8, -34); ctx.lineTo(12 + stride * 5, -22); ctx.stroke();
    }
    // head
    ctx.fillStyle = '#f0c692'; ctx.beginPath(); ctx.arc(0, -47 + (p.onVine ? 2 : 0), 10, 0, Math.PI * 2); ctx.fill();
    // hat
    ctx.fillStyle = '#7a4a1e'; ctx.beginPath(); ctx.ellipse(0, -55 + (p.onVine ? 2 : 0), 17, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8f5a26'; ctx.beginPath(); ctx.arc(0, -56 + (p.onVine ? 2 : 0), 9, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#4b2a10'; ctx.fillRect(-9, -57 + (p.onVine ? 2 : 0), 18, 3);
    // face
    ctx.fillStyle = '#3b2a1a'; ctx.beginPath(); ctx.arc(3.5, -47 + (p.onVine ? 2 : 0), 1.5, 0, Math.PI * 2); ctx.fill();
    // neckerchief
    ctx.fillStyle = '#d94b35'; ctx.beginPath(); ctx.moveTo(-7, -38); ctx.lineTo(7, -38); ctx.lineTo(0, -31); ctx.closePath(); ctx.fill();
    // footstep dust while running on ground
    if (running && Math.floor(now / 180) % 2 === 0) { ctx.fillStyle = 'rgba(226, 200, 150, 0.35)'; ctx.beginPath(); ctx.arc(-13, -2, 4, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = p.color;
      if (p.star) {
        ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath();
        for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); }
        ctx.closePath(); ctx.fill();
      } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
    state.popups.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fef08a';
      ctx.font = `${p.big ? '900 25px' : '900 17px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(25, 18, 8, 0.65)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore();
    });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#1c3b20'); header.addColorStop(1, '#0a2012');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(190, 230, 130, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f6e7b0'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('pitfall.logo'), 26, 23);
    ctx.fillStyle = 'rgba(206, 232, 166, 0.68)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('pitfall.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('pitfall.headerScreen'), { screen: g.screen, total: Core.SCREEN_COUNT }), W - 26, 15);
    ctx.fillStyle = g.time <= 20 ? '#fca5a5' : '#d9f99d'; ctx.fillText(format(t('pitfall.headerTime'), { clock: clockText(g.time) }), W - 26, 31);
    ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('pitfall.headerLives'), { lives: g.lives }), W - 26, 47);
    const frac = clamp(g.time / Core.TIME_LIMIT, 0, 1), bw = W - 190;
    ctx.fillStyle = 'rgba(206, 232, 166, 0.16)'; rr(26, HEADER_H - 10, bw, 5, 2.5); ctx.fill();
    ctx.fillStyle = g.time > 40 ? '#84cc16' : g.time > 15 ? '#eab308' : '#ef4444'; rr(26, HEADER_H - 10, Math.max(3, bw * frac), 5, 2.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 470, height = 78, x = (W - width) / 2, y = 228;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(12, 26, 16, 0.92)'; ctx.fill(); ctx.strokeStyle = 'rgba(190, 230, 130, 0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#f6e7b0'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(214, 238, 176, 0.86)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game, camX = cameraX(g);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawSky(camX, now); drawGround(camX, now); drawExit(camX, now); drawVines(camX, now, g); drawLogs(camX, g); drawItems(camX, now, g); drawPlayer(camX, now, g); drawEffects(); ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('pitfall.readyStatus');
    if (g.phase === 'won') return t('pitfall.wonStatus');
    if (g.phase === 'lost') return g.reason === 'time' ? t('pitfall.lostTimeStatus') : t('pitfall.lostStatus');
    return format(t('pitfall.playingStatus'), { screen: g.screen, total: Core.SCREEN_COUNT });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score);
    screenEl.textContent = format(t('pitfall.screenValue'), { screen: g.screen, total: Core.SCREEN_COUNT });
    livesEl.textContent = String(g.lives);
    timeEl.textContent = clockText(g.time);
    treasureEl.textContent = format(t('pitfall.treasureValue'), { found: g.treasures, total: g.totalTreasures });
    bestEl.textContent = state.best === null ? t('pitfall.bestNone') : format(t('pitfall.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir();
    [leftButton, rightButton, jumpButton].forEach((b) => { b.disabled = !playing; });
    leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right'); jumpButton.classList.toggle('is-active', jumpHeld());
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('pitfall.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') {
      journeyTitle.textContent = t('pitfall.readyTitle'); journeyText.textContent = t('pitfall.readyText'); journeyNext.textContent = t('pitfall.startRun');
      journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return;
    }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('pitfall.readyTitle'); journeyText.textContent = t('pitfall.readyText'); journeyNext.textContent = t('pitfall.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('pitfall.wonTitle'); journeyText.textContent = format(t('pitfall.wonText'), { treasures: g.treasures, total: g.totalTreasures, score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('pitfall.playAgain'); }
    else if (g.reason === 'time') { journeyTitle.textContent = t('pitfall.timeUpTitle'); journeyText.textContent = format(t('pitfall.timeUpText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('pitfall.playAgain'); }
    else { journeyTitle.textContent = t('pitfall.lostTitle'); journeyText.textContent = format(t('pitfall.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('pitfall.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.36 + Math.random() * 0.44, maxLife: 0.8, color, size: 1.6 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 70, W - 70), y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 150 * dt; p.rot += dt * 4; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 155 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now(), g = state.game, camX = cameraX(g);
    events.forEach((event) => {
      if (event.type === 'jump') { const sx = event.x - camX; burst(sx, GROUND_Y - 2, 'rgba(230, 206, 160, 0.85)', 7, 70); }
      else if (event.type === 'vineGrab') { const sx = event.x - camX; ring(sx, event.y - 20, 'rgba(240, 205, 133, ALPHA)', 0.32); burst(sx, event.y - 26, '#f0cd85', 7, 80); }
      else if (event.type === 'vineRelease') { const sx = event.x - camX; burst(sx, event.y - 30, '#f0cd85', 9, 110, true); }
      else if (event.type === 'collect') {
        const sx = event.x - camX, sy = event.y; const col = event.kind === 'diamond' ? '#67e8f9' : event.kind === 'moneyBag' ? '#fbbf24' : event.kind === 'goldBar' ? '#fde047' : '#e2e8f0';
        burst(sx, sy, col, 18, 170, true); burst(sx, sy, '#fff7cc', 8, 110); ring(sx, sy, 'rgba(253, 224, 71, ALPHA)', 0.42);
        popup(sx, sy - 34, `+${event.points}`, '#fef08a', false, 1.05);
        state.flashUntil = Math.max(state.flashUntil, now + 90); state.flashColor = 'rgba(253, 224, 71, 0.13)';
      }
      else if (event.type === 'hit') {
        const sx = clamp(event.x - camX, 50, W - 50), sy = clamp(event.y - 40, HEADER_H + 40, H - 60);
        burst(sx, sy, '#fb7185', 26, 190); burst(sx, sy, '#6ee7b7', 12, 140);
        popup(sx, sy - 26, t('pitfall.hitPopup'), '#fda4af', true, 1.05);
        state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300;
      }
      else if (event.type === 'respawn') { const sx = event.x - camX; ring(sx, GROUND_Y - 24, 'rgba(190, 242, 100, ALPHA)', 0.55); }
      else if (event.type === 'timeout') {
        popup(W / 2, 290, t('pitfall.timeUpBanner'), '#fca5a5', true, 1.1);
        state.banner = { title: t('pitfall.timeUpBanner'), sub: format(t('pitfall.lostBannerSub'), { score: event.score }), until: now + 1600 };
        state.flashUntil = now + 220; state.flashColor = 'rgba(251, 113, 133, 0.22)'; state.shakeUntil = now + 320;
      }
      else if (event.type === 'exit') {
        burst(W - 120, 320, '#fde047', 44, 250, true); burst(W - 120, 320, '#86efac', 20, 200); burst(W - 160, 360, '#67e8f9', 16, 180, true);
        ring(W - 140, 330, 'rgba(253, 224, 71, ALPHA)', 0.72);
      }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) {
          state.banner = { title: t('pitfall.wonBanner'), sub: format(t('pitfall.wonBannerSub'), { bonus: event.bonus }), until: now + 1800 };
          state.flashUntil = now + 220; state.flashColor = 'rgba(253, 224, 71, 0.2)';
        } else if (g.reason !== 'time') {
          state.banner = { title: t('pitfall.lostBanner'), sub: format(t('pitfall.lostBannerSub'), { score: event.score }), until: now + 1550 };
        }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; heldJump.clear(); pointerSteer.clear(); pointerJump.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function requestJump() { if (state.game.phase !== 'playing') return; Core.jump(state.game); state.jumpActiveUntil = performance.now() + 140; updateButtonStates(); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); if (state.lastSteer !== dir) { Core.setMove(g, dir || null); state.lastSteer = dir; updateButtonStates(); }
      state.accumulator += delta; let steps = 0, ended = false;
      while (state.accumulator >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') {
        const before = state.game.screen;
        const ev = Core.update(state.game, FIXED_STEP);
        if (ev.length) handleEvents(ev);
        if (state.game.phase === 'won' || state.game.phase === 'lost') { ended = true; state.accumulator = 0; break; }
        if (state.game.screen !== before && state.game.phase === 'playing') {
          state.banner = { title: format(t('pitfall.screenBanner'), { screen: state.game.screen }), sub: t('pitfall.screenBannerSub'), until: now + 950 };
        }
        state.accumulator -= FIXED_STEP; steps += 1;
      }
      if (steps >= 12 || ended) state.accumulator = 0;
      if (state.lastScreen !== state.game.screen) state.lastScreen = state.game.screen;
    } else state.accumulator = 0;
    state.hudTimer += delta;
    if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInputState(); state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.lastScreen = 1; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.jumpActiveUntil = 0;
    state.banner = { title: format(t('pitfall.screenBanner'), { screen: 1 }), sub: t('pitfall.screenBannerSub'), until: performance.now() + 1000 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return; }
    if (isJumpKey(raw)) {
      if (target && target.closest && target.closest('button, a') && key === ' ') return;
      event.preventDefault(); if (!event.repeat) { heldJump.add(event.code || key); requestJump(); }
    }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); syncMove(); }
    if (isJumpKey(event.key)) { heldJump.delete(event.code || event.key); updateButtonStates(); }
  });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindMove(btn, dir) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerSteer.set(event.pointerId, dir); syncMove(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) syncMove(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseSteer = dir; state.pulseUntil = performance.now() + 190; syncMove(); updateButtonStates(); } });
  }
  bindMove(leftButton, 'left'); bindMove(rightButton, 'right');
  jumpButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { jumpButton.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerJump.add(event.pointerId); requestJump(); canvas.focus({ preventScroll: true }); });
  const releaseJump = (event) => { if (pointerJump.delete(event.pointerId)) updateButtonStates(); };
  jumpButton.addEventListener('pointerup', releaseJump); jumpButton.addEventListener('pointercancel', releaseJump); jumpButton.addEventListener('lostpointercapture', releaseJump);
  jumpButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') requestJump(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.PitfallGame = { getState: () => state.game, getBest: () => state.best };
})();
