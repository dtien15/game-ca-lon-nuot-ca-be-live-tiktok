// Decides how much is drawn as the room fills. Everyone stays in the game; only the
// picture is trimmed, and the fish viewers care about keep their full presentation.
export const LEVELS=Object.freeze([
 // up to 35 fish: show everything
 Object.freeze({labels:30,words:24,splats:14,hearts:48,burst:1,shake:1,fish:1,alpha:1}),
 // 36–70 fish
 Object.freeze({labels:14,words:8,splats:4,hearts:12,burst:.5,shake:.7,fish:.8,alpha:.9}),
 // more than 70 fish
 Object.freeze({labels:9,words:5,splats:3,hearts:0,burst:.3,shake:.5,fish:.64,alpha:.74})
]);
export const crowdLevel=count=>count>70?2:count>35?1:0;
// Spotlight, most important first: the selected fish, recent gifters, gift forms, top five.
export function spotlight(state,focusId){
 const ids=new Set();
 if(focusId)ids.add(focusId);
 for(const g of [...(state.gifts??[])].reverse())ids.add(g.player);
 for(const p of state.players)if(p.megaForm||p.giantForm)ids.add(p.id);
 for(const p of (state.leaderboard??[]).slice(0,5))ids.add(p.id);
 return ids;
}
// Effects that say little about a fish nobody is watching.
const NOISE=new Set(['nibble','level','xp','command','quest','join','respawn','stun']);
const PERSONAL=new Set(['evolve','dash','pickup','share','follow','bossHit','bossReward','coin','like','team','unlock']);
// Returns 'show', 'sound' (audio and a few bubbles only) or 'skip'.
export function effectDetail(f,level,spot){
 if(!level)return 'show';
 const mine=spot.has(f.player)||spot.has(f.predator);
 if(NOISE.has(f.kind))return 'skip';
 if(f.kind==='like'&&level===2)return 'sound';
 if(f.kind==='combo')return mine&&f.combo>=3?'show':'skip';
 if(f.kind==='eat')return mine||f.power>=200||f.label?'show':'sound';
 if(f.kind==='damage')return f.big||level===1?'show':'sound';
 if(PERSONAL.has(f.kind))return mine?'show':'sound';
 return 'show';
}
