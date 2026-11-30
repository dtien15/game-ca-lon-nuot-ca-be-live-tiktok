// Skills and round events: the free ultimate, the telegraphed sneak bite, big-gift
// spectacles, the red tide comeback and the king hunt.
import {clamp,radiusFor} from './shared.mjs';
import {evolutionFor} from './evolution.mjs';
import {hitBoss} from './bosses.mjs';

export const BITE_WARNING=1.4,BITE_IMMUNITY=12;
const living=g=>[...g.players.values()].filter(p=>p.deadUntil<=g.time);
const open=(g,p)=>p.shieldUntil<=g.time&&p.guardUntil<=g.time&&p.megaUntil<=g.time;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

// A ring around the fish: stuns, pushes and takes a bite of EXP. Bigger fish, wider ring.
export function wave(g,p,{radius,share=.1,cap=400,boss=true}={}){
 const reach=radius??230+evolutionFor(p.xp).tier*14;let taken=0,hit=0;
 for(const o of living(g)){
  if(!g.enemies(p,o)||distance(p,o)>reach+radiusFor(o)*.5)continue;
  // A Megalodon cannot be hurt, but a wave cuts its time short.
  if(o.megaUntil>g.time){o.megaUntil=Math.max(g.time+1,o.megaUntil-4);g.effect(o,'stun','MEGALODON -4s');continue;}
  if(o.shieldUntil>g.time||o.guardUntil>g.time)continue;
  const loss=Math.min(cap,Math.floor(o.xp*share));o.xp-=loss;taken+=loss;hit++;o.stunUntil=g.time+1.5;
  const d=distance(p,o)||1;o.x=clamp(o.x+(o.x-p.x)/d*110,g.bounds.left,g.bounds.right);o.y=clamp(o.y+(o.y-p.y)/d*110,g.bounds.top,g.bounds.bottom);
 }
 p.guardUntil=Math.max(p.guardUntil,g.time+3);p.stunUntil=0;p.biteUntil=g.time+.5;
 // The caster keeps only part of the bite, so tapping alone cannot race up the tiers.
 g.grant(p,20+Math.floor(taken*.35),false,true);
 // A spectacle skips this: the gift itself already damages the boss, within its cap.
 if(boss&&g.boss)hitBoss(g,p,150+evolutionFor(p.xp).tier*35,true);
 return {radius:Math.round(reach),hit};
}

// The sneak bite is announced first. The victim escapes by tapping a heart or dashing.
export function aimBite(g,p){
 const prey=living(g).filter(o=>g.enemies(p,o)&&open(g,o)&&(o.biteSafeUntil??0)<=g.time).sort((a,b)=>distance(a,p)-distance(b,p))[0];
 p.guardUntil=Math.max(p.guardUntil,g.time+3);
 if(!prey){g.grant(p,150,false,true);return false;}
 prey.biteSafeUntil=g.time+BITE_IMMUNITY;
 g.bites.push({id:++g.serial,owner:p.id,target:prey.id,at:g.time+BITE_WARNING});
 g.effect(prey,'team','BỊ NHẮM!',{color:'#ff8d8d'});return true;
}
export function dodgeBite(g,p){
 const before=g.bites.length;g.bites=g.bites.filter(b=>b.target!==p.id);
 if(g.bites.length<before){p.boostUntil=Math.max(p.boostUntil,g.time+2);g.effect(p,'dash','NÉ ĐƯỢC!');}
}
function resolveBite(g,bite){
 const p=g.players.get(bite.owner),prey=g.players.get(bite.target);
 if(!p||!prey||prey.deadUntil>g.time||!open(g,prey))return;
 const from={x:p.x,y:p.y};
 // Far stronger fish only lose a mouthful; anything else is swallowed.
 const giantPrey=prey.xp>Math.max(600,p.xp*3);
 const loss=Math.min(600,Math.floor(prey.xp*(giantPrey?.08:.18)));prey.xp-=loss;
 g.effect(prey,'zap','',{from});g.grant(p,Math.max(60,loss),false,true);
 if(giantPrey){g.effect(prey,'swarm',`CẮN TRỘM -${loss}`);g.log(`${p.name} cắn trộm ${prey.name} · -${loss} EXP`,'eat');return;}
 g.effect(prey,'eat','',{predator:p.id,species:prey.species,power:Math.max(80,loss)});
 if(p.deadUntil<=g.time){p.x=prey.x;p.y=prey.y;p.biteUntil=g.time+.5;}
 g.knockOut(prey);p.kills++;claimHunt(g,p,prey);g.log(`${p.name} cắn lén ${prey.name}`,'eat');
}

