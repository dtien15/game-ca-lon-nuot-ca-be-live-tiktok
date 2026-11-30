// The TikTok gift catalogue. Gifts are identified by TikTok's gift id, because many
// different gifts share one coin price. Sources, from least to most authoritative:
// the saved Vietnam reference list, gifts saved from earlier rooms, gifts seen in
// live events, and the list TikTok reports for the connected room.
const picture=gift=>{
 const image=gift.image;const url=gift.giftPictureUrl||image?.url_list?.[0]||image?.urlList?.[0]||image?.url?.[0]||'';
 return typeof url==='string'&&url.startsWith('https://')?url.slice(0,600):'';
};
export function cleanGift(raw){
 const giftId=String(raw?.giftId??raw?.id??raw?.gift_id??''),giftName=String(raw?.giftName??raw?.name??'').replace(/[\u0000-\u001f]/g,'').trim().slice(0,60);
 if(!/^\d{1,20}$/.test(giftId)||giftId==='0'||!giftName)return null;
 const coins=Number(raw.diamondCount??raw.diamond_count);
 return {giftId,giftName,diamondCount:Number.isFinite(coins)&&coins>0?Math.floor(coins):0,giftPictureUrl:picture(raw)};
}

export class GiftCatalog {
 constructor({reference={gifts:[]},room=[],observed=[]}={}){
  this.referenceDate=reference.sourceUpdated??'';
  this.layers={reference:new Map(),room:new Map(),observed:new Map()};
  this.add('reference',reference.gifts??[]);this.add('room',room);this.add('observed',observed);
  this.live=false;this.merged=null;
 }
 add(layer,list){
  let added=0;
  for(const raw of list??[]){
   const gift=cleanGift(raw);if(!gift)continue;const old=this.layers[layer].get(gift.giftId);
   // A newer record without a price or picture keeps the earlier one.
   this.layers[layer].set(gift.giftId,{...gift,diamondCount:gift.diamondCount||old?.diamondCount||0,giftPictureUrl:gift.giftPictureUrl||old?.giftPictureUrl||''});added++;
  }
  if(added)this.merged=null;return added;
 }
 // Replace the connected room's list with what TikTok just reported.
 setRoom(list){const added=this.add('room',list);if(added)this.live=true;return added;}
 observe(gift){return this.add('observed',[gift]);}
 all(){
  if(!this.merged){
   const merged=new Map();
   for(const layer of ['reference','room','observed'])for(const [id,gift]of this.layers[layer]){const old=merged.get(id);merged.set(id,{...old,...gift,diamondCount:gift.diamondCount||old?.diamondCount||0,giftPictureUrl:gift.giftPictureUrl||old?.giftPictureUrl||'',verified:layer!=='reference'});}
   this.merged=merged;
  }
  return this.merged;
 }
 get(giftId){return this.all().get(String(giftId))??null;}
 list(){return [...this.all().values()].sort((a,b)=>a.diamondCount-b.diamondCount||a.giftName.localeCompare(b.giftName));}
 snapshot(){return {gifts:this.list(),live:this.live,referenceDate:this.referenceDate,referenceCount:this.layers.reference.size,roomCount:this.layers.room.size,observedCount:this.layers.observed.size};}
}
