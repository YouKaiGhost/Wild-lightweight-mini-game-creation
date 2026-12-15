(function () {
  const Core = window.PopeyeCore;
  if (!Core) return;
  const canvas = document.getElementById('popeye-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('popeye-journey');
  const journeyTitle = document.getElementById('popeye-journey-title');
  const journeyText = document.getElementById('popeye-journey-text');
  const journeyNext = document.getElementById('popeye-journey-next');
  const logEl = document.getElementById('popeye-log');
  const statusDot = document.getElementById('popeye-status-dot');
  const statusText = document.getElementById('popeye-status-text');
  const scoreEl = document.getElementById('popeye-score');
  const stageEl = document.getElementById('popeye-stage');
  const itemsEl = document.getElementById('popeye-items');
  const livesEl = document.getElementById('popeye-lives');
  const spinachEl = document.getElementById('popeye-spinach');
  const bestEl = document.getElementById('popeye-best');
  const newButton = document.getElementById('popeye-new');
  const jumpButton = document.getElementById('popeye-jump');
  const moveButtons = Array.from(document.querySelectorAll('[data-popeye-move]'));

  const W = 720, H = 640, HEADER_H = 64;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-popeye-best';
  const KEY_LEFT = { ArrowLeft: true, a: true, A: true };
  const KEY_RIGHT = { ArrowRight: true, d: true, D: true };
  const KEY_JUMP = { ArrowUp: true, w: true, W: true, ' ': true, Enter: true };
  const THEMES = [
    { skyTop: '#0a2630', skyBottom: '#e07a3f', sun: '#fcd34d', water: '#123640', dock: '#6b3a1c', dockDark: '#3f2110', glow: 'rgba(252, 211, 77, 0.3)' },
    { skyTop: '#061522', skyBottom: '#1b3b57', sun: '#e0f2fe', water: '#0b2331', dock: '#5a321a', dockDark: '#35200f', glow: 'rgba(224, 242, 254, 0.22)' },
    { skyTop: '#2a1026', skyBottom: '#d46a7d', sun: '#fbbf24', water: '#2a1b33', dock: '#6b3a1c', dockDark: '#3f2110', glow: 'rgba(251, 191, 36, 0.28)' }
  ];

  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null,
    lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null,
    flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, keys: new Set(), touchDir: null
  };

  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m));
  }
  function loadBest() {
    try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; }
  }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() {
    if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) {
      state.best = state.game.score; saveBest();
    }
  }
  function formatEntry(entry) {
    const values = {};
    Object.entries(entry.values || {}).forEach(([k, v]) => { values[k] = v; });
    return format(t(entry.key), values);
  }
  function setupCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dpr = dpr;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function heartPath(x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.2, y + s * 0.1, x - s * 1.3, y - s * 0.7, x - s * 0.55, y - s * 0.85);
    ctx.bezierCurveTo(x - s * 0.2, y - s * 0.95, x, y - s * 0.65, x, y - s * 0.45);
    ctx.bezierCurveTo(x, y - s * 0.65, x + s * 0.2, y - s * 0.95, x + s * 0.55, y - s * 0.85);
    ctx.bezierCurveTo(x + s * 1.3, y - s * 0.7, x + s * 1.2, y + s * 0.1, x, y + s * 0.9);
    ctx.closePath();
  }

  function drawBackground(game) {
    const theme = THEMES[Math.max(0, Math.min(2, game.stage - 1))];
    const sky = ctx.createLinearGradient(0, HEADER_H, 0, 470);
    sky.addColorStop(0, theme.skyTop); sky.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = sky; ctx.fillRect(0, HEADER_H, W, 470 - HEADER_H);
    // sun / moon
    const sunX = 586, sunY = 152, sunR = game.stage === 2 ? 30 : 34;
    const glow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 100);
    glow.addColorStop(0, theme.glow); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(470, 40, 240, 240);
    ctx.fillStyle = theme.sun; ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.fill();
    // clouds
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    [[130, 148, 70, 12], [220, 188, 46, 8], [466, 122, 52, 9]].forEach(([x, y, w, h]) => {
      roundRect(x, y, w, h, h / 2); ctx.fill();
      roundRect(x + 18, y - 9, w * 0.55, h, h / 2); ctx.fill();
    });
    // far harbour
    ctx.fillStyle = 'rgba(8, 25, 32, 0.72)';
    ctx.fillRect(0, 408, W, 58);
    for (let i = 0; i < 10; i += 1) {
      const bw = 34 + (i % 3) * 12, bh = 22 + (i % 4) * 14;
      ctx.fillRect(30 + i * 74, 408 - bh, bw, bh);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
      for (let k = 0; k < 3; k += 1) ctx.fillRect(36 + i * 74 + k * 9, 414 - bh, 3, 3);
      ctx.fillStyle = 'rgba(8, 25, 32, 0.72)';
    }
    // water
    const water = ctx.createLinearGradient(0, 462, 0, H);
    water.addColorStop(0, theme.water); water.addColorStop(1, '#061117');
    ctx.fillStyle = water; ctx.fillRect(0, 462, W, H - 462);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 18) {
        const y = 484 + i * 24 + Math.sin((x + game.time * 32 + i * 17) * 0.03) * 4;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    // sun reflection
    ctx.fillStyle = 'rgba(252, 211, 77, 0.12)';
    for (let i = 0; i < 5; i += 1) { roundRect(sunX - 34 + i * 8, 480 + i * 18, 68 - i * 10, 4, 2); ctx.fill(); }
    // dock posts
    ctx.fillStyle = theme.dockDark;
    [74, 242, 478, 646].forEach((x) => { roundRect(x - 9, 556, 18, 84, 5); ctx.fill(); });
    // dock surface
    const dock = ctx.createLinearGradient(0, 514, 0, 574);
    dock.addColorStop(0, theme.dock); dock.addColorStop(1, theme.dockDark);
    roundRect(0, 514, W, 56, 4); ctx.fillStyle = dock; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
    for (let x = 0; x < W; x += 72) { ctx.beginPath(); ctx.moveTo(x, 516); ctx.lineTo(x - 6, 568); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 518); ctx.lineTo(W, 518); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    for (let x = 16; x < W; x += 72) roundRect(x, 562, 48, 4, 2), ctx.fill();
    // shack / Olive window
    ctx.fillStyle = '#1c0f09';
    ctx.beginPath(); ctx.moveTo(268, 158); ctx.lineTo(452, 158); ctx.lineTo(432, 82); ctx.lineTo(288, 82); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7c4a23'; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = '#2d170d'; roundRect(292, 82, 136, 78, 8); ctx.fill();
    ctx.strokeStyle = '#a16207'; ctx.lineWidth = 3; roundRect(292, 82, 136, 78, 8); ctx.stroke();
    // window interior
    ctx.fillStyle = '#3b1d0f'; roundRect(302, 90, 116, 62, 5); ctx.fill();
    drawOlive(game);
    ctx.strokeStyle = '#5b3218'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(360, 90); ctx.lineTo(360, 152); ctx.moveTo(302, 120); ctx.lineTo(418, 120); ctx.stroke();
    ctx.fillStyle = '#7c4a23'; roundRect(274, 154, 172, 10, 4); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(282, 164, 156, 4, 2); ctx.fill();
    // stage vignette
    const vig = ctx.createRadialGradient(W / 2, 330, 230, W / 2, 330, 560);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawOlive(game) {
    const wave = Math.sin(game.time * 4) * 6;
    ctx.save(); ctx.translate(360, 132);
    // shoulders
    ctx.fillStyle = '#b91c1c'; roundRect(-20, 10, 40, 22, 8); ctx.fill();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -4, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(0, -10, 16, Math.PI, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-16, -2, 7, 13, 0.2, 0, Math.PI * 2); ctx.ellipse(16, -2, 7, 13, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-4, -3, 1.6, 0, Math.PI * 2); ctx.arc(4, -3, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 4, 4, 0.15, Math.PI - 0.15); ctx.stroke();
    // waving arm
    ctx.strokeStyle = '#f5c18b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(14, 13); ctx.lineTo(28, 2 + wave); ctx.stroke();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(30, -1 + wave, 4, 0, Math.PI * 2); ctx.fill();
    // hair
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-13, -11, 6, 0, Math.PI * 2); ctx.arc(13, -11, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawItem(p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(p.phase + p.y * 0.01) * 0.12);
    if (p.kind === 'heart') {
      ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 12;
      ctx.fillStyle = '#fb7185'; heartPath(0, 0, 13); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = '#fecdd3'; heartPath(-4, -4, 4); ctx.fill();
    } else if (p.kind === 'letter') {
      ctx.fillStyle = '#fef3c7'; roundRect(-15, -11, 30, 22, 3); ctx.fill();
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-15, -11); ctx.lineTo(0, 2); ctx.lineTo(15, -11); ctx.stroke();
      ctx.fillStyle = '#b91c1c'; ctx.beginPath(); ctx.arc(0, 2, 4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(0, 2, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.fillRect(-2, -15, 4, 17);
      ctx.beginPath(); ctx.moveTo(2, -15); ctx.quadraticCurveTo(16, -12, 12, -2); ctx.quadraticCurveTo(10, -9, 2, -8); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawSpinach(p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(p.phase + p.y * 0.01) * 0.14);
    // leaves
    ctx.fillStyle = '#22c55e';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath(); ctx.ellipse(-8 + i * 8, -17 - (i % 2) * 4, 8, 4, -0.4 + i * 0.4, 0, Math.PI * 2); ctx.fill();
    }
    // can
    const grad = ctx.createLinearGradient(-12, 0, 12, 0);
    grad.addColorStop(0, '#64748b'); grad.addColorStop(0.5, '#e2e8f0'); grad.addColorStop(1, '#64748b');
    roundRect(-12, -12, 24, 28, 5); ctx.fillStyle = grad; ctx.fill();
    ctx.fillStyle = '#15803d'; roundRect(-10, -7, 20, 13, 3); ctx.fill();
    ctx.strokeStyle = '#86efac'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }

  function drawPopeye(game) {
    const x = game.x, feet = Core.DOCK_Y - game.jumpOffset;
    const blink = game.invuln > 0 && Math.floor(performance.now() / 85) % 2 === 0;
    // shadow on the dock
    const scale = 1 - game.jumpOffset / 280;
    ctx.save(); ctx.globalAlpha = 0.32; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(x, Core.DOCK_Y + 2, 26 * Math.max(0.4, scale), 7 * Math.max(0.4, scale), 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.save(); ctx.globalAlpha = blink ? 0.42 : 1; ctx.translate(x, feet);
    if (game.spinach) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 120);
      ctx.strokeStyle = `rgba(134, 239, 172, ${0.5 + pulse * 0.4})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(0, -36, 34 + pulse * 4, 44 + pulse * 4, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // legs
    ctx.fillStyle = '#1d4ed8'; roundRect(-15, -26, 12, 26, 4); ctx.fill(); roundRect(3, -26, 12, 26, 4); ctx.fill();
    ctx.fillStyle = '#111827'; roundRect(-20, -8, 18, 8, 3); ctx.fill(); roundRect(2, -8, 18, 8, 3); ctx.fill();
    // torso
    ctx.fillStyle = '#1e40af'; roundRect(-22, -59, 44, 36, 12); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(-15, -59); ctx.lineTo(15, -59); ctx.lineTo(0, -48); ctx.closePath(); ctx.fill();
    // big forearms
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.ellipse(-27, -40, 13, 18, -0.2, 0, Math.PI * 2); ctx.ellipse(27, -40, 13, 18, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e40af'; roundRect(-32, -62, 18, 18, 7); ctx.fill(); roundRect(14, -62, 18, 18, 7); ctx.fill();
    // head
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.arc(0, -74, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5c18b'; ctx.beginPath(); ctx.ellipse(-15, -72, 5, 7, 0.2, 0, Math.PI * 2); ctx.ellipse(15, -72, 5, 7, 0.2, 0, Math.PI * 2); ctx.fill();
    // sailor cap
    ctx.fillStyle = '#f8fafc'; roundRect(-18, -93, 36, 12, 6); ctx.fill();
    ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.ellipse(0, -82, 21, 5, 0, 0, Math.PI * 2); ctx.fill();
    // face
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-6, -76, 2, 0, Math.PI * 2); ctx.arc(6, -76, 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -69, 7, 0.1, Math.PI - 0.1); ctx.stroke();
    // pipe
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(10, -67); ctx.lineTo(24, -62); ctx.stroke();
    ctx.fillStyle = '#9a3412'; ctx.beginPath(); ctx.arc(26, -61, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawHag(game) {
    const hag = game.enemies.hag;
    if (hag.pause > 1.05) return;
    ctx.save(); ctx.translate(hag.x, Core.DOCK_Y);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 3, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
    // broom
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(22, -10); ctx.lineTo(32, -56); ctx.stroke();
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(26, -54); ctx.lineTo(40, -62); ctx.moveTo(26, -54); ctx.lineTo(42, -52); ctx.stroke();
    // dress
    ctx.fillStyle = '#166534'; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-11, -46); ctx.lineTo(11, -46); ctx.lineTo(20, 0); ctx.closePath(); ctx.fill();
    // arms
    ctx.strokeStyle = '#86a789'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-10, -38); ctx.lineTo(-22, -24); ctx.moveTo(10, -40); ctx.lineTo(23, -22); ctx.stroke();
    ctx.fillStyle = '#c9a87c'; ctx.beginPath(); ctx.arc(-23, -21, 4, 0, Math.PI * 2); ctx.arc(24, -19, 4, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#c9a87c'; ctx.beginPath(); ctx.arc(0, -55, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d1d5db'; ctx.beginPath(); ctx.arc(-11, -58, 6, 0, Math.PI * 2); ctx.arc(11, -58, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b7280'; ctx.beginPath(); ctx.arc(0, -65, 9, Math.PI, Math.PI * 2); ctx.fill();
    // face
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-4, -56, 1.8, 0, Math.PI * 2); ctx.arc(4, -56, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(-4, -47); ctx.lineTo(2, -47); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -46, 4, Math.PI + 0.2, Math.PI * 2 - 0.2); ctx.stroke();
    // hat
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.moveTo(-16, -62); ctx.lineTo(0, -82); ctx.lineTo(16, -62); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4c1d95'; ctx.beginPath(); ctx.ellipse(0, -68, 20, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawBluto(game) {
    const b = game.enemies.bluto;
    if (b.knocked) return;
    ctx.save(); ctx.translate(b.x, Core.DOCK_Y);
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(0, 3, 27, 7, 0, 0, Math.PI * 2); ctx.fill();
    // legs
    ctx.fillStyle = '#1e3a8a'; roundRect(-20, -30, 16, 30, 5); ctx.fill(); roundRect(4, -30, 16, 30, 5); ctx.fill();
    ctx.fillStyle = '#0f172a'; roundRect(-24, -8, 21, 8, 3); ctx.fill(); roundRect(3, -8, 21, 8, 3); ctx.fill();
    // torso
    ctx.fillStyle = '#111827'; roundRect(-31, -78, 62, 50, 14); ctx.fill();
    ctx.fillStyle = '#1f2937'; roundRect(-24, -70, 48, 8, 4); ctx.fill();
    // arms
    ctx.fillStyle = '#e0a878'; ctx.beginPath(); ctx.ellipse(-37, -53, 14, 20, -0.2, 0, Math.PI * 2); ctx.ellipse(37, -53, 14, 20, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; roundRect(-45, -78, 20, 20, 8); ctx.fill(); roundRect(25, -78, 20, 20, 8); ctx.fill();
    // head
    ctx.fillStyle = '#e0a878'; ctx.beginPath(); ctx.arc(0, -94, 19, 0, Math.PI * 2); ctx.fill();
    // beard
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(0, -86, 17, 0, Math.PI); ctx.fill();
    // cap
    ctx.fillStyle = '#0f172a'; roundRect(-18, -116, 36, 14, 6); ctx.fill();
    ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.ellipse(0, -102, 23, 5, 0, 0, Math.PI * 2); ctx.fill();
    // face
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(-7, -96, 2.3, 0, Math.PI * 2); ctx.arc(7, -96, 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(-7, -96, 1.3, 0, Math.PI * 2); ctx.arc(7, -96, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3f1f0f'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-10, -102); ctx.lineTo(-3, -100); ctx.moveTo(10, -102); ctx.lineTo(3, -100); ctx.stroke();
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const a = Math.max(0, ring.life / ring.maxLife);
      ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.85)); ctx.lineWidth = 2 + (1 - a) * 4;
      ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.2 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    state.popups.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = Math.min(1, a * 1.5);
      ctx.fillStyle = p.color || '#fde68a'; ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#0b2a33'); header.addColorStop(1, '#06151b');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(252, 211, 77, 0.45)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('popeye.logo'), 26, 25);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('popeye.logoSub'), 27, 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef3c7'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('popeye.headerStage'), { stage: game.stage, max: game.maxStage }), W - 26, 16);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('popeye.headerItems'), { caught: game.caught, target: game.target }), W - 26, 32);
    ctx.fillStyle = '#fda4af'; ctx.fillText(format(t('popeye.headerLives'), { lives: game.lives }), W - 26, 48);
    const progress = game.target ? game.caught / game.target : 0;
    ctx.fillStyle = 'rgba(252, 211, 77, 0.14)'; roundRect(26, HEADER_H - 7, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#fbbf24'; roundRect(26, HEADER_H - 7, Math.max(3, (W - 52) * Math.min(1, progress)), 3, 1.5); ctx.fill();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 480, height = 80, x = (W - width) / 2, y = 240;
    roundRect(x, y, width, height, 20); ctx.fillStyle = 'rgba(7, 20, 25, 0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(252, 211, 77, 0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.82)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 56); ctx.restore();
  }

  function drawFlash() {
    const now = performance.now();
    if (now >= state.flashUntil) return;
    const remaining = state.flashUntil - now;
    ctx.save(); ctx.globalAlpha = Math.min(0.6, remaining / 320);
    ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore();
  }

  function draw() {
    const now = performance.now();
    const game = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 240) * 6;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawBackground(game);
    // shadows for falling pickups
    game.pickups.forEach((p) => {
      const alpha = Math.max(0.06, Math.min(0.26, (p.y - 150) / 1200));
      ctx.fillStyle = `rgba(0,0,0,${alpha})`;
      ctx.beginPath(); ctx.ellipse(p.x, Core.DOCK_Y - 4, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
    });
    game.pickups.forEach((p) => { if (p.type === 'spinach') drawSpinach(p); else drawItem(p); });
    drawHag(game);
    drawBluto(game);
    drawPopeye(game);
    drawEffects();
    ctx.restore();
    drawHeader(); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('popeye.readyStatus');
    if (g.phase === 'won') return t('popeye.wonStatus');
    if (g.phase === 'lost') return t('popeye.lostStatus');
    return format(t('popeye.playingStatus'), { stage: g.stage, caught: g.caught, target: g.target });
  }
  function renderStatus() {
    statusText.textContent = statusMessage();
    statusDot.className = `popeye-status-dot ${state.game.phase}`;
  }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score);
    stageEl.textContent = format(t('popeye.stageValue'), { stage: g.stage, max: g.maxStage });
    itemsEl.textContent = `${g.caught}/${g.target}`;
    livesEl.textContent = String(g.lives);
    if (g.spinach) spinachEl.textContent = format(t('popeye.spinachReady'), { seconds: Math.ceil(g.spinachTimer) });
    else spinachEl.textContent = t('popeye.spinachNone');
    spinachEl.classList.toggle('is-ready', g.spinach);
    bestEl.textContent = state.best === null ? t('popeye.bestNone') : format(t('popeye.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((button) => {
      const dir = Number(button.dataset.popeyeMove);
      button.disabled = !playing;
      button.classList.toggle('is-active', playing && ((dir < 0 && state.keys.has('left')) || (dir > 0 && state.keys.has('right')) || state.touchDir === (dir < 0 ? 'left' : 'right')));
    });
    jumpButton.disabled = !playing || !state.game.grounded;
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) {
      const line = document.createElement('p'); line.className = 'popeye-line is-system'; line.textContent = t('popeye.logReady'); logEl.appendChild(line); return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p'); line.className = `popeye-line is-${entry.kind || 'narration'}`; line.textContent = formatEntry(entry); logEl.appendChild(line);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') {
      journeyTitle.textContent = t('popeye.readyTitle'); journeyText.textContent = t('popeye.readyText'); journeyNext.textContent = t('popeye.startShift');
    } else if (g.phase === 'won') {
      journeyTitle.textContent = t('popeye.wonTitle');
      journeyText.textContent = format(t('popeye.wonText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('popeye.playAgain');
    } else {
      journeyTitle.textContent = t('popeye.lostTitle');
      journeyText.textContent = format(t('popeye.lostText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('popeye.playAgain');
    }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function spawnBurst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2, v = (speed || 90) * (0.35 + Math.random());
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, size: 1.5 + Math.random() * 2.6 });
    }
  }
  function spawnPopup(x, y, text, color) { state.popups.push({ x, y, text, color: color || '#fde68a', life: 1, maxLife: 1 }); }
  function spawnRing(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function updateEffects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 80 * dt; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 130 * dt; r.life -= dt; });
    state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 26 * dt; p.life -= dt; });
    state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      if (event.type === 'catch') {
        const color = event.kind === 'heart' ? '#fb7185' : event.kind === 'letter' ? '#fde68a' : '#38bdf8';
        spawnBurst(event.x, event.y, color, 16, 130);
        spawnRing(event.x, event.y, event.kind === 'heart' ? 'rgba(251, 113, 133, ALPHA)' : 'rgba(253, 230, 138, ALPHA)', 0.55);
        spawnPopup(event.x, event.y - 26, `+${event.points}`, color);
      } else if (event.type === 'spinach') {
        spawnBurst(event.x, event.y, '#86efac', 22, 160);
        spawnRing(event.x, event.y, 'rgba(134, 239, 172, ALPHA)', 0.65);
        spawnPopup(event.x, event.y - 32, t('popeye.spinachPopup'), '#86efac');
        state.flashUntil = now + 180; state.flashColor = 'rgba(134, 239, 172, 0.16)';
      } else if (event.type === 'miss' || event.type === 'spinachMiss') {
        spawnBurst(event.x, event.y, 'rgba(125, 211, 252, 0.75)', 10, 90);
        spawnPopup(event.x, event.y - 22, t('popeye.missPopup'), '#7dd3fc');
      } else if (event.type === 'punch') {
        spawnBurst(event.x, event.y, '#fbbf24', 28, 200);
        spawnRing(event.x, event.y, 'rgba(251, 191, 36, ALPHA)', 0.7);
        spawnPopup(event.x, event.y - 44, `POW! +${event.points}`, '#fde047');
        state.flashUntil = now + 220; state.flashColor = 'rgba(255, 255, 255, 0.2)'; state.shakeUntil = now + 320;
      } else if (event.type === 'blutoBack') {
        spawnPopup(event.x, event.y - 36, t('popeye.blutoBackPopup'), '#fda4af');
      } else if (event.type === 'hit') {
        spawnBurst(event.x, event.y, '#fb7185', 24, 180);
        spawnRing(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.65);
        spawnPopup(event.x, event.y - 34, t('popeye.hitPopup'), '#fda4af');
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320;
        state.keys.clear(); state.touchDir = null; syncInput();
      } else if (event.type === 'stageClear') {
        spawnBurst(360, 330, '#86efac', 26, 190);
        spawnPopup(360, 300, `+${event.bonus}`, '#86efac');
      } else if (event.type === 'stageStart') {
        state.keys.clear(); state.touchDir = null; syncInput();
        state.banner = { title: format(t('popeye.stageBanner'), { stage: state.game.stage }), sub: format(t('popeye.stageBannerSub'), { target: state.game.target }), until: now + 1400 };
      } else if (event.type === 'matchEnd') {
        syncBest();
        if (event.won) {
          spawnBurst(360, 330, '#fbbf24', 42, 220);
          state.banner = { title: t('popeye.wonBanner'), sub: format(t('popeye.wonBannerSub'), { bonus: event.bonus }), until: now + 1700 };
        } else {
          state.banner = { title: t('popeye.lostBanner'), sub: format(t('popeye.lostBannerSub'), { score: event.score }), until: now + 1500 };
        }
        renderAll();
        window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourneyIntoView(); }, 40);
      }
    });
  }

  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1);
    state.lastTime = now;
    if (state.game.phase === 'playing') {
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12) {
        const events = Core.update(state.game, FIXED_STEP);
        if (events.length) handleEvents(events);
        state.accumulator -= FIXED_STEP; steps += 1;
      }
      if (steps >= 12) state.accumulator = 0;
    }
    state.hudTimer += delta;
    if (state.hudTimer >= 0.08) {
      state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney();
    }
    updateEffects(delta); draw(); window.requestAnimationFrame(frame);
  }

  function scrollBoardIntoView() {
    const header = document.querySelector('.site-header');
    const offset = (header ? header.offsetHeight : 0) + 8;
    const top = canvas.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }
  function scrollJourneyIntoView() {
    const header = document.querySelector('.site-header');
    const offset = (header ? header.offsetHeight : 0) + 8;
    const top = journey.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  function computeInput() {
    let dx = 0;
    if (state.keys.has('left')) dx -= 1;
    if (state.keys.has('right')) dx += 1;
    if (dx === 0 && state.touchDir) dx = state.touchDir === 'left' ? -1 : 1;
    return dx;
  }
  function syncInput() {
    const dx = computeInput();
    if (state.game.phase === 'playing') Core.setInput(state.game, dx);
    renderActions();
  }

  function startGame() {
    state.keys.clear(); state.touchDir = null;
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('popeye.stageBanner'), { stage: 1 }), sub: format(t('popeye.stageBannerSub'), { target: state.game.target }), until: performance.now() + 1400 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1;
    Core.setInput(state.game, 0);
    renderAll(); canvas.focus({ preventScroll: true }); scrollBoardIntoView();
  }

  function doJump() {
    if (state.game.phase !== 'playing') return;
    if (Core.jump(state.game)) renderAll();
  }

  moveButtons.forEach((button) => {
    const dir = Number(button.dataset.popeyeMove);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (state.game.phase !== 'playing') return;
      state.touchDir = dir < 0 ? 'left' : 'right'; syncInput(); canvas.focus({ preventScroll: true });
    });
    const stop = () => { if (state.touchDir) { state.touchDir = null; syncInput(); } };
    button.addEventListener('pointerup', stop);
    button.addEventListener('pointercancel', stop);
    button.addEventListener('pointerleave', stop);
  });
  window.addEventListener('pointerup', () => { if (state.touchDir) { state.touchDir = null; syncInput(); } });
  window.addEventListener('pointercancel', () => { if (state.touchDir) { state.touchDir = null; syncInput(); } });
  jumpButton.addEventListener('pointerdown', (event) => { event.preventDefault(); doJump(); canvas.focus({ preventScroll: true }); });
  jumpButton.addEventListener('click', (event) => { if (event.detail === 0) { doJump(); canvas.focus({ preventScroll: true }); } });
  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (target && target.isContentEditable) return;
    if (event.key === 'r' || event.key === 'R') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    if (KEY_LEFT[event.key]) { event.preventDefault(); if (!state.keys.has('left')) { state.keys.add('left'); syncInput(); } return; }
    if (KEY_RIGHT[event.key]) { event.preventDefault(); if (!state.keys.has('right')) { state.keys.add('right'); syncInput(); } return; }
    if (KEY_JUMP[event.key]) {
      if (target && target.closest && target.closest('button, a')) return;
      event.preventDefault(); if (!event.repeat) doJump();
    }
  });
  document.addEventListener('keyup', (event) => {
    if (KEY_LEFT[event.key] && state.keys.delete('left')) syncInput();
    if (KEY_RIGHT[event.key] && state.keys.delete('right')) syncInput();
  });
  window.addEventListener('blur', () => {
    if (state.keys.size || state.touchDir) { state.keys.clear(); state.touchDir = null; syncInput(); }
  });

  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);

  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.PopeyeGame = { getState: () => state.game, getBest: () => state.best };
})();
