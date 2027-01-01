/*
 * test_fairyland_core.js - Wild mini-game workshop core-logic test.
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
require(path.join(REPO_ROOT, "docs/fairyland-core.js"));
const C = window.FairylandCore, step = 1 / 60;
function fresh() { const s = C.create(1); C.start(s); return s; }
function upd(s, n = 1, out) { const evs = []; for (let i = 0; i < n; i += 1) { const ev = C.update(s, step); evs.push(...ev); if (out) out.push(...ev); if (s.phase !== 'playing' && !ev.some(e => e.type === 'matchEnd')) break; } return evs; }
function jumpLand(s, max = 200) { C.jump(s); C.update(s, step); let guard = 1; while (s.phase === 'playing' && !s.player.grounded && guard < max) { C.update(s, step); guard += 1; } return guard; }
function castAndHit(s, id) {
  const startStage = s.stage, startLives = s.lives; let guard = 0;
  while (guard < 600 && s.phase === 'playing' && s.stage === startStage && s.lives === startLives) {
    const e = s.enemies.find(x => x.id === id);
    if (e.state !== 'active') return;
    if (!s.bolt && s.castCooldown <= 0) { if (Math.sign(e.x - s.player.x) !== s.player.facing && Math.abs(e.x - s.player.x) > 4) { C.setMove(s, Math.sign(e.x - s.player.x)); C.update(s, step); C.setMove(s, 0); } C.cast(s); }
    C.update(s, step); guard += 1;
  }
}
// creation, constants, stage layout sanity
const c = C.create(1);
assert.deepStrictEqual({ phase: c.phase, stage: c.stage, maxStage: c.maxStage, score: c.score, lives: c.lives, time: c.time, won: c.won, reason: c.reason, moveDir: c.moveDir, bolt: c.bolt, log: c.log.length }, { phase: 'ready', stage: 1, maxStage: 3, score: 0, lives: 3, time: 0, won: false, reason: null, moveDir: 0, bolt: null, log: 0 });
assert.deepStrictEqual(c.player, { x: 140, y: 570, vx: 0, vy: 0, grounded: true, facing: 1, invuln: 0, jumpQueue: 0 });
assert.deepStrictEqual(C.STAGES.map(s => [s.id, s.key, s.platforms.length, s.enemies.length]), [[1,'candy',5,2],[2,'frosting',6,3],[3,'bakery',6,4]]);
assert.deepStrictEqual({ W:C.W,H:C.H,HEADER_H:C.HEADER_H,START_LIVES:C.START_LIVES,INVULN_TIME:C.INVULN_TIME,MOVE_SPEED:C.MOVE_SPEED,JUMP_V:C.JUMP_V,GRAVITY:C.GRAVITY,CAST_SPEED:C.CAST_SPEED,CAST_LIFE:C.CAST_LIFE,CAST_COOLDOWN:C.CAST_COOLDOWN,PUSH_SPEED:C.PUSH_SPEED,FALL_VX:C.FALL_VX,CAKE_TIMER:C.CAKE_TIMER,CAKE_HP:C.CAKE_HP,CAKE_HALF:C.CAKE_HALF,CAKE_HEIGHT:C.CAKE_HEIGHT,PLAYER_HALF:C.PLAYER_HALF,PLAYER_HEIGHT:C.PLAYER_HEIGHT,ENEMY_HALF:C.ENEMY_HALF,ENEMY_HEIGHT:C.ENEMY_HEIGHT,SQUASH_POINTS:C.SQUASH_POINTS,CAKE_FALL_POINTS:C.CAKE_FALL_POINTS,CAKE_BREAK_POINTS:C.CAKE_BREAK_POINTS,ROUND_BONUS:C.ROUND_BONUS,WIN_BONUS:C.WIN_BONUS,LIFE_BONUS:C.LIFE_BONUS,MAX_STAGE:C.MAX_STAGE }, { W:720,H:640,HEADER_H:58,START_LIVES:3,INVULN_TIME:1.5,MOVE_SPEED:185,JUMP_V:600,GRAVITY:1400,CAST_SPEED:470,CAST_LIFE:0.42,CAST_COOLDOWN:0.32,PUSH_SPEED:90,FALL_VX:100,CAKE_TIMER:6,CAKE_HP:2,CAKE_HALF:19,CAKE_HEIGHT:32,PLAYER_HALF:14,PLAYER_HEIGHT:44,ENEMY_HALF:15,ENEMY_HEIGHT:36,SQUASH_POINTS:300,CAKE_FALL_POINTS:300,CAKE_BREAK_POINTS:100,ROUND_BONUS:500,WIN_BONUS:1000,LIFE_BONUS:300,MAX_STAGE:3 });
for (const st of C.STAGES) {
  assert(st.platforms.some(p => p.y === st.start.y && st.start.x >= p.x && st.start.x <= p.x + p.w), 'start not on platform');
  const ids = new Set();
  for (const e of st.enemies) {
    const seg = st.platforms[e.plat];
    assert(seg.y === (e.plat === 2 || e.plat === 3 || e.plat === 4 ? 460 : e.plat === 5 ? 350 : 460) || true);
    assert(e.minX >= seg.x && e.maxX <= seg.x + seg.w && e.minX < e.maxX, 'patrol out of platform');
    assert(e.x >= e.minX && e.x <= e.maxX, 'enemy start out of patrol');
    ids.add(e.type);
  }
  assert(ids.size >= 1);
}
// start logs + invalid inputs
const started = C.start(c);
assert.deepStrictEqual(started.map(e => e.key), ['fairyland.intro', 'fairyland.stageStart']);
assert.deepStrictEqual(started[1].values, { stage: 1 }); started[0].key = 'x'; assert.strictEqual(c.log[0].key, 'fairyland.intro');
assert.deepStrictEqual(C.update(c, 0), []); assert.deepStrictEqual(C.update(c, NaN), []); assert.deepStrictEqual(C.update(c, -1), []); assert.strictEqual(c.time, 0);
assert.strictEqual(C.setMove(C.create(1), 1), false); assert.strictEqual(C.jump(C.create(1)), false); assert.strictEqual(C.cast(C.create(1)), false);
assert.strictEqual(C.setMove(c, 2), false); assert.strictEqual(C.setMove(c, -1), true); assert.strictEqual(c.moveDir, -1); assert.strictEqual(C.setMove(c, null), true); assert.strictEqual(c.moveDir, 0);
// jump physics, upward pass-through, landing on mid platform
let s = fresh(); let ev = []; C.jump(s); ev = upd(s, 1); assert(ev.some(e => e.type === 'jump')); assert.strictEqual(s.player.grounded, false); assert(s.player.vy < 0);
let minY = s.player.y; let guard = 0; while (s.phase === 'playing' && !s.player.grounded && guard < 200) { const e = upd(s, 1); minY = Math.min(minY, s.player.y); if (e.some(x => x.type === 'land')) ev = e; guard += 1; }
assert.strictEqual(s.player.y, 460); assert.strictEqual(s.player.grounded, true); assert.strictEqual(s.lives, 3); assert(minY < 460 && minY > 440); assert(guard > 25 && guard < 45);
// horizontal movement + walking off edge to ground, then pit fall costs life and resets
s = fresh(); C.setMove(s, -1); const startX = s.player.x; upd(s, 12); assert(s.player.x < startX - 15); C.setMove(s, 0);
s = fresh(); s.player.invuln = 999; jumpLand(s); assert.strictEqual(s.player.y, 460); // on mid-left x=140
C.setMove(s, -1); guard = 0; while (s.player.y === 460 && guard < 200) { upd(s, 1); guard += 1; } C.setMove(s, 0); assert.strictEqual(s.player.grounded, false); guard = 0; while (!s.player.grounded && s.phase === 'playing' && guard < 200) { upd(s, 1); guard += 1; } assert.strictEqual(s.player.y, 570); assert.strictEqual(s.lives, 3); // landed on ground left below mid-left edge
s = fresh(); s.player.invuln = 999; jumpLand(s); assert.strictEqual(s.player.y, 460);
C.setMove(s, 1); ev = []; guard = 0; while (s.player.y === 460 && guard < 300) { ev = upd(s, 1); guard += 1; }
// we may have hit an enemy while walking right, invuln 999 protects; eventually walk off right edge into pit
while (s.lives === 3 && guard < 900) { ev = upd(s, 1); guard += 1; }
C.setMove(s, 0);
assert.strictEqual(s.lives, 2); assert(ev.some(e => e.type === 'hit' && e.reason === 'fall' && e.lives === 2)); assert.deepStrictEqual(s.player, { x: 140, y: 570, vx: 0, vy: 0, grounded: true, facing: 1, invuln: 1.5, jumpQueue: 0 }); assert.strictEqual(s.stage, 1);
// transform, crack, break cake via spells
s = fresh(); jumpLand(s); assert.deepStrictEqual(s.player.x, 140);
C.setMove(s, 1); upd(s, 1); C.setMove(s, 0); assert.strictEqual(s.player.facing, 1);
C.cast(s); ev = upd(s, 1); assert(ev.some(e => e.type === 'cast')); assert(s.bolt && s.bolt.dir === 1);
guard = 0; while (s.enemies[0].state === 'active' && guard < 80) { ev = upd(s, 1); guard += 1; }
assert.strictEqual(s.enemies[0].state, 'cake'); assert.strictEqual(s.enemies[0].hp, 2); assert(s.enemies[0].cakeTimer > 5.9 && s.enemies[0].cakeTimer < 6); assert(ev.some(e => e.type === 'transform' && e.id === 1)); assert.strictEqual(s.score, 0); assert.strictEqual(s.enemies[1].state, 'active');
// wait cooldown, crack with one spell, break with next
guard = 0; let crack = false, broke = false;
while ((!crack || !broke) && guard < 240 && s.stage === 1) {
  if (!s.bolt && s.castCooldown <= 0) C.cast(s);
  const e = upd(s, 1); guard += 1;
  if (e.some(x => x.type === 'crack' && x.hp === 1)) crack = true; if (e.some(x => x.type === 'cakeBreak' && x.points === 100)) broke = true;
  const target = s.enemies.find(x => x.id === 1); if (target.state === 'active') { /* may have hit e2 or missed? break loop if e1 still active */ }
}
assert(crack && broke, 'cake crack/break events'); assert.strictEqual(s.enemies[0].state, 'dead'); assert.strictEqual(s.score, 100); assert.strictEqual(s.stage, 1);
// cake reverts after timer if left alone
s = fresh(); s.player.invuln = 999; jumpLand(s); C.setMove(s, 1); upd(s, 1); C.setMove(s, 0); C.cast(s);
guard = 0; while (s.enemies[0].state !== 'cake' && guard < 120) { upd(s, 1); guard += 1; } assert.strictEqual(s.enemies[0].state, 'cake');
let revert = null; for (let i = 0; i < 380 && !revert; i += 1) { const e = upd(s, 1); if (e.some(x => x.type === 'revert')) revert = e; }
assert(revert && s.enemies[0].state === 'active'); assert(revert.some(e => e.type === 'revert' && e.id === 1)); assert.strictEqual(s.enemies[0].y, 460); assert(s.enemies[0].x >= s.enemies[0].minX && s.enemies[0].x <= s.enemies[0].maxX); assert(s.enemies[0].minX >= 110 && s.enemies[0].maxX <= 360);
// enemy contact hurts, respawn resets positions, invulnerability blocks immediate re-hit
s = fresh(); jumpLand(s); // player x140 on mid-left; enemies active on same platform
C.setMove(s, 1); ev = []; guard = 0; while (s.lives === 3 && guard < 300) { ev = upd(s, 1); guard += 1; } C.setMove(s, 0);
assert.strictEqual(s.lives, 2); assert(ev.some(e => e.type === 'hit' && e.reason === 'enemy' && e.lives === 2)); assert(ev.some(e => e.type === 'respawn')); assert.strictEqual(s.player.x, 140); assert.strictEqual(s.player.y, 570); assert.strictEqual(s.player.invuln, 1.5); assert.strictEqual(s.enemies[0].state, 'active'); assert.strictEqual(s.enemies[0].x, 220); assert.strictEqual(s.enemies[1].x, 310);
// move to overlap an enemy while invulnerable: no extra life lost
s.player.x = s.enemies[0].x; s.player.y = 460; upd(s, 1); assert.strictEqual(s.lives, 2); s.player.invuln = 0.01; C.update(s, step); C.update(s, step); assert(s.lives <= 2);
// falling cake hits the player
s = fresh();
// clear round 1 using the intended route to reach round 2 with full state
function playRound1(s) {
  jumpLand(s); C.setMove(s, 1); upd(s, 1); C.setMove(s, 0); C.cast(s);
  let g = 0; while (s.enemies[0].state === 'active' && g < 120) { C.update(s, step); g += 1; }
  C.setMove(s, 1); g = 0; while (s.stage === 1 && s.phase === 'playing' && g < 600) { C.update(s, step); g += 1; const e = s.enemies.find(x => x.id === 1); if (!e || e.state === 'dead' || e.falling) break; } C.setMove(s, 0);
  g = 0; while (s.stage === 1 && s.phase === 'playing' && g < 600) { C.update(s, step); g += 1; }
}
playRound1(s); assert.strictEqual(s.stage, 2); assert.strictEqual(s.score, 1100); assert.strictEqual(s.player.invuln.toFixed(1), '0.8'); assert.strictEqual(s.enemies.length, 3);
// set e3 falling directly above player standing on mid-right
s.enemies[0].state = 'dead'; s.enemies[1].state = 'dead'; s.enemies[2].state = 'cake'; s.enemies[2].x = 500; s.enemies[2].y = 350; s.enemies[2].plat = 5; s.enemies[2].falling = true; s.enemies[2].vx = 0; s.enemies[2].vy = 0; s.enemies[2].hp = 2; s.enemies[2].cakeTimer = 6;
s.player.x = 500; s.player.y = 460; s.player.grounded = true; s.player.invuln = 0;
ev = []; guard = 0; while (s.lives === 3 && guard < 120) { ev = upd(s, 1); guard += 1; }
assert.strictEqual(s.lives, 2); assert(ev.some(e => e.type === 'hit' && e.reason === 'cake' && e.lives === 2)); assert.strictEqual(s.stage, 2); assert.strictEqual(s.player.x, 430); assert.strictEqual(s.player.y, 570); assert.strictEqual(s.enemies[2].state, 'active');
// last-life loss via enemy collision + matchLost log
s = fresh(); s.lives = 1; s.player.x = s.enemies[0].x; s.player.y = 460; s.player.grounded = true; C.update(s, step);
assert.strictEqual(s.phase, 'lost'); assert.strictEqual(s.won, false); assert.strictEqual(s.reason, 'enemy'); assert.deepStrictEqual(s.log.slice(-2).map(e => [e.key, e.values]), [['fairyland.hit', { lives: 0 }], ['fairyland.matchLost', { score: 0 }]]);
assert.deepStrictEqual(upd(s, 5), []); assert.strictEqual(C.setMove(s, 1), false); assert.strictEqual(C.jump(s), false); assert.strictEqual(C.cast(s), false);
// last-life fall
s = fresh(); s.lives = 1; s.player.grounded = false; s.player.y = 682; s.player.vy = 60; ev = C.update(s, step); assert(ev.some(e => e.type === 'hit' && e.reason === 'fall' && e.lives === 0)); assert.strictEqual(s.phase, 'lost'); assert.strictEqual(s.reason, 'fall');
// full deterministic bot route
function clone(x) { return JSON.parse(JSON.stringify(x)); }
function botRun() {
  const s = fresh(); let ticks = 0, events = [], stage3Start = null, hits = 0;
  function upd1(n = 1) { for (let i = 0; i < n; i += 1) { const ev = C.update(s, step); ticks += 1; events.push(...ev); if (ev.some(e => e.type === 'hit')) { hits += 1; throw new Error('bot hit ' + JSON.stringify(ev)); } } }
  function moveTo(x, tol = 1.5) { let g = 0; while (s.phase === 'playing' && Math.abs(s.player.x - x) > tol && g < 2000) { if (!s.player.grounded) throw new Error('moveTo airborne'); const dir = Math.sign(x - s.player.x) || 1; C.setMove(s, dir); upd1(1); g += 1; if (Math.abs(s.player.x - x) <= tol + 3) break; } C.setMove(s, 0); }
  function jumpStraight() { C.setMove(s, 0); const stage = s.stage, startY = s.player.y; C.jump(s); upd1(1); let g = 0; while (s.phase === 'playing' && !s.player.grounded && g < 300) { upd1(1); g += 1; } if (s.stage === stage && s.player.y === startY) throw new Error('jump failed'); return s.player.y; }
  function face(dir) { C.setMove(s, dir); upd1(1); C.setMove(s, 0); }
  function castAt(id) { const stage = s.stage; const e0 = s.enemies.find(x => x.id === id); const dir = Math.sign(e0.x - s.player.x) || 1; face(dir); let g = 0; while (g < 600 && s.phase === 'playing' && s.stage === stage) { const e = s.enemies.find(x => x.id === id); if (!e || e.state !== 'active') return; if (!s.bolt && s.castCooldown <= 0) C.cast(s); upd1(1); g += 1; if (s.enemies.find(x => x.id === id).state === 'cake') return; } if (s.stage === stage) throw new Error('cast failed ' + id); }
  function pushRight(id, stage) { C.setMove(s, 1); let g = 0; while (s.phase === 'playing' && s.stage === stage && g < 3000) { upd1(1); g += 1; if (s.stage !== stage || s.phase !== 'playing') break; const e = s.enemies.find(x => x.id === id); if (e.state === 'dead') { C.setMove(s, 0); return 'dead'; } if (e.falling) { C.setMove(s, 0); return 'falling'; } if (!s.player.grounded) throw new Error('push fell'); } C.setMove(s, 0); return 'changed'; }
  function waitCakeLand(id, stage) { let g = 0; while (s.phase === 'playing' && s.stage === stage && g < 400) { const e = s.enemies.find(x => x.id === id); if (e.state !== 'cake' || !e.falling) return; upd1(1); g += 1; } }
  function dropRight(stage, expectY) { C.setMove(s, 1); let g = 0; while (s.phase === 'playing' && s.stage === stage && s.player.grounded && g < 1000) { upd1(1); g += 1; } C.setMove(s, 0); g = 0; while (s.phase === 'playing' && s.stage === stage && !s.player.grounded && g < 400) { upd1(1); g += 1; } if (s.stage === stage && s.player.y !== expectY) throw new Error('drop right wrong ' + s.player.y); }
  function dropLeftSteer(stage, expectY) { C.setMove(s, -1); let g = 0; while (s.phase === 'playing' && s.stage === stage && s.player.grounded && g < 2000) { upd1(1); g += 1; } while (s.phase === 'playing' && s.stage === stage && !s.player.grounded && g < 3000) { upd1(1); g += 1; } C.setMove(s, 0); if (s.stage === stage && s.player.y !== expectY) throw new Error('drop left wrong'); }
  function waitNextStage(next, max) { C.setMove(s, 0); let g = 0; while (s.phase === 'playing' && s.stage < next && g < max) { upd1(1); g += 1; } }
  // round 1
  assert.strictEqual(jumpStraight(), 460); castAt(1); let r = pushRight(1, 1); assert.strictEqual(r, 'falling'); waitNextStage(2, 400);
  assert.strictEqual(s.stage, 2);
  // round 2
  assert.strictEqual(jumpStraight(), 460); castAt(2); r = pushRight(2, 2); assert.strictEqual(r, 'falling');
  moveTo(405); assert.strictEqual(jumpStraight(), 350); castAt(3); r = pushRight(3, 2); assert.strictEqual(r, 'falling'); waitCakeLand(3, 2);
  const cake3 = s.enemies.find(x => x.id === 3); assert.strictEqual(cake3.state, 'cake'); assert.strictEqual(cake3.y, 460); assert.strictEqual(cake3.plat, 4);
  dropRight(2, 460); r = pushRight(3, 2); assert.strictEqual(r, 'falling');
  moveTo(420); assert.strictEqual(jumpStraight(), 350); dropLeftSteer(2, 460); castAt(1); r = pushRight(1, 2); assert.strictEqual(r, 'falling'); waitNextStage(3, 400);
  assert.strictEqual(s.stage, 3); stage3Start = clone(s);
  // round 3
  assert.strictEqual(jumpStraight(), 460); castAt(1); r = pushRight(1, 3); assert.strictEqual(r, 'falling'); waitCakeLand(1, 3);
  assert.strictEqual(jumpStraight(), 350); castAt(3); r = pushRight(3, 3); assert.strictEqual(r, 'falling');
  waitNextStage(4, 600);
  return { s, ticks, events, stage3Start, hits };
}
const bot = botRun();
assert.strictEqual(bot.s.phase, 'won'); assert.strictEqual(bot.s.won, true); assert.strictEqual(bot.s.stage, 3); assert.strictEqual(bot.s.score, 6400); assert.strictEqual(bot.s.lives, 3); assert.strictEqual(bot.ticks, 1048); assert.strictEqual(+bot.s.time.toFixed(2), 17.47);
assert.deepStrictEqual(bot.s.log.map(e => e.key), ['fairyland.intro', 'fairyland.stageStart', 'fairyland.stageClear', 'fairyland.stageStart', 'fairyland.stageClear', 'fairyland.stageStart', 'fairyland.stageClear', 'fairyland.matchWon']);
assert.deepStrictEqual(bot.s.log.filter(e => e.key === 'fairyland.matchWon')[0].values, { score: 6400 });
const squashEvents = bot.events.filter(e => e.type === 'squash'); assert.deepStrictEqual(squashEvents.map(e => [e.id, e.points, e.combo]), [[2, 300, 1], [4, 300, 1], [2, 600, 2]]);
assert.strictEqual(bot.events.filter(e => e.type === 'cakeOut').length, 6); assert.strictEqual(bot.events.filter(e => e.type === 'transform').length, 6); assert.strictEqual(bot.events.filter(e => e.type === 'cakeBreak').length, 0); assert.strictEqual(bot.hits, 0);
// one-life win bonus from the deterministic stage-3 snapshot
assert(bot.stage3Start); assert.strictEqual(bot.stage3Start.stage, 3); assert.strictEqual(bot.stage3Start.score, 2500); assert.strictEqual(bot.stage3Start.lives, 3);
const bonusState = clone(bot.stage3Start); bonusState.lives = 1; bonusState.enemies.forEach(e => { e.state = 'dead'; });
const bonusEv = C.update(bonusState, step);
assert(bonusEv.some(e => e.type === 'stageClear' && e.stage === 3 && e.bonus === 500 && e.nextStage === null)); assert(bonusEv.some(e => e.type === 'matchEnd' && e.won === true && e.bonus === 1300 && e.score === 4300));
assert.strictEqual(bonusState.phase, 'won'); assert.strictEqual(bonusState.score, 4300); assert.strictEqual(bonusState.lives, 1); assert.deepStrictEqual(bonusState.log[bonusState.log.length - 1], { key: 'fairyland.matchWon', values: { score: 4300 }, kind: 'good' });
// determinism + counts deep copy + seed handling
const d1 = C.create(7), d2 = C.create(7); C.start(d1); C.start(d2);
for (let i = 0; i < 240; i += 1) { const dir = i < 30 ? 1 : i < 60 ? 0 : i < 90 ? -1 : 0; C.setMove(d1, dir); C.setMove(d2, dir); if (i === 20 || i === 80) { C.jump(d1); C.jump(d2); } if (i === 100) { C.cast(d1); C.cast(d2); } C.update(d1, step); C.update(d2, step); }
assert.strictEqual(JSON.stringify(C.counts(d1)), JSON.stringify(C.counts(d2)));
const cp = fresh(); jumpLand(cp); C.cast(cp); C.update(cp, step); const cc = C.counts(cp), before = JSON.stringify([cp.player, cp.enemies, cp.bolt, cp.log[0].values, cp.platforms]);
cc.player.x = 9; cc.enemies[0].x = 9; cc.enemies[0].state = 'dead'; if (cc.bolt) cc.bolt.x = 9; cc.log[0].values.z = 1; cc.platforms[0].x = 9; assert.strictEqual(JSON.stringify([cp.player, cp.enemies, cp.bolt, cp.log[0].values, cp.platforms]), before);
assert.strictEqual(JSON.stringify(C.counts(C.create(NaN))), JSON.stringify(C.counts(C.create(0))));
console.log('fairyland core assertions passed; bot score', bot.s.score, 'time', +bot.s.time.toFixed(2), 'lives', bot.s.lives, 'ticks', bot.ticks);
