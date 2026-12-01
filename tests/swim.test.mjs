import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,DEFAULTS,migrateSettings} from '../lib/game.mjs';
import {pickMeal,alongWalls,face,propel} from '../lib/swim.mjs';
const rng=(s=21)=>()=>((s=(s*16807)%2147483647)/2147483647);
test('fish swim calmly: few about-turns and little milling on one spot',()=>{
 const g=new Game({bossAuto:false},rng()),seen=new Map();for(let i=0;i<14;i++)g.addPlayer('v'+i,'v'+i);let flips=0,seconds=0,stuck=0,windows=0;
 for(let step=1;step<=1600;step++){g.tick(.05);for(const p of g.players.values()){if(p.deadUntil>g.time){seen.delete(p.id);continue;}const m=seen.get(p.id)??{dir:p.dir,trail:[]};seen.set(p.id,m);seconds+=.05;if(p.dir!==m.dir){flips++;m.dir=p.dir;}
   if(step%6===0){m.trail.push([p.x,p.y]);if(m.trail.length>10){m.trail.shift();windows++;if(Math.hypot(p.x-m.trail[0][0],p.y-m.trail[0][1])<70)stuck++;}}}}
 assert.ok(flips/seconds*60<45,'about-turns per minute '+(flips/seconds*60).toFixed(1));assert.ok(stuck/windows<.15,'milling '+(stuck/windows).toFixed(2));
});
test('a fish stays with its meal instead of swapping for every crumb, but not for ever',()=>{
 const g=new Game({},rng()),p=g.addPlayer('a','A');Object.assign(p,{x:500,y:700,vx:0,vy:0});g.shoal=[];g.food=[{id:1,x:700,y:700},{id:2,x:500,y:920}];
 assert.equal(pickMeal(g,p).id,1);g.food.push({id:3,x:340,y:700});assert.equal(pickMeal(g,p).id,1,'slightly closer is not enough');g.food.push({id:4,x:540,y:700});assert.equal(pickMeal(g,p).id,4,'much closer is');
 g.time+=4;assert.notEqual(pickMeal(g,p).id,4,'gives up on a meal it keeps circling');
});
test('walls bend a fleeing fish smoothly and facing does not tremble',()=>{
 const b={left:0,right:1000,top:0,bottom:1000};assert.ok(alongWalls(b,{x:500,y:500},-1,0)[0]<-.99);assert.ok(alongWalls(b,{x:10,y:500},-1,.3)[0]>0);
 const p={vx:40,vy:0,dir:1};face(p,1);p.vx=-5;face(p,2);assert.equal(p.dir,1);p.vx=-40;face(p,3);assert.equal(p.dir,-1);p.vx=40;face(p,3.2);assert.equal(p.dir,-1);face(p,4);assert.equal(p.dir,1);
 const q={vx:100,vy:0};propel(q,-1,0,100,.05,false);assert.ok(q.vx>90,'turns in an arc');
});
test('rounds default to ten minutes and older saves move there once',()=>{
 assert.equal(DEFAULTS.roundSeconds,600);assert.equal(migrateSettings({version:2,roundSeconds:240,musicVolume:10}).roundSeconds,undefined);assert.equal(migrateSettings({version:2,roundSeconds:240,musicVolume:10}).musicVolume,10);
 assert.equal(migrateSettings({version:2,roundSeconds:420}).roundSeconds,undefined);assert.equal(migrateSettings({version:3,roundSeconds:240}).roundSeconds,240);
});
test('a long round brings a second boss and keeps the sea busy between them',()=>{
 const g=new Game({},rng());g.addPlayer('a','A');const bosses=new Set();let hazardsBetween=0,last=null;
 while(g.phase==='playing'){g.tick(.2);if(g.boss)bosses.add(g.boss.id);if(g.actKey==='boss'&&g.hazard&&g.hazard.id!==last){last=g.hazard.id;hazardsBetween++;}}
 assert.equal(bosses.size,2);assert.ok(hazardsBetween>=1);
});
