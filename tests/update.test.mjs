import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game,bigGift} from '../lib/game.mjs';
import {Profiles} from '../lib/profiles.mjs';
import {GiftCatalog} from '../lib/gifts.mjs';
import {defaultRules} from '../lib/rules.mjs';
import {activeSeason} from '../lib/cosmetics.mjs';
import {updatePowers} from '../lib/powers.mjs';
const reference=JSON.parse(readFileSync(new URL('../assets/gifts/vietnam-gifts.json',import.meta.url),'utf8'));
const room=(settings={})=>{const g=new Game({season:'off',...settings},()=>.5);const a=g.addPlayer('a','A'),b=g.addPlayer('b','B');a.team='shark';b.team='orca';g.time=31;a.shieldUntil=b.shieldUntil=0;a.x=400;a.y=700;b.x=500;b.y=700;return {g,a,b};};

test('150 taps from one viewer release the free ultimate without any command',()=>{
 const {g,a,b}=room();g.rules=defaultRules(new GiftCatalog({reference})).filter(r=>r.action==='wave');b.xp=2000;
 g.event({type:'like',userId:'a',count:149});assert.equal(b.xp,2000);g.event({type:'like',userId:'a',count:1});
 assert.equal(b.xp,1800);assert.ok(b.stunUntil>g.time);assert.ok(g.fx.some(f=>f.kind==='wave'&&f.label.includes('SÓNG THẦN')));
});
test('a wave respects shields and only shortens a Megalodon',()=>{
 const {g,a,b}=room();b.xp=2000;b.guardUntil=g.time+9;g.perform(a,'wave');assert.equal(b.xp,2000);b.guardUntil=0;b.megaUntil=g.time+10;g.perform(a,'wave');assert.equal(b.xp,2000);assert.equal(b.megaUntil,g.time+6);
});
test('taps still count while a fish waits to respawn',()=>{const {g,a}=room();a.deadUntil=g.time+3;g.event({type:'like',userId:'a',count:8});assert.equal(a.xp,2);});
test('a tap or a dash dodges the sneak bite, and a victim gets a breather',()=>{
 for(const escape of [{type:'like',count:1},{type:'comment',comment:'luot'}]){const {g,a,b}=room();g.perform(a,'bite');assert.equal(g.bites.length,1);g.event({...escape,userId:'b'});assert.equal(g.bites.length,0);g.time+=2;updatePowers(g);assert.equal(b.deadUntil,0);
  a.guardUntil=0;g.perform(a,'bite');assert.equal(g.bites.length,0,'the same fish cannot be targeted again at once');}
});
test('a far bigger fish only loses a mouthful to the sneak bite',()=>{const {g,a,b}=room();b.xp=5000;g.perform(a,'bite');g.time+=1.5;updatePowers(g);assert.equal(b.deadUntil,0);assert.equal(b.xp,4600);});
test('large gifts open their own spectacle and lift the whole side',()=>{
 assert.deepEqual([10,99,500,1000].map(c=>bigGift(c)?.action),[undefined,'dragon','poseidon','seagod']);
 const {g,a,b}=room();const mate=g.addPlayer('c','C');mate.team='shark';g.event({type:'gift',userId:'a',coins:500});
 assert.ok(mate.guardUntil>g.time&&mate.xp>=300&&mate.doubleUntil>g.time);assert.equal(b.doubleUntil,0);assert.equal(g.gifts[0].action,'poseidon');assert.ok(g.cues.some(c=>c.action==='poseidon'));
});
test('the red tide helps only a side that is far behind, once',()=>{
 const {g,a,b}=room();g.huntDone=true;g.teamScore={shark:100,orca:1000};g.remaining=g.settings.roundSeconds*.3;updatePowers(g);assert.equal(g.tide.team,'shark');assert.equal(g.multiplier(a),2);assert.equal(g.multiplier(b),1);g.tide=null;updatePowers(g);assert.equal(g.tide,null);
 const even=room().g;even.huntDone=true;even.teamScore={shark:900,orca:1000};even.remaining=even.settings.roundSeconds*.3;updatePowers(even);assert.equal(even.tide,null);
});
test('the hunted king pays a bounty to the hunter or keeps one for surviving',()=>{
 const {g,a,b}=room();g.addPlayer('c','C');g.addPlayer('d','D');b.score=999;g.remaining=g.settings.roundSeconds*.69;updatePowers(g);assert.equal(g.hunt.id,'b');a.xp=9000;assert.ok(g.eat(a,b));assert.equal(g.hunt,null);assert.ok(a.xp>=9500);
 g.hunt={id:'a',until:g.time};const before=a.xp;updatePowers(g);assert.equal(a.xp,before+300);
});
test('looks open at fixed milestones, are worn at once and survive the round',()=>{
 const profiles=new Profiles();const g=new Game({season:'off'},()=>.5);g.profiles=profiles;const tap=(n,at)=>{g.time=at;g.event({type:'like',userId:'real',count:n});};
 tap(500,0);const p=g.players.get('real');assert.equal(p.likes,10,'one burst only counts up to the per-second limit');for(let i=1;i<99;i++)tap(10,i);tap(9,99);assert.deepEqual(p.owned,[]);
 tap(1,100);assert.deepEqual(p.owned,['party']);assert.equal(p.wear.hat,'party');
 g.time=110;g.event({type:'comment',userId:'real',comment:'doi'});assert.equal(p.wear.hat,'');
 g.endRound();assert.equal(profiles.get('real').likes,1000);assert.deepEqual(profiles.get('real').owned,['party']);
 const next=new Game({season:'off'});next.profiles=profiles;assert.deepEqual(next.addPlayer('real','Real').owned,['party']);
});
test('looks never change strength, and the season follows the calendar',()=>{
 const {g,a,b}=room();a.wear={hat:'crown',trail:'gold'};a.xp=b.xp=500;assert.equal(g.canEat(a,b),false);
 assert.equal(activeSeason('auto',new Date(2026,10,19)),'off');assert.equal(activeSeason('auto',new Date(2026,10,29)),'noel');assert.equal(activeSeason('auto',new Date(2027,0,1)),'off');assert.equal(activeSeason('off',new Date(2026,11,24)),'off');
});
test('the interaction awards name the most active free viewers',()=>{const {g}=room();g.event({type:'like',userId:'a',count:10});g.event({type:'comment',userId:'b',comment:'vui qua'});g.endRound();assert.equal(g.summary.awards.tapper.id,'a');assert.equal(g.summary.awards.cheerer.id,'b');});

test('a flood of taps cannot keep a side shielded or the food raining forever',()=>{
 const {g,a}=room();let ults=0,rains=0;const cue=g.cue.bind(g);g.cue=(kind,...rest)=>{if(kind==='ult')ults++;if(kind==='rain')rains++;cue(kind,...rest);};g.rules=[{id:'r',enabled:true,source:'like',action:'rain',likeGoal:50}];
 for(let second=0;second<90;second++){g.time=31+second;for(let i=0;i<30;i++)g.chargeTeam(a.team,30);g.likeRuleProgress(a,500);}
 assert.equal(ults,2);assert.ok(rains>=2&&rains<=3,String(rains));assert.equal(g.teamEnergy[a.team],g.settings.teamGoal);
});
test('a king bitten away pays the hunter, one lost to the sea pays nobody',()=>{
 const {g,a,b}=room();g.huntDone=true;g.hunt={id:'b',until:g.time+20};b.xp=100;g.perform(a,'bite');g.time+=1.5;updatePowers(g);assert.equal(g.hunt,null);assert.ok(a.xp>=500);
 g.hunt={id:'a',until:g.time+20};g.knockOut(a);const before=a.xp;updatePowers(g);assert.equal(g.hunt,null);assert.equal(a.xp,before);
});
