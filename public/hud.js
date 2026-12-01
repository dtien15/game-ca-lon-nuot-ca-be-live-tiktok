// Screen-space layer: header, banners, gift feed, ranking, results.
import {TAU,clamp,FONT} from './assets.js';
import {crowdLevel} from './clarity.js';
import {drawDragon,drawTrident,drawTrophy,drawHat} from './draw-extras.js';
export const clock=n=>{const seconds=Math.ceil(Math.max(0,n));return `${Math.floor(seconds/60).toString().padStart(2,'0')}:${(seconds%60).toString().padStart(2,'0')}`;};
const number=n=>Math.round(n).toLocaleString('vi-VN');
const compact=n=>n>=10000?`${(n/1000).toFixed(1).replace('.',',')}K`:number(n);
const PRIORITY={tide:4,hunt:3,gift:5,bossIntro:6,bossDown:6,bossEscape:5,ult:4,act:4,hazard:3,leader:3,bossPhase:3,evolve:2,rain:2,vip:2,combo:1};

export function drawHeader(r,s,t){
 const c=r.ctx,{y}=r.layout.header,teams=s?.settings.teamMode;
 r.box(20,y,1040,r.layout.header.h,26,'#031f30e6','#7fd9d644');
 const urgent=(s?.remaining??99)<=15&&s?.phase==='playing';
 r.text(clock(s?.remaining??240),540,y+34,urgent?46+Math.sin(t*10)*4:44,urgent?'#ff8d7a':'#ffe6a8','center',900);
 if(!s)return;
 if(teams){
  const {shark,orca}=s.teamScore,total=shark+orca,share=total?clamp(shark/total,.1,.9):.5;r.shownShare=(r.shownShare??.5)+(share-(r.shownShare??.5))*.08;
  for(const [key,x,align]of [['shark',40,'left'],['orca',1040,'right']]){
   const team=s.teams[key],badge=align==='left'?x:x-48;r.box(badge,y+12,48,44,14,team.color);r.text(team.command,badge+24,y+35,30,'#06202e','center',900);
   const tx=align==='left'?x+62:x-62;r.text(team.name,tx,y+23,19,team.color,align,900);r.stroked(compact(s.teamScore[key]),tx,y+46,27,'#fff',align);
  }
  const split=40+1000*r.shownShare,barY=y+64;
  c.save();c.beginPath();c.roundRect(40,barY,1000,14,7);c.clip();c.fillStyle=s.teams.shark.color;c.fillRect(40,barY,split-40,14);c.fillStyle=s.teams.orca.color;c.fillRect(split,barY,1040-split,14);
  // The white line along each side is its charge toward the team ultimate.
  for(const [key,x,w]of [['shark',40,split-40],['orca',split,1040-split]]){const energy=clamp(s.teamEnergy[key]/s.settings.teamGoal,0,1);c.fillStyle='#ffffffcc';c.fillRect(key==='shark'?x:x+w*(1-energy),barY+10,w*energy,4);}
  c.restore();c.fillStyle='#fff';c.fillRect(split-2,barY-3,4,20);
 }else{r.text(`VÒNG ${s.round}`,48,y+34,24,'#bdf7e6','left',900);r.text(`${s.players.length} CÁ`,1032,y+34,24,'#bdf7e6','right',900);}
 const act=s.act,hot=act.key==='final'||act.key==='boss';
 r.text(`HỒI ${act.index+1}/4 · ${act.name}`,540,y+91,17,hot?'#ffab8a':'#9ff5d6','center',900);
 const progress=clamp(1-s.remaining/s.settings.roundSeconds,0,1);
 for(const [x,w]of [[40,370],[670,370]]){r.box(x,y+89,w,5,3,'#244856');r.box(x,y+89,Math.max(2,w*progress),5,3,hot?'#ff7a66':'#7ef2c2');}
}

