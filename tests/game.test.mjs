import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,levelFor,powerFor} from '../lib/game.mjs';
import {normalizeLiveEvent} from '../lib/live.mjs';
// Single-side rules are tested without teams; team rules live in teams.test.mjs.
const make=()=>new Game({teamMode:false},()=>.5);
test('new players have a short protection in both directions',()=>{
 const g=make(),a=g.addPlayer('a','A'),b=g.addPlayer('b','B');a.xp=10000;
 assert.equal(a.shieldUntil,6);assert.equal(g.canEat(a,b),false);g.time=5.99;assert.equal(g.canEat(a,b),false);g.time=6;assert.equal(g.canEat(a,b),true);
 a.shieldUntil=40;assert.equal(g.canEat(a,b),false);a.shieldUntil=0;b.shieldUntil=40;assert.equal(g.canEat(a,b),false);
});
test('repeat join never renews initial protection or XP',()=>{const g=make(),a=g.addPlayer('a','A');a.xp=100;g.time=40;assert.equal(g.addPlayer('a','A'),a);assert.equal(a.shieldUntil,6);assert.equal(a.xp,100);});
test('like cap, comment cooldown and share cooldown are enforced',()=>{
 const g=make();g.event({type:'like',userId:'a',count:500});const a=g.players.get('a');assert.equal(a.xp,2);g.event({type:'like',userId:'a',count:20});assert.equal(a.xp,2);
 g.time=1;g.event({type:'like',userId:'a',count:20});assert.equal(a.xp,5);
 g.event({type:'comment',userId:'a',comment:'hello'});g.event({type:'comment',userId:'a',comment:'hello'});assert.equal(a.xp,15);
 g.event({type:'share',userId:'a'});g.event({type:'share',userId:'a'});assert.equal(a.xp,75);
 g.time=31;g.event({type:'share',userId:'a'});assert.equal(a.xp,135);
});
test('TikTok event ids are idempotent',()=>{const g=make();const e={type:'gift',userId:'a',coins:10,eventId:'gift-1'};g.event(e);g.event(e);assert.equal(g.players.get('a').xp,300);});
test('gift streak is rewarded once at its final total',()=>{
 const data={user:{uniqueId:'a',nickname:'A'},giftDetails:{giftType:1,diamondCount:2,giftName:'Rose'},repeatCount:5,repeatEnd:false};assert.equal(normalizeLiveEvent('gift',data),null);
 const e=normalizeLiveEvent('gift',{...data,repeatEnd:true});assert.equal(e.coins,10);assert.equal(e.giftName,'Rose');const g=make();g.event(e);assert.equal(g.players.get('a').xp,300);
});
test('bigger gifts are always worth more and timed buffs stay bounded',()=>{
 const worth=coins=>{const g=make();g.event({type:'gift',userId:'a',coins});return g.players.get('a').score;};
 assert.ok(worth(1)<worth(84)&&worth(84)<worth(500)&&worth(500)<worth(30000));assert.ok(worth(30)>60*10,'a 30 coin gift beats a full minute of tapping');
 const g=make();for(let i=0;i<9;i++)g.event({type:'gift',userId:'a',coins:999999});const p=g.players.get('a');assert.equal(p.xp,1000000);assert.equal(p.boostUntil,30);assert.equal(p.giantUntil,45);assert.equal(p.megaUntil,40);assert.ok(g.allies.length<=8);
});
test('being eaten keeps most XP and gives a short respawn shield',()=>{
 const g=make(),a=g.addPlayer('a','A'),b=g.addPlayer('b','B');a.xp=10000;b.xp=400;g.time=31;assert.ok(g.eat(a,b));assert.equal(b.xp,328);assert.equal(b.deadUntil,34);assert.equal(b.shieldUntil,40);assert.equal(a.kills,1);assert.equal(b.deaths,1);assert.equal(g.eat(a,b),false);
 g.time=35;g.tick(.05);assert.equal(b.deadUntil,0);assert.equal(g.canEat(a,b),false);b.shieldUntil=a.eatAfter=0;b.x=100;assert.equal(g.canEat(a,b),true);
});
test('equal strength fish cannot eat each other',()=>{const g=make(),a=g.addPlayer('a','A'),b=g.addPlayer('b','B');g.time=31;a.xp=b.xp=100;assert.equal(g.canEat(a,b),false);assert.equal(g.canEat(b,a),false);});
test('pause freezes protection, countdown, movement and interactions',()=>{const g=make(),a=g.addPlayer('a','A');g.paused=true;const snapshot=g.snapshot();g.tick(.2);g.event({type:'gift',userId:'a',coins:100});assert.deepEqual(g.snapshot(),snapshot);assert.equal(a.xp,0);});
test('comments cannot choose a fish outside XP progression',()=>{const g=make();for(let i=1;i<=18;i++){g.event({type:'comment',userId:'a',comment:`ca ${i}`});assert.equal(g.players.get('a').species,8);}});

