// Particles, impact words, projectiles and the camera. Purely visual: reads server fx.
import {TAU,clamp,FONT} from './assets.js';
import {LEVELS,crowdLevel,spotlight,effectDetail} from './clarity.js';
const rand=(a,b)=>a+Math.random()*(b-a);
const SPLATS={small:['munch','slurp','gulp-mini','yum'],mid:['chomp-small','crunch-small','yum'],big:['chomp','crunch','gulp']};
const pick=list=>list[Math.floor(Math.random()*list.length)];
const SPLAT_NAMES=new Set(Object.values(SPLATS).flat());

export class Effects {
 constructor(assets){this.assets=assets;this.parts=[];this.trauma=0;this.flash=null;this.zoom=null;this.seen=0;this.primed=false;this.limits=LEVELS[0];}
 // A full budget or a fresh word in the same spot drops the newcomer; `keep` bypasses both.
 crowdedOut(p){
  if(p.keep)return false;
  if(p.type==='word'){let n=0;for(const o of this.parts)if(o.type==='word'){n++;if(o.age<.5&&Math.abs(o.x-p.x)<150&&Math.abs(o.y-p.y)<42)return true;}return n>=this.limits.words;}
  if(p.type==='heart')return this.parts.filter(o=>o.type==='heart').length>=this.limits.hearts;
  if(p.type==='sprite'&&SPLAT_NAMES.has(p.name))return this.parts.filter(o=>SPLAT_NAMES.has(o.name)).length>=this.limits.splats;
  return false;
 }
 add(p){if(this.crowdedOut(p))return;this.parts.push({age:0,vx:0,vy:0,g:0,spin:0,rot:0,delay:0,life:1,...p});if(this.parts.length>520)this.parts.splice(0,this.parts.length-520);}
 shake(amount){this.trauma=Math.min(1,this.trauma+amount*this.limits.shake);}
 flashScreen(color,life=.35,alpha=.45){this.flash={color,life,age:0,alpha};}
 punch(x,y,scale=1.18,life=1.5){this.zoom={x,y,scale,life,age:0};}
 sprite(group,name,x,y,size,extra={}){this.add({type:'sprite',group,name,x,y,size,...extra});}
 word(text,x,y,color,size=30,extra={}){this.add({type:'word',text,x,y,color,size,vy:-55,life:1.2,...extra});}
 ring(x,y,color,from,to,extra={}){this.add({type:'ring',x,y,color,size:from,to,life:.6,...extra});}
 burst(x,y,n,{group='fx',name='bubble',speed=170,size=18,g=-60,life=.8}={}){const count=Math.max(1,Math.round(n*this.limits.burst));for(let i=0;i<count;i++){const a=rand(0,TAU),v=rand(.3,1)*speed;this.sprite(group,name,x,y,size*rand(.6,1.3),{vx:Math.cos(a)*v,vy:Math.sin(a)*v,g,life:life*rand(.7,1.2),spin:rand(-3,3)});}}
 consume(state,audio,focusId){
  const fresh=state.fx.filter(f=>f.id>this.seen);
  if(state.fx.length)this.seen=Math.max(this.seen,...state.fx.map(f=>f.id));
  // The first snapshot only sets the cursor so a reload does not replay history.
  if(!this.primed){this.primed=true;return;}
  const level=crowdLevel(state.players.length),spot=spotlight(state,focusId);this.limits=LEVELS[level];
  for(const f of fresh){const detail=effectDetail(f,level,spot);if(detail==='show')this.spawn(f,state,audio);else if(detail==='sound')this.hush(f,audio);}
 }
 hush(f,audio){
  if(f.kind==='eat')this.burst(f.x,f.y,6,{size:14,speed:100,life:.5});
  const sound={eat:'eat',like:'like',damage:'tick',dash:'dash',pickup:'pickup',share:'share',follow:'share',bossHit:'hurt',coin:'coin'}[f.kind];
  if(sound)audio.play(sound);
 }
 spawn(f,state,audio){
  const {x,y}=f;
  switch(f.kind){
   case 'eat':{const big=f.power>=200,mid=f.power>=70;this.sprite('fx',pick(SPLATS[big?'big':mid?'mid':'small']),x,y-20,big?210:mid?140:96,{life:.75,pop:true,rot:rand(-.25,.25)});this.burst(x,y,big?18:9);this.burst(x,y,big?8:3,{name:'star',speed:230,size:20,g:200});this.shake(big?.42:mid?.16:.07);if(f.label)this.word(f.label,x,y-120,'#ffe27a',40,{life:1.6,keep:true});audio.play(big?'chompBig':'eat');break;}
   case 'nibble':this.burst(x,y,2,{speed:60,size:10,life:.5});audio.play('nibble');break;
   case 'evolve':{
    // Early tiers happen constantly; only rarer evolutions get words and a big burst.
    const rare=f.tier>=7;if(rare)this.ring(x,y,'#fff1a8',20,170,{life:.7,width:7});this.burst(x,y,rare?14:5,{name:'sparkle-gold',speed:rare?240:120,size:26,g:0});
    if(rare){this.sprite('fx','flare',x,y,240,{life:.8,pop:true,spin:2});this.word(f.label,x,y-80,'#fff1a8',30,{life:1.4});audio.play('evolve');}break;}
   case 'wave':{const R=f.radius??300,named=!!f.label&&this.parts.filter(o=>o.banner).length<3;
    for(let i=0;i<3;i++)this.ring(x,y,i?'#7ef2ff':'#ffffff',20,R*(1-i*.18),{width:16-i*4,life:.7,delay:i*.12});this.burst(x,y,14,{speed:R,size:24});
    if(named){this.word(f.label,x,y-120,'#9ff5ff',40,{life:1.7,keep:true,banner:true});this.shake(.3);}audio.play('dashBig');break;}
   case 'unlock':this.burst(x,y,8,{name:'sparkle-gold',speed:150,size:26,g:0});this.word(f.label,x,y+80,'#ffe27a',27,{vy:25,life:1.8,keep:true});audio.play('treasure');break;
   case 'level':this.burst(x,y,3,{name:'sparkle-green',speed:70,size:20,g:0});break;
   case 'xp':case 'coin':this.word(f.label,x,y-40,'#ffe27a',f.kind==='coin'?27:21);if(f.kind==='coin'){this.sprite('items',f.item,x,y,44,{vy:-120,g:240,life:.7});audio.play('coin');}break;
   case 'combo':this.word(f.label,x,y-70,f.combo>1?'#ff9d6b':'#ffe27a',f.combo>1?34:24);if(f.combo>1)audio.play('combo',f.combo);break;
   case 'like':for(let i=0;i<Math.min(4,1+Number(f.label.split(' ')[1]??1)/3);i++)this.add({type:'heart',x:x+rand(-30,30),y:y+rand(-10,20),vy:rand(-130,-70),vx:rand(-30,30),size:rand(11,20),life:rand(.7,1.1)});audio.play('like');break;
   case 'gift':{const t=f.tier;this.sprite('fx','starburst',x,y,60+t*55,{life:.55,pop:true,spin:3,alpha:.8});this.burst(x,y,t<3?3+t*2:6+t*7,{group:'items',name:'coin',speed:160+t*55,size:24+t*3,g:330,life:1.1});if(t>=3)this.ring(x,y,'#ffd15c',20,100+t*50,{width:6});if(t<3)this.word(f.label,x,y-75,'#ffd15c',28,{life:1.5,keep:true});if(t>=3){this.shake(.25+t*.1);this.flashScreen('#ffe6a0',.4,.2+t*.06);this.punch(x,y,t>=5?1.24:1.15,t>=5?2.4:1.4);}audio.play('gift',t);break;}
   case 'share':case 'follow':this.ring(x,y,'#8cffb0',20,80,{width:4});this.word(f.label,x,y-65,'#b8ffcc',25,{life:1.5});audio.play('share');break;
   case 'join':this.burst(x,y,10,{speed:110,size:16});audio.play('join');break;
   case 'respawn':this.burst(x,y,7,{speed:80,size:15});break;
   case 'dash':this.word(f.label,x,y-55,'#ffe27a',22,{life:.7});this.burst(x,y,8,{speed:90,size:14});audio.play('dash');break;
   case 'treasure':this.sprite('items','chest-open',x,y,150,{life:1.1,animate:true});this.burst(x,y,16,{group:'items',name:'coin',speed:260,size:30,g:380,life:1.2});this.burst(x,y,6,{group:'items',name:'diamond',speed:200,size:26,g:300});this.word(f.label,x,y-100,'#ffd15c',34,{life:1.7,keep:true});this.shake(.2);audio.play('treasure');break;
   case 'pickup':this.burst(x,y,8,{name:'sparkle-green',speed:140,size:24,g:0});this.word(f.label,x,y-60,'#d8fbff',26);audio.play('pickup');break;
   case 'boom':this.sprite('fx','explosion',x,y,300,{life:.6,animate:true});this.sprite('fx','boom',x,y,250,{life:.8,animate:true,delay:.08});this.burst(x,y,8,{name:'smoke',speed:120,size:70,g:-40,life:1.2});this.ring(x,y,'#ffb56b',30,190,{width:9});this.shake(.55);this.flashScreen('#ffb56b',.25,.28);audio.play('explosion');break;
   case 'zap':if(f.from)this.add({type:'bolt',x:f.from.x,y:f.from.y,x2:x,y2:y,color:'#bfe4ff',life:.4});this.sprite('fx','flare',x,y,110,{life:.35,pop:true});this.word(f.label,x,y-55,'#cfe8ff',22);audio.play('zap');break;
   case 'stun':this.word(f.label,x,y-55,'#ffd0d0',20,{life:.8});break;
   case 'swarm':this.sprite('fx','crunch',x,y,190,{life:.8,pop:true});this.burst(x,y,14,{name:'sparkle-pink',speed:220,size:28,g:0});this.word(f.label,x,y-110,'#ff9d9d',32,{life:1.4});this.shake(.3);audio.play('chompBig');break;
   case 'quest':this.burst(x,y,4,{name:'sparkle-green',speed:80,size:20,g:0});break;
   case 'team':this.word(f.label,x,y-60,f.color??'#b8ffe8',23,{life:1.4});break;
   case 'command':if(f.label)this.word(f.label,x,y-50,'#fff',20,{life:.8});break;
   case 'bossHit':this.word(f.label,x,y-45,'#ff8e8e',24,{life:.8});this.burst(x,y,4,{name:'sparkle-pink',speed:100,size:22,g:0});audio.play('hurt');break;
   case 'bossReward':this.word(f.label,x,y-60,'#ffd15c',24,{life:1.6});break;
   case 'damage':if(f.ranged&&f.from)this.add({type:'missile',x:f.from.x,y:f.from.y,x2:x,y2:y,color:f.big?'#ffd15c':'#9ff5ff',size:f.big?24:10,life:.38});this.word(f.label,x,y,f.big?'#ffd15c':'#fff',f.big?46:21,{delay:f.ranged?.34:0,life:f.big?1:.55,pop:true,keep:f.big});if(f.big){this.shake(.3);audio.play('bossHurt');}else audio.play('tick');break;
   case 'bossStrike':{
    if(f.style==='bolt'){this.add({type:'bolt',x,y:y-520,x2:x,y2:y,color:'#cfd0ff',life:.4,width:9});audio.play('zap');}
    else if(f.style==='bite'){this.sprite('fx','crunch-small',x,y,110,{life:.45,pop:true});audio.play('chompBig');}
    else if(f.shape==='line'){const n=7;for(let i=0;i<=n;i++){const px=f.x1+(x-f.x1)*i/n,py=f.y1+(y-f.y1)*i/n;this.sprite('fx','smoke',px,py,170,{life:.7,delay:i*.035,pop:true});}audio.play('dashBig');}
    else{this.sprite('fx','explosion',x,y,f.r*1.9,{life:.55,animate:true});audio.play('explosion');}
    if(f.shape==='line'||f.style==='slam')this.ring(x,y,f.color,20,f.shape==='line'?220:f.r,{width:8,life:.45});this.burst(x,y,5,{speed:240,size:20});this.shake(f.style==='slam'||f.shape==='line'?.5:.22);break;}
  }
 }
 update(dt){
  this.trauma=Math.max(0,this.trauma-dt*1.7);
  if(this.flash&&(this.flash.age+=dt)>this.flash.life)this.flash=null;
  if(this.zoom&&(this.zoom.age+=dt)>this.zoom.life)this.zoom=null;
  for(const p of this.parts){if(p.delay>0){p.delay-=dt;continue;}p.age+=dt;p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.spin*dt;if(p.type==='sprite'){p.vx*=1-dt*1.2;}}
  this.parts=this.parts.filter(p=>p.age<p.life);
 }
 // Apply shake and zoom to the world layer; coordinates are world coordinates.
 camera(c,t){
  const z=this.zoom;
  if(z){const k=Math.sin(Math.PI*clamp(z.age/z.life,0,1)),scale=1+(z.scale-1)*Math.min(1,k*1.6),fx=clamp(z.x,220,860),fy=clamp(z.y,280,1050);c.translate(fx,fy);c.scale(scale,scale);c.translate(-fx,-fy);}
  if(this.trauma>0){const s=this.trauma**2*26;c.translate(Math.sin(t*83)*s,Math.cos(t*97)*s);}
 }
 draw(c){
  for(const p of this.parts){
   if(p.delay>0)continue;const k=p.age/p.life,fade=k>.65?(1-k)/.35:1,pop=p.pop?Math.min(1,.45+k*5)*(1+Math.max(0,.18-k)*1.4):1;
   c.save();c.globalAlpha=clamp(fade*(p.alpha??1),0,1);
   if(p.type==='sprite'){const m=this.assets.meta(p.group,p.name);this.assets.draw(c,p.group,p.name,p.x,p.y,p.size*pop,{rotate:p.rot,frame:p.animate&&m?Math.min(m.frames-1,k*m.frames):0});}
   else if(p.type==='word'){c.font=`900 ${Math.round(p.size*(p.pop?pop:Math.min(1,.7+k*3)))}px ${FONT}`;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=Math.max(4,p.size*.18);c.strokeStyle='#04202ecc';c.strokeText(p.text,p.x,p.y);c.fillStyle=p.color;c.fillText(p.text,p.x,p.y);}
   else if(p.type==='ring'){c.beginPath();c.arc(p.x,p.y,Math.max(1,p.size+(p.to-p.size)*(1-(1-k)**3)),0,TAU);c.strokeStyle=p.color;c.lineWidth=(p.width??4)*(1-k)+1;c.stroke();}
   else if(p.type==='heart'){const s=p.size;c.translate(p.x,p.y);c.fillStyle='#ff5f8d';c.beginPath();c.moveTo(0,s*.7);c.bezierCurveTo(-s*1.3,-s*.1,-s*.6,-s,0,-s*.35);c.bezierCurveTo(s*.6,-s,s*1.3,-s*.1,0,s*.7);c.fill();}
   else if(p.type==='bolt'){c.globalCompositeOperation='lighter';for(const [w,col]of [[(p.width??5)*2.4,p.color+'55'],[p.width??5,p.color],[2,'#ffffff']]){c.beginPath();c.moveTo(p.x,p.y);for(let i=1;i<8;i++)c.lineTo(p.x+(p.x2-p.x)*i/8+Math.sin(i*91+p.age*70)*26,p.y+(p.y2-p.y)*i/8+Math.cos(i*47+p.age*60)*18);c.lineTo(p.x2,p.y2);c.strokeStyle=col;c.lineWidth=w;c.stroke();}}
   else if(p.type==='missile'){c.globalCompositeOperation='lighter';for(let i=0;i<6;i++){const q=clamp(k-i*.05,0,1),px=p.x+(p.x2-p.x)*q,py=p.y+(p.y2-p.y)*q-Math.sin(q*Math.PI)*90;this.assets.drawGlow(c,p.color,px,py,p.size*(2.4-i*.3),undefined,1-i*.15);}}
   c.restore();
  }
 }
 clear(){this.parts=[];this.trauma=0;this.zoom=null;this.flash=null;}
 drawFlash(c){const f=this.flash;if(!f)return;c.save();c.globalAlpha=f.alpha*(1-f.age/f.life);c.fillStyle=f.color;c.fillRect(0,0,1080,1920);c.restore();}
}