// Ranking in one slim row, with the room's next like goal beside it.
export function drawStrip(r,s,t){
 const c=r.ctx,{y,h}=r.layout.strip,top=s.leaderboard.slice(0,3),mid=y+h/2;
 r.box(20,y,612,h,20,'#031f30e0','#ffd77a44');
 if(!top.length)r.text('♛ Ai sẽ là Vua đại dương?',326,mid,24,'#ffe1a2','center',800);
 top.forEach((p,i)=>{const x=30+i*200,medal=['#ffd15c','#d6e2ea','#d99a63'][i];r.stroked(i?String(i+1):'♛',x+9,mid,i?22:28,medal);r.assets.avatar(c,p,x+44,mid,22,p.team?s.teams[p.team].color:medal);r.text(r.fit(p.name,122,20),x+72,mid-13,20,'#fff','left',800);r.text(compact(p.score),x+72,mid+15,20,'#ffd77a','left',900);});
 // Several goals take turns; without any, the built-in food rain is shown.
 const goals=s.roomGoals??[],raining=s.rainUntil>s.time;
 const goal=goals.length?goals[Math.floor((t??0)/4)%goals.length]:{goal:s.settings.likeGoal,count:raining?s.settings.likeGoal:s.likes,label:'Mưa mồi'};
 const ratio=clamp(goal.count/goal.goal,0,1);
 r.box(642,y,418,h,20,'#201433ee','#ff8fb0aa');
 r.text(`♥ CẢ PHÒNG ${goal.count}/${goal.goal}`,658,y+21,21,'#ffd1df','left',900);
 r.text(r.fit(`→ ${goal.label}`,160,21),1044,y+21,21,'#ffe49a','right',900);
 r.box(658,y+40,386,13,7,'#3a4150');r.box(658,y+40,Math.max(2,386*ratio),13,7,ratio>=1?'#ffd15c':'#ff6f9c');
}

// The viewer guide: free powers on top, gift powers below, each as its own card.
const FREE_COLOR={like:'#ff8fb4',chat:'#8fe8ff',share:'#9ff5b0',follow:'#ffd76a'};
const trigger=g=>g.source==='like'?`♥ Mỗi ${g.goal} tim`:g.source==='chat'?`Gõ “${g.name}”`:g.source==='share'?'↗ Chia sẻ':'+ Follow';
const BASIC_FREE=[{source:'chat',name:'danh',label:'Đánh boss'},{source:'chat',name:'luot',label:'Né đòn'},{source:'like',goal:1,label:'Tăng tốc'},{source:'share',label:'Khiên'}];
// Text shrinks to fit its card instead of being cut off.
function fitted(r,text,x,y,room,size,color,align='center'){
 const c=r.ctx;c.font=`900 ${size}px ${FONT}`;while(size>14&&c.measureText(text).width>room)c.font=`900 ${--size}px ${FONT}`;r.text(r.fit(text,room,size),x,y,size,color,align,900);
}
// Every rule stays on screen. Only a list too long for one row takes turns.
const PER_ROW=7;
function page(list,t){const pages=Math.max(1,Math.ceil(list.length/PER_ROW)),i=Math.floor(t/6)%pages;return list.slice(i*PER_ROW,i*PER_ROW+PER_ROW);}
export function drawGuide(r,s,t){
 const {y,h}=r.layout.guide;if(!h)return;const c=r.ctx,rules=s.guide??[];
 const order={like:0,chat:1,share:2,follow:3};
 const free=rules.filter(g=>g.source!=='gift').sort((a,b)=>order[a.source]-order[b.source]||(a.goal??0)-(b.goal??0));
 const gifts=rules.filter(g=>g.source==='gift').sort((a,b)=>a.coins-b.coins);
 r.box(20,y,1040,h,20,'#04182ae6','#ffffff22');
 const row=(list,top,height,draw)=>{const shown=page(list,t),w=(1020-(shown.length-1)*6)/Math.max(1,shown.length);shown.forEach((g,i)=>draw(g,30+i*(w+6),top,w,height));};
 row(free.length?free:BASIC_FREE,y+8,58,(g,x,top,w,height)=>{const color=FREE_COLOR[g.source];r.box(x,top,w,height,13,color+'26',color);fitted(r,trigger(g),x+w/2,top+19,w-10,21,color);fitted(r,g.label,x+w/2,top+43,w-10,20,'#fff');});
 if(gifts.length)row(gifts,y+72,66,(g,x,top,w,height)=>{
  r.box(x,top,w,height,13,'#3a2352f2','#ffcf5f');
  if(!r.assets.remote(c,g.picture,x+29,top+height/2,46))r.assets.draw(c,'items','coin',x+29,top+height/2,34);
  fitted(r,`${g.coins} XU`,x+56,top+21,w-62,21,'#ffd76a','left');fitted(r,g.label,x+56,top+47,w-62,21,'#fff','left');
 });
 else r.text('Tặng quà để hóa khổng lồ và gọi hộ vệ',540,y+105,23,'#ffd76a','center',900);
 fitted(r,'Gõ 1 / 2 chọn phe  •  “danh” đánh boss  •  “luot” né đòn  •  “doi” đổi nón  •  “vet” đổi vệt',540,y+h-17,1010,20,'#bfffea');
}

