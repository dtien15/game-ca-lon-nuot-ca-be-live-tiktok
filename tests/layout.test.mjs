import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,DEFAULTS} from '../lib/game.mjs';
import {layoutFor,WORLD_OFFSET} from '../public/layout.js';
const rng=(s=5)=>()=>((s=(s*16807)%2147483647)/2147483647);
test('the HUD stays on top and the sea reaches the bottom at any top margin',()=>{
 for(const safeTop of [0,170,300]){const L=layoutFor({safeTop});
  assert.equal(L.header.y,safeTop);assert.ok(L.strip.y>=L.header.y+L.header.h);assert.ok(L.world.top+WORLD_OFFSET>L.strip.y+L.strip.h);assert.ok(L.world.bottom+WORLD_OFFSET>1800&&L.world.bottom+WORLD_OFFSET<1920);}
 assert.deepEqual(layoutFor({safeTop:'x'}),layoutFor({safeTop:170}));assert.equal(layoutFor({safeTop:9999}).top,300);
});
test('changing the layout moves fish, food and the boss inside the new area',()=>{
 const g=new Game({},rng());g.setDemo(true);for(let i=0;i<200;i++)g.tick(.05);g.spawnBoss('jellyfish');
 g.updateSettings({safeTop:300});const a=g.arena();
 for(const o of [...g.players.values(),...g.food,...g.items])assert.ok(o.y>=a.top&&o.y<=a.bottom);
 for(let i=0;i<500;i++)g.tick(.05);
 for(const p of g.players.values())assert.ok(p.y>=a.top&&p.y<=a.bottom,`${p.y}`);
 if(g.boss)assert.ok(g.boss.y>a.top-1&&g.boss.y<a.bottom);
});
test('settings can be restored to defaults',()=>{const g=new Game();g.updateSettings({safeTop:0,teamMode:false,musicVolume:3,background:'deep-sea'});g.updateSettings({reset:true});assert.deepEqual(g.settings,{...DEFAULTS});});
