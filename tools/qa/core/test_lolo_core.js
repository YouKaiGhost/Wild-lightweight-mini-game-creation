/*
 * test_lolo_core.js - Wild mini-game workshop core-logic test.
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
require(path.join(REPO_ROOT, "docs/lolo-core.js"));
const C = window.LoloCore, step = 1 / 60;
function fresh() { const s = C.create(1); C.start(s); return s; }
function upd(s, n = 1, out) { const evs = []; for (let i = 0; i < n; i += 1) { const ev = C.update(s, step); evs.push(...ev); if (out) out.push(...ev); if (s.phase !== 'playing') break; } return evs; }
function stepDir(s, dir, max = 40) {
  const evs = []; C.setMove(s, dir);
  for (let i = 0; i < max; i += 1) { const ev = C.update(s, step); evs.push(...ev); if (ev.some(e => e.type === 'step' || e.type === 'stageClear' || e.type === 'matchEnd')) break; }
  C.setMove(s, null); return evs;
}
// creation, constants, stages sanity
const c = C.create(1);
assert.deepStrictEqual({ phase: c.phase, stage: c.stage, maxStage: c.maxStage, score: c.score, lives: c.lives, time: c.time, won: c.won, reason: c.reason, moveDir: c.moveDir, shots: c.shots, heartsCollected: c.heartsCollected, totalHearts: c.totalHearts, chestOpen: c.chestOpen, log: c.log.length }, { phase: 'ready', stage: 1, maxStage: 3, score: 0, lives: 3, time: 0, won: false, reason: null, moveDir: null, shots: 0, heartsCollected: 0, totalHearts: 3, chestOpen: false, log: 0 });
assert.deepStrictEqual(c.player, { c: 1, r: 1, facing: 'down', invuln: 0 });
assert.deepStrictEqual(c.chest, { c: 9, r: 7 }); assert.deepStrictEqual(c.start, { c: 1, r: 1 });
assert.deepStrictEqual(C.STAGES.map(s => [s.id, s.key, s.map.length, s.map.every(row => row.length === C.COLS)]), [[1,'gate',9,true],[2,'vault',9,true],[3,'chamber',9,true]]);
assert.deepStrictEqual(C.STAGES.map(s => [s.id, s.enemies.length, s.map.join('').split('').filter(ch => ch === 'H').length, s.map.join('').split('').filter(ch => ch === 'S').length, s.map.join('').split('').filter(ch => ch === 'B').length]), [[1,1,2,1,1],[2,2,3,1,1],[3,3,4,1,2]]);
assert.deepStrictEqual({ W:C.W,H:C.H,HEADER_H:C.HEADER_H,COLS:C.COLS,ROWS:C.ROWS,CELL:C.CELL,GRID_X:C.GRID_X,GRID_Y:C.GRID_Y,STEP_TIME:C.STEP_TIME,START_LIVES:C.START_LIVES,INVULN_TIME:C.INVULN_TIME,CAST_COOLDOWN:C.CAST_COOLDOWN,SHOTS_PER_SPECIAL:C.SHOTS_PER_SPECIAL,MAX_SHOTS:C.MAX_SHOTS,HEART_POINTS:C.HEART_POINTS,ROOM_BONUS:C.ROOM_BONUS,WIN_BONUS:C.WIN_BONUS,LIFE_BONUS:C.LIFE_BONUS,EGG_TIME:C.EGG_TIME,RESPAWN_TIME:C.RESPAWN_TIME,MAX_STAGE:C.MAX_STAGE }, { W:720,H:640,HEADER_H:58,COLS:11,ROWS:9,CELL:52,GRID_X:74,GRID_Y:108,STEP_TIME:0.14,START_LIVES:3,INVULN_TIME:1.5,CAST_COOLDOWN:0.28,SHOTS_PER_SPECIAL:2,MAX_SHOTS:6,HEART_POINTS:100,ROOM_BONUS:500,WIN_BONUS:1000,LIFE_BONUS:300,EGG_TIME:6,RESPAWN_TIME:4,MAX_STAGE:3 });
assert.strictEqual(C.cellX(0), 100); assert.strictEqual(C.cellX(10), 620); assert.strictEqual(C.cellY(0), 134); assert.strictEqual(C.cellY(8), 550);
for (const st of C.STAGES) {
  assert.strictEqual(st.map.length, C.ROWS); for (const row of st.map) assert.strictEqual(row.length, C.COLS);
  for (let i = 0; i < C.ROWS; i += 1) { assert.strictEqual(st.map[i][0], '#'); assert.strictEqual(st.map[i][C.COLS - 1], '#'); }
  assert(/^#+$/.test(st.map[0]) && /^#+$/.test(st.map[C.ROWS - 1]));
  const flat = st.map.join(''); assert.strictEqual(flat.split('L').length - 1, 1); assert.strictEqual(flat.split('C').length - 1, 1);
  // every non-wall cell (and heart/start/chest) connected when blocks were floor: treat B as wall for connectivity? ensure hearts reachable ignoring blocks/enemies
  const startIdx = flat.indexOf('L'); const sr = Math.floor(startIdx / C.COLS), sc = startIdx % C.COLS;
  const seen = new Set([sc + ',' + sr]), q = [[sc, sr]];
  while (q.length) { const [cc, rr] = q.shift(); for (const d of Object.values(C.DIRS)) { const nc = cc + d.dc, nr = rr + d.dr, k = nc + ',' + nr; if (nc < 0 || nc >= C.COLS || nr < 0 || nr >= C.ROWS) continue; const ch = st.map[nr][nc]; if (ch === '#' || seen.has(k)) continue; seen.add(k); q.push([nc, nr]); } }
  for (const ch of ['H','S','C']) { let found = false; for (let r = 0; r < C.ROWS; r += 1) for (let c = 0; c < C.COLS; c += 1) if (st.map[r][c] === ch) assert(seen.has(c + ',' + r), 'unreachable ' + ch + ' in stage ' + st.id + ' at ' + c + ',' + r); }
  for (const e of st.enemies) { assert(!st.map[e.r] || st.map[e.r][e.c] !== '#'); }
}
// start logs + invalid inputs
const started = C.start(c); assert.deepStrictEqual(started.map(e => e.key), ['lolo.intro', 'lolo.stageStart']); assert.deepStrictEqual(started[1].values, { stage: 1 }); started[0].key = 'x'; assert.strictEqual(c.log[0].key, 'lolo.intro');
assert.deepStrictEqual(C.update(c, 0), []); assert.deepStrictEqual(C.update(c, NaN), []); assert.deepStrictEqual(C.update(c, -1), []); assert.strictEqual(c.time, 0);
assert.strictEqual(C.setMove(C.create(1), 'up'), false); assert.strictEqual(C.cast(C.create(1)), false);
assert.strictEqual(C.setMove(c, 'diagonal'), false); assert.strictEqual(C.setMove(c, 'down'), true); assert.strictEqual(c.moveDir, 'down'); assert.strictEqual(C.setMove(c, null), true); assert.strictEqual(c.moveDir, null);
// movement, facing, walls, heart + special shots
let s = fresh(); let ev = stepDir(s, 'down'); assert(ev.some(e => e.type === 'step' && e.c === 1 && e.r === 2)); assert.strictEqual(s.player.facing, 'down'); assert.strictEqual(s.player.c, 1); assert.strictEqual(s.player.r, 2);
ev = stepDir(s, 'left'); assert(!ev.some(e => e.type === 'step')); assert.strictEqual(s.player.c, 1); assert.strictEqual(s.player.facing, 'left');
// go down col1 to S(1,7): collect heart 3, +2 shots
s = fresh(); for (let i = 0; i < 6; i += 1) stepDir(s, 'down'); assert.deepStrictEqual([s.player.c, s.player.r], [1, 7]); assert.strictEqual(s.heartsCollected, 1); assert.strictEqual(s.score, 100); assert.strictEqual(s.shots, 2); assert.strictEqual(s.hearts.find(h => h.special).taken, true); assert.strictEqual(s.chestOpen, false);
// closed chest blocks; reach it from (8,7) and try moving right
s.player.c = 8; s.player.r = 7; ev = stepDir(s, 'right'); assert(!ev.some(e => e.type === 'step')); assert.deepStrictEqual([s.player.c, s.player.r], [8, 7]);
// push block right twice and into wall limit
s = fresh(); s.player.c = 4; s.player.r = 6; s.player.facing = 'right';
ev = stepDir(s, 'right'); assert(ev.some(e => e.type === 'push' && e.kind === 'block' && e.c === 6 && e.r === 6)); assert.deepStrictEqual([s.player.c, s.player.r], [5, 6]); assert.deepStrictEqual([s.blocks[0].c, s.blocks[0].r], [6, 6]);
ev = stepDir(s, 'right'); assert(ev.some(e => e.type === 'push' && e.c === 7)); assert.deepStrictEqual([s.player.c, s.player.r], [6, 6]); assert.deepStrictEqual([s.blocks[0].c, s.blocks[0].r], [7, 6]);
// push to wall limit c9; next push blocked
stepDir(s, 'right'); stepDir(s, 'right'); assert.deepStrictEqual([s.blocks[0].c, s.player.c], [9, 8]); ev = stepDir(s, 'right'); assert(!ev.some(e => e.type === 'push' || e.type === 'step')); assert.deepStrictEqual([s.blocks[0].c, s.player.c], [9, 8]);
// magic shots: egg enemy, push egg, blast, respawn; blocked shot consumes shot with no hit
s = fresh(); s.player.c = 6; s.player.r = 3; s.player.facing = 'right'; s.shots = 2; s.hearts.find(h => h.c === 8 && h.r === 3).taken = true; // clear cell right for egg push
const e1 = s.enemies[0]; e1.c = 7; e1.r = 3; e1.moveTimer = 99; // freeze movement for unit test
C.cast(s); ev = upd(s, 1); assert(ev.some(e => e.type === 'cast' && e.hit === 'active' && e.id === 1)); ev.push(...upd(s, 2)); assert(s.enemies[0].state === 'egg'); assert.strictEqual(s.shots, 1); assert(s.enemies[0].eggTimer > 5.9); assert(ev.some(e => e.type === 'egg' && e.id === 1));
// push egg right from (6,3) into (8,3) (heart there is taken)
ev = stepDir(s, 'right'); assert(ev.some(e => e.type === 'push' && e.kind === 'egg' && e.c === 8 && e.r === 3)); assert.deepStrictEqual([s.player.c, s.player.r], [7, 3]); assert.deepStrictEqual([s.enemies[0].c, s.enemies[0].r, s.enemies[0].state], [8, 3, 'egg']);
// cannot push egg into wall / active? push right to (9,3) then blocked by wall c10
stepDir(s, 'right'); assert.deepStrictEqual([s.player.c, s.enemies[0].c], [8, 9]); ev = stepDir(s, 'right'); assert(!ev.some(e => e.type === 'push' || e.type === 'step')); assert.deepStrictEqual([s.player.c, s.enemies[0].c], [8, 9]);
// second cast from (8,3) facing right hits egg at (9,3) and blasts it away
s.shots = 1; s.castCooldown = 0; C.cast(s); ev = upd(s, 1); ev.push(...upd(s, 2)); assert(s.enemies[0].state === 'gone'); assert.strictEqual(s.shots, 0); assert(ev.some(e => e.type === 'blast' && e.id === 1)); assert.deepStrictEqual([s.enemies[0].c, s.enemies[0].r], [9, 3]);
// respawns at home after 4s (player moves away to avoid blocking home)
s.player.c = 8; s.player.r = 3; s.moveDir = null; for (let i = 0; i < 245; i += 1) upd(s, 1); assert.strictEqual(s.enemies[0].state, 'active'); assert.deepStrictEqual([s.enemies[0].c, s.enemies[0].r, s.enemies[0].dir], [7, 3, 'left']);
// shot with 0 shots does nothing; blocked shot consumes a shot
s = fresh(); C.cast(s); ev = upd(s, 2); assert(!ev.some(e => e.type === 'cast')); s.shots = 1; s.player.c = 4; s.player.r = 3; s.player.facing = 'right'; // wall c5 blocks line to enemy in right chamber
C.cast(s); ev = upd(s, 2); assert(ev.some(e => e.type === 'cast' && e.hit === null)); assert.strictEqual(s.shots, 0); assert.strictEqual(s.enemies[0].state, 'active');
// egg reverts after 6s
s = fresh(); s.player.c = 6; s.player.r = 3; s.player.facing = 'right'; s.shots = 1; s.enemies[0].c = 7; s.enemies[0].r = 3; s.enemies[0].moveTimer = 99;
C.cast(s); upd(s, 3); assert.strictEqual(s.enemies[0].state, 'egg'); let revert = null; for (let i = 0; i < 400 && !revert; i += 1) { const e = upd(s, 1); if (e.some(x => x.type === 'revert')) revert = e; } assert(revert); assert.strictEqual(s.enemies[0].state, 'active'); assert.deepStrictEqual([s.enemies[0].c, s.enemies[0].r], [7, 3]);
// enemy patrol bounce and contact -> respawn preserves hearts/score, resets blocks/enemies, grants invulnerability
s = fresh(); stepDir(s, 'down'); // move away? actually path test: set known state
s = fresh(); const h = s.hearts.find(x => x.c === 8 && x.r === 3); h.taken = true; s.heartsCollected = 1; s.score = 100; s.blocks[0].c = 8; s.blocks[0].r = 6; // moved block to verify reset
s.player.c = 8; s.player.r = 3; s.player.invuln = 0; const en = s.enemies[0]; en.c = 7; en.r = 3; en.dir = 'right'; en.moveTimer = 0.02;
ev = []; for (let i = 0; i < 20 && s.lives === 3; i += 1) { const e = C.update(s, step); ev.push(...e); }
assert.strictEqual(s.lives, 2); assert(ev.some(e => e.type === 'hit' && e.lives === 2)); assert(ev.some(e => e.type === 'respawn')); assert.deepStrictEqual([s.player.c, s.player.r], [1, 1]); assert.strictEqual(s.player.invuln, 1.5); assert.deepStrictEqual([s.enemies[0].c, s.enemies[0].r, s.enemies[0].state, s.enemies[0].dir], [7, 3, 'active', 'left']); assert.deepStrictEqual([s.blocks[0].c, s.blocks[0].r], [5, 6]); assert.strictEqual(s.heartsCollected, 1); assert.strictEqual(s.score, 100); assert(h.taken);
// invulnerability prevents damage while position overlaps enemy
s.player.c = 8; s.player.r = 3; en.c = 7; en.r = 3; en.dir = 'right'; en.moveTimer = 0.02; upd(s, 10); assert.strictEqual(s.lives, 2);
// patrol bounce at wall (with player out of way, invulnerable)
s = fresh(); s.player.invuln = 999; s.player.c = 1; s.player.r = 1; const e2 = s.enemies[0]; e2.c = 9; e2.r = 3; e2.dir = 'right'; e2.moveTimer = 0.02; ev = []; for (let i = 0; i < 30; i += 1) ev.push(...upd(s, 1)); assert.strictEqual(e2.dir, 'left'); assert(e2.c === 8 && e2.r === 3); // bounced at the wall and walked back
// last-life enemy contact -> lost
s = fresh(); s.lives = 1; s.player.c = 8; s.player.r = 3; s.player.invuln = 0; const e3 = s.enemies[0]; e3.c = 7; e3.r = 3; e3.dir = 'right'; e3.moveTimer = 0.02; ev = []; for (let i = 0; i < 20 && s.phase === 'playing'; i += 1) ev.push(...C.update(s, step));
assert.strictEqual(s.phase, 'lost'); assert.strictEqual(s.won, false); assert.strictEqual(s.reason, 'enemy'); assert(ev.some(e => e.type === 'hit' && e.lives === 0)); assert(ev.some(e => e.type === 'matchEnd' && e.won === false && e.reason === 'enemy')); assert.deepStrictEqual(s.log.slice(-2).map(e => [e.key, e.values]), [['lolo.hit', { lives: 0 }], ['lolo.matchLost', { score: 0 }]]); assert.deepStrictEqual(C.update(s, step), []); assert.strictEqual(C.setMove(s, 'up'), false); assert.strictEqual(C.cast(s), false);
// collecting the last heart opens the chest; stepping on the open chest clears the room
s = fresh(); s.hearts.forEach(x => { if (!(x.c === 8 && x.r === 1)) x.taken = true; }); s.heartsCollected = s.totalHearts - 1; s.score = 200; s.player.c = 8; s.player.r = 2; s.player.facing = 'down'; s.enemies.forEach(e => { e.moveTimer = 99; });
ev = stepDir(s, 'up'); assert(s.hearts.find(x => x.c === 8 && x.r === 1).taken); assert.strictEqual(s.heartsCollected, 3); assert.strictEqual(s.score, 300); assert.strictEqual(s.chestOpen, true); assert(ev.some(e => e.type === 'heart' && e.points === 100 && e.found === 3 && e.total === 3)); assert(ev.some(e => e.type === 'chestOpen' && e.c === 9 && e.r === 7));
s.player.c = 8; s.player.r = 7; ev = stepDir(s, 'right'); assert(ev.some(e => e.type === 'stageClear' && e.stage === 1 && e.bonus === 500 && e.nextStage === 2)); assert(ev.some(e => e.type === 'stageStart' && e.stage === 2)); assert.strictEqual(s.stage, 2); assert.strictEqual(s.score, 800); assert.strictEqual(s.lives, 3); assert.strictEqual(s.shots, 0); assert.strictEqual(s.totalHearts, 4); assert.strictEqual(s.chestOpen, false); assert.deepStrictEqual(s.player, { c: 1, r: 1, facing: 'down', invuln: 0.8 }); assert.deepStrictEqual(s.log.slice(-2).map(e => [e.key, e.values]), [['lolo.stageClear', { stage: 1, bonus: 500 }], ['lolo.stageStart', { stage: 2 }]]);
// full deterministic bot route with wait-search segments and magic shots in room 3
function clone(x) { return JSON.parse(JSON.stringify(x)); }
const DIRNAME = { u: 'up', d: 'down', l: 'left', r: 'right' };
function botRun() {
  const s = fresh(); let ticks = 0; const events = []; let stage3Start = null;
  function runSegment(st, waitTicks, moves) {
    const lives = st.lives, startStage = st.stage, evs = []; C.setMove(st, null);
    const tick = () => { ticks += 1; const ev = C.update(st, step); evs.push(...ev); return ev; };
    for (let i = 0; i < waitTicks; i += 1) if (tick().some(e => e.type === 'hit')) return { ok: false, evs };
    for (const mv of moves) {
      C.setMove(st, DIRNAME[mv]); let moved = false, guard = 0;
      while (guard < 40 && st.phase === 'playing' && st.stage === startStage) { const ev = tick(); guard += 1; if (ev.some(e => e.type === 'hit')) return { ok: false, evs }; if (ev.some(e => e.type === 'step')) { moved = true; break; } }
      C.setMove(st, null); if (!moved && st.stage === startStage && st.phase === 'playing') return { ok: false, evs };
    }
    return { ok: true, evs };
  }
  function play(segments) {
    for (const seg of segments) {
      if (s.stage === 3 && !stage3Start) stage3Start = clone(s);
      let found = null;
      for (let w = 0; w <= 240; w += 1) { const cp = clone(s); cp.moveDir = s.moveDir; const savedTicks = ticks; C.setMove(cp, null); let ok = true; for (let i = 0; i < w && ok; i += 1) { const ev = C.update(cp, step); if (ev.some(e => e.type === 'hit')) ok = false; } if (ok) { for (const mv of seg.moves) { const ss = cp.stage, lives = cp.lives; C.setMove(cp, DIRNAME[mv]); let moved = false, g = 0; while (g < 40 && cp.phase === 'playing' && cp.stage === ss) { const ev = C.update(cp, step); g += 1; if (ev.some(e => e.type === 'hit')) { ok = false; break; } if (ev.some(e => e.type === 'step')) { moved = true; break; } } C.setMove(cp, null); if (!ok || (!moved && cp.stage === ss && cp.phase === 'playing')) { ok = false; break; } } } ticks = savedTicks; if (ok && cp.lives === s.lives) { found = w; break; } }
      if (found === null) throw new Error('no safe wait for segment ' + JSON.stringify(seg.moves) + ' stage ' + s.stage);
      // run real segment while counting ticks correctly: waiting ticks plus step loop is handled inside runSegment using shared ticks
      const before = ticks;
      const r = runSegment(s, found, seg.moves); assert(r.ok); events.push(...r.evs);
    }
  }
  play([{ moves:['d','d','d','d','d','d'] }, { moves:['u'] }, { moves:['r','r','r'] }, { moves:['r','r'] }, { moves:['u','u'] }, { moves:['u','r','r','u','u'] }, { moves:['d','d','d','d','d','d','r'] }]);
  play([{ moves:['d','d','d','d'] }, { moves:['d'] }, { moves:['r'] }, { moves:['l','d'] }, { moves:['u','u','u'] }, { moves:['r','r','r','r','r'] }, { moves:['u','u','u','r','r','r','d','d','l'] }, { moves:['d','d','d','d'] }]);
  assert.strictEqual(s.stage, 3); if (!stage3Start) stage3Start = clone(s);
  play([{ moves:['d','d','d','d'] }, { moves:['r'] }, { moves:['l','d','d'] }, { moves:['u','u','u'] }, { moves:['u','r','r','r','r','r'] }, { moves:['u','u','r','r','l','l','d'] }, { moves:['d','d','d','r','r','r','u'] }]);
  assert.deepStrictEqual([s.player.c, s.player.r, s.player.facing], [9, 4, 'up']);
  const e1 = s.enemies.find(e => e.id === 1); let guard = 0;
  while (!(e1.state === 'active' && e1.c === 9 && e1.r === 3) && guard < 400) { C.setMove(s, null); const ev = C.update(s, step); ticks += 1; guard += 1; if (ev.some(e => e.type === 'hit')) throw new Error('hit waiting to cast'); }
  assert(e1.state === 'active' && e1.c === 9 && e1.r === 3);
  C.cast(s); const cev1 = []; for (let i = 0; i < 20 && e1.state === 'active'; i += 1) { const ev = C.update(s, step); ticks += 1; cev1.push(...ev); } assert.strictEqual(e1.state, 'egg'); events.push(...cev1);
  guard = 0; const cev2 = []; while (s.castCooldown > 0 && guard < 100) { const ev = C.update(s, step); ticks += 1; guard += 1; cev2.push(...ev); if (ev.some(e => e.type === 'hit')) throw new Error('hit waiting cast cd'); }
  C.cast(s); for (let i = 0; i < 20 && e1.state === 'egg'; i += 1) { const ev = C.update(s, step); ticks += 1; cev2.push(...ev); } assert.strictEqual(e1.state, 'gone'); events.push(...cev2);
  play([{ moves:['u','l','r','d','d','d','d','l'] }]);
  return { s, ticks, events, stage3Start };
}
const bot = botRun();
assert.strictEqual(bot.s.phase, 'won'); assert.strictEqual(bot.s.won, true); assert.strictEqual(bot.s.stage, 3); assert.strictEqual(bot.s.score, 4600); assert.strictEqual(bot.s.lives, 3); assert.strictEqual(+bot.s.time.toFixed(2), 6.17); assert(bot.ticks >= 365 && bot.ticks <= 375, 'ticks ' + bot.ticks);
assert.strictEqual(bot.events.filter(e => e.type === 'heart').length, 12); assert.strictEqual(bot.events.filter(e => e.type === 'push').length, 6); assert.strictEqual(bot.events.filter(e => e.type === 'egg').length, 1); assert.strictEqual(bot.events.filter(e => e.type === 'blast').length, 1); assert.strictEqual(bot.events.filter(e => e.type === 'hit').length, 0);
assert.deepStrictEqual(bot.s.log.map(e => e.key), ['lolo.intro', 'lolo.stageStart', 'lolo.stageClear', 'lolo.stageStart', 'lolo.stageClear', 'lolo.stageStart', 'lolo.stageClear', 'lolo.matchWon']);
assert.deepStrictEqual(bot.s.log.filter(e => e.key === 'lolo.matchWon')[0].values, { score: 4600 });
// win bonus with one life left from the stage-3 snapshot
assert(bot.stage3Start); assert.strictEqual(bot.stage3Start.stage, 3); assert.strictEqual(bot.stage3Start.score, 1700); assert.strictEqual(bot.stage3Start.lives, 3);
const bonusState = clone(bot.stage3Start); bonusState.lives = 1; bonusState.hearts.forEach(h => { h.taken = true; }); bonusState.heartsCollected = bonusState.totalHearts; bonusState.chestOpen = true;
bonusState.player.c = 8; bonusState.player.r = 6; bonusState.player.facing = 'down'; bonusState.player.invuln = 0; bonusState.enemies.forEach(e => { e.moveTimer = 99; }); bonusState.moveDir = null; bonusState.moveTimer = 0;
C.setMove(bonusState, 'down'); const bonusEv = []; for (let i = 0; i < 40 && bonusState.phase === 'playing'; i += 1) { const ev = C.update(bonusState, step); bonusEv.push(...ev); }
assert(bonusEv.some(e => e.type === 'stageClear' && e.stage === 3 && e.bonus === 500 && e.nextStage === null)); assert(bonusEv.some(e => e.type === 'matchEnd' && e.won === true && e.bonus === 1300 && e.score === 3500));
assert.strictEqual(bonusState.phase, 'won'); assert.strictEqual(bonusState.score, 3500); assert.strictEqual(bonusState.lives, 1); assert.deepStrictEqual(bonusState.log[bonusState.log.length - 1], { key: 'lolo.matchWon', values: { score: 3500 }, kind: 'good' });
// determinism + counts deep copy + seed
const d1 = C.create(9), d2 = C.create(9); C.start(d1); C.start(d2);
for (let i = 0; i < 300; i += 1) { const dir = i < 60 ? 'down' : i < 160 ? (i % 2 ? 'right' : 'left') : i < 240 ? 'up' : null; C.setMove(d1, dir); C.setMove(d2, dir); if (i === 100) { C.cast(d1); C.cast(d2); } C.update(d1, step); C.update(d2, step); }
assert.strictEqual(JSON.stringify(C.counts(d1)), JSON.stringify(C.counts(d2)));
const cp = fresh(); stepDir(cp, 'down'); cp.shots = 2; C.cast(cp); upd(cp, 2); const cc = C.counts(cp), before = JSON.stringify([cp.player, cp.blocks, cp.hearts, cp.chest, cp.enemies, cp.walls, cp.log[0].values]);
cc.player.c = 9; cc.blocks[0].c = 9; cc.hearts[0].taken = true; cc.chest.c = 9; cc.enemies[0].c = 9; cc.walls[0][0] = false; cc.log[0].values.z = 1; assert.strictEqual(JSON.stringify([cp.player, cp.blocks, cp.hearts, cp.chest, cp.enemies, cp.walls, cp.log[0].values]), before);
assert.strictEqual(JSON.stringify(C.counts(C.create(NaN))), JSON.stringify(C.counts(C.create(0))));
console.log('lolo core assertions passed; bot score', bot.s.score, 'time', +bot.s.time.toFixed(2), 'lives', bot.s.lives, 'ticks', bot.ticks);
