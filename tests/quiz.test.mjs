import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../lib/game.mjs';
import {WORDS,PRIZES,LATE_XP,QUIZ_SECONDS,squash} from '../lib/quiz.mjs';
import {lineFor} from '../public/mc.js';
const room=(n=8,settings={})=>{const g=new Game({bossAuto:false,...settings},()=>.5);for(let i=0;i<n;i++)g.addPlayer('p'+i,'P'+i);g.time=20;return g;};
const say=(g,id,comment)=>g.event({type:'comment',userId:id,comment});
const run=(g,seconds)=>{for(let i=0;i<seconds*10;i++)g.tick(.1);};
test('no quiz word is a game command, and every word has its own voice line',()=>{
 const commands=['1','2','danh','boss','san','tron','trai','phai','len','xuong','auto','luot','dash','skill','doi','mac','vet','vao','join','khien','shark','orca'];
 const spoken=JSON.parse(readFileSync(new URL('../assets/game/voice/lines.json',import.meta.url),'utf8')).lines;
 for(const w of WORDS){assert.ok(!commands.includes(w.key),w.key);assert.equal(squash(w.show),w.key);const key=lineFor({kind:'quiz',key:w.key},{});assert.ok(spoken[key],key);assert.ok(spoken[key][0].text.toLowerCase().includes(w.show.toLowerCase()),spoken[key][0].text);}
 assert.ok(spoken.quizWin&&spoken.quizNone);
});
test('the five fastest are rewarded in order, later answers earn a little, once each',()=>{
 const g=room();assert.ok(g.startQuiz());assert.equal(g.startQuiz(),false,'one at a time');const word=g.quiz.word;
 say(g,'p0','sai bét');assert.equal(g.quiz.winners.length,0);
 for(let i=0;i<7;i++)say(g,'p'+i,i%2?word.toLowerCase():'  '+squash(word).toUpperCase()+' !');
 assert.deepEqual(g.quiz.winners.map(w=>w.id),['p0','p1','p2','p3','p4']);
 const first=g.players.get('p0'),late=g.players.get('p6');assert.ok(first.xp>=PRIZES[0].xp&&first.guardUntil>g.time&&first.boostUntil>g.time);assert.ok(late.xp>=LATE_XP&&late.xp<PRIZES[4].xp);
 const before=first.xp;say(g,'p0',word);assert.equal(first.xp,before);
});
test('a quiz closes on time, shows the result, then clears',()=>{
 const g=room(2);g.startQuiz();run(g,QUIZ_SECONDS+.5);assert.equal(g.quiz.done,true);assert.ok(g.cues.some(c=>c.kind==='quizEnd'&&c.won===false));const word=g.quiz.word;say(g,'p0',word);assert.equal(g.quiz.winners.length,0);run(g,5);assert.equal(g.quiz,null);
});
test('quizzes arrive on their own, never repeat a word back to back and can be switched off',()=>{
 let seed=7;const g=new Game({bossAuto:false},()=>((seed=(seed*16807)%2147483647)/2147483647));g.addPlayer('a','A');const words=[];let last=null;
 for(let i=0;i<5000;i++){g.tick(.1);if(g.quiz&&g.quiz.id!==last){last=g.quiz.id;words.push(g.quiz.key);}}
 assert.ok(words.length>=4,String(words.length));for(let i=1;i<words.length;i++)assert.notEqual(words[i],words[i-1]);
 const off=new Game({quiz:false,bossAuto:false});off.addPlayer('a','A');run(off,200);assert.equal(off.quiz,null);
});
test('a host chat rule keeps its word, and the snapshot is safe to send',()=>{
 const g=room(1);g.rules=[{id:'r',enabled:true,source:'chat',trigger:WORDS.slice(1).map(w=>w.show).join(','),match:'exact',action:'shield'}];assert.ok(g.startQuiz());assert.equal(g.quiz.key,WORDS[0].key);
 const sent=JSON.parse(JSON.stringify(g.snapshot())).quiz;assert.equal(sent.word,WORDS[0].show);assert.equal(sent.correct,0);assert.equal(sent.answered,undefined);
});
