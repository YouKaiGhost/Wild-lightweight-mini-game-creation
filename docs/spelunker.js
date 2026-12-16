(function () {
  const Core = window.SpelunkerCore;
  if (!Core) return;
  const canvas = document.getElementById('spelunker-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('spelunker-journey'), journeyTitle = $('spelunker-journey-title'), journeyText = $('spelunker-journey-text'), journeyNext = $('spelunker-journey-next');
  const logEl = $('spelunker-log'), statusDot = $('spelunker-status-dot'), statusText = $('spelunker-status-text');
  const scoreEl = $('spelunker-score'), livesEl = $('spelunker-lives'), bombsEl = $('spelunker-bombs'), keyEl = $('spelunker-key'), gemsEl = $('spelunker-gems'), bestEl = $('spelunker-best');
  const newButton = $('spelunker-new'), upButton = $('spelunker-up'), downButton = $('spelunker-down'), leftButton = $('spelunker-left'), rightButton = $('spelunker-right'), jumpButton = $('spelunker-jump'), bombButton = $('spelunker-bomb');
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, TILE = Core.TILE, ORIGIN_Y = Core.ORIGIN_Y, COLS = Core.COLS, ROWS = Core.ROWS, FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-spelunker-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastSteer: null, pulseSteer: null, pulseUntil: 0, lastPointerAt: 0, jumpActiveUntil: 0, bombActiveUntil: 0, facing: 1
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
  function isJumpKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === ' ' || k === 'Spacebar'; }
  function isBombKey(raw) { const k = raw.length === 1 ? raw.toLowerCase() : raw; return k === 'x' || k === 'c' || k === 'k'; }
  function tileX(c) { return c * TILE; }
  function tileY(r) { return ORIGIN_Y + r * TILE; }
  function centerOf(c, r) { return { x: c * TILE + TILE / 2, y: ORIGIN_Y + r * TILE + TILE / 2 }; }

  function drawCaveBack(now) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#241b16'); bg.addColorStop(0.45, '#1a1310'); bg.addColorStop(1, '#0b0706');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // distant cave arches
    ctx.fillStyle = 'rgba(74, 55, 42, 0.28)';
    for (const [ax, aw, ah] of [[110, 190, 360], [360, 240, 420], [610, 190, 340]]) { ctx.beginPath(); ctx.moveTo(ax - aw / 2, H - 60); ctx.lineTo(ax - aw / 2, 360); ctx.quadraticCurveTo(ax, 360 - ah, ax + aw / 2, 360); ctx.lineTo(ax + aw / 2, H - 60); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = 'rgba(126, 94, 66, 0.14)';
    for (let i = 0; i < 9; i += 1) { const sx = 40 + i * 84, sh = 18 + ((i * 37) % 38); ctx.beginPath(); ctx.moveTo(sx - 12, HEADER_H); ctx.lineTo(sx, HEADER_H + sh); ctx.lineTo(sx + 12, HEADER_H); ctx.closePath(); ctx.fill(); }
    // drifting dust motes
    for (let i = 0; i < 26; i += 1) { const px = (i * 97 + now / 90 * (0.3 + (i % 3) * 0.2)) % W, py = HEADER_H + ((i * 61 + now / 140 * (0.4 + (i % 4) * 0.15)) % (H - HEADER_H)); ctx.fillStyle = `rgba(253, 230, 170, ${0.12 + 0.2 * Math.abs(Math.sin(now / 900 + i))})`; ctx.beginPath(); ctx.arc(px, py, 1 + (i % 2) * 0.8, 0, Math.PI * 2); ctx.fill(); }
    const vig = ctx.createRadialGradient(W / 2, 360, 160, W / 2, 360, 580);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.5)'); ctx.fillStyle = vig; ctx.fillRect(0, HEADER_H, W, H - HEADER_H);
  }

  function drawGrid(g, now) {
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const ch = g.grid[r][c], x = tileX(c), y = tileY(r);
        if (ch === '#') {
          const wg = ctx.createLinearGradient(0, y, 0, y + TILE);
          wg.addColorStop(0, '#6b5a4f'); wg.addColorStop(0.25, '#4a3c34'); wg.addColorStop(1, '#231a16');
          ctx.fillStyle = wg; ctx.fillRect(x, y, TILE, TILE);
          ctx.fillStyle = 'rgba(240, 214, 170, 0.16)'; ctx.fillRect(x + 2, y + 2, TILE - 4, 3);
          ctx.fillStyle = 'rgba(10, 6, 4, 0.35)'; ctx.fillRect(x, y + TILE - 4, TILE, 4);
          ctx.strokeStyle = 'rgba(16, 10, 8, 0.42)'; ctx.lineWidth = 1.5;
          const seed = (r * 7 + c * 13) % 5;
          ctx.beginPath(); ctx.moveTo(x + 7 + seed * 3, y + 10); ctx.lineTo(x + 16 + seed * 2, y + 22); ctx.lineTo(x + 12 + seed, y + 32); ctx.stroke();
          if ((r + c) % 3 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; rr(x + 8, y + 9, 10, 5, 2); ctx.fill(); }
        } else if (ch === 'X') {
          const rg = ctx.createLinearGradient(0, y, 0, y + TILE);
          rg.addColorStop(0, '#c98a4b'); rg.addColorStop(0.5, '#8f5a2b'); rg.addColorStop(1, '#4a2a12');
          ctx.fillStyle = rg; rr(x + 3, y + 3, TILE - 6, TILE - 6, 7); ctx.fill();
          ctx.strokeStyle = '#f5c78a'; ctx.lineWidth = 2; ctx.stroke();
          ctx.strokeStyle = 'rgba(40, 20, 8, 0.75)'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(x + 14, y + 7); ctx.lineTo(x + 20, y + 17); ctx.lineTo(x + 13, y + 24); ctx.lineTo(x + 23, y + 33); ctx.moveTo(x + 20, y + 17); ctx.lineTo(x + 29, y + 13); ctx.stroke();
          ctx.fillStyle = 'rgba(255, 240, 200, 0.35)'; ctx.beginPath(); ctx.arc(x + 11, y + 11, 2.4, 0, Math.PI * 2); ctx.fill();
        } else if (ch === 'H') {
          ctx.fillStyle = '#8a5a2f'; rr(x + 8, y, 5, TILE, 2); ctx.fill(); rr(x + 27, y, 5, TILE, 2); ctx.fill();
          ctx.fillStyle = '#d6a25e'; rr(x + 9, y, 2, TILE, 1); ctx.fill(); rr(x + 28, y, 2, TILE, 1); ctx.fill();
          ctx.strokeStyle = '#c99556'; ctx.lineWidth = 4; ctx.lineCap = 'round';
          for (let ry = 6; ry < TILE; ry += 12) { ctx.beginPath(); ctx.moveTo(x + 10, y + ry); ctx.lineTo(x + 30, y + ry); ctx.stroke(); }
        } else if (ch === '|') {
          ctx.strokeStyle = '#d6a25e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 20, y); ctx.lineTo(x + 20, y + TILE); ctx.stroke();
        } else if (ch === 'K') {
          const bob = Math.sin(now / 280 + c) * 2.5, kx = x + 20, ky = y + 20 + bob;
          const kg = ctx.createRadialGradient(kx, ky, 2, kx, ky, 26); kg.addColorStop(0, 'rgba(253, 224, 71, 0.5)'); kg.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(kx, ky, 26, 0, Math.PI * 2); ctx.fill();
          ctx.save(); ctx.translate(kx, ky); ctx.rotate(-0.5); ctx.shadowColor = '#fde047'; ctx.shadowBlur = 10;
          ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(-7, 0, 6, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#fde047'; rr(-2, -2, 18, 4, 2); ctx.fill(); rr(9, 1, 4, 6, 1.5); ctx.fill(); rr(14, 1, 4, 5, 1.5); ctx.fill(); ctx.restore();
        } else if (ch === 'G') {
          const bob = Math.sin(now / 240 + c * 1.7) * 2, gx = x + 20, gy = y + 20 + bob;
          const gg = ctx.createRadialGradient(gx, gy, 2, gx, gy, 24); gg.addColorStop(0, 'rgba(103, 232, 249, 0.45)'); gg.addColorStop(1, 'rgba(103, 232, 249, 0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(gx, gy, 24, 0, Math.PI * 2); ctx.fill();
          ctx.save(); ctx.translate(gx, gy); ctx.shadowColor = '#67e8f9'; ctx.shadowBlur = 10;
          ctx.fillStyle = '#22d3ee'; ctx.strokeStyle = '#ecfeff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(11, -2); ctx.lineTo(0, 13); ctx.lineTo(-11, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(4, -2); ctx.lineTo(0, 5); ctx.lineTo(-3, -2); ctx.closePath(); ctx.fill(); ctx.restore();
        } else if (ch === 'E') {
          const pulse = 0.75 + 0.25 * Math.sin(now / 260);
          const eg = ctx.createRadialGradient(x + 20, y + 26, 3, x + 20, y + 24, 34); eg.addColorStop(0, `rgba(254, 240, 138, ${0.75 * pulse})`); eg.addColorStop(0.5, 'rgba(251, 146, 60, 0.35)'); eg.addColorStop(1, 'rgba(251, 146, 60, 0)');
          ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(x + 20, y + 24, 34, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#4b2a12'; ctx.beginPath(); ctx.moveTo(x + 5, y + 38); ctx.lineTo(x + 5, y + 20); ctx.quadraticCurveTo(x + 20, y - 2, x + 35, y + 20); ctx.lineTo(x + 35, y + 38); ctx.closePath(); ctx.fill();
          const dg = ctx.createLinearGradient(0, y + 8, 0, y + 38); dg.addColorStop(0, '#fef9c3'); dg.addColorStop(0.5, '#fbbf24'); dg.addColorStop(1, '#b45309');
          ctx.fillStyle = dg; ctx.beginPath(); ctx.moveTo(x + 11, y + 38); ctx.lineTo(x + 11, y + 22); ctx.quadraticCurveTo(x + 20, y + 8, x + 29, y + 22); ctx.lineTo(x + 29, y + 38); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#3b210e'; ctx.lineWidth = 2; ctx.strokeRect(x + 3, y + 35, 34, 5);
        }
      }
    }
  }

  function drawHazards(g, now) {
    for (const h of g.hazards) {
      if (!h.alive) continue;
      ctx.save(); ctx.translate(h.x, h.y);
      if (h.kind === 'bat') {
        const flap = Math.sin(now / 70 + h.id) * 0.7;
        ctx.shadowColor = '#c084fc'; ctx.shadowBlur = 10;
        ctx.fillStyle = '#7e22ce'; ctx.strokeStyle = '#f3e8ff'; ctx.lineWidth = 1.6;
        ctx.save(); ctx.rotate(-flap); ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(-20, -12); ctx.lineTo(-15, 2); ctx.lineTo(-19, 10); ctx.lineTo(-4, 5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
        ctx.save(); ctx.rotate(flap); ctx.beginPath(); ctx.moveTo(3, 0); ctx.lineTo(20, -12); ctx.lineTo(15, 2); ctx.lineTo(19, 10); ctx.lineTo(4, 5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
        ctx.fillStyle = '#4c1d95'; ctx.beginPath(); ctx.ellipse(0, 2, 8, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(-3, -1, 1.7, 0, Math.PI * 2); ctx.arc(3, -1, 1.7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(-3, -7); ctx.lineTo(-5, -13); ctx.lineTo(0, -8); ctx.lineTo(5, -13); ctx.lineTo(3, -7); ctx.closePath(); ctx.fill();
      } else {
        const float = Math.sin(now / 220 + h.id) * 2;
        ctx.translate(0, float);
        ctx.shadowColor = '#bae6fd'; ctx.shadowBlur = 14;
        ctx.globalAlpha = 0.9;
        const gg = ctx.createLinearGradient(0, -16, 0, 18); gg.addColorStop(0, '#f0f9ff'); gg.addColorStop(1, '#93c5fd');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(0, -17); ctx.quadraticCurveTo(15, -14, 14, 2); ctx.quadraticCurveTo(14, 14, 8, 18); ctx.quadraticCurveTo(4, 12, 0, 18); ctx.quadraticCurveTo(-4, 12, -8, 18); ctx.quadraticCurveTo(-14, 14, -14, 2); ctx.quadraticCurveTo(-15, -14, 0, -17); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0; ctx.fillStyle = '#1e3a8a'; ctx.beginPath(); ctx.ellipse(-4.5, -2, 2.2, 3.2, 0, 0, Math.PI * 2); ctx.ellipse(4.5, -2, 2.2, 3.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 5, 3.5, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPlayer(g, now) {
    const p = g.player;
    if (p.grounded) state.facing = p.facing;
    if (g.phase === 'playing' && p.invuln > 0 && Math.floor(now / 70) % 2 === 0) return;
    const facing = p.facing || state.facing || 1;
    ctx.save(); ctx.translate(p.x, p.y);
    if (p.grounded) { ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(0, 1, 15, 4, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.scale(facing >= 0 ? 1 : -1, 1);
    // backpack
    ctx.fillStyle = '#7c4a1e'; rr(-17, -36, 9, 18, 3); ctx.fill();
    ctx.fillStyle = '#a16207'; rr(-16, -30, 6, 5, 1.5); ctx.fill();
    // legs
    const moving = Math.abs(p.vx) > 20, climb = p.climbing, stride = moving ? Math.sin(now / 70) * 0.5 : 0;
    ctx.strokeStyle = '#6b4f2a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    if (climb) { ctx.beginPath(); ctx.moveTo(-4, -20); ctx.lineTo(-7, -5); ctx.moveTo(4, -20); ctx.lineTo(8, -2 + Math.sin(now / 90) * 3); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(-4, -20); ctx.lineTo(-5 + stride * 8, -2); ctx.moveTo(4, -20); ctx.lineTo(5 - stride * 8, -2); ctx.stroke(); }
    ctx.fillStyle = '#3b2a1a'; rr(-11 + stride * 8, -4, 10, 5, 2); ctx.fill(); rr(2 - stride * 8, -4, 10, 5, 2); ctx.fill();
    // torso
    const bg = ctx.createLinearGradient(0, -40, 0, -18); bg.addColorStop(0, '#d9b77c'); bg.addColorStop(1, '#9a7443');
    ctx.fillStyle = bg; ctx.strokeStyle = '#4b3220'; ctx.lineWidth = 1.5; rr(-10, -40, 20, 22, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6b4423'; ctx.fillRect(-9, -27, 18, 3);
    // arms
    ctx.strokeStyle = '#c49a64'; ctx.lineWidth = 5;
    if (climb) { ctx.beginPath(); ctx.moveTo(-7, -37); ctx.lineTo(-5, -48 + Math.sin(now / 90) * 3); ctx.moveTo(7, -37); ctx.lineTo(5, -46 - Math.sin(now / 90) * 3); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(-7, -36); ctx.lineTo(-11 - stride * 5, -24); ctx.moveTo(7, -36); ctx.lineTo(11 + stride * 5, -24); ctx.stroke(); }
    // head + helmet
    ctx.fillStyle = '#f0c692'; ctx.beginPath(); ctx.arc(0, -49, 9.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(3.5, -49, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(0, -53, 10.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fbbf24'; rr(2, -55, 16, 4, 2); ctx.fill();
    // lamp beam
    ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(17, -53, 3.3, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.globalAlpha = 0.22 + 0.05 * Math.sin(now / 200);
    const beam = ctx.createLinearGradient(18, -53, 90, -53); beam.addColorStop(0, '#fef08a'); beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(18, -56); ctx.lineTo(96, -76); ctx.lineTo(96, -26); ctx.lineTo(18, -49); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.restore();
    if (p.invuln > 0 && g.phase === 'playing') {
      ctx.save(); ctx.strokeStyle = 'rgba(190, 242, 100, 0.65)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(p.x, p.y - 20, 25, now / 300, now / 300 + Math.PI * 1.7); ctx.stroke(); ctx.restore();
    }
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color;
      if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.beginPath(); for (let i = 0; i < 8; i += 1) { const r = i % 2 === 0 ? p.size * 2.3 : p.size, ang = (i * Math.PI) / 4; if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } ctx.closePath(); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fef08a'; ctx.font = `${p.big ? '900 25px' : '900 16px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(12, 7, 4, 0.82)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H);
    header.addColorStop(0, '#3a2a22'); header.addColorStop(1, '#170f0c');
    ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.55)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde68a'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('spelunker.logo'), 26, 23);
    ctx.fillStyle = 'rgba(253, 230, 170, 0.68)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('spelunker.logoSub'), 27, 43);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(format(t('spelunker.headerKey'), { key: g.hasKey ? t('spelunker.keyYes') : t('spelunker.keyNo') }), W - 26, 15);
    ctx.fillStyle = '#fdba74'; ctx.fillText(format(t('spelunker.headerBombs'), { bombs: g.player.bombs }), W - 26, 31);
    ctx.fillStyle = '#fca5a5'; ctx.fillText(format(t('spelunker.headerLives'), { lives: g.lives }), W - 26, 47);
    const frac = clamp(g.player.bombs / Core.MAX_BOMBS, 0, 1), bw = W - 190;
    ctx.fillStyle = 'rgba(253, 230, 170, 0.16)'; rr(26, HEADER_H - 10, bw, 5, 2.5); ctx.fill();
    ctx.fillStyle = g.player.bombs > 0 ? '#fb923c' : '#64748b'; rr(26, HEADER_H - 10, Math.max(3, bw * frac), 5, 2.5); ctx.fill();
  }
  function drawBanner() {
    if (!state.banner) return;
    const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 480, height = 78, x = (W - width) / 2, y = 250;
    rr(x, y, width, height, 20); ctx.fillStyle = 'rgba(20, 12, 8, 0.93)'; ctx.fill(); ctx.strokeStyle = 'rgba(253, 224, 138, 0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 29);
    ctx.fillStyle = 'rgba(253, 230, 170, 0.88)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 55); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }
  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawCaveBack(now); drawGrid(g, now); drawHazards(g, now); drawPlayer(g, now); drawEffects(); ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('spelunker.readyStatus');
    if (g.phase === 'won') return t('spelunker.wonStatus');
    if (g.phase === 'lost') return t('spelunker.lostStatus');
    return format(t('spelunker.playingStatus'), { key: g.hasKey ? t('spelunker.keyYes') : t('spelunker.keyNo'), gems: g.gems, total: g.totalGems });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score);
    livesEl.textContent = String(g.lives);
    bombsEl.textContent = String(g.player.bombs);
    keyEl.textContent = g.hasKey ? t('spelunker.keyYes') : t('spelunker.keyNo');
    gemsEl.textContent = format(t('spelunker.gemsValue'), { gems: g.gems, total: g.totalGems });
    bestEl.textContent = state.best === null ? t('spelunker.bestNone') : format(t('spelunker.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const playing = state.game.phase === 'playing', steer = activeDir();
    [upButton, downButton, leftButton, rightButton, jumpButton, bombButton].forEach((b) => { b.disabled = !playing; });
    upButton.classList.toggle('is-active', steer === 'up'); downButton.classList.toggle('is-active', steer === 'down'); leftButton.classList.toggle('is-active', steer === 'left'); rightButton.classList.toggle('is-active', steer === 'right');
    jumpButton.classList.toggle('is-active', performance.now() < state.jumpActiveUntil); bombButton.classList.toggle('is-active', performance.now() < state.bombActiveUntil);
  }
  function renderActions() { updateButtonStates(); }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('spelunker.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') {
      journeyTitle.textContent = t('spelunker.readyTitle'); journeyText.textContent = t('spelunker.readyText'); journeyNext.textContent = t('spelunker.startRun');
      journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return;
    }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('spelunker.readyTitle'); journeyText.textContent = t('spelunker.readyText'); journeyNext.textContent = t('spelunker.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('spelunker.wonTitle'); journeyText.textContent = format(t('spelunker.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('spelunker.playAgain'); }
    else { journeyTitle.textContent = t('spelunker.lostTitle'); journeyText.textContent = format(t('spelunker.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('spelunker.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderActions(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, star) { for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 0.3 + Math.random() * 0.4, maxLife: 0.7, color, size: 1.7 + Math.random() * 2.5, star: !!star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 70, W - 70), y: clamp(y, HEADER_H + 26, H - 26), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.rot += dt * 4; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 28 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }

  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'jump') { burst(event.x, event.y - 2, 'rgba(230, 214, 180, 0.85)', 7, 65); }
      else if (event.type === 'bombExplode') {
        burst(event.x, event.y, '#fdba74', 22, 220, true); burst(event.x, event.y, '#fde047', 14, 170); ring(event.x, event.y, 'rgba(251, 146, 60, ALPHA)', 0.45); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.6);
        state.flashUntil = now + 130; state.flashColor = 'rgba(253, 224, 71, 0.14)'; state.shakeUntil = now + 220;
      }
      else if (event.type === 'rockBreak') { burst(event.x, event.y, '#d6a25e', 16, 170, true); popup(event.x, event.y - 24, `+${event.points}`, '#fde68a', false, 0.8); }
      else if (event.type === 'killHazard') { burst(event.x, event.y, event.kind === 'bat' ? '#c084fc' : '#bae6fd', 18, 180, true); popup(event.x, event.y - 24, `+${event.points}`, '#e9d5ff', false, 0.85); }
      else if (event.type === 'collect') {
        if (event.kind === 'key') { burst(event.x, event.y, '#fde047', 26, 200, true); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.6); popup(event.x, event.y - 32, t('spelunker.keyPopup'), '#fef08a', true, 1.1); state.flashUntil = now + 160; state.flashColor = 'rgba(253, 224, 71, 0.16)'; }
        else { burst(event.x, event.y, '#67e8f9', 20, 180, true); ring(event.x, event.y, 'rgba(103, 232, 249, ALPHA)', 0.48); popup(event.x, event.y - 28, `+${event.points}`, '#cffafe', false, 0.95); }
      }
      else if (event.type === 'hit') {
        burst(event.x, event.y, '#fb7185', 26, 200); burst(event.x, event.y, '#fde047', 12, 140); ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55);
        popup(event.x, event.y - 36, t('spelunker.hitPopup'), '#fda4af', true, 1.05);
        state.flashUntil = now + 250; state.flashColor = 'rgba(251, 113, 133, 0.25)'; state.shakeUntil = now + 320;
      }
      else if (event.type === 'respawn') { ring(event.x, event.y - 24, 'rgba(253, 224, 138, ALPHA)', 0.55); }
      else if (event.type === 'exit') {
        burst(event.x, event.y, '#fde047', 40, 240, true); burst(event.x, event.y, '#fdba74', 20, 200); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.75);
      }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 320, '#fde047', 52, 250, true); burst(W / 2, 320, '#fb923c', 24, 210); state.banner = { title: t('spelunker.wonBanner'), sub: format(t('spelunker.wonBannerSub'), { bonus: event.bonus }), until: now + 1900 }; }
        else { state.banner = { title: t('spelunker.lostBanner'), sub: format(t('spelunker.lostBannerSub'), { score: event.score }), until: now + 1550 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; pointerSteer.clear(); state.lastSteer = null; state.pulseSteer = null; state.pulseUntil = 0; state.accumulator = 0; if (state.game) Core.setMove(state.game, null); }
  function syncMove() { const dir = activeDir(); if (state.game.phase === 'playing' && state.lastSteer !== dir) { Core.setMove(state.game, dir || null); state.lastSteer = dir; } updateButtonStates(); }
  function pressJump() { if (state.game.phase !== 'playing') return; state.jumpActiveUntil = performance.now() + 150; Core.jump(state.game); updateButtonStates(); }
  function pressBomb() { if (state.game.phase !== 'playing') return; state.bombActiveUntil = performance.now() + 160; const ev = Core.bomb(state.game); if (ev.length) handleEvents(ev); updateButtonStates(); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      const dir = activeDir(); if (state.lastSteer !== dir) { Core.setMove(g, dir || null); state.lastSteer = dir; updateButtonStates(); }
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
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.jumpActiveUntil = 0; state.bombActiveUntil = 0; state.facing = 1;
    state.banner = { title: t('spelunker.bannerTitle'), sub: t('spelunker.bannerSub'), until: performance.now() + 1300 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = raw.length === 1 ? raw.toLowerCase() : raw;
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw); if (dir) { event.preventDefault(); if (!heldDirs.includes(dir)) heldDirs.push(dir); syncMove(); return; }
    if (isJumpKey(raw)) { if (target && target.closest && target.closest('button, a') && key === ' ') return; event.preventDefault(); if (!event.repeat) pressJump(); return; }
    if (isBombKey(raw)) { event.preventDefault(); if (!event.repeat) pressBomb(); }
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
  jumpButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase !== 'playing') return; pressJump(); canvas.focus({ preventScroll: true }); });
  jumpButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressJump(); });
  bombButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); if (state.game.phase !== 'playing') return; pressBomb(); canvas.focus({ preventScroll: true }); });
  bombButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') pressBomb(); });
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.SpelunkerGame = { getState: () => state.game, getBest: () => state.best };
})();
