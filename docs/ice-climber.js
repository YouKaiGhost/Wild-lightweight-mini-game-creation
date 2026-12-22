(function () {
  const Core = window.IceClimberCore;
  if (!Core) return;
  const canvas = document.getElementById('iceclimber-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('iceclimber-journey'), journeyTitle = $('iceclimber-journey-title'), journeyText = $('iceclimber-journey-text'), journeyNext = $('iceclimber-journey-next');
  const logEl = $('iceclimber-log'), statusDot = $('iceclimber-status-dot'), statusText = $('iceclimber-status-text');
  const scoreEl = $('iceclimber-score'), livesEl = $('iceclimber-lives'), veggiesEl = $('iceclimber-veggies'), iceEl = $('iceclimber-ice'), summitEl = $('iceclimber-summit-state'), bestEl = $('iceclimber-best');
  const newButton = $('iceclimber-new'), leftButton = $('iceclimber-left'), rightButton = $('iceclimber-right'), jumpButton = $('iceclimber-jump'), breakButton = $('iceclimber-break');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-ice-climber-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, jumpActiveUntil: 0, breakActiveUntil: 0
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
  function dirFromKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function isJumpKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w'; }
  function isBreakKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === 'x' || k === 'c' || k === 'k'; }

  function drawBackdrop(now) {
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, H); sky.addColorStop(0, '#0b1235'); sky.addColorStop(0.45, '#15396b'); sky.addColorStop(0.8, '#2c6b9e'); sky.addColorStop(1, '#0f2742');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // stars
    for (let i = 0; i < 42; i += 1) { const sx = (i * 181 + 23) % W, sy = HEADER_H + 12 + ((i * 79) % 380), tw = 0.2 + 0.5 * Math.abs(Math.sin(now / 800 + i * 1.6)); ctx.fillStyle = `rgba(224, 242, 254, ${tw.toFixed(2)})`; ctx.beginPath(); ctx.arc(sx, sy, 1 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill(); }
    // aurora ribbons
    for (let b = 0; b < 3; b += 1) {
      const baseY = 170 + b * 44; ctx.beginPath(); ctx.moveTo(0, baseY);
      for (let x = 0; x <= W; x += 30) ctx.lineTo(x, baseY + Math.sin(x / 95 + now / 1400 + b * 1.7) * 26 + Math.sin(x / 44 - now / 900 + b) * 8);
      ctx.lineTo(W, baseY + 70); for (let x = W; x >= 0; x -= 30) ctx.lineTo(x, baseY + 74 + Math.sin(x / 95 + now / 1400 + b * 1.7) * 22);
      ctx.closePath(); const ag = ctx.createLinearGradient(0, baseY - 20, 0, baseY + 80); ag.addColorStop(0, ['rgba(74, 222, 128, 0.18)', 'rgba(56, 189, 248, 0.16)', 'rgba(192, 132, 252, 0.14)'][b]); ag.addColorStop(1, 'rgba(56, 189, 248, 0)'); ctx.fillStyle = ag; ctx.fill();
    }
    // distant snowy mountains
    for (const [mx, mw, mh] of [[100, 230, 180], [360, 280, 240], [630, 220, 190]]) {
      const mg = ctx.createLinearGradient(0, 560 - mh, 0, 600); mg.addColorStop(0, '#dbeafe'); mg.addColorStop(0.3, '#7aa7cf'); mg.addColorStop(1, '#1e3a5f');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.moveTo(mx - mw / 2, 610); ctx.lineTo(mx, 560 - mh); ctx.lineTo(mx + mw / 2, 610); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(240, 249, 255, 0.75)'; ctx.beginPath(); ctx.moveTo(mx, 560 - mh); ctx.lineTo(mx + mw * 0.14, 560 - mh * 0.66); ctx.lineTo(mx + mw * 0.03, 560 - mh * 0.72); ctx.lineTo(mx - mw * 0.08, 560 - mh * 0.64); ctx.lineTo(mx - mw * 0.16, 560 - mh * 0.69); ctx.closePath(); ctx.fill();
    }
    // pine silhouettes near bottom corners
    for (const px of [18, 46, 678, 704]) { const base = 600, h = 86 + (px % 3) * 16; ctx.fillStyle = '#10243d'; ctx.beginPath(); ctx.moveTo(px, base - h); ctx.lineTo(px + 22, base); ctx.lineTo(px - 22, base); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(224, 242, 254, 0.4)'; ctx.beginPath(); ctx.moveTo(px, base - h + 8); ctx.lineTo(px + 9, base - h * 0.45); ctx.lineTo(px - 9, base - h * 0.45); ctx.closePath(); ctx.fill(); }
    // snowflakes
    for (let i = 0; i < 38; i += 1) { const fx = ((i * 163 + now / 1000 * (16 + (i % 5) * 5)) % (W + 30)) - 15, fy = HEADER_H + ((i * 101 + now / 1000 * (26 + (i % 3) * 12)) % (H - HEADER_H)); ctx.fillStyle = `rgba(241, 249, 255, ${0.3 + 0.4 * Math.abs(Math.sin(now / 700 + i))})`; ctx.beginPath(); ctx.arc(fx + Math.sin(now / 900 + i) * 8, fy, 1 + (i % 3) * 0.65, 0, Math.PI * 2); ctx.fill(); }
  }

  function drawPlatforms() {
    for (const pl of Core.PLATFORMS) {
      const x = pl.x, y = pl.y, w = pl.w, h = pl.ground ? 40 : 20;
      if (!pl.ground) {
        ctx.fillStyle = 'rgba(8, 20, 48, 0.35)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + 24, w * 0.42, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(186, 230, 253, 0.65)'; for (let ix = x + 14; ix < x + w - 10; ix += 28) { const ih = 7 + ((ix * 5) % 9); ctx.beginPath(); ctx.moveTo(ix - 4, y + 15); ctx.lineTo(ix, y + 15 + ih); ctx.lineTo(ix + 4, y + 15); ctx.closePath(); ctx.fill(); }
      }
      const ig = ctx.createLinearGradient(0, y, 0, y + h); ig.addColorStop(0, '#bae6fd'); ig.addColorStop(0.3, '#38bdf8'); ig.addColorStop(0.75, '#1d4ed8'); ig.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = ig; rr(x, y, w, h, pl.ground ? 0 : 8); ctx.fill();
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(x - 2, y + 7); for (let sx = x - 2; sx <= x + w + 2; sx += 18) ctx.lineTo(sx, y + Math.sin(sx / 24) * 2); ctx.lineTo(x + w + 2, y + 10); ctx.lineTo(x - 2, y + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)'; rr(x + 8, y + 2, Math.max(8, w * 0.25), 3, 1.5); ctx.fill();
    }
  }

  function drawBlocks(g, now) {
    for (const b of g.blocks) {
      if (b.broken) continue;
      const x = b.x - 21, y = b.y - 21;
      ctx.save(); ctx.shadowColor = b.veg ? 'rgba(134, 239, 172, 0.65)' : 'rgba(125, 211, 252, 0.65)'; ctx.shadowBlur = 12;
      const bg = ctx.createLinearGradient(x, y, x + 42, y + 42); bg.addColorStop(0, 'rgba(224, 242, 254, 0.92)'); bg.addColorStop(0.5, 'rgba(125, 211, 252, 0.78)'); bg.addColorStop(1, 'rgba(56, 132, 200, 0.85)');
      ctx.fillStyle = bg; rr(x, y, 42, 42, 8); ctx.fill(); ctx.restore();
      ctx.strokeStyle = 'rgba(240, 249, 255, 0.9)'; ctx.lineWidth = 2; rr(x, y, 42, 42, 8); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'; rr(x + 5, y + 5, 15, 4, 2); ctx.fill(); ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x + 8, y + 14); ctx.lineTo(x + 16, y + 22); ctx.lineTo(x + 13, y + 31); ctx.moveTo(x + 31, y + 12); ctx.lineTo(x + 25, y + 20); ctx.stroke();
      if (b.veg) {
        ctx.save(); ctx.translate(b.x, b.y + Math.sin(now / 280 + b.id) * 1.5);
        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(0, 12); ctx.quadraticCurveTo(13, 5, 9, -7); ctx.quadraticCurveTo(2, -11, -2, 2); ctx.quadraticCurveTo(-7, 8, 0, 12); ctx.fill();
        ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.ellipse(5, -10, 6, 3.4, -0.5, 0, Math.PI * 2); ctx.ellipse(-2, -12, 5, 3, 0.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'; ctx.beginPath(); ctx.ellipse(3, 1, 2, 5, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      } else {
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(now / 900 + b.id); ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'; ctx.lineWidth = 2; for (let i = 0; i < 3; i += 1) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.lineTo(-Math.cos(a) * 9, -Math.sin(a) * 9); ctx.stroke(); } ctx.restore();
      }
    }
  }

  function drawSummit(g, now) {
    const sx = Core.SUMMIT.x, sy = Core.SUMMIT.y, open = g.veggies >= g.totalVeggies;
    ctx.save(); ctx.translate(sx, sy);
    const glow = ctx.createRadialGradient(0, -30, 4, 0, -30, 62); glow.addColorStop(0, open ? 'rgba(134, 239, 172, 0.55)' : 'rgba(253, 224, 71, 0.16)'); glow.addColorStop(1, 'rgba(134, 239, 172, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -30, 62, 0, Math.PI * 2); ctx.fill();
    // igloo dome
    const ig = ctx.createLinearGradient(0, -56, 0, 0); ig.addColorStop(0, '#f8fafc'); ig.addColorStop(0.6, '#bae6fd'); ig.addColorStop(1, '#60a5fa'); ctx.fillStyle = ig; ctx.strokeStyle = '#1e40af'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 32, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(30, 64, 175, 0.35)'; ctx.lineWidth = 1.6; for (const yy of [-24, -12]) { ctx.beginPath(); ctx.moveTo(-28, yy); ctx.lineTo(28, yy); ctx.stroke(); } for (let i = -2; i <= 2; i += 1) { ctx.beginPath(); ctx.moveTo(i * 11, -28); ctx.lineTo(i * 14, 0); ctx.stroke(); }
    ctx.fillStyle = '#1e3a8a'; ctx.beginPath(); ctx.arc(0, -2, 9, Math.PI, 0); ctx.closePath(); ctx.fill();
    // flag
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(30, -62); ctx.stroke();
    ctx.fillStyle = open ? '#4ade80' : '#94a3b8'; ctx.beginPath(); ctx.moveTo(31, -60); ctx.lineTo(56 + Math.sin(now / 180) * 3, -52); ctx.lineTo(31, -42); ctx.closePath(); ctx.fill();
    if (!open) { ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(30, -28, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(27, -28, 6, 10); }
    ctx.restore();
  }

  function drawEnemies(g, now) {
    for (const e of g.enemies) {
      const bob = Math.sin(now / 120 + e.id) * 2, dir = e.dir >= 0 ? 1 : -1;
      ctx.save(); ctx.translate(e.x, e.y + bob);
      ctx.fillStyle = 'rgba(8, 20, 48, 0.3)'; ctx.beginPath(); ctx.ellipse(0, 2 - bob, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
      const bg = ctx.createLinearGradient(0, -34, 0, 0); bg.addColorStop(0, '#93c5fd'); bg.addColorStop(0.55, '#3b82f6'); bg.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = bg; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -17, 17, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.ellipse(0, -12, 10, 9, 0, 0, Math.PI * 2); ctx.fill();
      // flippers and little horn
      ctx.fillStyle = '#1e40af'; ctx.beginPath(); ctx.ellipse(-16, -8, 7, 4, 0.4, 0, Math.PI * 2); ctx.ellipse(16, -8, 7, 4, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.moveTo(-5, -32); ctx.lineTo(0, -42); ctx.lineTo(5, -32); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.scale(dir, 1); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-5, -20, 4.2, 0, Math.PI * 2); ctx.arc(5, -20, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-4, -20, 2, 0, Math.PI * 2); ctx.arc(6, -20, 2, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, -11, 3, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke(); ctx.restore();
      ctx.restore();
    }
  }

  function drawPlayer(g, now) {
    const p = g.player;
    if (g.phase === 'playing' && p.invuln > 0 && Math.floor(now / 65) % 2 === 0) return;
    const facing = p.facing >= 0 ? 1 : -1, air = !p.grounded, run = Math.abs(p.vx) > 20 && p.grounded, bob = air ? 0 : Math.abs(Math.sin(now / 95)) * (run ? 3 : 1), swinging = p.swing > 0;
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(8, 20, 48, 0.32)'; ctx.beginPath(); ctx.ellipse(0, 2, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, -bob); ctx.scale(facing, 1);
    const step = run ? Math.sin(now / 70) * 4 : 0;
    ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-4, -16); ctx.lineTo(-5 + step, -3); ctx.moveTo(4, -16); ctx.lineTo(5 - step, -3); ctx.stroke();
    ctx.fillStyle = '#3b2412'; rr(-10 + step, -5, 10, 5, 2); ctx.fill(); rr(0 - step, -5, 10, 5, 2); ctx.fill();
    // parka body
    const pk = ctx.createLinearGradient(0, -34, 0, -12); pk.addColorStop(0, '#fb923c'); pk.addColorStop(1, '#c2410c');
    ctx.fillStyle = pk; ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 1.8; rr(-10, -34, 20, 21, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(-9, -20, 18, 3.5); ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.arc(0, -27, 2.3, 0, Math.PI * 2); ctx.fill();
    // backpack
    ctx.fillStyle = '#1d4ed8'; rr(-16, -33, 7, 16, 3); ctx.fill(); ctx.fillStyle = '#93c5fd'; rr(-15, -29, 5, 4, 1.5); ctx.fill();
    // head with hood and goggles
    ctx.fillStyle = '#f5cfa0'; ctx.strokeStyle = '#7c4a1e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -42, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(0, -43, 10, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(9, -37); ctx.lineTo(-9, -37); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(4, -42, 5.5, 4.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(5, -42, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(0, -53, 5.5, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#1e3a8a'; ctx.beginPath(); ctx.arc(0, -56, 3, 0, Math.PI * 2); ctx.fill();
    // arm + hammer
    ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(6, -29); ctx.lineTo(11, -23); ctx.stroke();
    ctx.save(); ctx.translate(12, -23); ctx.rotate(swinging ? (-0.4 + (1 - p.swing / Core.SWING_TIME) * 2.2) : -0.6);
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(18, 0); ctx.stroke();
    ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.8; rr(14, -8, 12, 16, 3); ctx.fill(); ctx.stroke();
    ctx.restore(); ctx.restore();
    if (p.invuln > 0 && g.phase === 'playing') { ctx.save(); ctx.strokeStyle = 'rgba(186, 230, 253, 0.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(p.x, p.y - 22, 24, now / 300, now / 300 + Math.PI * 1.7); ctx.stroke(); ctx.restore(); }
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color;
      if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fef08a'; ctx.font = `${p.big ? '900 25px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(8, 14, 40, 0.86)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#0e2a5c'); header.addColorStop(1, '#07152e');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.65)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f0f9ff'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('iceclimber.logo'), 26, 23);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.72)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('iceclimber.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('iceclimber.headerVeggies'), { veggies: g.veggies, total: g.totalVeggies }), W - 26, 15);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('iceclimber.headerLives'), { lives: g.lives }), W - 26, 31);
    ctx.fillStyle = '#bae6fd'; ctx.fillText(format(t('iceclimber.headerIce'), { broken: g.broken, total: g.totalBlocks }), W - 26, 47);
    const bw = W - 260, seg = (bw - 8) / g.totalVeggies;
    for (let i = 0; i < g.totalVeggies; i += 1) { ctx.fillStyle = i < g.veggies ? '#4ade80' : 'rgba(186, 230, 253, 0.18)'; rr(26 + i * (seg + 4), HEADER_H - 10, seg, 5, 2.5); ctx.fill(); }
  }
  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 500, height = 78, x = (W - width) / 2, y = 250;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(8, 20, 46, 0.93)'; ctx.fill(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#f0f9ff'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.92)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now); drawPlatforms(); drawSummit(g, now); drawBlocks(g, now); drawEnemies(g, now); drawPlayer(g, now); drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game, left = g.blocks.filter(b => !b.broken).length;
    if (g.phase === 'ready') return t('iceclimber.readyStatus');
    if (g.phase === 'won') return t('iceclimber.wonStatus');
    if (g.phase === 'lost') return t('iceclimber.lostStatus');
    return format(t('iceclimber.playingStatus'), { veggies: g.veggies, total: g.totalVeggies, left, summit: g.veggies >= g.totalVeggies ? t('iceclimber.summitOpen') : t('iceclimber.summitClosed') });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); veggiesEl.textContent = `${g.veggies} / ${g.totalVeggies}`; iceEl.textContent = `${g.broken} / ${g.totalBlocks}`;
    summitEl.textContent = g.veggies >= g.totalVeggies ? t('iceclimber.summitOpen') : t('iceclimber.summitClosed'); bestEl.textContent = state.best === null ? t('iceclimber.bestNone') : format(t('iceclimber.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir(), now = performance.now();
    [leftButton, rightButton, jumpButton, breakButton].forEach((b) => { b.disabled = !playing; });
    leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right');
    jumpButton.classList.toggle('is-active', now < state.jumpActiveUntil); breakButton.classList.toggle('is-active', now < state.breakActiveUntil);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('iceclimber.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') {
      journeyTitle.textContent = t('iceclimber.readyTitle'); journeyText.textContent = t('iceclimber.readyText'); journeyNext.textContent = t('iceclimber.startRun');
      journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return;
    }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('iceclimber.readyTitle'); journeyText.textContent = t('iceclimber.readyText'); journeyNext.textContent = t('iceclimber.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('iceclimber.wonTitle'); journeyText.textContent = format(t('iceclimber.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('iceclimber.playAgain'); }
    else { journeyTitle.textContent = t('iceclimber.lostTitle'); journeyText.textContent = format(t('iceclimber.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('iceclimber.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0.3 + Math.random() * 0.4, maxLife: 0.7, color, size: 1.7 + Math.random() * 2.5, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 84, W - 84), y: clamp(y, HEADER_H + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'jump') burst(event.x, event.y - 2, 'rgba(224, 242, 254, 0.9)', 7, 65);
      else if (event.type === 'hammer') { burst(event.x, event.y, 'rgba(224, 242, 254, 0.75)', 5, 70); ring(event.x, event.y, 'rgba(224, 242, 254, ALPHA)', 0.2); }
      else if (event.type === 'breakBlock') {
        burst(event.x, event.y, '#bae6fd', 22, 190, true); burst(event.x, event.y, '#f8fafc', 12, 140); ring(event.x, event.y, 'rgba(125, 211, 252, ALPHA)', 0.48);
        if (event.veg) { popup(event.x, event.y - 28, `${t('iceclimber.veggiePopup')} +${event.points}`, '#bbf7d0', true, 1.05); state.flashUntil = now + 110; state.flashColor = 'rgba(134, 239, 172, 0.16)'; }
        else popup(event.x, event.y - 24, `+${event.points}`, '#bae6fd', false, 0.85);
        state.shakeUntil = Math.max(state.shakeUntil, now + 90);
      }
      else if (event.type === 'summitLocked') { burst(event.x, event.y, '#cbd5e1', 10, 80); popup(event.x, event.y - 36, format(t('iceclimber.summitLockedPopup'), { found: event.found, total: event.total }), '#e0f2fe', true, 1.1); }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 24, 200); burst(event.x, event.y, '#bae6fd', 12, 140); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55);
        popup(event.x, event.y - 26, t('iceclimber.hitPopup'), '#fda4af', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300;
      }
      else if (event.type === 'respawn') ring(event.x, event.y - 20, 'rgba(186, 230, 253, ALPHA)', 0.55);
      else if (event.type === 'exit') { burst(event.x, event.y, '#bbf7d0', 34, 230, true); burst(event.x, event.y, '#fde047', 22, 200); ring(event.x, event.y, 'rgba(134, 239, 172, ALPHA)', 0.75); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 320, '#fde047', 46, 250, true); burst(W / 2, 320, '#4ade80', 24, 200); state.banner = { title: t('iceclimber.wonBanner'), sub: format(t('iceclimber.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 }; }
        else { state.banner = { title: t('iceclimber.lostBanner'), sub: format(t('iceclimber.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; pointerSteer.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; if (state.game) Core.setMove(state.game, null); }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function pressJump() { if (state.game.phase !== 'playing') return; state.jumpActiveUntil = performance.now() + 150; Core.jump(state.game); updateButtonStates(); }
  function pressBreak() { if (state.game.phase !== 'playing') return; state.breakActiveUntil = performance.now() + 170; const ev = Core.swing(state.game); if (ev.length) handleEvents(ev); updateButtonStates(); }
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
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.jumpActiveUntil = 0; state.breakActiveUntil = 0;
    state.banner = { title: t('iceclimber.bannerTitle'), sub: t('iceclimber.bannerSub'), until: performance.now() + 1250 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return; }
    if (isJumpKey(raw)) { if (target && target.closest && target.closest('button, a') && key === ' ') return; event.preventDefault(); if (!event.repeat) pressJump(); return; }
    if (isBreakKey(raw)) { event.preventDefault(); if (!event.repeat) pressBreak(); }
  });
  document.addEventListener('keyup', (event) => { const dir = dirFromKey(event.key); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); syncMove(); } });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindMove(btn, dir) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerSteer.set(event.pointerId, dir); syncMove(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) syncMove(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseSteer = dir; state.pulseUntil = performance.now() + 190; syncMove(); updateButtonStates(); } });
  }
  bindMove(leftButton, 'left'); bindMove(rightButton, 'right');
  function bindAction(btn, fn) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase !== 'playing') return; fn(); canvas.focus({ preventScroll: true }); });
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') fn(); });
  }
  bindAction(jumpButton, pressJump); bindAction(breakButton, pressBreak);
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.IceClimberGame = { getState: () => state.game, getBest: () => state.best };
})();
