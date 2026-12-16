(function(){
const W=720,H=640,HEADER_H=64,ROAD_LEFT=108,ROAD_RIGHT=612,ROAD_WIDTH=ROAD_RIGHT-ROAD_LEFT,PLAYER_Y=500,CAR_HALF_W=24,CAR_HALF_H=26,CAR_SPEED=330,JUMP_V=430,GRAVITY=1000,BOUNCE_VZ=300,BARRIER_CLEAR_Z=22,GAP_CLEAR_Z=18,RIVAL_POINTS=300,STAGE_BONUS=500,WIN_BONUS=1500,LIFE_BONUS=250,INVULN_TIME=1.6,MAX_STAGE=3,START_LIVES=3,MAX_LOG=24;
const STAGES=[
 {goal:3600,scrollSpeed:260,hazardInterval:1.25,rivalInterval:1.5,rivalApproach:95,barrierChance:0.68},
 {goal:4600,scrollSpeed:282,hazardInterval:1.1,rivalInterval:1.32,rivalApproach:110,barrierChance:0.64},
 {goal:5600,scrollSpeed:304,hazardInterval:0.98,rivalInterval:1.16,rivalApproach:125,barrierChance:0.6}
];
const RIVAL_COLORS=4;
function rng(seed){let v=seed>>>0;return()=>{v+=0x6D2B79F5;let r=Math.imul(v^(v>>>15),1|v);r^=r+Math.imul(r^(r>>>7),61|r);return((r^(r>>>14))>>>0)/4294967296;};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function log(s,k,v,kind){s.log.push({key:k,values:v||{},kind:kind||'narration'});if(s.log.length>MAX_LOG)s.log.shift();}
function setupStage(s,stage,logIt){const def=STAGES[stage-1];s.stage=stage;s.def=def;s.goal=def.goal;s.distance=0;s.crushes=0;s.hazards=[];s.rivals=[];s.nextHazardId=1;s.nextRivalId=1;s.hazardTimer=1.15;s.rivalTimer=1.55;s.player.x=W/2;s.player.z=0;s.player.vz=0;s.player.move=0;s.player.input=null;s.player.invuln=0;if(logIt)log(s,'bump.stageStart',{stage,goal:def.goal},'system');}
function create(seed){const actual=Number.isFinite(seed)?seed>>>0:Date.now()>>>0;const s={seed:actual,rng:rng(actual),phase:'ready',stage:1,def:STAGES[0],maxStage:MAX_STAGE,score:0,lives:START_LIVES,time:0,goal:STAGES[0].goal,distance:0,crushes:0,hazards:[],rivals:[],nextHazardId:1,nextRivalId:1,hazardTimer:1.15,rivalTimer:1.55,player:{x:W/2,z:0,vz:0,move:0,input:null,invuln:0},log:[]};setupStage(s,1,false);s.log=[];s.hazards=[];s.rivals=[];return s;}
function start(s){s.rng=rng(s.seed);s.phase='playing';s.score=0;s.lives=START_LIVES;s.time=0;s.log=[];log(s,'bump.intro',{},'system');setupStage(s,1,true);return s.log.slice();}
function setMove(s,dir){const p=s.player;if(dir==='left'){p.input='left';p.move=-1;}else if(dir==='right'){p.input='right';p.move=1;}else{p.input=null;p.move=0;}return true;}
function jump(s){if(s.phase!=='playing')return false;const p=s.player;if(p.z>0.01||p.vz>0)return false;p.vz=JUMP_V;return true;}
function spawnHazard(s){const def=s.def;const type=s.rng()<def.barrierChance?'barrier':'gap';if(type==='barrier'){const width=96,height=30;const x=ROAD_LEFT+70+s.rng()*(ROAD_WIDTH-140);s.hazards.push({id:s.nextHazardId++,type,x,y:-54,width,height,phase:s.rng()*Math.PI*2});}else{const width=ROAD_WIDTH,height=44;s.hazards.push({id:s.nextHazardId++,type:'gap',x:W/2,y:-54,width,height,phase:s.rng()*Math.PI*2});}}
function spawnRival(s){const def=s.def;const x=ROAD_LEFT+46+s.rng()*(ROAD_WIDTH-92);const approach=def.rivalApproach*(0.85+0.3*s.rng());const color=Math.floor(s.rng()*RIVAL_COLORS);s.rivals.push({id:s.nextRivalId++,x,y:-70,halfW:22,halfH:27,approach,color});}
function finishStage(s,ev){const bonus=STAGE_BONUS*s.stage;s.score+=bonus;log(s,'bump.stageClear',{stage:s.stage,bonus},'good');ev.push({type:'stageClear',stage:s.stage,bonus,nextStage:s.stage<MAX_STAGE?s.stage+1:null});if(s.stage>=MAX_STAGE){s.phase='won';const wb=WIN_BONUS+s.lives*LIFE_BONUS;s.score+=wb;log(s,'bump.matchWon',{score:s.score},'good');ev.push({type:'matchEnd',won:true,score:s.score,bonus:wb});return;}setupStage(s,s.stage+1,true);ev.push({type:'stageStart',stage:s.stage});}
function loseLife(s,ev,tx,ty){s.lives--;log(s,'bump.hit',{lives:s.lives},'bad');ev.push({type:'hit',lives:s.lives,x:tx,y:ty});if(s.lives<=0){s.phase='lost';log(s,'bump.matchLost',{score:s.score},'bad');ev.push({type:'matchEnd',won:false,score:s.score});return;}const p=s.player;s.hazards=[];s.rivals=[];s.hazardTimer=1.2;s.rivalTimer=1.6;p.x=W/2;p.z=0;p.vz=0;p.move=0;p.input=null;p.invuln=INVULN_TIME;}
function update(s,dt){if(s.phase!=='playing'||!Number.isFinite(dt)||dt<=0)return[];const step=Math.min(dt,0.1),ev=[];s.time+=step;const p=s.player,def=s.def;if(p.invuln>0)p.invuln=Math.max(0,p.invuln-step);
 if(p.move!==0)p.x=clamp(p.x+p.move*CAR_SPEED*step*(p.z>0?0.85:1),ROAD_LEFT+CAR_HALF_W,ROAD_RIGHT-CAR_HALF_W);
 if(p.z>0||p.vz>0){p.vz-=GRAVITY*step;p.z+=p.vz*step;if(p.z<=0){p.z=0;p.vz=0;}}
 s.distance+=def.scrollSpeed*step;
 if(s.distance<s.goal-450){s.hazardTimer-=step;if(s.hazardTimer<=0){spawnHazard(s);s.hazardTimer=def.hazardInterval*(0.9+0.2*s.rng());}s.rivalTimer-=step;if(s.rivalTimer<=0){spawnRival(s);s.rivalTimer=def.rivalInterval*(0.9+0.2*s.rng());}}
 for(const h of s.hazards)h.y+=def.scrollSpeed*step;
 for(const r of s.rivals)r.y+=(def.scrollSpeed+r.approach)*step;
 s.hazards=s.hazards.filter(h=>h.y<H+90);s.rivals=s.rivals.filter(r=>r.y<H+90);
 if(p.invuln<=0){for(const h of s.hazards){if(h.type==='barrier'){if(Math.abs(h.x-p.x)<h.width/2+CAR_HALF_W&&Math.abs(h.y-PLAYER_Y)<h.height/2+CAR_HALF_H&&p.z<BARRIER_CLEAR_Z){loseLife(s,ev,p.x,PLAYER_Y);return ev;}}else if(Math.abs(h.y-PLAYER_Y)<h.height/2+CAR_HALF_H&&p.z<GAP_CLEAR_Z){loseLife(s,ev,p.x,PLAYER_Y);return ev;}}}
 if(p.invuln<=0){for(let i=s.rivals.length-1;i>=0;i--){const r=s.rivals[i];const dx=Math.abs(r.x-p.x),dy=Math.abs(r.y-PLAYER_Y);if(dx<r.halfW+CAR_HALF_W-2&&dy<r.halfH+CAR_HALF_H-4){if(p.vz<0&&p.z>0){const pts=RIVAL_POINTS*s.stage;s.score+=pts;s.crushes++;s.rivals.splice(i,1);ev.push({type:'crush',x:r.x,y:r.y,points:pts,enemy:r.id});p.vz=BOUNCE_VZ;p.z=Math.max(p.z,12);}else if(p.z<=0){loseLife(s,ev,p.x,PLAYER_Y);return ev;}}}}
 if(s.distance>=s.goal){s.distance=s.goal;finishStage(s,ev);return ev;}
 return ev;}
function counts(s){return{phase:s.phase,stage:s.stage,def:{...s.def},maxStage:s.maxStage,score:s.score,lives:s.lives,time:s.time,goal:s.goal,distance:s.distance,crushes:s.crushes,nextHazardId:s.nextHazardId,nextRivalId:s.nextRivalId,hazardTimer:s.hazardTimer,rivalTimer:s.rivalTimer,player:{...s.player},hazards:s.hazards.map(h=>({...h})),rivals:s.rivals.map(r=>({...r})),log:s.log.map(e=>({...e,values:e.values?{...e.values}:{}}))};}
window.BumpNJumpCore={W,H,HEADER_H,ROAD_LEFT,ROAD_RIGHT,ROAD_WIDTH,PLAYER_Y,CAR_HALF_W,CAR_HALF_H,CAR_SPEED,JUMP_V,GRAVITY,BOUNCE_VZ,BARRIER_CLEAR_Z,GAP_CLEAR_Z,RIVAL_POINTS,STAGE_BONUS,WIN_BONUS,LIFE_BONUS,INVULN_TIME,MAX_STAGE,START_LIVES,STAGES,create,start,setMove,jump,update,counts};
})();
