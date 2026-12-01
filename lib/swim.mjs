// How a fish swims: commit to one meal, turn in an arc, and only face about when it
// has really changed direction. This is what keeps fish from trembling in place.
import {clamp} from './shared.mjs';

const KEEP_SECONDS=3.5,SWITCH_BELOW=.55,TURN=3.8,TURN_HURRY=7;
const WALL=110,FACE_SPEED=30,FACE_REST=.55;

// Distance, with a penalty for meals behind the fish so it does not keep doubling back.
function cost(p,thing){
 const dx=thing.x-p.x,dy=thing.y-p.y,d=Math.hypot(dx,dy),speed=Math.hypot(p.vx,p.vy);
 const ahead=speed>10&&d>1?(dx*p.vx+dy*p.vy)/(d*speed):1;
 return d*(1+(1-ahead)*.6);
}

// The meal this fish is heading for. It stays with it until it is gone, a clearly better
// one turns up, or it has circled it for too long.
export function pickMeal(g,p){
 let current=null,best=null,bestCost=Infinity;
 const skip=(p.skipUntil??0)>g.time?p.skipMeal:null;
 // Little fish are worth more than crumbs, so they look closer than they are.
 for(const [list,weight]of [[g.shoal,.75],[g.food,1]])for(const f of list){
  if(f.id===p.meal)current={f,weight};
  if(f.id===skip)continue;
  const c=cost(p,f)*weight;if(c<bestCost){bestCost=c;best=f;}
 }
 if(current){
  // Drop it and choose again, this time leaving that meal out.
  if(g.time-p.mealSince>KEEP_SECONDS){p.skipMeal=p.meal;p.skipUntil=g.time+2.5;p.meal=null;return pickMeal(g,p);}
  else if(!best||bestCost>cost(p,current.f)*current.weight*SWITCH_BELOW)return current.f;
 }
 if(best&&best.id!==p.meal){p.meal=best.id;p.mealSince=g.time;}
 return best;
}

// With nothing to eat, cruise toward a far point instead of circling on the spot.
export function wanderPoint(g,p){
 const b=g.bounds;
 if(!p.way||g.time>p.way.until||Math.hypot(p.way.x-p.x,p.way.y-p.y)<90)
  p.way={x:b.left+80+g.random()*Math.max(1,b.right-b.left-160),y:b.top+80+g.random()*Math.max(1,b.bottom-b.top-160),until:g.time+7};
 return p.way;
}

// Fleeing and cruising fish bend along a wall as they near it. The push grows smoothly,
// and a fish chasing something is left alone so it can reach meals near the edge.
export function alongWalls(b,p,dx,dy){
 const length=Math.hypot(dx,dy)||1;let x=dx/length,y=dy/length;
 const near=gap=>clamp((WALL-gap)/WALL,0,1);
 const left=near(p.x-b.left),right=near(b.right-p.x),top=near(p.y-b.top),bottom=near(b.bottom-p.y);
 // Cancel the part of the heading that drives into the wall, then nudge back inside.
 if(x<0)x*=1-left;else x*=1-right;
 if(y<0)y*=1-top;else y*=1-bottom;
 x+=(left-right)*.8;y+=(top-bottom)*.8;
 // Cornered fish with no heading left escape along the longer side.
 if(Math.hypot(x,y)<.15){if(left||right)y=p.y<(b.top+b.bottom)/2?1:-1;if(top||bottom)x=p.x<(b.left+b.right)/2?1:-1;}
 return [x,y];
}

// Turns the velocity toward the wanted heading at a limited rate and eases the speed.
export function propel(p,dx,dy,speed,dt,hurry){
 const want=Math.atan2(dy,dx),now=Math.hypot(p.vx,p.vy);
 let heading=want;
 if(now>8){
  const old=Math.atan2(p.vy,p.vx),turn=Math.atan2(Math.sin(want-old),Math.cos(want-old)),limit=(hurry?TURN_HURRY:TURN)*dt;
  heading=old+clamp(turn,-limit,limit);
 }
 const pace=now+(speed-now)*Math.min(1,dt*3.5);
 p.vx=Math.cos(heading)*pace;p.vy=Math.sin(heading)*pace;
}

export function face(p,time){
 const dir=p.vx>FACE_SPEED?1:p.vx<-FACE_SPEED?-1:p.dir;
 if(dir!==p.dir&&time-(p.facedAt??-Infinity)>=FACE_REST){p.dir=dir;p.facedAt=time;}
}
