// Long-term viewer records: permanent level, titles and today's rankings.
export const TITLES=Object.freeze([
 [0,'Tân binh','#cfe8ee'],[1500,'Thợ săn','#8cf0c6'],[6000,'Sát thủ biển sâu','#6ec6ff'],
 [20000,'Đô đốc','#c79bff'],[60000,'Chúa tể đại dương','#ffd15c'],[150000,'Huyền thoại','#ff7a8a']
].map(([score,name,color],rank)=>Object.freeze({score,name,color,rank})));
export const titleFor=score=>TITLES.findLast(t=>score>=t.score)??TITLES[0];
export const permanentLevel=score=>1+Math.floor(Math.sqrt(Math.max(0,score)/400));
const today=(date=new Date())=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const isBot=id=>/^(demo-|test-)/.test(id);

export class Profiles {
 constructor(data={},clock=()=>new Date()){
  this.clock=clock;this.players=new Map(Object.entries(data.players??{}));this.day=data.day??{date:today(clock()),players:{}};
 }
 rollDay(){const date=today(this.clock());if(this.day.date!==date)this.day={date,players:{}};}
 get(id){return this.players.get(id)??null;}
 record(results,winner){
  this.rollDay();
  for(const r of results){
   // Simulated fish never enter the saved records.
   if(isBot(r.id))continue;
   const old=this.players.get(r.id)??{score:0,rounds:0,wins:0,kills:0,bossKills:0,coins:0,bestTier:1,streak:0};
   const won=winner?r.team===winner:r.rank===1;
   this.players.set(r.id,{name:r.name,avatar:r.avatar,score:old.score+Math.round(r.score),rounds:old.rounds+1,wins:old.wins+(won?1:0),kills:old.kills+r.kills,bossKills:old.bossKills+(r.bossKills??0),coins:old.coins+(r.coins??0),likes:(old.likes??0)+(r.likes??0),owned:r.owned??old.owned??[],wear:r.wear??old.wear??{},bestTier:Math.max(old.bestTier,r.tier??1),streak:won?old.streak+1:0,lastSeen:this.clock().toISOString()});
   const d=this.day.players[r.id]??{score:0,coins:0};
   this.day.players[r.id]={name:r.name,avatar:r.avatar,score:d.score+Math.round(r.score),coins:d.coins+(r.coins??0)};
  }
  this.trim();
 }
 trim(limit=5000){if(this.players.size<=limit)return;const keep=[...this.players].sort((a,b)=>String(b[1].lastSeen).localeCompare(String(a[1].lastSeen))).slice(0,limit);this.players=new Map(keep);}
 ranking(source,key,n=3){return Object.entries(source).filter(([,v])=>v[key]>0).sort((a,b)=>b[1][key]-a[1][key]).slice(0,n).map(([id,v])=>({id,name:v.name,avatar:v.avatar,value:v[key]}));}
 summary(){this.rollDay();return {date:this.day.date,kings:this.ranking(this.day.players,'score'),gifters:this.ranking(this.day.players,'coins'),legends:this.ranking(Object.fromEntries(this.players),'score',5)};}
 toJSON(){return {players:Object.fromEntries(this.players),day:this.day};}
}
