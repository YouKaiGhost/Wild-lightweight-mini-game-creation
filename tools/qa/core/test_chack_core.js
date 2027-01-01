/*
 * test_chack_core.js - Wild mini-game workshop core-logic test.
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

const fs = require('fs'); const vm = require('vm'); const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/chack-core.js"), 'utf8'), ctx);
const C = ctx.window.ChackCore; const assert = (c, m) => { if (!c) throw new Error(m || 'assert'); };
const DT = 1 / 60;
assert(C && C.W === 720 && C.H === 640 && C.MAX_STAGE === 3 && C.STAGES.length === 3);
assert(C.BLAST_RADIUS === 84 && C.BOMB_FUSE === 1.15 && C.START_LIVES === 3 && C.HEART_POINTS === 300 && C.MONSTA_POINTS === 200);
C.STAGES.forEach((st, i) => {
  assert(st.cages.length >= 2 && st.timeLimit > 0, 'stage cages');
  for (const surface of ['floor', 'ceiling']) {
    const items = [...st.cages.filter(c => c.surface === surface).map(c => ['cage', c.x, c.x + c.w]), ...st.blocks.filter(b => b.surface === surface).map(b => ['block', b.x, b.x + b.w])].sort((a, b) => a[1] - b[1]);
    for (let j = 1; j < items.length; j++) assert(items[j][1] >= items[j - 1][2], `overlap stage ${i + 1} ${surface} ${items[j - 1]} ${items[j]}`);
    for (const m of st.monstas.filter(m => m.surface === surface)) { assert(m.minX >= C.ROOM_X0 && m.maxX <= C.ROOM_X1 && m.minX < m.maxX, 'monsta bounds'); for (const it of items) assert(m.maxX + 15 <= it[1] || m.minX - 15 >= it[2], `monsta overlaps ${JSON.stringify(it)} stage ${i + 1}`); }
  }
  for (const m of st.monstas.filter(m => m.surface === 'floor')) assert(Math.abs(st.startX - m.homeX) > C.PLAYER_HALF + 15, 'start touched by monsta');
});
// create/start/counts
let s = C.create(123);
assert(s.phase === 'ready' && s.stage === 1 && s.lives === 3 && s.maxStage === 3);
assert(C.setMove(s, 'right') === false && C.setClimb(s, true) === false && C.throwBomb(s, 'right') === false && C.drop(s) === false);
const logs = C.start(s);
assert(s.phase === 'playing' && logs.length === 2 && logs[0].key === 'chack.intro' && logs[1].key === 'chack.stageStart');
assert(s.log !== logs && s.log[0].values !== logs[0].values);
const copy = C.counts(s); copy.player.x = 999; copy.cages[0].freed = true; copy.bombs.push({}); copy.log[0].key = 'x';
assert(s.player.x === 96 && !s.cages[0].freed && s.bombs.length === 0 && s.log[0].key === 'chack.intro', 'counts deep copy');
// move + wall + cage blocks floor walk
assert(C.setMove(s, 'up') === false); assert(C.setMove(s, 'right') === true);
for (let i = 0; i < 120; i++) C.update(s, DT);
assert(Math.abs(s.player.x - (330 - C.PLAYER_HALF)) < 0.05, 'cage blocks floor walk, got ' + s.player.x);
C.setMove(s, 'left'); for (let i = 0; i < 200; i++) C.update(s, DT); C.setMove(s, null);
assert(Math.abs(s.player.x - (C.ROOM_X0 + C.PLAYER_HALF)) < 0.05, 'wall stop ' + s.player.x);
// climb blocked under ceiling cage
s.player.x = 310; C.setClimb(s, true); for (let i = 0; i < 120; i++) C.update(s, DT);
assert(s.player.state === 'climb' && s.player.extend < C.CLIMB_REACH - 50 && s.player.surface === 'floor', 'ceiling cage blocks climb ' + JSON.stringify(s.player));
C.setClimb(s, false); for (let i = 0; i < 60; i++) C.update(s, DT); assert(s.player.state === 'walk' && s.player.surface === 'floor');
// ceiling walk reaches cage & stops
s = C.create(); C.start(s); s.player.x = 96; C.setClimb(s, true); for (let i = 0; i < 120; i++) { C.update(s, DT); if (s.player.surface === 'ceiling') break; }
assert(s.player.surface === 'ceiling' && s.player.state === 'walk', 'ceiling reached ' + JSON.stringify(s.player));
C.setClimb(s, false); C.setMove(s, 'right'); for (let i = 0; i < 180; i++) C.update(s, DT);
assert(Math.abs(s.player.x - (300 - C.PLAYER_HALF)) < 0.05, 'ceiling cage blocks walk ' + s.player.x);
C.setMove(s, null); assert(C.drop(s) === true); for (let i = 0; i < 30; i++) C.update(s, DT); assert(s.player.surface === 'floor' && s.player.state === 'walk', 'dropped');
assert(C.drop(s) === false);
// stage 1 bomb: floor cage via bounce; one bomb per side; ceiling cage via bounce
s = C.create(); C.start(s); assert(C.throwBomb(s, 'right') === true); assert(s.bombs.length === 1 && C.throwBomb(s, 'right') === false, 'one bomb per side'); assert(s.bombs[0].vx > 0 && s.bombs[0].surface === 'floor');
assert(C.throwBomb(s, 'left') === true && s.bombs.length === 2, 'left and right independently'); // left bomb will hit wall etc.
// clear left bomb out of the way via update? We want controlled test without extra bomb: recreate
s = C.create(); C.start(s); C.throwBomb(s, 'right'); let evs = [];
for (let i = 0; i < 80; i++) evs = evs.concat(C.update(s, DT));
assert(s.bombs.length === 0 && s.cages[0].freed && s.heartsFreed === 1 && s.score === 300 && !s.exitOpen, 'floor cage freed ' + JSON.stringify(C.counts(s)));
assert(evs.some(e => e.type === 'explode') && evs.some(e => e.type === 'heart' && e.id === 1), 'events');
// climb at start 96 (after walk back) and free ceiling cage
C.setMove(s, 'left'); for (let i = 0; i < 200; i++) C.update(s, DT); C.setMove(s, null); assert(Math.abs(s.player.x - 55) < 0.1, 'back to wall');
s.player.x = 96; C.setClimb(s, true); for (let i = 0; i < 200; i++) { C.update(s, DT); if (s.player.surface === 'ceiling') break; } C.setClimb(s, false);
assert(s.player.surface === 'ceiling' && s.player.x === 96, 'climbed at 96');
assert(C.throwBomb(s, 'right') === true); evs = []; for (let i = 0; i < 90; i++) evs = evs.concat(C.update(s, DT));
assert(s.cages[1].freed && s.exitOpen === true && s.score === 600, 'ceiling cage freed, exit open ' + JSON.stringify(C.counts(s))); assert(evs.some(e => e.type === 'exitOpen'));
// walk through ceiling exit -> stage 2
C.setMove(s, 'right'); for (let i = 0; i < 400 && s.stage === 1; i++) { evs = C.update(s, DT); if (s.stage === 2) break; } C.setMove(s, null);
assert(s.stage === 2 && s.score === 1100 && s.cages.length === 3 && s.player.invuln > 0.6 && s.player.x < 100, 'stage 2 start ' + JSON.stringify(C.counts(s).player));
assert(s.log.slice(-2).map(e => e.key).join(',') === 'chack.stageClear,chack.stageStart', 'stage 2 log');
// stage 2: left cage via right bomb
C.throwBomb(s, 'right'); for (let i = 0; i < 80; i++) C.update(s, DT);
assert(s.cages[0].freed && s.heartsFreed === 1 && s.score === 1400, 'stage 2 left cage ' + s.cages[0].freed);
// walk to x=260 (not through floor block at 580 etc.) and throw right to free floor cage D and KO monsta
C.setMove(s, 'right'); for (let i = 0; i < 240 && s.player.x < 260; i++) C.update(s, DT); C.setMove(s, null);
assert(Math.abs(s.player.x - 260) < 6, 'reached 260 ' + s.player.x);
const scoreBefore = s.score; C.throwBomb(s, 'right'); evs = []; for (let i = 0; i < 80; i++) evs = evs.concat(C.update(s, DT));
assert(s.cages[1].freed && s.score === scoreBefore + 500 && s.monstas[0].state === 'ko' && s.monstas[0].respawnTimer > 4.5, 'stage 2 right cage + monsta KO ' + JSON.stringify({ c: s.cages, m: s.monstas, sc: s.score, ev: evs.map(e => e.type) }));
// climb at 260, bounce-bomb the ceiling cage
C.setClimb(s, true); for (let i = 0; i < 200; i++) { C.update(s, DT); if (s.player.surface === 'ceiling') break; } C.setClimb(s, false); assert(s.player.surface === 'ceiling', 'stage2 ceiling');
C.throwBomb(s, 'right'); for (let i = 0; i < 90; i++) C.update(s, DT);
assert(s.cages[2].freed && s.exitOpen && s.score === scoreBefore + 800, 'stage2 ceiling cage ' + JSON.stringify(s.cages));
// walk ceiling to x<=505, throw right to KO ceiling monsta, then exit
C.setMove(s, 'right'); for (let i = 0; i < 300 && s.player.x < 505; i++) C.update(s, DT); C.setMove(s, null);
assert(s.monstas[1].state === 'active', 'ceiling monsta active'); C.throwBomb(s, 'right');
for (let i = 0; i < 80; i++) C.update(s, DT);
assert(s.monstas[1].state === 'ko' && s.monstas[1].respawnTimer > 4.5, 'ceiling monsta KO ' + JSON.stringify(s.monstas[1]));
C.setMove(s, 'right'); for (let i = 0; i < 400 && s.stage === 2; i++) C.update(s, DT); C.setMove(s, null);
assert(s.stage === 3, 'reached stage 3');
const expectedAfter2 = 2900; // three cages, two monstas, room bonus 500
assert(s.score === expectedAfter2, 'score after stage 2 = ' + s.score + ' expected ' + expectedAfter2);
assert(s.lives === 3 && s.player.invuln > 0.6, 'stage 3 state');
// verify stage 3 initial layout
assert(s.cages.length === 4 && s.cages.every(c => !c.freed) && s.monstas.length === 2);
// live shots check? Now run a clean deterministic full bot from scratch.
function runBot(maxTicks = 3600) {
  const st = C.create(); C.start(st); const events = []; let ticks = 0; let step = 0, wait = 0, waitCond = null;
  const set = (dir) => C.setMove(st, dir);
  const plan = [
    { wait: () => st.bombs.length === 0, run: () => C.throwBomb(st, 'right') }, // stage1 floor cage
    { wait: () => st.cages[0].freed, run: () => { set('left'); } },
    { wait: () => st.player.x <= 97, run: () => { set(null); st.player.x = 96; C.setClimb(st, true); } },
    { wait: () => st.player.surface === 'ceiling', run: () => { C.setClimb(st, false); C.throwBomb(st, 'right'); } },
    { wait: () => st.cages[1].freed && st.exitOpen, run: () => { set('right'); } },
    { wait: () => st.stage === 2, run: () => { set(null); C.throwBomb(st, 'right'); } },
    { wait: () => st.cages[0].freed && st.bombs.length === 0, run: () => { set('right'); } },
    { wait: () => st.player.x >= 260, run: () => { set(null); C.throwBomb(st, 'right'); } },
    { wait: () => st.cages[1].freed && st.monstas[0].state === 'ko' && st.bombs.length === 0, run: () => { st.player.x = 250; C.setClimb(st, true); } },
    { wait: () => st.player.surface === 'ceiling', run: () => { C.setClimb(st, false); C.throwBomb(st, 'right'); } },
    { wait: () => st.cages[2].freed && st.exitOpen && st.bombs.length === 0, run: () => { set('right'); } },
    { wait: () => st.player.x >= 505, run: () => { set(null); C.throwBomb(st, 'right'); } },
    { wait: () => st.monstas[1].state === 'ko', run: () => { set('right'); } },
    { wait: () => st.stage === 3, run: () => { set(null); C.throwBomb(st, 'right'); } },
    { wait: () => st.cages[0].freed && st.bombs.length === 0, run: () => { set('right'); } },
    { wait: () => st.player.x >= 220, run: () => { set(null); C.throwBomb(st, 'right'); } },
    { wait: () => st.cages[1].freed && st.monstas[0].state === 'ko' && st.bombs.length === 0, run: () => { st.player.x = 250; C.setClimb(st, true); } },
    { wait: () => st.player.surface === 'ceiling', run: () => { C.setClimb(st, false); C.throwBomb(st, 'right'); } },
    { wait: () => st.cages[2].freed && st.bombs.length === 0, run: () => { set('right'); } },
    { wait: () => st.player.x >= 330, run: () => { set(null); C.drop(st); } },
    { wait: () => st.player.surface === 'floor' && st.player.state === 'walk', run: () => { set('right'); } },
    { wait: () => st.player.x >= 435, run: () => { set(null); C.setClimb(st, true); } },
    { wait: () => st.player.surface === 'ceiling', run: () => { C.setClimb(st, false); C.throwBomb(st, 'left'); } },
    { wait: () => st.cages[3].freed && st.exitOpen, run: () => { set('right'); } },
    { wait: () => st.player.x >= 505, run: () => { set(null); C.throwBomb(st, 'right'); } },
    { wait: () => st.monstas[1].state === 'ko', run: () => { set('right'); } },
    { wait: () => st.phase !== 'playing', run: () => {} }
  ];
  let pi = 0;
  for (let i = 0; i < maxTicks && st.phase === 'playing'; i++) {
    if (pi < plan.length && plan[pi].wait()) { plan[pi].run(); pi++; }
    const e = C.update(st, DT); if (e.length) events.push(...e); ticks++;
    if (st.phase !== 'playing') break;
  }
  return { st, events, ticks, pi, planLen: plan.length };
}
const r = runBot();
console.log('BOT', JSON.stringify({ phase: r.st.phase, stage: r.st.stage, score: r.st.score, lives: r.st.lives, time: +r.st.time.toFixed(2), ticks: r.ticks, pi: r.pi, planLen: r.planLen, cages: r.st.cages.map(c => c.freed), monstas: r.st.monstas.map(m => m.state), hearts: r.st.heartsFreed, logTail: r.st.log.slice(-4) }, null, 0));
if (r.st.phase !== 'won') throw new Error('bot did not win: ' + JSON.stringify(C.counts(r.st).player) + ' pi=' + r.pi);
assert(r.st.phase === 'won' && r.st.won && r.st.reason === 'exit' && r.st.lives === 3 && r.st.score === 300 * 9 + 200 * 4 + 500 * 3 + 1000 + 3 * 300, 'final score ' + r.st.score);
assert(r.events.some(e => e.type === 'matchEnd' && e.won), 'matchEnd event');
// determinism: second run gives same score/time/ticks
const r2 = runBot(); assert(r2.st.score === r.st.score && r2.ticks === r.ticks && +r2.st.time.toFixed(3) === +r.st.time.toFixed(3), 'deterministic');
// loss via timer: move to corner and wait; each timeout costs a life until lost
s = C.create(); C.start(s); s.timeLeft = 0.01; let hitEv = C.update(s, DT);
assert(s.lives === 2 && s.player.x === 96 && s.player.surface === 'floor' && s.player.invuln > 1.4 && s.timeLeft === C.STAGES[0].timeLimit && hitEv.some(e => e.type === 'hit' && e.reason === 'time'), 'timeout hit and reset ' + JSON.stringify(C.counts(s)));
hitEv = C.update(s, 1 / 60); // deplete again? timeLeft reset to 30, so manually:
s.lives = 1; s.timeLeft = 0.01; hitEv = C.update(s, DT);
assert(s.phase === 'lost' && s.reason === 'time' && s.lives === 0 && s.log.slice(-2).map(e => e.key).join(',') === 'chack.hit,chack.matchLost', 'timeout loss ' + JSON.stringify(s.log.slice(-2)));
// monsta contact + invuln
s = C.create(); C.start(s); s.player.x = 440; s.monstas[0].minX = 350; s.monstas[0].maxX = 600; s.monstas[0].x = 430; s.monstas[0].homeX = 430; s.monstas[0].dir = 1;
hitEv = C.update(s, DT); assert(s.lives === 2 && s.player.x === 96 && s.log.slice(-1)[0].key === 'chack.hit', 'monsta hit');
// invulnerability ignores contact during window
s.player.invuln = 1.0; let before = s.lives; /* resetAfterHit cleared monsters, simulate overlap while invuln */
s.player.x = 440; s.player.invuln = 1.0; s.monstas[0].x = 440; s.monstas[0].minX = 430; s.monstas[0].maxX = 450; s.monstas[0].dir = 1;
C.update(s, DT); assert(s.lives === before, 'invuln ignores contact');
console.log('chack core assertions passed; bot score', r.st.score, 'time', r.st.time.toFixed(2), 'lives', r.st.lives, 'ticks', r.ticks);
