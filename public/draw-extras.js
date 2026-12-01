// Everything drawn with canvas paths: hats, trails, warnings, arrows, snow, the big-gift
// creatures and the winner's trophy. No image files, so no borrowed artwork.
import {TAU,clamp} from './assets.js';

function path(c,points,fill,stroke='#2a1606',width=2.5){
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=fill;c.fill();c.lineWidth=width;c.lineJoin='round';c.strokeStyle=stroke;c.stroke();
}
function dot(c,x,y,r,fill){c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=fill;c.fill();}
function star(c,x,y,r,fill,spin=0){c.beginPath();for(let i=0;i<10;i++){const a=spin+i*TAU/10-TAU/4,d=i%2?r*.45:r;c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);}c.closePath();c.fillStyle=fill;c.fill();}
function heart(c,x,y,s,fill){c.save();c.translate(x,y);c.fillStyle=fill;c.beginPath();c.moveTo(0,s*.7);c.bezierCurveTo(-s*1.3,-s*.1,-s*.6,-s,0,-s*.35);c.bezierCurveTo(s*.6,-s,s*1.3,-s*.1,0,s*.7);c.fill();c.restore();}

// Hats are drawn in a 100-wide box whose bottom centre sits on the fish's head.
const HATS={
 party(c){path(c,[[-26,0],[26,0],[2,-62]],'#ff5fa2');path(c,[[-17,-20],[18,-20],[13,-31],[-11,-31]],'#ffe45c','#0000',0);dot(c,2,-65,9,'#7ef2ff');},
 noel(c){path(c,[[-32,0],[30,0],[16,-34],[44,-44],[-4,-52]],'#e5283c');c.beginPath();c.roundRect(-38,-8,74,16,8);c.fillStyle='#fff';c.fill();dot(c,45,-43,10,'#fff');},
 pirate(c){path(c,[[-48,0],[48,0],[32,-18],[22,-42],[0,-32],[-22,-42],[-32,-18]],'#1d1d26','#e9c46a');dot(c,0,-17,9,'#fff');dot(c,-3,-18,2.4,'#111');dot(c,4,-18,2.4,'#111');},
 horns(c){for(const d of [-1,1]){c.beginPath();c.moveTo(d*8,0);c.quadraticCurveTo(d*58,-8,d*38,-54);c.quadraticCurveTo(d*34,-22,d*2,-16);c.closePath();c.fillStyle='#f4ead2';c.fill();c.lineWidth=3;c.strokeStyle='#6b3b1c';c.stroke();}},
 crown(c){path(c,[[-36,0],[36,0],[44,-40],[18,-22],[0,-52],[-18,-22],[-44,-40]],'#ffd23f','#8a5a00',3);dot(c,0,-14,7,'#ff4d6d');dot(c,-21,-11,5,'#4fc3ff');dot(c,21,-11,5,'#4fc3ff');},
 halo(c,t){c.save();c.shadowColor='#ffe9a8';c.shadowBlur=18;c.beginPath();c.ellipse(0,-28+Math.sin(t*3)*4,36,10,0,0,TAU);c.strokeStyle='#ffe27a';c.lineWidth=8;c.stroke();c.restore();}
};
export function drawHat(c,key,x,y,size,dir,t){
 const hat=HATS[key];if(!hat)return;c.save();c.translate(x,y);const k=size/100;c.scale(k*(dir>0?1:-1),k);c.rotate(.12);hat(c,t);c.restore();
}
const TRAILS={
 hearts:(c,x,y,s)=>heart(c,x,y,s,'#ff6f9c'),
 stars:(c,x,y,s,i,t)=>star(c,x,y,s,'#ffe45c',t*3+i),
 fire:(c,x,y,s,i)=>{dot(c,x,y,s,i<2?'#ffd23f':i<4?'#ff8a2a':'#e5383b');},
 rainbow:(c,x,y,s,i)=>dot(c,x,y,s*.9,`hsl(${i*55} 95% 62%)`),
 gold:(c,x,y,s,i,t)=>{star(c,x,y,s*1.15,i%2?'#fff3b0':'#ffbf00',t*5+i);dot(c,x,y,s*.35,'#fff');}
};
export function drawTrail(c,key,x,y,r,dir,t,seed){
 const draw=TRAILS[key];if(!draw)return;
 c.save();for(let i=0;i<6;i++){c.globalAlpha=.9-i*.13;draw(c,x-dir*(r*1.15+i*r*.34),y+Math.sin(t*9-i*.9+seed)*r*.22,Math.max(4,r*.2*(1-i*.1)),i,t);}c.restore();
}
export const trailKey=p=>p.wear?.trail||null;

