import {clamp,radiusFor} from './shared.mjs';
import {evolutionFor} from './evolution.mjs';
export const BOSS_TYPES=Object.freeze([
 {key:'oyster',species:10,name:'Sò Ngọc Trai Đen',skill:'KẸP NGỌC · LỐC HÚT',color:'#ffe0a0',reward:2400,radius:185,rx:225,ry:185,size:520,kit:['pearls','suck','slam']},
 {key:'jellyfish',species:3,name:'Sứa Điện Khổng Lồ',skill:'XÍCH SÉT',color:'#b9b3ff',reward:2800,radius:150,rx:150,ry:215,size:540,kit:['lightning','slam','lightning']},
 {key:'predator',sprite:'predator',name:'Cá Quỷ Vực Sâu',skill:'BÓNG ĐÊM · LAO CẮN',color:'#ff7a8a',reward:3200,radius:170,rx:240,ry:150,size:560,kit:['charge','dark','pearls']},
 {key:'mermaid',species:7,name:'Nàng Tiên Cá',skill:'KHÚC HÁT MÊ HOẶC',color:'#ffb7e4',reward:3000,radius:150,rx:265,ry:110,size:620,kit:['song','notes','song']},
 {key:'megalodon',species:13,name:'Megalodon',skill:'CÚ LAO TỬ THẦN',color:'#8fe7ff',reward:3800,radius:180,rx:300,ry:135,size:660,kit:['charge','slam','charge']}
].map(b=>Object.freeze(b)));
const INTRO=3.8;
const home=g=>{const a=g.arena();return {x:540,y:(a.top+a.bottom)/2-60};};
const alive=g=>[...g.players.values()].filter(p=>p.deadUntil<=g.time);
const exposed=(g,p)=>p.shieldUntil<=g.time&&p.guardUntil<=g.time&&p.megaUntil<=g.time;

// 1 on the edge of the boss body grown by `pad`, below 1 inside it.
export const bossReach=(b,p,pad=0)=>Math.hypot((p.x-b.x)/(b.rx+pad),(p.y-b.y)/(b.ry+pad));
export function spawnBoss(g,key){
 if(g.phase!=='playing'||g.paused||!g.players.size)return null;
 if(g.boss)return g.boss;
 const index=key===undefined?(g.bossCycle??0)%BOSS_TYPES.length:BOSS_TYPES.findIndex(b=>b.key===key);
 if(index<0)throw new Error('Boss không hợp lệ');
 const type=BOSS_TYPES[index];g.bossCycle=(index+1)%BOSS_TYPES.length;
 // Rooms under six fish get a lighter boss, so a quiet live can still win.
 const small=Math.min(1,.35+g.players.size*.11);
 const maxHP=Math.round((2600+Math.min(100,g.players.size)*680)*small*g.settings.bossToughness);
 g.boss={...type,id:++g.serial,x:540,y:g.arena().top-520,dir:-1,hp:maxHP,maxHP,phase:1,spawnedAt:g.time,introUntil:g.time+INTRO,expiresAt:g.time+INTRO+g.settings.bossSeconds,nextAttack:g.time+INTRO+3,attacks:[],turn:0,open:true,hitUntil:0,darkUntil:0,suckUntil:0,contributors:new Map()};
 g.cue('bossIntro',{key:type.key,title:type.name,hint:type.skill,color:type.color},INTRO);
 g.log(`BOSS ${type.name} xuất hiện! Comment “danh” hoặc tặng quà để tấn công`,'boss');return g.boss;
}

export function hitBoss(g,p,damage,ranged=false){
 const b=g.boss;
 if(!b||g.paused||g.phase!=='playing'||g.time<b.introUntil||(!ranged&&p.deadUntil>g.time)||!Number.isFinite(damage)||damage<=0)return false;
 if(!ranged){
  if(p.shieldUntil>g.time||(p.nextBossHit??0)>g.time||bossReach(b,p,radiusFor(p)+30)>1)return false;
  p.nextBossHit=g.time+1;p.biteUntil=g.time+.35;
 }
 const dealt=Math.min(b.hp,Math.max(1,Math.round(damage*(b.key==='oyster'&&!b.open?.35:1))));
 b.hp-=dealt;b.hitUntil=g.time+.15;
 b.contributors.set(p.id,(b.contributors.get(p.id)??0)+dealt);p.bossDamage=(p.bossDamage??0)+dealt;
 if(ranged||dealt>=200)g.effect({x:b.x+(g.random()-.5)*b.radius*1.4,y:b.y+(g.random()-.5)*b.radius},'damage',`-${dealt}`,{big:dealt>=400,from:{x:p.x,y:p.y},ranged});
 if(b.hp<=0){finishBoss(g,p);return true;}
 const phase=b.hp<b.maxHP/3?3:b.hp<b.maxHP*2/3?2:1;
 if(phase>b.phase){
  b.phase=phase;b.nextAttack=Math.min(b.nextAttack,g.time+1.2);
  if(b.key==='mermaid')b.hp=Math.min(b.maxHP,b.hp+Math.round(b.maxHP*.05));
  g.cue('bossPhase',{title:phase===3?'BOSS CUỒNG NỘ!':'BOSS NỔI GIẬN!',hint:`Giai đoạn ${phase}/3`,color:b.color},2.2);
 }
 return true;
}

