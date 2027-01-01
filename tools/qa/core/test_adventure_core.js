/*
 * test_adventure_core.js - Wild mini-game workshop core-logic test.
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

const fs=require('fs'),vm=require('vm'); const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/adventure-core.js"),'utf8'),ctx); const C=ctx.window.AdventureCore; const assert=require('assert'); let passed=0; function ok(n,f){ f(); passed++; console.log('ok',n); }
const DT=1/60; const NONE={};
function tick(s,n=1,dt=DT){ let ev=[]; for(let i=0;i<n;i++) ev=ev.concat(C.update(s,dt)); return ev; }
function findTile(s,ch){ for(let y=0;y<C.ROWS;y++) for(let x=0;x<C.COLS;x++) if(s.grid[y][x]===ch) return [x,y]; return null; }
function canEnter(s,x,y){ if(x<0||y<0||x>=C.COLS||y>=C.ROWS) return false; const ch=s.grid[y][x]; if(ch==='#') return false; if(ch==='D') return s.keys.blue; if(ch==='G') return s.keys.red; return true; }
function bfsStep(s,sx,sy,tx,ty){ if(sx===tx&&sy===ty) return null; const dirs=[['up',0,-1],['down',0,1],['left',-1,0],['right',1,0]]; const q=[[sx,sy]], prev=new Map([[sy*C.COLS+sx,null]]); while(q.length){ const [x,y]=q.shift(); if(x===tx&&y===ty) break; for(const [name,dx,dy] of dirs){ const nx=x+dx,ny=y+dy,k=ny*C.COLS+nx; if(prev.has(k)||!canEnter(s,nx,ny)) continue; prev.set(k,[x,y,name]); q.push([nx,ny]); } } const tk=ty*C.COLS+tx; if(!prev.has(tk)) return null; let cur=tx,cy=ty,name=null; while(!(cur===sx&&cy===sy)){ const [px,py,pn]=prev.get(cy*C.COLS+cur); name=pn; cur=px; cy=py; } return name; }
ok('constants/map/items/create/start',()=>{ assert.strictEqual(C.COLS,15); assert.strictEqual(C.ROWS,11); assert.strictEqual(C.TILE,40); assert(C.MAP.every(r=>r.length===15)); assert.strictEqual(C.MAP.length,11); assert.strictEqual(C.START_LIVES,3); assert.deepEqual(C.POINTS,{blueKey:50,redKey:50,idol:150,sword:50,dragon:200,chalice:500,win:1000,life:300});
 const s=C.create(); assert.strictEqual(s.phase,'ready'); assert.strictEqual(s.player.x,1); assert.strictEqual(s.player.y,1); assert.strictEqual(s.grid[1][1],'P'); assert.strictEqual(s.lives,3); assert.strictEqual(C.move(s,'right'),false);
 assert.deepEqual([findTile(s,'B'),findTile(s,'R'),findTile(s,'T'),findTile(s,'W'),findTile(s,'C'),findTile(s,'D'),findTile(s,'G'),findTile(s,'H')],[[5,8],[11,5],[12,2],[3,5],[11,9],[6,4],[11,7],[1,8]]);
 const ev=C.start(s); assert.strictEqual(s.phase,'playing'); assert.deepEqual(ev.map(e=>e.key),['adventure.intro']); assert.strictEqual(s.dragons.length,3); assert.deepEqual(s.dragons.map(d=>[d.color,d.x,d.y,d.dead]),[['orange',4,2,false],['green',9,3,false],['red',12,9,false]]); assert.strictEqual(s.grid[1][1],'P'); assert.strictEqual(s.hasSword,false); assert.strictEqual(s.hasChalice,false); assert.deepEqual(s.keys,{blue:false,red:false}); assert.strictEqual(s.pendingEvents.length,0);
});
ok('map is solvable in item order and gates block without keys',()=>{ const s=C.create(); C.start(s); const s0=C.create(); C.start(s0);
 // gate cell reachable in grid sense; move attempts blocked from adjacent cell without key
 s0.player.x=5; s0.player.y=4; s0.player.cooldown=0; s0.grid[4][6]='D'; assert.strictEqual(C.move(s0,'right'),false); assert.strictEqual(s0.player.x,5); s0.player.x=10; s0.player.y=7; s0.grid[7][11]='G'; assert.strictEqual(C.move(s0,'right'),false); assert.strictEqual(s0.player.x,10);
 // BFS route: start->W->B->D->R->G->C->H in logical grid
 const targets=[[3,5],[5,8],[6,4],[11,5],[11,7],[11,9],[1,8]]; let p={x:1,y:1};
 for(const [tx,ty] of targets){ const q=[[p.x,p.y]], prev=new Map([[p.y*C.COLS+p.x,null]]); while(q.length){ const [x,y]=q.shift(); for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]){ const nx=x+dx,ny=y+dy,k=ny*C.COLS+nx; if(nx<0||ny<0||nx>=C.COLS||ny>=C.ROWS||prev.has(k)) continue; let pass = s.grid[ny][nx] !== '#' && !(s.grid[ny][nx]==='G'&&s.grid[ny][nx]!==undefined&&false); if(s.grid[ny][nx]==='G'){ if(tx===11&&ty===7) pass=true; else pass=false; } if(s.grid[ny][nx]==='D'){ if(tx===6&&ty===4) pass=true; else pass=false; } if(pass){ prev.set(k,[x,y]); q.push([nx,ny]); } } } assert(prev.has(ty*C.COLS+tx),`route to ${tx},${ty}`); p={x:tx,y:ty}; if(tx===6&&ty===4) s.grid[4][6]='.'; if(tx===11&&ty===7) s.grid[7][11]='.'; }
});
ok('movement, cooldown, walls, pickups, gate opening, chalice and win',()=>{ const s=C.create(); C.start(s); s.dragons=[]; assert.strictEqual(C.move(s,'left'),false); assert.strictEqual(C.move(s,'up'),false); assert.strictEqual(C.move(s,'right'),true); assert.strictEqual(s.player.x,2); assert.strictEqual(C.move(s,'right'),false); tick(s,5); assert(s.player.cooldown>0); assert.strictEqual(C.move(s,'right'),false); tick(s,2); assert.strictEqual(s.player.cooldown,0); assert.strictEqual(C.move(s,'right'),true); assert.strictEqual(s.player.x,3);
 // Blue key pickup and gate D
 s.player.x=4; s.player.y=8; s.player.cooldown=0; const ev0=[]; assert.strictEqual(C.move(s,'right'),true); assert.strictEqual(s.grid[8][5],'.'); assert.strictEqual(s.keys.blue,true); assert.strictEqual(s.score,50); assert.strictEqual(s.log.slice(-1)[0].key,'adventure.keyBlue');
 s.player.x=5; s.player.y=4; s.player.cooldown=0; s.pendingEvents=[]; assert.strictEqual(C.move(s,'right'),true); assert.strictEqual(s.player.x,6); assert.strictEqual(s.grid[4][6],'.'); assert.strictEqual(s.keys.blue,false); assert.strictEqual(s.grid[4][6],'.'); let ev=tick(s,1); assert(ev.find(e=>e.type==='gate'&&e.color==='blue')); assert.strictEqual(s.log.slice(-1)[0].key,'adventure.gateBlue');
 // Red key then red gate
 s.player.x=10; s.player.y=5; s.player.cooldown=0; assert.strictEqual(C.move(s,'right'),true); assert.strictEqual(s.keys.red,true); assert.strictEqual(s.score,100); assert.strictEqual(s.grid[5][11],'.'); s.player.x=10; s.player.y=7; s.player.cooldown=0; s.pendingEvents=[]; assert.strictEqual(C.move(s,'right'),true); assert.strictEqual(s.player.x,11); assert.strictEqual(s.grid[7][11],'.'); assert.strictEqual(s.keys.red,false); ev=tick(s,1); assert(ev.find(e=>e.type==='gate'&&e.color==='red'));
 // Chalice
 s.player.x=10; s.player.y=9; s.player.cooldown=0; s.pendingEvents=[]; assert.strictEqual(C.move(s,'right'),true); assert.strictEqual(s.hasChalice,true); assert.strictEqual(s.score,600); assert.strictEqual(s.grid[9][11],'.'); ev=tick(s,1); assert(ev.find(e=>e.type==='pickup'&&e.item==='chalice'&&e.points===500)); assert.strictEqual(s.log.slice(-1)[0].key,'adventure.chalice');
 // Sword and idol points
 s.player.x=2; s.player.y=5; s.player.cooldown=0; assert.strictEqual(C.move(s,'right'),true); assert.strictEqual(s.hasSword,true); assert.strictEqual(s.score,650); assert.strictEqual(s.grid[5][3],'.');
 s.player.x=11; s.player.y=2; s.player.cooldown=0; assert.strictEqual(C.move(s,'right'),true); assert.strictEqual(s.score,800); assert.strictEqual(s.grid[2][12],'.');
 // Home without chalice is safe; with chalice already true, entering H wins
 s.lives=2; s.player.x=2; s.player.y=8; s.player.cooldown=0; s.pendingEvents=[]; assert.strictEqual(C.move(s,'left'),true); assert.strictEqual(s.phase,'won'); assert.strictEqual(s.won,true); assert.strictEqual(s.reason,'clear'); assert.strictEqual(s.score,800+1000+600); ev=tick(s,1); assert(ev.find(e=>e.type==='win'&&e.score===2400)); const me=ev.find(e=>e.type==='matchEnd'); assert(me&&me.won===true&&me.bonus===1600); assert.strictEqual(s.log.slice(-1)[0].key,'adventure.win'); assert.strictEqual(C.move(s,'left'),false); assert.strictEqual(C.update(s,DT).length,0);
});
ok('home without chalice does not win',()=>{ const s=C.create(); C.start(s); s.dragons=[]; s.player.x=2; s.player.y=8; s.player.cooldown=0; assert.strictEqual(C.move(s,'left'),true); assert.strictEqual(s.player.x,1); assert.strictEqual(s.phase,'playing'); assert.strictEqual(s.won,false); });
ok('sword kills dragon for 200; dragon contact without sword costs life, respawns, invulnerability, last life loses',()=>{ const s=C.create(); C.start(s); s.dragons=[]; s.hasSword=true; s.player.x=3; s.player.y=4; s.player.cooldown=0; s.pendingEvents=[]; s.dragons=[{id:5,color:'green',x:4,y:4,timer:99,home:{x:4,y:4},dead:false}]; assert.strictEqual(C.move(s,'right'),true); assert.strictEqual(s.dragons[0].dead,true); assert.strictEqual(s.score,200); assert.strictEqual(s.player.x,4); let ev=tick(s,1); assert(ev.find(e=>e.type==='dragonKill'&&e.points===200&&e.color==='green')); assert.strictEqual(s.log.slice(-1)[0].key,'adventure.dragon'); assert.strictEqual(s.lives,3);
 const s2=C.create(); C.start(s2); s2.dragons=[]; s2.player.x=3; s2.player.y=4; s2.player.cooldown=0; s2.pendingEvents=[]; s2.score=42; s2.dragons=[{id:6,color:'orange',x:4,y:4,timer:99,home:{x:4,y:4},dead:false}]; assert.strictEqual(C.move(s2,'right'),true); assert.strictEqual(s2.player.x,1); assert.strictEqual(s2.player.y,1); assert.strictEqual(s2.lives,2); assert(s2.player.invuln>1.2); ev=tick(s2,1); assert(ev.find(e=>e.type==='hit'&&e.reason==='dragon'&&e.lives===2)); assert(ev.find(e=>e.type==='respawn'&&e.x===1&&e.y===1)); assert.strictEqual(s2.log.slice(-1)[0].key,'adventure.hit'); assert.strictEqual(s2.score,42);
 // invulnerability: dragon on player's tile without sword does not hit again immediately
 s2.dragons[0].x=1; s2.dragons[0].y=1; ev=tick(s2,1); assert(!ev.find(e=>e.type==='hit')); assert.strictEqual(s2.lives,2);
 // last life
 s2.lives=1; s2.player.invuln=0; s2.player.x=3; s2.player.y=4; s2.player.cooldown=0; s2.dragons[0].x=4; s2.dragons[0].y=4; assert.strictEqual(C.move(s2,'right'),true); assert.strictEqual(s2.phase,'lost'); assert.strictEqual(s2.lives,0); assert.strictEqual(s2.reason,'dragon'); ev=tick(s2,1); assert(ev.find(e=>e.type==='matchEnd'&&e.won===false&&e.score===42)); assert.strictEqual(s2.log.slice(-1)[0].key,'adventure.runEnd'); });
ok('dragons chase player through open paths on timers and BFS',()=>{ const s=C.create(); C.start(s); s.player.x=5; s.player.y=1; s.player.cooldown=99; s.player.invuln=999; const d=s.dragons[0]; d.x=1; d.y=1; d.timer=0.01; const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y); const d0=dist(d,s.player); tick(s,1); assert.strictEqual(d.x,2); assert.strictEqual(d.y,1); assert(dist(d,s.player)<d0); assert(d.timer>0.4); const before={x:d.x,y:d.y}; tick(s,30); assert(!(d.x===before.x&&d.y===before.y)); assert(dist(d,s.player)<=d0-1); });
function runBot(){ const s=C.create(); C.start(s); let ticks=0, events=[], stuck=0; const targets=[[3,5],[5,8],[6,4],[11,5],[11,7],[11,9],[1,8]]; let ti=0;
  while(ticks<12000&&s.phase==='playing'){ const [tx,ty]=targets[ti]; if(s.player.x===tx&&s.player.y===ty){ ti++; if(ti>=targets.length) break; continue; }
    const step=bfsStep(s,s.player.x,s.player.y,tx,ty); if(step){ C.move(s,step); } else { stuck++; if(stuck>50) break; }
    const ev=C.update(s,DT); events.push(...ev); ticks++; }
  return {s,ticks,events,ti,stuck}; }
ok('assisted path bot rescues the chalice and returns home using real moves',()=>{ const b=runBot(); console.log('bot',{phase:b.s.phase,score:b.s.score,lives:b.s.lives,ticks:b.ticks,time:+(b.ticks/60).toFixed(1),ti:b.ti,kills:b.events.filter(e=>e.type==='dragonKill').length,hits:b.events.filter(e=>e.type==='hit').length,chalice:b.s.hasChalice,targets:b.ti}); assert.strictEqual(b.s.phase,'won'); assert.strictEqual(b.s.hasChalice,true); assert.strictEqual(b.s.hasSword,true); assert(b.ti>=6); assert.strictEqual(b.stuck,0); assert(b.s.score>=1000+500+50+50+50); assert(b.events.find(e=>e.type==='matchEnd'&&e.won===true)); });
ok('idle player is caught by the orange dragon and loses all lives',()=>{ const s=C.create(); C.start(s); let ticks=0, hits=0; for(;ticks<12000&&s.phase==='playing';ticks++){ s.player.invuln=Math.min(s.player.invuln,0.001); hits+=C.update(s,DT).filter(e=>e.type==='hit').length; } console.log('idle',{phase:s.phase,lives:s.lives,hits,ticks,time:+(ticks/60).toFixed(1),score:s.score}); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.lives,0); assert(hits>=3); assert.strictEqual(s.score,0); });
console.log('ALL ADVENTURE CORE TESTS PASSED',passed);
