// Outer limits across every screen layout; the live limits come from layoutFor().
export const ARENA=Object.freeze({left:60,right:1020,top:-80,bottom:1660});
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const levelFor=xp=>1+Math.floor(Math.sqrt(Math.max(0,xp)/35));
export const powerFor=xp=>100+Math.sqrt(Math.max(0,xp))*13;
export const bodyRadius=xp=>24+Math.min(66,Math.sqrt(Math.max(0,xp))*.82);
// Temporary gift forms change the physical size as well as the picture.
export const radiusFor=p=>typeof p==='number'?bodyRadius(p):p.megaForm?128:bodyRadius(p.xp)*(p.giantForm?1.65:1);
