(function(){
const W=720,H=640,HEADER_H=64,ARENA_LEFT=96,ARENA_RIGHT=624,ARENA_TOP=102,ARENA_BOTTOM=630,ARENA_CX=(ARENA_LEFT+ARENA_RIGHT)/2,ARENA_CY=(ARENA_TOP+ARENA_BOTTOM)/2,INSET=120,CASTLE_CENTERS={ai1:{x:ARENA_LEFT+INSET,y:ARENA_TOP+INSET},ai2:{x:ARENA_RIGHT-INSET,y:ARENA_TOP+INSET},ai3:{x:ARENA_LEFT+INSET,y:ARENA_BOTTOM-INSET},player:{x:ARENA_RIGHT-INSET,y:ARENA_BOTTOM-INSET}},SHIELD_RADIUS=76,FORT_RADIUS=42,FIREBALL_RADIUS=10,MAX_BRICKS=3,PLAYER_SHIELD_SPEED=4.3,PLAYER_SHIELD_HALF=0.42,AI_SHIELD_HALF=0.22,AI_REACT=205,FIREBALL_BOOST=1.03,WALL_BOOST=1.015,MAX_FIREBALL_SPEED=520,BRICK_POINTS=50,CASTLE_KILL_POINTS=1000,STAGE_BONUS=500,WIN_BONUS=1500,LIFE_BONUS=250,MAX_STAGE=3,START_LIVES=3,MAX_LOG=24;
const STAGES=[{fireSpeed:240,aiSpeed:0.68},{fireSpeed:256,aiSpeed:0.8},{fireSpeed:272,aiSpeed:0.92}];
function rng(seed){let v=seed>>>0;return()=>{v+=0x6D2B79F5;let r=Math.imul(v^(v>>>15),1|v);r^=r+Math.imul(r^(r>>>7),61|r);return((r^(r>>>14))>>>0)/4294967296;};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function normAngle(a){while(a>Math.PI)a-=Math.PI*2;while(a<-Math.PI)a+=Math.PI*2;return a;}
function log(s,k,v,kind){s.log.push({key:k,values:v||{},kind:kind||'narration'});if(s.log.length>MAX_LOG)s.log.shift();}
function angleDiff(target,current){return normAngle(target-current);}
function guardAngle(x,y){return Math.atan2(ARENA_CY-y,ARENA_CX-x);}
function makeCastle(id,isPlayer,aiSpeed){
  const pos=CASTLE_CENTERS[id],g=guardAngle(pos.x,pos.y);
  return{id,isPlayer,x:pos.x,y:pos.y,color:id==='player'?'#38bdf8':id==='ai1'?'#fb7185':id==='ai2'?'#fbbf24':'#c084fc',alive:true,bricks:MAX_BRICKS,maxBricks:MAX_BRICKS,shieldAngle:g,guardAngle:g,shieldHalf:isPlayer?PLAYER_SHIELD_HALF:AI_SHIELD_HALF,aiSpeed};
}
function spawnFireball(s){
  const angle=s.rng()*Math.PI*2,speed=s.def.fireSpeed;
  s.fireball={id:s.nextFireballId++,x:ARENA_CX,y:ARENA_CY,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,radius:FIREBALL_RADIUS,last:null,age:0};
  return s.fireball;
}
function setupStage(s,stage,logIt){
  const def=STAGES[stage-1];
  s.stage=stage;s.def=def;s.maxStage=MAX_STAGE;
  s.castles=[makeCastle('player',true,0),makeCastle('ai1',false,def.aiSpeed),makeCastle('ai2',false,def.aiSpeed),makeCastle('ai3',false,def.aiSpeed)];
  s.player.invuln=Math.max(s.player.invuln||0,0.8);s.player.input=null;
  s.nextFireballId=1;s.fireball=null;
  if(logIt)log(s,'warlords.stageStart',{stage,rivals:3,fireSpeed:def.fireSpeed},'system');
  spawnFireball(s);
}
function create(seed){
  const actual=Number.isFinite(seed)?seed>>>0:Date.now()>>>0;
  const s={seed:actual,rng:rng(actual),phase:'ready',stage:1,def:STAGES[0],maxStage:MAX_STAGE,score:0,lives:START_LIVES,time:0,castles:[],fireball:null,nextFireballId:1,player:{input:null,invuln:0},log:[]};
  setupStage(s,1,false);s.fireball=null;s.player.invuln=0;s.log=[];
  return s;
}
function start(s){
  s.rng=rng(s.seed);s.phase='playing';s.stage=1;s.score=0;s.lives=START_LIVES;s.time=0;s.log=[];s.player={input:null,invuln:0.8};
  log(s,'warlords.intro',{},'system');setupStage(s,1,true);
  return s.log.slice();
}
function setMove(s,dir){
  const p=s.player;if(!p)return false;
  if(dir==='left'||dir==='right'){p.input=dir;return true;}
  if(dir===null||dir===undefined){p.input=null;return true;}
  return false;
}
function finishStage(s,ev){
  const bonus=STAGE_BONUS*s.stage;s.score+=bonus;log(s,'warlords.stageClear',{stage:s.stage,bonus},'good');
  ev.push({type:'stageClear',stage:s.stage,bonus,nextStage:s.stage<MAX_STAGE?s.stage+1:null});
  if(s.stage>=MAX_STAGE){s.phase='won';const wb=WIN_BONUS+s.lives*LIFE_BONUS;s.score+=wb;log(s,'warlords.matchWon',{score:s.score},'good');ev.push({type:'matchEnd',won:true,score:s.score,bonus:wb});return;}
  setupStage(s,s.stage+1,true);ev.push({type:'stageStart',stage:s.stage});
}
function update(s,dt){
  if(s.phase!=='playing'||!s.player||!Number.isFinite(dt)||dt<=0)return[];
  const step=Math.min(dt,0.1),ev=[],p=s.player;
  s.time+=step;
  if(p.invuln>0)p.invuln=Math.max(0,p.invuln-step);
  const pc=s.castles.find(c=>c.isPlayer);
  if(pc&&pc.alive&&p.input){
    pc.shieldAngle=normAngle(pc.shieldAngle+(p.input==='right'?1:-1)*PLAYER_SHIELD_SPEED*step);
  }
  const f=s.fireball;
  // AI shield tracking
  for(const c of s.castles){
    if(c.isPlayer||!c.alive)continue;
    let target=c.guardAngle;
    if(f){
      const dx=f.x-c.x,dy=f.y-c.y,dist=Math.hypot(dx,dy);
      const towardCastle=f.vx*(c.x-f.x)+f.vy*(c.y-f.y)>0;
      if(dist<AI_REACT&&towardCastle)target=Math.atan2(dy,dx);
    }
    const diff=angleDiff(target,c.shieldAngle),maxStep=c.aiSpeed*step;
    c.shieldAngle=normAngle(c.shieldAngle+clamp(diff,-maxStep,maxStep));
  }
  if(!f)return ev;
  // fireball move and wall bounce
  f.age+=step;f.x+=f.vx*step;f.y+=f.vy*step;
  const L=ARENA_LEFT+f.radius,R=ARENA_RIGHT-f.radius,T=ARENA_TOP+f.radius,B=ARENA_BOTTOM-f.radius;
  let bouncedWall=false;
  if(f.x<L){f.x=L;f.vx=Math.abs(f.vx);bouncedWall=true;}
  else if(f.x>R){f.x=R;f.vx=-Math.abs(f.vx);bouncedWall=true;}
  if(f.y<T){f.y=T;f.vy=Math.abs(f.vy);bouncedWall=true;}
  else if(f.y>B){f.y=B;f.vy=-Math.abs(f.vy);bouncedWall=true;}
  if(bouncedWall){const sp=Math.min(MAX_FIREBALL_SPEED,Math.hypot(f.vx,f.vy)*WALL_BOOST),len=Math.hypot(f.vx,f.vy)||1;f.vx=f.vx/len*sp;f.vy=f.vy/len*sp;ev.push({type:'wall',x:f.x,y:f.y});}
  // castle collisions
  for(const c of s.castles){
    if(!c.alive)continue;
    if(c.isPlayer&&p.invuln>0)continue;
    const dx=f.x-c.x,dy=f.y-c.y,dist=Math.hypot(dx,dy);
    if(dist<1)continue;
    const ang=Math.atan2(dy,dx),nx=dx/dist,ny=dy/dist;
    if(Math.abs(dist-SHIELD_RADIUS)<f.radius+12&&Math.abs(angleDiff(ang,c.shieldAngle))<=c.shieldHalf){
      const radialDot=f.vx*nx+f.vy*ny;
      if(radialDot<0){
        const snx=Math.cos(c.shieldAngle),sny=Math.sin(c.shieldAngle);
        const dot=f.vx*snx+f.vy*sny;
        let vx=f.vx-2*dot*snx,vy=f.vy-2*dot*sny;
        const sp=Math.min(MAX_FIREBALL_SPEED,Math.hypot(vx,vy)*FIREBALL_BOOST);
        const len=Math.hypot(vx,vy)||1;f.vx=vx/len*sp;f.vy=vy/len*sp;
        f.x=c.x+nx*(SHIELD_RADIUS+f.radius+2);f.y=c.y+ny*(SHIELD_RADIUS+f.radius+2);
        f.last=c.id;
        ev.push({type:'shield',castle:c.id,x:f.x,y:f.y,player:c.isPlayer,angle:+c.shieldAngle.toFixed(3)});
      }
      break;
    }
    if(dist<FORT_RADIUS+f.radius){
      const by=f.last;
      if(c.bricks>0){
        c.bricks-=1;
        let pts=0;
        if(by==='player'&&!c.isPlayer){pts=BRICK_POINTS;s.score+=pts;}
        const hitEvt={type:'brick',castle:c.id,by,bricks:c.bricks,x:c.x,y:c.y,points:pts,breached:c.bricks===0};
        // bounce off the keep
        const dot=f.vx*nx+f.vy*ny;
        if(dot<0){f.vx-=2*dot*nx;f.vy-=2*dot*ny;}
        const sp=Math.min(MAX_FIREBALL_SPEED,Math.hypot(f.vx,f.vy)*1.03),len=Math.hypot(f.vx,f.vy)||1;f.vx=f.vx/len*sp;f.vy=f.vy/len*sp;
        f.x=c.x+nx*(FORT_RADIUS+f.radius+1);f.y=c.y+ny*(FORT_RADIUS+f.radius+1);
        f.last=null;
        ev.push(hitEvt);
      }else{
        c.alive=false;
        const devt={type:'destroy',castle:c.id,by,x:c.x,y:c.y,points:0};
        if(by==='player'&&!c.isPlayer){devt.points=CASTLE_KILL_POINTS*s.stage;s.score+=devt.points;}
        ev.push(devt);
        if(c.isPlayer){
          s.lives-=1;log(s,'warlords.hit',{lives:s.lives},'bad');ev.push({type:'hit',lives:s.lives,x:c.x,y:c.y});
          if(s.lives<=0){s.phase='lost';log(s,'warlords.matchLost',{score:s.score},'bad');ev.push({type:'matchEnd',won:false,score:s.score});return ev;}
          c.alive=true;c.bricks=c.maxBricks;c.shieldAngle=c.guardAngle;p.invuln=1.3;
          spawnFireball(s);
          ev.push({type:'rebuild',lives:s.lives,x:c.x,y:c.y});
        }else{
          if(s.castles.every(x=>x.isPlayer||!x.alive)){finishStage(s,ev);return ev;}
        }
      }
      break;
    }
  }
  return ev;
}
function counts(s){
  const p=s.player;
  return{phase:s.phase,stage:s.stage,def:{fireSpeed:s.def.fireSpeed,aiSpeed:s.def.aiSpeed},maxStage:s.maxStage,score:s.score,lives:s.lives,time:s.time,castles:s.castles.map(c=>({...c})),fireball:s.fireball?{...s.fireball}:null,nextFireballId:s.nextFireballId,player:{...p},log:s.log.map(e=>({...e,values:e.values?{...e.values}:{}}))};
}
window.WarlordsCore={W,H,HEADER_H,ARENA_LEFT,ARENA_RIGHT,ARENA_TOP,ARENA_BOTTOM,ARENA_CX,ARENA_CY,CASTLE_CENTERS,SHIELD_RADIUS,FORT_RADIUS,FIREBALL_RADIUS,MAX_BRICKS,PLAYER_SHIELD_SPEED,PLAYER_SHIELD_HALF,AI_SHIELD_HALF,AI_REACT,MAX_FIREBALL_SPEED,BRICK_POINTS,CASTLE_KILL_POINTS,STAGE_BONUS,WIN_BONUS,LIFE_BONUS,MAX_STAGE,START_LIVES,STAGES,create,start,setMove,update,counts};
})();
