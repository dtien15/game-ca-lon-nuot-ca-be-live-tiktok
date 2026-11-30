// Library of real TikTok gifts. A gift is chosen by its id, never by its price alone.
import {$,element,api,giftImage} from './ui.js';
const fold=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const PRICES=[['all','Tất cả'],['1','1 xu'],['5','5 xu'],['10','10 xu'],['20','20 xu'],['30','30 xu'],['99','99 xu'],['100','100 xu'],['199','199 xu'],['500','500 xu'],['1000','1.000 xu'],['more','Trên 1.000']];
let catalog=null,price='all',current={};
export async function loadCatalog(force=false){if(!catalog||force)catalog=await api('gifts');return catalog;}
export function catalogSummary(){
 if(!catalog)return '';
 const reference=`Danh mục tham khảo Việt Nam: ${catalog.referenceCount} quà (cập nhật ${catalog.referenceDate.split('-').reverse().join('/')}).`;
 return catalog.roomCount||catalog.observedCount?`${reference} Đã đối chiếu với TikTok: ${catalog.roomCount} quà từ phòng, ${catalog.observedCount} quà đã nhận trên LIVE.`:`${reference} Kết nối LIVE để lấy đúng danh sách của phòng bạn.`;
}
function render(){
 const grid=$('#giftGrid'),query=fold($('#giftSearch').value.trim());grid.replaceChildren();
 const matches=catalog.gifts.filter(g=>(price==='all'||(price==='more'?g.diamondCount>1000:g.diamondCount===Number(price)))&&(!query||fold(g.giftName).includes(query)||g.giftId===query));
 $('#giftNote').textContent=`${matches.length} món. Cùng giá xu nhưng mỗi món là một sự kiện riêng.`;
 for(const gift of matches){
  const used=current.assigned?.get(gift.giftId),card=element('button',used?'gift-card used':'gift-card');card.type='button';card.title=`${gift.giftName} · mã ${gift.giftId}`;
  card.append(giftImage(gift.giftPictureUrl),element('b','',gift.giftName),element('span','coin',gift.diamondCount?`${gift.diamondCount.toLocaleString('vi-VN')} xu`:'? xu'),element('small','',used?`Đã gán: ${used}`:`Mã ${gift.giftId}${gift.verified?' · ✓ TikTok':''}`));
  card.onclick=()=>{$('#giftDialog').close();current.onPick(gift);};grid.append(card);
 }
 if(!matches.length)grid.append(element('p','empty','Không tìm thấy món quà nào'));
}
export async function pickGift({onPick,assigned}){
 await loadCatalog(true);current={onPick,assigned};
 const chips=$('#giftPrices');chips.replaceChildren();
 for(const [value,label]of PRICES){const b=element('button',value===price?'active':'',label);b.type='button';b.onclick=()=>{price=value;for(const o of chips.children)o.classList.toggle('active',o===b);render();};chips.append(b);}
 $('#giftSearch').value='';$('#giftSearch').oninput=render;render();$('#giftDialog').showModal();$('#giftSearch').focus();
}
