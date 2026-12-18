import {front,face} from './art.mjs';
import {neighbor} from './game.mjs';

export const pointerSvg='<svg class="tapHand" viewBox="0 0 64 72" aria-hidden="true">'+
    '<circle cx="18" cy="16" r="12" fill="none" stroke="#ffe34a" stroke-width="3"/>'+
    '<path d="M24 58 8 40q-4-7 2-10 4-2 9 4l4 4-11-22q-3-6 2-9 6-3 9 4l8 15q2-6 9-3 6-4 11 1 6-1 8 6l3 10q3 12-6 23l-21 5Z" fill="#fffefa" stroke="#111931" stroke-width="3.8" stroke-linejoin="round"/>'+
    '<path d="M31 26l3 7m6-10 3 8m8-7 2 7" fill="none" stroke="#16213d" stroke-width="3" stroke-linecap="round"/>'+
    '<path d="M31 61 56 52l5 11-26 8Z" fill="#ffcf29" stroke="#141d32" stroke-width="3.5" stroke-linejoin="round"/></svg>';

// The spotlight has a transparent centre and a full-screen shadow. Native
// buttons stay clickable. Read-only indicators get a temporary tap target.
export function runTour(g,steps,onAction){
  const root=document.createElement('div');
  root.id='boardTour';
  root.innerHTML='<button class="spotFrame" type="button">'+pointerSvg+'</button>'+
    '<div class="coachBox"><div class="coachTop"><span class="coachProgress"></span><button class="coachSkip" type="button">건너뛰기</button></div>'+
    '<div class="coachBody"><div class="coachArt" aria-hidden="true"></div><div id="coachWords" aria-live="polite" aria-atomic="true">'+
    '<strong></strong><p></p><small></small></div></div></div>';
  document.body.append(root);
  const frame=root.querySelector('.spotFrame'),box=root.querySelector('.coachBox');
  const skip=root.querySelector('.coachSkip'),words=root.querySelector('#coachWords');
  const hand=document.getElementById('hand');
  let page=0,target,native,previousDescription,layoutFrame=0,active=true,autoScroll=false;
  const frozen=[];
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function locate(step){
    if(step.target==='card')return hand.children[step.i];
    if(step.target==='sum')return document.querySelector('#orb .counter');
    if(step.target==='rival')return document.querySelector('#seat'+neighbor(g,0)+' .fan');
    return document.getElementById(step.target);
  }
  function position(){
    if(!active||!target)return;
    const s=steps[page],r=target.getBoundingClientRect(),w=root.clientWidth,h=root.clientHeight;
    const pad=s.target==='rival'?12:s.target==='direction'?8:s.target==='card'?2:4;
    if(autoScroll&&(r.bottom>h-12||r.top<12)){
      autoScroll=false;
      target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
      queueLayout();return;
    }
    const x=clamp(r.left-pad,5,w-10),y=clamp(r.top-pad,5,h-10);
    const width=Math.min(w-x-5,r.right+pad-x),height=Math.min(h-y-5,r.bottom+pad-y);
    const center=x+width/2;
    Object.assign(frame.style,{left:x+'px',top:y+'px',width:width+'px',height:height+'px'});
    const bw=box.offsetWidth,bh=box.offsetHeight;
    const gap=h<475?16:24;
    const roomBelow=h-y-height,above=y>=bh+gap+6||y>=roomBelow;
    const left=clamp(center-bw/2,10,w-bw-10);
    const top=clamp(above?y-bh-gap:y+height+gap,6,h-bh-6);
    box.classList.toggle('below',!above);
    box.style.left=left+'px';box.style.top=top+'px';
    box.style.setProperty('--point',clamp(center-left,21,bw-21)+'px');
    // A pointer below a low target would be clipped, and a pointer above it
    // would compete with the caption. Point from the roomier side instead.
    const side=(above&&roomBelow<38)||s.target==='submit'||s.target==='hazards';
    frame.classList.toggle('atSide',side);
    frame.classList.toggle('fromLeft',side?center>w/2:x+width>w-39);
    frame.classList.toggle('fromTop',!side&&!above);
  }
  function queueLayout(){
    cancelAnimationFrame(layoutFrame);
    layoutFrame=requestAnimationFrame(position);
  }
  const onResize=()=>{autoScroll=true;queueLayout()};
  const watch=new ResizeObserver(onResize);
  watch.observe(root);watch.observe(box);
  window.addEventListener('resize',onResize);
  window.addEventListener('scroll',queueLayout,true);
  function release(){
    if(target){
      target.classList.remove('tourLive');
      watch.unobserve(target);
      if(native){
        target.removeEventListener('click',tap,true);
        if(previousDescription===null)target.removeAttribute('aria-describedby');
        else target.setAttribute('aria-describedby',previousDescription);
      }
    }
    for(const other of frozen)other.inert=false;
    frozen.length=0;
  }
  function stop(){
    active=false;
    release();
    watch.disconnect();
    window.removeEventListener('resize',onResize);
    window.removeEventListener('scroll',queueLayout,true);
    window.removeEventListener('keydown',keys,true);
    cancelAnimationFrame(layoutFrame);
    root.remove();
  }
  function keys(e){
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();skip.click()}
    else if(/^[1-5]$/.test(e.key)&&steps[page].i===Number(e.key)-1&&native&&steps[page].action==='select'){
      e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)target.click();
    }
  }
  function tap(e){
    e.preventDefault();e.stopImmediatePropagation();
    if(!active)return;
    const step=steps[page];
    if(page===steps.length-1){stop();onAction(step,true);return}
    release();onAction(step,false);
    page++;show();
  }
  function show(){
    const step=steps[page];
    target=locate(step);
    if(!target){stop();onAction({action:'skip'},true);return}
    native=target.matches('button:enabled')&&step.action!=='look';
    target.classList.add('tourLive');
    frame.dataset.kind=step.target;
    frame.classList.toggle('passThrough',native);
    frame.tabIndex=native?-1:0;
    frame.setAttribute('aria-hidden',String(native));
    frame.setAttribute('aria-label',step.hint||step.title);
    frame.setAttribute('aria-describedby','coachWords');
    root.querySelector('.coachProgress').textContent=g.round+'라운드  ·  '+(page+1)+' / '+steps.length;
    root.querySelector('.coachArt').innerHTML=step.c!==undefined?front(step.c):face(0);
    words.querySelector('strong').textContent=step.title;
    words.querySelector('p').textContent=step.text;
    words.querySelector('small').textContent=step.hint||'';
    // Keep exactly two reachable controls: the highlighted target and Skip.
    for(let el=native?target:root;el!==document.body;el=el.parentElement){
      for(const other of el.parentElement.children){
        if(other!==el&&other!==root&&!other.inert){other.inert=true;frozen.push(other)}
      }
    }
    if(native){
      previousDescription=target.getAttribute('aria-describedby');
      target.setAttribute('aria-describedby','coachWords');
      target.addEventListener('click',tap,true);
    }
    watch.observe(target);
    autoScroll=true;position();
    (native?target:frame).focus({preventScroll:true});
  }
  skip.onclick=()=>{if(active){stop();onAction({action:'skip'},true)}};
  frame.onclick=tap;
  window.addEventListener('keydown',keys,true);
  show();
}
