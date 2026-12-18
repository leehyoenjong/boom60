import {stageInfo,stageTraps,patternHit,currentStage,recordResult,progressOf} from './stages.mjs';
export const REV = 'R', TWO = 'X', LIMIT = 60, SIZE = 5, HEARTS = 3;
export const DECK = [
  ...Array.from({length:54}, (_,i) => 1 + (i % 9)),
  ...Array(4).fill(-4), ...Array(4).fill(REV), ...Array(4).fill(TWO)
];
const pick = (a, r) => a[Math.floor(r()*a.length)];
const regular = c => Number.isInteger(c) && c>=1 && c<=9;
function shuffle(a,r) {
  for (let i = a.length-1; i > 0; i--) {
    const j = Math.floor(r()*(i+1));
    [a[i],a[j]] = [a[j],a[i]];
  }
  return a;
}
export function createMatch(mode='ai',level=1,random=Math.random,stage=null) {
  const game = {mode,level,round:0,life:[HEARTS,HEARTS,HEARTS],out:[],turn:0,log:[],moves:0};
  if(stage){
    game.stage=stage;
    game.life=[HEARTS,stage.aiHearts,stage.rivalHearts];
  }
  deal(game,random);
  return game;
}
export const alive = g => g.life.filter(n => n > 0).length;
export function neighbor(g, from=g.turn, dir=g.dir) {
  for (let d=1; d<=3; d++) {
    const i = (from+3+dir*d)%3;
    if (g.life[i]>0) return i;
  }
  return -1;
}

// Reserve a normal number for the last free slot of an otherwise special-only
// hand. This keeps the first play of a pair possible, without a redraw action.
function draw(g, needNumber=false) {
  if (!needNumber && g.deck.length) return g.deck.pop();
  const pos=g.deck.findLastIndex(regular);
  if (pos!==-1) return g.deck.splice(pos,1)[0];
  // An old save may have consumed extra cards before the rule change.
  const prior=g.used.findIndex(regular);
  if(prior<0) throw Error('No number card available');
  return g.used.splice(prior,1)[0];
}
function fill(g, hand) {
  while(hand.length<SIZE)hand.push(draw(g,hand.length===SIZE-1 && !hand.some(regular)));
}

function deal(g, r) {
  g.round++;
  const zones = g.stage?stageTraps(g.stage,g.round):[11,26,41].map(n => n + Math.floor(r()*8));
  if(!g.stage && g.traps && g.traps.every((n,i)=>n===zones[i])) zones[0]=zones[0]===18?11:zones[0]+1;
  Object.assign(g,{sum:g.stage?.warm||0,dir:1,pairStep:0,traps:zones,deck:shuffle([...DECK],r),used:[],hands:[[],[],[]],
    last:null,phase:'play'});
  for (let i=0;i<3;i++) {
    if(!g.life[i]) continue;
    if (g.round===1) {
      for(const card of [1+Math.floor(r()*3),4+Math.floor(r()*3),7+Math.floor(r()*3),-4,REV]) {
        g.deck.splice(g.deck.indexOf(card),1);
        g.hands[i].push(card);
      }
    } else fill(g,g.hands[i]);
  }
  g.log.push({kind:'start',round:g.round,traps:[...g.traps]});
}
export function restoreMatch(g) {
  if(!g || g.mode!=='ai' || ![0,1,2].includes(g.level) || !Array.isArray(g.log) ||
     !['play','round','end'].includes(g.phase) || g.life?.length!==3 ||
     g.hands?.length!==3 || !g.hands.every(Array.isArray))return;
  if(g.pairStep===undefined){
    // Keep scores and turn order from the first release. A pending ×2 now
    // starts a two-card turn. Old totals remain historical facts.
    g.pairStep=g.boost && g.phase==='play'?1:0;
    delete g.boost;
    delete g.exchange;
    g.started=g.log.some(e=>e.kind==='exchange');
    g.log=g.log.filter(e=>e.kind!=='exchange');
    for(const e of [...g.log,g.last]){
      if(!e)continue;
      if(e.doubled || e.c===TWO) e.legacy=true;
      delete e.doubled;
    }
    for(const hand of g.hands){
      if(g.phase==='play' && hand.length===SIZE && !hand.some(regular)){
        const c=draw(g,true);
        g.deck.unshift(hand.pop());
        hand.push(c);
      }
    }
  }
  if(![0,1,2].includes(g.pairStep))return;
  if(g.phase==='play' && g.hands[g.turn]?.length!==(g.pairStep===2?SIZE-1:SIZE))return;
  return g;
}
// Legacy API for the pre-campaign test suite. The UI calls enterStage().
export function startFromLobby(saved, r=Math.random) {
  if(saved?.mode!=='ai') return createMatch('ai',1,r);
  const level=[0,1,2].includes(saved.level)?saved.level:1;
  if(saved.phase==='end' || !saved.life[0] || !(saved.moves || saved.started))
    return createMatch('ai',level,r);
  if(saved.phase==='round') advance(saved,r);
  return saved;
}

