import http from 'node:http';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {spawn} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Game,migrateSettings} from './lib/game.mjs';
import {Profiles} from './lib/profiles.mjs';
import {openGame} from './lib/open-game.mjs';
import {GiftCatalog} from './lib/gifts.mjs';
import {normalizeRules,defaultRules,isUntouchedStarter,personalOnly,ACTIONS,SOURCES} from './lib/rules.mjs';
import {LiveBridge} from './lib/live.mjs';

const ROOT=path.dirname(fileURLToPath(import.meta.url));const DATA=process.env.DATA_DIR||path.join(ROOT,'data');await mkdir(DATA,{recursive:true});
let saved={};try{saved=JSON.parse(await readFile(path.join(DATA,'settings.json'),'utf8'));}catch{}
const game=new Game();
// Settings saved by the previous ruleset keep only the host's room preferences.
saved=migrateSettings(saved);
game.updateSettings(saved);
let records={};try{records=JSON.parse(await readFile(path.join(DATA,'profiles.json'),'utf8'));}catch{}
game.profiles=new Profiles(records);game.remaining=game.settings.roundSeconds;
try{game.history=JSON.parse(await readFile(path.join(DATA,'history.json'),'utf8')).slice(0,30);}catch{}
const readData=async(file,fallback)=>{try{return JSON.parse(await readFile(file,'utf8'));}catch{return fallback;}};
const catalog=new GiftCatalog({reference:await readData(path.join(ROOT,'assets/gifts/vietnam-gifts.json'),{gifts:[]}),room:await readData(path.join(DATA,'gifts-room.json'),[]),observed:await readData(path.join(DATA,'gifts-observed.json'),[])});
// A damaged or missing rule file falls back to the starter rules without overwriting it.
try{let saved=await readData(path.join(DATA,'rules.json'),null);if(!saved||isUntouchedStarter(saved))saved=defaultRules(catalog);game.rules=normalizeRules(personalOnly(saved),catalog);}catch(e){console.warn('Luật đã lưu bị lỗi:',e.message);game.rules=defaultRules(catalog);}
const live=new LiveBridge(game,catalog);let catalogTimer=null;
live.onCatalog=()=>{catalogTimer??=setTimeout(()=>{catalogTimer=null;save().catch(console.error);},2000);};
const state=()=>({...game.snapshot(),live:live.status,stats:live.stats});
const streams=new Set();
const PORT=Number(process.env.PORT)||3210;const HOST='127.0.0.1';
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg','.jpg':'image/jpeg','.ico':'image/x-icon'};
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
let saveQueue=Promise.resolve();
function save(){saveQueue=saveQueue.catch(()=>{}).then(async()=>{for(const [name,value]of [['settings',game.settings],['history',game.history],['profiles',game.profiles],['rules',game.rules],['gifts-room',[...catalog.layers.room.values()]],['gifts-observed',[...catalog.layers.observed.values()]]]){const f=path.join(DATA,`${name}.json`);await writeFile(f+'.tmp',JSON.stringify(value,null,2));await rename(f+'.tmp',f);}});return saveQueue;}
async function body(req,limit=16384){let raw='';for await(const b of req){raw+=b;if(Buffer.byteLength(raw)>limit)throw new Error('Dữ liệu quá lớn');}return JSON.parse(raw||'{}');}
const server=http.createServer(async(req,res)=>{
 try{
  if(!['127.0.0.1','localhost'].includes(String(req.headers.host??'').split(':')[0]))return json(res,403,{error:'Chỉ phục vụ localhost'});
  const url=new URL(req.url,`http://localhost:${PORT}`);
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  if(req.headers.origin){const origin=new URL(req.headers.origin);if(!['127.0.0.1','localhost'].includes(origin.hostname)||origin.port!==String(PORT))return json(res,403,{error:'Origin không được phép'});}
  if(req.method==='GET'&&url.pathname==='/api/state')return json(res,200,state());
  if(req.method==='GET'&&url.pathname==='/api/gifts')return json(res,200,catalog.snapshot());
  if(req.method==='GET'&&url.pathname==='/api/rules')return json(res,200,{rules:game.rules,actions:ACTIONS,sources:SOURCES});
  if(req.method==='GET'&&url.pathname==='/api/profiles')return json(res,200,game.profiles.summary());
  if(req.method==='GET'&&url.pathname==='/api/history')return json(res,200,game.history);
  if(req.method==='GET'&&url.pathname==='/api/stream'){
   if(streams.size>=20)return json(res,429,{error:'Quá nhiều màn hình'});
   res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'});res.write(`data: ${JSON.stringify(state())}\n\n`);streams.add(res);req.on('close',()=>streams.delete(res));return;
  }
  if(req.method==='POST'&&url.pathname.startsWith('/api/')){
   if(!String(req.headers['content-type']).startsWith('application/json'))return json(res,415,{error:'Cần JSON'});
   const data=await body(req,url.pathname==='/api/rules'?262144:16384);
   if(url.pathname==='/api/event'){if(['connected','connecting'].includes(live.status.state))throw new Error('Tắt LIVE trước khi dùng tương tác thử');const test={...data,userId:`test-${String(data.userId||'viewer').slice(0,90)}`,eventId:undefined};
    // A picked gift always takes its real name, price and picture from the catalogue.
    if(data.type==='gift'&&data.giftId){const gift=catalog.get(data.giftId);if(!gift)throw new Error('Không có món quà này trong danh mục');const repeat=Math.max(1,Math.min(999,Math.floor(Number(data.repeatCount)||1)));Object.assign(test,{giftId:gift.giftId,giftName:gift.giftName,picture:gift.giftPictureUrl,repeatCount:repeat,coins:gift.diamondCount*repeat});}
    game.event(test);}
   else if(url.pathname==='/api/control'){
    if(['connected','connecting'].includes(live.status.state))throw new Error('Chỉ điều khiển trực tiếp trong chế độ thử');
    const p=game.players.get(String(data.id));if(!p||!(/^(demo-|test-)/.test(p.id)))throw new Error('Chọn một cá thử trước');
    const commands=['san','tron','boss','luot','trai','phai','len','xuong','auto','1','2'];
    if(data.command==='like')game.event({type:'like',userId:p.id,count:20});
    else if(data.command==='gift')game.event({type:'gift',userId:p.id,coins:Number(data.coins)||10,giftName:'Quà thử'});
    else if(commands.includes(data.command))game.event({type:'comment',userId:p.id,comment:data.command});
    else throw new Error('Lệnh thử không hợp lệ');
   }
   else if(url.pathname==='/api/action'){
    switch(data.action){
     case 'pause':game.paused=!game.paused;break;
     case 'demo':if(live.status.state==='connected'||live.status.state==='connecting')throw new Error('Ngắt LIVE trước khi bật mô phỏng');game.setDemo(Boolean(data.enabled));break;
     case 'round':game.newRound();break;
     case 'end':game.endRound();await save();break;
     case 'clear':game.newRound(true);game.demo=false;live.resetStats();break;
     case 'rain':game.feedRain();break;
     case 'quiz':if(!game.startQuiz())throw new Error('Cần người chơi, vòng đang chạy và chưa có lượt gõ chữ nào đang mở');break;
     case 'hazard':if(game.phase!=='playing'||game.paused||!game.players.size)throw new Error('Cần người chơi và vòng đang chạy');game.startHazard(String(data.key));break;
     case 'boss':if(game.phase!=='playing'||game.paused||!game.players.size)throw new Error('Cần người chơi và vòng đang chạy để gọi boss');game.spawnBoss(data.key);break;
     case 'remove':game.players.delete(String(data.id));break;
     default:throw new Error('Lệnh không hợp lệ');
    }
   }else if(url.pathname==='/api/settings'){game.updateSettings(data);await save();}
   else if(url.pathname==='/api/connect'){if(live.status.state==='connecting')throw new Error('Đang kết nối');if(!/^[A-Za-z0-9._]{2,64}$/.test(String(data.username??'').trim().replace(/^@/,'')))throw new Error('Nhập username TikTok, không nhập URL');live.connect(data.username).catch(e=>console.error('TikTok:',e.message));}
   else if(url.pathname==='/api/disconnect')await live.disconnect();
   else if(url.pathname==='/api/rules'){game.rules=normalizeRules(data.rules,catalog);game.likeRules={};game.ruleCooldown={};await save();return json(res,200,{ok:true,rules:game.rules});}
   else if(url.pathname==='/api/open-game')return json(res,200,{ok:true,...await openGame(`http://localhost:${PORT}/overlay`,path.join(DATA,'game-window'))});
   else if(url.pathname==='/api/gifts/refresh'){const count=await live.refreshGifts();return json(res,200,{ok:true,count});}
   else return json(res,404,{error:'Không tìm thấy API'});
   return json(res,200,{ok:true});
  }
  if(req.method!=='GET'&&req.method!=='HEAD')return json(res,405,{error:'Phương thức không hỗ trợ'});
  let relative=url.pathname==='/'?'public/index.html':url.pathname==='/overlay'?'public/overlay.html':url.pathname.startsWith('/assets/')?decodeURIComponent(url.pathname.slice(1)):'public/'+decodeURIComponent(url.pathname.slice(1));
  const file=path.resolve(ROOT,relative);const allowed=path.join(ROOT,relative.startsWith('assets/')?'assets':'public')+path.sep;
  if(!file.startsWith(allowed))return json(res,403,{error:'Đường dẫn không hợp lệ'});
  if(!mime[path.extname(file)])return json(res,404,{error:'Không tìm thấy'});
  const fs=await import('node:fs/promises');const stat=await fs.stat(file);if(!stat.isFile())throw new Error('Không phải file');
  res.writeHead(200,{'Content-Type':mime[path.extname(file)],'Content-Length':stat.size,'Cache-Control':relative.endsWith('catalog.json')?'no-store':relative.startsWith('assets/')?'public,max-age=3600':'no-cache'});if(req.method==='HEAD')return res.end();createReadStream(file).pipe(res);
 }catch(e){if(!res.headersSent)json(res,e.code==='ENOENT'?404:400,{error:e.code==='ENOENT'?'Không tìm thấy':e.message});else res.end();}
});
let last=performance.now(),lastRound=game.round,lastPhase=game.phase;
setInterval(()=>{const now=performance.now();game.tick((now-last)/1000);last=now;if(lastRound!==game.round||lastPhase!==game.phase){lastRound=game.round;lastPhase=game.phase;save().catch(console.error);}},50);
setInterval(()=>{const packet=`data: ${JSON.stringify(state())}\n\n`;for(const s of streams){if(s.writableLength>1_000_000){s.end();streams.delete(s);}else s.write(packet);}},100);
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?`Cổng ${PORT} đang dùng. Mở http://localhost:${PORT} hoặc đổi PORT.`:e);process.exit(1);});
server.listen(PORT,HOST,()=>{
 const url=`http://localhost:${PORT}`;
 console.log(`\nBảng điều khiển : ${url}\nMàn hình game   : ${url}/overlay   (OBS 1080×1920)\n\nGiữ cửa sổ này mở trong lúc chơi.`);
 // Set by START-GAME.cmd, so tests and manual runs never open a browser.
 if(process.env.OPEN_BROWSER==='1'&&process.platform==='win32')spawn('cmd',['/c','start','',url],{detached:true,stdio:'ignore',windowsHide:true}).on('error',()=>console.log('Không tự mở được trình duyệt, hãy mở link ở trên.')).unref();
});
async function shutdown(){await live.disconnect();await save().catch(console.error);process.exit(0);}process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
