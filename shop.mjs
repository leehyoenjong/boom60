import {icon,front} from './art.mjs';

// Cosmetics are independent of the deck, game saves and stage progression.
// A pack changes every printed face and every card back as one item.
export const catalog=[
  {id:'classic',pack:'클래식 붐',scene:'기본 테이블',back:'art/back.svg'},
  {id:'cosmos',pack:'우주 고양이',scene:'별빛 은하',back:'art/back-cosmos.svg'},
  {id:'tide',pack:'아기 고래',scene:'산호 바다',back:'art/back-tide.svg'},
  {id:'berry',pack:'딸기 토끼',scene:'캔디 구름',back:'art/back-berry.svg'}
];
const kinds=['pack','scene'];
const labels={pack:'카드팩',scene:'배경'};
const inventoryKey='boom60.themes-1';
const known=id=>catalog.some(x=>x.id===id);
export const backOf=id=>(catalog.find(x=>x.id===id)||catalog[0]).back;
export function loadInventory(data){
  const bag={owned:{}};
  for(const key of kinds){
    const list=data?.owned?.[key];
    bag.owned[key]=[...new Set(['classic',...(Array.isArray(list)?list.filter(known):[])])];
    bag[key]=bag.owned[key].includes(data?.[key])?data[key]:'classic';
  }
  return bag;
}
export function changeTheme(bag,kind,id,action){
  if(!kinds.includes(kind)||!known(id))return false;
  const list=bag.owned[kind];
  if(action==='claim'&&!list.includes(id)){
    list.push(id);
    return true;
  }
  if(action==='equip'&&list.includes(id)&&bag[kind]!==id){
    bag[kind]=id;
    return true;
  }
  return false;
}
export function previewOf(bag,kind,id){
  const set={pack:bag.pack,scene:bag.scene};
  if(kinds.includes(kind)&&known(id))set[kind]=id;
  return set;
}

export function setupShop({apply,board,sound}){
  const get=id=>document.getElementById(id);
  const dialog=get('themeStore'),checkout=get('checkout'),grid=get('shelf'),hero=get('heroArt');
  const action=get('storeAction'),tabButtons=[...dialog.querySelectorAll('[data-category]')];
  const hint=get('receipt'),packPreview=(id,large)=>'<div class="packFan" data-pack="'+id+'">'+
    '<div class="fanWing">'+front(2)+'</div><div class="fanWing">'+front(8)+'</div>'+
    '<img class="packBack" alt="" src="'+backOf(id)+'">'+(large?'<i></i><i></i><i></i>':'')+'</div>';
  const scenePreview=id=>'<div class="world" data-scene="'+id+'"></div>';
  let kind='pack',item,trying=false,storageOK=true,saved;
  try{saved=JSON.parse(localStorage.getItem(inventoryKey))}catch{storageOK=false}
  let bag=loadInventory(saved);
  // Refresh before acting if another tab has claimed or equipped a theme.
  function syncBag(){
    if(!storageOK)return;
    try{
      const latest=localStorage.getItem(inventoryKey);
      if(latest)bag=loadInventory(JSON.parse(latest));
    }catch{storageOK=false}
  }
  const isOwned=x=>bag.owned[kind].includes(x.id);
  const isEquipped=x=>x.id===bag[kind];
  apply(bag);
  function saveBag(){
    try{localStorage.setItem(inventoryKey,JSON.stringify(bag));storageOK=true}
    catch{storageOK=false}
  }
  function productArt(x,large=false){
    return kind==='pack'?packPreview(x.id,large):scenePreview(x.id);
  }
  function pick(x){
    item=x;
    for(const el of grid.children)el.setAttribute('aria-pressed',String(el.dataset.id===x.id));
    const mixed=previewOf(bag,kind,x.id);
    hero.dataset.scene=mixed.scene;
    hero.dataset.kind=kind;
    hero.innerHTML=kind==='pack'?packPreview(x.id,true):'';
    get('itemName').textContent=x[kind];
    get('whatChanges').textContent=kind==='pack'?'카드 앞면과 뒷면에 적용돼요.':x.id==='classic'?'챕터에 따라 배경이 바뀌어요.':'로비와 게임판에 적용돼요.';
    action.disabled=isEquipped(x);
    action.innerHTML=action.disabled?icon('check')+'장착 중':isOwned(x)?'장착하기':'구매하기';
    hint.hidden=true;
    get('noStorage').hidden=storageOK;
  }
  function refreshGrid(){
    get('ownCount').textContent='보유 '+bag.owned[kind].length+' / '+catalog.length;
    grid.replaceChildren();
    for(const x of catalog){
      const el=document.createElement('button');
      el.type='button';el.dataset.id=x.id;el.className='product';
      const status=isEquipped(x)?'장착 중':isOwned(x)?'보유':'';
      el.setAttribute('aria-label',x[kind]+(status?' · '+status:''));
      el.innerHTML='<div class="sample" aria-hidden="true">'+productArt(x)+'</div>'+
        '<b>'+x[kind]+'</b>'+(status?'<span class="'+(isEquipped(x)?'wearing':'owned')+'">'+(isEquipped(x)?icon('check'):'')+status+'</span>':'');
      el.onclick=()=>{sound('tap');pick(x)};
      grid.append(el);
    }
    pick(item);
  }
  function category(key){
    kind=key;
    for(const el of tabButtons)el.setAttribute('aria-pressed',String(el.dataset.category===key));
    item=bag.owned[kind].length===1?catalog[1]:catalog.find(isEquipped);
    refreshGrid();
  }
  function notify(text){
    hint.textContent=text;hint.hidden=false;
    clearTimeout(notify.timer);
    notify.timer=setTimeout(()=>hint.hidden=true,2100);
  }
  function finish(change){
    syncBag();
    if(!changeTheme(bag,kind,item.id,change)){apply(bag);refreshGrid();return}
    saveBag();
    apply(bag);
    refreshGrid();
    sound(change==='equip'?'draw':'win');
    notify(item[kind]+(change==='equip'?' 장착 완료!':' 획득!'));
    if(action.disabled)grid.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    else action.focus({preventScroll:true});
  }
  for(const tab of tabButtons)tab.onclick=()=>{if(kind!==tab.dataset.category){sound('tap');category(tab.dataset.category)}};
  get('shopOpen').onclick=()=>{
    sound('tap');syncBag();apply(bag);category('pack');dialog.showModal();get('boutique').scrollTop=0;
  };
  get('shopClose').onclick=()=>{sound('tap');dialog.close()};
  action.onclick=()=>{
    if(isOwned(item)){finish('equip');return}
    sound('tap');
    get('checkoutArt').innerHTML=productArt(item);
    get('checkoutName').textContent=item[kind]+' '+labels[kind];
    checkout.showModal();
  };
  get('abortPurchase').onclick=()=>{sound('tap');checkout.close()};
  get('claimPurchase').onclick=()=>{
    if(!checkout.open)return;
    checkout.close();
    finish('claim');
  };
  function preview(value){
    if(trying===value)return;
    sound('tap');
    trying=value;
    const options=previewOf(bag,kind,item.id);
    apply(value?options:bag);
    board(value);
    dialog.classList.toggle('tryBoard',value);
    document.body.classList.toggle('fitting',value);
    get('tryName').textContent=item[kind];
    (value?get('toShop'):get('tryIt')).focus({preventScroll:true});
  }
  get('tryIt').onclick=()=>preview(true);
  get('toShop').onclick=()=>preview(false);
  dialog.addEventListener('cancel',e=>{if(trying){e.preventDefault();preview(false)}});
  dialog.addEventListener('close',()=>{if(trying)preview(false)});
}
