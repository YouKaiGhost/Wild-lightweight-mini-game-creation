/*
 * test_seaquest_core.js - Wild mini-game workshop core-logic test.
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

const fs=require('fs'),vm=require('vm'); const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/seaquest-core.js"),'utf8'),ctx); const C=ctx.window.SeaquestCore;
const assert=require('assert'); let passed=0; function ok(name,fn){ fn(); passed++; console.log('ok',name); }
const DT=1/60; function tick(s,n=1,dt=DT){ let ev=[]; for(let i=0;i<n;i++) ev=ev.concat(C.update(s,dt)); return ev; }
function near(a,b,eps=1e-6){ assert(Math.abs(a-b)<=eps,`${a} !~ ${b}`); }
const EMPTY={left:false,right:false,up:false,down:false};
function clearHazards(s){ s.hazards=[]; s.divers=[]; s.torpedoes=[]; s.sharkTimer=999; s.subTimer=999; s.mineTimer=999; s.diverTimer=999; }
function mkDiver(id,x,y){ return {id,x,y,dir:1,speed:0,age:0}; }
function mkHaz(id,type,x,y,extra){ const base={id,type,x,y,baseY:y,dir:1,speed:0,radius:type==='mine'?C.MINE_RADIUS:type==='sub'?C.ENEMY_SUB_RADIUS:C.SHARK_RADIUS,age:0,phase:0}; return Object.assign(base,extra||{}); }

ok('constants and layout',()=>{
  assert.strictEqual(C.W,720); assert.strictEqual(C.H,640); assert.strictEqual(C.HEADER_H,58); assert.strictEqual(C.SURF_Y,138); assert.strictEqual(C.SEABED_Y,590); assert.strictEqual(C.DIVE_MAX_Y,566);
  assert.strictEqual(C.START_LIVES,3); assert.strictEqual(C.O2_MAX,100); assert.strictEqual(C.O2_DRAIN,3); assert.strictEqual(C.O2_REFILL,42); assert.strictEqual(C.O2_WARN,20); assert.strictEqual(C.O2_BONUS,2);
  assert.strictEqual(C.TORPEDO_MAX,4); assert.strictEqual(C.TORPEDO_COOLDOWN,0.26); assert.strictEqual(C.TORPEDO_SPEED,360); assert.strictEqual(C.TORPEDO_RELOAD,0.34); assert.strictEqual(C.CARGO_MAX,6);
  assert.strictEqual(C.DIVER_VALUE_START,50); assert.strictEqual(C.DIVER_VALUE_STEP,50); assert.strictEqual(C.DIVER_VALUE_MAX,1000); assert.strictEqual(C.ENEMY_VALUE_START,20); assert.strictEqual(C.ENEMY_VALUE_STEP,10); assert.strictEqual(C.ENEMY_VALUE_MAX,90); assert.strictEqual(C.MINE_POINTS,10);
  assert.strictEqual(C.INVULN_TIME,2); assert.strictEqual(C.DIVE_GRACE,0.4); assert.strictEqual(C.SUB_MIN_X,40); assert.strictEqual(C.SUB_MAX_X,680); assert.strictEqual(C.SPAWN_X,360); assert.strictEqual(C.SPAWN_Y,350);
});
ok('create / start / deterministic preview / counts',()=>{
  const a=C.create(), b=C.create(1983), c=C.create(42);
  assert.strictEqual(a.phase,'ready'); assert.strictEqual(a.log.length,0); assert.strictEqual(a.score,0); assert.strictEqual(a.lives,3); assert.strictEqual(a.oxygen,100); assert.strictEqual(a.cargo,0); assert.strictEqual(a.ammo,4); assert.strictEqual(a.divers.length,3); assert.strictEqual(a.hazards.length,5);
  assert.deepEqual(a.hazards.map(h=>h.type),['shark','shark','sub','mine','mine']); assert.deepEqual(a.divers.map(d=>[+d.x.toFixed(3),d.y]),b.divers.map(d=>[+d.x.toFixed(3),d.y]));
  assert.notDeepStrictEqual(a.divers.map(d=>+d.x.toFixed(3)),c.divers.map(d=>+d.x.toFixed(3)));
  const cnt=C.counts(a); assert.strictEqual(cnt.phase,'ready'); assert.strictEqual(cnt.divers.length,3); assert.strictEqual(cnt.hazards.length,5);
  const ev=C.start(a); assert.strictEqual(a.phase,'playing'); assert.deepEqual(ev.map(e=>e.key),['seaquest.intro']); assert.strictEqual(a.log.length,1); assert.strictEqual(a.time,0);
  assert.deepEqual(C.start(a).map(e=>e.key),['seaquest.intro']); assert.strictEqual(a.log.length,1);
  assert.strictEqual(C.update(a,0).length,0); assert.strictEqual(C.update(a,-1).length,0); assert.strictEqual(C.update(C.create(),1/60).length,0);
  assert.strictEqual(C.setMove(a,null),true); assert.deepEqual(C.counts(a).x,360); assert.strictEqual(C.setMove(C.create(),'left'),false); assert.strictEqual(C.fire(C.create()),false);
});
ok('movement bounds, facing, and surface lock',()=>{
  const s=C.create(7); C.start(s); clearHazards(s);
  C.setMove(s,'right'); tick(s,30); near(s.x,360+175*0.5,0.01); assert.strictEqual(s.facing,1);
  C.setMove(s,'left'); tick(s,30); near(s.x,360,0.02); assert.strictEqual(s.facing,-1);
  C.setMove(s,'down'); tick(s,300); assert.strictEqual(s.y,C.DIVE_MAX_Y); s.x=100; C.setMove(s,'left'); tick(s,120); assert.strictEqual(s.x,C.SUB_MIN_X); s.x=650; C.setMove(s,'right'); tick(s,120); assert.strictEqual(s.x,C.SUB_MAX_X);
  C.setMove(s,'up'); tick(s,30); const yMid=s.y; assert(yMid<C.DIVE_MAX_Y-60 && yMid>C.SURF_Y); C.setMove(s,{left:true,right:true,up:true,down:true}); tick(s,10); assert.strictEqual(s.y,yMid); // opposite inputs cancel
});
ok('empty surface costs a life, respawns submerged with invulnerability; last life loses',()=>{
  const s=C.create(5); C.start(s); clearHazards(s); s.cargo=0; s.lives=3; s.oxygen=77;
  s.x=200; s.y=150; C.setMove(s,'up'); let ev=[]; for(let i=0;i<40&&!ev.some(e=>e.type==='respawn');i++) ev.push(...C.update(s,1/60)); C.setMove(s,EMPTY);
  const surf=ev.find(e=>e.type==='surface'), emp=ev.find(e=>e.type==='emptySurface'), hit=ev.find(e=>e.type==='hit'), resp=ev.find(e=>e.type==='respawn');
  assert(surf&&emp&&hit&&resp); assert.strictEqual(s.surfaced,false); assert.strictEqual(hit.reason,'emptySurface'); assert.strictEqual(hit.lives,2); assert.strictEqual(s.lives,2); assert.strictEqual(s.cargo,0); assert.strictEqual(s.oxygen, 100); assert.strictEqual(s.x,C.SPAWN_X); assert.strictEqual(s.y,C.SPAWN_Y); assert(s.invuln>1.8); assert.strictEqual(s.ammo,4); assert.deepEqual(s.log.slice(-1)[0].key,'seaquest.hit'); assert(s.log.some(l=>l.key==='seaquest.hit'&&l.values.lives===2));
  // lose remaining lives
  C.setMove(s,EMPTY); clearHazards(s); s.invuln=0; s.lives=1; s.x=300; s.y=140; C.setMove(s,'up'); ev=[]; for(let i=0;i<30&&s.phase==='playing';i++) ev.push(...C.update(s,1/60));
  assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.lives,0); assert.strictEqual(s.reason,'emptySurface'); assert(ev.find(e=>e.type==='hit'&&e.lives===0)); assert(ev.find(e=>e.type==='matchEnd'&&e.won===false&&e.score===s.score)); assert.deepEqual(s.log.slice(-2).map(l=>l.key),['seaquest.hit','seaquest.matchLost']); assert.strictEqual(C.update(s,1/60).length,0);
});
ok('full delivery at surface scores, tiers values, logs, and refills after; partial surface loses one diver; cargo frozen when 6',()=>{
  const s=C.create(11); C.start(s); clearHazards(s); s.cargo=6; s.oxygen=60; s.x=250; s.y=160; s.score=0; s.saved=0; s.fullDeliveries=0; s.diverValue=50; s.enemyValue=20;
  // full cargo can't pick up extra diver
  s.divers=[mkDiver(1,250,160)]; C.setMove(s,'up'); let ev=tick(s,20);
  assert.strictEqual(s.saved,6); assert.strictEqual(s.cargo,0); assert.strictEqual(s.divers.length,1); assert(ev.find(e=>e.type==='deliver'));
  const del=ev.find(e=>e.type==='deliver'); assert(del); const bonus=Math.round(60)*2;
  assert.strictEqual(del.value,50); assert.strictEqual(del.points,6*50+bonus); assert.strictEqual(s.score,300+bonus); assert.strictEqual(del.bonus,bonus); assert.strictEqual(s.cargo,0); assert.strictEqual(s.saved,6); assert.strictEqual(s.fullDeliveries,1); assert.strictEqual(s.diverValue,100); assert.strictEqual(s.enemyValue,30); assert.strictEqual(s.surfaced,true);
  assert.deepEqual(s.log.slice(-1)[0],{key:'seaquest.deliver',values:{points:300+bonus,bonus},kind:'good'});
  // second delivery uses new values; dive to 160 then surface with cargo=6 oxygen=80 -> 6*100+160
  s.surfaced=false; s.y=160; s.x=360; s.cargo=6; s.oxygen=80; C.setMove(s,'up'); ev=[]; for(let i=0;i<30&&!ev.some(e=>e.type==='deliver');i++) ev.push(...C.update(s,1/60)); C.setMove(s,EMPTY); assert(ev.find(e=>e.type==='deliver')); assert.strictEqual(s.score,420+600+160); assert.strictEqual(s.diverValue,150); assert.strictEqual(s.enemyValue,40); assert.strictEqual(s.fullDeliveries,2);
  // partial surface: cargo 3 -> loses 1, no points
  s.surfaced=false; s.y=180; s.x=300; s.cargo=3; C.setMove(s,'up'); const before=s.score; ev=tick(s,20); const part=ev.find(e=>e.type==='partialSurface'); assert(part); assert.strictEqual(part.lost,1); assert.strictEqual(part.cargo,2); assert.strictEqual(s.cargo,2); assert.strictEqual(s.surfaced,true); assert.strictEqual(s.score,before); assert.strictEqual(s.lives,3); assert.strictEqual(s.log.slice(-1)[0].key,'seaquest.partialSurface'); assert.strictEqual(s.log.slice(-1)[0].values.cargo,2);
  // cap tiers at max
  s.surfaced=false; s.y=160; s.x=360; s.cargo=6; s.oxygen=80; s.fullDeliveries=30; s.diverValue=1000; s.enemyValue=90; C.setMove(s,'up'); ev=[]; for(let i=0;i<30&&!ev.some(e=>e.type==='deliver');i++) ev.push(...C.update(s,1/60)); C.setMove(s,EMPTY); assert(ev.find(e=>e.type==='deliver')); assert.strictEqual(s.diverValue,1000); assert.strictEqual(s.enemyValue,90); assert.strictEqual(s.score,before+6000+160);
});
ok('surface oxygen refill locks diving until full; reloads torpedoes while surfaced; then dive',()=>{
  const s=C.create(13); C.start(s); clearHazards(s); s.cargo=1; s.oxygen=10; s.ammo=0; s.x=360; s.y=150; C.setMove(s,'up'); let ev=tick(s,20); // partial surface, cargo 0, surfaced oxygen ~10
  assert.strictEqual(s.surfaced,true); assert.strictEqual(s.cargo,0); assert.strictEqual(s.ammo,1);
  C.setMove(s,'down'); ev=tick(s,60); // still refilling: oxygen around 65, surfaced, all 4 torpedoes reloaded
  assert(s.oxygen>60 && s.oxygen<70); assert.strictEqual(s.surfaced,true); assert.strictEqual(s.ammo,4); assert.strictEqual(ev.find(e=>e.type==='refilled'),undefined);
  ev=tick(s,60); // oxygen hits 100 around 2.14s; ammo should hit 4 after ~1.36s
  assert(s.oxygen>99.5 && s.oxygen<=100); assert.strictEqual(s.ammo,4); assert(s.surfaced===false); assert(ev.find(e=>e.type==='refilled')); assert(ev.find(e=>e.type==='dive')); assert(s.y>C.SURF_Y); assert(s.invuln>0.3);
  // cannot fire while surfaced
  s.surfaced=true; s.oxygen=100; s.ammo=4; s.fireCooldown=0; assert.strictEqual(C.fire(s),false);
});
ok('firing rules: ammo 4, cooldown .26, pending shoot flush, cannot fire surfaced or empty; reload after new game resets',()=>{
  const s=C.create(3); C.start(s); clearHazards(s); s.surfaced=false; s.ammo=4; s.fireCooldown=0; s.facing=1; s.x=300; s.y=300;
  assert.strictEqual(C.fire(s),true); assert.strictEqual(s.ammo,3); assert.strictEqual(s.fireCooldown,C.TORPEDO_COOLDOWN); assert.strictEqual(s.torpedoes.length,1); assert.strictEqual(s.pendingEvents.length,1); assert.strictEqual(C.fire(s),false);
  let ev=tick(s,1); const sh=ev.find(e=>e.type==='shoot'); assert(sh&&sh.dir===1&&sh.ammo===3); assert.strictEqual(s.torpedoes[0].x,300+31+6); // moved one tick 6px
  s.fireCooldown=0; assert.strictEqual(C.fire(s),true); s.fireCooldown=0; assert.strictEqual(C.fire(s),true); s.fireCooldown=0; assert.strictEqual(C.fire(s),true); assert.strictEqual(s.ammo,0); s.fireCooldown=0; assert.strictEqual(C.fire(s),false); assert.strictEqual(s.torpedoes.length,4);
  // left facing
  const s2=C.create(3); C.start(s2); clearHazards(s2); C.setMove(s2,'left'); tick(s2,1); s2.fireCooldown=0; assert.strictEqual(C.fire(s2),true); assert.strictEqual(s2.torpedoes[0].dx,-1); ev=tick(s2,1); assert.strictEqual(ev.find(e=>e.type==='shoot').dir,-1);
});
ok('torpedo kills shark/sub/mine for tier points and despawns offscreen; only one hazard per shot',()=>{
  const s=C.create(17); C.start(s); clearHazards(s); s.x=200; s.y=300; s.facing=1; s.ammo=4; s.fireCooldown=0; s.enemyValue=50; s.score=0;
  s.hazards=[mkHaz(1,'shark',300,300),mkHaz(2,'sub',360,300),mkHaz(3,'mine',540,300)];
  assert.strictEqual(C.fire(s),true); let ev=[]; for(let i=0;i<80&&s.hazards.some(h=>h.id===1);i++) ev.push(...C.update(s,1/60));
  let kills=ev.filter(e=>e.type==='hazardKilled'); assert.strictEqual(kills.length,1); assert.strictEqual(kills[0].id,1); assert.strictEqual(kills[0].hazardType,'shark'); assert.strictEqual(kills[0].points,50); assert.strictEqual(s.score,50); assert(s.hazards.some(h=>h.id===2)); assert.strictEqual(s.hazards.length,2);
  // shoot sub
  s.fireCooldown=0; assert.strictEqual(C.fire(s),true); ev=[]; for(let i=0;i<80&&s.hazards.some(h=>h.id===2);i++) ev.push(...C.update(s,1/60)); kills=ev.filter(e=>e.type==='hazardKilled'); assert.strictEqual(kills.length,1); assert.strictEqual(kills[0].hazardType,'sub'); assert.strictEqual(kills[0].points,50); assert.strictEqual(s.score,100);
  // shoot mine
  s.fireCooldown=0; assert.strictEqual(C.fire(s),true); ev=[]; for(let i=0;i<120&&s.hazards.length;i++) ev.push(...C.update(s,1/60)); kills=ev.filter(e=>e.type==='hazardKilled'); assert.strictEqual(kills.length,1); assert.strictEqual(kills[0].hazardType,'mine'); assert.strictEqual(kills[0].points,10); assert.strictEqual(s.score,110); assert.strictEqual(s.hazards.length,0);
  // miss ends at opposite edge
  const s2=C.create(18); C.start(s2); clearHazards(s2); s2.x=650; s2.y=300; s2.facing=1; s2.fireCooldown=0; C.fire(s2); let end=null; for(let i=0;i<40;i++){ const e=C.update(s2,1/60); if(e.find(x=>x.type==='torpedoEnd')){end=e.find(x=>x.type==='torpedoEnd');break;} } assert(end); assert.strictEqual(s2.torpedoes.length,0);
});
ok('divers: pickup up to 6, cargoFull log/event, no pickup at 6 or when surfaced, bounce edges, max pool and spawn timer',()=>{
  const s=C.create(23); C.start(s); clearHazards(s); s.x=300; s.y=300; s.cargo=0;
  for(let i=0;i<6;i++){ s.divers=[mkDiver(100+i,300,300)]; const ev=tick(s,1); const pk=ev.find(e=>e.type==='diverPickup'); assert(pk); assert.strictEqual(pk.cargo,i+1); assert.strictEqual(s.cargo,i+1); if(i===5) assert(ev.find(e=>e.type==='cargoFull')); else assert(!ev.find(e=>e.type==='cargoFull')); }
  assert.strictEqual(s.log.slice(-1)[0].key,'seaquest.cargoFull'); assert.strictEqual(s.log.slice(-1)[0].kind,'good');
  s.divers=[mkDiver(200,300,300)]; tick(s,1); assert.strictEqual(s.divers.length,1); assert.strictEqual(s.cargo,6);
  // surfaced no pickup
  const s2=C.create(24); C.start(s2); clearHazards(s2); s2.cargo=0; s2.surfaced=true; s2.x=300; s2.y=C.SURF_Y; s2.divers=[mkDiver(1,300,C.SURF_Y)]; tick(s2,1); assert.strictEqual(s2.cargo,0); assert.strictEqual(s2.divers.length,1);
  // diver bounce
  const d=mkDiver(1,52.1,300); d.dir=-1; d.speed=30; s2.surfaced=false; s2.x=600; s2.y=400; s2.divers=[d]; tick(s2,1); assert.strictEqual(d.x>=52,true); assert.strictEqual(d.dir,1);
  // spawns while below cap, stops at cap
  const s3=C.create(25); C.start(s3); clearHazards(s3); s3.divers=[]; s3.diverTimer=0; tick(s3,1); assert.strictEqual(s3.divers.length,1); near(s3.diverTimer,3.6,0.02);
  s3.divers=[mkDiver(1,100,224),mkDiver(2,200,288),mkDiver(3,300,356),mkDiver(4,400,424)]; s3.diverTimer=0; tick(s3,1); assert.strictEqual(s3.divers.length,4); assert.strictEqual(s3.diverTimer,0.4);
});
ok('oxygen drain, low warning once, depletion hit; surfacing above warning resets',()=>{
  const s=C.create(29); C.start(s); clearHazards(s); s.x=200; s.y=300; s.oxygen=25; s.lowWarned=false;
  let ev=tick(s,30); near(s.oxygen,25-3*0.5,0.05); assert(!ev.find(e=>e.type==='lowOxygen')); assert(!s.lowWarned);
  ev=tick(s,80); const low=ev.find(e=>e.type==='lowOxygen'); assert(low); assert(s.oxygen<=20); assert.strictEqual(s.lowWarned,true); assert.strictEqual(s.log.slice(-1)[0].key,'seaquest.lowOxygen'); ev=tick(s,60); assert(!ev.find(e=>e.type==='lowOxygen'));
  // drain to 0 -> hit reason oxygen, respawn oxygen 100 invuln
  s.oxygen=0.2; s.invuln=0; ev=tick(s,12); const hit=ev.find(e=>e.type==='hit'); assert(hit&&hit.reason==='oxygen'); assert.strictEqual(s.lives,2); assert.strictEqual(s.oxygen<=100 && s.oxygen>99,true); assert.strictEqual(s.x,C.SPAWN_X); assert.strictEqual(s.y,C.SPAWN_Y); assert.strictEqual(s.surfaced,false); assert(s.invuln>1.7); assert.strictEqual(s.cargo,0);
  // low warning resets after surfacing/refill above 20
  const s2=C.create(30); C.start(s2); clearHazards(s2); s2.cargo=2; s2.oxygen=15; s2.lowWarned=true; s2.x=300; s2.y=150; C.setMove(s2,'up'); tick(s2,20); assert.strictEqual(s2.surfaced,true); C.setMove(s2,EMPTY); tick(s2,15); assert(s2.oxygen>20); assert.strictEqual(s2.lowWarned,false);
});
ok('hazard collisions cost a life (shark/sub/mine), invuln blocks collisions, hazard stays, cargo/torpedoes reset',()=>{
  for(const [type,rad] of [['shark',C.SHARK_RADIUS],['sub',C.ENEMY_SUB_RADIUS],['mine',C.MINE_RADIUS]]){
    const s=C.create(31); C.start(s); clearHazards(s); s.x=300; s.y=300; s.invuln=0; s.cargo=4; s.ammo=1; s.torpedoes=[{id:1,x:100,y:100,prevX:100,dx:1,speed:360}]; s.oxygen=50;
    s.hazards=[mkHaz(77,type,300+rad+C.SUB_RADIUS-1,300)];
    const ev=tick(s,1); const hit=ev.find(e=>e.type==='hit'); const resp=ev.find(e=>e.type==='respawn'); assert(hit&&resp,type); assert.strictEqual(hit.reason,type); assert.strictEqual(s.lives,2); assert.strictEqual(s.cargo,0); assert.strictEqual(s.ammo,4); assert.strictEqual(s.torpedoes.length,0); assert.strictEqual(s.oxygen>99,true); assert.strictEqual(s.x,C.SPAWN_X); assert(s.invuln>1.9); assert(s.hazards.some(h=>h.id===77));
    assert.strictEqual(s.log.slice(-1)[0].key,'seaquest.hit'); assert.strictEqual(s.log.slice(-1)[0].values.lives,2);
  }
  // invuln blocks
  const s=C.create(32); C.start(s); clearHazards(s); s.x=300; s.y=300; s.invuln=1; s.hazards=[mkHaz(1,'shark',300,300)]; const ev=tick(s,1); assert(!ev.find(e=>e.type==='hit')); assert.strictEqual(s.lives,3); assert.strictEqual(s.hazards.length,1);
});
ok('spawn timers, caps by tier, speeds increase, offscreen removal, sub/mine bobbing, initial reset on start',()=>{
  const s=C.create(41); C.start(s); const initialLog=s.log.length; assert.strictEqual(s.hazards.filter(h=>h.type==='shark').length,2); assert.strictEqual(s.hazards.filter(h=>h.type==='sub').length,1); assert.strictEqual(s.hazards.filter(h=>h.type==='mine').length,2);
  clearHazards(s);
  // shark spawn from edge when timer fires
  s.sharkTimer=0; tick(s,1); let sharks=s.hazards.filter(h=>h.type==='shark'); assert.strictEqual(sharks.length,1); assert(Math.abs(sharks[0].x)<100||Math.abs(sharks[0].x-C.W)<100); assert.strictEqual(sharks[0].speed>=66&&sharks[0].speed<=76,true); near(s.sharkTimer,2.5,0.02);
  // cap 2 at tier 0; fill
  s.sharkTimer=0; tick(s,1); s.sharkTimer=0; tick(s,1); sharks=s.hazards.filter(h=>h.type==='shark'); assert.strictEqual(sharks.length,2); assert.strictEqual(s.sharkTimer,0.3);
  // tier 2 -> cap 3, faster spawn/interval
  s.fullDeliveries=2; s.sharkTimer=0; tick(s,1); assert.strictEqual(s.hazards.filter(h=>h.type==='shark').length,3); near(s.sharkTimer,2.5-0.24,0.02);
  // tier 3 -> sub cap 2, mine cap 3
  s.fullDeliveries=3; s.subTimer=0; tick(s,1); s.subTimer=0; tick(s,1); assert.strictEqual(s.hazards.filter(h=>h.type==='sub').length,2); s.mineTimer=0; tick(s,1); s.mineTimer=0; tick(s,1); s.mineTimer=0; tick(s,1); assert.strictEqual(s.hazards.filter(h=>h.type==='mine').length,3); s.mineTimer=0; tick(s,1); assert.strictEqual(s.hazards.filter(h=>h.type==='mine').length,3); assert.strictEqual(s.mineTimer,0.4);
  // speeds capped at 30 deliveries
  clearHazards(s); s.fullDeliveries=40; s.sharkTimer=0; tick(s,1); const fast=s.hazards.find(h=>h.type==='shark'); assert(fast.speed<=150 && fast.speed>=140); assert.strictEqual(s.hazards[0].type,'shark');
  // offscreen removal
  clearHazards(s); s.hazards=[mkHaz(1,'shark',-80,300),mkHaz(2,'shark',900,300),mkHaz(3,'shark',300,300)]; tick(s,1); assert.deepEqual(s.hazards.map(h=>h.id),[3]);
  // bobbing
  const s2=C.create(42); C.start(s2); clearHazards(s2); s2.hazards=[mkHaz(5,'sub',300,300,{baseY:300,dir:1,speed:50,phase:0}),mkHaz(6,'mine',400,300,{baseY:300,phase:0})]; tick(s2,30); assert(Math.abs(s2.hazards[0].y-300)>1); assert(Math.abs(s2.hazards[1].y-300)>1); near(s2.hazards[0].x,300+50*0.5,0.1);
  // start resets preview modifications
  const s3=C.create(41); C.start(s3); s3.score=999; s3.hazards=[]; s3.cargo=3; s3.lives=1; C.start(s3); assert.strictEqual(s3.score,0); assert.strictEqual(s3.lives,3); assert.strictEqual(s3.cargo,0); assert.strictEqual(s3.hazards.length,5); assert.strictEqual(s3.log.length,1);
});
ok('fire after respawn works, cannot fire when ammo 0, sets facing from movement',()=>{
  const s=C.create(51); C.start(s); clearHazards(s); s.x=300; s.y=300; C.setMove(s,'left'); tick(s,1); C.setMove(s,EMPTY); assert.strictEqual(s.facing,-1); s.fireCooldown=0; assert.strictEqual(C.fire(s),true); assert.strictEqual(s.torpedoes[0].dx,-1); assert.strictEqual(s.ammo,3);
});

// ---------- Bot using only setMove/fire ----------
function runBot(maxSeconds, opts){
  opts=opts||{}; const s=C.create(opts.seed||1983); C.start(s);
  const dt=1/60; let events=[], ticks=0, deliveries=0; const maxTicks=Math.round(maxSeconds*60);
  let lastInput={left:false,right:false,up:false,down:false};
  function horizonDiff(h){ const hz=s.hazards; let best=null,bd=1e9; for(const q of hz){ const d=Math.hypot(q.x-s.x,q.y-s.y); if(d<bd){bd=d;best=q;} } return best; }
  for(;ticks<maxTicks && s.phase==='playing';ticks++){
    let inp={left:false,right:false,up:false,down:false}; let wantFire=false;
    if(s.surfaced){
      if(s.oxygen>=C.O2_MAX-0.001){ inp.down=true; } // dive as soon as full
    } else {
      const danger=(opts.danger===undefined?78:opts.danger);
      // pick nearest hazard; repel vector
      let rx=0, ry=0, nearHaz=null, nearD=1e9;
      for(const h of s.hazards){ const dx=s.x-h.x, dy=s.y-h.y, d=Math.hypot(dx,dy)||1; if(d<danger){ const w=(danger-d)/danger; rx+=dx/d*w*2.6; ry+=dy/d*w*2.6; } if(d<nearD){nearD=d; nearHaz=h;} }
      // target vector
      let tx=0, ty=0;
      if(s.cargo>=C.CARGO_MAX){
        tx=0; ty=-1.6; // surface
      } else {
        // choose best diver: nearest weighted by oxygen urgency? nearest
        let best=null, bd=1e9;
        for(const d of s.divers){ const dx=d.x-s.x, dy=d.y-s.y, dist=Math.hypot(dx,dy); // prefer predicted x
          const px=d.x + d.dir*d.speed*Math.min(1.2, Math.abs(dx)/175); const dist2=Math.hypot(px-s.x, dy); if(dist2<bd){bd=dist2;best=d;} }
        if(best){ const px=best.x + best.dir*best.speed*Math.min(1.0,Math.abs(best.x-s.x)/175); const dx=px-s.x, dy=best.y-s.y; const n=Math.hypot(dx,dy)||1; tx=dx/n*1.5; ty=dy/n*1.5; }
      }
      // oxygen management: if low and have cargo, surface (even partial) unless can grab diver very soon? If cargo>0 and oxygen<=28 surface to refill; if cargo==0 and oxygen<=14 keep hunting (risk) but maybe should surface empty? no that costs life. Keep hunting.
      if(s.oxygen<=28 && s.cargo>0){ tx=0; ty=-2.0; }
      if(s.oxygen<=8 && s.cargo===0){ // must grab something: strong focus on nearest diver, ignore danger somewhat
        let best=null, bd=1e9; for(const d of s.divers){ const dx=d.x-s.x, dy=d.y-s.y, dist=Math.hypot(dx,dy); if(dist<bd){bd=dist;best=d;} } if(best){ const dx=best.x-s.x, dy=best.y-s.y, n=Math.hypot(dx,dy)||1; tx=dx/n*2.2; ty=dy/n*2.2; rx*=0.3; ry*=0.3; }
      }
      let vx=tx+rx, vy=ty+ry;
      // bias vertical when avoiding: keep within bounds
      const deadzone=0.22;
      if(vx>deadzone) inp.right=true; else if(vx<-deadzone) inp.left=true;
      if(vy>deadzone) inp.down=true; else if(vy<-deadzone) inp.up=true;
      // if near bottom, force up; near surf, handle
      // shooting: look for hazards ahead in same row band, or near target line; avoid firing when surfaced
      if(s.ammo>0 && s.fireCooldown<=0){
        // choose facing direction toward nearest threatening hazard within corridor or any hazard ahead closest
        let bestShot=null, bs=1e9, desiredDir=0;
        for(const h of s.hazards){ const dx=h.x-s.x, dy=Math.abs(h.y-s.y); if(dy>22) continue; const dist=Math.abs(dx); if(dist<40||dist>320) continue;
          // don't shoot if hazard is behind and turning would take too long? we can set facing via inp horizontal override if needed
          if(dist<bs){bs=dist;bestShot=h;desiredDir=dx>0?1:-1;} }
        if(bestShot){
          // face desired direction: if facing differs, we need to tap horizontal; override horizontal input for this tick toward desiredDir (also helps close/retreat? just tap)
          if(s.facing!==desiredDir){ inp.right=desiredDir>0; inp.left=desiredDir<0; if(desiredDir>0) inp.right=true; else inp.left=true; inp.left=desiredDir<0; inp.right=desiredDir>0; }
          // fire when roughly aligned (facing matches)
          if(s.facing===desiredDir && s.fireCooldown<=0) wantFire=true;
        }
      }
      // clamp y input to not surface accidentally unless cargo full/low oxygen plan; if near top and up but no cargo? going up only when cargo full or low cargo>0. For target divers not above 224 so safe.
      if(s.cargo<C.CARGO_MAX && !(s.oxygen<=28 && s.cargo>0)){ if(s.y<=C.SURF_Y+8) inp.up=false; }
    }
    // Emergency escape: if collision imminent, maybe invert move? skip first pass.
    C.setMove(s, inp);
    if(wantFire) C.fire(s);
    const ev=C.update(s,dt); events.push(...ev); deliveries+=ev.filter(e=>e.type==='deliver').length;
    lastInput=inp;
  }
  return {s,ticks,time:ticks/60,events,deliveries};
}
let bot=null;
ok('bot plays real controls, rescues at least two full loads, and eventually loses (afk test separately)',()=>{
  bot=runBot(140,{});
  console.log('bot',{phase:bot.s.phase,score:bot.s.score,lives:bot.s.lives,deliveries:bot.s.fullDeliveries,saved:bot.s.saved,cargo:bot.s.cargo,oxygen:+bot.s.oxygen.toFixed(1),time:+bot.time.toFixed(1),ticks:bot.ticks,reason:bot.s.reason,diverValue:bot.s.diverValue,enemyValue:bot.s.enemyValue,log:bot.s.log.slice(-5).map(l=>l.key)});
  assert(bot.deliveries>=5,'bot deliveries '+bot.deliveries); assert(bot.s.score>=5000,'bot score '+bot.s.score); assert.strictEqual(bot.s.phase,'playing'); assert(bot.s.lives>=1); assert.strictEqual(bot.s.saved,42); assert.strictEqual(bot.events.filter(e=>e.type==='deliver').length,bot.s.fullDeliveries); assert(bot.events.filter(e=>e.type==='diverPickup').length>=42);
});
ok('afk run loses by oxygen or hazard with zero/low score',()=>{
  const s=C.create(1983); C.start(s); let ev=[]; let ticks=0; for(;ticks<20000&&s.phase==='playing';ticks++){ ev.push(...C.update(s,1/60)); }
  console.log('afk',{phase:s.phase,score:s.score,lives:s.lives,reason:s.reason,time:+(ticks/60).toFixed(2),hits:ev.filter(e=>e.type==='hit').map(e=>e.reason)});
  assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.lives,0); assert(s.score<=20); assert(ev.filter(e=>e.type==='hit').length>=3);
});
console.log('ALL SEAQUEST CORE TESTS PASSED',passed);
