(function () {
  const Core = window.MontezumaCore;
  if (!Core) return;
  const canvas = document.getElementById('montezuma-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('montezuma-journey'), journeyTitle = $('montezuma-journey-title'), journeyText = $('montezuma-journey-text'), journeyNext = $('montezuma-journey-next');
  const logEl = $('montezuma-log'), statusDot = $('montezuma-status-dot'), statusText = $('montezuma-status-text');
  const scoreEl = $('montezuma-score'), livesEl = $('montezuma-lives'), roomEl = $('montezuma-room'), gemsEl = $('montezuma-gems'), keyEl = $('montezuma-key-state'), bestEl = $('montezuma-best');
  const newButton = $('montezuma-new'), leftButton = $('montezuma-left'), rightButton = $('montezuma-right'), jumpButton = $('montezuma-jump');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-montezuma-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, jumpActiveUntil: 0, roomTint: 0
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

  function drawChamberBack(now, g) {
    const tint = g.room === 1 ? ['#3b2618', '#2a1a11', '#140c08'] : g.room === 2 ? ['#1e2c33', '#142027', '#091014'] : ['#33203a', '#231528', '#100914'];
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H); bg.addColorStop(0, tint[0]); bg.addColorStop(0.55, tint[1]); bg.addColorStop(1, tint[2]);
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // stone block wall
    ctx.strokeStyle = 'rgba(255, 221, 166, 0.07)'; ctx.lineWidth = 1.5;
    for (let row = 0; row < 9; row += 1) {
      const y = HEADER_H + 30 + row * 62, off = (row % 2) * 46;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      for (let x = off; x < W; x += 92) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 62); ctx.stroke(); }
    }
    // pyramid carvings
    ctx.fillStyle = 'rgba(255, 205, 120, 0.06)';
    for (const [px, pw, ph] of [[110, 180, 300], [360, 240, 380], [610, 170, 280]]) {
      ctx.beginPath(); ctx.moveTo(px, H - 48); ctx.lineTo(px + pw / 2, H - 48 - ph); ctx.lineTo(px + pw, H - 48); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 205, 120, 0.12)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, H - 48); ctx.lineTo(px + pw / 2, H - 48 - ph); ctx.lineTo(px + pw, H - 48); ctx.stroke();
    }
    // torches
    for (const tx of [54, 666]) {
      const ty = 150, flick = Math.sin(now / 75 + tx) * 4 + Math.sin(now / 130 + tx * 2) * 2;
      const glow = ctx.createRadialGradient(tx, ty, 4, tx, ty, 110); glow.addColorStop(0, 'rgba(251, 146, 60, 0.3)'); glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(tx, ty, 110, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5b3a22'; rr(tx - 4, ty + 8, 8, 30, 3); ctx.fill();
      ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(tx, ty - 28 - flick); ctx.quadraticCurveTo(tx + 14, ty - 4, tx, ty + 8); ctx.quadraticCurveTo(tx - 14, ty - 4, tx, ty - 28 - flick); ctx.fill();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.moveTo(tx, ty - 16 - flick * 0.5); ctx.quadraticCurveTo(tx + 7, ty - 2, tx, ty + 5); ctx.quadraticCurveTo(tx - 7, ty - 2, tx, ty - 16 - flick * 0.5); ctx.fill();
    }
    // drifting sandstone dust
    for (let i = 0; i < 24; i += 1) {
      const dx = ((i * 157 + now / 130 * (0.3 + (i % 4) * 0.2)) % (W + 20)) - 10, dy = HEADER_H + ((i * 83 + now / 180 * (0.4 + (i % 3) * 0.2)) % (H - HEADER_H - 20));
      ctx.fillStyle = `rgba(254, 215, 170, ${(0.08 + 0.16 * Math.abs(Math.sin(now / 800 + i))).toFixed(2)})`; ctx.beginPath(); ctx.arc(dx, dy, 1 + (i % 2) * 0.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawPlatforms(def) {
    for (const pl of def.platforms) {
      const x = pl.x, y = pl.y, w = pl.w, h = pl.ground ? 40 : 22;
      if (!pl.ground) { ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + 30, w * 0.4, 9, 0, 0, Math.PI * 2); ctx.fill(); }
      const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#d6a25e'); g.addColorStop(0.25, '#a56b36'); g.addColorStop(1, '#4a2a16');
      ctx.fillStyle = g; rr(x, y, w, h, pl.ground ? 0 : 8); ctx.fill();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.55)'; rr(x + 3, y, w - 6, 4, 2); ctx.fill();
      ctx.fillStyle = 'rgba(30, 15, 6, 0.35)'; rr(x + 6, y + 10, w - 18, 3, 1.5); ctx.fill();
      for (let i = 0; i < Math.max(1, Math.floor(w / 90)); i += 1) {
        const bx = x + 28 + i * 76;
        ctx.strokeStyle = 'rgba(90, 48, 20, 0.5)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(bx, y + 7); ctx.lineTo(bx + 5, y + 14); ctx.lineTo(bx - 3, y + h - 2); ctx.stroke();
      }
      // gold glyph studs
      for (let sx = x + 16; sx < x + w - 8; sx += 46) { ctx.fillStyle = 'rgba(253, 224, 71, 0.45)'; ctx.beginPath(); ctx.arc(sx, y + 6, 2, 0, Math.PI * 2); ctx.fill(); }
    }
  }

  function drawExit(g, now) {
    const ex = g.exit.x, ey = g.exit.y, open = g.hasKey;
    ctx.save(); ctx.translate(ex, ey);
    const glow = ctx.createRadialGradient(0, -32, 4, 0, -32, 64);
    glow.addColorStop(0, open ? 'rgba(103, 232, 249, 0.55)' : 'rgba(251, 191, 36, 0.18)'); glow.addColorStop(1, open ? 'rgba(103, 232, 249, 0)' : 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -32, 64, 0, Math.PI * 2); ctx.fill();
    // lintel + pillars
    ctx.fillStyle = '#d6a25e'; rr(-36, -66, 72, 12, 4); ctx.fill(); rr(-34, -56, 10, 56, 3); ctx.fill(); rr(24, -56, 10, 56, 3); ctx.fill();
    ctx.fillStyle = 'rgba(74, 42, 22, 0.7)'; rr(-28, -54, 56, 54, 6); ctx.fill();
    if (open) {
      const portal = ctx.createLinearGradient(0, -54, 0, 0); portal.addColorStop(0, `rgba(240, 253, 250, ${0.75 + 0.2 * Math.sin(now / 200)})`); portal.addColorStop(0.5, '#38bdf8'); portal.addColorStop(1, '#0e7490');
      ctx.fillStyle = portal; rr(-24, -50, 48, 50, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.8)'; ctx.lineWidth = 2; rr(-24, -50, 48, 50, 4); ctx.stroke();
      for (let i = 0; i < 3; i += 1) { const sy = -46 + ((now / 90 + i * 18) % 44); ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'; ctx.fillRect(-16 + i * 13, sy, 2, 7); }
    } else {
      ctx.fillStyle = '#3f2412'; rr(-24, -50, 48, 50, 4); ctx.fill();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -29, 7, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-2, -29, 4, 13);
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, -30, 16, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    }
    // glyphs on pillars
    ctx.fillStyle = 'rgba(74, 42, 22, 0.65)'; for (const px of [-29, 29]) { for (let i = 0; i < 3; i += 1) ctx.fillRect(px - 2, -48 + i * 14, 4, 6); }
    ctx.restore();
  }

  function drawItems(g, now) {
    for (const it of g.items) {
      if (it.taken) continue;
      const bob = Math.sin(now / 250 + it.x) * 3, x = it.x, y = it.y + bob;
      ctx.save(); ctx.translate(x, y);
      if (it.kind === 'key') {
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 26); glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)'); glow.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
        ctx.rotate(-0.45 + Math.sin(now / 500) * 0.12); ctx.shadowColor = '#fde047'; ctx.shadowBlur = 10;
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(-8, 0, 7, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#fde047'; rr(-3, -2.5, 22, 5, 2.5); ctx.fill(); rr(11, 2, 4, 8, 1.6); ctx.fill(); rr(17, 2, 4, 6, 1.6); ctx.fill();
        ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'; ctx.beginPath(); ctx.arc(-10, -3, 2, 0, Math.PI * 2); ctx.fill();
      } else {
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 24); glow.addColorStop(0, 'rgba(52, 211, 153, 0.5)'); glow.addColorStop(1, 'rgba(52, 211, 153, 0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();
        ctx.rotate(now / 900 + it.x); ctx.shadowColor = '#34d399'; ctx.shadowBlur = 10;
        const gg = ctx.createLinearGradient(-10, -12, 10, 12); gg.addColorStop(0, '#a7f3d0'); gg.addColorStop(0.5, '#10b981'); gg.addColorStop(1, '#047857');
        ctx.fillStyle = gg; ctx.strokeStyle = '#ecfdf5'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(11, -3); ctx.lineTo(0, 14); ctx.lineTo(-11, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(4, -3); ctx.lineTo(0, 4); ctx.lineTo(-4, -3); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
      }
      ctx.restore();
    }
  }

  function drawSpikes(g) {
    for (const sp of g.spikes) {
      ctx.save(); ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.5;
      for (let x = sp.x, i = 0; x < sp.x + sp.w - 2; x += 16, i += 1) {
        const base = sp.y - 2, tip = sp.y - 22;
        ctx.fillStyle = i % 2 ? '#cbd5e1' : '#94a3b8';
        ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x + 8, tip); ctx.lineTo(x + 16, base); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.moveTo(x + 8, tip + 3); ctx.lineTo(x + 5, base - 3); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawSkulls(g, now) {
    for (const sk of g.skulls) {
      const cy = sk.y - 16, spin = (now / 1000) * 7 * (sk.dir >= 0 ? 1 : -1), bob = Math.sin(now / 120 + sk.x) * 1.5;
      // dust trail
      for (let i = 1; i <= 3; i += 1) { ctx.fillStyle = `rgba(254, 215, 170, ${0.18 - i * 0.04})`; ctx.beginPath(); ctx.arc(sk.x - sk.dir * (16 + i * 9), sk.y - 4, 6 - i, 0, Math.PI * 2); ctx.fill(); }
      ctx.save(); ctx.translate(sk.x, cy + bob);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'; ctx.beginPath(); ctx.ellipse(0, 17 - bob, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.rotate(spin * 0.35);
      const sg = ctx.createRadialGradient(-5, -6, 2, 0, 0, 18); sg.addColorStop(0, '#fffdf5'); sg.addColorStop(0.65, '#e7d7b8'); sg.addColorStop(1, '#9b7c52');
      ctx.fillStyle = sg; ctx.strokeStyle = '#5b4227'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // eye sockets and nose
      ctx.fillStyle = '#2a1a0c'; ctx.beginPath(); ctx.ellipse(-5.5, -2, 4.2, 5, 0, 0, Math.PI * 2); ctx.ellipse(5.5, -2, 4.2, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(-3.5, 9); ctx.lineTo(3.5, 9); ctx.closePath(); ctx.fill();
      // teeth
      ctx.strokeStyle = '#5b4227'; ctx.lineWidth = 2; for (let i = -2; i <= 2; i += 1) { ctx.beginPath(); ctx.moveTo(i * 4.5, 11); ctx.lineTo(i * 4.5, 16); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'; ctx.beginPath(); ctx.arc(-6, -9, 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawPlayer(g, now) {
    const p = g.player;
    if (g.phase === 'playing' && p.invuln > 0 && Math.floor(now / 65) % 2 === 0) return;
    const facing = p.facing >= 0 ? 1 : -1, air = !p.grounded, run = Math.abs(p.vx) > 20 && p.grounded;
    const bob = air ? 0 : Math.abs(Math.sin(now / 95)) * (run ? 3 : 1);
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'; ctx.beginPath(); ctx.ellipse(0, 2, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, -bob); ctx.scale(facing, 1);
    // legs
    const step = run ? Math.sin(now / 70) * 4 : 0;
    ctx.strokeStyle = '#7c5a36'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-4, -18); ctx.lineTo(-5 + step, -3); ctx.moveTo(4, -18); ctx.lineTo(5 - step, -3); ctx.stroke();
    ctx.fillStyle = '#3f2a16'; rr(-10 + step, -5, 10, 5, 2); ctx.fill(); rr(0 - step, -5, 10, 5, 2); ctx.fill();
    // backpack
    ctx.fillStyle = '#6b4423'; rr(-16, -36, 8, 17, 3); ctx.fill(); ctx.fillStyle = '#a16207'; rr(-15, -32, 5, 5, 1.5); ctx.fill();
    // khaki shirt
    const shirt = ctx.createLinearGradient(0, -37, 0, -17); shirt.addColorStop(0, '#e7c98f'); shirt.addColorStop(1, '#b68a4b');
    ctx.fillStyle = shirt; ctx.strokeStyle = '#5b3a1c'; ctx.lineWidth = 1.8; rr(-10, -37, 20, 21, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5b3a1c'; ctx.fillRect(-9, -27, 18, 3.5); ctx.fillStyle = '#fde047'; rr(-2.5, -27.5, 5, 4.5, 1.5); ctx.fill();
    // arm
    ctx.strokeStyle = '#d6b47c'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(7, -33); ctx.lineTo(13 + (air ? 4 : 0), -24); ctx.stroke();
    // head
    ctx.fillStyle = '#f0c692'; ctx.strokeStyle = '#7c4a1e'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, -46, 9.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(4, -47, 1.7, 0, Math.PI * 2); ctx.fill();
    // explorer hat
    ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.ellipse(0, -54, 17, 4, -0.05, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.moveTo(-10, -54); ctx.quadraticCurveTo(-9, -66, 0, -66); ctx.quadraticCurveTo(10, -66, 10, -54); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7c2d12'; ctx.fillRect(-10, -57, 20, 3.5);
    // headlamp
    ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(10, -59, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (p.invuln > 0 && g.phase === 'playing') { ctx.save(); ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(p.x, p.y - 22, 24, now / 300, now / 300 + Math.PI * 1.7); ctx.stroke(); ctx.restore(); }
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color;
      if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fef08a'; ctx.font = `${p.big ? '900 25px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(15, 8, 4, 0.85)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#5b3417'); header.addColorStop(1, '#2a160b');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.6)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('montezuma.logo'), 26, 23);
    ctx.fillStyle = 'rgba(254, 215, 170, 0.72)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('montezuma.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('montezuma.headerRoom'), { room: g.room, max: g.maxRooms }), W - 26, 15);
    ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('montezuma.headerLives'), { lives: g.lives }), W - 26, 31);
    ctx.fillStyle = '#86efac'; ctx.fillText(format(t('montezuma.headerGems'), { gems: g.gems, total: g.totalGems }), W - 26, 47);
    const bw = W - 250, seg = (bw - 8) / g.maxRooms;
    for (let i = 0; i < g.maxRooms; i += 1) { ctx.fillStyle = i < g.room ? '#fbbf24' : 'rgba(254, 215, 170, 0.18)'; rr(26 + i * (seg + 4), HEADER_H - 10, seg, 5, 2.5); ctx.fill(); }
  }
  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 500, height = 78, x = (W - width) / 2, y = 250;
    rr(x, y, width, height, 18); ctx.fillStyle = 'rgba(20, 11, 6, 0.92)'; ctx.fill(); ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(254, 215, 170, 0.9)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawChamberBack(now, g); drawExit(g, now); drawPlatforms(g.def); drawSpikes(g); drawItems(g, now); drawSkulls(g, now); drawPlayer(g, now); drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('montezuma.readyStatus');
    if (g.phase === 'won') return t('montezuma.wonStatus');
    if (g.phase === 'lost') return t('montezuma.lostStatus');
    return format(t('montezuma.playingStatus'), { room: g.room, max: g.maxRooms, key: g.hasKey ? t('montezuma.keyYes') : t('montezuma.keyNo'), gems: g.gems, total: g.totalGems });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); roomEl.textContent = `${g.room} / ${g.maxRooms}`; gemsEl.textContent = `${g.gems} / ${g.totalGems}`;
    keyEl.textContent = g.hasKey ? t('montezuma.keyYes') : t('montezuma.keyNo');
    bestEl.textContent = state.best === null ? t('montezuma.bestNone') : format(t('montezuma.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir();
    [leftButton, rightButton, jumpButton].forEach((b) => { b.disabled = !playing; });
    leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right'); jumpButton.classList.toggle('is-active', performance.now() < state.jumpActiveUntil);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('montezuma.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') {
      journeyTitle.textContent = t('montezuma.readyTitle'); journeyText.textContent = t('montezuma.readyText'); journeyNext.textContent = t('montezuma.startRun');
      journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return;
    }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('montezuma.readyTitle'); journeyText.textContent = t('montezuma.readyText'); journeyNext.textContent = t('montezuma.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('montezuma.wonTitle'); journeyText.textContent = format(t('montezuma.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('montezuma.playAgain'); }
    else { journeyTitle.textContent = t('montezuma.lostTitle'); journeyText.textContent = format(t('montezuma.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('montezuma.playAgain'); }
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
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'jump') burst(event.x, event.y - 2, 'rgba(254, 215, 170, 0.85)', 7, 65);
      else if (event.type === 'collect') {
        if (event.kind === 'key') { burst(event.x, event.y, '#fde047', 22, 190, true); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.55); popup(event.x, event.y - 26, `${t('montezuma.keyPopup')} +${event.points}`, '#fef08a', true, 1.05); }
        else { burst(event.x, event.y, '#34d399', 18, 170, true); ring(event.x, event.y, 'rgba(52, 211, 153, ALPHA)', 0.45); popup(event.x, event.y - 24, `+${event.points}`, '#a7f3d0', false, 0.9); }
        state.flashUntil = now + 100; state.flashColor = 'rgba(253, 224, 71, 0.14)';
      }
      else if (event.type === 'exitLocked') { burst(event.x, event.y, '#fbbf24', 10, 90); popup(event.x, event.y - 28, t('montezuma.lockedPopup'), '#fde68a', true, 1); state.gateFlashUntil = now + 600; }
      else if (event.type === 'roomClear') { burst(W / 2, 320, '#fde047', 26, 220, true); if (event.nextRoom) popup(W / 2, 220, format(t('montezuma.roomClearPopup'), { room: event.room, bonus: event.bonus }), '#fef08a', true, 1.2); }
      else if (event.type === 'roomStart') {
        state.banner = { title: format(t('montezuma.roomBanner'), { room: event.room }), sub: t('montezuma.roomBannerSub'), until: now + 1350 };
        state.logLang = null; state.logLength = -1; renderLog();
      }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 24, 200); burst(event.x, event.y, '#fde68a', 12, 140); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55);
        popup(event.x, event.y - 30, t('montezuma.hitPopup'), '#fda4af', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300;
      }
      else if (event.type === 'respawn') { ring(event.x, event.y - 22, 'rgba(253, 224, 71, ALPHA)', 0.55); }
      else if (event.type === 'exit') { burst(event.x, event.y, '#67e8f9', 34, 230, true); burst(event.x, event.y, '#fde047', 22, 200); ring(event.x, event.y, 'rgba(103, 232, 249, ALPHA)', 0.75); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 320, '#fde047', 46, 250, true); burst(W / 2, 320, '#34d399', 24, 200); state.banner = { title: t('montezuma.wonBanner'), sub: format(t('montezuma.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 }; }
        else { state.banner = { title: t('montezuma.lostBanner'), sub: format(t('montezuma.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; pointerSteer.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; if (state.game) Core.setMove(state.game, null); }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function pressJump() { if (state.game.phase !== 'playing') return; state.jumpActiveUntil = performance.now() + 150; Core.jump(state.game); updateButtonStates(); }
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
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.jumpActiveUntil = 0;
    state.banner = { title: t('montezuma.bannerTitle'), sub: t('montezuma.bannerSub'), until: performance.now() + 1250 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return; }
    if (isJumpKey(raw)) { if (target && target.closest && target.closest('button, a') && key === ' ') return; event.preventDefault(); if (!event.repeat) pressJump(); }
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
  function bindJump(btn) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase !== 'playing') return; pressJump(); canvas.focus({ preventScroll: true }); });
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressJump(); });
  }
  bindJump(jumpButton);
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.MontezumaGame = { getState: () => state.game, getBest: () => state.best };
})();
