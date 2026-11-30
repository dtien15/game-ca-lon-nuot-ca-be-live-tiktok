// Host-defined interaction rules: "when this happens, do that".
export const SOURCES=Object.freeze({gift:'Quà tặng',chat:'Bình luận',like:'Tim',share:'Chia sẻ',follow:'Theo dõi'});
// seconds: default length (0 = instant). room: affects everyone, so viewers share a cooldown.
export const ACTIONS=Object.freeze({
 bait:{short:'Khiên nhỏ',name:'Mồi vàng',hint:'Khiên ngắn cho cá',seconds:3,tier:1},
 xp:{short:'Lớn nhanh',name:'Cộng EXP',hint:'Cá lớn thêm ngay',seconds:0,tier:1,amount:300},
 speed:{short:'Tăng tốc',name:'Tăng tốc',hint:'Cá bơi nhanh',seconds:10,tier:1},
 shield:{short:'Khiên',name:'Khiên thần',hint:'Không bị ăn',seconds:9,tier:2},
 magnet:{short:'Hút mồi',name:'Nam châm hút mồi',hint:'Hút thức ăn quanh cá',seconds:12,tier:2},
 double:{short:'Điểm ×2',name:'Điểm ×2',hint:'Nhân đôi điểm',seconds:15,tier:2},
 zap:{short:'Giật điện',name:'Phóng điện',hint:'Giật choáng cá địch ở gần',seconds:3,tier:2},
 bite:{short:'Cắn lén',name:'Cắn lén cá địch',hint:'Lao tới nuốt ngay con cá địch gần nhất',seconds:0,tier:2},
 random:{short:'Bí ẩn',name:'Sức mạnh ngẫu nhiên',hint:'Khiên, nam châm hoặc phóng điện',seconds:10,tier:2},
 giant:{short:'Khổng lồ',name:'Hóa khổng lồ',hint:'Cá to và mạnh hơn',seconds:15,tier:3},
 ult:{short:'Cả phe xông lên',name:'Tổng tấn công phe',hint:'Cả phe tăng tốc và có khiên',seconds:0,tier:3,room:true},
 rain:{short:'Mưa mồi',name:'Mưa thức ăn',hint:'Thức ăn đầy biển',seconds:0,tier:3,room:true},
 treasure:{short:'Mưa vàng',name:'Mưa kho báu',hint:'Vàng và kim cương rơi',seconds:0,tier:3,room:true},
 mines:{short:'Thủy lôi',name:'Bãi thủy lôi',hint:'Thả thủy lôi khắp biển',seconds:0,tier:3,room:true},
 whirl:{short:'Xoáy nước',name:'Xoáy nước',hint:'Hút cả đàn, giữa tâm có rương',seconds:0,tier:3,room:true},
 jelly:{short:'Sứa độc',name:'Đàn sứa độc',hint:'Sứa làm tê liệt',seconds:0,tier:3,room:true},
 ink:{short:'Mực đen',name:'Mực đen phủ biển',hint:'Che mờ cả màn',seconds:0,tier:3,room:true},
 guardian:{short:'Gọi hộ vệ',name:'Gọi cá hộ vệ',hint:'Hóa khổng lồ và có hộ vệ săn địch',seconds:15,tier:4},
 boss:{short:'Gọi boss',name:'Gọi boss',hint:'Boss xuất hiện ngay',seconds:0,tier:4,room:true},
 megalodon:{short:'Megalodon',name:'Hóa Megalodon',hint:'Nuốt mọi cá, kèm 3 hộ vệ',seconds:20,tier:5},
 wave:{short:'Sóng Thần',name:'Tuyệt chiêu Sóng Thần',hint:'Vòng sóng quanh cá làm choáng và cắn EXP cá địch',seconds:0,tier:3},
 dragon:{short:'Long Ngư',name:'Long Ngư Giáng Thế',hint:'Megalodon, sóng lớn, cả phe được buff',seconds:20,tier:5},
 poseidon:{short:'Poseidon',name:'Thần Poseidon',hint:'Như Long Ngư, cả phe thêm EXP và điểm ×2',seconds:25,tier:5},
 seagod:{short:'Thần Biển',name:'Thần Biển Thức Tỉnh',hint:'Sóng quét cả biển, cả phe bùng nổ, mưa mồi',seconds:30,tier:5}
});
const text=(v,n)=>String(v??'').replace(/[\u0000-\u001f]/g,'').trim().slice(0,n);
export const fold=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').trim().toLowerCase();

