// Small helpers shared by the dashboard screens.
export const $=s=>document.querySelector(s);
export const $$=s=>[...document.querySelectorAll(s)];
export function element(tag,className,text){const e=document.createElement(tag);if(className)e.className=className;if(text!==undefined)e.textContent=text;return e;}
let toastTimer;
export function toast(message,error=false){const t=$('#toast');t.textContent=message;t.classList.remove('hidden');t.classList.toggle('error',error);clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.add('hidden'),4500);}
export async function api(path,data){
 const r=await fetch('/api/'+path,data===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const result=await r.json();if(!r.ok)throw new Error(result.error||'Thao tác thất bại');return result;
}
export function run(fn){return async()=>{try{await fn();}catch(e){toast(e.message,true);}};}
export const action=(name,extra={})=>api('action',{action:name,...extra});
export function giftImage(url,alt=''){const im=element('img');im.alt=alt;im.loading='lazy';im.referrerPolicy='no-referrer';if(url)im.src=url;return im;}
