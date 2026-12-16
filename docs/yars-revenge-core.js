(function(){
const W=720,H=640,HEADER_H=64,PLAYER_Y=548,PLAYER_HALF=44,PLAYER_SPEED=270,BULLET_SPEED=760,CORE_RADIUS=40,CORE_BASE_Y=116,CORE_AMP=120,PLAYER_HIT_RADIUS=18,ENEMY_BULLET_RADIUS=5,MAX_STAGE=3,START_LIVES=3,CHARGE_TIME=0.95,CHARGE_DAMAGE=[1,2,4],SHIELD_MAX=100,SHIELD_DRAIN=45,SHIELD_RECHARGE=22,OVERHEAT_RECOVER=35,INVULN_TIME=1.8,HIT_POINTS=10,CORE_BONUS=1000,STAGE_BONUS=500,WIN_BONUS=1500,LIFE_BONUS=250,MAX_LOG=24;
const STAGES=[
 {coreHp:24,switchInterval:5.0,bulletSpeedMul:1.0,patterns:[{type:'fan',count:3,spread:0.24,interval:1.0,speed:160},{type:'cone',count:9,spread:1.1,interval:1.25,speed:140}]},
 {coreHp:32,switchInterval:4.4,bulletSpeedMul:1.08,patterns:[{type:'spiral',streams:2,angleStep:0.36,interval:0.12,speed:132},{type:'fan',count:5,spread:0.3,interval:0.92,speed:160}]},
 {coreHp:42,switchInterval:3.8,bulletSpeedMul:1.16,patterns:[{type:'spiral',streams:3,angleStep:0.3,interval:0.12,speed:132},{type:'ring',count:14,interval:1.45,speed:128},{type:'fan',count:5,spread:0.34,interval:0.84,speed:160}]}
];
function rng(seed){let v=seed>>>0;return()=>{v+=0x6D2B79F5;let r=Math.imul(v^(v>>>15),1|v);r^=r+Math.imul(r^(r>>>7),61|r);return((r^(r>>>14))>>>0)/4294967296;};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function log(s,k,v,kind){s.log.push({key:k,values:v||{},kind:kind||'narration'});if(s.log.length>MAX_LOG)s.log.shift();}
function makeCore(s){const def=s.def;return{id:1,x:W/2,y:CORE_BASE_Y,hp:def.coreHp,maxHp:def.coreHp,age:0,patternIndex:0,patternTimer:def.switchInterval,fireTimer:0.8,spiralAngle:Math.PI/2};}
function setupStage(s,stage,logIt){const def=STAGES[stage-1];s.stage=stage;s.def=def;s.maxStage=MAX_STAGE;s.core=makeCore(s);s.enemyBullets=[];s.bullets=[];s.nextBulletId=1;s.nextEnemyBulletId=1;const p=s.player;p.x=W/2;p.move=0;p.input=null;p.charge=0;p.cannonHeld=false;p.shieldHeld=false;p.shieldActive=false;p.energy=SHIELD_MAX;p.overheated=false;p.shieldLock=false;p.invuln=0;if(logIt)log(s,'yars.stageStart',{stage,core:def.coreHp},'system');}
function create(seed){const actual=Number.isFinite(seed)?seed>>>0:Date.now()>>>0;const s={seed:actual,rng:rng(actual),phase:'ready',stage:1,def:STAGES[0],maxStage:MAX_STAGE,score:0,lives:START_LIVES,time:0,core:null,enemyBullets:[],bullets:[],nextBulletId:1,nextEnemyBulletId:1,player:{x:W/2,move:0,input:null,charge:0,cannonHeld:false,shieldHeld:false,shieldActive:false,energy:SHIELD_MAX,overheated:false,shieldLock:false,invuln:0},log:[]};setupStage(s,1,false);s.log=[];return s;}
function start(s){s.rng=rng(s.seed);s.phase='playing';s.score=0;s.lives=START_LIVES;s.time=0;s.log=[];log(s,'yars.intro',{},'system');setupStage(s,1,true);return s.log.slice();}
function setMove(s,dir){const p=s.player;if(dir==='left'){p.input='left';p.move=-1;}else if(dir==='right'){p.input='right';p.move=1;}else{p.input=null;p.move=0;}return true;}
function setShield(s,held){if(!s.player)return false;s.player.shieldHeld=!!held;return true;}
function tierFor(charge){return charge>=0.95?2:charge>=0.45?1:0;}
function fireShot(s,tier){const p=s.player;const damage=CHARGE_DAMAGE[tier];const radius=tier===2?9:tier===1?6:4;const b={id:s.nextBulletId++,x:p.x,y:PLAYER_Y-30,tier,damage,radius};s.bullets.push(b);return{type:'shoot',x:b.x,y:b.y,tier,damage};}
function setCannon(s,down){if(s.phase!=='playing'||!s.player)return null;const p=s.player;if(down){p.cannonHeld=true;return null;}if(!p.cannonHeld)return null;p.cannonHeld=false;if(p.shieldActive){p.charge=0;return null;}if(p.charge<=0.01){p.charge=0;return null;}const tier=tierFor(p.charge);p.charge=0;return fireShot(s,tier);}
function finishStage(s,ev){const bonus=STAGE_BONUS*s.stage;s.score+=bonus;log(s,'yars.stageClear',{stage:s.stage,bonus},'good');ev.push({type:'stageClear',stage:s.stage,bonus,nextStage:s.stage<MAX_STAGE?s.stage+1:null});if(s.stage>=MAX_STAGE){s.phase='won';const wb=WIN_BONUS+s.lives*LIFE_BONUS;s.score+=wb;log(s,'yars.matchWon',{score:s.score},'good');ev.push({type:'matchEnd',won:true,score:s.score,bonus:wb});return;}setupStage(s,s.stage+1,true);ev.push({type:'stageStart',stage:s.stage});}
function loseLife(s,ev,tx,ty){const p=s.player;s.lives--;p.charge=0;log(s,'yars.hit',{lives:s.lives},'bad');ev.push({type:'hit',lives:s.lives,x:tx,y:ty});s.enemyBullets=[];if(s.lives<=0){s.phase='lost';log(s,'yars.matchLost',{score:s.score},'bad');ev.push({type:'matchEnd',won:false,score:s.score});return false;}p.x=W/2;p.invuln=INVULN_TIME;return true;}
function pushEnemyBullet(s,x,y,ang,speed){s.enemyBullets.push({id:s.nextEnemyBulletId++,x:x+Math.cos(ang)*22,y:y+Math.sin(ang)*22,vx:Math.cos(ang)*speed,vy:Math.sin(ang)*speed,radius:ENEMY_BULLET_RADIUS});}
function firePattern(s,pat){const core=s.core,p=s.player;const speed=pat.speed*s.def.bulletSpeedMul;if(pat.type==='fan'){const base=Math.atan2(PLAYER_Y-core.y,p.x-core.x);for(let i=0;i<pat.count;i++){const ang=base+(i-(pat.count-1)/2)*pat.spread;pushEnemyBullet(s,core.x,core.y,ang,speed);}}else if(pat.type==='cone'){for(let i=0;i<pat.count;i++){const ang=Math.PI/2+(pat.count===1?0:(i/(pat.count-1)-0.5)*pat.spread);pushEnemyBullet(s,core.x,core.y,ang,speed);}}else if(pat.type==='spiral'){for(let j=0;j<pat.streams;j++){const ang=core.spiralAngle+j*(Math.PI*2/pat.streams);pushEnemyBullet(s,core.x,core.y,ang,speed);}core.spiralAngle+=pat.angleStep;}else if(pat.type==='ring'){for(let i=0;i<pat.count;i++){const ang=(i/pat.count)*Math.PI*2+core.age*0.2;pushEnemyBullet(s,core.x,core.y,ang,speed);}}}
function update(s,dt){if(s.phase!=='playing'||!Number.isFinite(dt)||dt<=0)return[];const step=Math.min(dt,0.1),ev=[];s.time+=step;const p=s.player;
 // shield state & energy
 const wantShield=p.shieldHeld&&!p.overheated&&!p.shieldLock&&p.energy>0;
 if(wantShield){p.shieldActive=true;p.energy-=SHIELD_DRAIN*step;if(p.energy<=0){p.energy=0;p.overheated=true;p.shieldLock=true;p.shieldActive=false;}}else{p.shieldActive=false;p.energy=Math.min(SHIELD_MAX,p.energy+SHIELD_RECHARGE*step);if(p.overheated&&!p.shieldHeld&&p.energy>=OVERHEAT_RECOVER){p.overheated=false;p.shieldLock=false;}}
 // movement & charge
 const moveFactor=p.shieldActive?0.55:p.cannonHeld?0.72:1;p.x=clamp(p.x+p.move*PLAYER_SPEED*moveFactor*step,PLAYER_HALF,W-PLAYER_HALF);
 if(p.shieldActive){p.charge=0;}else if(p.cannonHeld){p.charge=Math.min(1,p.charge+step/CHARGE_TIME);}if(p.invuln>0)p.invuln=Math.max(0,p.invuln-step);
 // player bullets
 for(const b of s.bullets)b.y-=BULLET_SPEED*step;
 s.bullets=s.bullets.filter(b=>b.y>HEADER_H-20);
 // core update & firing
 const core=s.core;if(core){core.age+=step;core.x=W/2+Math.sin(core.age*0.5+s.stage*1.2)*CORE_AMP;core.y=CORE_BASE_Y+Math.sin(core.age*1.25)*8;core.patternTimer-=step;if(core.patternTimer<=0){core.patternIndex=(core.patternIndex+1)%s.def.patterns.length;core.patternTimer=s.def.switchInterval;core.fireTimer=Math.min(core.fireTimer,0.35);}core.fireTimer-=step;let guard=0;while(core.fireTimer<=0&&guard<4){const pat=s.def.patterns[core.patternIndex];firePattern(s,pat);core.fireTimer+=pat.interval;guard++;}}
 // enemy bullets
 for(const b of s.enemyBullets){b.x+=b.vx*step;b.y+=b.vy*step;}
 s.enemyBullets=s.enemyBullets.filter(b=>b.x>-24&&b.x<W+24&&b.y>-24&&b.y<H+24);
 // player bullets vs core
 if(core){for(let i=s.bullets.length-1;i>=0;i--){const b=s.bullets[i];const dx=b.x-core.x,dy=b.y-core.y;if(dx*dx+dy*dy<CORE_RADIUS*CORE_RADIUS){s.bullets.splice(i,1);const credited=Math.min(b.damage,core.hp);core.hp-=credited;const pts=credited*HIT_POINTS*s.stage;s.score+=pts;ev.push({type:'coreHit',x:b.x,y:b.y,damage:credited,hp:core.hp,points:pts});if(core.hp<=0){const bx=core.x,by=core.y;const bonus=CORE_BONUS*s.stage;s.score+=bonus;s.core=null;ev.push({type:'coreKill',x:bx,y:by,points:bonus});finishStage(s,ev);return ev;}}}}
 // shield blocks or player hit
 if(p.invuln<=0){for(let i=s.enemyBullets.length-1;i>=0;i--){const b=s.enemyBullets[i];const dx=b.x-p.x,dy=b.y-PLAYER_Y,rr=PLAYER_HIT_RADIUS+b.radius;if(dx*dx+dy*dy<rr*rr){if(p.shieldActive){s.enemyBullets.splice(i,1);ev.push({type:'shieldBlock',x:b.x,y:b.y});}else{s.enemyBullets.splice(i,1);if(!loseLife(s,ev,b.x,b.y))return ev;break;}}}}
 return ev;}
function counts(s){return{phase:s.phase,stage:s.stage,def:{...s.def,patterns:s.def.patterns.map(p=>({...p}))},maxStage:s.maxStage,score:s.score,lives:s.lives,time:s.time,core:s.core?{...s.core}:null,enemyBullets:s.enemyBullets.map(b=>({...b})),bullets:s.bullets.map(b=>({...b})),nextBulletId:s.nextBulletId,nextEnemyBulletId:s.nextEnemyBulletId,player:{...s.player},log:s.log.map(e=>({...e,values:e.values?{...e.values}:{}}))};}
window.YarsRevengeCore={W,H,HEADER_H,PLAYER_Y,PLAYER_HALF,PLAYER_SPEED,BULLET_SPEED,CORE_RADIUS,CORE_BASE_Y,CORE_AMP,PLAYER_HIT_RADIUS,ENEMY_BULLET_RADIUS,MAX_STAGE,START_LIVES,CHARGE_TIME,CHARGE_DAMAGE,SHIELD_MAX,SHIELD_DRAIN,SHIELD_RECHARGE,OVERHEAT_RECOVER,INVULN_TIME,HIT_POINTS,CORE_BONUS,STAGE_BONUS,WIN_BONUS,LIFE_BONUS,STAGES,create,start,setMove,setShield,setCannon,update,counts};
})();
