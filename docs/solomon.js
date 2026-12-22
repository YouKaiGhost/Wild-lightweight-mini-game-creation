(function () {
  const Core = window.SolomonCore;
  if (!Core) return;
  const canvas = document.getElementById('solomon-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('solomon-journey'), journeyTitle = $('solomon-journey-title'), journeyText = $('solomon-journey-text'), journeyNext = $('solomon-journey-next');
  const logEl = $('solomon-log'), statusDot = $('solomon-status-dot'), statusText = $('solomon-status-text');
  const scoreEl = $('solomon-score'), livesEl = $('solomon-lives'), roomEl = $('solomon-room'), gemsEl = $('solomon-gems'), blocksEl = $('solomon-blocks'), bestEl = $('solomon-best');
  const newButton = $('solomon-new'), leftButton = $('solomon-left'), rightButton = $('solomon-right'), jumpButton = $('solomon-jump'), makeButton = $('solomon-make'), breakButton = $('solomon-break');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, OX = Core.OX, OY = Core.OY, T = Core.T, COLS = Core.COLS, ROWS = Core.ROWS, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-solomon-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, jumpActiveUntil: 0, makeActiveUntil: 0, breakActiveUntil: 0, blockFlash: null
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
  function isMakeKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === 'x' || k === 'c' || k === 'k'; }
  function isBreakKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === 'z' || k === 'v' || k === 'b' || k === 'ArrowDown' || k === 's'; }

  function drawTempleBack(now, g) {
    const tints = g.room === 1 ? ['#1b123f', '#120b2d', '#080616'] : g.room === 2 ? ['#0f2a3f', '#0a1c2c', '#060e17'] : ['#2e1741', '#1d0f2c', '#0c0715'];
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H); bg.addColorStop(0, tints[0]); bg.addColorStop(0.55, tints[1]); bg.addColorStop(1, tints[2]); ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // distant starfield and arcane circles
    for (let i = 0; i < 34; i += 1) { const sx = (i * 173 + 19) % W, sy = HEADER_H + 18 + ((i * 97) % 500), tw = 0.2 + 0.45 * Math.abs(Math.sin(now / 900 + i)); ctx.fillStyle = `rgba(196, 181, 253, ${tw.toFixed(2)})`; ctx.beginPath(); ctx.arc(sx, sy, 1 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.1)'; ctx.lineWidth = 2;
    for (const [cx, cy, r] of [[95, 380, 90], [628, 300, 110], [360, 560, 150]]) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, r * 0.64, 0, Math.PI * 2); ctx.stroke(); }
    // side pillars with runes
    for (const px of [30, 690]) { ctx.fillStyle = 'rgba(30, 20, 70, 0.7)'; ctx.fillRect(px - 12, HEADER_H + 20, 24, H - HEADER_H - 40); ctx.fillStyle = 'rgba(167, 139, 250, 0.16)'; for (let y = HEADER_H + 40; y < H - 40; y += 46) { ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(px + 6, y + 9); ctx.lineTo(px, y + 18); ctx.lineTo(px - 6, y + 9); ctx.closePath(); ctx.fill(); } }
    // drifting motes
    for (let i = 0; i < 26; i += 1) { const mx = ((i * 149 + now / 140 * (0.3 + (i % 4) * 0.15)) % W), my = HEADER_H + ((i * 79 + now / 180 * (0.4 + (i % 3) * 0.2)) % (H - HEADER_H - 20)); ctx.fillStyle = `rgba(196, 181, 253, ${(0.1 + 0.22 * Math.abs(Math.sin(now / 700 + i))).toFixed(2)})`; ctx.beginPath(); ctx.arc(mx, my, 1.2 + (i % 2), 0, Math.PI * 2); ctx.fill(); }
  }

  function drawFrame() {
    const fx = OX - 10, fy = OY - 10, fw = COLS * T + 20, fh = ROWS * T + 20;
    ctx.save(); ctx.fillStyle = 'rgba(5, 3, 18, 0.58)'; rr(fx, fy, fw, fh, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.65)'; ctx.lineWidth = 3; rr(fx, fy, fw, fh, 14); ctx.stroke();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)'; ctx.lineWidth = 1.5; rr(fx + 4, fy + 4, fw - 8, fh - 8, 11); ctx.stroke();
    // grid corner studs
    for (const [cx, cy] of [[fx, fy], [fx + fw, fy], [fx, fy + fh], [fx + fw, fy + fh]]) { ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  function drawTiles(g, now) {
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const ch = g.grid[r][c], x = OX + c * T, y = OY + r * T;
        if (ch === '#') {
          const gd = ctx.createLinearGradient(0, y, 0, y + T); gd.addColorStop(0, '#5865a8'); gd.addColorStop(0.22, '#3b468a'); gd.addColorStop(1, '#1b2052');
          ctx.fillStyle = gd; rr(x + 0.5, y + 0.5, T - 1, T - 1, 5); ctx.fill();
          ctx.fillStyle = 'rgba(224, 231, 255, 0.28)'; rr(x + 4, y + 3, T - 8, 3, 1.5); ctx.fill();
          ctx.fillStyle = 'rgba(8, 10, 34, 0.42)'; rr(x + 4, y + T - 7, T - 8, 3, 1.5); ctx.fill();
          ctx.strokeStyle = 'rgba(15, 18, 52, 0.55)'; ctx.lineWidth = 1.4; rr(x + 0.5, y + 0.5, T - 1, T - 1, 5); ctx.stroke();
          if ((r + c) % 4 === 0) { ctx.fillStyle = 'rgba(253, 224, 71, 0.18)'; ctx.beginPath(); ctx.moveTo(x + 20, y + 11); ctx.lineTo(x + 27, y + 20); ctx.lineTo(x + 20, y + 29); ctx.lineTo(x + 13, y + 20); ctx.closePath(); ctx.fill(); }
        } else if (ch === 'M') {
          const pulse = 0.72 + 0.28 * Math.abs(Math.sin(now / 240 + c * 0.7));
          ctx.save(); ctx.shadowColor = '#fde047'; ctx.shadowBlur = 12;
          const mg = ctx.createLinearGradient(0, y, 0, y + T); mg.addColorStop(0, '#fef9c3'); mg.addColorStop(0.45, '#fbbf24'); mg.addColorStop(1, '#b45309');
          ctx.fillStyle = mg; rr(x + 3, y + 3, T - 6, T - 6, 7); ctx.fill(); ctx.restore();
          ctx.globalAlpha = 0.6 + 0.4 * pulse; ctx.strokeStyle = '#fefce8'; ctx.lineWidth = 2; rr(x + 3, y + 3, T - 6, T - 6, 7); ctx.stroke();
          ctx.strokeStyle = 'rgba(120, 53, 15, 0.75)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x + 12, y + 20); ctx.lineTo(x + 20, y + 11); ctx.lineTo(x + 28, y + 20); ctx.lineTo(x + 20, y + 29); ctx.closePath(); ctx.stroke(); ctx.globalAlpha = 1;
        } else if (ch === 'K') {
          const bob = Math.sin(now / 260 + c) * 2.5, kx = x + 20, ky = y + 20 + bob;
          const glow = ctx.createRadialGradient(kx, ky, 2, kx, ky, 25); glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)'); glow.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(kx, ky, 25, 0, Math.PI * 2); ctx.fill();
          ctx.save(); ctx.translate(kx, ky); ctx.rotate(-0.45 + Math.sin(now / 500) * 0.1); ctx.shadowColor = '#fde047'; ctx.shadowBlur = 8;
          ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(-7, 0, 6, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#fde047'; rr(-2, -2, 17, 4, 2); ctx.fill(); rr(8, 2, 3.5, 6, 1.4); ctx.fill(); rr(13, 2, 3.5, 5, 1.4); ctx.fill(); ctx.restore();
        } else if (ch === 'G') {
          const bob = Math.sin(now / 230 + c * 1.4) * 2.5, gx = x + 20, gy = y + 20 + bob;
          const glow = ctx.createRadialGradient(gx, gy, 2, gx, gy, 23); glow.addColorStop(0, 'rgba(52, 211, 153, 0.5)'); glow.addColorStop(1, 'rgba(52, 211, 153, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(gx, gy, 23, 0, Math.PI * 2); ctx.fill();
          ctx.save(); ctx.translate(gx, gy); ctx.rotate(now / 1000); ctx.shadowColor = '#34d399'; ctx.shadowBlur = 8;
          const gg = ctx.createLinearGradient(-10, -12, 10, 12); gg.addColorStop(0, '#a7f3d0'); gg.addColorStop(0.5, '#10b981'); gg.addColorStop(1, '#047857'); ctx.fillStyle = gg; ctx.strokeStyle = '#ecfdf5'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(11, -3); ctx.lineTo(0, 13); ctx.lineTo(-11, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'; ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(4, -3); ctx.lineTo(0, 4); ctx.lineTo(-4, -3); ctx.closePath(); ctx.fill(); ctx.restore();
        } else if (ch === 'E') {
          const open = g.hasKey;
          ctx.save(); ctx.translate(x + 20, y + 38);
          const glow = ctx.createRadialGradient(0, -18, 2, 0, -18, 42); glow.addColorStop(0, open ? 'rgba(103, 232, 249, 0.55)' : 'rgba(253, 224, 71, 0.18)'); glow.addColorStop(1, open ? 'rgba(103, 232, 249, 0)' : 'rgba(253, 224, 71, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -18, 42, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#c4b5fd'; rr(-17, -40, 34, 6, 2.5); ctx.fill(); rr(-17, -36, 5, 36, 2); ctx.fill(); rr(12, -36, 5, 36, 2); ctx.fill();
          if (open) { const portal = ctx.createLinearGradient(0, -34, 0, 0); portal.addColorStop(0, `rgba(240, 253, 250, ${0.75 + 0.2 * Math.sin(now / 210)})`); portal.addColorStop(0.55, '#38bdf8'); portal.addColorStop(1, '#0e7490'); ctx.fillStyle = portal; rr(-12, -34, 24, 34, 3); ctx.fill(); ctx.strokeStyle = 'rgba(224, 242, 254, 0.8)'; ctx.lineWidth = 1.6; rr(-12, -34, 24, 34, 3); ctx.stroke(); }
          else { ctx.fillStyle = '#2a1a4d'; rr(-12, -34, 24, 34, 3); ctx.fill(); ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -20, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-1.6, -20, 3.2, 9); }
          ctx.restore();
        }
      }
    }
  }

  function drawEnemies(g, now) {
    for (const e of g.enemies) {
      const bob = Math.sin(now / 140 + e.id) * 2.5, cx = e.x, cy = e.y - 18 + bob, col = e.id % 2 ? '#fb7185' : '#c084fc';
      ctx.save(); ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(5, 3, 20, 0.35)'; ctx.beginPath(); ctx.ellipse(0, 18 - bob, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 25); glow.addColorStop(0, e.id % 2 ? 'rgba(251, 113, 133, 0.4)' : 'rgba(192, 132, 252, 0.4)'); glow.addColorStop(1, 'rgba(251, 113, 133, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.fill();
      const bg = ctx.createRadialGradient(-4, -5, 2, 0, 0, 17); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.3, col); bg.addColorStop(1, '#4c1d95');
      ctx.fillStyle = bg; ctx.strokeStyle = 'rgba(15, 10, 40, 0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // flame tuft
      const flick = Math.sin(now / 70 + e.id) * 3; ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.moveTo(-6, -13); ctx.quadraticCurveTo(-9 + flick, -25, 0, -31 - flick); ctx.quadraticCurveTo(9 + flick, -23, 6, -13); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.moveTo(-2, -14); ctx.quadraticCurveTo(-2 + flick, -21, 1, -24); ctx.quadraticCurveTo(4, -19, 3, -14); ctx.closePath(); ctx.fill();
      // eyes
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-5, -2, 4, 0, Math.PI * 2); ctx.arc(5, -2, 4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1e1b4b'; const look = e.dir >= 0 ? 1.4 : -1.4; ctx.beginPath(); ctx.arc(-5 + look, -2, 1.9, 0, Math.PI * 2); ctx.arc(5 + look, -2, 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#312e81'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 5, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.restore();
    }
  }

  function drawPlayer(g, now) {
    const p = g.player;
    if (g.phase === 'playing' && p.invuln > 0 && Math.floor(now / 65) % 2 === 0) return;
    const facing = p.facing >= 0 ? 1 : -1, air = !p.grounded, run = Math.abs(p.vx) > 20 && p.grounded, bob = air ? 0 : Math.abs(Math.sin(now / 95)) * (run ? 2.5 : 1);
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(5, 3, 20, 0.35)'; ctx.beginPath(); ctx.ellipse(0, 2, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, -bob); ctx.scale(facing, 1);
    // robe
    const step = run ? Math.sin(now / 70) * 3.5 : 0;
    const robe = ctx.createLinearGradient(0, -31, 0, -1); robe.addColorStop(0, '#5eead4'); robe.addColorStop(0.55, '#0d9488'); robe.addColorStop(1, '#134e4a');
    ctx.fillStyle = robe; ctx.strokeStyle = '#083344'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-8, -31); ctx.lineTo(8, -31); ctx.lineTo(13 + step, -2); ctx.lineTo(-13 + step, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.fillRect(-10 + step * 0.6, -8, 20, 3); ctx.beginPath(); ctx.arc(0, -23, 2.4, 0, Math.PI * 2); ctx.fill();
    // boots
    ctx.fillStyle = '#164e63'; rr(-10 + step, -4, 9, 5, 2); ctx.fill(); rr(1 + step, -4, 9, 5, 2); ctx.fill();
    // arm + star wand
    ctx.strokeStyle = '#fcd34d'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(6, -27); ctx.lineTo(17, -23); ctx.stroke();
    ctx.save(); ctx.translate(21, -23); ctx.rotate(now / 600); ctx.fillStyle = '#fef08a'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.3; ctx.beginPath(); for (let i = 0; i < 10; i += 1) { const r = i % 2 === 0 ? 7.5 : 3.4, a = (i * Math.PI) / 5 - Math.PI / 2; const sx = Math.cos(a) * r, sy = Math.sin(a) * r; if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    // head
    ctx.fillStyle = '#f5cfa0'; ctx.strokeStyle = '#7c4a1e'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, -38, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(3.5, -39, 1.7, 0, Math.PI * 2); ctx.fill();
    // pointed wizard hat
    ctx.fillStyle = '#7c3aed'; ctx.beginPath(); ctx.moveTo(-11, -44); ctx.quadraticCurveTo(-2, -52, 3, -62); ctx.quadraticCurveTo(6, -50, 11, -44); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a78bfa'; ctx.beginPath(); ctx.ellipse(0, -44, 13, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(2, -53, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (p.invuln > 0 && g.phase === 'playing') { ctx.save(); ctx.strokeStyle = 'rgba(167, 243, 208, 0.75)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(p.x, p.y - 20, 23, now / 300, now / 300 + Math.PI * 1.7); ctx.stroke(); ctx.restore(); }
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color;
      if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fef08a'; ctx.font = `${p.big ? '900 25px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(8, 5, 30, 0.88)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#3b1b73'); header.addColorStop(1, '#1b0c3b');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.65)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5f3ff'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('solomon.logo'), 26, 23);
    ctx.fillStyle = 'rgba(221, 214, 254, 0.72)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('solomon.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('solomon.headerRoom'), { room: g.room, max: g.maxRooms }), W - 26, 15);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('solomon.headerLives'), { lives: g.lives }), W - 26, 31);
    ctx.fillStyle = '#86efac'; ctx.fillText(format(t('solomon.headerGems'), { gems: g.gems, total: g.totalGems }), W - 26, 47);
    const bw = W - 270, seg = (bw - 8) / g.maxRooms;
    for (let i = 0; i < g.maxRooms; i += 1) { ctx.fillStyle = i < g.room ? '#a78bfa' : 'rgba(221, 214, 254, 0.18)'; rr(26 + i * (seg + 4), HEADER_H - 10, seg, 5, 2.5); ctx.fill(); }
  }
  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 520, height = 78, x = (W - width) / 2, y = 250;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(17, 9, 46, 0.93)'; ctx.fill(); ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(221, 214, 254, 0.92)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawTempleBack(now, g); drawFrame(); drawTiles(g, now); drawEnemies(g, now); drawPlayer(g, now); drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('solomon.readyStatus');
    if (g.phase === 'won') return t('solomon.wonStatus');
    if (g.phase === 'lost') return t('solomon.lostStatus');
    return format(t('solomon.playingStatus'), { room: g.room, max: g.maxRooms, key: g.hasKey ? t('solomon.keyYes') : t('solomon.keyNo'), gems: g.gems, total: g.totalGems });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); roomEl.textContent = `${g.room} / ${g.maxRooms}`; gemsEl.textContent = `${g.gems} / ${g.totalGems}`; blocksEl.textContent = `${g.blocks.length} / ${Core.MAX_BLOCKS}`;
    bestEl.textContent = state.best === null ? t('solomon.bestNone') : format(t('solomon.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir(), now = performance.now();
    [leftButton, rightButton, jumpButton, makeButton, breakButton].forEach((b) => { b.disabled = !playing; });
    leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right');
    jumpButton.classList.toggle('is-active', now < state.jumpActiveUntil); makeButton.classList.toggle('is-active', now < state.makeActiveUntil); breakButton.classList.toggle('is-active', now < state.breakActiveUntil);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('solomon.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') {
      journeyTitle.textContent = t('solomon.readyTitle'); journeyText.textContent = t('solomon.readyText'); journeyNext.textContent = t('solomon.startRun');
      journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return;
    }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('solomon.readyTitle'); journeyText.textContent = t('solomon.readyText'); journeyNext.textContent = t('solomon.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('solomon.wonTitle'); journeyText.textContent = format(t('solomon.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('solomon.playAgain'); }
    else { journeyTitle.textContent = t('solomon.lostTitle'); journeyText.textContent = format(t('solomon.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('solomon.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0.3 + Math.random() * 0.4, maxLife: 0.7, color, size: 1.7 + Math.random() * 2.5, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 80, W - 80), y: clamp(y, HEADER_H + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'jump') burst(event.x, event.y - 2, 'rgba(167, 243, 208, 0.8)', 6, 60);
      else if (event.type === 'blockCreate') { const cx = event.x + T / 2, cy = event.y + T / 2; burst(cx, cy, '#fde047', 14, 150, true); ring(cx, cy, 'rgba(253, 224, 71, ALPHA)', 0.4); state.blockFlash = { col: event.col, row: event.row, until: now + 180 }; }
      else if (event.type === 'blockErase') { const cx = event.x + T / 2, cy = event.y + T / 2; burst(cx, cy, '#c4b5fd', 14, 150, true); ring(cx, cy, 'rgba(167, 139, 250, ALPHA)', 0.4); }
      else if (event.type === 'blockFade') { const cx = event.x + T / 2, cy = event.y + T / 2; burst(cx, cy, '#fbbf24', 10, 100); }
      else if (event.type === 'collect') {
        if (event.kind === 'key') { burst(event.x, event.y, '#fde047', 22, 190, true); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.55); popup(event.x, event.y - 24, `${t('solomon.keyPopup')} +${event.points}`, '#fef08a', true, 1.05); }
        else { burst(event.x, event.y, '#34d399', 18, 170, true); ring(event.x, event.y, 'rgba(52, 211, 153, ALPHA)', 0.45); popup(event.x, event.y - 24, `+${event.points}`, '#a7f3d0', false, 0.9); }
        state.flashUntil = now + 100; state.flashColor = 'rgba(253, 224, 71, 0.14)';
      }
      else if (event.type === 'exitLocked') { burst(event.x, event.y, '#fbbf24', 10, 90); popup(event.x, event.y - 22, t('solomon.lockedPopup'), '#fde68a', true, 1); }
      else if (event.type === 'roomClear') { burst(W / 2, 320, '#fde047', 26, 220, true); if (event.nextRoom) popup(W / 2, 220, format(t('solomon.roomClearPopup'), { room: event.room, bonus: event.bonus }), '#fef08a', true, 1.2); }
      else if (event.type === 'roomStart') { state.banner = { title: format(t('solomon.roomBanner'), { room: event.room }), sub: t('solomon.roomBannerSub'), until: now + 1350 }; state.logLang = null; state.logLength = -1; renderLog(); }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 24, 200); burst(event.x, event.y, '#c4b5fd', 12, 140); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55);
        popup(event.x, event.y - 28, t('solomon.hitPopup'), '#fda4af', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300;
      }
      else if (event.type === 'respawn') ring(event.x, event.y - 20, 'rgba(253, 224, 71, ALPHA)', 0.55);
      else if (event.type === 'exit') { burst(event.x, event.y, '#67e8f9', 34, 230, true); burst(event.x, event.y, '#fde047', 22, 200); ring(event.x, event.y, 'rgba(103, 232, 249, ALPHA)', 0.75); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 320, '#fde047', 46, 250, true); burst(W / 2, 320, '#a78bfa', 24, 200); state.banner = { title: t('solomon.wonBanner'), sub: format(t('solomon.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 }; }
        else { state.banner = { title: t('solomon.lostBanner'), sub: format(t('solomon.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; pointerSteer.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; if (state.game) Core.setMove(state.game, null); }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function pressJump() { if (state.game.phase !== 'playing') return; state.jumpActiveUntil = performance.now() + 150; Core.jump(state.game); updateButtonStates(); }
  function pressMake() { if (state.game.phase !== 'playing') return; state.makeActiveUntil = performance.now() + 160; const ev = Core.makeBlock(state.game); if (ev.length) handleEvents(ev); updateButtonStates(); }
  function pressBreak() { if (state.game.phase !== 'playing') return; state.breakActiveUntil = performance.now() + 160; const ev = Core.breakBlock(state.game); if (ev.length) handleEvents(ev); updateButtonStates(); }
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
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.jumpActiveUntil = 0; state.makeActiveUntil = 0; state.breakActiveUntil = 0;
    state.banner = { title: t('solomon.bannerTitle'), sub: t('solomon.bannerSub'), until: performance.now() + 1250 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return; }
    if (isJumpKey(raw)) { if (target && target.closest && target.closest('button, a') && key === ' ') return; event.preventDefault(); if (!event.repeat) pressJump(); return; }
    if (isMakeKey(raw)) { event.preventDefault(); if (!event.repeat) pressMake(); return; }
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
  bindAction(jumpButton, pressJump); bindAction(makeButton, pressMake); bindAction(breakButton, pressBreak);
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.SolomonGame = { getState: () => state.game, getBest: () => state.best };
})();
