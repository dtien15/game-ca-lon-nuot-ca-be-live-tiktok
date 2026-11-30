// "Cài đặt tương tác": one list of rules on the left, one editor on the right.
import {$,$$,element,api,run,toast,giftImage} from './ui.js';
import {pickGift,loadCatalog,catalogSummary} from './gift-picker.js';
const GLYPH={chat:'💬',like:'♥',share:'↗',follow:'＋',gift:'🎁'};
let rules=[],actions={},sources={},source='gift',selected=null,timer,saving=Promise.resolve(),getState=()=>null;

const complete=r=>r.source==='gift'?!!r.giftId:r.source==='chat'?!!r.trigger?.trim():true;
const label=r=>r.label||actions[r.action]?.name;
const title=r=>r.source==='gift'?r.giftName||'Chưa chọn quà':r.source==='chat'?r.trigger||'Chưa nhập từ khóa':r.source==='like'?`${actions[r.action]?.room?'Cả phòng, mỗi':'Mỗi người, mỗi'} ${r.likeGoal} tim`:`Mỗi lượt ${sources[r.source].toLowerCase()}`;
const assigned=except=>new Map(rules.filter(r=>r.source==='gift'&&r.giftId&&r!==except).map(r=>[r.giftId,label(r)]));

async function save(){
 clearTimeout(timer);$('#ruleState').textContent='Đang lưu…';
 // Unfinished drafts stay on screen and are saved once they are complete.
 saving=saving.catch(()=>{}).then(()=>api('rules',{rules:rules.filter(complete)}));
 try{await saving;$('#ruleState').textContent=rules.every(complete)?'✓ Đã lưu':'✓ Đã lưu · còn luật chưa điền đủ';}
 catch(e){$('#ruleState').textContent='Chưa lưu được';toast(e.message,true);throw e;}
}
function changed(redraw=false){clearTimeout(timer);timer=setTimeout(()=>save().catch(()=>{}),450);renderList();if(redraw)renderEditor();}

