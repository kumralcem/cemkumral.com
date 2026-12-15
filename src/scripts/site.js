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
if($('[data-back]')){
  $('[data-back]').search=location.search;
}
if($('.note .more')){
  const query=new URLSearchParams(location.search);
  query.delete('book');
  query.delete('line');
  $('.note .more').search=query.toString();
  if([...query.keys()].some(k=>k!=='view')){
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