// The biggest gifts never wait behind smaller notices.
const SPECTACLE=new Set(['dragon','poseidon','seagod']);
const rank=q=>SPECTACLE.has(q.action)?7:PRIORITY[q.kind]??0;
// A tip is a small speech bubble that gives way to any real news.
const isTip=q=>q?.kind==='tip';
export class Banners {
 constructor(){this.queue=[];this.current=null;this.seen=0;this.primed=false;}
 consume(s,r){
  const fresh=s.cues.filter(q=>q.id>this.seen);if(s.cues.length)this.seen=Math.max(this.seen,...s.cues.map(q=>q.id));
  if(!this.primed){this.primed=true;return;}
  for(const q of fresh){
   // A packed room triggers these constantly; they would cover the sea.
   if(crowdLevel(s.players.length)===2&&(q.kind==='combo'||q.kind==='evolve'||q.kind==='vip'))continue;
   if(q.kind==='quiz'||q.kind==='quizEnd'){r.audio.cue(q,s);continue;}
   if(q.kind==='victory'){this.queue=[];this.current=null;r.audio.cue(q,s);continue;}
   if(q.kind==='bossDown'){r.fx.shake(.8);r.fx.flashScreen('#fff2c0',.5,.55);r.fx.punch(q.x,q.y,1.2,2);r.fx.burst(q.x,q.y,40,{group:'items',name:'coin',speed:520,size:40,g:420,life:2});r.fx.burst(q.x,q.y,16,{group:'items',name:'diamond',speed:420,size:36,g:350,life:2});for(let i=0;i<6;i++)r.fx.sprite('fx','explosion',q.x+(Math.random()-.5)*360,q.y+(Math.random()-.5)*300,240,{animate:true,life:.6,delay:i*.18});}
   this.queue.push({...q,queued:performance.now()});
  }
  this.queue.sort((a,b)=>rank(b)-rank(a)||a.id-b.id);if(this.queue.length>6)this.queue.length=6;
 }
 draw(r,s,t){
  const now=performance.now();
  if(this.current&&(now-this.current.shown)/1000>this.current.duration)this.current=null;
  this.queue=this.queue.filter(q=>now-q.queued<9000);
  // Boss arrivals and huge gifts cut in front of smaller notices.
  const next=this.queue[0];
  if(next&&(!this.current||(isTip(this.current)&&!isTip(next))||(SPECTACLE.has(next.action)&&!SPECTACLE.has(this.current.action))||((PRIORITY[next.kind]??0)>=5&&(PRIORITY[this.current.kind]??0)<3))){this.current={...this.queue.shift(),shown:now};r.audio.cue(this.current,s);}
  const q=this.current;if(!q||s.phase==='results')return;
  const age=(now-q.shown)/1000,left=q.duration-age,enter=1-(1-clamp(age*3.5,0,1))**3,fade=clamp(left*3,0,1),c=r.ctx;
  c.save();c.globalAlpha=fade;
  if(isTip(q)){this.tip(r,q,enter);c.restore();return;}
  if(q.kind==='gift'&&q.tier>=5)this.mega(r,q,age,enter,t);
  else if(q.kind==='gift')this.gift(r,q,enter,t);
  else if(q.kind==='bossIntro')this.warning(r,q,age,enter,t);
  else if(q.kind==='bossDown')this.victory(r,q,enter);
  else{
   const y=r.layout.arena.top+170,color=q.color??(q.key==='final'?'#ff6b7d':q.key==='boss'?'#ff9a6b':'#8cffd9');
   c.translate((1-enter)*-900,0);
   const g=c.createLinearGradient(0,0,1080,0);g.addColorStop(0,'#04182600');g.addColorStop(.18,'#041826ee');g.addColorStop(.82,'#041826ee');g.addColorStop(1,'#04182600');c.fillStyle=g;c.fillRect(0,y-70,1080,140);c.fillStyle=color;c.fillRect(120,y-72,840,5);c.fillRect(120,y+67,840,5);
   const withFace=!!q.name;if(withFace)r.assets.avatar(c,q,150,y,50,color);
   if(q.species!==undefined)r.assets.portrait(c,q.species,930,y,150,t);
   r.stroked(q.title,540,y-19,q.title.length>24?40:50,color);
   r.stroked(q.hint??(q.kind==='evolve'?`${q.name} đã tiến hóa!`:q.name??''),540,y+33,27,'#fff');
  }
  c.restore();
 }
 // The same words the MC is saying, for viewers watching without sound.
 tip(r,q,enter){
  const takes=r.audio.lines?.[q.key];if(!takes)return;const words=takes[(q.n??0)%takes.length].text,c=r.ctx,y=r.layout.arena.top+78+(1-enter)*-40;
  let size=36;c.font=`900 ${size}px ${FONT}`;while(size>24&&c.measureText(`🎤 ${words}`).width>960)c.font=`900 ${--size}px ${FONT}`;
  r.pill(`🎤 ${words}`,540,y,size,'#20180a','#fff0a8f5','#ffb703');
 }
 gift(r,q,enter,t){
  const c=r.ctx,y=r.layout.arena.top+190,color=q.tier===4?'#ff9a4d':'#b98cff';
  c.translate((1-enter)*1100,0);
  const g=c.createLinearGradient(60,0,1020,0);g.addColorStop(0,'#2a0f45f5');g.addColorStop(.6,color+'dd');g.addColorStop(1,'#2a0f45f5');r.box(60,y-105,960,210,40,g,'#ffe9a8');
  r.assets.drawGlow(c,'#ffe9a8',190,y,170,170,.8);r.assets.avatar(c,q,190,y,82,'#ffe9a8');
  r.stroked(r.fit(q.name,470,44),310,y-52,44,'#fff','left');r.stroked(`tặng ${r.fit(q.giftName,250,28)} · ${number(q.coins)} xu`,310,y-2,28,'#ffe9a8','left');r.stroked(q.title,310,y+52,48,'#fff','left');
  if(!r.assets.remote(c,q.picture,915,y+Math.sin(t*6)*8,170))r.assets.portrait(c,q.species,915,y+Math.sin(t*6)*8,170,t);
 }
 mega(r,q,age,enter,t){
  const c=r.ctx,mid=r.layout.middle;c.fillStyle=`rgba(8,0,20,${.72*enter})`;c.fillRect(0,0,1080,1920);
  c.save();c.translate(540,mid-120);c.rotate(t*.35);for(let i=0;i<16;i++){c.rotate(TAU/16);c.beginPath();c.moveTo(0,0);c.lineTo(-90,1300);c.lineTo(90,1300);c.fillStyle=i%2?'#ffb0302a':'#ff3d6e2a';c.fill();}c.restore();
  if(q.action==='dragon')drawDragon(c,-300+age*360,mid+370,t,1.5);
  else{
   r.assets.fish(c,13,-500+age*430,mid+360,q.action==='seagod'?900:620,1,t,{anim:age>1.6?'eat':null,progress:((age-1.6)*1.4)%1,speed:16});
   if(q.action==='poseidon'||q.action==='seagod'){drawTrident(c,150,mid+90,q.action==='seagod'?520:380,t);drawTrident(c,930,mid+90,q.action==='seagod'?520:380,t+1.4);}
   if(q.action==='seagod')drawDragon(c,1400-age*380,mid-520,t,1.1);
  }
  const pop=enter*(1+Math.max(0,.4-age)*.5);
  r.assets.drawGlow(c,'#ffd15c',540,mid-220,330*pop,330*pop);r.assets.avatar(c,q,540,mid-220,145*pop,'#ffd15c');
  r.stroked(r.fit(q.name,900,60),540,mid-5,60,'#fff');r.stroked(`${r.fit(q.giftName,400,34)} · ${number(q.coins)} XU`,540,mid+60,34,'#ffe08a');
  r.stroked(r.fit(q.title,980,82),540,mid+150,82+Math.sin(t*12)*4,'#ff6b7d');r.assets.remote(c,q.picture,870,mid-220+Math.sin(t*5)*10,150);
 }
 warning(r,q,age,enter,t){
  const c=r.ctx,pulse=.5+.5*Math.sin(t*11),mid=r.layout.middle;
  const g=c.createRadialGradient(540,mid,300,540,mid,1100);g.addColorStop(0,'rgba(60,0,10,0)');g.addColorStop(1,`rgba(220,10,40,${.35+.4*pulse})`);c.fillStyle=g;c.fillRect(0,0,1080,1920);
  for(const [y,dir]of [[mid-165,1],[mid+120,-1]]){c.fillStyle='#d3172fee';c.fillRect(0,y,1080,52);c.save();c.beginPath();c.rect(0,y,1080,52);c.clip();c.font=`900 30px ${FONT}`;c.fillStyle='#fff';c.textBaseline='middle';const line='⚠ CẢNH BÁO BOSS   ';const w=c.measureText(line).width;for(let x=-w+((t*180*dir)%w);x<1100;x+=w)c.fillText(line,x,y+27);c.restore();}
  r.stroked(q.title.toUpperCase(),540,mid-35,Math.min(76,1500/q.title.length)*(1+(1-enter)),q.color);r.stroked(q.hint,540,mid+45,34,'#fff');
 }
 victory(r,q,enter){
  const c=r.ctx,y=r.layout.arena.top+70;c.translate(0,(1-enter)*-700);
  r.box(90,y,900,440,36,'#190f30f2','#ffd15c');r.stroked(q.title,540,y+60,42,'#ffd15c');r.text(`${q.participants} người góp sức`,540,y+112,24,'#d9c9ec','center',600);
  q.top?.forEach((p,i)=>{const x=[540,270,810][i],top=y+(i?240:215),radius=i?58:74,medal=['#ffd15c','#d6e2ea','#d99a63'][i];r.assets.drawGlow(c,medal,x,top,radius*1.8);r.assets.avatar(c,p,x,top,radius,medal);r.stroked(['MVP','2','3'][i],x,top-radius-6,28,medal);r.stroked(r.fit(p.name,240,27),x,top+radius+30,27,'#fff');r.text(`${number(p.damage)} sát thương`,x,top+radius+66,22,'#ffb4a0','center',700);});
 }
}

