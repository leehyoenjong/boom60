import {LAST_STAGE,CHAPTERS,stageInfo,stageTitle,rulesFor,patternHit,recordResult} from './stages.mjs';
import {lobbyStageId,enterStage,newStage,loadCampaign,finishBots,choose,predict,advance,play,legal,REV,TWO} from './game.mjs';
import {icon,front,label,face,hearts} from './art.mjs';
import {lessonKey,tourSteps,ruleLesson} from './lessons.mjs';
import {setupShop,backOf} from './shop.mjs';
import {runTour} from './tour.mjs';

const $=id=>document.getElementById(id);
const storeDialog=$('themeStore');
const modal=$('dialog'), reduce=matchMedia('(prefers-reduced-motion: reduce)');
const storeKey='boom60.campaign-1';
const lessonStore='boom60.lessons-1',seenLessons=new Set();
let activeLesson,touring=false;
try{
  const keys=JSON.parse(localStorage.getItem(lessonStore));
  if(Array.isArray(keys))for(const key of keys)if(typeof key==='string')seenLessons.add(key);
}catch{}
let progress={cleared:0,losses:0};
const names=['두부','치즈','모찌'];
let g, selected=-1, timer, toastTimer, busy=false, audio, sound=true, popup='';
try{
  sound=localStorage.getItem('boom60.audio')!=='off';
  const data=JSON.parse(localStorage.getItem(storeKey));
  let legacy;
  if(!data)try{legacy=JSON.parse(localStorage.getItem('boom60.match-1'))}catch{}
  const restored=loadCampaign(data,legacy);
  progress=restored.progress;
  g=restored.match;
}catch{}
function save(){
  if(g?.phase==='end')recordResult(progress,g);
  try{
    if(g&&!inLobby())localStorage.setItem(storeKey,JSON.stringify({...progress,match:g}));
    localStorage.setItem('boom60.audio',sound?'on':'off');
  }catch{}
}
function describeStage(s){
  const list=rulesFor(s).map(x=>x[1]);
  if(s.assist)list.push('재도전 보너스가 적용되어 상대가 실수할 확률이 높아집니다. 시작 하트가 2개 이상인 상대는 하트가 하나 줄어듭니다.');
  return list;
}
function stageKind(s){
  return s.boss?'보스전':s.mini?'도전':s.rest&&s.id>1?'휴식':s.id===1?'첫 도전':'';
}
function paintStage(s){
  document.body.dataset.chapter=s.chapter;
  document.body.classList.toggle('boss',s.boss);
  document.body.classList.toggle('challenge',s.mini);
}
function paintLobby(){
  const id=lobbyStageId(progress,g), complete=progress.cleared===LAST_STAGE;
  const playing=g?.stage?.id===id&&g.phase!=='end'&&g.life[0]&&g.moves;
  const s=playing?g.stage:stageInfo(id,progress.losses);
  const pendingRound=playing&&g.phase==='round';
  paintStage(s);
  $('chapter').textContent='CH. '+String(s.chapter+1).padStart(2,'0')+'  ·  '+CHAPTERS[s.chapter];
  $('lobbyStage').textContent=id.toLocaleString('en-US');
  const label=pendingRound?(g.round+1)+'라운드 대기':playing?'진행 중':complete?'모두 완료':s.assist?'재도전 보너스':stageKind(s);
  $('lobbyBadge').textContent=label;
  $('lobbyBadge').hidden=!label;
  const base=id-s.pos;
  $('stageTrail').classList.toggle('long',id>100);
  $('stageTrail').innerHTML=Array.from({length:10},(_,j)=>{
    const n=base+j, done=n<=progress.cleared, active=!done&&id===n;
    const symbol=done?icon('check'):j===9?icon('trophy'):String(n);
    return '<span class="'+(done?'cleared':active?'current':'locked')+(j===9?' crown':j===4?' diamond':'')+'"'+(active?' aria-current="step"':'')+' aria-label="스테이지 '+n+(done?' 완료':active?' 현재':' 잠김')+'">'+symbol+'</span>';
  }).join('');
  $('stageTrail').setAttribute('aria-label',progress.cleared+'개 완료 · '+LAST_STAGE+'개 중');
  $('lobbyRule').textContent=complete&&!playing?'모든 스테이지를 클리어했습니다!':s.keys.length?stageTitle(s):'금지 합계에 닿거나 60 이상이면 폭발!';
}
function renderStage(s){
  paintStage(s);
  const badge=s.assist?'보너스':s.boss?'보스':s.mini?'도전':'';
  $('stageNo').textContent=s.id;
  $('stageBadge').textContent=badge;
  $('stageBadge').hidden=!badge;
  $('stageRules').textContent=s.keys.length?stageTitle(s):'금지 합계에 닿으면 폭발!';
  $('stageRules').title=describeStage(s).join(' ');
}
function appliedLabel(e){
  if(e.c===REV || e.c===TWO || e.delta===undefined)return label(e.c);
  return (e.delta>0?'+'+e.delta:'−'+Math.abs(e.delta))+(e.c===g.stage.flip?' ↺':'');
}
function dangerText(sum){
  if(sum>=60)return '합계가 60 이상입니다.';
  if(patternHit(g.stage,sum))return g.stage.tail?'끝자리가 '+g.stage.tail+'입니다.':g.stage.multiple+'의 배수입니다.';
  return '금지 합계 '+sum+'에 도달했습니다.';
}
const human=()=>g.turn===0;
const canPlay=()=>!inLobby() && human() && !busy && g.phase==='play';
const name=i=>i===0?'나':names[i];
const dirText=dir=>dir===1?'시계 방향':'반시계 방향';
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function activate(){
  if(!sound)return;
  try{
    audio??=new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{}
}
function playSound(kind){
  if(!sound||!audio)return;
  const notes={tap:[600],draw:[460,610,840],put:[360,245],turn:[530,790],fire:[130,76,53,41],win:[523,659,784,1046,1318],lose:[392,330,261,196]}[kind];
  const t=audio.currentTime;
  notes.forEach((freq,i)=>{
    const osc=audio.createOscillator(), gain=audio.createGain(),start=t+i*(kind==='win'||kind==='lose'?.115:.062);
    osc.type=kind==='fire'?'triangle':'sine';
    osc.frequency.setValueAtTime(freq,start);
    const len=kind==='fire'?.38:kind==='win'||kind==='lose'?.27:.11;
    osc.frequency.exponentialRampToValueAtTime(freq*(kind==='fire'?.36:1.04),start+len);
    gain.gain.setValueAtTime(.001,start);
    gain.gain.exponentialRampToValueAtTime(kind==='fire'?.28:.07,start+.014);
    gain.gain.exponentialRampToValueAtTime(.0001,start+len);
    osc.connect(gain);gain.connect(audio.destination);osc.start(start);osc.stop(start+len+.02);
  });
}
function toast(text) {
  clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,1900);
}
function animate(el,keyframes,duration,easing='ease-out') {
  if(!reduce.matches&&el?.animate) el.animate(keyframes,{duration,easing});
}
document.addEventListener('pointerdown',activate);
document.querySelectorAll('[data-icon]').forEach(x=>x.outerHTML=icon(x.dataset.icon));

