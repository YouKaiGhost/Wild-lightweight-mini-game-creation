(function(){
const W=720,H=640,HEADER_H=64,PLAY_LEFT=70,PLAY_RIGHT=650,MAX_STAGE=3,START_LIVES=3,MAX_LOG=24,START_X=100,PAULINE_X=610,DK_X=120,JUMP_TIME=0.70,CLIMB_TIME=0.18,PLAYER_SPEED=165;
const LEVEL_Y=[550,435,320,205];
const LADDERS=[{x:170,low:0,high:1},{x:540,low:0,high:1},{x:320,low:1,high:2},{x:590,low:1,high:2},{x:220,low:2,high:3},{x:490,low:2,high:3}];
const STAGES=[{interval:2.25,speed:84,maxBarrels:4},{interval:1.85,speed:100,maxBarrels:5},{interval:1.5,speed:116,maxBarrels:6}];
function rng(seed){let v=seed>>>0;return()=>{v+=0x6D2B79F5;let r=Math.imul(v^(v>>>15),1|v);r^=r+Math.imul(r^(r>>>7),61|r);return((r^(r>>>14))>>>0)/4294967296;};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function log(s,k,v,kind){s.log.push({key:k,values:v||{},kind:kind||'narration'});if(s.log.length>MAX_LOG)s.log.shift();}
function setup(s,stage,logIt){const d=STAGES[stage-1];s.stage=stage;s.level=0;s.x=START_X;s.inputX=0;s.jumpTimer=0;s.climbTimer=0;s.invuln=0;s.barrels=[];s.spawnTimer=1.4;s.barrelInterval=d.interval;s.barrelSpeed=d.speed;s.maxBarrels=d.maxBarrels;s.nextBarrelId=1;if(logIt)log(s,'dkong.stageStart',{stage},'system');}
function create(seed){const actual=Number.isFinite(seed)?seed>>>0:Date.now()>>>0;const s={seed:actual,rng:rng(actual),phase:'ready',stage:1,maxStage:MAX_STAGE,score:0,lives:START_LIVES,level:0,x:START_X,inputX:0,jumpTimer:0,climbTimer:0,invuln:0,barrels:[],spawnTimer:1.4,barrelInterval:STAGES[0].interval,barrelSpeed:STAGES[0].speed,maxBarrels:STAGES[0].maxBarrels,nextBarrelId:1,time:0,log:[]};setup(s,1,false);s.log=[];return s;}
function start(s){s.rng=rng(s.seed);s.phase='playing';s.stage=1;s.score=0;s.lives=START_LIVES;s.time=0;s.log=[];log(s,'dkong.intro',{},'system');setup(s,1,true);return s.log.slice();}
function setMove(s,dx){if(s.phase!=='playing'){s.inputX=0;return;}s.inputX=clamp(Number.isFinite(dx)?dx:0,-1,1);}
function airborne(s){if(s.jumpTimer<=0)return false;const p=1-s.jumpTimer/JUMP_TIME;return p>0.08&&p<0.92;}
function climb(s,dir){if(s.phase!=='playing'||s.climbTimer>0||s.jumpTimer>0)return false;const d=Number(dir)>0?1:-1;let ladder=null;if(d>0)ladder=LADDERS.find(l=>l.low===s.level&&Math.abs(l.x-s.x)<=26);else ladder=LADDERS.find(l=>l.high===s.level&&Math.abs(l.x-s.x)<=26);if(!ladder)return false;s.level=d>0?ladder.high:ladder.low;s.x=ladder.x;s.climbTimer=CLIMB_TIME;return true;}
function jump(s){if(s.phase!=='playing'||s.jumpTimer>0||s.climbTimer>0)return false;s.jumpTimer=JUMP_TIME;return true;}
function spawnBarrel(s){if(s.barrels.length>=s.maxBarrels)return;let target=null;if(s.rng()<0.68){const l=LADDERS[Math.floor(s.rng()*LADDERS.length)];target={x:l.x,high:l.high};}s.barrels.push({id:s.nextBarrelId++,x:155,level:3,dir:1,speed:s.barrelSpeed,targetX:target?target.x:null,targetHigh:target?target.high:null,hopped:false,phase:s.rng()*Math.PI*2});}
function loseLife(s){if(s.phase!=='playing')return[];const oldX=s.x,oldLevel=s.level;s.lives--;log(s,'dkong.hit',{lives:s.lives},'bad');const ev=[{type:'hit',lives:s.lives,x:oldX,level:oldLevel}];if(s.lives<=0){s.phase='lost';log(s,'dkong.matchLost',{score:s.score},'bad');ev.push({type:'matchEnd',won:false,score:s.score});return ev;}s.level=0;s.x=START_X;s.inputX=0;s.jumpTimer=0;s.climbTimer=0;s.invuln=1.8;s.barrels=[];s.spawnTimer=1.4;return ev;}
function finish(s){const bonus=500*s.stage;s.score+=bonus;log(s,'dkong.stageClear',{stage:s.stage,bonus},'good');const ev=[{type:'stageClear',stage:s.stage,bonus,nextStage:s.stage<MAX_STAGE?s.stage+1:null}];if(s.stage>=MAX_STAGE){s.phase='won';const wb=1500+s.lives*250;s.score+=wb;log(s,'dkong.matchWon',{score:s.score},'good');ev.push({type:'matchEnd',won:true,score:s.score,bonus:wb});return ev;}setup(s,s.stage+1,true);ev.push({type:'stageStart',stage:s.stage});return ev;}
function update(s,dt){if(s.phase!=='playing'||!Number.isFinite(dt)||dt<=0)return[];const step=Math.min(dt,0.1),ev=[];s.time+=step;s.jumpTimer=Math.max(0,s.jumpTimer-step);s.climbTimer=Math.max(0,s.climbTimer-step);s.invuln=Math.max(0,s.invuln-step);if(s.climbTimer<=0&&s.inputX)s.x=clamp(s.x+s.inputX*PLAYER_SPEED*step,PLAY_LEFT,PLAY_RIGHT);
 if(s.level===3&&Math.abs(s.x-PAULINE_X)<34){ev.push(...finish(s));return ev;}
 s.spawnTimer-=step;if(s.spawnTimer<=0){spawnBarrel(s);s.spawnTimer=s.barrelInterval*(0.85+s.rng()*0.3);}
 for(const b of s.barrels){const prevX=b.x;const nx=b.x+b.dir*b.speed*step;if(b.targetX!==null&&b.level===b.targetHigh&&(prevX-b.targetX)*(nx-b.targetX)<=0&&prevX!==b.targetX){b.x=b.targetX;b.level-=1;b.targetX=null;b.targetHigh=null;}else if(nx<=PLAY_LEFT||nx>=PLAY_RIGHT){b.x=clamp(nx,PLAY_LEFT,PLAY_RIGHT);if(b.level>0){b.level-=1;b.dir*=-1;}else b.remove=true;}else b.x=nx;}
 s.barrels=s.barrels.filter(b=>!b.remove);
 const air=airborne(s);
 for(const b of s.barrels){if(b.level!==s.level)continue;const d=Math.abs(s.x-b.x);if(air&&d<32&&!b.hopped){b.hopped=true;s.score+=50;log(s,'dkong.hop',{points:50},'good');ev.push({type:'hop',x:b.x,level:b.level,points:50});}if(!air&&d<23&&s.invuln<=0){ev.push(...loseLife(s));return ev;}}
 return ev;}
function counts(s){return{phase:s.phase,stage:s.stage,maxStage:s.maxStage,score:s.score,lives:s.lives,level:s.level,x:s.x,inputX:s.inputX,jumpTimer:s.jumpTimer,climbTimer:s.climbTimer,invuln:s.invuln,barrels:s.barrels.map(b=>({...b})),spawnTimer:s.spawnTimer,barrelInterval:s.barrelInterval,barrelSpeed:s.barrelSpeed,maxBarrels:s.maxBarrels,nextBarrelId:s.nextBarrelId,time:s.time,levelsY:LEVEL_Y.slice(),ladders:LADDERS.map(l=>({...l})),log:s.log.map(e=>({...e,values:e.values?{...e.values}:{}}))};}
window.DonkeyKongCore={W,H,HEADER_H,PLAY_LEFT,PLAY_RIGHT,LEVEL_Y,LADDERS,MAX_STAGE,START_LIVES,START_X,PAULINE_X,DK_X,JUMP_TIME,STAGES,create,start,setMove,climb,jump,update,counts};
})();
