(function(){
const W=720,H=640,HEADER_H=64,MAX_STAGE=3,START_LIVES=3,MAX_SPEED=300,ACCEL=110,BRAKE=240,COAST_DRAG=35,OFFROAD_DRAG=260,OFFROAD_MAX=130,OFFROAD_LIMIT_DRAG=170,STEER_RATE=2.6,CURVE_DRIFT=1.8,CAR_HALF_WIDTH=0.24,CAR_LENGTH=70,CRASH_PENALTY=2.5,CRASH_STUN=0.6,INVULN_TIME=1.5,TIME_BONUS=20,STAGE_BONUS=500,WIN_BONUS=1500,LIFE_BONUS=250,MAX_LOG=24;
const STAGES=[
 {name:'Qualify',distance:3600,time:26,traffic:5,trafficSpeed:120,curveLevel:0.9},
 {name:'Grand Prix',distance:4500,time:32,traffic:8,trafficSpeed:132,curveLevel:1.05},
 {name:'Final',distance:5400,time:38,traffic:11,trafficSpeed:144,curveLevel:1.2}
];
function rng(seed){let v=seed>>>0;return()=>{v+=0x6D2B79F5;let r=Math.imul(v^(v>>>15),1|v);r^=r+Math.imul(r^(r>>>7),61|r);return((r^(r>>>14))>>>0)/4294967296;};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function log(s,k,v,kind){s.log.push({key:k,values:v||{},kind:kind||'narration'});if(s.log.length>MAX_LOG)s.log.shift();}
function curveAt(s){const d=s.player.distance*s.def.curveLevel;const p=d*0.0038+s.stage*1.9;return(s.def.curveLevel)*(Math.sin(p)*0.62+Math.sin(p*2.3+0.8)*0.3);}
function makeTraffic(s){const def=s.def,out=[];const count=def.traffic;const span=def.distance-700;for(let i=0;i<count;i++){const base=380+((i+0.5)/count)*span+(s.rng()-0.5)*span*0.12/count;const lane=(s.rng()*1.4-0.7);const speed=def.trafficSpeed*(0.78+0.44*s.rng());const color=Math.floor(s.rng()*4);out.push({id:i+1,distance:base,x:lane,speed,color});}return out;}
function setupStage(s,stage,logIt){const def=STAGES[stage-1];s.stage=stage;s.def=def;s.goal=def.distance;s.timeLeft=def.time;s.traffic=makeTraffic(s);s.player.x=0;s.player.speed=0;s.player.steer=0;s.player.pedal=null;s.player.distance=0;s.player.stun=0;s.player.invuln=0;if(logIt)log(s,'pole.stageStart',{stage,distance:def.distance,time:def.time},'system');}
function create(seed){const actual=Number.isFinite(seed)?seed>>>0:Date.now()>>>0;const s={seed:actual,rng:rng(actual),phase:'ready',stage:1,def:STAGES[0],maxStage:MAX_STAGE,score:0,lives:START_LIVES,time:0,goal:STAGES[0].distance,timeLeft:STAGES[0].time,traffic:[],player:{x:0,speed:0,steer:0,pedal:null,distance:0,stun:0,invuln:0},log:[]};setupStage(s,1,false);s.log=[];return s;}
function start(s){s.rng=rng(s.seed);s.phase='playing';s.score=0;s.lives=START_LIVES;s.time=0;s.log=[];log(s,'pole.intro',{},'system');setupStage(s,1,true);return s.log.slice();}
function setSteer(s,dir){if(dir==='left')s.player.steer=-1;else if(dir==='right')s.player.steer=1;else s.player.steer=0;return true;}
function setPedal(s,pedal){s.player.pedal=(pedal==='gas'||pedal==='brake')?pedal:null;return true;}
function finishStage(s,ev){const timeBonus=Math.floor(Math.max(0,s.timeLeft))*TIME_BONUS;const bonus=STAGE_BONUS*s.stage+timeBonus;s.score+=bonus;log(s,'pole.stageClear',{stage:s.stage,bonus},'good');ev.push({type:'stageClear',stage:s.stage,bonus,timeBonus,nextStage:s.stage<MAX_STAGE?s.stage+1:null});if(s.stage>=MAX_STAGE){s.phase='won';const wb=WIN_BONUS+s.lives*LIFE_BONUS;s.score+=wb;log(s,'pole.matchWon',{score:s.score},'good');ev.push({type:'matchEnd',won:true,score:s.score,bonus:wb});return;}setupStage(s,s.stage+1,true);ev.push({type:'stageStart',stage:s.stage});}
function loseLife(s,ev,tx,ty){s.lives--;log(s,'pole.timeout',{lives:s.lives},'bad');ev.push({type:'timeout',lives:s.lives,x:tx,y:ty});if(s.lives<=0){s.phase='lost';log(s,'pole.matchLost',{score:s.score},'bad');ev.push({type:'matchEnd',won:false,score:s.score});return;}setupStage(s,s.stage,true);ev.push({type:'stageStart',stage:s.stage});}
function update(s,dt){if(s.phase!=='playing'||!Number.isFinite(dt)||dt<=0)return[];const step=Math.min(dt,0.1),ev=[];s.time+=step;s.timeLeft-=step;const p=s.player;if(s.timeLeft<=0){s.timeLeft=0;loseLife(s,ev,360,430);return ev;}
 if(p.stun>0)p.stun=Math.max(0,p.stun-step);if(p.invuln>0)p.invuln=Math.max(0,p.invuln-step);
 if(p.pedal==='gas'&&p.stun<=0)p.speed+=ACCEL*step;else if(p.pedal==='brake')p.speed-=BRAKE*step;else p.speed-=COAST_DRAG*step;
 const curve=curveAt(s);const speedFactor=clamp(p.speed/MAX_SPEED,0,1);const steerPower=STEER_RATE*(0.35+0.65*speedFactor)*(p.stun>0?0.5:1);
 p.x+=p.steer*steerPower*step;
 p.x-=curve*CURVE_DRIFT*Math.pow(speedFactor,1.6)*step;
 const offroad=Math.abs(p.x)>1;
 if(offroad){p.speed-=OFFROAD_DRAG*step;if(p.speed>OFFROAD_MAX)p.speed-=OFFROAD_LIMIT_DRAG*step;}
 p.x=clamp(p.x,-1.32,1.32);
 p.speed=clamp(p.speed,0,MAX_SPEED);
 p.distance+=p.speed*step;
 for(const car of s.traffic)car.distance+=car.speed*step;
 if(p.invuln<=0){for(const car of s.traffic){if(Math.abs(car.x-p.x)<CAR_HALF_WIDTH&&Math.abs(car.distance-p.distance)<CAR_LENGTH){s.timeLeft=Math.max(0,s.timeLeft-CRASH_PENALTY);p.speed=Math.min(p.speed*0.25,70);p.stun=CRASH_STUN;p.invuln=INVULN_TIME;ev.push({type:'crash',x:car.x,distance:car.distance,penalty:CRASH_PENALTY,timeLeft:s.timeLeft});break;}}}
 if(p.distance>=s.goal){p.distance=s.goal;finishStage(s,ev);return ev;}
 if(s.timeLeft<=0){loseLife(s,ev,360,430);return ev;}
 return ev;}
function counts(s){return{phase:s.phase,stage:s.stage,def:{...s.def},maxStage:s.maxStage,score:s.score,lives:s.lives,time:s.time,goal:s.goal,timeLeft:s.timeLeft,curve:curveAt(s),traffic:s.traffic.map(c=>({...c})),player:{...s.player},log:s.log.map(e=>({...e,values:e.values?{...e.values}:{}}))};}
window.PolePositionCore={W,H,HEADER_H,MAX_STAGE,START_LIVES,MAX_SPEED,ACCEL,BRAKE,COAST_DRAG,OFFROAD_DRAG,OFFROAD_MAX,OFFROAD_LIMIT_DRAG,STEER_RATE,CURVE_DRIFT,CAR_HALF_WIDTH,CAR_LENGTH,CRASH_PENALTY,CRASH_STUN,INVULN_TIME,TIME_BONUS,STAGE_BONUS,WIN_BONUS,LIFE_BONUS,STAGES,curveAt,create,start,setSteer,setPedal,update,counts};
})();
