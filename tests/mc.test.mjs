import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {Announcer,lineFor,ruleFor,GAP} from '../public/mc.js';
import {Game} from '../lib/game.mjs';
import {HAZARDS} from '../lib/events.mjs';
import {GiftCatalog} from '../lib/gifts.mjs';
import {defaultRules} from '../lib/rules.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const script=read('../scripts/voice-lines.json').lines,manifest=read('../assets/game/voice/lines.json').lines;
const rules=()=>defaultRules(new GiftCatalog({reference:read('../assets/gifts/vietnam-gifts.json')}));

test('every written line has a recording with the same wording, short enough to stay in step',()=>{
 assert.deepEqual(Object.keys(manifest).sort(),Object.keys(script).sort());
 for(const [key,takes]of Object.entries(script)){assert.equal(manifest[key].length,takes.length,key);
  takes.forEach((line,i)=>{const take=manifest[key][i];assert.equal(take.text,line.show,key);assert.ok(existsSync(new URL('..'+take.file,import.meta.url)),take.file);assert.ok(take.seconds>.4&&take.seconds<=3.5,`${take.file} ${take.seconds}`);});}
});
test('every spoken cue points at a line that exists',()=>{
 const s={settings:{teamMode:true}},cues=[{kind:'bossIntro'},{kind:'bossPhase'},{kind:'bossPhase',dark:true},{kind:'bossDown'},{kind:'bossEscape'},{kind:'combo'},{kind:'leader'},{kind:'hunt'},{kind:'rain'},...Object.keys(HAZARDS).map(key=>({kind:'hazard',key})),...['giant','guardian','megalodon','dragon','poseidon','seagod'].map(action=>({kind:'gift',action})),{kind:'act',key:'storm'},{kind:'act',key:'final'},...['shark','orca'].flatMap(team=>[{kind:'ult',team},{kind:'tide',team},{kind:'victory',winner:team}]),{kind:'victory',winner:null}];
 for(const q of cues)assert.ok(script[lineFor(q,s)],JSON.stringify(q));
 assert.equal(lineFor({kind:'bossPhase',dark:true},s),'dark');assert.equal(lineFor({kind:'hunt'},s),'hunt');assert.equal(lineFor({kind:'victory'},{settings:{teamMode:false}}),'winSolo');assert.equal(lineFor({kind:'gift',action:'shield'},s),null);
});
test('the MC never overlaps itself and drops news that has gone stale',()=>{
 const mc=new Announcer();mc.push('storm',0);const first=mc.take(0);assert.equal(first.key,'storm');mc.started(first,0,2);
 mc.push('rain',.5);assert.equal(mc.take(1),null,'still talking');assert.equal(mc.take(2+GAP+.1),null,'the rain line waited too long');
 mc.push('final',10);const a=mc.take(10);mc.started(a,10,2);mc.push('gift5',11);const b=mc.take(12+GAP);assert.equal(b.key,'gift5');assert.equal(b.interrupt,false);
});
test('only a big moment may cut in, and only over chatter',()=>{
 const mc=new Announcer();mc.push('combo',0);mc.started(mc.take(0),0,3);mc.push('boss',1);const cut=mc.take(1);assert.equal(cut.key,'boss');assert.equal(cut.interrupt,true);mc.started(cut,1,3);
 mc.push('bossDown',2);assert.equal(mc.take(2),null,'a big line is not cut by another');
});
test('repeats rest, tips only fill silence and variants take turns',()=>{
 const mc=new Announcer();mc.push('gift3',0);mc.started(mc.take(0),0,1);assert.equal(mc.push('gift3',5),false);assert.ok(mc.push('gift3',25));mc.clear();
 mc.push('final',30);mc.started(mc.take(30),30,2);assert.equal(mc.push('tipLike',31),false);assert.equal(ruleFor('tipLike').priority,0);
 assert.deepEqual([0,1,2].map(()=>mc.pick({key:'boss'},2)),[0,1,0]);assert.equal(mc.pick({key:'tipLike',variant:3},2),1);
});
const run=(g,seconds)=>{const seen=[];for(let i=0;i<seconds*10;i++){g.tick(.1);for(const c of g.cues)if(c.kind==='tip'&&!seen.some(x=>x.id===c.id))seen.push(c);}return seen;};
test('an empty room is invited in, without burning the round clock',()=>{
 const g=new Game({},()=>.5);g.rules=rules();const tips=run(g,50);assert.deepEqual(tips.map(c=>c.key),['tipEmpty','tipEmpty']);assert.equal(g.time,0);assert.equal(g.remaining,600);
});
test('a quiet room gets rotating tips and a busy room is left alone',()=>{
 const g=new Game({bossAuto:false,roundSeconds:900},()=>.5);g.rules=rules();g.addPlayer('a','A');const tips=run(g,100);assert.ok(tips.length>=3);assert.equal(new Set(tips.map(c=>c.key)).size,tips.length);
 const busy=new Game({bossAuto:false,roundSeconds:900},()=>.5);busy.rules=rules();let heard=0;for(let i=0;i<800;i++){if(i%30===0)busy.event({type:'like',userId:'v'+(i%5),count:1});busy.tick(.1);heard+=busy.cues.filter(c=>c.kind==='tip').length;}assert.equal(heard,0);
});
test('tips never promise a rule the host has changed, and can be switched off',()=>{
 const g=new Game({bossAuto:false,roundSeconds:1800},()=>.5);g.rules=rules().map(r=>r.action==='wave'?{...r,likeGoal:300}:r.action==='speed'&&r.source==='like'?{...r,enabled:false}:r);g.addPlayer('a','A');
 const keys=run(g,400).map(c=>c.key);assert.ok(keys.length>8);assert.ok(!keys.includes('tipWave')&&!keys.includes('tipSpeed'));
 const off=new Game({mcTips:false},()=>.5);assert.deepEqual(run(off,60),[]);
});