export function normalizeRules(input,catalog){
 if(!Array.isArray(input))throw new Error('Danh sách luật không hợp lệ');
 if(input.length>300)throw new Error('Tối đa 300 luật');
 const gifts=new Set(),ids=new Set();
 return input.map((raw,index)=>{
  const at=`Luật ${index+1}`;
  if(!SOURCES[raw?.source])throw new Error(`${at}: loại sự kiện không hợp lệ`);
  if(!ACTIONS[raw.action])throw new Error(`${at}: hành động không hợp lệ`);
  let id=text(raw.id,60)||`rule-${index}`;while(ids.has(id))id+='-x';ids.add(id);
  if(ACTIONS[raw.action].room&&raw.source!=='like')throw new Error(`${at}: “${ACTIONS[raw.action].name}” là hiệu ứng cả phòng, chỉ đặt ở mục Tim`);
  const seconds=Number(raw.seconds??ACTIONS[raw.action].seconds),amount=Number(raw.amount??ACTIONS[raw.action].amount??0);
  const rule={id,enabled:raw.enabled!==false,source:raw.source,action:raw.action,seconds:Number.isFinite(seconds)?Math.max(0,Math.min(120,seconds)):0,amount:Number.isFinite(amount)?Math.max(0,Math.min(100000,Math.floor(amount))):0,label:text(raw.label,40)};
  if(rule.source==='gift'){
   const giftId=text(raw.giftId,20);
   if(giftId){
    if(!/^\d+$/.test(giftId))throw new Error(`${at}: mã quà không hợp lệ`);
    if(gifts.has(giftId))throw new Error(`Món quà “${text(raw.giftName,60)||giftId}” đang có 2 luật. Mỗi món quà chỉ một sự kiện.`);
    gifts.add(giftId);
   }else if(rule.enabled)throw new Error(`${at}: chưa chọn món quà`);
   const known=catalog?.get(giftId);
   // Name, price and picture always follow the catalogue, never the form.
   Object.assign(rule,{giftId,giftName:known?.giftName??text(raw.giftName,60),coins:known?.diamondCount??Math.max(0,Math.floor(Number(raw.coins)||0)),picture:known?.giftPictureUrl??(String(raw.picture??'').startsWith('https://')?text(raw.picture,600):'')});
  }
  if(rule.source==='chat'){rule.trigger=text(raw.trigger,120);rule.match=raw.match==='contains'?'contains':'exact';if(!rule.trigger&&rule.enabled)throw new Error(`${at}: chưa nhập từ khóa bình luận`);}
  if(rule.source==='like')rule.likeGoal=Math.max(1,Math.min(1000000,Math.floor(Number(raw.likeGoal)||100)));
  return rule;
 });
}

// Starter set. Simple powers are free (likes, comment, share, follow); the strong ones
// cost 1–10 coins because viewers rarely send expensive gifts. Gift ids are looked up
// by name so each rule stays bound to one exact gift.
const STARTER_GIFTS=[['Rose','giant',10],['TikTok','zap',3],['GG','bite',0],['Finger Heart','guardian',12],['Rosa','megalodon',15]];
const STARTER_FREE=[{source:'like',likeGoal:20,action:'speed',seconds:8},{source:'like',likeGoal:60,action:'magnet',seconds:10},{source:'like',likeGoal:150,action:'wave',seconds:0},{source:'like',likeGoal:200,action:'rain',seconds:0},{source:'like',likeGoal:500,action:'treasure',seconds:0},{source:'chat',trigger:'khien',match:'exact',action:'shield',seconds:6},{source:'share',action:'double',seconds:15},{source:'follow',action:'xp',seconds:0,amount:500}];
export function defaultRules(catalog){
 const list=catalog.list();
 const gifts=STARTER_GIFTS.flatMap(([name,action,seconds])=>{const gift=list.find(g=>g.giftName.toLowerCase()===name.toLowerCase());return gift?[{id:`gift-${gift.giftId}`,enabled:true,source:'gift',giftId:gift.giftId,giftName:gift.giftName,coins:gift.diamondCount,picture:gift.giftPictureUrl,action,seconds,amount:0,label:''}]:[];});
 return [...gifts,...STARTER_FREE.map((r,i)=>({id:`free-${i}`,enabled:true,amount:0,label:'',...r}))];
}
// Earlier starter sets. A copy the host never edited moves to the current one.
const OLD_STARTERS=[
 'Rose:bait,TikTok:speed,GG:shield,Finger Heart:magnet,Rosa:zap,Perfume:rain,Doughnut:giant,Confetti:guardian,Money Gun:megalodon,Galaxy:megalodon',
 'Rose:giant,TikTok:zap,GG:treasure,Finger Heart:guardian,Rosa:megalodon,20:speed,60:magnet,khien:shield,share:double,follow:xp',
 'Rose:giant,TikTok:zap,GG:shield,Finger Heart:guardian,Rosa:megalodon,20:speed,60:magnet,200:rain,500:treasure,khien:shield,share:double,follow:xp',
 'Rose:giant,TikTok:zap,GG:bite,Finger Heart:guardian,Rosa:megalodon,20:speed,60:magnet,200:rain,500:treasure,khien:shield,share:double,follow:xp'
];
const signature=rules=>rules.map(r=>`${r.source==='gift'?r.giftName:r.source==='chat'?r.trigger:r.source==='like'?r.likeGoal:r.source}:${r.action}`).join();
export const isUntouchedStarter=rules=>Array.isArray(rules)&&rules.every(r=>r.enabled!==false&&!r.label)&&OLD_STARTERS.includes(signature(rules));
// Room-wide powers used to be allowed anywhere; an edited rule keeps working with a personal one.
export const personalOnly=rules=>rules.map(r=>r.source!=='like'&&ACTIONS[r.action]?.room?{...r,action:'shield',seconds:ACTIONS.shield.seconds,label:''}:r);
export function giftRule(rules,event){
 const on=rules.filter(r=>r.enabled&&r.source==='gift');
 if(event.giftId)return on.find(r=>r.giftId===String(event.giftId))??null;
 // Events without an id can only be matched when the name is unambiguous.
 const named=on.filter(r=>r.giftName.toLowerCase()===String(event.giftName??'').toLowerCase());return named.length===1?named[0]:null;
}
export function chatRule(rules,comment){
 const said=fold(comment);if(!said)return null;
 return rules.find(r=>r.enabled&&r.source==='chat'&&r.trigger.split(',').map(fold).filter(Boolean).some(word=>r.match==='contains'?said.includes(word):said===word))??null;
}
