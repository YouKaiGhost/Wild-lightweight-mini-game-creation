(function(){
const W=720,H=640,HEADER_H=64,COLS=11,FLOORS=5,CELL_W=52,GRID_LEFT=74,FLOOR_Y=[532,444,356,268,180],LADDERS=[2,8],MAX_STAGE=3,START_LIVES=3,MAX_LOG=24,START_COL=5,PLAYER_STEP=0.14,ACTION_COOLDOWN=0.2,HOLE_TIME=6,TRAP_TIME=2.6;
const STAGES=[{aliens:4,speed:0.34},{aliens:5,speed:0.29},{aliens:6,speed:0.24}];
function rng(seed){let v=seed>>>0;return()=>{v+=0x6D2B79F5;let r=Math.imul(v^(v>>>15),1|v);r^=r+Math.imul(r^(r>>>7),61|r);return((r^(r>>>14))>>>0)/4294967296;};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function log(s,k,v,kind){s.log.push({key:k,values:v||{},kind:kind||'narration'});if(s.log.length>MAX_LOG)s.log.shift();}
function aliensLeft(s){return s.aliens.filter(a=>!a.out).length;}
function findHole(s,floor,col){return s.holes.find(h=>h.floor===floor&&h.col===col);}
function tileX(col){return GRID_LEFT+col*CELL_W+CELL_W/2;}
function setupStage(s,stage,logIt){const def=STAGES[stage-1];s.stage=stage;s.player={col:START_COL,floor:0,dirX:0,dirY:0,stepTimer:0,face:1};s.actionTimer=0;s.invuln=0;s.holes=[];s.nextHoleId=1;s.alienStep=def.speed;s.aliensTotal=def.aliens;s.aliens=[];const slots=[];for(let f=2;f<FLOORS;f++)for(let c=0;c<COLS;c++){if(!LADDERS.includes(c))slots.push({floor:f,col:c});}for(let i=slots.length-1;i>0;i--){const j=Math.floor(s.rng()*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]];}const chosen=slots.slice(0,def.aliens);s.aliens=chosen.map((p,i)=>({id:i+1,floor:p.floor,col:p.col,dir:i%2?-1:1,stepTimer:0.55+i*0.22,pause:0,state:'walking',out:false,phase:s.rng()*Math.PI*2}));if(logIt)log(s,'spanic.stageStart',{stage,aliens:def.aliens},'system');}
function create(seed){const actual=Number.isFinite(seed)?seed>>>0:Date.now()>>>0;const s={seed:actual,rng:rng(actual),phase:'ready',stage:1,maxStage:MAX_STAGE,score:0,lives:START_LIVES,player:{col:START_COL,floor:0,dirX:0,dirY:0,stepTimer:0,face:1},actionTimer:0,invuln:0,aliens:[],aliensTotal:STAGES[0].aliens,alienStep:STAGES[0].speed,holes:[],nextHoleId:1,time:0,log:[]};setupStage(s,1,false);s.log=[];return s;}
function start(s){s.rng=rng(s.seed);s.phase='playing';s.stage=1;s.score=0;s.lives=START_LIVES;s.time=0;s.log=[];log(s,'spanic.intro',{},'system');setupStage(s,1,true);return s.log.slice();}
function setDir(s,dx,dy){if(s.phase!=='playing'){s.player.dirX=0;s.player.dirY=0;return;}let x=clamp(Number.isFinite(dx)?dx:0,-1,1),y=clamp(Number.isFinite(dy)?dy:0,-1,1);if(x&&y)y=0;s.player.dirX=x;s.player.dirY=y;}
function loseLife(s){if(s.phase!=='playing')return[];const old={floor:s.player.floor,col:s.player.col};s.lives--;log(s,'spanic.hit',{lives:s.lives},'bad');const ev=[{type:'hit',lives:s.lives,floor:old.floor,col:old.col}];if(s.lives<=0){s.phase='lost';log(s,'spanic.matchLost',{score:s.score},'bad');ev.push({type:'matchEnd',won:false,score:s.score});return ev;}s.player={col:START_COL,floor:0,dirX:0,dirY:0,stepTimer:0,face:1};s.invuln=1.7;s.aliens.forEach(a=>{if(a.state==='walking')a.pause=1.2;});return ev;}
function finish(s){const bonus=500*s.stage;s.score+=bonus;log(s,'spanic.stageClear',{stage:s.stage,bonus},'good');const ev=[{type:'stageClear',stage:s.stage,bonus,nextStage:s.stage<MAX_STAGE?s.stage+1:null}];if(s.stage>=MAX_STAGE){s.phase='won';const wb=1500+s.lives*250;s.score+=wb;log(s,'spanic.matchWon',{score:s.score},'good');ev.push({type:'matchEnd',won:true,score:s.score,bonus:wb});return ev;}setupStage(s,s.stage+1,true);ev.push({type:'stageStart',stage:s.stage});return ev;}
function dig(s){if(s.phase!=='playing'||s.actionTimer>0)return[];const p=s.player,ev=[];s.actionTimer=ACTION_COOLDOWN;const hole=findHole(s,p.floor,p.col);if(hole){if(hole.alienId!==null){const a=s.aliens.find(x=>x.id===hole.alienId);if(a&&!a.out){a.out=true;a.state='out';s.score+=200;log(s,'spanic.squash',{left:aliensLeft(s),total:s.aliensTotal,points:200},'good');ev.push({type:'squash',floor:p.floor,col:p.col,points:200,left:aliensLeft(s),total:s.aliensTotal});}}else{log(s,'spanic.fill',{left:aliensLeft(s),total:s.aliensTotal},'system');ev.push({type:'fill',floor:p.floor,col:p.col});}s.holes=s.holes.filter(h=>h.id!==hole.id);if(aliensLeft(s)===0)ev.push(...finish(s));return ev;}if(p.floor>0){s.holes.push({id:s.nextHoleId++,floor:p.floor,col:p.col,timer:HOLE_TIME,trapTimer:0,alienId:null});log(s,'spanic.dig',{floor:p.floor+1,col:p.col+1},'system');ev.push({type:'dig',floor:p.floor,col:p.col});}return ev;}
function collide(s,ev){if(s.invuln>0)return false;for(const a of s.aliens){if(!a.out&&a.state==='walking'&&a.floor===s.player.floor&&a.col===s.player.col){ev.push(...loseLife(s));return true;}}return false;}
function trapAlien(s,a,hole,ev){hole.alienId=a.id;hole.trapTimer=TRAP_TIME;a.state='trapped';a.col=hole.col;a.floor=hole.floor;log(s,'spanic.trap',{left:aliensLeft(s),total:s.aliensTotal},'good');ev.push({type:'trap',floor:hole.floor,col:hole.col});}
function update(s,dt){if(s.phase!=='playing'||!Number.isFinite(dt)||dt<=0)return[];const step=Math.min(dt,0.1),ev=[];s.time+=step;s.actionTimer=Math.max(0,s.actionTimer-step);s.invuln=Math.max(0,s.invuln-step);
 // holes first: close empty holes or release trapped aliens
 const remaining=[];
 for(const hole of s.holes){let keep=true;if(hole.alienId===null){hole.timer-=step;if(hole.timer<=0){keep=false;log(s,'spanic.close',{},'system');ev.push({type:'close',floor:hole.floor,col:hole.col});}}else{hole.trapTimer-=step;if(hole.trapTimer<=0){const a=s.aliens.find(x=>x.id===hole.alienId);if(a&&!a.out&&a.state==='trapped'){a.state='walking';a.pause=0.35;a.stepTimer=s.alienStep;log(s,'spanic.escape',{left:aliensLeft(s),total:s.aliensTotal},'bad');ev.push({type:'escape',floor:hole.floor,col:hole.col});}keep=false;}}if(keep)remaining.push(hole);}
 s.holes=remaining;
 const p=s.player;p.stepTimer=Math.max(0,p.stepTimer-step);
 if(p.stepTimer<=0&&(p.dirX||p.dirY)){if(p.dirX){const nc=clamp(p.col+p.dirX,0,COLS-1);p.face=p.dirX>0?1:-1;if(nc!==p.col){p.col=nc;p.stepTimer=PLAYER_STEP;}}else if(p.dirY){if(LADDERS.includes(p.col)){const nf=p.floor+p.dirY;if(nf>=0&&nf<FLOORS){p.floor=nf;p.stepTimer=PLAYER_STEP*1.15;}}}}
 if(collide(s,ev))return ev;
 for(const a of s.aliens){if(a.out||a.state!=='walking')continue;if(a.pause>0){a.pause=Math.max(0,a.pause-step);continue;}a.stepTimer-=step;if(a.stepTimer>0)continue;a.stepTimer=s.alienStep;
   const here=findHole(s,a.floor,a.col);if(here&&here.alienId===null){trapAlien(s,a,here,ev);continue;}
   if(LADDERS.includes(a.col)&&a.floor!==p.floor){const dir=Math.sign(p.floor-a.floor);const nf=clamp(a.floor+dir,0,FLOORS-1);a.floor=nf;a.dir=dir;if(collide(s,ev))return ev;continue;}
   let targetCol;if(a.floor===p.floor)targetCol=p.col;else{let best=LADDERS[0],bd=COLS+1;for(const lx of LADDERS){const d=Math.abs(lx-a.col);if(d<bd){bd=d;best=lx;}}targetCol=best;}
   if(a.col===targetCol)continue;
   const nd=a.col<targetCol?1:-1,nc=a.col+nd;a.dir=nd;const hole=findHole(s,a.floor,nc);
   if(hole){if(hole.alienId===null)trapAlien(s,a,hole,ev);continue;}
   a.col=nc;if(collide(s,ev))return ev;
 }
 return ev;}
function counts(s){return{phase:s.phase,stage:s.stage,maxStage:s.maxStage,score:s.score,lives:s.lives,player:{...s.player},actionTimer:s.actionTimer,invuln:s.invuln,aliens:s.aliens.map(a=>({...a})),aliensLeft:aliensLeft(s),aliensTotal:s.aliensTotal,alienStep:s.alienStep,holes:s.holes.map(h=>({...h})),nextHoleId:s.nextHoleId,time:s.time,floorsY:FLOOR_Y.slice(),ladders:LADDERS.slice(),log:s.log.map(e=>({...e,values:e.values?{...e.values}:{}}))};}
window.SpacePanicCore={W,H,HEADER_H,COLS,FLOORS,CELL_W,GRID_LEFT,FLOOR_Y,LADDERS,MAX_STAGE,START_LIVES,START_COL,PLAYER_STEP,HOLE_TIME,TRAP_TIME,STAGES,create,start,setDir,dig,update,counts};
})();
