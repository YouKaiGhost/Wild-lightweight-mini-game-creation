(function () {
  const Core = window.XeviousCore;
  if (!Core) return;
  const canvas = document.getElementById('xevious-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('xevious-journey'), journeyTitle = $('xevious-journey-title'), journeyText = $('xevious-journey-text'), journeyNext = $('xevious-journey-next');
  const logEl = $('xevious-log'), statusDot = $('xevious-status-dot'), statusText = $('xevious-status-text');
  const scoreEl = $('xevious-score'), stageEl = $('xevious-stage'), livesEl = $('xevious-lives'), killsEl = $('xevious-kills'), sectorEl = $('xevious-sector'), bestEl = $('xevious-best');
  const newButton = $('xevious-new'), leftButton = $('xevious-left'), rightButton = $('xevious-right'), fireButton = $('xevious-fire'), bombButton = $('xevious-bomb');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-xevious-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, muzzleUntil: 0, bombPulseUntil: 0
  };
  const heldDirs = [], heldFire = new Set(), pointerSteer = new Map(), pointerFire = new Set();
  const terrainItems = [];
  for (let i = 0; i < 46; i += 1) {
    const a = Math.sin(i * 12.9898 + 3.1) * 43758.5453, b = Math.sin(i * 78.233 + 1.3) * 43758.5453, c = Math.sin(i * 39.425 + 7.7) * 43758.5453;
    const kinds = ['forest', 'field', 'field', 'trees', 'road', 'rock'];
    terrainItems.push({ kind: kinds[i % kinds.length], u: (b - Math.floor(b)) * (H - HEADER_H), x: (a - Math.floor(a)) * W, size: 22 + (c - Math.floor(c)) * 46, rot: (c - Math.floor(c)) * 0.6 - 0.3 });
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
  function isBombKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === 'x' || k === 'c' || k === 'k'; }
  function sectorPct(g) { return Math.round(clamp(g.dist / g.def.length, 0, 1) * 100); }

  function drawTerrain(g, now) {
    const bg = ctx.createLinearGradient(0, HEADER_H, 0, H);
    bg.addColorStop(0, '#27452f'); bg.addColorStop(0.45, '#315a36'); bg.addColorStop(1, '#1c3324');
    ctx.fillStyle = bg; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
    const span = H - HEADER_H, dist = g.phase === 'ready' ? now / 90 : g.dist;
    // scrolling river ribbons and fields
    for (let k = 0; k < 2; k += 1) {
      const period = span * 1.6, off = ((dist * (k === 0 ? 0.9 : 0.65) + k * 310) % period);
      const yBase = HEADER_H - 90 + off;
      if (yBase < HEADER_H - 100 || yBase > H + 100) continue;
      ctx.save(); ctx.beginPath();
      for (let x = -20; x <= W + 20; x += 24) { const yy = yBase + Math.sin(x / 120 + k * 2.1 + dist / 220) * 28 + Math.sin(x / 49 + k) * 8; if (x === -20) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
      for (let x = W + 20; x >= -20; x -= 24) { const yy = yBase + 46 + Math.sin(x / 110 + k * 1.4 + dist / 200) * 24; ctx.lineTo(x, yy); }
      ctx.closePath();
      const wg = ctx.createLinearGradient(0, yBase - 40, 0, yBase + 80); wg.addColorStop(0, '#1d5f7a'); wg.addColorStop(1, '#123c54');
      ctx.fillStyle = wg; ctx.fill(); ctx.strokeStyle = 'rgba(167, 220, 210, 0.3)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(190, 240, 240, 0.2)'; ctx.lineWidth = 1.5;
      for (let x = 20; x < W; x += 110) { const yy = yBase + 22 + Math.sin(x / 110 + k * 1.7 + dist / 180) * 12; ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + 34, yy + 2); ctx.stroke(); }
      ctx.restore();
    }
    // terrain features scrolling down
    for (const it of terrainItems) {
      const sy = HEADER_H + ((it.u + dist) % span);
      const x = it.x, s = it.size;
      if (sy < HEADER_H - 40 || sy > H + 40) continue;
      if (it.kind === 'forest' || it.kind === 'trees') {
        ctx.fillStyle = 'rgba(18, 62, 34, 0.82)';
        for (let j = 0; j < 5; j += 1) { const ox = ((j * 37 + it.x) % 42) - 21, oy = ((j * 23 + it.u) % 30) - 15; ctx.beginPath(); ctx.arc(x + ox, sy + oy, 8 + (j % 3) * 2, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = 'rgba(66, 120, 58, 0.45)';
        for (let j = 0; j < 3; j += 1) { ctx.beginPath(); ctx.arc(x - 12 + j * 14, sy - 6 + j * 5, 6, 0, Math.PI * 2); ctx.fill(); }
      } else if (it.kind === 'field') {
        ctx.save(); ctx.translate(x, sy); ctx.rotate(it.rot); ctx.fillStyle = it.size > 44 ? 'rgba(120, 112, 52, 0.5)' : 'rgba(92, 104, 48, 0.5)'; ctx.fillRect(-s / 2, -s / 3, s, s * 0.66); ctx.strokeStyle = 'rgba(30, 50, 30, 0.35)'; ctx.lineWidth = 1.5; for (let z = -s / 2 + 6; z < s / 2; z += 10) { ctx.beginPath(); ctx.moveTo(z, -s / 3); ctx.lineTo(z, s / 3); ctx.stroke(); } ctx.restore();
      } else if (it.kind === 'road') {
        ctx.strokeStyle = 'rgba(190, 180, 120, 0.35)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, sy + Math.sin(it.u) * 30); ctx.quadraticCurveTo(x, sy - 30, W, sy + it.size - 40); ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(120, 108, 82, 0.55)'; ctx.beginPath(); ctx.ellipse(x, sy, s * 0.4, s * 0.24, it.rot, 0, Math.PI * 2); ctx.fill();
      }
    }
    // scanline grid overlay faint
    ctx.strokeStyle = 'rgba(190, 230, 200, 0.05)'; ctx.lineWidth = 1;
    for (let y = HEADER_H; y < H; y += 46) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    const vig = ctx.createRadialGradient(W / 2, 340, 200, W / 2, 340, 560);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.4)');
    ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawGroundTargets(g, now) {
    for (const tgt of g.groundTargets) {
      const { x, y, kind } = tgt;
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, tgt.r * 0.55, tgt.r * 1.1, tgt.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      if (kind === 'dome') {
        const dg = ctx.createLinearGradient(0, -16, 0, 16); dg.addColorStop(0, '#bfdbfe'); dg.addColorStop(0.5, '#64748b'); dg.addColorStop(1, '#334155');
        ctx.fillStyle = dg; ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 4, 16, Math.PI, 0); ctx.lineTo(16, 12); ctx.lineTo(-16, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f87171'; ctx.beginPath(); ctx.arc(0, -2, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-16, 8); ctx.lineTo(16, 8); ctx.stroke();
      } else if (kind === 'tank') {
        ctx.fillStyle = '#3f6212'; ctx.strokeStyle = '#d9f99d'; ctx.lineWidth = 2; rr(-18, -8, 36, 18, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#65a30d'; rr(-11, -16, 22, 12, 4); ctx.fill();
        ctx.strokeStyle = '#1a2e05'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(0, -29); ctx.stroke();
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-11, 10, 4.5, 0, Math.PI * 2); ctx.arc(11, 10, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(-6, -2, 2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#475569'; rr(-11, -6, 22, 22, 4); ctx.fill();
        ctx.fillStyle = '#94a3b8'; rr(-6, -24, 12, 20, 3); ctx.fill();
        ctx.save(); ctx.translate(0, -27); ctx.rotate(Math.sin(now / 500 + tgt.id) * 0.25);
        ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.ellipse(0, 0, 15, 7, -0.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(10, -9); ctx.stroke(); ctx.restore();
        ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(0, -8, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(253, 224, 71, 0.65)'; ctx.beginPath(); ctx.arc(0, -31, 2.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawAirEnemies(g, now) {
    for (const e of g.airEnemies) {
      ctx.save(); ctx.translate(e.x, e.y);
      if (e.kind === 'fighter') {
        ctx.rotate(Math.sin(e.age * 2.35 + e.phase) * 0.28);
        ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 10;
        ctx.fillStyle = '#fb7185'; ctx.strokeStyle = '#fecdd3'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(8, 2); ctx.lineTo(20, -6); ctx.lineTo(8, -10); ctx.lineTo(0, -16); ctx.lineTo(-8, -10); ctx.lineTo(-20, -6); ctx.lineTo(-8, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.ellipse(0, -2, 4.5, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7f1d1d'; ctx.beginPath(); ctx.ellipse(0, 2, 2.2, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.ellipse(0, -17, 3, 6, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.shadowColor = '#c084fc'; ctx.shadowBlur = 12;
        ctx.fillStyle = '#7e22ce'; ctx.strokeStyle = '#f3e8ff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(12, -6); ctx.lineTo(26, 2); ctx.lineTo(14, 4); ctx.lineTo(8, 14); ctx.lineTo(0, 8); ctx.lineTo(-8, 14); ctx.lineTo(-14, 4); ctx.lineTo(-26, 2); ctx.lineTo(-12, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#d8b4fe'; ctx.beginPath(); ctx.ellipse(0, 0, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(0, 1, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(-15, 0, 3, 0, Math.PI * 2); ctx.arc(15, 0, 3, 0, Math.PI * 2); ctx.fill();
        // hp pips
        for (let i = 0; i < e.maxHp; i += 1) { ctx.fillStyle = i < e.hp ? '#fbbf24' : 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(-6 + i * 6, -24, 2.2, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.restore();
    }
  }

  function drawReticle(g, now) {
    const p = g.player, x = p.x, y = Core.CROSS_Y;
    let locked = false;
    for (const tgt of g.groundTargets) if (Math.hypot(tgt.x - x, tgt.y - y) <= Core.BOMB_RADIUS) { locked = true; break; }
    const col = locked ? '#fde047' : '#7dd3fc';
    const pulse = 1 + 0.06 * Math.sin(now / 150);
    ctx.save(); ctx.translate(x, y); ctx.scale(pulse, pulse);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2;
    ctx.shadowColor = col; ctx.shadowBlur = 10;
    ctx.save(); ctx.rotate(now / 900);
    for (let k = 0; k < 4; k += 1) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(28, 12); ctx.lineTo(28, 28); ctx.lineTo(12, 28); ctx.stroke(); }
    ctx.restore();
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // thin projector line from ship to reticle
    ctx.save(); ctx.globalAlpha = 0.16; ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.setLineDash([6, 10]); ctx.beginPath(); ctx.moveTo(p.x, p.y - 24); ctx.lineTo(x, y + 32); ctx.stroke(); ctx.restore();
  }

  function drawPlayer(g, now) {
    const p = g.player;
    if (g.phase === 'playing' && p.invuln > 0 && Math.floor(now / 70) % 2 === 0) return;
    ctx.save(); ctx.translate(p.x, p.y);
    // engine flame
    const fl = 0.75 + 0.25 * Math.sin(now / 45);
    const fg = ctx.createLinearGradient(0, 18, 0, 58 + fl * 10);
    fg.addColorStop(0, '#fef9c3'); fg.addColorStop(0.35, '#38bdf8'); fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-7, 17); ctx.lineTo(0, 50 + fl * 12); ctx.lineTo(7, 17); ctx.closePath(); ctx.fill();
    // wings
    ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#1d4ed8'; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(8, -6); ctx.lineTo(25, 7); ctx.lineTo(14, 14); ctx.lineTo(7, 8); ctx.lineTo(0, 15); ctx.lineTo(-7, 8); ctx.lineTo(-14, 14); ctx.lineTo(-25, 7); ctx.lineTo(-8, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    const bg = ctx.createLinearGradient(0, -26, 0, 18);
    bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.5, '#bfdbfe'); bg.addColorStop(1, '#1e40af');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(0, -27); ctx.lineTo(7, -6); ctx.lineTo(6, 13); ctx.lineTo(0, 18); ctx.lineTo(-6, 13); ctx.lineTo(-7, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.ellipse(0, -7, 4, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(-14, 3, 2, 0, Math.PI * 2); ctx.arc(14, 3, 2, 0, Math.PI * 2); ctx.fill();
    if (firingHeld() || now < state.muzzleUntil) {
      ctx.save(); ctx.globalAlpha = 0.9;
      const mg = ctx.createRadialGradient(0, -28, 1, 0, -28, 16); mg.addColorStop(0, 'rgba(254, 249, 195, 0.95)'); mg.addColorStop(0.5, 'rgba(56, 189, 248, 0.5)'); mg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, -28, 16, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }

  function drawProjectiles(g, now) {
    ctx.save();
    for (const b of g.bullets) {
      ctx.shadowColor = '#7dd3fc'; ctx.shadowBlur = 14;
      const bg = ctx.createLinearGradient(0, b.y - 18, 0, b.y + 10);
      bg.addColorStop(0, '#f8fafc'); bg.addColorStop(0.45, '#38bdf8'); bg.addColorStop(1, 'rgba(56, 189, 248, 0.1)');
      ctx.fillStyle = bg; rr(b.x - 3, b.y - 16, 6, 24, 3); ctx.fill();
    }
    ctx.restore();
    for (const b of g.enemyBullets) {
      ctx.save(); ctx.shadowColor = '#fb923c'; ctx.shadowBlur = 14;
      const pulse = 0.82 + 0.18 * Math.sin(now / 85 + b.id);
      const eg = ctx.createRadialGradient(b.x - 1.5, b.y - 2, 1, b.x, b.y, 8 * pulse);
      eg.addColorStop(0, '#fff7ed'); eg.addColorStop(0.45, '#fb923c'); eg.addColorStop(1, '#b91c1c');
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(b.x, b.y, 7 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(254, 215, 170, 0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.3 - a * 0.7), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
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
      ctx.strokeStyle = 'rgba(4, 10, 16, 0.78)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore();
    });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#1a2c46'); header.addColorStop(1, '#08121f');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde68a'; ctx.font = '900 23px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('xev.logo'), 26, 23);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.68)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('xev.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('xev.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 15);
    ctx.fillStyle = '#86efac'; ctx.fillText(format(t('xev.headerGround'), { kills: g.killsGround }), W - 26, 31);
    ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('xev.headerLives'), { lives: g.lives }), W - 26, 47);
    const frac = clamp(g.dist / g.def.length, 0, 1), bw = W - 190;
    ctx.fillStyle = 'rgba(186, 230, 253, 0.15)'; rr(26, HEADER_H - 10, bw, 5, 2.5); ctx.fill();
    ctx.fillStyle = '#38bdf8'; rr(26, HEADER_H - 10, Math.max(3, bw * frac), 5, 2.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 480, height = 78, x = (W - width) / 2, y = 250;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(5, 14, 24, 0.92)'; ctx.fill(); ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.86)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawTerrain(g, now); drawGroundTargets(g, now); drawAirEnemies(g, now); drawReticle(g, now); drawPlayer(g, now); drawProjectiles(g, now); drawEffects(); ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('xev.readyStatus');
    if (g.phase === 'won') return t('xev.wonStatus');
    if (g.phase === 'lost') return t('xev.lostStatus');
    return format(t('xev.playingStatus'), { stage: g.stage, max: g.maxStage, pct: sectorPct(g) });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score);
    stageEl.textContent = format(t('xev.stageValue'), { stage: g.stage, max: g.maxStage });
    livesEl.textContent = String(g.lives);
    killsEl.textContent = String(g.killsAir + g.killsGround);
    sectorEl.textContent = format(t('xev.sectorValue'), { pct: sectorPct(g) });
    bestEl.textContent = state.best === null ? t('xev.bestNone') : format(t('xev.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir();
    [leftButton, rightButton, fireButton, bombButton].forEach((b) => { b.disabled = !playing; });
    leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right'); fireButton.classList.toggle('is-active', firingHeld()); bombButton.classList.toggle('is-active', performance.now() < state.bombPulseUntil);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('xev.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') {
      journeyTitle.textContent = t('xev.readyTitle'); journeyText.textContent = t('xev.readyText'); journeyNext.textContent = t('xev.startRun');
      journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return;
    }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('xev.readyTitle'); journeyText.textContent = t('xev.readyText'); journeyNext.textContent = t('xev.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('xev.wonTitle'); journeyText.textContent = format(t('xev.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('xev.playAgain'); }
    else { journeyTitle.textContent = t('xev.lostTitle'); journeyText.textContent = format(t('xev.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('xev.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.36 + Math.random() * 0.44, maxLife: 0.8, color, size: 1.6 + Math.random() * 2.6, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 70, W - 70), y: clamp(y, HEADER_H + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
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
      else if (event.type === 'hitAir') { burst(event.x, event.y, '#fde68a', 8, 120); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.25); }
      else if (event.type === 'killAir') {
        const col = event.kind === 'bomber' ? '#c084fc' : '#fb7185';
        burst(event.x, event.y, col, 20, 190, true); burst(event.x, event.y, '#fff7ed', 8, 130);
        ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.42);
        popup(event.x, event.y - 22, `+${event.points}`, event.kind === 'bomber' ? '#e9d5ff' : '#fecdd3', event.kind === 'bomber', 0.9);
        state.shakeUntil = Math.max(state.shakeUntil, now + 70);
      }
      else if (event.type === 'bombExplode') {
        burst(event.x, event.y, '#fde047', 16, 190, true); burst(event.x, event.y, '#fb923c', 10, 150);
        ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.42); ring(event.x, event.y, 'rgba(251, 146, 60, ALPHA)', 0.58);
        state.flashUntil = Math.max(state.flashUntil, now + 70); state.flashColor = 'rgba(253, 224, 71, 0.1)';
      }
      else if (event.type === 'killGround') {
        burst(event.x, event.y, '#86efac', 22, 200, true); burst(event.x, event.y, '#fde047', 14, 160);
        ring(event.x, event.y, 'rgba(134, 239, 172, ALPHA)', 0.5);
        popup(event.x, event.y - 26, `+${event.points}`, '#bbf7d0', event.kind === 'radar', 1.0);
        popup(event.x, event.y - 46, t('xev.groundPopup'), '#fde68a', false, 0.8);
        state.shakeUntil = Math.max(state.shakeUntil, now + 110);
      }
      else if (event.type === 'enemyShoot') { ring(event.x, event.y, 'rgba(251, 146, 60, ALPHA)', 0.22); }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 28, 210); burst(event.x, event.y, '#fde047', 14, 150); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.58);
        popup(event.x, event.y - 46, t('xev.hitPopup'), '#fda4af', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.25)'; state.shakeUntil = now + 330;
      }
      else if (event.type === 'respawn') { ring(event.x, event.y - 8, 'rgba(125, 211, 252, ALPHA)', 0.55); }
      else if (event.type === 'stageClear') {
        burst(W / 2, 310, '#fde047', 38, 230, true); burst(W / 2, 310, '#38bdf8', 20, 190); ring(W / 2, 310, 'rgba(253, 224, 71, ALPHA)', 0.72);
        popup(W / 2, 294, `+${event.bonus}`, '#fde047', true, 1.15); state.flashUntil = now + 190; state.flashColor = 'rgba(253, 224, 71, 0.2)';
      }
      else if (event.type === 'stageStart') {
        const def = Core.STAGES[event.stage - 1];
        state.banner = { title: format(t('xev.stageBanner'), { stage: event.stage }), sub: format(t('xev.stageBannerSub'), { length: def.length }), until: now + 1150 };
      }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) {
          burst(W / 2, 320, '#fde047', 52, 250, true); burst(W / 2, 320, '#38bdf8', 26, 210);
          state.banner = { title: t('xev.wonBanner'), sub: format(t('xev.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 };
        } else {
          state.banner = { title: t('xev.lostBanner'), sub: format(t('xev.lostBannerSub'), { score: event.score }), until: now + 1550 };
        }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; heldFire.clear(); pointerSteer.clear(); pointerFire.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function dropBomb() { if (state.game.phase !== 'playing') return; state.bombPulseUntil = performance.now() + 130; const ev = Core.bomb(state.game); if (ev.length) handleEvents(ev); updateButtonStates(); }
  function fireOnce() { if (state.game.phase !== 'playing') return; const ev = Core.fire(state.game); if (ev.length) handleEvents(ev); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); if (state.lastSteer !== dir) { Core.setMove(g, dir || null); state.lastSteer = dir; updateButtonStates(); }
      if (firingHeld()) { const fev = Core.fire(g); if (fev.length) handleEvents(fev); }
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev); state.accumulator -= FIXED_STEP; steps += 1; }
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
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.muzzleUntil = 0; state.bombPulseUntil = 0;
    const def = Core.STAGES[0];
    state.banner = { title: format(t('xev.stageBanner'), { stage: 1 }), sub: format(t('xev.stageBannerSub'), { length: def.length }), until: performance.now() + 1150 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return; }
    if (isBombKey(raw)) { event.preventDefault(); if (!event.repeat) dropBomb(); return; }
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
  bombButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase !== 'playing') return; dropBomb(); canvas.focus({ preventScroll: true }); });
  bombButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') dropBomb(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.XeviousGame = { getState: () => state.game, getBest: () => state.best };
})();
