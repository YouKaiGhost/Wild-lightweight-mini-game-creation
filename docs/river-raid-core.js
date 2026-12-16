(function(){
const W=720,H=640,HEADER_H=64,PLAYER_Y=540,PLAYER_HALF=20,PLAYER_SPEED=255,BULLET_SPEED=640,FIRE_COOLDOWN=0.22,BULLET_RADIUS=6,MAX_FUEL=100,REFUEL=35,FUEL_PICKUP_RADIUS=30,BRIDGE_STOP_Y=230,SPAWN_GAP=155,MAX_LOG=24,START_LIVES=3,MAX_STAGE=3,SHIP_POINTS=100,TANK_POINTS=150,FUEL_POINTS=50,BRIDGE_POINTS=500,STAGE_BONUS=300,WIN_BONUS=1500,LIFE_BONUS=250,INVULN_TIME=1.5,BRIDGE_HP=5;
const STAGES=[
 {scrollSpeed:135,fuelDrain:5.5,length:1250,pattern:['ship','fuel','tank','ship','fuel','tank']},
 {scrollSpeed:150,fuelDrain:5.8,length:1400,pattern:['ship','fuel','tank','ship','tank','fuel','ship']},
 {scrollSpeed:165,fuelDrain:6.2,length:1550,pattern:['ship','fuel','tank','ship','fuel','tank','ship','fuel']}
];
function rng(seed){let v=seed>>>0;return()=>{v+=0x6D2B79F5;let r=Math.imul(v^(v>>>15),1|v);r^=r+Math.imul(r^(r>>>7),61|r);return((r^(r>>>14))>>>0)/4294967296;};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function log(s,k,v,kind){s.log.push({key:k,values:v||{},kind:kind||'narration'});if(s.log.length>MAX_LOG)s.log.shift();}
function riverCenter(s,u){return W/2+Math.sin(u*0.0036+s.stage*1.31)*112;}
function riverHalf(s,u){return 122+Math.sin(u*0.0063+s.stage*0.87)*26;}
function riverBounds(s,u){const c=riverCenter(s,u),h=riverHalf(s,u);return{left:c-h,right:c+h,center:c,half:h};}
function makeObject(s,type,index,u){
  const b=riverBounds(s,u),offs=type==='ship'?[-0.35,0.25,0.45,-0.2][index%4]:type==='fuel'?[-0.32,0.34,-0.2,0.28][index%4]:(index%2===0?-1:1);
  const x=type==='tank'?b.center+offs*(b.half+18):b.center+offs*b.half;
  const hp=type==='ship'?1:type==='tank'?2:1;
  const points=(type==='ship'?SHIP_POINTS:type==='tank'?TANK_POINTS:FUEL_POINTS)*s.stage;
  return{id:s.nextObjectId++,type,x,u,screenY:0,hp,maxHp:hp,radius:type==='fuel'?24:22,points,collected:false};
}
function setupStage(s,stage,logIt){
  const def=STAGES[stage-1];
  s.stage=stage;s.def=def;s.maxStage=MAX_STAGE;s.dist=0;s.score=s.score||0;s.fuel=MAX_FUEL;
  s.objects=[];s.bullets=[];s.bridgeHeld=false;s.nextObjectId=1;s.nextBulletId=1;s.spawnIndex=0;s.nextSpawnU=300;
  const bridgeU=def.length;
  const bb=riverBounds(s,bridgeU);
  s.bridge={id:1,type:'bridge',x0:bb.left-10,x1:bb.right+10,u:bridgeU,hp:BRIDGE_HP,maxHp:BRIDGE_HP,points:BRIDGE_POINTS*stage,screenY:PLAYER_Y-bridgeU};
  const p=s.player;p.x=riverCenter(s,0);p.input=null;p.move=0;p.fireTimer=0;p.invuln=Math.max(p.invuln||0,0.8);
  if(logIt)log(s,'river.stageStart',{stage,length:def.length},'system');
  spawnAhead(s);
}
function spawnAhead(s){
  const stopU=s.bridge.u-130;
  while(s.nextSpawnU<s.dist+PLAYER_Y+30&&s.nextSpawnU<stopU){
    const kind=s.def.pattern[s.spawnIndex%s.def.pattern.length];
    s.objects.push(makeObject(s,kind,s.spawnIndex,s.nextSpawnU));
    s.spawnIndex+=1;s.nextSpawnU+=SPAWN_GAP;
  }
}
function create(seed){
  const actual=Number.isFinite(seed)?seed>>>0:Date.now()>>>0;
  const s={seed:actual,rng:rng(actual),phase:'ready',stage:1,def:STAGES[0],maxStage:MAX_STAGE,score:0,lives:START_LIVES,time:0,dist:0,fuel:MAX_FUEL,objects:[],bullets:[],bridge:null,bridgeHeld:false,nextObjectId:1,nextBulletId:1,spawnIndex:0,nextSpawnU:300,player:{x:W/2,move:0,input:null,fireTimer:0,invuln:0},log:[]};
  setupStage(s,1,false);s.objects=[];s.bridge=null;s.player.invuln=0;s.log=[];
  return s;
}
function start(s){
  s.rng=rng(s.seed);s.phase='playing';s.stage=1;s.score=0;s.lives=START_LIVES;s.time=0;s.log=[];s.player={x:W/2,move:0,input:null,fireTimer:0,invuln:0.8};
  log(s,'river.intro',{},'system');setupStage(s,1,true);
  return s.log.slice();
}
function setMove(s,dir){const p=s.player;if(!p)return false;if(dir==='left'){p.input='left';p.move=-1;return true;}if(dir==='right'){p.input='right';p.move=1;return true;}if(dir===null||dir===undefined){p.input=null;p.move=0;return true;}return false;}
function fire(s){
  const p=s.player;if(s.phase!=='playing'||!p||p.fireTimer>0)return[];
  p.fireTimer=FIRE_COOLDOWN;
  const b={id:s.nextBulletId++,x:p.x,y:PLAYER_Y-26,vx:0,vy:-BULLET_SPEED,radius:BULLET_RADIUS};
  s.bullets.push(b);
  return [{type:'shoot',x:b.x,y:b.y}];
}
function loseLife(s,ev,reason,x,y){
  const p=s.player;s.lives-=1;p.input=null;p.move=0;p.fireTimer=0;p.invuln=INVULN_TIME;
  p.x=riverCenter(s,s.dist);s.bullets=[];
  if(reason==='fuel')s.fuel=Math.max(s.fuel,55);
  log(s,reason==='fuel'?'river.outOfFuel':'river.bankCrash',{lives:s.lives},'bad');
  ev.push({type:'hit',reason,lives:s.lives,x,y});
  if(s.lives<=0){s.phase='lost';log(s,'river.matchLost',{score:s.score},'bad');ev.push({type:'matchEnd',won:false,score:s.score});return false;}
  return true;
}
function finishStage(s,ev){
  const bonus=STAGE_BONUS*s.stage;s.score+=bonus;log(s,'river.stageClear',{stage:s.stage,bonus},'good');
  ev.push({type:'stageClear',stage:s.stage,bonus,nextStage:s.stage<MAX_STAGE?s.stage+1:null});
  if(s.stage>=MAX_STAGE){s.phase='won';const wb=WIN_BONUS+s.lives*LIFE_BONUS;s.score+=wb;log(s,'river.matchWon',{score:s.score},'good');ev.push({type:'matchEnd',won:true,score:s.score,bonus:wb});return;}
  setupStage(s,s.stage+1,true);ev.push({type:'stageStart',stage:s.stage});
}
function update(s,dt){
  if(s.phase!=='playing'||!s.player||!Number.isFinite(dt)||dt<=0)return[];
  const step=Math.min(dt,0.1),ev=[],p=s.player;
  s.time+=step;
  if(p.invuln>0)p.invuln=Math.max(0,p.invuln-step);
  if(p.fireTimer>0)p.fireTimer=Math.max(0,p.fireTimer-step);
  // movement + bank check
  if(p.move!==0)p.x=clamp(p.x+p.move*PLAYER_SPEED*step,10,W-10);
  if(p.invuln<=0){
    const b=riverBounds(s,s.dist);
    if(p.x<b.left+4||p.x>b.right-4){
      ev.push(...[]);
      if(!loseLife(s,ev,'bank',p.x,PLAYER_Y))return ev;
      return ev;
    }
  }
  // fuel drain
  s.fuel=Math.max(0,s.fuel-s.def.fuelDrain*step);
  if(s.fuel<=0){
    if(!loseLife(s,ev,'fuel',p.x,PLAYER_Y))return ev;
    return ev;
  }
  // scroll
  const stopDist=s.bridge.u-(PLAYER_Y-BRIDGE_STOP_Y);
  if(!s.bridgeHeld){
    s.dist+=s.def.scrollSpeed*step;
    if(s.dist>=stopDist){s.dist=stopDist;s.bridgeHeld=true;log(s,'river.bridgeHold',{stage:s.stage},'bad');ev.push({type:'bridgeHold',stage:s.stage,x:s.bridge.x0,y:BRIDGE_STOP_Y});}
    spawnAhead(s);
  }
  // objects move with camera (computed screenY)
  for(const o of s.objects)o.screenY=PLAYER_Y-(o.u-s.dist);
  s.objects=s.objects.filter(o=>o.screenY<H+50);
  if(s.bridge)s.bridge.screenY=PLAYER_Y-(s.bridge.u-s.dist);
  // bullets
  for(const b of s.bullets)b.y+=b.vy*step;
  s.bullets=s.bullets.filter(b=>b.y>HEADER_H-20);
  // bullet collisions with objects
  for(let i=s.bullets.length-1;i>=0;i-=1){
    const b=s.bullets[i];let hit=false;
    for(let j=s.objects.length-1;j>=0;j-=1){
      const o=s.objects[j];if(o.type==='fuel')continue;
      const sy=PLAYER_Y-(o.u-s.dist);
      if(Math.hypot(b.x-o.x,b.y-sy)<o.radius+b.radius){
        s.bullets.splice(i,1);o.hp-=1;
        if(o.hp<=0){s.objects.splice(j,1);s.score+=o.points;ev.push({type:'hitTarget',x:o.x,y:sy,hp:0,kind:o.type});ev.push({type:'kill',kind:o.type,x:o.x,y:sy,points:o.points});}
        else ev.push({type:'hitTarget',x:o.x,y:sy,hp:o.hp,kind:o.type});
        hit=true;break;
      }
    }
    if(hit)continue;
    if(s.bridge&&!hit){
      const br=s.bridge,by=PLAYER_Y-(br.u-s.dist);
      if(b.y<=by+12&&b.y>=by-24&&b.x>=br.x0&&b.x<=br.x1){
        s.bullets.splice(i,1);br.hp-=1;
        ev.push({type:'bridgeHit',x:b.x,y:by,hp:br.hp,maxHp:br.maxHp});
        if(br.hp<=0){
          s.score+=br.points;ev.push({type:'bridgeDestroyed',x:(br.x0+br.x1)/2,y:by,points:br.points,stage:s.stage});
          finishStage(s,ev);return ev;
        }
      }
    }
  }
  // fuel depots flyover
  for(let j=s.objects.length-1;j>=0;j-=1){
    const o=s.objects[j];if(o.type!=='fuel')continue;
    const sy=PLAYER_Y-(o.u-s.dist);
    if(sy>PLAYER_Y-30&&sy<PLAYER_Y+30&&Math.abs(p.x-o.x)<FUEL_PICKUP_RADIUS){
      s.objects.splice(j,1);s.fuel=Math.min(MAX_FUEL,s.fuel+REFUEL);s.score+=o.points;
      log(s,'river.refuel',{fuel:Math.round(s.fuel)},'good');
      ev.push({type:'refuel',x:o.x,y:PLAYER_Y,points:o.points,fuel:Math.round(s.fuel)});
    }
  }
  return ev;
}
function counts(s){
  const p=s.player;
  return{phase:s.phase,stage:s.stage,def:{scrollSpeed:s.def.scrollSpeed,fuelDrain:s.def.fuelDrain,length:s.def.length,pattern:[...s.def.pattern]},maxStage:s.maxStage,score:s.score,lives:s.lives,time:s.time,dist:s.dist,fuel:s.fuel,objects:s.objects.map(o=>({...o})),bullets:s.bullets.map(b=>({...b})),bridge:s.bridge?{...s.bridge}:null,bridgeHeld:s.bridgeHeld,nextObjectId:s.nextObjectId,nextBulletId:s.nextBulletId,spawnIndex:s.spawnIndex,nextSpawnU:s.nextSpawnU,player:{...p},log:s.log.map(e=>({...e,values:e.values?{...e.values}:{}}))};
}
window.RiverRaidCore={W,H,HEADER_H,PLAYER_Y,PLAYER_HALF,PLAYER_SPEED,BULLET_SPEED,FIRE_COOLDOWN,MAX_FUEL,REFUEL,BRIDGE_STOP_Y,START_LIVES,MAX_STAGE,SHIP_POINTS,TANK_POINTS,FUEL_POINTS,BRIDGE_POINTS,BRIDGE_HP,STAGES,create,start,setMove,fire,update,counts,riverCenter,riverHalf,riverBounds};
})();
