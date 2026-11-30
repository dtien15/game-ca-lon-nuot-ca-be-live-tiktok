import {OceanRenderer} from './renderer.js';
const renderer=new OceanRenderer(document.querySelector('#game'));
// The broadcast screen plays sound by default; add ?mute=1 to silence it.
const muted=new URLSearchParams(location.search).has('mute');
if(!muted)renderer.audio.enable();
renderer.start();renderer.load().then(()=>document.querySelector('#loading').remove()).catch(error=>{console.error(error);document.querySelector('#loading').textContent='Không nạp được asset. Kiểm tra máy chủ.';});
const source=new EventSource('/api/stream');source.onmessage=e=>renderer.update(JSON.parse(e.data));source.onerror=()=>{renderer.connected=false;};
// Ordinary browsers block audio until a click; OBS browser sources do not.
const unlock=document.querySelector('#unlock');
if(!muted){
 for(const type of ['pointerdown','keydown'])addEventListener(type,()=>renderer.audio.enable());
 setInterval(()=>{unlock.hidden=!renderer.audio.blocked;},800);
}