export function drawCountdown(r,s){
 if(s.phase!=='playing'||s.remaining>9||s.remaining<=0)return;const n=Math.ceil(s.remaining),k=n-s.remaining,c=r.ctx;
 c.save();c.globalAlpha=.9*(1-k*.6);r.assets.draw(c,'ui',`number-${n}`,540,r.layout.middle,260*(1.35-k*.35));c.restore();
}

export function drawResults(r,s,t){
 const c=r.ctx,{top,bottom}=r.layout;
 c.fillStyle='#00111fc8';c.fillRect(0,top,1080,bottom-top);
 // The results sheet is laid out on y 215–1715 and shrunk to fit above the comments.
 const k=Math.min(1,(bottom-top)/1500);
 c.save();c.beginPath();c.rect(0,top,1080,bottom-top);c.clip();c.translate(540*(1-k),top+(bottom-top-1500*k)/2-215*k);c.scale(k,k);
 resultsSheet(r,s,t);c.restore();
}
function resultsSheet(r,s,t){
 const c=r.ctx,A=r.assets,age=18-s.remaining,sum=s.summary,winner=sum?.winner;
 c.save();c.translate(540,540);c.rotate(t*.15);for(let i=0;i<14;i++){c.rotate(TAU/14);c.beginPath();c.moveTo(0,0);c.lineTo(-60,800);c.lineTo(60,800);c.fillStyle='#ffd15c12';c.fill();}c.restore();
 drawTrophy(c,540,345,230*Math.min(1,.5+age*1.2),t);
 if(s.settings.teamMode&&sum){const team=winner&&s.teams[winner];r.stroked(team?`PHE ${team.name} CHIẾN THẮNG!`:'HAI PHE HÒA NHAU!',540,505,54,team?team.color:'#fff');r.text(`${s.teams.shark.name} ${number(sum.teams.shark)}   ·   ${s.teams.orca.name} ${number(sum.teams.orca)}`,540,560,26,'#cde8ee','center',700);}
 else r.stroked(`VINH DANH VÒNG ${s.round}`,540,525,52,'#fff5d7');
 const spots=[{x:540,y:790,h:210,r:96,color:'#ffd15c'},{x:225,y:855,h:145,r:72,color:'#d6e2ea'},{x:855,y:880,h:120,r:68,color:'#d99a63'}];
 [1,2,0].forEach((i,order)=>{const p=s.results[i],q=spots[i];if(!p||age<order*.8)return;const rise=1-(1-clamp((age-order*.8)*2,0,1))**3;
  c.save();c.translate(0,(1-rise)*200);c.globalAlpha=rise;
  r.box(q.x-145,q.y+q.r+90,290,q.h,18,q.color+'33',q.color);r.stroked(String(i+1),q.x,q.y+q.r+90+q.h/2,64,q.color);
  A.drawGlow(c,q.color,q.x,q.y,q.r*1.9);A.avatar(c,p,q.x,q.y,q.r,q.color);A.portrait(c,p.species,q.x+q.r*.8,q.y+q.r*.7,q.r*1.5,t);
  const hat=s.players.find(o=>o.id===p.id)?.wear?.hat;if(hat)drawHat(c,hat,q.x-q.r*.55,q.y-q.r*.72,q.r*1.1,1,t);
  if(!i)r.stroked('♛',q.x,q.y-q.r-25,66,'#ffd15c');
  r.stroked(r.fit(p.name,270,30),q.x,q.y+q.r+30,30,'#fff');r.text(`${number(p.score)} điểm`,q.x,q.y+q.r+66,23,'#ffe6a8','center',800);c.restore();});
 if(!s.results.length)r.text('Chưa có người chơi',540,800,32,'#aecbd4','center');
 // Interaction awards come first: free viewers get their own spotlight.
 const awards=[['♥ VUA THẢ TIM','tapper',v=>`${number(v)} tim`,'#ff8fb4'],['💬 NHIỆT TÌNH NHẤT','cheerer',v=>`${number(v)} lượt`,'#8fe8ff'],['SÁT THỦ','hunter',v=>`${v} mạng`,'#ff8f6b'],['DIỆT BOSS','slayer',v=>`${number(v)} ST`,'#b98cff'],['ĐẠI GIA','gifter',v=>`${number(v)} xu`,'#ffd15c']];
 awards.forEach(([label,key,format,color],i)=>{const p=sum?.awards[key],top=i<2?1232:1372,w=i<2?466:304,x=i<2?62+i*490:62+(i-2)*326;if(age<2.6+i*.3)return;r.box(x,top,w,128,22,'#0a2c40f2',color);r.text(label,x+w/2,top+26,23,color,'center',900);if(p){A.avatar(c,p,x+56,top+82,34,color);r.text(r.fit(p.name,w-120,23),x+102,top+68,23,'#fff','left',800);r.text(format(p.value),x+102,top+102,22,'#ffe6a8','left',700);}else r.text('—',x+w/2,top+82,30,'#7898a4','center');});
 const daily=sum?.daily;
 if(daily&&age>4){c.save();c.translate(0,76);[['👑 VUA BIỂN HÔM NAY',daily.kings,'điểm',62],['💎 ĐẠI GIA HÔM NAY',daily.gifters,'xu',553]].forEach(([title,list,unit,x])=>{r.box(x,1438,465,200,22,'#201433ee','#ffd15c66');r.text(title,x+232,1468,23,'#ffd76a','center',900);if(!list.length)r.text('Chờ người đầu tiên!',x+232,1545,22,'#b6a6cc','center');list.forEach((p,i)=>{const y=1515+i*44;A.avatar(c,p,x+40,y,18,'#ffd15c');r.text(r.fit(p.name,220,22),x+72,y,22,'#fff','left',700);r.text(`${compact(p.value)} ${unit}`,x+444,y,21,'#ffe6a8','right',800);});});c.restore();}
 r.stroked(`Vòng mới sau ${Math.ceil(s.remaining)} giây · Gõ “doi” đổi nón · “vet” đổi vệt bơi`,540,1742,28,'#bfffea');
}
