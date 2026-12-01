// The MC's running order. One line at a time; a line that cannot start soon enough is
// dropped, so the voice never talks about something the screen has already left.

// priority: 3 the big moments, 2 important news, 1 colour, 0 tips for a quiet room.
// wait: how long a line may sit in line. rest: gap before the same kind speaks again.
const RULES={
 boss:{priority:3,wait:4},bossDown:{priority:3,wait:4},bossEscape:{priority:3,wait:3},
 dragon:{priority:3,wait:4},poseidon:{priority:3,wait:4},seagod:{priority:3,wait:4},
 winShark:{priority:3,wait:3},winOrca:{priority:3,wait:3},draw:{priority:3,wait:3},winSolo:{priority:3,wait:3},
 start:{priority:2,wait:3},startSolo:{priority:2,wait:3},storm:{priority:2,wait:3},final:{priority:2,wait:3},
 gift5:{priority:2,wait:3,rest:6},hunt:{priority:2,wait:2.5},tideShark:{priority:2,wait:2.5},tideOrca:{priority:2,wait:2.5},
 ultShark:{priority:2,wait:2,rest:20},ultOrca:{priority:2,wait:2,rest:20},rage:{priority:2,wait:1.5},dark:{priority:2,wait:1.5},
 leader:{priority:1,wait:1.5,rest:15},combo:{priority:1,wait:1,rest:25},
 gift3:{priority:1,wait:1,rest:20},gift4:{priority:1,wait:1.2,rest:15},
 rain:{priority:1,wait:1.5,rest:30},treasure:{priority:1,wait:1.5,rest:30},
 mines:{priority:1,wait:1.5},whirl:{priority:1,wait:1.5},jelly:{priority:1,wait:1.5},ink:{priority:1,wait:1.5}
};
const TIP={priority:0,wait:.8};
// Each quiz word has its own recording, so the voice says exactly what the board shows.
const QUIZ={priority:2,wait:3};
export const ruleFor=key=>key.startsWith('tip')?TIP:key.startsWith('quiz_')?QUIZ:RULES[key]??{priority:1,wait:1.5};
export const GAP=.35;

export class Announcer {
 constructor(){this.queue=[];this.current=null;this.busyUntil=0;this.spoken=new Map();this.turn=new Map();}
 // Returns false when the line is not worth queueing.
 push(key,now,variant){
  const rule=ruleFor(key);
  if(rule.rest&&now-(this.spoken.get(key)??-Infinity)<rule.rest)return false;
  if(this.queue.some(l=>l.key===key)||this.current?.key===key&&now<this.busyUntil)return false;
  // A tip is only worth saying into silence.
  if(!rule.priority&&(this.queue.length||now<this.busyUntil))return false;
  // The final verdict replaces whatever was still waiting.
  if(/^(win|draw)/.test(key))this.queue=[];
  this.queue.push({key,priority:rule.priority,expires:now+rule.wait,variant});
  this.queue.sort((a,b)=>b.priority-a.priority);this.queue.length=Math.min(this.queue.length,2);
  return true;
 }
 // What to start now, if anything. `interrupt` asks the caller to cut the running line
 // first: only a big moment may cut off colour commentary or a tip.
 take(now){
  this.queue=this.queue.filter(l=>l.expires>=now);
  const next=this.queue[0];if(!next)return null;
  const talking=now<this.busyUntil,interrupt=talking&&next.priority===3&&(this.current?.priority??0)<=1;
  if(talking&&!interrupt)return null;
  this.queue.shift();return {...next,interrupt};
 }
 // Variants take turns unless the server chose one so the caption matches the voice.
 pick(line,count){
  if(line.variant!==undefined)return line.variant%count;
  const i=this.turn.get(line.key)??0;this.turn.set(line.key,i+1);return i%count;
 }
 started(line,now,seconds){this.current=line;this.busyUntil=now+seconds+GAP;this.spoken.set(line.key,now);}
 clear(){this.queue=[];this.current=null;this.busyUntil=0;}
}

// Which line belongs to a cue from the server. Null means the cue has no spoken line.
const ACTION_LINES={giant:'gift3',guardian:'gift4',megalodon:'gift5',dragon:'dragon',poseidon:'poseidon',seagod:'seagod'};
export function lineFor(q,state){
 switch(q.kind){
  case 'bossIntro':return 'boss';
  case 'bossPhase':return q.dark?'dark':'rage';
  case 'bossDown':case 'bossEscape':case 'combo':case 'leader':case 'hunt':case 'rain':return q.kind;
  case 'hazard':return q.key;
  case 'gift':return ACTION_LINES[q.action]??null;
  case 'act':return q.key==='storm'||q.key==='final'?q.key:null;
  case 'ult':return q.team==='shark'?'ultShark':'ultOrca';
  case 'tide':return q.team==='shark'?'tideShark':'tideOrca';
  case 'tip':return q.key;
  case 'quiz':return `quiz_${q.key}`;
  case 'quizEnd':return q.won?'quizWin':'quizNone';
  case 'victory':return !state.settings.teamMode?'winSolo':q.winner==='shark'?'winShark':q.winner==='orca'?'winOrca':'draw';
  default:return null;
 }
}
