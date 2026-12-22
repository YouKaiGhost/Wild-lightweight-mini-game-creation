(function () {
  const Core = window.BubbleGhostCore;
  if (!Core) return;
  const canvas = document.getElementById('bubbleghost-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('bubbleghost-journey'), journeyTitle = $('bubbleghost-journey-title'), journeyText = $('bubbleghost-journey-text'), journeyNext = $('bubbleghost-journey-next');
  const logEl = $('bubbleghost-log'), statusDot = $('bubbleghost-status-dot'), statusText = $('bubbleghost-status-text');
  const scoreEl = $('bubbleghost-score'), livesEl = $('bubbleghost-lives'), roomEl = $('bubbleghost-room'), keysEl = $('bubbleghost-keys'), keyStateEl = $('bubbleghost-key-state'), bestEl = $('bubbleghost-best');
  const newButton = $('bubbleghost-new'), upButton = $('bubbleghost-up'), leftButton = $('bubbleghost-left'), downButton = $('bubbleghost-down'), rightButton = $('bubbleghost-right'), blowButton = $('bubbleghost-blow');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-bubble-ghost-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, blowActiveUntil: 0
  };
  const heldDirs = [], pointerSteer = new Map();
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function activeDir() { if (pointerSteer.size) { let last = null; for (const v of pointerSteer.values()) last = v; return last; } if (heldDirs.length) return heldDirs[heldDirs.length - 1]; if (state.pulseSteer && performance.now() < state.pulseUntil) return state.pulseSteer; return null; }
  function dirFromKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; if (k === 'ArrowUp' || k === 'w') return 'up'; if (k === 'ArrowDown' || k === 's') return 'down'; return null; }
  function isBlowKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === ' ' || k === 'Spacebar' || k === 'x' || k === 'c' || k === 'k'; }

  function drawCastleBack(now, g) {
    const tints = g.room === 1 ? ['#1e1b4b', '#312e81', '#0f0c2e'] : g.room === 2 ? ['#16233f', '#1e3a5f', '#0a1324'] : ['#2b1740', '#3b1d5c', '#130a21'];
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H); bg.addColorStop(0, tints[0]); bg.addColorStop(0.55, tints[1]); bg.addColorStop(1, tints[2]);
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // crumbling stone blocks along edges
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.08)'; ctx.lineWidth = 1.5;
    for (let row = 0; row < 10; row += 1) { const y = HEADER_H + 20 + row * 58, off = (row % 2) * 40; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); for (let x = off; x < W; x += 80) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 58); ctx.stroke(); } }
    // arched moon windows
    for (const [wx, wy, r] of [[150, 160, 46], [570, 160, 46]]) {
      const halo = ctx.createRadialGradient(wx, wy, 4, wx, wy, 90); halo.addColorStop(0, 'rgba(191, 219, 254, 0.2)'); halo.addColorStop(1, 'rgba(191, 219, 254, 0)'); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(wx, wy, 90, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)'; ctx.beginPath(); ctx.moveTo(wx - r, wy + r); ctx.lineTo(wx - r, wy); ctx.arc(wx, wy, r, Math.PI, 0); ctx.lineTo(wx + r, wy + r); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.35)'; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.2)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx, wy - r); ctx.lineTo(wx, wy + r); ctx.moveTo(wx - r, wy + 10); ctx.lineTo(wx + r, wy + 10); ctx.stroke();
    }
    // hanging banners
    for (const [bx, col] of [[260, '#7c3aed'], [460, '#be185d']]) { ctx.fillStyle = col; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.moveTo(bx - 16, HEADER_H + 6); ctx.lineTo(bx + 16, HEADER_H + 6); ctx.lineTo(bx + 16, HEADER_H + 76); ctx.lineTo(bx, HEADER_H + 62); ctx.lineTo(bx - 16, HEADER_H + 76); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(253, 224, 71, 0.35)'; ctx.beginPath(); ctx.arc(bx, HEADER_H + 34, 7, 0, Math.PI * 2); ctx.fill(); }
    // drifting dust / spooky sparkles
    for (let i = 0; i < 28; i += 1) { const dx = ((i * 149 + now / 130 * (0.3 + (i % 4) * 0.15)) % (W + 20)) - 10, dy = HEADER_H + ((i * 89 + now / 170 * (0.4 + (i % 3) * 0.2)) % (H - HEADER_H - 20)); ctx.fillStyle = `rgba(196, 181, 253, ${(0.08 + 0.18 * Math.abs(Math.sin(now / 800 + i))).toFixed(2)})`; ctx.beginPath(); ctx.arc(dx, dy, 1 + (i % 2) * 0.8, 0, Math.PI * 2); ctx.fill(); }
    // playfield frame
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.22)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]); rr(Core.BOUNDS.left - 12, Core.BOUNDS.top - 12, Core.BOUNDS.right - Core.BOUNDS.left + 24, Core.BOUNDS.bottom - Core.BOUNDS.top + 24, 18); ctx.stroke(); ctx.setLineDash([]);
  }

  function drawFans(g, now) {
    for (const fan of g.fans) {
      // breeze zone
      ctx.save(); ctx.fillStyle = 'rgba(125, 211, 252, 0.07)'; rr(fan.x, fan.y, fan.w, fan.h, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)'; ctx.lineWidth = 2;
      for (let i = 0; i < 6; i += 1) {
        const t0 = ((now / 900 + i / 6) % 1);
        if (fan.dx !== 0) { const sx = fan.x + fan.w * (fan.dx > 0 ? t0 : 1 - t0), sy = fan.y + 18 + (i * 37) % (fan.h - 36); ctx.globalAlpha = 0.5 * Math.sin(t0 * Math.PI); ctx.beginPath(); ctx.moveTo(sx, sy - 8); ctx.lineTo(sx + fan.dx * 8, sy); ctx.lineTo(sx, sy + 8); ctx.stroke(); }
        else { const sy = fan.y + fan.h * (fan.dy > 0 ? t0 : 1 - t0), sx = fan.x + 18 + (i * 41) % (fan.w - 36); ctx.globalAlpha = 0.5 * Math.sin(t0 * Math.PI); ctx.beginPath(); ctx.moveTo(sx - 8, sy); ctx.lineTo(sx, sy + fan.dy * 8); ctx.lineTo(sx + 8, sy); ctx.stroke(); }
      }
      ctx.restore();
      // fan unit drawn at upstream corner
      const fx = fan.dx > 0 ? fan.x + 4 : fan.dx < 0 ? fan.x + fan.w - 4 : fan.x + fan.w / 2;
      const fy = fan.dy > 0 ? fan.y + 4 : fan.dy < 0 ? fan.y + fan.h - 4 : fan.y + fan.h / 2;
      ctx.save(); ctx.translate(fx, fy);
      ctx.fillStyle = '#334155'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const spin = now / 90; ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 3; for (let i = 0; i < 3; i += 1) { const a = spin + i * Math.PI * 2 / 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11); ctx.stroke(); }
      ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }

  function drawHazards(g, now) {
    for (const sp of g.spikes) {
      ctx.save(); for (let x = sp.x, i = 0; x < sp.x + sp.w - 2; x += 16, i += 1) {
        ctx.fillStyle = i % 2 ? '#94a3b8' : '#64748b'; ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, sp.y + sp.h); ctx.lineTo(x + 8, sp.y); ctx.lineTo(x + 16, sp.y + sp.h); ctx.closePath(); ctx.fill(); ctx.stroke();
      } ctx.restore();
    }
    for (const cd of g.candles) {
      const cx = cd.x, cy = cd.y, flick = Math.sin(now / 70 + cx) * 3 + Math.sin(now / 130 + cy) * 1.5;
      const glow = ctx.createRadialGradient(cx, cy, 3, cx, cy, cd.r + 42); glow.addColorStop(0, 'rgba(251, 146, 60, 0.35)'); glow.addColorStop(1, 'rgba(251, 146, 60, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, cd.r + 42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, cd.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, cd.r * 0.62, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(cx, cy - cd.r - 22 - flick); ctx.quadraticCurveTo(cx + 13, cy - 5, cx, cy + 4); ctx.quadraticCurveTo(cx - 13, cy - 5, cx, cy - cd.r - 22 - flick); ctx.fill();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.moveTo(cx, cy - cd.r - 12 - flick * 0.5); ctx.quadraticCurveTo(cx + 6, cy - 4, cx, cy + 2); ctx.quadraticCurveTo(cx - 6, cy - 4, cx, cy - cd.r - 12 - flick * 0.5); ctx.fill();
    }
  }

  function drawKeyAndExit(g, now) {
    if (!g.key.taken) {
      const kx = g.key.x, ky = g.key.y + Math.sin(now / 260) * 4;
      const glow = ctx.createRadialGradient(kx, ky, 2, kx, ky, 44); glow.addColorStop(0, 'rgba(253, 224, 71, 0.5)'); glow.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(kx, ky, 44, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(kx, ky); ctx.rotate(-0.45 + Math.sin(now / 500) * 0.12); ctx.shadowColor = '#fde047'; ctx.shadowBlur = 12;
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(-11, 0, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fde047'; rr(-4, -3, 30, 6, 3); ctx.fill(); rr(15, 3, 5, 10, 2); ctx.fill(); rr(23, 3, 5, 8, 2); ctx.fill(); ctx.restore();
    }
    const ex = g.exit.x, ey = g.exit.y, open = g.roomKey;
    const glow = ctx.createRadialGradient(ex, ey, 4, ex, ey, 62); glow.addColorStop(0, open ? 'rgba(103, 232, 249, 0.55)' : 'rgba(251, 191, 36, 0.16)'); glow.addColorStop(1, open ? 'rgba(103, 232, 249, 0)' : 'rgba(251, 191, 36, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(ex, ey, 62, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(ex, ey);
    ctx.fillStyle = '#c4b5fd'; ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 2; rr(-28, -40, 56, 80, 12); ctx.fill(); ctx.stroke();
    if (open) { const portal = ctx.createLinearGradient(0, -34, 0, 34); portal.addColorStop(0, `rgba(240, 253, 250, ${0.75 + 0.2 * Math.sin(now / 190)})`); portal.addColorStop(0.5, '#38bdf8'); portal.addColorStop(1, '#0e7490'); ctx.fillStyle = portal; rr(-20, -32, 40, 64, 8); ctx.fill(); ctx.strokeStyle = 'rgba(224, 242, 254, 0.8)'; ctx.lineWidth = 1.6; rr(-20, -32, 40, 64, 8); ctx.stroke(); }
    else { ctx.fillStyle = '#2a1a4d'; rr(-20, -32, 40, 64, 8); ctx.fill(); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -4, 7, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-2.5, -4, 5, 14); }
    ctx.restore();
  }

  function drawGhost(g, now) {
    const gh = g.ghost, blink = g.phase === 'playing' && g.invuln > 0 && Math.floor(now / 65) % 2 === 0;
    const bob = Math.sin(now / 240) * 2;
    ctx.save(); ctx.globalAlpha = blink ? 0.32 : 0.92; ctx.translate(gh.x, gh.y + bob);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 42); glow.addColorStop(0, 'rgba(224, 242, 254, 0.35)'); glow.addColorStop(1, 'rgba(224, 242, 254, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill();
    const bg = ctx.createLinearGradient(0, -22, 0, 22); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.65, '#dbeafe'); bg.addColorStop(1, '#93c5fd');
    ctx.fillStyle = bg; ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-16, 6); ctx.quadraticCurveTo(-18, -20, 0, -22); ctx.quadraticCurveTo(18, -20, 16, 6);
    for (let i = 0; i < 3; i += 1) { const sx = 16 - i * 10.6, wob = Math.sin(now / 180 + i) * 3; ctx.quadraticCurveTo(sx - 2, 18 + wob, sx - 5.3, 10); ctx.quadraticCurveTo(sx - 7, 18 - wob, sx - 10.6, 10); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // eyes look toward facing
    const fx = g.facing.x * 2.5, fy = g.facing.y * 2.5;
    ctx.fillStyle = '#1e3a8a'; ctx.beginPath(); ctx.ellipse(-5.5 + fx, -5 + fy, 3.2, 4.4, 0, 0, Math.PI * 2); ctx.ellipse(5.5 + fx, -5 + fy, 3.2, 4.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-4.5 + fx, -6.5 + fy, 1.2, 0, Math.PI * 2); ctx.arc(6.5 + fx, -6.5 + fy, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 3, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    // rosy cheeks
    ctx.fillStyle = 'rgba(251, 113, 133, 0.35)'; ctx.beginPath(); ctx.arc(-9, 1, 2.6, 0, Math.PI * 2); ctx.arc(9, 1, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawPuffs(g, now) {
    for (const pf of g.puffs) {
      const a = clamp(pf.life / pf.maxLife, 0, 1);
      ctx.save(); ctx.globalAlpha = 0.25 + 0.6 * a; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(240, 249, 255, 0.35)'; ctx.beginPath(); ctx.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 3; i += 1) { const ang = now / 130 + i * 2.1; ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(pf.x, pf.y, pf.r * 0.55, ang, ang + 1.4); ctx.stroke(); }
      ctx.restore();
    }
  }

  function drawBubble(g, now) {
    const b = g.bubble, inv = g.phase === 'playing' && g.invuln > 0 && Math.floor(now / 65) % 2 === 0;
    ctx.save(); ctx.globalAlpha = inv ? 0.5 : 1; ctx.translate(b.x, b.y);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 40); glow.addColorStop(0, 'rgba(165, 243, 252, 0.35)'); glow.addColorStop(1, 'rgba(165, 243, 252, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
    const r = Core.BUBBLE_RADIUS;
    const bg = ctx.createRadialGradient(-5, -6, 2, 0, 0, r + 2);
    bg.addColorStop(0, 'rgba(255, 255, 255, 0.9)'); bg.addColorStop(0.38, 'rgba(186, 230, 253, 0.45)'); bg.addColorStop(0.75, 'rgba(232, 121, 249, 0.28)'); bg.addColorStop(1, 'rgba(56, 189, 248, 0.55)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.95)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, r - 4, -2.5, -1.55); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)'; ctx.beginPath(); ctx.arc(-r * 0.45, -r * 0.42, 3, 0, Math.PI * 2); ctx.fill();
    // iridescent inner arcs
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.4)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, r * 0.68, 0.4, 1.6); ctx.stroke();
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.4)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, r * 0.68, 2.0, 3.1); ctx.stroke();
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color;
      if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fef08a'; ctx.font = `${p.big ? '900 25px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(10, 8, 30, 0.86)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#3b2470'); header.addColorStop(1, '#191036');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(196, 181, 253, 0.65)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5f3ff'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('bubbleghost.logo'), 26, 23);
    ctx.fillStyle = 'rgba(221, 214, 254, 0.72)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('bubbleghost.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('bubbleghost.headerRoom'), { room: g.room, max: g.maxRooms }), W - 26, 15);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('bubbleghost.headerLives'), { lives: g.lives }), W - 26, 31);
    ctx.fillStyle = '#bae6fd'; ctx.fillText(format(t('bubbleghost.headerKeys'), { keys: g.keys, total: g.totalKeys }), W - 26, 47);
    const bw = W - 270, seg = (bw - 8) / g.maxRooms;
    for (let i = 0; i < g.maxRooms; i += 1) { ctx.fillStyle = i < g.room - 1 ? '#4ade80' : i === g.room - 1 ? '#c4b5fd' : 'rgba(221, 214, 254, 0.18)'; rr(26 + i * (seg + 4), HEADER_H - 10, seg, 5, 2.5); ctx.fill(); }
  }
  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 520, height = 78, x = (W - width) / 2, y = 250;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(17, 9, 46, 0.93)'; ctx.fill(); ctx.strokeStyle = 'rgba(196, 181, 253, 0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#f5f3ff'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(221, 214, 254, 0.9)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawCastleBack(now, g); drawFans(g, now); drawHazards(g, now); drawKeyAndExit(g, now); drawPuffs(g, now); drawBubble(g, now); drawGhost(g, now); drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('bubbleghost.readyStatus');
    if (g.phase === 'won') return t('bubbleghost.wonStatus');
    if (g.phase === 'lost') return t('bubbleghost.lostStatus');
    return format(t('bubbleghost.playingStatus'), { room: g.room, max: g.maxRooms, key: g.roomKey ? t('bubbleghost.keyYes') : t('bubbleghost.keyNo'), keys: g.keys, total: g.totalKeys });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); roomEl.textContent = `${g.room} / ${g.maxRooms}`; keysEl.textContent = `${g.keys} / ${g.totalKeys}`;
    keyStateEl.textContent = g.roomKey ? t('bubbleghost.keyYes') : t('bubbleghost.keyNo');
    bestEl.textContent = state.best === null ? t('bubbleghost.bestNone') : format(t('bubbleghost.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir(), now = performance.now();
    [upButton, leftButton, downButton, rightButton, blowButton].forEach((b) => { b.disabled = !playing; });
    upButton.classList.toggle('is-active', steer === 'up'); downButton.classList.toggle('is-active', steer === 'down'); leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right'); blowButton.classList.toggle('is-active', now < state.blowActiveUntil);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('bubbleghost.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') {
      journeyTitle.textContent = t('bubbleghost.readyTitle'); journeyText.textContent = t('bubbleghost.readyText'); journeyNext.textContent = t('bubbleghost.startRun');
      journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return;
    }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('bubbleghost.readyTitle'); journeyText.textContent = t('bubbleghost.readyText'); journeyNext.textContent = t('bubbleghost.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('bubbleghost.wonTitle'); journeyText.textContent = format(t('bubbleghost.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('bubbleghost.playAgain'); }
    else { journeyTitle.textContent = t('bubbleghost.lostTitle'); journeyText.textContent = format(t('bubbleghost.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('bubbleghost.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0.3 + Math.random() * 0.4, maxLife: 0.7, color, size: 1.7 + Math.random() * 2.5, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 80, W - 80), y: clamp(y, HEADER_H + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'blow') { burst(event.x, event.y, 'rgba(224, 242, 254, 0.9)', 6, 70); ring(event.x, event.y, 'rgba(224, 242, 254, ALPHA)', 0.25); }
      else if (event.type === 'blowHit') { burst(event.x, event.y, '#bae6fd', 10, 120); burst(event.x, event.y, '#e9d5ff', 6, 90); ring(event.x, event.y, 'rgba(186, 230, 253, ALPHA)', 0.32); }
      else if (event.type === 'collect') { burst(event.x, event.y, '#fde047', 24, 200, true); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.55); popup(event.x, event.y - 28, `${t('bubbleghost.keyPopup')} +${event.points}`, '#fef08a', true, 1.05); state.flashUntil = now + 120; state.flashColor = 'rgba(253, 224, 71, 0.16)'; }
      else if (event.type === 'exitLocked') { burst(event.x, event.y, '#c4b5fd', 10, 80); popup(event.x, event.y - 34, t('bubbleghost.lockedPopup'), '#e9d5ff', true, 1); }
      else if (event.type === 'roomClear') { burst(W / 2, 320, '#fde047', 26, 220, true); if (event.nextRoom) popup(W / 2, 220, format(t('bubbleghost.roomClearPopup'), { room: event.room, bonus: event.bonus }), '#fef08a', true, 1.2); }
      else if (event.type === 'roomStart') { state.banner = { title: format(t('bubbleghost.roomBanner'), { room: event.room }), sub: t('bubbleghost.roomBannerSub'), until: now + 1300 }; state.logLang = null; state.logLength = -1; renderLog(); }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#f0abfc', 26, 210); burst(event.x, event.y, '#bae6fd', 14, 160); ring(event.x, event.y, 'rgba(240, 171, 252, ALPHA)', 0.6);
        popup(event.x, event.y - 30, t('bubbleghost.hitPopup'), '#f5d0fe', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(240, 171, 252, 0.24)'; state.shakeUntil = now + 320;
      }
      else if (event.type === 'respawn') { ring(event.x, event.y, 'rgba(186, 230, 253, ALPHA)', 0.6); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 320, '#fde047', 46, 250, true); burst(W / 2, 320, '#bae6fd', 26, 210); state.banner = { title: t('bubbleghost.wonBanner'), sub: format(t('bubbleghost.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 }; }
        else { state.banner = { title: t('bubbleghost.lostBanner'), sub: format(t('bubbleghost.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; pointerSteer.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; if (state.game) Core.setMove(state.game, null); }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function pressBlow() { if (state.game.phase !== 'playing') return; state.blowActiveUntil = performance.now() + 170; const ev = Core.blow(state.game); if (ev.length) handleEvents(ev); updateButtonStates(); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); if (state.lastSteer !== dir) { Core.setMove(g, dir || null); state.lastSteer = dir; updateButtonStates(); }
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
    clearInputState(); state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.blowActiveUntil = 0;
    state.banner = { title: t('bubbleghost.bannerTitle'), sub: t('bubbleghost.bannerSub'), until: performance.now() + 1250 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return; }
    if (isBlowKey(raw)) { if (target && target.closest && target.closest('button, a') && key === ' ') return; event.preventDefault(); if (!event.repeat) pressBlow(); }
  });
  document.addEventListener('keyup', (event) => { const dir = dirFromKey(event.key); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); syncMove(); } });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindMove(btn, dir) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerSteer.set(event.pointerId, dir); syncMove(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) syncMove(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseSteer = dir; state.pulseUntil = performance.now() + 190; syncMove(); updateButtonStates(); } });
  }
  bindMove(upButton, 'up'); bindMove(leftButton, 'left'); bindMove(downButton, 'down'); bindMove(rightButton, 'right');
  blowButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase !== 'playing') return; pressBlow(); canvas.focus({ preventScroll: true }); });
  blowButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressBlow(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.BubbleGhostGame = { getState: () => state.game, getBest: () => state.best };
})();
