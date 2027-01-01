/*
 * test_omega_core.js - Wild mini-game workshop core-logic test.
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

const fs=require('fs'),vm=require('vm'); const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/omega-race-core.js"),'utf8'),ctx); const C=ctx.window.OmegaRaceCore;
const assert=require('assert'); let passed=0; function ok(name,fn){ fn(); passed++; console.log('ok',name); }
const DT=1/60; function tick(s,n=1,dt=DT){ let ev=[]; for(let i=0;i<n;i++) ev=ev.concat(C.update(s,dt)); return ev; }
function near(a,b,e=1e-6){ assert(Math.abs(a-b)<=e,`${a} !~ ${b}`); }
const NONE={left:false,right:false,thrust:false};
const dummyMine=()=>({id:999,type:'mine',enemyType:'mine',angle:0,radius:C.ENEMY_RADII.mine,points:50,x:600,y:580,vx:0,vy:0,fireTimer:0,hitFlash:0});
function freeze(s){ s.enemies=[dummyMine()]; s.bullets=[]; s.enemyBullets=[]; s.player.invuln=999; s.player.fireCooldown=0; }
function resetP(s,x,y,angle,vx,vy){ Object.assign(s.player,{x,y,angle,vx:vx||0,vy:vy||0,invuln:s.player.invuln,fireCooldown:0}); }
ok('constants / waves / create / start / counts',()=>{
  assert.strictEqual(C.W,720); assert.strictEqual(C.H,640); assert.strictEqual(C.MAX_WAVE,3); assert.strictEqual(C.START_LIVES,3); assert(C.MAX_BULLETS===2&&C.MAX_BOUNCES===2&&C.WAVE_BONUS===500&&C.WIN_BONUS===1000&&C.LIFE_BONUS===300);
  assert.deepEqual(C.WAVES.map(w=>[w.droids,w.commands,w.mines]),[[4,1,1],[5,2,2],[6,2,3]]); assert.deepEqual(C.WAVES.map(w=>w.key),['Droid Patrol','Command Line','Omega Siege']); assert.deepEqual(C.POINTS,{droid:100,command:200,mine:50});
  assert(C.MINE_SPOTS.every(m=>m.x>C.ARENA.x&&m.x<C.ARENA.x+C.ARENA.w&&m.y>C.ARENA.y&&m.y<C.ARENA.y+C.ARENA.h)); assert(C.MINE_SPOTS.every(m=>m.x<C.INNER.x||m.x>C.INNER.x+C.INNER.w||m.y<C.INNER.y||m.y>C.INNER.y+C.INNER.h));
  const s=C.create(); assert.strictEqual(s.phase,'ready'); assert.strictEqual(s.enemies.length,6); assert.deepEqual(s.enemies.map(e=>e.type),['droid','droid','droid','droid','command','mine']); assert.strictEqual(s.enemies[4].points,200); assert.strictEqual(s.player.x,C.START_X); assert.strictEqual(s.player.y,C.START_Y); assert.strictEqual(s.score,0); assert.strictEqual(s.lives,3); assert.strictEqual(s.log.length,0);
  const c=C.counts(s); assert.strictEqual(c.wave,1); assert.strictEqual(c.enemies.length,6); assert.strictEqual(c.bullets.length,0);
  // enemies outside inner box and inside arena
  for(const e of s.enemies){ assert(e.x-C.ENEMY_RADII[e.type]>=C.ARENA.x&&e.x+C.ENEMY_RADII[e.type]<=C.ARENA.x+C.ARENA.w); assert(!(e.x+C.ENEMY_RADII[e.type]>C.INNER.x&&e.x-C.ENEMY_RADII[e.type]<C.INNER.x+C.INNER.w&&e.y+C.ENEMY_RADII[e.type]>C.INNER.y&&e.y-C.ENEMY_RADII[e.type]<C.INNER.y+C.INNER.h)); }
  const ev=C.start(s); assert.strictEqual(s.phase,'playing'); assert.deepEqual(ev.map(e=>e.key),['omega.intro','omega.waveStart']); assert.strictEqual(s.player.invuln,1.0); assert.strictEqual(C.setMove(C.create(),'left'),false); assert.strictEqual(C.fire(C.create()),false); assert.strictEqual(C.update(C.create(),1/60).length,0); assert.deepEqual(C.start(s).map(e=>e.key),['omega.intro','omega.waveStart']);
});
ok('rotation, thrust, drag, max speed, and setMove forms',()=>{
  const s=C.create(); C.start(s); freeze(s); resetP(s,300,500,0,0,0); C.setMove(s,'left'); tick(s,10); near(s.player.angle,-3.6*10/60,0.01); C.setMove(s,'right'); tick(s,20); near(s.player.angle,3.6*10/60,0.01); C.setMove(s,NONE); tick(s,10); assert(Math.abs(s.player.angle-3.6*10/60)<0.001);
  // thrust along +x
  resetP(s,100,130,0,0,0); C.setMove(s,{thrust:true}); tick(s,60); assert(s.player.vx>3.5&&Math.abs(s.player.vy)<0.01); assert(s.player.x>100); assert(s.thrusting===true); tick(s,60); const sp=Math.hypot(s.player.vx,s.player.vy); assert(sp<=C.MAX_SPEED+0.01&&sp>295); assert(s.player.x<C.ARENA.x+C.ARENA.w-20); C.setMove(s,NONE); const v0=Math.hypot(s.player.vx,s.player.vy); tick(s,60); const v1=Math.hypot(s.player.vx,s.player.vy); assert(v1<v0-1); assert.strictEqual(s.thrusting,false);
});
ok('outer wall and central box reflections keep player inside arena',()=>{
  const s=C.create(); C.start(s); freeze(s); s.enemies=[dummyMine()];
  // left wall
  resetP(s,C.ARENA.x+C.PLAYER_RADIUS+2,300,Math.PI,-200,0); s.player.invuln=0; tick(s,1); assert(s.player.x>=C.ARENA.x+C.PLAYER_RADIUS-0.01); assert(s.player.vx>0); near(s.player.vx,200*C.BOUNCE,2);
  // top wall
  resetP(s,150,C.ARENA.y+C.PLAYER_RADIUS+2,-Math.PI/2,0,-200); s.player.invuln=0; tick(s,1); assert(s.player.y>=C.ARENA.y+C.PLAYER_RADIUS-0.01); assert(s.player.vy>0);
  // right wall
  resetP(s,C.ARENA.x+C.ARENA.w-C.PLAYER_RADIUS-2,300,0,200,0); tick(s,1); assert(s.player.x<=C.ARENA.x+C.ARENA.w-C.PLAYER_RADIUS+0.01); assert(s.player.vx<0);
  // inner box left face
  resetP(s,C.INNER.x-C.PLAYER_RADIUS-2,C.INNER.y+50,0,200,0); tick(s,1); assert(s.player.x<=C.INNER.x-C.PLAYER_RADIUS+0.01); assert(s.player.vx<0); assert(s.player.vx<0);
  // inner box top face
  resetP(s,C.INNER.x+50,C.INNER.y-C.PLAYER_RADIUS-2,Math.PI/2,0,200); tick(s,1); assert(s.player.y<=C.INNER.y-C.PLAYER_RADIUS+0.01); assert(s.player.vy<0);
});
ok('fire limits, cooldown, pending events, bullet bounce/expiry, and inner-box deflection',()=>{
  const s=C.create(); C.start(s); freeze(s); resetP(s,150,300,0,0,0); assert.strictEqual(C.fire(s),true); assert.strictEqual(s.bullets.length,1); assert.strictEqual(s.player.fireCooldown,C.FIRE_COOLDOWN); assert.strictEqual(s.pendingEvents.length,1); assert.strictEqual(C.fire(s),false);
  let ev=tick(s,1); const sh=ev.find(e=>e.type==='shoot'); assert(sh); near(s.bullets[0].x,150+15+560/60,0.2);
  s.player.fireCooldown=0; assert.strictEqual(C.fire(s),true); assert.strictEqual(s.player.fireCooldown,C.FIRE_COOLDOWN); s.player.fireCooldown=0; assert.strictEqual(C.fire(s),false); assert.strictEqual(s.bullets.length,2);
  // wall bounce increments bounces; expires after > MAX_BOUNCES with bulletEnd
  resetP(s,600,120,0,0,0); s.bullets=[]; s.player.fireCooldown=0; C.fire(s); // heading right toward right wall
  let bouncesSeen=0, ended=false, ev2=[]; for(let i=0;i<200;i++){ const e=C.update(s,1/60); ev2.push(...e); if(e.find(x=>x.type==='bulletEnd')){ ended=true; break; } const b=s.bullets[0]; if(b) bouncesSeen=Math.max(bouncesSeen,b.bounces); } assert(ended); assert(bouncesSeen>=1); assert(s.bullets.length<=2);
  // inner box bounce: bullet heading right from left of box at y=330
  resetP(s,200,330,0,0,0); s.bullets=[]; s.player.fireCooldown=0; C.fire(s); let hitInner=false; for(let i=0;i<30;i++){ C.update(s,1/60); const b=s.bullets[0]; if(b){ assert(!(b.x>C.INNER.x&&b.x<C.INNER.x+C.INNER.w&&b.y>C.INNER.y&&b.y<C.INNER.y+C.INNER.h)); if(b.bounces>=1){ hitInner=true; break; } } } assert(hitInner);
  // bullet life expiry with no walls: place in middle of top corridor? easier manually set life .01
  const s2=C.create(); C.start(s2); freeze(s2); resetP(s2,150,300,0,0,0); C.fire(s2); s2.bullets[0].life=0.01; ev=tick(s2,2); assert(ev.find(e=>e.type==='bulletEnd')); assert.strictEqual(s2.bullets.length,0);
});
ok('killing droid/command/mine scores 100/200/50 and removes enemy; wave clear loads wave 2 with +500',()=>{
  const s=C.create(); C.start(s); freeze(s); s.def=Object.assign({},s.def,{orbitSpeed:0});
  // droid at orbit angle 0 -> (612,340)
  s.enemies=[{id:1,type:'droid',enemyType:'droid',angle:0,radius:16,points:100,x:C.CX+C.ORBIT_RX,y:C.CY,vx:0,vy:0,fireTimer:0,hitFlash:0},dummyMine()]; resetP(s,500,340,0,0,0); s.player.fireCooldown=0; C.fire(s); let ev=[]; for(let i=0;i<80&&s.enemies.some(e=>e.id===1);i++) ev.push(...C.update(s,1/60)); const k=ev.find(e=>e.type==='enemyKilled'&&e.id===1); assert(k); assert.strictEqual(k.points,100); assert.strictEqual(k.enemyType,'droid'); assert.strictEqual(s.score,100); assert.strictEqual(s.bullets.length,0);
  // command at angle PI -> (108,340)
  s.enemies=[{id:2,type:'command',enemyType:'command',angle:Math.PI,radius:18,points:200,x:C.CX-C.ORBIT_RX,y:C.CY,vx:0,vy:0,fireTimer:999,hitFlash:0},dummyMine()]; resetP(s,220,340,Math.PI,0,0); s.player.fireCooldown=0; C.fire(s); ev=[]; for(let i=0;i<80&&s.enemies.some(e=>e.id===2);i++) ev.push(...C.update(s,1/60)); assert(ev.find(e=>e.type==='enemyKilled'&&e.id===2&&e.points===200)); assert.strictEqual(s.score,300);
  // mine at (330,300); clearing last enemy triggers wave 2
  s.enemies=[{id:3,type:'mine',enemyType:'mine',angle:0,radius:13,points:50,x:180,y:235,vx:0,vy:0,fireTimer:0,hitFlash:0}]; resetP(s,80,235,0,0,0); s.player.fireCooldown=0; C.fire(s); ev=[]; for(let i=0;i<80&&s.wave===1;i++) ev.push(...C.update(s,1/60)); assert(ev.find(e=>e.type==='enemyKilled'&&e.id===3&&e.points===50)); assert(ev.find(e=>e.type==='waveClear'&&e.wave===1&&e.bonus===500&&e.nextWave===2)); assert.strictEqual(s.wave,2); assert.strictEqual(s.name,'Command Line'); assert.strictEqual(s.score,300+50+500); assert.strictEqual(s.enemies.length,9); assert.strictEqual(s.enemies.filter(e=>e.type==='mine').length,2); assert.strictEqual(s.player.x,C.START_X); assert(s.player.invuln>0.8); assert.deepEqual(s.log.slice(-2).map(l=>l.key),['omega.waveClear','omega.waveStart']);
});
ok('command ships fire aimed bullets on timers; enemy bullets vanish on inner box/walls and hit player',()=>{
  const s=C.create(); C.start(s); freeze(s); s.player.x=400; s.player.y=560; s.player.invuln=0; s.enemies=[dummyMine(),{id:7,type:'command',enemyType:'command',angle:0,radius:18,points:200,x:C.CX+C.ORBIT_RX,y:C.CY,vx:0,vy:0,fireTimer:0.01,hitFlash:0}]; s.def=Object.assign({},s.def,{orbitSpeed:0}); let ev=tick(s,2); const es=ev.find(e=>e.type==='enemyShoot'&&e.ownerId===7); assert(es); assert.strictEqual(s.enemyBullets.length,1); const b=s.enemyBullets[0]; const dx=400-(C.CX+C.ORBIT_RX),dy=560-C.CY,len=Math.hypot(dx,dy); near(b.vx,dx/len*s.def.enemyBulletSpeed,0.02); near(b.vy,dy/len*s.def.enemyBulletSpeed,0.02); assert(s.enemies[1].fireTimer>1.5);
  // bullet removed on inner box: fire manually toward box
  s.enemyBullets=[{id:5,x:C.INNER.x-0.5,y:C.INNER.y+50,vx:100,vy:0,life:4,radius:5}]; tick(s,1); assert.strictEqual(s.enemyBullets.length,0);
  // bullet removed on outer wall
  s.enemyBullets=[{id:6,x:C.ARENA.x+2,y:120,vx:-100,vy:0,life:4,radius:5}]; tick(s,2); assert.strictEqual(s.enemyBullets.length,0);
  // bullet hits player
  s.player.invuln=0; s.lives=3; s.enemyBullets=[{id:8,x:s.player.x,y:s.player.y,vx:0,vy:0,life:4,radius:5}]; ev=tick(s,1); const hit=ev.find(e=>e.type==='hit'), resp=ev.find(e=>e.type==='respawn'); assert(hit&&resp); assert.strictEqual(hit.reason,'shot'); assert.strictEqual(s.lives,2); assert.strictEqual(s.player.x,C.START_X); assert.strictEqual(s.player.y,C.START_Y); assert(s.player.invuln>1.8); assert.strictEqual(s.enemyBullets.length,0);
});
ok('player collisions with enemy cost a life, invulnerability blocks, respawn resets; last life loses',()=>{
  const s=C.create(); C.start(s); freeze(s); s.player.x=420; s.player.y=540; s.player.invuln=0; s.lives=3; s.score=40; const mine={id:11,type:'mine',enemyType:'mine',angle:0,radius:13,points:50,x:420,y:540,vx:0,vy:0,fireTimer:0,hitFlash:0}; s.enemies=[mine,dummyMine()]; let ev=tick(s,1); const hit=ev.find(e=>e.type==='hit'); assert(hit); assert.strictEqual(hit.reason,'mine'); assert.strictEqual(s.lives,2); assert.strictEqual(s.player.x,C.START_X); assert(s.player.invuln>1.9); assert.strictEqual(s.score,40); assert.strictEqual(s.log.slice(-1)[0].key,'omega.hit');
  // invuln blocks if enemy moved/player at same position
  s.player.x=420; s.player.y=540; ev=tick(s,1); assert(!ev.find(e=>e.type==='hit')); assert.strictEqual(s.lives,2);
  // last life: two hits
  s.player.invuln=0; s.lives=1; s.player.x=420; s.player.y=540; ev=tick(s,1); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.lives,0); assert.strictEqual(s.reason,'mine'); assert(ev.find(e=>e.type==='matchEnd'&&e.won===false&&e.reason==='mine')); assert.deepEqual(s.log.slice(-2).map(l=>l.key),['omega.hit','omega.matchLost']); assert.strictEqual(C.update(s,1/60).length,0);
});
ok('final wave clear win bonus and logs (controlled)',()=>{
  const s=C.create(); C.start(s); freeze(s); s.enemies=[]; tick(s,1); assert.strictEqual(s.wave,2); s.enemies=[]; tick(s,1); assert.strictEqual(s.wave,3); s.score=2000; s.lives=2; s.player.invuln=0; s.enemies=[]; s.dive=undefined; const ev=tick(s,1); assert.strictEqual(s.phase,'won'); assert.strictEqual(s.won,true); assert.strictEqual(s.reason,'clear'); assert.strictEqual(s.score,2000+500+1000+2*300); const me=ev.find(e=>e.type==='matchEnd'); assert(me&&me.won===true&&me.bonus===1600); assert.deepEqual(s.log.slice(-2).map(l=>l.key),['omega.waveClear','omega.matchWon']);
});
ok('orbit movement: enemies follow elliptical track outside box, reverse no, commands count; counts lookups',()=>{
  const s=C.create(); C.start(s); s.player.invuln=999; tick(s,180); for(const e of s.enemies){ if(e.type==='mine') continue; const x=e.x-C.CX,y=e.y-C.CY; near((x/C.ORBIT_RX)**2+(y/C.ORBIT_RY)**2,1,0.01); assert(!(e.x>C.INNER.x&&e.x<C.INNER.x+C.INNER.w&&e.y>C.INNER.y&&e.y<C.INNER.y+C.INNER.h)); } assert(s.enemies.filter(e=>e.type==='command').length===1);
});

// Assisted aiming bot using setMove + fire (invuln held so aiming/navigation and wave progression are tested apart from damage rules)
function angleDiff(a,b){ let d=a-b; while(d>Math.PI) d-=Math.PI*2; while(d<-Math.PI) d+=Math.PI*2; return d; }
function runBot(maxTicks=40000){ const s=C.create(); C.start(s); let ticks=0, events=[]; for(;ticks<maxTicks&&s.phase==='playing';ticks++){ s.player.invuln=999; const p=s.player; let target=null, bd=1e9; for(const e of s.enemies){ const d=Math.hypot(e.x-p.x,e.y-p.y); if(d<bd){ bd=d; target=e; } }
    let inp={left:false,right:false,thrust:false}; if(target){ const tf=bd/C.BULLET_SPEED; const tx=target.x + (target.type==='mine'?0:target.vx*tf*0.9); const ty=target.y + (target.type==='mine'?0:target.vy*tf*0.9); const want=Math.atan2(ty-p.y, tx-p.x); const diff=angleDiff(want,p.angle); if(diff>0.05) inp.right=true; else if(diff<-0.05) inp.left=true; // thrust if far and roughly aligned
      if(bd>210 && Math.abs(diff)<0.5) inp.thrust=true; else if(bd<130 && Math.abs(diff)>2.2) inp.thrust=true; // back away if target behind and close
      C.setMove(s,inp); if(Math.abs(diff)<=0.085 && s.bullets.length<C.MAX_BULLETS && s.player.fireCooldown<=0) C.fire(s); }
    events.push(...C.update(s,1/60)); } return {s,ticks,events}; }
let bot=null;
ok('assisted aiming bot clears all three racks with real rotate/thrust/fire controls',()=>{ bot=runBot(50000); console.log('bot',{phase:bot.s.phase,wave:bot.s.wave,score:bot.s.score,lives:bot.s.lives,ticks:bot.ticks,time:+(bot.ticks/60).toFixed(1),log:bot.s.log.map(l=>l.key).slice(-5)}); assert.strictEqual(bot.s.phase,'won'); assert.strictEqual(bot.s.wave,3); assert.strictEqual(bot.s.score,6200); assert.strictEqual(bot.s.lives,3); assert.strictEqual(bot.events.filter(e=>e.type==='enemyKilled'&&e.enemyType==='droid').length,15); assert.strictEqual(bot.events.filter(e=>e.type==='enemyKilled'&&e.enemyType==='command').length,5); assert.strictEqual(bot.events.filter(e=>e.type==='enemyKilled'&&e.enemyType==='mine').length,6); assert.strictEqual(bot.events.filter(e=>e.type==='waveClear').length,3); });
ok('idle ship is destroyed by enemy bullets/collisions and loses',()=>{ const s=C.create(); C.start(s); let ticks=0,hits=0; for(;ticks<30000&&s.phase==='playing';ticks++){ const ev=C.update(s,1/60); hits+=ev.filter(e=>e.type==='hit').length; } console.log('idle',{phase:s.phase,lives:s.lives,score:s.score,ticks,time:+(ticks/60).toFixed(1),hits,wave:s.wave,log:s.log.slice(-3).map(l=>l.key)}); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.lives,0); assert(hits>=3); assert.strictEqual(s.score,0); });
console.log('ALL OMEGA RACE CORE TESTS PASSED',passed); bot=bot;
