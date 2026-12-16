(function () {
  const Core = window.KungFuMasterCore;
  if (!Core) return;
  const canvas = document.getElementById('kungfu-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('kungfu-journey'), journeyTitle = $('kungfu-journey-title'), journeyText = $('kungfu-journey-text'), journeyNext = $('kungfu-journey-next');
  const logEl = $('kungfu-log'), statusDot = $('kungfu-status-dot'), statusText = $('kungfu-status-text');
  const scoreEl = $('kungfu-score'), floorEl = $('kungfu-floor'), livesEl = $('kungfu-lives'), foesEl = $('kungfu-foes'), bestEl = $('kungfu-best');
  const newButton = $('kungfu-new'), leftButton = $('kungfu-left'), rightButton = $('kungfu-right'), punchButton = $('kungfu-punch'), kickButton = $('kungfu-kick'), jumpButton = $('kungfu-jump');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, GROUND_Y = Core.GROUND_Y, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-kung-fu-master-best';
  const FLOOR_THEMES = [
    { skyTop: '#131c3b', skyMid: '#23264f', skyLow: '#3a2444', wall: '#5a2f2d', beam: '#8b4a2f', paper: '#f5d58c', floorA: '#5b3523', floorB: '#3a2118', accent: '#f97316', lantern: '#fb923c' },
    { skyTop: '#0c2637', skyMid: '#153a4c', skyLow: '#264b48', wall: '#2f4a42', beam: '#6b5a3a', paper: '#bfe4c8', floorA: '#32413b', floorB: '#1e2a27', accent: '#22d3ee', lantern: '#fbbf24' },
    { skyTop: '#2b162e', skyMid: '#5a213a', skyLow: '#8a3a2c', wall: '#5c3127', beam: '#93502c', paper: '#f6c37b', floorA: '#4c2e25', floorB: '#2b1a15', accent: '#fb7185', lantern: '#fdba74' },
    { skyTop: '#15132f', skyMid: '#2c1d52', skyLow: '#4b306e', wall: '#3d3158', beam: '#705983', paper: '#d8c7f5', floorA: '#342b49', floorB: '#1e1930', accent: '#c084fc', lantern: '#fda4af' },
    { skyTop: '#270b16', skyMid: '#4a1220', skyLow: '#77221d', wall: '#4c1a1d', beam: '#9a3a24', paper: '#f5c16c', floorA: '#4a221c', floorB: '#28110f', accent: '#fbbf24', lantern: '#ef4444' }
  ];
  const ENEMY_STYLES = {
    thug: { gi: '#2f855a', giDark: '#1c5237', trim: '#facc15', skin: '#e8b17a', hair: '#2b1a12' },
    knifer: { gi: '#6b4fbb', giDark: '#3c2a7a', trim: '#38bdf8', skin: '#e0a878', hair: '#17122b' },
    boss: { gi: '#991b1b', giDark: '#5c0f0f', trim: '#fbbf24', skin: '#d99b68', hair: '#160909' }
  };
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: 0, pulseUntil: 0, lastPointerAt: 0
  };
  const heldSteer = new Set();
  const pointerSteer = new Map();

  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function currentSteer() {
    let s = 0;
    if (heldSteer.has('left')) s -= 1;
    if (heldSteer.has('right')) s += 1;
    for (const v of pointerSteer.values()) s += v;
    if (s === 0 && state.pulseSteer && performance.now() < state.pulseUntil) s = state.pulseSteer;
    return clamp(s, -1, 1);
  }

  function drawBackground(game, now) {
    const theme = FLOOR_THEMES[(game.floor - 1) % FLOOR_THEMES.length];
    const wallBottom = 382;
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, wallBottom + 20);
    sky.addColorStop(0, theme.skyTop); sky.addColorStop(0.55, theme.skyMid); sky.addColorStop(1, theme.skyLow);
    ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, wallBottom - HEADER_H + 20);
    // moon glow
    const moonX = 560, moonY = 152;
    const mg = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 120);
    mg.addColorStop(0, 'rgba(254, 240, 138, 0.28)'); mg.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = mg; ctx.fillRect(300, HEADER_H, 360, 280);
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(moonX, moonY, 38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(180, 130, 70, 0.22)'; ctx.beginPath(); ctx.arc(moonX - 12, moonY - 8, 8, 0, Math.PI * 2); ctx.arc(moonX + 12, moonY + 12, 10, 0, Math.PI * 2); ctx.arc(moonX + 4, moonY - 18, 4, 0, Math.PI * 2); ctx.fill();
    // distant ridge and pagoda silhouettes
    ctx.fillStyle = 'rgba(5, 8, 20, 0.55)';
    ctx.beginPath(); ctx.moveTo(0, wallBottom);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 300 - Math.sin(x * 0.011 + game.floor) * 34 - Math.sin(x * 0.033) * 12);
    ctx.lineTo(W, wallBottom); ctx.closePath(); ctx.fill();
    // dojo/room framing
    ctx.fillStyle = theme.wall; ctx.fillRect(0, 286, W, wallBottom - 286);
    ctx.fillStyle = theme.beam; ctx.fillRect(0, 282, W, 12);
    ctx.fillRect(0, wallBottom - 8, W, 10);
    for (const px of [48, 228, 462, 646]) { ctx.fillStyle = theme.beam; ctx.fillRect(px, 282, 16, wallBottom - 282); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(px + 11, 294, 5, wallBottom - 294); }
    // shoji screen windows with lattice
    for (const panel of [[78, 112], [258, 180], [492, 138]]) {
      const [px, pw] = panel;
      const glow = ctx.createLinearGradient(0, 302, 0, wallBottom - 16);
      glow.addColorStop(0, theme.paper); glow.addColorStop(1, 'rgba(120, 72, 40, 0.7)');
      ctx.fillStyle = glow; rr(px, 302, pw, wallBottom - 318, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(45, 24, 16, 0.55)'; ctx.lineWidth = 2;
      for (let gx = px + pw / 4; gx < px + pw; gx += pw / 4) { ctx.beginPath(); ctx.moveTo(gx, 302); ctx.lineTo(gx, wallBottom - 16); ctx.stroke(); }
      for (let gy = 334; gy < wallBottom - 16; gy += 32) { ctx.beginPath(); ctx.moveTo(px, gy); ctx.lineTo(px + pw, gy); ctx.stroke(); }
      ctx.strokeStyle = theme.beam; ctx.lineWidth = 5; ctx.strokeRect(px, 302, pw, wallBottom - 318);
    }
    // lanterns
    for (const lx of [98, 610]) {
      const sway = Math.sin(now / 850 + lx) * 3;
      ctx.strokeStyle = 'rgba(15, 10, 8, 0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx, 294); ctx.lineTo(lx + sway, 318); ctx.stroke();
      ctx.save(); ctx.shadowColor = theme.lantern; ctx.shadowBlur = 16;
      ctx.fillStyle = theme.lantern; ctx.beginPath(); ctx.ellipse(lx + sway, 335, 15, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#3b1c12'; ctx.fillRect(lx + sway - 10, 313, 20, 4); ctx.fillRect(lx + sway - 9, 353, 18, 4);
      ctx.fillStyle = 'rgba(255, 247, 200, 0.75)'; ctx.beginPath(); ctx.ellipse(lx + sway - 3, 331, 4, 8, 0.2, 0, Math.PI * 2); ctx.fill();
    }
    // floor
    const fl = ctx.createLinearGradient(0, wallBottom, 0, H);
    fl.addColorStop(0, theme.floorA); fl.addColorStop(1, theme.floorB);
    ctx.fillStyle = fl; ctx.fillRect(0, wallBottom, W, H - wallBottom);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)'; ctx.lineWidth = 2;
    for (let i = 1; i < 8; i += 1) {
      const y = wallBottom + i * 36;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 210, 140, 0.09)'; ctx.lineWidth = 1.5;
    for (let x = -120; x <= W + 120; x += 120) { ctx.beginPath(); ctx.moveTo(360 + (x - 360) * 0.46, wallBottom); ctx.lineTo(x, H); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)'; ctx.fillRect(0, GROUND_Y + 18, W, 3);
    // captive in a cage on the top floor
    if (game.floor >= Core.MAX_FLOOR) {
      const cx = 598, cy = 258;
      ctx.save(); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.roundRect(cx - 24, cy - 34, 48, 62, 6); ctx.stroke();
      for (let i = -12; i <= 12; i += 12) { ctx.beginPath(); ctx.moveTo(cx + i, cy - 34); ctx.lineTo(cx + i, cy + 28); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(cx - 28, cy - 34); ctx.lineTo(cx, cy - 48); ctx.lineTo(cx + 28, cy - 34); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(cx, cy - 6, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.moveTo(cx - 10, cy + 5); ctx.lineTo(cx + 10, cy + 5); ctx.lineTo(cx + 13, cy + 25); ctx.lineTo(cx - 13, cy + 25); ctx.closePath(); ctx.fill();
    }
    // vignette
    const vig = ctx.createRadialGradient(360, 350, 250, 360, 350, 590);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawShadow(x, h, scale) {
    const a = 0.34 * (1 - Math.min(0.55, h / 220));
    ctx.fillStyle = `rgba(0, 0, 0, ${a})`;
    ctx.beginPath(); ctx.ellipse(x, GROUND_Y + 4, 26 * (scale || 1) * (1 - Math.min(0.35, h / 300)), 7 * (scale || 1), 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawPlayer(p, now) {
    const height = p.height || 0, feetY = GROUND_Y - height;
    drawShadow(p.x, height, 1);
    ctx.save();
    if (p.invuln > 0) ctx.globalAlpha = 0.58 + 0.3 * Math.abs(Math.sin(now / 55));
    ctx.translate(p.x, feetY); ctx.scale(p.face, 1);
    const moving = p.move !== 0 && !p.attack && height === 0;
    const walk = moving ? Math.sin((state.game.time) * 15) : 0;
    const bob = moving ? Math.abs(Math.sin(state.game.time * 15)) * 2 : Math.sin(now / 420) * 1.5;
    const airborne = height > 1 || p.vy > 0;
    let punchExt = 0, kickExt = 0;
    if (p.attack) {
      const a = p.attack, t = a.time, w = a.windup, act = a.active, rec = a.recover;
      const ext = t < w ? 0.15 + (t / w) * 0.15 : t <= w + act ? 1 : Math.max(0, 1 - (t - w - act) / rec);
      if (a.kind === 'punch') punchExt = ext; else kickExt = ext;
    }
    // legs
    ctx.lineCap = 'round';
    const legSwing = airborne ? 0 : walk * 9;
    ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 12;
    if (airborne) {
      ctx.beginPath(); ctx.moveTo(-2, -30); ctx.lineTo(-12, -16); ctx.lineTo(-4, -6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, -30); ctx.lineTo(15, -22); ctx.lineTo(12, -8); ctx.stroke();
    } else if (kickExt > 0) {
      ctx.beginPath(); ctx.moveTo(-2, -30); ctx.lineTo(-4, -4); ctx.stroke();
      // kicking leg
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 13;
      ctx.beginPath(); ctx.moveTo(0, -31); ctx.lineTo(22 + kickExt * 36, -30 - kickExt * 12); ctx.stroke();
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(22 + kickExt * 36, -30 - kickExt * 12); ctx.lineTo(30 + kickExt * 48, -27 - kickExt * 22); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-1, -30); ctx.lineTo(-4 - legSwing, -4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, -30); ctx.lineTo(6 + legSwing, -4); ctx.stroke();
      ctx.fillStyle = '#172033'; rr(-10 - legSwing, -6, 16, 7, 3); ctx.fill(); rr(2 + legSwing, -6, 16, 7, 3); ctx.fill();
    }
    const bodyY = -56 - bob;
    // back arm
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(-8, bodyY + 6); ctx.lineTo(-18, bodyY + 24 - walk * 5); ctx.stroke();
    // torso gi
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(-14, bodyY - 4); ctx.lineTo(13, bodyY - 4); ctx.lineTo(17, bodyY + 26); ctx.lineTo(-16, bodyY + 26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#0f4c81'; ctx.beginPath(); ctx.moveTo(-5, bodyY - 3); ctx.lineTo(5, bodyY - 3); ctx.lineTo(3, bodyY + 22); ctx.lineTo(-3, bodyY + 22); ctx.closePath(); ctx.fill();
    // belt
    ctx.fillStyle = '#b91c1c'; ctx.fillRect(-16, bodyY + 23, 33, 6);
    ctx.fillStyle = '#fde047'; ctx.fillRect(1, bodyY + 24, 6, 4);
    // head
    ctx.fillStyle = '#f3c08d'; ctx.beginPath(); ctx.arc(2, bodyY - 17, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(0, bodyY - 21, 11, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dc2626'; ctx.fillRect(-9, bodyY - 20, 21, 4);
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.moveTo(-9, bodyY - 19); ctx.lineTo(-20, bodyY - 15 + Math.sin(now / 130) * 3); ctx.lineTo(-18, bodyY - 11); ctx.lineTo(-8, bodyY - 15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(8, bodyY - 15, 1.6, 0, Math.PI * 2); ctx.fill();
    // punching arm
    if (punchExt > 0) {
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(8, bodyY + 6); ctx.lineTo(14 + punchExt * 34, bodyY + 4); ctx.stroke();
      ctx.fillStyle = '#f3c08d'; ctx.beginPath(); ctx.arc(20 + punchExt * 40, bodyY + 4, 7.5, 0, Math.PI * 2); ctx.fill();
      if (p.attack && p.attack.time >= p.attack.windup && p.attack.time <= p.attack.windup + p.attack.active) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(22 + punchExt * 40, bodyY + 4, 17, -0.7, 0.7); ctx.stroke();
      }
    } else {
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(7, bodyY + 6); ctx.lineTo(17, bodyY + 19); ctx.stroke();
      ctx.fillStyle = '#f3c08d'; ctx.beginPath(); ctx.arc(18, bodyY + 21, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawEnemy(e, now) {
    const st = ENEMY_STYLES[e.type] || ENEMY_STYLES.thug;
    const flash = e.hitFlash > 0;
    const scale = e.type === 'boss' ? 1.34 : 1;
    const feetY = GROUND_Y;
    drawShadow(e.x, 0, scale);
    ctx.save(); ctx.translate(e.x, feetY); ctx.scale(e.face * scale, scale);
    const walking = e.state === 'walk' && e.stagger <= 0;
    const step = walking ? Math.sin(e.walkPhase + state.game.time * 8) * 8 : 0;
    const bob = walking ? Math.abs(Math.sin(e.walkPhase + state.game.time * 8)) * 2 : Math.sin(now / 380 + e.id) * 1.3;
    let lean = 0, attackExt = 0;
    if (e.state === 'windup') { lean = -6; }
    else if (e.state === 'attack') { const frac = e.timer / Math.max(0.01, e.active); attackExt = clamp(1 - frac, 0, 1); lean = 4; }
    else if (e.state === 'recover') { lean = 1.5; }
    if (e.stagger > 0) lean = -5;
    ctx.rotate((lean * Math.PI) / 180 * 0.35);
    const gi = flash ? '#ffffff' : st.gi, giDark = flash ? '#f1f5f9' : st.giDark, trim = flash ? '#ffffff' : st.trim, skin = flash ? '#ffffff' : st.skin;
    ctx.lineCap = 'round';
    const bodyY = -54 - bob;
    // legs
    ctx.strokeStyle = giDark; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(-2, -29); ctx.lineTo(-6 - step, -4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2, -29); ctx.lineTo(7 + step, -4); ctx.stroke();
    ctx.fillStyle = flash ? '#ffffff' : '#1f2937'; rr(-11 - step, -6, 15, 7, 3); ctx.fill(); rr(3 + step, -6, 15, 7, 3); ctx.fill();
    // torso
    ctx.fillStyle = gi; ctx.beginPath(); ctx.moveTo(-15, bodyY - 5); ctx.lineTo(14, bodyY - 5); ctx.lineTo(17, bodyY + 25); ctx.lineTo(-17, bodyY + 25); ctx.closePath(); ctx.fill();
    ctx.fillStyle = giDark; ctx.fillRect(-17, bodyY + 20, 34, 6);
    ctx.fillStyle = trim; ctx.fillRect(-3, bodyY - 4, 6, 21);
    // back arm
    ctx.strokeStyle = giDark; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(-8, bodyY + 5); ctx.lineTo(-19, bodyY + 18); ctx.stroke();
    // head
    if (e.type === 'boss') {
      ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(2, bodyY - 17, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#2b0d0d'; ctx.beginPath(); ctx.arc(1, bodyY - 21, 12, Math.PI, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = trim; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-7, bodyY - 27); ctx.lineTo(-13, bodyY - 38); ctx.moveTo(8, bodyY - 27); ctx.lineTo(15, bodyY - 37); ctx.stroke();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(8, bodyY - 16, 2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(2, bodyY - 17, 10, 0, Math.PI * 2); ctx.fill();
      if (e.type === 'knifer') {
        ctx.fillStyle = flash ? '#fff' : st.hair; ctx.beginPath(); ctx.arc(1, bodyY - 19, 10.5, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = trim; ctx.fillRect(-8, bodyY - 20, 19, 4);
        ctx.fillStyle = flash ? '#fff' : '#1e1b4b'; ctx.fillRect(0, bodyY - 14, 11, 5);
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.moveTo(-8, bodyY - 19); ctx.lineTo(-19, bodyY - 14); ctx.lineTo(-16, bodyY - 9); ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = flash ? '#fff' : st.hair; ctx.beginPath(); ctx.arc(0, bodyY - 21, 10.5, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = flash ? '#fff' : '#78350f'; ctx.fillRect(-8, bodyY - 24, 20, 4);
        ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(8, bodyY - 15, 1.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    // front arm / attack
    if (e.type === 'knifer') {
      const ready = e.throwTimer > 0 && e.throwTimer < 0.3;
      ctx.strokeStyle = gi; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(8, bodyY + 5); ctx.lineTo(ready ? 21 : 16, bodyY + (ready ? -4 : 15)); ctx.stroke();
      if (ready) {
        ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(23, bodyY - 5); ctx.lineTo(38, bodyY - 11); ctx.lineTo(35, bodyY - 6); ctx.lineTo(24, bodyY + 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(37, bodyY - 9, 3, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      const ext = attackExt;
      ctx.strokeStyle = gi; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(7, bodyY + 5); ctx.lineTo(14 + ext * 34, bodyY + 4 - ext * 2); ctx.stroke();
      ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(20 + ext * 40, bodyY + 4 - ext * 2, 7, 0, Math.PI * 2); ctx.fill();
      if (e.state === 'attack' && e.timer > 0) {
        ctx.strokeStyle = 'rgba(254, 202, 202, 0.72)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(22 + ext * 40, bodyY + 4, 16, -0.7, 0.7); ctx.stroke();
      }
    }
    ctx.restore();
    // enemy hp bar when damaged
    if (e.hp < e.maxHp) {
      const bw = e.type === 'boss' ? 74 : 40, bh = 5, bx = e.x - bw / 2, by = feetY - (e.type === 'boss' ? 104 : 84);
      ctx.fillStyle = 'rgba(5, 8, 18, 0.78)'; rr(bx - 2, by - 2, bw + 4, bh + 4, 4); ctx.fill();
      ctx.fillStyle = '#fb7185'; rr(bx, by, Math.max(2, bw * (e.hp / e.maxHp)), bh, 2.5); ctx.fill();
    }
  }

  function drawKnife(k, now) {
    ctx.save(); ctx.translate(k.x, k.y);
    ctx.shadowColor = '#fde047'; ctx.shadowBlur = 12;
    const ang = now / 55 * k.dir;
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.24)'; rr(-20, -3, 40, 6, 3); ctx.fill();
    ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(4, -5); ctx.lineTo(-8, -4); ctx.lineTo(-8, 4); ctx.lineTo(4, 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(-16, -3, 9, 6);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(2, 0); ctx.stroke();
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
      ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fde68a';
      ctx.font = `${p.big ? '900 25px' : '900 17px'} "Trebuchet MS", "Segoe UI", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawHeader(game) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#351219'); header.addColorStop(1, '#150a10');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fed7aa'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('kungfu.logo'), 26, 23);
    ctx.fillStyle = 'rgba(254, 215, 170, 0.62)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('kungfu.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('kungfu.headerFloor'), { floor: game.floor, max: game.maxFloor }), W - 26, 15);
    ctx.fillStyle = '#fed7aa';
    ctx.fillText(format(t('kungfu.headerFoes'), { foes: game.enemies.length + game.pending.length }), W - 26, 31);
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(format(t('kungfu.headerLives'), { lives: game.lives }), W - 26, 47);
    // floor pips
    for (let i = 0; i < Core.MAX_FLOOR; i += 1) {
      const px = 30 + i * 32, py = HEADER_H - 10;
      ctx.fillStyle = i < game.floor ? '#fb923c' : 'rgba(254, 215, 170, 0.18)';
      rr(px, py, 24, 4, 2); ctx.fill();
    }
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 216;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(16, 7, 12, 0.93)'; ctx.fill(); ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#ffedd5'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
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
    for (const e of g.enemies) drawEnemy(e, now);
    for (const k of g.knives) drawKnife(k, now);
    if (g.phase !== 'ready') drawPlayer(g.player, now); else drawPlayer({ x: W / 2, face: 1, move: 0, attack: null, height: 0, vy: 0, invuln: 0 }, now);
    drawEffects();
    ctx.restore();
    drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('kungfu.readyStatus');
    if (g.phase === 'won') return t('kungfu.wonStatus');
    if (g.phase === 'lost') return t('kungfu.lostStatus');
    return format(t('kungfu.playingStatus'), { floor: g.floor, foes: g.enemies.length + g.pending.length });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score);
    floorEl.textContent = format(t('kungfu.floorValue'), { floor: g.floor, max: g.maxFloor });
    livesEl.textContent = String(g.lives);
    foesEl.textContent = String(g.enemies.length + g.pending.length);
    bestEl.textContent = state.best === null ? t('kungfu.bestNone') : format(t('kungfu.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing';
    [leftButton, rightButton, punchButton, kickButton, jumpButton].forEach((b) => { b.disabled = !playing; });
    leftButton.classList.toggle('is-active', pointerSteer.values().some((v) => v < 0) || heldSteer.has('left'));
    rightButton.classList.toggle('is-active', pointerSteer.values().some((v) => v > 0) || heldSteer.has('right'));
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('kungfu.logReady'); logEl.appendChild(p); return; }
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
      journeyTitle.textContent = t('kungfu.readyTitle');
      journeyText.textContent = t('kungfu.readyText');
      journeyNext.textContent = t('kungfu.startRun');
    } else if (g.phase === 'won') {
      journeyTitle.textContent = t('kungfu.wonTitle');
      journeyText.textContent = format(t('kungfu.wonText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('kungfu.playAgain');
    } else {
      journeyTitle.textContent = t('kungfu.lostTitle');
      journeyText.textContent = format(t('kungfu.lostText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('kungfu.playAgain');
    }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random());
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.36 + Math.random() * 0.42, maxLife: 0.78, color, size: 1.6 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI });
    }
  }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 70, W - 70), y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.rot += dt * 4; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 155 * dt; r.life -= dt; });
    state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; });
    state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'jump' || event.type === 'land') {
        burst(event.x, GROUND_Y - 2, '#e7d5b0', 8, 80);
      } else if (event.type === 'spawn') {
        burst(event.x, GROUND_Y - 12, '#e7d5b0', 8, 70);
      } else if (event.type === 'knife') {
        burst(event.x, event.y, '#fde047', 6, 80);
      } else if (event.type === 'hitEnemy') {
        burst(event.x, event.y, '#fde68a', 12, 140, true); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.3);
        popup(event.x, event.y - 18, `-${event.damage}`, '#fef08a', false, 0.65);
        state.shakeUntil = Math.max(state.shakeUntil, now + 70);
      } else if (event.type === 'kill') {
        const col = event.kind === 'boss' ? '#f87171' : event.kind === 'knifer' ? '#c084fc' : '#4ade80';
        burst(event.x, event.y, col, event.kind === 'boss' ? 34 : 18, event.kind === 'boss' ? 220 : 150, true);
        burst(event.x, event.y, '#fde68a', 8, 110);
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.5);
        popup(event.x, event.y - 30, `+${event.points}`, '#fde047', event.kind === 'boss', 1.05);
        state.shakeUntil = now + (event.kind === 'boss' ? 260 : 120);
        if (event.kind === 'boss') { state.flashUntil = now + 200; state.flashColor = 'rgba(253, 224, 71, 0.22)'; }
      } else if (event.type === 'hit') {
        burst(event.x, GROUND_Y - 42, '#fb7185', 26, 180); burst(event.x, GROUND_Y - 42, '#fed7aa', 12, 130);
        popup(event.x, GROUND_Y - 86, t('kungfu.hitPopup'), '#fda4af', true);
        state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.26)'; state.shakeUntil = now + 320;
      } else if (event.type === 'floorClear') {
        burst(W / 2, 310, '#fde047', 34, 220, true); burst(W / 2, 310, '#fb923c', 18, 180);
        ring(W / 2, 310, 'rgba(253, 224, 71, ALPHA)', 0.68); popup(W / 2, 290, `+${event.bonus}`, '#fde047', true);

      } else if (event.type === 'floorStart') {
        const boss = state.game.floor >= Core.MAX_FLOOR;
        state.banner = { title: format(t('kungfu.floorBanner'), { floor: event.floor }), sub: boss ? t('kungfu.bossBannerSub') : format(t('kungfu.floorBannerSub'), { enemies: event.enemies }), until: now + 1200 };
      } else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) {
          burst(W / 2, 330, '#fde047', 48, 250, true); burst(W / 2, 330, '#fb7185', 22, 200);
          state.banner = { title: t('kungfu.wonBanner'), sub: format(t('kungfu.wonBannerSub'), { bonus: event.bonus }), until: now + 1800 };
        } else {
          state.banner = { title: t('kungfu.lostBanner'), sub: format(t('kungfu.lostBannerSub'), { score: event.score }), until: now + 1550 };
        }
        renderAll();
        window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() {
    heldSteer.clear(); pointerSteer.clear(); state.lastSteer = null; state.pulseSteer = 0; state.pulseUntil = 0; state.accumulator = 0;
  }
  function triggerAction(kind) {
    if (state.game.phase !== 'playing') return;
    let ev;
    if (kind === 'punch') ev = Core.punch(state.game);
    else if (kind === 'kick') ev = Core.kick(state.game);
    else ev = Core.jump(state.game);
    if (ev.length) handleEvents(ev);
    canvas.focus({ preventScroll: true });
  }
  function flashAction(btn) { if (!btn) return; btn.classList.add('is-active'); window.setTimeout(() => btn.classList.remove('is-active'), 140); }

  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const steer = currentSteer(); const dir = steer < 0 ? 'left' : steer > 0 ? 'right' : null;
      if (state.lastSteer !== dir || g.player.move !== steer) { Core.setMove(g, dir); state.lastSteer = dir; }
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
    state.banner = { title: format(t('kungfu.floorBanner'), { floor: 1 }), sub: format(t('kungfu.floorBannerSub'), { enemies: state.game.def.enemies.length }), until: performance.now() + 1250 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }

  function dirFromKey(raw) {
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'ArrowLeft' || key === 'a') return 'left';
    if (key === 'ArrowRight' || key === 'd') return 'right';
    return null;
  }
  function actionFromKey(raw) {
    const key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'z' || key === 'j') return 'punch';
    if (key === 'x' || key === 'k') return 'kick';
    if (key === ' ' || key === 'Spacebar' || key === 'ArrowUp' || key === 'w') return 'jump';
    return null;
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); heldSteer.add(dir); updateButtonStates(); return; }
    const action = actionFromKey(raw);
    if (action) {
      if (target && target.closest && target.closest('button, a') && (key === ' ' || key === 'Spacebar' || key === 'Enter')) return;
      event.preventDefault(); if (event.repeat) return;
      triggerAction(action); flashAction(action === 'punch' ? punchButton : action === 'kick' ? kickButton : jumpButton);
    }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key); if (dir) { heldSteer.delete(dir); updateButtonStates(); }
  });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });

  function bindMoveButton(btn, dir) {
    btn.addEventListener('pointerdown', (event) => {
      event.preventDefault(); state.lastPointerAt = performance.now();
      try { btn.setPointerCapture(event.pointerId); } catch (e) {}
      if (state.game.phase !== 'playing') return;
      pointerSteer.set(event.pointerId, dir === 'left' ? -1 : 1);
      updateButtonStates(); canvas.focus({ preventScroll: true });
    });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) updateButtonStates(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => {
      if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') {
        state.pulseSteer = dir === 'left' ? -1 : 1; state.pulseUntil = performance.now() + 190;
      }
    });
  }
  function bindActionButton(btn, kind) {
    btn.addEventListener('pointerdown', (event) => {
      event.preventDefault(); state.lastPointerAt = performance.now();
      if (state.game.phase !== 'playing') return;
      flashAction(btn); triggerAction(kind);
    });
    btn.addEventListener('click', (event) => {
      if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { flashAction(btn); triggerAction(kind); }
    });
  }
  bindMoveButton(leftButton, 'left'); bindMoveButton(rightButton, 'right');
  bindActionButton(punchButton, 'punch'); bindActionButton(kickButton, 'kick'); bindActionButton(jumpButton, 'jump');

  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);

  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.KungFuMasterGame = { getState: () => state.game, getBest: () => state.best };
})();
