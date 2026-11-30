import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS,crowdLevel,spotlight,effectDetail} from '../public/clarity.js';
import {Effects} from '../public/fx.js';
const players=Array.from({length:120},(_,i)=>({id:'p'+i,giantForm:i===7,megaForm:false}));
const state={players,gifts:[{player:'p50'},{player:'p60'}],leaderboard:players.slice(0,10),fx:[]};
test('crowd levels follow room size and trim progressively',()=>{assert.deepEqual([1,35,36,70,71,200].map(crowdLevel),[0,0,1,1,2,2]);for(const key of Object.keys(LEVELS[0]))assert.ok(LEVELS[2][key]<=LEVELS[1][key]&&LEVELS[1][key]<=LEVELS[0][key],key);});
test('spotlight holds the selection, gifters, gift forms and the top five',()=>{const spot=spotlight(state,'p99');assert.deepEqual([...spot],['p99','p60','p50','p7','p0','p1','p2','p3','p4']);});
test('busy rooms keep gifts and big moments but quieten unwatched fish',()=>{const spot=spotlight(state);
 assert.equal(effectDetail({kind:'xp',player:'p80'},0,spot),'show');assert.equal(effectDetail({kind:'xp',player:'p0'},2,spot),'skip');
 assert.equal(effectDetail({kind:'eat',player:'p80',predator:'p90',power:40,label:''},2,spot),'sound');assert.equal(effectDetail({kind:'eat',player:'p80',predator:'p0',power:40,label:''},2,spot),'show');assert.equal(effectDetail({kind:'eat',player:'p80',power:400},2,spot),'show');
 for(const kind of ['gift','boom','treasure','bossStrike','swarm'])assert.equal(effectDetail({kind,player:'p80'},2,spot),'show',kind);});
test('a packed room never exceeds its word and splash budget',()=>{
 const fx=new Effects({}),audio={play(){}};fx.primed=true;
 const events=[];for(let i=0;i<120;i++){events.push({id:i*2+1,kind:'swarm',label:'ĐÀN CẮN!',x:(i%10)*100,y:Math.floor(i/10)*90});events.push({id:i*2+2,kind:'eat',label:'',power:500,player:'p'+i,x:(i%10)*100,y:Math.floor(i/10)*90});}
 fx.consume({...state,fx:events},audio);
 assert.ok(fx.parts.filter(p=>p.type==='word').length<=LEVELS[2].words);assert.ok(fx.parts.filter(p=>['chomp','crunch','gulp'].includes(p.name)).length<=LEVELS[2].splats);
 fx.word('HẠ THỦ LĨNH!',0,0,'#fff',40,{keep:true});assert.ok(fx.parts.some(p=>p.text==='HẠ THỦ LĨNH!'));
});
