import {$,$$,element,toast,api,run,action,giftImage} from './ui.js';
import {mountPlayControls} from './play-controls.js';
import {mountRules} from './rules-ui.js';
import {pickGift} from './gift-picker.js';
import {OceanRenderer,clock} from './renderer.js';
import {BUILD} from './layout.js';
const renderer=new OceanRenderer($('#game'));let state,catalog;
const BUSY=['connected','connecting'];
const number=n=>Math.floor(n).toLocaleString('vi-VN');
$('#openGame').onclick=run(async()=>{const result=await api('open-game',{});if(!result.opened){window.open('/overlay','ocean-game');return;}toast(result.already?'Game đang mở sẵn, xem trên thanh tác vụ':'Đã mở game, âm thanh bật sẵn');});

// ───────── tabs
function selectTab(id){
 if(!$(`#tab-${id}`))id='live';
 for(const b of $$('[data-tab]')){const active=b.dataset.tab===id;b.setAttribute('aria-selected',String(active));}
 for(const page of $$('.page'))page.hidden=page.id!==`tab-${id}`;
 history.replaceState(null,'','#'+id);scrollTo(0,0);
}
for(const b of $$('[data-tab]'))b.onclick=()=>selectTab(b.dataset.tab);
selectTab(location.hash.slice(1)||'live');

// ───────── assets
function tile(name,sub,image,tag='div'){const card=element(tag,'tile'),picture=element('i');if(image)picture.style.backgroundImage=`url("${image}")`;card.append(picture,element('b','',name),element('small','',sub));return card;}
function populate(){
 const fish=$('#characters');fish.replaceChildren(...(state?.evolution??[]).map(t=>tile(catalog.characters[t.species].name,t.xp?`Bậc ${t.tier} · ${number(t.xp)} EXP`:'Bậc 1 · khởi đầu',catalog.characters[t.species].portrait)));
 $('#bossCharacters').replaceChildren(...(state?.bossTypes??[]).map(b=>{const card=tile(b.name,b.skill,b.sprite?renderer.assets.meta('boss',b.sprite)?.file:catalog.characters[b.species].portrait);if(b.sprite){const i=card.firstChild;i.style.backgroundSize='800% auto';i.style.backgroundPosition='0 center';}return card;}));
 const shipwreck=renderer.assets.meta('ui','shipwreck')?.file;
 const choices=[['auto','Tự đổi theo hồi',catalog.backgrounds[0].file],...[...$('[name=background]').options].slice(1).map(o=>[o.value,o.textContent,o.value==='shipwreck'?shipwreck:catalog.backgrounds.find(b=>b.slug===o.value)?.file])];
 $('#backgrounds').replaceChildren(...choices.map(([value,name,image])=>{const card=tile(name,'',image,'button');card.dataset.background=value;card.onclick=run(()=>api('settings',{background:value}));return card;}));
 const names={start:'Bắt đầu ván',boss:'Boss tới',bossDown:'Hạ boss',gift3:'Hóa khổng lồ',gift5:'Megalodon',dragon:'Long Ngư',final:'Quyết chiến',winShark:'Phe thắng',tipEmpty:'Nhắc: phòng vắng',tipLike:'Nhắc: thả tim',tipWave:'Nhắc: Sóng Thần'};
 fetch('/assets/game/voice/lines.json',{cache:'no-store'}).then(r=>r.json()).then(({lines})=>$('#voices').replaceChildren(...Object.entries(names).filter(([key])=>lines[key]).map(([key,name])=>{const b=element('button','btn secondary small',`▶ ${name}`);b.type='button';b.title=lines[key][0].text;b.onclick=()=>new Audio(lines[key][0].file).play().catch(()=>toast('Trình duyệt chặn phát tiếng',true));return b;}))).catch(()=>{});
}

