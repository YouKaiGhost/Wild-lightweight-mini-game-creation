(function () {
  const Core = window.BombJackCore;
  if (!Core) return;
  const canvas = document.getElementById('bombjack-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('bombjack-journey'), journeyTitle = $('bombjack-journey-title'), journeyText = $('bombjack-journey-text'), journeyNext = $('bombjack-journey-next');
  const logEl = $('bombjack-log'), statusDot = $('bombjack-status-dot'), statusText = $('bombjack-status-text');
  const scoreEl = $('bombjack-score'), stageEl = $('bombjack-stage'), livesEl = $('bombjack-lives'), chainEl = $('bombjack-chain'), bombsEl = $('bombjack-bombs'), bestEl = $('bombjack-best');
  const newButton = $('bombjack-new'), leftButton = $('bombjack-left'), rightButton = $('bombjack-right'), jumpButton = $('bombjack-jump');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, GROUND_Y = Core.GROUND_Y, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-bomb-jack-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, pulseJumpUntil: 0, dustTimer: 0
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
  function activeDir() { if (pointerSteer.size) { let last = null; for (const v of pointerSteer.values()) last = v; return last; } if (heldDirs.length) return heldDirs[heldDirs.length - 1]; if (state.pulseSteer && performance.now() < state.pulseUntil) return state.pulseSteer; return null; }
  function jumpHeld() { return heldJump.size > 0 || pointerJump.size > 0 || performance.now() < state.pulseJumpUntil; }
  function dirFromKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function isJumpKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w'; }

  function drawBackground(now) {
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, H);
    sky.addColorStop(0, '#0d1236'); sky.addColorStop(0.45, '#282059'); sky.addColorStop(0.75, '#6b3a62'); sky.addColorStop(1, '#b96048');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // stars
    for (let i = 0; i < 56; i += 1) {
      const sx = (i * 131 + 17) % W, sy = HEADER_H + (i * 71) % 300, tw = 0.4 + 0.6 * Math.abs(Math.sin(now / 850 + i * 0.9));
      ctx.fillStyle = `rgba(226, 240, 255, ${0.25 + tw * 0.5})`; ctx.beginPath(); ctx.arc(sx, sy, 0.8 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    // big moon / sun disc
    const disc = ctx.createRadialGradient(590, 180, 8, 590, 180, 130);
    disc.addColorStop(0, 'rgba(254, 227, 170, 0.95)'); disc.addColorStop(0.45, 'rgba(250, 176, 120, 0.4)'); disc.addColorStop(1, 'rgba(250, 176, 120, 0)');
    ctx.fillStyle = disc; ctx.fillRect(0, HEADER_H, W, H);
    ctx.fillStyle = 'rgba(254, 230, 178, 0.9)'; ctx.beginPath(); ctx.arc(590, 180, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(230, 170, 110, 0.35)'; ctx.beginPath(); ctx.arc(578, 168, 9, 0, Math.PI * 2); ctx.arc(604, 196, 12, 0, Math.PI * 2); ctx.arc(598, 166, 5, 0, Math.PI * 2); ctx.fill();
    // pyramids silhouettes
    for (const [px, pw, ph, col] of [[90, 250, 190, 'rgba(28, 24, 58, 0.78)'], [270, 190, 150, 'rgba(40, 32, 74, 0.7)'], [530, 270, 210, 'rgba(24, 20, 52, 0.8)']]) {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(px - pw / 2, 468); ctx.lineTo(px, 468 - ph); ctx.lineTo(px + pw / 2, 468); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(250, 200, 130, 0.16)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, 468 - ph); ctx.lineTo(px - pw / 2, 468); ctx.moveTo(px, 468 - ph); ctx.lineTo(px + pw / 2, 468); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 196, 120, 0.12)'; ctx.beginPath(); ctx.moveTo(px, 468 - ph); ctx.lineTo(px - pw / 2, 468); ctx.lineTo(px - pw * 0.05, 468); ctx.closePath(); ctx.fill();
    }
    // columns / temple silhouette
    for (const cx of [36, 684]) {
      ctx.fillStyle = 'rgba(30, 24, 54, 0.85)'; ctx.fillRect(cx - 16, 130, 32, 420);
      ctx.fillStyle = 'rgba(230, 180, 110, 0.16)'; ctx.fillRect(cx - 10, 140, 5, 400);
      for (let y = 170; y < 540; y += 44) { ctx.fillStyle = 'rgba(240, 190, 120, 0.14)'; ctx.fillRect(cx - 8, y, 16, 12); }
    }
    // drifting embers
    for (let i = 0; i < 14; i += 1) {
      const ex = (i * 163 + now / 28 * (0.4 + (i % 3) * 0.2)) % W, ey = 560 - ((now / 12 + i * 71) % 470);
      ctx.fillStyle = `rgba(253, 186, 116, ${0.25 + 0.25 * Math.sin(now / 600 + i)})`; ctx.beginPath(); ctx.arc(ex, ey, 1.6 + (i % 2), 0, Math.PI * 2); ctx.fill();
    }
    const vig = ctx.createRadialGradient(W / 2, 350, 200, W / 2, 350, 560);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawPlatforms(g) {
    // ground
    const floor = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    floor.addColorStop(0, '#4a3550'); floor.addColorStop(0.2, '#33233c'); floor.addColorStop(1, '#1a1224');
    ctx.fillStyle = floor; ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = '#f0b24a'; ctx.fillRect(0, GROUND_Y, W, 5);
    ctx.fillStyle = 'rgba(255, 236, 190, 0.35)'; ctx.fillRect(0, GROUND_Y, W, 1.5);
    for (let x = 24; x < W; x += 72) { ctx.fillStyle = 'rgba(10, 6, 18, 0.35)'; ctx.fillRect(x, GROUND_Y + 8, 3, 28); }
    for (let x = 0; x < W; x += 144) { ctx.fillStyle = 'rgba(240, 178, 74, 0.14)'; rr(x + 18, GROUND_Y + 14, 62, 14, 4); ctx.fill(); }
    // floating platforms
    for (const plat of g.platforms) {
      const w = plat.x1 - plat.x0, x = plat.x0, y = plat.y;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
      const pg = ctx.createLinearGradient(0, y, 0, y + 16);
      pg.addColorStop(0, '#f6c35c'); pg.addColorStop(0.35, '#d18a2f'); pg.addColorStop(1, '#6f4218');
      ctx.fillStyle = pg; rr(x, y, w, 16, 5); ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(255, 244, 200, 0.55)'; rr(x + 5, y + 1.5, w - 10, 3, 1.5); ctx.fill();
      ctx.fillStyle = 'rgba(58, 30, 10, 0.55)'; ctx.fillRect(x + 8, y + 10, w - 16, 2.5);
      // supports / glyph brackets
      ctx.fillStyle = '#4f2f16';
      for (const bx of [x + 16, x + w - 16]) { ctx.beginPath(); ctx.moveTo(bx - 5, y + 16); ctx.lineTo(bx + 5, y + 16); ctx.lineTo(bx, y + 26); ctx.closePath(); ctx.fill(); }
      for (let gx = x + 34; gx < x + w - 26; gx += 44) {
        ctx.fillStyle = 'rgba(70, 36, 12, 0.55)'; ctx.beginPath(); ctx.moveTo(gx, y + 7); ctx.lineTo(gx + 8, y + 4); ctx.lineTo(gx + 8, y + 11); ctx.closePath(); ctx.fill();
      }
    }
  }

  function drawBombs(g, now) {
    for (let i = 0; i < g.bombs.length; i += 1) {
      const b = g.bombs[i];
      if (b.collected) continue;
      const active = i === g.bombIndex;
      const bob = active ? Math.sin(now / 260 + i) * 2.5 : 0;
      const x = b.x, y = b.y + bob;
      ctx.save();
      if (active) {
        const halo = ctx.createRadialGradient(x, y, 4, x, y, 40 + 4 * Math.sin(now / 180));
        halo.addColorStop(0, 'rgba(254, 240, 138, 0.65)'); halo.addColorStop(0.5, 'rgba(251, 146, 60, 0.28)'); halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, 44, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 25 + 2 * Math.sin(now / 160), 0, Math.PI * 2); ctx.stroke();
        // diamond marker above
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.moveTo(x, y - 40); ctx.lineTo(x + 7, y - 32); ctx.lineTo(x, y - 24); ctx.lineTo(x - 7, y - 32); ctx.closePath(); ctx.fill();
      }
      const r = active ? 17 : 14;
      const bg = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 2, x, y, r + 2);
      if (active) { bg.addColorStop(0, '#64748b'); bg.addColorStop(0.45, '#1e293b'); bg.addColorStop(1, '#05070f'); }
      else { bg.addColorStop(0, '#475569'); bg.addColorStop(0.6, '#1f2937'); bg.addColorStop(1, '#0b1020'); }
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = active ? 'rgba(254, 240, 138, 0.8)' : 'rgba(148, 163, 184, 0.35)'; ctx.lineWidth = 1.8; ctx.stroke();
      // cap + fuse
      ctx.fillStyle = active ? '#f59e0b' : '#64748b'; rr(x - 5, y - r - 5, 10, 7, 2); ctx.fill();
      ctx.strokeStyle = active ? '#fde68a' : '#94a3b8'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y - r - 4); ctx.quadraticCurveTo(x + 8, y - r - 14, x + 3, y - r - 20); ctx.stroke();
      if (active) {
        ctx.fillStyle = '#fef08a'; ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 12;
        const sp = 2.4 + 1.2 * Math.sin(now / 55);
        ctx.beginPath(); for (let k = 0; k < 8; k += 1) { const ang = k * Math.PI / 4, rad = k % 2 === 0 ? sp * 2 : sp * 0.8; ctx.lineTo(x + 3 + Math.cos(ang) * rad, y - r - 22 + Math.sin(ang) * rad); } ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0;
      }
      // highlight
      ctx.fillStyle = active ? 'rgba(255, 244, 200, 0.55)' : 'rgba(226, 232, 240, 0.22)'; ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.38, r * 0.26, r * 0.18, -0.6, 0, Math.PI * 2); ctx.fill();
      // order badge
      ctx.fillStyle = active ? 'rgba(40, 20, 4, 0.82)' : 'rgba(8, 12, 26, 0.7)'; ctx.beginPath(); ctx.arc(x + r - 2, y - r + 2, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = active ? '#fde68a' : 'rgba(148, 163, 184, 0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = active ? '#fef3c7' : '#cbd5e1'; ctx.font = '900 10px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(b.order), x + r - 2, y - r + 2.5);
      ctx.restore();
    }
  }

  function drawMummies(g, now) {
    for (const m of g.mummies) {
      ctx.save(); ctx.translate(m.x, m.y);
      ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(0, 1, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.scale(m.dir >= 0 ? 1 : -1, 1);
      const step = Math.sin(now / 190 + m.id * 1.7) * 3;
      // trailing bandage
      ctx.strokeStyle = 'rgba(241, 235, 208, 0.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8, -32); ctx.quadraticCurveTo(-20 - Math.abs(step), -28, -22, -14 + Math.sin(now / 240 + m.id) * 4); ctx.stroke();
      // legs
      ctx.strokeStyle = '#d8d0aa'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-5, -20); ctx.lineTo(-6 + step, -2); ctx.moveTo(5, -20); ctx.lineTo(6 - step, -2); ctx.stroke();
      ctx.fillStyle = '#b8ae84'; rr(-9 + step, -3, 10, 5, 2); ctx.fill(); rr(2 - step, -3, 10, 5, 2); ctx.fill();
      // torso bandages
      ctx.fillStyle = '#efe9cd'; ctx.strokeStyle = '#9c9170'; ctx.lineWidth = 2; rr(-11, -44, 22, 26, 8); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(120, 108, 78, 0.55)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-9, -37); ctx.lineTo(9, -34); ctx.moveTo(-10, -29); ctx.lineTo(10, -27); ctx.moveTo(-8, -22); ctx.lineTo(8, -21); ctx.stroke();
      // stretched arms
      const armSwing = Math.sin(now / 220 + m.id * 2) * 3;
      ctx.strokeStyle = '#e6dfc0'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(7, -40); ctx.lineTo(22, -36 + armSwing); ctx.moveTo(6, -33); ctx.lineTo(22, -28 - armSwing); ctx.stroke();
      // head
      ctx.fillStyle = '#f3eed7'; ctx.strokeStyle = '#9c9170'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -52, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(120, 108, 78, 0.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-9, -55); ctx.lineTo(9, -53); ctx.moveTo(-8, -48); ctx.lineTo(10, -49); ctx.stroke();
      // eye slits
      ctx.fillStyle = '#1c1710'; rr(-6, -55, 6, 3, 1.5); ctx.fill(); rr(3, -54.5, 6, 3, 1.5); ctx.fill();
      ctx.fillStyle = '#fca5a5'; ctx.beginPath(); ctx.arc(-3, -53.5, 1.1, 0, Math.PI * 2); ctx.arc(6, -53, 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawPlayer(g, now) {
    const p = g.player;
    if (g.phase === 'playing' && p.invuln > 0 && Math.floor(now / 70) % 2 === 0) return;
    const x = p.x, y = p.y;
    ctx.save(); ctx.translate(x, y);
    if (p.grounded) { ctx.fillStyle = 'rgba(10, 6, 20, 0.36)'; ctx.beginPath(); ctx.ellipse(0, 2, 17, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.scale(p.facing >= 0 ? 1 : -1, 1);
    const running = p.grounded && Math.abs(p.vx) > 20, stride = running ? Math.sin(now / 60) * 0.55 : 0;
    const airborne = !p.grounded;
    // cape
    const flutter = airborne || running ? Math.sin(now / 90) * 0.25 : 0;
    ctx.save(); ctx.translate(-7, -34); ctx.rotate(-0.3 + flutter);
    const cg = ctx.createLinearGradient(0, -8, 0, 26);
    cg.addColorStop(0, '#ef4444'); cg.addColorStop(1, '#991b1b');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(-22, 2, -28 - (airborne ? 8 : 0), 22); ctx.quadraticCurveTo(-12, 18, -2, 24); ctx.closePath(); ctx.fill();
    ctx.restore();
    // legs
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    if (airborne) {
      ctx.beginPath(); ctx.moveTo(-4, -20); ctx.lineTo(-9, -6); ctx.moveTo(4, -20); ctx.lineTo(10, -11); ctx.stroke();
      ctx.fillStyle = '#dc2626'; rr(-15, -9, 10, 5, 2); ctx.fill(); rr(9, -14, 10, 5, 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(-3, -20); ctx.lineTo(-4 + stride * 9, -2); ctx.moveTo(3, -20); ctx.lineTo(4 - stride * 9, -2); ctx.stroke();
      ctx.fillStyle = '#dc2626'; rr(-10 + stride * 9, -4, 11, 5, 2); ctx.fill(); rr(3 - stride * 9, -4, 11, 5, 2); ctx.fill();
    }
    // torso white suit
    const bg = ctx.createLinearGradient(0, -44, 0, -18);
    bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#bae6fd');
    ctx.fillStyle = bg; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.8; rr(-11, -46, 22, 27, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2563eb'; ctx.fillRect(-10, -24, 20, 4);
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(0, -35, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(0, -35); ctx.lineTo(3.4, -32.5); ctx.lineTo(0, -30); ctx.lineTo(-3.4, -32.5); ctx.closePath(); ctx.fill();
    // arms
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 6;
    if (airborne) {
      ctx.beginPath(); ctx.moveTo(-9, -42); ctx.lineTo(-22, -38 + Math.sin(now / 170) * 4); ctx.moveTo(9, -42); ctx.lineTo(22, -38 - Math.sin(now / 170) * 4); ctx.stroke();
      ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(-23, -38 + Math.sin(now / 170) * 4, 4, 0, Math.PI * 2); ctx.arc(23, -38 - Math.sin(now / 170) * 4, 4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(-9, -42); ctx.lineTo(-13 - stride * 5, -28); ctx.moveTo(9, -42); ctx.lineTo(13 + stride * 5, -28); ctx.stroke();
      ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(-13 - stride * 5, -27, 3.6, 0, Math.PI * 2); ctx.arc(13 + stride * 5, -27, 3.6, 0, Math.PI * 2); ctx.fill();
    }
    // head
    ctx.fillStyle = '#f5c396'; ctx.beginPath(); ctx.arc(0, -55, 10.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(0, -58, 10.6, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(0, -60, 9.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(4, -54, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(3, -49, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.3 - a * 0.7), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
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
      ctx.strokeStyle = 'rgba(10, 8, 24, 0.78)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore();
    });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#221c4e'); header.addColorStop(1, '#0b0822');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(253, 224, 138, 0.6)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde68a'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('bombjack.logo'), 26, 23);
    ctx.fillStyle = 'rgba(233, 213, 255, 0.7)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('bombjack.logoSub'), 27, 43);
    const total = g.bombs.length, collected = g.bombs.filter(b => b.collected).length, left = total - collected;
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('bombjack.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 15);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('bombjack.headerBombs'), { left, total }), W - 26, 31);
    ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('bombjack.headerLives'), { lives: g.lives }), W - 26, 47);
    const frac = clamp(collected / total, 0, 1), bw = W - 190;
    ctx.fillStyle = 'rgba(253, 224, 138, 0.16)'; rr(26, HEADER_H - 10, bw, 5, 2.5); ctx.fill();
    ctx.fillStyle = '#fbbf24'; rr(26, HEADER_H - 10, Math.max(3, bw * frac), 5, 2.5); ctx.fill();
    // chain meter: small flame-bar on the header when chain active
    if (g.chain > 1 && g.chainTimer > 0) {
      const cf = clamp(g.chainTimer / Core.CHAIN_WINDOW, 0, 1), cw = 110;
      ctx.fillStyle = 'rgba(251, 146, 60, 0.2)'; rr(W - 26 - cw, HEADER_H - 10, cw, 5, 2.5); ctx.fill();
      ctx.fillStyle = g.chainTimer < 2 ? '#fb7185' : '#fb923c'; rr(W - 26 - cw, HEADER_H - 10, Math.max(3, cw * cf), 5, 2.5); ctx.fill();
    }
  }
  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 470, height = 78, x = (W - width) / 2, y = 242;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(12, 9, 34, 0.92)'; ctx.fill(); ctx.strokeStyle = 'rgba(253, 224, 138, 0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(233, 213, 255, 0.88)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(now); drawPlatforms(g); drawBombs(g, now); drawMummies(g, now); drawPlayer(g, now); drawEffects(); ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('bombjack.readyStatus');
    if (g.phase === 'won') return t('bombjack.wonStatus');
    if (g.phase === 'lost') return t('bombjack.lostStatus');
    const left = g.bombs.length - g.bombIndex;
    return format(t('bombjack.playingStatus'), { stage: g.stage, max: g.maxStage, left });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, total = g.bombs.length, left = total - g.bombIndex;
    scoreEl.textContent = String(g.score);
    stageEl.textContent = format(t('bombjack.stageValue'), { stage: g.stage, max: g.maxStage });
    livesEl.textContent = String(g.lives);
    chainEl.textContent = format(t('bombjack.chainValue'), { chain: g.chain });
    bombsEl.textContent = format(t('bombjack.bombsValue'), { left, total });
    bestEl.textContent = state.best === null ? t('bombjack.bestNone') : format(t('bombjack.bestLine'), { best: state.best });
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
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('bombjack.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') {
      journeyTitle.textContent = t('bombjack.readyTitle'); journeyText.textContent = t('bombjack.readyText'); journeyNext.textContent = t('bombjack.startRun');
      journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return;
    }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('bombjack.readyTitle'); journeyText.textContent = t('bombjack.readyText'); journeyNext.textContent = t('bombjack.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('bombjack.wonTitle'); journeyText.textContent = format(t('bombjack.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('bombjack.playAgain'); }
    else { journeyTitle.textContent = t('bombjack.lostTitle'); journeyText.textContent = format(t('bombjack.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('bombjack.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 0.36 + Math.random() * 0.44, maxLife: 0.8, color, size: 1.6 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 70, W - 70), y: clamp(y, HEADER_H + 24, H - 24), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.rot += dt * 4; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 165 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'jump') { burst(event.x, event.y - 2, 'rgba(230, 214, 180, 0.85)', 7, 65); }
      else if (event.type === 'collect') {
        burst(event.x, event.y, '#fde047', 20, 185, true); burst(event.x, event.y, '#fdba74', 10, 130);
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.45);
        popup(event.x, event.y - 34, `+${event.points}`, event.chain > 1 ? '#fef08a' : '#fff7ed', event.chain >= 5, 1.05);
        if (event.chain > 1) popup(event.x, event.y - 58, format(t('bombjack.chainPopup'), { chain: event.chain }), '#fdba74', false, 0.8);
        state.flashUntil = Math.max(state.flashUntil, now + 90); state.flashColor = 'rgba(253, 224, 71, 0.14)';
      }
      else if (event.type === 'chainExpire') { popup(g.player.x, g.player.y - 74, t('bombjack.chainResetPopup'), '#cbd5e1', false, 1.0); }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 28, 200); burst(event.x, event.y, '#fef3c7', 14, 150); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55);
        popup(event.x, event.y - 42, t('bombjack.hitPopup'), '#fda4af', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320;
      }
      else if (event.type === 'respawn') { ring(event.x, event.y - 26, 'rgba(253, 224, 138, ALPHA)', 0.55); }
      else if (event.type === 'stageClear') {
        burst(W / 2, 300, '#fde047', 38, 230, true); burst(W / 2, 300, '#fb923c', 20, 190); ring(W / 2, 300, 'rgba(253, 224, 71, ALPHA)', 0.72);
        popup(W / 2, 286, `+${event.bonus}`, '#fde047', true, 1.15); state.flashUntil = now + 190; state.flashColor = 'rgba(253, 224, 71, 0.2)'; state.shakeUntil = now + 220;
      }
      else if (event.type === 'stageStart') {
        const def = Core.STAGES[event.stage - 1];
        state.banner = { title: format(t('bombjack.stageBanner'), { stage: event.stage }), sub: format(t('bombjack.stageBannerSub'), { bombs: def.bombs.length, mummies: def.mummies.length }), until: now + 1150 };
      }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) {
          burst(W / 2, 320, '#fde047', 52, 250, true); burst(W / 2, 320, '#fb923c', 26, 210);
          state.banner = { title: t('bombjack.wonBanner'), sub: format(t('bombjack.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 };
        } else {
          state.banner = { title: t('bombjack.lostBanner'), sub: format(t('bombjack.lostBannerSub'), { score: event.score }), until: now + 1550 };
        }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; heldJump.clear(); pointerSteer.clear(); pointerJump.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.pulseJumpUntil = 0; state.accumulator = 0; if (state.game) Core.setJump(state.game, false); }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); if (state.lastSteer !== dir) { Core.setMove(g, dir || null); state.lastSteer = dir; updateButtonStates(); }
      Core.setJump(g, jumpHeld());
      if (!g.player.grounded && !g.player.onVine) {
        // tiny float sparkles under cape while holding jump
        state.dustTimer += delta;
        if (jumpHeld() && state.dustTimer > 0.09) {
          state.dustTimer = 0;
          state.particles.push({ x: g.player.x + (Math.random() - 0.5) * 18, y: g.player.y - 18 + Math.random() * 10, vx: (Math.random() - 0.5) * 20, vy: 26 + Math.random() * 20, life: 0.28, maxLife: 0.28, color: Math.random() < 0.5 ? '#fef08a' : '#fda4af', size: 1.4 + Math.random() * 1.4, star: false, rot: 0 });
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
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.dustTimer = 0;
    const def = Core.STAGES[0];
    state.banner = { title: format(t('bombjack.stageBanner'), { stage: 1 }), sub: format(t('bombjack.stageBannerSub'), { bombs: def.bombs.length, mummies: def.mummies.length }), until: performance.now() + 1150 };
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
      event.preventDefault(); heldJump.add(event.code || key); Core.setJump(state.game, true); updateButtonStates();
    }
  });
  document.addEventListener('keyup', (event) => { const dir = dirFromKey(event.key); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); syncMove(); } if (isJumpKey(event.key)) { heldJump.delete(event.code || event.key); updateButtonStates(); } });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindMove(btn, dir) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerSteer.set(event.pointerId, dir); syncMove(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) syncMove(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseSteer = dir; state.pulseUntil = performance.now() + 190; syncMove(); updateButtonStates(); } });
  }
  bindMove(leftButton, 'left'); bindMove(rightButton, 'right');
  jumpButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { jumpButton.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerJump.add(event.pointerId); Core.setJump(state.game, true); updateButtonStates(); canvas.focus({ preventScroll: true }); });
  const releaseJump = (event) => { if (pointerJump.delete(event.pointerId)) updateButtonStates(); };
  jumpButton.addEventListener('pointerup', releaseJump); jumpButton.addEventListener('pointercancel', releaseJump); jumpButton.addEventListener('lostpointercapture', releaseJump);
  jumpButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseJumpUntil = performance.now() + 320; Core.setJump(state.game, true); updateButtonStates(); } });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.BombJackGame = { getState: () => state.game, getBest: () => state.best };
})();
