// "Gõ chữ nhanh": a word appears, and the first viewers to type it are rewarded.
// It costs nothing to play, and everyone sees the same board.

// None of these words may be a game command. Typing without accents or spaces counts.
export const WORDS=Object.freeze([
 ['ca','CÁ'],['tom','TÔM'],['cua','CUA'],['rua','RÙA'],['muc','MỰC'],['song','SÓNG'],
 ['caheo','CÁ HEO'],['sanho','SAN HÔ'],['khobau','KHO BÁU'],['ngoctrai','NGỌC TRAI']
].map(([key,show])=>Object.freeze({key,show})));
// TikTok comments reach the game a few seconds late, so the window is generous.
export const QUIZ_SECONDS=15,QUIZ_FIRST=50,QUIZ_EVERY=75,SHOW_RESULT=4,LATE_XP=30;
export const PRIZES=Object.freeze([
 {xp:250,boost:10,shield:8},{xp:180,boost:8,shield:0},{xp:150,boost:8,shield:0},{xp:100,boost:5,shield:0},{xp:100,boost:5,shield:0}
]);
export const squash=text=>String(text??'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9]/g,'');

export function startQuiz(g){
 if(g.phase!=='playing'||g.paused||(g.quiz&&!g.quiz.done)||!g.players.size)return false;
 // Skip the previous word, and any word the host already uses as a chat command.
 const taken=new Set(g.rules.filter(r=>r.enabled&&r.source==='chat').flatMap(r=>String(r.trigger).split(',').map(squash)));
 const choices=WORDS.filter(w=>w.key!==g.lastWord&&!taken.has(w.key));if(!choices.length)return false;
 const word=choices[Math.floor(g.random()*choices.length)%choices.length];
 g.lastWord=word.key;g.nextQuiz=g.time+QUIZ_EVERY;
 g.quiz={id:++g.serial,key:word.key,word:word.show,startedAt:g.time,until:g.time+QUIZ_SECONDS,winners:[],answered:new Set(),late:0,done:false,showUntil:0,botAt:g.time+3};
 g.cue('quiz',{key:word.key,word:word.show},3);g.log(`GÕ CHỮ NHANH: gõ “${word.show}”`,'event');return true;
}

export function answerQuiz(g,p,comment){
 const quiz=g.quiz;if(!quiz||quiz.done||squash(comment)!==quiz.key||quiz.answered.has(p.id))return false;
 quiz.answered.add(p.id);
 const place=quiz.winners.length,prize=PRIZES[place];
 // Correct answers after the podium is full still earn a little.
 if(!prize){quiz.late++;g.grant(p,LATE_XP,false,true);g.effect(p,'team',`ĐÚNG +${LATE_XP}`,{color:'#8cffb0'});return true;}
 quiz.winners.push({id:p.id,name:p.name,avatar:p.avatar,xp:prize.xp});
 g.grant(p,prize.xp,false,true);p.boostUntil=Math.max(p.boostUntil,g.time+prize.boost);if(prize.shield)p.guardUntil=Math.max(p.guardUntil,g.time+prize.shield);
 g.effect(p,'bossReward',`NHANH TAY #${place+1} +${prize.xp}`);
 return true;
}

function finish(g){
 const quiz=g.quiz;quiz.done=true;quiz.showUntil=g.time+SHOW_RESULT;
 g.cue('quizEnd',{won:quiz.winners.length>0},2);
 g.log(quiz.winners.length?`Gõ nhanh nhất: ${quiz.winners[0].name}`:'Gõ chữ nhanh: chưa ai kịp gõ','event');
}

export function updateQuiz(g){
 const quiz=g.quiz;
 if(quiz){
  if(quiz.done){if(g.time>=quiz.showUntil)g.quiz=null;return;}
  // Demo fish answer too, so the host can preview the whole thing.
  if(g.demo&&g.time>=quiz.botAt&&quiz.winners.length<3){quiz.botAt=g.time+1.5+g.random()*3;const bot=g.players.get(`demo-${Math.floor(g.random()*18)}`);if(bot)answerQuiz(g,bot,quiz.word);}
  // It stays open a little after the podium fills, so slower typers are not shut out.
  if(quiz.winners.length>=PRIZES.length)quiz.until=Math.min(quiz.until,g.time+3);
  if(g.time>=quiz.until)finish(g);return;
 }
 if(!g.settings.quiz||g.time<g.nextQuiz||g.remaining<QUIZ_SECONDS+12)return;
 // Wait out a boss arrival and the act announcements.
 if((g.boss&&g.time<g.boss.introUntil+4)||g.cues.some(c=>c.kind!=='tip'&&g.time-c.time<3))return;
 startQuiz(g);
}

export function quizSnapshot(g){
 if(!g.quiz)return null;const {answered,botAt,...quiz}=g.quiz;return {...quiz,correct:answered.size};
}