// ───────── live state
function status(el,kind,text){el.className=`status-pill ${kind}`;el.lastElementChild.textContent=text;}
function update(s){
 state=s;renderer.update(s);if(catalog&&!$('#characters').children.length)populate();
 const live=s.live,busy=BUSY.includes(live.state),empty=!s.players.length;
 $('#staleServer').classList.toggle('hidden',s.build===BUILD);
 const [kind,text]=live.state==='connected'?['connected',`LIVE @${live.username}`]:live.state==='connecting'?['connecting','Đang kết nối…']:live.state==='error'?['error','Lỗi kết nối']:s.demo?['demo','Đang chơi thử']:['','Sẵn sàng'];
 status($('#navStatus'),kind,text);status($('#cardStatus'),kind,text);
 $('#liveMessage').textContent=live.message;$('#connect').disabled=busy;$('#disconnect').disabled=!busy;
 for(const b of $$('[data-stat]'))b.textContent=number(s.stats?.[b.dataset.stat]??0);
 $('#roundBadge').textContent=`Vòng ${s.round}`;$('#clock').textContent=clock(s.remaining);$('#playerCount').textContent=`${s.players.length} người chơi`;
 $('#pause').textContent=s.paused?'Tiếp tục':'Tạm dừng';$('#pause').disabled=empty&&!s.paused;
 const auto=$('#autoPlay');auto.textContent=s.demo?'■ Dừng tự chơi':'▶ Cho game tự chơi';auto.classList.toggle('primary',!s.demo);auto.classList.toggle('danger',s.demo);auto.disabled=busy;
 $('#autoHint').textContent=busy?'Đang LIVE nên đã tắt chế độ tự chơi.':s.paused?'Game đang tạm dừng. Bấm Tiếp tục để chạy.':empty?'Phòng chưa có cá nên đồng hồ đứng yên.':s.demo?'Cá máy đang tự chơi: thả tim, bình luận và tặng quà theo luật của bạn.':'';
 $('#bossStatus').textContent=s.boss?`${s.boss.name} · ${Math.ceil(s.boss.hp)}/${s.boss.maxHP} HP · ${Math.ceil(s.boss.expiresAt-s.time)}s`:!s.settings.bossAuto?'Boss tự xuất hiện đang tắt':s.act.index<2?`Boss tự đến sau ${Math.max(0,Math.ceil(s.remaining-s.settings.roundSeconds*(1-s.acts[2].at)))}s`:'Ván này đã qua hồi boss';
 const idle=s.paused||s.phase!=='playing'||empty;$('#spawnBoss').disabled=idle||!!s.boss;for(const b of $$('[data-hazard],#rain'))b.disabled=idle;$('#quizNow').disabled=idle||!!(s.quiz&&!s.quiz.done);
 $('#demo').checked=s.demo;$('#demo').disabled=busy;$('#stageMode').textContent=s.paused?'Tạm dừng':live.state==='connected'?'Đang live':s.phase==='results'?'Kết quả':s.demo?'Chơi thử':'Phòng chờ';
 for(const b of $$('[data-event],#sendComment,#sendGift'))b.disabled=busy;$('#sandboxHint').textContent=busy?'Đang LIVE. Đã tắt tương tác thử.':'';
 for(const t of $$('[data-background]'))t.classList.toggle('active',t.dataset.background===s.settings.background);
 showSettings(s.settings);
}
renderer.start();renderer.load().then(c=>{catalog=c;$('#loading').classList.add('hidden');if(state){populate();update(state);}}).catch(e=>{$('#loading').textContent='Không nạp được asset. Hãy khởi động lại máy chủ.';toast(e.message,true);});
const events=new EventSource('/api/stream');events.onmessage=e=>update(JSON.parse(e.data));events.onerror=()=>{renderer.connected=false;status($('#navStatus'),'error','Mất kết nối máy chủ');};

// ───────── connection and round
$('#username').value=localStorage.getItem('ocean-username')||'';
$('#connect').onclick=run(async()=>{const username=$('#username').value.trim();await api('connect',{username});localStorage.setItem('ocean-username',username);});
$('#disconnect').onclick=run(()=>api('disconnect',{}));
$('#autoPlay').onclick=run(async()=>{const enabled=!state?.demo;await action('demo',{enabled});if(enabled&&state?.paused)await action('pause');});
$('#demo').onchange=run(()=>action('demo',{enabled:$('#demo').checked}));
$('#pause').onclick=run(()=>action('pause'));$('#rain').onclick=run(()=>action('rain'));$('#quizNow').onclick=run(()=>action('quiz'));
$('#newRound').onclick=run(async()=>{if(confirm('Bắt đầu vòng mới? EXP và lượt săn của vòng hiện tại sẽ đặt lại.'))await action('round');});
$('#clear').onclick=run(async()=>{if(confirm('Xóa toàn bộ cá trong phòng, đặt lại thống kê và bắt đầu vòng mới?'))await action('clear');});
$('#endRound').onclick=run(()=>action('end'));
$('#spawnBoss').onclick=run(()=>action('boss',{key:$('#bossSelect').value||undefined}));
for(const b of $$('[data-hazard]'))b.onclick=run(()=>action('hazard',{key:b.dataset.hazard}));
for(const b of $$('[data-close]'))b.onclick=()=>b.closest('dialog').close();

