/*
 * test_hero_core.js - Wild mini-game workshop core-logic test.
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

const fs=require('fs'),vm=require('vm'); const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/hero-core.js"),'utf8'),ctx); const C=ctx.window.HeroCore;
const assert=(c,m)=>{ if(!c) throw new Error(m||'assert'); }; const DT=1/60;
// ---------- constants & map sanity ----------
assert(C.W===720 && C.H===640 && C.HEADER_H===58 && C.COLS===15 && C.ROWS===11 && C.CELL===40 && C.GRID_X===60 && C.GRID_Y===116);
assert(C.PLAYER_HALF===9 && C.PLAYER_SPEED===112 && C.BRICK_HP===3 && C.LASER_COOLDOWN===0.14 && C.LASER_POWER_COST===0.7 && C.POWER_MAX===100 && C.POWER_DRAIN===1.6 && C.TNT_START===6 && C.TNT_FUSE===1.6 && C.TNT_RADIUS===62 && C.TNT_KILL_RADIUS===76 && C.CREATURE_CONTACT===20 && C.MINER_POINTS===1000 && C.CREATURE_POINTS===50 && C.WALL_POINTS===25 && C.TNT_LEFTOVER_POINTS===50 && C.ROOM_BONUS===500 && C.WIN_BONUS===1000 && C.LIFE_BONUS===300 && C.START_LIVES===3 && C.INVULN_TIME===1.5 && C.MAX_STAGE===3 && C.STAGES.length===3);
assert(C.cellCX(0)===80 && C.cellCY(0)===136 && C.cellCX(14)===640 && C.cellCY(10)===536);
const countsByStage={B:[9,18,27],R:[5,2,2],L:[1,2,3],creatures:[1,3,3]};
C.STAGES.forEach((st,i)=>{ assert(st.id===i+1 && ['shaft','fork','vault'][i]===st.key && st.name.length>0); assert(st.map.length===C.ROWS && st.map.every(row=>row.length===C.COLS), 'map size room '+(i+1)); assert(st.map[st.start.r][st.start.c]==='.' && st.map[st.miner.r][st.miner.c]==='.' && st.map[st.exit.r][st.exit.c]==='.', 'open key cells room '+(i+1)); assert(st.creatures.length===countsByStage.creatures[i]);
  st.creatures.forEach(cr=>{ assert(cr.speed>0 && cr.min<=cr.max && (cr.axis==='h'||cr.axis==='v')); const row=Math.round(cr.r); for(let c=cr.min;c<=cr.max;c++){ const ch=st.map[row][c]; assert(ch!== '#'&&ch!=='B'&&ch!=='R'&&ch!=='L', 'creature lane blocked room '+(i+1)+' at '+c+','+row+' '+ch); } });
  let nb=0,nr=0,nl=0; st.map.forEach(row=>row.split('').forEach(ch=>{ if(ch==='B') nb++; else if(ch==='R') nr++; else if(ch==='L') nl++; })); assert(nb===countsByStage.B[i] && nr===countsByStage.R[i] && nl===countsByStage.L[i], 'tile counts room '+(i+1)+' '+[nb,nr,nl]);
});
// ---------- create / start / counts / guards ----------
let s=C.create(7); assert(s.phase==='ready' && s.stage===1 && s.score===0 && s.lives===3 && s.maxStage===3 && s.power===100 && s.tntSticks===6 && s.tnt===null && s.log.length===0 && s.miner.rescued===false && s.player.x===C.cellCX(2) && s.player.y===C.cellCY(2) && s.player.facing==='right');
assert(C.setMove(s,1,0)===false && C.setFire(s,true)===false && C.placeTnt(s)===false);
const logs=C.start(s); assert(s.phase==='playing' && logs.length===2 && logs[0].key==='heroe.intro' && logs[1].key==='heroe.stageStart' && logs[1].values.stage===1 && s.log[0].values!==logs[0].values);
const copy=C.counts(s); copy.player.x=1; copy.tiles[1][2]='#'; copy.brickHp[1][6]=0; copy.creatures[0].x=1; copy.miner.rescued=true; copy.log[0].key='x'; copy.log[0].values.a=1;
assert(s.player.x===C.cellCX(2) && s.tiles[1][2]==='.' && s.brickHp[1][6]===3 && s.creatures[0].x===120 && !s.miner.rescued && s.log[0].key==='heroe.intro' && s.log[0].values.a===undefined, 'counts deep copy');
assert(C.setMove(s,5,-3)===true && s.moveX===1 && s.moveY===-1 && s.player.facing==='right'); C.setMove(s,-1,0); assert(s.moveX===-1 && s.player.facing==='left'); C.setMove(s,0,0);
function tick(s,n=1){ let ev=[]; for(let i=0;i<n && s.phase==='playing';i++) ev=ev.concat(C.update(s,DT)); return ev; }
function until(s,cond,max=4000){ const ev=[]; let n=0; while(s.phase==='playing' && !cond(s) && n<max){ ev.push(...C.update(s,DT)); n++; } return ev; }
// ---------- movement, walls, diagonal speed, lava ----------
s=C.create(); C.start(s); s.creatures=[]; C.setMove(s,1,0); tick(s,70); C.setMove(s,0,0);
assert(Math.abs(s.player.x-(C.GRID_X+6*C.CELL-C.PLAYER_HALF))<2, 'blocked by brick wall at col6, x='+s.player.x);
s=C.create(); C.start(s); s.creatures=[]; C.setMove(s,-1,0); tick(s,90); C.setMove(s,0,0); assert(Math.abs(s.player.x-(C.GRID_X+C.CELL+C.PLAYER_HALF))<2, 'left wall stop '+s.player.x);
s=C.create(); C.start(s); s.creatures=[]; C.setMove(s,0,-1); tick(s,90); C.setMove(s,0,0); assert(Math.abs(s.player.y-(C.GRID_Y+C.CELL+C.PLAYER_HALF))<2, 'top wall row0 stops at row1 top '+s.player.y);
// diagonal normalized speed over 0.5s in open area (teleport to right chamber)
s=C.create(); C.start(s); s.creatures=[]; s.player.x=C.cellCX(9); s.player.y=C.cellCY(3); const x0=s.player.x,y0=s.player.y; C.setMove(s,1,1); tick(s,30); C.setMove(s,0,0);
const d=Math.hypot(s.player.x-x0,s.player.y-y0); assert(Math.abs(d-C.PLAYER_SPEED*0.5)<0.02, 'diagonal distance '+d);
// lava costs a life and resets; destroyed progress stays
s=C.create(); C.start(s); s.creatures=[]; s.tiles[9][5]='L'; s.tiles[8][3]='.'; s.tiles[5][1]='.'; // direct test: fly into lava at (5,9) from row8? lava cell col5 row9 is below brick wall col6; left chamber col5 row8 open
s.player.x=C.cellCX(5); s.player.y=C.cellCY(8); let ev=[]; C.setMove(s,0,1); ev=tick(s,20); C.setMove(s,0,0);
const lh=ev.find(e=>e.type==='hit'); assert(lh && lh.reason==='lava' && lh.lives===2 && s.lives===2, 'lava hit '+JSON.stringify(lh)); assert(s.player.x===C.cellCX(2) && s.player.y===C.cellCY(2) && s.player.invuln>1.0 && s.power>99 && s.tntSticks===6 && s.log.slice(-1)[0].key==='heroe.hit' && s.log.slice(-1)[0].values.lives===2, 'lava reset '+JSON.stringify({x:s.player.x,y:s.player.y,inv:s.player.invuln,power:s.power,tnt:s.tntSticks,log:s.log.slice(-2)}));
assert(ev.some(e=>e.type==='respawn'), 'respawn event');
// ---------- laser: brick cutting, rock/lava blockage, creature hit, power cost, cooldown ----------
s=C.create(); C.start(s); s.creatures=[]; s.player.x=C.GRID_X+6*C.CELL-C.PLAYER_HALF-2; s.player.y=C.cellCY(2); C.setMove(s,1,0); C.setMove(s,0,0); // facing right against brick (6,2)
const powerBefore=s.power; C.setFire(s,true); ev=until(s,()=>s.tiles[2][6]==='.',300); C.setFire(s,false);
assert(s.tiles[2][6]==='.' && s.brickHp[2][6]===0 && s.score===25, 'brick cut score '+s.score); assert(ev.filter(e=>e.type==='brickHit').length===2 && ev.filter(e=>e.type==='brickBreak').length===1 && ev.some(e=>e.type==='laser' && e.hit==='brickBreak' && e.dir===1), 'brick events '+ev.map(e=>e.type));
assert(s.power < powerBefore - 2, 'laser drains extra power '+s.power);
// laser stopped by indestructible # and diggable R (no damage), and by lava
s=C.create(); C.start(s); s.creatures=[]; s.player.x=C.cellCX(2); s.player.y=C.cellCY(4); C.setMove(s,0,1); C.setMove(s,0,0); // facing left? set right
C.setMove(s,1,0); C.setMove(s,0,0); C.setFire(s,true); tick(s,1); C.setFire(s,false); ev=[]; assert(s.tiles[5][2]==='R' && s.brickHp[5][2]===0, 'R unchanged by laser');
s=C.create(); C.start(s); s.creatures=[]; s.player.x=C.cellCX(3); s.player.y=C.cellCY(4); C.setMove(s,1,0); C.setMove(s,0,0); s.tiles[4][4]='L'; C.setFire(s,true); ev=tick(s,1); C.setFire(s,false); assert(s.tiles[4][4]==='L', 'lava blocks laser'); // not destroyed
s=C.create(); C.start(s); s.creatures=[]; s.player.x=C.GRID_X+C.CELL-14; s.player.y=C.cellCY(2); C.setMove(s,-1,0); C.setMove(s,0,0); C.setFire(s,true); ev=tick(s,1); C.setFire(s,false); const le=ev.find(e=>e.type==='laser'); assert(le && le.dir===-1 && le.hit==='wall' && le.x2<C.GRID_X+C.CELL && le.x2>C.GRID_X && le.hits[0].c===0, 'indestructible wall stops laser '+JSON.stringify(le));
// laser kills a creature in the ray and adds 50; dead creature stays gone after a hit
s=C.create(); C.start(s); s.player.x=C.cellCX(2); s.player.y=C.cellCY(7); s.player.invuln=99; const bat=s.creatures[0]; bat.x=C.cellCX(3); bat.y=C.cellCY(7); bat.dir=1; C.setMove(s,1,0); C.setMove(s,0,0); C.setFire(s,true); ev=tick(s,1); C.setFire(s,false); assert(bat.state==='gone' && s.score===50 && ev.some(e=>e.type==='creatureKO' && e.id===bat.id && e.points===50), 'laser kills creature '+JSON.stringify({bat,s:s.score,ev}));
assert(!s.log.some(e=>e.key==='heroe.creatureKO'), 'no extra log');
// continuous fire rate: in 0.5s no more than 4 shots (0.14s cooldown)
s=C.create(); C.start(s); s.creatures=[]; s.player.x=C.cellCX(9); s.player.y=C.cellCY(3); s.player.invuln=99; C.setMove(s,1,0); C.setMove(s,0,0); C.setFire(s,true); ev=tick(s,30); C.setFire(s,39); assert(ev.filter(e=>e.type==='laser').length===4, 'laser shots in 0.5s = '+ev.filter(e=>e.type==='laser').length);
// ---------- TNT: place limits, blast walls + creatures, safe distance, self-damage reset & refill ----------
s=C.create(); C.start(s); s.creatures=[]; s.player.x=C.cellCX(2); s.player.y=C.cellCY(4); const pe=C.placeTnt(s);
assert(pe && pe.type==='tntPlace' && pe.left===5 && s.tntSticks===5 && s.tnt && s.tnt.x===s.player.x && s.tnt.y===s.player.y && s.tnt.fuse===1.6, 'TNT placed '+JSON.stringify(pe)); assert(C.placeTnt(s)===false, 'only one active TNT'); assert(s.tntSticks===5);
C.setMove(s,0,-1); ev=until(s,()=>s.tnt===null && ev.length>0,200); C.setMove(s,0,0);
const te=ev.find(e=>e.type==='tntExplode'); assert(te && te.destroyed.length===3 && te.destroyed.every(d=>d.r===5 && d.type==='R') && te.points===75 && s.score===75 && s.lives===3, 'TNT destroys 3 rocks, safe at 80px '+JSON.stringify(te));
assert(s.tiles[5][1]==='.' && s.tiles[5][2]==='.' && s.tiles[5][3]==='.' && s.tiles[5][4]==='R' && s.tiles[5][6]==='B', 'TNT radius exact tiles');
// TNT destroys creature in kill radius (and adds 50)
s=C.create(); C.start(s); s.player.x=C.cellCX(2); s.player.y=C.cellCY(4); s.creatures[0].x=s.player.x+50; s.creatures[0].y=s.player.y; s.player.invuln=99; C.placeTnt(s); C.setMove(s,0,-1); ev=until(s,()=>s.tnt===null,200); C.setMove(s,0,0); const te2=ev.find(e=>e.type==='tntExplode'); assert(te2.creaturesHit.length===1 && te2.points===125 && s.creatures[0].state==='gone' && s.score===125, 'TNT kills creature '+JSON.stringify(te2));
// self-damage by own TNT: costs a life, resets, refills TNT, keeps destroyed walls and score
s=C.create(); C.start(s); s.creatures=[]; s.player.x=C.cellCX(2); s.player.y=C.cellCY(4); C.placeTnt(s); ev=until(s,()=>s.tnt===null,200);
const th=ev.find(e=>e.type==='hit'); assert(th && th.reason==='tnt' && s.lives===2 && s.score===75 && s.tntSticks===6 && s.tiles[5][2]==='.' && s.player.x===C.cellCX(2) && s.player.y===C.cellCY(2) && s.player.invuln>1.4 && s.power>99.5, 'own TNT hit resets and refills '+JSON.stringify({th,lives:s.lives,score:s.score,tnt:s.tntSticks}));
assert(s.log.slice(-1)[0].key==='heroe.hit' && s.log.slice(-1)[0].values.lives===2, 'TNT hit log');
// TNT with 0 sticks rejected
s=C.create(); C.start(s); s.creatures=[]; s.tntSticks=0; assert(C.placeTnt(s)===false && s.tnt===null); s.tntSticks=3; C.placeTnt(s); s.tnt=null; s.tntSticks=0; assert(C.placeTnt(s)===false);
// ---------- creatures patrol + contact hit, invulnerability, last-life loss ----------
s=C.create(); C.start(s); s.player.x=C.cellCX(9); s.player.y=C.cellCY(3); s.player.invuln=99; const b0=s.creatures[0]; const dir0=b0.dir; b0.x=b0.maxPx; b0.dir=1; tick(s,1); assert(b0.x===b0.maxPx && b0.dir===-1, 'bat reverses at lane end'); tick(s,10); assert(b0.x < b0.maxPx, 'bat moves back');
s=C.create(); C.start(s); s.creatures=[{id:1,type:'bat',axis:'h',x:C.cellCX(2)+15,y:C.cellCY(2),homeX:C.cellCX(2)+15,homeY:C.cellCY(2),homeDir:1,minPx:C.cellCX(1),maxPx:C.cellCX(4),dir:1,speed:0,state:'active',wing:0}]; s.player.x=C.cellCX(2); s.player.y=C.cellCY(2); s.player.invuln=0; s.score=250; s.tiles[5][2]='.'; s.log=[];
ev=tick(s,1); const ch=ev.find(e=>e.type==='hit'); assert(ch && ch.reason==='creature' && ch.lives===2, 'creature hit '+JSON.stringify(ch)); assert(s.lives===2 && s.score===250 && s.player.x===C.cellCX(2) && s.player.y===C.cellCY(2) && s.player.invuln>1.4 && s.power>99.5 && s.tntSticks===6 && s.creatures[0].x===s.creatures[0].homeX && s.tiles[5][2]==='.', 'creature hit resets player/power/TNT, keeps walls/score');
assert(ev.some(e=>e.type==='respawn') && s.log.slice(-1)[0].key==='heroe.hit' && s.log.slice(-1)[0].values.lives===2, 'respawn/log');
// invulnerable ignores lava? player with invuln>0 still enters lava: should hitting lava check invuln? core currently calls playerHit ignoring invuln, which would decrease lives; verify rule: invuln prevents creature/TNT, but lava/power direct hit always? Tests adjust based on core design.
// last-life loss via power exhaustion
s=C.create(); C.start(s); s.creatures=[]; s.lives=1; s.score=300; s.power=0.01; s.log=[]; ev=tick(s,1); const ph=ev.find(e=>e.type==='hit'); assert(ph && ph.reason==='power' && s.phase==='lost' && s.lives===0 && s.reason==='power', 'power exhaustion loss '+JSON.stringify({ph,phase:s.phase})); assert(s.log.map(e=>e.key).join(',')==='heroe.hit,heroe.matchLost' && ev.some(e=>e.type==='matchEnd' && !e.won && e.reason==='power' && e.score===300), 'power loss events/log');
// power exhaustion with lives left resets power to full
s=C.create(); C.start(s); s.creatures=[]; s.power=0.01; ev=tick(s,1); const ph2=ev.find(e=>e.type==='hit'); assert(ph2 && ph2.reason==='power' && s.lives===2 && s.power>99.5 && s.player.invuln>1.4, 'power reset '+JSON.stringify({power:s.power,inv:s.player.invuln}));
// passive power drain rate (no firing, no movement) over 1s
s=C.create(); C.start(s); s.creatures=[]; tick(s,60); assert(Math.abs(s.power-(100-1.6))<0.02, 'power drain '+s.power);
// ---------- rescue, exit gating, room clear bonus, transition, win ----------
s=C.create(); C.start(s); s.creatures=[]; s.player.invuln=99; s.tiles[5][2]='.'; s.player.x=C.cellCX(12); s.player.y=C.cellCY(1); C.setMove(s,0,-1); tick(s,10); C.setMove(s,0,0); assert(s.stage===1 && !s.miner.rescued && s.log.length===2, 'exit is inert before rescue');
s.player.x=s.miner.x; s.player.y=s.miner.y; ev=tick(s,1); const re=ev.find(e=>e.type==='rescue'); assert(re && re.points===1000 && s.miner.rescued && s.score===1000 && s.log.slice(-1)[0].key==='heroe.rescue' && s.log.slice(-1)[0].values.points===1000, 'miner rescue');
ev=tick(s,3); assert(s.score===1000 && !ev.some(e=>e.type==='rescue'), 'rescue scores once');
s.player.x=s.exit.x; s.player.y=s.exit.y; s.tntSticks=5; s.player.invuln=0; ev=tick(s,1); const sc=ev.find(e=>e.type==='stageClear');
assert(sc && sc.stage===1 && sc.bonus===500+5*50 && sc.leftover===5 && sc.nextStage===2 && s.stage===2 && s.score===1000+750, 'room 1 clear bonus '+JSON.stringify(sc));
assert(s.miner.rescued===false && s.tntSticks===6 && s.power===100 && s.player.invuln>0.7 && s.player.x===C.cellCX(2) && s.player.y===C.cellCY(2) && s.tiles[1][5]==='B' && s.tiles[1][10]==='B' && s.creatures.length===3 && s.log.map(e=>e.key).slice(-2).join(',')==='heroe.stageClear,heroe.stageStart', 'room 2 fresh state '+JSON.stringify({inv:s.player.invuln,log:s.log.map(e=>e.key)}));
assert(ev.some(e=>e.type==='stageStart' && e.stage===2), 'stageStart event');
// coarse power/time should not break next stage: timeLeft none; time continues
// final room win bonus with remaining TNT and lives
s=C.create(); C.start(s); s.creatures=[]; s.stage=3; s.def=C.STAGES[2]; s.tiles=s.def.map.map(r=>r.split('')); s.brickHp=s.def.map.map(r=>r.split('').map(ch=>ch==='B'?3:0)); s.miner={c:9,r:8,x:C.cellCX(9),y:C.cellCY(8),rescued:true}; s.exit={c:13,r:0,x:C.cellCX(13),y:C.cellCY(0)}; s.player={x:s.exit.x,y:s.exit.y,facing:'right',invuln:0}; s.lives=2; s.score=5000; s.tntSticks=4; s.log=[]; s.power=50;
ev=tick(s,1); const me=ev.find(e=>e.type==='matchEnd'); assert(s.phase==='won' && s.won && s.reason==='exit' && s.score===5000+500+4*50+1000+2*300, 'win score '+s.score); assert(me && me.won && me.bonus===1000+2*300 && s.log.map(e=>e.key).join(',')==='heroe.stageClear,heroe.matchWon', 'win events/log '+JSON.stringify({me,log:s.log.map(e=>e.key),score:s.score}));
s=null; s=C.create(); C.start(s); s.creatures=[]; s.stage=3; s.def=C.STAGES[2]; s.tiles=s.def.map.map(r=>r.split('')); s.miner={c:9,r:8,x:C.cellCX(9),y:C.cellCY(8),rescued:true}; s.exit={c:13,r:0,x:C.cellCX(13),y:C.cellCY(0)}; s.player={x:s.exit.x,y:s.exit.y,facing:'right',invuln:0}; s.lives=1; s.score=0; s.tntSticks=0; ev=tick(s,1); assert(s.phase==='won' && s.score===500+1000+300, 'one-life win '+s.score);
// ---------- full scripted route with real flight across all three rooms ----------
function flyTo(s, tx, ty, tol, maxTicks, events, log) {
  tol=tol===undefined?1.5:tol; maxTicks=maxTicks||1600; let n=0;
  while(s.phase==='playing' && n<maxTicks){ const dx=tx-s.player.x, dy=ty-s.player.y; if(Math.abs(dx)<=tol && Math.abs(dy)<=tol) break; C.setMove(s,Math.abs(dx)>tol?Math.sign(dx):0,Math.abs(dy)>tol?Math.sign(dy):0); const ev=C.update(s,DT); events.push(...ev); n++; if(s.stage!==log.stage) break; }
  C.setMove(s,0,0); return n;
}
function hoverUntil(s, cond, maxTicks, events){ let n=0; C.setMove(s,0,0); while(s.phase==='playing' && !cond(s) && n<(maxTicks||600)){ events.push(...C.update(s,DT)); n++; } return n; }
function laserBrick(s, c, r, events){ const tx=C.GRID_X+c*C.CELL-14, ty=C.cellCY(r); const n=flyTo(s,tx,ty,1.2,800,events,{stage:s.stage}); C.setMove(s,1,0); C.setMove(s,0,0); C.setFire(s,true); let k=0; while(s.phase==='playing' && s.tiles[r][c]==='B' && k<120){ const ev=C.update(s,DT); events.push(...ev); k++; } C.setFire(s,false); C.setMove(s,0,0); assert(s.tiles[r][c]==='.', 'brick not cut at '+c+','+r); return n+k; }
function placeAndRetreat(s, tc, tr, rc, rr, events, log){ const n=flyTo(s,C.cellCX(tc),C.cellCY(tr),1.2,800,events,log); const pe=C.placeTnt(s); assert(pe, 'placeTnt failed'); events.push(pe); const n2=flyTo(s,C.cellCX(rc),C.cellCY(rr),1.2,800,events,log); hoverUntil(s,st=>st.tnt===null && events.some(e=>e.type==='tntExplode'&&!e._seen),200,events); // just wait for tnt null
  let k=0; while(s.phase==='playing' && s.tnt && k<300){ const ev=C.update(s,DT); events.push(...ev); k++; } return n+n2+k; }
function runRoute(){
  const st=C.create(); C.start(st); const events=[]; let ticks=0; const log={stage:1};
  function fly(tx,ty,tol){ const n=flyTo(st,tx,ty,tol,1600,events,log); ticks+=n; log.stage=st.stage; }
  function hover(cond,max){ const n=hoverUntil(st,cond,max,events); ticks+=n; }
  function laser(c,r){ const n=laserBrick(st,c,r,events); ticks+=n; }
  function tntRetreat(tc,tr,rc,rr){ fly(C.cellCX(tc), C.cellCY(tr)); const pe=C.placeTnt(st); assert(pe,'place'); events.push(pe); fly(C.cellCX(rc), C.cellCY(rr)); hover(()=>st.tnt===null,300); ticks+=0; }
  // Room 1 Collapsed Shaft
  tntRetreat(2,4,2,2);
  assert(st.tiles[5][1]==='.'&&st.tiles[5][2]==='.'&&st.tiles[5][3]==='.' && st.tiles[5][4]==='R', 'room1 TNT tiles');
  fly(C.cellCX(2), C.cellCY(6));
  hover(()=>st.creatures[0].x >= 232, 300);
  fly(C.cellCX(2), C.cellCY(8)); assert(st.miner.rescued && st.score>=1000, 'room1 miner rescued score '+st.score);
  hover(()=>st.creatures[0].x >= 232, 300);
  fly(C.cellCX(2), C.cellCY(2));
  laser(6,2); assert(st.score>=1000+75+25, 'room1 laser cut score '+st.score);
  fly(C.cellCX(12), C.cellCY(2)); fly(C.cellCX(12), C.cellCY(0), 3);
  assert(st.stage===2, 'entered room2 '+st.stage+' score '+st.score); log.stage=st.stage;
  // Room 2 Lava Fork
  laser(5,2);
  fly(360, C.cellCY(4));
  C.placeTnt(st); assert(st.tnt,'room2 tnt');
  fly(360, C.cellCY(2)); hover(()=>st.tnt===null, 300);
  assert(st.tiles[5][7]==='.' && st.tiles[5][8]==='.' && st.tiles[5][9]==='.', 'room2 rocks gone');
  fly(360, C.cellCY(6)); hover(()=>st.creatures[1].x>=430 || st.creatures[1].x<=330, 400);
  fly(360, C.cellCY(8)); assert(st.miner.rescued, 'room2 miner rescued');
  hover(()=>st.creatures[1].x>=430 || st.creatures[1].x<=330, 400);
  fly(360, C.cellCY(2));
  laser(10,2);
  fly(C.cellCX(12), C.cellCY(2)); fly(C.cellCX(12), C.cellCY(0), 3);
  assert(st.stage===3, 'entered room3 '+st.stage+' score '+st.score); log.stage=st.stage;
  // Room 3 Deep Vault
  laser(3,2); laser(7,2);
  fly(440, C.cellCY(4));
  C.placeTnt(st); assert(st.tnt,'room3 tnt'); events.push({type:'tntPlaceLocal'});
  fly(440, C.cellCY(2)); hover(()=>st.tnt===null, 300);
  assert(st.tiles[5][9]==='.', 'room3 rock gone');
  fly(440, C.cellCY(6)); hover(()=>st.creatures[1].x>=505 || st.creatures[1].x<=375, 500);
  fly(440, C.cellCY(8)); assert(st.miner.rescued, 'room3 miner rescued');
  hover(()=>st.creatures[1].x>=505 || st.creatures[1].x<=375, 500);
  fly(440, C.cellCY(2));
  laser(11,2);
  fly(C.cellCX(13), C.cellCY(2)); fly(C.cellCX(13), C.cellCY(0), 3);
  return {st,events,ticks};
}
const r=runRoute();
const hits=r.events.filter(e=>e.type==='hit');
console.log('ROUTE',JSON.stringify({phase:r.st.phase,stage:r.st.stage,score:r.st.score,lives:r.st.lives,time:+r.st.time.toFixed(2),ticks:r.ticks,bats:r.st.creatures.map(u=>u.state),tntSticks:r.st.tntSticks,power:+r.st.power.toFixed(1),hits:hits.length,clear:r.events.filter(e=>e.type==='stageClear').map(e=>({stage:e.stage,bonus:e.bonus,leftover:e.leftover})),log:r.st.log.map(e=>e.key)}));
assert(r.st.phase==='won' && r.st.stage===3 && r.st.lives===3 && hits.length===0, 'scripted route should win untouched: '+JSON.stringify({phase:r.st.phase,stage:r.st.stage,lives:r.st.lives,hits}));
assert(r.st.score===7450, 'expected base score 7450, got '+r.st.score);
assert(r.events.filter(e=>e.type==='stageClear').length===3 && r.events.filter(e=>e.type==='matchEnd'&&e.won).length===1, 'route clear events');
assert(r.st.log.slice(-2).map(e=>e.key).join(',')==='heroe.stageClear,heroe.matchWon' && r.st.log.slice(-1)[0].values.score===7450, 'route final log');
const r2=runRoute(); assert(r2.st.score===r.st.score && r2.ticks===r.ticks && Math.abs(r2.st.time-r.st.time)<1e-9 && r2.events.length===r.events.length, 'deterministic scripted route');
console.log('hero core assertions passed; route score',r.st.score,'time',r.st.time.toFixed(2),'lives',r.st.lives,'ticks',r.ticks);
