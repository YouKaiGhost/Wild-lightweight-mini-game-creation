/*
 * test_cluclu_core.js - Wild mini-game workshop core-logic test.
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

const fs=require('fs'),vm=require('vm'); const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/cluclu-core.js"),'utf8'),ctx); const C=ctx.window.CluCluCore;
const assert=(c,m)=>{ if(!c) throw new Error(m||'assert'); }; const DT=1/60;
// ---------- constants and stage sanity ----------
assert(C && C.W===720 && C.H===640 && C.HEADER_H===58 && C.COLS===11 && C.ROWS===9 && C.CELL===52 && C.GRID_X===74 && C.GRID_Y===108);
assert(C.STEP_TIME===0.14 && C.SWING_TIME===0.14 && C.TURN_BUFFER===0.85 && C.WAVE_COOLDOWN===0.5 && C.WAVE_RANGE===3 && C.STUN_TIME===4.0 && C.START_LIVES===3 && C.INVULN_TIME===1.5 && C.INGOT_POINTS===100 && C.UNIRA_POINTS===200 && C.ROOM_BONUS===500 && C.WIN_BONUS===1000 && C.LIFE_BONUS===300 && C.MAX_STAGE===3 && C.STAGES.length===3);
assert(C.cellX(0)===100 && C.cellY(0)===134 && C.cellX(10)===620 && C.cellY(8)===550);
assert(C.isPost(1,1) && C.isPost(9,7) && !C.isPost(2,1) && !C.isPost(1,2) && C.isLane(2,1) && C.isLane(1,2) && !C.isLane(2,2) && !C.isLane(-1,1) && !C.isLane(1,9));
const key=(c,r)=>c+','+r; const postSet=new Set(); for(let c=1;c<C.COLS;c+=2) for(let r=1;r<C.ROWS;r+=2) postSet.add(key(c,r));
assert(C.STAGES.map(s=>s.ingots.length).join(',')==='7,8,8'); assert(C.STAGES.map(s=>s.uniras.length).join(',')==='1,2,3'); assert(C.STAGES.map(s=>s.holes.length).join(',')==='1,1,2');
C.STAGES.forEach((st,i)=>{
  assert(st.id===i+1 && ['gate','star','vault'][i]===st.key && st.timeLimit>0 && st.name.length>0);
  assert(C.isPost(st.start.c,st.start.r) && C.DIRS[st.start.dir], 'start post');
  const off=C.DIRS[st.start.dir], n1={c:st.start.c+off.c,r:st.start.r+off.r}, n2={c:st.start.c+2*off.c,r:st.start.r+2*off.r};
  assert(C.isLane(n1.c,n1.r) && postSet.has(key(n2.c,n2.r)), 'start lane leads to a post');
  const ingSet=new Set(), holeSet=new Set(st.holes.map(h=>key(h.c,h.r)));
  st.holes.forEach(h=>{ assert(C.isLane(h.c,h.r) && !postSet.has(key(h.c,h.r)) && h.openAt>=0, 'hole lane '+key(h.c,h.r)); });
  st.ingots.forEach(g=>{ assert(C.isLane(g.c,g.r) && !postSet.has(key(g.c,g.r)), 'ingot is mid-lane '+key(g.c,g.r)); assert(!ingSet.has(key(g.c,g.r)),'dup ingot'); assert(!holeSet.has(key(g.c,g.r)),'ingot overlaps hole '+key(g.c,g.r)); assert(!(g.c===n1.c&&g.r===n1.r) && !(g.c===st.start.c&&g.r===st.start.r),'ingot at start'); ingSet.add(key(g.c,g.r)); });
  st.uniras.forEach(u=>{ assert(C.isLane(u.c,u.r) && C.DIRS[u.dir] && u.moveEvery>0, 'unira placement'); assert(!(u.c===st.start.c&&u.r===st.start.r), 'unira at start'); });
});
// ---------- create / start / counts ----------
let s=C.create(123);
assert(s.phase==='ready' && s.stage===1 && s.score===0 && s.lives===3 && s.maxStage===3 && s.timeLeft===C.STAGES[0].timeLimit && s.time===0 && s.log.length===0);
assert(s.player.c===1 && s.player.r===7 && s.player.dir==='right' && !s.player.moving && s.player.progress===0 && s.player.fromC===1 && s.player.fromR===7 && s.player.swing===0 && s.player.invuln===0);
assert(s.ingots.length===7 && s.ingots.every(g=>!g.taken) && s.holes.length===1 && !s.holes[0].open && s.uniras.length===1 && s.uniras[0].state==='active');
assert(C.setTurn(s,'up')===false && C.fireWave(s)===false);
const logs=C.start(s);
assert(s.phase==='playing' && logs.length===2 && logs[0].key==='cluclu.intro' && logs[1].key==='cluclu.stageStart' && logs[0].values!==s.log[0].values);
assert(s.player.c===2 && s.player.r===7 && s.player.dir==='right' && s.player.moving && s.player.fromC===1 && s.player.fromR===7 && s.player.progress===0 && s.score===0 && s.timeLeft===34);
const copy=C.counts(s); copy.player.c=99; copy.ingots[0].taken=true; copy.uniras[0].c=99; copy.holes[0].open=true; copy.log[0].key='x'; copy.log[0].values.a=1;
assert(s.player.c===2 && !s.ingots[0].taken && s.uniras[0].c===9 && !s.holes[0].open && s.log[0].key==='cluclu.intro' && s.log[0].values.a===undefined, 'counts deep copy');
assert(C.setTurn(s,'diagonal')===false && C.setTurn(s,'up')===true && s.wantDir==='up' && s.wantTimer===C.TURN_BUFFER);
// ---------- movement, buffered turn, swing, decay, bounce, chain ----------
function step(s, n=1){ let ev=[]; for(let i=0;i<n;i++){ if(s.phase!=='playing') break; ev=ev.concat(C.update(s,DT)); } return ev; }
function until(s, cond, max=2000){ const ev=[]; let n=0; while(s.phase==='playing' && !cond(s) && n<max){ ev.push(...C.update(s,DT)); n++; } return ev; }
s=C.create(); C.start(s); C.setTurn(s,'up');
let ev=until(s,()=>s.player.swing>0);
assert(s.player.c===3 && s.player.r===7 && s.player.dir==='up' && s.player.swing>0 && s.wantDir===null && !s.player.moving, 'turn at post begins swing '+JSON.stringify(s.player));
assert(ev.some(e=>e.type==='turn' && e.c===3 && e.r===7 && e.from==='right' && e.to==='up'));
const swingPos=s.player.c+','+s.player.r; step(s,3); assert(s.player.c+','+s.player.r===swingPos && s.player.swing>0, 'holds post during swing');
// press the same direction during swing: does not chain another swing; leaves up after swing ends
C.setTurn(s,'up'); ev=until(s,()=>s.player.c===3 && s.player.r===6);
assert(s.player.dir==='up' && s.player.moving && s.player.swing===0, 'released from post heading up '+JSON.stringify(s.player));
assert(!ev.some(e=>e.type==='turn'), 'same direction adds no extra turn');
// decays: queue a turn far from a post and let it expire before reach
s=C.create(); C.start(s); s.wantDir='up'; s.wantTimer=0.05; ev=step(s,30);
assert(s.wantDir===null && s.player.dir==='right' && s.player.r===7 && s.player.c>=4, 'wantDir expired, kept going straight '+JSON.stringify(s.player));
assert(!ev.some(e=>e.type==='turn'), 'expired direction did not turn');
// bounce at right boundary on row 7
s=C.create(); C.start(s); ev=until(s, ()=>s.player.dir==='left', 200);
const bounce=ev.find(e=>e.type==='bounce'); assert(bounce && bounce.c===10 && bounce.r===7 && bounce.from==='right' && bounce.to==='left', 'right boundary bounce '+JSON.stringify(bounce)); assert(s.player.dir==='left' && s.player.c===9 && s.player.r===7, 'bounced into post 9,7 '+JSON.stringify(s.player));
// reverse around a post + chain into a second turn during the swing
s=C.create(); C.start(s); C.setTurn(s,'left'); ev=until(s,()=>s.player.dir==='left' && s.player.swing>0);
assert(ev.some(e=>e.type==='turn' && e.from==='right' && e.to==='left' && e.c===3 && e.r===7) && s.player.c===3 && s.player.r===7, 'U-turn swing at post');
C.setTurn(s,'up'); // queued during the first swing: when release happens on the post, it turns again and swings
ev=until(s,()=>s.player.dir==='up' && s.player.swing>0 && ev.filter(e=>e.type==='turn').length===1);
assert(s.player.c===3 && s.player.r===7 && s.player.dir==='up', 'chained second turn on post '+JSON.stringify(s.player));
ev=until(s,()=>s.player.c===3 && s.player.r===6 && s.player.moving && s.player.swing===0);
assert(s.player.dir==='up' && s.player.r===6, 'leaves after chained swing');
// left boundary bounce (from row 7 heading left)
s=C.create(); C.start(s); s.player={c:0,r:7,dir:'left',fromC:1,fromR:7,moving:true,progress:0.139,invuln:0,swing:0}; s.wantDir=null; s.wantTimer=0;
ev=step(s,1); assert(s.player.dir==='right' && s.player.c===1 && s.player.r===7 && ev.some(e=>e.type==='bounce' && e.c===0 && e.from==='left' && e.to==='right'), 'left boundary bounce '+JSON.stringify(s.player));
// ---------- ingot pickup, stage clear, transitions, win ----------
s=C.create(); C.start(s); s.ingots.forEach((g,i)=>{ if(i<6) g.taken=true; }); // last ingot is (5,4)
s.uniras=[]; s.holes=[]; s.player={c:5,r:5,dir:'up',fromC:5,fromR:6,moving:true,progress:0.139,invuln:0,swing:0}; s.wantDir=null; s.wantTimer=0; s.score=0; s.lives=3; s.log=[];
ev=step(s,1);
assert(s.stage===2 && s.score===600 && s.ingots.length===8 && s.ingots.every(g=>!g.taken) && s.uniras.length===2 && s.holes.length===1 && !s.holes[0].open, 'room 1 clear -> room 2 '+JSON.stringify({stage:s.stage,score:s.score,ingots:s.ingots.length,uniras:s.uniras.length}));
assert(Math.abs(s.timeLeft-C.STAGES[1].timeLimit)<0.02 && s.elapsed===0 && s.wantDir===null && s.player.dir==='down' && s.player.c===1 && s.player.r===2 && s.player.moving && s.player.invuln>0.7 && s.player.c===1, 'room 2 fresh state '+JSON.stringify(s.player));
assert(s.log.map(e=>e.key).join(',')==='cluclu.stageClear,cluclu.stageStart', 'clear logs '+s.log.map(e=>e.key));
assert(ev.some(e=>e.type==='ingot' && e.id===7 && e.found===7 && e.total===7 && e.points===100) && ev.some(e=>e.type==='stageClear' && e.stage===1 && e.bonus===500 && e.nextStage===2) && ev.some(e=>e.type==='stageStart' && e.stage===2), 'clear events '+ev.map(e=>e.type));
// final room win with remaining-life bonus
s=C.create(); C.start(s); s.stage=3; s.def=C.STAGES[2]; s.ingots=C.STAGES[2].ingots.map((g,i)=>({id:i+1,c:g.c,r:g.r,taken:i<7,points:100})); s.uniras=[]; s.holes=[]; s.lives=2; s.score=1000; s.log=[]; s.timeLeft=10; s.elapsed=0;
s.player={c:5,r:7,dir:'up',fromC:5,fromR:7,moving:true,progress:0.139,invuln:0,swing:0}; s.wantDir=null; s.wantTimer=0;
ev=step(s,1);
assert(s.phase==='won' && s.won===true && s.reason==='ingots' && s.stage===3 && s.score===3200 && s.lives===2, 'final win bonus '+JSON.stringify({phase:s.phase,score:s.score}));
assert(s.log.map(e=>e.key).join(',')==='cluclu.stageClear,cluclu.matchWon' && s.log[1].values.score===3200);
const winEv=ev.find(e=>e.type==='matchEnd'); assert(winEv && winEv.won===true && winEv.bonus===1600 && winEv.score===3200, 'matchEnd win');
s=null; s=C.create(); C.start(s); s.stage=3; s.def=C.STAGES[2]; s.ingots=C.STAGES[2].ingots.map((g,i)=>({id:i+1,c:g.c,r:g.r,taken:i<7,points:100})); s.uniras=[]; s.holes=[]; s.lives=1; s.score=100; s.log=[]; s.player={c:5,r:7,dir:'up',fromC:5,fromR:7,moving:true,progress:0.139,invuln:0,swing:0}; s.wantDir=null; s.wantTimer=0;
ev=step(s,1); assert(s.phase==='won' && s.score===100+100+500+1000+300, 'one-life win bonus '+s.score);
// ---------- wave: ray range, cooldown, stun/refresh/wake ----------
function mkStage1(over={}){
  const st=C.create(); C.start(st); st.uniras=[]; st.holes=[]; st.ingots.forEach(g=>{ g.taken=true; }); st.score=0; st.timeLeft=30; st.elapsed=0; st.log=[]; st.player={c:5,r:5,dir:'up',fromC:5,fromR:5,moving:false,progress:0,invuln:0,swing:0}; st.wantDir=null; st.wantTimer=0; st.waveCooldown=0; st.player.swing=999; Object.assign(st,over); return st;
}
function unira(id,c,r,dir,state='active',moveEvery=99,stunTimer=0){ return {id,c,r,homeC:c,homeR:r,dir,homeDir:dir,moveEvery,moveTimer:0,state,stunTimer}; }
s=mkStage1({uniras:[unira(1,5,3,'left'),unira(2,5,2,'right'),unira(3,5,1,'left'),unira(4,5,4,'left'),unira(5,4,4,'left','gone')]});
// player at (5,5) post facing up: (5,4) dist1, (5,3) dist2, (5,2) dist3, (5,1) dist4, (4,4) not in ray, gone ignored
const wave=C.fireWave(s);
assert(wave && wave.type==='wave' && wave.c===5 && wave.r===5 && wave.dir==='up' && wave.cells.length===3 && wave.cells[0].c===5 && wave.cells[0].r===4 && wave.cells[2].r===2, 'wave geometry '+JSON.stringify(wave));
assert(wave.hits.sort().join(',')==='1,2,4' && s.uniras[0].state==='stunned' && s.uniras[0].stunTimer===4 && s.uniras[1].state==='stunned' && s.uniras[2].state==='active' && s.uniras[4].state==='gone', 'wave hits/range '+JSON.stringify({hits:wave.hits,st:s.uniras.map(u=>u.state)}));
assert(s.waveCooldown===0.5 && C.fireWave(s)===false, 'wave cooldown');
// advances 0.5s, cooldown clears, stun timer decays; refresh stun on already stunned
step(s,31); assert(s.waveCooldown===0, 'cooldown clears '+s.waveCooldown); const stBefore=s.uniras[0].stunTimer; assert(stBefore<3.6 && stBefore>3.3, 'stun decays '+stBefore);
const w2=C.fireWave(s); assert(w2 && w2.hits.includes(1) && s.uniras[0].stunTimer===4, 'refresh stun'); assert(s.uniras[2].state==='active');
// let stun expire: Unira 1 wakes at 4s after refresh
const wakeEv=until(s,()=>s.uniras[0].state==='active',1000); assert(wakeEv.some(e=>e.type==='uniraWake' && e.id===1), 'unira wakes');
assert(C.setTurn(mkStage1(),'nope')===false);
// ---------- push mechanics: to free cell, blocked push, wall KO, hole KO ----------
s=mkStage1({uniras:[unira(1,9,1,'right','stunned',99,2.5)]}); s.player={c:8,r:1,dir:'right',fromC:7,fromR:1,moving:true,progress:0.139,invuln:0,swing:0};
ev=step(s,1); assert(s.player.c===9 && s.player.r===1 && s.player.dir==='right' && s.score===0 && s.uniras[0].c===10 && s.uniras[0].r===1 && s.uniras[0].dir==='right' && s.uniras[0].state==='stunned', 'push to free cell '+JSON.stringify({p:s.player,u:s.uniras[0]}));
assert(ev.some(e=>e.type==='push' && e.id===1 && e.c===10 && e.dir==='right') && !ev.some(e=>e.type==='uniraKO'), 'push event');
// blocked by another Unira -> Bubbles bounces back, no push/KO
s=mkStage1({uniras:[unira(1,9,1,'right','stunned',99,2.5),unira(2,10,1,'left','active')]}); s.player={c:8,r:1,dir:'right',fromC:7,fromR:1,moving:true,progress:0.139,invuln:0,swing:0};
ev=step(s,1); assert(s.player.c===7 && s.player.r===1 && s.player.dir==='left' && s.uniras[0].c===9 && s.uniras[0].state==='stunned' && s.uniras[1].c===10, 'blocked push bounces '+JSON.stringify({p:s.player,u:s.uniras}));
assert(ev.some(e=>e.type==='bounce' && e.from==='right' && e.to==='left') && !ev.some(e=>e.type==='push' || e.type==='uniraKO'), 'blocked push events');
// wall KO: Unira at boundary cell (10,1), Bubbles enters from post (9,1) heading right
s=mkStage1({uniras:[unira(1,10,1,'right','stunned',99,2.5)]}); s.player={c:9,r:1,dir:'right',fromC:8,fromR:1,moving:true,progress:0.139,invuln:0,swing:0};
ev=step(s,1); const ko=ev.find(e=>e.type==='uniraKO');
assert(ko && ko.id===1 && ko.points===200 && ko.wall===true && ko.hole===false && ko.c===10 && ko.r===1 && ko.x===C.cellX(10) && ko.y===C.cellY(1), 'wall KO event '+JSON.stringify(ko));
assert(s.score===200 && s.uniras[0].state==='gone' && s.player.c===10 && s.player.r===1 && s.player.dir==='right' && s.lives===3, 'wall KO result '+JSON.stringify({score:s.score,p:s.player}));
// hole KO: open hole at (5,4), stunned Unira at (5,5), Bubbles at (5,6) heading up
s=mkStage1({holes:[{id:1,c:5,r:4,openAt:0,open:true}],uniras:[unira(1,5,5,'right','stunned',99,2.5)]}); s.player={c:5,r:6,dir:'up',fromC:5,fromR:7,moving:true,progress:0.139,invuln:0,swing:0};
ev=step(s,1); const hko=ev.find(e=>e.type==='uniraKO');
assert(hko && hko.hole===true && hko.wall===false && hko.c===5 && hko.r===5 && s.score===200 && s.uniras[0].state==='gone' && s.player.c===5 && s.player.r===5, 'hole KO '+JSON.stringify({hko,score:s.score,p:s.player}));
// ---------- holes: delayed opening, safe when closed, hit when open, reset on hit ----------
s=mkStage1({holes:[{id:1,c:5,r:4,openAt:0.05,open:false}]}); s.player={c:1,r:7,dir:'right',fromC:1,fromR:7,moving:true,progress:0,invuln:0,swing:0};
ev=step(s,5); assert(ev.some(e=>e.type==='holeOpen' && e.id===1 && e.c===5 && e.r===4) && s.holes[0].open===true, 'hole opens event');
assert(step(s,5).filter(e=>e.type==='holeOpen').length===0, 'hole opens once');
// closed hole is safe
s=mkStage1({holes:[{id:1,c:5,r:4,openAt:20,open:false}]}); s.player={c:5,r:5,dir:'up',fromC:5,fromR:6,moving:true,progress:0.139,invuln:0,swing:0};
ev=step(s,1); assert(s.player.c===5 && s.player.r===4 && s.lives===3 && !ev.some(e=>e.type==='hit') && s.holes[0].open===false, 'closed hole is safe');
// open hole hit, reset keeps taken ingots/score/lives decremented, restores timer and invulnerability
s=mkStage1({holes:[{id:1,c:5,r:4,openAt:0,open:true}],score:450}); s.ingots[0].taken=false; s.ingots[1].taken=false; s.lives=3; s.timeLeft=12; s.elapsed=7; s.wantDir='up'; s.wantTimer=0.5;
s.player={c:5,r:5,dir:'up',fromC:5,fromR:6,moving:true,progress:0.139,invuln:0,swing:0};
ev=step(s,1); const hh=ev.find(e=>e.type==='hit');
assert(hh && hh.reason==='hole' && hh.lives===2 && hh.x===C.cellX(5) && hh.y===C.cellY(4), 'hole hit event '+JSON.stringify(hh));
assert(s.lives===2 && s.phase==='playing' && s.score===450 && s.ingots[0].taken===false && s.ingots[1].taken===false, 'hole hit keeps state');
assert(s.player.c===2 && s.player.r===7 && s.player.dir==='right' && s.player.moving && s.player.invuln>1.4 && s.wantDir===null && s.timeLeft>29.9 && s.elapsed<0.02 && s.holes[0].open===true, 'hole hit resets Bubbles/timer '+JSON.stringify({p:s.player,timeLeft:s.timeLeft,elapsed:s.elapsed}));
assert(ev.some(e=>e.type==='respawn' && e.x===C.cellX(1) && e.y===C.cellY(7) && e.lives===2), 'respawn event '+JSON.stringify(ev.filter(e=>e.type==='respawn')));
assert(s.log.slice(-1)[0].key==='cluclu.hit' && s.log.slice(-1)[0].values.lives===2, 'hit log');
// ---------- Unira contact, invulnerability pass-through, shared-cell expiry, last-life loss, timer loss ----------
// contact when moving into active Unira
s=mkStage1({uniras:[unira(1,3,7,'left')],score:250}); s.ingots[0].taken=false; s.player={c:2,r:7,dir:'right',fromC:1,fromR:7,moving:true,progress:0.139,invuln:0,swing:0}; s.lives=3; s.timeLeft=25; s.log=[];
ev=step(s,1); const uh=ev.find(e=>e.type==='hit');
assert(uh && uh.reason==='unira' && uh.lives===2 && uh.x===C.cellX(2) && uh.y===C.cellY(7), 'unira hit '+JSON.stringify(uh));
assert(s.lives===2 && s.score===250 && s.ingots[0].taken===false && s.player.c===2 && s.player.r===7 && s.player.dir==='right' && s.player.invuln>1.4 && s.player.moving && s.timeLeft>24.9, 'unira hit resets position/timer '+JSON.stringify({p:s.player,timeLeft:s.timeLeft}));
assert(s.uniras[0].c===3 && s.uniras[0].r===7 && s.uniras[0].state==='active' && s.log.slice(-1)[0].key==='cluclu.hit' && s.log.slice(-1)[0].values.lives===2, 'unira reset and log');
// invulnerable pass-through: after respawn, Bubbles crosses the active Unira at (3,7) without another hit and moves on
ev=step(s,12); assert(s.lives===2 && s.player.c===3 && s.player.r===7, 'passes through while invulnerable '+JSON.stringify(s.player));
ev=step(s,10); assert(s.lives===2 && s.player.c>=4 && s.player.r===7, 'continues past overlapping unira '+JSON.stringify(s.player));
// shared-cell check when invulnerability runs out while an active Unira is on Bubbles's cell
s=mkStage1({uniras:[unira(1,9,5,'left','active',0.03)]}); s.uniras[0].moveTimer=0.02; s.player={c:8,r:5,dir:'right',fromC:7,fromR:5,moving:true,progress:0.01,invuln:0.02,swing:0}; s.lives=3; s.timeLeft=30;
ev=step(s,1); assert(s.uniras[0].c===8 && s.uniras[0].r===5 && s.lives===3 && s.player.invuln>0, 'unira moved onto invulnerable Bubbles '+JSON.stringify({u:s.uniras[0],p:s.player}));
ev=step(s,1); const sh=ev.find(e=>e.type==='hit'); assert(sh && sh.reason==='unira' && s.lives===2, 'shared cell hit once invulnerability expires '+JSON.stringify({ev,lives:s.lives}));
// last-life loss on Unira contact
s=mkStage1({uniras:[unira(1,3,7,'left')],score:600}); s.ingots[0].taken=false; s.lives=1; s.player={c:2,r:7,dir:'right',fromC:1,fromR:7,moving:true,progress:0.139,invuln:0,swing:0}; s.log=[];
ev=step(s,1); const me=ev.find(e=>e.type==='matchEnd');
assert(s.phase==='lost' && s.won===false && s.reason==='unira' && s.lives===0 && me && me.won===false && me.score===600 && me.reason==='unira', 'last-life unira loss '+JSON.stringify({phase:s.phase,reason:s.reason,me}));
assert(s.log.map(e=>e.key).join(',')==='cluclu.hit,cluclu.matchLost' && s.log[0].values.lives===0 && s.log[1].values.score===600 && !s.player.moving, 'loss log');
// time loss and reset timer
s=mkStage1({score:100}); s.timeLeft=0.01; s.elapsed=3; ev=step(s,1); const th=ev.find(e=>e.type==='hit'); assert(th && th.reason==='time' && s.lives===2 && s.timeLeft===34 && s.player.c===2 && s.player.r===7 && s.player.invuln>1.4, 'timeout hit and reset '+JSON.stringify({th,timeLeft:s.timeLeft,p:s.player}));
s=mkStage1({score:100}); s.lives=1; s.timeLeft=0.01; s.log=[]; ev=step(s,1); assert(s.phase==='lost' && s.reason==='time' && s.lives===0 && ev.some(e=>e.type==='matchEnd' && !e.won && e.reason==='time') && s.log.map(e=>e.key).join(',')==='cluclu.hit,cluclu.matchLost', 'timeout last-life loss');
// Unira patrol reversal at boundary and double reversal in a tick (cap)
s=mkStage1({uniras:[unira(1,10,5,'right','active',0.1)]}); s.player={c:1,r:1,dir:'right',fromC:1,fromR:1,moving:false,progress:0,invuln:99,swing:0}; s.wantDir=null;
ev=step(s,7); assert(s.uniras[0].c===9 && s.uniras[0].r===5 && s.uniras[0].dir==='left', 'unira bounces at right wall '+JSON.stringify(s.uniras[0]));
// ---------- full deterministic bot run (turns buffered at mid-lanes, waves on active ray) ----------
function planRoom(st, remaining, blocked) {
  const ing=remaining; const idx=new Map(ing.map((g,i)=>[key(g.c,g.r),i])); const start=st.start, full=(1<<ing.length)-1;
  const off=C.DIRS[start.dir]; const nc=start.c+off.c, nr=start.r+off.r, npc=start.c+2*off.c, npr=start.r+2*off.r;
  if(blocked.has(key(nc,nr))||blocked.has(key(npc,npr))) return null;
  let mask0=0; if(idx.has(key(nc,nr))) mask0|=1<<idx.get(key(nc,nr));
  const first={dir:start.dir,from:[start.c,start.r],mid:[nc,nr],to:[npc,npr],turn:null};
  if(full===0) return [first];
  const q=[{c:npc,r:npr,mask:mask0}], seen=new Set([key(npc,npr)+'|'+mask0]), prev=new Map(); let goal=null;
  while(q.length){ const cur=q.shift(); const ck=key(cur.c,cur.r)+'|'+cur.mask; if(cur.mask===full){goal=cur;break;}
    for(const [dn,d] of Object.entries(C.DIRS)){ const mc=cur.c+d.c, mr=cur.r+d.r; if(blocked.has(key(mc,mr))) continue; const qc=cur.c+2*d.c, qr=cur.r+2*d.r; if(!postSet.has(key(qc,qr))||blocked.has(key(qc,qr))) continue;
      let m=cur.mask; if(idx.has(key(mc,mr))) m|=1<<idx.get(key(mc,mr)); const k=key(qc,qr)+'|'+m; if(seen.has(k)) continue; seen.add(k);
      prev.set(k,{from:ck,dir:dn,fromC:cur.c,fromR:cur.r,mid:[mc,mr],to:[qc,qr]}); q.push({c:qc,r:qr,mask:m}); } }
  if(!goal) return null;
  const steps=[]; let k=key(goal.c,goal.r)+'|'+goal.mask; while(prev.has(k)&&prev.get(k)){ const e=prev.get(k); steps.unshift(e); k=e.from; }
  const segs=[first, ...steps.map(e=>({dir:e.dir,from:[e.fromC,e.fromR],mid:e.mid,to:e.to}))];
  for(let i=0;i<segs.length-1;i++) segs[i].turn=segs[i+1].dir;
  return segs;
}
function rayActive(st){ const p=st.player, d=C.DIRS[p.dir]; const out=[]; for(let k=1;k<=C.WAVE_RANGE;k++){ const c=p.c+d.c*k, r=p.r+d.r*k; const u=st.uniras.find(u=>u.state==='active'&&u.c===c&&u.r===r); if(u) out.push(u); } return out; }
function runBot(maxTicks=3000){
  const st=C.create(); C.start(st); const allEvents=[]; let tick=0, plan=null, planRoomId=-1, planSeg=0, queuedFor=-1;
  function resetPlan(){ const remaining=st.ingots.filter(g=>!g.taken); const blocked=new Set(st.holes.filter(h=>h.open||h.openAt<=0.5).map(h=>key(h.c,h.r))); plan=planRoom(st.def,remaining,blocked); planRoomId=st.stage; planSeg=0; queuedFor=-1; }
  resetPlan();
  while(tick<maxTicks && st.phase==='playing'){
    const p=st.player;
    if(!plan || planRoomId!==st.stage) resetPlan();
    if(!plan) throw new Error('bot has no plan at tick '+tick+' stage '+st.stage);
    const seg=plan[planSeg];
    if(seg){
      if(p.c===seg.mid[0] && p.r===seg.mid[1] && seg.turn && queuedFor!==planSeg){ C.setTurn(st,seg.turn); queuedFor=planSeg; }
      if(p.c===seg.to[0] && p.r===seg.to[1] && planSeg+1<plan.length) planSeg+=1;
    }
    if(st.waveCooldown<=0 && rayActive(st).length) C.fireWave(st);
    const ev=C.update(st,DT); allEvents.push(...ev); tick++;
    for(const e of ev){ if(e.type==='hit'){ resetPlan(); } if(e.type==='stageClear' && e.nextStage){ plan=null; } }
  }
  return {st,allEvents,tick};
}
const b1=runBot(), b2=runBot();
assert(b1.st.phase==='won' && b1.st.stage===3 && b1.st.lives===3 && b1.st.score===5700 && b1.st.won===true && b1.st.reason==='ingots', 'bot win stats '+JSON.stringify({phase:b1.st.phase,stage:b1.st.stage,lives:b1.st.lives,score:b1.st.score,tick:b1.tick}));
assert(b1.st.ingots.every(g=>g.taken) && b1.st.log.slice(-2).map(e=>e.key).join(',')==='cluclu.stageClear,cluclu.matchWon' && b1.st.log.slice(-1)[0].values.score===5700, 'bot final log/ingots');
assert(!b1.allEvents.some(e=>e.type==='hit'), 'bot takes no hits'); assert(b1.allEvents.filter(e=>e.type==='stageClear').length===3 && b1.allEvents.filter(e=>e.type==='matchEnd'&&e.won).length===1, 'bot clear events');
assert(b2.st.score===b1.st.score && b2.tick===b1.tick && Math.abs(b2.st.time-b1.st.time)<1e-12 && b2.st.lives===b1.st.lives && b2.allEvents.length===b1.allEvents.length, 'deterministic bot runs');
console.log('cluclu core assertions passed; bot score',b1.st.score,'time',b1.st.time.toFixed(2),'lives',b1.st.lives,'ticks',b1.tick,'waves',b1.allEvents.filter(e=>e.type==='wave').length,'pushes',b1.allEvents.filter(e=>e.type==='push').length,'turns',b1.allEvents.filter(e=>e.type==='turn').length);
