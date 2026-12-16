(function () {
  const Core = window.GalaxianCore;
  if (!Core) return;
  const canvas = document.getElementById('galaxian-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('galaxian-journey'), journeyTitle = $('galaxian-journey-title'), journeyText = $('galaxian-journey-text'), journeyNext = $('galaxian-journey-next');
  const logEl = $('galaxian-log'), statusDot = $('galaxian-status-dot'), statusText = $('galaxian-status-text');
  const scoreEl = $('galaxian-score'), waveEl = $('galaxian-wave'), livesEl = $('galaxian-lives'), killsEl = $('galaxian-kills'), aliensEl = $('galaxian-aliens'), bestEl = $('galaxian-best');
  const newButton = $('galaxian-new'), leftButton = $('galaxian-left'), rightButton = $('galaxian-right'), fireButton = $('galaxian-fire');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-galaxian-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, muzzleUntil: 0, playerHitUntil: 0
  };
  const heldDirs = [], heldFire = new Set(), pointerSteer = new Map(), pointerFire = new Set();
  const stars = [];
  for (let i = 0; i < 120; i += 1) {
    const a = Math.sin(i * 12.9898 + 1.7) * 43758.5453, b = Math.sin(i * 78.233 + 4.1) * 43758.5453, c = Math.sin(i * 39.425 + 9.3) * 43758.5453;
    stars.push({ x: (a - Math.floor(a)) * W, y: (b - Math.floor(b)) * H, z: 0.3 + (c - Math.floor(c)) * 0.7, tw: i * 0.7, size: 0.7 + (c - Math.floor(c)) * 1.6 });
  }
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function activeDir() { if (pointerSteer.size) { let last = null; for (const v of pointerSteer.values()) last = v; return last; } if (heldDirs.length) return heldDirs[heldDirs.length - 1]; if (state.pulseSteer && performance.now() < state.pulseUntil) return state.pulseSteer; return null; }
  function firingHeld() { return heldFire.size > 0 || pointerFire.size > 0; }
  function dirFromKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function isFireKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === ' ' || k === 'Spacebar' || k === 'f' || k === 'j'; }
  function alienColor(kind, row) {
    if (kind === 'flagship') return '#fb7185';
    if (kind === 'escort') return '#fbbf24';
    if (row === 0) return '#60a5fa';
    if (row === 1) return '#38bdf8';
    if (row === 2) return '#c084fc';
    return '#34d399';
  }

  function drawBackground(now) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#050818'); sky.addColorStop(0.5, '#0a1230'); sky.addColorStop(1, '#05091a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const n1 = ctx.createRadialGradient(120, 260, 10, 120, 260, 320);
    n1.addColorStop(0, 'rgba(56, 189, 248, 0.16)'); n1.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = n1; ctx.fillRect(0, 0, W, H);
    const n2 = ctx.createRadialGradient(610, 420, 10, 610, 420, 300);
    n2.addColorStop(0, 'rgba(192, 132, 252, 0.14)'); n2.addColorStop(1, 'rgba(192, 132, 252, 0)');
    ctx.fillStyle = n2; ctx.fillRect(0, 0, W, H);
    for (const st of stars) {
      const drift = (now / 1000 * (8 + st.z * 16)) % (H + 40);
      const sy = ((st.y + drift) % (H + 40)) - 20;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(now / 700 + st.tw));
      ctx.fillStyle = st.z > 0.7 ? `rgba(226, 244, 255, ${0.75 * tw})` : st.z > 0.45 ? `rgba(147, 197, 253, ${0.65 * tw})` : `rgba(196, 181, 253, ${0.5 * tw})`;
      ctx.beginPath(); ctx.arc(st.x, sy, st.size * st.z, 0, Math.PI * 2); ctx.fill();
      if (st.z > 0.8 && st.size > 1.8) {
        ctx.strokeStyle = `rgba(226, 244, 255, ${0.35 * tw})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(st.x - 4, sy); ctx.lineTo(st.x + 4, sy); ctx.moveTo(st.x, sy - 4); ctx.lineTo(st.x, sy + 4); ctx.stroke();
      }
    }
    // faint horizon glow at bottom
    const hg = ctx.createLinearGradient(0, H - 90, 0, H);
    hg.addColorStop(0, 'rgba(56, 189, 248, 0)'); hg.addColorStop(1, 'rgba(56, 189, 248, 0.12)');
    ctx.fillStyle = hg; ctx.fillRect(0, H - 90, W, 90);
  }

  function drawAlien(a, now) {
    const diving = a.state === 'diving';
    const col = alienColor(a.kind, a.row);
    const r = Core.alienRadius(a.kind);
    ctx.save(); ctx.translate(a.x, a.y);
    if (diving) {
      const d = a.dive, tilt = d.side * Math.sin(d.t * Math.PI) * 0.55;
      ctx.rotate(tilt);
      // dive trail
      ctx.save(); ctx.globalAlpha = 0.45;
      const tg = ctx.createLinearGradient(0, -r, 0, r + 46);
      tg.addColorStop(0, col); tg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.2); ctx.lineTo(0, -r - 48); ctx.lineTo(r * 0.55, -r * 0.2); ctx.closePath(); ctx.fill(); ctx.restore();
    } else {
      const bob = Math.sin(now / 520 + a.id * 0.55) * 1.6;
      ctx.translate(0, bob);
    }
    ctx.shadowColor = col; ctx.shadowBlur = diving ? 16 : 8;
    if (a.kind === 'flagship') {
      ctx.fillStyle = '#fecdd3'; ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(8, -8); ctx.lineTo(25, -3); ctx.lineTo(15, 8); ctx.lineTo(6, 6); ctx.lineTo(0, 18); ctx.lineTo(-6, 6); ctx.lineTo(-15, 8); ctx.lineTo(-25, -3); ctx.lineTo(-8, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#e11d48'; ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(7, 0); ctx.lineTo(0, 14); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -2, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fda4af'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(-15, -20); ctx.moveTo(8, -8); ctx.lineTo(15, -20); ctx.stroke();
      ctx.fillStyle = '#fda4af'; ctx.beginPath(); ctx.arc(-15, -20, 2.5, 0, Math.PI * 2); ctx.arc(15, -20, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (a.kind === 'escort') {
      ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(7, -5); ctx.lineTo(21, 1); ctx.lineTo(10, 7); ctx.lineTo(0, 15); ctx.lineTo(-10, 7); ctx.lineTo(-21, 1); ctx.lineTo(-7, -5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(5, 2); ctx.lineTo(0, 10); ctx.lineTo(-5, 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(-10, -14); ctx.moveTo(5, -5); ctx.lineTo(10, -14); ctx.stroke();
    } else {
      ctx.fillStyle = col; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(5, -4); ctx.lineTo(19, 2); ctx.lineTo(8, 5); ctx.lineTo(5, 12); ctx.lineTo(0, 8); ctx.lineTo(-5, 12); ctx.lineTo(-8, 5); ctx.lineTo(-19, 2); ctx.lineTo(-5, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = 'rgba(7, 17, 40, 0.55)'; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(4, 1); ctx.lineTo(0, 7); ctx.lineTo(-4, 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ecfeff'; ctx.beginPath(); ctx.arc(-2.2, -1, 1.5, 0, Math.PI * 2); ctx.arc(2.2, -1, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-4, -5); ctx.lineTo(-8, -13); ctx.moveTo(4, -5); ctx.lineTo(8, -13); ctx.stroke();
    }
    ctx.restore();
  }

  function drawAliens(g, now) {
    for (const a of g.aliens) if (a.alive) drawAlien(a, now);
  }

  function drawPlayer(g, now) {
    const p = g.player;
    if (g.phase === 'playing' && p.invuln > 0 && Math.floor(now / 70) % 2 === 0) return;
    ctx.save(); ctx.translate(p.x, p.y);
    const lean = (g.input || 0) * 0.09;
    ctx.rotate(lean);
    // thruster
    const flick = 0.75 + 0.25 * Math.sin(now / 42);
    const fg = ctx.createLinearGradient(0, 16, 0, 54 + flick * 12);
    fg.addColorStop(0, '#fef9c3'); fg.addColorStop(0.35, '#38bdf8'); fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-7, 15); ctx.lineTo(0, 48 + flick * 14); ctx.lineTo(7, 15); ctx.closePath(); ctx.fill();
    // wings
    ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#1d4ed8'; ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(9, -3); ctx.lineTo(26, 10); ctx.lineTo(13, 15); ctx.lineTo(7, 9); ctx.lineTo(0, 14); ctx.lineTo(-7, 9); ctx.lineTo(-13, 15); ctx.lineTo(-26, 10); ctx.lineTo(-9, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.shadowColor = 'transparent';
    // fuselage
    const bg = ctx.createLinearGradient(0, -24, 0, 18);
    bg.addColorStop(0, '#f8fafc'); bg.addColorStop(0.5, '#bfdbfe'); bg.addColorStop(1, '#1e40af');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(7, -6); ctx.lineTo(6, 12); ctx.lineTo(0, 17); ctx.lineTo(-6, 12); ctx.lineTo(-7, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.ellipse(0, -8, 4.2, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fecdd3'; ctx.beginPath(); ctx.ellipse(-1, -11, 1.7, 3, 0, 0, Math.PI * 2); ctx.fill();
    if (firingHeld() || now < state.muzzleUntil) {
      ctx.save(); ctx.globalAlpha = 0.9;
      const mg = ctx.createRadialGradient(0, -28, 1, 0, -28, 18);
      mg.addColorStop(0, 'rgba(254, 249, 195, 0.95)'); mg.addColorStop(0.5, 'rgba(56, 189, 248, 0.55)'); mg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, -28, 18, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }

  function drawBullets(g, now) {
    ctx.save();
    for (const b of g.bullets) {
      ctx.shadowColor = '#7dd3fc'; ctx.shadowBlur = 14;
      const bg = ctx.createLinearGradient(0, b.y - 18, 0, b.y + 10);
      bg.addColorStop(0, '#f8fafc'); bg.addColorStop(0.45, '#7dd3fc'); bg.addColorStop(1, 'rgba(56, 189, 248, 0.15)');
      ctx.fillStyle = bg; rr(b.x - 3, b.y - 16, 6, 24, 3); ctx.fill();
    }
    ctx.restore();
    for (const b of g.enemyBullets) {
      ctx.save(); ctx.shadowColor = '#fb923c'; ctx.shadowBlur = 14;
      const pulse = 0.8 + 0.2 * Math.sin(now / 90 + b.id);
      const eg = ctx.createRadialGradient(b.x - 1.5, b.y - 2, 1, b.x, b.y, 8 * pulse);
      eg.addColorStop(0, '#fff7ed'); eg.addColorStop(0.45, '#fb923c'); eg.addColorStop(1, '#b91c1c');
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(b.x, b.y, 7 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(254, 215, 170, 0.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 4; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.4 - a * 0.8), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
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
      ctx.strokeStyle = 'rgba(4, 8, 22, 0.75)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore();
    });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#141c46'); header.addColorStop(1, '#070b22');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde68a'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('galaxian.logo'), 26, 23);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.65)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('galaxian.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('galaxian.headerWave'), { wave: g.wave, max: g.maxWave }), W - 26, 15);
    ctx.fillStyle = '#86efac'; ctx.fillText(format(t('galaxian.headerKills'), { kills: g.kills }), W - 26, 31);
    ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('galaxian.headerLives'), { lives: g.lives }), W - 26, 47);
    const total = Core.COLS * Core.ROWS, left = Core.aliveCount(g), frac = clamp(1 - left / total, 0, 1), bw = W - 190;
    ctx.fillStyle = 'rgba(186, 230, 253, 0.15)'; rr(26, HEADER_H - 10, bw, 5, 2.5); ctx.fill();
    ctx.fillStyle = '#38bdf8'; rr(26, HEADER_H - 10, Math.max(3, bw * frac), 5, 2.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 470, height = 78, x = (W - width) / 2, y = 252;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(5, 9, 28, 0.92)'; ctx.fill(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.86)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackground(now); drawAliens(g, now); drawBullets(g, now);
    if (g.phase !== 'ready' || true) drawPlayer(g, now);
    drawEffects(); ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('galaxian.readyStatus');
    if (g.phase === 'won') return t('galaxian.wonStatus');
    if (g.phase === 'lost') return t('galaxian.lostStatus');
    return format(t('galaxian.playingStatus'), { wave: g.wave, max: g.maxWave, aliens: Core.aliveCount(g) });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score);
    waveEl.textContent = format(t('galaxian.waveValue'), { wave: g.wave, max: g.maxWave });
    livesEl.textContent = String(g.lives);
    killsEl.textContent = String(g.kills);
    aliensEl.textContent = format(t('galaxian.aliensValue'), { left: Core.aliveCount(g), total: Core.COLS * Core.ROWS });
    bestEl.textContent = state.best === null ? t('galaxian.bestNone') : format(t('galaxian.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir();
    [leftButton, rightButton, fireButton].forEach((b) => { b.disabled = !playing; });
    leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right'); fireButton.classList.toggle('is-active', firingHeld());
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('galaxian.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') {
      journeyTitle.textContent = t('galaxian.readyTitle'); journeyText.textContent = t('galaxian.readyText'); journeyNext.textContent = t('galaxian.startRun');
      journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return;
    }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('galaxian.readyTitle'); journeyText.textContent = t('galaxian.readyText'); journeyNext.textContent = t('galaxian.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('galaxian.wonTitle'); journeyText.textContent = format(t('galaxian.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('galaxian.playAgain'); }
    else { journeyTitle.textContent = t('galaxian.lostTitle'); journeyText.textContent = format(t('galaxian.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('galaxian.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.36 + Math.random() * 0.44, maxLife: 0.8, color, size: 1.6 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 70, W - 70), y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; p.rot += dt * 4; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 190 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'shoot') { state.muzzleUntil = now + 80; state.particles.push({ x: event.x, y: event.y, vx: (Math.random() - 0.5) * 20, vy: -60 - Math.random() * 40, life: 0.12, maxLife: 0.12, color: '#fef08a', size: 1.8, star: false, rot: 0 }); }
      else if (event.type === 'kill') {
        const col = event.kind === 'flagship' ? '#fb7185' : event.kind === 'escort' ? '#fbbf24' : '#7dd3fc';
        const big = event.kind === 'flagship';
        burst(event.x, event.y, col, big ? 30 : 18, big ? 210 : 160, true); burst(event.x, event.y, '#fff7ed', big ? 14 : 8, 130);
        ring(event.x, event.y, big ? 'rgba(251, 113, 133, ALPHA)' : 'rgba(125, 211, 252, ALPHA)', big ? 0.52 : 0.36);
        popup(event.x, event.y - 22, `+${event.points}`, event.kind === 'flagship' ? '#fecdd3' : event.kind === 'escort' ? '#fde68a' : '#e0f2fe', big, big ? 1.05 : 0.85);
        state.shakeUntil = Math.max(state.shakeUntil, now + (big ? 130 : 60));
        if (big) { state.flashUntil = Math.max(state.flashUntil, now + 110); state.flashColor = 'rgba(251, 113, 133, 0.16)'; }
      }
      else if (event.type === 'hit') {
        burst(event.x, event.y - 8, '#fb7185', 28, 200); burst(event.x, event.y - 8, '#fde047', 14, 150); ring(event.x, event.y - 8, 'rgba(251, 113, 133, ALPHA)', 0.6);
        popup(event.x, event.y - 48, t('galaxian.hitPopup'), '#fda4af', true, 1.05);
        state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 320; state.playerHitUntil = now + 400;
      }
      else if (event.type === 'respawn') { ring(event.x, event.y - 6, 'rgba(125, 211, 252, ALPHA)', 0.55); }
      else if (event.type === 'stageStart') {
        state.banner = { title: format(t('galaxian.waveBanner'), { wave: event.wave }), sub: format(t('galaxian.waveBannerSub'), { speed: Core.STAGES[event.wave - 1].diveSpeed }), until: now + 1150 };
      }
      else if (event.type === 'stageClear') {
        burst(W / 2, 300, '#fde047', 36, 230, true); burst(W / 2, 300, '#38bdf8', 18, 190);
        ring(W / 2, 300, 'rgba(253, 224, 71, ALPHA)', 0.72); popup(W / 2, 286, `+${event.bonus}`, '#fde047', true, 1.15);
      }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 320, '#fde047', 52, 250, true); burst(W / 2, 320, '#38bdf8', 24, 200); state.banner = { title: t('galaxian.wonBanner'), sub: format(t('galaxian.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 }; state.flashUntil = now + 220; state.flashColor = 'rgba(253, 224, 71, 0.2)'; }
        else { state.banner = { title: t('galaxian.lostBanner'), sub: format(t('galaxian.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; heldFire.clear(); pointerSteer.clear(); pointerFire.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function fireOnce() { if (state.game.phase !== 'playing') return; const ev = Core.fire(state.game); if (ev.length) handleEvents(ev); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); if (state.lastSteer !== dir) { Core.setMove(g, dir || null); state.lastSteer = dir; updateButtonStates(); }
      if (firingHeld()) { const ev = Core.fire(g); if (ev.length) handleEvents(ev); }
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev); state.accumulator -= FIXED_STEP; steps += 1; }
      if (steps >= 12) state.accumulator = 0;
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
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.muzzleUntil = 0; state.playerHitUntil = 0;
    state.banner = { title: format(t('galaxian.waveBanner'), { wave: 1 }), sub: format(t('galaxian.waveBannerSub'), { speed: Core.STAGES[0].diveSpeed }), until: performance.now() + 1100 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return; }
    if (isFireKey(raw)) { if (target && target.closest && target.closest('button, a') && key === ' ') return; event.preventDefault(); heldFire.add(event.code || key); updateButtonStates(); if (!event.repeat) fireOnce(); }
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
  fireButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { fireButton.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerFire.add(event.pointerId); updateButtonStates(); fireOnce(); canvas.focus({ preventScroll: true }); });
  const releaseFire = (event) => { if (pointerFire.delete(event.pointerId)) updateButtonStates(); };
  fireButton.addEventListener('pointerup', releaseFire); fireButton.addEventListener('pointercancel', releaseFire); fireButton.addEventListener('lostpointercapture', releaseFire);
  fireButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') fireOnce(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.GalaxianGame = { getState: () => state.game, getBest: () => state.best };
})();
