(function () {
  const Core = window.BankPanicCore;
  if (!Core) return;
  const canvas = document.getElementById('bank-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const journey = document.getElementById('bank-journey');
  const journeyTitle = document.getElementById('bank-journey-title');
  const journeyText = document.getElementById('bank-journey-text');
  const journeyNext = document.getElementById('bank-journey-next');
  const logEl = document.getElementById('bank-log');
  const statusDot = document.getElementById('bank-status-dot');
  const statusText = document.getElementById('bank-status-text');
  const scoreEl = document.getElementById('bank-score');
  const stageEl = document.getElementById('bank-stage');
  const livesEl = document.getElementById('bank-lives');
  const quotaEl = document.getElementById('bank-quota');
  const bestEl = document.getElementById('bank-best');
  const newButton = document.getElementById('bank-new');
  const fireButton = document.getElementById('bank-fire');
  const moveButtons = Array.from(document.querySelectorAll('[data-bank-move]'));

  const W = 720, H = 640, HEADER_H = 64, FOOTER_Y = 540, FOOTER_H = 84;
  const FIXED_STEP = 1 / 60;
  const STORAGE_KEY = 'wlmg-bank-panic-best';

  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null,
    lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null,
    flashUntil: 0, flashColor: 'rgba(255,255,255,0.35)', shakeUntil: 0,
    logLang: null, logLength: -1, keys: []
  };

  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) {
    return template.replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m));
  }
  function loadBest() {
    try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; }
  }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function formatEntry(entry) {
    const values = {};
    Object.entries(entry.values || {}).forEach(([k, v]) => { values[k] = typeof v === 'string' && v.startsWith('bank.') ? t(v) : v; });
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

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1a1008'); sky.addColorStop(0.55, '#2a1b0e'); sky.addColorStop(1, '#0d0703');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // wall planks
    for (let x = 0; x < W; x += 60) {
      ctx.fillStyle = x % 120 === 0 ? 'rgba(90,55,25,0.22)' : 'rgba(60,35,15,0.3)';
      ctx.fillRect(x, HEADER_H, 58, FOOTER_Y - HEADER_H);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.moveTo(x + 58, HEADER_H); ctx.lineTo(x + 58, FOOTER_Y); ctx.stroke();
    }
    // floor
    const floor = ctx.createLinearGradient(0, 500, 0, H);
    floor.addColorStop(0, '#3a2412'); floor.addColorStop(1, '#150b05');
    ctx.fillStyle = floor; ctx.fillRect(0, 500, W, H - 500);
  }

  function drawDoor(lane, door) {
    const x = Core.LANES[lane];
    const y = 220;
    const w = 112, h = 250;
    ctx.save();
    ctx.fillStyle = '#1b0f07';
    roundRect(x - w / 2, y, w, h, 44);
    ctx.fill();
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = 'rgba(251,191,36,0.08)';
    ctx.fillRect(x - w / 2 + 8, y + 8, w - 16, h - 12);
    if (door.open) {
      ctx.fillStyle = '#080402';
      roundRect(x - w / 2 + 10, y + 10, w - 20, h - 18, 36);
      ctx.fill();
      if (door.type === 'bandit') {
        drawBandit(x, y + 154);
      } else {
        drawCustomer(x, y + 154);
      }
      const ratio = door.type === 'bandit'
        ? Math.max(0, door.shootTimer / Math.max(0.1, 1.35 - state.game.stage * 0.15))
        : Math.max(0, door.timer / 1.7);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      roundRect(x - 38, y + 20, 76, 5, 2.5); ctx.fill();
      ctx.fillStyle = door.type === 'bandit' ? '#fb7185' : '#67e8f9';
      roundRect(x - 38, y + 20, Math.max(2, 76 * ratio), 5, 2.5); ctx.fill();
    } else {
      ctx.fillStyle = '#3b1e0b';
      roundRect(x - w / 2 + 8, y + 8, w - 16, h - 16, 40);
      ctx.fill();
      ctx.strokeStyle = 'rgba(251,191,36,0.2)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(x, y + h / 2, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawBandit(x, y) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#111827'; roundRect(-22, -30, 44, 70, 8); ctx.fill();
    ctx.fillStyle = '#7f1d1d'; ctx.fillRect(-22, -6, 44, 8);
    ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(0, -42, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.ellipse(0, -54, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-10, -64, 20, 12);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(-12, -44, 24, 6);
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(-5, -44, 2, 0, Math.PI * 2); ctx.arc(5, -44, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f2937'; roundRect(18, -16, 24, 8, 3); ctx.fill();
    ctx.restore();
  }

  function drawCustomer(x, y) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#f8fafc'; roundRect(-20, -28, 40, 66, 8); ctx.fill();
    ctx.fillStyle = '#b45309'; roundRect(-14, -8, 28, 34, 5); ctx.fill();
    ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(0, -40, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#92400e'; ctx.beginPath(); ctx.ellipse(0, -50, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-4, -40, 1.8, 0, Math.PI * 2); ctx.arc(4, -40, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f1c27d'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-18, -16); ctx.lineTo(-28, -32); ctx.moveTo(18, -16); ctx.lineTo(28, -32); ctx.stroke();
    ctx.restore();
  }

  function drawPlayer() {
    const game = state.game;
    const x = Core.LANES[game.lane];
    const y = 520;
    const blink = game.phase === 'playing' && game.lives > 0 && false;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(0, 36, 24, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e3a8a'; roundRect(-22, -10, 44, 46, 8); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-22, 8, 44, 7);
    ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(0, -22, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.ellipse(0, -32, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-12, -42, 24, 12);
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(-4, -22, 1.8, 0, Math.PI * 2); ctx.arc(4, -22, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; roundRect(10, 2, 26, 8, 3); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(22, 6, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawEffects() {
    state.rings.forEach((ring) => {
      const a = Math.max(0, ring.life / ring.maxLife);
      ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String(a * 0.8)); ctx.lineWidth = 2 + (1 - a) * 3;
      ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.15 - a * 0.55), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    state.popups.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color || '#fde68a';
      ctx.font = '900 16px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(p.text, p.x, p.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawFooter() {
    const game = state.game;
    ctx.save();
    roundRect(60, FOOTER_Y, 600, FOOTER_H - 8, 14);
    ctx.fillStyle = 'rgba(8,4,2,0.82)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251,191,36,0.18)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(253,230,138,0.72)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('bank.quotaLabel'), 78, FOOTER_Y + 18);
    ctx.fillStyle = '#fb7185'; ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(`${game.banditsKilled}/${game.banditsTarget}`, 78, FOOTER_Y + 40);
    ctx.fillStyle = 'rgba(253,230,138,0.72)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('bank.doorLabel'), 250, FOOTER_Y + 18);
    ctx.fillStyle = '#fbbf24'; ctx.font = '900 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t(['bank.doorLeft', 'bank.doorCenter', 'bank.doorRight'][game.lane]), 250, FOOTER_Y + 38);
    ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(253,230,138,0.72)';
    ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('bank.livesLabel'), 642, FOOTER_Y + 18);
    ctx.fillStyle = '#f8fafc'; ctx.font = '900 20px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(String(game.lives), 642, FOOTER_Y + 40);
    ctx.restore();
  }

  function drawHeader() {
    const game = state.game;
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#2a1a0d'); header.addColorStop(1, '#0d0703');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251,191,36,0.24)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('bank.logo'), 26, 26);
    ctx.fillStyle = 'rgba(254,243,199,0.5)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(t('bank.logoSub'), 27, 45);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fef3c7';
    ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('bank.headerStage'), { stage: game.stage, max: game.maxStage }), W - 26, 21);
    ctx.fillStyle = '#fb7185'; ctx.fillText(format(t('bank.headerQuota'), { killed: game.banditsKilled, target: game.banditsTarget }), W - 26, 38);
    ctx.fillStyle = '#fbbf24'; ctx.fillText(format(t('bank.headerDoor'), { door: t(['bank.doorLeft', 'bank.doorCenter', 'bank.doorRight'][game.lane]) }), W - 26, 55);
    const progress = game.banditsTarget ? game.banditsKilled / game.banditsTarget : 0;
    ctx.fillStyle = 'rgba(251,191,36,0.12)'; roundRect(26, HEADER_H - 6, W - 52, 3, 1.5); ctx.fill();
    ctx.fillStyle = '#fbbf24'; roundRect(26, HEADER_H - 6, Math.max(3, (W - 52) * progress), 3, 1.5); ctx.fill();
  }

  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now();
    if (now >= state.banner.until) { state.banner = null; return; }
    const remaining = state.banner.until - now;
    ctx.save(); ctx.globalAlpha = Math.min(1, remaining / 230);
    const width = 420, height = 88, x = (W - width) / 2, y = 280;
    roundRect(x, y, width, height, 18); ctx.fillStyle = 'rgba(8,4,2,0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251,191,36,0.65)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 26px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(255,235,190,0.8)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(state.banner.sub, W / 2, y + 62); ctx.restore();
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
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (now < state.shakeUntil) {
      const strength = ((state.shakeUntil - now) / 240) * 5;
      ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
    drawBackground();
    state.game.doors.forEach((door, lane) => drawDoor(lane, door));
    drawPlayer();
    drawEffects();
    ctx.restore();
    drawFooter(); drawHeader(); drawBanner(); drawFlash();
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 520);
    vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('bank.readyStatus');
    if (g.phase === 'won') return t('bank.wonStatus');
    if (g.phase === 'lost') return t('bank.lostStatus');
    return format(t('bank.playingStatus'), { stage: g.stage, killed: g.banditsKilled, target: g.banditsTarget });
  }
  function renderStatus() {
    statusText.textContent = statusMessage();
    const danger = state.game.doors.some((d) => d.open && d.type === 'bandit');
    statusDot.className = `bank-status-dot ${state.game.phase === 'playing' && danger ? 'danger' : state.game.phase}`;
  }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score);
    stageEl.textContent = format(t('bank.stageValue'), { stage: g.stage, max: g.maxStage });
    livesEl.textContent = String(g.lives);
    quotaEl.textContent = `${g.banditsKilled}/${g.banditsTarget}`;
    bestEl.textContent = state.best === null ? t('bank.bestNone') : format(t('bank.bestLine'), { best: state.best });
  }
  function renderActions() {
    const playing = state.game.phase === 'playing';
    moveButtons.forEach((b) => { b.disabled = !playing; });
    fireButton.disabled = !playing;
    moveButtons.forEach((b) => b.classList.toggle('is-active', Number(b.dataset.bankMove) === 0));
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en';
    const length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) {
      const line = document.createElement('p'); line.className = 'bank-line is-system'; line.textContent = t('bank.logReady'); logEl.appendChild(line); return;
    }
    state.game.log.slice(-5).forEach((entry) => {
      const line = document.createElement('p'); line.className = `bank-line is-${entry.kind || 'narration'}`; line.textContent = formatEntry(entry); logEl.appendChild(line);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') {
      journeyTitle.textContent = t('bank.readyTitle'); journeyText.textContent = t('bank.readyText'); journeyNext.textContent = t('bank.startShift');
    } else if (g.phase === 'won') {
      journeyTitle.textContent = t('bank.wonTitle');
      journeyText.textContent = format(t('bank.wonText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('bank.playAgain');
    } else {
      journeyTitle.textContent = t('bank.lostTitle');
      journeyText.textContent = format(t('bank.lostText'), { score: g.score, best: state.best === null ? '—' : state.best });
      journeyNext.textContent = t('bank.playAgain');
    }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function spawnBurst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2, v = (speed || 80) * (0.35 + Math.random());
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.3 + Math.random() * 0.4, maxLife: 0.7, color, size: 1.4 + Math.random() * 2.4 });
    }
  }
  function spawnPopup(x, y, text, color) { state.popups.push({ x, y, text, color: color || '#fde68a', life: 0.9, maxLife: 0.9 }); }
  function spawnRing(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.45, maxLife: maxLife || 0.45, radius: 12 }); }
  function updateEffects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 15 * dt; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 90 * dt; r.life -= dt; });
    state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 22 * dt; p.life -= dt; });
    state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now();
    events.forEach((event) => {
      const laneX = event.lane !== undefined ? Core.LANES[event.lane] : 360;
      if (event.type === 'shot') {
        spawnBurst(laneX, 500, '#fde68a', 4, 90);
      } else if (event.type === 'miss') {
        spawnBurst(laneX, 340, '#a16207', 6, 70);
      } else if (event.type === 'banditDown') {
        spawnBurst(laneX, 340, '#fb7185', 18, 150);
        spawnRing(laneX, 340, 'rgba(251,113,133,ALPHA)', 0.6);
        spawnPopup(laneX, 310, `+${event.points}`, '#fda4af');
        state.shakeUntil = now + 120;
      } else if (event.type === 'customerLeft') {
        spawnPopup(laneX, 310, `+${event.points}`, '#67e8f9');
        spawnBurst(laneX, 340, '#67e8f9', 6, 80);
      } else if (event.type === 'hit') {
        const x = Core.LANES[state.game.lane];
        spawnBurst(x, 490, '#ff7b9c', 22, 160);
        spawnRing(x, 490, 'rgba(255,123,156,ALPHA)', 0.7);
        state.flashUntil = now + 250; state.flashColor = 'rgba(255,123,156,0.28)'; state.shakeUntil = now + 340;
      } else if (event.type === 'stageClear') {
        spawnBurst(W / 2, 300, '#fbbf24', 28, 170);
        state.banner = { title: format(t('bank.stageClearBanner'), { stage: event.stage }), sub: format(t('bank.stageClearSub'), { bonus: event.bonus }), until: now + 1300 };
        state.flashUntil = now + 220; state.flashColor = 'rgba(255,255,255,0.2)';
      } else if (event.type === 'stageStart') {
        state.banner = { title: format(t('bank.stageBanner'), { stage: event.stage }), sub: t('bank.stageStartSub'), until: now + 1000 };
      } else if (event.type === 'matchEnd') {
        syncBest(); renderAll();
        window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourneyIntoView(); }, 30);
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
  function startGame() {
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = [];
    state.banner = { title: format(t('bank.stageBanner'), { stage: 1 }), sub: t('bank.stageStartSub'), until: performance.now() + 1000 };
    state.flashUntil = 0; state.shakeUntil = 0; state.logLang = null; state.logLength = -1; state.keys = [];
    renderAll(); canvas.focus({ preventScroll: true }); scrollBoardIntoView();
  }

  function move(dx) {
    if (state.game.phase !== 'playing') return;
    Core.move(state.game, dx);
    renderAll();
  }
  function fire() {
    if (state.game.phase !== 'playing') return;
    const events = Core.shoot(state.game);
    handleEvents(events); renderAll();
  }

  moveButtons.forEach((button) => {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault(); move(Number(button.dataset.bankMove)); canvas.focus({ preventScroll: true });
    });
  });
  fireButton.addEventListener('pointerdown', (event) => { event.preventDefault(); fire(); canvas.focus({ preventScroll: true }); });
  journeyNext.addEventListener('click', startGame);
  newButton.addEventListener('click', startGame);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (target && target.isContentEditable) return;
    if (event.key === 'r' || event.key === 'R') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      if (target && target.closest && target.closest('button, a')) return;
      event.preventDefault(); if (!event.repeat) fire(); return;
    }
    if (key === 'arrowleft' || key === 'a') { event.preventDefault(); move(-1); return; }
    if (key === 'arrowright' || key === 'd') { event.preventDefault(); move(1); }
  });

  window.addEventListener('blur', () => {});
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);

  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.BankPanicGame = { getState: () => state.game, getBest: () => state.best };
})();
