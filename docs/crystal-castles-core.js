(function(){
const W=720,H=640,HEADER_H=64,COLS=8,ROWS=8,TILE_W=86,TILE_H=43,ORIGIN_X=360,ORIGIN_Y=188;
const STEP_TIME=0.18,JUMP_TIME=0.36,JUMP_GRACE=0.28,JUMP_COOLDOWN=0.16,INVULN_TIME=1.6,HIT_RADIUS=0.58,GEM_POINTS=100,ROOM_BONUS=300,WIN_BONUS=1500,LIFE_BONUS=250,MAX_ROOM=3,START_LIVES=3,MAX_LOG=24;
const DIRS={ul:{dc:-1,dr:0,label:'↖'},ur:{dc:0,dr:-1,label:'↗'},dl:{dc:0,dr:1,label:'↙'},dr:{dc:1,dr:0,label:'↘'}};
function P(c,r){return {c,r};}
const ROOMS=[
 {start:{c:4,r:6,face:'dr'},
  walls:[[1,1],[6,1],[3,3],[4,3],[3,4],[4,4],[1,6],[6,6]],
  gems:[[0,0],[7,0],[0,7],[7,7],[3,1],[4,5],[1,3],[6,4],[2,6],[5,2]],
  enemies:[{kind:'ghost',speed:1.45,path:[P(0,2),P(6,2)]},{kind:'slime',speed:1.55,path:[P(7,5),P(1,5)]}],
  hazards:[]},
 {start:{c:4,r:7,face:'ul'},
  walls:[[4,1],[2,2],[6,2],[3,4],[5,4],[2,6],[4,6]],
  gems:[[0,0],[1,1],[7,1],[0,4],[7,4],[1,6],[6,6],[3,3],[4,5],[7,0]],
  enemies:[{kind:'ghost',speed:1.6,path:[P(0,3),P(7,3)]},{kind:'slime',speed:1.5,path:[P(1,0),P(1,7)]}],
  hazards:[{kind:'gear',speed:1.15,path:[P(0,5),P(7,5)]}]},
 {start:{c:7,r:6,face:'ul'},
  walls:[[2,1],[6,1],[4,2],[1,3],[6,3],[3,4],[5,4],[2,6],[5,6]],
  gems:[[1,0],[6,0],[4,1],[0,2],[7,2],[1,5],[6,5],[3,6],[4,7],[0,7]],
  enemies:[{kind:'ghost',speed:1.8,path:[P(0,7),P(7,7)]},{kind:'slime',speed:1.7,path:[P(7,5),P(0,5)]}],
  hazards:[{kind:'gear',speed:1.3,path:[P(1,0),P(6,0)]},{kind:'gear',speed:1.25,path:[P(0,1),P(0,6)]}]}
];
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function log(s,k,v,kind){s.log.push({key:k,values:v||{},kind:kind||'narration'});if(s.log.length>MAX_LOG)s.log.shift();}
function key(c,r){return c+','+r;}
function screenX(c,r){return ORIGIN_X+(c-r)*(TILE_W/2);}
function screenY(c,r){return ORIGIN_Y+(c+r)*(TILE_H/2);}
function segmentDuration(fromC,fromR,toC,toR,speed){return Math.max(1,Math.hypot(toC-fromC,toR-fromR))/speed;}
function makePatrol(id,spec,type){
  const path=spec.path.map(p=>({c:p.c,r:p.r}));
  const speed=spec.speed;
  return {id,type,kind:spec.kind||type,path,speed,dir:1,targetIndex:1,fromC:path[0].c,fromR:path[0].r,toC:path[1].c,toR:path[1].r,time:0,duration:segmentDuration(path[0].c,path[0].r,path[1].c,path[1].r,speed)};
}
function resetPatrol(pat){
  pat.fromC=pat.path[0].c;pat.fromR=pat.path[0].r;pat.time=0;pat.dir=1;pat.targetIndex=1;pat.toC=pat.path[1].c;pat.toR=pat.path[1].r;pat.duration=segmentDuration(pat.fromC,pat.fromR,pat.toC,pat.toR,pat.speed);
}
function resetPatrols(s){for(const e of s.enemies)resetPatrol(e);for(const h of s.hazards)resetPatrol(h);}
function setupRoom(s,room,logIt){
  const def=ROOMS[room-1];
  s.room=room;s.def=def;s.maxRoom=MAX_ROOM;
  s.walls=new Set(def.walls.map(w=>key(w[0],w[1])));
  s.gems=def.gems.map((g,i)=>({id:i+1,c:g[0],r:g[1]}));
  s.totalGems=s.gems.length;s.collected=0;
  s.enemies=def.enemies.map((e,i)=>makePatrol(i+1,e,'enemy'));
  s.hazards=def.hazards.map((h,i)=>makePatrol(i+1,h,'hazard'));
  const prevInv=s.player?s.player.invuln:0;
  const p=s.player||{};
  s.player={c:def.start.c,r:def.start.r,fromC:def.start.c,fromR:def.start.r,face:def.start.face||'dr',input:null,buffer:null,stepTimer:0,jumping:null,invuln:Math.max(prevInv||0,0.8),grace:0,jumpCd:0};
  if(logIt)log(s,'crystal.roomStart',{room,gems:s.totalGems,enemies:s.enemies.length,hazards:s.hazards.length},'system');
}
function create(seed){
  const actual=Number.isFinite(seed)?seed>>>0:Date.now()>>>0;
  const s={seed:actual,phase:'ready',room:1,def:ROOMS[0],maxRoom:MAX_ROOM,score:0,lives:START_LIVES,time:0,walls:new Set(),gems:[],totalGems:0,collected:0,enemies:[],hazards:[],player:null,log:[]};
  setupRoom(s,1,false);s.enemies=[];s.hazards=[];s.player.invuln=0;s.log=[];
  return s;
}
function start(s){
  s.phase='playing';s.room=1;s.score=0;s.lives=START_LIVES;s.time=0;s.log=[];s.player=null;
  log(s,'crystal.intro',{},'system');setupRoom(s,1,true);
  return s.log.slice();
}
function walkable(s,c,r){return c>=0&&c<COLS&&r>=0&&r<ROWS&&!s.walls.has(key(c,r));}
function setMove(s,dir){
  const p=s.player;if(!p)return false;
  if(dir===null||dir===undefined){p.input=null;return true;}
  if(!DIRS[dir])return false;
  p.input=dir;p.buffer=dir;return true;
}
function startStep(s,dir,ev){
  const p=s.player,d=DIRS[dir];if(!d)return false;
  const nc=p.c+d.dc,nr=p.r+d.dr;
  if(!walkable(s,nc,nr)){return false;}
  p.fromC=p.c;p.fromR=p.r;p.c=nc;p.r=nr;p.stepTimer=STEP_TIME;p.face=dir;p.buffer=null;p.jumping=null;
  return true;
}
function jump(s){
  const p=s.player;if(s.phase!=='playing'||!p||p.jumping||p.stepTimer>0||p.jumpCd>0)return[];
  const d=DIRS[p.face];if(!d)return[];
  const nc=p.c+d.dc,nr=p.r+d.dr;if(!walkable(s,nc,nr))return[];
  p.jumping={dir:p.face,fromC:p.c,fromR:p.r,toC:nc,toR:nr,time:0,duration:JUMP_TIME};
  p.fromC=p.c;p.fromR=p.r;p.c=nc;p.r=nr;p.stepTimer=0;p.buffer=null;
  return [{type:'jump',dir:p.face,fromC:p.fromC,fromR:p.fromR,toC:nc,toR:nr}];
}
function playerGridPos(s){
  const p=s.player;
  if(p.jumping){const t=clamp(p.jumping.time/p.jumping.duration,0,1);return{x:p.jumping.fromC+(p.jumping.toC-p.jumping.fromC)*t,y:p.jumping.fromR+(p.jumping.toR-p.jumping.fromR)*t};}
  if(p.stepTimer>0){const t=clamp(1-p.stepTimer/STEP_TIME,0,1);return{x:p.fromC+(p.c-p.fromC)*t,y:p.fromR+(p.r-p.fromR)*t};}
  return{x:p.c,y:p.r};
}
function patrolGridPos(pat){
  const t=clamp(pat.time/pat.duration,0,1);
  return{x:pat.fromC+(pat.toC-pat.fromC)*t,y:pat.fromR+(pat.toR-pat.fromR)*t};
}
function advancePatrol(pat,step){
  pat.time+=step;
  let guard=0;
  while(pat.time>=pat.duration&&guard<8){
    guard++;pat.time-=pat.duration;pat.fromC=pat.toC;pat.fromR=pat.toR;
    pat.targetIndex+=pat.dir;
    if(pat.targetIndex>=pat.path.length){pat.dir=-1;pat.targetIndex=pat.path.length-2;}
    else if(pat.targetIndex<0){pat.dir=1;pat.targetIndex=1;}
    const next=pat.path[pat.targetIndex];pat.toC=next.c;pat.toR=next.r;pat.duration=segmentDuration(pat.fromC,pat.fromR,pat.toC,pat.toR,pat.speed);
  }
}
function loseLife(s,ev,gx,gy){
  const p=s.player;s.lives-=1;
  const st=s.def.start;p.c=st.c;p.r=st.r;p.fromC=st.c;p.fromR=st.r;p.face=st.face||'dr';p.stepTimer=0;p.jumping=null;p.buffer=null;p.input=null;p.invuln=INVULN_TIME;p.grace=0;p.jumpCd=0;
  resetPatrols(s);
  const x=screenX(gx,gy),y=screenY(gx,gy);
  log(s,'crystal.hit',{lives:s.lives},'bad');ev.push({type:'hit',lives:s.lives,x,y});
  if(s.lives<=0){s.phase='lost';log(s,'crystal.matchLost',{score:s.score},'bad');ev.push({type:'matchEnd',won:false,score:s.score});return false;}
  return true;
}
function finishRoom(s,ev){
  const bonus=ROOM_BONUS*s.room;s.score+=bonus;log(s,'crystal.roomClear',{room:s.room,bonus},'good');
  ev.push({type:'roomClear',room:s.room,bonus,nextRoom:s.room<MAX_ROOM?s.room+1:null});
  if(s.room>=MAX_ROOM){s.phase='won';const wb=WIN_BONUS+s.lives*LIFE_BONUS;s.score+=wb;log(s,'crystal.matchWon',{score:s.score},'good');ev.push({type:'matchEnd',won:true,score:s.score,bonus:wb});return;}
  setupRoom(s,s.room+1,true);ev.push({type:'roomStart',room:s.room,gems:s.gems.length});
}
function collectGem(s,c,r,ev){
  const idx=s.gems.findIndex(g=>g.c===c&&g.r===r);if(idx<0)return false;
  const g=s.gems[idx];s.gems.splice(idx,1);s.collected+=1;
  const pts=GEM_POINTS*s.room;s.score+=pts;
  ev.push({type:'gem',id:g.id,c,r,x:screenX(c,r),y:screenY(c,r),points:pts,remaining:s.gems.length});
  if(s.gems.length===0){finishRoom(s,ev);return true;}
  return false;
}
function update(s,dt){
  if(s.phase!=='playing'||!s.player||!Number.isFinite(dt)||dt<=0)return[];
  const step=Math.min(dt,0.1),ev=[],p=s.player;
  s.time+=step;
  if(p.invuln>0)p.invuln=Math.max(0,p.invuln-step);
  if(p.grace>0)p.grace=Math.max(0,p.grace-step);
  if(p.jumpCd>0)p.jumpCd=Math.max(0,p.jumpCd-step);
  // player jump landing
  if(p.jumping){
    p.jumping.time+=step;
    if(p.jumping.time>=p.jumping.duration){
      const landed=p.jumping;p.jumping=null;p.grace=JUMP_GRACE;p.jumpCd=JUMP_COOLDOWN;p.fromC=p.c;p.fromR=p.r;
      ev.push({type:'land',c:p.c,r:p.r,x:screenX(p.c,p.r),y:screenY(p.c,p.r)});
      if(collectGem(s,p.c,p.r,ev))return ev;
    }
  }else{
    if(p.stepTimer>0){
      p.stepTimer-=step;
      if(p.stepTimer<=0){
        p.stepTimer=0;p.fromC=p.c;p.fromR=p.r;
        if(collectGem(s,p.c,p.r,ev))return ev;
      }
    }
    if(p.stepTimer<=0){
      const dir=p.input||p.buffer;
      if(dir){p.buffer=null;startStep(s,dir,ev);}
    }
  }
  for(const e of s.enemies)advancePatrol(e,step);
  for(const h of s.hazards)advancePatrol(h,step);
  // collision check
  if(!p.jumping&&p.grace<=0&&p.invuln<=0){
    const pp=playerGridPos(s);
    let danger=null;
    for(const e of s.enemies){const ep=patrolGridPos(e);if(Math.hypot(ep.x-pp.x,ep.y-pp.y)<HIT_RADIUS){danger={x:ep.x,y:ep.y};break;}}
    if(!danger)for(const h of s.hazards){const hp=patrolGridPos(h);if(Math.hypot(hp.x-pp.x,hp.y-pp.y)<HIT_RADIUS){danger={x:hp.x,y:hp.y};break;}}
    if(danger){if(!loseLife(s,ev,danger.x,danger.y))return ev;}
  }
  return ev;
}
function counts(s){
  const p=s.player;
  return{phase:s.phase,room:s.room,def:{start:{...s.def.start},walls:s.def.walls.map(w=>[...w]),gems:s.def.gems.map(g=>[...g]),enemies:s.def.enemies.map(e=>({kind:e.kind,speed:e.speed,path:e.path.map(q=>({...q}))})),hazards:s.def.hazards.map(h=>({kind:h.kind,speed:h.speed,path:h.path.map(q=>({...q}))}))},maxRoom:s.maxRoom,score:s.score,lives:s.lives,time:s.time,walls:[...s.walls].sort(),gems:s.gems.map(g=>({...g})),totalGems:s.totalGems,collected:s.collected,enemies:s.enemies.map(e=>({...e,path:e.path.map(q=>({...q}))})),hazards:s.hazards.map(h=>({...h,path:h.path.map(q=>({...q}))})),
    player:p?{...p,jumping:p.jumping?{...p.jumping}:null}:null,log:s.log.map(e=>({...e,values:e.values?{...e.values}:{}}))};
}
window.CrystalCastlesCore={W,H,HEADER_H,COLS,ROWS,TILE_W,TILE_H,ORIGIN_X,ORIGIN_Y,STEP_TIME,JUMP_TIME,JUMP_GRACE,JUMP_COOLDOWN,INVULN_TIME,HIT_RADIUS,GEM_POINTS,ROOM_BONUS,WIN_BONUS,LIFE_BONUS,MAX_ROOM,START_LIVES,DIRS,ROOMS,create,start,setMove,jump,update,counts,screenX,screenY};
})();