export function newStage(progress,id=currentStage(progress),r=Math.random){
  const losses=id===progress.cleared+1?progress.losses:0;
  return createMatch('ai',1,r,stageInfo(id,losses));
}
// A replay may still be in progress even though the next stage is unlocked.
export function lobbyStageId(progress,saved){
  if(progress.cleared>0 && saved?.stage?.id===progress.cleared &&
      saved.life[0]>0 && (saved.phase==='play'||saved.phase==='round'))return saved.stage.id;
  return currentStage(progress);
}
export function enterStage(progress,saved,r=Math.random){
  const id=lobbyStageId(progress,saved);
  if(saved?.stage?.id!==id || saved.phase==='end' || !saved.life[0])return newStage(progress,id,r);
  if(saved.phase==='round')advance(saved,r);
  return saved;
}
export function loadCampaign(data,legacy){
  const progress=progressOf(data);
  let match;
  try{
    match=restoreMatch(data?data.match:legacy);
    if(match && !data && match.phase!=='end' && match.life[0] && match.moves){
      match.stage=stageInfo(1);match.level=1;
    }else if(match?.stage?.id===lobbyStageId(progress,match)){
      match.stage=stageInfo(match.stage.id,match.stage.id>progress.cleared?progress.losses:0);match.level=1;
    }else match=undefined;
    if(match?.phase==='round' && match.life[0]===0)finishBots(match);
    if(match?.phase==='end')recordResult(progress,match);
  }catch{match=undefined}
  return {progress,match};
}

export function advance(g,r=Math.random) {
  if(g.phase!=='round') return false;
  if (!g.life[g.turn]) g.turn=neighbor(g,g.turn,1);
  deal(g,r);
  return true;
}
export function legal(g,index){
  return g.phase==='play' && Number.isInteger(index) && index>=0 && index<g.hands[g.turn].length
    && (g.pairStep!==1 || regular(g.hands[g.turn][index]));
}
export function predict(g, card) {
  const s=g.stage;
  const delta=typeof card!=='number'?0:card>0?card+(s?.boost||0):-(s?.ice||4);
  const sum=Math.max(0,g.sum+delta);
  const dir=(card===REV || (s?.flip && card===s.flip))?-g.dir:g.dir;
  const boom=sum>=LIMIT || g.traps.includes(sum) || patternHit(s,sum);
  return {sum,dir,boom,delta};
}
export function play(g,index) {
  if(!legal(g,index))return null;
  const i=g.turn, step=g.pairStep, hand=g.hands[i];
  const [c]=hand.splice(index,1);
  const {sum,dir,boom,delta}=predict(g,c);
  const event={kind:'play',i,c,before:g.sum,step,sum,boom,dir,delta};
  g.last=event;
  g.log.push(event);
  g.moves++;
  g.sum=sum;
  g.dir=dir;
  g.used.push(c);
  if (boom) {
    g.pairStep=0;
    g.life[i]--;
    if(!g.life[i]) g.out.push(i);
    g.phase=alive(g)===1?'end':'round';
  } else if(step===1){
    // The four remaining cards are the only choices for the second play.
    g.pairStep=2;
  } else {
    if(step===2)fill(g,hand);
    else hand.splice(index,0,draw(g,!hand.some(regular)));
    g.pairStep=c===TWO?1:0;
    g.turn=neighbor(g);
  }
  return event;
}

// Look only at the bot's own hand and the public card distribution.
function scoring(g, hand, card) {
  const p=predict(g,card);
  const next=neighbor(g,g.turn,p.dir);
  const future={...p,traps:g.traps,stage:g.stage};
  let invalid=card===TWO?12:0;
  for(let n=1;n<=9;n++)if(predict(future,n).boom)invalid+=6;
  if(card!==TWO&&predict(future,-4).boom)invalid+=4;
  const fails=invalid/DECK.length;
  const threat=p.sum>=49;
  const reserve=hand.filter(c=>!regular(c)).length-Number(!regular(card));
  const lead=g.life[next]===Math.max(...g.life)?1:0;
  let points=Math.pow(fails,SIZE)*(110+lead*35) + fails*(threat?21:6);
  if(!threat)points+=reserve*7 + (typeof card==='number'?card*.21:0);
  else{
    points+=reserve*3+lead*1.5;
    if(p.sum>=56)points+=2;
    if(!reserve && p.sum<56)points-=6;
  }
  if(card===REV && alive(g)===2 && !threat)points-=2;
  if(card===-4 && g.sum>52 && !reserve)points+=3;
  return points;
}
export function choose(g,r=Math.random) {
  const hand=g.hands[g.turn];
  const all=hand.map((c,i)=>({c,i,p:predict(g,c)})).filter(a=>legal(g,a.i));
  let safe=all.filter(a=>!a.p.boom);
  const stageBot=g.stage&&g.turn!==0;
  const plan=stageBot?g.stage.plan:g.level===2?.70:0;
  if(stageBot && r()<g.stage.mistake)return pick(all,r).i;
  if(!stageBot&&g.level===0)return pick(safe.length && r()<.72 ? safe : all,r).i;
  if(!safe.length)return pick(all,r).i;
  if(g.pairStep===1){
    // Check the intermediate sum AND the remaining cards. Never plan
    // around a new card that won't be drawn until both plays are over.
    for(const a of safe){
      const after={...a.p,traps:g.traps,turn:g.turn,life:g.life,stage:g.stage};
      const remaining=hand.filter((_,j)=>j!==a.i);
      const finish=remaining.filter(c=>!predict(after,c).boom);
      a.viable=finish.length>0;
      if(plan>0 && a.viable)a.score=Math.max(...finish.map(c=>scoring(after,remaining,c)));
    }
    const viable=safe.filter(a=>a.viable);
    if(viable.length)safe=viable;
    else return pick(safe,r).i;
  }
  if(!plan || r()<1-plan)return pick(safe,r).i;
  return safe.map(a=>({i:a.i,points:(a.score??scoring(g,hand,a.c))+r()*.45}))
    .sort((a,b)=>b.points-a.points)[0].i;
}

// Resolve the ranking right away if the human is the first to be eliminated.
export function finishBots(g,r=Math.random) {
  if(g.phase!=='round' || g.life[0]!==0) return false;
  while(g.phase!=='end'){
    if(g.phase==='round') advance(g,r);
    play(g,choose(g,r));
  }
  return true;
}
