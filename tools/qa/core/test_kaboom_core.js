/*
 * test_kaboom_core.js - Wild mini-game workshop core-logic test.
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

const fs=require('fs'),vm=require('vm'); const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/kaboom-core.js"),'utf8'),ctx); const C=ctx.window.KaboomCore;
const assert=(c,m)=>{ if(!c) throw new Error(m||'assert'); }; const DT=1/60;
// ---------- constants & group table ----------
assert(C.W===720 && C.H===640 && C.HEADER_H===58 && C.GROUND_Y===604 && C.BUCKET_H===32 && C.STACK_TOP===508 && C.CATCH_Y===522 && C.MISS_Y===610 && C.CATCH_HALF===30 && C.BUCKET_SPEED===360 && C.BUCKET_MIN_X===72 && C.BUCKET_MAX_X===648 && C.BOMBER_MIN_X===126 && C.BOMBER_MAX_X===594 && C.BUCKET_RESTORE_STEP===1000 && C.START_BUCKETS===3 && C.MAX_BUCKETS===3 && C.MAX_GROUP===8 && C.MAX_SCORE===999999);
assert(C.GROUP_TABLE.length===8 && C.GROUP_TABLE.map(g=>g.bombs).join(',')==='10,20,30,40,50,75,100,150' && C.GROUP_TABLE.map(g=>g.points).join(',')==='1,2,3,4,5,6,7,8');
for(let i=1;i<8;i++){ assert(C.GROUP_TABLE[i].speed>C.GROUP_TABLE[i-1].speed && C.GROUP_TABLE[i].dropEvery<C.GROUP_TABLE[i-1].dropEvery && C.GROUP_TABLE[i].bomberSpeed>C.GROUP_TABLE[i-1].bomberSpeed, 'group scaling '+i); }
assert(C.groupCfg(1).bombs===10 && C.groupCfg(8).bombs===150 && C.groupCfg(20).bombs===150 && C.groupCfg(20).points===8);
// ---------- create / start / counts / guards ----------
let s=C.create(42); assert(s.phase==='ready' && s.score===0 && s.buckets===3 && s.bucketX===360 && s.group===1 && s.groupTotal===10 && s.groupPoints===1 && s.groupCaught===0 && s.groupSpawned===0 && s.returnGroup===null && s.bombs.length===0 && s.dropTimer===0 && s.nextBucketAt===1000 && s.log.length===0 && s.bomber.x===360 && s.bomber.dir===1);
assert(C.setMove(s,1)===false && C.setMoveAxis(s,-1)===false);
const logs=C.start(s); assert(s.phase==='playing' && logs.length===1 && logs[0].key==='kaboom.intro' && s.log[0].values!==logs[0].values && s.dropTimer===1.15 && s.bucketX===360 && s.bomber.speed===105);
const copy=C.counts(s); copy.bomber.x=1; copy.bombs.push({}); copy.log[0].key='x'; copy.log[0].values.a=1;
assert(s.bomber.x===360 && s.bombs.length===0 && s.log[0].key==='kaboom.intro' && s.log[0].values.a===undefined, 'counts deep copy');
assert(C.setMoveAxis(s,5)===true && s.moveX===1 && C.setMoveAxis(s,-9)===true && s.moveX===-1 && C.setMoveAxis(s,0)===true && s.moveX===0);
function tick(s,n=1){ let ev=[]; for(let i=0;i<n && s.phase==='playing';i++) ev=ev.concat(C.update(s,DT)); return ev; }
// ---------- bucket movement & clamps ----------
s=C.create(); C.start(s); s.bombs=[]; s.dropTimer=999; C.setMoveAxis(s,-1); tick(s,40); C.setMoveAxis(s,0); assert(Math.abs(s.bucketX-(360-360*40/60))<0.01, 'bucket moves left '+s.bucketX); C.setMoveAxis(s,-1); tick(s,200); C.setMoveAxis(s,0); assert(s.bucketX===C.BUCKET_MIN_X, 'left clamp '+s.bucketX); C.setMoveAxis(s,1); tick(s,300); C.setMoveAxis(s,0); assert(s.bucketX===C.BUCKET_MAX_X, 'right clamp '+s.bucketX);
// ---------- bomber patrol ----------
s=C.create(); C.start(s); s.bombs=[]; s.dropTimer=999; s.bomber.x=C.BOMBER_MAX_X-2; s.bomber.dir=1; tick(s,2); assert(s.bomber.x<=C.BOMBER_MAX_X && s.bomber.dir===-1, 'bomber bounces at right '+JSON.stringify(s.bomber)); s.bomber.x=C.BOMBER_MIN_X+2; s.bomber.dir=-1; tick(s,2); assert(s.bomber.dir===1 && s.bomber.x>=C.BOMBER_MIN_X, 'bomber bounces at left');
// ---------- bomb drops ----------
s=C.create(); C.start(s); s.moveX=0; let ev=[]; for(let i=0;i<200 && s.bombs.length===0;i++) ev=ev.concat(C.update(s,DT)); assert(s.bombs.length===1 && s.groupSpawned===1 && s.bombs[0].y>=C.SPAWN_Y && s.bombs[0].y<=C.SPAWN_Y+3 && s.bombs[0].x===s.bomber.x && s.bombs[0].passed===false, 'first bomb spawn '+JSON.stringify(s.bombs)); assert(s.dropTimer>0 && s.dropTimer<=0.82, 'drop timer reset '+s.dropTimer);
// ---------- catch & passed bombs ----------
s=C.create(); C.start(s); s.bombs=[{id:1,x:s.bucketX,y:C.CATCH_Y-1,passed:false}]; s.groupSpawned=1; s.dropTimer=999; ev=tick(s,1);
const ce=ev.find(e=>e.type==='catch'); assert(ce && ce.points===1 && ce.score===1 && ce.caught===1 && ce.total===10 && ce.group===1 && ce.buckets===3 && ce.x===s.bucketX && ce.y===C.CATCH_Y, 'catch event '+JSON.stringify(ce)); assert(s.bombs.length===0 && s.score===1 && s.groupCaught===1 && s.catches===1, 'catch state');
// same x offset within CATCH_HALF catches; just outside passes
s=C.create(); C.start(s); s.groupSpawned=1; s.dropTimer=999; s.bombs=[{id:1,x:s.bucketX+C.CATCH_HALF,y:C.CATCH_Y-1,passed:false}]; ev=tick(s,1); assert(ev.some(e=>e.type==='catch'), 'edge offset within catch half catches');
s=C.create(); C.start(s); s.groupSpawned=1; s.dropTimer=999; s.bombs=[{id:1,x:s.bucketX+C.CATCH_HALF+1,y:C.CATCH_Y-1,passed:false}]; ev=tick(s,1); assert(!ev.some(e=>e.type==='catch') && s.bombs.length===1 && s.bombs[0].passed===true && s.score===0, 'offset beyond catch half passes '+JSON.stringify(s.bombs));
// passed bomb falls to MISS and triggers miss; cannot be caught even if bucket moves under it
s=C.create(); C.start(s); s.groupSpawned=1; s.dropTimer=999; s.bombs=[{id:1,x:s.bucketX+C.CATCH_HALF+1,y:C.CATCH_Y-1,passed:false}]; tick(s,1); s.bucketX=s.bombs[0].x; tick(s,80); assert(s.bombs.length===0 && s.buckets===2 && s.misses===1, 'passed bomb cannot be caught later, misses at ground '+JSON.stringify({b:s.bombs,buckets:s.buckets,misses:s.misses}));
// ---------- miss rollback, recovery, group clear ----------
function placeUnalignedPassed(st, y){ return {id:99,x:st.bucketX+100,y:y===undefined?C.MISS_Y-1:y,passed:true}; }
// group 1 miss: stays group 1 full quota
s=C.create(); C.start(s); s.groupSpawned=3; s.dropTimer=999; s.bombs=[placeUnalignedPassed(s), {id:2,x:200,y:300,passed:false},{id:3,x:250,y:350,passed:false}]; ev=tick(s,1);
let me=ev.find(e=>e.type==='miss'); assert(me && me.oldGroup===1 && me.group===1 && me.groupTotal===10 && me.groupPoints===1 && me.returnGroup===null && me.buckets===2 && me.exploded.length===3, 'group1 miss rollback '+JSON.stringify(me)); assert(s.buckets===2 && s.group===1 && s.groupTotal===10 && s.returnGroup===null && s.bombs.length===0 && s.groupSpawned===0 && s.groupCaught===0 && s.dropTimer===C.MISS_PAUSE, 'group1 miss state'); assert(s.log.slice(-1)[0].key==='kaboom.miss' && s.log.slice(-1)[0].values.buckets===2 && s.log.slice(-1)[0].values.group===1, 'miss log');
// group 3 miss: drops to group 2 with half quota and returnGroup=3
s=C.create(); C.start(s); s.group=3; s.groupTotal=30; s.groupPoints=3; s.groupCaught=12; s.groupSpawned=15; s.bomber.speed=C.groupCfg(3).bomberSpeed; s.dropTimer=999; s.bombs=[placeUnalignedPassed(s), {id:2,x:200,y:300,passed:false},{id:3,x:250,y:350,passed:false}]; ev=tick(s,1);
me=ev.find(e=>e.type==='miss'); assert(me && me.oldGroup===3 && me.group===2 && me.groupTotal===10 && me.groupPoints===2 && me.returnGroup===3 && me.buckets===2 && me.exploded.length===3, 'group3 miss rollback '+JSON.stringify(me)); assert(s.group===2 && s.groupTotal===10 && s.groupPoints===2 && s.returnGroup===3 && s.groupCaught===0 && s.groupSpawned===0 && s.bombs.length===0 && s.bomber.speed===C.groupCfg(2).bomberSpeed, 'group3 miss state');
// completing the half-quota recovery returns to the missed group's full quota
s.groupCaught=9; s.groupSpawned=10; s.dropTimer=999; s.bombs=[{id:1,x:s.bucketX,y:C.CATCH_Y-1,passed:false}]; ev=tick(s,1);
let gc=ev.find(e=>e.type==='groupClear'); assert(gc && gc.group===2 && gc.nextGroup===3 && gc.recovered===true && gc.bombs===30 && gc.points===3, 'recovery group clear '+JSON.stringify(gc)); assert(s.group===3 && s.groupTotal===30 && s.groupPoints===3 && s.returnGroup===null && s.groupCaught===0 && s.groupSpawned===0 && s.dropTimer===C.GROUP_CLEAR_PAUSE && s.groupsCleared===1 && s.score===2, 'recovery state'); assert(s.log.slice(-1)[0].key==='kaboom.groupClear' && s.log.slice(-1)[0].values.nextGroup===3 && s.log.slice(-1)[0].values.bombs===30, 'group clear log');
// normal group 1 completion advances to group 2
s=C.create(); C.start(s); s.groupCaught=9; s.groupSpawned=10; s.dropTimer=999; s.bombs=[{id:1,x:s.bucketX,y:C.CATCH_Y-1,passed:false}]; ev=tick(s,1); gc=ev.find(e=>e.type==='groupClear'); assert(gc && gc.group===1 && gc.nextGroup===2 && gc.recovered===false && gc.bombs===20 && gc.points===2, 'group1 clear '+JSON.stringify(gc)); assert(s.group===2 && s.groupTotal===20 && s.groupPoints===2 && s.returnGroup===null && s.dropTimer===C.GROUP_CLEAR_PAUSE && s.bomber.speed===C.groupCfg(2).bomberSpeed, 'group2 state');
// group 8 completion loops back to group 8 quota
s=C.create(); C.start(s); s.group=8; s.groupTotal=150; s.groupPoints=8; s.groupCaught=149; s.groupSpawned=150; s.dropTimer=999; s.bombs=[{id:1,x:s.bucketX,y:C.CATCH_Y-1,passed:false}]; ev=tick(s,1); gc=ev.find(e=>e.type==='groupClear'); assert(gc && gc.group===8 && gc.nextGroup===8 && gc.recovered===false && gc.bombs===150 && gc.points===8 && s.group===8 && s.groupTotal===150 && s.score===8, 'group8 loop '+JSON.stringify(gc));
// ---------- bucket restore at thresholds ----------
s=C.create(); C.start(s); s.score=999; s.nextBucketAt=1000; s.buckets=2; s.groupSpawned=1; s.dropTimer=999; s.bombs=[{id:1,x:s.bucketX,y:C.CATCH_Y-1,passed:false}]; ev=tick(s,1);
let br=ev.find(e=>e.type==='bucketRestore'); assert(br && br.buckets===3 && br.threshold===1000 && br.nextBucketAt===2000, 'bucket restore event '+JSON.stringify(br)); assert(s.score===1000 && s.buckets===3 && s.nextBucketAt===2000 && s.log.slice(-1)[0].key==='kaboom.restore' && s.log.slice(-1)[0].values.buckets===3 && s.log.slice(-1)[0].values.threshold===1000, 'bucket restore state/log');
// no extra bucket at threshold when already at 3; threshold still advances
s=C.create(); C.start(s); s.score=998; s.nextBucketAt=1000; s.buckets=3; s.group=2; s.groupTotal=20; s.groupPoints=2; s.groupSpawned=1; s.dropTimer=999; s.bombs=[{id:1,x:s.bucketX,y:C.CATCH_Y-1,passed:false}]; ev=tick(s,1); assert(s.score===1000 && s.buckets===3 && s.nextBucketAt===2000 && !ev.some(e=>e.type==='bucketRestore'), 'no restore when full '+JSON.stringify({score:s.score,b:s.buckets,n:s.nextBucketAt,ev}));
// later threshold restores a missing bucket
s=C.create(); C.start(s); s.score=1998; s.nextBucketAt=2000; s.buckets=1; s.group=3; s.groupTotal=30; s.groupPoints=3; s.groupSpawned=1; s.dropTimer=999; s.bombs=[{id:1,x:s.bucketX,y:C.CATCH_Y-1,passed:false}]; ev=tick(s,1); br=ev.find(e=>e.type==='bucketRestore'); assert(br && br.buckets===2 && br.threshold===2000 && br.nextBucketAt===3000 && s.buckets===2, '2000 threshold restore '+JSON.stringify(br));
// score cap 999999
s=C.create(); C.start(s); s.score=999998; s.nextBucketAt=9999999; s.group=8; s.groupTotal=150; s.groupPoints=8; s.groupSpawned=1; s.dropTimer=999; s.bombs=[{id:1,x:s.bucketX,y:C.CATCH_Y-1,passed:false}]; tick(s,1); assert(s.score===C.MAX_SCORE, 'score cap '+s.score);
// ---------- last-bucket loss ----------
s=C.create(); C.start(s); s.buckets=1; s.score=42; s.groupSpawned=2; s.dropTimer=999; s.bombs=[placeUnalignedPassed(s), {id:2,x:200,y:300,passed:false}]; ev=tick(s,1);
me=ev.find(e=>e.type==='miss'); const end=ev.find(e=>e.type==='matchEnd'); assert(me && me.buckets===0 && end && end.won===false && end.score===42 && end.reason==='miss', 'loss events '+JSON.stringify(ev)); assert(s.phase==='lost' && s.buckets===0 && s.won===false && s.reason==='miss' && s.score===42 && s.bombs.length===0 && s.moveX===0, 'loss state'); assert(s.log.slice(-2).map(e=>e.key).join(',')==='kaboom.miss,kaboom.matchLost' && s.log.slice(-2)[0].values.buckets===0 && s.log.slice(-1)[0].values.score===42, 'loss log'); assert(tick(s,5).length===0, 'no updates after loss');
// ---------- deterministic bot sessions ----------
function botCatch(maxTicks, stopAt){ const st=C.create(); C.start(st); const ev=[]; let tick=0; while(st.phase==='playing' && tick<maxTicks && st.catches<stopAt){ const unpassed=st.bombs.filter(b=>!b.passed).sort((a,b)=>b.y-a.y); const target=unpassed.length?unpassed[0].x:st.bomber.x; const dx=target-st.bucketX; C.setMoveAxis(st, Math.abs(dx)>2?Math.sign(dx):0); const e=C.update(st,DT); ev.push(...e); tick++; } return {st,ev,tick}; }
function botCatchThenLose(){ const st=C.create(); C.start(st); const ev=[]; let tick=0; while(st.phase==='playing' && st.group!==2 && tick<3000){ const unpassed=st.bombs.filter(b=>!b.passed).sort((a,b)=>b.y-a.y); const target=unpassed.length?unpassed[0].x:st.bomber.x; const dx=target-st.bucketX; C.setMoveAxis(st, Math.abs(dx)>2?Math.sign(dx):0); ev.push(...C.update(st,DT)); tick++; } while(st.phase==='playing' && st.bucketX<C.BUCKET_MAX_X-1 && tick<4000){ C.setMoveAxis(st,1); ev.push(...C.update(st,DT)); tick++; } C.setMoveAxis(st,0); while(st.phase==='playing' && tick<6000){ C.setMoveAxis(st, st.bucketX<C.BUCKET_MAX_X?1:0); ev.push(...C.update(st,DT)); tick++; } return {st,ev,tick}; }
const b1=botCatch(200000,60), b2=botCatch(200000,60);
assert(b1.st.phase==='playing' && b1.st.catches===60 && b1.st.misses===0 && b1.st.groupsCleared===3 && b1.st.buckets===3 && b1.st.score===140 && b1.st.group===4 && b1.st.groupTotal===40 && b1.st.groupPoints===4, '60-catch bot stats '+JSON.stringify({c:b1.st.catches,m:b1.st.misses,gc:b1.st.groupsCleared,score:b1.st.score,group:b1.st.group,caught:b1.st.groupCaught}));
assert(b1.ev.filter(e=>e.type==='groupClear').map(e=>e.group+'>'+e.nextGroup).join(',')==='1>2,2>3,3>4', 'bot group clears');
assert(b2.st.score===b1.st.score && b2.tick===b1.tick && b2.ev.length===b1.ev.length && b2.st.catches===b1.st.catches, 'bot deterministic');
const l1=botCatchThenLose(), l2=botCatchThenLose();
assert(l1.st.phase==='lost' && l1.st.score===10 && l1.st.buckets===0 && l1.st.catches===10 && l1.st.misses===3 && l1.st.groupsCleared===1 && l1.st.group===1, 'lose session stats '+JSON.stringify({phase:l1.st.phase,score:l1.st.score,buckets:l1.st.buckets,catches:l1.st.catches,misses:l1.st.misses,groupsCleared:l1.st.groupsCleared,group:l1.st.group}));
const misses=l1.ev.filter(e=>e.type==='miss'); assert(misses.map(m=>m.oldGroup+'>'+m.group+'@'+m.buckets).join(',')==='2>1@2,1>1@1,1>1@0', 'lose session miss sequence '+misses.map(m=>JSON.stringify(m)).join('|'));
assert(l1.ev.filter(e=>e.type==='groupClear').length===1 && l1.ev.filter(e=>e.type==='catch').length===10 && l1.st.log.slice(-1)[0].key==='kaboom.matchLost' && l1.st.log.slice(-1)[0].values.score===10, 'lose session events/log');
assert(l2.st.score===l1.st.score && l2.tick===l1.tick && l2.st.misses===l1.st.misses && l2.ev.length===l1.ev.length, 'lose session deterministic');
console.log('kaboom core assertions passed; 60-catch bot score',b1.st.score,'time',b1.st.time.toFixed(2),'ticks',b1.tick,'| lose session score',l1.st.score,'time',l1.st.time.toFixed(2),'ticks',l1.tick);
