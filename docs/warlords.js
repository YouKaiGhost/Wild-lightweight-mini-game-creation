(function () {
  const Core = window.WarlordsCore;
  if (!Core) return;
  const canvas = document.getElementById('warlords-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('warlords-journey'), journeyTitle = $('warlords-journey-title'), journeyText = $('warlords-journey-text'), journeyNext = $('warlords-journey-next');
  const logEl = $('warlords-log'), statusDot = $('warlords-status-dot'), statusText = $('warlords-status-text');
  const scoreEl = $('warlords-score'), stageEl = $('warlords-stage'), livesEl = $('warlords-lives'), rivalsEl = $('warlords-rivals'), bricksEl = $('warlords-bricks'), bestEl = $('warlords-best');
  const newButton = $('warlords-new'), leftButton = $('warlords-left'), rightButton = $('warlords-right');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-warlords-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0
  };
  const heldDirs = [];
  const pointerSteer = new Map();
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
  function dirFromKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function angularDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

  function drawBackground(game, now) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H);
    bg.addColorStop(0, '#120d1c'); bg.addColorStop(0.5, '#1e1328'); bg.addColorStop(1, '#0b0712');
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    for (let i = 0; i < 34; i += 1) {
      const x = (i * 137 + 31) % W, y = HEADER_H + 20 + ((i * 83) % (H - HEADER_H - 40));
      ctx.fillStyle = `rgba(251, 191, 36, ${0.08 + 0.08 * Math.sin(now / 700 + i)})`;
      ctx.beginPath(); ctx.arc(x, y, 1.5, 0, Math.PI * 2); ctx.fill();
    }
    const ax = Core.ARENA_LEFT, ay = Core.ARENA_TOP, aw = Core.ARENA_RIGHT - ax, ah = Core.ARENA_BOTTOM - ay;
    // outer stone frame
    const frame = ctx.createLinearGradient(0, ay - 18, 0, ay + ah + 18);
    frame.addColorStop(0, '#4b3a57'); frame.addColorStop(1, '#2a1e35');
    ctx.fillStyle = frame; rr(ax - 18, ay - 18, aw + 36, ah + 36, 26); ctx.fill();
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.35)'; ctx.lineWidth = 3; ctx.stroke();
    // floor
    const fl = ctx.createRadialGradient(Core.ARENA_CX, Core.ARENA_CY, 30, Core.ARENA_CX, Core.ARENA_CY, 360);
    fl.addColorStop(0, '#3a2c4d'); fl.addColorStop(0.55, '#261b35'); fl.addColorStop(1, '#170f24');
    ctx.fillStyle = fl; rr(ax, ay, aw, ah, 14); ctx.fill();
    ctx.save(); rr(ax, ay, aw, ah, 14); ctx.clip();
    ctx.strokeStyle = 'rgba(180, 150, 220, 0.08)'; ctx.lineWidth = 1.5;
    for (let x = ax + 44; x < Core.ARENA_RIGHT; x += 88) { ctx.beginPath(); ctx.moveTo(x, ay); ctx.lineTo(x, Core.ARENA_BOTTOM); ctx.stroke(); }
    for (let y = ay + 44; y < Core.ARENA_BOTTOM; y += 88) { ctx.beginPath(); ctx.moveTo(ax, y); ctx.lineTo(Core.ARENA_RIGHT, y); ctx.stroke(); }
    // center seal
    const seal = ctx.createRadialGradient(Core.ARENA_CX, Core.ARENA_CY, 6, Core.ARENA_CX, Core.ARENA_CY, 82);
    seal.addColorStop(0, 'rgba(251, 146, 60, 0.28)'); seal.addColorStop(0.55, 'rgba(192, 132, 252, 0.1)'); seal.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = seal; ctx.beginPath(); ctx.arc(Core.ARENA_CX, Core.ARENA_CY, 82, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.2)'; ctx.lineWidth = 2; ctx.setLineDash([7, 8]);
    ctx.beginPath(); ctx.arc(Core.ARENA_CX, Core.ARENA_CY, 58 + Math.sin(now / 900) * 3, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    // corner torches on frame
    for (const [lx, ly] of [[ax - 2, ay - 2], [Core.ARENA_RIGHT + 2, ay - 2], [ax - 2, Core.ARENA_BOTTOM + 2], [Core.ARENA_RIGHT + 2, Core.ARENA_BOTTOM + 2]]) {
      const flk = 0.7 + 0.3 * Math.sin(now / 130 + lx + ly);
      const tg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 44);
      tg.addColorStop(0, `rgba(254, 215, 150, ${0.5 * flk})`); tg.addColorStop(0.4, `rgba(251, 146, 60, ${0.24 * flk})`); tg.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(lx, ly, 44, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.ellipse(lx, ly - 4, 6, 11 * flk, 0, 0, Math.PI * 2); ctx.fill();
    }
    const vig = ctx.createRadialGradient(360, 350, 250, 360, 350, 620);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawCastle(c, game, now) {
    const inv = c.isPlayer && game.player.invuln > 0;
    const pulse = 0.82 + 0.18 * Math.sin(now / 170 + c.x);
    ctx.save(); ctx.translate(c.x, c.y);
    if (!c.alive) {
      ctx.fillStyle = 'rgba(10, 6, 16, 0.6)'; ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(100, 116, 139, 0.35)'; rr(-24, -8, 48, 12, 4); ctx.fill(); rr(-16, -20, 20, 12, 4); ctx.fill();
      ctx.restore(); return;
    }
    ctx.shadowColor = c.color; ctx.shadowBlur = 16;
    // outer stone steps
    const base = ctx.createRadialGradient(-8, -10, 4, 0, 0, 46);
    base.addColorStop(0, '#786a8e'); base.addColorStop(0.65, '#443655'); base.addColorStop(1, '#241a32');
    ctx.fillStyle = base; ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(240, 233, 255, 0.35)'; ctx.lineWidth = 2.2; ctx.stroke();
    // crenellation nubs
    ctx.fillStyle = '#5c4d73';
    for (let i = 0; i < 8; i += 1) { const a = (i * Math.PI) / 4 + 0.2; ctx.beginPath(); ctx.arc(Math.cos(a) * 40, Math.sin(a) * 40, 6, 0, Math.PI * 2); ctx.fill(); }
    // bricks arc segments remaining
    const bricks = c.bricks;
    for (let i = 0; i < c.maxBricks; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / c.maxBricks;
      const bx = Math.cos(a) * 31, by = Math.sin(a) * 31;
      const gone = i >= bricks;
      ctx.save(); ctx.translate(bx, by); ctx.rotate(a + Math.PI / 2);
      if (gone) {
        ctx.fillStyle = 'rgba(20, 12, 28, 0.75)'; rr(-13, -9, 26, 18, 5); ctx.fill();
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
      } else {
        const bg = ctx.createLinearGradient(0, -9, 0, 9);
        bg.addColorStop(0, '#c4b5fd'); bg.addColorStop(0.45, c.color); bg.addColorStop(1, '#3b2a55');
        ctx.fillStyle = bg; rr(-13, -9, 26, 18, 5); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.strokeStyle = 'rgba(20, 12, 30, 0.4)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, 9); ctx.moveTo(-13, 0); ctx.lineTo(13, 0); ctx.stroke();
      }
      ctx.restore();
    }
    // keep core
    const core = ctx.createRadialGradient(-4, -4, 2, 0, 0, 22);
    core.addColorStop(0, '#ffffff'); core.addColorStop(0.42, c.color); core.addColorStop(1, '#1e1630');
    ctx.fillStyle = core; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#1e1630'; ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(-8, -4); ctx.lineTo(-3, -4); ctx.lineTo(-3, -9); ctx.lineTo(2, -9); ctx.lineTo(2, -4); ctx.lineTo(8, -4); ctx.lineTo(8, 6); ctx.closePath(); ctx.fill();
    // shield arc
    ctx.shadowColor = c.color; ctx.shadowBlur = c.isPlayer ? 20 : 12;
    ctx.strokeStyle = c.isPlayer ? '#e0f2fe' : c.color; ctx.lineWidth = c.isPlayer ? 11 : 8; ctx.lineCap = 'round';
    ctx.globalAlpha = inv ? (0.55 + 0.3 * Math.sin(now / 70)) : pulse;
    ctx.beginPath(); ctx.arc(0, 0, Core.SHIELD_RADIUS, c.shieldAngle - c.shieldHalf, c.shieldAngle + c.shieldHalf); ctx.stroke();
    ctx.strokeStyle = c.color; ctx.lineWidth = c.isPlayer ? 6 : 4; ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(0, 0, Core.SHIELD_RADIUS, c.shieldAngle - c.shieldHalf, c.shieldAngle + c.shieldHalf); ctx.stroke();
    // player halo & label
    if (c.isPlayer) {
      ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)'; ctx.lineWidth = 2; ctx.setLineDash([5, 7]);
      ctx.beginPath(); ctx.arc(0, 0, Core.SHIELD_RADIUS + 10, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#bae6fd'; ctx.font = '900 10px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(t('warlords.youLabel'), 0, 58);
    }
    ctx.restore();
  }

  function drawFireball(f, now) {
    if (!f) return;
    ctx.save(); ctx.translate(f.x, f.y);
    // tail
    const sp = Math.hypot(f.vx, f.vy) || 1;
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.35)'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-f.vx / sp * 34, -f.vy / sp * 34); ctx.stroke();
    ctx.shadowColor = '#fb923c'; ctx.shadowBlur = 24;
    const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, 14);
    g.addColorStop(0, '#fff7ed'); g.addColorStop(0.4, '#fde047'); g.addColorStop(0.75, '#fb923c'); g.addColorStop(1, '#9a3412');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 12 + Math.sin(now / 60) * 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'; ctx.beginPath(); ctx.arc(-3, -3, 3.2, 0, Math.PI * 2); ctx.fill();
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
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath();
        for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size; const ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); }
        ctx.closePath(); ctx.fill(); ctx.restore();
      } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }
    });
    ctx.globalAlpha = 1;
    state.popups.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fde68a';
      ctx.font = `${p.big ? '900 24px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, p.x, p.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawHeader(game) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#2a1835'); header.addColorStop(1, '#140c1e');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('warlords.logo'), 26, 23);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.62)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('warlords.logoSub'), 27, 43);
    const rivals = game.castles.filter((c) => !c.isPlayer && c.alive).length;
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('warlords.headerStage'), { stage: game.stage, max: game.maxStage }), W - 26, 15);
    ctx.fillStyle = '#c4b5fd'; ctx.fillText(format(t('warlords.headerRivals'), { rivals }), W - 26, 31);
    ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('warlords.headerLives'), { lives: game.lives }), W - 26, 47);
    for (let i = 0; i < Core.MAX_STAGE; i += 1) {
      ctx.fillStyle = i < game.stage ? '#fbbf24' : 'rgba(254, 243, 199, 0.18)';
      rr(30 + i * 28, HEADER_H - 11, 20, 4, 2); ctx.fill();
    }
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 500, height = 80, x = (W - width) / 2, y = 214;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(13, 8, 20, 0.93)'; ctx.fill(); ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fff7ed'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.86)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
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
    for (const c of g.castles) if (!c.isPlayer) drawCastle(c, g, now);
    drawFireball(g.fireball, now);
    for (const c of g.castles) if (c.isPlayer) drawCastle(c, g, now);
    drawEffects();
    ctx.restore();
    drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('warlords.readyStatus');
    if (g.phase === 'won') return t('warlords.wonStatus');
    if (g.phase === 'lost') return t('warlords.lostStatus');
    const rivals = g.castles.filter((c) => !c.isPlayer && c.alive).length;
    return format(t('warlords.playingStatus'), { stage: g.stage, rivals });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game, pc = g.castles.find((c) => c.isPlayer), rivals = g.castles.filter((c) => !c.isPlayer && c.alive).length;
    scoreEl.textContent = String(g.score);
    stageEl.textContent = format(t('warlords.stageValue'), { stage: g.stage, max: g.maxStage });
    livesEl.textContent = String(g.lives);
    rivalsEl.textContent = String(rivals);
    bricksEl.textContent = format(t('warlords.bricksValue'), { bricks: pc ? pc.bricks : 0, max: Core.MAX_BRICKS });
    bestEl.textContent = state.best === null ? t('warlords.bestNone') : format(t('warlords.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir();
    leftButton.disabled = !playing; rightButton.disabled = !playing;
    leftButton.classList.toggle('is-active', steer === 'left');
    rightButton.classList.toggle('is-active', steer === 'right');
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('warlords.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => {
      const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`;
      p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('warlords.readyTitle'); journeyText.textContent = t('warlords.readyText'); journeyNext.textContent = t('warlords.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('warlords.wonTitle'); journeyText.textContent = format(t('warlords.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('warlords.playAgain'); }
    else { journeyTitle.textContent = t('warlords.lostTitle'); journeyText.textContent = format(t('warlords.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('warlords.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random());
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.36 + Math.random() * 0.44, maxLife: 0.8, color, size: 1.6 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI });
    }
  }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 70, W - 70), y, text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985; p.vy *= 0.985; p.rot += dt * 4; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 155 * dt; r.life -= dt; });
    state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; });
    state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'wall') {
        burst(event.x, event.y, '#fbbf24', 4, 55);
      } else if (event.type === 'shield') {
        const c = g.castles.find((x) => x.id === event.castle);
        const col = c ? c.color : '#fde68a';
        burst(event.x, event.y, col, event.player ? 10 : 6, 100, event.player); ring(event.x, event.y, event.player ? 'rgba(125, 211, 252, ALPHA)' : 'rgba(253, 230, 138, ALPHA)', 0.26);
      } else if (event.type === 'brick') {
        burst(event.x, event.y, '#c4b5fd', 16, 140); burst(event.x, event.y, '#94a3b8', 8, 100);
        ring(event.x, event.y, 'rgba(196, 181, 253, ALPHA)', 0.4);
        if (event.points > 0) popup(event.x, event.y - 32, `+${event.points}`, '#fde047');
        if (event.breached) popup(event.x, event.y - 56, t('warlords.breachPopup'), '#fda4af', true, 0.8);
        if (event.castle === 'player') { state.flashUntil = now + 90; state.flashColor = 'rgba(251, 113, 133, 0.15)'; state.shakeUntil = Math.max(state.shakeUntil, now + 130); }
      } else if (event.type === 'destroy') {
        const c = g.castles.find((x) => x.id === event.castle);
        const col = c ? c.color : '#fb7185';
        burst(event.x, event.y, col, 34, 230, true); burst(event.x, event.y, '#fde047', 20, 180, true); burst(event.x, event.y, '#94a3b8', 14, 130);
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.7);
        popup(event.x, event.y - 50, event.points > 0 ? `+${event.points}` : t(event.castle === 'player' ? 'warlords.keepLostPopup' : 'warlords.keepBrokenPopup'), event.castle === 'player' ? '#fda4af' : '#fde047', true, 1.1);
        state.flashUntil = now + 200; state.flashColor = event.castle === 'player' ? 'rgba(251, 113, 133, 0.24)' : 'rgba(253, 224, 71, 0.18)'; state.shakeUntil = now + 300;
      } else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 28, 190); popup(event.x, event.y - 70, t('warlords.hitPopup'), '#fda4af', true);
        state.flashUntil = now + 260; state.flashColor = 'rgba(251, 113, 133, 0.28)'; state.shakeUntil = now + 340;
      } else if (event.type === 'rebuild') {
        const pc = g.castles.find((c) => c.isPlayer); if (pc) { ring(pc.x, pc.y, 'rgba(125, 211, 252, ALPHA)', 0.8); burst(pc.x, pc.y, '#7dd3fc', 18, 160, true); }
      } else if (event.type === 'stageClear') {
        burst(W / 2, 320, '#fde047', 42, 240, true); ring(W / 2, 320, 'rgba(253, 224, 71, ALPHA)', 0.75);
        popup(W / 2, 292, `+${event.bonus}`, '#fde047', true);
      } else if (event.type === 'stageStart') {
        state.banner = { title: format(t('warlords.stageBanner'), { stage: event.stage }), sub: format(t('warlords.stageBannerSub'), { rivals: 3 }), until: now + 1150 };
      } else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 320, '#fde047', 50, 250, true); burst(W / 2, 320, '#c084fc', 22, 200); state.banner = { title: t('warlords.wonBanner'), sub: format(t('warlords.wonBannerSub'), { bonus: event.bonus }), until: now + 1750 }; }
        else { state.banner = { title: t('warlords.lostBanner'), sub: format(t('warlords.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll();
        window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; pointerSteer.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; }
  function syncMove() {
    const dir = activeDir();
    if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; }
    updateButtonStates();
  }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir();
      if (state.lastSteer !== dir) { Core.setMove(g, dir || null); state.lastSteer = dir; updateButtonStates(); }
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') {
        const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev);
        state.accumulator -= FIXED_STEP; steps += 1;
      }
      if (steps >= 12) state.accumulator = 0;
    } else state.accumulator = 0;
    state.hudTimer += delta;
    if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInputState();
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0;
    state.banner = { title: format(t('warlords.stageBanner'), { stage: 1 }), sub: format(t('warlords.stageBannerSub'), { rivals: 3 }), until: performance.now() + 1150 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); }
  });
  document.addEventListener('keyup', (event) => {
    const dir = dirFromKey(event.key); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); syncMove(); }
  });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindRotate(btn, dir) {
    btn.addEventListener('pointerdown', (event) => {
      event.preventDefault(); state.lastPointerAt = performance.now();
      try { btn.setPointerCapture(event.pointerId); } catch (e) {}
      if (state.game.phase !== 'playing') return;
      pointerSteer.set(event.pointerId, dir); syncMove(); canvas.focus({ preventScroll: true });
    });
    const release = (event) => { if (pointerSteer.delete(event.pointerId)) syncMove(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', (event) => {
      if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { state.pulseSteer = dir; state.pulseUntil = performance.now() + 190; syncMove(); updateButtonStates(); }
    });
  }
  bindRotate(leftButton, 'left'); bindRotate(rightButton, 'right');
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.WarlordsGame = { getState: () => state.game, getBest: () => state.best };
})();