// Big gifts lift the whole side, so free players are glad when one lands.
export const SPECTACLES=Object.freeze({
 dragon:{radius:520,xp:120,guard:6,boost:8,double:0},
 poseidon:{radius:760,xp:300,guard:8,boost:12,double:12},
 seagod:{radius:1400,xp:600,guard:10,boost:15,double:20}
});
export function spectacle(g,p,key){
 const s=SPECTACLES[key];
 wave(g,p,{radius:s.radius,share:.12,cap:600,boss:false});
 for(const ally of g.players.values()){
  if(g.settings.teamMode&&ally.team!==p.team)continue;
  ally.guardUntil=Math.max(ally.guardUntil,g.time+s.guard);ally.boostUntil=Math.max(ally.boostUntil,g.time+s.boost);ally.magnetUntil=Math.max(ally.magnetUntil,g.time+s.boost);
  if(s.double)ally.doubleUntil=Math.max(ally.doubleUntil,g.time+s.double);
  if(ally!==p)g.grant(ally,s.xp,false,true);
 }
 if(key==='seagod')g.feedRain();
}

// Once a round, a side that has fallen well behind gets a surge.
export const TIDE_AT=.64,TIDE_SECONDS=30,TIDE_RATIO=.8;
export function startRedTide(g,team){
 g.tide={team,until:g.time+TIDE_SECONDS};
 for(const p of g.players.values())if(p.team===team){p.boostUntil=Math.max(p.boostUntil,g.time+10);p.magnetUntil=Math.max(p.magnetUntil,g.time+10);p.guardUntil=Math.max(p.guardUntil,g.time+4);}
 const name=team==='shark'?'CÁ MẬP':'CÁ VOI';
 g.cue('tide',{title:'THỦY TRIỀU ĐỎ!',hint:`Phe ${name} lật kèo · Điểm ×2 trong ${TIDE_SECONDS} giây`,color:'#ff6b6b',team},3.5);g.log(`Thủy triều đỏ tiếp sức phe ${name}`,'event');
}
export const HUNT_AT=.3,HUNT_SECONDS=25,HUNT_REWARD=500,HUNT_SURVIVE=300;
export function startHunt(g){
 const king=living(g).sort((a,b)=>b.score-a.score)[0];if(!king||g.players.size<4)return false;
 g.hunt={id:king.id,until:g.time+HUNT_SECONDS};king.shieldUntil=Math.min(king.shieldUntil,g.time);
 g.cue('hunt',{title:'SĂN VUA!',name:king.name,avatar:king.avatar,hint:`Hạ ${king.name} để nhận +${HUNT_REWARD}`,color:'#ffd15c'},3.5);g.log(`Săn Vua: ${king.name} đang bị truy nã`,'event');return true;
}
export function claimHunt(g,hunter,king){
 if(!g.hunt||g.hunt.id!==king.id)return;g.hunt=null;g.grant(hunter,HUNT_REWARD,false,true);g.effect(hunter,'bossReward',`SĂN VUA +${HUNT_REWARD}`);g.log(`${hunter.name} hạ được Vua · +${HUNT_REWARD}`,'event');
}

export function updatePowers(g){
 for(const bite of [...g.bites])if(g.time>=bite.at){const i=g.bites.indexOf(bite);if(i<0)continue;g.bites.splice(i,1);resolveBite(g,bite);}
 if(g.tide&&g.time>=g.tide.until)g.tide=null;
 const progress=1-g.remaining/g.settings.roundSeconds;
 if(!g.huntDone&&progress>=HUNT_AT&&!g.boss&&progress<.46)g.huntDone=startHunt(g);
 if(g.hunt){
  const king=g.players.get(g.hunt.id);
  // A king knocked out by the sea or the boss ends the hunt with no prize.
  if(!king||king.deadUntil>g.time)g.hunt=null;
  else if(g.time>=g.hunt.until){g.hunt=null;g.grant(king,HUNT_SURVIVE,false,true);g.effect(king,'bossReward',`VUA SỐNG SÓT +${HUNT_SURVIVE}`);}
 }
 if(g.settings.teamMode&&!g.tideDone&&progress>=TIDE_AT){
  g.tideDone=true;const {shark,orca}=g.teamScore,low=shark<orca?'shark':'orca';
  if(Math.min(shark,orca)<Math.max(shark,orca)*TIDE_RATIO)startRedTide(g,low);
 }
}
