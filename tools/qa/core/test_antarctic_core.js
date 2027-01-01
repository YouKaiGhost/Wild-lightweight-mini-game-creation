/*
 * test_antarctic_core.js - Wild mini-game workshop core-logic test.
 *
 * Bootstrap copy (2027-01-01): the test body and all assertions are unchanged
 * from the historical QA script collection; only repository-root path
 * resolution was parameterized.
 *
 * Root resolution order:
 *   1. WILD_REPO_ROOT environment variable (absolute path to repo root)
 *   2. three directories above this file:
 *      tools/qa/core -> tools/qa -> tools -> repository root
 */
const path = require('path');
const REPO_ROOT = process.env.WILD_REPO_ROOT
  ? path.resolve(process.env.WILD_REPO_ROOT)
  : path.resolve(__dirname, '..', '..', '..');

const assert = require('assert');
global.window = global;
require(path.join(REPO_ROOT, "docs/antarctic-core.js"));
const C = window.AntarcticCore, step = 1 / 60;
function fresh() { const s = C.create(1); C.start(s); return s; }
function upd(s, n = 1, out) { const evs = []; for (let i = 0; i < n; i += 1) { const ev = C.update(s, step); evs.push(...ev); if (out) out.push(...ev); if (s.phase !== 'playing') break; } return evs; }
function obstacleAt(s, z) { return s.obstacles.find(o => o.z === z); }
// creation, constants, stages
const c = C.create(1);
assert.deepStrictEqual({ phase: c.phase, stage: c.stage, maxStage: c.maxStage, score: c.score, time: c.time, timeLeft: c.timeLeft, distance: c.distance, speed: c.speed, steer: c.steer, accel: c.accel, brake: c.brake, stun: c.stun, crevasse: c.crevasse, flagsCollected: c.flagsCollected, totalFlags: c.totalFlags, won: c.won, reason: c.reason, log: c.log.length }, { phase: 'ready', stage: 1, maxStage: 3, score: 0, time: 0, timeLeft: 14, distance: 0, speed: 80, steer: 0, accel: false, brake: false, stun: 0, crevasse: 0, flagsCollected: 0, totalFlags: 4, won: false, reason: null, log: 0 });
assert.deepStrictEqual(c.player, { u: 0, height: 0, vy: 0, grounded: true, jumpQueue: 0 });
assert.deepStrictEqual(C.STAGES.map(s => [s.id, s.key, s.length, s.timeLimit, s.maxSpeed, s.obstacles.filter(o => o.type === 'flag').length, s.obstacles.length - s.obstacles.filter(o => o.type === 'flag').length]), [[1,'australia',1500,14,250,4,5],[2,'france',1750,13,275,5,7],[3,'newzealand',2000,12,300,6,8]]);
assert.deepStrictEqual({ W:C.W,H:C.H,HEADER_H:C.HEADER_H,HORIZON_Y:C.HORIZON_Y,GROUND_Y:C.GROUND_Y,TRACK_HALF:C.TRACK_HALF,PERSPECTIVE:C.PERSPECTIVE,MIN_U:C.MIN_U,MAX_U:C.MAX_U,STEER_SPEED:C.STEER_SPEED,AIR_STEER_FACTOR:C.AIR_STEER_FACTOR,ACCEL:C.ACCEL,BRAKE_DECEL:C.BRAKE_DECEL,MIN_SPEED:C.MIN_SPEED,CRUISE_SPEED:C.CRUISE_SPEED,JUMP_V:C.JUMP_V,GRAVITY:C.GRAVITY,CLEAR_HEIGHT:C.CLEAR_HEIGHT,FLAG_POINTS:C.FLAG_POINTS,HOP_POINTS:C.HOP_POINTS,STAGE_BONUS:C.STAGE_BONUS,TIME_BONUS_PER_SEC:C.TIME_BONUS_PER_SEC,WIN_BONUS:C.WIN_BONUS }, { W:720,H:640,HEADER_H:58,HORIZON_Y:206,GROUND_Y:588,TRACK_HALF:292,PERSPECTIVE:430,MIN_U:-0.86,MAX_U:0.86,STEER_SPEED:1.25,AIR_STEER_FACTOR:0.65,ACCEL:320,BRAKE_DECEL:380,MIN_SPEED:80,CRUISE_SPEED:160,JUMP_V:3.4,GRAVITY:9,CLEAR_HEIGHT:0.3,FLAG_POINTS:500,HOP_POINTS:30,STAGE_BONUS:500,TIME_BONUS_PER_SEC:100,WIN_BONUS:1000 });
for (const st of C.STAGES) {
  const seen = new Set();
  for (const o of st.obstacles) {
    assert(o.z > 60 && o.z < st.length - 40, 'z bounds ' + st.id + ' ' + o.z); assert(seen.add(o.z), 'duplicate z'); assert(['flag','hole','seal','crevasse'].includes(o.type)); assert(Math.abs(o.u) <= 0.9); assert(o.w > 0 && o.w < 0.6);
  }
  assert(st.obstacles.filter(o => o.type === 'flag').length >= 4); assert(st.obstacles.some(o => o.type === 'hole')); assert(st.obstacles.some(o => o.type === 'seal')); assert(st.obstacles.some(o => o.type === 'crevasse'));
}
// projection monotonic + exact nearest
const pj = C.project(0, 0, 0); assert.deepStrictEqual(pj, { x: 360, y: 588, scale: 1 });
const far = C.project(0, 430, 0); assert(Math.abs(far.scale - 0.5) < 1e-9); assert(Math.abs(far.y - 397) < 1e-9); assert(Math.abs(far.x - 360) < 1e-9);
const right = C.project(0, 0, 0.5); assert.strictEqual(right.x, 360 + 0.5 * 292); assert(right.y === 588);
const far2 = C.project(0, 860, 0.5); assert(far2.y < far.y && far2.scale < far.scale && Math.abs(far2.x - 360) < Math.abs(right.x - 360)); assert(far2.y > C.HORIZON_Y);
// start logs + input API
const started = C.start(c); assert.deepStrictEqual(started.map(e => e.key), ['antarctic.intro', 'antarctic.stageStart']); assert.deepStrictEqual(started[1].values, { stage: 1 }); started[0].key = 'x'; assert.strictEqual(c.log[0].key, 'antarctic.intro');
assert.deepStrictEqual(C.update(c, 0), []); assert.deepStrictEqual(C.update(c, NaN), []); assert.deepStrictEqual(C.update(c, -1), []); assert.strictEqual(c.time, 0);
assert.strictEqual(C.setSteer(C.create(1), 1), false); assert.strictEqual(C.setAccel(C.create(1), true), false); assert.strictEqual(C.setBrake(C.create(1), true), false); assert.strictEqual(C.jump(C.create(1)), false);
assert.strictEqual(C.setSteer(c, 2), false); assert.strictEqual(C.setSteer(c, -1), true); assert.strictEqual(c.steer, -1); assert.strictEqual(C.setSteer(c, null), true); assert.strictEqual(c.steer, 0);
assert.strictEqual(C.setAccel(c, true), true); assert.strictEqual(c.accel, true); assert.strictEqual(C.setAccel(c, false), true); assert.strictEqual(c.accel, false); assert.strictEqual(C.setBrake(c, 1), true); assert.strictEqual(c.brake, true); assert.strictEqual(C.setBrake(c, 0), true); assert.strictEqual(c.brake, false);
// speed control: accelerate, cruise, brake; no movement while still? timer drains
let s = fresh(); s.obstacles = []; C.setAccel(s, true); upd(s, 60); assert(s.speed > 200 && s.speed <= 250); assert.strictEqual(s.speed, 250); assert(s.distance > 200); assert(Math.abs(s.timeLeft - 13) < 1e-6);
C.setAccel(s, false); upd(s, 60); assert.strictEqual(s.speed, 160); // decelerates toward cruise
C.setBrake(s, true); upd(s, 60); assert.strictEqual(s.speed, 80); C.setBrake(s, false);
// lateral steering and clamp, air steering slower
s = fresh(); s.obstacles = []; // isolate controls
C.setSteer(s, 1); upd(s, 30); assert(Math.abs(s.player.u - 0.625) < 0.05); const groundMove = s.player.u; s.player.u = 0; C.jump(s); upd(s, 1); assert(!s.player.grounded); C.setSteer(s, -1); upd(s, 24); assert(s.player.u < 0 && Math.abs(s.player.u) < groundMove); assert(s.player.u >= C.MIN_U); C.setSteer(s, 1); upd(s, 80); assert.strictEqual(s.player.u, C.MAX_U); C.setSteer(s, -1); upd(s, 120); assert.strictEqual(s.player.u, C.MIN_U); C.setSteer(s, 0);
// jump physics: apex, airtime, events
s = fresh(); s.obstacles = []; let ev = []; C.setAccel(s, false); C.setBrake(s, true); // hold slow
C.jump(s); ev = upd(s, 1); assert(ev.some(e => e.type === 'jump')); assert(!s.player.grounded); assert(s.player.height > 0);
let maxH = 0, ticks = 1; while (!s.player.grounded && ticks < 100) { const e = upd(s, 1); ev.push(...e); maxH = Math.max(maxH, s.player.height); ticks += 1; }
assert(s.player.grounded && s.player.height === 0); assert(ev.some(e => e.type === 'land')); assert(ticks >= 44 && ticks <= 47, 'airtime ticks ' + ticks); assert(maxH > 0.6 && maxH < 0.67, 'apex ' + maxH);
// buffer jump before landing: press jump while descending
s = fresh(); s.obstacles = []; C.setBrake(s, true); C.jump(s); upd(s, 1); let guard = 0; while (guard < 80 && !(s.player.vy < 0 && s.player.height < 0.18)) { upd(s, 1); guard += 1; } C.jump(s); guard = 0; while (!s.player.grounded && guard < 10) { upd(s, 1); guard += 1; } ev = upd(s, 1); assert(ev.some(e => e.type === 'jump') || !s.player.grounded);
// flag collect and miss
s = fresh(); const flag = obstacleAt(s, 150); s.distance = flag.z - 2; s.speed = 250; s.player.u = 0; s.timeLeft = 14; ev = C.update(s, step); assert(ev.some(e => e.type === 'flag' && e.points === 500)); assert.strictEqual(s.score, 500); assert.strictEqual(s.flagsCollected, 1); assert.strictEqual(flag.outcome, 'collected'); assert(flag.done);
s = fresh(); s.distance = flag.z - 2; s.speed = 250; s.player.u = 0.8; ev = C.update(s, step); assert(!ev.some(e => e.type === 'flag')); assert.strictEqual(s.score, 0); assert.strictEqual(s.flagsCollected, 0); assert.strictEqual(obstacleAt(s, 150).outcome, 'missed');
// hole clean jump vs trip; seal fails even jumping; lateral dodge works
const hole = C.STAGES[0].obstacles.find(o => o.type === 'hole' && o.z === 340);
s = fresh(); s.distance = hole.z - 1; s.speed = 250; s.player.u = hole.u; s.player.height = 0.5; s.player.grounded = false; s.player.vy = 0.5; ev = C.update(s, step); assert(ev.some(e => e.type === 'hop' && e.points === 30)); assert.strictEqual(s.score, 30); assert.strictEqual(obstacleAt(s, 340).outcome, 'cleared'); assert(Math.abs(s.timeLeft - (14 - step)) < 1e-9);
s = fresh(); s.distance = hole.z - 1; s.speed = 250; s.player.u = hole.u; s.player.height = 0.25; s.player.grounded = false; s.player.vy = 0.5; s.timeLeft = 12; ev = C.update(s, step); assert(ev.some(e => e.type === 'trip' && e.reason === 'hole' && e.penalty === 2)); assert.strictEqual(s.speed, 0); assert.strictEqual(s.stun, 0.7); assert(s.timeLeft > 9.9 && s.timeLeft < 10.01); assert.strictEqual(obstacleAt(s, 340).outcome, 'hit'); assert.deepStrictEqual(s.log.slice(-2).map(e => [e.key, e.values]), [['antarctic.stageStart', { stage: 1 }], ['antarctic.trip', { penalty: 2 }]]);
// stunned: no movement, no jump, timer keeps draining; after stun ends accel resumes
const dBefore = s.distance; C.setAccel(s, true); C.jump(s); upd(s, 20); assert.strictEqual(s.distance, dBefore); assert(s.stun > 0); assert(s.speed === 0); upd(s, 30); assert.strictEqual(s.stun, 0); upd(s, 30); assert(s.speed > 0 && s.distance > dBefore);
// lateral dodge: a hole with no overlap is not a hit
s = fresh(); s.distance = hole.z - 1; s.speed = 250; s.player.u = 0.8; ev = C.update(s, step); assert(!ev.some(e => e.type === 'trip')); assert.strictEqual(obstacleAt(s, 340).outcome, 'cleared'); assert.strictEqual(s.score, 0);
// seal: jumping does not save you; lateral movement does
const seal = C.STAGES[0].obstacles.find(o => o.type === 'seal' && o.z === 860);
s = fresh(); s.distance = seal.z - 1; s.speed = 250; s.player.u = seal.u; s.player.height = 0.58; s.player.grounded = false; s.player.vy = 1; ev = C.update(s, step); assert(ev.some(e => e.type === 'trip' && e.reason === 'seal' && e.penalty === 2)); assert.strictEqual(s.stun, 0.7); assert.strictEqual(s.speed, 0); assert.strictEqual(obstacleAt(s, 860).outcome, 'hit');
s = fresh(); s.distance = seal.z - 1; s.speed = 250; s.player.u = seal.u + 0.5; ev = C.update(s, step); assert(!ev.some(e => e.type === 'trip')); assert.strictEqual(obstacleAt(s, 860).outcome, 'passed'); assert.strictEqual(s.score, 0); assert(Math.abs(s.timeLeft - (14 - step)) < 1e-9);
// crevasse: trip penalty 4, stuck, tapping jump climbs out faster
const crevasse = C.STAGES[0].obstacles.find(o => o.type === 'crevasse' && o.z === 1150);
s = fresh(); s.distance = crevasse.z - 1; s.speed = 250; s.player.u = crevasse.u; s.timeLeft = 12; ev = C.update(s, step); assert(ev.some(e => e.type === 'trip' && e.reason === 'crevasse' && e.penalty === 4)); assert.strictEqual(s.crevasse, 1.2); assert.strictEqual(s.speed, 0); assert(s.timeLeft > 7.9 && s.timeLeft < 8.01); assert.strictEqual(obstacleAt(s, 1150).outcome, 'hit');
const dStuck = s.distance; C.setAccel(s, true); C.jump(s); assert(Math.abs(s.crevasse - 0.98) < 1e-9); upd(s, 10); assert.strictEqual(s.distance, dStuck); assert(s.crevasse > 0.7); for (let i = 0; i < 4; i += 1) C.jump(s); assert(s.crevasse <= 0.12); upd(s, 20); assert.strictEqual(s.crevasse, 0); upd(s, 40); assert(s.speed > 0 && s.distance > dStuck);
// clean crevasse jump
s = fresh(); s.distance = crevasse.z - 1; s.speed = 250; s.player.u = crevasse.u; s.player.height = 0.45; s.player.grounded = false; s.player.vy = 0.5; ev = C.update(s, step); assert(ev.some(e => e.type === 'hop' && e.points === 30)); assert.strictEqual(obstacleAt(s, 1150).outcome, 'cleared'); assert.strictEqual(s.crevasse, 0);
// time runs out -> lost; final update stops
s = fresh(); s.distance = 10; s.speed = 0; s.brake = true; C.setBrake(s, true); s.timeLeft = 0.01; ev = upd(s, 1); assert(ev.some(e => e.type === 'matchEnd' && e.won === false && e.reason === 'time')); assert.strictEqual(s.phase, 'lost'); assert.strictEqual(s.won, false); assert.strictEqual(s.reason, 'time'); assert.strictEqual(s.timeLeft, 0); assert.deepStrictEqual(s.log.slice(-1).map(e => [e.key, e.values]), [['antarctic.matchLost', { score: 0 }]]); assert.deepStrictEqual(C.update(s, step), []); assert.strictEqual(C.setSteer(s, 1), false); assert.strictEqual(C.jump(s), false);
// stage clear: goal check beats clock, bonus = 500 + floor(time)*100, stage 2 reset
s = fresh(); s.distance = s.def.length - 1; s.speed = 250; s.timeLeft = 7.9; ev = C.update(s, step); assert(ev.some(e => e.type === 'stageClear' && e.stage === 1 && e.timeBonus === 700 && e.bonus === 1200 && e.nextStage === 2)); assert(ev.some(e => e.type === 'stageStart' && e.stage === 2)); assert.strictEqual(s.stage, 2); assert.strictEqual(s.score, 1200); assert.strictEqual(s.distance, 0); assert.strictEqual(s.timeLeft, 13); assert.strictEqual(s.speed, 80); assert.strictEqual(s.flagsCollected, 0); assert.strictEqual(s.totalFlags, 5); assert.strictEqual(s.def.key, 'france'); assert.deepStrictEqual(s.log.slice(-2).map(e => [e.key, e.values]), [['antarctic.stageClear', { stage: 1, bonus: 1200 }], ['antarctic.stageStart', { stage: 2 }]]);
// reaching base at the exact tick the timer would expire still clears (goal before drain)
s = fresh(); s.distance = s.def.length - 1; s.speed = 250; s.timeLeft = 0.001; ev = C.update(s, step); assert(ev.some(e => e.type === 'stageClear')); assert.strictEqual(s.stage, 2); assert.strictEqual(s.score, 500);
// full deterministic bot route: all 15 flags, all 15 clean hops, no trips
function botRun() {
  const s = fresh(); let ticks = 0; const events = [];
  while (s.phase === 'playing' && ticks < 60 * 120) {
    C.setAccel(s, true); C.setBrake(s, false);
    const p = s.player, ahead = s.obstacles.filter(o => !o.done && o.z > s.distance).sort((a, b) => a.z - b.z);
    let targetU = p.u;
    const seal = ahead.find(o => o.type === 'seal' && o.z - s.distance <= 300), flag = ahead.find(o => o.type === 'flag' && o.z - s.distance <= 340);
    if (flag && (!seal || flag.z < seal.z)) targetU = flag.u;
    else if (seal) { const sides = [-0.68, 0.68].filter(u => Math.abs(u - seal.u) > 0.3).sort((a, b) => Math.abs(a - p.u) - Math.abs(b - p.u)); targetU = sides[0]; }
    else if (flag) targetU = flag.u;
    C.setSteer(s, Math.abs(targetU - p.u) > 0.025 ? Math.sign(targetU - p.u) : 0);
    const jumpable = ahead.find(o => (o.type === 'hole' || o.type === 'crevasse') && o.z - s.distance > 0);
    if (jumpable && s.stun <= 0 && s.crevasse <= 0 && p.grounded) { const d = jumpable.z - s.distance, lead = Math.max(18, s.speed * 0.14); if (d <= lead) C.jump(s); }
    if (s.crevasse > 0) C.jump(s);
    const ev = C.update(s, step); ticks += 1; events.push(...ev);
  }
  return { s, ticks, events };
}
const bot = botRun();
assert.strictEqual(bot.s.phase, 'won'); assert.strictEqual(bot.s.won, true); assert.strictEqual(bot.s.stage, 3); assert.strictEqual(bot.s.score, 12250); assert.strictEqual(+bot.s.timeLeft.toFixed(2), 5.1); assert.strictEqual(+bot.s.time.toFixed(2), 19.68); assert.strictEqual(bot.ticks, 1181);
assert.strictEqual(bot.s.flagsCollected, 6); assert.strictEqual(bot.s.totalFlags, 6);
assert.strictEqual(bot.events.filter(e => e.type === 'flag').length, 15); assert.strictEqual(bot.events.filter(e => e.type === 'hop').length, 15); assert.strictEqual(bot.events.filter(e => e.type === 'trip').length, 0);
assert.deepStrictEqual(bot.events.filter(e => e.type === 'stageClear').map(e => [e.stage, e.bonus, e.timeBonus]), [[1, 1200, 700], [2, 1100, 600], [3, 1000, 500]]);
assert(bot.events.some(e => e.type === 'matchEnd' && e.won === true && e.bonus === 1000 && e.score === 12250));
assert.deepStrictEqual(bot.s.log.map(e => e.key), ['antarctic.intro', 'antarctic.stageStart', 'antarctic.stageClear', 'antarctic.stageStart', 'antarctic.stageClear', 'antarctic.stageStart', 'antarctic.stageClear', 'antarctic.matchWon']);
assert.deepStrictEqual(bot.s.log.filter(e => e.key === 'antarctic.matchWon')[0].values, { score: 12250 });
// determinism + counts deep copy + seed
const d1 = C.create(7), d2 = C.create(7); C.start(d1); C.start(d2); C.setAccel(d1, true); C.setAccel(d2, true);
for (let i = 0; i < 300; i += 1) { const dir = i < 50 ? 1 : i < 130 ? -1 : i < 200 ? 1 : 0; C.setSteer(d1, dir); C.setSteer(d2, dir); if (i % 70 === 0) { C.jump(d1); C.jump(d2); } if (i === 150) { C.setBrake(d1, true); C.setBrake(d2, true); } if (i === 180) { C.setBrake(d1, false); C.setBrake(d2, false); } C.update(d1, step); C.update(d2, step); }
assert.strictEqual(JSON.stringify(C.counts(d1)), JSON.stringify(C.counts(d2)));
const cp = fresh(); upd(cp, 10); const cc = C.counts(cp), before = JSON.stringify([cp.player, cp.obstacles, cp.log[0].values]); cc.player.u = 9; cc.obstacles[0].u = 9; cc.obstacles[0].outcome = 'x'; cc.log[0].values.z = 1; assert.strictEqual(JSON.stringify([cp.player, cp.obstacles, cp.log[0].values]), before);
assert.strictEqual(JSON.stringify(C.counts(C.create(NaN))), JSON.stringify(C.counts(C.create(0))));
console.log('antarctic core assertions passed; bot score', bot.s.score, 'time', +bot.s.time.toFixed(2), 'flags', 15, 'hops', 15);
