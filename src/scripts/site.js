const $=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
if($('#shuffle')){
  const fan=$('.fan'),reserve=$('#reserve').content;
  function layout(){
    [...fan.children].forEach((a,i)=>a.style.setProperty('--i',i-3));
  }
  $('#shuffle').onclick=()=>{
    const order=[...fan.children,...reserve.children];
    let last=order[3];
    for(let i=order.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    if(order[3]===last)[order[3],order[5]]=[order[5],order[3]];
    fan.replaceChildren(...order.slice(0,7));reserve.replaceChildren(...order.slice(7));layout();
    if(!reduced.matches)for(const a of fan.children)a.animate([{opacity:.42,translate:'0 13px'},{opacity:1,translate:'0 0'}],{duration:280});
  };
}
if($('.prose')){
  const text=$('.prose');
  let size=0;
  try{size=Number(localStorage.getItem('reader-size'))||0}catch{}
  const change=d=>{
    size=Math.max(-2,Math.min(5,size+d));
    text.style.setProperty('--size',size+'px');
    for(const button of all('[data-size]'))button.disabled=button.dataset.size==='1'?size===5:size===-2;
  };
  change(0);
  for(const button of all('[data-size]'))button.onclick=()=>{
    change(Number(button.dataset.size));
    try{localStorage.setItem('reader-size',size)}catch{}
  };
}
const form=$('#filters');
if(form){
  const sections=all('.shelves section'),shelf=$('.shelves'),items=all('.book');
  const extra=document.createElement('div');extra.className='rack';shelf.append(extra);
  const fields=['q','genre','shelf','read','published','order'];
  const control=name=>form.elements.namedItem(name);
  const view=$('.view'),refine=$('.refine'),options=$('#options');
  function expand(open){
    refine.setAttribute('aria-expanded',String(open));
    options.hidden=!open;
  }
  refine.onclick=()=>expand(options.hidden);
  let mixed=false;
  const mix=$('#mix');
  if(mix)mix.onclick=()=>{
    const bounds=new Map();
    if(!reduced.matches&&!shelf.classList.contains('list')){
      for(const item of items)if(!item.hidden)bounds.set(item,item.getBoundingClientRect());
    }
    mixed=!mixed;
    if(mixed){
      control('order').value='';
      for(let i=items.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [items[i],items[j]]=[items[j],items[i]];
      }
    }else items.sort((a,b)=>a.dataset.id-b.dataset.id);
    apply();
    for(const [item,from] of bounds){
      const to=item.getBoundingClientRect();
      item.animate([{translate:(from.left-to.left)+'px '+(from.top-to.top)+'px',scale:.91},{translate:'0 0',scale:1}],
       {duration:485,easing:'cubic-bezier(.16,.76,.22,1)'});
    }
  };
  function apply(){
    const data=new FormData(form),query=new URLSearchParams();
    for(const key of fields)if(data.get(key))query.set(key,data.get(key));
    const list=view.getAttribute('aria-pressed')==='true';
    if(list)query.set('view','list');
    view.textContent=list?'Cover view':'List view';
    shelf.classList.toggle('list',list);
    const q=data.get('q').trim().toLowerCase();
    const order=data.get('order');
    if(mix){
      if(order&&mixed){mixed=false;items.sort((a,b)=>a.dataset.id-b.dataset.id)}
      mix.textContent=mixed?'By verdict ↩':'Shuffle wall ⤨';
    }
    const orderBy={'Last read':'read','Title':'title','Author':'author','First published':'published'}[order];
    const visible=items.filter(a=>{
      const d=a.dataset;
      a.hidden=!(d.title+' '+d.author).toLowerCase().includes(q)||['genre','shelf','read','published'].some(key=>data.get(key)&&data.get(key)!==d[key]);
      return !a.hidden;
    });
    if(orderBy)visible.sort((a,b)=>a.dataset[orderBy].localeCompare(b.dataset[orderBy],'en')*(orderBy==='read'?-1:1));
    const flat=!!orderBy||mixed||!!mix&&!list;
    extra.hidden=!flat;
    if(flat)extra.replaceChildren(...visible);
    for(const s of sections){
      const matches=visible.filter(a=>a.dataset.shelf===s.querySelector('h2').textContent);
      s.hidden=flat||!matches.length;
      if(!flat)s.querySelector('.rack').replaceChildren(...matches);
    }
    $('#count').classList.toggle('empty',!visible.length);
    $('#count').textContent=visible.length?visible.length+(visible.length===1?' book':' books'):'No books match. Reset the filters or try another search.';

    const active=fields.slice(1).filter(k=>data.get(k)).length;
    refine.classList.toggle('active',active>0);
    refine.textContent=active?'Filters ('+active+')':'Filters';
    const suffix=query.size?'?'+query:'';
    history.replaceState(null,'',location.pathname+suffix);
    for(const a of items)a.search=suffix;
  }
  function restore(){
    const query=new URLSearchParams(location.search);
    for(const key of fields){
      const c=control(key);c.value=query.get(key)||'';
      if(c.tagName==='SELECT'&&c.selectedIndex<0)c.selectedIndex=0;
    }
    view.setAttribute('aria-pressed',String(query.get('view')==='list'));
    apply();
  }
  form.oninput=apply;form.onsubmit=e=>{e.preventDefault();apply()};
  view.onclick=()=>{view.setAttribute('aria-pressed',String(view.getAttribute('aria-pressed')!=='true'));apply()};
  form.onreset=()=>{mixed=false;items.sort((a,b)=>a.dataset.id-b.dataset.id);expand(false);view.setAttribute('aria-pressed','false');setTimeout(apply)};
  restore();window.addEventListener('pageshow',restore);
}
if($('[data-back]')){
  $('[data-back]').search=location.search;
  $('.note .more').search=location.search;
  if([...new URLSearchParams(location.search).keys()].some(k=>k!=='view')){
    $('.note .more').href=$('[data-back]').href;
    $('.note .more').textContent='Back to your selection →';
  }
}
if($('[data-game]')){
  const {initialPuzzle,newPuzzle,toggle,isSolved}=await import('./switchboard.ts');
  const cells=all('[data-cell]');
  let start=initialPuzzle(),board=start,moves=0;
  function paint(){
    const won=isSolved(board);
    $('.toy').classList.toggle('solved',won);
    cells.forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(board[i]));
      b.setAttribute('aria-label',`Row ${Math.floor(i/4)+1}, column ${i%4+1}, ${board[i]?'on':'off'}`);
    });
    $('.moves output').textContent=(won?'Solved! ':'')+moves+(moves===1?' move':' moves');
  }
  cells.forEach((b,i)=>{
    b.onclick=()=>{if(!isSolved(board)){moves++;board=toggle(board,i);paint()}};
    b.onkeydown=e=>{
      const j=({ArrowLeft:i%4?i-1:i,ArrowRight:i%4===3?i:i+1,ArrowUp:i>=4?i-4:i,ArrowDown:i<12?i+4:i})[e.key];
      if(j!==undefined){e.preventDefault();cells[j].focus()}
    };
  });
  $('[data-restart]').onclick=()=>{moves=0;board=start;paint()};
  $('[data-new]').onclick=()=>{start=newPuzzle();moves=0;board=start;paint()};
  paint();
}
if($('.flight')){
  const bar=$('.flight'),body=$('.prose');
  const progress=()=>{
    const bounds=body.getBoundingClientRect();
    const place=Math.min(1,window.scrollY/Math.max(1,bounds.bottom+window.scrollY-innerHeight*.7));
    bar.style.width=Math.max(0,Math.min(100,place*100))+'%';
  };
  window.addEventListener('scroll',progress,{passive:true});
  new ResizeObserver(progress).observe(body);
}
if($('#quiz-length')){
  const length=$('#quiz-length');
  let previous=length.value;
  length.addEventListener('change',event=>{
    if($('#quiz-progress').value>0&&$('#quiz-results').hidden&&!confirm('Start a new round and clear this score?')){
      length.value=previous;
      event.stopImmediatePropagation();
    }
    previous=length.value;
  },true);
  for(const button of all('[data-start]'))button.addEventListener('click',()=>previous=button.dataset.start);
}