// ───────── test lab
const viewer=()=>{const name=$('#testName').value.trim()||'Bạn của biển';return {userId:name,nickname:name};};
const send=extra=>api('event',{...viewer(),...extra});
let testGift=null;
$('#testGift').onclick=run(()=>pickGift({onPick:g=>{testGift=g;const text=element('span');text.append(element('b','',g.giftName),element('small','',`${g.diamondCount} xu · mã ${g.giftId}`));$('#testGift').replaceChildren(giftImage(g.giftPictureUrl),text);}}));
$('#sendGift').onclick=run(async()=>{if(!testGift)throw new Error('Chọn món quà trước');await send({type:'gift',giftId:testGift.giftId,repeatCount:Number($('#testRepeat').value)||1});});
for(const b of $$('[data-event]'))b.onclick=run(()=>send({type:b.dataset.event,count:20}));
$('#sendComment').onclick=run(async()=>{await send({type:'comment',comment:$('#testComment').value||'vao'});$('#testComment').value='';});
$('#testComment').onkeydown=e=>{if(e.key==='Enter')$('#sendComment').click();};
$('#sound').onclick=()=>{const on=renderer.enableSound();$('#sound').classList.toggle('active',on);$('#sound').title=on?'Tắt âm thanh':'Bật âm thanh';};
$('#fullscreen').onclick=run(()=>$('#canvasShell').requestFullscreen());
mountPlayControls({renderer,canvas:$('#game'),getState:()=>state,api,toast});

// ───────── settings save themselves: changes are collected briefly, then sent together
const form=$('#settingsForm'),pending={};let saveTimer,sending=0;
function showSettings(settings){
 for(const [key,value]of Object.entries(settings)){
  const input=form.elements[key];if(!input||key in pending||sending||document.activeElement===input&&input.type!=='checkbox')continue;
  if(input.type==='checkbox')input.checked=value;
  else{if(input.tagName==='SELECT'&&![...input.options].some(o=>Number(o.value)===value||o.value===String(value)))input.append(new Option(String(value),value));input.value=value;}
 }
 if(!sending&&!('unmappedGifts' in pending))$('#unmappedGifts').checked=settings.unmappedGifts;
 labels();
}
function labels(){for(const out of form.querySelectorAll('output[data-for]'))out.textContent=form.elements[out.dataset.for].value+out.dataset.unit;}
async function save(extra){
 clearTimeout(saveTimer);const data={...pending,...extra};for(const key in pending)delete pending[key];if(!Object.keys(data).length)return;
 sending++;$('#saveState').textContent='Đang lưu…';
 try{await api('settings',data);$('#saveState').textContent='✓ Đã lưu';}catch(e){$('#saveState').textContent='Chưa lưu được';toast(e.message,true);}finally{sending--;}
}
function queue(key,value,delay=350){pending[key]=value;labels();clearTimeout(saveTimer);saveTimer=setTimeout(()=>save(),delay);}
form.addEventListener('input',e=>{const input=e.target;if(!input.name)return;
 if(input.type==='checkbox')return queue(input.name,input.checked,0);
 // Typed numbers wait for the field to be left; sliders follow the thumb.
 if(input.type==='range')queue(input.name,Number(input.value),150);});
form.addEventListener('change',e=>{const input=e.target;if(!input.name||input.type==='checkbox')return;if(input.type==='number'&&!input.reportValidity())return;if(input.value==='')return;queue(input.name,['background','season'].includes(input.name)?input.value:Number(input.value),0);});
form.onsubmit=e=>e.preventDefault();
$('#resetSettings').onclick=()=>{if(confirm('Đưa cài đặt game về mặc định? Luật tương tác được giữ nguyên.')){document.activeElement?.blur();save({reset:true});}};
$('#unmappedGifts').onchange=()=>queue('unmappedGifts',$('#unmappedGifts').checked,0);
mountRules(()=>state).catch(e=>toast(`Không tải được luật: ${e.message}`,true));
