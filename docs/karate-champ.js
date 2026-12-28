(function () {
  const Core = window.KarateChampCore; if (!Core) return;
  const canvas = document.getElementById('karatechamp-canvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d'), $ = (id) => document.getElementById(id);
  const journey = $('karatechamp-journey'), journeyTitle = $('karatechamp-journey-title'), journeyText = $('karatechamp-journey-text'), journeyNext = $('karatechamp-journey-next');
  const logEl = $('karatechamp-log'), statusDot = $('karatechamp-status-dot'), statusText = $('karatechamp-status-text');
  const scoreEl = $('karatechamp-score'), youEl = $('karatechamp-you'), rivalEl = $('karatechamp-rival'), targetEl = $('karatechamp-target');
  const guardEl = $('karatechamp-guard-status'), distanceEl = $('karatechamp-distance-status'), lastEl = $('karatechamp-last-status'), bestEl = $('karatechamp-best');
  const btnLeft = $('karatechamp-btn-left'), btnRight = $('karatechamp-btn-right'), hpBtn = $('karatechamp-hp'), lpBtn = $('karatechamp-lp'), hkBtn = $('karatechamp-hk'), lkBtn = $('karatechamp-lk'), newButton = $('karatechamp-new');
  const W = Core.W, H = Core.H, HH = Core.HH, FLOOR_Y = Core.FLOOR_Y, TAU = Math.PI * 2, DT = 1 / 60, KEY = 'wlmg-karate-champ-best';
  const state = { game: Core.create(), best: loadBest(), dpr: 1, lastPhase: null, lastTime: performance.now(), acc: 0, hud: 0, particles: [], popups: [], rings: [], banner: null, flashUntil: 0, flashColor: 'rgba(255,255,255,0.22)', shakeUntil: 0, logSig: null, attackFlash: { kind: null, until: 0 } };
  const keysDown = new Set(), ptrLeft = new Set(), ptrRight = new Set(), ptrAtk = { hp: new Set(), lp: new Set(), hk: new Set(), lk: new Set() };
  const ATK_KEY = { hp: 'hp', lp: 'lp', hk: 'hk', lk: 'lk' };
  function t(k) { return window.I18N ? window.I18N.t(k) : k; }
  function format(tmpl, vals) { return tmpl.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vals, k) ? vals[k] : m); }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function localizeLog(values) { const v = Object.assign({}, values || {}); if (v.height) v.height = t('karatechamp.height' + cap(v.height)); if (v.move) v.move = t('karatechamp.move' + cap(v.move)); return v; }
  function loadBest() { try { const v = Number.parseInt(localStorage.getItem(KEY), 10); return Number.isFinite(v) && v > 0 ? v : null; } catch (e) { return null; } }
  function saveBest() { try { localStorage.setItem(KEY, String(state.best)); } catch (e) {} }
  function syncBest(value) { if (value > 0 && (state.best === null || value > state.best)) { state.best = value; saveBest(); } }
  function keyName(raw) { return raw.length === 1 ? raw.toLowerCase() : raw; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function setupCanvas() { const dpr = Math.min(2, window.devicePixelRatio || 1); state.dpr = dpr; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function active(token) { if (token === 'left') return keysDown.has('a') || keysDown.has('ArrowLeft') || ptrLeft.size > 0; if (token === 'right') return keysDown.has('d') || keysDown.has('ArrowRight') || ptrRight.size > 0; if (token === 'high') return keysDown.has('w') || keysDown.has('ArrowUp'); if (token === 'low') return keysDown.has('s') || keysDown.has('ArrowDown'); return false; }

  function drawBackdrop(now, c) {
    const wall = ctx.createLinearGradient(0, HH, 0, 360); wall.addColorStop(0, '#f4ddb0'); wall.addColorStop(1, '#e2bc82'); ctx.fillStyle = wall; ctx.fillRect(0, HH, W, 360 - HH);
    // sun circle and kanji banner
    ctx.save(); const sg = ctx.createRadialGradient(360, 190, 8, 360, 190, 76); sg.addColorStop(0, '#ffb86b'); sg.addColorStop(0.55, '#e0483e'); sg.addColorStop(1, 'rgba(180, 35, 35, 0.05)'); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(360, 190, 76, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(180, 35, 35, 0.45)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(360, 190, 86, 0, TAU); ctx.stroke(); ctx.fillStyle = '#7f1d1d'; ctx.font = '900 30px "Noto Sans CJK SC", "Microsoft YaHei", "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('空手', 360, 188); ctx.restore();
    // shoji screens left/right
    for (const sx of [40, 510]) { ctx.save(); rr(sx, 98, 170, 224, 4); ctx.fillStyle = '#fbf3df'; ctx.fill(); ctx.strokeStyle = '#5b3116'; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = 'rgba(91, 49, 22, 0.55)'; ctx.lineWidth = 2.5; for (let i = 1; i < 4; i += 1) { ctx.beginPath(); ctx.moveTo(sx + i * 42.5, 100); ctx.lineTo(sx + i * 42.5, 320); ctx.stroke(); } for (let j = 1; j < 4; j += 1) { ctx.beginPath(); ctx.moveTo(sx + 2, 98 + j * 56); ctx.lineTo(sx + 168, 98 + j * 56); ctx.stroke(); } ctx.restore(); }
    // top wooden beam and pillars
    const beam = ctx.createLinearGradient(0, HH, 0, HH + 22); beam.addColorStop(0, '#6b3418'); beam.addColorStop(1, '#3f1d0c'); ctx.fillStyle = beam; ctx.fillRect(0, HH, W, 22); ctx.fillStyle = 'rgba(253, 230, 138, 0.35)'; ctx.fillRect(0, HH + 20, W, 2);
    for (const px of [16, W - 38]) { const pg = ctx.createLinearGradient(px, 0, px + 22, 0); pg.addColorStop(0, '#4a220e'); pg.addColorStop(0.5, '#8b4a24'); pg.addColorStop(1, '#44200d'); ctx.fillStyle = pg; ctx.fillRect(px, HH, 22, 360 - HH); ctx.fillStyle = 'rgba(253, 230, 138, 0.25)'; ctx.fillRect(px + 4, HH, 3, 360 - HH); }
    // hanging lanterns
    for (const [lx, col, sway] of [[118, '#ef4444', 1], [602, '#f97316', -1]]) { const sw = Math.sin(now / 900 + sway) * 3; ctx.save(); ctx.translate(lx, HH + 22); ctx.rotate(sw * 0.012); ctx.strokeStyle = '#3f1d0c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 44); ctx.stroke(); const lg = ctx.createLinearGradient(-20, 0, 20, 0); lg.addColorStop(0, '#7f1d1d'); lg.addColorStop(0.5, col); lg.addColorStop(1, '#7f1d1d'); ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(0, 76, 21 + sw * 0.8, 30, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 76, 14, 23, 0, 0, TAU); ctx.stroke(); ctx.fillStyle = '#fbbf24'; ctx.fillRect(-9, 44, 18, 5); ctx.fillRect(-9, 103, 18, 5); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 108); ctx.lineTo(-3 + sw, 126); ctx.moveTo(0, 108); ctx.lineTo(3 + sw, 124); ctx.stroke(); ctx.restore(); }
    // wooden floor
    const fl = ctx.createLinearGradient(0, 340, 0, H); fl.addColorStop(0, '#c88d4e'); fl.addColorStop(0.35, '#d39a59'); fl.addColorStop(1, '#a66a34'); ctx.fillStyle = fl; ctx.fillRect(0, 340, W, H - 340); ctx.fillStyle = 'rgba(63, 29, 12, 0.55)'; ctx.fillRect(0, 338, W, 5);
    ctx.save(); ctx.strokeStyle = 'rgba(80, 42, 18, 0.38)'; ctx.lineWidth = 2; for (let i = 0; i <= 10; i += 1) { const xTop = 140 + i * 48, xBot = -120 + i * 96; ctx.beginPath(); ctx.moveTo(xTop, 343); ctx.lineTo(xBot, H); ctx.stroke(); } ctx.strokeStyle = 'rgba(63, 29, 12, 0.25)'; ctx.lineWidth = 1.5; for (let i = 0; i < 7; i += 1) { const y = 356 + i * i * 7 + i * 18; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } ctx.restore();
    // arena boundary ellipse on the floor
    ctx.save(); ctx.strokeStyle = 'rgba(127, 29, 29, 0.65)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(W / 2, 490, 326, 86, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = 'rgba(254, 243, 199, 0.65)'; ctx.lineWidth = 2.5; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.ellipse(W / 2, 490, 306, 76, 0, 0, TAU); ctx.stroke(); ctx.restore();
    void c;
  }
  function limb(points, outer, inner, width) { ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = outer; ctx.lineWidth = width + 4; ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]); for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]); ctx.stroke(); ctx.strokeStyle = inner; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]); for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]); ctx.stroke(); ctx.restore(); }
  function fighterJoints(isPlayer, c, now) {
    const att = isPlayer ? c.player.attack : c.rival.attack; const guard = !isPlayer ? (c.rival.state === 'idle' ? c.rival.guard : 'open') : 'none';
    const recoil = c.roundDelay > 0 && ((isPlayer && c.lastAction === 'taken') || (!isPlayer && c.lastAction === 'hit'));
    const bob = Math.sin(now / 430 + (isPlayer ? 0 : 1.6)) * 1.6;
    let crouch = guard === 'low' ? 12 : 0, lean = guard === 'low' ? 8 : guard === 'high' ? 2 : 4;
    let hipY = -54 + crouch + bob, hipX = 0, torsoLean = lean, backFoot = [-25, 0], frontFoot = [25, 0], backKnee = [-15, hipY + 28], frontKnee = [15, hipY + 28];
    let guardArmF = guard === 'low' ? 'low' : 'high';
    let pf = null, pb = null; // punch front/back hands
    let kick = null; // {knee, foot}
    let armFront, armBack;
    if (att) {
      const def = Core.ATTACKS[att.kind], high = def.height === 'high', prog = att.phase === 'windup' ? Math.min(1, att.timer / att.windup) : 1;
      if (def.type === 'punch') {
        const targetY = -hipY - 54 - 6 + (high ? 2 : 40) + hipY; // relative to hip base: shoulderY - 4 (high) or +36 (low)
        const shY = hipY - 52, yy = high ? shY - 2 : shY + 34;
        let ext; if (att.phase === 'windup') ext = -0.25 * prog; else if (att.phase === 'active') ext = 1; else ext = Math.max(0, 1 - (att.timer - att.windup - att.active) / Math.max(0.01, att.total - att.windup - att.active) * 0.8);
        torsoLean = lean + 8 * Math.max(0, ext); armFront = [[torsoLean, shY], [torsoLean + 10 + 26 * Math.max(0, ext), yy - 2], [torsoLean + 24 + 48 * ext, yy]]; armBack = [[torsoLean - 4, shY], [torsoLean - 16, shY + 20], [torsoLean - 4, shY + 34]]; void targetY;
      } else {
        torsoLean = lean - 10 * (att.phase === 'windup' ? prog * 0.5 : 1); const shY = hipY - 52; const kickY = high ? shY - 4 : -38;
        armFront = [[torsoLean, shY], [torsoLean + 10, shY + 16], [torsoLean + 26, shY + 4]]; armBack = [[torsoLean - 4, shY], [torsoLean - 18, shY + 10], [torsoLean - 26, shY - 8]];
        backFoot = [-16, 0]; backKnee = [torsoLean - 12, hipY + 28];
        if (att.phase === 'windup') { kick = { knee: [torsoLean + 12, hipY - 8], foot: [torsoLean - 6, hipY + 12] }; } else if (att.phase === 'active') { kick = { knee: [torsoLean + 34, kickY + 6], foot: [torsoLean + 76, kickY] }; } else { const back = Math.min(1, (att.timer - att.windup - att.active) / Math.max(0.01, att.total - att.windup - att.active)); kick = { knee: [torsoLean + 12 + 18 * (1 - back), hipY - 6 + 12 * back], foot: [torsoLean + 26 + 48 * (1 - back), kickY + 34 * back] }; }
      }
    }
    if (!armFront) {
      const shY = hipY - 52;
      if (guardArmF === 'high') { armFront = [[torsoLean, shY], [torsoLean + 8, shY - 10], [torsoLean + 26, shY - 40]]; armBack = [[torsoLean - 4, shY], [torsoLean - 16, shY + 18], [torsoLean - 4, shY + 32]]; }
      else { armFront = [[torsoLean, shY], [torsoLean + 12, shY + 16], [torsoLean + 28, shY + 30]]; armBack = [[torsoLean - 4, shY], [torsoLean - 14, shY + 22], [torsoLean + 2, shY + 36]]; }
    }
    if (recoil) { torsoLean -= 14; hipX -= 6; armFront = [[torsoLean, hipY - 52], [torsoLean - 6, hipY - 34], [torsoLean - 14, hipY - 52]]; armBack = [[torsoLean - 4, hipY - 52], [torsoLean - 22, hipY - 36], [torsoLean - 28, hipY - 18]]; backFoot = [-30, 0]; frontFoot = [16, 0]; kick = null; }
    const shY = hipY - 52; const shoulder = [torsoLean, shY]; const head = [torsoLean + 7 + (recoil ? -6 : 0), shY - 22];
    return { hip: [hipX, hipY], torsoLean, shoulder, head, armFront, armBack, backFoot, backKnee, frontFoot, frontKnee, kick, guard, recoil, att };
  }
  function drawFighter(c, isPlayer, now) {
    const sk = isPlayer ? c.player : c.rival, dir = isPlayer ? 1 : -1, J = fighterJoints(isPlayer, c, now);
    const col = isPlayer ? '#0ea5e9' : '#ef4444', dark = isPlayer ? '#075985' : '#991b1b', light = isPlayer ? '#e0f2fe' : '#fee2e2', gi = isPlayer ? '#f8f5ec' : '#f2e7dc', giDark = '#3f2a1a', skin = isPlayer ? '#f2c18a' : '#dfa06f', hair = '#1f2937';
    ctx.save(); ctx.translate(sk.x, FLOOR_Y);
    ctx.fillStyle = 'rgba(30, 16, 8, 0.3)'; ctx.beginPath(); ctx.ellipse(0, 4, 32, 10, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.scale(dir, 1);
    // back leg
    limb([J.hip, J.backKnee, J.backFoot], giDark, isPlayer ? '#d9d2c3' : '#d6c8b8', 15); ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.ellipse(J.backFoot[0] + 6, J.backFoot[1] + 1, 13, 5, 0, 0, TAU); ctx.fill();
    // back arm
    limb(J.armBack, giDark, gi, 11); ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(J.armBack[2][0], J.armBack[2][1], 6.5, 0, TAU); ctx.fill(); ctx.strokeStyle = giDark; ctx.lineWidth = 1.4; ctx.stroke();
    // torso
    const hip = J.hip, sh = J.shoulder; ctx.save(); ctx.fillStyle = gi; ctx.strokeStyle = giDark; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sh[0] - 15, sh[1] - 3); ctx.quadraticCurveTo(sh[0], sh[1] - 12, sh[0] + 15, sh[1] - 3); ctx.lineTo(hip[0] + 17, hip[1] + 2); ctx.quadraticCurveTo(hip[0], hip[1] + 10, hip[0] - 17, hip[1] + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    // gi lapels and belt
    ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(sh[0] - 8, sh[1] - 4); ctx.lineTo(hip[0] + 2, hip[1] - 8); ctx.moveTo(sh[0] + 8, sh[1] - 4); ctx.lineTo(hip[0] + 10, hip[1] - 14); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(hip[0] - 17, hip[1] - 4); ctx.lineTo(hip[0] + 18, hip[1] - 6); ctx.stroke(); ctx.strokeStyle = light; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hip[0] - 15, hip[1] - 5); ctx.lineTo(hip[0] + 14, hip[1] - 7); ctx.stroke(); ctx.restore();
    // front leg or kick
    if (J.kick) { limb([J.hip, J.kick.knee, J.kick.foot], giDark, isPlayer ? '#e4ded0' : '#ded0c0', 16); ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.ellipse(J.kick.foot[0] + 7, J.kick.foot[1], 14, 6, 0.08, 0, TAU); ctx.fill(); }
    else { limb([J.hip, J.frontKnee, J.frontFoot], giDark, isPlayer ? '#e4ded0' : '#ded0c0', 16); ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.ellipse(J.frontFoot[0] + 6, J.frontFoot[1] + 1, 14, 5.5, 0, 0, TAU); ctx.fill(); }
    // head
    const hd = J.head; ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hd[0], hd[1], 14.5, 0, TAU); ctx.fill(); ctx.strokeStyle = giDark; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(hd[0] - 1, hd[1] - 3, 14.3, Math.PI * 0.95, Math.PI * 1.95); ctx.quadraticCurveTo(hd[0] + 6, hd[1] - 12, hd[0] + 12, hd[1] - 4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(hd[0] + 7, hd[1] + 1, 3.4, 2.2, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(hd[0] + 8, hd[1] + 1, 1.6, 0, TAU); ctx.fill(); ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hd[0] + 3, hd[1] - 4); ctx.lineTo(hd[0] + 11, hd[1] - 3); ctx.stroke();
    // headband with trailing tails
    ctx.strokeStyle = col; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(hd[0] - 13, hd[1] - 7); ctx.lineTo(hd[0] + 12, hd[1] - 8); ctx.stroke(); const wave = Math.sin(now / 130 + (isPlayer ? 0 : 1.2)) * 4; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hd[0] - 13, hd[1] - 7); ctx.quadraticCurveTo(hd[0] - 24, hd[1] - 12 + wave, hd[0] - 34, hd[1] - 4 - wave); ctx.stroke(); ctx.beginPath(); ctx.moveTo(hd[0] - 13, hd[1] - 7); ctx.quadraticCurveTo(hd[0] - 22, hd[1] + 2 - wave, hd[0] - 30, hd[1] + 8 + wave); ctx.stroke();
    // front arm / striking arc
    limb(J.armFront, giDark, gi, 12); ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(J.armFront[2][0], J.armFront[2][1], 7, 0, TAU); ctx.fill(); ctx.strokeStyle = giDark; ctx.lineWidth = 1.5; ctx.stroke(); if (isPlayer) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(J.armFront[2][0], J.armFront[2][1], 3.5, 0, TAU); ctx.fill(); }
    // active strike arc
    if (J.att && J.att.phase === 'active') { const def = Core.ATTACKS[J.att.kind]; const high = def.height === 'high'; const ax = J.att.type === 'punch' ? J.armFront[2][0] + 8 : J.kick.foot[0] + 6, ay = J.att.type === 'punch' ? J.armFront[2][1] : J.kick.foot[1]; ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha = 0.8; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(ax - 18, ay, high ? 22 : 18, -1.0, 0.9); ctx.stroke(); ctx.strokeStyle = '#fff7ed'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ax - 18, ay, high ? 28 : 24, -0.8, 0.7); ctx.stroke(); ctx.restore(); }
    ctx.restore(); ctx.restore();
  }
  function drawGuardTag(c) {
    const r = c.rival, open = r.state !== 'idle'; const key = open ? 'karatechamp.guardTagOpen' : r.guard === 'high' ? 'karatechamp.guardTagHigh' : 'karatechamp.guardTagLow'; const txt = t(key), bg = open ? '#92400e' : r.guard === 'high' ? '#075985' : '#9f1239', brd = open ? '#fde047' : r.guard === 'high' ? '#7dd3fc' : '#fda4af';
    ctx.save(); ctx.font = '900 11px "Trebuchet MS", "Segoe UI", sans-serif'; const w = Math.max(88, ctx.measureText(txt).width + 24), x = r.x, y = FLOOR_Y - 188 + (open ? Math.sin(performance.now() / 110) * 2 : 0); rr(x - w / 2, y - 14, w, 26, 10); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = brd; ctx.lineWidth = 2; ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 6, y + 12); ctx.lineTo(x + 6, y + 12); ctx.lineTo(x, y + 20); ctx.closePath(); ctx.fillStyle = bg; ctx.fill(); ctx.fillStyle = '#fefce8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y - 1); ctx.restore();
  }
  function drawHeader(c) {
    const hd = ctx.createLinearGradient(0, 0, 0, HH); hd.addColorStop(0, '#2a0909'); hd.addColorStop(0.55, '#7f1d1d'); hd.addColorStop(1, '#2a0909'); ctx.fillStyle = hd; ctx.fillRect(0, 0, W, HH); const line = ctx.createLinearGradient(0, 0, W, 0); line.addColorStop(0, '#38bdf8'); line.addColorStop(0.5, '#fde047'); line.addColorStop(1, '#fb7185'); ctx.fillStyle = line; ctx.fillRect(0, HH - 3, W, 3);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.save(); ctx.transform(1, 0, -0.06, 1, 0, 0); ctx.shadowColor = '#f59e0b'; ctx.shadowBlur = 12; ctx.fillStyle = '#fef3c7'; ctx.font = '900 22px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(t('karatechamp.logo'), 22, 22); ctx.restore(); ctx.fillStyle = 'rgba(254, 202, 202, 0.95)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(t('karatechamp.logoSub'), 22, 44);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fde68a'; ctx.font = '800 11px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('karatechamp.headerGoal'), { player: c.playerPoints, rival: c.rivalPoints }), 360, 15); ctx.fillStyle = 'rgba(254, 215, 170, 0.9)'; ctx.font = '800 8px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('karatechamp.headerTarget'), { target: c.pointsToWin }), 360, 30);
    for (let i = 0; i < c.pointsToWin; i += 1) { const px = 360 - 20 - i * 15, rx = 360 + 20 + i * 15; ctx.fillStyle = i < c.playerPoints ? '#38bdf8' : 'rgba(186, 230, 253, 0.2)'; ctx.beginPath(); ctx.arc(px, 45, 5, 0, TAU); ctx.fill(); if (i < c.playerPoints) { ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1.4; ctx.stroke(); } ctx.fillStyle = i < c.rivalPoints ? '#fb7185' : 'rgba(254, 202, 202, 0.2)'; ctx.beginPath(); ctx.arc(rx, 45, 5, 0, TAU); ctx.fill(); if (i < c.rivalPoints) { ctx.strokeStyle = '#ffe4e6'; ctx.lineWidth = 1.4; ctx.stroke(); } }
    ctx.textAlign = 'right'; ctx.fillStyle = '#fef3c7'; ctx.font = '800 13px "Trebuchet MS", sans-serif'; ctx.fillText(format(t('karatechamp.headerScore'), { score: c.score }), W - 20, 22); ctx.fillStyle = '#fca5a5'; ctx.font = '800 9px "Trebuchet MS", sans-serif'; ctx.fillText('★ ★', W - 20, 42);
  }
  function drawEffects() {
    state.rings.forEach((r) => { const a = Math.max(0, r.life / r.maxLife); ctx.save(); ctx.strokeStyle = r.color.replace('ALPHA', String((a * 0.85).toFixed(3))); ctx.lineWidth = 1.5 + (1 - a) * 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.radius, 0, TAU); ctx.stroke(); ctx.restore(); });
    state.particles.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, TAU); ctx.fill(); ctx.restore(); });
    state.popups.forEach((p) => { const a = Math.max(0, p.life / p.maxLife); ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.7); ctx.font = `${p.big ? '900 26px' : '900 15px'} "Trebuchet MS", "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(42, 9, 9, 0.96)'; ctx.lineWidth = 4.5; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); ctx.restore(); });
  }
  function drawBanner() {
    if (!state.banner) return; const now = performance.now(); if (now >= state.banner.until) { state.banner = null; return; } const rem = state.banner.until - now; ctx.save(); ctx.globalAlpha = Math.min(1, rem / 220); const w = 560, h = 86, x = (W - w) / 2, y = 250; rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(42, 9, 9, 0.93)'; ctx.fill(); const col = state.banner.style === 'lost' ? 'rgba(248, 113, 113, 0.95)' : state.banner.style === 'win' ? 'rgba(134, 239, 172, 0.95)' : 'rgba(253, 224, 71, 0.95)'; ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.shadowColor = state.banner.style === 'lost' ? '#ef4444' : state.banner.style === 'win' ? '#4ade80' : '#fbbf24'; ctx.shadowBlur = 15; ctx.stroke(); ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fefce8'; ctx.font = '900 25px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillText(state.banner.title, W / 2, y + 32); ctx.fillStyle = 'rgba(253, 230, 138, 0.95)'; ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillText(state.banner.sub, W / 2, y + 59); ctx.restore();
  }
  function draw() {
    const now = performance.now(), g = state.game, c = Core.counts(g); ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0); ctx.clearRect(0, 0, W, H); drawBackdrop(now, c);
    ctx.save(); if (now < state.shakeUntil) { const s = ((state.shakeUntil - now) / 220) * 6; ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }
    drawFighter(c, false, now); drawFighter(c, true, now); drawGuardTag(c); drawEffects(); ctx.restore(); drawHeader(c); drawBanner();
    if (now < state.flashUntil) { ctx.save(); ctx.globalAlpha = Math.min(0.34, (state.flashUntil - now) / 300); ctx.fillStyle = state.flashColor; ctx.fillRect(0, HH, W, H - HH); ctx.restore(); }
  }
  function statusMessage() { const g = state.game, c = Core.counts(g); if (g.phase === 'ready') return t('karatechamp.readyStatus'); if (g.phase === 'won') return format(t('karatechamp.wonStatus'), { player: c.playerPoints, rival: c.rivalPoints, score: c.score }); if (g.phase === 'lost') return format(t('karatechamp.lostStatus'), { player: c.playerPoints, rival: c.rivalPoints, score: c.score }); if (g.roundDelay > 0) return format(t('karatechamp.pointStatus'), { player: c.playerPoints, rival: c.rivalPoints }); return format(t('karatechamp.playingStatus'), { target: c.pointsToWin, player: c.playerPoints, rival: c.rivalPoints, score: c.score }); }
  function renderStatus() { statusText.textContent = statusMessage(); statusDot.className = `lock-status-dot ${state.game.phase}`; }
  function updateButtons() { const playing = state.game.phase === 'playing', now = performance.now(); [[btnLeft, active('left')], [btnRight, active('right')]].forEach(([b, act]) => { if (b) { b.disabled = !playing; b.classList.toggle('is-active', playing && act); } }); const map = { hp: hpBtn, lp: lpBtn, hk: hkBtn, lk: lkBtn }; Object.keys(map).forEach((kind) => { const b = map[kind]; if (!b) return; b.disabled = !playing; b.classList.toggle('is-active', playing && (ptrAtk[kind].size > 0 || (state.attackFlash.kind === kind && now < state.attackFlash.until))); }); }
  function renderStats() {
    const g = state.game, c = Core.counts(g); updateButtons(); scoreEl.textContent = String(c.score); youEl.textContent = String(c.playerPoints); rivalEl.textContent = String(c.rivalPoints); targetEl.textContent = String(c.pointsToWin);
    if (c.rival.state !== 'idle') { guardEl.textContent = t('karatechamp.guardOpen'); guardEl.className = ''; } else if (c.rival.guard === 'high') { guardEl.textContent = t('karatechamp.guardHigh'); guardEl.className = 'is-calm'; } else { guardEl.textContent = t('karatechamp.guardLow'); guardEl.className = 'is-warn'; }
    distanceEl.textContent = format(t('karatechamp.distanceValue'), { n: Math.round(c.distance) }); distanceEl.className = '';
    const lm = { hit: ['karatechamp.lastHit', 'is-calm'], blocked: ['karatechamp.lastBlocked', 'is-warn'], whiff: ['karatechamp.lastWhiff', 'is-warn'], taken: ['karatechamp.lastTaken', 'is-warn'] }; const le = c.lastAction ? lm[c.lastAction] : null; if (!le) { lastEl.textContent = t('karatechamp.lastNone'); lastEl.className = ''; } else { lastEl.textContent = t(le[0]); lastEl.className = le[1]; }
    bestEl.textContent = state.best === null ? t('karatechamp.bestNone') : format(t('karatechamp.bestLine'), { best: state.best });
  }
  function renderLog() {
    const lang = window.I18N ? window.I18N.lang : 'en', log = state.game.log, len = log.length, last = log[len - 1], sig = lang + '|' + len + '|' + (last ? last.key + JSON.stringify(last.values || {}) : ''); if (state.logSig === sig) return; state.logSig = sig; logEl.innerHTML = '';
    if (!len) { const p = document.createElement('p'); p.className = 'lock-line is-system'; p.textContent = t('karatechamp.logReady'); logEl.appendChild(p); return; }
    log.slice(-5).forEach((en) => { const p = document.createElement('p'); p.className = `lock-line is-${en.kind || 'narration'}`; p.textContent = format(t(en.key), localizeLog(en.values)); logEl.appendChild(p); }); logEl.scrollTop = logEl.scrollHeight;
  }
  function renderJourney() {
    const g = state.game; if (g.phase === 'playing') { journeyTitle.textContent = t('karatechamp.readyTitle'); journeyText.textContent = t('karatechamp.readyText'); journeyNext.textContent = t('karatechamp.startRun'); journey.classList.add('is-hidden'); state.lastPhase = 'playing'; return; }
    journey.classList.remove('is-hidden'); const best = state.best === null ? '—' : state.best;
    if (g.phase === 'ready') { journeyTitle.textContent = t('karatechamp.readyTitle'); journeyText.textContent = t('karatechamp.readyText'); journeyNext.textContent = t('karatechamp.startRun'); }
    else { const won = g.phase === 'won'; journeyTitle.textContent = t(won ? 'karatechamp.wonTitle' : 'karatechamp.lostTitle'); journeyText.textContent = format(t(won ? 'karatechamp.wonText' : 'karatechamp.lostText'), { player: g.playerPoints, rival: g.rivalPoints, score: g.score, best }); journeyNext.textContent = t('karatechamp.playAgain'); }
    if (state.lastPhase !== null && state.lastPhase !== g.phase) journeyNext.focus({ preventScroll: true }); state.lastPhase = g.phase;
  }
  function renderAll() { renderStatus(); renderStats(); renderLog(); renderJourney(); draw(); }
  function burst(x, y, color, n, speed, gravity, size) { for (let i = 0; i < n; i += 1) { const a = Math.random() * TAU, v = (speed || 150) * (0.35 + Math.random()); state.particles.push({ x: clamp(x, 20, W - 20), y: clamp(y, HH + 10, H - 10), vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 * (0.5 + Math.random() * 0.6), maxLife: 0.5, color, size: (size || 2.6) * (0.6 + Math.random()), gravity: gravity === undefined ? 160 : gravity }); } }
  function popup(x, y, text, color, big, life) { state.popups.push({ x: clamp(x, 110, W - 110), y: clamp(y, HH + 34, H - 40), text, color: color || '#fef08a', life: life || 0.95, maxLife: life || 0.95, big: !!big }); }
  function ring(x, y, color, maxLife, radius, speed) { state.rings.push({ x, y, color, life: maxLife || 0.42, maxLife: maxLife || 0.42, radius: radius || 14, speed: speed || 170 }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function effects(dt) { state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; p.life -= dt; }); state.particles = state.particles.filter(p => p.life > 0); state.rings.forEach(r => { r.radius += (r.speed || 170) * dt; r.life -= dt; }); state.rings = state.rings.filter(r => r.life > 0); state.popups.forEach(p => { p.y -= 24 * dt; p.life -= dt; }); state.popups = state.popups.filter(p => p.life > 0); }
  function handleEvents(events) {
    const now = performance.now(), g = state.game;
    events.forEach((ev) => {
      if (ev.type === 'swing') { const dir = ev.by === 'player' ? 1 : -1, col = ev.by === 'player' ? '#7dd3fc' : '#fda4af'; ring(ev.x + dir * 48, FLOOR_Y - 90, ev.by === 'player' ? 'rgba(125, 211, 252, ALPHA)' : 'rgba(251, 113, 133, ALPHA)', 0.22, 8, 150); burst(ev.x + dir * 44, FLOOR_Y - 82, col, 4, 70, 20, 2); }
      else if (ev.type === 'block') { burst(ev.x - 16, FLOOR_Y - 92, '#e0f2fe', 12, 150, 80, 2.6); burst(ev.x - 16, FLOOR_Y - 92, '#fde047', 6, 100, 60, 2); ring(ev.x - 16, FLOOR_Y - 92, 'rgba(253, 224, 71, ALPHA)', 0.36, 14, 170); popup(ev.x - 8, FLOOR_Y - 154, t('karatechamp.popupBlocked'), '#fef08a', false, 0.85); state.shakeUntil = now + 90; }
      else if (ev.type === 'whiff') { const px = ev.x + (ev.by === 'player' ? 62 : -62); ring(px, FLOOR_Y - 88, 'rgba(226, 232, 240, ALPHA)', 0.28, 12, 110); popup(px, FLOOR_Y - 150, t('karatechamp.popupWhiff'), '#e2e8f0', false, 0.75); }
      else if (ev.type === 'point') { const byPlayer = ev.by === 'player', px = byPlayer ? g.player.x : g.rival.x, py = FLOOR_Y - 98, col = byPlayer ? '#38bdf8' : '#fb7185'; burst(px, py, col, 24, 230, 120, 3.2); burst(px, py, '#fef08a', 14, 180, 100, 2.6); burst(px, py, '#fff7ed', 10, 140, 80, 2.1); ring(px, py, byPlayer ? 'rgba(56, 189, 248, ALPHA)' : 'rgba(251, 113, 133, ALPHA)', 0.55, 18, 230); popup(px, FLOOR_Y - 166, t(byPlayer ? 'karatechamp.popupHit' : 'karatechamp.popupTaken'), byPlayer ? '#fde047' : '#fecaca', true, 1.05); state.banner = { title: t(byPlayer ? 'karatechamp.bannerPointPlayer' : 'karatechamp.bannerPointRival'), sub: format(t(byPlayer ? 'karatechamp.bannerPointPlayerSub' : 'karatechamp.bannerPointRivalSub'), { player: ev.player, rival: ev.rival }), until: now + 1050, style: byPlayer ? 'win' : 'lost' }; state.flashUntil = now + 200; state.flashColor = byPlayer ? 'rgba(253, 224, 71, 0.22)' : 'rgba(248, 113, 113, 0.28)'; state.shakeUntil = now + 220; }
      else if (ev.type === 'roundStart') { ring(360, FLOOR_Y - 6, 'rgba(253, 230, 138, ALPHA)', 0.36, 24, 180); }
      else if (ev.type === 'matchEnd') { syncBest(ev.score); state.banner = { title: t(ev.won ? 'karatechamp.bannerWon' : 'karatechamp.bannerLost'), sub: format(t('karatechamp.bannerEndSub'), { player: ev.playerPoints, rival: ev.rivalPoints, score: ev.score }), until: now + 4200, style: ev.won ? 'win' : 'lost' }; state.flashUntil = now + 220; state.flashColor = ev.won ? 'rgba(134, 239, 172, 0.23)' : 'rgba(248, 113, 113, 0.28)'; renderAll(); window.setTimeout(() => { if (state.game.phase === 'won' || state.game.phase === 'lost') scrollJourney(); }, 40); }
    });
  }
  function clearInput() { keysDown.clear(); ptrLeft.clear(); ptrRight.clear(); Object.keys(ptrAtk).forEach(k => ptrAtk[k].clear()); state.acc = 0; if (state.game && state.game.phase === 'playing') Core.setInput(state.game, { left: false, right: false }); }
  function frame(now) {
    const delta = Math.min((now - state.lastTime) / 1000, 0.1); state.lastTime = now; const g = state.game;
    if (g.phase === 'playing') { Core.setInput(g, { left: active('left'), right: active('right') }); state.acc += delta; let steps = 0; while (state.acc >= DT && steps < 12 && state.game.phase === 'playing') { const ev = Core.update(state.game, DT); if (ev.length) handleEvents(ev); state.acc -= DT; steps += 1; } if (steps >= 12 || state.game.phase !== 'playing') state.acc = 0; updateButtons(); } else { state.acc = 0; updateButtons(); }
    state.hud += delta; if (state.hud >= 0.06) { state.hud = 0; renderStatus(); renderStats(); renderLog(); renderJourney(); }
    effects(delta); draw(); window.requestAnimationFrame(frame);
  }
  function scrollBoard() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, canvas.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function scrollJourney() { const h = document.querySelector('.site-header'); window.scrollTo({ top: Math.max(0, journey.getBoundingClientRect().top + window.scrollY - (h ? h.offsetHeight : 0) - 8), behavior: 'smooth' }); }
  function startGame() {
    clearInput(); const now = performance.now(); state.game = Core.create(); Core.start(state.game); state.lastPhase = 'playing'; state.acc = 0; state.hud = 0; state.lastTime = performance.now(); state.particles = []; state.rings = []; state.popups = []; state.flashUntil = 0; state.shakeUntil = 0; state.logSig = null; state.attackFlash = { kind: null, until: 0 }; state.banner = { title: t('karatechamp.bannerStart'), sub: t('karatechamp.bannerStartSub'), until: now + 1500, style: 'normal' }; renderAll(); canvas.focus({ preventScroll: true }); scrollBoard();
  }
  function triggerAttack(kind) { if (state.game.phase !== 'playing') return false; const ok = Core.attack(state.game, kind); if (ok) state.attackFlash = { kind, until: performance.now() + 150 }; updateButtons(); return ok; }
  const STEP_KEYS = { a: 'left', ArrowLeft: 'left', d: 'right', ArrowRight: 'right', w: 'high', ArrowUp: 'high', s: 'low', ArrowDown: 'low' };
  document.addEventListener('keydown', (event) => {
    const target = event.target; if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
    const key = keyName(event.key); if (key === 'r') { event.preventDefault(); event.stopPropagation(); startGame(); return; }
    if (state.game.phase !== 'playing') return;
    if (STEP_KEYS[key]) { event.preventDefault(); keysDown.add(key); updateButtons(); return; }
    if (key === 'j' || key === ' ' || key === 'k') { event.preventDefault(); if (event.repeat) return; const low = !(active('high')) && active('low'); const punch = key === 'j' || key === ' '; triggerAttack(punch ? (low ? 'lp' : 'hp') : (low ? 'lk' : 'hk')); }
  });
  document.addEventListener('keyup', (event) => { const key = keyName(event.key); if (keysDown.delete(key)) updateButtons(); });
  window.addEventListener('blur', () => { clearInput(); updateButtons(); });
  function bindStep(btn, set) { if (!btn) return; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; set.add(event.pointerId); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (set.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); }
  bindStep(btnLeft, ptrLeft); bindStep(btnRight, ptrRight);
  function bindAttack(btn, kind) { if (!btn) return; const set = ptrAtk[kind]; btn.addEventListener('pointerdown', (event) => { event.preventDefault(); try { btn.setPointerCapture(event.pointerId); } catch (e) {} if (state.game.phase !== 'playing') return; set.add(event.pointerId); triggerAttack(kind); canvas.focus({ preventScroll: true }); updateButtons(); }); const rel = (event) => { if (set.delete(event.pointerId)) updateButtons(); }; btn.addEventListener('pointerup', rel); btn.addEventListener('pointercancel', rel); btn.addEventListener('lostpointercapture', rel); }
  bindAttack(hpBtn, 'hp'); bindAttack(lpBtn, 'lp'); bindAttack(hkBtn, 'hk'); bindAttack(lkBtn, 'lk');
  journeyNext.addEventListener('click', startGame); newButton.addEventListener('click', startGame); canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  document.addEventListener('languagechange', () => { state.logSig = null; renderAll(); if (state.game.phase === 'playing') canvas.focus({ preventScroll: true }); });
  window.addEventListener('resize', setupCanvas);
  setupCanvas(); renderAll(); window.requestAnimationFrame(frame);
  window.KarateChampGame = { getState: () => state.game, getBest: () => state.best };
})();
