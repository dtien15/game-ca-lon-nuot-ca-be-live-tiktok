import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../lib/game.mjs';
import {GiftCatalog} from '../lib/gifts.mjs';
import {findBrowser,gameArguments} from '../lib/open-game.mjs';
import {normalizeRules,defaultRules,giftRule,isUntouchedStarter,personalOnly,ACTIONS} from '../lib/rules.mjs';
import {updatePowers} from '../lib/powers.mjs';
import {LiveBridge,normalizeLiveEvent} from '../lib/live.mjs';
const reference=JSON.parse(readFileSync(new URL('../assets/gifts/vietnam-gifts.json',import.meta.url),'utf8'));
const fresh=()=>new GiftCatalog({reference});
const rng=(s=3)=>()=>((s=(s*16807)%2147483647)/2147483647);
const gift=(catalog,name)=>catalog.list().find(g=>g.giftName===name);

test('the catalogue keeps same-priced gifts apart by id',()=>{const c=fresh(),one=c.list().filter(g=>g.diamondCount===1);assert.ok(one.length>10);assert.equal(new Set(one.map(g=>g.giftId)).size,one.length);assert.equal(gift(c,'Rose').giftId,'5655');assert.equal(gift(c,'Rose').diamondCount,1);assert.equal(c.snapshot().live,false);});
test('TikTok data overrides the saved reference, without losing pictures',()=>{const c=fresh();c.setRoom([{id:5655,name:'Rose',diamond_count:2}]);const rose=c.get('5655');assert.equal(rose.diamondCount,2);assert.ok(rose.giftPictureUrl.startsWith('https://'));assert.ok(rose.verified);c.observe({giftId:'999999',giftName:'Moi',diamondCount:7,giftPictureUrl:'javascript:1'});assert.equal(c.get('999999').giftPictureUrl,'');assert.equal(c.observe({giftId:'x',giftName:'hong'}),0);});
test('starter rules bind to exact gifts with catalogue prices',()=>{const c=fresh(),all=defaultRules(c),rules=all.filter(r=>r.source==='gift');assert.equal(rules.length,5);assert.ok(rules.every(r=>r.coins>=1&&r.coins<=10));assert.deepEqual(new Set(all.map(r=>r.source)),new Set(['gift','like','chat','share','follow']));assert.equal(normalizeRules(all,c).length,13);assert.ok(all.every(r=>!ACTIONS[r.action].room||r.source==='like'));for(const r of rules){assert.equal(r.coins,c.get(r.giftId).diamondCount);assert.ok(ACTIONS[r.action]);}assert.deepEqual(normalizeRules(rules,c).map(r=>r.giftId),rules.map(r=>r.giftId));});
test('one gift may only have one rule, and the form cannot fake a price',()=>{const c=fresh(),rule={source:'gift',giftId:'5655',action:'giant',coins:99999,giftName:'gia'};const [saved]=normalizeRules([rule],c);assert.equal(saved.coins,1);assert.equal(saved.giftName,'Rose');assert.throws(()=>normalizeRules([rule,{...rule,action:'bait'}],c),/2 luật/);assert.throws(()=>normalizeRules([{source:'gift',action:'bait'}],c),/chưa chọn/);assert.throws(()=>normalizeRules([{source:'chat',action:'bait',trigger:''}],c),/từ khóa/);assert.throws(()=>normalizeRules([{...rule,action:'xyz'}],c));});
test('each 1-coin gift triggers only its own event',()=>{
 const c=fresh(),rose=gift(c,'Rose'),tiktok=gift(c,'TikTok'),g=new Game({},rng());g.rules=normalizeRules([{source:'gift',giftId:rose.giftId,action:'giant'},{source:'gift',giftId:tiktok.giftId,action:'magnet'}],c);
 const send=(id,x)=>g.event({type:'gift',userId:id,giftId:x.giftId,giftName:x.giftName,coins:1});
 send('a',rose);send('b',tiktok);const a=g.players.get('a'),b=g.players.get('b');assert.ok(a.giantUntil>g.time);assert.equal(a.magnetUntil,0);assert.ok(b.magnetUntil>g.time);assert.equal(b.giantUntil,0);assert.equal(a.xp,30);assert.equal(g.gifts[0].power,'HÓA KHỔNG LỒ');
});
test('gifts without a rule follow price tiers, or only give EXP when disabled',()=>{const g=new Game({},rng());g.event({type:'gift',userId:'a',giftId:'123',coins:5});assert.ok(g.players.get('a').giantUntil>0);g.settings.unmappedGifts=false;g.event({type:'gift',userId:'b',giftId:'124',coins:500});assert.equal(g.players.get('b').megaUntil,0);assert.equal(g.players.get('b').xp,15000);});
test('combo gifts lengthen the effect and disabled rules are ignored',()=>{const c=fresh(),rules=normalizeRules([{source:'gift',giftId:'5655',action:'shield',seconds:5}],c),g=new Game({},rng());g.rules=rules;g.event({type:'gift',userId:'a',giftId:'5655',coins:6,repeatCount:6});assert.equal(g.players.get('a').guardUntil,30);rules[0].enabled=false;assert.equal(giftRule(rules,{giftId:'5655'}),null);});
test('every action runs in a live room',()=>{const g=new Game({},rng());g.setDemo(true);for(const key of Object.keys(ACTIONS)){g.hazard=null;g.boss=null;const p=g.players.get('demo-1');assert.ok(g.perform(p,key),key);for(let i=0;i<20;i++)g.tick(.05);}});
test('chat rules ignore accents and respect their cooldown',()=>{const g=new Game({},rng());g.rules=normalizeRules([{source:'chat',trigger:'bảo vệ, khien',action:'shield',seconds:9}],fresh());g.event({type:'comment',userId:'a',comment:'BAO VE'});const p=g.players.get('a');assert.equal(p.guardUntil,9);g.time=5;g.event({type:'comment',userId:'a',comment:'khiên'});assert.equal(p.guardUntil,9);g.time=31;g.event({type:'comment',userId:'a',comment:'khiên'});assert.equal(p.guardUntil,40);});
test('like, share and follow rules run',()=>{const g=new Game({},rng());g.rules=normalizeRules([{source:'like',likeGoal:30,action:'double'},{source:'share',action:'magnet'},{source:'follow',action:'speed'}],fresh());g.event({type:'like',userId:'a',count:20});const p=g.players.get('a');assert.equal(p.doubleUntil,0);g.event({type:'like',userId:'a',count:20});assert.ok(p.doubleUntil>0);g.event({type:'share',userId:'a'});g.event({type:'follow',userId:'a'});assert.ok(p.magnetUntil>0&&p.boostUntil>=10);});
test('v3 gift events carry id, picture and unit price into stats and catalogue',()=>{const e=normalizeLiveEvent('gift',{user:{displayId:'a'},giftId:'777',repeatCount:3,repeatEnd:1,gift:{type:1,diamondCount:5,name:'X',image:{urlList:['https://p16.tiktokcdn.com/x.png']}}});assert.deepEqual([e.giftId,e.coins,e.unitCoins,e.repeatCount,e.picture],['777',15,5,3,'https://p16.tiktokcdn.com/x.png']);const c=fresh(),bridge=new LiveBridge(new Game(),c);bridge.count(e);assert.deepEqual([bridge.stats.gifts,bridge.stats.diamonds],[3,15]);assert.equal(c.get('777').diamondCount,5);});
test('the game window is started with sound allowed, in whichever browser exists',()=>{
 const env={ProgramFiles:'C:/PF',LOCALAPPDATA:'C:/L'};assert.match(findBrowser(env,()=>true),/chrome\.exe$/);assert.match(findBrowser(env,f=>f.endsWith('msedge.exe')),/msedge\.exe$/);assert.equal(findBrowser(env,()=>false),null);
 const args=gameArguments('http://localhost:3210/overlay','C:/data/game-window');assert.ok(args.includes('--autoplay-policy=no-user-gesture-required'));assert.ok(args.includes('--app=http://localhost:3210/overlay'));assert.ok(args.some(a=>a.startsWith('--user-data-dir=')));
});
test('like powers are counted per viewer',()=>{const g=new Game({},rng());g.rules=normalizeRules([{source:'like',likeGoal:30,action:'double'}],fresh());g.event({type:'like',userId:'a',count:20});g.event({type:'like',userId:'b',count:20});assert.equal(g.players.get('a').doubleUntil,0);assert.equal(g.players.get('b').doubleUntil,0);g.event({type:'like',userId:'b',count:10});assert.ok(g.players.get('b').doubleUntil>0);assert.equal(g.players.get('a').doubleUntil,0);});
test('the guide lists every enabled rule and hiding it frees the sea',()=>{const g=new Game({},rng());g.rules=defaultRules(fresh());assert.equal(g.snapshot().guide.length,11);assert.deepEqual(g.snapshot().roomGoals.map(x=>x.goal),[200,500]);assert.ok(g.guide().every(x=>x.label));const top=g.arena().top;g.updateSettings({showGuide:false});assert.ok(g.arena().top<top-150);});
test('only untouched older starter sets are upgraded',()=>{
 const make=list=>list.split(',').map(x=>{const [key,action]=x.split(':');const source=/^\d+$/.test(key)?'like':key==='khien'?'chat':key==='share'||key==='follow'?key:'gift';return {source,enabled:true,label:'',action,giftName:key,trigger:key,likeGoal:Number(key)};});
 const second=make('Rose:giant,TikTok:zap,GG:treasure,Finger Heart:guardian,Rosa:megalodon,20:speed,60:magnet,khien:shield,share:double,follow:xp');
 assert.ok(isUntouchedStarter(second));assert.equal(isUntouchedStarter(second.slice(1)),false);assert.equal(isUntouchedStarter(second.map((r,i)=>i?r:{...r,action:'xp'})),false);assert.equal(isUntouchedStarter(defaultRules(fresh())),false);
});
test('room events cannot be bought with gifts, and old edited rules become personal',()=>{
 for(const source of ['gift','chat','share','follow'])assert.throws(()=>normalizeRules([{source,giftId:'5655',trigger:'x',action:'treasure'}],fresh()),/cả phòng/);
 const fixed=personalOnly([{source:'gift',giftId:'5655',action:'treasure'},{source:'like',likeGoal:100,action:'treasure'}]);assert.deepEqual(fixed.map(r=>r.action),['shield','treasure']);assert.equal(normalizeRules(fixed,fresh()).length,2);
});
test('a room goal adds up every viewer and waits while the sea is busy',()=>{
 const g=new Game({},rng());g.rules=normalizeRules([{source:'like',likeGoal:100,action:'treasure'}],fresh());
 g.event({type:'like',userId:'a',count:60});assert.equal(g.hazard,null);assert.equal(g.roomGoals()[0].count,60);g.event({type:'like',userId:'b',count:50});assert.equal(g.hazard.key,'treasure');assert.equal(g.roomGoals()[0].count,10);
 g.event({type:'like',userId:'a',count:200});assert.equal(g.roomGoals()[0].count,100);const first=g.hazard.id;g.hazard=null;g.time+=41;g.event({type:'like',userId:'b',count:1});assert.notEqual(g.hazard.id,first);
});
test('personal like goals repeat and wait for a respawning fish',()=>{
 const g=new Game({},rng());g.rules=normalizeRules([{source:'like',likeGoal:20,action:'speed'},{source:'like',likeGoal:60,action:'magnet'}],fresh());
 let rewards=[];const run=g.runRule.bind(g);g.runRule=(p,rule)=>{if(run(p,rule))rewards.push(rule.likeGoal);};
 for(let i=0;i<12;i++){g.time=i;g.event({type:'like',userId:'a',count:10});}assert.deepEqual(rewards,[20,20,20,60,20,20,20,60]);
 rewards=[];const p=g.players.get('a');p.deadUntil=g.time+3;g.event({type:'like',userId:'a',count:20});assert.deepEqual(rewards,[]);p.deadUntil=0;g.event({type:'like',userId:'a',count:1});assert.deepEqual(rewards,[20]);
});
test('a sneaky bite swallows the nearest unprotected enemy, even a bigger one',()=>{
 const g=new Game({},rng()),a=g.addPlayer('a','A'),b=g.addPlayer('b','B'),c=g.addPlayer('c','C');a.team='shark';b.team=c.team='orca';g.time=20;for(const p of [a,b,c])p.shieldUntil=0;a.x=100;a.y=500;b.x=200;b.y=500;b.xp=500;c.x=900;c.y=500;
 g.perform(a,'bite');assert.equal(b.deadUntil,0,'the bite is announced first');g.time+=1.5;updatePowers(g);assert.ok(b.deadUntil>g.time);assert.equal(c.deadUntil,0);assert.equal(a.x,200);assert.equal(a.xp,90);assert.equal(b.xp,410);
 c.guardUntil=g.time+9;a.guardUntil=0;const before=a.xp;g.perform(a,'bite');assert.equal(c.deadUntil,0);assert.equal(a.xp,before+150);
});
