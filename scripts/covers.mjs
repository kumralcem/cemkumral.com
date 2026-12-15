import sharp from 'sharp';
const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const box=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const shape=(d,c)=>`<path fill="${c}" d="${d}"/>`;
const line=(d,c,w=1)=>`<path fill="none" stroke="${c}" stroke-width="${w}" d="${d}"/>`;
const spin=(x,y,a,s)=>`<g transform="rotate(${a} ${x} ${y})">${s}</g>`;
const svg=(w,h,content)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${content}</svg>`;
import palettes from '../src/data/palettes.json' with {type:'json'};
export function coverArt(i){
  const [bg,ink,accent]=palettes[i];
  const rand=random(134+i);
  const orbit=(n,fn)=>times(n,k=>spin(200,350,k*360/n,fn(k)));
  const eclipse=dot(198,358,137,ink)+dot(235,335,106,bg);
  let draw='';
  switch(i){
    case 0:
      draw=times(8,j=>times(8,k=>shape(`M${197+(j-k)*28} ${251+(k+j)*14} l28 14 -28 14 -28 -14Z`,(j+k)%2?ink:accent)));
      draw+=dot(196,358,58,bg)+shape('M196 181L243 351L196 382 149 351Z',ink)+shape('M196 181V382L243 351Z',accent)+dot(196,181,20,ink)+dot(191,176,7,accent);break;
    case 1:
      draw=dot(235,305,108,accent)+times(44,j=>line(`M-40 ${337+j*4.5} Q110 ${226+j*4} 200 ${340+j*3}T440 ${295+j*6}`,ink,2.4));
      draw+=shape('M176 504L214 304 220 304 273 504Z',ink)+shape('M210 504L216 304 231 504Z',bg)+times(27,()=>dot(50+rand()*300,167+rand()*121,rand()*3,ink));break;
    case 2:
      draw=orbit(42,()=>line('M200 205V160',accent,1.7))+dot(200,350,137,accent);
      draw+=times(2,k=>`<g transform="translate(${k*400} 0) scale(${k?-1:1} 1)">${shape('M197 497C111 485 121 336 145 311Q165 294 197 299Z',ink)}${times(3,j=>line(`M175 ${336+38*j}L${103-j*3} ${352+j*24} L${55+j*16} ${236+j*124} l-27 -12`,ink,6))}${line('M198 265Q135 244 112 173',ink,3)}</g>`)+dot(200,265,24,ink);break;
    case 3:
      draw=orbit(16,k=>`<ellipse cx="200" cy="274" rx="31" ry="99" stroke="${ink}" stroke-width="2.2" fill="none"/>`)+dot(200,350,46,accent)+dot(200,350,17,bg);break;
    case 4:
      draw=orbit(104,k=>box(198,176,2.5,k%4?99:128,ink))+dot(200,350,84,accent)+shape('M172 486V310H148L200 234L252 310H228V486Z',ink)+box(195,300,10,75,bg)+box(176,321,48,9,bg);break;
    case 5: draw=eclipse+times(7,k=>shape(`M${k*66-50} 480l62 -${115+rand()*93} 56 194Z`,k%2?accent:ink));break;
    case 6: draw=dot(205,303,106,accent)+shape('M200 468Q214 300 54 298Q122 370 184 374L188 500H221L216 373Q273 362 349 273Q177 297 200 468Z',ink)+times(17,j=>line(`M0 ${417+j*6}q102 -56 202 0t210 0`,j%2?bg:accent,4));break;
    case 7: draw=times(21,j=>spin(200,344,j*5,`<rect x="${64+j*4}" y="${208+j*4}" width="${272-j*8}" height="${272-j*8}" stroke="${j%3?ink:accent}" fill="none" stroke-width="3"/>`));break;
    case 8: draw=times(16,j=>box(31,208+18*j,120+rand()*214,5,ink))+spin(200,350,28,shape('M170 452V174H230V452L200 507Z',accent)+shape('M184 476L200 507 216 476Z',ink));break;
    case 9: draw=orbit(36,()=>shape('M200 344L224 183 204 243Z',accent))+shape('M52 260L138 329L200 213L262 329L348 260L296 438H104Z',ink)+box(108,450,184,9,ink)+dot(200,355,25,bg);break;
    case 10: draw=times(21,j=>`<circle cx="200" cy="340" r="${20+8*j}" fill="none" stroke="${j%2?accent:ink}" stroke-width="3"/>`)+spin(200,345,19,box(151,252,98,195,ink)+box(165,238,70,21,bg)+dot(200,346,32,accent));break;
    case 11: draw=orbit(66,k=>shape(`M200 335L193 ${122+rand()*125}L214 269Z`,k%3?ink:accent))+dot(200,350,75,bg)+dot(200,350,46,ink);break;
    case 12: draw=dot(200,323,132,accent)+times(29,j=>box(74+j*9,281,4,91+rand()*160,ink));break;
    case 13: draw=times(360,()=>dot(rand()*400,320+rand()*175,rand()*7,rand()>.5?accent:ink))+shape('M90 328H297L252 370H125ZM204 185V317H96ZM218 213L281 317H218Z',ink);break;
    case 14: draw=orbit(6,()=>dot(200,277,78,accent))+orbit(22,()=>line('M200 350v-90',ink,2)+dot(200,260,5,ink))+dot(200,350,54,ink);break;
    case 15: draw=dot(238,297,100,accent)+times(9,j=>shape(`M${-78+j*59} 505l74 -${rand()*157+104} 67 210Z`,ink));break;
    case 16: draw=times(35,j=>line(`M-40 ${196+j*9}C180 ${94+j*21} 250 ${448-j*3} 440 ${240+j*8}`,ink,3))+dot(150,354,73,accent);break;
    case 17: draw=times(40,j=>spin(200,340,j*9,box(200,149+j*2,9,125,ink)));break;
  }
  return svg(400,580,box(0,0,400,580,bg)+draw+box(0,494,400,86,bg));
}

// Independent layers of a two-colour print. The cliff edge is generated
// once so the signal tower and the hatching share the same coastline.
export async function print(source,dest,width,quality=87,grain=23){
  const {data,info}=await sharp(Buffer.from(source),{density:130}).resize(width).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const rand=random(597);
  for(let j=0;j<data.length;j+=3){
    const value=(rand()+rand()-1)*grain;
    for(let i=j;i<j+3;i++)data[i]=Math.max(0,Math.min(255,data[i]+value));
  }
  await sharp(data,{raw:info}).webp({quality}).toFile(dest);
}
