// Game audio: recorded samples, synthesized effects, a procedural score and the MC.
import {Announcer,lineFor} from './mc.js';
// Minimum seconds between two plays of the same effect so crowds never turn into noise.
const GAP={eat:.12,chompBig:.18,nibble:.3,like:.22,tick:.09,evolve:6,coin:.08,join:.5,dash:.25,hurt:.2,zap:.2,combo:.3,explosion:.16,bossHurt:.3,gift:.18,share:.4,pickup:.15,treasure:.5,dashBig:.3};
const MOODS={
 feed:{bpm:96,root:50,scale:[0,3,5,7,10],bass:[0,0,-2,-4],drums:0,lead:'triangle'},
 storm:{bpm:116,root:48,scale:[0,2,3,7,8],bass:[0,-4,-2,-5],drums:1,lead:'triangle'},
 boss:{bpm:140,root:45,scale:[0,1,3,6,7],bass:[0,0,1,-2],drums:2,lead:'sawtooth'},
 final:{bpm:156,root:52,scale:[0,3,5,7,10],bass:[0,-2,-4,-2],drums:2,lead:'square'}
};
const freq=n=>440*2**((n-69)/12);

export class Sound {
 constructor(assets){this.assets=assets;this.enabled=false;this.context=null;this.buffers=new Map();this.last=new Map();this.mood=null;this.step=0;this.nextNote=0;this.mc=new Announcer();this.voice=null;this.lines=null;this.volume={music:.45,sfx:.8,voice:true};this.round=0;this.countdown=0;}
 ensure(){
  if(this.context)return this.context;
  const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return null;
  const a=this.context=new Ctx(),limiter=a.createDynamicsCompressor();limiter.threshold.value=-14;limiter.ratio.value=8;limiter.connect(a.destination);
  this.sfx=a.createGain();this.music=a.createGain();this.ambient=a.createGain();this.speech=a.createGain();
  for(const g of [this.sfx,this.music,this.ambient,this.speech])g.connect(limiter);
  const noise=a.createBuffer(1,a.sampleRate*2,a.sampleRate),data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;this.noiseBuffer=noise;
  this.applyVolume();this.loadBuffers();return a;
 }
 load(){if(this.enabled){this.ensure();this.loadBuffers();}}
 async loadBuffers(){
  const a=this.context;if(!a||this.loading||!this.assets.extra)return;this.loading=true;
  await this.loadLines();
  const files=[...Object.entries(this.assets.extra.audio),...Object.values(this.lines??{}).flat().map(l=>[l.file,l.file])];
  await Promise.all(files.map(async([name,url])=>{try{const r=await fetch(url);if(r.ok)this.buffers.set(name,await a.decodeAudioData(await r.arrayBuffer()));}catch{}}));
  this.startAmbient();
 }
 enable(){
  this.enabled=true;const a=this.ensure();if(!a)return false;a.resume().catch(()=>{});this.loadBuffers();
  this.timer??=setInterval(()=>this.schedule(),40);this.applyVolume();return true;
 }
 disable(){this.enabled=false;this.stopVoice();this.context?.suspend().catch(()=>{});}
 toggle(){if(this.enabled)this.disable();else this.enable();return this.enabled;}
 get blocked(){return this.enabled&&this.context?.state!=='running';}
 applyVolume(){if(!this.context)return;this.sfx.gain.value=this.volume.sfx;this.music.gain.value=this.volume.music*.5;this.ambient.gain.value=this.volume.music*.45;this.speech.gain.value=Math.min(1,this.volume.sfx+.25);}
 startAmbient(){
  const buffer=this.buffers.get('underwater');if(!buffer||this.loop)return;
  this.loop=this.context.createBufferSource();this.loop.buffer=buffer;this.loop.loop=true;this.loop.connect(this.ambient);this.loop.start();
 }
 sample(name,{gain=1,rate=1,output=this.sfx,at=0}={}){
  const buffer=this.buffers.get(name);if(!buffer)return false;
  const a=this.context,source=a.createBufferSource(),g=a.createGain();source.buffer=buffer;source.playbackRate.value=rate;g.gain.value=gain;source.connect(g);g.connect(output);source.start(a.currentTime+at);return true;
 }
 tone(f,duration,{type='sine',gain=.2,to=f,at=0,output=this.sfx,attack=.006}={}){
  const a=this.context,t=a.currentTime+at,o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+duration);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(output);o.start(t);o.stop(t+duration+.02);
 }
 noise(duration,{gain=.3,from=1200,to=200,at=0,type='lowpass',output=this.sfx}={}){
  const a=this.context,t=a.currentTime+at,source=a.createBufferSource(),filter=a.createBiquadFilter(),g=a.createGain();source.buffer=this.noiseBuffer;filter.type=type;filter.frequency.setValueAtTime(from,t);filter.frequency.exponentialRampToValueAtTime(Math.max(30,to),t+duration);
  g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);source.connect(filter);filter.connect(g);g.connect(output);source.start(t,Math.random());source.stop(t+duration+.02);
 }
 play(name,level=1){
  if(!this.enabled||this.context?.state!=='running')return;
  const now=this.context.currentTime;if(now-(this.last.get(name)??-9)<(GAP[name]??.1))return;this.last.set(name,now);
  const vary=.9+Math.random()*.22;
  switch(name){
   case 'eat':this.sample('eat',{gain:.55,rate:vary})||this.tone(240,.16,{to:90,type:'square',gain:.1});break;
   case 'chompBig':this.sample('eat',{gain:1,rate:.68});this.noise(.28,{gain:.35,from:900});this.tone(130,.3,{to:45,gain:.4});break;
   case 'nibble':this.tone(520*vary,.08,{to:300,gain:.05});break;
   case 'like':this.tone(880*vary,.11,{to:1320,gain:.05});break;
   // A short soft chime: evolutions happen often in a busy room.
   case 'evolve':[0,7].forEach((n,i)=>this.tone(freq(76+n),.16,{type:'triangle',gain:.07,at:i*.08}));break;
   case 'coin':this.tone(1250*vary,.09,{type:'square',gain:.06});this.tone(1760*vary,.18,{type:'square',gain:.05,at:.05});break;
   case 'pickup':[0,7,12].forEach((n,i)=>this.tone(freq(76+n),.16,{gain:.13,at:i*.045}));break;
   case 'treasure':this.sample('sizeup',{gain:.7});[0,4,7,12,16].forEach((n,i)=>this.tone(freq(74+n),.25,{type:'triangle',gain:.15,at:i*.07}));break;
   case 'combo':this.tone(freq(70+Math.min(12,level*2)),.2,{type:'sawtooth',gain:.09,to:freq(82+Math.min(12,level*2))});break;
   case 'gift':{const notes=[[0,7],[0,4,7],[0,4,7,12],[0,4,7,12,16],[0,4,7,12,16,19,24]][level-1]??[0];notes.forEach((n,i)=>{this.tone(freq(67+n),.34,{type:'triangle',gain:.18,at:i*.075});this.tone(freq(79+n),.2,{gain:.07,at:i*.075+.02});});if(level>=3){this.noise(.7,{gain:.25,from:200,to:6000,type:'bandpass'});this.tone(70,.8,{to:35,gain:.5});}if(level>=4)this.sample('fireworks',{gain:level>=5?.8:.45});break;}
   case 'share':this.tone(660,.15,{to:990,gain:.14});this.tone(990,.22,{gain:.1,at:.1});break;
   case 'join':this.tone(300,.2,{to:760,gain:.08});break;
   case 'dash':this.noise(.22,{gain:.14,from:500,to:3000,type:'bandpass'});break;
   case 'dashBig':this.noise(.6,{gain:.5,from:250,to:2400,type:'bandpass'});this.tone(110,.5,{to:50,gain:.4,type:'sawtooth'});break;
   case 'zap':this.tone(1500*vary,.18,{to:90,type:'sawtooth',gain:.12});this.noise(.16,{gain:.2,from:7000,to:1500,type:'highpass'});break;
   case 'explosion':this.noise(.65,{gain:.55,from:1800,to:60});this.tone(95,.5,{to:30,gain:.55});break;
   case 'hurt':this.tone(200*vary,.14,{to:100,type:'square',gain:.07});break;
   case 'bossHurt':this.noise(.25,{gain:.3,from:2500,to:200});this.tone(180,.25,{to:60,type:'sawtooth',gain:.2});break;
   case 'tick':this.tone(420*vary,.05,{to:260,type:'triangle',gain:.05});break;
   case 'siren':for(let i=0;i<4;i++){this.tone(380,.42,{to:760,type:'sawtooth',gain:.16,at:i*.8});this.tone(760,.38,{to:380,type:'sawtooth',gain:.14,at:i*.8+.42});}this.roar(1.1);break;
   case 'countdown':this.tone(880,.14,{type:'square',gain:.14});break;
  }
 }
 roar(at=0){this.tone(120,1.6,{to:38,type:'sawtooth',gain:.45,at,attack:.12});this.tone(83,1.5,{to:31,type:'square',gain:.25,at,attack:.1});this.noise(1.5,{gain:.4,from:700,to:90,at});}
 // The MC's lines and their on-screen wording, written by scripts/make_voice.py.
 async loadLines(){
  if(this.lines)return;
  try{const r=await fetch('/assets/game/voice/lines.json',{cache:'no-store'});if(r.ok)this.lines=(await r.json()).lines;}catch{}
 }
 say(key,variant){if(this.enabled&&this.volume.voice&&this.lines?.[key])this.mc.push(key,this.context.currentTime,variant);}
 speak(now){
  const line=this.mc.take(now);if(!line)return;
  const takes=this.lines[line.key],take=takes[this.mc.pick(line,takes.length)],buffer=this.buffers.get(take.file);if(!buffer)return;
  let wait=0;
  // Fade the running line out before a big moment speaks, so two voices never overlap.
  if(line.interrupt&&this.voice){const {source,gain}=this.voice;gain.gain.setTargetAtTime(0,now,.03);source.stop(now+.12);wait=.14;}
  const a=this.context,source=a.createBufferSource(),gain=a.createGain();source.buffer=buffer;source.connect(gain);gain.connect(this.speech);source.start(now+wait);
  this.voice={source,gain};this.mc.started(line,now,wait+buffer.duration);
 }
 stopVoice(){this.mc.clear();try{this.voice?.source.stop();}catch{}this.voice=null;}
 cue(q,state){
  if(!this.enabled||this.context?.state!=='running')return;
  if(q.kind==='bossIntro')this.play('siren');
  else if(q.kind==='bossPhase')this.roar();
  else if(q.kind==='bossDown'){this.sample('victory',{gain:.8});this.sample('fireworks',{gain:.7,at:.2});}
  else if(q.kind==='bossEscape')this.sample('die',{gain:.8});
  else if(q.kind==='gift'){this.play('gift',q.tier);if(q.tier>=5){this.roar(.6);this.sample('fireworks',{gain:.9,at:1.3});}}
  else if(q.kind==='leader')this.sample('die',{gain:.6});
  else if(q.kind==='act'){if(q.key==='storm'||q.key==='final')this.roar();}
  else if(q.kind==='ult')this.sample('levelup',{gain:.6});
  else if(q.kind==='tide'){this.roar();this.sample('levelup',{gain:.6});}
  else if(q.kind==='hunt'||q.kind==='hazard')this.play('siren');
  else if(q.kind==='rain')this.sample('sizeup',{gain:.7});
  else if(q.kind==='quiz')this.play('treasure');
  else if(q.kind==='quizEnd'&&q.won)this.sample('levelup',{gain:.5});
  else if(q.kind==='victory'){this.stopVoice();this.sample('victory',{gain:.9});this.sample('fireworks',{gain:.7,at:1.2});}
  const key=lineFor(q,state);if(key)this.say(key,q.kind==='tip'?q.n:undefined);
 }
 sync(state){
  const s=state.settings;this.volume={music:(s.musicVolume??45)/100,sfx:(s.sfxVolume??80)/100,voice:s.voice!==false};this.applyVolume();
  this.mood=state.paused||state.phase!=='playing'||!state.players.length?null:state.boss?'boss':state.act.key==='boss'?'storm':state.act.key;
  if(state.round!==this.round){if(this.round&&state.players.length)this.say(s.teamMode?'start':'startSolo');this.round=state.round;}
  if(state.paused&&this.voice)this.stopVoice();
  const left=Math.ceil(state.remaining);if(state.phase==='playing'&&left<=9&&left>0&&left!==this.countdown&&state.players.length){this.countdown=left;this.play('countdown');}
 }
 schedule(){
  const a=this.context;if(!this.enabled||a?.state!=='running')return;
  const now=a.currentTime;
  this.speak(now);
  const mood=MOODS[this.mood];if(!mood||!this.volume.music){this.nextNote=now+.1;return;}
  if(this.nextNote<now)this.nextNote=now+.05;
  // Duck the score while the announcer speaks.
  this.music.gain.setTargetAtTime(this.volume.music*(now<this.mc.busyUntil?.18:.5),now,.15);
  while(this.nextNote<now+.18){
   const at=this.nextNote-now,step=this.step%64,beat=step%4,bar=Math.floor(step/16),root=mood.root+mood.bass[bar],length=60/mood.bpm/2,out=this.music;
   if(step%2===0)this.tone(freq(root-12+(step%8===6?7:0)),length*1.7,{type:'triangle',gain:.3,at,output:out,attack:.02});
   const pattern=[0,2,4,2,3,1,4,3];if(mood.drums>0||step%2===0)this.tone(freq(root+12+mood.scale[pattern[(step+bar*3)%8]]),length*.85,{type:mood.lead,gain:mood.lead==='triangle'?.12:.045,at,output:out});
   if(step%16===0)for(const n of [0,3,7])this.tone(freq(root+n),length*15,{gain:.06,at,output:out,attack:.6});
   if(mood.drums){if(beat===0)this.tone(130,.16,{to:40,gain:.5,at,output:out});if(step%8===4)this.noise(.13,{gain:.22,from:2600,to:900,type:'bandpass',at,output:out});if(mood.drums>1||beat===2)this.noise(.045,{gain:.08,from:8000,to:6000,type:'highpass',at,output:out});}
   this.step++;this.nextNote+=length;
  }
 }
}