function setSound(){
  $('sound').innerHTML=icon(sound?'sound':'mute');
  $('sound').title=sound?'소리 끄기':'소리 켜기';
  $('sound').setAttribute('aria-label',$('sound').title);
}
function renderSeat(i){
  const el=$('seat'+i);
  el.dataset.player=i;
  el.classList.toggle('current',g.turn===i&&g.phase==='play');
  el.classList.toggle('eliminated',g.life[i]===0);
  const tag=i===0?'':'AI';
  const n=g.hands[i].length, center=(n-1)/2;
  const cardBacks=Array.from({length:n},(_,j)=>'<img alt="" src="'+backOf(document.body.dataset.pack)+'" style="--y:'+Math.abs(j-center)**2*3+'%;--r:'+(j-center)*8+'deg">').join('');
  el.innerHTML='<div class="person">'+face(i)+'<div class="info"><div class="name">'+name(i)+(tag?'<span class="tag">'+tag+'</span>':'')+'</div>'+hearts(g.life[i])+'</div></div>'+
    (i===0?'':g.life[i]?'<div class="fan" aria-label="손패 '+n+'장">'+cardBacks+'</div>':'<div class="outlabel">탈락</div>');
}
function gameCard(c){
  // Keep the printed value and show its effective value on modified cards.
  const s=g.stage;
  const symbol=c===s.flip?'↺':c===-4&&s.ice?'−8':c>0&&s.boost?'+'+(c+s.boost):'';
  return front(c)+(symbol?'<span class="modifier">'+symbol+'</span>':'');
}
function render(){
  setSound();
  renderStage(g.stage);
  $('round').textContent=g.round;
  $('direction').innerHTML=icon('spin')+dirText(g.dir);
  $('direction').firstChild.classList.toggle('reverse',g.dir<0);
  [0,1,2].forEach(renderSeat);
  $('sum').textContent=g.sum;
  $('orb').classList.toggle('hot',g.sum>=50);
  const step=$('pairStatus');
  step.hidden=!g.pairStep;
  step.textContent=g.pairStep?'×2  ·  '+g.pairStep+'/2':'';
  $('count').textContent=g.deck.length+'장';
  $('last').className=g.last?'':'empty';
  $('last').innerHTML=g.last?gameCard(g.last.c):icon('card')+'낸 카드';
  $('previous').textContent=g.last?name(g.last.i):'';
  $('hazards').classList.toggle('many',g.traps.length>3);
  $('hazards').innerHTML=icon('warn')+'<strong>금지 합계</strong>'+g.traps.map(x=>'<b class="'+(x<g.sum-(g.stage.ice||4)?'passed':'')+'">'+x+'</b>').join('')+'<b>60+</b>';
  $('hazards').title='표시된 합계에 정확히 도달하거나 60 이상이면 폭발합니다. '+describeStage(g.stage).join(' ');
  $('hand').replaceChildren();
  const center=(g.hands[0].length-1)/2;
  g.hands[0].forEach((card,index)=>{
    const button=document.createElement('button');
    button.className='card';
    button.style.setProperty('--r',(index-center)*3.6+'deg');
    button.style.setProperty('--y',Math.abs(index-center)**2*.49+'cqh');
    button.innerHTML=gameCard(card);
    button.setAttribute('aria-label',(index+1)+'번 카드 '+label(card));
    button.onclick=()=>select(index);
    $('hand').append(button);
  });
  renderSelection();
}
function renderSelection(){
  const ok=canPlay();
  [...$('hand').children].forEach((b,j)=>{
    b.classList.toggle('selected',j===selected);
    const locked=ok && !legal(g,j);
    b.setAttribute('aria-pressed',j===selected);
    b.disabled=!ok||locked;
    b.classList.toggle('locked',locked);
    b.title=locked?'첫 장에는 +1~+9만 낼 수 있어요.':'';
  });
  $('turn').textContent=g.phase!=='play'?'폭발!':!human()?name(g.turn)+'의 차례':'내 차례';
  $('turn').classList.toggle('wait',!human());
  const submit=$('submit'), sub=$('prediction');
  submit.disabled=!ok;
  submit.classList.toggle('ready',ok&&selected>=0);
  let text=ok?'카드를 선택하세요':busy?'카드를 내는 중':g.phase!=='play'?'라운드 종료':'잠시만 기다리세요';
  if(ok && g.pairStep===1)text='첫 장은 +1~+9만';
  if(ok && g.pairStep===2)text='모든 카드 가능';
  let danger=false;
  if(ok && selected>=0) {
    const c=g.hands[g.turn][selected],p=predict(g,c);
    danger=p.boom;
    text=danger?'합계 '+p.sum+' · 폭발!':c===REV?dirText(p.dir)+'으로 전환':c===TWO?'다음 사람 2장':c===g.stage.flip?'합계 '+p.sum+' · 방향 전환':'예상 합계 <b>'+p.sum+'</b>';
  }
  sub.innerHTML=text;sub.classList.toggle('danger',danger);
  submit.classList.toggle('risky',danger);
  const caption=g.pairStep===1?'첫 장 내기':g.pairStep===2?'둘째 장 내기':'카드 내기';
  submit.innerHTML=icon(danger?'warn':'play')+'<span>'+(danger?'그래도 내기':caption)+'</span>';
}
function select(index){
  if(!canPlay() || modal.open || !legal(g,index))return;
  if(index===selected){commit(index);return}
  playSound('tap');selected=index;renderSelection();
}
function submit(){
  if(!canPlay()||modal.open)return;
  if(selected===-1) {
    toast('먼저 손패에서 한 장을 선택하세요.');
    animate($('hand'),[{scale:1},{scale:1.04},{scale:1}],380);
  } else commit(selected);
}
function particles(win) {
  if(reduce.matches)return;
  const container=$('particles');
  for(let j=0;j<(win?85:42);j++) {
    const p=document.createElement('i'),a=Math.random()*Math.PI*2,rad=140+Math.random()*330;
    p.style.background=['#ff5755','#ffd842','#fff9be','#ff9735',win?'#41e8d6':'#ffee75'][j%5];
    p.style.left=win?Math.random()*100+'%':'50%';p.style.top=win?'-4%':'40%';
    container.append(p);
    const f=win?'translate('+Math.cos(a)*150+'px,110vh)':'translate('+Math.cos(a)*rad+'px,'+Math.sin(a)*rad+'px)';
    const ani=p.animate([{transform:'translate(0,0) rotate(0)'},{transform:f+' rotate('+a*200+'deg)',opacity:win?.95:0}],{duration:win?1600+Math.random()*1100:650,delay:win?Math.random()*380:0,fill:'both'});
    ani.onfinish=()=>p.remove();
  }
}
async function flight(index) {
  if(reduce.matches)return;
  const from=human()?$('hand').children[index]:document.querySelector('[data-player="'+g.turn+'"] .fan img:nth-child(3)');
  const a=from.getBoundingClientRect(),d=document.querySelector('.discard').getBoundingClientRect();
  const el=document.createElement('div');el.className='flying';el.innerHTML=gameCard(g.hands[g.turn][index]);
  Object.assign(el.style,{left:d.left+'px',top:d.top+'px',width:d.width+'px',height:d.height+'px'});
  document.body.append(el);
  from.style.opacity='.15';
  const dx=a.x+a.width/2-d.x-d.width/2,dy=a.y+a.height/2-d.y-d.height/2;
  const anim=el.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+(a.width/d.width)+') rotate(-10deg)'},{transform:'translate('+dx*.55+'px,'+(dy*.5-38)+'px) scale(1.24) rotate(-4deg)',offset:.5},{transform:'rotate(8deg)'}],{duration:260,easing:'ease-in-out'});
  await anim.finished.catch(()=>{});el.remove();
}
async function commit(index) {
  if(busy||modal.open||inLobby()||!legal(g,index))return;
  clearTimeout(timer);busy=true;
  const byHuman=human();
  renderSelection();playSound('put');
  await flight(index);
  const last=play(g,index);
  const continuing=g.pairStep===2;
  selected=-1;
  save();render();
  if(byHuman&&!continuing&&!last.boom){
    const dealt=last.step===2?[...$('hand').children].slice(-2):[$('hand').children[index]];
    for(const el of dealt)animate(el,[{opacity:0,translate:'0 20px'},{opacity:1,translate:'0 0'}],300);
  }
  animate($('sum'),[{scale:.7},{scale:1.18},{scale:1}],310);
  if(last.boom){
    playSound('fire');particles(false);
    animate($('orb'),[{scale:1},{scale:1.5,rotate:'-10deg'},{scale:.8,rotate:'12deg'},{scale:1}],660);
    animate($('surface'),[{translate:'0'},{translate:'-9px 4px'},{translate:'10px -3px'},{translate:'-5px 3px'},{translate:'3px -2px'},{translate:'0'}],340);
    await delay(reduce.matches?260:830);
  }
  busy=false;renderSelection();
  if(g.phase!=='play')result();
  else {
    if(human())playSound('turn');
    schedule();
  }
}
function schedule() {
  clearTimeout(timer);
  if (touring||storeDialog.open||inLobby()||g.phase!=='play'||human()||busy||modal.open||document.hidden)return;
  timer=setTimeout(()=>{
    if(touring||storeDialog.open||inLobby()||modal.open||document.hidden||busy||human())return;
    commit(choose(g));
  },g.pairStep?700:490);
}
function openPopup(kind,title,body,buttons=[],closable=true) {
  clearTimeout(timer);popup=kind;$('toast').hidden=true;
  modal.className=kind;
  const box=modal.querySelector('.dialogBody');
  box.innerHTML=(closable?'<button class="x" aria-label="닫기">'+icon('close')+'</button>':'')+'<h2 id="modalHeading">'+title+'</h2>'+body+'<div class="modalActions"></div>';
  if(closable)box.querySelector('.x').onclick=closePopup;
  for(const [label,action,style='gold'] of buttons) {
    const b=document.createElement('button');b.className=style;b.textContent=label;b.onclick=action;
    box.lastElementChild.append(b);
  }
  if(!modal.open)modal.showModal();
  box.scrollTop=0;
  animate(box,[{opacity:.4,scale:.94},{opacity:1,scale:1}],180);
}
function rememberLesson(){
  if(activeLesson){
    seenLessons.add(activeLesson);
    activeLesson=undefined;
    try{localStorage.setItem(lessonStore,JSON.stringify([...seenLessons]))}catch{}
  }
}
function closePopup() {
  rememberLesson();
  if(modal.open)modal.close();
  popup='';schedule();
}
function dismiss(){
  if(popup!=='result') closePopup();
}
modal.addEventListener('cancel',event=>{event.preventDefault();dismiss()});
modal.addEventListener('click',event=>{if(event.target===modal)dismiss()});
function showLesson(key){
  activeLesson=key;
  if(key!=='board-numbers'&&key!=='board-specials'){
    const lesson=ruleLesson(g,key);
    openPopup('lesson',lesson.title,lesson.body,[['확인',closePopup]],false);
    return;
  }
  const steps=tourSteps(g,key);
  if(!steps.length){activeLesson=undefined;schedule();return}
  clearTimeout(timer);
  touring=true;
  runTour(g,steps,(step,finished)=>{
    if(finished){
      touring=false;
      rememberLesson();
    }
    if(step.action==='select'||step.action==='try')select(step.i);
    else if(step.action==='submit'){submit();return}
    else playSound('tap');
    if(finished){
      if(step.action==='try')$('submit').focus({preventScroll:true});
      schedule();
    }
  });
}
function begin(){
  const key=lessonKey(g,seenLessons);
  if(inLobby()) {
    setScreen(false);
    if(!key)animate(table,[{opacity:.25,scale:.975},{opacity:1,scale:1}],240);
  }
  busy=false;selected=-1;save();render();
  if(g.phase!=='play')result();
  else {
    if(key)showLesson(key);
    else schedule();
  }
}
function startMatch(match) {
  clearTimeout(timer);
  $('particles').replaceChildren();
  g=match;closePopup();begin();playSound('draw');
}
function newMatch(){
  startMatch(newStage(progress,g.stage.id));
}
function newRound(){
  if(!advance(g))return;
  closePopup();begin();playSound('draw');
}
function result(){
  // Keep the actual explosion on screen while resolving any remaining AI turns.
  const last=g.last, i=last.i;
  if(finishBots(g))save();
  const gameOver=g.phase==='end', win=g.life.findIndex(n=>n>0);
  const won=win===0;
  const what=dangerText(last.sum);
  const stage=g.stage.id;
  const victory=stage===LAST_STAGE?'1,000 스테이지 완주!':'스테이지 '+stage+' 클리어!';
  const unlock=stage===LAST_STAGE?'모든 스테이지를 클리어했습니다!':'스테이지 '+(stage+1)+'에 도전하세요!';
  const footer=!gameOver?'홈에 다녀와도 '+(g.round+1)+'라운드부터 이어집니다.':
    won?unlock:progress.losses>=3&&stage>progress.cleared?'재도전 보너스가 적용됩니다.':'다시하기로 같은 스테이지에 도전하세요.';
  const title=gameOver?(won?victory:'스테이지 '+stage+' · 도전 실패'):name(i)+(g.life[i]?' · 하트 −1':' 탈락!');
  const formula=last.legacy?'합계 '+last.sum:last.before+' '+appliedLabel(last)+' = '+last.sum;
  const order=gameOver?[win,...g.out.slice().reverse()]:g.life.map((_,n)=>n);
  const leaderboard=order.map((j,k)=>'<div class="scoreRow">'+(gameOver?'<b>'+(k+1)+'위</b>':'')+face(j)+'<strong>'+name(j)+'</strong>'+hearts(g.life[j])+'</div>').join('');
  const reason='<div class="formula">'+formula+'</div><p>'+what+'</p>';
  const primary=won&&stage<LAST_STAGE
    ? ['다음 스테이지',()=>startMatch(enterStage(progress,g))]
    : ['다시하기',newMatch];
  const actions=gameOver
    ? [['홈',showLobby,'plain'],primary]
    : [['다음 라운드',newRound],['홈',showLobby,'plain']];
  openPopup('result',title,reason+'<div class="scores">'+leaderboard+'</div>'+(footer?'<p class="outcome">'+footer+'</p>':''),actions,false);
  if(gameOver){playSound(won?'win':'lose');if(won)particles(true)}
}
function restart(){
  openPopup('confirm','새 게임을 시작할까요?','<p>스테이지 '+g.stage.id+'의 첫 라운드로 돌아갑니다.<br>클리어 기록은 유지됩니다.</p>',[['취소',closePopup,'plain'],['다시 시작',newMatch]]);
}
function history(){
  const logs=g.log.slice().reverse().map(e=>{
    if(e.kind==='start')return '<h3>ROUND '+e.round+' <small>금지 합계 '+e.traps.join(' · ')+' · 60+</small></h3>';
    const action=e.legacy?'이전 규칙':e.c===REV?dirText(e.dir):e.c===TWO?'×2 · 두 장 내기':e.before+' '+appliedLabel(e);
    const step=e.step?'<small class="logStep">'+e.step+'/2</small> ':'';
    return '<div class="logrow">'+face(e.i)+'<span>'+name(e.i)+'</span><span>'+step+action+'</span><b>'+e.sum+(e.boom?' 폭발':'')+'</b></div>';
  }).join('');
  openPopup('records','턴 기록','<div class="logs">'+logs+'</div>',[['돌아가기',closePopup]]);
}
function help(){
  const s=g.stage;
  const details=describeStage(s).map(t=>'<p>'+t+'</p>').join('');
  openPopup('rules','게임 방법',
    '<div class="guide"><h3>스테이지 '+s.id+' · '+CHAPTERS[s.chapter]+'</h3>'+details+
    '<p>이번 라운드는 '+s.warm+'부터 시작합니다. 합계가 <b>'+g.traps.join(', ')+'</b>에 정확히 닿거나 <b>60 이상</b>이면 폭발합니다. 금지 합계는 건너뛰어도 되지만 빼기로 다시 닿으면 폭발합니다.</p>'+
    '<h3>하트를 지키세요</h3><p>나는 하트 3개로 시작합니다. 폭발시킨 사람은 하트 1개를 잃고 다음 라운드를 시작합니다. 탈락하면 시계 방향의 다음 사람이 시작합니다. AI 두 명을 모두 이기면 다음 스테이지가 열립니다.</p>'+
    '<p>각 스테이지는 여러 라운드로 진행됩니다. 5번째는 도전, 10번째는 보스전입니다. 같은 스테이지에서 세 번 지면 재도전 보너스를 받습니다.</p>'+
    '<h3>카드 내기</h3><p>카드를 누르면 적용될 합계를 볼 수 있습니다. 같은 카드를 다시 누르거나 내기 버튼으로 확정하세요. 보통 한 장을 내면 한 장을 받습니다.</p>'+
    '<p>카드에 보라색 표시가 있다면 이번 스테이지에서 적용되는 값이나 방향 전환 효과입니다.</p>'+
    '<h3>특수 카드</h3>'+[[-4,'빼기','합계가 '+(s.ice||4)+'만큼 줄어듭니다. 0 아래로 내려가지 않습니다.'],[REV,'방향 전환','합계를 유지하고 진행 방향을 바꿉니다.'],[TWO,'두 장 내기','다음 사람이 두 장을 차례로 내고 나서 두 장을 받습니다.']].map(([c,n,d])=>'<div class="example"><div>'+front(c)+'</div><p><b>'+n+'</b><br>'+d+'</p></div>').join('')+
    '<h3>×2를 받았다면</h3><p>첫 장은 +1~+9만 낼 수 있습니다. 폭발하면 즉시 라운드가 끝납니다. 둘째 장은 남은 네 장 중 무엇이든 가능합니다. ×2를 내면 다음 사람도 두 장을 냅니다.</p>'+
    '<h3>키보드</h3><p>1~5로 선택하고 Enter로 냅니다. Esc로 선택을 취소합니다.</p></div>',[['확인',closePopup]]);
}
$('submit').onclick=submit;
$('sound').onclick=()=>{sound=!sound;activate();playSound('tap');setSound();save()};
function whenReady(fn) {
  return ()=>{if(!busy)fn();else toast('카드를 내는 중입니다.')};
}
$('history').onclick=whenReady(history);
$('help').onclick=whenReady(help);
$('restart').onclick=whenReady(restart);
document.addEventListener('visibilitychange',schedule);
window.addEventListener('pageshow',schedule);
window.addEventListener('keydown',e=>{
  if(touring||storeDialog.open||inLobby()||modal.open||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
  activate();
  if(/^[1-5]$/.test(e.key) && canPlay()){
    e.preventDefault();
    const pos=Number(e.key)-1;
    if(!legal(g,pos)){
      if(g.pairStep===1)toast('첫 장에는 +1~+9만 낼 수 있어요.');
      return;
    }
    $('hand').children[pos].focus({preventScroll:true});
    select(pos);
  }
  if(e.key==='Escape'){selected=-1;renderSelection()}
  if(e.key==='Enter' && (e.target===document.body||e.target.classList.contains('card'))){
    e.preventDefault();
    if(e.target.classList.contains('card')&&e.target.getAttribute('aria-pressed')!=='true')e.target.click();
    else submit();
  }
});
const inLobby=()=>!$('lobby').hidden;
const table=document.querySelector('.table');
document.querySelector('.titleCards').innerHTML=[2,5,8,REV].map(c=>'<div>'+front(c)+'</div>').join('');
function setScreen(lobby) {
  document.body.classList.toggle('in-lobby',lobby);
  $('lobby').hidden=!lobby;
  table.hidden=lobby;
  $('toast').hidden=true;
}
function showLobby() {
  clearTimeout(timer);
  setScreen(true);
  closePopup();
  selected=-1;
  $('hand').replaceChildren();
  $('particles').replaceChildren();
  paintLobby();
  $('start').disabled=false;
}
$('start').onclick=()=>{
  if(!inLobby() || modal.open)return;
  activate();
  g=enterStage(progress,g);
  begin();
  playSound(g.moves?'turn':'draw');
};
$('home').onclick=whenReady(showLobby);
// Only the display data is swapped for the store fitting room. Nothing
// from the preview is persisted or allowed to schedule a bot turn.
setupShop({
  sound:kind=>{activate();playSound(kind)},
  apply:({pack,scene})=>{
    document.body.dataset.pack=pack;
    document.body.dataset.scene=scene;
    for(const img of document.querySelectorAll('.stack img'))img.src=backOf(pack);
  },
  board:show=>{
    if(!show){setScreen(true);paintLobby();return}
    const current=g;
    try{
      const id=lobbyStageId(progress,current);
      g=newStage(progress,id,()=>0.47);
      g.hands[0]=[2,5,8,REV,TWO];
      setScreen(false);
      render();
      $('turn').textContent='테마 미리보기';
      $('prediction').textContent='';
    }finally{g=current}
  }
});
$('shopOpen').disabled=false;
showLobby();
