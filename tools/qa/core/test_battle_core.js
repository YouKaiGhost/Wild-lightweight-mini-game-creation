/*
 * test_battle_core.js - Wild mini-game workshop core-logic test.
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

const fs=require('fs'),vm=require('vm'); const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/battle-core.js"),'utf8'),ctx); const C=ctx.window.BattleCore;
const assert=(c,m)=>{ if(!c) throw new Error(m||'assert'); }; const DT=1/60;
// ---------- constants & maps ----------
assert(C.W===720 && C.H===640 && C.HEADER_H===58 && C.COLS===15 && C.ROWS===15 && C.CELL===36 && C.GRID_X===90 && C.GRID_Y===78 && C.TANK_HALF===13 && C.PLAYER_SPEED===108 && C.START_LIVES===3 && C.MAX_LIVES===5 && C.RESPAWN_INVULN===2.0 && C.SPAWN_PROTECT===1.05 && C.MAX_ACTIVE_ENEMIES===3 && C.SPAWN_EVERY===1.35 && C.SHIELD_TIME===8 && C.FREEZE_TIME===6 && C.SHOVEL_TIME===12 && C.STAGE_BONUS===500 && C.POWERUP_POINTS===200 && C.WIN_BONUS===1000 && C.LIFE_BONUS===300 && C.MAX_STAGE===3);
assert(C.cellCX(0)===108 && C.cellCY(0)===96 && C.cellCX(14)===612 && C.cellCY(14)===600);
assert(C.BASE.c===7 && C.BASE.r===14 && C.PLAYER_SPAWN.c===4 && C.PLAYER_SPAWN.r===13 && C.SPAWNS.length===3 && C.RING.length===5 && C.POWERUPS.join(',')==='star,shield,grenade,shovel,clock,tank');
assert(Object.keys(C.ENEMY_TYPES).join(',')==='basic,fast,power,armor'); assert(['basic','fast','power','armor'].every(k=>C.ENEMY_TYPES[k].hp>=1 && C.ENEMY_TYPES[k].speed>0 && C.ENEMY_TYPES[k].points>0));
assert(C.STAGES.map(s=>s.queue.length).join(',')==='8,10,12');
const ringSet=new Set(C.RING.map(q=>q.c+','+q.r));
C.STAGES.forEach((st,i)=>{ assert(st.id===i+1 && st.map.length===C.ROWS && st.map.every(r=>r.length===C.COLS), 'map size '+(i+1)); assert(C.SPAWNS.every(sp=>st.map[sp.r][sp.c]==='.'), 'spawn open '+(i+1)); assert(st.map[C.PLAYER_SPAWN.r-1][C.PLAYER_SPAWN.c]==='.' && st.map[C.PLAYER_SPAWN.r][C.PLAYER_SPAWN.c]==='.', 'player spawn open '+(i+1)); assert(st.map[14][7]==='E' && st.map[13].slice(6,9)==='BBB' && st.map[14][6]==='B' && st.map[14][8]==='B', 'base ring in map '+(i+1)); assert(st.queue.every(t=>C.ENEMY_TYPES[t]), 'queue types'); });
// ---------- create / start / counts ----------
let s=C.create(9); assert(s.phase==='ready' && s.stage===1 && s.score===0 && s.lives===3 && s.won===false && s.enemies.length===0 && s.bullets.length===0 && s.powerups.length===0 && s.log.length===0 && s.player.x===C.cellCX(4) && s.player.y===C.cellCY(13) && s.player.dir==='up' && s.player.invuln===0 && s.base.alive===true);
assert(s.tiles[13][7]==='H' && s.tiles[13][6]==='H' && s.tiles[13][8]==='H' && s.tiles[14][6]==='H' && s.tiles[14][8]==='H' && s.tiles[14][7]==='.' && s.hardHp[13][7]===2 && s.hardHp[14][6]===2 && ringSet.size===5);
assert(C.setMove(s,'up')===false && C.fire(s)===false);
const logs=C.start(s); assert(s.phase==='playing' && logs.length===2 && logs[0].key==='battle.intro' && logs[1].key==='battle.stageStart' && logs[1].values.stage===1 && logs[1].values.enemies===8 && s.log[0].values!==logs[0].values && s.player.invuln===1.0 && s.spawnTimer===0.95 && s.spawnedCount===0 && s.score===0 && s.lives===3);
const copy=C.counts(s); copy.tiles[1][2]='.'; copy.hardHp[13][7]=0; copy.player.x=1; copy.enemies.push({}); copy.base.alive=false; copy.log[0].key='x'; copy.log[0].values.a=1;
assert(s.tiles[1][2]==='B' && s.hardHp[13][7]===2 && s.player.x===C.cellCX(4) && s.enemies.length===0 && s.base.alive===true && s.log[0].key==='battle.intro' && s.log[0].values.a===undefined, 'counts deep copy');
assert(C.setMove(s,'diagonal')===false && C.setMove(s,'left')===true && s.moveDir==='left' && C.setMove(s,null)===true && s.moveDir===null);
function tick(s,n=1){ let ev=[]; for(let i=0;i<n && s.phase==='playing';i++) ev=ev.concat(C.update(s,DT)); return ev; }
function until(s,cond,max=2000){ const ev=[]; let n=0; while(s.phase==='playing' && !cond(s) && n<max){ ev.push(...C.update(s,DT)); n++; } return ev; }
function quiet(){ const st=C.create(); C.start(st); st.spawnTimer=999; st.enemies=[]; st.bullets=[]; st.player.invuln=0; return st; }
function enemy(id,c,r,over){ return Object.assign({id,type:'basic',x:C.cellCX(c),y:C.cellCY(r),dir:'down',speed:0,hp:1,maxHp:1,points:100,fireEvery:99,bulletSpeed:180,fireCooldown:999,aiTimer:999,aiTicks:0,spawnProtect:0,hitFlash:0,bonus:false,state:'active'},over||{}); }
function place(st,c,r,dir){ st.player.x=C.cellCX(c); st.player.y=C.cellCY(r); if(dir) st.player.dir=dir; st.player.invuln=0; st.moveDir=null; }
// ---------- player movement: snapping, walls, bounds ----------
s=quiet(); C.setMove(s,'up'); tick(s,10); C.setMove(s,'left'); const xBefore=s.player.x; tick(s,1); assert(s.player.y===C.cellCY(13) && s.player.x<xBefore && s.player.dir==='left', 'turn snaps to lane centre '+JSON.stringify(s.player));
s=quiet(); C.setMove(s,'right'); tick(s,10); C.setMove(s,'up'); tick(s,1); assert(s.player.x===C.cellCX(5) && s.player.dir==='up', 'vertical turn snaps column '+JSON.stringify(s.player)); assert(s.player.y<C.cellCY(13) && s.player.y>C.cellCY(13)-4, 'moves up after snapping');
s=quiet(); place(s,4,12,'left'); C.setMove(s,'left'); tick(s,80); C.setMove(s,null); const brickEdge=C.GRID_X+2*C.CELL+C.CELL; // right edge of col2
assert(Math.abs(s.player.x-(brickEdge+C.TANK_HALF))<2 && s.player.y===C.cellCY(12) && s.tiles[12][2]==='B', 'brick blocks tank '+s.player.x+' edge '+brickEdge);
s=quiet(); place(s,7,4,'right'); C.setMove(s,'right'); tick(s,400); C.setMove(s,null); assert(s.player.x>614 && s.player.x<=C.GRID_X+C.COLS*C.CELL-1-C.TANK_HALF+2, 'right boundary stops '+s.player.x);
// base cell blocks the player tank
s=quiet(); place(s,7,13,'down'); // set directly above base cell? tile (7,13) is H ring; place at (7,12) moving down is blocked by ring; destroy ring first
s.tiles[13][7]='.'; s.hardHp[13][7]=0; place(s,7,12,'down'); C.setMove(s,'down'); tick(s,40); C.setMove(s,null); assert(s.player.y < C.cellCY(14)-10 && s.player.y > C.cellCY(12), 'base cell blocks player '+s.player.y);
// ---------- fire, brick, steel, H ring, bullet clash ----------
s=quiet(); place(s,7,7,'up'); assert(C.fire(s)===true); let ev=tick(s,1); assert(ev.some(e=>e.type==='shoot' && e.owner==='player' && e.dir==='up') && s.bullets.length===1 && s.bullets[0].speed===420 && s.bullets[0].owner==='player', 'player shot spawns'); assert(C.fire(s)===false, 'bullet limit 1 at star 0'); assert(Math.abs(s.player.fireCooldown-(0.42-DT))<1e-9, 'fire cooldown '+s.player.fireCooldown);
ev=until(s,()=>s.tiles[5][7]==='.',200); const bb=ev.find(e=>e.type==='brickBreak'); assert(bb && bb.c===7 && bb.r===5 && bb.owner==='player' && s.bullets.length===0 && s.score===0, 'player bullet breaks brick, no score '+JSON.stringify(bb));
s=quiet(); place(s,5,5,'up'); C.fire(s); ev=tick(s,15); assert(ev.some(e=>e.type==='spark') && s.tiles[3][5]==='S' && s.bullets.length===0, 'steel 5,3 stops star0 bullet '+JSON.stringify({b:s.bullets,ev:ev.map(e=>e.type)}));
s=quiet(); place(s,5,5,'up'); s.player.starLevel=1; assert(C.fire(s)===true && s.player.fireCooldown===0.31 && s.bullets[0].speed===510); s.player.fireCooldown=0; assert(C.fire(s)===true && s.bullets.length===2, 'star1 allows two bullets'); s.player.fireCooldown=0; assert(C.fire(s)===false, 'star1 max two bullets'); ev=tick(s,5); assert(ev.some(e=>e.type==='spark') && s.tiles[3][5]==='S', 'star1 still cannot break steel');
s=quiet(); place(s,5,5,'up'); s.player.starLevel=2; assert(C.fire(s)===true && s.player.fireCooldown===0.25 && s.bullets[0].speed===560); ev=until(s,()=>s.tiles[3][5]==='.',120); assert(ev.some(e=>e.type==='steelBreak' && e.c===5 && e.r===3), 'star2 breaks steel'); assert(s.player.starLevel===2);
// base ring hard bricks take two hits, then bullets are absorbed by eagle
s=quiet(); place(s,7,12,'down'); C.fire(s); ev=tick(s,2); let bh=ev.find(e=>e.type==='brickHit'); assert(bh && bh.c===7 && bh.r===13 && bh.hp===1 && bh.baseWall===true && s.tiles[13][7]==='H' && s.score===0, 'ring brick first hit '+JSON.stringify(bh));
C.setMove(s,null); s.player.fireCooldown=0; C.fire(s); ev=tick(s,2); let br=ev.find(e=>e.type==='brickBreak'); assert(br && br.c===7 && br.r===13 && br.baseWall===true && s.tiles[13][7]==='.' && s.base.alive===true && s.phase==='playing', 'ring brick second hit breaks');
s.player.fireCooldown=0; C.fire(s); ev=tick(s,10); assert(s.phase==='playing' && s.base.alive===true && !ev.some(e=>e.type==='baseHit') && ev.some(e=>e.type==='spark' && e.base===true), 'eagle absorbs bullets '+JSON.stringify(ev.map(e=>e.type)));
// bullet vs bullet cancellation
s=quiet(); s.enemies=[]; s.bullets=[{id:1,owner:'player',ownerId:0,x:300,y:300,dx:1,dy:0,dir:'right',speed:120},{id:2,owner:'enemy',ownerId:1,x:340,y:300,dx:-1,dy:0,dir:'left',speed:120}]; ev=tick(s,20); assert(s.bullets.length===0 && ev.some(e=>e.type==='bulletClash'), 'bullets cancel '+JSON.stringify(ev));
// ---------- enemy spawn, bonus, active cap, AI movement ----------
s=C.create(); C.start(s); s.player.invuln=999; ev=until(s,()=>s.enemies.length>0,120); let sp=ev.find(e=>e.type==='enemySpawn'); assert(sp && sp.id===1 && sp.kind==='basic' && sp.bonus===false && sp.x===C.cellCX(2) && sp.y===C.cellCY(0) && s.spawnedCount===1 && s.enemies.length===1, 'first enemy spawn '+JSON.stringify(sp)); assert(s.enemies[0].spawnProtect>0.9 && s.enemies[0].dir==='down' && s.spawnTimer===C.SPAWN_EVERY, 'spawn state');
assert(s.enemies[0].x===C.cellCX(2) && Math.abs(s.enemies[0].y-C.cellCY(0))<4, 'spawnProtect holds position');
// bonus every 4th spawn (spawn #3, #7...)
s=quiet(); s.player.invuln=999; s.spawnedCount=2; s.spawnTimer=0; ev=tick(s,1); sp=ev.find(e=>e.type==='enemySpawn'); assert(sp && sp.bonus===true && sp.kind===s.def.queue[2] && s.spawnedCount===3 && s.enemies[0].bonus===true, 'third spawned enemy is bonus '+JSON.stringify(sp));
// max 3 active and spawn pacing
s=C.create(); C.start(s); s.player.invuln=999; let maxActive=0; for(let i=0;i<400;i++){ C.update(s,DT); maxActive=Math.max(maxActive,s.enemies.length); assert(s.enemies.length<=C.MAX_ACTIVE_ENEMIES); } assert(s.spawnedCount>=3 && s.spawnedCount<=5, 'spawn pacing '+s.spawnedCount);
// enemy AI moves toward the player when active
s=quiet(); place(s,7,9,'up'); s.player.invuln=999; s.enemies=[enemy(10,7,2,{speed:60,aiTimer:0.05,dir:'down'})]; const ey0=s.enemies[0].y; tick(s,40); assert(s.enemies.length===1 && s.enemies[0].y>ey0+10, 'enemy chases player downward '+s.enemies[0].y);
// ---------- enemy bullet hit, respawn, shield absorb, last-life loss ----------
function shotSetup(){ const st=quiet(); place(st,4,12,'up'); st.enemies=[enemy(5,4,10,{dir:'down',speed:0,fireCooldown:0,aiTimer:999,spawnProtect:0,bulletSpeed:180})]; st.player.starLevel=1; return st; }
s=shotSetup(); ev=tick(s,1); assert(ev.some(e=>e.type==='shoot' && e.owner==='enemy' && e.ownerId===5), 'enemy fires at aligned player '+JSON.stringify(ev.map(e=>e.type)));
ev=until(s,()=>s.lives===2,80); assert(s.lives===2 && s.phase==='playing' && s.player.alive===true && s.player.invuln===C.RESPAWN_INVULN && s.player.starLevel===0 && s.player.x===C.cellCX(4) && s.player.y===C.cellCY(13) && s.bullets.length===0, 'player hit respawn state '+JSON.stringify({lives:s.lives,p:s.player}));
const hitEv=ev.find(e=>e.type==='hit'); assert(hitEv && hitEv.reason==='bullet' && hitEv.lives===2 && ev.some(e=>e.type==='respawn' && e.lives===2), 'hit/respawn events');
assert(s.log.slice(-1)[0].key==='battle.hit' && s.log.slice(-1)[0].values.lives===2, 'hit log');
// invulnerable player absorbs the shot
s=shotSetup(); s.player.invuln=9; ev=tick(s,1); ev=ev.concat(until(s,()=>s.bullets.length===0,120)); assert(s.lives===3 && ev.some(e=>e.type==='spark' && e.shield===true) && !ev.some(e=>e.type==='hit'), 'invulnerability absorbs enemy bullet');
// last-life loss
s=shotSetup(); s.lives=1; s.score=250; s.log=[]; ev=until(s,()=>s.phase==='lost',120); const me=ev.find(e=>e.type==='matchEnd'); assert(s.phase==='lost' && s.lives===0 && s.reason==='bullet' && s.player.alive===false && me && me.won===false && me.score===250, 'last-life bullet loss '+JSON.stringify({phase:s.phase,me})); assert(s.log.map(e=>e.key).join(',')==='battle.hit,battle.matchLost' && s.log[0].values.lives===0 && s.log[1].values.score===250 && tick(s,3).length===0, 'loss log & freeze');
// ---------- eagle base destroyed by enemy tank ----------
s=quiet(); s.player.invuln=999; s.enemies=[enemy(8,7,13,{x:C.cellCX(7),y:C.cellCY(14)-22,dir:'down',speed:0,spawnProtect:0,aiTimer:999,state:'active'})]; s.score=320; s.lives=3; s.log=[]; s.spawnTimer=999; ev=tick(s,1); const be=ev.find(e=>e.type==='baseHit'); assert(be && be.owner==='tank' && s.phase==='lost' && s.reason==='base' && s.base.alive===false && s.lives===3 && s.score===320, 'enemy tank reaching eagle loses '+JSON.stringify({be,phase:s.phase,reason:s.reason})); assert(ev.some(e=>e.type==='matchEnd' && !e.won && e.reason==='base' && e.score===320) && s.log.map(e=>e.key).join(',')==='battle.baseLost,battle.matchLost', 'base loss events/log');
// ---------- power-ups ----------
// star (via pickup), shield, tank lives
s=quiet(); place(s,7,7,'up'); s.score=0;
for(let i=0;i<3;i++){ s.powerups.push({id:i+1,type:'star',x:s.player.x,y:s.player.y,c:7,r:7}); ev=tick(s,1); assert(ev.some(e=>e.type==='powerup' && e.kind==='star' && e.points===200), 'star pickup event '+i); }
assert(s.player.starLevel===2 && s.score===600 && s.powerups.length===0, 'star caps at 2 and pickup scores 200 each '+JSON.stringify({l:s.player.starLevel,score:s.score}));
s.player.invuln=0; s.powerups.push({id:10,type:'shield',x:s.player.x,y:s.player.y,c:7,r:7}); ev=tick(s,1); assert(s.player.invuln>=C.SHIELD_TIME-0.02 && s.score===800, 'shield sets invuln '+s.player.invuln);
s.lives=3; for(let i=0;i<4;i++){ s.powerups.push({id:20+i,type:'tank',x:s.player.x,y:s.player.y,c:7,r:7}); tick(s,1); } assert(s.lives===C.MAX_LIVES, 'tank powerup raises lives to cap '+s.lives);
// grenade clears active enemies without drops
s=quiet(); place(s,7,7,'up'); s.enemies=[enemy(1,2,2,{points:100,bonus:true}),enemy(2,4,2,{points:300,type:'power'}),enemy(3,12,2,{points:400,type:'armor',hp:3})]; s.spawnTimer=999; s.powerups.push({id:30,type:'grenade',x:s.player.x,y:s.player.y,c:7,r:7}); ev=tick(s,1); assert(s.enemies.length===0 && s.score===100+300+400+200 && s.powerups.length===0, 'grenade wipes enemies and scores kills+pickup '+s.score); assert(ev.filter(e=>e.type==='enemyKilled' && e.source==='grenade').length===3 && !ev.some(e=>e.type==='powerupDrop'), 'grenade events, no bonus drops');
// clock freezes enemies for 6s
s=quiet(); place(s,7,12,'up'); s.player.invuln=999; s.enemies=[enemy(40,7,2,{speed:60,aiTimer:0.01,fireCooldown:0,spawnProtect:0,dir:'down'})]; s.powerups.push({id:50,type:'clock',x:s.player.x,y:s.player.y,c:7,r:7}); ev=tick(s,1); assert(s.freezeTimer>C.FREEZE_TIME-0.05 && s.freezeTimer<=C.FREEZE_TIME, 'clock sets freeze '+s.freezeTimer); const fy=s.enemies[0].y; tick(s,60); assert(s.enemies[0].y===fy, 'frozen enemy does not move'); tick(s,320); assert(s.freezeTimer===0 && s.enemies.length===1 && s.enemies[0].y>fy, 'enemy resumes after freeze '+JSON.stringify({ft:s.freezeTimer,y:s.enemies[0].y,fy}));
// shovel turns ring to steel then restores hard bricks
s=quiet(); place(s,7,7,'up'); s.powerups.push({id:60,type:'shovel',x:s.player.x,y:s.player.y,c:7,r:7}); ev=tick(s,1); assert(s.shovelTimer>C.SHOVEL_TIME-0.05 && C.RING.every(q=>s.tiles[q.r][q.c]==='S'), 'shovel steels the ring'); s.tiles[6]&&null; s.tiles[13][6]='.'; s.hardHp[13][6]=0; s.spawnTimer=999; ev=tick(s,400); assert(s.shovelTimer>0 && s.tiles[13][6]==='.', 'steel ring tile destroyed during shovel stays gone for now'); ev=tick(s,340); assert(s.shovelTimer===0 && C.RING.every(q=>s.tiles[q.r][q.c]==='H' && s.hardHp[q.r][q.c]===2) && ev.some(e=>e.type==='shovelEnd'), 'shovel expiry restores hard ring '+JSON.stringify(C.RING.map(q=>s.tiles[q.r][q.c]+s.hardHp[q.r][q.c])));
// bonus enemy drop cycles: first star, second shield
s=quiet(); place(s,7,9,'up'); s.enemies=[enemy(70,7,7,{bonus:true,points:100})]; C.fire(s); ev=tick(s,25); let drop=ev.find(e=>e.type==='powerupDrop'); assert(drop && drop.kind==='star' && s.powerups.length===1 && s.powerups[0].type==='star' && s.score===100, 'first bonus drops star '+JSON.stringify(drop));
s.powerups=[]; s.enemies=[enemy(71,7,7,{bonus:true,points:100})]; place(s,7,9,'up'); s.player.fireCooldown=0; s.bullets=[]; assert(C.fire(s)===true); ev=tick(s,25); drop=ev.find(e=>e.type==='powerupDrop'); assert(drop && drop.kind==='shield' && s.powerups.length===1, 'second bonus drops shield '+JSON.stringify(drop));
// bullet vs armored enemy needs 3 hits
s=quiet(); place(s,7,8,'up'); s.enemies=[enemy(80,7,6,{type:'armor',hp:3,maxHp:3,points:400})]; ev=[]; for(let k=0;k<3 && s.enemies.length;k++){ s.player.fireCooldown=0; assert(C.fire(s)===true,'shot '+k); ev=ev.concat(tick(s,25)); } assert(s.enemies.length===0 && s.score===400 && ev.filter(e=>e.type==='enemyHit').length===2 && ev.filter(e=>e.type==='enemyKilled').length===1, 'armor enemy needs three hits '+JSON.stringify({score:s.score,eh:ev.filter(e=>e.type==='enemyHit').length,ek:ev.filter(e=>e.type==='enemyKilled').length}));
// ---------- stage clear, transition, final win ----------
s=quiet(); s.lives=3; s.score=1000; s.spawnedCount=s.def.queue.length; s.enemies=[]; s.bullets=[]; s.dropTimer=0; ev=tick(s,1); let sc=ev.find(e=>e.type==='stageClear'); assert(sc && sc.stage===1 && sc.bonus===500 && sc.nextStage===2 && s.stage===2 && s.score===1500 && s.lives===3 && s.base.alive===true && s.player.invuln>0.7 && s.spawnedCount===0 && s.enemies.length===0 && s.tiles[13][7]==='H' && s.hardHp[13][7]===2 && s.log.slice(-2).map(e=>e.key).join(',')==='battle.stageClear,battle.stageStart', 'stage1 clear -> stage2 '+JSON.stringify({sc,stage:s.stage,score:s.score,log:s.log.map(e=>e.key)})); assert(ev.some(e=>e.type==='stageStart' && e.stage===2), 'stageStart event');
s.spawnTimer=999; s.enemies=[]; s.spawnedCount=s.def.queue.length; s.score=2000; s.lives=2; ev=tick(s,1); sc=ev.find(e=>e.type==='stageClear'); let wm=ev.find(e=>e.type==='matchEnd'); assert(sc && sc.stage===2 && sc.nextStage===3 && s.stage===3 && s.score===2500, 'stage2 clear -> stage3 '+JSON.stringify({sc,score:s.score,stage:s.stage}));
s.spawnTimer=999; s.enemies=[]; s.spawnedCount=s.def.queue.length; s.score=3000; s.lives=2; s.log=[]; ev=tick(s,1); sc=ev.find(e=>e.type==='stageClear'); wm=ev.find(e=>e.type==='matchEnd'); assert(sc && sc.stage===3 && sc.bonus===500 && sc.nextStage===null && wm && wm.won===true && wm.bonus===1000+2*300 && s.phase==='won' && s.won===true && s.reason==='clear' && s.score===3000+500+1600 && s.log.map(e=>e.key).join(',')==='battle.stageClear,battle.matchWon', 'final win '+JSON.stringify({sc,wm,score:s.score,phase:s.phase})); assert(tick(s,3).length===0, 'no updates after win');
// ---------- assisted deterministic bot full run (test harness holds invulnerability so navigation/tooling can be verified; damage is covered above) ----------
function cellOf(x,y){ return [Math.floor((x-C.GRID_X)/C.CELL), Math.floor((y-C.GRID_Y)/C.CELL)]; }
function passable(st,c,r){ if(c<0||c>=C.COLS||r<0||r>=C.ROWS) return false; const ch=st.tiles[r][c]; if(ch==='B'||ch==='H'||ch==='S'||ch==='W') return false; if(c===C.BASE.c&&r===C.BASE.r) return false; return true; }
function bfs(st, sc,sr, tc,tr){ if(!passable(st,tc,tr)) return null; const key=(c,r)=>c+','+r; const q=[[sc,sr]]; const prev=new Map([[key(sc,sr),null]]); const dirs=[['up',0,-1],['down',0,1],['left',-1,0],['right',1,0]]; while(q.length){ const [c,r]=q.shift(); if(c===tc&&r===tr){ const path=[]; let k=key(c,r); while(prev.get(k)){ const pv=prev.get(k); path.unshift(pv.dir); k=pv.from; } return path; } for(const [dn,dx,dy] of dirs){ const nc=c+dx,nr=r+dy; const k=key(nc,nr); if(prev.has(k)||!passable(st,nc,nr)) continue; prev.set(k,{from:key(c,r),dir:dn}); q.push([nc,nr]); } } return null; }
function assistedBot(maxTicks){ const st=C.create(); C.start(st); const ev=[]; let tick=0, stage=1, path=null, goal='', pstage=-1, repath=0, targetId=null;
  while(st.phase==='playing' && tick<maxTicks){ const p=st.player; p.invuln=999; const [pc,pr]=cellOf(p.x,p.y); const ready=st.enemies.filter(e=>e.spawnProtect<=0); let target=null;
    if(ready.length){ target=ready.find(e=>e.id===targetId)||null; if(!target){ target=ready.slice().sort((a,b)=>{ const da=Math.min(Math.hypot(a.x-st.base.x,a.y-st.base.y), Math.hypot(a.x-p.x,a.y-p.y)+50), db=Math.min(Math.hypot(b.x-st.base.x,b.y-st.base.y), Math.hypot(b.x-p.x,b.y-p.y)+50); return da-db; })[0]; targetId=target.id; } } else targetId=null;
    let moveDir=null, doFire=false;
    if(target){ const dx=target.x-p.x, dy=target.y-p.y; const safeDown=!(Math.abs(p.x-st.base.x)<64 && p.y<st.base.y+20);
      if(Math.abs(dx)<=14 && safeDown){ moveDir=dy<0?'up':'down'; doFire=true; } else if(Math.abs(dy)<=14){ moveDir=dx<0?'left':'right'; doFire=true; } else if(Math.abs(dx)<=14 && !safeDown){ moveDir=p.x<=st.base.x?'left':'right'; }
      else { const [tc,tr]=cellOf(target.x,target.y); const gk=tc+','+tr; if(!path||goal!==gk||pstage!==st.stage||repath<=0){ path=bfs(st,pc,pr,tc,tr); goal=gk; pstage=st.stage; repath=25; } repath--; if(path&&path.length) moveDir=path[0]; else { if(Math.abs(dx)<=14){ moveDir=dy<0?'up':'down'; doFire=safeDown; } else if(Math.abs(dy)<=14){ moveDir=dx<0?'left':'right'; doFire=true; } else moveDir=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down'); } }
    } else { const tc=7,tr=12; if(pc!==tc||pr!==tr){ const gk=tc+','+tr; if(!path||goal!==gk||pstage!==st.stage||repath<=0){ path=bfs(st,pc,pr,tc,tr); goal=gk; pstage=st.stage; repath=15; } repath--; if(path&&path.length) moveDir=path[0]; } }
    if(moveDir) C.setMove(st,moveDir); else C.setMove(st,null); if(doFire) C.fire(st);
    const e=C.update(st,DT); ev.push(...e); tick++;
    if(e.some(x=>x.type==='stageClear'||x.type==='stageStart')){ path=null; goal=''; pstage=-1; targetId=null; }
  }
  return {st,ev,tick};
}
const r1=assistedBot(30000), r2=assistedBot(30000);
assert(r1.st.phase==='won' && r1.st.stage===3 && r1.st.lives===3 && r1.st.score===10500 && r1.tick===3824 && r1.st.kills===12 && r1.st.spawnedCount===12, 'assisted bot win stats '+JSON.stringify({phase:r1.st.phase,stage:r1.st.stage,lives:r1.st.lives,score:r1.st.score,tick:r1.tick,kills:r1.st.kills,spawned:r1.st.spawnedCount}));
assert(r1.ev.filter(e=>e.type==='stageClear').length===3 && r1.ev.filter(e=>e.type==='matchEnd'&&e.won&&e.bonus===1900).length===1 && r1.st.log.slice(-2).map(e=>e.key).join(',')==='battle.stageClear,battle.matchWon' && r1.st.log.slice(-1)[0].values.score===10500, 'assisted bot clear events/log '+JSON.stringify(r1.ev.filter(e=>['stageClear','matchEnd'].includes(e.type)).map(e=>[e.type,e.stage,e.score,e.bonus])));
assert(!r1.st.base.alive===false && r1.st.base.alive===true && r1.st.reason==='clear', 'base survived assisted run');
assert(r2.st.score===r1.st.score && r2.tick===r1.tick && r2.ev.length===r1.ev.length && r2.st.lives===r1.st.lives, 'assisted run deterministic');
console.log('battle core assertions passed; assisted route score',r1.st.score,'ticks',r1.tick,'total time',(r1.tick/60).toFixed(2),'lives',r1.st.lives,'stage',r1.st.stage);
