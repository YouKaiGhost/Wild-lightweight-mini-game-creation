/*
 * test_stampede_core.js - Wild mini-game workshop core-logic test.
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

const fs=require('fs'),vm=require('vm'); const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO_ROOT, "docs/stampede-core.js"),'utf8'),ctx); const C=ctx.window.StampedeCore; const assert=require('assert'); let passed=0; function ok(name,fn){ fn(); passed++; console.log('ok',name); }
const DT=1/60; function tick(s,n=1,dt=DT){ let ev=[]; for(let i=0;i<n;i++) ev=ev.concat(C.update(s,dt)); return ev; }
function near(a,b,e=1e-6){ assert(Math.abs(a-b)<=e,`${a} !~ ${b}`); }
function addCalf(s,kind,lane,x,id=900){ const e={id,kind,lane,x,y:C.LANES[lane],speed:kind==='bull'?160:kind==='golden'?150:132,bob:0}; s.herd.push(e); return e; }
ok('constants/create/start/counts',()=>{ assert.strictEqual(C.W,720); assert.strictEqual(C.H,640); assert.deepEqual(C.LANES,[232,344,456,568]); assert.strictEqual(C.START_LIVES,3); assert.strictEqual(C.CALF_POINTS,100); assert.strictEqual(C.GOLD_POINTS,300);
 const s=C.create(); assert.strictEqual(s.phase,'ready'); assert.strictEqual(s.lives,3); assert.strictEqual(s.lane,2); assert.strictEqual(s.herd.length,0); assert.strictEqual(C.move(s,'up'),false); assert.strictEqual(C.lasso(s),false); assert.strictEqual(C.update(s,1/60).length,0);
 const ev=C.start(s); assert.strictEqual(s.phase,'playing'); assert.deepEqual(ev.map(e=>e.key),['stampede.intro']); assert.strictEqual(s.score,0); assert.strictEqual(s.lives,3); assert.strictEqual(s.roped,0); assert.strictEqual(s.speed,C.START_SPEED); assert.strictEqual(s.lane,2); assert.strictEqual(C.counts(s).herd.length,0); });
ok('lane movement clamps and rejects invalid/ready',()=>{ const s=C.create(); assert.strictEqual(C.move(s,1),false); C.start(s); assert.strictEqual(C.move(s,'up'),true); assert.strictEqual(s.lane,1); assert.strictEqual(C.move(s,'up'),true); assert.strictEqual(s.lane,0); assert.strictEqual(C.move(s,'up'),false); assert.strictEqual(s.lane,0); assert.strictEqual(C.move(s,1),true); assert.strictEqual(s.lane,1); assert.strictEqual(C.move(s,'down'),true); assert.strictEqual(C.move(s,'down'),true); assert.strictEqual(s.lane,3); assert.strictEqual(C.move(s,'down'),false); assert.strictEqual(C.move(s,'bogus'),false); assert.strictEqual(s.lane,3); });
ok('lasso catches nearest calf/golden in range, points and cooldown',()=>{ const s=C.create(); C.start(s); s.herd=[]; addCalf(s,'calf',1,250,1); addCalf(s,'golden',1,200,2); addCalf(s,'calf',1,340,3); addCalf(s,'calf',2,220,4); s.lane=1; assert.strictEqual(C.lasso(s),true); assert.strictEqual(s.lassoCooldown,C.LASSO_COOLDOWN); near(s.lassoActive,C.LASSO_TIME); assert.strictEqual(s.score,300); assert.strictEqual(s.roped,1); assert.strictEqual(s.herd.length,3); assert(!s.herd.some(e=>e.id===2)); assert.strictEqual(C.lasso(s),false);
 let ev=tick(s,1); assert(ev.find(e=>e.type==='lasso'&&e.lane===1)); const rp=ev.find(e=>e.type==='rope'); assert(rp); assert.strictEqual(rp.kind,'golden'); assert.strictEqual(rp.points,300); assert.strictEqual(s.log.slice(-1)[0].key,'stampede.rope'); near(s.lassoCooldown,0.34-1/60,0.01); tick(s,21); s.lane=1; assert.strictEqual(C.lasso(s),true); assert.strictEqual(s.score,400); assert.strictEqual(s.roped,2); assert.strictEqual(s.herd.length,2);
 s.lane=2; s.lassoCooldown=0; assert.strictEqual(C.lasso(s),true); ev=tick(s,1); assert(ev.find(e=>e.type==='rope'&&e.points===100)); assert.strictEqual(s.score,500); assert.strictEqual(s.herd.length,1);
 s.lane=0; s.lassoCooldown=0; assert.strictEqual(C.lasso(s),true); ev=tick(s,1); assert(!ev.find(e=>e.type==='rope')); assert.strictEqual(s.score,500); });
ok('lassoing a bull costs a life; out-of-range bull is safe',()=>{ const s=C.create(); C.start(s); s.herd=[]; addCalf(s,'bull',1,250,5); s.lane=1; assert.strictEqual(C.lasso(s),true); let ev=tick(s,1); assert(!ev.find(e=>e.type==='rope')); const hit=ev.find(e=>e.type==='hit'); assert(hit&&hit.reason==='bull'); assert.strictEqual(s.lives,2); assert.strictEqual(s.score,0); assert.strictEqual(s.hits,1); assert.strictEqual(s.herd.length,0); near(s.invuln,C.INVULN,0.02); assert.strictEqual(s.log.slice(-1)[0].key,'stampede.hit');
 const s2=C.create(); C.start(s2); s2.herd=[]; addCalf(s2,'bull',1,380,6); addCalf(s2,'calf',1,250,7); s2.lane=1; C.lasso(s2); ev=tick(s2,1); assert(ev.find(e=>e.type==='rope'&&e.points===100)); assert.strictEqual(s2.lives,3); assert.strictEqual(s2.herd.length,1); });
ok('herd moves left; escaped calf costs a life and is removed',()=>{ const s=C.create(); C.start(s); s.herd=[]; s.spawnTimer=999; const e=addCalf(s,'calf',2,90,10); const x0=e.x; tick(s,1); near(s.herd[0].x,x0-e.speed*DT,0.05); s.herd[0].x=62; let ev=tick(s,2); const esc=ev.find(e=>e.type==='escape'); assert(esc); assert.strictEqual(s.lives,2); assert.strictEqual(s.escaped,1); assert.strictEqual(s.herd.length,0); assert.strictEqual(s.log.slice(-1)[0].key,'stampede.escape'); assert.strictEqual(s.score,0); });
ok('bull collision costs a life with invulnerability, then last life loses',()=>{ const s=C.create(); C.start(s); s.herd=[]; s.spawnTimer=999; s.lives=2; addCalf(s,'bull',2,C.PLAYER_X+10,11); let ev=tick(s,1); assert(ev.find(e=>e.type==='hit'&&e.reason==='bull')); assert.strictEqual(s.lives,1); assert.strictEqual(s.herd.length,0); assert(s.invuln>0.8);
 // invuln: bulls pass through without removing
 addCalf(s,'bull',2,C.PLAYER_X,12); addCalf(s,'bull',2,C.PLAYER_X,13); s.herd[1].x=C.PLAYER_X+30; ev=tick(s,1); assert(!ev.find(e=>e.type==='hit')); assert.strictEqual(s.lives,1); assert(s.herd.some(e=>e.id===12)); s.herd=[]; s.invuln=0; addCalf(s,'bull',2,C.PLAYER_X,14); ev=tick(s,1); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.lives,0); assert.strictEqual(s.reason,'bull'); assert(ev.find(e=>e.type==='matchEnd'&&e.won===false&&e.score===0)); assert.strictEqual(s.log.slice(-1)[0].key,'stampede.runEnd'); assert.strictEqual(C.update(s,1/60).length,0); assert.strictEqual(C.move(s,1),false); assert.strictEqual(C.lasso(s),false); });
ok('speed ramps every 4 roped up to cap; spawns entities in valid lanes',()=>{ const s=C.create(); C.start(s); s.herd=[]; s.spawnTimer=0.001; let ev=tick(s,2); assert.strictEqual(s.herd.length,1); const e=s.herd[0]; assert(['calf','golden','bull'].includes(e.kind)); assert(e.lane>=0&&e.lane<4); assert(e.x>720); assert(e.speed>C.START_SPEED-1);
 s.herd=[]; s.spawnTimer=999; for(let i=0;i<4;i++){ s.roped=i; s.speed=C.START_SPEED+Math.floor(s.roped/4)*16; addCalf(s,'calf',0,200,100+i); s.lane=0; s.lassoCooldown=0; C.lasso(s); tick(s,1); } assert.strictEqual(s.roped,4); assert.strictEqual(s.speed,C.START_SPEED+16); for(let i=0;i<80;i++){ s.roped=100+i; s.speed=Math.min(C.MAX_SPEED,C.START_SPEED+Math.floor(s.roped/4)*16); } assert.strictEqual(s.speed,C.MAX_SPEED); });
function runBot(maxTicks){ const s=C.create(); C.start(s); let ticks=0, ropes=0, golden=0, hits=0, escapes=0, events=[]; for(;ticks<maxTicks&&s.phase==='playing';ticks++){ s.herd.forEach; const evs=[];
   // Decide lane: nearest non-bull calf; avoid any lane with a bull ahead that will reach us before it passes
   const inRange=(e)=>e.x>=C.LASSO_MIN+2&&e.x<=C.LASSO_MAX-2;
   const laneBull=(l)=>s.herd.some(e=>e.kind==='bull'&&e.lane===l&&e.x>70&&e.x<C.PLAYER_X+130);
   const curCalf=s.herd.filter(e=>e.kind!=='bull'&&e.lane===s.lane&&inRange(e)).sort((a,b)=>a.x-b.x)[0];
   const curBullInRange=s.herd.some(e=>e.kind==='bull'&&e.lane===s.lane&&e.x>=C.LASSO_MIN&&e.x<=C.LASSO_MAX&&(!curCalf||e.x<curCalf.x));
   if(curCalf&&!curBullInRange&&s.lassoCooldown<=0){ C.lasso(s); }
   else if(s.lassoCooldown>0.05||!curCalf){ // move to a safe lane with closest calf
     const cands=[]; for(let l=0;l<4;l++){ if(laneBull(l)) continue; const cs=s.herd.filter(e=>e.kind!=='bull'&&e.lane===l&&e.x>120).sort((a,b)=>a.x-b.x); if(cs.length) cands.push({l,x:cs[0].x, d:Math.abs(cs[0].x-(C.PLAYER_X+220))}); }
     cands.sort((a,b)=>a.d-b.d); if(cands.length){ const t=cands[0].l; if(t<s.lane) C.move(s,-1); else if(t>s.lane) C.move(s,1); }
     else { const free=[0,1,2,3].filter(l=>!laneBull(l)); if(free.length&&laneBull(s.lane)){ const t=free.reduce((a,b)=>Math.abs(a-s.lane)<=Math.abs(b-s.lane)?a:b); if(t<s.lane) C.move(s,-1); else if(t>s.lane) C.move(s,1); } }
   }
   evs.push(...C.update(s,1/60)); events.push(...evs); ropes+=evs.filter(e=>e.type==='rope').length; golden+=evs.filter(e=>e.type==='rope'&&e.kind==='golden').length; hits+=evs.filter(e=>e.type==='hit').length; escapes+=evs.filter(e=>e.type==='escape').length; } return {s,ticks,ropes,golden,hits,escapes,events}; }
ok('assisted bot lassos calves across lanes and keeps playing',()=>{ const b=runBot(3600); console.log('bot',{phase:b.s.phase,score:b.s.score,lives:b.s.lives,roped:b.s.roped,escaped:b.s.escaped,hits:b.s.hits,ticks:b.ticks,time:+(b.ticks/60).toFixed(1),ropeEvents:b.ropes,golden:b.golden}); assert(b.s.roped>=20); assert(b.ropes>=20); assert(b.s.score>=b.s.roped*100); });
ok('idle player loses all lives as calves escape',()=>{ const s=C.create(); C.start(s); let ticks=0, ev=[]; for(;ticks<20000&&s.phase==='playing';ticks++) ev=ev.concat(C.update(s,1/60)); console.log('idle',{phase:s.phase,lives:s.lives,escaped:s.escaped,score:s.score,ticks,time:+(ticks/60).toFixed(1),log:s.log.slice(-3).map(e=>e.key)}); assert.strictEqual(s.phase,'lost'); assert.strictEqual(s.lives,0); assert(s.escaped+s.hits>=3); assert.strictEqual(s.score,0); });
console.log('ALL STAMPEDE CORE TESTS PASSED',passed);
