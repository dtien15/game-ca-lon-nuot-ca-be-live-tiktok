// TikTok data is normalized in one place so demo, replay and live use identical rules.
// tiktok-live-connector 2.x emits raw v3 protobuf objects (user.displayId, content,
// count, gift.diamondCount); older releases used flat names. Both are accepted.
function avatarOf(u,data){
 const candidates=[u.avatarThumb?.urlList,u.avatarMedium?.urlList,u.profilePicture?.urlList,u.profilePicture?.urls,u.profilePicture?.url,u.profilePictureUrl,data.profilePictureUrl];
 for(const c of candidates){const url=Array.isArray(c)?c.find(x=>/\.(jpe?g|png|webp)/i.test(x))??c[0]:c;if(typeof url==='string'&&url.startsWith('https://'))return url.slice(0,600);}
 return undefined;
}
export function normalizeLiveEvent(type,data){
 const u=data.user??data;const id=u.displayId||u.uniqueId||u.id||u.userId||data.uniqueId||data.userId;
 if(!id||id==='0')return null;
 const msg=data.common?.msgId??data.msgId;
 const base={type,userId:String(id),nickname:u.nickname||data.nickname||String(id),avatar:avatarOf(u,data),eventId:msg&&msg!=='0'?`${type}:${msg}`:undefined};
 if(type==='gift'){
  const gift=data.gift??data.giftDetails??{},extended=data.extendedGiftInfo??{};
  const giftType=Number(gift.type??gift.giftType??data.giftType??extended.type);
  // Streakable gifts report running totals; reward only the final one.
  if(giftType===1&&!data.repeatEnd)return null;
  const unit=Number(gift.diamondCount||data.diamondCount||extended.diamondCount||extended.diamond_count||1);
  const repeatCount=Math.max(1,Number(data.repeatCount)||1),giftId=String(data.giftId||gift.id||extended.id||'');
  const picture=[gift.image?.urlList?.[0],gift.image?.url_list?.[0],gift.icon?.urlList?.[0],extended.image?.url_list?.[0],extended.image?.urlList?.[0],data.giftPictureUrl].find(u=>typeof u==='string'&&u.startsWith('https://'));
  return {...base,coins:unit*repeatCount,unitCoins:unit,repeatCount,giftId:giftId&&giftId!=='0'?giftId:undefined,picture,giftName:gift.name||gift.giftName||data.giftName||extended.name||'Quà'};
 }
 if(type==='comment')return {...base,comment:data.content??data.comment};
 if(type==='like')return {...base,count:data.count||data.likeCount||1};
 return base;
}

const emptyStats=()=>({events:0,members:0,chats:0,gifts:0,diamonds:0,likes:0});
export class LiveBridge {
 constructor(game,catalog=null){this.game=game;this.catalog=catalog;this.stats=emptyStats();this.onCatalog=null;this.connection=null;this.generation=0;this.status={state:'offline',username:'',message:'Chưa kết nối TikTok LIVE',events:0};}
 async disconnect(){this.generation++;const previous=this.connection;this.connection=null;if(previous)await previous.disconnect().catch(()=>{});this.status={...this.status,state:'offline',message:'Đã ngắt kết nối'};}
 resetStats(){this.stats=emptyStats();}
 count(e){
  const s=this.stats;s.events++;
  if(e.type==='member')s.members++;if(e.type==='comment')s.chats++;if(e.type==='like')s.likes+=Number(e.count)||1;
  if(e.type==='gift'){s.gifts+=e.repeatCount??1;s.diamonds+=e.coins;
   // Gifts seen live carry TikTok's real id and price: remember them for the picker.
   if(this.catalog?.observe({giftId:e.giftId,giftName:e.giftName,diamondCount:e.unitCoins,giftPictureUrl:e.picture}))this.onCatalog?.();}
 }
 async refreshGifts(){
  const conn=this.connection;if(!conn||this.status.state!=='connected')throw new Error('Kết nối LIVE trước để lấy danh sách quà của phòng');
  const result=await conn.fetchAvailableGifts(),list=Array.isArray(result)?result:result?.gifts;
  if(conn!==this.connection)return 0;
  const added=this.catalog?.setRoom(list??[])??0;
  if(!added)throw new Error('TikTok không trả về danh sách quà của phòng');
  this.onCatalog?.();return added;
 }
 async connect(username){
  username=String(username??'').trim().replace(/^@/,'');if(!/^[A-Za-z0-9._]{2,64}$/.test(username))throw new Error('Nhập username TikTok, không nhập URL');
  await this.disconnect();const generation=this.generation;
  this.status={state:'connecting',username,message:'Đang tìm phòng LIVE…',events:0,ignored:0};
  try{
   const {TikTokLiveConnection,WebcastEvent,ControlEvent}=await import('tiktok-live-connector');
   if(generation!==this.generation)return;
   const conn=new TikTokLiveConnection(username,{processInitialData:false,enableExtendedGiftInfo:true,...(process.env.TIKTOK_SIGN_API_KEY?{signApiKey:process.env.TIKTOK_SIGN_API_KEY}:{})});this.connection=conn;
   const map={member:WebcastEvent.MEMBER,comment:WebcastEvent.CHAT,like:WebcastEvent.LIKE,share:WebcastEvent.SHARE,gift:WebcastEvent.GIFT,follow:WebcastEvent.FOLLOW};
   for(const [type,event]of Object.entries(map))conn.on(event,data=>{
    if(this.connection!==conn)return;
    try{const e=normalizeLiveEvent(type,data);if(e){this.count(e);this.game.event(e);this.status.events++;}else if(type!=='gift')this.status.ignored=(this.status.ignored??0)+1;}
    catch(error){console.error('Sự kiện TikTok lỗi:',error.message);}
   });
   conn.on(ControlEvent.ERROR,e=>{if(this.connection===conn)this.status.message=String(e?.exception?.message??e?.info??e?.message??'Lỗi kết nối TikTok').slice(0,250);});
   conn.on(ControlEvent.DISCONNECTED,()=>{if(this.connection===conn)this.status={...this.status,state:'offline',message:'Mất kết nối TikTok. Bấm Kết nối để thử lại.'};});
   conn.on(WebcastEvent.STREAM_END,()=>{if(this.connection===conn)this.status={...this.status,state:'offline',message:'Phiên LIVE đã kết thúc'};});
   const result=await conn.connect();
   if(generation!==this.generation){await conn.disconnect();return;}
   this.resetStats();this.game.setDemo(false);for(const id of this.game.players.keys())if(id.startsWith('test-'))this.game.players.delete(id);this.game.paused=false;this.game.newRound();this.status={...this.status,state:'connected',message:`Đã kết nối @${username}`,roomId:String(result.roomId??'')};this.game.log(`Đã kết nối LIVE @${username}`,'event');
   this.refreshGifts().catch(error=>console.warn('Danh sách quà:',error.message));
  }catch(e){if(generation===this.generation)this.status={...this.status,state:'error',message:String(e.message??e).slice(0,300)};throw e;}
 }
}
