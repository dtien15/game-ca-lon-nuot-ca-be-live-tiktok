// Ocean hazards (one at a time) and collectable power-ups.
import {clamp,radiusFor} from './shared.mjs';
export const HAZARDS=Object.freeze({
 mines:{name:'BÃI THỦY LÔI',hint:'Chạm thủy lôi là nổ tung!',seconds:20,color:'#ff9b6b'},
 whirl:{name:'XOÁY NƯỚC',hint:'Giữa tâm xoáy có kho báu',seconds:16,color:'#7fe3ff'},
 jelly:{name:'ĐÀN SỨA ĐỘC',hint:'Chạm sứa bị tê liệt',seconds:18,color:'#e3a1ff'},
 treasure:{name:'MƯA KHO BÁU',hint:'Giành vàng và kim cương!',seconds:14,color:'#ffd65c'},
 ink:{name:'MỰC ĐEN PHỦ BIỂN',hint:'Cẩn thận phục kích',seconds:14,color:'#b8c2d8'}
});
export const PICKUPS=Object.freeze(['speed','double','mystery','time','turtle','seastar']);
const PICKUP_NAMES={speed:'TĂNG TỐC',double:'ĐIỂM ×2',turtle:'KHIÊN RÙA',time:'ĐÓNG BĂNG',seastar:'SAO BIỂN +150',mystery:'BÍ ẨN'};
const point=(g,pad=60)=>({x:g.bounds.left+pad+g.random()*(g.bounds.right-g.bounds.left-pad*2),y:g.bounds.top+pad+g.random()*(g.bounds.bottom-g.bounds.top-pad*2)});
const alive=g=>[...g.players.values()].filter(p=>p.deadUntil<=g.time);
const vulnerable=(g,p)=>p.shieldUntil<=g.time&&p.guardUntil<=g.time&&p.megaUntil<=g.time;

export function startHazard(g,key){
 const type=HAZARDS[key];if(!type)throw new Error('Sự kiện không hợp lệ');
 if(g.phase!=='playing'||g.paused)return null;
 const h={key,...type,id:++g.serial,startedAt:g.time,until:g.time+type.seconds,objects:[]};
 if(key==='mines')for(let i=0;i<9;i++)h.objects.push({id:++g.serial,kind:'mine',...point(g),armAt:g.time+2,phase:g.random()*6});
 if(key==='jelly')for(let i=0;i<10;i++)h.objects.push({id:++g.serial,kind:'jelly',...point(g,40),vy:-25-g.random()*35,phase:g.random()*6,armAt:g.time+2,variant:1+i%6});
 if(key==='whirl'){h.x=(g.bounds.left+g.bounds.right)/2;h.y=(g.bounds.top+g.bounds.bottom)/2;g.treasure={id:++g.serial,x:h.x,y:h.y,until:h.until};}
 g.hazard=h;g.cue('hazard',{key,title:type.name,hint:type.hint,color:type.color},3.5);g.log(`${type.name}! ${type.hint}`,'event');return h;
}

export function updateHazard(g,dt){
 const h=g.hazard;if(!h)return;
 if(g.time>=h.until){g.hazard=null;return;}
 if(h.key==='treasure'){
  h.spawn=(h.spawn??0)+dt;
  while(h.spawn>.22){h.spawn-=.22;h.objects.push({id:++g.serial,kind:g.random()<.12?'diamond':'coin',x:point(g,20).x,y:g.bounds.top,vy:110+g.random()*90});}
 }
 const fish=alive(g);
 for(const o of [...h.objects]){
  if(o.vy){o.y+=o.vy*dt;if(o.kind==='jelly'){o.x+=Math.sin(g.time*1.3+o.phase)*22*dt;if(o.y<g.bounds.top)o.y=g.bounds.bottom;}else if(o.y>g.bounds.bottom){h.objects.splice(h.objects.indexOf(o),1);continue;}}
  if((o.armAt??0)>g.time)continue;
  const hit=fish.find(p=>Math.hypot(p.x-o.x,p.y-o.y)<radiusFor(p)*.75+(o.kind==='mine'?30:24));
  if(!hit)continue;
  if(o.kind==='coin'||o.kind==='diamond'){const value=o.kind==='diamond'?180:45;g.grant(hit,value);g.effect(hit,'coin',`+${value}`,{item:o.kind});h.objects.splice(h.objects.indexOf(o),1);}
  else if(o.kind==='mine'){
   h.objects.splice(h.objects.indexOf(o),1);g.effect(o,'boom','BÙM!');
   for(const p of fish){if(!vulnerable(g,p)||Math.hypot(p.x-o.x,p.y-o.y)>130)continue;const lost=Math.floor(p.xp*.1);p.xp-=lost;p.stunUntil=g.time+1.8;g.effect(p,'stun',lost?`-${lost} EXP`:'CHOÁNG');}
  }else if(o.kind==='jelly'&&vulnerable(g,hit)&&hit.stunUntil<=g.time-1){hit.stunUntil=g.time+1.5;g.effect(hit,'zap','TÊ LIỆT');}
 }
 if(h.key==='whirl')for(const p of fish){const dx=h.x-p.x,dy=h.y-p.y,d=Math.hypot(dx,dy)||1;if(d>480||d<30)continue;const pull=(1-d/480)*150*dt;p.x=clamp(p.x+(dx/d)*pull-(dy/d)*pull*1.3,g.bounds.left,g.bounds.right);p.y=clamp(p.y+(dy/d)*pull+(dx/d)*pull*1.3,g.bounds.top,g.bounds.bottom);}
}

export function applyPickup(g,p,kind){
 if(kind==='mystery'){const choices=PICKUPS.filter(k=>k!=='mystery');kind=choices[Math.floor(g.random()*choices.length)];}
 if(kind==='speed')p.boostUntil=Math.max(p.boostUntil,g.time+8);
 if(kind==='double')p.doubleUntil=g.time+12;
 if(kind==='turtle')p.guardUntil=Math.max(p.guardUntil,g.time+8);
 if(kind==='seastar')g.grant(p,150);
 if(kind==='time')for(const o of alive(g))if(o!==p&&g.enemies(p,o)&&vulnerable(g,o)&&Math.hypot(o.x-p.x,o.y-p.y)<330){o.stunUntil=g.time+2.5;g.effect(o,'stun','ĐÓNG BĂNG');}
 g.effect(p,'pickup',PICKUP_NAMES[kind],{item:kind});
}

export function updatePickups(g,dt){
 g.nextPickup??=g.time+6;
 if(g.time>=g.nextPickup&&g.items.length<4){g.items.push({id:++g.serial,kind:PICKUPS[Math.floor(g.random()*PICKUPS.length)],...point(g),until:g.time+18});g.nextPickup=g.time+6;}
 g.items=g.items.filter(i=>i.until>g.time);
 for(const item of [...g.items]){const p=alive(g).find(p=>Math.hypot(p.x-item.x,p.y-item.y)<radiusFor(p)*.75+26);if(p){g.items.splice(g.items.indexOf(item),1);applyPickup(g,p,item.kind);}}
}
