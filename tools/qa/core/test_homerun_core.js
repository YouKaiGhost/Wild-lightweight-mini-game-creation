/*
 * test_homerun_core.js - Wild mini-game workshop core-logic test.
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

const fs=require('fs'),vm=require('vm'); const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/home-run-core.js"),'utf8'),ctx); const C=ctx.window.HomeRunCore; const assert=require('assert'); let passed=0; function ok(n,f){ f(); passed++; console.log('ok',n); }
const DT=1/60; function tick(s,n=1,dt=DT){ let ev=[]; for(let i=0;i<n;i++) ev=ev.concat(C.update(s,dt)); return ev; }
function setPitch(s,rem,inZone=true,u=0,v=0,type='fastball',duration=0.8){ s.nextTimer=999; s.pitch={id:++s.seq,type,duration,t:Math.max(0,1-rem/duration),elapsed:Math.max(0,duration-rem),u,v,inZone,swung:false,resolved:false}; return s.pitch; }
ok('constants/create/start/counts',()=>{ assert.strictEqual(C.W,720); assert.strictEqual(C.H,640); assert.deepEqual(C.ZONE,{x:260,y:245,w:200,h:230}); assert.strictEqual(C.RUN_POINTS,100); assert.strictEqual(C.HIT_POINTS,10); assert.strictEqual(C.MAX_OUTS,3); assert.strictEqual(C.MAX_STRIKES,3); assert.strictEqual(C.MAX_BALLS,4); assert.strictEqual(C.PITCH_TYPES.length,3); assert.strictEqual(C.HIT_WINDOW,0.11);
 const s=C.create(); assert.strictEqual(s.phase,'ready'); assert.strictEqual(s.score,0); assert.strictEqual(s.outs,0); assert.deepEqual(s.bases,[false,false,false]); assert.strictEqual(s.pitch,null); assert.strictEqual(C.swing(s),false); assert.strictEqual(C.update(s,DT).length,0); const ev=C.start(s); assert.strictEqual(s.phase,'playing'); assert.deepEqual(s.log.map(e=>e.key),['homerun.intro']); assert.strictEqual(s.balls,0); assert.strictEqual(s.strikes,0); assert.strictEqual(s.pitch,null); const c=C.counts(s); assert.strictEqual(c.pitch,null); assert.strictEqual(c.bases.length,3); assert.strictEqual(c.runs,0); assert.strictEqual(c.hits,0); });
ok('pitches spawn after delay, advance, and resolve as takes (strike in zone / ball outside)',()=>{ const s=C.create(); C.start(s); let ev=[]; for(let i=0;i<60&&!s.pitch;i++) ev=ev.concat(C.update(s,DT)); ev=ev.concat(C.update(s,DT)); assert(s.pitch); assert(ev.find(e=>e.type==='pitch')); const p=s.pitch; assert(C.PITCH_TYPES.some(t=>t.key===p.type)); const t0=p.t; tick(s,10); assert(p.t>t0); const c=C.counts(s); assert(c.pitch); assert(c.pitch.x>=C.START_X-40 && c.pitch.radius>5); assert(c.pitch.inZone===p.inZone||typeof c.pitch.inZone==='boolean');
 // controlled in-zone take -> strike
 s.pitch=null; s.nextTimer=999; s.balls=0; s.strikes=0; s.outs=0; setPitch(s,0.02,true,0,0,'fastball',0.8); ev=tick(s,3); assert(ev.find(e=>e.type==='strike'&&e.strikes===1&&e.swung===false)); assert.strictEqual(s.strikes,1); assert(s.nextTimer>0.5); assert.strictEqual(C.counts(s).pitch.resolved,true);
 // controlled out-of-zone take -> ball
 setPitch(s,0.02,false,1.3,0,'fastball',0.8); ev=tick(s,3); assert(ev.find(e=>e.type==='ball'&&e.balls===1)); assert.strictEqual(s.balls,1); assert.strictEqual(s.strikes,1); });
ok('swing timing: homer/triple/double/single, out-of-zone capped at single, miss strikes',()=>{ const s=C.create(); C.start(s); s.nextTimer=999; // bases empty homer
 setPitch(s,0.015,true); let ev=C.update(s,DT); // flush pending? swing pushes to pending; call swing then update
 setPitch(s,0.015,true); assert.strictEqual(C.swing(s),true); assert.strictEqual(C.swing(s),false); ev=C.update(s,DT); assert(ev.find(e=>e.type==='hit'&&e.bases===4&&e.runs===1&&e.key==='homerun.hr')); assert(ev.find(e=>e.type==='atBatEnd')); assert.strictEqual(s.runs,1); assert.strictEqual(s.hits,1); assert.strictEqual(s.score,110); assert.deepEqual(s.bases,[false,false,false]); assert.strictEqual(s.log.slice(-1)[0].key,'homerun.hr'); assert(s.nextTimer>0.5);
 // triple (bases empty)
 s.nextTimer=999; setPitch(s,0.05,true); C.swing(s); ev=C.update(s,DT); assert(ev.find(e=>e.type==='hit'&&e.bases===3&&e.runs===0)); assert.deepEqual(s.bases,[false,false,true]); assert.strictEqual(s.hits,2); assert.strictEqual(s.score,120);
 // double with runner on third + first => 1 run
 s.bases=[true,false,true]; s.nextTimer=999; setPitch(s,0.07,true); C.swing(s); ev=C.update(s,DT); assert(ev.find(e=>e.type==='hit'&&e.bases===2&&e.runs===1)); assert.deepEqual(s.bases,[false,true,true]); assert.strictEqual(s.runs,2); assert.strictEqual(s.hits,3); assert.strictEqual(s.score,120+100+10);
 // single with bases loaded -> 1 run, bases stay loaded
 s.bases=[true,true,true]; s.nextTimer=999; setPitch(s,0.10,true); C.swing(s); ev=C.update(s,DT); assert(ev.find(e=>e.type==='hit'&&e.bases===1&&e.runs===1)); assert.deepEqual(s.bases,[true,true,true]); assert.strictEqual(s.runs,3); assert.strictEqual(s.score,340);
 // out of zone perfect timing -> single, no extra base
 s.bases=[false,false,false]; s.nextTimer=999; setPitch(s,0.01,false); C.swing(s); ev=C.update(s,DT); assert(ev.find(e=>e.type==='hit'&&e.bases===1&&e.inZone===false)); assert.deepEqual(s.bases,[true,false,false]);
 // miss (way early) -> strike
 s.nextTimer=999; s.strikes=0; setPitch(s,0.3,true); assert.strictEqual(C.swing(s),true); ev=C.update(s,DT); assert(ev.find(e=>e.type==='strike'&&e.strikes===1&&e.swung===true)); assert.strictEqual(s.strikes,1); assert.strictEqual(C.swing(s),false); });
ok('four balls walks batter with forced advancement and run on bases-loaded walk',()=>{ const s=C.create(); C.start(s); s.nextTimer=999; s.balls=0; // walk with empty bases
 for(let i=0;i<3;i++){ setPitch(s,0.02,false); tick(s,3); assert.strictEqual(s.balls,i+1); } setPitch(s,0.02,false); let ev=tick(s,3); assert(ev.find(e=>e.type==='walk'&&e.runs===0)); assert.deepEqual(s.bases,[true,false,false]); assert.strictEqual(s.balls,0); assert.strictEqual(s.hits,0); assert.strictEqual(s.score,0); assert.strictEqual(s.log.slice(-1)[0].key,'homerun.walk');
 // bases loaded walk scores run, bases still loaded, +100 score no hit
 s.bases=[true,true,true]; s.balls=3; s.nextTimer=999; setPitch(s,0.02,false); ev=tick(s,3); assert(ev.find(e=>e.type==='walk'&&e.runs===1)); assert.deepEqual(s.bases,[true,true,true]); assert.strictEqual(s.runs,1); assert.strictEqual(s.hits,0); assert.strictEqual(s.score,100); });
ok('three strikeouts end the inning with matchEnd/log and freeze',()=>{ const s=C.create(); C.start(s); s.nextTimer=999; s.score=220; s.runs=2; s.hits=2; let ev=[]; for(let out=0;out<3;out++){ for(let k=0;k<3;k++){ setPitch(s,0.2,true); C.swing(s); ev=ev.concat(C.update(s,DT)); } } assert(ev.find(e=>e.type==='matchEnd'&&e.won===false&&e.reason==='outs'&&e.score===220)); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.outs,3); assert.strictEqual(s.reason,'outs'); assert.strictEqual(s.log.slice(-1)[0].key,'homerun.runEnd'); assert.strictEqual(C.swing(s),false); assert.strictEqual(C.update(s,DT).length,0); });
function runBot(maxTicks){ const s=C.create(); C.start(s); let ticks=0, events=[], pitches=0; for(;ticks<maxTicks&&s.phase==='playing';ticks++){ const p=s.pitch; if(p&&!p.resolved&&!p.swung&&p.inZone){ const rem=(1-p.t)*p.duration; if(Math.abs(rem)<=0.024) C.swing(s); } const before=s.pitches; const ev=C.update(s,DT); events.push(...ev); pitches=Math.max(pitches,s.pitches); } return {s,ticks,events,pitches,babs:events.filter(e=>e.type==='hit')}; }
ok('assisted disciplined-timing bot hits home runs on in-zone pitches',()=>{ const r=runBot(1500); console.log('bot',{phase:r.s.phase,runs:r.s.runs,hits:r.s.hits,outs:r.s.outs,balls:r.s.balls,strikes:r.s.strikes,score:r.s.score,ticks:r.ticks,time:+(r.ticks/60).toFixed(1),pitches:r.s.pitches,hr:r.events.filter(e=>e.type==='hit'&&e.bases===4).length,otherHits:r.events.filter(e=>e.type==='hit'&&e.bases!==4).map(e=>e.bases)}); assert(r.s.phase==='playing'); assert(r.s.runs>=6); assert(r.s.hits>=6); assert.strictEqual(r.s.outs,0); assert(r.s.score===r.s.runs*100+r.s.hits*10); assert(r.events.filter(e=>e.type==='hit'&&e.bases===4).length>=6); });
ok('idle batter takes pitches, strikes out three times, and ends the inning',()=>{ const s=C.create(); C.start(s); let ticks=0, strikes=0, balls=0; for(;ticks<8000&&s.phase==='playing';ticks++){ const ev=C.update(s,DT); strikes+=ev.filter(e=>e.type==='strike').length; balls+=ev.filter(e=>e.type==='ball').length; } console.log('idle',{phase:s.phase,outs:s.outs,balls,strikes,walks:s.log.filter(e=>e.key==='homerun.walk').length,runs:s.runs,hits:s.hits,score:s.score,ticks,time:+(ticks/60).toFixed(1),pitches:s.pitches}); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.outs,3); assert.strictEqual(s.reason,'outs'); assert(strikes>=9); assert(balls>=4); assert.strictEqual(s.hits,0); });
console.log('ALL HOME RUN CORE TESTS PASSED',passed);
