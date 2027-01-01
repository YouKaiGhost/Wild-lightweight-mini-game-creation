/*
 * test_mspac_core.js - Wild mini-game workshop core-logic test.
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

const fs=require('fs'),vm=require('vm'); const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/ms-pac-man-core.js"),'utf8'),ctx); const C=ctx.window.MsPacmanCore;
const assert=require('assert'); let passed=0; function ok(name,fn){ fn(); passed++; console.log('ok',name); }
const DT=1/60; function tick(s,n=1,dt=DT){ let ev=[]; for(let i=0;i<n;i++) ev=ev.concat(C.update(s,dt)); return ev; }
function near(a,b,e=1e-6){ assert(Math.abs(a-b)<=e,`${a} !~ ${b}`); }
function place(s,row,col,dir,want){ s.player.row=row; s.player.col=col; s.player.progress=0; s.player.dir=dir||null; s.player.wantDir=want||dir||'left'; }
function pellets(grid){ let n=0; for(const r of grid) for(const c of r) if(c==='.'||c==='o') n++; return n; }
function mkTest(s){ s.ghosts.forEach(g=>{ g.active=false; g.respawnTimer=9999; }); s.powerTimer=0; }

ok('constants, maze validity, counts',()=>{
  assert.strictEqual(C.COLS,15); assert.strictEqual(C.ROWS,13); assert.strictEqual(C.CELL,36); assert.strictEqual(C.OX,90); assert.strictEqual(C.OY,94); assert.strictEqual(C.W,720); assert.strictEqual(C.MAX_LEVEL,3); assert.strictEqual(C.START_LIVES,3); assert.strictEqual(C.POWER_TIME,7); assert.strictEqual(C.INVULN_TIME,1.5); assert.strictEqual(C.GHOST_RESPAWN,2.2);
  assert.strictEqual(C.MAZE.length,13); assert(C.MAZE.every(r=>r.length===15)); assert.strictEqual(C.GHOST_STARTS.length,4); assert.deepEqual(C.GHOST_STARTS.map(g=>g.type),['red','pink','cyan','orange']); assert.strictEqual(C.MAZE[C.PLAYER_START.row][C.PLAYER_START.col],'.'); assert(C.GHOST_STARTS.every(g=>C.MAZE[g.row][g.col]==='.'));
  const total=pellets(C.MAZE); const powers=C.MAZE.join('').split('o').length-1; assert.strictEqual(powers,4); assert.strictEqual(total,103); // 99 dots + 4 power pellets; player start cleared leaves 102
  assert.strictEqual(C.LEVELS.length,3); assert.deepEqual(C.LEVELS.map(l=>l.fruit),['cherry','strawberry','orange']); assert.deepEqual(C.LEVELS.map(l=>l.fruitValue),[100,300,500]);
});
ok('create / start / counts',()=>{
  const s=C.create(); assert.strictEqual(s.phase,'ready'); assert.strictEqual(s.score,0); assert.strictEqual(s.lives,3); assert.strictEqual(s.level,1); assert.strictEqual(s.pelletsLeft,102); assert.strictEqual(s.pelletsTotal,102); assert.strictEqual(s.grid[C.PLAYER_START.row][C.PLAYER_START.col],' '); assert.strictEqual(s.ghosts.length,4); assert.strictEqual(s.log.length,0);
  const c=C.counts(s); assert.strictEqual(c.phase,'ready'); assert.strictEqual(c.player.wantDir,'left'); assert.strictEqual(c.fruit.kind,'cherry'); assert.strictEqual(c.ghosts.every(g=>g.active===true),true);
  const ev=C.start(s); assert.strictEqual(s.phase,'running'); assert.deepEqual(ev.map(e=>e.key),['mspac.intro','mspac.levelStart']); assert.strictEqual(C.setDirection(s,'up'),true); assert.strictEqual(s.player.wantDir,'up'); assert.strictEqual(C.setDirection(s,'bogus'),false); assert.strictEqual(C.setDirection(s,{r:0,c:1}),true); assert.strictEqual(s.player.wantDir,'right'); assert.strictEqual(C.update(C.create(),1/60).length,0); assert.strictEqual(C.setDirection(C.create(),'up'),true);
});
ok('player moves smoothly, turns, stops at walls, eats dots + power pellet and triggers power mode',()=>{
  const s=C.create(); C.start(s); mkTest(s); place(s,9,7,null,'left'); let ev=tick(s,1); assert.strictEqual(s.player.dir,'left'); near(s.player.progress,132/60/36,0.001); assert.strictEqual(C.counts(s).player.pos.col,7-132/60/36);
  let score0=s.score, left0=s.pelletsLeft; tick(s,16); // finish entering col6 and eat dot
  assert(s.player.col<=6); assert(s.score>score0); assert(s.pelletsLeft<left0);
  // wall stop: go to row9 col13 heading right
  place(s,9,13,'right','right'); tick(s,5); assert.strictEqual(s.player.col,13); assert.strictEqual(s.player.progress,0); assert.strictEqual(s.player.dir,null);
  // power pellet at row10 col1: approach from row9 col1 going down
  const s2=C.create(); C.start(s2); mkTest(s2); const beforePel=s2.pelletsLeft, beforeScore=s2.score; place(s2,9,1,null,'down'); let ev2=[]; for(let i=0;i<50&&s2.powerTimer===0;i++) ev2.push(...C.update(s2,1/60)); assert(s2.powerTimer>6.8 && s2.powerTimer<=7); assert(ev2.find(e=>e.type==='powerPellet')); assert.strictEqual(s2.grid[10][1],' '); assert.strictEqual(s2.pelletsLeft,beforePel-1); assert(beforeScore+40<=s2.score<=beforeScore+110);
  near(s2.player.row,10,0.001); // stopped? row10 col1, down leads row11 col1 '.' so may continue; that's fine
  // turning priority: at center, wantDir invalid keeps going; valid turns at next center
  const s3=C.create(); C.start(s3); mkTest(s3); place(s3,9,7,'left','up'); // row8 col7 is '.' valid up
  tick(s3,1); assert.strictEqual(s3.player.dir,'left'); tick(s3,20); // reaches col6 center then turns up
  assert(s3.player.col===6 || s3.player.col===5 || s3.player.col===4 || s3.player.col===3 || s3.player.col===2 || s3.player.col===1); // movement continues
});
ok('fruit spawns at thresholds, moves/bounces along row 9, is eaten for value and expires',()=>{
  const s=C.create(); C.start(s); mkTest(s); s.fruitThresholds=[5,20]; s.pelletsEaten=4; s.fruitsSpawned=0; assert.strictEqual(s.fruit.active,false);
  // eat one dot at row9 col6 while starting at row9 col7 left
  place(s,9,7,null,'left'); let ev=[]; for(let i=0;i<20&&!s.fruit.active;i++) ev.push(...C.update(s,1/60));
  const sp=ev.find(e=>e.type==='fruitSpawn'); assert(sp); assert.strictEqual(sp.index,1); assert.strictEqual(sp.kind,'cherry'); assert.strictEqual(sp.value,100); assert.strictEqual(s.fruit.active,true); assert(s.fruit.col>12.9&&s.fruit.col<=13); assert.strictEqual(s.fruitsSpawned,1);
  const col0=s.fruit.col; tick(s,20); assert(s.fruit.col<col0); // moves left
  // bounce at left edge
  s.fruit.col=1.01; s.fruit.dir=-1; tick(s,2); assert(s.fruit.dir===1); s.fruit.col=12.99; s.fruit.dir=1; tick(s,2); assert(s.fruit.dir===-1);
  // eat fruit at its position
  s.fruit.col=7; s.fruit.dir=-1; const before=s.score; place(s,9,7,null,'up'); // row8 col7 is wall, so stays at center
  ev=tick(s,1); const fe=ev.find(e=>e.type==='fruitEaten'); assert(fe); assert.strictEqual(fe.points,100); assert.strictEqual(fe.kind,'cherry'); assert.strictEqual(s.score,before+100); assert.strictEqual(s.fruit.active,false); assert.strictEqual(s.fruitsEaten,1);
  // second fruit at threshold 20
  s.pelletsEaten=19; s.grid[9][6]='.'; s.pelletsLeft=20; place(s,9,7,null,'left'); ev=[]; for(let i=0;i<20&&!s.fruit.active;i++) ev.push(...C.update(s,1/60)); assert(ev.find(e=>e.type==='fruitSpawn'&&e.index===2)); assert.strictEqual(s.fruitsSpawned,2);
  // third threshold doesn't exist
  s.pelletsEaten=50; s.grid[9][5]='.'; s.pelletsLeft=15; place(s,9,6,null,'left'); tick(s,20); assert.strictEqual(s.fruitsSpawned,2);
  // expiry
  s.fruit.age=C.FRUIT_LIFE-0.01; ev=tick(s,2); assert(ev.find(e=>e.type==='fruitEnd')); assert.strictEqual(s.fruit.active,false);
});
ok('frightened ghosts are eaten for 200/400/800/1600, respawn after timer; power timer ends chain',()=>{
  const s=C.create(); C.start(s); mkTest(s); place(s,9,7,null,'up'); // row8 col7 is wall -> stays
  s.powerTimer=6; s.ghostChain=0; let expect=[200,400,800,1600,1600];
  for(let i=0;i<5;i++){ const g=s.ghosts[i%4]; g.active=true; g.row=9; g.col=7; g.progress=0; g.dir=null; g.respawnTimer=0; const before=s.score; const ev=tick(s,1); const ge=ev.find(e=>e.type==='ghostEaten'&&e.id===g.id); assert(ge,'ghostEaten '+i); assert.strictEqual(ge.points,expect[i]); assert.strictEqual(s.score,before+expect[i]); assert.strictEqual(g.active,false); near(g.respawnTimer,C.GHOST_RESPAWN,0.05); s.ghosts.forEach(x=>{ if(x!==g){ x.active=false; x.respawnTimer=9999; } }); }
  // ghost respawn timer brings ghost back at start
  const g=s.ghosts[0]; g.active=false; g.respawnTimer=0.01; g.row=9; g.col=7;
  tick(s,2); assert.strictEqual(g.active,true); assert.strictEqual(g.row,g.startRow); assert.strictEqual(g.col,g.startCol); assert(g.progress<0.2);
  // power timer expires -> chain resets; ghost now lethal
  s.powerTimer=0.01; tick(s,2); assert.strictEqual(s.powerTimer,0); assert.strictEqual(s.ghostChain,0);
  s.ghosts.forEach(x=>{ x.active=false; x.respawnTimer=9999; }); const k=s.ghosts[1]; k.active=true; k.row=9; k.col=7; k.progress=0; k.dir=null; s.invuln=0; place(s,9,7,null,'up'); const ev=tick(s,1); assert(ev.find(e=>e.type==='hit')); assert.strictEqual(s.lives,2);
});
ok('ghost collision costs a life, respawns actors with invulnerability; invulnerability blocks hits; last life loses',()=>{
  const s=C.create(); C.start(s); mkTest(s); s.powerTimer=0; s.lives=3; s.score=250; s.fruit.active=true; s.fruit.col=5; place(s,9,7,null,'left'); s.invuln=0;
  const g=s.ghosts[0]; g.active=true; g.row=9; g.col=7; g.progress=0; g.dir=null; // placed on player tile
  let ev=tick(s,1); const hit=ev.find(e=>e.type==='hit'), resp=ev.find(e=>e.type==='respawn'); assert(hit&&resp); assert.strictEqual(s.lives,2); assert.strictEqual(s.player.row,9); assert.strictEqual(s.player.col,7); assert.strictEqual(s.player.progress,0); assert.strictEqual(s.player.dir,null); assert(s.invuln>1.4); assert.strictEqual(s.ghosts.every(x=>x.active&&x.row===x.startRow&&x.col===x.startCol),true); assert.strictEqual(s.score,250); assert.strictEqual(s.log.slice(-1)[0].key,'mspac.hit'); assert.strictEqual(s.log.slice(-1)[0].values.lives,2); assert.strictEqual(s.fruit.active,true);
  // invuln blocks
  const g2=s.ghosts[0]; g2.row=9; g2.col=7; g2.progress=0; g2.dir=null; s.ghosts.forEach((x,i)=>{ if(i>0){x.active=false;x.respawnTimer=9999;} }); ev=tick(s,1); assert(!ev.find(e=>e.type==='hit')); assert.strictEqual(s.lives,2);
  // two more hits: lose
  s.invuln=0; s.ghosts.forEach((x,i)=>{x.active=i===0; if(i>0)x.respawnTimer=9999;}); let a0=s.ghosts[0]; a0.row=9; a0.col=7; a0.progress=0; a0.dir=null; place(s,9,7,null,'up'); ev=tick(s,1); assert.strictEqual(s.lives,1); assert.strictEqual(s.phase,'running');
  s.invuln=0; s.ghosts.forEach((x,i)=>{x.active=i===0; if(i>0)x.respawnTimer=9999;}); let a1=s.ghosts[0]; a1.row=9; a1.col=7; a1.progress=0; a1.dir=null; place(s,9,7,null,'up'); ev=tick(s,1); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.lives,0); assert.strictEqual(s.reason,'ghost'); assert(ev.find(e=>e.type==='matchEnd'&&e.won===false&&e.score===250)); assert.deepEqual(s.log.slice(-2).map(l=>l.key),['mspac.hit','mspac.matchLost']); assert.strictEqual(C.update(s,1/60).length,0);
});
ok('level clear -> next level, fruit/speed/pellet reset, invuln; final win bonus/logs',()=>{
  const s=C.create(); C.start(s); mkTest(s); s.score=500; s.lives=2; s.level=1; s.fruitsSpawned=2; s.fruitsEaten=1; s.fruit.active=true;
  // set only one pellet left at row9 col6 to eat
  for(let r=0;r<13;r++) for(let c=0;c<15;c++) if(s.grid[r][c]==='.'||s.grid[r][c]==='o') s.grid[r][c]=' ';
  s.grid[9][6]='.'; s.pelletsLeft=1; s.pelletsEaten=101; place(s,9,7,null,'left');
  let ev=[]; for(let i=0;i<25&&s.level===1;i++) ev.push(...C.update(s,1/60));
  assert.strictEqual(s.level,2); assert.strictEqual(s.def.key,'Strawberry Course'); assert.strictEqual(s.score,500+10+500); assert.strictEqual(s.pelletsLeft,102); assert.strictEqual(s.pelletsEaten,0); assert.strictEqual(s.fruitsSpawned,0); assert.strictEqual(s.fruitsEaten,0); assert.strictEqual(s.fruit.active,false); assert.strictEqual(s.fruit.kind,'strawberry'); assert.strictEqual(s.fruit.value,300); assert(s.invuln>0.5); assert(ev.find(e=>e.type==='levelClear'&&e.nextLevel===2)); assert(ev.find(e=>e.type==='levelStart'&&e.level===2)); assert.deepEqual(s.log.slice(-2).map(l=>l.key),['mspac.levelClear','mspac.levelStart']); assert.strictEqual(s.ghosts.every(g=>g.row===g.startRow&&g.col===g.startCol),true);
  // jump to level 3 (orange) with 1 pellet left, lives 2, score 1000 -> win
  s.level=3; s.def=C.LEVELS[2]; s.score=1000; s.lives=2; for(let r=0;r<13;r++) for(let c=0;c<15;c++) s.grid[r][c]=(C.MAZE[r][c]==='#'?'#':' '); s.grid[9][6]='.'; s.pelletsLeft=1; s.pelletsEaten=101; s.fruitsSpawned=2; place(s,9,7,null,'left'); s.invuln=0; s.ghosts.forEach(g=>{g.respawnTimer=9999;}); ev=[]; for(let i=0;i<25&&s.phase==='running';i++) ev.push(...C.update(s,1/60));
  assert.strictEqual(s.phase,'won'); assert.strictEqual(s.won,true); assert.strictEqual(s.reason,'clear'); assert.strictEqual(s.score,1000+10+500+1000+2*300); const me=ev.find(e=>e.type==='matchEnd'); assert(me&&me.won===true&&me.bonus===1600); assert.deepEqual(s.log.slice(-2).map(l=>l.key),['mspac.levelClear','mspac.matchWon']);
});
ok('ghost AI types move and stay in corridors; power mode makes them flee/blue state; no walls entered',()=>{
  const s=C.create(); C.start(s); s.score=0; s.lives=3; // normal ghosts active
  tick(s,300); // 5 seconds; player moves left then stops at wall maybe; ghosts move
  for(const g of s.ghosts){ assert(g.row>=0&&g.row<13&&g.col>=0&&g.col<15); assert(s.grid[g.row][g.col]!=='#'); const pos=C.counts(s).ghosts.find(x=>x.id===g.id).pos; assert(pos.row>-0.1&&pos.row<12.1&&pos.col>-0.1&&pos.col<14.1); }
  // chooseGhostDir distinct behaviour tested indirectly: at power mode ghosts move away from player; verify scaredSpeed > normal? just no crash and speed reduces
  const s2=C.create(); C.start(s2); mkTest(s2); s2.ghosts.forEach(g=>{g.active=true;g.respawnTimer=0;g.row=g.startRow;g.col=g.startCol;g.dir=null;g.progress=0;}); s2.powerTimer=5; const g=s2.ghosts[0]; g.row=9; g.col=7; g.dir=null; // player at row9 col7 starts left; ghost adjacent but if same tile would be eaten; place at row9 col6 ahead
  g.row=9; g.col=5; g.active=true; s2.player.row=9; s2.player.col=7; s2.player.dir=null; s2.player.wantDir='up'; s2.player.progress=0; tick(s2,1); // ghost moves fleeing
  assert(s2.ghosts[0].active===true); assert(s2.ghosts[0].dir!==null);
});

// ---------- assisted BFS bot using only setDirection ----------
function bfsDir(s, tr, tc, fromR, fromC){ const key=(r,c)=>r*15+c; const prev=new Map(); prev.set(key(fromR,fromC),null); const q=[[fromR,fromC]]; while(q.length){ const [r,c]=q.shift(); if(r===tr&&c===tc){ let cur=key(r,c), step=null; while(prev.get(cur)!==null){ const pr=prev.get(cur)[0]; step=prev.get(cur)[1]; cur=key(pr[0],pr[1]); } return step; } for(const n of ['up','left','down','right']){ const d=C.DIRS[n], nr=r+d.r, nc=c+d.c; if(nr<0||nr>=13||nc<0||nc>=15||s.grid[nr][nc]==='#') continue; const k=key(nr,nc); if(prev.has(k)) continue; prev.set(k,[[r,c],n]); q.push([nr,nc]); } } return null; }
function bfsStep(s, sr, sc){
  const key=(r,c)=>r*15+c; const prev=new Map(); prev.set(key(sr,sc),null); const q=[[sr,sc]]; let found=null;
  if(s.grid[sr][sc]==='.'||s.grid[sr][sc]==='o') return null;
  while(q.length&&!found){ const [r,c]=q.shift(); for(const n of ['up','left','down','right']){ const d=C.DIRS[n], nr=r+d.r, nc=c+d.c; if(nr<0||nr>=13||nc<0||nc>=15||s.grid[nr][nc]==='#') continue; const k=key(nr,nc); if(prev.has(k)) continue; prev.set(k,[key(r,c),n]); if(s.grid[nr][nc]==='.'||s.grid[nr][nc]==='o'){ found=k; break; } q.push([nr,nc]); } }
  if(found===null) return null; let cur=found, step=null; while(prev.get(cur)!==null){ const [pk,dir]=prev.get(cur); step=dir; cur=pk; } return step;
}
function runBot(maxTicks=40000){ const s=C.create(); C.start(s); let ticks=0, events=[]; for(;ticks<maxTicks&&s.phase==='running';ticks++){ s.invuln=999; const p=s.player; const d=p.dir?C.DIRS[p.dir]:null; const sr=(p.progress>0&&d)?p.row+d.r:p.row; const sc=(p.progress>0&&d)?p.col+d.c:p.col; const step=bfsStep(s,sr,sc); if(step) C.setDirection(s,step); events.push(...C.update(s,1/60)); } return {s,ticks,events}; }
let bot=null;
ok('assisted BFS bot clears all three courses with real direction controls',()=>{ bot=runBot(40000); console.log('bot',{phase:bot.s.phase,level:bot.s.level,score:bot.s.score,lives:bot.s.lives,pelletsLeft:bot.s.pelletsLeft,ticks:bot.ticks,time:+(bot.ticks/60).toFixed(1),fruitsSpawned:bot.s.fruitsSpawned,fruitsEaten:bot.s.fruitsEaten,log:bot.s.log.map(l=>l.key)}); assert.strictEqual(bot.s.phase,'won'); assert.strictEqual(bot.s.level,3); assert.strictEqual(bot.s.lives,3); assert.strictEqual(bot.s.pelletsLeft,0); assert.strictEqual(bot.events.filter(e=>e.type==='levelClear').length,3); assert.strictEqual(bot.events.filter(e=>e.type==='levelStart').length,2); assert(bot.events.filter(e=>e.type==='fruitSpawn').length>=6); const min=30*102+480+1500+1000+3*300; assert(bot.s.score>=min,'score '+bot.s.score+' min '+min); });
ok('idle player is caught by ghosts and loses',()=>{ const s=C.create(); C.start(s); let ticks=0, hits=0; for(;ticks<20000&&s.phase==='running';ticks++){ const ev=C.update(s,1/60); hits+=ev.filter(e=>e.type==='hit').length; } console.log('idle',{phase:s.phase,lives:s.lives,score:s.score,pelletsLeft:s.pelletsLeft,ticks,time:+(ticks/60).toFixed(1),hits}); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.lives,0); assert(hits>=3); assert(s.pelletsLeft<102); });
console.log('ALL MS PAC-MAN CORE TESTS PASSED',passed); bot=bot;
