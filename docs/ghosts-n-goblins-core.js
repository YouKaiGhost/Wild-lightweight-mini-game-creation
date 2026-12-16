(function(){
const W=720,H=640,HEADER_H=64,GROUND_Y=532,PLAYER_START_X=112,PLAYER_HALF=18,PLAYER_SPEED=230,AIR_SPEED=200,JUMP_SPEED=560,GRAVITY=1550,THROW_COOLDOWN=0.34,LANCE_SPEED=430,LANCE_VY=-140,LANCE_GRAVITY=300,FIREBALL_GRAVITY=520,FIREBALL_FLIGHT=1.05,FIREBALL_INTERVAL=1.35,FIREBALL_RADIUS=9,PLAYER_CENTER_OFFSET=34,PLAYER_HIT_RADIUS=16,INVULN_TIME=1.6,ZOMBIE_POINTS=100,CROW_POINTS=150,BOSS_KILL_POINTS=1000,STAGE_BONUS=300,WIN_BONUS=2500,LIFE_BONUS=250,MAX_STAGE=3,MAX_LOOP=2,START_LIVES=3,MAX_LOG=24,BOSS_ENTER_SPEED=130,BOSS_TARGET_X=590;
const STAGES=[
 {waves:[{types:['zombie','crow','zombie','zombie'],interval:0.85,speedMul:1},{types:['crow','zombie','zombie','crow','zombie'],interval:0.8,speedMul:1.02}]},
 {waves:[{types:['zombie','crow','zombie','crow','zombie'],interval:0.78,speedMul:1.08},{types:['crow','crow','zombie','zombie','zombie'],interval:0.74,speedMul:1.12}]},
 {waves:[{types:['zombie','crow','zombie','zombie','crow'],interval:0.72,speedMul:1.15}],bossHp:8}
];
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function log(s,k,v,kind){s.log.push({key:k,values:v||{},kind:kind||'narration'});if(s.log.length>MAX_LOG)s.log.shift();}
function freshPlayer(){return{x:PLAYER_START_X,height:0,vy:0,jumpDir:0,move:0,input:null,face:1,throwTimer:0,invuln:0.8};}
function makeEntries(spec,stage,wave,loop){
  const inMul=loop===2?0.82:1,spMul=(loop===2?1.12:1);
  return spec.types.map((type,i)=>({type,index:i,stage,wave,loop,interval:spec.interval*inMul,speedMul:spec.speedMul*spMul}));
}
function startWave(s,index,logIt){
  const spec=s.waves[index];
  s.waveIndex=index;s.waveEntries=makeEntries(spec,s.stage,index,s.loop);s.entryIndex=0;s.spawnTimer=0.55;
  if(logIt)log(s,'goblins.waveStart',{stage:s.stage,loop:s.loop,wave:index+1,total:s.waves.length,enemies:s.waveEntries.length},'system');
}
function setupStage(s,stage,logIt){
  s.stage=stage;s.def=STAGES[stage-1];s.maxStage=MAX_STAGE;s.maxLoop=MAX_LOOP;
  s.waves=s.def.waves.map(w=>({types:[...w.types],interval:w.interval,speedMul:w.speedMul}));
  s.nextEnemyId=1;s.nextLanceId=1;s.nextFireballId=1;s.enemies=[];s.lances=[];s.fireballs=[];s.boss=null;s.waveEntries=[];s.entryIndex=0;s.spawnTimer=0;s.waveIndex=0;
  const p=s.player;p.x=PLAYER_START_X;p.height=0;p.vy=0;p.jumpDir=0;p.move=0;p.input=null;p.face=1;p.throwTimer=0;p.invuln=Math.max(p.invuln||0,0.8);
  if(logIt)log(s,'goblins.stageStart',{stage,loop:s.loop,waves:s.waves.length},'system');
  startWave(s,0,logIt);
}
function create(seed){
  const actual=Number.isFinite(seed)?seed>>>0:Date.now()>>>0;
  const s={seed:actual,phase:'ready',stage:1,loop:1,def:STAGES[0],maxStage:MAX_STAGE,maxLoop:MAX_LOOP,score:0,lives:START_LIVES,time:0,waves:[],waveIndex:0,waveEntries:[],entryIndex:0,spawnTimer:0,enemies:[],lances:[],fireballs:[],boss:null,nextEnemyId:1,nextLanceId:1,nextFireballId:1,player:freshPlayer(),log:[]};
  setupStage(s,1,false);s.enemies=[];s.waveEntries=[];s.player.invuln=0;s.log=[];
  return s;
}
function start(s){
  s.phase='playing';s.stage=1;s.loop=1;s.score=0;s.lives=START_LIVES;s.time=0;s.log=[];s.player=freshPlayer();
  log(s,'goblins.intro',{},'system');setupStage(s,1,true);
  return s.log.slice();
}
function setMove(s,dir){
  const p=s.player;if(!p)return false;
  if(dir==='left'){p.input='left';p.move=-1;if(p.height<=0&&p.vy<=0)p.face=-1;return true;}
  if(dir==='right'){p.input='right';p.move=1;if(p.height<=0&&p.vy<=0)p.face=1;return true;}
  if(dir===null||dir===undefined){p.input=null;p.move=0;return true;}
  return false;
}
function jump(s){
  const p=s.player;if(s.phase!=='playing'||!p||p.height>0||p.vy>0)return[];
  p.vy=JUMP_SPEED;p.jumpDir=p.move;
  return [{type:'jump',x:p.x,dir:p.jumpDir}];
}
function throwLance(s){
  const p=s.player;if(s.phase!=='playing'||!p||p.throwTimer>0)return[];
  p.throwTimer=THROW_COOLDOWN;
  const l={id:s.nextLanceId++,x:p.x+p.face*18,y:GROUND_Y-p.height-34,vx:p.face*LANCE_SPEED,vy:LANCE_VY};
  s.lances.push(l);
  return [{type:'throw',x:l.x,y:l.y,face:p.face}];
}
function spawnEnemy(s,entry){
  const i=entry.index,w=entry.wave,st=entry.stage,loop=entry.loop;
  let e;
  if(entry.type==='zombie'){
    const side=((i+w+st+loop)%2===0)?'right':'left';
    const x=side==='right'?W+30:-30;
    const speed=(66+st*6+loop*6)*entry.speedMul;
    e={id:s.nextEnemyId++,type:'zombie',kind:'zombie',x,y:GROUND_Y,baseY:GROUND_Y,age:0,amp:0,freq:0,phase:0,speed,vx:side==='right'?-speed:speed,radius:18,hp:1,points:ZOMBIE_POINTS*st*loop,flash:0,side};
  }else{
    const side=((i+w+st)%2===0)?'right':'left';
    const x=side==='right'?W+30:-30;
    const baseY=445+((i*43+w*37+st*29+loop*17)%30);
    const speed=(142+st*8+loop*10)*entry.speedMul;
    e={id:s.nextEnemyId++,type:'crow',kind:'crow',x,y:baseY,baseY,age:0,amp:18,freq:2.0+(i%3)*0.32,phase:i*0.8,speed,vx:side==='right'?-speed:speed,radius:16,hp:1,points:CROW_POINTS*st*loop,flash:0,side};
  }
  s.enemies.push(e);
  return e;
}
function startBoss(s,ev){
  const maxHp=s.def.bossHp+(s.loop-1)*4;
  s.boss={x:W+50,y:GROUND_Y,targetX:BOSS_TARGET_X,age:0,hp:maxHp,maxHp,fireTimer:1.05,flash:0};
  log(s,'goblins.bossStart',{loop:s.loop},'bad');
  if(ev)ev.push({type:'bossStart',loop:s.loop,hp:maxHp,maxHp});
}
function loseLife(s,ev,x,y){
  const p=s.player;s.lives-=1;
  p.height=0;p.vy=0;p.jumpDir=0;p.x=PLAYER_START_X;p.move=0;p.input=null;p.face=1;p.throwTimer=0;p.invuln=INVULN_TIME;
  s.lances=[];s.fireballs=[];
  log(s,'goblins.hit',{lives:s.lives},'bad');ev.push({type:'hit',lives:s.lives,x,y});
  if(s.lives<=0){s.phase='lost';log(s,'goblins.matchLost',{score:s.score},'bad');ev.push({type:'matchEnd',won:false,score:s.score});return false;}
  return true;
}
function finishStage(s,ev){
  const bonus=STAGE_BONUS*s.stage*s.loop;s.score+=bonus;log(s,'goblins.stageClear',{stage:s.stage,loop:s.loop,bonus},'good');
  ev.push({type:'stageClear',stage:s.stage,loop:s.loop,bonus,nextStage:s.stage<MAX_STAGE?s.stage+1:null});
  if(s.stage<MAX_STAGE){
    setupStage(s,s.stage+1,true);
    ev.push({type:'stageStart',stage:s.stage,loop:s.loop});
    return;
  }
  if(s.loop<MAX_LOOP){
    s.loop+=1;log(s,'goblins.loopStart',{loop:s.loop},'system');ev.push({type:'loopStart',loop:s.loop});
    setupStage(s,1,true);
    ev.push({type:'stageStart',stage:1,loop:s.loop});
    return;
  }
  s.phase='won';const wb=WIN_BONUS+s.lives*LIFE_BONUS;s.score+=wb;log(s,'goblins.matchWon',{score:s.score},'good');ev.push({type:'matchEnd',won:true,score:s.score,bonus:wb});
}
function spawnBossFireball(s,ev){
  const b=s.boss,p=s.player;
  const startX=b.x-34,startY=GROUND_Y-72,T=s.loop===2?FIREBALL_FLIGHT*0.9:FIREBALL_FLIGHT,targetY=GROUND_Y-14;
  const vx=(p.x-startX)/T,vy=(targetY-startY-0.5*FIREBALL_GRAVITY*T*T)/T;
  const f={id:s.nextFireballId++,x:startX,y:startY,vx,vy,radius:FIREBALL_RADIUS};
  s.fireballs.push(f);
  if(ev)ev.push({type:'bossFire',x:f.x,y:f.y});
  return f;
}
function killEnemy(s,e,ev){
  const idx=s.enemies.indexOf(e);if(idx>=0)s.enemies.splice(idx,1);
  const pts=e.points;s.score+=pts;
  ev.push({type:'hitEnemy',enemyId:e.id,x:e.x,y:e.type==='zombie'?GROUND_Y-30:e.y,damage:1,hp:0,kind:e.type});
  ev.push({type:'kill',enemyId:e.id,x:e.x,y:e.type==='zombie'?GROUND_Y-30:e.y,points:pts,kind:e.type});
}
function update(s,dt){
  if(s.phase!=='playing'||!s.player||!Number.isFinite(dt)||dt<=0)return[];
  const step=Math.min(dt,0.1),ev=[],p=s.player;
  s.time+=step;
  if(p.invuln>0)p.invuln=Math.max(0,p.invuln-step);
  if(p.throwTimer>0)p.throwTimer=Math.max(0,p.throwTimer-step);
  // player movement
  if(p.height>0||p.vy>0){
    p.height+=p.vy*step;p.vy-=GRAVITY*step;
    p.x=clamp(p.x+p.jumpDir*AIR_SPEED*step,PLAYER_HALF,W-PLAYER_HALF);
    if(p.height<=0){p.height=0;p.vy=0;p.jumpDir=0;ev.push({type:'land',x:p.x});}
  }else if(p.move!==0){
    p.x=clamp(p.x+p.move*PLAYER_SPEED*step,PLAYER_HALF,W-PLAYER_HALF);p.face=p.move<0?-1:1;
  }
  // spawn / wave progression / boss
  if(!s.boss){
    if(s.entryIndex<s.waveEntries.length){
      s.spawnTimer-=step;
      while(s.entryIndex<s.waveEntries.length&&s.spawnTimer<=0){
        const entry=s.waveEntries[s.entryIndex];spawnEnemy(s,entry);s.entryIndex+=1;
        s.spawnTimer+=entry.interval;
      }
    }else if(s.enemies.length===0){
      if(s.waveIndex+1<s.waves.length){
        startWave(s,s.waveIndex+1,true);ev.push({type:'waveStart',stage:s.stage,loop:s.loop,wave:s.waveIndex+1,total:s.waves.length,enemies:s.waveEntries.length});
      }else if(s.stage>=MAX_STAGE){
        startBoss(s,ev);
      }else{
        finishStage(s,ev);return ev;
      }
    }
  }
  // lances
  for(const l of s.lances){l.vy+=LANCE_GRAVITY*step;l.x+=l.vx*step;l.y+=l.vy*step;}
  s.lances=s.lances.filter(l=>l.x>-30&&l.x<W+30&&l.y<GROUND_Y+14);
  // fireballs
  for(const f of s.fireballs){f.x+=f.vx*step;f.vy+=FIREBALL_GRAVITY*step;f.y+=f.vy*step;}
  s.fireballs=s.fireballs.filter(f=>f.x>-30&&f.x<W+30&&f.y<GROUND_Y-4);
  // enemies
  for(let i=s.enemies.length-1;i>=0;i-=1){
    const e=s.enemies[i];e.age+=step;
    if(e.type==='zombie'){
      e.x+=e.vx*step;
      if(e.x<-45||e.x>W+45)s.enemies.splice(i,1);
    }else{
      e.x+=e.vx*step;e.y=e.baseY+Math.sin(e.age*e.freq+e.phase)*e.amp;
      if(e.x<-45||e.x>W+45)s.enemies.splice(i,1);
    }
  }
  // boss
  if(s.boss){
    const b=s.boss;b.age+=step;if(b.flash>0)b.flash=Math.max(0,b.flash-step);
    if(b.x>b.targetX)b.x=Math.max(b.targetX,b.x-BOSS_ENTER_SPEED*step);
    b.y=GROUND_Y+Math.sin(b.age*2.1)*5;
    if(b.x<=b.targetX+2){
      b.fireTimer-=step;
      if(b.fireTimer<=0){spawnBossFireball(s,ev);b.fireTimer=s.loop===2?FIREBALL_INTERVAL*0.78:FIREBALL_INTERVAL;}
    }
  }
  // lance collisions: fireballs, enemies, boss
  for(let i=s.lances.length-1;i>=0;i-=1){
    const l=s.lances[i];let hit=false;
    for(let j=s.fireballs.length-1;j>=0;j-=1){
      const f=s.fireballs[j];
      if(Math.hypot(f.x-l.x,f.y-l.y)<f.radius+7){
        s.fireballs.splice(j,1);s.lances.splice(i,1);ev.push({type:'fireballHit',x:f.x,y:f.y});hit=true;break;
      }
    }
    if(hit)continue;
    for(let j=s.enemies.length-1;j>=0;j-=1){
      const e=s.enemies[j];
      const collides=e.type==='zombie'? (Math.abs(l.x-e.x)<22&&l.y>GROUND_Y-66&&l.y<GROUND_Y+10) : (Math.hypot(e.x-l.x,e.y-l.y)<e.radius+7);
      if(collides){killEnemy(s,e,ev);s.lances.splice(i,1);hit=true;break;}
    }
    if(hit)continue;
    if(s.boss){
      const b=s.boss;
      if(Math.hypot(b.x-l.x,(b.y-58)-l.y)<46+7){
        s.lances.splice(i,1);b.hp-=1;b.flash=0.12;
        ev.push({type:'bossHit',x:l.x,y:l.y,damage:1,hp:b.hp,maxHp:b.maxHp});
        if(b.hp<=0){
          const bx=b.x,by=b.y-58;s.boss=null;
          const pts=BOSS_KILL_POINTS*s.loop;s.score+=pts;
          ev.push({type:'bossKill',x:bx,y:by,points:pts,kind:'boss'});
          finishStage(s,ev);return ev;
        }
      }
    }
  }
  // player damage
  if(p.invuln<=0){
    const pcx=p.x,pcy=GROUND_Y-p.height-PLAYER_CENTER_OFFSET;
    for(let j=s.fireballs.length-1;j>=0;j-=1){
      const f=s.fireballs[j];
      if(Math.hypot(f.x-pcx,f.y-pcy)<PLAYER_HIT_RADIUS+f.radius){
        if(!loseLife(s,ev,f.x,f.y))return ev;
        return ev;
      }
    }
    for(let j=s.enemies.length-1;j>=0;j-=1){
      const e=s.enemies[j];let hitBody=false;
      if(e.type==='zombie'){if(p.height<34&&Math.abs(e.x-p.x)<30)hitBody=true;}
      else{if(Math.hypot(e.x-pcx,e.y-pcy)<e.radius+PLAYER_HIT_RADIUS)hitBody=true;}
      if(hitBody){
        if(!loseLife(s,ev,e.x,e.type==='zombie'?GROUND_Y-30:e.y))return ev;
        return ev;
      }
    }
    if(s.boss){
      const b=s.boss;
      if(Math.hypot(b.x-pcx,(b.y-58)-pcy)<46+PLAYER_HIT_RADIUS){
        if(!loseLife(s,ev,b.x,b.y-58))return ev;
        return ev;
      }
    }
  }
  return ev;
}
function counts(s){
  const p=s.player;
  return{phase:s.phase,stage:s.stage,loop:s.loop,def:{bossHp:s.def.bossHp||null,waves:s.def.waves.map(w=>({types:[...w.types],interval:w.interval,speedMul:w.speedMul}))},maxStage:s.maxStage,maxLoop:s.maxLoop,score:s.score,lives:s.lives,time:s.time,waves:s.waves.map(w=>({types:[...w.types],interval:w.interval,speedMul:w.speedMul})),waveIndex:s.waveIndex,waveEntries:s.waveEntries.map(e=>({...e})),entryIndex:s.entryIndex,spawnTimer:s.spawnTimer,enemies:s.enemies.map(e=>({...e})),lances:s.lances.map(l=>({...l})),fireballs:s.fireballs.map(f=>({...f})),boss:s.boss?{...s.boss}:null,nextEnemyId:s.nextEnemyId,nextLanceId:s.nextLanceId,nextFireballId:s.nextFireballId,player:p?{...p}:null,log:s.log.map(e=>({...e,values:e.values?{...e.values}:{}}))};
}
window.GhostsNGoblinsCore={W,H,HEADER_H,GROUND_Y,PLAYER_START_X,PLAYER_HALF,PLAYER_SPEED,AIR_SPEED,JUMP_SPEED,GRAVITY,THROW_COOLDOWN,LANCE_SPEED,LANCE_VY,LANCE_GRAVITY,FIREBALL_GRAVITY,FIREBALL_FLIGHT,FIREBALL_INTERVAL,FIREBALL_RADIUS,PLAYER_CENTER_OFFSET,PLAYER_HIT_RADIUS,INVULN_TIME,ZOMBIE_POINTS,CROW_POINTS,BOSS_KILL_POINTS,STAGE_BONUS,WIN_BONUS,LIFE_BONUS,MAX_STAGE,MAX_LOOP,START_LIVES,BOSS_TARGET_X,STAGES,create,start,setMove,jump,throwLance,update,counts};
})();
