(function () {
  const Core = window.BattleCore;
  if (!Core) return;
  const canvas = document.getElementById('battle-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const journey = $('battle-journey'), journeyTitle = $('battle-journey-title'), journeyText = $('battle-journey-text'), journeyNext = $('battle-journey-next');
  const logEl = $('battle-log'), statusDot = $('battle-status-dot'), statusText = $('battle-status-text');
  const scoreEl = $('battle-score'), livesEl = $('battle-lives'), stageEl = $('battle-stage'), killsEl = $('battle-kills'), roomEl = $('battle-room'), baseEl = $('battle-base-status'), upgradeEl = $('battle-upgrade'), bestEl = $('battle-best');
  const newButton = $('battle-new'), fireButton = $('battle-fire');
  const dirButtons = { up: $('battle-up'), down: $('battle-down'), left: $('battle-left'), right: $('battle-right') };
  const W = Core.W, H = Core.H, HEADER_H = Core.HEADER_H, COLS = Core.COLS, ROWS = Core.ROWS, CELL = Core.CELL, GX = Core.GRID_X, GY = Core.GRID_Y;
  const DIRS = Core.DIRS, BASE = Core.BASE, ENEMY_TYPES = Core.ENEMY_TYPES, RING = Core.RING;
  const FIXED_STEP = 1 / 60, STORAGE_KEY = 'wlmg-battle-best';
  const state = {
    game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), accumulator: 0, hudTimer: 0,
    particles: [], rings: [], popups: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.3)', shakeUntil: 0,
    logLang: null, logLength: -1, lastPointerAt: 0
  };
  const heldDirs = [], pointerDirs = new Map(), laserKeys = new Set(), pointerFiring = new Set(); let pulseFireUntil = 0;
  const DIR_ORDER = ['up', 'down', 'left', 'right'];
  function t(key) { return window.I18N ? window.I18N.t(key) : key; }
  function format(template, values) { return template.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(STORAGE_KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(STORAGE_KEY, String(state.best)); } catch (e) {} }
  function syncBest() { if (state.game.score > 0 && (state.best === null || state.game.score > state.best)) { state.best = state.game.score; saveBest(); } }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function starPath(cx, cy, r, inner, points, rot) { ctx.beginPath(); for (let i = 0; i < points * 2; i += 1) { const rad = i % 2 === 0 ? r : inner, a = (i * Math.PI) / points + (rot || 0); const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.closePath(); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function roomKey(n) { return n === 1 ? 'Outpost' : n === 2 ? 'River' : 'Iron'; }
  function roomName(g) { return t('battle.room' + roomKey(g.stage)); }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function dirFromKey(raw) { const k = keyName(raw); if (k === 'ArrowUp' || k === 'w') return 'up'; if (k === 'ArrowDown' || k === 's') return 'down'; if (k === 'ArrowLeft' || k === 'a') return 'left'; if (k === 'ArrowRight' || k === 'd') return 'right'; return null; }
  function isFireKey(raw) { const k = keyName(raw); return k === ' ' || k === 'x' || k === 'k'; }
  function activeDir() { if (pointerDirs.size) { let last = null; for (const v of pointerDirs.values()) last = v; return last; } if (heldDirs.length) return heldDirs[heldDirs.length - 1]; return null; }
  function fireActive() { return laserKeys.size > 0 || pointerFiring.size > 0 || performance.now() < pulseFireUntil; }
  function activeDirSet() { const out = new Set(); heldDirs.forEach(d => out.add(d)); pointerDirs.forEach(d => out.add(d)); return out; }

  function drawBackdrop(now, g) {
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b1220'); bg.addColorStop(0.5, '#111a2c'); bg.addColorStop(1, '#0b1220'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // side panels
    for (const [px, label] of [[8, t('battle.reserveLabel')], [642, t('battle.powerLabel')]]) {
      rr(px, 70, 70, 556, 10); ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'; ctx.fill(); ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(253, 186, 116, 0.9)'; ctx.font = '900 8px "Trebuchet MS", sans-serif'; ctx.fillText(label, px + 35, 86);
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(px + 12, 96); ctx.lineTo(px + 58, 96); ctx.stroke();
    }
    // arena steel frame
    const fx = GX - 12, fy = GY - 10, fw = COLS * CELL + 24, fh = ROWS * CELL + 20;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)'; rr(fx - 3, fy + 2, fw + 6, fh + 6, 14); ctx.fill();
    const fg = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh); fg.addColorStop(0, '#64748b'); fg.addColorStop(0.45, '#334155'); fg.addColorStop(1, '#1e293b');
    rr(fx, fy, fw, fh, 12); ctx.fillStyle = fg; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)'; ctx.lineWidth = 1.4; rr(fx + 3, fy + 3, fw - 6, fh - 6, 9); ctx.stroke();
    for (const [bx, by] of [[fx + 9, fy + 9], [fx + fw - 9, fy + 9], [fx + 9, fy + fh - 9], [fx + fw - 9, fy + fh - 9]]) { ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.arc(bx, by, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(bx, by, 1.4, 0, Math.PI * 2); ctx.fill(); }
    // hazard strips along frame top/bottom
    for (const sy of [fy + 2, fy + fh - 6]) { ctx.save(); ctx.beginPath(); ctx.rect(fx + 18, sy, fw - 36, 4); ctx.clip(); ctx.fillStyle = 'rgba(251, 191, 36, 0.7)'; ctx.fillRect(fx + 18, sy, fw - 36, 4); ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'; for (let x = fx; x < fx + fw; x += 14) { ctx.beginPath(); ctx.moveTo(x, sy + 4); ctx.lineTo(x + 6, sy + 4); ctx.lineTo(x + 10, sy); ctx.lineTo(x + 4, sy); ctx.closePath(); ctx.fill(); } ctx.restore(); }
    // arena floor
    ctx.fillStyle = '#0f172a'; ctx.fillRect(GX, GY, COLS * CELL, ROWS * CELL);
    for (let r = 0; r < ROWS; r += 1) for (let c = 0; c < COLS; c += 1) { ctx.fillStyle = (r + c) % 2 === 0 ? '#131c2e' : '#162034'; ctx.fillRect(GX + c * CELL, GY + r * CELL, CELL, CELL); ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)'; ctx.lineWidth = 1; ctx.strokeRect(GX + c * CELL + 0.5, GY + r * CELL + 0.5, CELL - 1, CELL - 1); }
    // side panel contents
    const left = g.enemies ? (g.def.queue.length - g.spawnedCount) : 0;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 9px "Trebuchet MS", sans-serif';
    for (let i = 0; i < left && i < 12; i += 1) { const col = i % 2, row = Math.floor(i / 2), tx = 26 + col * 30, ty = 112 + row * 24; drawMiniTank(tx, ty, i === 0 ? '#f87171' : '#94a3b8'); }
    ctx.fillStyle = '#fde68a'; ctx.font = '900 11px "Trebuchet MS", sans-serif'; ctx.fillText(String(left), 43, 610);
    // power rows
    const p = g.player; let rowY = 114;
    ctx.font = '800 8px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fde047'; starPath(654, rowY, 5, 2.2, 5, -Math.PI / 2); ctx.fill(); ctx.textAlign = 'left'; ctx.fillText(format(t('battle.starLabel'), { level: p ? p.starLevel : 0 }), 663, rowY + 0.5); rowY += 24;
    const rows = [];
    if (p && p.invuln > 0.05) rows.push(['shield', Math.ceil(p.invuln)]);
    if (g.freezeTimer > 0.05) rows.push(['freeze', Math.ceil(g.freezeTimer)]);
    if (g.shovelTimer > 0.05) rows.push(['shovel', Math.ceil(g.shovelTimer)]);
    rows.forEach(([kind, secs]) => { const col = kind === 'shield' ? '#67e8f9' : kind === 'freeze' ? '#fca5a5' : '#cbd5e1'; if (kind === 'shield') { ctx.fillStyle = col; rr(649, rowY - 5, 10, 8, 3); ctx.fill(); ctx.beginPath(); ctx.arc(654, rowY - 4, 4.5, Math.PI, Math.PI * 2); ctx.fill(); } else if (kind === 'freeze') { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(654, rowY, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(654, rowY); ctx.lineTo(654, rowY - 3.4); ctx.moveTo(654, rowY); ctx.lineTo(657, rowY + 1); ctx.stroke(); } else { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(654, rowY + 5); ctx.lineTo(654, rowY - 6); ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(649, rowY - 5); ctx.lineTo(659, rowY - 5); ctx.lineTo(654, rowY + 1); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#e2e8f0'; ctx.textAlign = 'left'; ctx.fillText(`${t('battle.' + kind + 'Label')} ${secs}s`, 663, rowY + 0.5); rowY += 20; });
    if (!rows.length) { ctx.fillStyle = 'rgba(148, 163, 184, 0.55)'; ctx.textAlign = 'left'; ctx.fillText(t('battle.noTimers'), 649, rowY + 2); }
  }
  function drawMiniTank(x, y, color) { ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#1e293b'; rr(-9, -6, 4, 13, 2); ctx.fill(); rr(5, -6, 4, 13, 2); ctx.fill(); ctx.fillStyle = color; rr(-5, -5, 10, 11, 3); ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-1.2, -10, 2.4, 7); ctx.restore(); }

  function drawTileBase(ch, c, r, now, g) {
    const x = GX + c * CELL, y = GY + r * CELL;
    if (ch === 'B') {
      ctx.save(); rr(x + 0.5, y + 0.5, CELL - 1, CELL - 1, 2); ctx.clip();
      const bg = ctx.createLinearGradient(0, y, 0, y + CELL); bg.addColorStop(0, '#c2410c'); bg.addColorStop(1, '#7c2d12'); ctx.fillStyle = bg; ctx.fillRect(x, y, CELL, CELL);
      ctx.strokeStyle = 'rgba(41, 18, 6, 0.55)'; ctx.lineWidth = 1.3; for (let row = 0; row < 3; row += 1) { const by = y + row * 12; ctx.beginPath(); ctx.moveTo(x, by + 12); ctx.lineTo(x + CELL, by + 12); ctx.stroke(); const off = row % 2 === 0 ? 0 : 9; for (let bx = x + off; bx < x + CELL; bx += 18) { ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + 12); ctx.stroke(); } }
      ctx.fillStyle = 'rgba(255, 237, 213, 0.22)'; ctx.fillRect(x, y, CELL, 3);
      ctx.restore(); ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)'; ctx.lineWidth = 1; rr(x + 0.5, y + 0.5, CELL - 1, CELL - 1, 2); ctx.stroke();
    } else if (ch === 'H') {
      const hp = g.hardHp[r] ? g.hardHp[r][c] : 2;
      ctx.save(); rr(x + 0.5, y + 0.5, CELL - 1, CELL - 1, 2); ctx.clip();
      const bg = ctx.createLinearGradient(0, y, 0, y + CELL); bg.addColorStop(0, hp <= 1 ? '#b91c1c' : '#9f1239'); bg.addColorStop(1, hp <= 1 ? '#7f1d1d' : '#581c3a'); ctx.fillStyle = bg; ctx.fillRect(x, y, CELL, CELL);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.6)'; ctx.lineWidth = 1.3; for (let row = 0; row < 3; row += 1) { const by = y + row * 12; ctx.beginPath(); ctx.moveTo(x, by + 12); ctx.lineTo(x + CELL, by + 12); ctx.stroke(); const off = row % 2 === 0 ? 0 : 9; for (let bx = x + off; bx < x + CELL; bx += 18) { ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + 12); ctx.stroke(); } }
      // steel corner brackets
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x + 2, y + 9); ctx.lineTo(x + 2, y + 2); ctx.lineTo(x + 9, y + 2); ctx.moveTo(x + CELL - 9, y + 2); ctx.lineTo(x + CELL - 2, y + 2); ctx.lineTo(x + CELL - 2, y + 9); ctx.moveTo(x + 2, y + CELL - 9); ctx.lineTo(x + 2, y + CELL - 2); ctx.lineTo(x + 9, y + CELL - 2); ctx.moveTo(x + CELL - 9, y + CELL - 2); ctx.lineTo(x + CELL - 2, y + CELL - 2); ctx.lineTo(x + CELL - 2, y + CELL - 9); ctx.stroke();
      if (hp <= 1) { ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x + 10, y + 4); ctx.lineTo(x + 19, y + 14); ctx.lineTo(x + 13, y + 22); ctx.lineTo(x + 24, y + 32); ctx.stroke(); ctx.fillStyle = 'rgba(254, 240, 138, 0.55)'; ctx.beginPath(); ctx.arc(x + 20, y + 17, 3.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore(); ctx.strokeStyle = 'rgba(15, 23, 42, 0.6)'; ctx.lineWidth = 1; rr(x + 0.5, y + 0.5, CELL - 1, CELL - 1, 2); ctx.stroke();
    } else if (ch === 'S') {
      const bg = ctx.createLinearGradient(x, y, x + CELL, y + CELL); bg.addColorStop(0, '#e2e8f0'); bg.addColorStop(0.45, '#94a3b8'); bg.addColorStop(1, '#475569');
      rr(x + 1, y + 1, CELL - 2, CELL - 2, 4); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)'; rr(x + 5, y + 4, CELL - 10, 3, 1.5); ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)'; ctx.lineWidth = 1.4; rr(x + 7, y + 7, CELL - 14, CELL - 14, 2); ctx.stroke();
      ctx.fillStyle = '#cbd5e1'; for (const [ox, oy] of [[6, 6], [CELL - 6, 6], [6, CELL - 6], [CELL - 6, CELL - 6]]) { ctx.beginPath(); ctx.arc(x + ox, y + oy, 1.6, 0, Math.PI * 2); ctx.fill(); }
    } else if (ch === 'W') {
      const bg = ctx.createLinearGradient(0, y, 0, y + CELL); bg.addColorStop(0, '#0c4a6e'); bg.addColorStop(0.5, '#0284c7'); bg.addColorStop(1, '#1d4ed8'); ctx.fillStyle = bg; ctx.fillRect(x, y, CELL, CELL);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.75)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      for (let k = 0; k < 3; k += 1) { const yy = y + 8 + k * 10; ctx.beginPath(); for (let i = 0; i <= 6; i += 1) { const xx = x + 3 + i * 5, wy = yy + Math.sin(now / 220 + i * 1.1 + c * 0.7 + r * 0.5 + k) * 2.2; if (i === 0) ctx.moveTo(xx, wy); else ctx.lineTo(xx, wy); } ctx.stroke(); }
      ctx.fillStyle = 'rgba(224, 242, 254, 0.35)'; ctx.fillRect(x, y, CELL, 2);
    } else if (ch === '.') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)'; ctx.beginPath(); ctx.arc(x + 10 + ((c * 7) % 14), y + 24 - ((r * 5) % 12), 1.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  function drawTreeOverlay(c, r, now, g) {
    const ch = g.tiles[r][c]; if (ch !== 'T') return;
    const x = GX + c * CELL + CELL / 2, y = GY + r * CELL + CELL / 2, sway = Math.sin(now / 900 + c + r) * 1.5;
    ctx.save(); ctx.globalAlpha = 0.94;
    const blobs = [[-9, 4, 10, '#14532d'], [9, 5, 10, '#166534'], [0, -7 + sway * 0.3, 12, '#166534'], [-7, -4 + sway * 0.3, 9, '#15803d'], [7, -3 + sway * 0.3, 9, '#15803d'], [0, 2, 10, '#16a34a']];
    blobs.forEach(([ox, oy, rad, col], i) => { const gx = x + ox, gy = y + oy; const rg = ctx.createRadialGradient(gx - 3, gy - 4, 1, gx, gy, rad); rg.addColorStop(0, '#4ade80'); rg.addColorStop(0.55, col); rg.addColorStop(1, '#052e16'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(gx, gy, rad, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = 'rgba(220, 252, 231, 0.25)'; ctx.beginPath(); ctx.arc(x - 6, y - 8, 3.2, 0, Math.PI * 2); ctx.arc(x + 8, y - 3, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawBase(now, g) {
    const b = g.base; if (!b) return; const x = b.x, y = b.y;
    ctx.save(); ctx.translate(x, y);
    if (b.alive) {
      const gl = ctx.createRadialGradient(0, 0, 4, 0, 0, 34); gl.addColorStop(0, 'rgba(253, 224, 71, 0.35)'); gl.addColorStop(1, 'rgba(253, 224, 71, 0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e293b'; rr(-16, -14, 32, 28, 7); ctx.fill(); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#334155'; rr(-12, -10, 24, 20, 5); ctx.fill();
      // golden eagle
      ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-14, -5); ctx.quadraticCurveTo(-8, -10, -2, -3); ctx.lineTo(-2, 4); ctx.quadraticCurveTo(-8, 1, -14, 5); ctx.quadraticCurveTo(-10, 1, -14, -5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(14, -5); ctx.quadraticCurveTo(8, -10, 2, -3); ctx.lineTo(2, 4); ctx.quadraticCurveTo(8, 1, 14, 5); ctx.quadraticCurveTo(10, 1, 14, -5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.ellipse(0, 2, 5, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fffbeb'; ctx.beginPath(); ctx.arc(0, -6, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.moveTo(3, -6); ctx.lineTo(8, -4); ctx.lineTo(3, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-1.4, -7, 1.1, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-7, -6); ctx.lineTo(7, 6); ctx.moveTo(7, -6); ctx.lineTo(-7, 6); ctx.stroke();
    }
    ctx.restore();
  }

  function drawPowerups(now, g) {
    const palette = { star: ['#fef08a', '#f59e0b', '#78350f'], shield: ['#a5f3fc', '#0ea5e9', '#0c4a6e'], grenade: ['#fca5a5', '#dc2626', '#7f1d1d'], shovel: ['#e2e8f0', '#64748b', '#1e293b'], clock: ['#bfdbfe', '#3b82f6', '#1e3a8a'], tank: ['#bbf7d0', '#22c55e', '#14532d'] };
    g.powerups.forEach((pu) => {
      const bob = Math.sin(now / 220 + pu.id * 1.3) * 2.5, pal = palette[pu.type] || palette.star;
      ctx.save(); ctx.translate(pu.x, pu.y + bob);
      const gl = ctx.createRadialGradient(0, 0, 3, 0, 0, 26); gl.addColorStop(0, 'rgba(255, 255, 255, 0.4)'); gl.addColorStop(1, 'rgba(255, 255, 255, 0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = pal[0]; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(0, 0, 20 + Math.sin(now / 200 + pu.id) * 1.3, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      rr(-13, -13, 26, 26, 7); const bg = ctx.createLinearGradient(0, -13, 0, 13); bg.addColorStop(0, '#1e293b'); bg.addColorStop(1, '#0f172a'); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = pal[1]; ctx.lineWidth = 2.4; ctx.stroke();
      if (pu.type === 'star') { ctx.fillStyle = pal[0]; ctx.strokeStyle = pal[1]; ctx.lineWidth = 1.4; starPath(0, 0, 9.5, 4.1, 5, -Math.PI / 2); ctx.fill(); ctx.stroke(); }
      else if (pu.type === 'shield') { ctx.fillStyle = pal[1]; ctx.strokeStyle = pal[0]; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(9, -8, 8, -1); ctx.quadraticCurveTo(6, 6, 0, 9.5); ctx.quadraticCurveTo(-6, 6, -8, -1); ctx.quadraticCurveTo(-9, -8, 0, -9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#f0f9ff'; ctx.fillRect(-1.3, -5, 2.6, 9); ctx.fillRect(-4.6, -1.6, 9.2, 2.6); }
      else if (pu.type === 'grenade') { ctx.fillStyle = '#0f172a'; ctx.strokeStyle = pal[0]; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 2, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fbbf24'; rr(-2.5, -8, 5, 4, 1.4); ctx.fill(); ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(5, -12, 3, -14); ctx.stroke(); ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(3, -14, 2.2, 0, Math.PI * 2); ctx.fill(); }
      else if (pu.type === 'shovel') { ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(4, -9); ctx.lineTo(-2, 1); ctx.stroke(); ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-7, -1); ctx.lineTo(2, -3); ctx.lineTo(1, 8); ctx.quadraticCurveTo(-4, 11, -8, 6); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      else if (pu.type === 'clock') { ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = pal[1]; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -5.5); ctx.moveTo(0, 0); ctx.lineTo(4, 2.5); ctx.stroke(); }
      else if (pu.type === 'tank') { ctx.fillStyle = pal[1]; ctx.strokeStyle = pal[0]; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-8, 1); ctx.lineTo(8, 1); ctx.lineTo(8, 7); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillRect(-1.6, -8, 3.2, 9); ctx.fillStyle = '#dcfce7'; ctx.fillRect(-2.2, 2.4, 4.4, 3.2); }
      ctx.restore();
    });
  }

  function drawTank(tank, player, now, g) {
    if (!tank || tank.state === 'gone') return;
    const angle = tank.dir === 'up' ? 0 : tank.dir === 'right' ? Math.PI / 2 : tank.dir === 'down' ? Math.PI : -Math.PI / 2;
    let cols;
    if (player) cols = { light: '#fef08a', base: '#f59e0b', dark: '#78350f', accent: '#38bdf8' };
    else {
      const type = tank.type || 'basic';
      if (type === 'fast') cols = { light: '#a5f3fc', base: '#22d3ee', dark: '#0e7490', accent: '#ecfeff' };
      else if (type === 'power') cols = { light: '#fecaca', base: '#f87171', dark: '#991b1b', accent: '#fde047' };
      else if (type === 'armor') cols = { light: '#e9d5ff', base: '#a855f7', dark: '#581c87', accent: '#f0abfc' };
      else cols = { light: '#e2e8f0', base: '#94a3b8', dark: '#475569', accent: '#f8fafc' };
      if (tank.bonus && Math.floor(now / 140) % 2 === 0) cols = { light: '#fef08a', base: '#fb7185', dark: '#9f1239', accent: '#fef9c3' };
    }
    const shielded = player ? tank.invuln > 0 : tank.spawnProtect > 0;
    ctx.save(); ctx.translate(tank.x, tank.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)'; ctx.beginPath(); ctx.ellipse(1, 3, 17, 14, 0, 0, Math.PI * 2); ctx.fill();
    if (shielded && Math.floor(now / 75) % 2 === 0) ctx.globalAlpha = 0.6;
    ctx.save(); ctx.rotate(angle);
    // treads
    for (const sx of [-1, 1]) {
      const tx = sx * 12;
      const tg = ctx.createLinearGradient(tx - 4, 0, tx + 4, 0); tg.addColorStop(0, '#334155'); tg.addColorStop(0.5, '#0f172a'); tg.addColorStop(1, '#1e293b');
      rr(tx - 4.5, -14, 9, 28, 3); ctx.fillStyle = tg; ctx.fill(); ctx.strokeStyle = '#020617'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)'; ctx.lineWidth = 1.4; for (let yy = -11; yy <= 11; yy += 4.4) { ctx.beginPath(); ctx.moveTo(tx - 3.6, yy); ctx.lineTo(tx + 3.6, yy); ctx.stroke(); }
    }
    // hull
    const hg = ctx.createLinearGradient(-9, -12, 9, 12); hg.addColorStop(0, cols.light); hg.addColorStop(0.5, cols.base); hg.addColorStop(1, cols.dark);
    rr(-9.5, -12, 19, 24, 4.5); ctx.fillStyle = hg; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)'; rr(-6.5, -10, 13, 3, 1.5); ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-6, 7.5); ctx.lineTo(6, 7.5); ctx.moveTo(-6, 9.8); ctx.lineTo(6, 9.8); ctx.stroke();
    // armor extra plating for armor tanks or player star
    if (!player && tank.maxHp >= 3) { ctx.strokeStyle = 'rgba(250, 245, 255, 0.7)'; ctx.lineWidth = 1.6; rr(-7.5, -9.5, 15, 19, 3); ctx.stroke(); }
    // turret
    const tg2 = ctx.createRadialGradient(-2.5, -2, 1, 0, 1, 9); tg2.addColorStop(0, cols.light); tg2.addColorStop(0.6, cols.base); tg2.addColorStop(1, cols.dark);
    ctx.fillStyle = tg2; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 1, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'; ctx.beginPath(); ctx.arc(-2, -1.4, 2.2, 0, Math.PI * 2); ctx.fill();
    // barrel
    ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#020617'; ctx.lineWidth = 1.5; rr(-2.6, -18, 5.2, 16, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = player ? '#fde047' : cols.accent; rr(-2.6, -18, 5.2, 4, 1.6); ctx.fill();
    if (player) { ctx.fillStyle = cols.accent; ctx.strokeStyle = '#0c4a6e'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 1, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    if (tank.hitFlash > 0) { ctx.fillStyle = `rgba(255, 255, 255, ${clamp(tank.hitFlash * 5, 0, 0.75)})`; rr(-9.5, -12, 19, 24, 4.5); ctx.fill(); }
    ctx.restore();
    // star pips for player
    if (player && tank.starLevel > 0) { for (let i = 0; i < tank.starLevel; i += 1) { ctx.fillStyle = '#fef08a'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1; starPath(-6 + i * 12, -20, 5, 2.1, 5, -Math.PI / 2); ctx.fill(); ctx.stroke(); } }
    // shield bubble
    if (shielded) {
      ctx.save(); ctx.strokeStyle = player ? 'rgba(103, 232, 249, 0.95)' : 'rgba(253, 224, 71, 0.9)'; ctx.lineWidth = 2.2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(0, 0, 21 + Math.sin(now / 130) * 1.5, now / 280, now / 280 + Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = player ? 'rgba(224, 242, 254, 0.6)' : 'rgba(254, 249, 195, 0.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, 17, -now / 350, -now / 350 + Math.PI * 1.4); ctx.stroke(); ctx.restore();
    }
    // bonus marker
    if (!player && tank.bonus) { ctx.fillStyle = '#fef08a'; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.2; starPath(0, -22, 5.5, 2.3, 5, Math.PI / 2 + now / 300); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }

  function drawBullets(now, g) {
    g.bullets.forEach((b) => {
      const col = b.owner === 'player' ? ['#fff7ed', '#fbbf24', '#f97316'] : ['#ffe4e6', '#fb7185', '#be123c'];
      ctx.save();
      const tg = ctx.createLinearGradient(b.x - b.dx * 16, b.y - b.dy * 16, b.x, b.y); tg.addColorStop(0, 'rgba(255, 255, 255, 0)'); tg.addColorStop(1, col[1]); ctx.strokeStyle = tg; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x - b.dx * 16, b.y - b.dy * 16); ctx.lineTo(b.x, b.y); ctx.stroke();
      const gl = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, 11); gl.addColorStop(0, 'rgba(255, 255, 255, 0.8)'); gl.addColorStop(0.45, col[1]); gl.addColorStop(1, 'rgba(0, 0, 0, 0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(b.x, b.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col[0]; ctx.beginPath(); ctx.arc(b.x, b.y, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = col[2]; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.restore();
    });
  }

  function drawEffects() {
    state.rings.forEach((ring) => { const a = Math.max(0, ring.life / ring.maxLife); ctx.save(); ctx.strokeStyle = ring.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 2 + (1 - a) * 5; ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius * (1.35 - a * 0.75), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; if (p.star) { ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); starPath(0, 0, p.size * 2.2, p.size, 4, 0); ctx.fill(); } else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill(); } ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.color || '#fde68a'; ctx.font = `${p.big ? '900 24px' : '900 14px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(2, 6, 18, 0.94)'; ctx.lineWidth = 4; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }

  function drawHeader(g) {
    const header = ctx.createLinearGradient(0, 0, 0, HEADER_H); header.addColorStop(0, '#111827'); header.addColorStop(0.55, '#374151'); header.addColorStop(1, '#0f172a'); ctx.fillStyle = header; ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.88)'; ctx.fillRect(0, HEADER_H - 2, W, 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fef3c7'; ctx.font = '900 21px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('battle.logo'), 24, 21);
    ctx.fillStyle = 'rgba(253, 186, 116, 0.9)'; ctx.font = '800 8px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('battle.logoSub'), 25, 42);
    ctx.textAlign = 'right'; ctx.font = '800 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillStyle = '#fde68a'; ctx.fillText(format(t('battle.headerScore'), { score: g.score }), W - 26, 13);
    ctx.fillStyle = '#fbcfe8'; ctx.fillText(format(t('battle.headerStage'), { stage: g.stage, max: g.maxStage }), W - 26, 27);
    ctx.fillStyle = '#cbd5e1'; ctx.fillText(format(t('battle.headerLives'), { lives: g.lives }), W - 26, 41);
    const total = g.def.queue.length, left = (total - g.spawnedCount) + g.enemies.length, destroyed = total - left, ratio = clamp(total ? destroyed / total : 0, 0, 1);
    const bx = 230, bw = W - 176 - bx, by = 40, bh = 9;
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(253, 186, 116, 0.9)'; ctx.font = '800 9px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(format(t('battle.headerGoal'), { stage: g.stage, left, total }), bx, 29);
    rr(bx, by, bw, bh, 4.5); ctx.fillStyle = 'rgba(226, 232, 240, 0.15)'; ctx.fill();
    if (ratio > 0) { rr(bx, by, Math.max(5, bw * ratio), bh, 4.5); const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, '#fb7185'); pg.addColorStop(0.55, '#fbbf24'); pg.addColorStop(1, '#34d399'); ctx.fillStyle = pg; ctx.fill(); }
    drawMiniTank(bx + bw + 16, by + bh / 2, '#f87171');
  }

  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; }
    const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 230);
    const width = 580, height = 86, x = (W - width) / 2, y = 268;
    rr(x, y, width, height, 16); ctx.fillStyle = 'rgba(12, 18, 32, 0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(251, 191, 36, 0.92)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.font = '900 24px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(state.banner.title, W / 2, y + 32);
    ctx.fillStyle = 'rgba(253, 186, 116, 0.95)'; ctx.font = '800 12px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function drawFlash() { const now = performance.now(); if (now >= state.flashUntil) return; ctx.save(); ctx.globalAlpha = Math.min(0.55, (state.flashUntil - now) / 320); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HEADER_H, W, H - HEADER_H); ctx.restore(); }

  function draw() {
    const now = performance.now(), g = state.game;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 240) * 5; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawBackdrop(now, g);
    if (g.tiles) for (let r = 0; r < ROWS; r += 1) for (let c = 0; c < COLS; c += 1) drawTileBase(g.tiles[r][c], c, r, now, g);
    drawBase(now, g); drawPowerups(now, g);
    if (g.enemies) g.enemies.forEach((e) => drawTank(e, false, now, g));
    if (g.player) drawTank(g.player, true, now, g);
    drawBullets(now, g);
    for (let r = 0; r < ROWS; r += 1) for (let c = 0; c < COLS; c += 1) drawTreeOverlay(c, r, now, g);
    drawEffects();
    ctx.restore(); drawHeader(g); drawBanner(); drawFlash();
  }

  function enemiesLeft(g) { return (g.def.queue.length - g.spawnedCount) + g.enemies.length; }
  function statusMessage() {
    const g = state.game;
    if (g.phase === 'ready') return t('battle.readyStatus');
    if (g.phase === 'won') return t('battle.wonStatus');
    if (g.phase === 'lost') return g.reason === 'base' ? t('battle.lostBaseStatus') : t('battle.lostLivesStatus');
    return format(t('battle.playingStatus'), { stage: g.stage, max: g.maxStage, name: roomName(g), left: enemiesLeft(g), lives: g.lives });
  }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function upgradeText(g) {
    const p = g.player; if (!p) return '—'; const parts = [format(t('battle.starLabel'), { level: p.starLevel })];
    if (p.invuln > 0.05) parts.push(`${t('battle.shieldLabel')} ${Math.ceil(p.invuln)}s`); if (g.freezeTimer > 0.05) parts.push(`${t('battle.freezeLabel')} ${Math.ceil(g.freezeTimer)}s`); if (g.shovelTimer > 0.05) parts.push(`${t('battle.shovelLabel')} ${Math.ceil(g.shovelTimer)}s`);
    return parts.join(' · ');
  }
  function renderStats() {
    const g = state.game;
    scoreEl.textContent = String(g.score); livesEl.textContent = String(g.lives); stageEl.textContent = `${g.stage} / ${g.maxStage}`; killsEl.textContent = String(g.kills); roomEl.textContent = roomName(g); baseEl.textContent = g.base && g.base.alive ? t('battle.baseSafe') : t('battle.baseLostLabel'); upgradeEl.textContent = upgradeText(g);
    bestEl.textContent = state.best === null ? t('battle.bestNone') : format(t('battle.bestLine'), { best: state.best });
  }
  function updateButtonStates() {
    const g = state.game, playing = g.phase === 'playing', dirs = activeDirSet();
    [dirButtons.up, dirButtons.down, dirButtons.left, dirButtons.right, fireButton].forEach((b) => { if (b) b.disabled = !playing; });
    Object.keys(dirButtons).forEach((key) => { if (dirButtons[key]) dirButtons[key].classList.toggle('is-active', dirs.has(key)); });
    if (fireButton) fireButton.classList.toggle('is-active', fireActive());
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', length = state.game.log.length;
    if (state.logLang === lang && state.logLength === length) return;
    state.logLang = lang; state.logLength = length; logEl.innerHTML = '';
    if (!length) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('battle.logReady'); logEl.appendChild(p); return; }
    state.game.log.slice(-5).forEach((entry) => { const p = document.createElement('p'); p.className = `lock-line is-${entry.kind || 'narration'}`; p.textContent = format(t(entry.key), entry.values || {}); logEl.appendChild(p); });
    logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game;
    if (g.phase === 'playing') { journeyTitle.textContent = t('battle.readyTitle'); journeyText.textContent = t('battle.readyText'); journeyNext.textContent = t('battle.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden');
    if (g.phase === 'ready') { journeyTitle.textContent = t('battle.readyTitle'); journeyText.textContent = t('battle.readyText'); journeyNext.textContent = t('battle.startRun'); }
    else if (g.phase === 'won') { journeyTitle.textContent = t('battle.wonTitle'); journeyText.textContent = format(t('battle.wonText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('battle.playAgain'); }
    else { journeyTitle.textContent = g.reason === 'base' ? t('battle.lostBaseTitle') : t('battle.lostLivesTitle'); journeyText.textContent = format(t('battle.lostText'), { score: g.score, best: state.best === null ? '—' : state.best }); journeyNext.textContent = t('battle.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true });
    state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); updateButtonStates(); renderLog(); renderJourney(); draw(); }

  function burst(x, y, color, count, speed, opts) { const o = opts || {}; for (let i = 0; i < count; i += 1) { const a = Math.random() * Math.PI * 2, v = (speed || 110) * (0.35 + Math.random()); state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift === undefined ? 25 : o.lift), life: (o.life || 0.7) * (0.5 + Math.random() * 0.6), maxLife: o.life || 0.7, color, size: (o.size || 2.6) * (0.6 + Math.random()), star: !!o.star, rot: Math.random() * Math.PI }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 100, W - 100), y: clamp(y, HEADER_H + 28, H - 28), text, color: color || '#fde68a', life: life || 1, maxLife: life || 1, big: !!big }); }
  function ring(x, y, color, maxLife) { state.rings.push({ x, y, color, life: maxLife || 0.5, maxLife: maxLife || 0.5, radius: 16 }); }
  function effects(dt) {
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; p.rot += dt * 4; p.life -= dt; }); state.particles = state.particles.filter((p) => p.life > 0);
    state.rings.forEach((r) => { r.radius += 170 * dt; r.life -= dt; }); state.rings = state.rings.filter((r) => r.life > 0);
    state.popups.forEach((p) => { p.y -= 26 * dt; p.life -= dt; }); state.popups = state.popups.filter((p) => p.life > 0);
  }
  const PU_COLORS = { star: '#fde047', shield: '#67e8f9', grenade: '#fb7185', shovel: '#cbd5e1', clock: '#93c5fd', tank: '#86efac' };
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((event) => {
      if (event.type === 'shoot') { const col = event.owner === 'player' ? '#fde047' : '#fb7185'; burst(event.x + DIRS[event.dir].dx * 4, event.y + DIRS[event.dir].dy * 4, col, 4, 75, { lift: 6, size: 2 }); }
      else if (event.type === 'spark') { burst(event.x, event.y, event.base ? '#fde68a' : '#e2e8f0', 7, 120, { lift: 14, size: 2.2 }); ring(event.x, event.y, event.base ? 'rgba(253, 224, 71, ALPHA)' : 'rgba(226, 232, 240, ALPHA)', 0.28); }
      else if (event.type === 'brickHit') { burst(event.x, event.y, '#fdba74', 8, 115, { lift: 14, size: 2.2 }); ring(event.x, event.y, 'rgba(253, 186, 116, ALPHA)', 0.25); }
      else if (event.type === 'brickBreak') { burst(event.x, event.y, '#fb923c', 14, 165, { lift: 22, size: 2.6 }); burst(event.x, event.y, '#fde68a', 7, 120, { lift: 14, size: 2.2 }); ring(event.x, event.y, event.baseWall ? 'rgba(251, 113, 133, ALPHA)' : 'rgba(253, 186, 116, ALPHA)', 0.4); state.shakeUntil = Math.max(state.shakeUntil, now + 80); }
      else if (event.type === 'steelBreak') { burst(event.x, event.y, '#cbd5e1', 16, 185, { lift: 24, size: 2.6 }); burst(event.x, event.y, '#67e8f9', 8, 130, { lift: 18, size: 2.2 }); ring(event.x, event.y, 'rgba(103, 232, 249, ALPHA)', 0.45); popup(event.x, event.y - 20, t('battle.steelPopup'), '#bae6fd', false, 1.0); state.shakeUntil = Math.max(state.shakeUntil, now + 120); }
      else if (event.type === 'enemySpawn') { ring(event.x, event.y, 'rgba(251, 113, 133, ALPHA)', 0.55); burst(event.x, event.y, '#fda4af', 10, 110, { lift: 15, size: 2.2 }); }
      else if (event.type === 'enemyHit') { burst(event.x, event.y, '#e2e8f0', 8, 135, { lift: 16, size: 2.3 }); ring(event.x, event.y, 'rgba(226, 232, 240, ALPHA)', 0.3); }
      else if (event.type === 'enemyKilled') { burst(event.x, event.y, '#fde047', 22, 220, { lift: 30, size: 2.9, star: true }); burst(event.x, event.y, '#fb923c', 18, 175, { lift: 24, size: 2.6 }); if (event.enemyType === 'armor') burst(event.x, event.y, '#d8b4fe', 10, 150, { lift: 20, size: 2.4 }); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.55); popup(event.x, event.y - 28, format(t('battle.killPopup'), { points: event.points }), '#fef08a', false, 0.95); state.shakeUntil = Math.max(state.shakeUntil, now + 180); state.flashUntil = Math.max(state.flashUntil, now + 70); state.flashColor = 'rgba(254, 240, 138, 0.15)'; }
      else if (event.type === 'powerupDrop') { ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.6); popup(event.x, event.y - 42, t('battle.powerupDropPopup'), '#fef08a', false, 1.0); }
      else if (event.type === 'powerup') { const name = t('battle.powerup.' + event.kind); const col = PU_COLORS[event.kind] || '#fde047'; burst(event.x, event.y, col, 24, 200, { lift: 34, size: 2.8, star: true }); burst(event.x, event.y, '#fffbeb', 12, 150, { lift: 26, size: 2.4, star: true }); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.55); popup(W / 2, 240, format(t('battle.powerupPopup'), { name, points: event.points }), col, true, 1.15); state.flashUntil = now + 120; state.flashColor = 'rgba(134, 239, 172, 0.18)'; }
      else if (event.type === 'bulletClash') { burst(event.x, event.y, '#fef3c7', 10, 140, { lift: 18, size: 2.2 }); ring(event.x, event.y, 'rgba(254, 243, 199, ALPHA)', 0.3); }
      else if (event.type === 'hit') {
        const hx = event.x === undefined ? g.player.x : event.x, hy = event.y === undefined ? g.player.y : event.y;
        burst(hx, hy, '#fb7185', 24, 210); burst(hx, hy, '#fde68a', 10, 150); ring(hx, hy, 'rgba(251, 113, 133, ALPHA)', 0.55); popup(W / 2, 300, t('battle.hitPopup'), '#fecaca', true, 1.05);
        state.flashUntil = now + 240; state.flashColor = 'rgba(251, 113, 133, 0.24)'; state.shakeUntil = now + 300; clearInputState();
      }
      else if (event.type === 'respawn') { burst(event.x, event.y, '#bae6fd', 12, 100, { lift: 12 }); ring(event.x, event.y, 'rgba(147, 197, 253, ALPHA)', 0.6); }
      else if (event.type === 'baseHit') { burst(event.x, event.y, '#fde047', 30, 240, { lift: 34, size: 3 }); burst(event.x, event.y, '#fb923c', 24, 200, { lift: 26, size: 2.8 }); burst(event.x, event.y, '#ef4444', 16, 160, { lift: 18, size: 2.6 }); ring(event.x, event.y, 'rgba(253, 224, 71, ALPHA)', 0.7); popup(W / 2, 300, t('battle.basePopup'), '#fecaca', true, 1.2); state.flashUntil = now + 280; state.flashColor = 'rgba(251, 113, 133, 0.3)'; state.shakeUntil = now + 520; }
      else if (event.type === 'shovelEnd') { for (const q of RING) ring(GX + q.c * CELL + CELL / 2, GY + q.r * CELL + CELL / 2, 'rgba(203, 213, 225, ALPHA)', 0.35); }
      else if (event.type === 'stageClear') { burst(W / 2, 300, '#fde047', 32, 240, { star: true, size: 2.9 }); burst(W / 2, 300, '#fb923c', 18, 190, { star: true, size: 2.5 }); popup(W / 2, 200, format(t('battle.stageClearPopup'), { stage: event.stage, bonus: event.bonus }), '#fef08a', true, 1.3); clearInputState(); }
      else if (event.type === 'stageStart') { state.banner = { title: format(t('battle.stageBanner'), { stage: event.stage, name: roomName(g) }), sub: format(t('battle.stageBannerSub'), { enemies: g.def.queue.length }), until: now + 1550 }; state.logLang = null; state.logLength = -1; renderLog(); clearInputState(); }
      else if (event.type === 'matchEnd') {
        clearInputState(); syncBest();
        if (event.won) { burst(W / 2, 300, '#fde047', 50, 260, { star: true, size: 2.9 }); burst(W / 2, 300, '#fb923c', 28, 210, { star: true, size: 2.6 }); state.banner = { title: t('battle.wonBanner'), sub: format(t('battle.wonBannerSub'), { bonus: event.bonus }), until: now + 2000 }; }
        else { burst(W / 2, 300, '#fb7185', 36, 240, { star: true, size: 2.8 }); burst(W / 2, 300, '#fde047', 20, 190, { star: true, size: 2.4 }); state.banner = { title: t('battle.lostBanner'), sub: format(t('battle.lostBannerSub'), { score: event.score }), until: now + 1700 }; }
        renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40);
      }
    });
  }

  function clearInputState() { heldDirs.length = 0; pointerDirs.clear(); laserKeys.clear(); pointerFiring.clear(); pulseFireUntil = 0; state.accumulator = 0; if (state.game && state.game.phase === 'playing') { Core.setMove(state.game, null); } }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now;
    const g = state.game;
    if (g.phase === 'playing') {
      Core.setMove(g, activeDir());
      if (fireActive()) Core.fire(g);
      state.accumulator += delta; let steps = 0;
      while (state.accumulator >= FIXED_STEP && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, FIXED_STEP); if (ev.length) handleEvents(ev); state.accumulator -= FIXED_STEP; steps += 1; }
      if (steps >= 12 || state.game.phase !== 'playing') state.accumulator = 0;
      updateButtonStates();
    } else state.accumulator = 0;
    state.hudTimer += delta;
    if (state.hudTimer >= 0.06) { state.hudTimer = 0; renderStatus(); renderStats(); updateButtonStates(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInputState();
    state.game = Core.create(); Core.start(state.game);
    state.lastPhase = 'playing'; state.accumulator = 0; state.hudTimer = 0; state.lastTime = performance.now();
    state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0;
    state.banner = { title: t('battle.bannerTitle'), sub: t('battle.bannerSub'), until: performance.now() + 1450 };
    state.logLang = null; state.logLength = -1; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const raw = event.key, key = keyName(raw);
    if (key === 'r') { event.preventDefault(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    const dir = dirFromKey(raw);
    if (dir) { event.preventDefault(); const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); heldDirs.push(dir); return; }
    if (isFireKey(raw)) { event.preventDefault(); laserKeys.add(key === ' ' ? 'Space' : key); }
  });
  document.addEventListener('keyup', (event) => { const raw = event.key, key = keyName(raw); const dir = dirFromKey(raw); if (dir) { const i = heldDirs.lastIndexOf(dir); if (i >= 0) heldDirs.splice(i, 1); } if (isFireKey(raw)) laserKeys.delete(key === ' ' ? 'Space' : key); updateButtonStates(); });
  window.addEventListener('blur', () => { clearInputState(); updateButtonStates(); });
  function bindDirButton(btn, dir) {
    if (!btn) return;
    btn.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerDirs.set(event.pointerId, dir); canvas.focus({ preventScroll: true }); updateButtonStates(); });
    const release = (event) => { if (pointerDirs.delete(event.pointerId)) updateButtonStates(); };
    btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('lostpointercapture', release);
  }
  Object.keys(dirButtons).forEach((key) => bindDirButton(dirButtons[key], key));
  if (fireButton) {
    fireButton.addEventListener('pointerdown', (event) => { event.preventDefault(); state.lastPointerAt = performance.now(); try { fireButton.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; pointerFiring.add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtonStates(); });
    const release = (event) => { if (pointerFiring.delete(event.pointerId)) updateButtonStates(); };
    fireButton.addEventListener('pointerup', release); fireButton.addEventListener('pointercancel', release); fireButton.addEventListener('lostpointercapture', release);
    fireButton.addEventListener('click', (event) => { if (event.detail === 0 && performance.now() - state.lastPointerAt > 450 && state.game.phase === 'playing') { pulseFireUntil = performance.now() + 280; updateButtonStates(); } });
  }
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logLang = null; state.logLength = -1; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.BattleGame = { getState: () => state.game, getBest: () => state.best };
})();
