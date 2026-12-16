(function () {
  const Core = window.SnowBrosCore;
  if (!Core) return;
  const canvas = document.getElementById('snowbros-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('snowbros-journey'), journeyTitle = $('snowbros-journey-title'), journeyText = $('snowbros-journey-text'), journeyNext = $('snowbros-journey-next');
  const logEl = $('snowbros-log'), statusDot = $('snowbros-status-dot'), statusText = $('snowbros-status-text');
  const scoreEl = $('snowbros-score'), livesEl = $('snowbros-lives'), stageEl = $('snowbros-stage'), enemiesEl = $('snowbros-enemies'), remainingEl = $('snowbros-remaining'), bestEl = $('snowbros-best');
  const newButton = $('snowbros-new'), leftButton = $('snowbros-left'), rightButton = $('snowbros-right'), jumpButton = $('snowbros-jump'), snowButton = $('snowbros-snow');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, GROUND_Y = Core.GROUND_Y, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-snow-bros-best';
  const ICES = Core.ICES, PALETTE = ['#c084fc', '#2dd4bf', '#fb923c', '#fb7185', '#a3e635', '#facc15'];
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0,
    jumpActiveUntil: 0, snowPulseUntil: 0, snowHeld: false, runTime: 0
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
  function isSnowKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === 'z' || k === 'j' || k === 'x' || k === 'k'; }
  function aimDir() { const d = activeDir(); if (d === 'left') return -1; if (d === 'right') return 1; return state.game.player ? state.game.player.facing : 1; }

  function drawBackdrop(now) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0b1a33'); sky.addColorStop(0.45, '#1e3a5f'); sky.addColorStop(0.82, '#315c86'); sky.addColorStop(1, '#0f172a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // moon and halo
    const halo = ctx.createRadialGradient(590, 150, 20, 590, 150, 150);
    halo.addColorStop(0, 'rgba(224, 242, 254, 0.34)'); halo.addColorStop(1, 'rgba(224, 242, 254, 0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(590, 150, 150, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f0f9ff'; ctx.beginPath(); ctx.arc(590, 150, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.55)'; ctx.beginPath(); ctx.arc(578, 140, 8, 0, Math.PI * 2); ctx.arc(604, 162, 11, 0, Math.PI * 2); ctx.arc(596, 132, 5, 0, Math.PI * 2); ctx.fill();
    // stars
    for (let i = 0; i < 34; i += 1) { const sx = (i * 191 + 37) % W, sy = HEADER_H + 18 + ((i * 97) % 280), tw = 0.35 + 0.45 * Math.abs(Math.sin(now / 700 + i * 1.7)); ctx.fillStyle = `rgba(224, 242, 254, ${tw.toFixed(2)})`; ctx.beginPath(); ctx.arc(sx, sy, 1 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill(); }
    // distant mountains
    const peaks = [[-40, 520, 150], [140, 520, 260], [360, 520, 170], [560, 520, 290], [760, 520, 190]];
    for (const [mx, my, mh] of peaks) {
      const mg = ctx.createLinearGradient(0, my - mh, 0, my);
      mg.addColorStop(0, '#cfe6f7'); mg.addColorStop(0.28, '#7fa8c9'); mg.addColorStop(0.6, '#33577a'); mg.addColorStop(1, '#1b3350');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.moveTo(mx - mh * 0.85, my); ctx.lineTo(mx, my - mh); ctx.lineTo(mx + mh * 0.85, my); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(241, 249, 255, 0.6)'; ctx.beginPath(); ctx.moveTo(mx, my - mh); ctx.lineTo(mx + mh * 0.24, my - mh * 0.66); ctx.lineTo(mx + mh * 0.05, my - mh * 0.72); ctx.lineTo(mx - mh * 0.12, my - mh * 0.62); ctx.lineTo(mx - mh * 0.26, my - mh * 0.68); ctx.closePath(); ctx.fill();
    }
    // snowy pine silhouettes on the horizon
    for (let i = 0; i < 9; i += 1) {
      const px = 28 + i * 86, base = 548 + (i % 3) * 8, th = 80 + (i % 4) * 14;
      ctx.fillStyle = '#132b43'; ctx.beginPath(); ctx.moveTo(px, base - th); ctx.lineTo(px + 25, base); ctx.lineTo(px - 25, base); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(224, 242, 254, 0.35)'; ctx.beginPath(); ctx.moveTo(px, base - th + 8); ctx.lineTo(px + 11, base - th * 0.4); ctx.lineTo(px - 11, base - th * 0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#102238'; ctx.fillRect(px - 3, base, 6, 18);
    }
    // frozen lake band
    const lake = ctx.createLinearGradient(0, 540, 0, GROUND_Y);
    lake.addColorStop(0, 'rgba(125, 211, 252, 0.24)'); lake.addColorStop(0.4, 'rgba(56, 189, 248, 0.16)'); lake.addColorStop(1, 'rgba(14, 116, 144, 0.22)');
    ctx.fillStyle = lake; ctx.fillRect(0, 540, W, GROUND_Y - 540);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.18)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i += 1) { ctx.beginPath(); ctx.moveTo(40 + i * 130, 558 + (i % 2) * 12); ctx.lineTo(150 + i * 130, 572 + (i % 2) * 8); ctx.stroke(); }
    // falling snow
    for (let i = 0; i < 46; i += 1) {
      const fx = ((i * 173 + now / 1000 * (18 + (i % 5) * 6)) % (W + 30)) - 15;
      const fy = HEADER_H + ((i * 97 + now / 1000 * (28 + (i % 3) * 12)) % (H - HEADER_H));
      const fr = 1 + (i % 3) * 0.75;
      ctx.fillStyle = `rgba(241, 249, 255, ${0.35 + 0.4 * Math.abs(Math.sin(now / 800 + i))})`;
      ctx.beginPath(); ctx.arc(fx + Math.sin(now / 900 + i) * 9, fy, fr, 0, Math.PI * 2); ctx.fill();
    }
    // snow ground
    const ground = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    ground.addColorStop(0, '#f0f9ff'); ground.addColorStop(0.16, '#cbe7f8'); ground.addColorStop(0.5, '#8dc2e3'); ground.addColorStop(1, '#3c6f96');
    ctx.fillStyle = ground; ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'; ctx.beginPath();
    ctx.moveTo(0, GROUND_Y + 6);
    for (let x = 0; x <= W; x += 30) ctx.lineTo(x, GROUND_Y + Math.sin(x / 46) * 3 + (x % 60 === 0 ? 2 : 0));
    ctx.lineTo(W, GROUND_Y + 14); ctx.lineTo(0, GROUND_Y + 14); ctx.closePath(); ctx.fill();
  }

  function drawPlatforms() {
    for (const plat of ICES) {
      const w = plat.x1 - plat.x0, x = plat.x0, y = plat.y;
      // icicles below
      ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
      for (let ix = x + 12; ix < x + w - 8; ix += 26) { const ih = 8 + ((ix * 7) % 12); ctx.beginPath(); ctx.moveTo(ix - 5, y + 17); ctx.lineTo(ix, y + 17 + ih); ctx.lineTo(ix + 5, y + 17); ctx.closePath(); ctx.fill(); }
      const ig = ctx.createLinearGradient(0, y, 0, y + 20);
      ig.addColorStop(0, '#bae6fd'); ig.addColorStop(0.35, '#38bdf8'); ig.addColorStop(1, '#075985');
      ctx.save(); ctx.shadowColor = 'rgba(125, 211, 252, 0.65)'; ctx.shadowBlur = 12;
      ctx.fillStyle = ig; rr(x, y, w, 18, 9); ctx.fill(); ctx.restore();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)'; ctx.lineWidth = 2; rr(x + 1, y + 1, w - 2, 16, 8); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)'; rr(x + 10, y + 4, w * 0.35, 4, 2); ctx.fill();
      // snow cap
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(x - 2, y + 7);
      for (let sx = x - 2; sx <= x + w + 2; sx += 16) ctx.lineTo(sx, y + 1 + Math.sin(sx / 22) * 2.2);
      ctx.lineTo(x + w + 2, y + 9); ctx.lineTo(x - 2, y + 9); ctx.closePath(); ctx.fill();
    }
  }

  function drawSnowflakePuff(x, y, size, alpha) {
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.fillStyle = '#f0f9ff'; ctx.beginPath(); ctx.arc(x, y, size, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(125, 211, 252, 0.65)'; ctx.beginPath(); ctx.arc(x - size * 0.25, y - size * 0.25, size * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawProjectiles(g, now) {
    for (const b of g.projectiles) {
      const a = clamp(b.life / 0.22, 0, 1);
      for (let i = 3; i >= 1; i -= 1) {
        const tx = b.x - Math.sign(b.vx) * i * 12, tfade = a * (1 - i * 0.22);
        drawSnowflakePuff(tx, b.y + Math.sin(now / 60 + i) * 2, 7 - i * 1.4, Math.max(0, tfade));
      }
      ctx.save(); ctx.shadowColor = '#bae6fd'; ctx.shadowBlur = 12;
      drawSnowflakePuff(b.x, b.y, 8.5, 1);
      ctx.restore();
      ctx.fillStyle = '#0ea5e9'; ctx.beginPath();
      for (let i = 0; i < 6; i += 1) { const ang = now / 220 + i * Math.PI / 3, r = 3.2; if (i === 0) ctx.moveTo(b.x + Math.cos(ang) * r, b.y + Math.sin(ang) * r); else ctx.lineTo(b.x + Math.cos(ang) * r, b.y + Math.sin(ang) * r); }
      ctx.closePath(); ctx.fill();
    }
  }

  function drawEnemyPips(e) {
    for (let i = 0; i < Core.SNOW_MAX; i += 1) {
      const px = e.x - 13 + i * 8.6, py = e.y - 55;
      ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fillStyle = i < e.snow ? '#f0f9ff' : 'rgba(15, 23, 42, 0.45)'; ctx.fill();
      ctx.strokeStyle = i < e.snow ? '#38bdf8' : 'rgba(224, 242, 254, 0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }

  function drawEnemy(e, g, now) {
    if (e.snowball) {
      const cx = e.x, cy = e.y - Core.SNOWBALL_RADIUS, rad = Core.SNOWBALL_RADIUS;
      const spin = e.rolling ? (now / 1000) * (e.vx >= 0 ? 1 : -1) * 9 : 0;
      ctx.save();
      if (e.rolling) {
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = 1; i <= 3; i += 1) { const off = -Math.sign(e.vx) * (rad + 8 + i * 7); ctx.globalAlpha = 0.5 - i * 0.13; ctx.beginPath(); ctx.moveTo(cx + off, cy - 11); ctx.lineTo(cx + off, cy + 11); ctx.stroke(); }
        ctx.globalAlpha = 1;
      }
      ctx.shadowColor = e.rolling ? '#7dd3fc' : 'rgba(125, 211, 252, 0.7)'; ctx.shadowBlur = e.rolling ? 18 : 10;
      const sg = ctx.createRadialGradient(cx - rad * 0.35, cy - rad * 0.4, rad * 0.15, cx, cy, rad);
      sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.55, '#e0f2fe'); sg.addColorStop(1, '#7dd3fc');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
      // swirl ridges rotating with roll
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)'; ctx.lineWidth = 2.2;
      for (let i = 0; i < 3; i += 1) {
        const a = spin + i * (Math.PI * 2 / 3);
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rad * 0.36, cy + Math.sin(a) * rad * 0.36, rad * 0.44, a + 0.4, a + 2.1); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'; ctx.beginPath(); ctx.ellipse(cx - rad * 0.32, cy - rad * 0.42, rad * 0.34, rad * 0.18, -0.6, 0, Math.PI * 2); ctx.fill();
      // bounce pips
      for (let i = 0; i < Core.SNOWBALL_BOUNCES; i += 1) { ctx.beginPath(); ctx.arc(cx - 7 + i * 14, cy - rad - 9, 2.7, 0, Math.PI * 2); ctx.fillStyle = i < e.bouncesLeft ? '#fde047' : 'rgba(15, 23, 42, 0.45)'; ctx.fill(); }
      ctx.restore();
      return;
    }
    const col = PALETTE[(e.id - 1) % PALETTE.length];
    const bob = Math.sin(now / 150 + e.id) * 1.8;
    const facing = e.dir >= 0 ? 1 : -1;
    ctx.save(); ctx.translate(e.x, e.y + bob);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.3)'; ctx.beginPath(); ctx.ellipse(0, 1 - bob, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
    // feet
    const step = Math.sin(now / 90 + e.id) * 4;
    ctx.fillStyle = '#0f172a'; rr(-11 + step, -6, 9, 7, 3); ctx.fill(); rr(2 - step, -6, 9, 7, 3); ctx.fill();
    // body
    ctx.save(); ctx.scale(facing, 1);
    ctx.fillStyle = col; ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, -23, 15, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // belly
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)'; ctx.beginPath(); ctx.ellipse(0, -18, 8, 9, 0, 0, Math.PI * 2); ctx.fill();
    // horns
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.moveTo(-11, -35); ctx.lineTo(-14, -45); ctx.lineTo(-5, -38); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(11, -35); ctx.lineTo(14, -45); ctx.lineTo(5, -38); ctx.closePath(); ctx.fill();
    // eyes
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-5, -28, 4.2, 0, Math.PI * 2); ctx.arc(5, -28, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-4, -27, 2, 0, Math.PI * 2); ctx.arc(6, -27, 2, 0, Math.PI * 2); ctx.fill();
    // brows + mouth
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-9, -34); ctx.lineTo(-2, -32); ctx.moveTo(9, -34); ctx.lineTo(2, -32); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -18, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-2.5, -16); ctx.lineTo(-1, -13); ctx.lineTo(0.5, -16); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(1.5, -16); ctx.lineTo(3, -13); ctx.lineTo(4.5, -16); ctx.closePath(); ctx.fill();
    // snow coating from hits
    for (let i = 0; i < e.snow; i += 1) {
      const ang = -2.2 + i * 0.7 + (i % 2) * 0.2, sx = Math.cos(ang) * 12, sy = -23 + Math.sin(ang) * 14;
      ctx.fillStyle = 'rgba(248, 250, 252, 0.94)'; ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(sx, sy, 7 - (i % 2) * 1.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    if (e.snow >= 3) { ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(0, -38, 9, Math.PI, 0); ctx.quadraticCurveTo(10, -32, 0, -34); ctx.quadraticCurveTo(-10, -32, -9, -38); ctx.fill(); }
    ctx.restore();
    ctx.restore();
    drawEnemyPips(e);
  }

  function drawPlayer(g, now) {
    const p = g.player;
    if (g.phase === 'playing' && p.invuln > 0 && Math.floor(now / 65) % 2 === 0) return;
    const facing = p.facing >= 0 ? 1 : -1, air = !p.grounded, run = Math.abs(p.vx) > 20 && p.grounded;
    const bob = air ? 0 : Math.abs(Math.sin(now / 95)) * (run ? 3 : 1);
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)'; ctx.beginPath(); ctx.ellipse(0, 2, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, -bob);
    // boots
    const step = run ? Math.sin(now / 70) * 4 : 0;
    ctx.fillStyle = '#1d4ed8'; rr(-12 + step, -8, 11, 8, 3); ctx.fill(); rr(1 - step, -8, 11, 8, 3); ctx.fill();
    ctx.fillStyle = '#bfdbfe'; rr(-12 + step, -8, 11, 3, 2); ctx.fill(); rr(1 - step, -8, 11, 3, 2); ctx.fill();
    ctx.scale(facing, 1);
    // body snowball
    const bg = ctx.createRadialGradient(-5, -20, 3, 0, -19, 17);
    bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.65, '#e0f2fe'); bg.addColorStop(1, '#93c5fd');
    ctx.fillStyle = bg; ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -20, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // buttons
    ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(0, -24, 2.5, 0, Math.PI * 2); ctx.arc(0, -15, 2.5, 0, Math.PI * 2); ctx.fill();
    // arms / mittens
    ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    const armY = p.snowTimer > Core.SNOW_COOLDOWN * 0.45 ? -26 : -22;
    ctx.beginPath(); ctx.moveTo(-11, -23); ctx.lineTo(-20, p.snowTimer > 0.08 ? -27 : -15); ctx.moveTo(11, -23); ctx.lineTo(20, armY); ctx.stroke();
    ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.arc(20, armY, 4.5, 0, Math.PI * 2); ctx.arc(-20, p.snowTimer > 0.08 ? -27 : -15, 4.5, 0, Math.PI * 2); ctx.fill();
    // scarf
    ctx.fillStyle = '#f43f5e'; rr(-10, -35, 20, 6, 3); ctx.fill();
    const flap = Math.sin(now / 130) * 3;
    ctx.beginPath(); ctx.moveTo(-9, -33); ctx.lineTo(-22, -28 + flap); ctx.lineTo(-19, -20 + flap); ctx.lineTo(-8, -28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fb7185'; rr(-20, -26 + flap, 4, 3, 1.5); ctx.fill();
    // head
    const hg = ctx.createRadialGradient(-4, -40, 2, 0, -40, 12);
    hg.addColorStop(0, '#ffffff'); hg.addColorStop(0.7, '#e0f2fe'); hg.addColorStop(1, '#93c5fd');
    ctx.fillStyle = hg; ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -41, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // eyes and carrot nose
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(3, -43, 2, 0, Math.PI * 2); ctx.arc(8, -43, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(8, -40); ctx.lineTo(20, -38); ctx.lineTo(8, -36); ctx.closePath(); ctx.fill();
    // ice bucket helmet
    const hb = ctx.createLinearGradient(0, -58, 0, -45); hb.addColorStop(0, '#bae6fd'); hb.addColorStop(0.55, '#38bdf8'); hb.addColorStop(1, '#0369a1');
    ctx.fillStyle = hb; ctx.strokeStyle = '#0c4a6e'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-12, -46); ctx.lineTo(-9, -56); ctx.lineTo(9, -56); ctx.lineTo(12, -46); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e0f2fe'; rr(-14, -48, 28, 4, 2); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(-9, -50, 2.3, 0, Math.PI * 2); ctx.fill();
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
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fef08a'; ctx.font = `${p.big ? '900 25px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(8, 20, 38, 0.85)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#0c4a6e'); header.addColorStop(1, '#082f49');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.7)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e0f2fe'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('snowbros.logo'), 26, 23);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.72)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('snowbros.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#bae6fd'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('snowbros.headerStage'), { stage: g.stage, total: g.maxStage }), W - 26, 15);
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('snowbros.headerLives'), { lives: g.lives }), W - 26, 30);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('snowbros.headerEnemies'), { enemies: g.enemies.length }), W - 26, 45);
    const frac = clamp(g.enemies.filter((e) => e.snowball).length / Math.max(1, Core.STAGES[g.stage - 1].enemies.length), 0, 1), bw = W - 230;
    ctx.fillStyle = 'rgba(186, 230, 253, 0.16)'; rr(26, HEADER_H - 10, bw, 5, 2.5); ctx.fill();
    ctx.fillStyle = '#7dd3fc'; rr(26, HEADER_H - 10, Math.max(3, bw * frac), 5, 2.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 490, height = 78, x = (W - width) / 2, y = 244;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(8, 30, 52, 0.94)'; ctx.fill(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#e0f2fe'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.9)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now); drawPlatforms();
    drawProjectiles(g, now);
    for (const e of g.enemies) drawEnemy(e, g, now);
    drawPlayer(g, now);
    drawEffects();
    // stage pips
    const pipY = H - 15;
    for (let i = 0; i < g.maxStage; i += 1) { ctx.fillStyle = i < g.stage ? '#fde047' : 'rgba(224, 242, 254, 0.3)'; ctx.beginPath(); ctx.arc(W / 2 - 18 + i * 18, pipY, 4, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('snowbros.readyStatus');
    if (g.phase === 'won') return t('snowbros.wonStatus');
    if (g.phase === 'lost') return t('snowbros.lostStatus');
    return format(t('snowbros.playingStatus'), { stage: g.stage, total: g.maxStage, enemies: g.enemies.length });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); stageEl.textContent = `${g.stage} / ${g.maxStage}`; enemiesEl.textContent = String(g.enemies.length); remainingEl.textContent = String(g.enemies.length);
    bestEl.textContent = state.best === null ? t('snowbros.bestNone') : format(t('snowbros.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir();
    [leftButton, rightButton, jumpButton, snowButton].forEach((b) => { b.disabled = !playing; });
    leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right');
    jumpButton.classList.toggle('is-active', performance.now() < state.jumpActiveUntil); snowButton.classList.toggle('is-active', state.snowHeld || performance.now() < state.snowPulseUntil);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('snowbros.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') {
      journeyTitle.textContent = t('snowbros.readyTitle'); journeyText.textContent = t('snowbros.readyText'); journeyNext.textContent = t('snowbros.startRun');
      journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return;
    }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('snowbros.readyTitle'); journeyText.textContent = t('snowbros.readyText'); journeyNext.textContent = t('snowbros.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('snowbros.wonTitle'); journeyText.textContent = format(t('snowbros.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('snowbros.playAgain'); }
    else { journeyTitle.textContent = t('snowbros.lostTitle'); journeyText.textContent = format(t('snowbros.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('snowbros.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0.3 + Math.random() * 0.4, maxLife: 0.7, color, size: 1.7 + Math.random() * 2.5, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 70, W - 70), y: clamp(y, HEADER_H + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 150 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'jump') { burst(event.x, event.y - 2, 'rgba(224, 242, 254, 0.9)', 7, 65); }
      else if (event.type === 'shootSnow') { burst(event.x, event.y, '#e0f2fe', 4, 40); }
      else if (event.type === 'snowHit') {
        burst(event.x, event.y, '#f0f9ff', 7, 110); burst(event.x, event.y, '#7dd3fc', 4, 80);
        if (event.snow < event.maxSnow) popup(event.x, event.y - 30, `${event.snow} / ${event.maxSnow}`, '#bae6fd', false, 0.55);
      }
      else if (event.type === 'snowballFormed') {
        burst(event.x, event.y, '#ffffff', 26, 190, true); burst(event.x, event.y, '#7dd3fc', 14, 160); ring(event.x, event.y, 'rgba(125, 211, 252, ALPHA)', 0.5);
        popup(event.x, event.y - 30, `${t('snowbros.snowballPopup')} +${event.points}`, '#e0f2fe', true, 1.05); state.flashUntil = now + 110; state.flashColor = 'rgba(186, 230, 253, 0.18)';
      }
      else if (event.type === 'pushSnowball') { burst(event.x, event.y + 12, '#e0f2fe', 10, 120); ring(event.x, event.y, 'rgba(224, 242, 254, ALPHA)', 0.35); }
      else if (event.type === 'killEnemy') {
        burst(event.x, event.y, '#f0f9ff', 20, 200, true); burst(event.x, event.y, '#fde047', 12, 160); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.5);
        popup(event.x, event.y - 26, `+${event.points}${event.chain > 1 ? ` ×${event.chain}` : ''}`, '#fef08a', event.chain > 1, 0.95);
        state.shakeUntil = now + 160;
      }
      else if (event.type === 'snowballGone') { burst(event.x, event.y, '#bae6fd', 14, 150); popup(event.x, event.y - 24, t('snowbros.meltPopup'), '#bae6fd', false, 0.8); }
      else if (event.type === 'stageClear') {
        state.banner = { title: format(t('snowbros.stageClearBanner'), { stage: event.stage }), sub: format(t('snowbros.stageClearBannerSub'), { bonus: event.bonus }), until: now + 1000 };
        burst(W / 2, 330, '#fde047', 30, 230, true);
      }
      else if (event.type === 'stageStart') {
        state.banner = { title: format(t('snowbros.stageBanner'), { stage: event.stage }), sub: t('snowbros.stageBannerSub'), until: now + 1200 };
        state.logLang = null; state.logLength = -1; renderLog();
      }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 24, 200); burst(event.x, event.y, '#e0f2fe', 12, 140); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55);
        popup(event.x, event.y - 36, t('snowbros.hitPopup'), '#fda4af', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320; state.snowHeld = false;
      }
      else if (event.type === 'respawn') { ring(event.x, event.y - 22, 'rgba(186, 230, 253, ALPHA)', 0.55); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 320, '#fde047', 48, 250, true); burst(W / 2, 320, '#7dd3fc', 26, 210); state.banner = { title: t('snowbros.wonBanner'), sub: format(t('snowbros.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 }; }
        else { state.banner = { title: t('snowbros.lostBanner'), sub: format(t('snowbros.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; pointerSteer.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; state.snowHeld = false; if (state.game) Core.setMove(state.game, null); }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function pressJump() { if (state.game.phase !== 'playing') return; state.jumpActiveUntil = performance.now() + 150; Core.jump(state.game); updateButtonStates(); }
  function emitSnow() {
    if (state.game.phase !== 'playing') return false;
    const ev = Core.fireSnow(state.game, aimDir());
    if (ev.length) { handleEvents(ev); state.snowPulseUntil = performance.now() + 120; }
    return ev.length > 0;
  }
  function pressSnow() { const ok = emitSnow(); updateButtonStates(); return ok; }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); if (state.lastSteer !== dir) { Core.setMove(g, dir || null); state.lastSteer = dir; updateButtonStates(); }
      if (state.snowHeld) emitSnow();
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev); state.accumulator -= FIXED_STEP; steps += 1; }
      if (steps >= 12 || state.game.phase !== 'playing') state.accumulator = 0;
      state.runTime += delta; updateButtonStates();
    } else state.accumulator = 0;
    state.hudTimer += delta;
    if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInputState(); state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now(); state.runTime = 0;
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.jumpActiveUntil = 0; state.snowPulseUntil = 0; state.snowHeld = false;
    state.banner = { title: t('snowbros.bannerTitle'), sub: t('snowbros.bannerSub'), until: performance.now() + 1300 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return; }
    if (isJumpKey(raw)) { if (target && target.closest && target.closest('button, a') && key === ' ') return; event.preventDefault(); if (!event.repeat) pressJump(); return; }
    if (isSnowKey(raw)) { event.preventDefault(); if (!event.repeat) { state.snowHeld = true; pressSnow(); } return; }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); syncMove(); }
    if (isSnowKey(event.key)) { state.snowHeld = false; updateButtonStates(); }
  });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindMove(btn, dir) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerSteer.set(event.pointerId, dir); syncMove(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) syncMove(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseSteer = dir; state.pulseUntil = performance.now() + 190; syncMove(); updateButtonStates(); } });
  }
  bindMove(leftButton, 'left'); bindMove(rightButton, 'right');
  jumpButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase !== 'playing') return; pressJump(); canvas.focus({ preventScroll: true }); });
  jumpButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressJump(); });
  snowButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { snowButton.setPointerCapture(event.pointerId); } catch (e) {} state.snowHeld = true; pressSnow(); canvas.focus({ preventScroll: true }); });
  const snowRelease = () => { state.snowHeld = false; updateButtonStates(); };
  snowButton.addEventListener('pointerup', snowRelease); snowButton.addEventListener('pointercancel', snowRelease); snowButton.addEventListener('lostpointercapture', snowRelease);
  snowButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressSnow(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.SnowBrosGame = { getState: () => state.game, getBest: () => state.best };
})();
