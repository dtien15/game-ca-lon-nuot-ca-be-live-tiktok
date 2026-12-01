import {placeLabels} from './labels.js';
import {drawHat,drawTrail,trailKey,drawBiteWarnings,drawHuntMark,drawSnow,drawQuiz} from './draw-extras.js';
import {Assets,TAU,clamp,FONT} from './assets.js';
import {Effects} from './fx.js';
import {Sound} from './audio.js';
import {LEVELS,crowdLevel,spotlight} from './clarity.js';
import {drawBossWorld,drawBossAttacks,drawBossDarkness,drawBossHUD} from './draw-boss.js';
import {clock,Banners,drawHeader,drawStrip,drawGuide,drawCountdown,drawResults} from './hud.js';
import {layoutFor,WORLD_OFFSET} from './layout.js';
export {clock};
const ACT_BG={feed:['big-ridge','star-fish'],storm:['sunken-treasure','lost-city'],boss:['deep-sea','shipwreck'],final:['pottery-cave','deep-sea']};
const ACT_TINT={feed:'rgba(0,60,80,0)',storm:'rgba(10,25,80,.18)',boss:'rgba(45,0,55,.28)',final:'rgba(90,5,20,.24)'};

export class OceanRenderer {
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.assets=new Assets();this.audio=new Sound(this.assets);this.fx=new Effects(this.assets);this.banners=new Banners();this.state=null;this.layout=layoutFor();this.catalog=null;this.connected=false;this.lastReceived=0;this.lastFrame=0;this.anim=new Map();this.bg={slug:null,previous:null,since:0};this.bubbles=Array.from({length:42},(_,i)=>({x:(i*317)%1080,y:(i*151)%1920,s:6+i%5*5,speed:22+i%23*2}));}
 async load(){this.catalog=await this.assets.load();this.audio.loadLines();this.audio.load();return this.catalog;}
 update(state){
  this.previous=this.state;this.state=state;this.lastReceived=performance.now();this.connected=true;
  if(!this.catalog)return;
  this.audio.sync(state);this.fx.consume(state,this.audio,this.focusId);this.banners.consume(state,this);
 }
 enableSound(){return this.audio.toggle();}
 start(){let last=performance.now();const frame=now=>{const dt=Math.min(.1,(now-last)/1000);last=now;// Schedule first: one bad frame must never freeze the broadcast.
 requestAnimationFrame(frame);if(!this.catalog)return;try{if(!this.state?.paused)this.fx.update(dt);this.draw(now/1000);}catch(error){this.ctx.reset?.();if(now-(this.lastError??0)>3000){this.lastError=now;console.error('Lỗi vẽ khung hình:',error);}}};requestAnimationFrame(frame);}
 box(x,y,w,h,r=20,fill='#052637cc',stroke){const c=this.ctx;c.beginPath();c.roundRect(x,y,w,h,Math.min(r,w/2,h/2));if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=2;c.stroke();}}
 text(t,x,y,size=24,color='#e9f8f6',align='left',weight=500){const c=this.ctx;c.font=`${weight} ${size}px ${FONT}`;c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(String(t),x,y);}
 stroked(t,x,y,size,color='#fff',align='center',weight=900){const c=this.ctx;c.font=`${weight} ${size}px ${FONT}`;c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';c.lineWidth=Math.max(3,size*.16);c.strokeStyle='#031722d0';c.strokeText(String(t),x,y);c.fillStyle=color;c.fillText(String(t),x,y);}
 pill(t,x,y,size,color,fill,stroke){const c=this.ctx;c.font=`900 ${size}px ${FONT}`;const w=c.measureText(t).width+36;this.box(x-w/2,y-size*.85,w,size*1.7,size,fill,stroke);this.text(t,x,y,size,color,'center',900);}
 fit(t,maxWidth,size){const c=this.ctx;c.font=`800 ${size}px ${FONT}`;let s=[...String(t)];if(c.measureText(String(t)).width<=maxWidth)return String(t);while(s.length>1&&c.measureText(s.join('')+'…').width>maxWidth)s.pop();return s.join('')+'…';}
 background(s,t){
  const c=this.ctx,chosen=s?.settings.background??'auto',act=s?.act.key??'feed';
  const slug=chosen==='auto'?ACT_BG[act][(s?.round??1)%2]:chosen;
  if(slug!==this.bg.slug)this.bg={slug,previous:this.bg.slug,since:t};
  const paint=(name,alpha)=>{
   const url=name==='shipwreck'?this.assets.meta('ui','shipwreck')?.file:this.catalog.backgrounds.find(b=>b.slug===name)?.file,im=url&&this.assets.images.get(url);if(!im)return;
   const scale=Math.max(1160/im.width,1960/im.height),w=im.width*scale,h=im.height*scale;c.globalAlpha=alpha;c.drawImage(im,(1080-w)/2+Math.sin(t*.045)*(w-1080)*.35,-20+Math.sin(t*.07)*14,w,h);c.globalAlpha=1;
  };
  c.fillStyle='#062a45';c.fillRect(0,0,1080,1920);
  const mix=clamp((t-this.bg.since)/1.6,0,1);if(mix<1&&this.bg.previous)paint(this.bg.previous,1);paint(this.bg.slug,this.bg.previous?mix:1);
  c.fillStyle=ACT_TINT[act];c.fillRect(0,0,1080,1920);
  c.save();c.globalCompositeOperation='lighter';for(let i=0;i<5;i++){const top=170+i*190+Math.sin(t*.35+i*2)*60,sway=Math.sin(t*.22+i)*90;const g=c.createLinearGradient(0,0,0,1300);g.addColorStop(0,act==='boss'||act==='final'?'rgba(255,110,150,.055)':'rgba(170,255,255,.085)');g.addColorStop(1,'rgba(170,255,255,0)');c.fillStyle=g;c.beginPath();c.moveTo(top,0);c.lineTo(top+55,0);c.lineTo(top+sway+210,1350);c.lineTo(top+sway-40,1350);c.fill();}c.restore();
  for(const b of this.bubbles){const y=1940-((b.y+t*b.speed)%1960);this.assets.draw(c,'fx','bubble',b.x+Math.sin(t*.8+b.y)*18,y,b.s,{alpha:.4});}
 }
 scenery(t,s){
  // Foreground rocks and plants from the current background sway along the sea floor.
  const slug=this.bg.slug,list=this.assets.extra.props[slug]??this.assets.extra.props['big-ridge'],c=this.ctx;if(!list?.length)return;
  const spots=[[0,1,1.15],[1080,0,1.1],[210,2,.75],[880,3,.8],[545,1,.5]];
  for(const [x,i,k]of spots){const prop=list[i%list.length],im=this.assets.images.get(prop.file);if(!im)continue;const w=Math.min(340,prop.width*1.15)*k,h=w*prop.height/prop.width,plant=prop.height>prop.width*.75;c.save();c.translate(x,1926);if(plant)c.transform(1,0,Math.sin(t*1.1+x)*.07,1,0,0);if(x>540)c.scale(-1,1);c.globalAlpha=.92;c.drawImage(im,x===0?-w*.15:x===1080?-w*.15:-w/2,-h,w,h);c.restore();}
 }
 draw(t){
  const c=this.ctx,s=this.state,L=this.layout=layoutFor(s?.settings);c.clearRect(0,0,1080,1920);this.background(s,t);
  if(s){
   this.scenery(t,s);
   // Fish use the whole screen below the avatar bar, including behind the comments.
   c.save();c.beginPath();c.rect(0,L.header.y,1080,1920-L.header.y);c.clip();c.translate(0,WORLD_OFFSET);this.fx.camera(c,t);
   this.world(s,t);c.restore();
   if(s.season==='noel')drawSnow(c,t);
   this.ink(s,t);
   this.fx.drawFlash(c);
  }
  if(s?.phase!=='results')drawHeader(this,s,t);else this.fx.clear();
  if(s){
   if(s.phase==='playing'){drawBossHUD(this,s);this.status(s,t);drawStrip(this,s,t);drawGuide(this,s,t);drawCountdown(this,s);}
   if(s.phase==='results')drawResults(this,s,t);
   this.banners.draw(this,s,t);
   drawQuiz(this,s,t);
  }
  const mid=L.middle;
  if(s&&!s.players.length){this.box(110,mid-165,860,330,36,'#042536e6','#88f7dc88');this.assets.portrait(c,8,540,mid-80,190,t);this.stroked('BẮT ĐẦU TỪ MỘT CHÚ CÁ NHỎ',540,mid+30,42,'#e5fff7');this.text('Comment 1 (Phe Cá Mập) hoặc 2 (Phe Cá Voi)',540,mid+95,29,'#bfe3ea','center',700);}
  if(s?.paused){this.box(220,mid-85,640,170,28,'#031a29f2','#84d1d455');this.text('Ⅱ  TẠM DỪNG',540,mid-23,45,'#e3fff5','center',800);this.text('Tương tác tạm ngừng nhận EXP',540,mid+31,22,'#8fafbf','center');}
  if(!this.connected||performance.now()-this.lastReceived>4000){this.box(160,L.arena.top+70,760,66,14,'#642e37f2');this.text('MẤT KẾT NỐI MÁY CHỦ · ĐANG THỬ LẠI',540,L.arena.top+103,21,'#ffd4d4','center',700);}
 }
 status(s,t){
  // Only news worth acting on; the header already shows the current act.
  if(s.boss||this.banners.current)return;
  let message,color;
  if(s.hazard){message=`⚠ ${s.hazard.name} · ${s.hazard.hint} · ${Math.max(0,Math.ceil(s.hazard.until-s.time))}s`;color=s.hazard.color;}
  else if(s.tide){message=`🌊 THỦY TRIỀU ĐỎ · PHE ${s.teams[s.tide.team].name} ĐIỂM ×2 · ${Math.max(0,Math.ceil(s.tide.until-s.time))}s`;color='#ff8a8a';}
  else if(s.act.key==='final'){message='QUYẾT CHIẾN · ĐIỂM ×2 · BIỂN THU HẸP';color='#ff9d8a';}
  else return;
  this.pill(message,540,this.layout.arena.top+22,21,color,'#042233d8');
 }
 ink(s,t){
  if(s.hazard?.key!=='ink'||s.phase!=='playing')return;const c=this.ctx,h=s.hazard,alpha=clamp(Math.min(s.time-h.startedAt,h.until-s.time),0,1);
  for(let i=0;i<9;i++){const x=(i*397)%1000+40+Math.sin(t*.5+i)*70,y=380+(i*233)%950+Math.cos(t*.4+i*2)*50,r=170+(i%3)*60;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(3,2,14,${.9*alpha})`);g.addColorStop(.6,`rgba(8,5,26,${.65*alpha})`);g.addColorStop(1,'rgba(8,5,26,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();}
 }
 world(s,t){
  const c=this.ctx,A=this.assets,raining=s.rainUntil>s.time,bounds=s.bounds;
  if(s.act.key==='final'&&s.phase==='playing'){c.save();c.beginPath();c.rect(-300,-400,1700,2500);c.roundRect(bounds.left-30,bounds.top-30,bounds.right-bounds.left+60,bounds.bottom-bounds.top+60,60);c.fillStyle='rgba(40,0,16,.55)';c.fill('evenodd');c.beginPath();c.roundRect(bounds.left-30,bounds.top-30,bounds.right-bounds.left+60,bounds.bottom-bounds.top+60,60);c.strokeStyle=`rgba(255,90,110,${.55+.35*Math.sin(t*5)})`;c.lineWidth=7;c.setLineDash([26,16]);c.lineDashOffset=-t*40;c.stroke();c.restore();}
  const level=crowdLevel(s.players.length),detail=LEVELS[level],spot=spotlight(s,this.focusId);
  for(const f of s.food){const pulse=1+Math.sin(t*4+f.id)*.18;if(level<2)A.drawGlow(c,raining?'#ffd75a':'#8cffc8',f.x,f.y,(raining?18:12)*pulse);c.beginPath();c.arc(f.x,f.y,raining?5.5:3.6,0,TAU);c.fillStyle=raining?'#fff2b8':'#dcffe9';c.fill();}
  const blend=s.paused?1:clamp((performance.now()-this.lastReceived)/100,0,1);
  for(const [i,f]of (s.shoal??[]).entries())if(level<2||i%2===0)A.fish(c,8,f.x,f.y+Math.sin(t*3+f.phase)*3,level?32:40,f.dir,s.time+f.phase,{alpha:level?.5:.75});
  this.hazards(s,t);this.pickups(s,t);
  drawBossAttacks(this,s,t);
  const previous=new Map((this.previous?.players??[]).map(p=>[p.id,p])),bodies=[],alive=s.players.filter(p=>p.deadUntil<=s.time);
  const lerp=(old,now,jump=190)=>old&&Math.hypot(old.x-now.x,old.y-now.y)<jump?{x:old.x+(now.x-old.x)*blend,y:old.y+(now.y-old.y)*blend}:{x:now.x,y:now.y};
  drawBossWorld(this,s,t);
  const leader=s.leaderboard[0]?.id;
  // In a busy room spotlight fish are drawn last, full size and fully decorated.
  const star=p=>!level||spot.has(p.id);
  for(const p of alive.sort((a,b)=>star(a)-star(b)||a.radius-b.radius)){
   const lit=star(p),old=previous.get(p.id),{x,y}=lerp(old&&!old.deadUntil?old:null,p),r=p.radius*(lit?1:detail.fish);
   let a=this.anim.get(p.id);if(!a){a={dir:p.dir,turnAt:-9,bite:p.biteUntil,biteAt:-9,seen:t};this.anim.set(p.id,a);}a.seen=t;
   if(p.dir!==a.dir){a.dir=p.dir;a.turnAt=t;}if(p.biteUntil>a.bite+.01){a.biteAt=t;}a.bite=p.biteUntil;
   const team=p.team&&s.teams[p.team],mega=p.megaForm,giant=p.giantForm,protectedNow=p.shieldUntil>s.time,guarded=p.guardUntil>s.time,fast=p.dashUntil>s.time||p.boostUntil>s.time;
   if(team&&lit)A.drawGlow(c,team.color,x,y+r*.15,r*1.55,r*1.15,.55);
   // Ordinary fish in a busy room show their side with a flat marker instead of a glow.
   else if(team){c.beginPath();c.ellipse(x,y+r*.66,r*.9,r*.28,0,0,TAU);c.fillStyle=team.color+'66';c.fill();c.strokeStyle=team.color;c.lineWidth=2.5;c.stroke();}
   if(mega||giant)A.drawGlow(c,mega?'#ff3d6e':'#ffd15c',x,y,r*2.2,r*1.8,.7+Math.sin(t*8)*.25);
   else if(p.rank>=2&&lit)A.drawGlow(c,p.titleColor,x,y,r*1.9,r*1.5,.35+Math.sin(t*3+r)*.15);
   if(p.id===this.focusId){c.save();c.setLineDash([10,7]);c.lineDashOffset=-t*30;c.beginPath();c.ellipse(x,y,r*1.75,r*1.35,0,0,TAU);c.strokeStyle='#fff2aa';c.lineWidth=4;c.stroke();c.restore();}
   if(lit&&fast&&p.stunUntil<=s.time){for(let j=1;j<=3;j++)A.draw(c,'fx','bubble',x-p.dir*(r*1.1+j*18),y+Math.sin(t*14+j*2+r)*10,20-j*3,{alpha:.65});if(p.dashUntil>s.time)for(let j=2;j>=1;j--)A.fish(c,p.species,x-p.dir*j*22,y,r*2.7,p.dir,s.time,{alpha:.14*(3-j)});}
   if((lit||level<2)&&trailKey(p))drawTrail(c,trailKey(p),x,y,r,p.dir,t,p.born);
   const species=mega?13:p.species,width=mega?r*3.2:r*2.75;
   let anim=null,progress=0;
   if(t-a.biteAt<.45){anim='eat';progress=(t-a.biteAt)/.45;}else if(t-a.turnAt<.28){anim='turn';progress=1-(t-a.turnAt)/.28;}else if(species===12&&p.intent==='flee'){anim='puff';progress=.99;}
   const chomp=anim==='eat'?Math.sin(progress*Math.PI):0;
   const h=A.fish(c,species,x,y,width*(1+chomp*.16),p.dir,s.time,{anim,progress,squash:1-chomp*.06,speed:fast?18:10,tilt:clamp(p.vy/420,-.22,.22),alpha:(lit?1:detail.alpha)*(p.stunUntil>s.time?.75:1)})||r;
   // Looks sit on the head; busy rooms keep them on the spotlight fish.
   if((lit||level<2)&&p.wear?.hat&&!mega)drawHat(c,p.wear.hat,x+p.dir*r*.45,y-h*.34,r*1.15,p.dir,t);
   if(s.hunt?.id===p.id)drawHuntMark(this,s,x,y,r,t);
   if((protectedNow||guarded)&&!lit){if(level===1){c.beginPath();c.ellipse(x,y,r*1.35,r*1.05,0,0,TAU);c.strokeStyle=guarded?'#ffe08a55':'#a8fff044';c.lineWidth=2;c.stroke();}}
   else if(protectedNow||guarded){c.beginPath();c.ellipse(x,y,r*1.45,r*1.15,0,0,TAU);c.fillStyle=guarded?'rgba(255,214,90,.13)':'rgba(120,255,225,.1)';c.fill();c.strokeStyle=guarded?'#ffe08acc':'#a8fff0aa';c.lineWidth=3;c.stroke();c.beginPath();c.ellipse(x-r*.45,y-r*.55,r*.4,r*.16,-.5,0,TAU);c.fillStyle='#ffffff55';c.fill();}
   if(lit&&p.magnetUntil>s.time){c.save();c.setLineDash([4,14]);c.lineDashOffset=t*60;c.beginPath();c.arc(x,y,r*1.9+Math.sin(t*9)*8,0,TAU);c.strokeStyle='#ffb4f0aa';c.lineWidth=4;c.stroke();c.restore();}
   if((lit||level<2)&&p.stunUntil>s.time)A.draw(c,'fx','stun',x,y-h/2-8,r*2,{frame:t*14});
   if(lit&&p.doubleUntil>s.time)this.stroked('×2',x+r*1.2,y-r*.7,24,'#ffd15c');
   if(lit&&s.boss&&(p.bossHP??100)<99){this.box(x-34,y+h/2+8,68,8,4,'#402030');this.box(x-34,y+h/2+8,Math.max(2,68*p.bossHP/100),8,4,'#ff6f86');}
   if(leader===p.id&&alive.length>1)this.stroked('♛',x,y-h/2-20-Math.sin(t*4)*3,40,'#ffd15c');
   bodies.push({p:{...p,focus:p.id===this.focusId},x,y,w:width,h});
  }
  for(const [id,a]of this.anim)if(t-a.seen>5)this.anim.delete(id);
  for(const ally of s.allies){const old=this.previous?.allies?.find(o=>o.id===ally.id),{x,y}=lerp(old,ally),team=ally.team&&s.teams[ally.team],color=team?.color??'#ffd15c';A.drawGlow(c,color,x,y,150,110,.8);A.fish(c,ally.species,x,y,190,ally.dir,s.time,{anim:ally.biteUntil>s.time?'eat':null,progress:(t*2.4)%1,speed:16});const owner=s.players.find(p=>p.id===ally.owner);this.pill(`HỘ VỆ · ${this.fit(owner?.name??'',120,17)}`,x,y-72,17,'#fff','#2a1438d0',color);}
  drawBossDarkness(this,s);
  if(s.boss?.darkUntil>s.time)drawBossAttacks(this,s,t);
  if(s.phase!=='playing')return;
  drawBiteWarnings(this,s);
  this.labels(s,bodies,level,spot);
  this.fx.draw(c);
 }
 labels(s,bodies,level,spot){
  const c=this.ctx,order=[...spot],rank=p=>{const i=order.indexOf(p.id);return i<0?order.length:i;};
  // Quiet rooms name as many fish as fit; busy rooms name the spotlight only.
  const important=bodies.filter(b=>!level||spot.has(b.p.id)).sort((a,b)=>rank(a.p)-rank(b.p)||b.p.score-a.p.score).slice(0,LEVELS[level].labels),named=new Set();
  c.font=`800 21px ${FONT}`;
  const obstacles=s.boss?[{x:s.boss.x-s.boss.rx,y:s.boss.y-s.boss.ry,w:s.boss.rx*2,h:s.boss.ry*2+75}]:[];
  const labels=placeLabels(important,name=>c.measureText(this.fit(name,118,21)).width+28,{left:12,right:1068,top:this.layout.arena.top-WORLD_OFFSET,bottom:this.layout.world.bottom+40},obstacles);
  for(const {x,y,w,h,item}of labels){
   const p=item.p,color=p.team?s.teams[p.team].color:'#8fe6d8';named.add(p.id);
   this.box(x,y,w,h,17,'#041c2be0',color);
   this.assets.avatar(c,p,x+17,y+h/2,17,color);
   this.text(this.fit(p.name,w-68,21),x+39,y+h/2-1,21,p.rank>=2?p.titleColor:'#fff','left',800);
   this.text(p.level,x+w-16,y+h/2,19,'#ffdb8a','center',900);
  }
  if(!level)for(const body of bodies)if(!named.has(body.p.id))this.assets.avatar(c,body.p,body.x,body.y-body.h/2-13,13,body.p.team?s.teams[body.p.team].color:'#8fe6d8');
 }
 hazards(s,t){
  const h=s.hazard;if(!h)return;const c=this.ctx,A=this.assets;
  if(h.key==='whirl'){c.save();c.translate(h.x,h.y);for(let arm=0;arm<4;arm++){c.beginPath();for(let i=0;i<60;i++){const d=i*7,a=arm*TAU/4+t*3.2+i*.13;i?c.lineTo(Math.cos(a)*d,Math.sin(a)*d*.85):c.moveTo(Math.cos(a)*d,Math.sin(a)*d*.85);}c.strokeStyle='#bdf3ff66';c.lineWidth=11;c.stroke();}A.drawGlow(c,'#7fe3ff',0,0,300);c.restore();}
  for(const o of h.objects){
   const armed=(o.armAt??0)<=s.time,y=o.y+(o.kind==='mine'?Math.sin(t*2+o.phase)*8:0);
   if(o.kind==='mine'){A.drawGlow(c,'#ff5b3b',o.x,y,66,66,armed?.5+.4*Math.sin(t*7+o.phase):.15);A.draw(c,'items','mine',o.x,y,76,{alpha:armed?1:.5,rotate:Math.sin(t+o.phase)*.2});}
   else if(o.kind==='jelly'){A.drawGlow(c,'#d58bff',o.x,y,60);A.draw(c,'items',`jelly-${1+(Math.floor(t*8+o.variant))%6}`,o.x,y,76,{alpha:armed?.95:.45});}
   else{A.drawGlow(c,'#ffd65c',o.x,y,40);A.draw(c,'items',o.kind,o.x,y,o.kind==='diamond'?48:40,{rotate:Math.sin(t*5+o.id)*.4});}
  }
 }
 pickups(s,t){
  const c=this.ctx,A=this.assets;
  const colors={speed:'#8fe8ff',double:'#ff9d7a',mystery:'#9dff8a',time:'#d9c0ff',turtle:'#b6e36b',seastar:'#ff93bd'};
  for(const item of s.items){const y=item.y+Math.sin(t*3+item.id)*7,fading=item.until-s.time<3?.4+.6*Math.abs(Math.sin(t*10)):1;A.drawGlow(c,colors[item.kind],item.x,y,54,54,fading);
   if(item.kind==='turtle'||item.kind==='seastar')A.draw(c,'items',item.kind,item.x,y,item.kind==='turtle'?72:52,{alpha:fading,rotate:item.kind==='seastar'?Math.sin(t*2+item.id)*.35:0});
   else{c.save();c.globalAlpha=fading;A.draw(c,'items',item.kind,item.x,y,56);c.beginPath();c.arc(item.x,y,30+Math.sin(t*5)*3,0,TAU);c.strokeStyle='#ffffff99';c.lineWidth=2;c.stroke();c.restore();}}
  const tr=s.treasure;
  if(tr){c.save();c.translate(tr.x,tr.y);c.rotate(t*.8);for(let i=0;i<8;i++){c.rotate(TAU/8);c.beginPath();c.moveTo(0,0);c.lineTo(-14,95);c.lineTo(14,95);c.fillStyle='#ffe28a38';c.fill();}c.restore();A.drawGlow(c,'#ffd65c',tr.x,tr.y,95);A.draw(c,'items','chest',tr.x,tr.y+Math.sin(t*3)*5,104);this.stroked(`KHO BÁU ${Math.max(0,Math.ceil(tr.until-s.time))}s`,tr.x,tr.y+68,22,'#ffedac');}
 }
}
