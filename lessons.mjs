// Opening lessons use the current deal, never a separate tutorial deck.
import {debutRule,patternHit,rulesFor} from './stages.mjs';
import {predict,REV,TWO,LIMIT} from './game.mjs';
import {front,label,icon} from './art.mjs';

export function lessonKey(g,seen){
  if(g.phase!=='play'||g.log.at(-1)?.kind!=='start')return;
  let key;
  if(g.stage.id===1 && g.round<=2)key=g.round===1?'board-numbers':'board-specials';
  else if(g.round===1)key=debutRule(g.stage);
  return key&&!seen.has(key)?key:undefined;
}

const miniCard=c=>'<div class="demoCard" aria-hidden="true">'+front(c)+'</div>';
const banner=(tag,title)=>'<span class="lessonTag">'+tag+'</span>'+title;
const equation=(a,op,b,out)=>'<div class="equation">'+a+' '+op+' '+b+' <span>=</span> <b>'+out+'</b></div>';
const lessonNumbers=nums=>'<div class="dangerList">'+nums.map(n=>'<b>'+n+'</b>').join('')+'</div>';

// The tutorial only describes the live table. No cards are added or removed.
export function tourSteps(g,key){
  const hand=g.hands[0];
  if(key==='board-numbers'){
    const safe=hand.map((c,i)=>({c,i})).filter(x=>Number.isInteger(x.c)&&x.c>0&&!predict(g,x.c).boom);
    if(!safe.length||g.turn!==0)return [];
    const {c,i}=safe[Math.floor(safe.length/2)],sum=predict(g,c).sum;
    return [
      {target:'card',i,action:'select',title:label(c)+' 카드를 눌러 보세요',text:'카드를 고르면 예상 합계를 볼 수 있어요.'},
      {target:'hazards',action:'look',title:'이 숫자를 피하세요',text:'합계가 '+g.traps.join(', ')+'에 닿거나 '+LIMIT+' 이상이면 하트를 하나 잃어요.',hint:'금지 합계를 눌러 계속'},
      {target:'submit',i,action:'submit',title:g.sum+' + '+c+' = '+sum+'　안전해요!',text:'이제 ‘카드 내기’를 눌러 보세요.'}
    ];
  }
  if(key!=='board-specials')return [];
  const special=(c,target,title,text,other)=>{
    const i=hand.indexOf(c);
    return {target:i<0?target:'card',i,c,action:'look',title,text,hint:(i<0?other:'카드를')+' 눌러 계속'};
  };
  const steps=[
    special(-4,'sum','−4  ·  합계 줄이기','합계에서 4를 빼요. 0보다 작아지지는 않아요.','폭탄을'),
    special(REV,'direction','방향 전환','합계는 그대로 두고 차례가 도는 방향을 바꿔요.','방향 표시를'),
    special(TWO,'rival','×2  ·  두 장 내기','다음 사람이 두 장을 내요. 첫 장은 +1~+9, 둘째 장은 아무 카드나 내요.','상대 손패를')
  ];
  // When it is our turn, finish on a real available special. Leave it
  // selected so the player can still change their mind before submitting.
  const practice=g.turn===0?steps.findLast(s=>s.i>=0&&!predict(g,s.c).boom):null;
  if(practice){
    steps.splice(steps.indexOf(practice),1);
    steps.push({...practice,action:'try',hint:'카드를 눌러 선택해 보세요'});
  }else steps[steps.length-1].hint='노란 테두리를 눌러 시작';
  return steps;
}

export function ruleLesson(g,key){
  const s=g.stage;
  const [title,description]=rulesFor(s)[s.keys.indexOf(key)]||[];
  let visual='',note='';
  if(key==='tail'||key==='multiple'){
    const blocked=Array.from({length:LIMIT},(_,i)=>i).filter(n=>patternHit(s,n));
    visual=lessonNumbers(blocked);
    note='추가로 피할 합계';
  }else if(key==='pair'){
    const second=g.traps.find((n,i)=>i>0 && n===g.traps[i-1]+1);
    visual=lessonNumbers([second-1,second]);
    note='두 숫자를 모두 건너뛰세요';
  }else if(key==='boost'||key==='ice'||key==='warm'){
    const card=key==='ice'?-4:g.hands[0].find(c=>c>0);
    const before=key==='ice'?12:s.warm;
    const outcome=predict({...g,sum:before},card);
    visual=miniCard(card)+(key==='boost'?equation(card,'+',s.boost,outcome.delta):
      equation(before,outcome.delta<0?'−':'+',Math.abs(outcome.delta),outcome.sum));
    note=key==='ice'?'빼기 카드 사용 예시':key==='boost'?'숫자 카드에 +'+s.boost+' 적용':'이번 손패로 시작하면';
  }else if(key==='flip'){
    visual=miniCard(s.flip)+'<div class="demoDirection">'+icon('spin')+'반시계 방향</div>';
    note='시계 방향일 때 이 카드를 내면';
  }else if(key==='combo'){
    visual=rulesFor(s).map(([name])=>'<b class="comboRule">'+name+'</b>').join('<span>+</span>');
    note='이번 스테이지의 두 규칙';
  }
  const intro=key==='combo'?'두 규칙이 동시에 적용돼요.<br>카드를 내기 전에 예상 합계를 확인하세요.':description;
  return {
    title:banner('새 규칙　·　스테이지 '+s.id,key==='combo'?'두 규칙을 함께 적용해요':title),
    body:'<p class="lessonLead">'+intro+'</p><div class="ruleDemo"><span>'+note+'</span><div class="demoVisual">'+visual+'</div></div>'
  };
}