// A blinking crosshair closing on the target of a sneak bite.
export function drawBiteWarnings(r,s){
 const c=r.ctx;
 for(const bite of s.bites??[]){
  const prey=s.players.find(p=>p.id===bite.target),hunter=s.players.find(p=>p.id===bite.owner);if(!prey)continue;
  const left=clamp((bite.at-s.time)/1.4,0,1),radius=prey.radius*(1.3+left*1.6);
  c.save();c.strokeStyle='#ff4d5e';c.lineWidth=5;
  if(hunter){c.setLineDash([12,12]);c.globalAlpha=.7;c.beginPath();c.moveTo(hunter.x,hunter.y);c.lineTo(prey.x,prey.y);c.stroke();c.setLineDash([]);c.globalAlpha=1;}
  c.beginPath();c.arc(prey.x,prey.y,radius,0,TAU);c.stroke();
  for(let i=0;i<4;i++){const a=i*TAU/4+left*2;c.beginPath();c.moveTo(prey.x+Math.cos(a)*(radius-16),prey.y+Math.sin(a)*(radius-16));c.lineTo(prey.x+Math.cos(a)*(radius+16),prey.y+Math.sin(a)*(radius+16));c.stroke();}
  r.stroked('THẢ TIM ĐỂ NÉ!',prey.x,prey.y+radius+24,24,'#ffb3ba');c.restore();
 }
}
export function drawHuntMark(r,s,x,y,radius,t){
 const c=r.ctx;c.save();c.setLineDash([18,10]);c.lineDashOffset=-t*60;c.beginPath();c.arc(x,y,radius*1.8,0,TAU);c.strokeStyle='#ffd15c';c.lineWidth=6;c.stroke();c.restore();
 r.pill(`TRUY NÃ +500 · ${Math.max(0,Math.ceil(s.hunt.until-s.time))}s`,x,y+radius*1.8+22,22,'#2a1a00','#ffd15cf2');
}
// The quiz board sits below the banners and above where TikTok comments usually cover.
export function drawQuiz(r,s,t){
 const q=s.quiz;if(!q||s.phase!=='playing')return;const c=r.ctx,y=r.layout.middle-175,rows=q.winners.length,height=q.done?150+Math.max(1,rows)*52:rows?312:250;
 c.save();r.box(110,y,860,height,34,'#12082af2','#ffd23f');
 if(!q.done){
  r.stroked('⚡ GÕ CHỮ NHANH ⚡',540,y+40,36,'#ffd23f');
  r.stroked(q.word,540,y+126,92+Math.sin(t*9)*4,'#ffffff');
  const left=Math.max(0,q.until-s.time),ratio=clamp(left/15,0,1);
  r.box(170,y+190,740,20,10,'#3a2a55');r.box(170,y+190,Math.max(4,740*ratio),20,10,ratio<.3?'#ff6b7d':'#7ef2c2');
  r.text(`Gõ vào bình luận · 5 bạn nhanh nhất được thưởng · còn ${Math.ceil(left)}s`,540,y+232,25,'#d8ccf0','center',800);
  // Winners appear as they come in.
  q.winners.forEach((w,i)=>{const x=190+i*175;r.assets.avatar(c,w,x,y+274,24,i?'#d6e2ea':'#ffd15c');r.text(r.fit(`${i+1}. ${w.name}`,130,20),x+32,y+274,20,'#fff','left',800);});
 }else{
  r.stroked(rows?'🏆 NHANH TAY NHẤT':'HẾT GIỜ!',540,y+44,40,'#ffd23f');r.text(`Chữ: ${q.word} · ${q.correct} bạn gõ đúng`,540,y+96,26,'#d8ccf0','center',800);
  if(!rows)r.text('Lượt sau nhanh tay nha!',540,y+156,30,'#fff','center',800);
  q.winners.forEach((w,i)=>{const row=y+150+i*52;r.assets.avatar(c,w,260,row,22,i?'#d6e2ea':'#ffd15c');r.text(r.fit(`${i+1}. ${w.name}`,430,30),298,row,30,'#fff','left',800);r.text(`+${w.xp} EXP`,880,row,30,'#8cffb0','right',900);});
 }
 c.restore();
}
export function drawSnow(c,t){
 c.save();c.fillStyle='#ffffff';
 for(let i=0;i<60;i++){const speed=28+i%7*11,y=(i*337+t*speed)%1960-20,x=(i*617)%1080+Math.sin(t*.7+i)*28;c.globalAlpha=.3+(i%4)*.14;c.beginPath();c.arc(x,y,2+i%4*1.4,0,TAU);c.fill();}
 c.restore();
}
// A ribbon of overlapping scales that snakes across the screen.
export function drawDragon(c,x,y,t,scale=1){
 c.save();c.translate(x,y);c.scale(scale,scale);
 const spot=i=>[-i*34,Math.sin(t*6-i*.45)*60];
 for(let i=22;i>=1;i--){const [px,py]=spot(i),r=46-i*1.5;path(c,[[px-12,py-r+6],[px+4,py-r-26],[px+18,py-r+8]],'#ffd23f');dot(c,px,py,r,i%2?'#12b886':'#0ca678');dot(c,px,py+r*.35,r*.5,'#ffe8a3');}
 const [hx,hy]=spot(0);
 path(c,[[hx-20,hy-50],[hx-70,hy-112],[hx+4,hy-58]],'#ffe8a3');path(c,[[hx+10,hy-52],[hx-20,hy-125],[hx+38,hy-52]],'#ffd23f');
 path(c,[[hx-30,hy-52],[hx+40,hy-56],[hx+112,hy-12],[hx+108,hy+4],[hx+36,hy+10],[hx+98,hy+34],[hx+40,hy+54],[hx-34,hy+46]],'#12b886','#04442f',4);
 dot(c,hx+34,hy-28,13,'#fff');dot(c,hx+39,hy-28,6,'#d00000');
 c.beginPath();c.moveTo(hx+90,hy-18);c.bezierCurveTo(hx+170,hy-50,hx+130,hy+40,hx+196,hy+18+Math.sin(t*7)*16);c.strokeStyle='#ffd23f';c.lineWidth=7;c.stroke();c.restore();
}
export function drawTrident(c,x,y,size,t){
 c.save();c.translate(x,y);c.rotate(Math.sin(t*2)*.08);c.scale(size/300,size/300);c.shadowColor='#7ef2ff';c.shadowBlur=40;c.strokeStyle='#ffd23f';c.lineWidth=22;c.lineCap='round';c.lineJoin='round';
 c.beginPath();c.moveTo(0,160);c.lineTo(0,-130);c.moveTo(-82,-120);c.lineTo(-82,-40);c.quadraticCurveTo(-82,10,0,10);c.quadraticCurveTo(82,10,82,-40);c.lineTo(82,-120);c.stroke();
 for(const px of [-82,0,82]){const top=px?-120:-130;path(c,[[px,top-52],[px-24,top],[px+24,top]],'#fff3b0','#8a5a00',5);}c.restore();
}
export function drawTrophy(c,x,y,size,t){
 c.save();c.translate(x,y);c.scale(size/200,size/200);c.lineWidth=14;c.strokeStyle='#ffd23f';
 for(const d of [-1,1]){c.beginPath();c.ellipse(d*66,-34,28,34,0,0,TAU);c.stroke();}
 path(c,[[-64,-80],[64,-80],[52,-12],[24,20],[-24,20],[-52,-12]],'#ffd23f','#8a5a00',5);path(c,[[-14,18],[14,18],[18,52],[-18,52]],'#e0a800','#8a5a00',4);path(c,[[-50,50],[50,50],[58,78],[-58,78]],'#b9770a','#6b4200',4);
 star(c,0,-40,28,'#fff7cc');for(let i=0;i<8;i++){const a=t*.8+i*TAU/8;star(c,Math.cos(a)*128,-20+Math.sin(a)*86,9+Math.sin(t*5+i)*3,'#fff3b0',t*2);}c.restore();
}
