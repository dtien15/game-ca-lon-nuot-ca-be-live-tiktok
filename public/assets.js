// Image loading, sprite drawing and cached helpers shared by the canvas layers.
export const TAU=Math.PI*2;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const FONT='"Be Vietnam Pro","Segoe UI",system-ui,sans-serif';
export class Assets {
 constructor(){this.images=new Map();this.avatars=new Map();this.glows=new Map();this.tints=new Map();this.catalog=null;this.extra=null;}
 image(url){return new Promise(resolve=>{const im=new Image();im.onload=()=>{this.images.set(url,im);resolve(im);};im.onerror=()=>resolve(null);im.src=url;});}
 async load(){
  const get=u=>fetch(u,{cache:'no-store'}).then(r=>r.json());
  [this.catalog,this.extra]=await Promise.all([get('/assets/game/catalog.json'),get('/assets/game/extra.json')]);
  const urls=[...this.catalog.characters,...this.catalog.backgrounds].map(a=>a.file);
  for(const anims of Object.values(this.extra.anims))for(const a of Object.values(anims))urls.push(a.file);
  for(const group of ['fx','items','ui','boss'])for(const a of Object.values(this.extra[group]))urls.push(a.file);
  for(const list of Object.values(this.extra.props))for(const a of list)urls.push(a.file);
  await Promise.all(urls.map(u=>this.image(u)));return this.catalog;
 }
 meta(group,name){return this.extra?.[group]?.[name];}
 // Draws one frame of a horizontal strip, centred at (x,y), fitted to `size` on its longer side.
 draw(c,group,name,x,y,size,{frame=0,alpha=1,rotate=0,flip=false}={}){
  const m=this.meta(group,name),im=m&&this.images.get(m.file);if(!im)return false;
  const scale=size/Math.max(m.width,m.height),w=m.width*scale,h=m.height*scale,f=((Math.floor(frame)%m.frames)+m.frames)%m.frames;
  c.save();c.translate(x,y);if(rotate)c.rotate(rotate);if(flip)c.scale(-1,1);c.globalAlpha*=alpha;c.drawImage(im,f*m.width,0,m.width,m.height,-w/2,-h/2,w,h);c.restore();return true;
 }
 glow(color){
  let g=this.glows.get(color);if(g)return g;
  g=document.createElement('canvas');g.width=g.height=128;const c=g.getContext('2d'),r=c.createRadialGradient(64,64,0,64,64,64);
  r.addColorStop(0,color+'cc');r.addColorStop(.45,color+'44');r.addColorStop(1,color+'00');c.fillStyle=r;c.fillRect(0,0,128,128);this.glows.set(color,g);return g;
 }
 drawGlow(c,color,x,y,rx,ry=rx,alpha=1){c.save();c.globalAlpha*=alpha;c.drawImage(this.glow(color),x-rx,y-ry,rx*2,ry*2);c.restore();}
 // Pictures hosted by TikTok (gift icons). Returns false until one can be drawn.
 remote(c,url,x,y,size){
  if(!url?.startsWith('https://'))return false;
  let entry=this.avatars.get(url);
  if(!entry){entry={im:new Image(),ok:false};entry.im.referrerPolicy='no-referrer';entry.im.onload=()=>entry.ok=true;entry.im.src=url;this.avatars.set(url,entry);if(this.avatars.size>400)this.avatars.delete(this.avatars.keys().next().value);}
  if(!entry.ok)return false;
  const k=size/Math.max(entry.im.width,entry.im.height),w=entry.im.width*k,h=entry.im.height*k;c.drawImage(entry.im,x-w/2,y-h/2,w,h);return true;
 }
 // TikTok profile pictures; a coloured initial stands in while loading or without one.
 avatar(c,player,x,y,r,ring='#ffffff'){
  if(!(r>=4))return;
  let entry=player.avatar&&this.avatars.get(player.avatar);
  if(player.avatar&&!entry){entry={im:new Image(),ok:false};entry.im.referrerPolicy='no-referrer';entry.im.onload=()=>entry.ok=true;entry.im.src=player.avatar;this.avatars.set(player.avatar,entry);if(this.avatars.size>400)this.avatars.delete(this.avatars.keys().next().value);}
  c.save();c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=ring;c.fill();c.beginPath();c.arc(x,y,r-Math.max(2,r*.12),0,TAU);
  if(entry?.ok){c.clip();c.drawImage(entry.im,x-r,y-r,r*2,r*2);}
  else{let hash=0;for(const ch of String(player.name??'?'))hash=(hash*31+ch.codePointAt(0))%360;c.fillStyle=`hsl(${hash} 55% 38%)`;c.fill();c.fillStyle='#fff';c.font=`800 ${Math.round(r*1.05)}px ${FONT}`;c.textAlign='center';c.textBaseline='middle';c.fillText([...String(player.name??'?')][0]?.toUpperCase()??'?',x,y+r*.05);}
  c.restore();
 }
 // Fish sheets face left; dir>0 mirrors them. `anim` selects an eat/turn/puff strip.
 fish(c,species,x,y,width,dir,time,{alpha=1,anim=null,progress=0,speed=10,squash=1,tilt=0}={}){
  const a=this.catalog?.characters[species];if(!a)return 0;
  const base=Math.min(width/a.width,width*.85/a.height);
  let m=a,frame=Math.floor(time*speed+species*3)%a.frames,ox=0,oy=0;
  const alt=anim&&this.extra?.anims[species]?.[anim];
  if(alt){m=alt;frame=Math.min(alt.frames-1,Math.floor(clamp(progress,0,.999)*alt.frames));ox=alt.ox;oy=alt.oy;}
  const im=this.images.get(m.file);if(!im)return 0;
  const facing=dir>0?-1:1;
  c.save();c.translate(x,y);c.rotate(tilt*(dir>0?1:-1));c.scale(facing*(2-squash),squash);c.globalAlpha*=alpha;
  c.drawImage(im,frame*m.width,0,m.width,m.height,(ox-m.width/2)*base,(oy-m.height/2)*base,m.width*base,m.height*base);c.restore();return a.height*base;
 }
 portrait(c,species,x,y,width,time){return this.fish(c,species,x,y,width,-1,time);}
}
