// When the room goes quiet the MC invites viewers to play. A tip is only offered if
// what it promises is true under the host's current rules.
export const QUIET_WINDOW=20,QUIET_BELOW=4,FIRST_TIP=15,TIP_GAP=30;
const isBot=id=>String(id).startsWith('demo-');
const has=(g,test)=>g.rules.some(r=>r.enabled&&test(r));
const like=(g,action,goal)=>has(g,r=>r.source==='like'&&r.action===action&&r.likeGoal===goal);

const TIPS=[
 ['tipLike',()=>true],
 ['tipTeam',g=>g.settings.teamMode],
 ['tipSpeed',g=>like(g,'speed',20)],
 ['tipWave',g=>like(g,'wave',150)],
 ['tipDash',()=>true],
 ['tipShield',g=>has(g,r=>r.source==='chat'&&r.action==='shield'&&/(^|,)\s*khi[eê]n\s*(,|$)/i.test(r.trigger))],
 ['tipShare',()=>true],
 ['tipRoom',g=>has(g,r=>r.source==='like'&&r.action==='rain')],
 ['tipBite',g=>has(g,r=>r.action==='bite')],
 ['tipLook',g=>[...g.players.values()].some(p=>!isBot(p.id)&&p.owned?.some(k=>['party','noel','pirate','horns','crown','halo'].includes(k)))]
];

// Demo fish do not count, so a host can hear the tips while previewing.
export function noteBuzz(g,id){if(!isBot(id)){g.buzz.push(g.clock);if(g.buzz.length>60)g.buzz.shift();}}

function choose(g){
 const empty=!g.players.size;
 if(empty)return g.settings.autoJoin?'tipEmpty':'tipJoin';
 if(g.boss)return 'tipBoss';
 for(let i=0;i<TIPS.length;i++){const [key,fits]=TIPS[(g.tipTurn+i)%TIPS.length];if(fits(g)){g.tipTurn=(g.tipTurn+i+1)%TIPS.length;return key;}}
 return null;
}

// Runs even with nobody in the sea: that is when an invitation matters most.
export function updateTips(g,dt){
 g.clock+=dt;
 if(!g.settings.mcTips||g.phase!=='playing'||g.quiz)return;
 g.buzz=g.buzz.filter(at=>g.clock-at<QUIET_WINDOW);
 if(g.buzz.length>=QUIET_BELOW||g.clock<g.nextTip)return;
 // Never talk over news that has only just appeared, a boss arrival or the countdown.
 if(g.cues.some(c=>c.kind!=='tip'&&g.time-c.time<5)||(g.boss&&g.time<g.boss.introUntil)||g.remaining<15)return;
 const key=choose(g);if(!key)return;
 g.nextTip=g.clock+TIP_GAP;g.cue('tip',{key,n:g.tipCount++},4.5);
}