function finishBoss(g,lastHitter){
 const b=g.boss;if(!b)return;
 const entries=[...b.contributors].filter(([id])=>g.players.has(id));const total=entries.reduce((n,[,d])=>n+d,0)||1;
 const ranked=[...entries].sort((a,b)=>b[1]-a[1]);const mvp=g.players.get(ranked[0]?.[0]);
 for(const [id,damage]of entries){const p=g.players.get(id);const xp=120+Math.floor(b.reward*damage/total)+(id===mvp?.id?400:0);g.grant(p,xp,false,true);p.bossKills=(p.bossKills??0)+1;g.effect(p,'bossReward',`BOSS +${xp}`);}
 const top=ranked.slice(0,3).map(([id,damage])=>{const p=g.players.get(id);return {name:p.name,avatar:p.avatar,species:p.species,damage};});
 g.bossResult={name:b.name,mvp:mvp?.name??lastHitter.name,participants:entries.length,until:g.time+6};
 g.cue('bossDown',{title:`ĐÃ HẠ ${b.name.toUpperCase()}`,top,participants:entries.length,color:b.color,x:b.x,y:b.y,key:b.key},5.5);
 g.log(`Đã hạ ${b.name}! ${entries.length} cá nhận thưởng · MVP: ${mvp?.name??lastHitter.name}`,'boss');
 g.boss=null;g.seedFood(40);
 for(let i=0;i<14;i++)g.items.push({id:++g.serial,kind:'seastar',x:clamp(b.x+(g.random()-.5)*620,g.bounds.left,g.bounds.right),y:clamp(b.y+(g.random()-.5)*520,g.bounds.top,g.bounds.bottom),until:g.time+10});
}

function strike(g,b,p,damage){
 p.bossHP=Math.max(0,(p.bossHP??100)-damage);g.effect(p,'bossHit',`-${damage}`);
 if(p.bossHP>0)return;
 p.xp=Math.floor(p.xp*.85);g.knockOut(p);g.log(`${p.name} bị ${b.name} đánh gục`,'boss');
}
function warn(g,b,attack,delay){b.attacks.push({id:++g.serial,startedAt:g.time,at:g.time+delay,...attack});}
function launch(g,b){
 const move=b.kit[b.turn++%b.kit.length],fish=alive(g);
 const sample=n=>[...fish].map(p=>[g.random(),p]).sort((a,b)=>a[0]-b[0]).slice(0,n).map(v=>v[1]);
 if(move==='slam'||move==='song')warn(g,b,{shape:'circle',x:b.x,y:b.y,r:b.radius+130+b.phase*30,damage:move==='song'?34:45,label:move==='song'?'KHÚC HÁT MÊ HOẶC':'CHẤN ĐỘNG',pull:move==='song'},1.9);
 if(move==='pearls'||move==='lightning'||move==='notes'){
  const style=move==='lightning'?'bolt':move==='notes'?'note':'pearl';
  for(const [i,p]of sample(2+b.phase*2).entries())warn(g,b,{shape:'circle',x:p.x,y:p.y,r:95,damage:40,style,label:i?'':move==='lightning'?'XÍCH SÉT':move==='notes'?'NỐT NHẠC VỠ':'MƯA NGỌC'},1.5+i*.12);
 }
 if(move==='charge'){
  const lines=b.phase===3?2:1;
  for(const [i,p]of sample(lines).entries()){
   const angle=Math.atan2(p.y-b.y,p.x-b.x),reach=620;
   warn(g,b,{shape:'line',x:b.x,y:b.y,x2:clamp(b.x+Math.cos(angle)*reach,g.bounds.left,g.bounds.right),y2:clamp(b.y+Math.sin(angle)*reach,g.bounds.top,g.bounds.bottom),w:200,damage:55,label:'LAO CẮN',move:i===0},1.7+i*.8);
  }
 }
 if(move==='suck'){b.suckUntil=g.time+3.2;warn(g,b,{shape:'circle',x:b.x,y:b.y,r:b.radius+110,damage:50,label:'LỐC HÚT'},3.2);}
 if(move==='dark'){b.darkUntil=g.time+7;g.cue('bossPhase',{dark:true,title:'BÓNG ĐÊM BUÔNG XUỐNG',hint:'Đòn đánh tới từ trong tối',color:b.color},2);for(const [i,p]of sample(3+b.phase).entries())warn(g,b,{shape:'circle',x:p.x,y:p.y,r:105,damage:35,style:'bite',label:i?'':'PHỤC KÍCH'},2.4+i*.35);}
}
function segmentDistance(p,a){const dx=a.x2-a.x,dy=a.y2-a.y,t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);}
function resolve(g,b,a){
 for(const p of alive(g)){
  if(!exposed(g,p))continue;
  const inside=a.shape==='line'?segmentDistance(p,a)<a.w/2:Math.hypot(p.x-a.x,p.y-a.y)<a.r;
  if(!inside)continue;
  if(a.style==='bolt')p.slowUntil=g.time+3;
  if(a.pull){p.x+=(b.x-p.x)*.35;p.y+=(b.y-p.y)*.35;p.stunUntil=g.time+1.2;}
  strike(g,b,p,a.damage);
 }
 g.effect({x:a.shape==='line'?a.x2:a.x,y:a.shape==='line'?a.y2:a.y},'bossStrike','',{shape:a.shape,x1:a.x,y1:a.y,r:a.r??a.w,style:a.style??a.shape,color:b.color});
 if(a.move){b.dashFrom={x:b.x,y:b.y,at:g.time};b.anchor={x:clamp(a.x2,250,830),y:clamp(a.y2,g.arena().top+b.ry*.8,g.arena().bottom-b.ry*.8),until:g.time+2.5};}
}

