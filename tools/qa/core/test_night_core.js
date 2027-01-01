/*
 * test_night_core.js - Wild mini-game workshop core-logic test.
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

const fs=require('fs'),vm=require('vm'); const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/night-driver-core.js"),'utf8'),ctx); const C=ctx.window.NightDriverCore;
const assert=require('assert'); let passed=0; function ok(name,fn){ fn(); passed++; console.log('ok',name); }
const DT=1/60; function tick(s,n=1,dt=DT){ let ev=[]; for(let i=0;i<n;i++) ev=ev.concat(C.update(s,dt)); return ev; }
function near(a,b,e=1e-6){ assert(Math.abs(a-b)<=e,`${a} !~ ${b}`); }
const NONE={left:false,right:false,gas:false};
function tickRoad(s,n){ let ev=[]; for(let i=0;i<n;i++){ s.playerX=C.roadCenter(s.dist); ev=ev.concat(C.update(s,DT)); } s.playerX=C.roadCenter(s.dist); return ev; }
function quiet(s){ s.spawnTimer=999; s.cars=[]; }
ok('constants / road center curve / create / start / counts',()=>{
  assert.strictEqual(C.W,720); assert.strictEqual(C.H,640); assert.strictEqual(C.TIME_LIMIT,60); assert.strictEqual(C.MAX_SPEED,1); assert.strictEqual(C.ACCEL,0.42); assert.strictEqual(C.COAST_DECEL,0.22); assert.strictEqual(C.STEER_SPEED,1.95); assert.strictEqual(C.ROAD_HALF,1); assert.strictEqual(C.CRASH_TIME,1.3); assert.strictEqual(C.PLAYER_DIST_PER_SPEED,420); assert.strictEqual(C.DIST_PER_POINT,90); assert.strictEqual(C.ONCOMING_SPEED,165); assert.deepEqual(C.CAR_LANES,[-0.55,0.55]); assert.strictEqual(C.COLLIDE_LAT,0.32);
  near(C.roadCenter(0),1.4*Math.sin(0)+1.1*Math.sin(1.4)+0.35*Math.sin(2.2),1e-9); assert(Math.abs(C.roadCenter(500))>0.05); let maxStep=0; for(let d=0;d<5000;d+=10){ maxStep=Math.max(maxStep, Math.abs(C.roadCenter(d+10)-C.roadCenter(d))); } assert(maxStep<0.6); // curve changes slowly
  const s=C.create(); assert.strictEqual(s.phase,'ready'); assert.strictEqual(s.score,0); assert.strictEqual(s.timeLeft,60); assert.strictEqual(s.speed,0); assert.strictEqual(s.cars.length,0); assert.strictEqual(s.log.length,0); near(s.playerX,C.roadCenter(0),1e-9);
  const c=C.counts(s); assert.strictEqual(c.phase,'ready'); assert.strictEqual(c.lane,'center'); assert.strictEqual(c.timeLeft,60); assert.strictEqual(c.speedKph,0);
  const ev=C.start(s); assert.strictEqual(s.phase,'playing'); assert.deepEqual(ev.map(e=>e.key),['night.intro']); assert.strictEqual(s.timeLeft,60); assert.strictEqual(s.spawnTimer,2.4); assert.strictEqual(C.setMove(s,{left:true}),true); assert.strictEqual(C.update(C.create(),1/60).length,0); assert.strictEqual(C.setMove(C.create(),'gas'),false);
});
ok('accelerate, coast, max speed, distance and score ticks',()=>{
  const s=C.create(); C.start(s); quiet(s); s.playerX=C.roadCenter(0); C.setMove(s,'gas'); tickRoad(s,60); near(s.speed,0.42,0.01); tickRoad(s,150); assert(Math.abs(s.speed-1)<0.005); assert(s.dist>200); const sc=s.score; assert.strictEqual(sc,Math.floor(s.dist/90)); assert(sc>0);
  const d0=s.dist; tickRoad(s,30); assert(s.dist>d0+180); // ~420*0.5=210
  C.setMove(s,NONE); const sp=s.speed; tickRoad(s,60); near(s.speed,Math.max(0,sp-0.22),0.01); tickRoad(s,300); assert.strictEqual(s.speed,0); const d1=s.dist; tickRoad(s,60); assert.strictEqual(s.dist,d1);
  // score tick event
  const s2=C.create(); C.start(s2); quiet(s2); C.setMove(s2,'gas'); let ev=[]; for(let i=0;i<200;i++){ s2.playerX=C.roadCenter(s2.dist); ev.push(...C.update(s2,1/60)); } const st=ev.find(e=>e.type==='scoreTick'); assert(st); assert(st.score>0); assert.strictEqual(s2.score,Math.floor(s2.dist/90));
});
ok('steering moves playerX, roadOffset and lane classification; pylon crash resets to center and stops car during crashTimer',()=>{
  const s=C.create(); C.start(s); quiet(s); s.speed=1; s.dist=500; s.playerX=C.roadCenter(500); s.input={left:false,right:false,gas:false};
  C.setMove(s,'right'); tick(s,1); near(s.playerX,C.roadCenter(500)+1.95/60,0.001); assert.strictEqual(C.counts(s).lane,'center'); // dist moves too, offset small
  // move close to right edge then hit pylon
  s.dist=1000; s.speed=1; s.playerX=C.roadCenter(1000)+0.95; C.setMove(s,'right'); let ev=[]; for(let i=0;i<10&&s.crashTimer===0;i++) ev.push(...C.update(s,1/60)); const cr=ev.find(e=>e.type==='crash'); assert(cr); assert.strictEqual(cr.reason,'pylon'); assert.strictEqual(s.crashTimer,C.CRASH_TIME); assert.strictEqual(s.speed,0); near(s.playerX,C.roadCenter(s.dist),0.02); assert.strictEqual(s.crashes,1); assert.strictEqual(s.streak,0); assert.strictEqual(s.log.slice(-1)[0].key,'night.crash'); assert.strictEqual(s.log.slice(-1)[0].values.reason,'pylon');
  const d0=s.dist; C.setMove(s,'gas'); ev=tick(s,30); assert.strictEqual(s.speed,0); assert.strictEqual(s.dist,d0); assert(!ev.find(e=>e.type==='recover')); ev=tick(s,20); assert(!ev.find(e=>e.type==='recover')); assert(s.crashTimer>0.4&&s.crashTimer<0.5); ev=tick(s,28); assert(ev.find(e=>e.type==='recover')); assert(s.crashTimer<1e-6); assert.strictEqual(s.speed,0); tick(s,20); assert(s.speed>0.1);
  // lane classification
  const s2=C.create(); C.start(s2); quiet(s2); s2.playerX=C.roadCenter(s2.dist)-0.5; assert.strictEqual(C.counts(s2).lane,'left'); s2.playerX=C.roadCenter(s2.dist)+0.5; assert.strictEqual(C.counts(s2).lane,'right');
});
ok('oncoming cars spawn, pass safely when lateral gap >= 0.32 and increment passed/streak',()=>{
  const s=C.create(); C.start(s); s.spawnTimer=0.01; let ev=[]; for(let i=0;i<10&&s.cars.length===0;i++) ev.push(...C.update(s,1/60)); assert(s.cars.length>=1); const car=s.cars[0]; assert(C.CAR_LANES.includes(car.lane)); assert(car.gap>700); assert(s.spawnTimer>1.8&&s.spawnTimer<=3.3);
  // place a car right ahead in right lane, player on left side -> pass
  s.dist=1000; s.playerX=C.roadCenter(1000)-0.5; s.speed=0; s.crashTimer=0; s.cars=[{id:50,lane:0.55,gap:200,speed:600}]; s.spawnTimer=999; let passed=ev; ev=[]; for(let i=0;i<40&&s.cars.length;i++) ev.push(...C.update(s,1/60)); assert(ev.find(e=>e.type==='carPassed'&&e.id===50)); assert(!ev.find(e=>e.type==='crash')); assert.strictEqual(s.passed,1); assert.strictEqual(s.streak,1); assert.strictEqual(s.cars.length,0); assert.strictEqual(s.crashTimer,0);
  // safe pass during crash ignores collision and still counts passed
  const s2=C.create(); C.start(s2); quiet(s2); s2.crashTimer=0.5; s2.cars=[{id:51,lane:C.roadCenter(s2.dist)-s2.playerX,gap:4,speed:200}]; // same lane offset 0
  ev=tick(s2,2); assert(ev.find(e=>e.type==='carPassed')); assert(!ev.find(e=>e.type==='crash')); assert.strictEqual(s2.passed,1);
});
ok('oncoming car collision when same lateral position crashes with reason car and removes vehicle',()=>{
  const s=C.create(); C.start(s); quiet(s); s.dist=1200; s.playerX=C.roadCenter(1200)+0.2; s.speed=0; s.crashTimer=0; s.input={left:false,right:false,gas:false};
  s.cars=[{id:60,lane:0.2,gap:3,speed:200}]; let ev=[]; for(let i=0;i<5&&s.crashTimer===0;i++) ev.push(...C.update(s,1/60)); assert(ev.find(e=>e.type==='carHit'&&e.id===60)); const cr=ev.find(e=>e.type==='crash'); assert(cr&&cr.reason==='car'); assert.strictEqual(s.cars.length,0); assert.strictEqual(s.crashTimer,C.CRASH_TIME); assert.strictEqual(s.speed,0); assert.strictEqual(s.crashes,1); assert.strictEqual(s.passed,0); assert.strictEqual(s.log.slice(-1)[0].key,'night.crash'); assert.strictEqual(s.log.slice(-1)[0].values.reason,'car');
  // car just outside collision band passes
  const s2=C.create(); C.start(s2); quiet(s2); s2.dist=1200; s2.playerX=C.roadCenter(1200); s2.speed=0; s2.cars=[{id:61,lane:0.32,gap:3,speed:200}]; ev=tick(s2,2); assert(ev.find(e=>e.type==='carPassed')); assert.strictEqual(s2.crashTimer,0);
});
ok('60 second timer ends the run, logs runEnd, emits matchEnd with stats',()=>{
  const s=C.create(); C.start(s); quiet(s); s.time=59.95; s.score=12; s.dist=1100; s.crashes=2; s.passed=4; s.input={left:false,right:false,gas:false}; let ev=[]; for(let i=0;i<10&&s.phase==='playing';i++) ev.push(...C.update(s,1/60)); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.reason,'time'); assert.strictEqual(s.timeLeft,0); assert.strictEqual(s.won,false); const me=ev.find(e=>e.type==='matchEnd'); assert(me&&me.won===false&&me.reason==='time'); assert.strictEqual(me.crashes,2); assert.strictEqual(me.passed,4); assert.strictEqual(me.score,s.score); assert.strictEqual(s.log.slice(-1)[0].key,'night.runEnd'); assert.strictEqual(s.log.slice(-1)[0].values.score,s.score); assert.strictEqual(C.update(s,1/60).length,0); assert.strictEqual(C.setMove(s,'gas'),false);
});
// Real-control bot: hold gas, follow road center with lookahead and bias away from nearest oncoming traffic
function runBot(maxSeconds=65){ const s=C.create(); C.start(s); let ticks=0, events=[]; const maxTicks=Math.round(maxSeconds*60); for(;ticks<maxTicks&&s.phase==='playing';ticks++){ let targetOffset=0; let nearest=null; for(const c of s.cars){ if(!nearest||c.gap<nearest.gap) nearest=c; }
    if(nearest && nearest.gap<620){ const cands=[-0.62,0,0.62]; let best=0, bd=-1; for(const off of cands){ let mind=9; for(const c of s.cars){ if(c.gap>720) continue; const oh=c.lane - off; if(Math.abs(oh)<mind) mind=Math.abs(oh); } if(mind>bd){ bd=mind; best=off; } } targetOffset=best; }
    const center=C.roadCenter(s.dist + s.speed*10); const tx=center+targetOffset; const err=tx-s.playerX; let inp={left:false,right:false,gas:true}; if(err>0.045) inp.right=true; else if(err<-0.045) inp.left=true; C.setMove(s,inp); events.push(...C.update(s,1/60)); } return {s,ticks,events}; }
let bot=null;
ok('autopilot holds gas, follows curves, dodges traffic and finishes the timed run',()=>{ bot=runBot(65); console.log('bot',{phase:bot.s.phase,reason:bot.s.reason,score:bot.s.score,timeLeft:+bot.s.timeLeft.toFixed(1),dist:Math.round(bot.s.dist),crashes:bot.s.crashes,passed:bot.s.passed,ticks:bot.ticks,cars:bot.s.cars.length,log:bot.s.log.slice(-3)}); assert.strictEqual(bot.s.phase,'lost'); assert.strictEqual(bot.s.reason,'time'); assert(bot.s.score>=90,'score '+bot.s.score); assert(bot.s.passed>=3,'passed '+bot.s.passed); assert(bot.s.crashes<=2,'crashes '+bot.s.crashes); assert(bot.events.filter(e=>e.type==='scoreTick').length>=20); });
ok('idle no-gas run coasts to a stop and ends at 60 s with zero score',()=>{ const s=C.create(); C.start(s); let ticks=0; for(;ticks<4000&&s.phase==='playing';ticks++) C.update(s,1/60); console.log('idle',{phase:s.phase,timeLeft:s.timeLeft,score:s.score,speed:s.speed,dist:s.dist,ticks}); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.reason,'time'); assert.strictEqual(s.score,0); assert.strictEqual(s.speed,0); });
console.log('ALL NIGHT DRIVER CORE TESTS PASSED',passed); bot=bot;
