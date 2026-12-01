import {EVOLUTION,evolutionFor,evolutionProgress} from './evolution.mjs';
import {BOSS_TYPES,spawnBoss,updateBoss,hitBoss,bossSnapshot,bossReach} from './bosses.mjs';
import {HAZARDS,startHazard,updateHazard,updatePickups} from './events.mjs';
import {ARENA,clamp,levelFor,powerFor,radiusFor} from './shared.mjs';
import {titleFor,permanentLevel} from './profiles.mjs';
import {ACTIONS,giftRule,chatRule} from './rules.mjs';
import {COSMETICS,SLOTS,SEASONS,activeSeason,statsOf,unlocked,itemOf} from './cosmetics.mjs';
import {wave,aimBite,dodgeBite,spectacle,SPECTACLES,claimHunt,updatePowers} from './powers.mjs';
import {pickMeal,wanderPoint,alongWalls,propel,face} from './swim.mjs';
import {updateQuiz,answerQuiz,startQuiz,quizSnapshot,QUIZ_FIRST} from './quiz.mjs';
import {updateTips,noteBuzz,FIRST_TIP} from './tips.mjs';
import {layoutFor,DEFAULT_TOP,SAFE_LIMITS,BUILD} from '../public/layout.js';
export {ARENA,clamp,levelFor,powerFor,radiusFor};

export const SETTINGS_VERSION=3;
export const DEFAULTS=Object.freeze({version:SETTINGS_VERSION,roundSeconds:600,protectionSeconds:6,respawnSeconds:3,respawnShield:6,eatRatio:1.15,likeXP:1,commentXP:10,shareXP:60,giftXP:30,likeGoal:500,teamGoal:300,maxPlayers:120,autoJoin:true,teamMode:true,bossAuto:true,unmappedGifts:true,showGuide:true,bossSeconds:70,bossToughness:1,background:'auto',safeTop:DEFAULT_TOP,musicVolume:45,sfxVolume:80,voice:true,season:'auto',mcTips:true,quiz:true});
// Version 2 settings keep every choice except the round length, which moves once to the
// new ten-minute default. A length picked after that is kept.
export function migrateSettings(saved={}){
 if(saved.version===SETTINGS_VERSION)return saved;
 if(saved.version===2){const {roundSeconds,...rest}=saved;return rest;}
 // Anything older keeps only the host's room preferences.
 return Object.fromEntries(Object.entries(saved).filter(([k])=>['autoJoin','maxPlayers'].includes(k)));
}
export const TEAMS=Object.freeze({shark:{key:'shark',name:'CÁ MẬP',color:'#ff7b54',command:'1',species:13},orca:{key:'orca',name:'CÁ VOI',color:'#4fc3ff',command:'2',species:9}});
export const ACTS=Object.freeze([
 {key:'feed',at:0,name:'KIẾM ĂN',hint:'Ăn mồi để lớn nhanh'},
 {key:'storm',at:.2,name:'SÓNG GIÓ',hint:'Biển bắt đầu nổi bão'},
 {key:'boss',at:.46,name:'BOSS TẤN CÔNG',hint:'Hợp sức hạ boss!'},
 {key:'final',at:.8,name:'QUYẾT CHIẾN',hint:'Điểm ×2 · Biển thu hẹp'}
]);
// Used by gifts without their own rule. Prices stay low: few viewers send big gifts.
export const GIFT_TIERS=Object.freeze([
 {tier:1,min:1,name:'MỒI VÀNG'},{tier:2,min:2,name:'SỨC MẠNH'},{tier:3,min:5,name:'HÓA KHỔNG LỒ'},
 {tier:4,min:8,name:'GỌI HỘ VỆ'},{tier:5,min:10,name:'MEGALODON'}
]);
export const giftTier=coins=>GIFT_TIERS.findLast(t=>coins>=t.min)??GIFT_TIERS[0];
// Minimum gaps, so a crowded room cannot keep its shields or food rain running forever.
export const ULT_COOLDOWN=45,ROOM_EVENT_GAP=40;
// Tapping is easy to spam, so several taps are needed for one point of EXP.
export const TAPS_PER_XP=4;
// Fish swim straight to their meals now, so each meal is worth less than before.
export const FOOD_XP=2,RAIN_XP=5,SMALL_FISH_XP=5;
// Rounds of seven minutes or more get a second boss.
export const LONG_ROUND=420,SECOND_BOSS_AT=.66;
// Above the price tiers, large gifts without a rule open their own spectacle.
export const BIG_GIFTS=Object.freeze([{min:99,action:'dragon'},{min:500,action:'poseidon'},{min:1000,action:'seagod'}]);
export const bigGift=coins=>BIG_GIFTS.findLast(t=>coins>=t.min)??null;
const BACKGROUNDS=['auto','big-ridge','deep-sea','lost-city','pottery-cave','star-fish','sunken-treasure','shipwreck'];
const DEMO_NAMES=['Bống nhỏ','Mây xanh','Bé Mít','Cá mặn','Linh Nhi','Sóng biển','Nam cá','Thảo My','Hải Đăng','Bé Bơ','Ngọc trai','Minh Anh','Cá nóc cute','Đại dương','Bắp rang','Cá vui','Đèn lồng','San hô'];
const text=(v,n=32)=>String(v??'').replace(/[\u0000-\u001f]/g,'').slice(0,n);
const norm=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').trim().toLowerCase();
const safeAvatar=url=>typeof url==='string'&&url.startsWith('https://')?url.slice(0,600):undefined;

