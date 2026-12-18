// A ten-stage wave repeats throughout ten 100-stage chapters.
// All seat decisions use public rules. The card shuffle is independent of stage seeds.
export const LAST_STAGE=1000;
export const CHAPTERS=['첫 불꽃','해질녘 부두','구름 정원','얼음 동굴','태양 사막','번개 협곡','자정의 숲','용암 요새','별빛 항로','최후의 도화선'];
const wave=[-.16,-.07,0,.06,.18,-.12,-.03,.04,.09,.26];
const unlocks={tail:4,boost:7,multiple:12,ice:17,flip:22,warm:27,pair:32};
const ruleKeys=Object.keys(unlocks);
const firstCombo=40;
export function debutRule(s){
  if(s.id===firstCombo && s.keys.length>1)return 'combo';
  return s.keys.find(key=>unlocks[key]===s.id);
}
function mix(n){
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return (n^(n>>>16))>>>0;
}
const stageClamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function stageInfo(id,losses=0){
  if(!Number.isInteger(id)||id<1||id>LAST_STAGE)throw RangeError('Invalid stage');
  const chapter=Math.floor((id-1)/100), pos=(id-1)%10, boss=pos===9, mini=pos===4;
  const rest=pos===0||pos===5, assist=losses>=3;
  const unlocked=ruleKeys.filter(k=>id>=unlocks[k]);
  let keys=[];
  if(unlocked.length&&!rest){
    const intro=unlocked.find(k=>unlocks[k]===id);
    const first=intro||unlocked[(id+Math.floor(id/10)*3)%unlocked.length];
    keys.push(first);
    if(id>=firstCombo && (boss || (id>=61 && mini) || (id>=101 && pos===8) ||
        (id>=251 && pos===3) || (id>=501 && pos===7) || (id>=801 && pos===2))){
      const other=unlocked.filter(k=>k!==first && !(first==='tail'&&k==='multiple') && !(first==='multiple'&&k==='tail'));
      keys.push(other[mix(id+823)%other.length]);
    }
  }
  const value=(k,v)=>keys.includes(k)?v:0;
  const stage={
    id, chapter, pos, boss, mini, rest, assist, keys,
    tail:value('tail',2+mix(id*5)%8), multiple:value('multiple',5+mix(id*7)%5),
    boost:value('boost',id>=121 && mix(id)%2?2:1), ice:value('ice',8),
    flip:value('flip',1+mix(id*13)%9), warm:value('warm',6+mix(id*17)%13),
    pair:keys.includes('pair')
  };
  if(stage.tail && stage.warm%10===stage.tail)stage.warm++;
  if(stage.multiple && stage.warm && stage.warm%stage.multiple===0)stage.warm++;
  const pace=Math.pow((id-1)/999,.58);
  const pressure=stageClamp(.10+.66*pace+wave[pos],0,1);
  stage.trapCount=id<3?1:id<=8?2:stageClamp(2+Math.floor(pressure*2.3)+Number(boss||mini)-Number(!!(stage.tail||stage.multiple)),2,5);
  if(stage.pair)stage.trapCount=Math.max(3,stage.trapCount);
  const hp=id<=3?1:pressure<.26?1:pressure<.62?2:3;
  const second=id<=3?1:pressure<.35?1:pressure<.73?2:3;
  stage.aiHearts=assist?Math.max(1,hp-1):hp;
  stage.rivalHearts=assist?Math.max(1,second-1):second;
  stage.mistake=+(stageClamp(.32-pressure*.315+(assist?.12:0),.01,.44)).toFixed(3);
  stage.plan=+(stageClamp((pressure-.44)*.5-(assist?.16:0),0,.28)).toFixed(3);
  return stage;
}
export function patternHit(stage,sum){
  return !!(stage && sum>0 && ((stage.tail && sum%10===stage.tail)||(stage.multiple && sum%stage.multiple===0)));
}
// Avoid repeating the same opening hazards and rule set across stages.
const openingSalt={"84":1,"126":1,"141":1,"143":1,"206":1,"221":1,"241":1,"246":1,"426":1,"466":1,"476":1,"481":1,"486":1,"491":2,"496":2,"501":1,"891":1};
// Traps are stable on a retry. Keep the first play safe from fixed traps.
// Exclude numbers already covered by the digit/multiple rule.
export function stageTraps(s,round){
  const low=Math.max(10,s.warm+10+s.boost), pool=[];
  for(let n=low;n<=57;n++)if(!patternHit(s,n))pool.push(n);
  const groups=s.trapCount-Number(s.pair);
  const seed=mix(s.id*65537+round*1657+(round===1?(openingSalt[s.id]||0):0));
  const twins=seed%groups;
  const traps=[];
  for(let k=0;k<groups;k++){
    const from=Math.floor(pool.length*k/groups), to=Math.floor(pool.length*(k+1)/groups);
    const bin=pool.slice(from,to);
    const paired=s.pair&&k===twins;
    const options=paired?bin.filter((n,i)=>bin[i+1]===n+1):bin;
    const n=options[mix(seed+k*313)%options.length];
    traps.push(n);
    if(paired)traps.push(n+1);
  }
  return traps;
}
export function rulesFor(s){
  const rules={
    tail:['끝자리 '+s.tail+' 금지','합계의 끝자리가 '+s.tail+'이면 폭발합니다.'],
    multiple:[s.multiple+'의 배수 금지','합계가 '+s.multiple+'의 배수이면 폭발합니다. 0은 안전합니다.'],
    boost:['숫자 카드 +'+s.boost,'+1~+9를 내면 카드 값에 '+s.boost+'만큼 더합니다.'],
    ice:['−4 대신 −8','빼기 카드는 8을 뺍니다. 합계는 0 아래로 내려가지 않습니다.'],
    flip:['+'+s.flip+' 방향 전환','+'+s.flip+' 카드를 내면 합계를 올리고 진행 방향도 바꿉니다.'],
    warm:[s.warm+'부터 시작','매 라운드의 시작 합계가 '+s.warm+'입니다.'],
    pair:['연속 지뢰','금지 합계 중 두 숫자가 나란히 붙어 있습니다.']
  };
  return s.keys.map(k=>rules[k]);
}
export function stageTitle(s){
  return rulesFor(s).map(x=>x[0]).join(' · ')||'금지 합계 '+s.trapCount+'개';
}
export function progressOf(data){
  const cleared=Number.isInteger(data?.cleared)?stageClamp(data.cleared,0,LAST_STAGE):0;
  const losses=Number.isInteger(data?.losses)?stageClamp(data.losses,0,999):0;
  return {cleared,losses};
}
export const currentStage=p=>Math.min(LAST_STAGE,p.cleared+1);
export function recordResult(p,g){
  if(g.phase!=='end'||!g.stage||g.stage.id!==p.cleared+1||g.recorded)return false;
  if(g.life[0]>0){p.cleared=g.stage.id;p.losses=0}
  else p.losses=Math.min(999,p.losses+1);
  g.recorded=true;
  return true;
}
