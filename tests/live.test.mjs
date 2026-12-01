import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../lib/game.mjs';
import {normalizeLiveEvent} from '../lib/live.mjs';
// Shapes emitted by tiktok-live-connector 2.x (raw protobuf v3 objects).
const user={id:'7001',displayId:'be.mit',nickname:'Bé Mít',avatarThumb:{urlList:['https://p16.tiktokcdn.com/a.jpeg']}};
const common={msgId:'99'};
test('v3 chat, like and member events reach the game',()=>{
 const chat=normalizeLiveEvent('comment',{common,user,content:'2'});assert.equal(chat.userId,'be.mit');assert.equal(chat.comment,'2');assert.equal(chat.avatar,'https://p16.tiktokcdn.com/a.jpeg');
 assert.equal(normalizeLiveEvent('like',{common,user,count:15}).count,15);
 const g=new Game();g.event(chat);assert.equal(g.players.get('be.mit').team,'orca');assert.equal(normalizeLiveEvent('member',{common,user}).nickname,'Bé Mít');
});
test('v3 gift streaks pay only the final total',()=>{
 const data={common,user,repeatCount:5,repeatEnd:0,gift:{type:1,diamondCount:2,name:'Rose'}};assert.equal(normalizeLiveEvent('gift',data),null);
 const e=normalizeLiveEvent('gift',{...data,repeatEnd:1});assert.equal(e.coins,10);assert.equal(e.giftName,'Rose');
 assert.equal(normalizeLiveEvent('gift',{common,user,repeatCount:1,gift:{type:2,diamondCount:500,name:'Big'}}).coins,500);
});
test('events without a sender are ignored and unsafe avatars are dropped',()=>{
 assert.equal(normalizeLiveEvent('like',{common,count:3}),null);
 assert.equal(normalizeLiveEvent('member',{user:{...user,avatarThumb:{urlList:['javascript:alert(1)']}}}).avatar,undefined);
});

test('connecting never asks for the paid room gift list, and errors are explained',async()=>{
 const {liveOptions,describeLiveError}=await import('../lib/live.mjs');
 assert.equal(liveOptions({}).enableExtendedGiftInfo,false);assert.equal(liveOptions({TIKTOK_SIGN_API_KEY:'k'}).signApiKey,'k');
 assert.match(describeLiveError(Error('This endpoint requires a Business plan.')),/Euler/);assert.match(describeLiveError(Error("The requested user isn't online :(")),/chưa LIVE/);assert.equal(describeLiveError(Error('lạ')),'lạ');
});
