(function () {
  const W = 720, H = 640, HH = 58, ZONE = { x: 260, y: 245, w: 200, h: 230 }, START_X = 360, START_Y = 232, TARGET_Y = 360, SCALE_X = 100, SCALE_Y = 115;
  const PITCH_TYPES = [ { key: 'fastball', duration: 0.8 }, { key: 'curve', duration: 0.98 }, { key: 'changeup', duration: 1.12 } ];
  const HIT_WINDOW = 0.11, PERFECT = 0.032, TRIPLE_MAX = 0.055, DOUBLE_MAX = 0.08, RUN_POINTS = 100, HIT_POINTS = 10, NEXT_PITCH_DELAY = 0.62, MAX_OUTS = 3, MAX_STRIKES = 3, MAX_BALLS = 4, MAX_LOG = 24;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function addLog(s, key, values, kind) { s.log.push({ key, values: values || {}, kind: kind || 'narration' }); if (s.log.length > MAX_LOG) s.log.shift(); }
  function addEvent(s, ev) { (s.pendingEvents || (s.pendingEvents = [])).push(ev); }
  function nextRand(s) { s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0; return s.rng / 4294967296; }
  function create() {
    return { phase: 'ready', log: [], score: 0, runs: 0, hits: 0, outs: 0, balls: 0, strikes: 0, pitches: 0, bases: [false, false, false], time: 0, rng: 0x484f4d45, pitch: null, nextTimer: 0.5, seq: 0, reason: null, lastSwing: 0, pendingEvents: [] };
  }
  function start(s) {
    s.phase = 'playing'; s.log = []; s.score = 0; s.runs = 0; s.hits = 0; s.outs = 0; s.balls = 0; s.strikes = 0; s.pitches = 0; s.bases = [false, false, false]; s.time = 0; s.rng = 0x484f4d45; s.pitch = null; s.nextTimer = 0.55; s.seq = 0; s.reason = null; s.lastSwing = 0; s.pendingEvents = [];
    addLog(s, 'homerun.intro', {}, 'system'); return s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind }));
  }
  function makePitch(s) {
    s.seq += 1; const type = PITCH_TYPES[Math.floor(nextRand(s) * PITCH_TYPES.length)]; const inZone = nextRand(s) < 0.58; let u, v;
    if (inZone) { u = (Math.floor(nextRand(s) * 3) - 1) * 0.66; v = (Math.floor(nextRand(s) * 3) - 1) * 0.66; }
    else { const side = nextRand(s) < 0.5; if (side) { u = nextRand(s) < 0.5 ? -1.32 : 1.32; v = (nextRand(s) * 2 - 1) * 0.7; } else { u = (nextRand(s) * 2 - 1) * 0.7; v = nextRand(s) < 0.5 ? -1.32 : 1.32; } }
    s.pitch = { id: s.seq, type: type.key, duration: type.duration, t: 0, elapsed: 0, u, v, inZone, swung: false, resolved: false }; s.pitches += 1; addEvent(s, { type: 'pitch', id: s.seq, kind: type.key, inZone });
    return s.pitch;
  }
  function advanceHit(s, bases, runsScored, hits) { s.score += runsScored * RUN_POINTS + hits * HIT_POINTS; s.runs += runsScored; s.hits += hits; }
  function resolveHit(s, ev, bases, inZone) {
    let b = bases; if (!inZone) b = Math.min(b, 1); const nb = [false, false, false]; let runs = 0;
    for (let i = 2; i >= 0; i -= 1) { if (!s.bases[i]) continue; s.bases[i] = false; const dest = i + b; if (dest >= 3) runs += 1; else nb[dest] = true; }
    if (b >= 4) runs += 1; else nb[b - 1] = true; s.bases = nb; advanceHit(s, b, runs, 1); s.balls = 0; s.strikes = 0;
    const key = b === 4 ? 'homerun.hr' : b === 3 ? 'homerun.triple' : b === 2 ? 'homerun.double' : 'homerun.single'; addLog(s, key, { runs }, 'good'); ev.push({ type: 'hit', bases: b, runs, inZone, key }); ev.push({ type: 'atBatEnd', kind: 'hit' });
  }
  function resolveStrike(s, ev, swung) {
    s.strikes += 1; addLog(s, swung ? 'homerun.swingMiss' : 'homerun.strike', { strikes: s.strikes }, 'system'); ev.push({ type: 'strike', strikes: s.strikes, swung: !!swung }); s.lastSwing = 0;
    if (s.strikes >= MAX_STRIKES) { s.outs += 1; s.balls = 0; s.strikes = 0; addLog(s, 'homerun.strikeout', { outs: s.outs }, 'bad'); ev.push({ type: 'out', kind: 'strikeout', outs: s.outs }); if (s.outs >= MAX_OUTS) endGame(s, ev); }
  }
  function resolveBall(s, ev) { s.balls += 1; addLog(s, 'homerun.ball', { balls: s.balls }, 'system'); ev.push({ type: 'ball', balls: s.balls }); if (s.balls >= MAX_BALLS) { const before = s.runs; const nb = s.bases.slice(); if (nb[0]) { if (nb[1]) { if (nb[2]) { s.runs += 1; s.score += RUN_POINTS; } nb[2] = nb[1]; } nb[1] = nb[0]; } nb[0] = true; s.bases = nb; s.balls = 0; s.strikes = 0; addLog(s, 'homerun.walk', { runs: s.runs - before }, 'good'); ev.push({ type: 'walk', runs: s.runs - before }); ev.push({ type: 'atBatEnd', kind: 'walk' }); } }
  function endGame(s, ev) { s.phase = 'lost'; s.reason = 'outs'; s.pitch = null; addLog(s, 'homerun.runEnd', { score: s.score, runs: s.runs, hits: s.hits }, 'bad'); ev.push({ type: 'matchEnd', won: false, reason: 'outs', score: s.score, runs: s.runs, hits: s.hits }); }
  function swing(s) {
    if (s.phase !== 'playing' || !s.pitch || s.pitch.resolved || s.pitch.swung) return false; const p = s.pitch; p.swung = true; s.lastSwing = s.time; const rem = (1 - p.t) * p.duration; const ev = s.pendingEvents || (s.pendingEvents = []); p.resolved = true;
    if (Math.abs(rem) <= HIT_WINDOW) {
      let bases = Math.abs(rem) <= PERFECT ? 4 : Math.abs(rem) <= TRIPLE_MAX ? 3 : Math.abs(rem) <= DOUBLE_MAX ? 2 : 1; if (!p.inZone) bases = Math.min(bases, 1);
      resolveHit(s, ev, bases, p.inZone); addEvent(s, { type: 'swing', quality: bases >= 4 ? 'homer' : bases === 3 ? 'triple' : bases === 2 ? 'double' : 'single', rem });
    } else { resolveStrike(s, ev, true); addEvent(s, { type: 'swing', quality: 'miss', rem }); }
    if (s.phase === 'playing') s.nextTimer = NEXT_PITCH_DELAY; return true;
  }
  function update(s, dt) {
    if (!Number.isFinite(dt) || dt <= 0) return []; const ev = []; if (s.pendingEvents && s.pendingEvents.length) { ev.push(...s.pendingEvents); s.pendingEvents = []; }
    if (s.phase !== 'playing') return ev; const step = Math.min(dt, 0.05); s.time += step;
    if (!s.pitch || s.pitch.resolved) { s.nextTimer -= step; if (s.nextTimer <= 0) makePitch(s); return ev; }
    const p = s.pitch; p.elapsed += step; p.t = clamp(p.elapsed / p.duration, 0, 1);
    if (p.t >= 1) { p.resolved = true; if (p.inZone) resolveStrike(s, ev, false); else resolveBall(s, ev); if (s.phase === 'playing') s.nextTimer = NEXT_PITCH_DELAY; }
    return ev;
  }
  function pitchState(s) {
    if (!s.pitch) return null; const p = s.pitch; const tx = START_X + p.u * SCALE_X, ty = TARGET_Y + p.v * SCALE_Y; const k = p.t; const x = START_X + (tx - START_X) * k + (p.type === 'curve' ? Math.sin(k * Math.PI) * 34 * (p.u >= 0 ? 1 : -1) : 0); const y = START_Y + (ty - START_Y) * k * k + (p.type === 'curve' ? -Math.sin(k * Math.PI) * 18 : 0); const radius = 5 + k * 19;
    return { id: p.id, type: p.type, duration: p.duration, t: p.t, elapsed: p.elapsed, u: p.u, v: p.v, inZone: p.inZone, swung: p.swung, resolved: p.resolved, targetX: tx, targetY: ty, x, y, radius, remaining: (1 - p.t) * p.duration };
  }
  function counts(s) {
    return { phase: s.phase, score: s.score, runs: s.runs, hits: s.hits, outs: s.outs, balls: s.balls, strikes: s.strikes, pitches: s.pitches, bases: s.bases.slice(), time: s.time, pitch: pitchState(s), nextTimer: s.nextTimer, reason: s.reason, zone: Object.assign({}, ZONE), lastSwing: s.lastSwing, log: s.log.map(e => ({ key: e.key, values: Object.assign({}, e.values), kind: e.kind })) };
  }
  window.HomeRunCore = { W, H, HH, ZONE, START_X, START_Y, TARGET_Y, SCALE_X, SCALE_Y, PITCH_TYPES, HIT_WINDOW, PERFECT, TRIPLE_MAX, DOUBLE_MAX, RUN_POINTS, HIT_POINTS, NEXT_PITCH_DELAY, MAX_OUTS, MAX_STRIKES, MAX_BALLS, create, start, update, swing, counts };
})();
