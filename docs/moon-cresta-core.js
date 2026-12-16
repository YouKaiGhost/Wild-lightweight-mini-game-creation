(function(){
const W=720,H=640,HEADER_H=64,PLAYER_Y=540,PLAYER_HALF=32,PLAYER_SPEED=330,BULLET_SPEED=760,FIRE_COOLDOWN=0.24,BULLET_RADIUS=6,ENEMY_BULLET_RADIUS=7,PLAYER_HIT_RADIUS=14,ENEMY_RADIUS=18,ENEMY_HIT_RADIUS=23,MAX_STAGE=3,START_LIVES=3,MAX_TIER=3,DOCK_BONUS=200,ENEMY_POINTS=100,WAVE_BONUS=100,STAGE_BONUS=500,WIN_BONUS=1500,LIFE_BONUS=250,ENTRY_SPEED=270,INVULN_TIME=1.6,DOCK_RADIUS=34,DOCK_TIME=1.1,MAX_LOG=24;
const STAGES=[
 {fireInterval:2.2,bulletSpeed:160,volley:1,waves:[{pattern:0,count:6,cols:3},{pattern:1,count:8,cols:4}]},
 {fireInterval:1.9,bulletSpeed:172,volley:2,waves:[{pattern:2,count:8,cols:4},{pattern:3,count:10,cols:5}]},
 {fireInterval:1.65,bulletSpeed:185,volley:3,waves:[{pattern:4,count:10,cols:5},{pattern:5,count:12,cols:4}]}
];
function rng(seed){let v=seed>>>0;return()=>{v+=0x6D2B79F5;let r=Math.imul(v^(v>>>15),1|v);r^=r+Math.imul(r^(r>>>7),61|r);return((r^(r>>>14))>>>0)/4294967296;};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function log(s,k,v,kind){s.log.push({key:k,values:v||{},kind:kind||'narration'});if(s.log.length>MAX_LOG)s.log.shift();}
function buildEnemies(s,w){
  const rows=Math.ceil(w.count/w.cols),span=W-190,enemies=[];
  for(let i=0;i<w.count;i+=1){
    const row=Math.floor(i/w.cols),col=i%w.cols;
    const baseX=95+(col+0.5)*(span/w.cols),baseY=142+row*60;
    const phase=i*0.64+row*0.5+s.stage*0.2;
    enemies.push({id:s.nextEnemyId++,row,col,variant:(i+w.pattern)%4,baseX,baseY,x:baseX,y:-80,
      ampX:36+w.pattern*4,ampY:8+s.stage*2,freqX:1.35+w.pattern*0.16,freqY:1.85+w.pattern*0.12,
      age:0,enter:190+row*26+col*22,phase});
  }
  return enemies;
}
function startWave(s,index){
  const w=s.waves[index];
  s.waveIndex=index;s.enemies=buildEnemies(s,w);s.bullets=[];s.enemyBullets=[];s.dock=null;s.dockTimer=1.0;
  s.enemyFireTimer=s.def.fireInterval*0.9;
  log(s,'mooncresta.waveStart',{wave:index+1,total:s.waves.length,enemies:s.enemies.length},'system');
}
function setupStage(s,stage,resetTier){
  const def=STAGES[stage-1];
  s.stage=stage;s.def=def;s.maxStage=MAX_STAGE;s.waves=def.waves.map(w=>({...w}));
  s.nextEnemyId=1;s.nextBulletId=1;s.nextEnemyBulletId=1;
  if(resetTier){s.player.tier=1;}
  s.player.x=W/2;s.player.move=0;s.player.input=null;s.player.fireTimer=0;
  s.player.invuln=Math.max(s.player.invuln,0.8);
  s.time=0;
  log(s,'mooncresta.stageStart',{stage,waves:s.waves.length},'system');
  startWave(s,0);
}
function create(seed){
  const actual=Number.isFinite(seed)?seed>>>0:Date.now()>>>0;
  const s={seed:actual,rng:rng(actual),phase:'ready',stage:1,def:STAGES[0],maxStage:MAX_STAGE,score:0,lives:START_LIVES,time:0,waves:[],waveIndex:0,enemies:[],bullets:[],enemyBullets:[],dock:null,dockTimer:1,enemyFireTimer:1,nextEnemyId:1,nextBulletId:1,nextEnemyBulletId:1,player:{x:W/2,move:0,input:null,fireTimer:0,invuln:0,tier:1},log:[]};
  setupStage(s,1,true);s.enemies=[];s.player.invuln=0;s.log=[];s.dock=null;
  return s;
}
function start(s){
  s.rng=rng(s.seed);s.phase='playing';s.score=0;s.lives=START_LIVES;s.time=0;s.log=[];
  s.player={x:W/2,move:0,input:null,fireTimer:0,invuln:1.0,tier:1};
  log(s,'mooncresta.intro',{},'system');setupStage(s,1,true);
  return s.log.slice();
}
function setMove(s,dir){const p=s.player;if(dir==='left'){p.input='left';p.move=-1;}else if(dir==='right'){p.input='right';p.move=1;}else{p.input=null;p.move=0;}return true;}
function spawnDock(s){
  const side=s.rng()<0.5?-1:1;
  const x=clamp(s.player.x+side*(85+s.rng()*120),105,W-105);
  s.dock={id:1,x,y:HEADER_H-18,speed:96,age:0};
  return s.dock;
}
function fire(s){
  if(s.phase!=='playing'||s.player.fireTimer>0)return[];
  const p=s.player,tier=clamp(p.tier,1,MAX_TIER);
  p.fireTimer=FIRE_COOLDOWN-(tier-1)*0.02;
  const offsets=tier===1?[0]:tier===2?[-12,12]:[-20,0,20];
  const ev=[];
  for(const off of offsets){
    const b={id:s.nextBulletId++,x:p.x+off,y:PLAYER_Y-40};
    s.bullets.push(b);
    ev.push({type:'shoot',x:b.x,y:b.y,tier});
  }
  return ev;
}
function loseLife(s,ev,x,y){
  const p=s.player;s.lives-=1;p.tier=1;p.x=W/2;p.move=0;p.input=null;p.fireTimer=0;p.invuln=INVULN_TIME;
  s.enemyBullets=[];s.dock=null;s.dockTimer=1.2;
  log(s,'mooncresta.hit',{lives:s.lives},'bad');ev.push({type:'hit',lives:s.lives,x,y});
  if(s.lives<=0){s.phase='lost';log(s,'mooncresta.matchLost',{score:s.score},'bad');ev.push({type:'matchEnd',won:false,score:s.score});return false;}
  return true;
}
function finishStage(s,ev){
  const bonus=STAGE_BONUS*s.stage;s.score+=bonus;log(s,'mooncresta.stageClear',{stage:s.stage,bonus},'good');
  ev.push({type:'stageClear',stage:s.stage,bonus,nextStage:s.stage<MAX_STAGE?s.stage+1:null});
  if(s.stage>=MAX_STAGE){s.phase='won';const wb=WIN_BONUS+s.lives*LIFE_BONUS;s.score+=wb;log(s,'mooncresta.matchWon',{score:s.score},'good');ev.push({type:'matchEnd',won:true,score:s.score,bonus:wb});return;}
  setupStage(s,s.stage+1,false);ev.push({type:'stageStart',stage:s.stage});
}
function finishWave(s,ev){
  const bonus=WAVE_BONUS*s.stage;s.score+=bonus;log(s,'mooncresta.waveClear',{stage:s.stage,wave:s.waveIndex+1,bonus},'good');
  ev.push({type:'waveClear',stage:s.stage,wave:s.waveIndex+1,bonus});
  s.waveIndex+=1;
  if(s.waveIndex<s.waves.length){startWave(s,s.waveIndex);ev.push({type:'waveStart',wave:s.waveIndex+1,total:s.waves.length});return;}
  finishStage(s,ev);
}
function enemyVolley(s){
  const p=s.player,alive=s.enemies.filter(e=>e.y>HEADER_H+18&&e.y<390);
  if(!alive.length)return null;
  const shooter=alive[Math.floor(s.rng()*alive.length)];
  const base=Math.atan2(PLAYER_Y-shooter.y,p.x-shooter.x);
  const count=s.def.volley,step=0.17,start=base-((count-1)/2)*step,out=[];
  for(let i=0;i<count;i+=1){
    const ang=start+i*step,vx=Math.cos(ang)*s.def.bulletSpeed,vy=Math.sin(ang)*s.def.bulletSpeed;
    if(vy<45)continue;
    const b={id:s.nextEnemyBulletId++,x:shooter.x+Math.cos(ang)*18,y:shooter.y+Math.sin(ang)*18,vx,vy};
    s.enemyBullets.push(b);out.push(b);
  }
  return out;
}
function update(s,dt){
  if(s.phase!=='playing'||!Number.isFinite(dt)||dt<=0)return[];
  const step=Math.min(dt,0.1),ev=[],p=s.player;
  s.time+=step;
  p.x=clamp(p.x+p.move*PLAYER_SPEED*step,PLAYER_HALF,W-PLAYER_HALF);
  if(p.fireTimer>0)p.fireTimer=Math.max(0,p.fireTimer-step);
  if(p.invuln>0)p.invuln=Math.max(0,p.invuln-step);
  for(const b of s.bullets)b.y-=BULLET_SPEED*step;
  s.bullets=s.bullets.filter(b=>b.y>HEADER_H-18);
  for(const e of s.enemies){
    e.age+=step;e.enter=Math.max(0,e.enter-ENTRY_SPEED*step);
    e.x=e.baseX+Math.sin(e.age*e.freqX+e.phase)*e.ampX;
    e.y=e.baseY+Math.sin(e.age*e.freqY+e.phase*0.7)*e.ampY-e.enter;
  }
  // Dock stage descends toward the ship.
  if(s.dock){
    const d=s.dock;d.age+=step;d.y+=d.speed*step;
    if(p.tier<MAX_TIER&&d.y>=PLAYER_Y-30&&d.y<=PLAYER_Y+12&&Math.abs(d.x-p.x)<=DOCK_RADIUS){
      p.tier+=1;s.score+=DOCK_BONUS;ev.push({type:'dock',tier:p.tier,x:d.x,y:d.y,points:DOCK_BONUS});
      log(s,'mooncresta.docked',{tier:p.tier},'good');s.dock=null;s.dockTimer=0.8;
    }else if(d.y>PLAYER_Y+34){
      ev.push({type:'dockMiss',x:d.x,y:d.y});log(s,'mooncresta.dockMiss',{},'narration');s.dock=null;s.dockTimer=3.4;
    }
  }else if(p.tier<MAX_TIER){
    s.dockTimer-=step;if(s.dockTimer<=0)spawnDock(s);
  }
  // Enemy shooting.
  s.enemyFireTimer-=step;
  if(s.enemyFireTimer<=0){
    const volley=enemyVolley(s);
    if(volley&&volley.length)ev.push({type:'enemyFire',count:volley.length});
    s.enemyFireTimer=s.def.fireInterval*(0.9+0.2*s.rng());
  }
  for(const b of s.enemyBullets){b.x+=b.vx*step;b.y+=b.vy*step;}
  s.enemyBullets=s.enemyBullets.filter(b=>b.x>-24&&b.x<W+24&&b.y>-24&&b.y<H+24);
  // Player bullets hit enemies.
  for(let i=s.bullets.length-1;i>=0;i-=1){
    const b=s.bullets[i];
    for(let j=s.enemies.length-1;j>=0;j-=1){
      const e=s.enemies[j];
      if(e.y<HEADER_H+10)continue;
      const dx=b.x-e.x,dy=b.y-e.y;
      if(dx*dx+dy*dy<ENEMY_HIT_RADIUS*ENEMY_HIT_RADIUS){
        const pts=ENEMY_POINTS*s.stage;s.score+=pts;
        ev.push({type:'kill',x:e.x,y:e.y,points:pts,remaining:s.enemies.length-1,enemyId:e.id});
        s.enemies.splice(j,1);s.bullets.splice(i,1);break;
      }
    }
  }
  if(s.enemies.length===0){finishWave(s,ev);return ev;}
  // Player damage from bullets.
  if(p.invuln<=0){
    for(let i=s.enemyBullets.length-1;i>=0;i-=1){
      const b=s.enemyBullets[i],dx=b.x-p.x,dy=b.y-PLAYER_Y;
      if(dx*dx+dy*dy<PLAYER_HIT_RADIUS*PLAYER_HIT_RADIUS){
        s.enemyBullets.splice(i,1);
        if(!loseLife(s,ev,b.x,b.y))return ev;
        break;
      }
    }
  }
  return ev;
}
function counts(s){
  return{phase:s.phase,stage:s.stage,def:{fireInterval:s.def.fireInterval,bulletSpeed:s.def.bulletSpeed,volley:s.def.volley,waves:s.def.waves.map(w=>({...w}))},maxStage:s.maxStage,score:s.score,lives:s.lives,time:s.time,waves:s.waves.map(w=>({...w})),waveIndex:s.waveIndex,enemies:s.enemies.map(e=>({...e})),bullets:s.bullets.map(b=>({...b})),enemyBullets:s.enemyBullets.map(b=>({...b})),dock:s.dock?{...s.dock}:null,dockTimer:s.dockTimer,enemyFireTimer:s.enemyFireTimer,nextEnemyId:s.nextEnemyId,nextBulletId:s.nextBulletId,nextEnemyBulletId:s.nextEnemyBulletId,player:{...s.player},log:s.log.map(e=>({...e,values:e.values?{...e.values}:{}}))};
}
window.MoonCrestaCore={W,H,HEADER_H,PLAYER_Y,PLAYER_HALF,PLAYER_SPEED,BULLET_SPEED,FIRE_COOLDOWN,BULLET_RADIUS,ENEMY_BULLET_RADIUS,PLAYER_HIT_RADIUS,ENEMY_RADIUS,ENEMY_HIT_RADIUS,MAX_STAGE,START_LIVES,MAX_TIER,DOCK_BONUS,ENEMY_POINTS,WAVE_BONUS,STAGE_BONUS,WIN_BONUS,LIFE_BONUS,ENTRY_SPEED,INVULN_TIME,DOCK_RADIUS,DOCK_TIME,STAGES,create,start,setMove,fire,update,counts};
})();
