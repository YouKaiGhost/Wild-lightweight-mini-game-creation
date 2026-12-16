(function(){
const W=720,H=640,HEADER_H=64,GROUND_Y=544,PLAYER_HALF=26,PLAYER_SPEED=245,PLAYER_SPEED_AIR=0.86,PUNCH_REACH=62,KICK_REACH=94,PUNCH_DAMAGE=1,KICK_DAMAGE=2,PUNCH_KNOCKBACK=22,KICK_KNOCKBACK=34,PUNCH_WINDUP=0.06,PUNCH_ACTIVE=0.10,PUNCH_RECOVER=0.14,KICK_WINDUP=0.12,KICK_ACTIVE=0.14,KICK_RECOVER=0.20,JUMP_SPEED=520,GRAVITY=1500,HIT_HEIGHT=36,MAX_FLOOR=5,MAX_LIVES=3,START_LIVES=3,INVULN_TIME=1.6,SPAWN_INTERVAL=0.85,FLOOR_BONUS=500,WIN_BONUS=2000,LIFE_BONUS=250,MAX_LOG=24;
const ENEMY_STATS={
 thug:{hp:2,speed:78,attackRange:54,reach:78,windup:0.48,active:0.12,recover:0.58,points:200,stagger:0.24},
 knifer:{hp:2,speed:70,attackRange:0,reach:0,windup:0,active:0,recover:0,points:300,stagger:0.26,throwTimer:1.25,throwInterval:1.95,knifeSpeed:275},
 boss:{hp:10,speed:106,attackRange:60,reach:88,windup:0.42,active:0.14,recover:0.44,points:3000,stagger:0.12,throwTimer:2.1,throwInterval:2.3,knifeSpeed:300}
};
const FLOORS=[
 {enemies:[{type:'thug',side:'left'},{type:'thug',side:'right'}]},
 {enemies:[{type:'thug',side:'left'},{type:'knifer',side:'right'}]},
 {enemies:[{type:'knifer',side:'left'},{type:'thug',side:'right'},{type:'thug',side:'left'}]},
 {enemies:[{type:'thug',side:'right'},{type:'thug',side:'left'},{type:'knifer',side:'right'}]},
 {enemies:[{type:'boss',side:'right'}]}
];
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function log(s,k,v,kind){s.log.push({key:k,values:v||{},kind:kind||'narration'});if(s.log.length>MAX_LOG)s.log.shift();}
function makeEnemy(s,spec){
  const base=ENEMY_STATS[spec.type],side=spec.side||'left',x=side==='left'?42:W-42;
  const scale=1+(s.floor-1)*0.055;
  return {id:s.nextEnemyId++,type:spec.type,hp:base.hp,maxHp:base.hp,x,y:GROUND_Y,face:s.player.x>=x?1:-1,state:'walk',timer:0,attackDone:false,hitFlash:0,stagger:0,walkPhase:(s.nextEnemyId*0.73)%6.28,
    speed:Math.round(base.speed*scale),attackRange:base.attackRange,reach:base.reach,windup:base.windup*(1-(s.floor-1)*0.025),active:base.active,recover:base.recover,points:base.points,staggerTime:base.stagger,
    throwTimer:base.throwTimer||0,throwInterval:base.throwInterval||0,knifeSpeed:base.knifeSpeed||0};
}
function spawnNext(s,ev){
  if(!s.pending.length)return null;
  const spec=s.pending.shift(),e=makeEnemy(s,spec);
  s.enemies.push(e);if(ev)ev.push({type:'spawn',enemyId:e.id,kind:e.type,x:e.x});
  return e;
}
function setupFloor(s,floor,logIt){
  const def=FLOORS[floor-1];
  s.floor=floor;s.def=def;s.maxFloor=MAX_FLOOR;
  s.pending=def.enemies.map(e=>({...e}));s.enemies=[];s.knives=[];s.nextEnemyId=1;s.nextKnifeId=1;
  s.spawnTimer=SPAWN_INTERVAL;s.maxActive=floor===5?1:2;
  const p=s.player;p.x=W/2;p.face=1;p.input=null;p.move=0;p.attack=null;p.height=0;p.vy=0;p.invuln=Math.max(p.invuln,0.7);
  if(logIt)log(s,'kungfu.floorStart',{floor,enemies:def.enemies.length},'system');
  spawnNext(s,null);
}
function create(seed){
  const actual=Number.isFinite(seed)?seed>>>0:Date.now()>>>0;
  const s={seed:actual,phase:'ready',floor:1,def:FLOORS[0],maxFloor:MAX_FLOOR,score:0,lives:START_LIVES,time:0,pending:[],enemies:[],knives:[],nextEnemyId:1,nextKnifeId:1,spawnTimer:0,maxActive:2,
    player:{x:W/2,face:1,input:null,move:0,attack:null,height:0,vy:0,invuln:0},log:[]};
  setupFloor(s,1,false);s.enemies=[];s.pending=[];s.player.invuln=0;s.log=[];
  return s;
}
function start(s){
  const p=s.player;s.phase='playing';s.floor=1;s.score=0;s.lives=START_LIVES;s.time=0;s.log=[];
  s.player={x:W/2,face:1,input:null,move:0,attack:null,height:0,vy:0,invuln:0.8};
  log(s,'kungfu.intro',{},'system');setupFloor(s,1,true);
  return s.log.slice();
}
function setMove(s,dir){
  const p=s.player;
  if(dir==='left'){p.input='left';p.move=-1;if(!p.attack)p.face=-1;}
  else if(dir==='right'){p.input='right';p.move=1;if(!p.attack)p.face=1;}
  else{p.input=null;p.move=0;}
  return true;
}
function makeAttack(s,kind){
  const p=s.player;if(s.phase!=='playing'||p.attack||p.height>0||p.vy>0)return[];
  if(kind==='kick')p.attack={kind:'kick',time:0,windup:KICK_WINDUP,active:KICK_ACTIVE,recover:KICK_RECOVER,reach:KICK_REACH,damage:KICK_DAMAGE,knockback:KICK_KNOCKBACK,hitIds:[]};
  else p.attack={kind:'punch',time:0,windup:PUNCH_WINDUP,active:PUNCH_ACTIVE,recover:PUNCH_RECOVER,reach:PUNCH_REACH,damage:PUNCH_DAMAGE,knockback:PUNCH_KNOCKBACK,hitIds:[]};
  p.input=null;p.move=0;
  return [{type:'attack',kind:p.attack.kind,x:p.x,y:GROUND_Y,face:p.face}];
}
function punch(s){return makeAttack(s,'punch');}
function kick(s){return makeAttack(s,'kick');}
function jump(s){
  const p=s.player;if(s.phase!=='playing'||p.attack||p.height>0||p.vy>0)return[];
  p.vy=JUMP_SPEED;p.input=null;p.move=0;
  return [{type:'jump',x:p.x,y:GROUND_Y}];
}
function knifeY(){return GROUND_Y-34;}
function fireKnife(s,e,ev){
  const k={id:s.nextKnifeId++,x:e.x+e.face*20,y:knifeY(),vx:e.face*e.knifeSpeed,dir:e.face};
  s.knives.push(k);ev.push({type:'knife',x:k.x,y:k.y,dir:k.face,enemyId:e.id});
  return k;
}
function loseLife(s,ev,x,y){
  const p=s.player;s.lives-=1;
  s.knives=[];p.attack=null;p.height=0;p.vy=0;p.input=null;p.move=0;p.invuln=INVULN_TIME;
  for(const e of s.enemies){e.state='walk';e.timer=0;e.attackDone=false;e.stagger=0;if(e.throwTimer>0)e.throwTimer=Math.max(e.throwTimer,0.9);}
  log(s,'kungfu.hit',{lives:s.lives},'bad');ev.push({type:'hit',lives:s.lives,x,y});
  if(s.lives<=0){s.phase='lost';log(s,'kungfu.matchLost',{score:s.score},'bad');ev.push({type:'matchEnd',won:false,score:s.score});return false;}
  return true;
}
function damageEnemy(s,e,dmg,knockback,dir,ev){
  e.hp-=dmg;e.hitFlash=0.14;e.stagger=e.staggerTime;e.x=clamp(e.x+dir*knockback,34,W-34);
  if(e.state==='windup'||e.state==='attack'){e.state='recover';e.timer=e.staggerTime;e.attackDone=true;}else{e.state='walk';e.timer=0;}
  ev.push({type:'hitEnemy',enemyId:e.id,x:e.x,y:GROUND_Y-42,damage:dmg,hp:e.hp,kind:e.type});
  if(e.hp<=0){s.score+=e.points;ev.push({type:'kill',enemyId:e.id,x:e.x,y:GROUND_Y-40,points:e.points,kind:e.type});return true;}
  return false;
}
function finishFloor(s,ev){
  const bonus=FLOOR_BONUS*s.floor;s.score+=bonus;log(s,'kungfu.floorClear',{floor:s.floor,bonus},'good');
  ev.push({type:'floorClear',floor:s.floor,bonus,nextFloor:s.floor<MAX_FLOOR?s.floor+1:null});
  if(s.floor>=MAX_FLOOR){s.phase='won';const wb=WIN_BONUS+s.lives*LIFE_BONUS;s.score+=wb;log(s,'kungfu.matchWon',{score:s.score},'good');ev.push({type:'matchEnd',won:true,score:s.score,bonus:wb});return;}
  setupFloor(s,s.floor+1,true);ev.push({type:'floorStart',floor:s.floor,enemies:s.def.enemies.length});
}
function updateAttack(s,step,ev){
  const p=s.player,a=p.attack;if(!a)return;
  const before=a.time;a.time+=step;
  const activeStart=a.windup,activeEnd=a.windup+a.active;
  if(a.time>=activeStart&&before<=activeEnd+step){
    for(let i=s.enemies.length-1;i>=0;i--){
      const e=s.enemies[i];if(a.hitIds.includes(e.id))continue;
      const toward=(e.x-p.x)*p.face;
      if(toward>=-8&&toward<=a.reach){
        a.hitIds.push(e.id);
        if(damageEnemy(s,e,a.damage,a.knockback,p.face,ev))s.enemies.splice(i,1);
      }
    }
  }
  if(a.time>=a.windup+a.active+a.recover)p.attack=null;
}
function updatePlayer(s,step,ev){
  const p=s.player;
  if(p.invuln>0)p.invuln=Math.max(0,p.invuln-step);
  if(p.height>0||p.vy>0){
    p.height+=p.vy*step;p.vy-=GRAVITY*step;
    if(p.height<=0){p.height=0;p.vy=0;ev.push({type:'land',x:p.x});}
  }
  if(p.attack){updateAttack(s,step,ev);}
  if(p.move!==0&&!p.attack){
    const speed=(p.height>0?PLAYER_SPEED*PLAYER_SPEED_AIR:PLAYER_SPEED);
    p.x=clamp(p.x+p.move*speed*step,PLAYER_HALF,W-PLAYER_HALF);
    p.face=p.move<0?-1:1;
  }
}
function updateEnemy(s,e,step,ev){
  const p=s.player;
  if(e.hitFlash>0)e.hitFlash=Math.max(0,e.hitFlash-step);
  if(e.stagger>0){e.stagger=Math.max(0,e.stagger-step);return false;}
  const dx=p.x-e.x,adx=Math.abs(dx);
  if(e.type==='thug'||e.type==='boss'){
    if(e.state==='walk'){
      e.face=dx>=0?1:-1;
      if(adx<=e.attackRange){e.state='windup';e.timer=e.windup;return false;}
      if(e.type==='boss'&&adx>150){
        e.throwTimer-=step;
        if(e.throwTimer<=0){fireKnife(s,e,ev);e.throwTimer=e.throwInterval;}
      }
      const dir=dx>=0?1:-1;e.x=clamp(e.x+dir*e.speed*step,36,W-36);e.walkPhase+=step*7;
    }else if(e.state==='windup'){
      e.face=dx>=0?1:-1;e.timer-=step;
      if(e.timer<=0){e.state='attack';e.timer=e.active;e.attackDone=false;}
    }else if(e.state==='attack'){
      e.timer-=step;
      if(!e.attackDone&&p.invuln<=0&&p.height<HIT_HEIGHT){
        const toward=(p.x-e.x)*e.face;
        if(toward>=-6&&toward<=e.reach){
          e.attackDone=true;ev.push({type:'enemyAttack',enemyId:e.id,kind:e.type,x:e.x,y:GROUND_Y});
          if(!loseLife(s,ev,p.x,GROUND_Y-30))return true;
          return true;
        }
      }
      if(e.timer<=0){e.state='recover';e.timer=e.recover;}
    }else if(e.state==='recover'){
      e.timer-=step;if(e.timer<=0)e.state='walk';
    }
  }else if(e.type==='knifer'){
    e.face=dx>=0?1:-1;
    if(e.state==='recover'){e.timer-=step;if(e.timer<=0){e.state='walk';}return false;}
    if(adx<150){const dir=dx>=0?-1:1;e.x=clamp(e.x+dir*e.speed*step,36,W-36);e.walkPhase+=step*6;}
    else if(adx>290){const dir=dx>=0?1:-1;e.x=clamp(e.x+dir*e.speed*0.55*step,36,W-36);e.walkPhase+=step*5;}
    if(e.state==='walk'){
      if(adx>=140){
        e.throwTimer-=step;
        if(e.throwTimer<=0){fireKnife(s,e,ev);e.throwTimer=e.throwInterval;}
      }else{e.throwTimer=Math.max(e.throwTimer,0.65);}
    }
  }
  return false;
}
function update(s,dt){
  if(s.phase!=='playing'||!Number.isFinite(dt)||dt<=0)return[];
  const step=Math.min(dt,0.1),ev=[];
  s.time+=step;
  updatePlayer(s,step,ev);
  if(s.pending.length===0&&s.enemies.length===0){finishFloor(s,ev);return ev;}
  if(s.pending.length&&s.enemies.length<s.maxActive){
    s.spawnTimer-=step;if(s.spawnTimer<=0){spawnNext(s,ev);s.spawnTimer=SPAWN_INTERVAL;}
  }
  for(let i=0;i<s.enemies.length;i++){
    const e=s.enemies[i];if(e.stagger>0){e.hitFlash=Math.max(0,e.hitFlash-step);e.stagger=Math.max(0,e.stagger-step);continue;}
    const hit=updateEnemy(s,e,step,ev);
    if(hit){if(s.phase==='lost')return ev;break;}
  }
  const p=s.player;
  for(let i=s.knives.length-1;i>=0;i--){
    const k=s.knives[i];k.x+=k.vx*step;
    if(k.x<16||k.x>W-16){s.knives.splice(i,1);continue;}
    if(p.invuln<=0&&p.height<HIT_HEIGHT&&Math.abs(k.x-p.x)<20){
      s.knives.splice(i,1);
      if(!loseLife(s,ev,k.x,GROUND_Y-34))return ev;
      break;
    }
  }
  return ev;
}
function counts(s){
  const p=s.player;
  return{phase:s.phase,floor:s.floor,def:{enemies:s.def.enemies.map(e=>({...e}))},maxFloor:s.maxFloor,score:s.score,lives:s.lives,time:s.time,pending:s.pending.map(e=>({...e})),enemies:s.enemies.map(e=>({...e})),knives:s.knives.map(k=>({...k})),nextEnemyId:s.nextEnemyId,nextKnifeId:s.nextKnifeId,spawnTimer:s.spawnTimer,maxActive:s.maxActive,
    player:{x:p.x,face:p.face,input:p.input,move:p.move,height:p.height,vy:p.vy,invuln:p.invuln,attack:p.attack?{...p.attack,hitIds:[...p.attack.hitIds]}:null},log:s.log.map(e=>({...e,values:e.values?{...e.values}:{}}))};
}
window.KungFuMasterCore={W,H,HEADER_H,GROUND_Y,PLAYER_HALF,PLAYER_SPEED,PUNCH_REACH,KICK_REACH,PUNCH_DAMAGE,KICK_DAMAGE,JUMP_SPEED,GRAVITY,HIT_HEIGHT,MAX_FLOOR,MAX_LIVES,START_LIVES,INVULN_TIME,FLOOR_BONUS,WIN_BONUS,LIFE_BONUS,ENEMY_STATS,FLOORS,create,start,setMove,punch,kick,jump,update,counts};
})();
