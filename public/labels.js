// Deterministic label packing, shared with regression tests. Fish bodies and
// reserved HUD rectangles are obstacles; labels that cannot fit are suppressed.
export function placeLabels(items,measure,bounds={left:18,right:1062,top:105,bottom:1300},obstacles=[]){
 const occupied=[];const result=[];
 const intersects=(a,b)=>a.x<b.x+b.w+5&&a.x+a.w+5>b.x&&a.y<b.y+b.h+5&&a.y+a.h+5>b.y;
 const bodies=items.map(i=>({id:i.p.id,x:i.x-i.w/2-3,y:i.y-i.h/2-3,w:i.w+6,h:i.h+6}));
 bodies.push(...obstacles);
 for(const item of [...items].sort((a,b)=>(b.p.focus?1:0)-(a.p.focus?1:0)||b.p.xp-a.p.xp||a.p.id.localeCompare(b.p.id))){
  const w=Math.min(196,measure(item.p.name)+60),h=34;let found=null;
  const candidates=[];for(const gap of [12,38,65,94,125])for(const side of [0,-1,1]){candidates.push({x:item.x-w/2+side*55,y:item.y-item.h/2-h-gap,w,h});candidates.push({x:item.x-w/2+side*55,y:item.y+item.h/2+gap,w,h});}
  for(const raw of candidates){const candidate={...raw,x:Math.max(bounds.left,Math.min(bounds.right-w,raw.x))};if(candidate.y<bounds.top||candidate.y+h>bounds.bottom)continue;if(occupied.some(o=>intersects(candidate,o)))continue;if(bodies.some(o=>intersects(candidate,o)))continue;found=candidate;break;}
  if(found){occupied.push(found);result.push({...found,item});}
 }
 return result;
}
