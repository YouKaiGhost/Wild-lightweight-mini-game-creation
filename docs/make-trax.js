(function () {
  const Core = window.MakeTraxCore;
  if (!Core) return;
  const canvas = document.getElementById('maketrax-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('maketrax-journey'), journeyTitle = $('maketrax-journey-title'), journeyText = $('maketrax-journey-text'), journeyNext = $('maketrax-journey-next');
  const logEl = $('maketrax-log'), statusDot = $('maketrax-status-dot'), statusText = $('maketrax-status-text');
  const scoreEl = $('maketrax-score'), stageEl = $('maketrax-stage'), livesEl = $('maketrax-lives'), paintEl = $('maketrax-paint'), paintedEl = $('maketrax-painted'), bestEl = $('maketrax-best');
  const newButton = $('maketrax-new'), upButton = $('maketrax-up'), downButton = $('maketrax-down'), leftButton = $('maketrax-left'), rightButton = $('maketrax-right');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-make-trax-best';
  const MAZE_X = Core.MAZE_X, MAZE_Y = Core.MAZE_Y, CELL = Core.CELL, COLS = Core.COLS, ROWS = Core.ROWS;
  const FLOORS = Core.MAZES.map(g => Core.countFloors(g));
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, playerFacing: 'right'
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
  function dirFromKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; if (k === 'ArrowUp' || k === 'w') return 'up'; if (k === 'ArrowDown' || k === 's') return 'down'; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function paintPct(g) { return Math.round(g.painted / g.floors * 100); }
  function tileColor(row, col) { const palette = ['#fde047', '#fb923c', '#f472b6', '#38bdf8', '#a3e635']; return palette[(row * 3 + col * 2) % palette.length]; }
  function centerOf(col, row) { return { x: MAZE_X + col * CELL + CELL / 2, y: MAZE_Y + row * CELL + CELL / 2 }; }

  function drawBackground(now) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#101a33'); bg.addColorStop(0.5, '#1b2447'); bg.addColorStop(1, '#0b1024');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W / 2, 350, 80, W / 2, 350, 460);
    glow.addColorStop(0, 'rgba(99, 102, 241, 0.16)'); glow.addColorStop(1, 'rgba(99, 102, 241, 0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    // decorative floor bolts / grid dots outside the maze
    ctx.fillStyle = 'rgba(165, 180, 252, 0.14)';
    for (let y = HEADER_H + 14; y < H; y += 28) for (let x = 12; x < W; x += 28) { ctx.beginPath(); ctx.arc(x, y, 1.1, 0, Math.PI * 2); ctx.fill(); }
    // maze frame
    const fx = MAZE_X - 8, fy = MAZE_Y - 8, fw = COLS * CELL + 16, fh = ROWS * CELL + 16;
    ctx.save(); ctx.shadowColor = 'rgba(129, 140, 248, 0.65)'; ctx.shadowBlur = 18;
    ctx.fillStyle = '#0b1228'; rr(fx, fy, fw, fh, 14); ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.85)'; ctx.lineWidth = 3; rr(fx, fy, fw, fh, 14); ctx.stroke();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)'; ctx.lineWidth = 1.5; rr(fx + 4, fy + 4, fw - 8, fh - 8, 11); ctx.stroke();
    // bottom paint tray decor
    ctx.fillStyle = 'rgba(253, 224, 71, 0.2)'; rr(MAZE_X, MAZE_Y + ROWS * CELL + 12, 150, 10, 5); ctx.fill();
    ctx.fillStyle = 'rgba(244, 114, 182, 0.2)'; rr(MAZE_X + 162, MAZE_Y + ROWS * CELL + 12, 110, 10, 5); ctx.fill();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.2)'; rr(MAZE_X + 284, MAZE_Y + ROWS * CELL + 12, 90, 10, 5); ctx.fill();
  }

  function drawMaze(g, now) {
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const x = MAZE_X + c * CELL, y = MAZE_Y + r * CELL;
        const ch = g.grid[r][c];
        if (ch === '#') {
          ctx.fillStyle = '#1e293b'; ctx.fillRect(x, y, CELL, CELL);
          const wg = ctx.createLinearGradient(0, y, 0, y + CELL);
          wg.addColorStop(0, '#4f5d7a'); wg.addColorStop(0.5, '#334155'); wg.addColorStop(1, '#1e293b');
          ctx.fillStyle = wg; rr(x + 2, y + 2, CELL - 4, CELL - 4, 6); ctx.fill();
          ctx.fillStyle = 'rgba(191, 219, 254, 0.22)'; rr(x + 5, y + 4, CELL - 10, 4, 2); ctx.fill();
          ctx.fillStyle = 'rgba(8, 12, 28, 0.45)'; rr(x + 6, y + CELL - 9, CELL - 12, 4, 2); ctx.fill();
        } else if (ch === 'P') {
          const col = tileColor(r, c);
          ctx.fillStyle = col; ctx.fillRect(x, y, CELL, CELL);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.16)'; ctx.fillRect(x + 4, y + 4, CELL - 8, 5);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.16)'; ctx.fillRect(x + CELL - 8, y + 8, 4, CELL - 14);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.25)'; ctx.beginPath(); ctx.ellipse(x + CELL * 0.35, y + CELL * 0.38, 7, 3, -0.5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
        } else {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#131c38' : '#17213f'; ctx.fillRect(x, y, CELL, CELL);
          ctx.strokeStyle = 'rgba(129, 140, 248, 0.12)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
          ctx.fillStyle = 'rgba(148, 163, 184, 0.16)'; ctx.beginPath(); ctx.arc(x + CELL / 2, y + CELL / 2, 2, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    const edge = ctx.createLinearGradient(MAZE_X, 0, MAZE_X + COLS * CELL, 0);
    edge.addColorStop(0, 'rgba(253, 224, 71, 0.16)'); edge.addColorStop(0.5, 'rgba(129, 140, 248, 0.08)'); edge.addColorStop(1, 'rgba(56, 189, 248, 0.16)');
    ctx.fillStyle = edge; ctx.fillRect(MAZE_X, MAZE_Y, COLS * CELL, ROWS * CELL);
  }

  function drawPlayer(g, now) {
    const p = g.player;
    if (p.dir) state.playerFacing = p.dir;
    if (g.phase === 'playing' && p.invuln > 0 && Math.floor(now / 70) % 2 === 0) return;
    const dir = state.playerFacing || 'right';
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 6, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(dir === 'up' ? Math.PI / 2 : dir === 'down' ? -Math.PI / 2 : dir === 'left' ? Math.PI : 0);
    // handle
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(-3, -27); ctx.stroke();
    ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(-3, -28, 4.5, 0, Math.PI * 2); ctx.fill();
    // roller frame
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 9); ctx.lineTo(-13, 13); ctx.moveTo(0, 9); ctx.lineTo(13, 13); ctx.stroke();
    // roller cylinder across width
    const rg = ctx.createLinearGradient(0, -16, 0, 2);
    rg.addColorStop(0, '#fef08a'); rg.addColorStop(0.4, '#f472b6'); rg.addColorStop(0.7, '#38bdf8'); rg.addColorStop(1, '#a78bfa');
    ctx.shadowColor = '#f472b6'; ctx.shadowBlur = 10;
    ctx.fillStyle = rg; rr(-16, -14, 32, 16, 8); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = 2; rr(-16, -14, 32, 16, 8); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'; rr(-12, -11, 20, 3.5, 2); ctx.fill();
    // little eyes so the roller reads as a character
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(4, -6, 3, 0, Math.PI * 2); ctx.arc(11, -6, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(5, -6, 1.5, 0, Math.PI * 2); ctx.arc(12, -6, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (p.invuln > 0 && g.phase === 'playing') {
      ctx.save(); ctx.strokeStyle = 'rgba(190, 242, 100, 0.65)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(p.x, p.y, 22, now / 300, now / 300 + Math.PI * 1.7); ctx.stroke(); ctx.restore();
    }
  }

  function drawFish(g, now) {
    for (const f of g.fish) {
      ctx.save(); ctx.translate(f.x, f.y);
      const dir = f.dir || 'right';
      const ang = dir === 'up' ? -Math.PI / 2 : dir === 'down' ? Math.PI / 2 : dir === 'left' ? Math.PI : 0;
      ctx.rotate(ang + Math.sin(now / 90 + f.id) * 0.08);
      const bob = Math.sin(now / 140 + f.id * 2) * 1.5; ctx.translate(0, bob);
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 10, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 8;
      ctx.fillStyle = f.id % 2 === 0 ? '#fb923c' : '#38bdf8'; ctx.strokeStyle = '#f0f9ff'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(0, 0, 15, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = f.id % 2 === 0 ? '#fdba74' : '#7dd3fc'; ctx.beginPath(); ctx.ellipse(-3, -2, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = f.id % 2 === 0 ? '#c2410c' : '#0369a1'; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-25, -8 + Math.sin(now / 80 + f.id) * 2); ctx.lineTo(-25, 8 + Math.sin(now / 80 + f.id) * 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(7, -3, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(8.5, -3, 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(2, -14); ctx.moveTo(3, -9); ctx.lineTo(6, -13); ctx.stroke();
      ctx.restore();
    }
  }

  function drawEraser(g, now) {
    const e = g.eraser; if (!e) return;
    ctx.save(); ctx.translate(e.x, e.y);
    const dir = e.dir || 'right';
    const flip = dir === 'left' ? -1 : 1;
    ctx.scale(flip, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 12, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
    // tail
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, 2); ctx.quadraticCurveTo(-24, -4 + Math.sin(now / 160 + e.id) * 5, -20, -15); ctx.stroke();
    // cat/eraser body block
    ctx.shadowColor = '#f472b6'; ctx.shadowBlur = 10;
    ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#475569'; ctx.lineWidth = 2;
    rr(-15, -12, 30, 24, 8); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f472b6'; rr(-10, -3, 20, 8, 3); ctx.fill();
    ctx.fillStyle = '#fbcfe8'; rr(-10, -3, 20, 2.5, 1.2); ctx.fill();
    // ears
    ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#475569'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-12, -10); ctx.lineTo(-10, -22); ctx.lineTo(-2, -13); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, -10); ctx.lineTo(10, -22); ctx.lineTo(2, -13); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f9a8d4'; ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(-8, -18); ctx.lineTo(-4, -14); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(9, -12); ctx.lineTo(8, -18); ctx.lineTo(4, -14); ctx.closePath(); ctx.fill();
    // face
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(-6, -8, 2, 0, Math.PI * 2); ctx.arc(6, -8, 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-3, -4); ctx.lineTo(0, -2); ctx.lineTo(3, -4); ctx.stroke();
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.7)'; ctx.lineWidth = 1.4;
    for (const wx of [-18, -14, 14]) { ctx.beginPath(); ctx.moveTo(wx, -8); ctx.lineTo(wx + 6, -8); ctx.moveTo(wx, -4); ctx.lineTo(wx + 6, -4); ctx.stroke(); }
    if (e.eraseCooldown > 0) { ctx.fillStyle = 'rgba(244, 114, 182, 0.25)'; ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.3 - a * 0.7), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, p.life / p.maxLife); ctx.fillStyle = p.color;
      if (p.star) {
        ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath();
        for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); }
        ctx.closePath(); ctx.fill();
      } else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
    state.popups.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fef08a';
      ctx.font = `${p.big ? '900 25px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(8, 10, 24, 0.8)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore();
    });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#1f1b4d'); header.addColorStop(1, '#0b0d24');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(129, 140, 248, 0.6)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde68a'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('maketrax.logo'), 26, 23);
    ctx.fillStyle = 'rgba(196, 181, 253, 0.72)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('maketrax.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('maketrax.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 15);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('maketrax.headerPaint'), { pct: paintPct(g) }), W - 26, 31);
    ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('maketrax.headerLives'), { lives: g.lives }), W - 26, 47);
    const frac = clamp(g.painted / g.floors, 0, 1), bw = W - 190;
    ctx.fillStyle = 'rgba(196, 181, 253, 0.16)'; rr(26, HEADER_H - 10, bw, 6, 3); ctx.fill();
    const pg = ctx.createLinearGradient(26, 0, 26 + bw, 0); pg.addColorStop(0, '#fde047'); pg.addColorStop(0.5, '#fb923c'); pg.addColorStop(1, '#f472b6');
    ctx.fillStyle = pg; rr(26, HEADER_H - 10, Math.max(3, bw * frac), 6, 3); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 480, height = 78, x = (W - width) / 2, y = 242;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(10, 10, 32, 0.93)'; ctx.fill(); ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(196, 181, 253, 0.88)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(now); drawMaze(g, now); drawFish(g, now); drawEraser(g, now); drawPlayer(g, now); drawEffects(); ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('maketrax.readyStatus');
    if (g.phase === 'won') return t('maketrax.wonStatus');
    if (g.phase === 'lost') return t('maketrax.lostStatus');
    return format(t('maketrax.playingStatus'), { stage: g.stage, max: g.maxStage, pct: paintPct(g) });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score);
    stageEl.textContent = format(t('maketrax.stageValue'), { stage: g.stage, max: g.maxStage });
    livesEl.textContent = String(g.lives);
    paintEl.textContent = format(t('maketrax.paintValue'), { pct: paintPct(g) });
    paintedEl.textContent = format(t('maketrax.paintedValue'), { painted: g.painted, floors: g.floors });
    bestEl.textContent = state.best === null ? t('maketrax.bestNone') : format(t('maketrax.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir();
    [upButton, downButton, leftButton, rightButton].forEach((b) => { b.disabled = !playing; });
    upButton.classList.toggle('is-active', steer === 'up'); downButton.classList.toggle('is-active', steer === 'down'); leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right');
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('maketrax.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') {
      journeyTitle.textContent = t('maketrax.readyTitle'); journeyText.textContent = t('maketrax.readyText'); journeyNext.textContent = t('maketrax.startRun');
      journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return;
    }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('maketrax.readyTitle'); journeyText.textContent = t('maketrax.readyText'); journeyNext.textContent = t('maketrax.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('maketrax.wonTitle'); journeyText.textContent = format(t('maketrax.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('maketrax.playAgain'); }
    else { journeyTitle.textContent = t('maketrax.lostTitle'); journeyText.textContent = format(t('maketrax.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('maketrax.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 100) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 15, life: 0.28 + Math.random() * 0.3, maxLife: 0.6, color, size: 1.8 + Math.random() * 2.4, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 70, W - 70), y: clamp(y, HEADER_H + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.rot += dt * 4; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 155 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'paint') {
        const c = centerOf(event.col, event.row);
        burst(c.x, c.y, tileColor(event.row, event.col), 7, 72); ring(c.x, c.y, 'rgba(253, 224, 71, ALPHA)', 0.2);
      } else if (event.type === 'erase') {
        const c = centerOf(event.col, event.row);
        burst(c.x, c.y, '#cbd5e1', 8, 80); ring(c.x, c.y, 'rgba(203, 213, 225, ALPHA)', 0.25);
        popup(c.x, c.y - 20, t('maketrax.erasePopup'), '#e2e8f0', false, 0.65);
      } else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 26, 200); burst(event.x, event.y, '#fde047', 12, 140); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55);
        popup(event.x, event.y - 40, t('maketrax.hitPopup'), '#fda4af', true, 1.05);
        state.flashUntil = now + 240; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300;
      } else if (event.type === 'respawn') {
        ring(event.x, event.y, 'rgba(190, 242, 100, ALPHA)', 0.55);
      } else if (event.type === 'stageClear') {
        burst(W / 2, 330, '#fde047', 38, 230, true); burst(W / 2, 330, '#f472b6', 22, 190); burst(W / 2, 330, '#38bdf8', 16, 170);
        ring(W / 2, 330, 'rgba(253, 224, 71, ALPHA)', 0.72); popup(W / 2, 306, `+${event.bonus}`, '#fde047', true, 1.15);
        state.flashUntil = now + 190; state.flashColor = 'rgba(253, 224, 71, 0.2)';
      } else if (event.type === 'stageStart') {
        state.banner = { title: format(t('maketrax.stageBanner'), { stage: event.stage }), sub: format(t('maketrax.stageBannerSub'), { floors: FLOORS[event.stage - 1] }), until: now + 1150 };
      } else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) {
          burst(W / 2, 330, '#fde047', 52, 250, true); burst(W / 2, 330, '#f472b6', 26, 210); burst(W / 2, 330, '#38bdf8', 18, 190);
          state.banner = { title: t('maketrax.wonBanner'), sub: format(t('maketrax.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 };
        } else {
          state.banner = { title: t('maketrax.lostBanner'), sub: format(t('maketrax.lostBannerSub'), { score: event.score }), until: now + 1550 };
        }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; pointerSteer.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; if (state.game) Core.setMove(state.game, null); }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); if (state.lastSteer !== dir) { Core.setMove(g, dir || null); state.lastSteer = dir; updateButtonStates(); }
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') {
        const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev);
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
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.playerFacing = 'right';
    state.banner = { title: format(t('maketrax.stageBanner'), { stage: 1 }), sub: format(t('maketrax.stageBannerSub'), { floors: FLOORS[0] }), until: performance.now() + 1150 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); }
  });
  document.addEventListener('keyup', (event) => { const dir = dirFromKey(event.key); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); syncMove(); } });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindMove(btn, dir) {
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerSteer.set(event.pointerId, dir); syncMove(); canvas.focus({ preventScroll: true }); });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) syncMove(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseSteer = dir; state.pulseUntil = performance.now() + 190; syncMove(); updateButtonStates(); } });
  }
  bindMove(upButton, 'up'); bindMove(downButton, 'down'); bindMove(leftButton, 'left'); bindMove(rightButton, 'right');
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.MakeTraxGame = { getState: () => state.game, getBest: () => state.best };
})();
