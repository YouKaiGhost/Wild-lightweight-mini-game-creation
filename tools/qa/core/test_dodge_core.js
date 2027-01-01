/*
 * test_dodge_core.js - Wild mini-game workshop core-logic test.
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

const fs=require('fs'),vm=require('vm'); const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/dodge-em-core.js"),'utf8'),ctx); const C=ctx.window.DodgeEmCore;
const assert=require('assert'); let passed=0; function ok(name,fn){ fn(); passed++; console.log('ok',name); }
const DT=1/60; function tick(s,n=1,dt=DT){ let ev=[]; for(let i=0;i<n;i++) ev=ev.concat(C.update(s,dt)); return ev; }
function near(a,b,e=1e-6){ assert(Math.abs(a-b)<=e,`${a} !~ ${b}`); }
const NONE={inward:false,outward:false,gas:false};
function freeze(s){ s.cars=[]; }
function oneDotLeft(s, lane, idx){ for(let l=0;l<4;l++) for(let k=0;k<20;k++) s.dots[l][k]=false; s.dots[lane][idx]=true; s.dotsLeft=1; }
function dotPos(idx){ return idx*4+2; }
ok('constants / geometry / create / start / counts',()=>{
  assert.strictEqual(C.W,720); assert.strictEqual(C.H,640); assert.strictEqual(C.LAP,80); assert.strictEqual(C.LANES,4); assert.strictEqual(C.TOTAL_DOTS,80); assert.strictEqual(C.START_TURNS,3); assert.strictEqual(C.MAX_SETS,5); assert.strictEqual(C.SPEED_CRUISE,10); assert.strictEqual(C.SPEED_GAS,20); assert.strictEqual(C.SET_BONUS,8); assert.strictEqual(C.COLLIDE_DIST,1.65); assert.strictEqual(C.GAP_HALF,2.6);
  assert.strictEqual(C.LANE_HALF.length,4); for(let l=0;l<4;l++){ assert(C.LANE_HALF[l]>C.LANE_HALF[l-1]||l===0); const p0=C.segmentPoint(l,0),p10=C.segmentPoint(l,10),p20=C.segmentPoint(l,20); near(p0.x,360+C.LANE_HALF[l],0.01); near(p20.x,360,0.01); near(p20.y,338-C.LANE_HALF[l],0.01); assert(p10.x>360&&p10.y<338); }
  const s=C.create(); assert.strictEqual(s.phase,'ready'); assert.strictEqual(s.score,0); assert.strictEqual(s.turns,3); assert.strictEqual(s.dotsLeft,80); assert.strictEqual(s.player.lane,3); assert.strictEqual(s.player.pos,12); assert.strictEqual(s.cars.length,1); assert.strictEqual(s.cars[0].lane,1); assert.strictEqual(s.cars[0].pos,52); assert.strictEqual(s.log.length,0);
  const c=C.counts(s); assert.strictEqual(c.phase,'ready'); assert.strictEqual(c.dots.length,4); assert.strictEqual(c.dots[0].length,20); assert.strictEqual(c.gapOpen,false); assert.strictEqual(c.gas,false); assert.strictEqual(c.setsCleared,0);
  const ev=C.start(s); assert.strictEqual(s.phase,'playing'); assert.deepEqual(ev.map(e=>e.key),['dodge.intro']); assert.strictEqual(C.setMove(s,'gas'),true); tick(s,1); assert.strictEqual(C.counts(s).gas, true); assert.strictEqual(C.update(C.create(),1/60).length,0); assert.strictEqual(C.setMove(C.create(),'gas'),false);
});
ok('cruise and gas speeds move counter-clockwise and wrap around',()=>{
  const s=C.create(); C.start(s); freeze(s); s.dots=[[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],[...Array(20).fill(false)],[...Array(20).fill(false)],[...Array(20).fill(false)]]; s.dotsLeft=0; s.player.pos=70; s.player.lane=3;
  C.setMove(s,'gas'); tick(s,30); near(C.circDist(s.player.pos, 0), 0.05, 0.06); assert.strictEqual(C.counts(s).gas,true); C.setMove(s,''); tick(s,30); near(s.player.pos,5.05,0.12); assert(C.counts(s).pos>4.8&&C.counts(s).pos<5.3); assert.strictEqual(C.counts(s).gas,false);
  // no dot pickup testing with dots false but dotsLeft 0 would trigger setClear? dotsLeft<=0 check only when collecting, fine
});
ok('dot along current lane scores 1 and clears only that lane dot; crossing dot center works',()=>{
  const s=C.create(); C.start(s); freeze(s); s.player.lane=3; s.player.pos=12; const before=s.score; let ev=[]; for(let i=0;i<20&&ev.filter(e=>e.type==='dot').length===0;i++) ev.push(...C.update(s,1/60)); const d=ev.find(e=>e.type==='dot'); assert(d); assert.strictEqual(d.lane,3); assert.strictEqual(d.index,3); assert.strictEqual(s.score,before+1); assert.strictEqual(s.dots[3][3],false); assert.strictEqual(s.dotsLeft,79); assert.strictEqual(s.dots[2][3],true); assert.strictEqual(s.dots[0][3],true);
  // passing a dot on another lane via lane position doesn't collect
  const s2=C.create(); C.start(s2); freeze(s2); s2.player.lane=2; s2.player.pos=10; tick(s2,1); assert.strictEqual(s2.dots[2][2],false); assert.strictEqual(s2.dots[3][2],true);
});
ok('lane changes are edge-triggered and only open near gaps (0,20,40,60 within 1.9)',()=>{
  const s=C.create(); C.start(s); freeze(s); s.player.lane=3; s.player.pos=10; // middle of side, gap closed
  assert.strictEqual(C.counts(s).gapOpen,false); C.setMove(s,{inward:true}); tick(s,1); assert.strictEqual(s.player.lane,3); C.setMove(s,NONE); tick(s,1);
  s.player.pos=19.2; assert.strictEqual(C.counts(s).gapOpen,true); C.setMove(s,{inward:true}); let ev=tick(s,1); assert.strictEqual(s.player.lane,2); assert(ev.find(e=>e.type==='laneChange')); assert.strictEqual(s.laneChanges,1);
  // holding inward does not repeat
  C.setMove(s,{inward:true}); tick(s,1); assert.strictEqual(s.player.lane,2);
  // release and press again while still near gap (pos moved to 19.2+2*10/60=19.53, still open)
  C.setMove(s,NONE); tick(s,1); C.setMove(s,{inward:true}); tick(s,1); assert.strictEqual(s.player.lane,1);
  // outward works, bounds respected
  C.setMove(s,NONE); tick(s,1); s.player.lane=0; s.player.pos=40; C.setMove(s,{inward:true}); tick(s,1); assert.strictEqual(s.player.lane,0); C.setMove(s,NONE); tick(s,1); C.setMove(s,{outward:true}); tick(s,1); assert.strictEqual(s.player.lane,1);
  s.player.lane=3; s.player.pos=59.5; C.setMove(s,NONE); tick(s,1); C.setMove(s,{outward:true}); tick(s,1); assert.strictEqual(s.player.lane,3);
  assert.strictEqual(C.gapDist(0),0); assert.strictEqual(C.gapDist(79),1); assert.strictEqual(C.gapDist(10),10); near(C.circDist(1,79),2);
});
ok('set clear awards +8, resets 80 dots, increments setsCleared, adds second car at 2 sets, logs',()=>{
  const s=C.create(); C.start(s); freeze(s); s.player.lane=3; s.player.pos=13.3; oneDotLeft(s,3,3); s.dotsLeft=1; s.score=10; s.cars=[{id:1,lane:1,pos:52,speed:9.2,gapReady:true}]; // dpc: dot center=14, need travel .7 to window 13.2
  C.setMove(s,NONE); let ev=[]; for(let i=0;i<20&&s.setsCleared===0;i++) ev.push(...C.update(s,1/60)); assert.strictEqual(s.setsCleared,1); assert.strictEqual(s.score,10+1+8); assert.strictEqual(s.dotsLeft,80); assert(s.dots.every(l=>l.every(Boolean))); assert(ev.find(e=>e.type==='setClear'&&e.sets===1&&e.bonus===8)); assert.strictEqual(s.cars.length,1); assert.strictEqual(s.log.slice(-1)[0].key,'dodge.setClear'); assert.strictEqual(s.log.slice(-1)[0].values.sets,1);
  // second set clear adds car 2
  s.player.lane=3; s.player.pos=13.3; oneDotLeft(s,3,3); s.dotsLeft=1; // setsCleared currently 1 -> will become 2
  ev=[]; for(let i=0;i<20&&s.setsCleared===1;i++) ev.push(...C.update(s,1/60)); assert.strictEqual(s.setsCleared,2); assert(ev.find(e=>e.type==='extraCar'&&e.id===2)); assert.strictEqual(s.cars.length,2); assert.strictEqual(s.cars[1].lane,0); assert(s.cars[1].pos>67.7&&s.cars[1].pos<=68); assert.strictEqual(s.log.slice(-1)[0].key,'dodge.extraCar');
});
ok('crash costs a turn, resets the heat (positions/dots/cars) and preserves score; invulnerability blocks; last turn loses',()=>{
  const s=C.create(); C.start(s); s.player.invuln=0; s.player.lane=2; s.player.pos=30; s.cars=[{id:1,lane:2,pos:30.8,speed:9.2,gapReady:true}]; s.score=42; s.setsCleared=2; s.dots[0][0]=false; s.dotsLeft=79;
  let ev=tick(s,1); const crash=ev.find(e=>e.type==='crash'), restart=ev.find(e=>e.type==='restart'); assert(crash&&restart); assert.strictEqual(s.turns,2); assert.strictEqual(s.phase,'playing'); assert(s.score>=42&&s.score<=44); assert.strictEqual(s.player.lane,3); assert.strictEqual(s.player.pos,12); assert.strictEqual(s.dotsLeft,80); assert.strictEqual(s.setsCleared,0); assert.strictEqual(s.cars.length,1); assert.strictEqual(s.cars[0].pos,52); assert(s.player.invuln>1.1); assert.strictEqual(s.log.slice(-1)[0].key,'dodge.heatEnd'); assert.strictEqual(s.log.slice(-1)[0].values.reason,'crash'); assert.strictEqual(s.log.slice(-1)[0].values.turns,2);
  // invulnerability blocks collision
  s.player.invuln=1; s.player.lane=2; s.player.pos=30; s.cars=[{id:1,lane:2,pos:30,vx:0,pos:30,speed:0,gapReady:false}]; ev=tick(s,2); assert(!ev.find(e=>e.type==='crash')); assert.strictEqual(s.turns,2);
  // last turn crash loses
  s.turns=1; s.score=77; s.player.invuln=0; s.player.lane=1; s.player.pos=40; s.cars=[{id:1,lane:1,pos:40,speed:0,gapReady:false}]; ev=tick(s,1); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.turns,0); assert.strictEqual(s.reason,'crash'); assert(ev.find(e=>e.type==='matchEnd'&&e.won===false&&e.score===77&&e.reason==='crash')); assert.strictEqual(s.log.slice(-1)[0].key,'dodge.matchLost'); assert.strictEqual(s.log.slice(-1)[0].values.score,77); assert.strictEqual(C.update(s,1/60).length,0);
});
ok('fifth set clear ends the heat and costs a turn (keeps score); last turn loses with reason sets',()=>{
  const s=C.create(); C.start(s); freeze(s); s.setsCleared=4; s.score=100; s.player.lane=2; s.player.pos=13.3; oneDotLeft(s,2,3); s.dotsLeft=1;
  let ev=[]; for(let i=0;i<20&&s.turns===3;i++) ev.push(...C.update(s,1/60)); assert.strictEqual(s.turns,2); assert.strictEqual(s.score,100+1+8); assert.strictEqual(s.setsCleared,0); assert.strictEqual(s.dotsLeft,80); assert(ev.find(e=>e.type==='setClear'&&e.sets===5)); assert(ev.find(e=>e.type==='heatEnd'&&e.turns===2&&e.reason==='sets')); assert(!ev.find(e=>e.type==='restart')===false); assert.strictEqual(s.phase,'playing'); assert.strictEqual(s.log.slice(-2).map(l=>l.key).join(','),'dodge.setClear,dodge.heatEnd');
  // last turn at 5 sets -> lost
  s.turns=1; s.setsCleared=4; s.score=200; s.player.invuln=0; s.player.lane=2; s.player.pos=13.3; oneDotLeft(s,2,3); s.dotsLeft=1; ev=[]; for(let i=0;i<20&&s.phase==='playing';i++) ev.push(...C.update(s,1/60)); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.turns,0); assert.strictEqual(s.reason,'sets'); assert.strictEqual(s.score,200+1+8); assert(ev.find(e=>e.type==='matchEnd'&&e.won===false&&e.reason==='sets'&&e.score===209)); assert.strictEqual(s.log.slice(-1)[0].key,'dodge.matchLost');
});
ok('cars circle opposite direction, chase the player lane at gaps, stay in bounds',()=>{
  const s=C.create(); C.start(s); s.player.invuln=999; // keep driving without crash damage while observing
  const startPos=s.cars[0].pos; tick(s,60); assert(C.circDist(startPos, s.cars[0].pos)>8); assert(C.counts(s).cars.every(c=>c.lane>=0&&c.lane<4&&c.pos>=0&&c.pos<80));
  // lane chase: place car just before gap with gapReady, player in lane 0, car lane 3
  s.cars=[{id:1,lane:3,pos:20.4,speed:9.2,gapReady:true}]; s.player.lane=0; s.player.pos=50; tick(s,1); assert.strictEqual(s.cars[0].lane,2); // moves one toward player
  // second car after 2 sets: lane at most 4 etc
});
// Assisted autopilot: hold gas; at gaps try to move to a lane with dots and away from cars (edge-trigger pulses)
function runBot(ticksMax=3600){ const s=C.create(); C.start(s); let ticks=0, events=[], pressed=false; for(;ticks<ticksMax&&s.phase==='playing';ticks++){ s.player.invuln=999; const p=s.player; let inp={inward:false,outward:false,gas:true};
    if(pressed){ pressed=false; } else if(C.counts(s).gapOpen){ // count dots per lane & danger
      const dotsPer=l=>s.dots[l].filter(Boolean).length; const danger=(lane)=>s.cars.some(c=>c.lane===lane&&C.circDist(c.pos,p.pos)<30); const curDanger=danger(p.lane); let target=-1,best=dotsPer(p.lane);
      for(let l=0;l<4;l++){ if(l===p.lane) continue; if(danger(l)) continue; if(Math.abs(l-p.lane)>1) continue; const d=dotsPer(l); if(curDanger || d>best){ best=d; target=l; } }
      if(target>=0){ if(target<p.lane){ inp.inward=true; pressed=true; } else if(target>p.lane){ inp.outward=true; pressed=true; } }
    } C.setMove(s,inp); events.push(...C.update(s,1/60)); } return {s,ticks,events}; }
let bot=null;
ok('autopilot with gas + gap lane changes collects dots and survives a 60 s shift',()=>{ bot=runBot(3600); console.log('bot',{phase:bot.s.phase,score:bot.s.score,turns:bot.s.turns,sets:bot.s.setsTotal,setsCleared:bot.s.setsCleared,dotsLeft:bot.s.dotsLeft,ticks:bot.ticks,time:+(bot.ticks/60).toFixed(1),laneChanges:bot.s.laneChanges,log:bot.s.log.slice(-3).map(l=>l.key)}); assert(bot.s.score>=30,'score '+bot.s.score); assert(bot.events.filter(e=>e.type==='dot').length>=30); assert(bot.s.laneChanges>=1); });
ok('idle/no gas still moves on cruise and eventually runs out of turns',()=>{ const s=C.create(); C.start(s); let ticks=0, crashes=0; for(;ticks<60000&&s.phase==='playing';ticks++){ const ev=C.update(s,1/60); crashes+=ev.filter(e=>e.type==='crash'||e.type==='heatEnd').length; } console.log('idle',{phase:s.phase,turns:s.turns,score:s.score,sets:s.setsTotal,ticks,time:+(ticks/60).toFixed(1),crashes}); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.turns,0); assert(crashes>=3); assert.strictEqual(s.log.slice(-1)[0].key,'dodge.matchLost'); });
console.log('ALL DODGE CORE TESTS PASSED',passed); bot=bot;