export function updateBoss(g,dt){
 const b=g.boss;if(!b||g.phase!=='playing')return;
 if(g.time<b.introUntil){const t=1-(b.introUntil-g.time)/INTRO;const from=g.arena().top-520;b.y=from+(home(g).y-from)*(1-(1-t)**3);return;}
 if(g.time>=b.expiresAt){
  // An unbeaten boss feeds on the room before it leaves.
  for(const p of alive(g))if(exposed(g,p))p.xp=Math.floor(p.xp*.9);
  g.cue('bossEscape',{title:`${b.name.toUpperCase()} TẨU THOÁT`,hint:'Cả đàn mất 10% EXP!',color:b.color},3.5);
  g.log(`${b.name} đã rút lui. Chưa ai nhận phần thưởng.`,'boss');g.boss=null;return;
 }
 const age=g.time-b.introUntil,lastX=b.x;
 const busy=b.attacks.length>0;
 const center=home(g);let target={x:center.x+Math.sin(age*.3)*(b.key==='oyster'?0:200),y:center.y+Math.sin(age*.47)*(b.key==='oyster'?0:110)};
 if(b.anchor?.until>g.time)target=b.anchor;
 // The boss holds still while telegraphing so the warning stays truthful.
 if(!busy||b.anchor?.until>g.time){const speed=b.anchor?.until>g.time?8:1.2;b.x+=(target.x-b.x)*Math.min(1,dt*speed);b.y+=(target.y-b.y)*Math.min(1,dt*speed);}
 if(Math.abs(b.x-lastX)>.3)b.dir=b.x>lastX?1:-1;
 b.open=b.key!=='oyster'||age%9<6;
 if(b.suckUntil>g.time)for(const p of alive(g)){const dx=b.x-p.x,dy=b.y-p.y,d=Math.hypot(dx,dy)||1;if(d<520&&exposed(g,p)){p.x+=dx/d*95*dt;p.y+=dy/d*95*dt;}}
 for(const a of [...b.attacks])if(g.time>=a.at){b.attacks.splice(b.attacks.indexOf(a),1);resolve(g,b,a);}
 if(g.time>=b.nextAttack){launch(g,b);b.nextAttack=g.time+[6.2,5,3.8][b.phase-1];}
 for(const p of g.players.values()){
  if(p.deadUntil>g.time)continue;
  p.bossHP=Math.min(100,(p.bossHP??100)+dt*2);
  const power=(16+evolutionFor(p.xp).tier*4)*(p.megaUntil>g.time?7:p.giantUntil>g.time?2.5:1);
  hitBoss(g,p,power);
  if(!g.boss)break;
 }
}
export function bossSnapshot(g){if(!g.boss)return null;const {contributors,kit,...boss}=g.boss;return {...boss,attackers:contributors.size,damageLeaders:[...contributors].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([id,damage])=>({name:g.players.get(id)?.name??id,avatar:g.players.get(id)?.avatar,damage}))};}
