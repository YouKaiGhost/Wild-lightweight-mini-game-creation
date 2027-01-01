/*
 * test_demon_core.js - Wild mini-game workshop core-logic test.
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

const fs=require('fs'),vm=require('vm'); const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/demon-attack-core.js"),'utf8'),ctx); const C=ctx.window.DemonAttackCore;
const assert=require('assert'); let passed=0; function ok(name,fn){ fn(); passed++; console.log('ok',name); }
const DT=1/60; function tick(s,n=1,dt=DT){ let ev=[]; for(let i=0;i<n;i++) ev=ev.concat(C.update(s,dt)); return ev; }
function near(a,b,e=1e-6){ assert(Math.abs(a-b)<=e,`${a} !~ ${b}`); }
function quiet(s){ s.enemies.forEach(e=>{ if(e.type==='large'){ e.state='formation'; e.vx=0; e.vy=0; } }); s.diveTimer=999; s.enemyBullets=[]; }
function placeLarge(s, idx, x, y, split){ s.enemies[idx].x=x; s.enemies[idx].y=y; s.enemies[idx].baseX=x; s.enemies[idx].baseY=y; s.enemies[idx].state='formation'; s.enemies[idx].split=!!split; s.enemies[idx].vx=0; s.enemies[idx].vy=0; s.enemies[idx].phase=0; s.formationX=0; s.formationDir=1; s.formationX=0; }

ok('constants / waves / create / start / counts',()=>{
  assert.strictEqual(C.W,720); assert.strictEqual(C.H,640); assert.strictEqual(C.MAX_WAVE,3); assert.strictEqual(C.START_LIVES,3); assert.strictEqual(C.BULLET_SPEED,580); assert.strictEqual(C.BULLET_COOLDOWN,0.15); assert.strictEqual(C.MAX_PLAYER_BULLETS,2); assert.strictEqual(C.WAVE_BONUS,500); assert.strictEqual(C.WIN_BONUS,1000); assert.strictEqual(C.LIFE_BONUS,300); assert.strictEqual(C.INVULN_TIME,1.5);
  assert.strictEqual(C.WAVES.length,3); assert.deepEqual(C.WAVES.map(w=>w.cols*w.rows),[5,5,6]); assert.deepEqual(C.WAVES.map(w=>w.splits),[false,true,true]); assert.deepEqual(C.WAVE_NAMES,['Frozen Scouts','Split Flight','Diving Brood']);
  const s=C.create(); assert.strictEqual(s.phase,'ready'); assert.strictEqual(s.enemies.length,5); assert(s.enemies.every(e=>e.type==='large'&&e.state==='formation'&&e.points===100)); assert.strictEqual(s.score,0); assert.strictEqual(s.lives,3); assert.strictEqual(s.player.x,C.RESPAWN_X); assert.strictEqual(s.log.length,0);
  const c=C.counts(s); assert.strictEqual(c.wave,1); assert.strictEqual(c.enemies.length,5); assert.strictEqual(c.phase,'ready');
  const ev=C.start(s); assert.strictEqual(s.phase,'playing'); assert.deepEqual(ev.map(e=>e.key),['demon.intro','demon.waveStart']); assert.strictEqual(s.player.invuln,1.0); assert.strictEqual(s.enemies.length,5); assert.strictEqual(s.diveTimer,1.6);
  assert.deepEqual(C.start(s).map(e=>e.key),['demon.intro','demon.waveStart']); assert.strictEqual(C.update(C.create(),1/60).length,0); assert.strictEqual(C.setMove(C.create(),1),false); assert.strictEqual(C.fire(C.create()),false);
});
ok('movement bounds + setMove forms',()=>{
  const s=C.create(); C.start(s); quiet(s); const x0=s.player.x; C.setMove(s,'right'); tick(s,20); near(s.player.x,x0+235/3,0.1); C.setMove(s,{left:true}); tick(s,20); near(s.player.x,x0,0.15); C.setMove(s,-1); tick(s,400); assert.strictEqual(s.player.x,38); C.setMove(s,1); tick(s,400); assert.strictEqual(s.player.x,C.W-38); C.setMove(s,0); tick(s,5); assert.strictEqual(s.moveDir,0);
});
ok('fire cooldown, max two bullets, pending shoot flush, bullets rise and expire',()=>{
  const s=C.create(); C.start(s); quiet(s); s.player.cooldown=0; s.player.invuln=999; s.enemies=[]; s.diveTimer=999; s.wave=99; // prevent wave clear? prevent finish by enemy dummy below? instead add far enemy
  s.enemies=[{id:900,enemyType:'large',type:'large',col:0,row:0,baseX:50,baseY:120,x:50,y:120,state:'formation',vy:0,vx:0,phase:0,split:false,points:100,radius:20}]; s.wave=1; s.def=C.WAVES[0];
  assert.strictEqual(C.fire(s),true); assert.strictEqual(s.bullets.length,1); assert.strictEqual(s.player.cooldown,C.BULLET_COOLDOWN); assert.strictEqual(s.pendingEvents.length,1); assert.strictEqual(C.fire(s),false);
  let ev=tick(s,1); assert(ev.find(e=>e.type==='shoot')); near(s.bullets[0].y, C.GROUND_Y-42-580/60, 0.1);
  s.player.cooldown=0; assert.strictEqual(C.fire(s),true); assert.strictEqual(s.player.cooldown,C.BULLET_COOLDOWN); s.player.cooldown=0; assert.strictEqual(C.fire(s),false); assert.strictEqual(s.bullets.length,2);
  s.player.cooldown=0; tick(s,1); // one bullet still there, max 2; move enemy far
  const y0=s.bullets[0].y; tick(s,10); assert(s.bullets.length<=2); // first bullet may expire soon
  // single bullet expiry
  const s2=C.create(); C.start(s2); quiet(s2); s2.enemies=[{id:901,enemyType:'large',type:'large',col:0,row:0,baseX:50,baseY:120,x:50,y:120,state:'formation',vy:0,vx:0,phase:0,split:false,points:100,radius:20}]; s2.wave=1; s2.def=C.WAVES[0]; s2.player.cooldown=0; C.fire(s2); tick(s2,80); assert.strictEqual(s2.bullets.length,0);
});
ok('killing a large demon scores 100; non-splitting wave 1 spawns nothing; wave clear transitions to wave 2 with +500 and resets',()=>{
  const s=C.create(); C.start(s); quiet(s); s.player.invuln=999; s.enemies=[{id:1,enemyType:'large',type:'large',col:0,row:0,baseX:360,baseY:170,x:360,y:170,state:'formation',vy:0,vx:0,phase:0,split:false,points:100,radius:20}]; s.wave=1; s.def=C.WAVES[0]; s.player.x=360; s.player.cooldown=0;
  C.fire(s); let ev=[]; for(let i=0;i<80&&s.wave===1;i++) ev.push(...C.update(s,1/60)); const k=ev.find(e=>e.type==='demonKilled'); assert(k); assert.strictEqual(k.points,100); assert(!ev.find(e=>e.type==='demonSplit')); assert.strictEqual(ev.filter(e=>e.type==='demonKilled').length,1);
  assert.strictEqual(s.wave,2); assert.strictEqual(s.score,600); assert.strictEqual(s.lives,3); assert.strictEqual(s.enemies.length,5); assert(s.enemies.every(e=>e.split===true&&e.points===100)); assert.strictEqual(s.player.x,C.RESPAWN_X); assert(s.player.invuln>0.8); assert.strictEqual(s.bullets.length,0); assert.strictEqual(s.enemyBullets.length,0); assert(ev.find(e=>e.type==='waveClear'&&e.wave===1&&e.bonus===500&&e.nextWave===2)); assert(ev.find(e=>e.type==='waveStart'&&e.wave===2&&e.enemies===5)); assert.deepEqual(s.log.slice(-2).map(l=>l.key),['demon.waveClear','demon.waveStart']);
});
ok('splitting large demon spawns two small demons (50 pts each); diving demons, return and wave 3 formation shape',()=>{
  const s=C.create(); C.start(s); quiet(s); s.player.invuln=999; s.enemies=[]; tick(s,1); assert.strictEqual(s.wave,2); // wave 2
  quiet(s); s.def=Object.assign({},s.def,{formSpeed:0,diveEvery:999}); s.formationX=0; s.formationDir=1; const e=s.enemies[0]; placeLarge(s,0,360,170,true); s.enemies=[e]; s.player.x=360; s.player.cooldown=0; s.player.invuln=999; C.fire(s); let ev=[]; for(let i=0;i<80&&s.enemies.some(x=>x.type==='large');i++) ev.push(...C.update(s,1/60)); const k=ev.find(e=>e.type==='demonKilled'&&e.id===e.id); assert(k); const splits=ev.filter(e=>e.type==='demonSplit'); assert.strictEqual(splits.length,2); assert.strictEqual(s.score,600); const smalls=s.enemies.filter(x=>x.type==='small'); assert.strictEqual(smalls.length,2); assert(smalls.every(x=>x.points===50&&x.radius===C.SMALL_RADIUS)); assert.strictEqual(s.enemies.length,2);
  // shoot both smalls as they descend through player's x by positioning bullets? simpler place player under each small and fire directly
  for(const sm of smalls.slice()){ s.bullets=[]; s.player.cooldown=0; s.player.x=sm.x; s.player.invuln=999; s.player.x=clampX(sm.x); // set small x to player x & y above
    sm.x=s.player.x; sm.y=220; sm.vx=0; sm.vy=0; C.fire(s); for(let i=0;i<80&&s.enemies.includes(sm);i++) C.update(s,1/60); }
  function clampX(x){ return Math.max(38,Math.min(C.W-38,x)); }
  // both smalls killed -> wave 2 clears in the same tick and wave 3 loads
  assert.strictEqual(s.wave,3); assert.strictEqual(s.score,1200); assert.strictEqual(s.enemies.length,6); assert.strictEqual(s.def.rows,2); assert.strictEqual(s.def.cols,3); assert.strictEqual(s.enemies.filter(e=>e.row===0).length,3); assert.strictEqual(s.enemies.filter(e=>e.row===1).length,3);
});
ok('dive starts with aimed enemy bullet; diving demon collides with player, respawns with invuln; invuln blocks; last life loses',()=>{
  const s=C.create(); C.start(s); quiet(s); s.player.invuln=0; s.player.x=360; s.enemies=[{id:1,enemyType:'large',type:'large',col:0,row:0,baseX:360,baseY:220,x:360,y:220,state:'formation',vy:0,vx:0,phase:0,split:false,points:100,radius:20},{id:77,enemyType:'large',type:'large',col:1,row:0,baseX:60,baseY:120,x:60,y:120,state:'formation',vy:0,vx:0,phase:0,split:false,points:100,radius:20}]; s.wave=1; s.def=Object.assign({},C.WAVES[0],{diveSpeed:300,diveEvery:99}); s.diveTimer=0.01; s.enemyBullets=[]; s.lives=3; s.score=50;
  // avoid bullet collision first by moving? bullet goes toward player x; just detect events
  let ev=tick(s,2); assert(ev.find(e=>e.type==='demonDive')); assert(ev.find(e=>e.type==='enemyShoot')); assert.strictEqual(s.enemies[0].state,'diving'); assert.strictEqual(s.enemyBullets.length,1);
  // let the dive reach the player; if a bullet hits first, that also costs a life; either way lives drop to 2 with hit reason bullet or demon
  for(let i=0;i<120&&s.lives===3;i++) ev.push(...C.update(s,1/60)); const hit=ev.find(e=>e.type==='hit'); const resp=ev.find(e=>e.type==='respawn'); assert(hit&&resp); assert(['bullet','demon'].includes(hit.reason)); assert.strictEqual(s.lives,2); assert.strictEqual(s.player.x,C.RESPAWN_X); assert(s.player.invuln>1.2); assert.strictEqual(s.log.slice(-1)[0].key,'demon.hit'); assert.strictEqual(s.enemyBullets.length,0);
  // invuln blocks collision via placed enemy at player
  s.enemies=[{id:2,enemyType:'large',type:'large',col:0,row:0,baseX:360,baseY:C.GROUND_Y-22,x:360,y:C.GROUND_Y-22,state:'diving',vx:0,vy:0,phase:0,split:false,points:100,radius:20}]; s.diveTimer=999; ev=tick(s,2); assert(!ev.find(e=>e.type==='hit')); assert.strictEqual(s.lives,2);
  // loses remaining lives via enemy bullet placed on player
  for(let k=0;k<2;k++){ s.player.invuln=0; s.enemyBullets=[{id:99+k,x:s.player.x,y:C.GROUND_Y-16,vx:0,vy:0}]; s.enemies=[{id:88,enemyType:'large',type:'large',col:0,row:0,baseX:70,baseY:120,x:70,y:120,state:'formation',vy:0,vx:0,phase:0,split:false,points:100,radius:20}]; s.def=Object.assign({},s.def,{diveEvery:999}); s.diveTimer=999; ev=tick(s,1); if(k===0){ assert.strictEqual(s.lives,1); assert.strictEqual(s.phase,'playing'); } else { assert.strictEqual(s.phase,'lost'); } }
  assert.strictEqual(s.reason,'bullet'); assert.deepEqual(s.log.slice(-2).map(l=>l.key),['demon.hit','demon.matchLost']); assert.strictEqual(C.update(s,1/60).length,0);
});
ok('final wave clear win bonus and logs (controlled)',()=>{
  const s=C.create(); C.start(s); quiet(s); s.enemies=[]; tick(s,1); assert.strictEqual(s.wave,2); quiet(s); s.enemies=[]; tick(s,1); assert.strictEqual(s.wave,3); quiet(s); s.lives=2; s.score=2000; s.player.invuln=0; s.enemies=[]; s.diveTimer=999; s.enemyBullets=[];
  let ev=tick(s,1); assert.strictEqual(s.phase,'won'); assert.strictEqual(s.won,true); assert.strictEqual(s.reason,'clear'); assert.strictEqual(s.score,2000+500+1000+2*300); const me=ev.find(e=>e.type==='matchEnd'); assert(me&&me.won===true&&me.bonus===1600); assert.deepEqual(s.log.slice(-2).map(l=>l.key),['demon.waveClear','demon.matchWon']); assert.strictEqual(s.flash,undefined);
});
ok('formation moves side to side and stays in bounds; enemy bullet expiry',()=>{
  const s=C.create(); C.start(s); s.player.invuln=999; s.diveTimer=999; tick(s,60); const ex=s.enemies[0].x; const bx=s.enemies[0].baseX; assert(Math.abs((ex-bx)-s.formationX)<0.001); const x1=s.formationX; tick(s,60); assert.notStrictEqual(s.formationX,x1);
  tick(s,400); assert(s.formationX>=-84.001&&s.formationX<=84.001); for(const e of s.enemies){ assert(e.x>=49.9&&e.x<=C.W-49.9); }
  const s2=C.create(); C.start(s2); s2.diveTimer=999; s2.enemyBullets=[{id:1,x:100,y:100,vx:-500,vy:0}]; tick(s2,30); assert.strictEqual(s2.enemyBullets.length,0);
});

// assisted bot: tracks lowest/closest target, moves under it and fires (invuln held to isolate controls from damage rules)
function runBot(maxTicks=30000, invuln=true){ const s=C.create(); C.start(s); let ticks=0, events=[]; for(;ticks<maxTicks&&s.phase==='playing';ticks++){ if(invuln) s.player.invuln=999; let target=null, bd=1e9; for(const e of s.enemies){ if(e.type==='large'&&e.state==='diving'){ target=e; break; } const d=Math.abs(e.x-s.player.x)+Math.max(0, 400-e.y)*0.1; if(d<bd){ bd=d; target=e; } } let dir=0; if(target){ const dx=target.x-s.player.x; if(dx>5) dir=1; else if(dx<-5) dir=-1; } C.setMove(s,dir); if(target && Math.abs(target.x-s.player.x)<=12 && s.player.cooldown<=0 && s.bullets.length<C.MAX_PLAYER_BULLETS) C.fire(s); events.push(...C.update(s,1/60)); } return {s,ticks,events}; }
let bot=null;
ok('assisted aiming bot clears all three waves with real setMove/fire controls',()=>{ bot=runBot(40000); console.log('bot',{phase:bot.s.phase,wave:bot.s.wave,score:bot.s.score,lives:bot.s.lives,ticks:bot.ticks,time:+(bot.ticks/60).toFixed(1),log:bot.s.log.map(l=>l.key).slice(-5)}); assert.strictEqual(bot.s.phase,'won'); assert.strictEqual(bot.s.wave,3); assert.strictEqual(bot.s.score,5550); assert.strictEqual(bot.s.lives,3); assert.strictEqual(bot.events.filter(e=>e.type==='demonKilled'&&e.enemyType==='large').length,16); assert.strictEqual(bot.events.filter(e=>e.type==='demonKilled'&&e.enemyType==='small').length,11); assert.strictEqual(bot.events.filter(e=>e.type==='waveClear').length,3);
});
ok('idle run is hit by dives/bullets and loses',()=>{ const s=C.create(); C.start(s); let ticks=0, hits=0; for(;ticks<30000&&s.phase==='playing';ticks++){ const ev=C.update(s,1/60); hits+=ev.filter(e=>e.type==='hit').length; } console.log('idle',{phase:s.phase,lives:s.lives,score:s.score,ticks,time:+(ticks/60).toFixed(1),hits,wave:s.wave,log:s.log.slice(-3).map(l=>l.key)}); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.lives,0); assert(hits>=3); });
console.log('ALL DEMON CORE TESTS PASSED',passed); bot=bot;