function renderList(){
 for(const b of $$('#sourceTabs button')){const n=rules.filter(r=>r.source===b.dataset.source).length;b.classList.toggle('active',b.dataset.source===source);b.replaceChildren(sources[b.dataset.source]??'',element('small','',n?String(n):''));}
 const query=$('#ruleSearch').value.trim().toLowerCase(),box=$('#ruleIndex');box.replaceChildren();
 const shown=rules.filter(r=>r.source===source&&(!query||`${title(r)} ${label(r)} ${r.coins??''} ${r.giftId??''}`.toLowerCase().includes(query)));
 if(source==='gift')shown.sort((a,b)=>a.coins-b.coins||title(a).localeCompare(title(b)));
 $('#ruleCount').textContent=shown.length?`(${shown.length})`:'';
 for(const r of shown){
  const item=element('button',`rule-item${r===selected?' active':''}${r.enabled?'':' off'}`);item.type='button';
  const text=element('span');text.append(element('b','',title(r)),element('small','',`→ ${label(r)}${r.enabled?'':' (đang tắt)'}`));
  item.append(r.source==='gift'&&r.picture?giftImage(r.picture):element('i','glyph',GLYPH[r.source]),text);
  if(r.source==='gift')item.append(element('span','coin',`${r.coins} xu`));
  item.onclick=()=>{selected=r;renderList();renderEditor();};box.append(item);
 }
 if(!shown.length)box.append(element('p','empty',query?'Không tìm thấy luật':'Chưa có luật. Bấm “+ Thêm luật”.'));
}
function field(text,input){const l=element('label','',text);l.append(input);return l;}
function numberInput(value,min,max,onValue){const i=element('input');i.type='number';i.min=min;i.max=max;i.value=value;i.oninput=()=>{if(i.value!==''&&i.checkValidity()){onValue(Number(i.value));changed();}};return i;}
function renderEditor(){
 const box=$('#ruleEditor');box.replaceChildren();const r=selected;
 if(!r||r.source!==source){box.append(element('p','empty','Chọn một luật bên trái, hoặc thêm luật mới.'));return;}
 const head=element('div','card-head'),on=element('label','toggle inline'),check=element('input','switch');check.type='checkbox';check.checked=r.enabled;check.onchange=()=>{r.enabled=check.checked;changed();};on.append(check,element('span','','Bật luật'));
 const tools=element('div','row'),test=element('button','btn secondary small','▶ Thử luật'),remove=element('button','btn danger small','Xóa');
 test.type=remove.type='button';test.onclick=run(()=>tryRule(r));
 remove.onclick=()=>{if(!confirm(`Xóa luật “${title(r)}”?`))return;rules.splice(rules.indexOf(r),1);selected=rules.find(x=>x.source===source)??null;changed(true);};
 tools.append(on,test,remove);head.append(element('h2','','Sửa luật'),tools);
 const when=element('div','panel'),then=element('div','panel');when.append(element('h3','','Khi người xem…'));then.append(element('h3','','Thì trong game…'));
 if(r.source==='gift'){
  const choose=element('button','gift-choice');choose.type='button';
  if(r.giftId){const text=element('span');text.append(element('b','',r.giftName),element('small','',`Mã quà ${r.giftId}`));choose.append(giftImage(r.picture),text,element('span','coin',`${r.coins} xu`));}else choose.append(element('span','','Chọn món quà từ thư viện'));
  choose.onclick=run(()=>pickGift({assigned:assigned(r),onPick:g=>{const other=rules.find(x=>x!==r&&x.giftId===g.giftId);if(other){selected=other;renderList();renderEditor();toast(`${g.giftName} đã có luật, mở luật đó`);return;}setGift(r,g);changed(true);}}));
  when.append(element('label','','Tặng món quà'),choose,element('p','help','Game nhận đúng theo mã quà, không nhầm với món khác cùng số xu.'));
 }
 if(r.source==='chat'){
  const word=element('input');word.value=r.trigger??'';word.maxLength=120;word.placeholder='Ví dụ: khien, bảo vệ';word.oninput=()=>{r.trigger=word.value;changed();};
  const match=element('select');match.append(new Option('Đúng nguyên câu','exact'),new Option('Có chứa từ này','contains'));match.value=r.match??'exact';match.onchange=()=>{r.match=match.value;changed();};
  when.append(field('Bình luận từ khóa (cách nhau bằng dấu phẩy)',word),field('Cách khớp',match),element('p','help','Không phân biệt dấu và chữ hoa. Mỗi người chờ 30 giây giữa hai lần.'));
 }
 if(r.source==='like')when.append(field(actions[r.action].room?'Cả phòng cộng đủ số tim':'Một người thả đủ số tim',numberInput(r.likeGoal,1,1000000,v=>r.likeGoal=v)),element('p','help',actions[r.action].room?'Tim của mọi người cộng chung. Đủ mốc là cả phòng được sự kiện, rồi đếm lại.':'Tính riêng cho từng người. Đủ mốc là nhận hiệu ứng, thả tiếp thì nhận lại.'));
 if(r.source==='share'||r.source==='follow')when.append(element('p','help',`Chạy khi có người ${sources[r.source].toLowerCase()} phiên LIVE. Phần thưởng mặc định vẫn giữ.`));
 const select=element('select');
 // Room events belong to like goals; gifts and the other triggers are personal.
 for(const [room,name]of [[false,'Cá nhân (người tương tác được hưởng)'],[true,'Sự kiện cả phòng']]){
  if(room&&r.source!=='like')continue;const group=element('optgroup');group.label=name;
  for(const [key,a]of Object.entries(actions).sort((x,y)=>x[1].tier-y[1].tier))if(!!a.room===room)group.append(new Option(a.name,key));select.append(group);}
 select.value=r.action;select.onchange=()=>{const wasRoom=actions[r.action].room;r.action=select.value;r.seconds=actions[r.action].seconds;r.amount=actions[r.action].amount??0;
  // Switching between personal and room goals starts from a sensible like count.
  if(r.source==='like'&&!!actions[r.action].room!==!!wasRoom)r.likeGoal=actions[r.action].room?300:30;changed(true);};
 const spec=actions[r.action];
 then.append(field('Hiệu ứng',select),element('p','help',spec.hint+(spec.room?' · tác động cả phòng':'')));
 if(spec.seconds)then.append(field('Thời lượng (giây)',numberInput(r.seconds??spec.seconds,1,120,v=>r.seconds=v)));
 if(spec.amount)then.append(field('Số EXP',numberInput(r.amount||spec.amount,1,100000,v=>r.amount=v)));
 const caption=element('input');caption.value=r.label??'';caption.maxLength=40;caption.placeholder=spec.name;caption.oninput=()=>{r.label=caption.value;changed();};
 then.append(field('Chữ hiện trên live (để trống dùng tên hiệu ứng)',caption));
 const panels=element('div','panels');panels.append(when,then);box.append(head,panels);
 if(r.source==='gift')box.append(element('p','help','Mỗi xu quà luôn được cộng EXP theo Cài đặt game. Tặng combo thì hiệu ứng kéo dài hơn.'));
}
const setGift=(r,g)=>Object.assign(r,{giftId:g.giftId,giftName:g.giftName,coins:g.diamondCount,picture:g.giftPictureUrl});
const newRule=extra=>({id:`${source}-${Date.now().toString(36)}`,enabled:true,source,action:source==='gift'?'bait':'shield',seconds:source==='gift'?3:9,amount:0,label:'',...extra});
function add(){
 if(source==='gift')return pickGift({assigned:assigned(),onPick:g=>{let r=rules.find(x=>x.giftId===g.giftId);if(!r){r=setGift(newRule(),g);r.id=`gift-${g.giftId}`;rules.push(r);}selected=r;changed(true);}});
 const r=newRule(source==='chat'?{trigger:'',match:'exact'}:source==='like'?{likeGoal:100}:{});rules.push(r);selected=r;changed(true);
}
async function tryRule(r){
 const s=getState();if(['connected','connecting'].includes(s?.live.state))throw new Error('Đang LIVE nên không thử được');
 if(!complete(r))throw new Error('Điền đủ luật trước khi thử');if(!r.enabled)throw new Error('Luật đang tắt');
 await save();const who={userId:`thu-${r.id}-${Date.now()}`,nickname:'Người thử'};
 const events={gift:{type:'gift',giftId:r.giftId},chat:{type:'comment',comment:r.trigger?.split(',')[0]},like:{type:'like',count:r.likeGoal},share:{type:'share'},follow:{type:'follow'}};
 await api('event',{...who,...events[r.source]});toast('Đã gửi vào game. Xem ở tab Kiểm thử hoặc màn hình live.');
}
export async function mountRules(state){
 getState=state;
 const data=await api('rules');rules=data.rules;actions=data.actions;sources=data.sources;selected=rules.find(r=>r.source===source)??null;
 await loadCatalog();
 for(const b of $$('#sourceTabs button'))b.onclick=()=>{source=b.dataset.source;selected=rules.find(r=>r.source===source)??null;$('#ruleSearch').value='';renderList();renderEditor();};
 $('#ruleSearch').oninput=renderList;$('#addRule').onclick=run(async()=>add());
 $('#refreshGifts').onclick=run(async()=>{const result=await api('gifts/refresh',{});await loadCatalog(true);rules=(await api('rules')).rules;$('#catalogStatus').textContent=catalogSummary();toast(`Đã lấy ${result.count} quà từ phòng LIVE`);});
 $('#catalogStatus').textContent=catalogSummary();renderList();renderEditor();
}
