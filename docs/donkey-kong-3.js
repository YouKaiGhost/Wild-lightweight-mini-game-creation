(function () {
  const Core = window.DonkeyKong3Core;
  if (!Core) return;
  const canvas = document.getElementById('dk3-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('dk3-journey'), journeyTitle = $('dk3-journey-title'), journeyText = $('dk3-journey-text'), journeyNext = $('dk3-journey-next');
  const logEl = $('dk3-log'), statusDot = $('dk3-status-dot'), statusText = $('dk3-status-text');
  const scoreEl = $('dk3-score'), roundEl = $('dk3-round'), livesEl = $('dk3-lives'), bugsEl = $('dk3-bugs'), pushEl = $('dk3-push'), bestEl = $('dk3-best');
  const newButton = $('dk3-new'), leftButton = $('dk3-left'), rightButton = $('dk3-right'), sprayButton = $('dk3-spray');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-donkey-kong-3-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, dkThrowUntil: 0, playerHitUntil: 0, sprayDust: 0, pulseSprayUntil: 0
  };
  const heldDirs = [], heldFire = new Set(), pointerSteer = new Map(), pointerFire = new Set();
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function activeDir() { if (pointerSteer.size) { let last = null; for (const v of pointerSteer.values()) last = v; return last; } if (heldDirs.length) return heldDirs[heldDirs.length - 1]; if (state.pulseSteer && performance.now() < state.pulseUntil) return state.pulseSteer; return null; }
  function firingHeld() { return heldFire.size > 0 || pointerFire.size > 0 || performance.now() < state.pulseSprayUntil; }
  function dirFromKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function isFireKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === ' ' || k === 'Spacebar' || k === 'f' || k === 'j'; }
  function pushPercent(g) { return Math.round((1 - g.dk.hp / g.dk.maxHp) * 100); }

  function drawBackground(now) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H);
    bg.addColorStop(0, '#14243a'); bg.addColorStop(0.45, '#22394a'); bg.addColorStop(0.8, '#29423c'); bg.addColorStop(1, '#17261b');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // moon glow and stars through glass roof
    const moon = ctx.createRadialGradient(610, 130, 6, 610, 130, 150);
    moon.addColorStop(0, 'rgba(254, 240, 180, 0.9)'); moon.addColorStop(0.4, 'rgba(253, 224, 120, 0.35)'); moon.addColorStop(1, 'rgba(253, 224, 120, 0)');
    ctx.fillStyle = moon; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.75)'; ctx.beginPath(); ctx.arc(610, 130, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(30, 48, 64, 0.28)'; ctx.beginPath(); ctx.arc(600, 122, 22, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 50; i += 1) {
      const sx = (i * 97 + 31) % W, sy = HEADER_H + 10 + (i * 53) % 270, tw = 0.35 + 0.65 * Math.abs(Math.sin(now / 900 + i));
      ctx.fillStyle = `rgba(226, 244, 255, ${0.35 + tw * 0.35})`; ctx.beginPath(); ctx.arc(sx, sy, 1 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    // greenhouse glass panes
    ctx.strokeStyle = 'rgba(150, 190, 170, 0.22)'; ctx.lineWidth = 4;
    for (let x = 60; x < W; x += 120) { ctx.beginPath(); ctx.moveTo(x, HEADER_H); ctx.lineTo(x, 430); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0, 220); ctx.lineTo(W, 220); ctx.moveTo(0, 330); ctx.lineTo(W, 330); ctx.stroke();
    // far plants in pots along the back
    for (let i = 0; i < 5; i += 1) {
      const px = 90 + i * 140;
      ctx.fillStyle = 'rgba(24, 60, 34, 0.8)';
      for (let j = 0; j < 5; j += 1) {
        const ang = -1.57 + (j - 2) * 0.42 + Math.sin(now / 1400 + i + j) * 0.03;
        ctx.save(); ctx.translate(px, 440); ctx.rotate(ang);
        ctx.beginPath(); ctx.ellipse(0, -46, 12, 44, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      ctx.fillStyle = 'rgba(120, 70, 40, 0.75)'; rr(px - 18, 440, 36, 26, 6); ctx.fill();
    }
    // subtle vignette
    const vig = ctx.createRadialGradient(W / 2, 340, 190, W / 2, 340, 560);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawCeilingBeam() {
    const beam = ctx.createLinearGradient(0, HEADER_H, 0, 96);
    beam.addColorStop(0, '#3d2a1b'); beam.addColorStop(0.5, '#6b4a2c'); beam.addColorStop(1, '#2e1f12');
    ctx.fillStyle = beam; ctx.fillRect(0, HEADER_H + 10, W, 26);
    ctx.fillStyle = 'rgba(255, 222, 170, 0.16)'; ctx.fillRect(0, HEADER_H + 12, W, 3);
    for (let x = 30; x < W; x += 90) { ctx.fillStyle = 'rgba(24, 14, 8, 0.42)'; ctx.beginPath(); ctx.arc(x, HEADER_H + 24, 4, 0, Math.PI * 2); ctx.fill(); }
    // hanging vines
    ctx.strokeStyle = '#3c7a3f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const [vx, len, sway] of [[34, 150, 0.4], [W - 40, 180, 0.6], [146, 96, -0.5]]) {
      ctx.beginPath(); ctx.moveTo(vx, HEADER_H + 32); ctx.quadraticCurveTo(vx + Math.sin(performance.now() / 1300 + vignetteSeed(vx)) * 14, HEADER_H + 32 + len * 0.6, vx + Math.sin(performance.now() / 1100 + sway) * 12, HEADER_H + 32 + len); ctx.stroke();
      ctx.fillStyle = '#4f9d4a';
      for (let k = 1; k <= 3; k += 1) { const ly = HEADER_H + 32 + len * k / 3.4, lx = vx + Math.sin(performance.now() / 1100 + sway + k) * 10; ctx.save(); ctx.translate(lx, ly); ctx.rotate(k % 2 === 0 ? 0.5 : -0.5); ctx.beginPath(); ctx.ellipse(0, 0, 11, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    }
    // flower pots bottom platform
    const floor = ctx.createLinearGradient(0, Core.GROUND_TOP, 0, H);
    floor.addColorStop(0, '#4a3420'); floor.addColorStop(0.4, '#332415'); floor.addColorStop(1, '#1c130b');
    ctx.fillStyle = floor; ctx.fillRect(0, Core.GROUND_TOP, W, H - Core.GROUND_TOP);
    ctx.fillStyle = '#5f8f47'; ctx.fillRect(0, Core.GROUND_TOP, W, 8);
    ctx.fillStyle = 'rgba(220, 180, 120, 0.18)'; ctx.fillRect(0, Core.GROUND_TOP + 2, W, 2);
    for (let x = 40; x < W; x += 86) { ctx.fillStyle = 'rgba(20, 12, 6, 0.35)'; ctx.fillRect(x, Core.GROUND_TOP + 12, 4, 26); }
  }
  function vignetteSeed(v) { return Math.sin(v * 1.7); }

  function drawDk(g, now) {
    const d = g.dk, x = d.x, y = d.y;
    const hurt = Core.dkInSpray(g, g) || g.dk.hp <= 0;
    const throwing = now < state.dkThrowUntil;
    ctx.save(); ctx.translate(x, y);
    const sway = Math.sin(now / 520) * 0.04;
    ctx.rotate(sway);
    // arms up to ceiling beam
    ctx.strokeStyle = '#6b3f1d'; ctx.lineWidth = 16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-24, -20); ctx.lineTo(-34, -50); ctx.lineTo(-30, 96 - y + HEADER_H + 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(24, -20); ctx.lineTo(34, -50); ctx.lineTo(30, 96 - y + HEADER_H + 20); ctx.stroke();
    ctx.strokeStyle = '#8a5426'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(-24, -20); ctx.lineTo(-34, -50); ctx.lineTo(-30, 96 - y + HEADER_H + 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(24, -20); ctx.lineTo(34, -50); ctx.lineTo(30, 96 - y + HEADER_H + 20); ctx.stroke();
    // body
    const bodyCol = hurt ? '#9b6b3f' : '#7a4a22';
    ctx.fillStyle = bodyCol; ctx.strokeStyle = '#3e2410'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 8, 32, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d9a56b'; ctx.beginPath(); ctx.ellipse(0, 14, 20, 22, 0, 0, Math.PI * 2); ctx.fill();
    // legs
    ctx.fillStyle = bodyCol; ctx.strokeStyle = '#3e2410'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(-24, 38, 16, 12, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(24, 38, 16, 12, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // arms swinging (left arm raises on throw)
    ctx.strokeStyle = '#6b3f1d'; ctx.lineWidth = 15; ctx.lineCap = 'round';
    const armAng = throwing ? -1.1 : 0.45 + Math.sin(now / 600) * 0.16;
    ctx.save(); ctx.translate(28, 2); ctx.rotate(armAng); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(30, 18); ctx.stroke(); ctx.fillStyle = '#d9a56b'; ctx.beginPath(); ctx.arc(32, 20, 10, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(-28, 2); ctx.rotate(Math.PI - 0.45 - Math.sin(now / 600) * 0.16); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(28, 18); ctx.stroke(); ctx.fillStyle = '#d9a56b'; ctx.beginPath(); ctx.arc(30, 20, 10, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    // head
    ctx.fillStyle = bodyCol; ctx.strokeStyle = '#3e2410'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -32, 27, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // face
    ctx.fillStyle = '#d9a56b'; ctx.beginPath(); ctx.ellipse(0, -26, 18, 16, 0, 0, Math.PI * 2); ctx.fill();
    // brow
    ctx.fillStyle = '#3e2410'; ctx.beginPath(); ctx.moveTo(-17, -39); ctx.lineTo(-3, -34); ctx.lineTo(0, -37); ctx.lineTo(3, -34); ctx.lineTo(17, -39); ctx.lineTo(17, -43); ctx.lineTo(3, -40); ctx.lineTo(0, -42); ctx.lineTo(-3, -40); ctx.lineTo(-17, -43); ctx.closePath(); ctx.fill();
    // eyes
    ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.ellipse(-7, -31, 4.2, 5, 0, 0, Math.PI * 2); ctx.ellipse(7, -31, 4.2, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1208'; ctx.beginPath(); ctx.arc(-6.5, -30, 2.2, 0, Math.PI * 2); ctx.arc(7.5, -30, 2.2, 0, Math.PI * 2); ctx.fill();
    // nostrils + mouth
    ctx.fillStyle = '#4b2a10'; ctx.beginPath(); ctx.ellipse(-4, -23, 2.2, 1.6, 0, 0, Math.PI * 2); ctx.ellipse(4, -23, 2.2, 1.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4b2a10'; ctx.lineWidth = 2.6; ctx.beginPath();
    if (hurt) ctx.arc(0, -18, 8, Math.PI * 1.15, Math.PI * 1.85); else ctx.arc(0, -19, 9, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    // tie
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.moveTo(-5, -8); ctx.lineTo(5, -8); ctx.lineTo(8, 8); ctx.lineTo(0, 14); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(2, -6); ctx.lineTo(1, 6); ctx.lineTo(-1, 6); ctx.closePath(); ctx.fill();
    if (hurt) {
      ctx.save(); ctx.globalAlpha = 0.45 + 0.3 * Math.sin(now / 70); ctx.strokeStyle = '#bef264'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    ctx.restore();
  }

  function drawSpray(g, now) {
    const p = g.player, reach = g.spray.reach;
    if (reach <= 0) return;
    const originY = p.y - 48, topY = originY - reach;
    const halfBase = Core.SPRAY_BASE, halfTop = Core.SPRAY_BASE + reach * Core.SPRAY_RATE;
    const active = g.firing;
    ctx.save();
    // cone body
    const grad = ctx.createLinearGradient(0, originY, 0, topY);
    grad.addColorStop(0, active ? 'rgba(190, 242, 100, 0.55)' : 'rgba(190, 242, 100, 0.18)');
    grad.addColorStop(0.5, active ? 'rgba(134, 239, 172, 0.34)' : 'rgba(134, 239, 172, 0.12)');
    grad.addColorStop(1, active ? 'rgba(125, 211, 252, 0.16)' : 'rgba(125, 211, 252, 0.04)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(p.x - halfBase * 0.5, originY);
    ctx.lineTo(p.x - halfTop, topY);
    ctx.quadraticCurveTo(p.x, topY - 14, p.x + halfTop, topY);
    ctx.lineTo(p.x + halfBase * 0.5, originY);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = active ? 'rgba(217, 249, 157, 0.55)' : 'rgba(217, 249, 157, 0.2)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x - halfBase * 0.5, originY); ctx.lineTo(p.x - halfTop, topY); ctx.moveTo(p.x + halfBase * 0.5, originY); ctx.lineTo(p.x + halfTop, topY); ctx.stroke();
    // droplets streaming upward
    ctx.shadowColor = '#bef264'; ctx.shadowBlur = 10;
    const drops = 18;
    for (let i = 0; i < drops; i += 1) {
      const phase = ((now / 420) + i / drops) % 1;
      const yy = originY - reach * phase;
      const frac = phase;
      const half = halfBase + (halfTop - halfBase) * frac;
      const dx = Math.sin(i * 2.3 + now / 120) * half * 0.9;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(217, 249, 157, 0.85)' : i % 3 === 1 ? 'rgba(134, 239, 172, 0.7)' : 'rgba(125, 211, 252, 0.6)';
      ctx.beginPath(); ctx.arc(p.x + dx, yy, 2 + (i % 3) * 1.1, 0, Math.PI * 2); ctx.fill();
    }
    if (active) {
      const pulse = 0.6 + 0.4 * Math.sin(now / 70);
      const mg = ctx.createRadialGradient(p.x, originY, 1, p.x, originY, 22);
      mg.addColorStop(0, `rgba(217, 249, 157, ${0.85 * pulse})`); mg.addColorStop(1, 'rgba(134, 239, 172, 0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(p.x, originY, 22, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawBugs(g, now) {
    for (const b of g.bugs) {
      ctx.save(); ctx.translate(b.x, b.y);
      const wob = Math.sin(now / 90 + b.id) * 0.18;
      ctx.rotate(wob);
      if (b.kind === 'bee') {
        // wings
        const wingA = 0.5 + 0.4 * Math.sin(now / 45 + b.id);
        ctx.fillStyle = 'rgba(224, 242, 254, 0.62)'; ctx.strokeStyle = 'rgba(186, 230, 253, 0.8)'; ctx.lineWidth = 1.5;
        ctx.save(); ctx.translate(-7, -4); ctx.rotate(-wingA); ctx.beginPath(); ctx.ellipse(0, -9, 7, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
        ctx.save(); ctx.translate(7, -4); ctx.rotate(wingA); ctx.beginPath(); ctx.ellipse(0, -9, 7, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
        // body
        ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 10;
        ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#713f12'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, 2, 11, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#1c1917'; rr(-10, -3, 20, 4, 2); ctx.fill(); rr(-9, 5, 18, 4, 2); ctx.fill();
        // head + stinger
        ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(0, -14, 7, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#713f12'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(-2.4, -15, 1.6, 0, Math.PI * 2); ctx.arc(2.4, -15, 1.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.moveTo(-2, 16); ctx.lineTo(0, 23); ctx.lineTo(2, 16); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#713f12'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-3, -19); ctx.lineTo(-6, -25); ctx.moveTo(3, -19); ctx.lineTo(6, -25); ctx.stroke();
      } else {
        // crawler bug
        ctx.fillStyle = '#3b1d5e'; ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2;
        ctx.shadowColor = '#a855f7'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.ellipse(0, 0, 14, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#7e22ce'; ctx.beginPath(); ctx.ellipse(0, 2, 9, 11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f0abfc'; ctx.beginPath(); ctx.arc(-4, -5, 2.8, 0, Math.PI * 2); ctx.arc(4, -5, 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#faf5ff'; ctx.beginPath(); ctx.arc(-4, -5, 1.2, 0, Math.PI * 2); ctx.arc(4, -5, 1.2, 0, Math.PI * 2); ctx.fill();
        // legs
        ctx.strokeStyle = '#2e1065'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
        for (let k = -1; k <= 1; k += 1) {
          const legY = k * 6 + 3, wig = Math.sin(now / 80 + b.id * 2 + k) * 3;
          ctx.beginPath(); ctx.moveTo(-11, legY); ctx.lineTo(-20, legY + 4 + wig); ctx.moveTo(11, legY); ctx.lineTo(20, legY + 4 - wig); ctx.stroke();
        }
        ctx.strokeStyle = '#d8b4fe'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-5, -14); ctx.lineTo(-10, -22); ctx.moveTo(5, -14); ctx.lineTo(10, -22); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawCoconuts(g, now) {
    for (const c of g.coconuts) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(now / 130 + c.id);
      // motion trail
      ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#d6b48a'; ctx.beginPath(); ctx.arc(-c.vx * 0.06, -c.vy * 0.035, c.r * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 10;
      const cg = ctx.createRadialGradient(-4, -4, 2, 0, 0, c.r + 2);
      cg.addColorStop(0, '#a9744a'); cg.addColorStop(0.6, '#6b4226'); cg.addColorStop(1, '#3e2412');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, c.r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255, 224, 180, 0.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-6, -7); ctx.quadraticCurveTo(0, -10, 5, -6); ctx.moveTo(-8, 2); ctx.quadraticCurveTo(0, -1, 8, 3); ctx.stroke();
      ctx.fillStyle = '#2b1508'; ctx.beginPath(); ctx.arc(-4, -2, 2, 0, Math.PI * 2); ctx.arc(4, -2, 2, 0, Math.PI * 2); ctx.arc(0, 5, 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawPlayer(g, now) {
    const p = g.player, x = p.x, y = p.y;
    if (g.phase === 'playing' && p.invuln > 0 && Math.floor(now / 70) % 2 === 0) return;
    ctx.save(); ctx.translate(x, y);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 2, 20, 5, 0, 0, Math.PI * 2); ctx.fill();
    // legs
    const stride = g.input ? Math.sin(now / 65) * 0.5 : 0;
    ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, -22); ctx.lineTo(-6 + stride * 5, -2); ctx.moveTo(5, -22); ctx.lineTo(6 - stride * 5, -2); ctx.stroke();
    ctx.fillStyle = '#3b2a1a'; rr(-11 + stride * 5, -3, 10, 5, 2); ctx.fill(); rr(2 - stride * 5, -3, 10, 5, 2); ctx.fill();
    // torso overalls + white shirt
    ctx.fillStyle = '#1d4ed8'; rr(-12, -42, 24, 24, 7); ctx.fill();
    ctx.fillStyle = '#f8fafc'; rr(-11, -51, 22, 14, 5); ctx.fill();
    ctx.fillStyle = '#1e40af'; ctx.fillRect(-9, -42, 5, 13); ctx.fillRect(4, -42, 5, 13);
    // arms: back arm holds pump canister, front arm raises spray nozzle
    ctx.strokeStyle = '#f0c692'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-10, -44); ctx.lineTo(-18, -30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, -44); ctx.lineTo(16, -58); ctx.stroke();
    // canister on back
    ctx.fillStyle = '#16a34a'; rr(-30, -40, 12, 22, 4); ctx.fill();
    ctx.fillStyle = '#bbf7d0'; ctx.fillRect(-27, -36, 6, 3);
    // spray gun nozzle upward
    const firing = g.firing && g.spray.reach > 0;
    ctx.save(); ctx.translate(16, -60);
    ctx.fillStyle = '#334155'; rr(-4, -8, 8, 8, 2); ctx.fill();
    ctx.fillStyle = '#94a3b8'; rr(-2.5, -22, 5, 16, 2); ctx.fill();
    ctx.fillStyle = firing ? '#bef264' : '#cbd5e1'; rr(-3, -26, 6, 5, 2); ctx.fill();
    ctx.restore();
    // head
    ctx.fillStyle = '#f0c692'; ctx.beginPath(); ctx.arc(0, -63, 10, 0, Math.PI * 2); ctx.fill();
    // cap
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(0, -67, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#eab308'; rr(p.facing >= 0 ? 2 : -18, -68, 16, 4, 2); ctx.fill();
    ctx.fillStyle = '#3b2a1a'; ctx.beginPath(); ctx.arc(p.facing >= 0 ? 4 : -4, -62, 1.6, 0, Math.PI * 2); ctx.fill();
    // hair
    ctx.fillStyle = '#6b3f1d'; ctx.fillRect(-9, -66, 4, 7);
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.25 - a * 0.65), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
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
      ctx.font = `${p.big ? '900 25px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(8, 18, 10, 0.75)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore();
    });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#18351f'); header.addColorStop(1, '#08170e');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(217, 249, 157, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde68a'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('dk3.logo'), 26, 23);
    ctx.fillStyle = 'rgba(206, 232, 166, 0.68)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('dk3.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('dk3.headerRound'), { round: g.round, max: g.maxRound }), W - 26, 15);
    const push = pushPercent(g);
    ctx.fillStyle = '#bef264'; ctx.fillText(format(t('dk3.headerPush'), { push }), W - 26, 31);
    ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('dk3.headerLives'), { lives: g.lives }), W - 26, 47);
    const frac = clamp(push / 100, 0, 1), bw = W - 190;
    ctx.fillStyle = 'rgba(206, 232, 166, 0.16)'; rr(26, HEADER_H - 10, bw, 5, 2.5); ctx.fill();
    ctx.fillStyle = push > 66 ? '#fbbf24' : '#84cc16'; rr(26, HEADER_H - 10, Math.max(3, bw * frac), 5, 2.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 470, height = 78, x = (W - width) / 2, y = 252;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(8, 23, 14, 0.92)'; ctx.fill(); ctx.strokeStyle = 'rgba(190, 230, 130, 0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(206, 232, 166, 0.86)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(now); drawCeilingBeam(); drawDk(g, now); drawBugs(g, now); drawCoconuts(g, now); drawSpray(g, now); drawPlayer(g, now); drawEffects(); ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('dk3.readyStatus');
    if (g.phase === 'won') return t('dk3.wonStatus');
    if (g.phase === 'lost') return t('dk3.lostStatus');
    return format(t('dk3.playingStatus'), { round: g.round, max: g.maxRound, push: pushPercent(g) });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score);
    roundEl.textContent = format(t('dk3.roundValue'), { round: g.round, max: g.maxRound });
    livesEl.textContent = String(g.lives);
    bugsEl.textContent = String(g.kills);
    pushEl.textContent = format(t('dk3.pushValue'), { push: pushPercent(g) });
    bestEl.textContent = state.best === null ? t('dk3.bestNone') : format(t('dk3.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir();
    [leftButton, rightButton, sprayButton].forEach((b) => { b.disabled = !playing; });
    leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right'); sprayButton.classList.toggle('is-active', firingHeld());
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('dk3.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') {
      journeyTitle.textContent = t('dk3.readyTitle'); journeyText.textContent = t('dk3.readyText'); journeyNext.textContent = t('dk3.startRun');
      journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return;
    }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('dk3.readyTitle'); journeyText.textContent = t('dk3.readyText'); journeyNext.textContent = t('dk3.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('dk3.wonTitle'); journeyText.textContent = format(t('dk3.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('dk3.playAgain'); }
    else { journeyTitle.textContent = t('dk3.lostTitle'); journeyText.textContent = format(t('dk3.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('dk3.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0.36 + Math.random() * 0.44, maxLife: 0.8, color, size: 1.6 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 70, W - 70), y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; p.rot += dt * 4; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 165 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'killBug') {
        const col = event.kind === 'bee' ? '#fbbf24' : '#c084fc';
        burst(event.x, event.y, col, 16, 160, true); burst(event.x, event.y, '#f0abfc', 7, 110);
        ring(event.x, event.y, event.kind === 'bee' ? 'rgba(251, 191, 36, ALPHA)' : 'rgba(192, 132, 252, ALPHA)', 0.34);
        popup(event.x, event.y - 20, `+${event.points}`, event.kind === 'bee' ? '#fde68a' : '#e9d5ff', false, 0.85);
      }
      else if (event.type === 'dkThrow') { state.dkThrowUntil = now + 280; }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 26, 200); burst(event.x, event.y, '#bef264', 12, 140); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55);
        popup(event.x, event.y - 42, t('dk3.hitPopup'), '#fda4af', true, 1.05);
        state.flashUntil = now + 240; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300; state.playerHitUntil = now + 380;
      }
      else if (event.type === 'respawn') { ring(event.x, event.y - 26, 'rgba(190, 242, 100, ALPHA)', 0.52); }
      else if (event.type === 'roundClear') {
        const dk = g.dk;
        burst(dk.x, dk.y, '#fde047', 34, 230, true); burst(dk.x, dk.y, '#fb923c', 18, 180); burst(dk.x, dk.y, '#bef264', 14, 160);
        ring(dk.x, dk.y, 'rgba(253, 224, 71, ALPHA)', 0.7); popup(W / 2, 300, `+${event.bonus}`, '#fde047', true, 1.15);
        state.flashUntil = now + 200; state.flashColor = 'rgba(253, 224, 71, 0.2)'; state.shakeUntil = now + 260;
      }
      else if (event.type === 'roundStart') {
        state.banner = { title: format(t('dk3.roundBanner'), { round: event.round }), sub: format(t('dk3.roundBannerSub'), { hp: Core.DK_HP[event.round - 1] }), until: now + 1150 };
      }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) {
          burst(W / 2, 330, '#fde047', 50, 250, true); burst(W / 2, 330, '#86efac', 24, 200);
          state.banner = { title: t('dk3.wonBanner'), sub: format(t('dk3.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 };
        } else {
          state.banner = { title: t('dk3.lostBanner'), sub: format(t('dk3.lostBannerSub'), { score: event.score }), until: now + 1550 };
        }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; heldFire.clear(); pointerSteer.clear(); pointerFire.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.pulseSprayUntil = 0; state.accumulator = 0; if (state.game) Core.setFire(state.game, false); }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); if (state.lastSteer !== dir) { Core.setMove(g, dir || null); state.lastSteer = dir; updateButtonStates(); }
      Core.setFire(g, firingHeld());
      // occasional spray mist particles at the edge of the cone
      if (g.firing && g.spray.reach > 60) {
        state.sprayDust += delta;
        if (state.sprayDust > 0.05) {
          state.sprayDust = 0;
          const frac = 0.45 + Math.random() * 0.55, half = Core.SPRAY_BASE + g.spray.reach * frac * Core.SPRAY_RATE;
          state.particles.push({ x: g.player.x + (Math.random() * 2 - 1) * half, y: g.player.y - 48 - g.spray.reach * frac, vx: (Math.random() - 0.5) * 18, vy: -28 - Math.random() * 34, life: 0.25, maxLife: 0.25, color: Math.random() < 0.5 ? '#bef264' : '#86efac', size: 1.5 + Math.random() * 1.5, star: false, rot: 0 });
        }
      }
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') {
        const ev = Core.update(state.game, FIXED_STEP);
        if (ev.length) handleEvents(ev);
        state.accumulator -= FIXED_STEP; steps += 1;
      }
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
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.dkThrowUntil = 0; state.playerHitUntil = 0; state.sprayDust = 0;
    state.banner = { title: format(t('dk3.roundBanner'), { round: 1 }), sub: format(t('dk3.roundBannerSub'), { hp: Core.DK_HP[0] }), until: performance.now() + 1100 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return; }
    if (isFireKey(raw)) {
      if (target && target.closest && target.closest('button, a') && key === ' ') return;
      event.preventDefault(); heldFire.add(event.code || key); Core.setFire(state.game, true); updateButtonStates();
    }
  });
  document.addEventListener('keyup', (event) => { const dir = dirFromKey(event.key); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); syncMove(); } if (isFireKey(event.key)) { heldFire.delete(event.code || event.key); updateButtonStates(); } });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindMove(btn, dir) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerSteer.set(event.pointerId, dir); syncMove(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) syncMove(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseSteer = dir; state.pulseUntil = performance.now() + 190; syncMove(); updateButtonStates(); } });
  }
  bindMove(leftButton, 'left'); bindMove(rightButton, 'right');
  sprayButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { sprayButton.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerFire.add(event.pointerId); Core.setFire(state.game, true); updateButtonStates(); canvas.focus({ preventScroll: true }); });
  const releaseFire = (event) => { if (pointerFire.delete(event.pointerId)) updateButtonStates(); };
  sprayButton.addEventListener('pointerup', releaseFire); sprayButton.addEventListener('pointercancel', releaseFire); sprayButton.addEventListener('lostpointercapture', releaseFire);
  sprayButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseSprayUntil = performance.now() + 450; Core.setFire(state.game, true); updateButtonStates(); } });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.DonkeyKong3Game = { getState: () => state.game, getBest: () => state.best };
})();
