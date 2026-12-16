(function () {
  const Core = window.GhostsNGoblinsCore;
  if (!Core) return;
  const canvas = document.getElementById('goblins-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('goblins-journey'), journeyTitle = $('goblins-journey-title'), journeyText = $('goblins-journey-text'), journeyNext = $('goblins-journey-next');
  const logEl = $('goblins-log'), statusDot = $('goblins-status-dot'), statusText = $('goblins-status-text');
  const scoreEl = $('goblins-score'), stageEl = $('goblins-stage'), livesEl = $('goblins-lives'), loopEl = $('goblins-loop'), foesEl = $('goblins-foes'), bestEl = $('goblins-best');
  const newButton = $('goblins-new'), leftButton = $('goblins-left'), rightButton = $('goblins-right'), jumpButton = $('goblins-jump'), throwButton = $('goblins-throw');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, GROUND_Y = Core.GROUND_Y, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-ghosts-n-goblins-best';
  const THEMES = [
    { skyTop: '#0b0f2a', skyMid: '#1c1a46', skyLow: '#3b2350', moon: '#f5e6b3', hill: '#0d0c22', far: '#161431', groundA: '#2b2338', groundB: '#120d1c', accent: '#a78bfa', fog: 'rgba(170, 180, 255, 0.12)', prop: 'graveyard' },
    { skyTop: '#071b20', skyMid: '#12363a', skyLow: '#264544', moon: '#d9f2c0', hill: '#08171c', far: '#10282c', groundA: '#1d2f2c', groundB: '#0a1414', accent: '#4ade80', fog: 'rgba(134, 239, 172, 0.12)', prop: 'forest' },
    { skyTop: '#1e0b1c', skyMid: '#42152b', skyLow: '#6b2430', moon: '#ffd9a0', hill: '#1c0911', far: '#32101c', groundA: '#382024', groundB: '#180b0f', accent: '#fb923c', fog: 'rgba(253, 186, 116, 0.12)', prop: 'castle' }
  ];
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, throwFlashUntil: 0
  };
  const heldDirs = [];
  const heldThrow = new Set();
  const pointerSteer = new Map();
  const pointerThrow = new Set();

  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function activeDir() {
    if (pointerSteer.size) { let last = null; for (const v of pointerSteer.values()) last = v; return last; }
    if (heldDirs.length) return heldDirs[heldDirs.length - 1];
    if (state.pulseSteer && performance.now() < state.pulseUntil) return state.pulseSteer;
    return null;
  }
  function throwHeld() { return heldThrow.size > 0 || pointerThrow.size > 0; }
  function dirFromKey(raw) {
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'ArrowLeft' || key === 'a') return 'left';
    if (key === 'ArrowRight' || key === 'd') return 'right';
    return null;
  }
  function isThrowKey(raw) {
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    return key === 'f' || key === 'j' || key === 'z';
  }

  function drawBackground(game, now) {
    const theme = THEMES[(game.stage - 1) % THEMES.length];
    const ts = now / 1000;
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, GROUND_Y + 10);
    sky.addColorStop(0, theme.skyTop); sky.addColorStop(0.55, theme.skyMid); sky.addColorStop(1, theme.skyLow);
    ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, GROUND_Y - HEADER_H + 10);
    // moon
    const mx = 588, my = 144;
    const mg = ctx.createRadialGradient(mx, my, 8, mx, my, 130);
    mg.addColorStop(0, 'rgba(254, 240, 180, 0.28)'); mg.addColorStop(1, 'rgba(254, 240, 180, 0)');
    ctx.fillStyle = mg; ctx.fillRect(420, HEADER_H, 300, 280);
    ctx.fillStyle = theme.moon; ctx.beginPath(); ctx.arc(mx, my, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(40, 28, 50, 0.2)'; ctx.beginPath(); ctx.arc(mx - 14, my - 10, 10, 0, Math.PI * 2); ctx.arc(mx + 16, my + 12, 12, 0, Math.PI * 2); ctx.arc(mx + 4, my - 22, 5, 0, Math.PI * 2); ctx.fill();
    // clouds drifting
    for (let i = 0; i < 5; i += 1) {
      const cx = ((i * 190 - ts * (8 + i * 2)) % (W + 200) + W + 200) % (W + 200) - 100;
      const cy = HEADER_H + 44 + i * 34;
      ctx.fillStyle = `rgba(10, 10, 30, ${0.28 + i * 0.04})`;
      ctx.beginPath(); ctx.ellipse(cx, cy, 110 - i * 8, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 46, cy - 8, 60, 12, 0, 0, Math.PI * 2); ctx.fill();
    }
    // distant hills / castle silhouette
    ctx.fillStyle = theme.far; ctx.beginPath(); ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= W; x += 36) ctx.lineTo(x, 360 - Math.sin(x * 0.009 + game.stage) * 34 - Math.sin(x * 0.028) * 12);
    ctx.lineTo(W, GROUND_Y); ctx.closePath(); ctx.fill();
    if (theme.prop === 'castle') {
      // castle wall and gate towers
      ctx.fillStyle = theme.hill;
      ctx.fillRect(430, 300, 240, GROUND_Y - 300);
      for (const tx of [420, 610]) {
        ctx.fillRect(tx, 220, 58, GROUND_Y - 220);
        ctx.beginPath(); ctx.moveTo(tx - 8, 222); ctx.lineTo(tx + 29, 176); ctx.lineTo(tx + 66, 222); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(251, 146, 60, 0.7)'; rr(tx + 20, 272, 18, 24, 8); ctx.fill(); ctx.fillStyle = theme.hill;
      }
      ctx.fillStyle = 'rgba(6, 4, 10, 0.85)'; ctx.beginPath(); ctx.moveTo(500, GROUND_Y); ctx.lineTo(500, 420); ctx.quadraticCurveTo(548, 342, 596, 420); ctx.lineTo(596, GROUND_Y); ctx.closePath(); ctx.fill();
      for (let y = 430; y < GROUND_Y; y += 22) { ctx.fillStyle = 'rgba(90, 54, 60, 0.28)'; ctx.fillRect(502, y, 92, 4); }
    } else {
      ctx.fillStyle = theme.hill; ctx.beginPath(); ctx.moveTo(0, GROUND_Y);
      for (let x = 0; x <= W; x += 30) ctx.lineTo(x, 430 - Math.sin(x * 0.014 + game.stage * 1.7) * 28 - Math.sin(x * 0.04) * 8);
      ctx.lineTo(W, GROUND_Y); ctx.closePath(); ctx.fill();
      if (theme.prop === 'graveyard') {
        for (const gx of [72, 128, 190, 294, 356, 470, 530]) {
          const gy = 430 - Math.sin(gx * 0.014 + 1.7) * 26;
          ctx.fillStyle = 'rgba(12, 11, 28, 0.9)';
          if (gx % 3 === 0) { ctx.fillRect(gx - 13, gy - 32, 26, 36); ctx.fillStyle = 'rgba(50, 45, 84, 0.65)'; ctx.fillRect(gx - 11, gy - 30, 22, 6); }
          else { ctx.fillRect(gx - 4, gy - 34, 8, 42); ctx.fillRect(gx - 14, gy - 24, 28, 7); }
        }
        // bare tree
        ctx.strokeStyle = 'rgba(10, 9, 24, 0.95)'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(660, 462); ctx.lineTo(650, 360); ctx.moveTo(652, 398); ctx.lineTo(618, 362); ctx.moveTo(651, 382); ctx.lineTo(684, 344); ctx.moveTo(636, 380); ctx.lineTo(632, 342); ctx.stroke();
      } else {
        // thorn forest trees
        for (const tx of [80, 210, 330, 470, 630]) {
          const baseY = 462;
          ctx.strokeStyle = 'rgba(8, 22, 22, 0.95)'; ctx.lineWidth = 12; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(tx, baseY); ctx.quadraticCurveTo(tx - 18, 390, tx + 10, 330); ctx.stroke();
          ctx.lineWidth = 5;
          for (let k = 0; k < 3; k += 1) {
            const ly = 420 - k * 34, dir = k % 2 === 0 ? -1 : 1;
            ctx.beginPath(); ctx.moveTo(tx, ly); ctx.quadraticCurveTo(tx + dir * 36, ly - 14, tx + dir * 62, ly - 34); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(tx + dir * 34, ly - 18); ctx.lineTo(tx + dir * 28, ly - 34); ctx.moveTo(tx + dir * 48, ly - 26); ctx.lineTo(tx + dir * 62, ly - 16); ctx.stroke();
          }
        }
        // glowing mushrooms
        for (const fx of [150, 390, 560]) {
          ctx.fillStyle = 'rgba(74, 222, 128, 0.45)'; ctx.beginPath(); ctx.ellipse(fx, 482, 11, 5, 0, Math.PI, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(15, 32, 30, 0.9)'; ctx.fillRect(fx - 2, 482, 4, 12);
        }
      }
    }
    // fog bands
    for (let i = 0; i < 2; i += 1) {
      const fx = ((i * 380 + ts * (12 + i * 8)) % (W + 360)) - 180;
      const fg = ctx.createRadialGradient(fx, 500 - i * 28, 20, fx, 500 - i * 28, 220);
      fg.addColorStop(0, theme.fog); fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fg; ctx.fillRect(0, 380, W, 200);
    }
    // ground
    const gl = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    gl.addColorStop(0, theme.groundA); gl.addColorStop(1, theme.groundB);
    ctx.fillStyle = gl; ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = 'rgba(255, 230, 180, 0.12)'; ctx.fillRect(0, GROUND_Y, W, 2);
    // cobbles and tufts
    for (let i = 0; i < 18; i += 1) {
      const x = (i * 89 + 27) % W, y = GROUND_Y + 14 + (i * 37) % 62;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)'; ctx.beginPath(); ctx.ellipse(x, y, 16 + (i % 3) * 5, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(8, 8, 16, 0.65)'; ctx.lineWidth = 2;
    for (let i = 0; i < 16; i += 1) {
      const x = 18 + i * 46 + (i % 3) * 7;
      ctx.beginPath(); ctx.moveTo(x, GROUND_Y + 2); ctx.lineTo(x - 5, GROUND_Y - 10); ctx.moveTo(x, GROUND_Y + 2); ctx.lineTo(x + 3, GROUND_Y - 12); ctx.moveTo(x, GROUND_Y + 2); ctx.lineTo(x + 9, GROUND_Y - 7); ctx.stroke();
    }
    // loop 2 embers
    if (game.loop === 2) {
      for (let i = 0; i < 22; i += 1) {
        const x = ((i * 137 + ts * 26) % W), y = H - ((i * 71 + ts * (30 + i % 4 * 12)) % (H - HEADER_H - 40));
        ctx.fillStyle = `rgba(251, 113, 133, ${0.25 + 0.25 * Math.sin(now / 400 + i)})`;
        ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }
    const vig = ctx.createRadialGradient(360, 350, 240, 360, 350, 610);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawShadow(x, h, rx) {
    const a = 0.38 * (1 - Math.min(0.6, h / 240));
    ctx.fillStyle = `rgba(0, 0, 0, ${a})`;
    ctx.beginPath(); ctx.ellipse(x, GROUND_Y + 4, rx * (1 - Math.min(0.32, h / 320)), 6.5, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawKnight(p, now) {
    const feetY = GROUND_Y - p.height;
    drawShadow(p.x, p.height, 22);
    ctx.save();
    if (p.invuln > 0) ctx.globalAlpha = 0.58 + 0.3 * Math.abs(Math.sin(now / 55));
    ctx.translate(p.x, feetY); ctx.scale(p.face, 1);
    const running = p.move !== 0 && p.height <= 0;
    const stride = running ? Math.sin(now / 55) * 9 : 0;
    const bob = running ? Math.abs(Math.sin(now / 55)) * 2.5 : Math.sin(now / 430) * 1.4;
    const airborne = p.height > 1 || p.vy > 0;
    // legs
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = 10;
    if (airborne) {
      ctx.beginPath(); ctx.moveTo(-3, -24); ctx.lineTo(-12, -11); ctx.lineTo(-4, -3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(4, -24); ctx.lineTo(15, -15); ctx.lineTo(11, -4); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-2, -25); ctx.lineTo(-4 - stride, -3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3, -25); ctx.lineTo(6 + stride, -3); ctx.stroke();
    }
    ctx.fillStyle = '#334155'; rr(-10 - stride, -5, 15, 7, 3); ctx.fill(); rr(3 + stride, -5, 15, 7, 3); ctx.fill();
    const bodyY = -52 - bob;
    // tabard / armor torso
    ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.moveTo(-14, bodyY - 2); ctx.lineTo(14, bodyY - 2); ctx.lineTo(17, bodyY + 27); ctx.lineTo(-17, bodyY + 27); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#1d4ed8'; ctx.beginPath(); ctx.moveTo(-5, bodyY - 1); ctx.lineTo(7, bodyY - 1); ctx.lineTo(6, bodyY + 26); ctx.lineTo(-4, bodyY + 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(1, bodyY + 10, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#78350f'; ctx.fillRect(-17, bodyY + 22, 34, 5);
    // shield on back
    ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.ellipse(-17, bodyY + 8, 8, 14, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.2; ctx.stroke();
    // helmet + plume
    ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(2, bodyY - 16, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#0f172a'; ctx.fillRect(5, bodyY - 19, 10, 5);
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.moveTo(-4, bodyY - 26); ctx.quadraticCurveTo(-18, bodyY - 36, -24, bodyY - 18 + Math.sin(now / 150) * 4); ctx.quadraticCurveTo(-12, bodyY - 22, -2, bodyY - 20); ctx.closePath(); ctx.fill();
    // throwing arm / lance
    const throwing = now < state.throwFlashUntil;
    if (throwing) {
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(9, bodyY + 6); ctx.lineTo(24, bodyY - 2); ctx.stroke();
      ctx.strokeStyle = '#d6b07a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(18, bodyY + 1); ctx.lineTo(42, bodyY - 16); ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(42, bodyY - 21); ctx.lineTo(50, bodyY - 18); ctx.lineTo(41, bodyY - 13); ctx.closePath(); ctx.fill();
    } else {
      // rear arm with lance idle angled up
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(7, bodyY + 6); ctx.lineTo(18, bodyY + 17); ctx.stroke();
      ctx.strokeStyle = '#d6b07a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(12, bodyY + 12); ctx.lineTo(34, bodyY - 18); ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(34, bodyY - 23); ctx.lineTo(43, bodyY - 21); ctx.lineTo(34, bodyY - 15); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(19, bodyY + 18, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawZombie(e, now) {
    drawShadow(e.x, 0, 20);
    const dir = e.vx > 0 ? 1 : -1;
    ctx.save(); ctx.translate(e.x, GROUND_Y + 1); ctx.scale(dir, 1);
    const shuffle = Math.sin(now / 130 + e.id) * 3;
    const lean = Math.sin(now / 190 + e.id) * 0.06;
    ctx.rotate(lean);
    // legs
    ctx.strokeStyle = '#3f6212'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-2, -22); ctx.lineTo(-7 - shuffle, -2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3, -22); ctx.lineTo(8 + shuffle, -2); ctx.stroke();
    // torso ragged
    ctx.fillStyle = '#4d7c0f'; ctx.beginPath(); ctx.moveTo(-13, -40); ctx.lineTo(12, -42); ctx.lineTo(16, -18); ctx.lineTo(-15, -18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#365314'; ctx.beginPath(); ctx.moveTo(-15, -19); ctx.lineTo(-22, -10); ctx.lineTo(-12, -14); ctx.lineTo(-8, -8); ctx.lineTo(-2, -18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3f3f46'; ctx.fillRect(-14, -27, 29, 4);
    // outstretched arms
    ctx.strokeStyle = '#65a30d'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(6, -37); ctx.lineTo(24 + shuffle, -32); ctx.lineTo(38 + shuffle, -34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3, -34); ctx.lineTo(20 - shuffle, -24); ctx.lineTo(32 - shuffle, -26); ctx.stroke();
    // head
    ctx.fillStyle = '#84cc16'; ctx.beginPath(); ctx.arc(2, -53, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#365314'; ctx.beginPath(); ctx.arc(-2, -57, 8, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(5, -54, 2.4, 0, Math.PI * 2); ctx.arc(11, -52, 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a2e05'; ctx.fillRect(5, -46, 9, 2.5);
    ctx.restore();
  }

  function drawCrow(e, now) {
    const dir = e.vx > 0 ? 1 : -1;
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(dir, 1);
    const flap = Math.sin(now / 80 + e.id * 1.3);
    ctx.shadowColor = '#c084fc'; ctx.shadowBlur = 14;
    // wings
    ctx.fillStyle = '#312e81'; ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-2, -2); ctx.quadraticCurveTo(-8, -26 - flap * 14, -34, -12 - flap * 12); ctx.quadraticCurveTo(-18, 2, -4, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, -2); ctx.quadraticCurveTo(10, -24 - flap * 14, 34, -10 - flap * 12); ctx.quadraticCurveTo(18, 3, 4, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    // body + head
    ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.ellipse(0, 2, 16, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(14, -4, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#a78bfa'; ctx.beginPath(); ctx.moveTo(21, -5); ctx.lineTo(33, -1); ctx.lineTo(21, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(17, -6, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a78bfa'; ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(-28, 8); ctx.lineTo(-12, 10); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawBoss(boss, now) {
    if (boss.x > W + 150) return;
    const x = boss.x, y = boss.y, flash = boss.flash > 0;
    const bob = Math.sin(now / 260) * 3;
    drawShadow(x, 0, 48);
    ctx.save(); ctx.translate(x, y + 2); ctx.scale(-1, 1);
    // cloak / wings
    ctx.fillStyle = flash ? '#ffffff' : '#3b0a24'; ctx.strokeStyle = flash ? '#ffffff' : '#9d174d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(20, -100 + bob); ctx.quadraticCurveTo(64, -128 + bob, 78, -72); ctx.quadraticCurveTo(62, -44, 58, -6); ctx.lineTo(22, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
    // body armor
    const body = ctx.createLinearGradient(0, -118, 0, 0);
    body.addColorStop(0, flash ? '#ffffff' : '#7f1d1d'); body.addColorStop(0.55, flash ? '#ffffff' : '#450a0a'); body.addColorStop(1, flash ? '#e2e8f0' : '#1c0710');
    ctx.fillStyle = body; ctx.strokeStyle = flash ? '#ffffff' : '#fca5a5'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-38, -96 + bob); ctx.lineTo(28, -104 + bob); ctx.lineTo(46, -44); ctx.lineTo(34, -4); ctx.lineTo(-30, -4); ctx.lineTo(-46, -52); ctx.closePath(); ctx.fill(); ctx.stroke();
    // chest core
    ctx.save(); ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 22;
    const pulse = 0.72 + 0.28 * Math.sin(now / 150);
    const cg = ctx.createRadialGradient(-4, -56, 2, 0, -56, 22);
    cg.addColorStop(0, '#fff1f2'); cg.addColorStop(0.45, '#fb7185'); cg.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, -56, 17 * pulse, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    // arms with claws
    ctx.strokeStyle = flash ? '#ffffff' : '#7f1d1d'; ctx.lineWidth = 16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-34, -84 + bob); ctx.lineTo(-70, -58 + bob); ctx.lineTo(-80, -20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-80, -20); ctx.lineTo(-68, -6); ctx.moveTo(-80, -20); ctx.lineTo(-88, -4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(28, -86 + bob); ctx.lineTo(58, -66 + bob); ctx.lineTo(68, -30); ctx.stroke();
    // horned skull head
    ctx.fillStyle = flash ? '#ffffff' : '#e2e8f0'; ctx.beginPath(); ctx.ellipse(-18, -112 + bob, 26, 22, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : '#94a3b8'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = flash ? '#ffffff' : '#450a0a';
    ctx.beginPath(); ctx.moveTo(-34, -128 + bob); ctx.lineTo(-54, -152 + bob); ctx.lineTo(-26, -136 + bob); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6, -128 + bob); ctx.lineTo(4, -154 + bob); ctx.lineTo(8, -130 + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : '#111827'; ctx.beginPath(); ctx.ellipse(-28, -114 + bob, 7, 8, 0, 0, Math.PI * 2); ctx.ellipse(-8, -114 + bob, 7, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(-28, -113 + bob, 2.8, 0, Math.PI * 2); ctx.arc(-8, -113 + bob, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.moveTo(-18, -106 + bob); ctx.lineTo(-12, -98 + bob); ctx.lineTo(-18, -96 + bob); ctx.lineTo(-24, -98 + bob); ctx.closePath(); ctx.fill();
    ctx.restore();
    // boss health bar over head
    const bw = 100, bx = x - bw / 2, by = y - 178;
    ctx.fillStyle = 'rgba(5, 4, 12, 0.8)'; rr(bx - 3, by - 3, bw + 6, 9, 4); ctx.fill();
    ctx.fillStyle = '#fb7185'; rr(bx, by, Math.max(3, bw * clamp(boss.hp / boss.maxHp, 0, 1)), 4, 2); ctx.fill();
  }

  function drawLances(lances, now) {
    for (const l of lances) {
      ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(Math.atan2(l.vy, l.vx));
      ctx.shadowColor = '#fde68a'; ctx.shadowBlur = 9;
      ctx.strokeStyle = '#d6b07a'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(12, 0); ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(21, 0); ctx.lineTo(10, -5); ctx.lineTo(10, 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(253, 230, 138, 0.24)'; ctx.beginPath(); ctx.ellipse(-24, 0, 14, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawFireballs(fireballs, now) {
    for (const f of fireballs) {
      ctx.save(); ctx.translate(f.x, f.y);
      ctx.shadowColor = '#fb923c'; ctx.shadowBlur = 18;
      ctx.fillStyle = 'rgba(251, 146, 60, 0.28)'; ctx.beginPath(); ctx.arc(0, 0, 18 + Math.sin(now / 90 + f.id) * 2, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, 11);
      g.addColorStop(0, '#fef9c3'); g.addColorStop(0.4, '#fb923c'); g.addColorStop(1, '#9a3412');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fed7aa'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(251, 146, 60, 0.55)'; ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(-20 - Math.sin(now / 50 + f.id) * 5, 12); ctx.lineTo(-4, 10); ctx.closePath(); ctx.fill();
      ctx.restore();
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
    const theme = THEMES[(game.stage - 1) % THEMES.length];
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#241230'); header.addColorStop(1, '#0e0818');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = theme.accent + '99'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('goblins.logo'), 26, 23);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.62)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('goblins.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = theme.accent; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('goblins.headerStage'), { stage: game.stage, max: game.maxStage }), W - 26, 15);
    ctx.fillStyle = '#fde68a';
    ctx.fillText(format(t('goblins.headerLoop'), { loop: game.loop, max: game.maxLoop }), W - 26, 31);
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(format(t('goblins.headerLives'), { lives: game.lives }), W - 26, 47);
    if (game.boss) {
      const b = game.boss, frac = clamp(b.hp / b.maxHp, 0, 1), bx = 168, bw = W - 336;
      ctx.textAlign = 'left'; ctx.fillStyle = '#fecdd3'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.fillText(t('goblins.bossBar'), bx, HEADER_H - 10);
      ctx.fillStyle = 'rgba(254, 205, 211, 0.16)'; rr(bx + 70, HEADER_H - 14, bw - 70, 7, 3.5); ctx.fill();
      ctx.fillStyle = '#fb7185'; rr(bx + 70, HEADER_H - 14, Math.max(3, (bw - 70) * frac), 7, 3.5); ctx.fill();
    } else {
      for (let i = 0; i < Core.MAX_STAGE; i += 1) {
        const px = 30 + i * 28, py = HEADER_H - 10;
        ctx.fillStyle = i < game.stage ? theme.accent : 'rgba(254, 243, 199, 0.18)';
        rr(px, py, 20, 4, 2); ctx.fill();
      }
      for (let i = 0; i < Core.MAX_LOOP; i += 1) {
        ctx.fillStyle = i < game.loop ? '#fbbf24' : 'rgba(254, 243, 199, 0.18)';
        ctx.beginPath(); ctx.arc(132 + i * 15, HEADER_H - 8, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 520, height = 80, x = (W - width) / 2, y = 190;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(12, 6, 18, 0.93)'; ctx.fill(); ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fff7ed'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(254, 215, 170, 0.86)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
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
    for (const e of g.enemies) { if (e.type === 'zombie') drawZombie(e, now); else drawCrow(e, now); }
    if (g.boss) drawBoss(g.boss, now);
    drawLances(g.lances, now);
    drawFireballs(g.fireballs, now);
    if (g.phase !== 'ready') drawKnight(g.player, now);
    else if (g.player) drawKnight({ x: Core.PLAYER_START_X, height: 0, vy: 0, move: 0, face: 1, invuln: 0, throwTimer: 0 }, now);
    drawEffects();
    ctx.restore();
    drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('goblins.readyStatus');
    if (g.phase === 'won') return t('goblins.wonStatus');
    if (g.phase === 'lost') return t('goblins.lostStatus');
    if (g.boss) return format(t('goblins.bossStatus'), { stage: g.stage, loop: g.loop });
    return format(t('goblins.playingStatus'), { stage: g.stage, wave: g.waveIndex + 1, total: g.waves.length, loop: g.loop });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score);
    stageEl.textContent = format(t('goblins.stageValue'), { stage: g.stage, max: g.maxStage });
    livesEl.textContent = String(g.lives);
    loopEl.textContent = format(t('goblins.loopValue'), { loop: g.loop, max: g.maxLoop });
    const pending = g.waveEntries.length - g.entryIndex;
    foesEl.textContent = g.boss ? t('goblins.bossLabel') : String(pending + g.enemies.length);
    bestEl.textContent = state.best === null ? t('goblins.bestNone') : format(t('goblins.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing';
    [leftButton, rightButton, jumpButton, throwButton].forEach((b) => { b.disabled = !playing; });
    const steer = activeDir();
    leftButton.classList.toggle('is-active', steer === 'left');
    rightButton.classList.toggle('is-active', steer === 'right');
    throwButton.classList.toggle('is-active', pointerThrow.size > 0 || heldThrow.size > 0);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('goblins.logReady'); logEl.appendChild(p); return; }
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
      journeyTitle.textContent = t('goblins.readyTitle');
      journeyText.textContent = t('goblins.readyText');
      journeyNext.textContent = t('goblins.startRun');
    } else if (g.phase === 'won') {
      journeyTitle.textContent = t('goblins.wonTitle');
      journeyText.textContent = format(t('goblins.wonText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('goblins.playAgain');
    } else {
      journeyTitle.textContent = t('goblins.lostTitle');
      journeyText.textContent = format(t('goblins.lostText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('goblins.playAgain');
    }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random());
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.36 + Math.random() * 0.45, maxLife: 0.82, color, size: 1.6 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI });
    }
  }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 80, W - 80), y, text, color: color || '#fef08a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.rot += dt * 4; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 155 * dt; r.life -= dt; });
    state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; });
    state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'jump') {
        burst(event.x, GROUND_Y - 2, '#d6c7a8', 8, 75);
      } else if (event.type === 'land') {
        burst(event.x, GROUND_Y - 2, '#d6c7a8', 10, 85); ring(event.x, GROUND_Y, 'rgba(254, 243, 199, ALPHA)', 0.26);
      } else if (event.type === 'throw') {
        state.throwFlashUntil = now + 160;
        burst(event.x, event.y, '#fef3c7', 4, 60);
      } else if (event.type === 'kill') {
        const col = event.kind === 'zombie' ? '#84cc16' : '#a78bfa';
        burst(event.x, event.y, col, 18, 150, true); burst(event.x, event.y, '#fef3c7', 7, 100);
        ring(event.x, event.y, event.kind === 'zombie' ? 'rgba(132, 204, 22, ALPHA)' : 'rgba(167, 139, 250, ALPHA)', 0.4);
        popup(event.x, event.y - 24, `+${event.points}`, '#fde047');
      } else if (event.type === 'fireballHit') {
        burst(event.x, event.y, '#fb923c', 18, 170, true); burst(event.x, event.y, '#fef08a', 8, 110);
        ring(event.x, event.y, 'rgba(251, 146, 60, ALPHA)', 0.42); state.shakeUntil = Math.max(state.shakeUntil, now + 90);
      } else if (event.type === 'bossStart') {
        state.banner = { title: t('goblins.bossBanner'), sub: format(t('goblins.bossBannerSub'), { loop: event.loop }), until: now + 1300 };
      } else if (event.type === 'bossHit') {
        burst(event.x, event.y, '#fecdd3', 10, 130, true); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.28);
        state.shakeUntil = Math.max(state.shakeUntil, now + 70);
      } else if (event.type === 'bossFire') {
        burst(event.x, event.y, '#fb923c', 6, 80);
      } else if (event.type === 'bossKill') {
        burst(event.x, event.y, '#fb7185', 44, 250, true); burst(event.x, event.y, '#fde047', 28, 210, true); burst(event.x, event.y, '#c084fc', 20, 180);
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.82);
        popup(event.x, event.y - 56, `+${event.points}`, '#fde047', true, 1.15);
        state.flashUntil = now + 230; state.flashColor = 'rgba(253, 224, 71, 0.24)'; state.shakeUntil = now + 320;
      } else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 28, 190); burst(event.x, event.y, '#fef3c7', 14, 140);
        popup(Core.PLAYER_START_X + 16, GROUND_Y - 74, t('goblins.hitPopup'), '#fda4af', true);
        state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.26)'; state.shakeUntil = now + 320;
      } else if (event.type === 'waveStart') {
        state.banner = { title: format(t('goblins.waveBanner'), { wave: event.wave, total: event.total }), sub: t('goblins.waveBannerSub'), until: now + 850 };
      } else if (event.type === 'stageClear') {
        burst(W / 2, 300, '#fde047', 36, 220, true); burst(W / 2, 300, '#fb923c', 18, 180);
        ring(W / 2, 300, 'rgba(253, 224, 71, ALPHA)', 0.7); popup(W / 2, 282, `+${event.bonus}`, '#fde047', true);
      } else if (event.type === 'loopStart') {
        state.banner = { kind: 'loop', title: format(t('goblins.loopBanner'), { loop: event.loop }), sub: t('goblins.loopBannerSub'), until: now + 1500 };
      } else if (event.type === 'stageStart') {
        if (state.banner && state.banner.kind === 'loop' && performance.now() < state.banner.until) return;
        state.banner = { title: format(t('goblins.stageBanner'), { stage: event.stage, loop: event.loop }), sub: format(t('goblins.stageBannerSub'), { waves: state.game.waves.length }), until: now + 1150 };
      } else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) {
          burst(W / 2, 320, '#fde047', 50, 250, true); burst(W / 2, 320, '#fb923c', 24, 200);
          state.banner = { title: t('goblins.wonBanner'), sub: format(t('goblins.wonBannerSub'), { bonus: event.bonus }), until: now + 1800 };
        } else {
          state.banner = { title: t('goblins.lostBanner'), sub: format(t('goblins.lostBannerSub'), { score: event.score }), until: now + 1550 };
        }
        renderAll();
        window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() {
    heldDirs.length = 0; heldThrow.clear(); pointerSteer.clear(); pointerThrow.clear();
    state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0;
  }
  function flashButton(btn) { if (!btn) return; btn.classList.add('is-active'); window.setTimeout(() => btn.classList.remove('is-active'), 140); }
  function syncMove() {
    const dir = activeDir();
    if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; }
    updateButtonStates();
  }
  function triggerJump() {
    if (state.game.phase !== 'playing') return;
    const ev = Core.jump(state.game); if (ev.length) handleEvents(ev);
    flashButton(jumpButton); canvas.focus({ preventScroll: true });
  }
  function throwOnce() {
    if (state.game.phase !== 'playing') return;
    const ev = Core.throwLance(state.game); if (ev.length) handleEvents(ev);
    flashButton(throwButton); canvas.focus({ preventScroll: true });
  }

  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir();
      if (state.lastSteer !== dir) { Core.setMove(g, dir || null); state.lastSteer = dir; updateButtonStates(); }
      if (throwHeld()) throwOnce();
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
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.throwFlashUntil = 0;
    state.banner = { title: format(t('goblins.stageBanner'), { stage: 1, loop: 1 }), sub: format(t('goblins.stageBannerSub'), { waves: state.game.waves.length }), until: performance.now() + 1150 };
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
      event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return;
    }
    if (key === ' ' || key === 'Spacebar' || key === 'ArrowUp' || key === 'w') {
      if (target && target.closest && target.closest('button, a') && (key === ' ' || key === 'Spacebar')) return;
      event.preventDefault(); if (!event.repeat) triggerJump(); return;
    }
    if (isThrowKey(raw)) {
      if (target && target.closest && target.closest('button, a') && key === ' ') return;
      event.preventDefault(); const code = event.code || key; heldThrow.add(code); updateButtonStates(); if (!event.repeat) throwOnce();
    }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key);
    if (dir) { const idx = heldDirs.lastIndexOf(dir); if (idx >= 0) heldDirs.splice(idx, 1); syncMove(); }
    if (isThrowKey(event.key)) { heldThrow.delete(event.code || event.key); updateButtonStates(); }
  });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });

  function bindMove(btn, dir) {
    btn.addEventListener('pointerdown', (event) => {
      event.preventDefault(); state.lastPointerAt = performance.now();
      try { btn.setPointerCapture(event.pointerId); } catch (e) {}
      if (state.game.phase !== 'playing') return;
      pointerSteer.set(event.pointerId, dir); syncMove(); canvas.focus({ preventScroll: true });
    });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) syncMove(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => {
      if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') {
        state.pulseSteer = dir; state.pulseUntil = performance.now() + 190; syncMove(); updateButtonStates();
      }
    });
  }
  bindMove(leftButton, 'left'); bindMove(rightButton, 'right');
  jumpButton.addEventListener('pointerdown', (event) => {
    event.preventDefault(); state.lastPointerAt = performance.now(); triggerJump();
  });
  jumpButton.addEventListener('click', (event) => {
    if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') triggerJump();
  });
  throwButton.addEventListener('pointerdown', (event) => {
    event.preventDefault(); state.lastPointerAt = performance.now();
    try { throwButton.setPointerCapture(event.pointerId); } catch (e) {}
    if (state.game.phase !== 'playing') return;
    pointerThrow.add(event.pointerId); updateButtonStates(); throwOnce();
  });
  const releaseThrow = (event) => { if (pointerThrow.delete(event.pointerId)) updateButtonStates(); };
  throwButton.addEventListener('pointerup', releaseThrow); throwButton.addEventListener('pointercancel', releaseThrow); throwButton.addEventListener('lostpointercapture', releaseThrow);
  throwButton.addEventListener('click', (event) => {
    if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') throwOnce();
  });

  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);

  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.GhostsNGoblinsGame = { getState: () => state.game, getBest: () => state.best };
})();
