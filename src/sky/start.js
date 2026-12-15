const poster=document.querySelector('#poster');
const id='exposure-'+(poster.offsetHeight>poster.offsetWidth?1000:1800);
const image=new Image();
image.src='/assets/prints/'+id+'-range.webp';
fly(poster,true);
try{
  await image.decode();
  terrainCache.set(id,image);
}catch{
  // The drawing code can regenerate the foreground if the print fails to load.
}
fly(poster);
