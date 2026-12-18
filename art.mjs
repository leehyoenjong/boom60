const paths = {
  packs:'<path d="m7 5-4 1a2 2 0 0 0-1 2l3 12q.6 2 3 1l1-.4"/><rect x="9" y="3" width="12" height="17" rx="2.3" transform="rotate(8 15 12)"/><path d="m15 8 2 3-2 3-2-3Z" fill="currentColor"/>',
  scene:'<rect x="2" y="4" width="20" height="16" rx="2.5"/><circle cx="8" cy="10" r="1.5"/><path d="m3 18 5-4 3 2 5-6 6 7"/>',
  zoom:'<circle cx="10" cy="10" r="7.5"/><path d="m16 16 6 6M7 10h6m-3-3v6"/>',
  home:'<path d="m2 11 10-8 10 8M5 10v11h5v-7h4v7h5V10"/>',
  start:'<path fill="currentColor" d="M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z"/>',
  bot:'<rect x="3.5" y="7" width="17" height="13" rx="4"/><path d="M12 3v4M1 12v3m22-3v3M9 12v2m6-2v2"/>',
  group:'<circle cx="9" cy="8" r="4"/><path d="M2 20v-2a6 5 0 0 1 6-4h2a6 5 0 0 1 6 4v2M16 5q6 3 0 6m2 3q4 1 4 6"/>',
  chevron:'<path d="m5 9 7 7 7-7"/>',
  help:'<path d="M7 8c-1-7 11-7 10 0q0 2-3 4t-2 3"/><circle cx="12" cy="19.5" r=".8" fill="currentColor" />',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q6 7 0 14"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6"/>',
  reset:'<path d="M3.5 4v6H10M4 10a8.3 8.3 0 1 1 .8 6"/>',
  history:'<path d="M3.5 4v6H9M4 10a8.5 8.5 0 1 1 .6 6M12 8v5l3 2"/>',
  warn:'<path fill="currentColor" stroke="none" d="M10 3a2.3 2.3 0 0 1 4 0l9 15a2 2 0 0 1-2 3H3a2 2 0 0 1-2-3Z"/><path d="M12 8v5m0 3.6v.2" stroke="#301d1a" stroke-width="2.6"/>',
  spin:'<path d="M21 4v6h-6M3 20v-6h6m-5-5a8.5 8.5 0 0 1 16-1M4 16a8.5 8.5 0 0 0 16-1"/>',
  card:'<rect x="6" y="3" width="12" height="18" rx="2" transform="rotate(12 12 12)"/><path d="m12 9 2 3-2 3-2-3z" fill="currentColor"/>',
  play:'<g transform="rotate(-12 10 12)"><rect x="3" y="5" width="12" height="16" rx="2" fill="currentColor"/><path d="m9 10 2 3-2 3-2-3Z" fill="#ffdd54" stroke="none"/></g><path d="m17 4 1-2m2 6 2-1m-2 6 2 1"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  check:'<path d="m4 12 5 5 11-11"/>',
  trophy:'<path d="M6 4h12v4q0 8-6 8T6 8zM6 6H2q0 7 5 7m11-7h4q0 7-5 7M12 16v4m-4 1h8"/>'
};
export const icon = (name) => '<svg class="ico ic-'+name+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(name==='help'?3.1:2.25)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>';
export const face = i => '<div class="face f'+i+'"><img src="art/'+['dog','cat','rabbit'][i]+'.svg" alt=""></div>';
export const hearts = n => '<span class="hearts" aria-label="하트 '+n+'개">'+[0,1,2].map(k=>'<img class="'+(k<n?'':'spent')+'" src="art/heart.svg" alt="">').join('')+'</span>';
export const label = c => c==='R'?'방향 전환':c==='X'?'×2':c<0?'−4':'+'+c;
export function front(c) {
  const color = c==='R'?'violet':c==='X'?'orange':c<0?'green':c<=3?'blue':c<7?'yellow':'red';
  const corner = c==='R'?icon('spin'):label(c);
  const center = c==='R'?'<div class="reversal"><svg viewBox="0 0 100 88"><path d="M13 48Q13 11 54 11H60L60 1 86 22 60 44 60 32H44Q20 32 13 48ZM87 40Q87 77 46 77H40V87L14 66 40 44V56H56Q80 56 87 40Z" stroke-linejoin="round"/></svg></div>':
    '<span class="digit">'+(c<0?'<small>−</small>4':c==='X'?'<small>×</small>2':c)+'</span>';
  return '<div class="front '+color+'"><div class="paint"><div class="streak"></div><div class="shine"></div></div><div class="corner">'+corner+'</div>'+center+'<div class="corner low">'+corner+'</div>'+(c==='R'?'<div class="effect">방향 전환</div>':c==='X'?'<div class="effect">2장 내기</div>':'')+'</div>';
}
