/*
 * test_tempest_core.js - Wild mini-game workshop core-logic test.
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
const fs=require('fs'),vm=require('vm'); const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/tempest-core.js"),'utf8'),ctx); const T=ctx.window.TempestCore;
function near(a,b,eps=1e-6){ assert(Math.abs(a-b)<=eps, `${a} !~ ${b}`); }
let passed = 0;
function ok(name, fn){ fn(); passed++; console.log('ok', name); }
function tick(s, n=1, dt=1/60){ let ev=[]; for(let i=0;i<n;i++) ev=ev.concat(T.update(s,dt)); return ev; }
function until(s, cond, max=6000, dt=1/60){ for(let i=0;i<max;i++){ if(cond(s)) return i; T.update(s,dt); } throw new Error('until timeout'); }

ok('constants and geometry', () => {
  assert.strictEqual(T.W,720); assert.strictEqual(T.H,640); assert.strictEqual(T.MAX_WAVE,3); assert.strictEqual(T.START_LIVES,3);
  assert.strictEqual(T.WAVES.length,3); assert.deepEqual(T.WAVES.map(w=>w.lanes),[12,14,16]); assert.deepEqual(T.WAVES.map(w=>w.queue.length),[6,7,8]);
  assert.strictEqual(T.ENEMY_TYPES.spiker.points,100); assert.strictEqual(T.ENEMY_TYPES.flipper.points,150); assert.strictEqual(T.ENEMY_TYPES.pulsar.points,200);
  near(T.laneAngle(0,12), Math.PI/2); const p0=T.pointAt(0,1,12); near(p0.x,360); near(p0.y,514);
  const far=T.pointAt(0,0,12); near(far.y,318+196*0.10); const p3=T.pointAt(3,1,12); near(p3.x,68); near(p3.y,318); const p6=T.pointAt(6,1,12); near(p6.x,360); near(p6.y,122); // opposite rim
});
ok('create / start / counts', () => {
  const s=T.create(); assert.strictEqual(s.phase,'ready'); assert.strictEqual(s.score,0); assert.strictEqual(s.lives,3); assert.strictEqual(s.wave,1); assert.strictEqual(s.lanes,12); assert.strictEqual(s.enemies.length,0); assert.strictEqual(s.log.length,0); assert.strictEqual(s.player.invuln,0);
  const c=T.counts(s); assert.strictEqual(c.phase,'ready'); assert.strictEqual(c.player.pos,0); assert.strictEqual(c.zapAvailable,true);
  const ev=T.start(s); assert.strictEqual(s.phase,'playing'); assert.deepEqual(ev.map(e=>e.key),['tempest.intro','tempest.waveStart']); assert.strictEqual(s.player.invuln,1.0); assert.strictEqual(s.log.length,2);
  assert.deepEqual(T.start(s).map(e=>e.key),['tempest.intro','tempest.waveStart']); assert.strictEqual(s.log.length,2);
  assert.strictEqual(T.update(s,0).length,0); assert.strictEqual(T.update(s,-1).length,0); assert.strictEqual(T.setMove(s,1),true); assert.strictEqual(s.moveDir,1); T.setMove(s,0); assert.strictEqual(s.moveDir,0);
  const r=T.create(); assert.strictEqual(r.phase,'ready'); T.setMove(r,1); assert.strictEqual(r.moveDir,0); assert.strictEqual(T.fire(r),false); assert.strictEqual(T.superzapper(r),false);
});
ok('orbit and wrapping', () => {
  const s=T.create(); T.start(s); T.setMove(s,1); tick(s, 30); near(s.player.pos, 1.7, 0.01); T.setMove(s,-1); tick(s, 60); near(s.player.pos, 10.3, 0.02); assert.strictEqual(T.currentLane(s), 10); // -1.7 -> mod12 10.3 round 10
  const before=s.player.pos; T.setMove(s,-1); tick(s, 600); assert(s.player.pos>=0 && s.player.pos<12); T.setMove(s,0);
  assert.strictEqual(T.currentLane(s), Math.round(s.player.pos)%12);
});
ok('firing rules, cooldown, max bullets, pending events flush', () => {
  const s=T.create(); T.start(s); s.spawnTimer=999; s.player.fireCooldown=0;
  assert.strictEqual(T.fire(s), true); assert.strictEqual(s.bullets.length,1); assert.strictEqual(s.player.fireCooldown, T.FIRE_COOLDOWN); assert.strictEqual(s.pendingEvents.length,1);
  assert.strictEqual(T.fire(s), false);
  const ev=tick(s,1); assert.strictEqual(ev[0].type,'shoot'); assert.strictEqual(ev[0].lane,0); near(ev[0].x,360); near(ev[0].y,514);
  s.player.fireCooldown=0; // fill to 6
  for(let i=0;i<5;i++){ s.player.fireCooldown=0; assert.strictEqual(T.fire(s),true); } assert.strictEqual(s.bullets.length,6); s.player.fireCooldown=0; assert.strictEqual(T.fire(s),false);
  const b0=s.bullets[0]; const d0=b0.depth; tick(s,10); assert(s.bullets[0].depth < d0 - 0.4);
});
ok('bullet kills spiker, moves inward, scores 100, bullet ends at far end', () => {
  const s=T.create(); T.start(s); s.spawnTimer=999; s.player.fireCooldown=0;
  s.enemies=[{id:1,type:'spiker',enemyType:'spiker',lane:0,laneA:0,laneB:1,laneDir:1,depth:0.6,speed:0.15,points:100,hopEvery:99,hopTimer:99,stopDepth:null,pulse:0,state:'active'}];
  const ev=[]; T.fire(s); for(let i=0;i<80;i++){ ev.push(...T.update(s,1/60)); if(!s.enemies.length && !s.bullets.length) break; }
  const kill=ev.find(e=>e.type==='enemyKilled'); assert(kill); assert.strictEqual(kill.points,100); assert.strictEqual(kill.source,'bullet'); assert.strictEqual(s.score,100); assert.strictEqual(s.enemies.length,0); assert.strictEqual(s.bullets.length,0); assert.strictEqual(s.waveKills,1);
  // miss ends at depth 0 with event
  const s2=T.create(); T.start(s2); s2.spawnTimer=999; s2.player.fireCooldown=0; T.fire(s2); let end=null; for(let i=0;i<80;i++){ const e=T.update(s2,1/60); if(e.find(x=>x.type==='bulletEnd')){end=e.find(x=>x.type==='bulletEnd');break;} } assert(end); assert.strictEqual(end.lane,0); assert.strictEqual(s2.bullets.length,0);
});
ok('no collision across lanes; kills deepest hit on lane', () => {
  const s=T.create(); T.start(s); s.spawnTimer=999; s.player.fireCooldown=0;
  const mk=(id,lane,depth)=>({id,type:'spiker',enemyType:'spiker',lane,laneA:lane,laneB:lane+1,laneDir:1,depth,speed:0.15,points:100,hopEvery:99,hopTimer:99,stopDepth:null,pulse:0,state:'active'});
  s.enemies=[mk(1,1,0.45), mk(2,0,0.7), mk(3,0,0.4)]; T.fire(s); const ev=tick(s,40);
  const kills=ev.filter(e=>e.type==='enemyKilled'); assert.strictEqual(kills.length,1); assert.strictEqual(kills[0].id,2); assert.strictEqual(s.enemies.length,2); assert(s.enemies.some(e=>e.id===3)); assert(s.enemies.some(e=>e.id===1));
});
ok('spawn timing, queue lanes, active cap, enemy speeds and types', () => {
  const s=T.create(); T.start(s); let ev=[]; tick(s, 54); assert.strictEqual(s.enemies.length,0); ev=tick(s, 6); assert.strictEqual(s.enemies.length,1); assert.strictEqual(s.enemies[0].type,'spiker'); assert.strictEqual(s.enemies[0].lane,1); assert.strictEqual(ev.filter(e=>e.type==='enemySpawn').length,1);
  // speed check after 1 sec from spawn
  const e=s.enemies[0]; const d0=e.depth; tick(s, 60); near(e.depth, d0 + 0.15, 0.01);
  // fill active cap
  s.spawnTimer=0; tick(s,1); // 2 active
  s.spawnTimer=0; tick(s,1); // 3
  s.spawnTimer=0; tick(s,1); // 4
  assert.strictEqual(s.enemies.length,4); assert.deepEqual(s.enemies.map(x=>x.lane),[1,6,11,4]);
  s.spawnTimer=0; tick(s,60); assert.strictEqual(s.enemies.length,4); // still 4 active cap
  // remove one -> queue spawns on timer
  s.enemies.pop(); s.spawnTimer=0; tick(s,1); assert.strictEqual(s.enemies.length,4); assert.strictEqual(s.spawnedCount,5); assert.strictEqual(s.enemies[3].lane,9);
});
ok('flipper hops between adjacent lanes; pulsar stops and pulses between two lanes', () => {
  const s=T.create(); T.start(s); s.spawnTimer=999;
  const f={id:1,type:'flipper',enemyType:'flipper',lane:3,laneA:3,laneB:4,laneDir:-1,depth:0.3,speed:0.11,points:150,hopEvery:1,hopTimer:1,stopDepth:null,pulse:0,state:'active'};
  s.enemies=[f]; let hops=[]; for(let i=0;i<125;i++){ const ev=T.update(s,1/60); hops.push(...ev.filter(e=>e.type==='enemyHop')); } assert.strictEqual(hops.length,2); assert.strictEqual(hops[0].lane,2); assert.strictEqual(hops[1].lane,3); assert.strictEqual(f.laneDir,-1);
  const s3=T.create(); T.start(s3); s3.wave=3; s3.def=T.WAVES[2]; s3.lanes=16; s3.spawnTimer=999; s3.player.pos=5;
  const p={id:2,type:'pulsar',enemyType:'pulsar',lane:3,laneA:3,laneB:4,laneDir:1,depth:0.3,speed:0.085,points:200,hopEvery:1,hopTimer:0.8,stopDepth:0.52,pulse:0,state:'active'};
  s3.enemies=[p]; const ev=[]; for(let i=0;i<600;i++) ev.push(...T.update(s3,1/60)); near(p.depth,0.52); const ph=ev.filter(e=>e.type==='enemyHop'); assert(ph.length>=6); assert.strictEqual(ph[0].lane,4); assert.strictEqual(ph[1].lane,3); assert.strictEqual(p.lane,4); assert.strictEqual(s3.enemies.length,1);
});
ok('breach costs a life, clears bullets, respawns invulnerable while other enemies stay; last life loses', () => {
  const s=T.create(); T.start(s); s.spawnTimer=999; s.player.pos=2.4; s.player.invuln=0; // current lane 2
  const mk=(id,lane,depth)=>({id,type:'spiker',enemyType:'spiker',lane,laneA:lane,laneB:lane+1,laneDir:1,depth,speed:1.5,points:100,hopEvery:99,hopTimer:99,stopDepth:null,pulse:0,state:'active'});
  s.enemies=[mk(1,2,0.99), mk(2,5,0.3)]; s.bullets=[{id:1,lane:4,depth:0.5,prev:0.6,speed:2.7}];
  const ev=tick(s,3); const hit=ev.find(e=>e.type==='hit'); const resp=ev.find(e=>e.type==='respawn'); assert(hit&&resp); assert.strictEqual(hit.reason,'breach'); assert.strictEqual(hit.lives,2); assert.strictEqual(s.lives,2); assert.strictEqual(s.enemies.length,1); assert.strictEqual(s.enemies[0].id,2); assert(s.enemies[0].depth>0.3); assert.strictEqual(s.bullets.length,0); near(s.player.invuln, T.INVULN_TIME, 0.06); assert.strictEqual(s.player.pos,2.4); assert.strictEqual(s.moveDir,0); assert.deepEqual(s.log.slice(-1)[0],{key:'tempest.hit',values:{lives:2},kind:'bad'}); assert(s.log.some(l=>l.key==='tempest.hit'));
  assert.strictEqual(s.zapAvailable,true); assert.strictEqual(s.phase,'playing');
  // invulnerable respawn: breaching enemies are blocked harmlessly, no life lost, no points
  s.player.invuln=1.0; s.enemies=[mk(9,0,0.99)]; let b=[]; for(let i=0;i<10;i++) b.push(...T.update(s,1/60)); assert(b.find(e=>e.type==='breachBlocked')); assert.strictEqual(s.lives,2); assert.strictEqual(s.score,0); assert.strictEqual(s.enemies.length,0); assert(!b.find(e=>e.type==='hit'&&e.lives<2));
  // second life
  s.spawnTimer=999; s.player.invuln=0; s.enemies=[mk(3,7,1.0)]; let ev2=tick(s,1); assert.strictEqual(s.phase,'playing'); assert.strictEqual(s.lives,1); assert(ev2.find(e=>e.type==='hit'&&e.lives===1));
  // last life
  s.spawnTimer=999; s.player.invuln=0; s.enemies=[mk(4,7,1.0)]; ev2=tick(s,1); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.lives,0); assert.strictEqual(s.reason,'breach'); assert.strictEqual(s.won,false); const h2=ev2.find(e=>e.type==='hit'); assert.strictEqual(h2.lives,0); assert(ev2.find(e=>e.type==='matchEnd'&&e.won===false&&e.score===s.score)); assert.deepEqual(s.log.slice(-2).map(l=>l.key),['tempest.hit','tempest.matchLost']);
  // further updates ignored
  assert.strictEqual(T.update(s,1/60).length,0);
});
ok('wave start invulnerability blocks early breach harmlessly', () => {
  const s=T.create(); T.start(s); s.spawnTimer=999;
  const e={id:1,type:'spiker',enemyType:'spiker',lane:0,laneA:0,laneB:1,laneDir:1,depth:0.99,speed:1.5,points:100,hopEvery:99,hopTimer:99,stopDepth:null,pulse:0,state:'active'};
  s.enemies=[e]; const ev=tick(s,1); assert(ev.find(x=>x.type==='breachBlocked')); assert.strictEqual(s.lives,3); assert.strictEqual(s.enemies.length,0); assert.strictEqual(s.score,0);
});
ok('superzapper once per wave kills all active, scores, logs, event, resets next wave', () => {
  const s=T.create(); T.start(s); s.spawnTimer=999;
  const mk=(id,lane,depth,type='spiker',pts=100)=>({id,type,enemyType:type,lane,laneA:lane,laneB:lane+1,laneDir:1,depth,speed:0.1,points:pts,hopEvery:99,hopTimer:99,stopDepth:null,pulse:0,state:'active'});
  s.enemies=[mk(1,1,0.3),mk(2,2,0.4,'flipper',150),mk(3,3,0.5,'pulsar',200)];
  assert.strictEqual(T.superzapper(s),3); assert.strictEqual(s.zapAvailable,false); assert.strictEqual(s.enemies.length,0); assert.strictEqual(s.score,450); assert.strictEqual(s.waveZapped,3);
  assert.strictEqual(T.superzapper(s),false); assert.strictEqual(s.score,450);
  const ev=tick(s,1); const z=ev.find(e=>e.type==='superzapper'); assert(z&&z.count===3); assert.strictEqual(ev.filter(e=>e.type==='enemyKilled').length,3); assert.strictEqual(ev.filter(e=>e.type==='enemyKilled'&&e.source==='zap').length,3);
  assert.strictEqual(s.log.slice(-1)[0].key,'tempest.zap'); assert.strictEqual(s.log.slice(-1)[0].values.count,3);
  // empty zap allowed but count 0
  const s2=T.create(); T.start(s2); s2.spawnTimer=999; assert.strictEqual(T.superzapper(s2),0); assert.strictEqual(s2.zapAvailable,false); const e2=tick(s2,1); assert.strictEqual(e2.find(e=>e.type==='superzapper').count,0);
});
ok('wave clear, next wave load, final win bonus and logs', () => {
  const s=T.create(); T.start(s); s.score=0; s.spawnTimer=999; s.spawnedCount=s.def.queue.length; s.lives=2; s.player.invuln=0; s.zapAvailable=false;
  let ev=tick(s,1); assert.strictEqual(s.wave,2); assert.strictEqual(s.score,500); assert.strictEqual(s.lanes,14); assert.strictEqual(s.player.invuln,0.8); assert.strictEqual(s.zapAvailable,true); assert.strictEqual(s.enemies.length,0); assert.strictEqual(s.spawnedCount,0); assert.strictEqual(s.spawnTimer,0.95); assert.strictEqual(s.moveDir,0);
  const wc=ev.find(e=>e.type==='waveClear'); assert(wc&&wc.wave===1&&wc.bonus===500&&wc.nextWave===2); assert(ev.find(e=>e.type==='waveStart'&&e.wave===2&&e.enemies===7)); assert.deepEqual(s.log.map(l=>l.key),['tempest.intro','tempest.waveStart','tempest.waveClear','tempest.waveStart']);
  // jump to wave 3
  s.wave=3; s.def=T.WAVES[2]; s.lanes=16; s.spawnTimer=999; s.player.pos=4; s.spawnedCount=8; s.lives=2; s.score=1000; ev=tick(s,1); assert.strictEqual(s.phase,'won'); assert.strictEqual(s.won,true); assert.strictEqual(s.reason,'clear'); assert.strictEqual(s.score, 1000+500+1000+600); const me=ev.find(e=>e.type==='matchEnd'); assert(me&&me.won===true&&me.bonus===1600); assert.deepEqual(s.log.slice(-2).map(l=>l.key),['tempest.waveClear','tempest.matchWon']);
  // zero lives win bonus
  const z=T.create(); T.start(z); z.wave=3; z.def=T.WAVES[2]; z.lanes=16; z.spawnTimer=999; z.spawnedCount=8; z.lives=0; tick(z,1); assert.strictEqual(z.score,500+1000);
});
ok('simultaneous bullet kill completing wave advances properly', () => {
  const s=T.create(); T.start(s); s.spawnTimer=999; s.spawnedCount=6; s.player.fireCooldown=0;
  s.enemies=[{id:1,type:'spiker',enemyType:'spiker',lane:0,laneA:0,laneB:1,laneDir:1,depth:0.7,speed:0,points:100,hopEvery:99,hopTimer:99,stopDepth:null,pulse:0,state:'active'}];
  T.fire(s); const ev=tick(s, 40); assert.strictEqual(s.wave,2); assert.strictEqual(s.score, 100+500); assert(ev.find(e=>e.type==='enemyKilled')); assert(ev.find(e=>e.type==='waveClear')); assert(ev.find(e=>e.type==='waveStart'));
});

// Real-control bot: orbit to nearest deepest enemy lane, fire when aligned, use zapper when 3+ active or deep.
function runBot(maxTicks=12000) {
  const s=T.create(); T.start(s);
  const dt=1/60; let events=[]; let ticks=0; let zappedThisWave=false, lastWave=1; let fireHeld=false;
  for(; ticks<maxTicks && s.phase==='playing'; ticks++){
    if(s.wave!==lastWave){ lastWave=s.wave; zappedThisWave=false; }
    const lanes=s.lanes, p=s.player;
    let target=null;
    for(const e of s.enemies){ if(e.state!=='active') continue; if(!target || e.depth>target.depth) target=e; }
    // only shoot enemies in a lane we're aligned to; choose deepest enemy that's currently reachable quickly, fallback deepest
    let chosen=target;
    // prefer pulsar if stopped? deepest is closest anyway
    let aligned=false;
    if(chosen){
      let diff=((chosen.lane - p.pos) % lanes + lanes) % lanes; if(diff>lanes/2) diff-=lanes;
      if(Math.abs(diff)>0.09){ T.setMove(s, diff>0?1:-1); } else { T.setMove(s,0); aligned=true; if(p.fireCooldown<=0){ T.fire(s); } }
    } else T.setMove(s, 0);
    // zapper: if 3+ active and deepest > .55, or any enemy > .82 (emergency), or last queued and 2+ active near .6
    const deepest = target ? target.depth : 0;
    if(s.zapAvailable && !zappedThisWave && ((s.enemies.length>=3 && deepest>0.55) || deepest>0.82 || (s.spawnedCount>=s.def.queue.length && s.enemies.length>=2 && deepest>0.6))){
      T.superzapper(s); zappedThisWave=true;
    }
    events.push(...T.update(s,dt));
  }
  return {s, ticks, events};
}
let bot=null;
ok('bot clears all three waves using orbit/fire/superzapper controls', () => {
  bot=runBot(15000); console.log('bot result',{phase:bot.s.phase,wave:bot.s.wave,score:bot.s.score,lives:bot.s.lives,ticks:bot.ticks,time:+(bot.ticks/60).toFixed(2),log:bot.s.log.map(l=>l.key)});
  assert.strictEqual(bot.s.phase,'won'); assert.strictEqual(bot.s.won,true); assert(bot.s.lives>=1); assert(bot.ticks<15000);
  assert(bot.events.filter(e=>e.type==='enemyKilled').length===21); assert(bot.events.filter(e=>e.type==='waveClear').length===3); assert(bot.events.filter(e=>e.type==='waveStart').length===2); assert(bot.events.filter(e=>e.type==='superzapper').length>=2); assert.strictEqual(bot.s.score,6000);
});
ok('losing bot scenario: no fire, lets enemies breach and ends', () => {
  const s=T.create(); T.start(s); let ev=[]; let ticks=0; for(; ticks<5000 && s.phase==='playing'; ticks++){ ev.push(...T.update(s,1/60)); }
  assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.lives,0); assert(s.score===0); assert(ev.filter(e=>e.type==='hit').length>=3); console.log('afk loss ticks',ticks,'time',+(ticks/60).toFixed(2));
});
console.log('ALL TEMPEST CORE TESTS PASSED', passed);
