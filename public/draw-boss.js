// Boss body, telegraphed attacks and the health bar.
import {TAU,clamp} from './assets.js';
export function drawBossWorld(r,s,t){
 const b=s.boss;if(!b)return;const c=r.ctx,A=r.assets;
 const intro=b.introUntil>s.time,hit=b.hitUntil>s.time,rage=b.phase===3;
 const bob=Math.sin(t*1.7)*12,x=b.x+(hit?Math.sin(t*90)*7:0),y=b.y+bob;
 if(b.suckUntil>s.time){c.save();c.translate(x,y);for(let i=0;i<4;i++){const q=1-((t*.9+i/4)%1);c.beginPath();c.arc(0,0,80+q*430,t*3+i,t*3+i+4.4);c.strokeStyle=`rgba(190,240,255,${.5*(1-q)+.08})`;c.lineWidth=5;c.stroke();}c.restore();}
 A.drawGlow(c,rage?'#ff3b4e':b.color,x,y,b.rx*1.5,b.ry*1.8,.75+Math.sin(t*(rage?9:3))*.2);
 c.beginPath();c.ellipse(b.x,b.y+b.ry*.95,b.rx*.75,b.ry*.14,0,0,TAU);c.fillStyle='#01101d55';c.fill();
 const biting=b.attacks.some(a=>a.at-s.time<.35);
 if(b.sprite){const m=A.meta('boss',b.sprite);A.draw(c,'boss',b.sprite,x,y,b.size,{frame:t*(biting?18:10),flip:b.dir>0});if(hit&&m){c.save();c.globalCompositeOperation='lighter';A.draw(c,'boss',b.sprite,x,y,b.size,{frame:t*(biting?18:10),flip:b.dir>0,alpha:.55});c.restore();}}
 else{
  const options={anim:biting&&b.species!==10?'eat':null,progress:(t*2.2)%1,speed:b.species===3?12:9,squash:1+Math.sin(t*2.4)*.03};
  const draw=()=>{if(b.key==='oyster'){const a=A.catalog.characters[10],im=A.images.get(a.file),frame=b.open?4:0,w=b.size*.9,h=w*a.height/a.width;if(im)c.drawImage(im,frame*a.width,0,a.width,a.height,x-w/2,y-h/2,w,h);}else A.fish(c,b.species,x,y,b.size,b.dir,s.time,options);};
  draw();if(hit){c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.5;draw();c.restore();}
 }
 if(b.key==='jellyfish'&&!intro){c.save();c.globalCompositeOperation='lighter';for(let i=0;i<3;i++){const a=t*2.3+i*2.1;c.beginPath();c.moveTo(x,y);for(let j=1;j<=6;j++){const d=j*b.radius*.22;c.lineTo(x+Math.cos(a+Math.sin(t*14+j*3+i)*.35)*d,y+Math.sin(a+Math.sin(t*14+j*3+i)*.35)*d);}c.strokeStyle='#bcd0ff88';c.lineWidth=3;c.stroke();}c.restore();}
 if(!intro){r.pill(`${b.name.toUpperCase()}${rage?' · CUỒNG NỘ':''}`,b.x,b.y+b.ry+12,26,'#fff','#2a1030e6',b.color);if(b.key==='oyster')r.stroked(b.open?'ĐANG MỞ · ĐÁNH MẠNH!':'ĐÓNG VỎ · GIẢM SÁT THƯƠNG',b.x,b.y+b.ry+54,23,b.open?'#baffdf':'#ffd3a5');}
}
export function drawBossDarkness(r,s){
 const b=s.boss;if(!b||!(b.darkUntil>s.time))return;const c=r.ctx,left=b.darkUntil-s.time,alpha=clamp(Math.min(left,7-left)*1.4,0,1);
 const g=c.createRadialGradient(b.x,b.y,b.radius*.9,b.x,b.y,720);g.addColorStop(0,'rgba(0,3,12,0)');g.addColorStop(.45,`rgba(0,3,12,${.55*alpha})`);g.addColorStop(1,`rgba(0,3,12,${.74*alpha})`);
 c.fillStyle=g;c.fillRect(-200,-250,1480,2200);
 for(const p of s.players)if(p.deadUntil<=s.time)r.assets.drawGlow(c,'#7ef2ff',p.x,p.y,p.radius*1.5,p.radius*1.2,.5*alpha);
}
export function drawBossAttacks(r,s,t){
 const b=s.boss;if(!b)return;const c=r.ctx;
 for(const a of b.attacks){
  const total=a.at-a.startedAt,progress=clamp(1-(a.at-s.time)/total,0,1),blink=.12+.1*Math.sin(t*(10+progress*18))**2;
  c.save();
  if(a.shape==='circle'){
   c.beginPath();c.arc(a.x,a.y,a.r,0,TAU);c.fillStyle=`rgba(255,60,80,${blink})`;c.fill();c.setLineDash([16,10]);c.lineDashOffset=-t*50;c.strokeStyle='#ff8d8d';c.lineWidth=5;c.stroke();c.setLineDash([]);
   c.beginPath();c.arc(a.x,a.y,Math.max(1,a.r*progress),0,TAU);c.fillStyle='rgba(255,90,90,.22)';c.fill();
   if(a.style==='pearl'){const py=a.y-(1-progress)*560;r.assets.drawGlow(c,'#fff0c8',a.x,py,70);c.beginPath();c.arc(a.x,py,24,0,TAU);c.fillStyle='#fdf6e6';c.fill();}
   if(a.style==='note')r.stroked('♫',a.x,a.y-(1-progress)*200,72,'#ffc4ea');
   if(a.style==='bolt')r.stroked('⚡',a.x,a.y,56,'#e6e4ff');
   if(a.label)r.stroked(`⚠ ${a.label}`,a.x,a.y+a.r*.62,25,'#ffe9d8');
  }else{
   const angle=Math.atan2(a.y2-a.y,a.x2-a.x),length=Math.hypot(a.x2-a.x,a.y2-a.y);c.translate(a.x,a.y);c.rotate(angle);
   c.beginPath();c.roundRect(-a.w/2,-a.w/2,length+a.w,a.w,a.w/2);c.fillStyle=`rgba(255,60,80,${blink})`;c.fill();c.strokeStyle='#ff8d8d';c.lineWidth=4;c.stroke();
   c.fillStyle='rgba(255,100,100,.25)';c.fillRect(0,-a.w/2,length*progress,a.w);
   c.strokeStyle='#ffd0c0';c.lineWidth=10;for(let d=(t*260)%90;d<length;d+=90){c.beginPath();c.moveTo(d,-34);c.lineTo(d+30,0);c.lineTo(d,34);c.stroke();}
  }
  c.restore();
 }
}
export function drawBossHUD(r,s){
 const b=s.boss;if(!b||b.introUntil>s.time)return;const c=r.ctx,y=r.layout.arena.top;
 r.box(20,y,1040,52,18,'#1c1030e0',b.color);
 r.text(r.fit(b.name,300,22),40,y+27,22,b.color,'left',900);
 r.text(`${Math.max(0,Math.ceil(b.expiresAt-s.time))}s`,1040,y+27,22,'#ffe6b1','right',900);
 const x=360,w=610,ratio=clamp(b.hp/b.maxHP,0,1);r.bossGhost=r.bossGhost?.id===b.id?r.bossGhost:{id:b.id,value:ratio};r.bossGhost.value=Math.max(ratio,r.bossGhost.value-.004);
 r.box(x,y+13,w,28,14,'#3b2440');r.box(x,y+13,Math.max(2,w*r.bossGhost.value),28,14,'#fff3c4');
 const g=c.createLinearGradient(x,0,x+w,0);g.addColorStop(0,'#ff3d5e');g.addColorStop(1,b.color);r.box(x,y+13,Math.max(2,w*ratio),28,14,g);
 for(const q of [1/3,2/3]){c.fillStyle='#1c1030';c.fillRect(x+w*q-2,y+13,4,28);}
 r.stroked(`${Math.ceil(b.hp).toLocaleString('vi-VN')} HP · ${b.attackers} người đánh`,x+w/2,y+28,19,'#fff');
}
