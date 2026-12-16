(function(){
const W=720,H=640,HEADER_H=64,PLAY_TOP=102,PLAY_BOTTOM=552,PLAYER_X=112,PLAYER_START_Y=326,PLAYER_HIT_RADIUS=15,PLAYER_RADIUS=13,PLAYER_SPEED_BASE=235,SPEED_STEP=42,MAX_SPEED_LEVEL=3,BULLET_SPEED=790,LASER_SPEED=980,MISSILE_SPEED=380,ENEMY_BULLET_RADIUS=7,BULLET_RADIUS=5,ENEMY_RADIUS=18,CARRIER_RADIUS=21,BOSS_RADIUS=44,ENEMY_BULLET_SPEED=185,BOSS_TARGET_X=602,BOSS_ENTRY_SPEED=145,BOSS_FIRE_INTERVAL=1.15,BOSS_VOLLEY=2,PICKUP_RADIUS=28,PICKUP_SPEED=125,MISSILE_SPLASH=62,MISSILE_TIMER=0.85,INVULN_TIME=1.8,FIGHTER_POINTS=100,CARRIER_POINTS=300,CAPSULE_POINTS=50,BOSS_HIT_POINTS=100,BOSS_KILL_POINTS=1000,STAGE_BONUS=500,WIN_BONUS=1500,LIFE_BONUS=250,MAX_STAGE=3,START_LIVES=3,MAX_LOG=24,MAX_CAPSULES=5,MAX_OPTIONS=2,TRAIL_MAX=48;
const POWER_ITEMS=[{id:'speed',key:'gradius.powerName.speed'},{id:'missile',key:'gradius.powerName.missile'},{id:'double',key:'gradius.powerName.double'},{id:'laser',key:'gradius.powerName.laser'},{id:'option',key:'gradius.powerName.option'}];
const STAGES=[
 {bossHp:8,bossSpeed:BOSS_FIRE_INTERVAL,bossVolley:BOSS_VOLLEY,enemyBulletSpeed:ENEMY_BULLET_SPEED,waves:[{count:5,carrierAt:[2],interval:0.55,speed:150,amp:34},{count:6,carrierAt:[1,4],interval:0.5,speed:160,amp:40}]},
 {bossHp:10,bossSpeed:0.96,bossVolley:3,enemyBulletSpeed:195,waves:[{count:6,carrierAt:[1,4],interval:0.5,speed:165,amp:42},{count:7,carrierAt:[2,5],interval:0.46,speed:175,amp:48}]},
 {bossHp:12,bossSpeed:0.82,bossVolley:4,enemyBulletSpeed:205,waves:[{count:7,carrierAt:[1,4,6],interval:0.46,speed:180,amp:46},{count:8,carrierAt:[2,5],interval:0.42,speed:190,amp:52}]}
];
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function log(s,k,v,kind){s.log.push({key:k,values:v||{},kind:kind||'narration'});if(s.log.length>MAX_LOG)s.log.shift();}
function cursorItem(p){return p.capsules>0?POWER_ITEMS[(p.capsules-1)%POWER_ITEMS.length].id:null;}
function freshPlayer(){return{x:PLAYER_X,y:PLAYER_START_Y,move:0,input:null,fireTimer:0,missileTimer:0,invuln:0.8,speedLevel:0,missile:false,gun:'single',options:[],capsules:0,trail:[]};}
function optionPos(p,idx){
  const delay=idx===0?14:28;
  const trail=p.trail||[];
  if(trail.length>delay){const q=trail[trail.length-1-delay];return{x:Math.max(36,q.x-24*(idx+1)),y:q.y};}
  return{x:p.x-24*(idx+1),y:clamp(p.y+(idx===0?-28:28),PLAY_TOP,PLAY_BOTTOM)};
}
function makeEntries(spec,stage,wave){
  const entries=[];
  const carriers=spec.carrierAt||[];
  for(let i=0;i<spec.count;i+=1){
    const type=carriers.includes(i)?'carrier':'fighter';
    entries.push({type,index:i,interval:spec.interval,speed:spec.speed,amp:spec.amp,stage,wave});
  }
  return entries;
}
function startWave(s,index,logIt){
  const spec=s.waves[index];
  s.waveIndex=index;s.waveEntries=makeEntries(spec,s.stage,index);s.entryIndex=0;s.spawnTimer=0.65;
  if(logIt)log(s,'gradius.waveStart',{stage:s.stage,wave:index+1,total:s.waves.length,enemies:s.waveEntries.length},'system');
}
function startBoss(s,ev){
  const def=s.def;
  s.boss={x:W+80,y:326,targetX:BOSS_TARGET_X,baseY:326,age:0,hp:def.bossHp,maxHp:def.bossHp,fireTimer:1.15,flash:0,volley:def.bossVolley,fireInterval:def.bossSpeed};
  log(s,'gradius.bossStart',{stage:s.stage},'bad');
  if(ev)ev.push({type:'bossStart',stage:s.stage,hp:s.boss.hp,maxHp:s.boss.maxHp});
}
function setupStage(s,stage,logIt){
  const def=STAGES[stage-1];
  s.stage=stage;s.def=def;s.maxStage=MAX_STAGE;s.waves=def.waves.map(w=>({...w,carrierAt:[...w.carrierAt]}));
  s.nextEnemyId=1;s.nextBulletId=1;s.nextEnemyBulletId=1;s.nextPickupId=1;s.nextOptionId=1;
  s.bullets=[];s.enemyBullets=[];s.enemies=[];s.pickups=[];s.boss=null;s.waveEntries=[];s.entryIndex=0;s.spawnTimer=0;s.waveIndex=0;s.bossDefeated=false;
  const p=s.player;p.x=PLAYER_X;p.y=PLAYER_START_Y;p.move=0;p.input=null;p.fireTimer=0;p.missileTimer=0;p.invuln=Math.max(p.invuln||0,0.8);p.trail=[];
  if(logIt)log(s,'gradius.stageStart',{stage,waves:s.waves.length},'system');
  startWave(s,0,logIt);
}
function create(seed){
  const actual=Number.isFinite(seed)?seed>>>0:Date.now()>>>0;
  const s={seed:actual,phase:'ready',stage:1,def:STAGES[0],maxStage:MAX_STAGE,score:0,lives:START_LIVES,time:0,waves:[],waveIndex:0,waveEntries:[],entryIndex:0,spawnTimer:0,enemies:[],bullets:[],enemyBullets:[],pickups:[],boss:null,nextEnemyId:1,nextBulletId:1,nextEnemyBulletId:1,nextPickupId:1,nextOptionId:1,player:freshPlayer(),log:[]};
  setupStage(s,1,false);s.enemies=[];s.waveEntries=[];s.player.invuln=0;s.log=[];
  return s;
}
function start(s){
  s.phase='playing';s.stage=1;s.score=0;s.lives=START_LIVES;s.time=0;s.log=[];s.player=freshPlayer();
  log(s,'gradius.intro',{},'system');setupStage(s,1,true);
  return s.log.slice();
}
function setMove(s,dir){
  const p=s.player;if(!p)return false;
  if(dir==='up'){p.move=-1;p.input='up';return true;}
  if(dir==='down'){p.move=1;p.input='down';return true;}
  if(dir===null||dir===undefined){p.move=0;p.input=null;return true;}
  return false;
}
function makeBullet(s,kind,x,y,extra){
  const base={id:s.nextBulletId++,kind,x,y,vx:BULLET_SPEED,vy:0,damage:1,pierce:false,radius:BULLET_RADIUS,hitIds:[]};
  if(kind==='double'){base.vx=BULLET_SPEED;}
  else if(kind==='laser'){base.vx=LASER_SPEED;base.damage=2;base.pierce=true;base.radius=6;}
  else if(kind==='missile'){base.vx=MISSILE_SPEED;base.damage=2;base.radius=9;base.kind='missile';}
  return Object.assign(base,extra||{});
}
function fire(s){
  if(s.phase!=='playing'||!s.player)return[];
  const p=s.player,ev=[];
  if(p.fireTimer<=0){
    const origins=[{x:p.x+20,y:p.y,main:true}];
    for(let i=0;i<p.options.length;i+=1){const pos=optionPos(p,i);origins.push({x:pos.x+16,y:pos.y,option:true});}
    let count=0;
    for(const o of origins){
      if(p.gun==='double'){
        s.bullets.push(makeBullet(s,'double',o.x,o.y-10));s.bullets.push(makeBullet(s,'double',o.x,o.y+10));count+=2;
      }else if(p.gun==='laser'){
        s.bullets.push(makeBullet(s,'laser',o.x,o.y));count+=1;
      }else{
        s.bullets.push(makeBullet(s,'bolt',o.x,o.y));count+=1;
      }
    }
    p.fireTimer=p.gun==='laser'?0.32:p.gun==='double'?0.2:0.18;
    ev.push({type:'shoot',kind:p.gun,x:p.x,y:p.y,count});
  }
  if(p.missile&&p.missileTimer<=0){
    s.bullets.push(makeBullet(s,'missile',p.x+18,p.y+12));
    p.missileTimer=MISSILE_TIMER;
    ev.push({type:'shoot',kind:'missile',x:p.x,y:p.y,count:1});
  }
  return ev;
}
function activatePower(s){
  if(s.phase!=='playing'||!s.player)return[];
  const p=s.player;if(p.capsules<=0)return[];
  const item=POWER_ITEMS[(p.capsules-1)%POWER_ITEMS.length].id;
  p.capsules=0;
  if(item==='speed'){p.speedLevel=Math.min(MAX_SPEED_LEVEL,p.speedLevel+1);}
  else if(item==='missile'){p.missile=true;}
  else if(item==='double'){p.gun='double';}
  else if(item==='laser'){p.gun='laser';}
  else if(item==='option'){if(p.options.length<MAX_OPTIONS)p.options.push(s.nextOptionId++);}
  log(s,'gradius.power.'+item,{},'good');
  return [{type:'power',item,speedLevel:p.speedLevel,missile:p.missile,gun:p.gun,options:p.options.length}];
}
function spawnPickup(s,x,y){
  s.pickups.push({id:s.nextPickupId++,x,y,vy:0});
  return s.pickups[s.pickups.length-1];
}
function spawnEnemy(s,entry){
  const i=entry.index,w=entry.wave,st=entry.stage;
  const baseY=132+((i*83+w*67+st*41)%384);
  const rawAmp=(entry.amp||36)*(0.65+0.35*((i%3)/2));
  const amp=Math.min(rawAmp,baseY-(PLAY_TOP+24),(PLAY_BOTTOM-24)-baseY);
  const type=entry.type;
  const e={id:s.nextEnemyId++,type,kind:type,x:W+46,baseY,y:baseY,age:0,amp,phase:i*0.9+w*0.55+st*0.3,freq:1.2+(i%4)*0.24,speed:entry.speed*(type==='carrier'?0.82:1),
    hp:type==='carrier'?2:1,maxHp:type==='carrier'?2:1,radius:type==='carrier'?CARRIER_RADIUS:ENEMY_RADIUS,points:type==='carrier'?CARRIER_POINTS:FIGHTER_POINTS,
    fireTimer:2.0+(i%3)*0.8,fireInterval:3.4+(i%2)*0.5,flash:0};
  s.enemies.push(e);
  return e;
}
function applyEnemyDamage(s,e,dmg,ev,hx,hy){
  e.hp-=dmg;e.flash=0.12;
  ev.push({type:'hitEnemy',enemyId:e.id,x:e.x,y:hy!=null?hy:e.y,damage:dmg,hp:e.hp,kind:e.type});
  if(e.hp<=0){
    const idx=s.enemies.indexOf(e);if(idx>=0)s.enemies.splice(idx,1);
    const pts=e.points*s.stage;s.score+=pts;
    ev.push({type:'kill',enemyId:e.id,x:e.x,y:e.y,points:pts,kind:e.type});
    if(e.type==='carrier'){const k=spawnPickup(s,e.x,e.y);ev.push({type:'drop',x:k.x,y:k.y});}
    return true;
  }
  return false;
}
function applyBossDamage(s,dmg,ev,hx,hy){
  const b=s.boss;if(!b)return false;
  b.hp-=dmg;b.flash=0.12;
  const pts=BOSS_HIT_POINTS*s.stage;s.score+=pts;
  ev.push({type:'bossHit',x:b.x-40,y:hy!=null?hy:b.y,damage:dmg,hp:b.hp,points:pts});
  if(b.hp<=0){
    const bx=b.x,by=b.y;const killPts=BOSS_KILL_POINTS*s.stage;s.score+=killPts;
    ev.push({type:'bossKill',x:bx,y:by,points:killPts});
    return true;
  }
  return false;
}
function finishStage(s,ev){
  const bonus=STAGE_BONUS*s.stage;s.score+=bonus;log(s,'gradius.stageClear',{stage:s.stage,bonus},'good');
  ev.push({type:'stageClear',stage:s.stage,bonus,nextStage:s.stage<MAX_STAGE?s.stage+1:null});
  if(s.stage>=MAX_STAGE){s.boss=null;s.phase='won';const wb=WIN_BONUS+s.lives*LIFE_BONUS;s.score+=wb;log(s,'gradius.matchWon',{score:s.score},'good');ev.push({type:'matchEnd',won:true,score:s.score,bonus:wb});return;}
  setupStage(s,s.stage+1,true);ev.push({type:'stageStart',stage:s.stage});
}
function loseLife(s,ev,x,y){
  const p=s.player;s.lives-=1;
  s.enemyBullets=[];s.pickups=[];
  p.speedLevel=0;p.missile=false;p.gun='single';p.options=[];p.capsules=0;p.fireTimer=0;p.missileTimer=0;p.x=PLAYER_X;p.y=PLAYER_START_Y;p.move=0;p.input=null;p.invuln=INVULN_TIME;p.trail=[];
  log(s,'gradius.hit',{lives:s.lives},'bad');ev.push({type:'hit',lives:s.lives,x,y});
  if(s.lives<=0){s.phase='lost';log(s,'gradius.matchLost',{score:s.score},'bad');ev.push({type:'matchEnd',won:false,score:s.score});return false;}
  return true;
}
function fireEnemyBullet(s,e){
  const p=s.player,base=Math.atan2(p.y-e.y,p.x-e.x),speed=s.def.enemyBulletSpeed;
  const b={id:s.nextEnemyBulletId++,x:e.x-18,y:e.y,vx:Math.cos(base)*speed,vy:Math.sin(base)*speed,radius:ENEMY_BULLET_RADIUS};
  s.enemyBullets.push(b);
  return b;
}
function fireBossVolley(s){
  const b=s.boss,p=s.player,base=Math.atan2(p.y-b.y,p.x-b.x),count=b.volley,step=0.16,start=base-((count-1)/2)*step;
  for(let i=0;i<count;i+=1){
    const ang=start+i*step,bul={id:s.nextEnemyBulletId++,x:b.x-Math.cos(ang)*40,y:b.y-Math.sin(ang)*40,vx:Math.cos(ang)*s.def.enemyBulletSpeed,vy:Math.sin(ang)*s.def.enemyBulletSpeed,radius:ENEMY_BULLET_RADIUS};
    s.enemyBullets.push(bul);
  }
  return count;
}
function update(s,dt){
  if(s.phase!=='playing'||!s.player||!Number.isFinite(dt)||dt<=0)return[];
  const step=Math.min(dt,0.1),ev=[],p=s.player;
  s.time+=step;
  if(p.invuln>0)p.invuln=Math.max(0,p.invuln-step);
  if(p.fireTimer>0)p.fireTimer=Math.max(0,p.fireTimer-step);
  if(p.missileTimer>0)p.missileTimer=Math.max(0,p.missileTimer-step);
  const speed=PLAYER_SPEED_BASE+p.speedLevel*SPEED_STEP;
  if(p.move!==0)p.y=clamp(p.y+p.move*speed*step,PLAY_TOP,PLAY_BOTTOM);
  p.trail.push({x:p.x,y:p.y});if(p.trail.length>TRAIL_MAX)p.trail.shift();
  // spawn wave entries / advance to boss
  if(!s.boss){
    if(s.entryIndex<s.waveEntries.length){
      s.spawnTimer-=step;
      while(s.entryIndex<s.waveEntries.length&&s.spawnTimer<=0){
        const e=spawnEnemy(s,s.waveEntries[s.entryIndex]);s.entryIndex+=1;
        ev.push({type:'spawn',enemyId:e.id,kind:e.type,x:e.x,y:e.y});
        s.spawnTimer+=(s.waveEntries[s.entryIndex-1].interval||0.5);
      }
    }else if(s.enemies.length===0){
      if(s.waveIndex+1<s.waves.length){
        startWave(s,s.waveIndex+1,true);
        ev.push({type:'waveStart',stage:s.stage,wave:s.waveIndex+1,total:s.waves.length,enemies:s.waveEntries.length});
      }else{
        startBoss(s,ev);
      }
    }
  }
  // player bullets
  for(const b of s.bullets){b.x+=b.vx*step;b.y+=b.vy*step;}
  s.bullets=s.bullets.filter(b=>b.x<W+30&&b.x>-30&&b.y>HEADER_H-30&&b.y<H+30);
  // pickups
  for(const k of s.pickups)k.x-=PICKUP_SPEED*step;
  s.pickups=s.pickups.filter(k=>k.x>-24);
  // enemies
  for(let i=s.enemies.length-1;i>=0;i-=1){
    const e=s.enemies[i];e.age+=step;e.x-=e.speed*step;e.y=clamp(e.baseY+Math.sin(e.age*e.freq+e.phase)*e.amp,PLAY_TOP+18,PLAY_BOTTOM-18);
    if(e.flash>0)e.flash=Math.max(0,e.flash-step);
    if(e.type==='fighter'){
      e.fireTimer-=step;
      if(e.fireTimer<=0&&e.x>190&&e.x<W-24){fireEnemyBullet(s,e);ev.push({type:'enemyFire',enemyId:e.id});e.fireTimer=e.fireInterval;}
    }
    if(e.x<-50)s.enemies.splice(i,1);
  }
  // boss
  if(s.boss){
    const b=s.boss;b.age+=step;if(b.flash>0)b.flash=Math.max(0,b.flash-step);
    if(b.x>b.targetX)b.x=Math.max(b.targetX,b.x-BOSS_ENTRY_SPEED*step);
    b.y=clamp(b.baseY+Math.sin(b.age*1.15)*52,PLAY_TOP+60,PLAY_BOTTOM-60);
    if(b.x<=b.targetX+2){b.fireTimer-=step;if(b.fireTimer<=0){const c=fireBossVolley(s);ev.push({type:'bossFire',count:c});b.fireTimer=b.fireInterval;}}
  }
  // enemy bullets move
  for(const b of s.enemyBullets){b.x+=b.vx*step;b.y+=b.vy*step;}
  s.enemyBullets=s.enemyBullets.filter(b=>b.x>-30&&b.x<W+30&&b.y>HEADER_H-30&&b.y<H+30);
  // player bullets hit enemies / boss
  let bossDefeated=false;
  for(let i=s.bullets.length-1;i>=0;i-=1){
    const b=s.bullets[i];let remove=false;
    if(b.kind==='missile'){
      let hitTarget=null;
      for(const e of s.enemies){if(Math.hypot(e.x-b.x,e.y-b.y)<e.radius+b.radius){hitTarget={kind:'enemy',e};break;}}
      if(!hitTarget&&s.boss&&s.boss.x<W+30&&Math.hypot(s.boss.x-b.x,s.boss.y-b.y)<BOSS_RADIUS+b.radius)hitTarget={kind:'boss'};
      if(hitTarget){
        remove=true;ev.push({type:'explode',x:b.x,y:b.y});
        if(hitTarget.kind==='enemy')applyEnemyDamage(s,hitTarget.e,2,ev,b.x,b.y);
        else if(applyBossDamage(s,2,ev,b.x,b.y))bossDefeated=true;
        for(let j=s.enemies.length-1;j>=0;j-=1){const e=s.enemies[j];if(e===hitTarget.e)continue;if(Math.hypot(e.x-b.x,e.y-b.y)<=MISSILE_SPLASH)applyEnemyDamage(s,e,1,ev,e.x,e.y);}
        if(!bossDefeated&&s.boss&&hitTarget.kind==='enemy'&&Math.hypot(s.boss.x-b.x,s.boss.y-b.y)<=MISSILE_SPLASH){if(applyBossDamage(s,1,ev,b.x,b.y))bossDefeated=true;}
      }
    }else if(b.pierce){
      for(let j=s.enemies.length-1;j>=0;j-=1){
        const e=s.enemies[j];if(b.hitIds.includes(e.id))continue;
        if(Math.hypot(e.x-b.x,e.y-b.y)<e.radius+b.radius){b.hitIds.push(e.id);applyEnemyDamage(s,e,b.damage,ev,b.x,b.y);}
      }
      if(!bossDefeated&&s.boss&&s.boss.x<W+30&&!b.hitIds.includes('boss')&&Math.hypot(s.boss.x-b.x,s.boss.y-b.y)<BOSS_RADIUS+b.radius){b.hitIds.push('boss');if(applyBossDamage(s,b.damage,ev,b.x,b.y))bossDefeated=true;}
    }else{
      for(let j=s.enemies.length-1;j>=0;j-=1){
        const e=s.enemies[j];
        if(Math.hypot(e.x-b.x,e.y-b.y)<e.radius+b.radius){applyEnemyDamage(s,e,b.damage,ev,b.x,b.y);remove=true;break;}
      }
      if(!remove&&!bossDefeated&&s.boss&&s.boss.x<W+30&&Math.hypot(s.boss.x-b.x,s.boss.y-b.y)<BOSS_RADIUS+b.radius){if(applyBossDamage(s,b.damage,ev,b.x,b.y))bossDefeated=true;remove=true;}
    }
    if(remove)s.bullets.splice(i,1);
  }
  if(bossDefeated){finishStage(s,ev);return ev;}
  // pickups collected
  for(let i=s.pickups.length-1;i>=0;i-=1){
    const k=s.pickups[i];
    if(Math.hypot(k.x-p.x,k.y-p.y)<PICKUP_RADIUS){
      s.pickups.splice(i,1);p.capsules=Math.min(MAX_CAPSULES,p.capsules+1);
      s.score+=CAPSULE_POINTS;log(s,'gradius.capsule',{count:p.capsules},'good');
      ev.push({type:'capsule',x:k.x,y:k.y,capsules:p.capsules,cursor:(p.capsules-1)%POWER_ITEMS.length,item:cursorItem(p)});
    }
  }
  // player damage
  if(p.invuln<=0){
    for(let i=s.enemyBullets.length-1;i>=0;i-=1){
      const b=s.enemyBullets[i];
      if(Math.hypot(b.x-p.x,b.y-p.y)<PLAYER_HIT_RADIUS+b.radius){
        if(!loseLife(s,ev,b.x,b.y))return ev;
        return ev;
      }
    }
    for(let i=s.enemies.length-1;i>=0;i-=1){
      const e=s.enemies[i];
      if(Math.hypot(e.x-p.x,e.y-p.y)<PLAYER_RADIUS+e.radius){
        s.enemies.splice(i,1);ev.push({type:'crash',x:e.x,y:e.y});
        if(!loseLife(s,ev,e.x,e.y))return ev;
        return ev;
      }
    }
  }
  return ev;
}
function counts(s){
  const p=s.player;
  return{phase:s.phase,stage:s.stage,def:{bossHp:s.def.bossHp,bossSpeed:s.def.bossSpeed,bossVolley:s.def.bossVolley,enemyBulletSpeed:s.def.enemyBulletSpeed,waves:s.def.waves.map(w=>({...w,carrierAt:[...w.carrierAt]}))},maxStage:s.maxStage,score:s.score,lives:s.lives,time:s.time,waves:s.waves.map(w=>({...w,carrierAt:[...w.carrierAt]})),waveIndex:s.waveIndex,waveEntries:s.waveEntries.map(e=>({...e})),entryIndex:s.entryIndex,spawnTimer:s.spawnTimer,enemies:s.enemies.map(e=>({...e})),bullets:s.bullets.map(b=>({...b,hitIds:[...b.hitIds]})),enemyBullets:s.enemyBullets.map(b=>({...b})),pickups:s.pickups.map(k=>({...k})),boss:s.boss?{...s.boss}:null,nextEnemyId:s.nextEnemyId,nextBulletId:s.nextBulletId,nextEnemyBulletId:s.nextEnemyBulletId,nextPickupId:s.nextPickupId,nextOptionId:s.nextOptionId,
    player:p?{...p,options:[...p.options],trail:p.trail.map(t=>({...t}))}:null,log:s.log.map(e=>({...e,values:e.values?{...e.values}:{}}))};
}
window.GradiusCore={W,H,HEADER_H,PLAY_TOP,PLAY_BOTTOM,PLAYER_X,PLAYER_START_Y,PLAYER_HIT_RADIUS,PLAYER_RADIUS,PLAYER_SPEED_BASE,SPEED_STEP,MAX_SPEED_LEVEL,BULLET_SPEED,LASER_SPEED,MISSILE_SPEED,MISSILE_TIMER,MISSILE_SPLASH,ENEMY_BULLET_RADIUS,ENEMY_RADIUS,CARRIER_RADIUS,BOSS_RADIUS,BOSS_TARGET_X,BOSS_ENTRY_SPEED,BOSS_FIRE_INTERVAL,BOSS_VOLLEY,PICKUP_RADIUS,PICKUP_SPEED,INVULN_TIME,MAX_STAGE,START_LIVES,MAX_CAPSULES,MAX_OPTIONS,TRAIL_MAX,POWER_ITEMS,STAGES,create,start,setMove,fire,activatePower,update,counts,cursorItem,optionPos};
})();