test('manual join mode requires vao; capacity does not evict existing players',()=>{const g=make();g.settings.autoJoin=false;g.event({type:'like',userId:'a'});assert.equal(g.players.size,0);g.event({type:'comment',userId:'a',comment:'vào'});assert.equal(g.players.size,1);g.settings.maxPlayers=1;assert.equal(g.addPlayer('b','B'),null);assert.ok(g.addPlayer('a','A'));});
test('like goal produces food rain without unbounded food growth',()=>{const g=make();g.settings.likeGoal=50;g.event({type:'like',userId:'a',count:500});assert.equal(g.rainUntil,15);assert.equal(g.likes,0);for(let i=0;i<10;i++)g.seedFood(100);assert.equal(g.food.length,160);});
test('round results are frozen, persisted in history and reset after intermission',()=>{const g=make(),a=g.addPlayer('a','A');a.xp=100;g.remaining=.01;g.tick(.05);assert.equal(g.phase,'results');assert.equal(g.results[0].xp,100);g.event({type:'gift',userId:'a',coins:100});assert.equal(a.xp,100);for(let i=0;i<91;i++)g.tick(.2);assert.equal(g.phase,'playing');assert.equal(g.round,2);assert.equal(a.xp,0);assert.equal(g.history[0].results[0].xp,100);assert.equal(g.history.length,1);assert.ok(a.shieldUntil>g.time);});
test('settings reject invalid values and clamp unsafe values',()=>{const g=make();assert.throws(()=>g.updateSettings({likeXP:'bad'}));g.updateSettings({protectionSeconds:500,maxPlayers:9999,eatRatio:0});assert.equal(g.settings.protectionSeconds,60);assert.equal(g.settings.maxPlayers,200);assert.equal(g.settings.eatRatio,1.05);assert.throws(()=>g.updateSettings({maxPlayers:20,likeXP:'x'}));assert.equal(g.settings.maxPlayers,200);});
test('demo starts everyone as minnows and is removed completely when disabled',()=>{const g=make();g.setDemo(true);assert.equal(g.players.size,18);assert.ok([...g.players.values()].every(p=>p.species===8&&p.xp===0));g.addPlayer('real','Real');g.setDemo(false);assert.deepEqual([...g.players.keys()],['real']);});
test('simulation remains bounded and finite across a full round',()=>{const g=new Game({teamMode:false,roundSeconds:240},()=>.5);g.setDemo(true);for(let i=0;i<6500;i++)g.tick(.05);for(const p of g.players.values()){assert.ok(Number.isFinite(p.xp)&&Number.isFinite(p.x)&&Number.isFinite(p.y));assert.ok(p.x>=45&&p.x<=1035);assert.ok(p.y>=105&&p.y<=1510);}assert.ok(g.round>=2);assert.ok(g.food.length<=250);assert.ok(g.fx.length<=80);assert.ok(levelFor(1000)>levelFor(0));assert.ok(powerFor(1000)>powerFor(0));});
