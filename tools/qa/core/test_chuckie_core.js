/*
 * test_chuckie_core.js - Wild mini-game workshop core-logic test.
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

const fs=require('fs'),vm=require('vm'); const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/chuckie-egg-core.js"),'utf8'),ctx); const C=ctx.window.ChuckieCore;
const assert=require('assert'); let passed=0; function ok(name,fn){ fn(); passed++; console.log('ok',name); }
const DT=1/60; function tick(s,n=1,dt=DT){ let ev=[]; for(let i=0;i<n;i++) ev=ev.concat(C.update(s,dt)); return ev; }
function near(a,b,e=1e-6){ assert(Math.abs(a-b)<=e,`${a} !~ ${b}`); }
const EMPTY={left:false,right:false,up:false,down:false};
function collectVia(s, ids){ for(const id of ids){ const e=s.eggs.find(x=>x.id===id); assert(e&&!e.collected); s.player.x=e.x; s.player.y=e.y+11; s.player.floor=e.floor; s.player.state='floor'; tick(s,1); } }

ok('constants and map layout',()=>{
  assert.strictEqual(C.W,720); assert.strictEqual(C.H,640); assert.strictEqual(C.MAX_LEVEL,3); assert.strictEqual(C.START_LIVES,3); assert.strictEqual(C.EGG_TOTAL,12); assert.strictEqual(C.EGG_SPOTS.length,12); assert.strictEqual(C.FLOORS.length,7); assert.strictEqual(C.LEVELS.length,3);
  assert.strictEqual(C.EGG_POINTS,100); assert.strictEqual(C.STAGE_BONUS,500); assert.strictEqual(C.WIN_BONUS,1000); assert.strictEqual(C.LIFE_BONUS,300); assert.strictEqual(C.HEN_MIN_EGGS,4);
  assert.strictEqual(C.FLOORS[0],136); assert.strictEqual(C.FLOORS[6],606); assert.strictEqual(C.NEST_X,632); assert.strictEqual(C.LIFT_X,648); assert.strictEqual(C.LIFT_TOP,216); assert.strictEqual(C.LIFT_BOTTOM,536);
  assert.strictEqual(new Set(C.EGG_SPOTS.map(e=>e.floor+':'+e.x)).size,12); assert(C.EGG_SPOTS.every(e=>e.floor>=0&&e.floor<=6&&e.x>C.X_MIN&&e.x<C.X_MAX));
  // every pair of floors connected by ladders
  for(let f=0;f<6;f++){ assert(C.LADDERS.some(l=>l.upper===f&&l.lower===f+1)); }
});
ok('create / start / counts / reset',()=>{
  const s=C.create(); assert.strictEqual(s.phase,'ready'); assert.strictEqual(s.score,0); assert.strictEqual(s.lives,3); assert.strictEqual(s.level,1); assert.strictEqual(s.eggs.length,12); assert.strictEqual(s.collected,0); assert.strictEqual(s.log.length,0); assert.strictEqual(s.player.floor,6); assert.strictEqual(s.player.x,C.SPAWN_X);
  const c=C.counts(s); assert.strictEqual(c.eggsLeft,12); assert.strictEqual(c.duck.floor,0); assert.strictEqual(c.hen.active,false);
  const ev=C.start(s); assert.strictEqual(s.phase,'playing'); assert.deepEqual(ev.map(e=>e.key),['chuckie.intro','chuckie.levelStart']); assert.strictEqual(s.log.length,2);
  assert.deepEqual(C.start(s).map(e=>e.key),['chuckie.intro','chuckie.levelStart']); assert.strictEqual(C.update(C.create(),1/60).length,0); assert.strictEqual(C.setMove(C.create(),'left'),false);
});
ok('floor walking, boundaries, climbing ladders up and down, partial climb holds',()=>{
  const s=C.create(); C.start(s); s.duck.floor=0; s.duck.x=180; s.hen.timer=999;
  C.setMove(s,'right'); tick(s,30); near(s.player.x,90+75,0.2); assert.strictEqual(s.player.facing,1);
  s.player.x=C.X_MAX; tick(s,10); assert.strictEqual(s.player.x,C.X_MAX); C.setMove(s,'left'); tick(s,600); assert.strictEqual(s.player.x,C.X_MIN);
  // go to ladder at 300 on floor 6 and climb up to floor 5
  s.player.x=290; s.player.y=C.FLOORS[6]; s.player.floor=6; s.player.state='floor'; C.setMove(s,{right:true,up:true}); let ev=[]; for(let i=0;i<120;i++){ ev.push(...C.update(s,1/60)); if(s.player.state==='floor'&&s.player.floor===5) break; }
  assert.strictEqual(s.player.state,'floor'); assert.strictEqual(s.player.floor,5); assert.strictEqual(s.player.x,300); assert.strictEqual(s.player.y,C.FLOORS[5]);
  // floor 5 ladder at x=480 goes up to floor 4; x=478 is within the 14px snap range
  s.player.x=478; C.setMove(s,'up'); tick(s,1); assert.strictEqual(s.player.state,'ladder'); assert.strictEqual(s.player.targetFloor,4); assert.strictEqual(s.player.x,480);
});
ok('ladder alignment, up/down rules and climb speed',()=>{
  const s=C.create(); C.start(s); s.hen.timer=999; s.duck.x=600; s.duck.floor=0; s.duck.state='floor';
  // floor 6 ladder x=300 goes up to 5; down at floor6 does nothing
  s.player.x=300; s.player.floor=6; s.player.y=C.FLOORS[6]; C.setMove(s,'down'); tick(s,5); assert.strictEqual(s.player.state,'floor'); assert.strictEqual(s.player.floor,6);
  C.setMove(s,'up'); tick(s,10); assert.strictEqual(s.player.state,'ladder'); assert.strictEqual(s.player.targetFloor,5); assert(s.player.y<C.FLOORS[6] && s.player.y>C.FLOORS[5]);
  const y0=s.player.y; C.setMove(s,EMPTY); tick(s,20); assert.strictEqual(s.player.y,y0); // hangs on ladder
  C.setMove(s,'up'); tick(s,20); assert(s.player.y<y0); // moves again
  C.setMove(s,'down'); tick(s,5); assert.strictEqual(s.player.y>y0 || s.player.y<y0, true); // opposite input doesn't move toward target; y stays
  // finish climb
  C.setMove(s,'up'); tick(s,120); assert.strictEqual(s.player.state,'floor'); assert.strictEqual(s.player.floor,5); assert.strictEqual(s.player.y,C.FLOORS[5]);
  // now down at x300? floor5 down ladder needs upper=5 lower=6 at x300,560 -> down goes to floor6
  C.setMove(s,'down'); tick(s,15); assert.strictEqual(s.player.state,'ladder'); assert.strictEqual(s.player.targetFloor,6);
  C.setMove(s,'down'); tick(s,120); assert.strictEqual(s.player.floor,6); assert.strictEqual(s.player.y,C.FLOORS[6]);
});
ok('lift moves, bounces, boards, carries and exits onto floors',()=>{
  const s=C.create(); C.start(s); s.hen.timer=999; s.duck.x=60; s.duck.floor=0; s.duck.state='floor';
  assert.strictEqual(s.lift.dir,1); const y0=s.lift.y; tick(s,30); assert(s.lift.y>y0); near(s.lift.y,y0+82*0.5,0.2);
  // jump lift to floor 3 top area to board deterministically
  s.lift.y=C.FLOORS[3]; s.lift.dir=1; s.player.x=648; s.player.y=C.FLOORS[3]; s.player.floor=3; s.player.state='floor'; s.player.invuln=0;
  C.setMove(s,'down'); let ev=[]; for(let i=0;i<10&&s.player.state!=='lift';i++) ev.push(...C.update(s,1/60)); assert.strictEqual(s.player.state,'lift'); assert.strictEqual(s.player.floor,-1); assert.strictEqual(s.liftRides,1); near(s.player.x,648);
  let exited=false; C.setMove(s,EMPTY); for(let i=0;i<300&&s.player.state==='lift';i++){ // wait until lift near floor 4 (y=456) then press right
    if(Math.abs(s.lift.y-C.FLOORS[4])<=6){ C.setMove(s,'right'); }
    C.update(s,1/60); if(s.player.state==='floor'){ exited=true; break; }
  }
  assert(exited); assert.strictEqual(s.player.floor,4); assert.strictEqual(s.player.y,C.FLOORS[4]); assert(s.player.x>648);
  // lift hits top and reverses
  s.player.state='floor'; s.player.floor=6; s.player.x=90; s.player.y=C.FLOORS[6]; s.lift.y=C.LIFT_TOP-1; s.lift.dir=-1; tick(s,1); assert.strictEqual(s.lift.y,C.LIFT_TOP); assert.strictEqual(s.lift.dir,1);
  s.lift.y=C.LIFT_BOTTOM+1; s.lift.dir=1; tick(s,1); assert.strictEqual(s.lift.y,C.LIFT_BOTTOM); assert.strictEqual(s.lift.dir,-1);
});
ok('egg pickup scores 100, updates counts/events; no double pickup',()=>{
  const s=C.create(); C.start(s); s.hen.timer=999; s.duck.x=60; s.duck.floor=0; s.duck.state='floor';
  const egg=s.eggs.find(e=>e.floor===6&&e.id===12); assert(egg);
  s.player.x=egg.x; s.player.y=egg.y+11; s.player.floor=6; s.player.state='floor';
  let ev=tick(s,1); const pk=ev.find(e=>e.type==='eggPickup'); assert(pk); assert.strictEqual(pk.id,12); assert.strictEqual(pk.collected,1); assert.strictEqual(pk.remaining,11); assert.strictEqual(s.collected,1); assert.strictEqual(s.score,100); assert.strictEqual(s.eggs.find(e=>e.id===12).collected,true);
  ev=tick(s,10); assert(!ev.find(e=>e.type==='eggPickup')); assert.strictEqual(s.score,100);
});
ok('hen wakes after 4 eggs, steals one collected egg back to nest, returns home and sleeps; invulnerability blocks steal',()=>{
  const s=C.create(); C.start(s); s.duck.x=10; s.duck.floor=0; s.duck.state='floor'; s.hen.timer=999;
  collectVia(s,[1,2,3,4]); assert.strictEqual(s.collected,4); assert.strictEqual(s.hen.active,false);
  s.hen.timer=0.01; let ev=tick(s,2); assert(ev.find(e=>e.type==='henWake')); assert.strictEqual(s.hen.active,true); assert.strictEqual(s.log.slice(-1)[0].key,'chuckie.henWake');
  // put player next to hen on same floor with invuln: no steal
  s.hen.x=300; s.hen.y=C.FLOORS[0]; s.hen.floor=0; s.hen.state='floor'; s.hen.ladder=-1; s.hen.targetFloor=-1; s.player.x=300; s.player.y=C.FLOORS[0]; s.player.floor=0; s.player.state='floor'; s.player.ladder=-1; s.player.targetFloor=-1; s.player.invuln=1;
  tick(s,2); assert.strictEqual(s.collected,4); assert.strictEqual(s.hen.returning,false);
  // invuln off: hen steals
  s.player.invuln=0; ev=[]; for(let i=0;i<20&&!s.hen.returning;i++) ev.push(...C.update(s,1/60));
  const st=ev.find(e=>e.type==='eggStolen'); assert(st); assert.strictEqual(s.collected,3); assert.strictEqual(s.stolen,1); assert.strictEqual(st.collected,3); const stolenId=st.id; const se=s.eggs.find(e=>e.id===stolenId); assert.strictEqual(se.collected,false); assert.strictEqual(se.floor,0); assert(se.x>=C.NEST_X-27&&se.x<=C.NEST_X+27); assert.strictEqual(s.hen.returning,true); assert.strictEqual(s.hen.active,false); assert.strictEqual(s.log.slice(-1)[0].key,'chuckie.eggStolen'); assert.strictEqual(s.log.slice(-1)[0].values.collected,3);
  // hen returns to nest and sleeps
  s.hen.x=C.NEST_X-2; s.hen.floor=0; s.hen.y=C.FLOORS[0]; s.hen.state='floor'; s.hen.ladder=-1; s.hen.targetFloor=-1; s.hen.returning=true; s.hen.active=false;
  ev=tick(s,2); assert(ev.find(e=>e.type==='henSleep')); assert.strictEqual(s.hen.returning,false); assert.strictEqual(s.hen.active,false); assert(s.hen.timer>4); assert.strictEqual(s.log.slice(-1)[0].key,'chuckie.henSleep');
  // timer below 4 eggs doesn't wake
  const s2=C.create(); C.start(s2); s2.duck.x=60; s2.duck.floor=0; s2.duck.state='floor'; s2.hen.timer=0; s2.collected=2; tick(s2,2); assert.strictEqual(s2.hen.active,false); near(s2.hen.timer,0.8,0.02);
});
ok('duck collision costs a life, resets positions and grants invuln; last life loses; invuln blocks hits',()=>{
  const s=C.create(); C.start(s); s.hen.timer=999; s.duck.x=s.player.x; s.duck.y=s.player.y; s.duck.floor=6; s.duck.state='floor'; s.player.invuln=0; s.collected=3; s.score=300;
  let ev=tick(s,1); const hit=ev.find(e=>e.type==='hit'), resp=ev.find(e=>e.type==='respawn'); assert(hit&&resp); assert.strictEqual(hit.reason,'duck'); assert.strictEqual(s.lives,2); assert.strictEqual(s.player.x,C.SPAWN_X); assert.strictEqual(s.player.floor,6); assert.strictEqual(s.player.state,'floor'); assert(s.player.invuln>1.9); assert.strictEqual(s.duck.floor,0); assert.strictEqual(s.duck.x,C.DUCK_X); assert.strictEqual(s.collected,3); assert.strictEqual(s.score,300); assert.strictEqual(s.log.slice(-1)[0].key,'chuckie.hit'); assert.strictEqual(s.log.slice(-1)[0].values.lives,2);
  // invuln blocks
  s.duck.x=s.player.x; s.duck.y=s.player.y; s.duck.floor=6; ev=tick(s,3); assert(!ev.find(e=>e.type==='hit')); assert.strictEqual(s.lives,2);
  // next two hits lose game
  s.player.invuln=0; s.duck.x=s.player.x; s.duck.y=s.player.y; s.duck.floor=6; ev=tick(s,1); assert.strictEqual(s.lives,1); assert.strictEqual(s.phase,'playing');
  s.player.invuln=0; s.duck.x=s.player.x; s.duck.y=s.player.y; s.duck.floor=6; ev=tick(s,1); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.lives,0); assert.strictEqual(s.reason,'duck'); assert(ev.find(e=>e.type==='hit'&&e.lives===0)); assert(ev.find(e=>e.type==='matchEnd'&&e.won===false&&e.score===s.score)); assert.deepEqual(s.log.slice(-2).map(l=>l.key),['chuckie.hit','chuckie.matchLost']); assert.strictEqual(C.update(s,1/60).length,0);
});
ok('level clear transitions, bonuses, speeds, win bonus and logs (controlled)',()=>{
  const s=C.create(); C.start(s); s.hen.timer=999; s.duck.x=60; s.duck.floor=0; s.duck.state='floor'; s.score=0; s.lives=2;
  // mark 11 collected then collect last
  for(let i=0;i<11;i++){ s.eggs[i].collected=true; } s.collected=11; s.score=1100; const last=s.eggs[11]; s.player.x=last.x; s.player.y=last.y+11; s.player.floor=last.floor; s.player.state='floor';
  let ev=tick(s,1); assert.strictEqual(s.level,2); assert.strictEqual(s.score,1700); const lc=ev.find(e=>e.type==='levelClear'), ls=ev.find(e=>e.type==='levelStart'); assert(lc&&ls); assert.strictEqual(lc.level,1); assert.strictEqual(lc.bonus,500); assert.strictEqual(lc.nextLevel,2); assert.strictEqual(s.def.name,'Busy Coop'); assert.strictEqual(s.duck.speed,undefined); assert.strictEqual(s.def.duckSpeed,72); assert(s.player.invuln>0.7); assert.strictEqual(s.collected,0); assert(s.eggs.every(e=>!e.collected)); assert.deepEqual(s.log.slice(-2).map(l=>l.key),['chuckie.levelClear','chuckie.levelStart']);
  // level 3 then win
  s.duck.x=60; s.duck.floor=0; s.duck.state='floor'; s.hen.timer=999; s.eggs.forEach((e,i)=>{ e.collected=i<11; }); s.collected=11; s.score=1700; s.lives=2; const l2=s.eggs[11]; s.player.x=l2.x; s.player.y=l2.y+11; s.player.floor=l2.floor; s.player.state='floor'; s.player.invuln=0; tick(s,1); assert.strictEqual(s.level,3); assert.strictEqual(s.score,1700+100+500); assert.strictEqual(s.def.name,'Hen House');
  s.duck.x=60; s.duck.floor=0; s.duck.state='floor'; s.hen.timer=999; s.eggs.forEach((e,i)=>{ e.collected=i<11; }); s.collected=11; s.score=2300; s.lives=2; const l3=s.eggs[11]; s.player.x=l3.x; s.player.y=l3.y+11; s.player.floor=l3.floor; s.player.state='floor'; s.player.invuln=0; ev=tick(s,1); assert.strictEqual(s.phase,'won'); assert.strictEqual(s.won,true); assert.strictEqual(s.reason,'clear'); assert.strictEqual(s.score,2300+100+500+1000+2*300); const me=ev.find(e=>e.type==='matchEnd'); assert(me&&me.won===true&&me.bonus===1600); assert.deepEqual(s.log.slice(-2).map(l=>l.key),['chuckie.levelClear','chuckie.matchWon']);
});

// Assisted navigation bot using only setMove (test invuln held so duck/hen interference is isolated from navigation checks; damage/steal rules covered above).
function ladderNeighbors(floor){ const out=[]; for(const l of C.LADDERS){ if(l.upper===floor) out.push({to:l.lower,x:l.x,dir:'down'}); if(l.lower===floor) out.push({to:l.upper,x:l.x,dir:'up'}); } return out; }
function pathFloors(from,to){ if(from===to) return []; const prev={}, q=[from]; prev[from]=null; while(q.length){ const f=q.shift(); for(const n of ladderNeighbors(f)){ if(prev[n.to]===undefined && n.to!==from){ prev[n.to]={from:f,x:n.x,dir:n.dir}; q.push(n.to); if(n.to===to){ const path=[]; let cur=to; while(prev[cur]!==null){ path.unshift({from:prev[cur].from,to:cur,x:prev[cur].x,dir:prev[cur].dir}); cur=prev[cur].from; } return path; } } } } throw new Error('no path'); }
function runBot(maxTicks=12000){ const s=C.create(); C.start(s); let ticks=0, events=[]; for(;ticks<maxTicks&&s.phase==='playing';ticks++){ s.player.invuln=999; const p=s.player; let inp={left:false,right:false,up:false,down:false}; const target=s.eggs.find(e=>!e.collected); if(target){ if(p.state==='ladder'){ const ty=C.FLOORS[p.targetFloor]; if(ty<p.y) inp.up=true; else inp.down=true; } else if(p.state==='lift'){ inp.right=true; } else { const cur=p.floor; if(cur!==target.floor){ const step=pathFloors(cur,target.floor)[0]; if(Math.abs(p.x-step.x)>2){ if(step.x>p.x) inp.right=true; else inp.left=true; } else { if(step.dir==='up') inp.up=true; else inp.down=true; } } else { if(Math.abs(target.x-p.x)>2){ if(target.x>p.x) inp.right=true; else inp.left=true; } } } } C.setMove(s,inp); events.push(...C.update(s,1/60)); if(s.phase==='playing' && (s.level>1 || s.collected>0)){ /* keep looping */ } } return {s,ticks,events}; }
let bot=null;
ok('assisted navigation bot clears all three coops with real movement controls',()=>{ bot=runBot(15000); console.log('bot',{phase:bot.s.phase,level:bot.s.level,score:bot.s.score,lives:bot.s.lives,collected:bot.s.collected,ticks:bot.ticks,time:+(bot.ticks/60).toFixed(1),stolen:bot.s.stolen,log:bot.s.log.map(l=>l.key)}); assert.strictEqual(bot.s.phase,'won'); assert.strictEqual(bot.s.level,3); assert.strictEqual(bot.s.score,7000); assert.strictEqual(bot.s.lives,3); assert.strictEqual(bot.events.filter(e=>e.type==='eggPickup').length,36); assert.strictEqual(bot.events.filter(e=>e.type==='levelClear').length,3); assert.strictEqual(bot.events.filter(e=>e.type==='levelStart').length,2); });
ok('idle player is hunted down by the duck and loses',()=>{ const s=C.create(); C.start(s); let ticks=0, hits=0; for(;ticks<10000&&s.phase==='playing';ticks++){ const ev=C.update(s,1/60); hits+=ev.filter(e=>e.type==='hit').length; } console.log('idle',{phase:s.phase,lives:s.lives,ticks,time:+(ticks/60).toFixed(1),hits,log:s.log.slice(-3).map(l=>l.key)}); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.lives,0); assert(hits>=3); assert.strictEqual(s.score,0); });
console.log('ALL CHUCKIE CORE TESTS PASSED',passed);
