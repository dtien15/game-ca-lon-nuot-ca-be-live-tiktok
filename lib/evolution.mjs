// Catalog IDs are stable sprite IDs; progression order is explicit, never random.
// Jellyfish, oyster and mermaid are bosses, outside player evolution tiers.
export const EVOLUTION = Object.freeze([
 [8,'Cá nhỏ'],[0,'Cá thiên thần'],[14,'Cá đuôi gai'],[11,'Cá vẹt'],
 [4,'Cá mặt quỷ'],[12,'Cá nóc'],[5,'Cá sư tử'],[1,'Cá cần câu'],
 [16,'Cá cần câu II'],[17,'Cá bàng chài'],[15,'Cá ngừ'],[2,'Cá nhồng'],
 [6,'Cá kiếm'],[13,'Cá mập'],[9,'Cá voi sát thủ']
].map(([species,name],i)=>Object.freeze({species,name,tier:i+1,xp:80*i*i})));
export function evolutionFor(xp){const value=Math.max(0,Number(xp)||0);return EVOLUTION.findLast(t=>value>=t.xp)??EVOLUTION[0];}
export function evolutionProgress(xp){const current=evolutionFor(xp),next=EVOLUTION[current.tier];return {...current,nextSpecies:next?.species??null,nextName:next?.name??null,nextXP:next?.xp??null,remainingXP:next?Math.max(0,Math.ceil(next.xp-xp)):0};}
