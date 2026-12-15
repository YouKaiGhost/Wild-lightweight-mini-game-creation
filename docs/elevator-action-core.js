(function () {
  // Elevator Action v0.1: ride lifts, grab documents, and shoot spies.
  const W = 720, H = 640, HEADER_H = 64;
  const LEVEL_Y = [520, 370, 220];
  const SHAFTS = [230, 490];
  const PLAY_LEFT = 64, PLAY_RIGHT = 656;
  const SPEED = 225, BULLET_SPEED = 520;
  const MAX_STAGE = 3, START_LIVES = 3;
  const MAX_LOG = 24;
  const STAGES = [
    { docs: [ {level:0,x:560}, {level:1,x:130}, {level:2,x:560} ], agents: [ {level:1,x:450,dir:-1}, {level:2,x:200,dir:1} ], agentSpeed: 78 },
    { docs: [ {level:0,x:120}, {level:0,x:600}, {level:1,x:330}, {level:2,x:180} ], agents: [ {level:0,x:500,dir:-1}, {level:1,x:600,dir:-1}, {level:2,x:260,dir:1} ], agentSpeed: 88 },
    { docs: [ {level:0,x:220}, {level:0,x:600}, {level:1,x:130}, {level:2,x:420}, {level:2,x:600} ], agents: [ {level:0,x:480,dir:-1}, {level:1,x:180,dir:1}, {level:1,x:560,dir:-1}, {level:2,x:310,dir:1} ], agentSpeed: 98 }
  ];
  function rng(seed){let v=seed>>>0;return()=>{v+=0x6D2B79F5;let r=Math.imul(v^(v>>>15),1|v);r^=r+Math.imul(r^(r>>>7),61|r);return((r^(r>>>14))>>>0)/4294967296;};}
  function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
  function log(state,key,values,kind){state.log.push({key,values:values||{},kind:kind||'narration'});if(state.log.length>MAX_LOG)state.log.shift();}
  function docsLeft(state){return state.docs.filter(d=>!d.collected).length;}
  function setup(state,stage,logIt){const d=STAGES[stage-1];state.stage=stage;state.level=0;state.x=350;state.dirX=1;state.move=0;state.elevatorTimer=0;state.shootTimer=0;state.invuln=0;state.docs=d.docs.map((p,i)=>({id:i+1,level:p.level,x:p.x,collected:false}));state.docsTotal=d.docs.length;state.agents=d.agents.map((a,i)=>({id:i+1,level:a.level,x:a.x,dir:a.dir,speed:d.agentSpeed,shootTimer:1.4+i*0.35,out:false,pause:0}));state.agentsTotal=d.agents.length;state.playerBullets=[];state.enemyBullets=[];state.nextBullet=1;state.exitOpen=false;if(logIt)log(state,'elevator.stageStart',{stage,docs:d.docs.length,agents:d.agents.length},'system');}
  function create(seed){const state={seed:Number.isFinite(seed)?seed>>>0:Date.now()>>>0,phase:'ready',stage:1,maxStage:MAX_STAGE,score:0,lives:START_LIVES,level:0,x:350,dirX:1,move:0,elevatorTimer:0,shootTimer:0,invuln:0,docs:[],docsTotal:0,agents:[],agentsTotal:0,playerBullets:[],enemyBullets:[],nextBullet:1,exitOpen:false,time:0,log:[]};setup(state,1,false);state.log=[];return state;}
  function start(state){state.phase='playing';state.stage=1;state.score=0;state.lives=START_LIVES;state.time=0;state.log=[];log(state,'elevator.intro',{},'system');setup(state,1,true);return state.log.slice();}
  function setMove(state,dir){if(state.phase!=='playing'){state.move=0;return;}state.move=clamp(dir||0,-1,1);if(state.move)state.dirX=state.move;}
  function ride(state,dir){if(state.phase!=='playing'||state.elevatorTimer>0||!dir)return false;let near=false;SHAFTS.forEach(x=>{if(Math.abs(state.x-x)<30)near=true;});if(!near)return false;const next=state.level+(dir>0?1:-1);if(next<0||next>=LEVEL_Y.length)return false;state.level=next;state.elevatorTimer=0.32;return true;}
  function loseLife(state){if(state.phase!=='playing')return[];state.lives--;log(state,'elevator.hit',{lives:state.lives},'bad');const events=[{type:'hit',lives:state.lives,x:state.x,level:state.level}];if(state.lives<=0){state.phase='lost';log(state,'elevator.matchLost',{score:state.score},'bad');events.push({type:'matchEnd',won:false,score:state.score});return events;}state.level=0;state.x=350;state.dirX=1;state.move=0;state.invuln=1.6;state.agents.forEach(a=>{if(!a.out){a.level=STAGES[state.stage-1].agents[a.id-1]?.level??a.level;a.x=STAGES[state.stage-1].agents[a.id-1]?.x??a.x;a.pause=1.1;}});state.enemyBullets=[];return events;}
  function finish(state){const bonus=500*state.stage;state.score+=bonus;log(state,'elevator.stageClear',{stage:state.stage,bonus},'good');const events=[{type:'stageClear',stage:state.stage,bonus,nextStage:state.stage<MAX_STAGE?state.stage+1:null}];if(state.stage>=MAX_STAGE){state.phase='won';const wb=1500+state.lives*250;state.score+=wb;log(state,'elevator.matchWon',{score:state.score},'good');events.push({type:'matchEnd',won:true,score:state.score,bonus:wb});return events;}setup(state,state.stage+1,true);events.push({type:'stageStart',stage:state.stage});return events;}
  function shoot(state){if(state.phase!=='playing'||state.shootTimer>0)return[];state.shootTimer=0.22;state.playerBullets.push({id:state.nextBullet++,x:state.x+state.dirX*18,level:state.level,vx:state.dirX*BULLET_SPEED,life:1.2});log(state,'elevator.shootLog',{},'system');return[{type:'shoot',x:state.x,level:state.level}];}
  function update(state,dt){if(state.phase!=='playing'||!Number.isFinite(dt)||dt<=0)return[];const step=Math.min(dt,0.1),events=[];state.time+=step;state.elevatorTimer=Math.max(0,state.elevatorTimer-step);state.shootTimer=Math.max(0,state.shootTimer-step);state.invuln=Math.max(0,state.invuln-step);state.x=clamp(state.x+state.move*SPEED*step,PLAY_LEFT,PLAY_RIGHT);
    for(const d of state.docs){if(!d.collected&&d.level===state.level&&Math.abs(d.x-state.x)<25){d.collected=true;state.score+=100;log(state,'elevator.doc',{left:docsLeft(state),total:state.docsTotal},'good');events.push({type:'doc',x:d.x,level:d.level,points:100,left:docsLeft(state),total:state.docsTotal});if(docsLeft(state)===0&&!state.exitOpen){state.exitOpen=true;log(state,'elevator.exitOpen',{},'good');events.push({type:'exitOpen'});}}}
    state.playerBullets.forEach(b=>{b.x+=b.vx*step;b.life-=step;});
    state.enemyBullets.forEach(b=>{b.x+=b.vx*step;b.life-=step;});
    // player bullets hit agents
    for(const b of state.playerBullets){if(b.life<=0)continue;for(const a of state.agents){if(a.out||a.level!==b.level)continue;if(Math.abs(a.x-b.x)<25){a.out=true;b.life=0;state.score+=250;log(state,'elevator.agentDown',{left:state.agents.filter(x=>!x.out).length,total:state.agentsTotal},'good');events.push({type:'agentDown',x:a.x,level:a.level,points:250});break;}}}
    state.playerBullets=state.playerBullets.filter(b=>b.life>0&&b.x>PLAY_LEFT-20&&b.x<PLAY_RIGHT+20);
    // agents
    for(const a of state.agents){if(a.out)continue;if(a.pause>0){a.pause=Math.max(0,a.pause-step);continue;}a.x=clamp(a.x+a.dir*a.speed*step,PLAY_LEFT+20,PLAY_RIGHT-20);if(a.x<=PLAY_LEFT+20)a.dir=1;if(a.x>=PLAY_RIGHT-20)a.dir=-1;a.shootTimer-=step;if(a.shootTimer<=0&&a.level===state.level&&state.invuln<=0){a.shootTimer=1.8;state.enemyBullets.push({id:state.nextBullet++,x:a.x,level:a.level,vx:Math.sign(state.x-a.x)*300,life:2});}}
    state.enemyBullets=state.enemyBullets.filter(b=>{b.life-=0;return b.life>0&&b.x>PLAY_LEFT-20&&b.x<PLAY_RIGHT+20;});
    // enemy bullet collisions
    for(const b of state.enemyBullets){if(state.invuln<=0&&b.level===state.level&&Math.abs(b.x-state.x)<20){b.life=0;events.push(...loseLife(state));if(state.phase!=='playing')return events;return events;}}
    state.enemyBullets=state.enemyBullets.filter(b=>b.life>0);
    // exit
    if(state.exitOpen&&state.level===0&&state.x<PLAY_LEFT+50){events.push(...finish(state));}
    return events;}
  function counts(state){return{phase:state.phase,stage:state.stage,maxStage:state.maxStage,score:state.score,lives:state.lives,level:state.level,x:state.x,dirX:state.dirX,move:state.move,invuln:state.invuln,docsLeft:docsLeft(state),docsTotal:state.docsTotal,docs:state.docs.map(d=>({...d})),agents:state.agents.map(a=>({...a})),playerBullets:state.playerBullets.map(b=>({...b})),enemyBullets:state.enemyBullets.map(b=>({...b})),exitOpen:state.exitOpen,levelsY:LEVEL_Y.slice(),shafts:SHAFTS.slice(),time:state.time,log:state.log.map(e=>({...e,values:e.values?{...e.values}:{}}))};}
  window.ElevatorActionCore={W,H,HEADER_H,LEVEL_Y,SHAFTS,PLAY_LEFT,PLAY_RIGHT,MAX_STAGE,START_LIVES,STAGES,create,start,setMove,ride,shoot,update,counts};
})();
