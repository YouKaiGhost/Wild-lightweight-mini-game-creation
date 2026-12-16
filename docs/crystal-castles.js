(function () {
  const Core = window.CrystalCastlesCore;
  if (!Core) return;
  const canvas = document.getElementById('crystal-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('crystal-journey'), journeyTitle = $('crystal-journey-title'), journeyText = $('crystal-journey-text'), journeyNext = $('crystal-journey-next');
  const logEl = $('crystal-log'), statusDot = $('crystal-status-dot'), statusText = $('crystal-status-text');
  const scoreEl = $('crystal-score'), roomEl = $('crystal-room'), gemsEl = $('crystal-gems'), livesEl = $('crystal-lives'), gemsLeftEl = $('crystal-gems-left'), bestEl = $('crystal-best');
  const newButton = $('crystal-new'), jumpButton = $('crystal-jump');
  const dirButtons = Array.from(document.querySelectorAll('[data-crystal-dir]'));
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-crystal-castles-best';
  const THEMES = [
    { bgA: '#120f2b', bgB: '#2a1c4e', tileA: '#3b3267', tileB: '#2e2754', edge: 'rgba(196, 181, 253, 0.22)', wallTop: '#6a5ca8', wallSideA: '#463b77', wallSideB: '#3a3064', gem: '#67e8f9', gemLight: '#cffafe', accent: '#a78bfa' },
    { bgA: '#0a1f2d', bgB: '#173f49', tileA: '#27525c', tileB: '#1e424c', edge: 'rgba(153, 246, 228, 0.2)', wallTop: '#3f8088', wallSideA: '#2e5c65', wallSideB: '#254c55', gem: '#5eead4', gemLight: '#ccfbf1', accent: '#2dd4bf' },
    { bgA: '#24111f', bgB: '#501f2d', tileA: '#5c2f40', tileB: '#482333', edge: 'rgba(253, 230, 138, 0.24)', wallTop: '#924c4c', wallSideA: '#6b3540', wallSideB: '#562a35', gem: '#fde047', gemLight: '#fef9c3', accent: '#fbbf24' }
  ];
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0
  };
  const heldDirs = [];
  const pointerSteer = new Map();
  const KEY_DIRS = { w: 'ul', q: 'ul', d: 'ur', e: 'ur', a: 'dl', z: 'dl', s: 'dr', c: 'dr' };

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
    if (heldDirs.length) return heldDirs[heldDirs.length - 1];
    if (state.pulseSteer && performance.now() < state.pulseUntil) return state.pulseSteer;
    return null;
  }
  function dirFromKey(raw) {
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    return KEY_DIRS[key] || null;
  }

  function tilePoints(c, r, lift) {
    const x = Core.screenX(c, r), y = Core.screenY(c, r) - (lift || 0);
    return [[x, y - Core.TILE_H / 2], [x + Core.TILE_W / 2, y], [x, y + Core.TILE_H / 2], [x - Core.TILE_W / 2, y]];
  }
  function poly(pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }
  function gridLerp(p) {
    if (p.jumping) { const t = clamp(p.jumping.time / p.jumping.duration, 0, 1); return { c: p.jumping.fromC + (p.jumping.toC - p.jumping.fromC) * t, r: p.jumping.fromR + (p.jumping.toR - p.jumping.fromR) * t, arc: Math.sin(t * Math.PI) * 54, jumping: true }; }
    if (p.stepTimer > 0) { const t = clamp(1 - p.stepTimer / Core.STEP_TIME, 0, 1); return { c: p.fromC + (p.c - p.fromC) * t, r: p.fromR + (p.r - p.fromR) * t, arc: 0, jumping: false }; }
    return { c: p.c, r: p.r, arc: 0, jumping: false };
  }
  function patrolLerp(pat) {
    const t = clamp(pat.time / pat.duration, 0, 1);
    return { c: pat.fromC + (pat.toC - pat.fromC) * t, r: pat.fromR + (pat.toR - pat.fromR) * t };
  }

  function drawBackdrop(game, now) {
    const theme = THEMES[(game.room - 1) % THEMES.length];
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H);
    bg.addColorStop(0, theme.bgA); bg.addColorStop(1, theme.bgB);
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    // rose window
    const wx = 360, wy = 228;
    const wglow = ctx.createRadialGradient(wx, wy, 20, wx, wy, 250);
    wglow.addColorStop(0, 'rgba(253, 230, 138, 0.18)'); wglow.addColorStop(0.5, theme.accent + '22'); wglow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wglow; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    ctx.save(); ctx.translate(wx, wy);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.2)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, 128, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 106, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 12; i += 1) {
      const a = (i * Math.PI) / 6 + now / 26000;
      ctx.strokeStyle = i % 2 ? 'rgba(196, 181, 253, 0.14)' : 'rgba(253, 230, 138, 0.18)';
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 38, Math.sin(a) * 38); ctx.lineTo(Math.cos(a) * 106, Math.sin(a) * 106); ctx.stroke();
      ctx.fillStyle = i % 3 === 0 ? 'rgba(244, 114, 182, 0.15)' : theme.accent + '20';
      ctx.beginPath(); ctx.arc(Math.cos(a) * 74, Math.sin(a) * 74, 15, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // stone columns
    for (const cx of [34, 686]) {
      const cg = ctx.createLinearGradient(cx - 22, 0, cx + 22, 0);
      cg.addColorStop(0, 'rgba(20, 15, 38, 0.9)'); cg.addColorStop(0.5, 'rgba(82, 68, 126, 0.55)'); cg.addColorStop(1, 'rgba(20, 15, 38, 0.9)');
      ctx.fillStyle = cg; ctx.fillRect(cx - 22, HEADER_H, 44, H - HEADER_H);
      ctx.fillStyle = 'rgba(12, 9, 26, 0.6)'; for (let y = HEADER_H + 24; y < H; y += 46) ctx.fillRect(cx - 22, y, 44, 4);
    }
    // torches
    for (const tx of [88, 632]) {
      const fl = 0.7 + 0.3 * Math.sin(now / 110 + tx);
      const fg = ctx.createRadialGradient(tx, 250, 2, tx, 250, 64);
      fg.addColorStop(0, `rgba(254, 240, 138, ${0.5 * fl})`); fg.addColorStop(0.4, `rgba(251, 146, 60, ${0.26 * fl})`); fg.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(tx, 250, 64, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3b2a4a'; ctx.fillRect(tx - 5, 260, 10, 34);
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.ellipse(tx, 248, 6, 12 * fl, 0, 0, Math.PI * 2); ctx.fill();
    }
    // lower stone ledge
    const fg2 = ctx.createLinearGradient(0, 540, 0, H);
    fg2.addColorStop(0, 'rgba(10, 8, 24, 0)'); fg2.addColorStop(0.35, 'rgba(10, 8, 24, 0.55)'); fg2.addColorStop(1, 'rgba(7, 5, 18, 0.92)');
    ctx.fillStyle = fg2; ctx.fillRect(0, 540, W, H - 540);
    // dust motes
    for (let i = 0; i < 26; i += 1) {
      const x = (i * 173 + 43 + Math.sin(now / 1900 + i) * 26) % W;
      const y = HEADER_H + 40 + ((i * 97 + now / 120) % (H - HEADER_H - 70));
      const a = 0.16 + 0.2 * Math.abs(Math.sin(now / 900 + i * 1.4));
      ctx.fillStyle = theme.accent + Math.round(a * 255).toString(16).padStart(2, '0');
      ctx.beginPath(); ctx.arc(x, y, i % 5 === 0 ? 2 : 1.2, 0, Math.PI * 2); ctx.fill();
    }
    const vig = ctx.createRadialGradient(360, 340, 260, 360, 340, 600);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.56)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawTiles(game, now) {
    const theme = THEMES[(game.room - 1) % THEMES.length];
    const gemMap = new Map();
    for (const g of game.gems) gemMap.set(g.c + ',' + g.r, g);
    for (let sum = 0; sum <= Core.COLS + Core.ROWS - 2; sum += 1) {
      for (let c = 0; c < Core.COLS; c += 1) {
        const r = sum - c;
        if (r < 0 || r >= Core.ROWS) continue;
        const x = Core.screenX(c, r), y = Core.screenY(c, r);
        const isWall = game.walls.has(c + ',' + r);
        if (isWall) {
          const lift = 17;
          const top = tilePoints(c, r, lift);
          const base = tilePoints(c, r, 0);
          // left/front face
          ctx.fillStyle = theme.wallSideA; poly([top[3], top[2], base[2], base[3]]); ctx.fill();
          // right/front face
          ctx.fillStyle = theme.wallSideB; poly([top[2], top[1], base[1], base[2]]); ctx.fill();
          // top
          ctx.fillStyle = theme.wallTop; poly(top); ctx.fill();
          ctx.strokeStyle = 'rgba(240, 233, 255, 0.35)'; ctx.lineWidth = 1.6; ctx.stroke();
          // stone seams
          ctx.strokeStyle = 'rgba(25, 16, 50, 0.35)'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(x - 26, y - lift); ctx.lineTo(x - 6, y - lift + 10); ctx.moveTo(x + 8, y - lift - 4); ctx.lineTo(x + 26, y - lift + 5); ctx.stroke();
        } else {
          const pts = tilePoints(c, r, 0);
          ctx.fillStyle = (c + r + game.room) % 2 === 0 ? theme.tileA : theme.tileB;
          poly(pts); ctx.fill();
          ctx.strokeStyle = theme.edge; ctx.lineWidth = 1.3; ctx.stroke();
          // inner diamond sheen on some tiles
          if ((c * 3 + r * 5 + game.room) % 7 === 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
            poly(tilePoints(c, r, 4)); ctx.fill();
          }
        }
        const gem = gemMap.get(c + ',' + r);
        if (gem) drawGem(x, y, gem, theme, now);
      }
    }
    if (game.player && game.def) {
      // subtle entrance arch marker under start tile
      const s = game.def.start;
      const sx = Core.screenX(s.c, s.r), sy = Core.screenY(s.c, s.r);
      ctx.save(); ctx.strokeStyle = 'rgba(253, 230, 138, 0.28)'; ctx.lineWidth = 2; ctx.setLineDash([5, 6]);
      ctx.beginPath(); ctx.ellipse(sx, sy + 5, 27, 12, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
  }

  function drawGem(x, y, gem, theme, now) {
    const bob = Math.sin(now / 330 + gem.id * 1.7) * 3.2;
    const pulse = 0.75 + 0.25 * Math.sin(now / 260 + gem.id);
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'; ctx.beginPath(); ctx.ellipse(x, y + 5, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(x, y - 19 + bob);
    ctx.shadowColor = theme.gem; ctx.shadowBlur = 16 * pulse;
    ctx.fillStyle = theme.gem;
    ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(12, -5); ctx.lineTo(7, 13); ctx.lineTo(0, 18); ctx.lineTo(-8, 13); ctx.lineTo(-12, -5); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = theme.gemLight; ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(-12, -5); ctx.lineTo(-2, 2); ctx.lineTo(0, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.moveTo(1, -14); ctx.lineTo(7, -5); ctx.lineTo(2, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(0, 18); ctx.moveTo(-12, -5); ctx.lineTo(7, 13); ctx.stroke();
    // sparkle
    const sp = (now / 900 + gem.id * 0.37) % 2;
    if (sp < 0.42) {
      const a = Math.sin((sp / 0.42) * Math.PI);
      ctx.strokeStyle = `rgba(255, 255, 255, ${a * 0.85})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-9, -15); ctx.lineTo(5, -25); ctx.moveTo(-3, -20); ctx.lineTo(-1, -28); ctx.moveTo(-8, -14); ctx.lineTo(-14, -18); ctx.stroke();
    }
    ctx.restore();
  }

  function drawShadow(x, y, rx, ry) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath(); ctx.ellipse(x, y + 5, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawBear(p, pos, theme, now) {
    const x = Core.screenX(pos.c, pos.r), yGround = Core.screenY(pos.c, pos.r);
    const lift = pos.arc;
    drawShadow(x, yGround, 19 - lift * 0.1, 8 - lift * 0.04);
    ctx.save(); ctx.translate(x, yGround - lift);
    if (p.invuln > 0 || p.grace > 0) ctx.globalAlpha = 0.62 + 0.3 * Math.abs(Math.sin(now / 55));
    const moving = p.stepTimer > 0 && !p.jumping;
    const bob = moving ? Math.abs(Math.sin(now / 48)) * 2.4 : Math.sin(now / 420) * 1.2;
    const flip = (p.face === 'ur' || p.face === 'dr') ? 1 : -1;
    ctx.scale(flip, 1);
    if (pos.jumping) {
      // arms spread and legs tucked
      ctx.strokeStyle = '#b97845'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-10, -28 + bob); ctx.lineTo(-24, -35 + bob); ctx.moveTo(10, -28 + bob); ctx.lineTo(24, -35 + bob); ctx.stroke();
      ctx.fillStyle = '#b97845'; ctx.beginPath(); ctx.ellipse(-11, -3, 8, 7, 0, 0, Math.PI * 2); ctx.ellipse(11, -3, 8, 7, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#a8693b'; ctx.beginPath(); ctx.ellipse(-8, -3 + bob, 8, 6, 0, 0, Math.PI * 2); ctx.ellipse(8, -3 + bob, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
    }
    // tunic
    ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.moveTo(-14, -36 + bob); ctx.lineTo(14, -36 + bob); ctx.lineTo(17, -11 + bob); ctx.lineTo(-17, -11 + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#60a5fa'; ctx.fillRect(-4, -35 + bob, 8, 23);
    ctx.fillStyle = theme.accent; ctx.fillRect(-17, -17 + bob, 34, 5);
    // arms
    if (!pos.jumping) {
      ctx.strokeStyle = '#b97845'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      const swing = moving ? Math.sin(now / 55) * 7 : 0;
      ctx.beginPath(); ctx.moveTo(-13, -31 + bob); ctx.lineTo(-20, -17 + bob + swing); ctx.moveTo(13, -31 + bob); ctx.lineTo(20, -17 + bob - swing); ctx.stroke();
    }
    // head
    ctx.fillStyle = '#c98a54'; ctx.beginPath(); ctx.arc(-12, -49 + bob, 7, 0, Math.PI * 2); ctx.arc(12, -49 + bob, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d79a62'; ctx.beginPath(); ctx.arc(0, -43 + bob, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4d6ae'; ctx.beginPath(); ctx.ellipse(5, -38 + bob, 9.5, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    // eyes
    ctx.fillStyle = '#2a160b'; ctx.beginPath(); ctx.arc(-3, -46 + bob, 2.2, 0, Math.PI * 2); ctx.arc(9, -46 + bob, 2.2, 0, Math.PI * 2); ctx.fill();
    // nose + mouth
    ctx.fillStyle = '#3b2112'; ctx.beginPath(); ctx.ellipse(9, -40 + bob, 3.4, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b3e22'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(6, -36 + bob, 4, 0.1, Math.PI * 0.8); ctx.stroke();
    // little golden clasp
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -30 + bob, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawEnemy(e, pos, theme, now) {
    const x = Core.screenX(pos.c, pos.r), y = Core.screenY(pos.c, pos.r);
    drawShadow(x, y, 17, 7);
    ctx.save(); ctx.translate(x, y);
    if (e.kind === 'ghost') {
      const bob = Math.sin(now / 180 + e.id * 2.1) * 4;
      ctx.translate(0, -15 + bob);
      ctx.shadowColor = '#c084fc'; ctx.shadowBlur = 14;
      const grd = ctx.createLinearGradient(0, -22, 0, 16);
      grd.addColorStop(0, '#e9d5ff'); grd.addColorStop(1, '#9333ea');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.moveTo(-17, 8); ctx.quadraticCurveTo(-18, -22, 0, -23); ctx.quadraticCurveTo(18, -22, 17, 8);
      ctx.quadraticCurveTo(12, 17, 8, 9); ctx.quadraticCurveTo(4, 17, 0, 9); ctx.quadraticCurveTo(-4, 17, -8, 9); ctx.quadraticCurveTo(-12, 17, -17, 8); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.ellipse(-6, -8, 3.5, 5, 0, 0, Math.PI * 2); ctx.ellipse(6, -8, 3.5, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(-7, -10, 1.4, 0, Math.PI * 2); ctx.arc(5, -10, 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.ellipse(-11, -1, 3, 2, 0, 0, Math.PI * 2); ctx.ellipse(11, -1, 3, 2, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      const squash = 1 + Math.sin(now / 160 + e.id * 1.7) * 0.08;
      ctx.shadowColor = '#4ade80'; ctx.shadowBlur = 14;
      ctx.fillStyle = '#4ade80';
      ctx.beginPath(); ctx.ellipse(0, -12 / squash, 20 / squash, 15 * squash, 0, Math.PI, Math.PI * 2); ctx.lineTo(20 / squash, 0); ctx.lineTo(-20 / squash, 0); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.ellipse(0, -1, 20 / squash, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f0fdf4'; ctx.beginPath(); ctx.arc(-7, -15, 4.2, 0, Math.PI * 2); ctx.arc(7, -15, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#14532d'; ctx.beginPath(); ctx.arc(-6, -14, 2, 0, Math.PI * 2); ctx.arc(8, -14, 2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-7, -20, 5, Math.PI, Math.PI * 1.7); ctx.stroke();
    }
    ctx.restore();
  }

  function drawHazard(h, pos, theme, now) {
    const x = Core.screenX(pos.c, pos.r), y = Core.screenY(pos.c, pos.r);
    drawShadow(x, y, 19, 8);
    ctx.save(); ctx.translate(x, y - 15);
    ctx.rotate(now / 210 * (h.id % 2 === 0 ? 1 : -1));
    ctx.shadowColor = '#fb923c'; ctx.shadowBlur = 14;
    ctx.fillStyle = '#c2410c'; ctx.strokeStyle = '#fdba74'; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      ctx.save(); ctx.rotate((i * Math.PI) / 4);
      ctx.beginPath(); ctx.moveTo(-4, -16); ctx.lineTo(0, -23); ctx.lineTo(4, -16); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    const g = ctx.createRadialGradient(-5, -5, 2, 0, 0, 17);
    g.addColorStop(0, '#fed7aa'); g.addColorStop(0.55, '#fb923c'); g.addColorStop(1, '#7c2d12');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#431407'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, 0, 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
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
    const theme = THEMES[(game.room - 1) % THEMES.length];
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#1d1740'); header.addColorStop(1, '#0e0b24');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = theme.accent + '99'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ede9fe'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('crystal.logo'), 26, 23);
    ctx.fillStyle = 'rgba(221, 214, 254, 0.65)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('crystal.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('crystal.headerRoom'), { room: game.room, max: game.maxRoom }), W - 26, 15);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText(format(t('crystal.headerGems'), { gems: game.gems.length }), W - 26, 31);
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(format(t('crystal.headerLives'), { lives: game.lives }), W - 26, 47);
    const total = game.totalGems || 1, frac = clamp((total - game.gems.length) / total, 0, 1);
    ctx.fillStyle = 'rgba(221, 214, 254, 0.16)'; rr(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = theme.accent; rr(26, HEADER_H - 7, Math.max(3, (W - 52) * frac), 3, 1.5); ctx.fill();
    // room pips
    for (let i = 0; i < Core.MAX_ROOM; i += 1) {
      const px = 30 + i * 26, py = HEADER_H - 12;
      ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = i < game.room ? theme.accent : 'rgba(221, 214, 254, 0.2)';
      ctx.fillRect(-3.5, -3.5, 7, 7); ctx.restore();
    }
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 470, height = 78, x = (W - width) / 2, y = 96;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(10, 7, 26, 0.92)'; ctx.fill(); ctx.strokeStyle = 'rgba(196, 181, 253, 0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#ede9fe'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 28);
    ctx.fillStyle = 'rgba(221, 214, 254, 0.85)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 54);
    ctx.restore();
  }

  function drawFlash() {
    const now = performance.now(); if (now >= state.flashUntil) return;
    ctx.save(); ctx.globalAlpha = Math.min(0.6, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore();
  }

  function draw() {
    const now = performance.now(), g = state.game, theme = THEMES[(g.room - 1) % THEMES.length];
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(g, now);
    drawTiles(g, now);
    const list = [];
    for (const e of g.enemies) { const pos = patrolLerp(e); list.push({ depth: pos.c + pos.r, kind: 'enemy', obj: e, pos }); }
    for (const h of g.hazards) { const pos = patrolLerp(h); list.push({ depth: pos.c + pos.r, kind: 'hazard', obj: h, pos }); }
    if (g.player) { const pos = gridLerp(g.player); list.push({ depth: pos.c + pos.r + 0.15, kind: 'player', obj: g.player, pos }); }
    list.sort((a, b) => a.depth - b.depth);
    for (const item of list) {
      if (item.kind === 'player') drawBear(item.obj, item.pos, theme, now);
      else if (item.kind === 'enemy') drawEnemy(item.obj, item.pos, theme, now);
      else drawHazard(item.obj, item.pos, theme, now);
    }
    drawEffects();
    ctx.restore();
    drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('crystal.readyStatus');
    if (g.phase === 'won') return t('crystal.wonStatus');
    if (g.phase === 'lost') return t('crystal.lostStatus');
    return format(t('crystal.playingStatus'), { room: g.room, gems: g.gems.length });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score);
    roomEl.textContent = format(t('crystal.roomValue'), { room: g.room, max: g.maxRoom });
    gemsEl.textContent = format(t('crystal.gemsValue'), { got: g.collected, total: g.totalGems });
    livesEl.textContent = String(g.lives);
    gemsLeftEl.textContent = String(g.gems.length);
    bestEl.textContent = state.best === null ? t('crystal.bestNone') : format(t('crystal.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing';
    dirButtons.forEach((b) => { b.disabled = !playing; });
    jumpButton.disabled = !playing;
    const active = currentSteer();
    dirButtons.forEach((b) => { b.classList.toggle('is-active', active === b.dataset.crystalDir); });
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('crystal.logReady'); logEl.appendChild(p); return; }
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
      journeyTitle.textContent = t('crystal.readyTitle');
      journeyText.textContent = t('crystal.readyText');
      journeyNext.textContent = t('crystal.startRun');
    } else if (g.phase === 'won') {
      journeyTitle.textContent = t('crystal.wonTitle');
      journeyText.textContent = format(t('crystal.wonText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('crystal.playAgain');
    } else {
      journeyTitle.textContent = t('crystal.lostTitle');
      journeyText.textContent = format(t('crystal.lostText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('crystal.playAgain');
    }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random());
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 24, life: 0.36 + Math.random() * 0.42, maxLife: 0.78, color, size: 1.6 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI });
    }
  }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 70, W - 70), y, text, color: color || '#fef08a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; p.rot += dt * 4; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 155 * dt; r.life -= dt; });
    state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; });
    state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    const theme = THEMES[(state.game.room - 1) % THEMES.length];
    events.forEach((event) => {
      if (event.type === 'jump') {
        const x = Core.screenX(event.fromC, event.fromR), y = Core.screenY(event.fromC, event.fromR);
        burst(x, y, '#ede9fe', 8, 70);
      } else if (event.type === 'land') {
        burst(event.x, event.y, '#ede9fe', 8, 70); ring(event.x, event.y, 'rgba(221, 214, 254, ALPHA)', 0.28);
      } else if (event.type === 'gem') {
        burst(event.x, event.y - 18, theme.gemLight, 16, 150, true); burst(event.x, event.y - 18, theme.gem, 12, 110);
        ring(event.x, event.y - 10, 'rgba(254, 249, 195, ALPHA)', 0.42);
        popup(event.x, event.y - 48, `+${event.points}`, '#fef9c3');
      } else if (event.type === 'roomClear') {
        burst(W / 2, 320, '#fde047', 36, 220, true); burst(W / 2, 320, theme.accent, 20, 180);
        ring(W / 2, 320, 'rgba(253, 224, 71, ALPHA)', 0.7); popup(W / 2, 300, `+${event.bonus}`, '#fde047', true);
      } else if (event.type === 'roomStart') {
        state.banner = { title: format(t('crystal.roomBanner'), { room: event.room }), sub: format(t('crystal.roomBannerSub'), { gems: event.gems }), until: now + 1150 };
      } else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 26, 180); burst(event.x, event.y, '#fef3c7', 12, 130);
        popup(event.x, event.y - 36, t('crystal.hitPopup'), '#fda4af', true);
        state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.26)'; state.shakeUntil = now + 320;
      } else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) {
          burst(W / 2, 330, '#fde047', 48, 250, true); burst(W / 2, 330, '#67e8f9', 22, 200);
          state.banner = { title: t('crystal.wonBanner'), sub: format(t('crystal.wonBannerSub'), { bonus: event.bonus }), until: now + 1800 };
        } else {
          state.banner = { title: t('crystal.lostBanner'), sub: format(t('crystal.lostBannerSub'), { score: event.score }), until: now + 1550 };
        }
        renderAll();
        window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() {
    heldDirs.length = 0; pointerSteer.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0;
  }
  function triggerJump() {
    if (state.game.phase !== 'playing') return;
    const ev = Core.jump(state.game); if (ev.length) handleEvents(ev);
    jumpButton.classList.add('is-active'); window.setTimeout(() => jumpButton.classList.remove('is-active'), 140);
    canvas.focus({ preventScroll: true });
  }
  function flashDirButton(dir) {
    const btn = dirButtons.find((b) => b.dataset.crystalDir === dir); if (!btn) return;
    btn.classList.add('is-active'); window.setTimeout(() => { if (currentSteer() !== dir) btn.classList.remove('is-active'); }, 150);
  }

  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const steer = currentSteer();
      if (state.lastSteer !== steer) { Core.setMove(g, steer || null); state.lastSteer = steer; updateButtonStates(); }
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
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0;
    state.banner = { title: format(t('crystal.roomBanner'), { room: 1 }), sub: format(t('crystal.roomBannerSub'), { gems: state.game.gems.length }), until: performance.now() + 1150 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw);
    if (dir) {
      event.preventDefault();
      if (!heldDirs.includes(dir)) heldDirs.push(dir);
      Core.setMove(state.game, dir); state.lastSteer = dir; updateButtonStates(); flashDirButton(dir); return;
    }
    if (key === ' ' || key === 'Spacebar' || key === 'Enter') {
      if (target && target.closest && target.closest('button, a')) return;
      event.preventDefault(); if (event.repeat) return; triggerJump();
    }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key);
    if (dir) {
      const idx = heldDirs.lastIndexOf(dir); if (idx >= 0) heldDirs.splice(idx, 1);
      if (state.game.phase === 'playing' && !heldDirs.length && !pointerSteer.size) { Core.setMove(state.game, null); state.lastSteer = null; }
      updateButtonStates();
    }
  });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });

  function bindMove(btn) {
    const dir = btn.dataset.crystalDir;
    btn.addEventListener('pointerdown', (event) => {
      event.preventDefault(); state.lastPointerAt = performance.now();
      try { btn.setPointerCapture(event.pointerId); } catch (e) {}
      if (state.game.phase !== 'playing') return;
      pointerSteer.set(event.pointerId, dir); Core.setMove(state.game, dir); state.lastSteer = dir; updateButtonStates(); canvas.focus({ preventScroll: true });
    });
    const release = (event) => {
      if (pointerSteer.delete(event.pointerId)) {
        if (state.game.phase === 'playing' && !pointerSteer.size) { Core.setMove(state.game, null); state.lastSteer = null; }
        updateButtonStates();
      }
    };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => {
      if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') {
        state.pulseSteer = dir; state.pulseUntil = performance.now() + 190; Core.setMove(state.game, dir); state.lastSteer = dir; flashDirButton(dir);
      }
    });
  }
  dirButtons.forEach(bindMove);
  jumpButton.addEventListener('pointerdown', (event) => {
    event.preventDefault(); state.lastPointerAt = performance.now();
    if (state.game.phase !== 'playing') return;
    triggerJump();
  });
  jumpButton.addEventListener('click', (event) => {
    if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') triggerJump();
  });
  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);

  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.CrystalCastlesGame = { getState: () => state.game, getBest: () => state.best };
})();
