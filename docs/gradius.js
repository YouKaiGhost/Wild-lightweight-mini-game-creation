(function () {
  const Core = window.GradiusCore;
  if (!Core) return;
  const canvas = document.getElementById('gradius-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('gradius-journey'), journeyTitle = $('gradius-journey-title'), journeyText = $('gradius-journey-text'), journeyNext = $('gradius-journey-next');
  const logEl = $('gradius-log'), statusDot = $('gradius-status-dot'), statusText = $('gradius-status-text');
  const scoreEl = $('gradius-score'), stageEl = $('gradius-stage'), livesEl = $('gradius-lives'), capsulesEl = $('gradius-capsules'), cursorEl = $('gradius-cursor'), bestEl = $('gradius-best');
  const newButton = $('gradius-new'), upButton = $('gradius-up'), downButton = $('gradius-down'), fireButton = $('gradius-fire'), powerButton = $('gradius-power');
  const meterCells = Array.from(document.querySelectorAll('.gradius-meter-cell'));
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-gradius-best';
  const ENEMY_COLORS = [
    { main: '#fb7185', light: '#fecdd3', dark: '#881337' },
    { main: '#fbbf24', light: '#fef3c7', dark: '#78350f' },
    { main: '#a78bfa', light: '#ede9fe', dark: '#4c1d95' }
  ];
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, muzzleUntil: 0, missileMuzzleUntil: 0
  };
  const heldDirs = [];
  const heldFire = new Set();
  const pointerSteer = new Map();
  const pointerFire = new Set();

  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function currentSteer() {
    if (pointerSteer.size) { let last = null; for (const v of pointerSteer.values()) last = v; return last; }
    if (heldDirs.length) return heldDirs[heldDirs.length - 1] === 'up' ? -1 : 1;
    if (state.pulseSteer && performance.now() < state.pulseUntil) return state.pulseSteer;
    return null;
  }
  function firingHeld() { return heldFire.size > 0 || pointerFire.size > 0; }

  function drawBackground(game, now) {
    const tsec = now / 1000;
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H);
    bg.addColorStop(0, '#05071a'); bg.addColorStop(0.48, '#0d1738'); bg.addColorStop(0.82, '#1a143c'); bg.addColorStop(1, '#080b20');
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    const n1 = ctx.createRadialGradient(570, 220, 20, 570, 220, 260);
    n1.addColorStop(0, 'rgba(168, 85, 247, 0.18)'); n1.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = n1; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    const n2 = ctx.createRadialGradient(150, 420, 20, 150, 420, 260);
    n2.addColorStop(0, 'rgba(56, 189, 248, 0.14)'); n2.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = n2; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // planet
    ctx.save();
    const py = 578, pr = 190;
    const pg = ctx.createRadialGradient(590, py - 40, 20, 590, py, pr);
    pg.addColorStop(0, '#5b3a8f'); pg.addColorStop(0.5, '#2d1f63'); pg.addColorStop(1, '#100b2c');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(590, py, pr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.14)'; ctx.lineWidth = 4;
    for (let i = 0; i < 4; i += 1) { ctx.beginPath(); ctx.ellipse(590, py, pr - 22 - i * 26, 36 + i * 12, -0.12, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); }
    ctx.restore();
    // parallax stars
    for (let layer = 0; layer < 3; layer += 1) {
      const speed = 18 + layer * 30, count = 20 + layer * 12;
      for (let i = 0; i < count; i += 1) {
        const x = (((i * 137 + layer * 59) - tsec * speed) % W + W) % W;
        const y = HEADER_H + 18 + ((i * 97 + layer * 41) % (H - HEADER_H - 90));
        const a = 0.22 + layer * 0.16 + 0.22 * Math.abs(Math.sin(now / 700 + i * 1.1 + layer));
        ctx.fillStyle = `rgba(224, 242, 254, ${a})`;
        const r = layer === 2 ? 2.1 : layer === 1 ? 1.5 : 1.1;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        if (layer === 2 && i % 7 === 0) { ctx.strokeStyle = `rgba(224, 242, 254, ${a * 0.5})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26, y); ctx.stroke(); }
      }
    }
    // fast streaks
    for (let i = 0; i < 10; i += 1) {
      const x = ((i * 211 - tsec * 210) % (W + 80) + W + 80) % (W + 80) - 40;
      const y = HEADER_H + 30 + ((i * 109) % (H - HEADER_H - 140));
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.14)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 42, y); ctx.stroke();
    }
    // scrolling lunar ridge at bottom
    ctx.fillStyle = 'rgba(8, 8, 25, 0.92)';
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 24) {
      const wx = x + ((tsec * 34) % 24);
      const h = 584 + Math.sin(wx * 0.011) * 16 + Math.sin(wx * 0.031 + 1.3) * 8;
      ctx.lineTo(x, h);
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(165, 180, 252, 0.24)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) { const wx = x + ((tsec * 34) % 24); const h = 584 + Math.sin(wx * 0.011) * 16 + Math.sin(wx * 0.031 + 1.3) * 8; if (x === 0) ctx.moveTo(x, h); else ctx.lineTo(x, h); }
    ctx.stroke();
    const vig = ctx.createRadialGradient(360, 340, 260, 360, 340, 590);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawPlayer(game, now) {
    const p = game.player; if (!p) return;
    const x = p.x, y = p.y;
    // option drones
    for (let i = 0; i < p.options.length; i += 1) {
      const pos = Core.optionPos(p, i);
      const pulse = 0.7 + 0.3 * Math.sin(now / 160 + i * 1.7);
      ctx.save(); ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 16;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)'; ctx.beginPath(); ctx.arc(pos.x, pos.y, 15 * pulse + 4, 0, Math.PI * 2); ctx.fill();
      const og = ctx.createRadialGradient(pos.x - 4, pos.y - 4, 1, pos.x, pos.y, 12);
      og.addColorStop(0, '#f0f9ff'); og.addColorStop(0.45, '#38bdf8'); og.addColorStop(1, '#1d4ed8');
      ctx.fillStyle = og; ctx.beginPath(); ctx.arc(pos.x, pos.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.restore();
    }
    ctx.save(); ctx.translate(x, y);
    if (p.invuln > 0) ctx.globalAlpha = 0.56 + 0.32 * Math.abs(Math.sin(now / 55));
    // engine flame
    const flick = 0.72 + 0.28 * Math.sin(now / 45);
    const fg = ctx.createLinearGradient(-20, 0, -58 - 12 * flick, 0);
    fg.addColorStop(0, '#fef9c3'); fg.addColorStop(0.35, '#fb923c'); fg.addColorStop(0.75, '#38bdf8'); fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.save(); ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 16;
    ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-20, -9); ctx.lineTo(-52 - 14 * flick, 0); ctx.lineTo(-20, 9); ctx.closePath(); ctx.fill();
    ctx.restore();
    // wings
    ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#1d4ed8'; ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-24, -22); ctx.lineTo(-2, -13); ctx.lineTo(10, -6); ctx.lineTo(24, -3); ctx.lineTo(10, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-24, 22); ctx.lineTo(-2, 13); ctx.lineTo(10, 6); ctx.lineTo(24, 3); ctx.lineTo(10, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    // fuselage
    const hg = ctx.createLinearGradient(-22, 0, 28, 0);
    hg.addColorStop(0, '#1e3a8a'); hg.addColorStop(0.55, '#e0f2fe'); hg.addColorStop(1, '#ffffff');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.moveTo(28, 0); ctx.lineTo(10, -9); ctx.lineTo(-18, -10); ctx.lineTo(-26, 0); ctx.lineTo(-18, 10); ctx.lineTo(10, 9); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 2; ctx.stroke();
    // cockpit
    ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.ellipse(5, 0, 9, 5.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fecdd3'; ctx.beginPath(); ctx.ellipse(3, -1.6, 3.4, 1.8, 0, 0, Math.PI * 2); ctx.fill();
    // weapon fittings
    if (p.gun === 'double') {
      ctx.fillStyle = '#38bdf8'; rr(10, -15, 18, 4, 2); ctx.fill(); rr(10, 11, 18, 4, 2); ctx.fill();
    } else if (p.gun === 'laser') {
      ctx.fillStyle = '#f0abfc'; rr(22, -2.6, 15, 5.2, 2.5); ctx.fill();
      ctx.fillStyle = 'rgba(240, 171, 252, 0.5)'; rr(30, -1.4, 12, 2.8, 1.4); ctx.fill();
    } else {
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(27, 0, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    if (p.missile) {
      ctx.fillStyle = '#f97316'; rr(-6, 15, 20, 6, 3); ctx.fill();
      ctx.fillStyle = '#fed7aa'; ctx.beginPath(); ctx.moveTo(14, 15); ctx.lineTo(21, 18); ctx.lineTo(14, 21); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f97316'; rr(-6, -21, 20, 6, 3); ctx.fill();
      ctx.fillStyle = '#fed7aa'; ctx.beginPath(); ctx.moveTo(14, -21); ctx.lineTo(21, -18); ctx.lineTo(14, -15); ctx.closePath(); ctx.fill();
    }
    // muzzle flash
    if (now < state.muzzleUntil) {
      ctx.save(); ctx.globalAlpha = 0.9; const mg = ctx.createRadialGradient(33, 0, 1, 33, 0, 20);
      mg.addColorStop(0, 'rgba(254, 249, 195, 0.95)'); mg.addColorStop(0.45, 'rgba(56, 189, 248, 0.55)'); mg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(33, 0, 20, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }

  function drawEnemy(e, now) {
    ctx.save(); ctx.translate(e.x, e.y);
    const flash = e.flash > 0;
    if (e.type === 'carrier') {
      const pulse = 0.72 + 0.28 * Math.sin(now / 160 + e.id);
      ctx.shadowColor = flash ? '#ffffff' : '#fbbf24'; ctx.shadowBlur = 16;
      const body = flash ? '#ffffff' : '#d97706';
      ctx.fillStyle = body; ctx.strokeStyle = flash ? '#ffffff' : '#fef3c7'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-23, 0); ctx.lineTo(-8, -17); ctx.lineTo(15, -18); ctx.lineTo(25, -7); ctx.lineTo(25, 7); ctx.lineTo(15, 18); ctx.lineTo(-8, 17); ctx.lineTo(-8, 8); ctx.lineTo(-15, 0); ctx.lineTo(-8, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = flash ? '#e2e8f0' : '#0f172a'; ctx.beginPath(); ctx.arc(2, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#38bdf8'; ctx.beginPath(); ctx.arc(2, 0, 6.5 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(0, -2, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#b45309'; ctx.beginPath(); ctx.moveTo(20, -8); ctx.lineTo(35, -12); ctx.lineTo(28, 0); ctx.lineTo(35, 12); ctx.lineTo(20, 8); ctx.closePath(); ctx.fill();
    } else {
      const col = ENEMY_COLORS[e.id % ENEMY_COLORS.length];
      const wob = Math.sin(now / 190 + e.id) * 1.4;
      ctx.translate(0, wob);
      ctx.shadowColor = col.main; ctx.shadowBlur = 12;
      const main = flash ? '#ffffff' : col.main, light = flash ? '#ffffff' : col.light, dark = flash ? '#e2e8f0' : col.dark;
      // engine glow at rear (right)
      ctx.fillStyle = 'rgba(251, 146, 60, 0.75)'; ctx.beginPath(); ctx.moveTo(16, -5); ctx.lineTo(30 + Math.sin(now / 50 + e.id) * 4, 0); ctx.lineTo(16, 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = dark; ctx.strokeStyle = light; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-4, -8); ctx.lineTo(8, -17); ctx.lineTo(18, -9); ctx.lineTo(15, 0); ctx.lineTo(18, 9); ctx.lineTo(8, 17); ctx.lineTo(-4, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = main; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-2, -5); ctx.lineTo(12, 0); ctx.lineTo(-2, 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#fef9c3'; ctx.beginPath(); ctx.ellipse(-4, 0, 4.2, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-5, 0, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawBoss(boss, now) {
    const x = boss.x, y = boss.y, flash = boss.flash > 0;
    if (x > W + 140) return;
    ctx.save(); ctx.translate(x, y);
    const pulse = 0.7 + 0.3 * Math.sin(now / 130);
    // side pods / wings
    ctx.shadowColor = flash ? '#ffffff' : '#f472b6'; ctx.shadowBlur = 18;
    ctx.fillStyle = flash ? '#ffffff' : '#334155'; ctx.strokeStyle = flash ? '#ffffff' : '#94a3b8'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(28, -42); ctx.lineTo(58, -66); ctx.lineTo(74, -42); ctx.lineTo(78, 42); ctx.lineTo(58, 66); ctx.lineTo(28, 42); ctx.lineTo(40, 20); ctx.lineTo(40, -20); ctx.closePath(); ctx.fill(); ctx.stroke();
    // main hull
    const hull = ctx.createLinearGradient(-55, -30, 35, 30);
    hull.addColorStop(0, flash ? '#ffffff' : '#1e293b'); hull.addColorStop(0.55, flash ? '#ffffff' : '#475569'); hull.addColorStop(1, flash ? '#f1f5f9' : '#0f172a');
    ctx.fillStyle = hull; ctx.beginPath(); ctx.ellipse(0, 0, 56, 38, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = flash ? '#ffffff' : '#cbd5e1'; ctx.lineWidth = 2.5; ctx.stroke();
    // armor plates
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-34, -18); ctx.lineTo(8, -18); ctx.moveTo(-34, 18); ctx.lineTo(8, 18); ctx.stroke();
    // core
    ctx.save(); ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 24;
    const cg = ctx.createRadialGradient(-18, -4, 2, -22, 0, 24);
    cg.addColorStop(0, '#fff1f2'); cg.addColorStop(0.4, '#fb7185'); cg.addColorStop(1, '#881337');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(-22, 0, 22 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#fecdd3'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(-22, 0, 17, 0, Math.PI * 2); ctx.stroke();
    // barrel
    ctx.fillStyle = flash ? '#fff' : '#0f172a'; rr(-62, -12, 16, 24, 5); ctx.fill();
    ctx.fillStyle = '#fb7185'; rr(-66, -7, 8, 14, 3); ctx.fill();
    ctx.restore();
  }

  function drawPickup(k, now) {
    const pulse = 0.72 + 0.28 * Math.sin(now / 150 + k.id);
    ctx.save(); ctx.translate(k.x, k.y);
    ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 18;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.2)'; ctx.beginPath(); ctx.arc(0, 0, 21 * pulse, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(-4, -4, 1, 0, 0, 13);
    g.addColorStop(0, '#fef9c3'); g.addColorStop(0.45, '#fbbf24'); g.addColorStop(1, '#b45309');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 7.2, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.arc(-3.5, -3.5, 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawBullets(game, now) {
    const p = game.player;
    // player bullets
    for (const b of game.bullets) {
      if (b.kind === 'laser') {
        ctx.save(); ctx.shadowColor = '#f0abfc'; ctx.shadowBlur = 16;
        const lg = ctx.createLinearGradient(b.x - 46, 0, b.x + 12, 0);
        lg.addColorStop(0, 'rgba(240, 171, 252, 0)'); lg.addColorStop(0.45, 'rgba(240, 171, 252, 0.8)'); lg.addColorStop(1, '#fdf4ff');
        ctx.strokeStyle = lg; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x - 46, b.y); ctx.lineTo(b.x + 12, b.y); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(b.x - 20, b.y); ctx.lineTo(b.x + 12, b.y); ctx.stroke();
        ctx.restore();
      } else if (b.kind === 'missile') {
        ctx.save(); ctx.translate(b.x, b.y);
        ctx.shadowColor = '#fb923c'; ctx.shadowBlur = 12;
        ctx.fillStyle = 'rgba(251, 146, 60, 0.85)'; ctx.beginPath(); ctx.moveTo(-8, -3); ctx.lineTo(-24 - Math.sin(now / 40) * 4, 0); ctx.lineTo(-8, 3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e2e8f0'; rr(-8, -4, 20, 8, 4); ctx.fill();
        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(12, -4); ctx.lineTo(19, 0); ctx.lineTo(12, 4); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else {
        const double = b.kind === 'double';
        ctx.save(); ctx.shadowColor = double ? '#38bdf8' : '#fde047'; ctx.shadowBlur = 12;
        const bg = ctx.createLinearGradient(b.x - 18, 0, b.x + 8, 0);
        if (double) { bg.addColorStop(0, 'rgba(56, 189, 248, 0)'); bg.addColorStop(0.45, '#38bdf8'); bg.addColorStop(1, '#f0f9ff'); }
        else { bg.addColorStop(0, 'rgba(253, 224, 71, 0)'); bg.addColorStop(0.45, '#fde047'); bg.addColorStop(1, '#fefce8'); }
        ctx.fillStyle = bg; rr(b.x - 18, b.y - 2.6, 25, 5.2, 2.6); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(b.x + 7, b.y, 2.6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    // enemy bullets
    ctx.save(); ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 13;
    for (const b of game.enemyBullets) {
      const grad = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, 8);
      grad.addColorStop(0, '#fff1f2'); grad.addColorStop(0.42, '#fb7185'); grad.addColorStop(1, '#9f1239');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // player engine trail particles
    if (p && game.phase === 'playing') {
      for (let i = 0; i < 3; i += 1) {
        const t = ((now / 220 + i / 3) % 1);
        ctx.fillStyle = `rgba(125, 211, 252, ${0.34 * (1 - t)})`;
        ctx.beginPath(); ctx.arc(p.x - 30 - t * 44, p.y + (i - 1) * 5 * t, 2.4 * (1 - t) + 0.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const a = Math.max(0, ring.life / ring.maxLife);
      ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3)));
      ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a; ctx.fillStyle = p.color;
      if (p.star) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
        ctx.beginPath();
        for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size; const ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); }
        ctx.closePath(); ctx.fill(); ctx.restore();
      } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }
    });
    ctx.globalAlpha = 1;
    state.popups.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fef08a';
      ctx.font = `${p.big ? '900 25px' : '900 17px'} "Trebuchet MS", "Segoe UI", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawHeader(game) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#16205a'); header.addColorStop(1, '#080d2a');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f0f9ff'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('gradius.logo'), 26, 23);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.65)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('gradius.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('gradius.headerStage'), { stage: game.stage, max: game.maxStage }), W - 26, 15);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(format(t('gradius.headerCapsules'), { capsules: game.player ? game.player.capsules : 0 }), W - 26, 31);
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(format(t('gradius.headerLives'), { lives: game.lives }), W - 26, 47);
    if (game.boss) {
      const b = game.boss, frac = clamp(b.hp / b.maxHp, 0, 1), bx = 168, bw = W - 336;
      ctx.textAlign = 'left'; ctx.fillStyle = '#fecdd3'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.fillText(t('gradius.bossBar'), bx, HEADER_H - 10);
      ctx.fillStyle = 'rgba(254, 205, 211, 0.16)'; rr(bx + 66, HEADER_H - 14, bw - 66, 7, 3.5); ctx.fill();
      ctx.fillStyle = '#fb7185'; rr(bx + 66, HEADER_H - 14, Math.max(3, (bw - 66) * frac), 7, 3.5); ctx.fill();
    } else {
      for (let i = 0; i < Core.MAX_STAGE; i += 1) {
        const px = 30 + i * 30, py = HEADER_H - 11;
        ctx.fillStyle = i < game.stage ? '#38bdf8' : 'rgba(186, 230, 253, 0.18)';
        rr(px, py, 22, 4, 2); ctx.fill();
      }
    }
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 206;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(6, 10, 32, 0.93)'; ctx.fill(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#f0f9ff'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.86)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 56);
    ctx.restore();
  }

  function drawFlash() {
    const now = performance.now(); if (now >= state.flashUntil) return;
    ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore();
  }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(g, now);
    for (const k of g.pickups) drawPickup(k, now);
    for (const e of g.enemies) drawEnemy(e, now);
    if (g.boss) drawBoss(g.boss, now);
    drawBullets(g, now);
    if (g.phase !== 'ready') drawPlayer(g, now);
    else if (g.player) drawPlayer({ x: Core.PLAYER_X, y: 326, options: [], missile: false, gun: 'single', invuln: 0 }, now);
    drawEffects();
    ctx.restore();
    drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('gradius.readyStatus');
    if (g.phase === 'won') return t('gradius.wonStatus');
    if (g.phase === 'lost') return t('gradius.lostStatus');
    if (g.boss) return format(t('gradius.bossStatus'), { stage: g.stage });
    return format(t('gradius.playingStatus'), { stage: g.stage, wave: g.waveIndex + 1, total: g.waves.length });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, p = g.player;
    scoreEl.textContent = String(g.score);
    stageEl.textContent = format(t('gradius.stageValue'), { stage: g.stage, max: g.maxStage });
    livesEl.textContent = String(g.lives);
    capsulesEl.textContent = format(t('gradius.capsulesValue'), { count: p ? p.capsules : 0, max: Core.MAX_CAPSULES });
    const item = p ? Core.cursorItem(p) : null;
    cursorEl.textContent = item ? t('gradius.powerName.' + item) : t('gradius.powerNone');
    bestEl.textContent = state.best === null ? t('gradius.bestNone') : format(t('gradius.bestLine'), { best: state.best });
    const active = p && p.capsules > 0 ? (p.capsules - 1) % Core.POWER_ITEMS.length : -1;
    meterCells.forEach((cell, i) => {
      const owned = p && ((i === 0 && p.speedLevel > 0) || (i === 1 && p.missile) || (i === 2 && p.gun === 'double') || (i === 3 && p.gun === 'laser') || (i === 4 && p.options.length > 0));
      cell.classList.toggle('is-active', i === active);
      cell.classList.toggle('is-owned', !!owned);
    });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing';
    [upButton, downButton, fireButton, powerButton].forEach((b) => { b.disabled = !playing; });
    const steer = currentSteer();
    upButton.classList.toggle('is-active', steer === -1);
    downButton.classList.toggle('is-active', steer === 1);
    fireButton.classList.toggle('is-active', pointerFire.size > 0 || heldFire.size > 0);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('gradius.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => {
      const p = document.createElement('p');
      p.className = `lock-line is-${entry.kind || 'narration'}`;
      p.textContent = format(t(entry.key), entry.values || {});
      logEl.appendChild(p);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') {
      journeyTitle.textContent = t('gradius.readyTitle');
      journeyText.textContent = t('gradius.readyText');
      journeyNext.textContent = t('gradius.startRun');
    } else if (g.phase === 'won') {
      journeyTitle.textContent = t('gradius.wonTitle');
      journeyText.textContent = format(t('gradius.wonText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('gradius.playAgain');
    } else {
      journeyTitle.textContent = t('gradius.lostTitle');
      journeyText.textContent = format(t('gradius.lostText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('gradius.playAgain');
    }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random());
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.36 + Math.random() * 0.42, maxLife: 0.78, color, size: 1.6 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI });
    }
  }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 70, W - 70), y, text, color: color || '#fef08a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 30 * dt; p.rot += dt * 4; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 155 * dt; r.life -= dt; });
    state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; });
    state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'shoot') {
        if (event.kind === 'missile') state.missileMuzzleUntil = now + 90;
        else state.muzzleUntil = now + 80;
        for (let i = 0; i < 2; i += 1) state.particles.push({ x: event.x + 30, y: event.y + (Math.random() - 0.5) * 12, vx: 40 + Math.random() * 60, vy: (Math.random() - 0.5) * 40, life: 0.14, maxLife: 0.14, color: '#fef08a', size: 1.7, star: false, rot: 0 });
      } else if (event.type === 'spawn') {
        burst(event.x, event.y, '#93c5fd', 5, 60);
      } else if (event.type === 'hitEnemy') {
        burst(event.x, event.y, '#fde68a', 6, 110); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.24);
      } else if (event.type === 'kill') {
        const col = event.kind === 'carrier' ? '#fbbf24' : '#fb7185';
        burst(event.x, event.y, col, event.kind === 'carrier' ? 22 : 15, 160, true); burst(event.x, event.y, '#fde68a', 7, 100);
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.42);
        popup(event.x, event.y - 24, `+${event.points}`, '#fde047');
        state.shakeUntil = Math.max(state.shakeUntil, now + 80);
      } else if (event.type === 'drop') {
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.5); burst(event.x, event.y, '#fbbf24', 5, 70);
      } else if (event.type === 'explode') {
        burst(event.x, event.y, '#fb923c', 18, 190, true); burst(event.x, event.y, '#fef08a', 10, 130);
        ring(event.x, event.y, 'rgba(251, 146, 60, ALPHA)', 0.45); state.shakeUntil = Math.max(state.shakeUntil, now + 130);
      } else if (event.type === 'bossFire') {
        const b = state.game.boss; if (b) ring(b.x - 50, b.y, 'rgba(251, 113, 133, ALPHA)', 0.28);
      } else if (event.type === 'capsule') {
        const p = state.game.player;
        burst(event.x, event.y, '#fef08a', 18, 150, true); burst(event.x, event.y, '#38bdf8', 8, 100);
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.5);
        popup(event.x, event.y - 24, '+50', '#fef9c3');
        state.flashUntil = now + 120; state.flashColor = 'rgba(253, 224, 71, 0.14)';
        renderStats();
      } else if (event.type === 'power') {
        const p = state.game.player;
        burst(p.x, p.y, '#fde047', 26, 190, true); burst(p.x, p.y, '#38bdf8', 14, 140);
        ring(p.x, p.y, 'rgba(125, 211, 252, ALPHA)', 0.62);
        state.banner = { title: t('gradius.powerName.' + event.item), sub: t('gradius.powerBannerSub'), until: now + 760 };
        state.flashUntil = now + 150; state.flashColor = 'rgba(253, 224, 71, 0.18)'; renderStats();
      } else if (event.type === 'enemyFire') {
        // subtle warning flash near enemy is drawn by the projectile itself
      } else if (event.type === 'bossStart') {
        state.banner = { title: t('gradius.bossBanner'), sub: t('gradius.bossBannerSub'), until: now + 1250 };
      } else if (event.type === 'bossHit') {
        burst(event.x, event.y, '#fecdd3', 8, 120, true); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.26);
      } else if (event.type === 'bossKill') {
        burst(event.x, event.y, '#fb7185', 40, 240, true); burst(event.x, event.y, '#fde047', 30, 210, true); burst(event.x, event.y, '#38bdf8', 16, 160);
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.8);
        popup(event.x, event.y - 56, `+${event.points}`, '#fde047', true, 1.15);
        state.flashUntil = now + 220; state.flashColor = 'rgba(253, 224, 71, 0.24)'; state.shakeUntil = now + 300;
      } else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 28, 190); burst(event.x, event.y, '#bae6fd', 14, 140);
        popup(Core.PLAYER_X + 12, Core.PLAYER_START_Y - 44, t('gradius.hitPopup'), '#fda4af', true);
        state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.26)'; state.shakeUntil = now + 320;
      } else if (event.type === 'waveStart') {
        state.banner = { title: format(t('gradius.waveBanner'), { wave: event.wave, total: event.total }), sub: t('gradius.waveBannerSub'), until: now + 900 };
      } else if (event.type === 'stageClear') {
        burst(W / 2, 300, '#fde047', 40, 230, true); burst(W / 2, 300, '#38bdf8', 20, 180);
        ring(W / 2, 300, 'rgba(253, 224, 71, ALPHA)', 0.72); popup(W / 2, 280, `+${event.bonus}`, '#fde047', true);
      } else if (event.type === 'stageStart') {
        state.banner = { title: format(t('gradius.stageBanner'), { stage: event.stage }), sub: format(t('gradius.stageBannerSub'), { waves: state.game.waves.length }), until: now + 1150 };
      } else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) {
          burst(W / 2, 320, '#fde047', 50, 250, true); burst(W / 2, 320, '#38bdf8', 24, 200);
          state.banner = { title: t('gradius.wonBanner'), sub: format(t('gradius.wonBannerSub'), { bonus: event.bonus }), until: now + 1800 };
        } else {
          state.banner = { title: t('gradius.lostBanner'), sub: format(t('gradius.lostBannerSub'), { score: event.score }), until: now + 1550 };
        }
        renderAll();
        window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() {
    heldDirs.length = 0; heldFire.clear(); pointerSteer.clear(); pointerFire.clear();
    state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0;
  }
  function flashButton(btn) { if (!btn) return; btn.classList.add('is-active'); window.setTimeout(() => btn.classList.remove('is-active'), 140); }
  function triggerPower() {
    if (state.game.phase !== 'playing') return;
    const ev = Core.activatePower(state.game);
    if (ev.length) handleEvents(ev);
    flashButton(powerButton); canvas.focus({ preventScroll: true });
  }
  function fireOnce() {
    if (state.game.phase !== 'playing') return;
    const ev = Core.fire(state.game);
    if (ev.length) handleEvents(ev);
  }

  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const steer = currentSteer();
      if (state.lastSteer !== steer) { Core.setMove(g, steer === -1 ? 'up' : steer === 1 ? 'down' : null); state.lastSteer = steer; updateButtonStates(); }
      if (firingHeld()) { const ev = Core.fire(g); if (ev.length) handleEvents(ev); }
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') {
        const ev = Core.update(state.game, FIXED_STEP);
        if (ev.length) handleEvents(ev);
        state.accumulator -= FIXED_STEP; steps += 1;
      }
      if (steps >= 12) state.accumulator = 0;
    } else {
      state.accumulator = 0;
    }
    state.hudTimer += delta;
    if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw();
    window.requestAnimationFrame(frame);
  }

  function scrollBoard() {
    const h = document.querySelector('.site-header');
    window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' });
  }
  function scrollJourney() {
    const h = document.querySelector('.site-header');
    window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' });
  }
  function startGame() {
    clearInputState();
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.muzzleUntil = 0; state.missileMuzzleUntil = 0;
    state.banner = { title: format(t('gradius.stageBanner'), { stage: 1 }), sub: format(t('gradius.stageBannerSub'), { waves: state.game.waves.length }), until: performance.now() + 1150 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }

  function dirFromKey(raw) {
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'ArrowUp' || key === 'w') return 'up';
    if (key === 'ArrowDown' || key === 's') return 'down';
    return null;
  }
  function isFireKey(raw) {
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    return key === ' ' || key === 'Spacebar' || key === 'f' || key === 'j';
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); updateButtonStates(); return; }
    if (key === 'e' || key === 'Enter') { if (key === 'Enter' && target && target.closest && target.closest('button, a')) return; event.preventDefault(); if (!event.repeat) triggerPower(); return; }
    if (isFireKey(raw)) {
      if (target && target.closest && target.closest('button, a') && key === ' ') return;
      event.preventDefault(); heldFire.add(event.code || key); updateButtonStates(); if (!event.repeat) fireOnce();
    }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key); if (dir) { const idx = heldDirs.lastIndexOf(dir); if (idx >= 0) heldDirs.splice(idx, 1); updateButtonStates(); }
    if (isFireKey(event.key)) { heldFire.delete(event.code || event.key); updateButtonStates(); }
  });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });

  function bindHold(btn, value) {
    btn.addEventListener('pointerdown', (event) => {
      event.preventDefault(); state.lastPointerAt = performance.now();
      try { btn.setPointerCapture(event.pointerId); } catch (e) {}
      if (state.game.phase !== 'playing') return;
      pointerSteer.set(event.pointerId, value); updateButtonStates(); canvas.focus({ preventScroll: true });
    });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) updateButtonStates(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => {
      if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') {
        state.pulseSteer = value; state.pulseUntil = performance.now() + 190;
      }
    });
  }
  bindHold(upButton, -1); bindHold(downButton, 1);
  fireButton.addEventListener('pointerdown', (event) => {
    event.preventDefault(); state.lastPointerAt = performance.now();
    try { fireButton.setPointerCapture(event.pointerId); } catch (e) {}
    if (state.game.phase !== 'playing') return;
    pointerFire.add(event.pointerId); updateButtonStates(); canvas.focus({ preventScroll: true });
    fireOnce();
  });
  const releaseFire = (event) => { if (pointerFire.delete(event.pointerId)) updateButtonStates(); };
  fireButton.addEventListener('pointerup', releaseFire); fireButton.addEventListener('pointercancel', releaseFire); fireButton.addEventListener('lostpointercapture', releaseFire);
  fireButton.addEventListener('click', (event) => {
    if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') fireOnce();
  });
  powerButton.addEventListener('pointerdown', (event) => {
    event.preventDefault(); state.lastPointerAt = performance.now();
    if (state.game.phase !== 'playing') return;
    triggerPower();
  });
  powerButton.addEventListener('click', (event) => {
    if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') triggerPower();
  });

  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);

  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.GradiusGame = { getState: () => state.game, getBest: () => state.best };
})();