export class Game {
 constructor(settings={},random=Math.random){
  this.settings={...DEFAULTS,...settings};this.random=random;this.players=new Map();this.profiles=null;this.time=0;this.round=1;this.history=[];this.feed=[];this.serial=0;this.seen=new Map();this.demo=false;this.demoClock=0;this.demoGift=14;this.paused=false;this.totalLikes=0;this.bossCycle=0;this.rules=[];this.demoGifts=[];this.clock=0;this.buzz=[];this.nextTip=FIRST_TIP;this.tipTurn=0;this.tipCount=0;
  this.resetRound();
 }
 arena(){return layoutFor(this.settings).world;}
 resetRound(){
  this.phase='playing';this.remaining=this.settings.roundSeconds;this.results=[];this.summary=null;this.food=[];this.shoal=[];this.items=[];this.fx=[];this.cues=[];this.gifts=[];this.allies=[];this.hazard=null;this.boss=null;this.bossResult=null;this.treasure=null;this.nextTreasure=this.time+25;this.nextPickup=this.time+8;this.announcement=null;this.likes=0;this.shares=0;this.rainUntil=0;this.act=0;this.nextHazard=Infinity;this.nextSwarm=this.time;this.median=0;this.bounds=this.arena();
  this.bites=[];this.tide=null;this.tideDone=false;this.hunt=null;this.huntDone=false;this.secondBoss=false;this.quiz=null;this.nextQuiz=this.time+QUIZ_FIRST;this.lastWord=null;
  this.teamScore={shark:0,orca:0};this.teamEnergy={shark:0,orca:0};this.ultReady={shark:0,orca:0};this.roomFired={};this.ruleCooldown={};this.likeRules={};this.seedFood(90);
 }
 log(message,kind='info'){this.feed.unshift({id:++this.serial,message:text(message,180),kind,time:this.time});this.feed.length=Math.min(40,this.feed.length);}
 effect(at,kind,label,extra={}){this.fx.push({id:++this.serial,x:Math.round(at.x),y:Math.round(at.y),kind,label,time:this.time,player:at.id&&typeof at.id==='string'?at.id:undefined,...extra});if(this.fx.length>140)this.fx.shift();}
 cue(kind,data={},duration=3){this.cues.push({...data,id:++this.serial,kind,time:this.time,duration});if(this.cues.length>20)this.cues.shift();}
 seedFood(n){const b=this.bounds;for(let i=0;i<n&&this.food.length<160;i++)this.food.push({id:++this.serial,x:b.left+this.random()*(b.right-b.left),y:b.top+this.random()*(b.bottom-b.top),value:this.rainUntil>this.time?RAIN_XP:FOOD_XP});}
 spawnPoint(){const b=this.bounds;let best={x:540,y:(b.top+b.bottom)/2},bestDistance=-1;for(let i=0;i<30;i++){const point={x:b.left+40+this.random()*(b.right-b.left-80),y:b.top+50+this.random()*(b.bottom-b.top-100)};let distance=this.boss?Math.hypot(this.boss.x-point.x,this.boss.y-point.y)-300:1000;for(const p of this.players.values())if(p.deadUntil<=this.time)distance=Math.min(distance,Math.hypot(p.x-point.x,p.y-point.y));if(distance>bestDistance){best=point;bestDistance=distance;}if(distance>180)break;}return best;}
 smallerTeam(){let shark=0,orca=0;for(const p of this.players.values())p.team==='shark'?shark++:p.team==='orca'&&orca++;return shark<=orca?'shark':'orca';}
 addPlayer(id,name,avatar){
  id=text(id,100);if(!id)return null;const existing=this.players.get(id);if(existing){if(safeAvatar(avatar))existing.avatar=safeAvatar(avatar);return existing;}
  if(this.players.size>=this.settings.maxPlayers)return null;
  const record=this.profiles?.get(id),title=titleFor(record?.score??0);
  const p={id,name:text(name||id,25),avatar:safeAvatar(avatar),team:this.settings.teamMode?this.smallerTeam():null,teamChosen:false,title:title.name,titleColor:title.color,rank:title.rank,permLevel:permanentLevel(record?.score??0),streak:record?.streak??0};
  Object.defineProperty(p,'species',{enumerable:true,get(){return evolutionFor(this.xp).species;}});
  this.resetPlayer(p);this.players.set(id,p);this.refreshCosmetics(p,true);this.effect(p,'join','THAM GIA');this.log(`${p.name} đã xuống biển!`,'join');
  if(record&&title.rank>=2)this.cue('vip',{title:`${title.name.toUpperCase()} GIÁNG LÂM`,name:p.name,avatar:p.avatar,color:title.color,team:p.team},3);
  return p;
 }
 season(){return activeSeason(this.settings.season);}
 // Opens newly earned looks and wears the newest one in each slot.
 refreshCosmetics(p,quiet=false){
  const record=this.profiles?.get(p.id),kept=[...new Set([...(record?.owned??[]),...(p.owned??[])])];
  const owned=unlocked(statsOf(p,record),this.season(),kept),fresh=owned.filter(k=>!(p.owned??[]).includes(k));
  p.owned=owned;p.wear??={...(record?.wear??{})};
  for(const key of fresh){
   const item=itemOf(key);if(quiet){if(p.wear[item.slot]===undefined)p.wear[item.slot]=key;continue;}
   p.wear[item.slot]=key;this.effect(p,'unlock',`MỞ KHÓA · ${item.name.toUpperCase()}`);this.log(`${p.name} mở khóa ${item.name}`,'level');
  }
 }
 // "doi" and "vet" step through the owned hats or trails, then back to none.
 cycleCosmetic(p,slot){
  const mine=COSMETICS.filter(c=>c.slot===slot&&p.owned.includes(c.key)).map(c=>c.key);
  if(!mine.length){const goal=COSMETICS.find(c=>c.slot===slot&&(!c.season||c.season===this.season()));this.effect(p,'team',`${goal.how.toUpperCase()} ĐỂ MỞ ĐỒ`,{color:'#ffe08a'});return;}
  const options=[...mine,''],next=options[(options.indexOf(p.wear[slot]??'')+1)%options.length];p.wear[slot]=next;
  this.effect(p,'team',next?itemOf(next).name.toUpperCase():'CẤT ĐỒ',{color:'#ffe08a'});
 }
 resetPlayer(p){
  Object.assign(p,this.spawnPoint(),{meal:null,mealSince:0,skipMeal:null,skipUntil:0,way:null,facedAt:undefined,likes:0,tapBank:0,cheers:0,biteSafeUntil:0,xp:0,score:0,kills:0,deaths:0,coins:0,bossDamage:0,bossKills:0,vx:0,vy:0,dir:-1,born:this.time,lastSeen:this.time,shieldUntil:this.time+this.settings.protectionSeconds,guardUntil:0,deadUntil:0,mode:'auto',modeUntil:0,boostUntil:0,doubleUntil:0,magnetUntil:0,stunUntil:0,slowUntil:0,giantUntil:0,megaUntil:0,giantForm:false,megaForm:false,cooldowns:{},likeWindow:-1,windowLikes:0,combo:0,comboUntil:0,biteUntil:0,dashUntil:0,nextDash:0,eatAfter:0,swarmAfter:0,questClaimed:false,bossHP:100,nextBossHit:0,intent:'forage'});
 }
 enemies(a,b){return a!==b&&(!this.settings.teamMode||a.team!==b.team);}
 get actKey(){return ACTS[this.act].key;}
 multiplier(p){return (this.actKey==='final'?2:1)*(p.doubleUntil>this.time?2:1)*(this.tide&&this.tide.team===p.team?2:1);}
 grant(p,xp,label,allowDead=false){
  if(!p||(!allowDead&&p.deadUntil>this.time)||this.phase!=='playing')return 0;
  const gain=Math.max(0,xp),before=levelFor(p.xp),oldTier=evolutionFor(p.xp).tier;p.xp=Math.min(1000000,p.xp+gain);
  const points=gain*this.multiplier(p);p.score+=points;if(p.team)this.teamScore[p.team]+=points;
  const evolved=evolutionFor(p.xp);
  if(evolved.tier>oldTier){this.effect(p,'evolve',`TIẾN HÓA · ${evolved.name.toUpperCase()}`,{tier:evolved.tier,species:evolved.species});this.log(`${p.name} tiến hóa bậc ${evolved.tier}: ${evolved.name}`,'level');if(evolved.tier>=12&&evolved.tier>(p.bestCued??0)){p.bestCued=evolved.tier;this.cue('evolve',{title:evolved.name.toUpperCase(),name:p.name,avatar:p.avatar,species:evolved.species,team:p.team,tier:evolved.tier},2.8);}}
  else if(levelFor(p.xp)>before)this.effect(p,'level',`CẤP ${levelFor(p.xp)}`);
  else if(label&&gain>0)this.effect(p,'xp',`+${Math.round(gain)}`);
  return gain;
 }
 spawnBoss(key){return spawnBoss(this,key);}
 startQuiz(){return startQuiz(this);}
 startHazard(key){return startHazard(this,key);}
 feedRain(){this.rainUntil=this.time+15;this.seedFood(100);this.cue('rain',{title:'MƯA THỨC ĂN!',hint:'Ăn thật nhanh trong 15 giây',color:'#ffe08a'},3);this.log('MƯA THỨC ĂN trong 15 giây','event');}
 chargeTeam(team,amount){
  if(!team||!this.settings.teamMode)return;this.teamEnergy[team]+=amount;
  if(this.teamEnergy[team]<this.settings.teamGoal)return;
  // While recharging, the bar simply stays full.
  if(this.time<this.ultReady[team]){this.teamEnergy[team]=this.settings.teamGoal;return;}
  this.ultReady[team]=this.time+ULT_COOLDOWN;this.teamEnergy[team]%=this.settings.teamGoal;
  for(const p of this.players.values())if(p.team===team){p.boostUntil=Math.max(p.boostUntil,this.time+8);p.guardUntil=Math.max(p.guardUntil,this.time+5);p.magnetUntil=this.time+8;this.grant(p,60,false,true);}
  this.cue('ult',{title:`PHE ${TEAMS[team].name} TỔNG TẤN CÔNG!`,hint:'Tăng tốc · Khiên · Hút mồi',color:TEAMS[team].color,team},3.5);this.log(`Phe ${TEAMS[team].name} kích hoạt Tổng tấn công`,'event');
 }
 chooseTeam(p,team){
  if(!this.settings.teamMode||p.team===team){p.teamChosen=true;return;}
  // One free choice; afterwards the side is fixed until the next round.
  if(p.teamChosen)return;p.team=team;p.teamChosen=true;this.effect(p,'team',`PHE ${TEAMS[team].name}`,{color:TEAMS[team].color});
 }
 // Applies one named power to a fish. Used by gift tiers and by the host's rules.
 perform(p,action,{seconds,amount,repeat=1}={}){
  const spec=ACTIONS[action];if(!spec)return null;
  // Combo gifts lengthen the effect instead of replaying it.
  const base=seconds??spec.seconds,length=Math.min(60,base*Math.max(1,Math.min(10,repeat)));
  const guard=s=>p.guardUntil=Math.max(p.guardUntil,this.time+s),extend=(key,cap=45)=>p[key]=Math.min(this.time+cap,Math.max(this.time,p[key])+length);
  const giant=()=>{extend('giantUntil');p.giantForm=true;guard(6);p.stunUntil=0;};
  const allies=count=>{for(let i=0;i<count&&this.allies.length<8;i++)this.allies.push({id:++this.serial,owner:p.id,team:p.team,x:clamp(p.x+(i-1)*140,this.bounds.left,this.bounds.right),y:this.bounds.top,dir:-1,species:p.team?TEAMS[p.team].species:13,until:this.time+20,biteUntil:0,eatAfter:0});};
  if(action==='random'){const pick=['shield','magnet','zap'][Math.floor(this.random()*3)];return this.perform(p,pick,{repeat});}
  if(action==='bait')guard(length);
  if(action==='xp')this.grant(p,(amount||spec.amount)*Math.max(1,Math.min(50,repeat)),false,true);
  if(action==='speed')extend('boostUntil',60);
  if(action==='shield')guard(length);
  if(action==='magnet'){p.magnetUntil=this.time+length;guard(3);}
  if(action==='double')p.doubleUntil=this.time+length;
  if(action==='zap'){guard(3);const near=[...this.players.values()].filter(o=>this.enemies(p,o)&&o.deadUntil<=this.time&&o.megaUntil<=this.time).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y)).slice(0,4);for(const o of near){o.stunUntil=this.time+(length||2.5);this.effect(o,'zap','GIẬT ĐIỆN',{from:{x:p.x,y:p.y}});}}
  if(action==='bite')aimBite(this,p);
  if(action==='wave'){const done=wave(this,p);this.effect(p,'wave',`${p.name} · SÓNG THẦN`,{radius:done.radius});this.log(`${p.name} tung Sóng Thần · trúng ${done.hit} cá`,'event');}
  if(SPECTACLES[action]){giant();allies(3);extend('megaUntil',40);p.megaForm=true;spectacle(this,p,action);this.effect(p,'wave','',{radius:Math.min(900,SPECTACLES[action].radius)});}
  if(action==='giant')giant();
  if(action==='guardian'){giant();allies(1);}
  if(action==='megalodon'){giant();allies(3);extend('megaUntil',40);p.megaForm=true;}
  if(action==='rain')this.feedRain();
  if(action==='ult'){if(p.team){this.ultReady[p.team]=0;this.teamEnergy[p.team]=this.settings.teamGoal;this.chargeTeam(p.team,0);}else guard(8);}
  if(['treasure','mines','whirl','jelly','ink'].includes(action)&&!this.boss)startHazard(this,action);
  if(action==='boss'){if(this.boss)guard(8);else spawnBoss(this);}
  return spec.name;
 }
 gift(p,e){
  const coins=clamp(Math.floor(Number(e.coins)||1),1,100000),repeat=clamp(Math.floor(Number(e.repeatCount)||1),1,9999),name=text(e.giftName||'Quà',60);
  const rule=giftRule(this.rules,e),picture=safeAvatar(e.picture)??safeAvatar(rule?.picture);
  p.coins+=coins;this.grant(p,coins*this.settings.giftXP,false,true);
  p.boostUntil=Math.min(this.time+30,Math.max(this.time,p.boostUntil)+4+Math.sqrt(coins));
  if(p.deadUntil>this.time){p.deadUntil=this.time+.05;} // A gift revives immediately.
  let power='CỘNG EXP',level=1,action=null;
  if(rule){
   action=rule.action;this.perform(p,action,{seconds:rule.seconds,amount:rule.amount,repeat});
   level=ACTIONS[action].tier;power=rule.label||ACTIONS[action].name;
  }else if(this.settings.unmappedGifts){
   // Gifts without their own rule fall back to a power matching their price.
   const big=bigGift(coins),tier=giftTier(coins);level=tier.tier;power=big?ACTIONS[big.action].name:tier.name;
   action=big?big.action:['bait','random','giant','guardian','megalodon'][level-1];
   const done=this.perform(p,action);if(!big&&level===2)power=done;
  }
  power=power.toUpperCase();
  const info={name:p.name,avatar:p.avatar,giftName:name,coins,repeat,picture,tier:level,action,power,team:p.team,species:p.species,player:p.id};
  this.gifts.push({...info,id:++this.serial,time:this.time});if(this.gifts.length>8)this.gifts.shift();
  this.effect(p,'gift',power,{tier:level,coins});
  if(level>=3)this.cue('gift',{...info,title:power},SPECTACLES[action]?5:level===5?3.6:level===4?3:2.4);
  this.log(`${p.name} tặng ${name}${repeat>1?` ×${repeat}`:''} · ${coins} xu · ${power}`,'gift');
 }
 // Chat, like, share and follow rules. Room-wide actions share one cooldown.
 runRule(p,rule){
  const spec=ACTIONS[rule.action],key=spec.room?`room:${rule.id}`:`${p.id}:${rule.id}`,wait=spec.room||rule.source==='chat'?30:10;
  if((this.ruleCooldown[key]??-Infinity)+wait>this.time||(p.deadUntil>this.time&&!spec.room))return false;
  this.ruleCooldown[key]=this.time;this.perform(p,rule.action,{seconds:rule.seconds,amount:rule.amount});
  const label=(rule.label||spec.name).toUpperCase();this.effect(p,'team',label,{color:'#ffe08a'});this.log(`${p.name} kích hoạt ${label}`,'event');return true;
 }
 likeRuleProgress(p,count){
  // Personal powers count each viewer's taps; room-wide events count everyone's.
  for(const rule of this.rules){
   if(!rule.enabled||rule.source!=='like')continue;
   const room=!!ACTIONS[rule.action].room,key=room?`room:${rule.id}`:`${p.id}:${rule.id}`,total=(this.likeRules[key]??0)+count;
   if(total<rule.likeGoal){this.likeRules[key]=total;continue;}
   // A room event waits, fully charged, while the sea is already busy with one.
   if(room?this.eventBlocked(rule.action)||this.time-(this.roomFired[rule.id]??-Infinity)<ROOM_EVENT_GAP:p.deadUntil>this.time){this.likeRules[key]=rule.likeGoal;continue;}
   if(room)this.roomFired[rule.id]=this.time;
   this.likeRules[key]=total%rule.likeGoal;delete this.ruleCooldown[`room:${rule.id}`];delete this.ruleCooldown[`${p.id}:${rule.id}`];this.runRule(p,rule);
  }
 }
 eventBlocked(action){if(action==='rain')return this.rainUntil>this.time;return action==='boss'?!!this.boss:['treasure','mines','whirl','jelly','ink'].includes(action)&&!!(this.boss||this.hazard);}
 roomGoals(){return this.rules.filter(r=>r.enabled&&r.source==='like'&&ACTIONS[r.action].room).sort((a,b)=>a.likeGoal-b.likeGoal).map(r=>({goal:r.likeGoal,count:Math.min(r.likeGoal,this.likeRules[`room:${r.id}`]??0),label:r.label||ACTIONS[r.action].short}));}
 event(e){
  if(!e||!['member','comment','like','share','gift','follow'].includes(e.type))throw new Error('Loại tương tác không hợp lệ');
  if(this.paused||this.phase!=='playing')return;
  if(e.eventId){const key=text(e.eventId,180);if(this.seen.has(key))return;this.seen.set(key,this.time);if(this.seen.size>10000){for(const [k,t]of this.seen)if(t<this.time-300)this.seen.delete(k);if(this.seen.size>10000)this.seen.delete(this.seen.keys().next().value);}}
  const id=text(e.userId,100);if(!id)return;const cmd=norm(e.comment);
  if(e.type!=='member')noteBuzz(this,id);let p=this.players.get(id);
  const shouldJoin=this.settings.autoJoin||e.type==='gift'||(e.type==='comment'&&/^(vao|join|1|2)(\s|$)/.test(cmd));
  if(!p&&shouldJoin)p=this.addPlayer(id,e.nickname,e.avatar);if(!p)return;p.lastSeen=this.time;if(safeAvatar(e.avatar))p.avatar=safeAvatar(e.avatar);
  const ready=(key,seconds)=>{if((p.cooldowns[key]??-Infinity)+seconds>this.time)return false;p.cooldowns[key]=this.time;return true;};
  let bossDamage=0;
  if(e.type==='comment'){
   p.cheers++;answerQuiz(this,p,e.comment);
   if(['doi','mac'].includes(cmd))this.cycleCosmetic(p,'hat');
   if(cmd==='vet')this.cycleCosmetic(p,'trail');
   const side=Object.values(TEAMS).find(t=>cmd===t.command||cmd===t.key);if(side)this.chooseTeam(p,side.key);
   const modes={san:'hunt',tron:'flee',boss:'boss',danh:'boss',trai:'left',phai:'right',len:'up',xuong:'down',auto:'auto'};
   if(modes[cmd]&&ready('command',.2)){p.mode=modes[cmd];p.modeUntil=this.time+(p.mode==='boss'?30:8);this.effect(p,'command',{hunt:'SĂN!',flee:'CHẠY!',boss:'ĐÁNH BOSS!'}[p.mode]??'');}
   if(['luot','dash','skill'].includes(cmd)&&ready('dash',8)){dodgeBite(this,p);p.dashUntil=this.time+.7;p.nextDash=this.time+8;p.stunUntil=0;this.effect(p,'dash','LƯỚT!');}
   if(ready('comment',5)){this.grant(p,this.settings.commentXP,false);bossDamage=60;}
   const custom=chatRule(this.rules,e.comment);if(custom)this.runRule(p,custom);
  }else if(e.type==='like'){
   const count=clamp(Math.floor(Number(e.count)||1),1,500);this.totalLikes+=count;this.likes+=count;
   const window=Math.floor(this.time);if(p.likeWindow!==window){p.likeWindow=window;p.windowLikes=0;}
   const accepted=Math.min(count,Math.max(0,10-p.windowLikes));p.windowLikes+=accepted;
   dodgeBite(this,p);
   // Taps still count while the fish waits to respawn.
   // Only taps within the per-second limit count toward EXP, awards and unlocks.
   p.likes+=accepted;p.tapBank+=accepted*this.settings.likeXP;const earned=Math.floor(p.tapBank/TAPS_PER_XP);p.tapBank-=earned*TAPS_PER_XP;
   if(accepted){this.grant(p,earned,false,true);p.boostUntil=Math.max(p.boostUntil,this.time+1.5);this.effect(p,'like',`♥ ${accepted}`);}
   this.chargeTeam(p.team,Math.min(count,30));bossDamage=accepted*6;this.likeRuleProgress(p,count);
   // The built-in food rain only runs while the host has set no room goal of their own.
   if(this.likes>=this.settings.likeGoal){this.likes%=this.settings.likeGoal;if(!this.roomGoals().length&&this.time-(this.roomFired.builtin??-Infinity)>=ROOM_EVENT_GAP){this.roomFired.builtin=this.time;this.feedRain();}}
  }else if(e.type==='share'&&ready('share',30)){
   p.cheers+=5;this.grant(p,this.settings.shareXP,false);p.guardUntil=Math.max(p.guardUntil,this.time+5);this.chargeTeam(p.team,40);bossDamage=220;this.effect(p,'share','CHIA SẺ · KHIÊN');this.log(`${p.name} chia sẻ LIVE · nhận khiên`,'share');
   if(++this.shares%10===0&&!this.hazard)startHazard(this,'treasure');
   for(const r of this.rules)if(r.enabled&&r.source==='share')this.runRule(p,r);
  }else if(e.type==='follow'&&ready('follow',600)){this.grant(p,80,false);p.guardUntil=Math.max(p.guardUntil,this.time+5);bossDamage=200;this.effect(p,'follow','THEO DÕI · +80');for(const r of this.rules)if(r.enabled&&r.source==='follow')this.runRule(p,r);}
  else if(e.type==='gift'){this.gift(p,e);bossDamage=80+clamp(Number(e.coins)||1,1,100000)*20;}
  this.refreshCosmetics(p);
  if(this.boss&&bossDamage&&(e.type==='gift'||ready('bossInteraction',1))){hitBoss(this,p,e.type==='gift'?Math.min(bossDamage,Math.ceil(this.boss.maxHP*.22)):bossDamage,true);}
 }
 canEat(a,b){
  if(a.id===b.id||this.phase!=='playing'||!this.enemies(a,b)||a.deadUntil>this.time||b.deadUntil>this.time||a.shieldUntil>this.time||b.shieldUntil>this.time||b.guardUntil>this.time||b.megaUntil>this.time||a.stunUntil>this.time||(a.eatAfter??0)>this.time)return false;
  if(a.megaUntil>this.time)return true;
  const ratio=this.actKey==='final'?Math.min(1.08,this.settings.eatRatio):this.settings.eatRatio;
  const mine=powerFor(a.xp)*(a.giantUntil>this.time?1.5:1),theirs=powerFor(b.xp)*(b.giantUntil>this.time?1.5:1);
  return mine>=theirs*ratio;
 }
 knockOut(p){
  p.deaths++;p.deadUntil=this.time+this.settings.respawnSeconds;
  // Repeated victims get a longer breather, up to five extra seconds.
  p.shieldUntil=p.deadUntil+this.settings.respawnShield+Math.min(5,p.deaths-1);p.bossHP=100;p.combo=0;p.giantUntil=0;p.giantForm=false;
  // Comeback floor: repeated victims return a little stronger.
  p.xp=Math.max(p.xp,Math.min(320,p.deaths*40));
 }
 eat(a,b){
  if(!this.canEat(a,b))return false;
  const leader=this.players.size>3&&this.leaderboard()[0]?.id===b.id;
  const combo=this.time<(a.comboUntil??0)?(a.combo??0)+1:1;
  const reward=Math.round(clamp(b.xp*.16,25,600)+(leader?100+Math.min(700,b.xp*.2):0)+Math.min(100,(combo-1)*20));
  const victim={x:b.x,y:b.y,id:b.id,species:b.species};
  b.xp=Math.floor(b.xp*(leader?.72:.82));this.knockOut(b);
  this.grant(a,reward);a.kills++;a.combo=combo;a.comboUntil=this.time+8;a.biteUntil=this.time+.5;a.eatAfter=this.time+(a.megaUntil>this.time?.6:5);
  claimHunt(this,a,b);
  this.effect(victim,'eat',leader?'HẠ THỦ LĨNH!':'',{predator:a.id,species:victim.species,power:reward});
  this.effect(a,'combo',combo>1?`COMBO ×${combo}`:`+${reward}`,{combo});
  this.announcement={killer:a.name,victim:b.name,species:a.species,combo,bounty:leader,until:this.time+3};
  if(leader)this.cue('leader',{title:'THỦ LĨNH BỊ HẠ!',name:a.name,avatar:a.avatar,hint:`${a.name} nuốt ${b.name} · +${reward}`,color:'#ffd15c',species:a.species},3);
  else if(combo>=3)this.cue('combo',{title:combo>=5?'BÁ CHỦ ĐẠI DƯƠNG!':'SĂN LIÊN HOÀN!',name:a.name,avatar:a.avatar,hint:`COMBO ×${combo}`,color:'#ff9d6b'},2);
  this.log(`${a.name} đã ăn ${b.name}${combo>1?` · COMBO ×${combo}`:''}${leader?' · HẠ THỦ LĨNH':''}`,'eat');return true;
 }
 swarm(active){
  // Three small enemies crowding a giant take bites out of it together.
  for(const big of active){
   if(big.deadUntil>this.time||big.xp<400||big.swarmAfter>this.time||big.shieldUntil>this.time||big.guardUntil>this.time||big.megaUntil>this.time)continue;
   const pack=active.filter(p=>p.deadUntil<=this.time&&p.shieldUntil<=this.time&&this.enemies(p,big)&&powerFor(big.xp)>=powerFor(p.xp)*this.settings.eatRatio&&Math.hypot(p.x-big.x,p.y-big.y)<radiusFor(big)+radiusFor(p)+55);
   if(pack.length<(this.hunt?.id===big.id?2:3))continue;
   const loss=Math.min(700,Math.floor(big.xp*.14));big.xp-=loss;big.swarmAfter=this.time+5;big.stunUntil=this.time+1.2;
   for(const p of pack){this.grant(p,Math.ceil(loss/pack.length)+20);p.biteUntil=this.time+.5;p.guardUntil=Math.max(p.guardUntil,this.time+1.5);}
   this.effect(big,'swarm',`ĐÀN CẮN! -${loss}`);this.log(`Đàn cá vây cắn ${big.name} · -${loss} EXP`,'eat');
  }
 }
 updateAllies(dt,active){
  this.allies=this.allies.filter(a=>a.until>this.time);
  for(const ally of this.allies){
   const owner=this.players.get(ally.owner);let target=null,best=Infinity;
   for(const p of active){if(p.deadUntil>this.time||p.id===ally.owner||(this.settings.teamMode&&p.team===ally.team)||p.shieldUntil>this.time||p.guardUntil>this.time||p.megaUntil>this.time)continue;const d=Math.hypot(p.x-ally.x,p.y-ally.y);if(d<best){best=d;target=p;}}
   const goal=this.boss&&this.time>=this.boss.introUntil?this.boss:target;if(!goal)continue;
   const dx=goal.x-ally.x,dy=goal.y-ally.y,d=Math.hypot(dx,dy)||1,reach=goal===this.boss?this.boss.rx+60:radiusFor(goal)+60;
   if(d>reach*.7){ally.x+=dx/d*210*dt;ally.y+=dy/d*210*dt;}if(Math.abs(dx)>10)ally.dir=dx>0?1:-1;
   if(d<reach&&ally.eatAfter<=this.time){
    ally.eatAfter=this.time+(goal===this.boss?1.3:3);ally.biteUntil=this.time+.5;
    if(goal===this.boss){if(owner)hitBoss(this,owner,260,true);}
    else{const loss=Math.floor(goal.xp*.18);goal.xp-=loss;this.effect(goal,'eat','',{species:goal.species,power:loss});this.knockOut(goal);if(owner){this.grant(owner,Math.max(30,loss),false,true);owner.kills++;claimHunt(this,owner,goal);}}
   }
  }
 }
 leaderboard(){return [...this.players.values()].sort((a,b)=>b.score-a.score||b.xp-a.xp||b.kills-a.kills||a.id.localeCompare(b.id)).slice(0,10).map(p=>this.card(p));}
 card(p){return {id:p.id,name:p.name,avatar:p.avatar,team:p.team,xp:Math.floor(p.xp),score:Math.floor(p.score),level:levelFor(p.xp),kills:p.kills,coins:p.coins,bossKills:p.bossKills,bossDamage:p.bossDamage,tier:evolutionFor(p.xp).tier,species:p.species,title:p.title};}
 endRound(){
  if(this.phase!=='playing')return;
  this.boss=null;this.hazard=null;this.quiz=null;this.allies=[];this.results=this.leaderboard();
  const winner=!this.settings.teamMode||this.teamScore.shark===this.teamScore.orca?null:this.teamScore.shark>this.teamScore.orca?'shark':'orca';
  const everyone=[...this.players.values()];const best=key=>{const p=[...everyone].sort((a,b)=>b[key]-a[key])[0];return p&&p[key]>0?{...this.card(p),value:p[key]}:null;};
  const ranked=[...everyone].sort((a,b)=>b.score-a.score);
  this.profiles?.record(ranked.map((p,i)=>({...this.card(p),rank:i+1,likes:p.likes,owned:p.owned,wear:p.wear})),winner);
  this.summary={winner,teams:{...this.teamScore},awards:{hunter:best('kills'),gifter:best('coins'),slayer:best('bossDamage'),tapper:best('likes'),cheerer:best('cheers')},daily:this.profiles?.summary()??null};
  this.history.unshift({round:this.round,winner,results:this.results,date:new Date().toISOString()});this.history.length=Math.min(this.history.length,30);
  this.phase='results';this.remaining=18;this.cues=[];this.cue('victory',{winner},18);
  this.log(`Kết thúc vòng ${this.round} · ${winner?`Phe ${TEAMS[winner].name} thắng · `:''}${this.results[0]?.name??'Chưa có người chơi'} dẫn đầu`,'event');
 }
 newRound(clear=false){
  this.round++;this.resetRound();if(clear)this.players.clear();
  else for(const p of this.players.values()){const record=this.profiles?.get(p.id);if(record){const t=titleFor(record.score);Object.assign(p,{title:t.name,titleColor:t.color,rank:t.rank,permLevel:permanentLevel(record.score),streak:record.streak});}p.teamChosen=false;p.bestCued=0;this.resetPlayer(p);this.refreshCosmetics(p);}
  if(!this.settings.teamMode)for(const p of this.players.values())p.team=null;
  this.log(`Bắt đầu vòng ${this.round}`,'event');
 }
 updateSettings(input){
  const ranges={roundSeconds:[60,1800],protectionSeconds:[2,60],respawnSeconds:[1,10],respawnShield:[2,10],eatRatio:[1.05,2],likeXP:[0,20],commentXP:[0,100],shareXP:[0,300],giftXP:[0,100],likeGoal:[50,100000],teamGoal:[50,100000],maxPlayers:[18,200],bossSeconds:[30,180],bossToughness:[.3,4],musicVolume:[0,100],sfxVolume:[0,100],...SAFE_LIMITS};
  // `reset` restores every default before applying anything sent with it.
  if(input.reset===true)input={...DEFAULTS,...input};
  const next={};
  for(const [k,[a,b]]of Object.entries(ranges)){if(input[k]!==undefined){const v=Number(input[k]);if(!Number.isFinite(v))throw new Error(`Giá trị ${k} không hợp lệ`);next[k]=clamp(v,a,b);}}
  for(const k of ['autoJoin','teamMode','bossAuto','voice','unmappedGifts','showGuide','mcTips','quiz'])if(typeof input[k]==='boolean')next[k]=input[k];
  if(BACKGROUNDS.includes(input.background))next.background=input.background;
  if(SEASONS.includes(input.season))next.season=input.season;
  const teamsChanged=next.teamMode!==undefined&&next.teamMode!==this.settings.teamMode;
  const moved=['safeTop','showGuide'].some(k=>next[k]!==undefined&&next[k]!==this.settings[k]);
  Object.assign(this.settings,next);
  if(moved)this.applyLayout();
  if(teamsChanged)for(const p of this.players.values())p.team=this.settings.teamMode?(p.team??this.smallerTeam()):null;
 }
 applyLayout(){
  const b=this.bounds=this.arena(),inside=o=>{o.x=clamp(o.x,b.left,b.right);o.y=clamp(o.y,b.top,b.bottom);};
  this.food=[];this.seedFood(90);this.shoal=[];
  for(const o of [...this.players.values(),...this.items,...this.allies,...(this.treasure?[this.treasure]:[])])inside(o);
  this.hazard=null;if(this.boss){this.boss.attacks=[];this.boss.anchor=null;}
 }
 setDemo(on){this.demo=on;if(on){for(let i=0;i<18;i++){const p=this.addPlayer(`demo-${i}`,DEMO_NAMES[i]);if(p){
   // A few bots wear looks so the host can preview them.
   if(i%3===0){const hat=COSMETICS.filter(c=>c.slot==='hat')[(i/3)%6],trail=COSMETICS.filter(c=>c.slot==='trail')[(i/3)%5];p.owned=[hat.key,trail.key];p.wear={hat:hat.key,trail:trail.key};}p.xp=0;p.shieldUntil=this.time+this.settings.protectionSeconds;}}}else{for(const id of this.players.keys())if(id.startsWith('demo-'))this.players.delete(id);this.allies=this.allies.filter(a=>this.players.has(a.owner));}}
 runDemo(dt){
  this.demoClock+=dt;this.demoGift-=dt;
  const bot=()=>`demo-${Math.floor(this.random()*18)}`;
  if(this.demoClock>.6){this.demoClock=0;const r=this.random(),userId=bot();
   if(r<.68)this.event({type:'like',userId,count:Math.ceil(this.random()*10)});else if(r<.82)this.event({type:'comment',userId,comment:['danh','san','luot','hay quá','1','2'][Math.floor(this.random()*6)]});else if(r<.86)this.event({type:'share',userId});}
  if(this.demoGift<=0){const r=this.random();const coins=r<.5?1:r<.74?10:r<.89?50:r<.97?200:1000;this.demoGift=6+this.random()*8;
   // Bots send the host's configured gifts when there are any, cheap ones most often.
   const mine=this.rules.filter(x=>x.enabled&&x.source==='gift').sort((a,b)=>a.coins-b.coins),chosen=mine[Math.floor(this.random()**2*mine.length)];
   this.event(chosen?{type:'gift',userId:bot(),coins:chosen.coins,giftId:chosen.giftId,giftName:chosen.giftName,picture:chosen.picture}:{type:'gift',userId:bot(),coins,giftName:'Quà thử'});}
 }
 updateAct(){
  const progress=1-this.remaining/this.settings.roundSeconds;
  const target=ACTS.findLastIndex(a=>progress>=a.at);
  if(target>this.act){
   this.act=target;const act=ACTS[target];this.cue('act',{title:act.name,hint:act.hint,key:act.key},3);this.log(`Hồi ${target+1}: ${act.name}`,'event');
   if(act.key==='storm')this.nextHazard=this.time+3.2;
   if(act.key==='boss'){this.hazard=null;this.nextHazard=Infinity;if(this.settings.bossAuto)spawnBoss(this);}
   if(act.key==='final'){this.nextHazard=this.time+4;for(const p of this.players.values())p.shieldUntil=Math.min(p.shieldUntil,this.time+2);}
  }
  // Once the boss is gone the sea stays lively until the last act.
  if(this.actKey==='boss'&&!this.boss){
   if(this.settings.bossAuto&&!this.secondBoss&&this.settings.roundSeconds>=LONG_ROUND&&progress>=SECOND_BOSS_AT){this.secondBoss=true;this.hazard=null;this.nextHazard=Infinity;spawnBoss(this);}
   else if(this.nextHazard===Infinity)this.nextHazard=this.time+15;
  }
  if(this.time>=this.nextHazard&&!this.boss&&!this.hazard){const keys=Object.keys(HAZARDS);startHazard(this,keys[Math.floor(this.random()*keys.length)]);this.nextHazard=this.time+26;}
  // The sea closes in during the final act.
  const shrink=this.actKey==='final'?clamp((progress-.8)/.15,0,1):0;
  const a=this.arena();
  this.bounds={left:a.left+shrink*110,right:a.right-shrink*110,top:a.top+Math.max(shrink*100,this.boss?60:0),bottom:a.bottom-shrink*100};
 }
 tick(dt){
  if(this.paused)return;dt=clamp(dt,0,.2);updateTips(this,dt);
  if(!this.players.size)return;this.time+=dt;this.remaining-=dt;
  if(this.remaining<=0){if(this.phase==='playing')this.endRound();else this.newRound();return;}
  this.fx=this.fx.filter(f=>this.time-f.time<2);this.cues=this.cues.filter(c=>this.time-c.time<c.duration+2);this.gifts=this.gifts.filter(g=>this.time-g.time<9);
  if(this.phase!=='playing')return;
  this.updateAct();updateQuiz(this);updatePowers(this);updateBoss(this,dt);updateHazard(this,dt);updatePickups(this,dt);
  const b=this.bounds;
  if(this.shoal.length<14&&this.random()<dt*5)this.shoal.push({id:++this.serial,x:b.left+this.random()*(b.right-b.left),y:b.top+this.random()*(b.bottom-b.top),dir:this.random()<.5?-1:1,phase:this.random()*6});
  for(const f of this.shoal){f.x+=f.dir*38*dt;f.y=clamp(f.y+Math.sin(this.time+f.phase)*15*dt,b.top,b.bottom);if(f.x<b.left||f.x>b.right){f.dir*=-1;f.x=clamp(f.x,b.left,b.right);}}
  if(!this.treasure&&this.time>=this.nextTreasure){this.treasure={...this.spawnPoint(),until:this.time+16,id:++this.serial};this.log('RƯƠNG KHO BÁU XUẤT HIỆN · người chạm đầu tiên +250','event');}
  if(this.treasure&&this.time>this.treasure.until){this.treasure=null;this.nextTreasure=this.time+24;}
  if(this.food.length<80&&this.random()<dt*12)this.seedFood(2);
  if(this.demo)this.runDemo(dt);
  const active=[...this.players.values()],living=active.filter(p=>p.deadUntil<=this.time);
  if(Math.floor(this.time)!==Math.floor(this.time-dt)){const sorted=active.map(p=>p.xp).sort((a,b)=>a-b);this.median=sorted[sorted.length>>1]??0;}
  for(const p of active){
   if(p.deadUntil>this.time)continue;
   if(p.deadUntil){p.deadUntil=0;p.bossHP=100;p.slowUntil=0;p.stunUntil=0;p.nextBossHit=0;Object.assign(p,this.spawnPoint());p.vx=0;p.vy=0;this.effect(p,'respawn','');}
   p.giantForm=p.giantUntil>this.time;p.megaForm=p.megaUntil>this.time;
   if(!p.questClaimed&&this.time-p.born>=45){p.questClaimed=true;this.grant(p,80);this.effect(p,'quest','SỐNG SÓT +80');}
   if(p.modeUntil<this.time)p.mode='auto';
   const r=radiusFor(p),vision=this.hazard?.key==='ink'?.55:1;
   let target=null,dist=Infinity,threat=null,threatDist=260*vision;
   for(const o of living){if(o===p||o.deadUntil>this.time)continue;const d=Math.hypot(o.x-p.x,o.y-p.y);if(d<threatDist&&this.canEat(o,p)){threat=o;threatDist=d;}if(p.mode!=='flee'&&d<dist&&d<(p.mode==='hunt'?700:370)*vision&&this.canEat(p,o)){target=o;dist=d;}}
   if(target&&dist<170+r&&this.time>=(p.nextDash??0)){p.dashUntil=this.time+.55;p.nextDash=this.time+5.5;}
   const hunting=!!target;
   const chase=(thing,limit)=>{const d=Math.hypot(thing.x-p.x,thing.y-p.y);if(d<limit){target=thing;dist=d;return true;}return false;};
   if(p.mode!=='flee'){
    for(const item of this.items)if(!hunting||dist>200)chase(item,Math.min(dist,330));
    if(this.treasure&&(!target||dist>240))chase(this.treasure,Infinity);
    if(this.hazard?.key==='treasure'&&!hunting)for(const o of this.hazard.objects)chase(o,Math.min(dist,300));
   }
   if(!target&&p.mode!=='flee'){target=pickMeal(this,p);if(target)dist=Math.hypot(target.x-p.x,target.y-p.y);}
   const boss=this.boss,fighting=boss&&this.time>=boss.introUntil&&p.mode!=='flee'&&p.shieldUntil<=this.time&&(p.mode==='boss'||(!threat&&(p.born*10+p.id.length)%4<3));
   if(fighting){target=boss;dist=Math.hypot(p.x-boss.x,p.y-boss.y);}
   const aim=target??wanderPoint(this,p);let dx=aim.x-p.x,dy=aim.y-p.y;
   if(threat&&!fighting&&(p.mode!=='hunt'||threatDist<100)){dx=(p.x-threat.x)*2;dy=(p.y-threat.y)*2;p.intent='flee';}else p.intent=fighting?'boss':hunting?'hunt':target===this.treasure&&target?'treasure':'forage';
   if(boss&&this.time>=boss.introUntil)for(const a of boss.attacks){
    // Fish react to telegraphed attacks late enough that some are still caught.
    if(a.at-this.time>.9||((p.id.length+Math.floor(a.startedAt))%3===0))continue;
    if(a.shape==='circle'&&Math.hypot(p.x-a.x,p.y-a.y)<a.r+30){dx=(p.x-a.x||1)*5;dy=(p.y-a.y||1)*5;p.intent='dodge';}
   }
   if(p.mode==='flee'&&!threat){dx=Math.cos(this.time*.6+p.species)*200;dy=Math.sin(this.time*.6+p.species)*200;}
   if(!target||p.intent==='flee'||p.intent==='dodge'||p.mode==='flee')[dx,dy]=alongWalls(b,p,dx,dy);
   const controls={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};if(controls[p.mode])[dx,dy]=controls[p.mode];
   const len=Math.hypot(dx,dy)||1;let sx=0,sy=0;
   for(const o of living){if(o===p||o.deadUntil>this.time)continue;const ox=p.x-o.x,oy=p.y-o.y;if(Math.abs(ox)>240||Math.abs(oy)>240)continue;const d=Math.hypot(ox,oy),desired=r+radiusFor(o)+14;if(d<desired&&!this.canEat(p,o)&&!this.canEat(o,p)){const angle=((p.species*7+p.id.length)*2.399)%6.28;const ux=d>.01?ox/d:Math.cos(angle),uy=d>.01?oy/d:Math.sin(angle);sx+=ux*(desired-d)*1.2;sy+=uy*(desired-d)*1.2;}}
   const speed=(128-Math.min(34,levelFor(p.xp)*1.5))*(p.dashUntil>this.time?2.6:p.boostUntil>this.time?1.55:1)*(p.megaForm?1.25:1)*(threat?1.08:1)*(p.slowUntil>this.time?.55:1)*(p.stunUntil>this.time?.05:1);
   // Neighbours bend the heading; the turn limit then smooths the whole path.
   const urgent=p.intent==='flee'||p.intent==='dodge'||p.dashUntil>this.time||!!controls[p.mode];
   propel(p,dx/len*speed+sx,dy/len*speed+sy,speed,dt,urgent);
   p.x=clamp(p.x+p.vx*dt,b.left+r*.25,b.right-r*.25);p.y=clamp(p.y+p.vy*dt,b.top+r*.4,b.bottom-r*.4);face(p,this.time);
   // Fish surround the boss instead of hiding it.
   if(boss){const inside=bossReach(boss,p,r*.5);if(inside<1){const ox=p.x-boss.x||1,oy=p.y-boss.y;p.x=clamp(boss.x+ox/(inside||.01),b.left,b.right);p.y=clamp(boss.y+oy/(inside||.01),this.arena().top,this.arena().bottom);
     // Walls can leave no room sideways, so slide above or below the body.
     if(bossReach(boss,p,r*.5)<.98)p.y=clamp(boss.y+(oy<0?-1:1)*(boss.ry+r*.5),this.arena().top,this.arena().bottom);}}
   if(p.magnetUntil>this.time)for(const f of [...this.food,...this.shoal]){const mx=p.x-f.x,my=p.y-f.y,d=Math.hypot(mx,my);if(d<260&&d>1){f.x+=mx/d*320*dt;f.y+=my/d*320*dt;}}
   // Fish below the median grow faster from food so newcomers can catch up.
   const catchUp=p.xp<this.median?2:1;
   const food=this.food.findIndex(f=>Math.hypot(f.x-p.x,f.y-p.y)<radiusFor(p)*.75+16);
   if(food>=0){const [f]=this.food.splice(food,1);this.grant(p,f.value*catchUp);}
   const prey=this.shoal.findIndex(f=>Math.hypot(f.x-p.x,f.y-p.y)<r*.9+18);if(prey>=0){this.shoal.splice(prey,1);this.grant(p,SMALL_FISH_XP*catchUp);p.biteUntil=this.time+.35;this.effect(p,'nibble','');}
   if(this.treasure&&Math.hypot(this.treasure.x-p.x,this.treasure.y-p.y)<r+34){this.grant(p,250);this.effect(this.treasure,'treasure','KHO BÁU +250',{player:p.id});this.log(`${p.name} mở rương kho báu! +250`,'event');this.announcement={killer:p.name,treasure:true,species:p.species,until:this.time+3};this.treasure=null;this.nextTreasure=this.time+28;}
  }
  for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){const a=active[i],c=active[j];if(Math.abs(a.x-c.x)>230||Math.abs(a.y-c.y)>230)continue;if(Math.hypot(a.x-c.x,a.y-c.y)<(radiusFor(a)+radiusFor(c))*.8){if(!this.eat(a,c))this.eat(c,a);}}
  if(this.time>=this.nextSwarm){this.nextSwarm=this.time+.5;this.swarm(active);}
  this.updateAllies(dt,active);
  // Resolve remaining non-edible overlaps physically rather than drawing a pile.
  for(let pass=0;pass<2;pass++)for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){const a=active[i],c=active[j];if(Math.abs(a.x-c.x)>230||Math.abs(a.y-c.y)>230||a.deadUntil>this.time||c.deadUntil>this.time||this.canEat(a,c)||this.canEat(c,a))continue;const dx=c.x-a.x,dy=c.y-a.y,d=Math.hypot(dx,dy),space=(radiusFor(a)+radiusFor(c))*.85+12;if(d<space){const ux=d>.01?dx/d:Math.cos(i*2.4),uy=d>.01?dy/d:Math.sin(i*2.4),push=(space-d)*.22;for(const [p,sign]of [[a,-1],[c,1]]){p.x=clamp(p.x+sign*ux*push,this.bounds.left,this.bounds.right);p.y=clamp(p.y+sign*uy*push,this.bounds.top,this.bounds.bottom);}}}
 }
 guide(){return this.rules.filter(r=>r.enabled&&!(r.source==='like'&&ACTIONS[r.action].room)).slice(0,40).map(r=>({source:r.source,coins:r.coins,goal:r.likeGoal,name:r.source==='gift'?r.giftName:r.source==='chat'?r.trigger.split(',')[0].trim():'',picture:r.picture,label:r.label||ACTIONS[r.action].short,tier:ACTIONS[r.action].tier}));}
 snapshot(){return {quiz:quizSnapshot(this),build:BUILD,season:this.season(),bites:this.bites,tide:this.tide,hunt:this.hunt,cosmetics:COSMETICS,guide:this.guide(),roomGoals:this.roomGoals(),time:this.time,round:this.round,remaining:this.remaining,phase:this.phase,paused:this.paused,demo:this.demo,settings:this.settings,evolution:EVOLUTION,bossTypes:BOSS_TYPES,teams:TEAMS,hazardTypes:HAZARDS,act:{index:this.act,...ACTS[this.act]},acts:ACTS,bounds:this.bounds,teamScore:this.teamScore,teamEnergy:this.teamEnergy,boss:bossSnapshot(this),likes:this.likes,totalLikes:this.totalLikes,rainUntil:this.rainUntil,treasure:this.treasure,nextTreasure:this.nextTreasure,shoal:this.shoal,items:this.items,hazard:this.hazard,allies:this.allies,gifts:this.gifts,cues:this.cues,announcement:this.announcement,players:[...this.players.values()].map(({cooldowns,...p})=>({...p,level:levelFor(p.xp),power:Math.floor(powerFor(p.xp)),radius:radiusFor(p),tier:evolutionFor(p.xp).tier,evolution:evolutionProgress(p.xp)})),food:this.food,fx:this.fx,feed:this.feed.slice(0,12),leaderboard:this.leaderboard(),results:this.results,summary:this.summary};}
}
