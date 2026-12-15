/* CATALOGUE */
const terrainCache=new Map();
const idleSkyCache=new Map();
const glowSprites=new Map();
let grainTile=null;
function getGlowSprite(ink){
  let c=glowSprites.get(ink);
  if(c)return c;
  c=document.createElement('canvas');
  c.width=c.height=96;
  const g=c.getContext('2d');
  const gr=g.createRadialGradient(48,48,0,48,48,48);
  gr.addColorStop(0,ink+'55');
  gr.addColorStop(.5,ink+'09');
  gr.addColorStop(1,ink+'00');
  g.fillStyle=gr;
  g.fillRect(0,0,96,96);
  glowSprites.set(ink,c);
  return c;
}
function ensureGrainTile(){
  if(grainTile)return grainTile;
  grainTile=document.createElement('canvas');
  grainTile.width=grainTile.height=300;
  const g=grainTile.getContext('2d');
  const img=g.createImageData(300,300),buf=new Uint32Array(img.data.buffer);
  let s=953;
  for(let i=0;i<90000;i++){
    s=(Math.imul(s,1664525)+1013904223)>>>0;const r1=s/4294967296;
    s=(Math.imul(s,1664525)+1013904223)>>>0;const r2=s/4294967296;
    const v=(128+64*(r1+r2-1)+.5)|0;
    buf[i]=0xff000000|(v<<16)|(v<<8)|v;
  }
  g.putImageData(img,0,0);
  return grainTile;
}
function fly(poster, warmOnly = false, studyLight = illumination(true)) {
const surface=poster.querySelector('canvas');
// A visible opaque context would cover the placeholder in black until
// the range image decoded. Build gradients offscreen while it loads.
const screen=warmOnly?document.createElement('canvas').getContext('2d'):surface.getContext('2d',{alpha:false});
/* INK */
const {sin,cos,exp,abs,round,min,max,PI,hypot}=Math;
const nodes=96;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let engine,terrain,center,shore,view,request=0,visible=true;
const controller=new AbortController();
const listen=(target,type,fn)=>target.addEventListener(type,fn,{passive:true,signal:controller.signal});
/* PAINT */
function fastLayer(width,height,paint,alpha=true){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const previous=pen;
  pen=canvas.getContext('2d',{alpha});
  if(paint)paint();
  pen=previous;
  return canvas;
}
function paintGrain(){
  const grain=poster.querySelector('.grain');
  if(grain.width===W&&grain.height===H&&grain.dataset.ready)return;
  grain.width=W;grain.height=H;
  const ctx=grain.getContext('2d');
  ctx.fillStyle=ctx.createPattern(ensureGrainTile(),'repeat');
  ctx.fillRect(0,0,W,H);
  grain.dataset.ready='1';
}
function fastStar(x,y,r,ink){
  const d=r*4;
  pen.drawImage(getGlowSprite(ink),x-d,y-d,d*2,d*2);
  const a=r*.115,b=r*.13,h=r*1.7;
  pen.beginPath();
  pen.moveTo(x,y-h);pen.lineTo(x+a,y-b);pen.lineTo(x+r,y);pen.lineTo(x+a,y+b);
  pen.lineTo(x,y+h);pen.lineTo(x-a,y+b);pen.lineTo(x-r,y);pen.lineTo(x-a,y-b);
  pen.closePath();pen.fillStyle=ink;pen.fill();
  pen.beginPath();pen.arc(x,y,r*.2,0,TAU);pen.fillStyle='#fff8e6';pen.fill();
}
function curve(t){
  const {x,y}=engine;
  return [x-425*t-80*t*t,y+665*t];
}
function vignette(){
  box(linear(0,H-148,0,H,[0,'#090f1a00'],[.56,'#090f1a88'],[.97,'#090f1a']),0,H-148,W,148);
}
// Use the very same arc, gradient and end cap in the cached sky,
// the tiles under a brush and the developing stars. Changing even the
// untouched neighbours to chords makes the trails jump as tiles change.
function drawTrail(s,seen){
  if(seen<.994){
    pen.beginPath();pen.arc(s.cx,s.cy,s.r,s.a-s.shutter*(1-seen),s.a);
    pen.globalAlpha=s.alpha;pen.strokeStyle=s.grad;
    pen.lineWidth=s.width;pen.stroke();
  }
  if(studyLight&&seen>0&&studyLight.point(pen,s,seen))return;
  pen.globalAlpha=s.fade*min(1,.17+s.brightness*.72+seen*.48);
  const size=s.width*(.82+seen*(s.named?1.18:.93));
  pen.fillStyle=s.ink;pen.beginPath();pen.arc(s.x,s.y,size,0,TAU);pen.fill();
  if(s.pole||s.brightness>.79||s.named&&seen>.04){
    pen.globalAlpha=s.fade*(s.pole?1:.4+.59*seen);
    fastStar(s.x,s.y,s.pole?14+seen*4:size*(1.71+seen*.8),s.ink);
  }
}
function getPolarPlate(){
  const key='polar-'+W;
  let plate=idleSkyCache.get(key);
  if(plate)return plate;
  const cx=mobile?507:1286,cy=mobile?H-508:340;
  const scale=mobile?10.6:12.15;
  const shutter=.293;
  const sky=fastLayer(W,H,atmosphere,false);
  const principalIds=figures.flat();
  const principal=new Set(principalIds);
  const poleId=figures[0].at(-1);
  const count=catalogue.length>>2;
  const skyMap=new Array(count);
  const stars=[];
  let skyX0=W,skyY0=H,skyX1=0,skyY1=0;
  for(let i=0;i<count;i++){
    const o=i<<2,ra=catalogue[o],dec=catalogue[o+1],mag=catalogue[o+2],bv=catalogue[o+3];
    const a=(ra+(mobile?-3:-4))*PI/180,r=(90-dec)*scale;
    const x=cx+cos(a)*r,y=cy+sin(a)*r;
    const a0=a-shutter,x0=cx+cos(a0)*r,y0=cy+sin(a0)*r;
    const am=a-shutter*.5,mx=cx+cos(am)*r,my=cy+sin(am)*r;
    const midA=a-shutter*.48,midX=cx+cos(midA)*r,midY=cy+sin(midA)*r;
    const named=principal.has(i),pole=i===poleId;
    const brightness=clamp((6.28-mag)/4.3);
    const fade=(mobile?ease(545,710,y):ease(685,921,x)*(.31+.69*ease(58,153,y)))*(1-ease(H-353,H-121,y));
    const ink=bv>1.05?'#ffcd90':bv>.42?'#fff1c8':bv<.05?'#8dcfff':'#c6ebff';
    const width=.63+1.6*brightness+(named?.43:0);
    const alpha=fade*(.13+.63*brightness**1.44+(named?.16:0));
    const visibleStar=fade>.01&&x<W+180&&y>0;
    const grad=visibleStar?linear(x0,y0,x,y,ink+'00',ink+'76',ink):null;
    const idleDot=width*.82;
    const maxSize=width*(.82+(named?1.18:.93));
    const idleGlow=(pole||brightness>.79)?(pole?14:idleDot*1.71)*4:0;
    const maxGlow=(pole||brightness>.79||named)?(pole?18:maxSize*2.51)*4:0;
    const idlePad=max(width+2,idleDot+2,idleGlow+2);
    const maxPad=max(width+2,maxSize+2,maxGlow+2);
    const sag=r*.0035+width+2;
    const bx0=max(0,Math.floor(min(min(x,x0,mx)-sag,x-idlePad)));
    const by0=max(0,Math.floor(min(min(y,y0,my)-sag,y-idlePad)));
    const bx1=min(W,Math.ceil(max(max(x,x0,mx)+sag,x+idlePad)));
    const by1=min(H,Math.ceil(max(max(y,y0,my)+sag,y+idlePad)));
    const s={
      x,y,cx,cy,shutter,midX,midY,r,a,width,ink,grad,alpha,fade,named,pole,brightness,
      bx0,by0,bx1,by1,tiles:null,
    };
    skyMap[i]=s;
    if(visibleStar){
      stars.push(s);
      const ax0=max(0,Math.floor(min(min(x,x0,mx)-sag,x-maxPad)));
      const ay0=max(0,Math.floor(min(min(y,y0,my)-sag,y-maxPad)));
      const ax1=min(W,Math.ceil(max(max(x,x0,mx)+sag,x+maxPad)));
      const ay1=min(H,Math.ceil(max(max(y,y0,my)+sag,y+maxPad)));
      if(ax0<skyX0)skyX0=ax0;if(ay0<skyY0)skyY0=ay0;
      if(ax1>skyX1)skyX1=ax1;if(ay1>skyY1)skyY1=ay1;
    }
  }
  const dubhe=skyMap[figures[1][1]],north=skyMap[poleId];
  skyX0=max(0,min(skyX0,Math.floor(min(dubhe.x-5,north.x-84))));
  skyY0=max(0,min(skyY0,Math.floor(min(dubhe.y-5,north.y-84))));
  skyX1=min(W,max(skyX1,Math.ceil(max(dubhe.x+5,north.x+84))));
  skyY1=min(H,max(skyY1,Math.ceil(max(dubhe.y+5,north.y+84))));
  const skyX=skyX0,skyY=skyY0,skyW=skyX1-skyX0,skyH=skyY1-skyY0;

  const tileShift=6,TILE=1<<tileShift,cols=Math.ceil(skyW/TILE),rows=Math.ceil(skyH/TILE),numTiles=cols*rows;
  const tileStars=Array.from({length:numTiles},()=>[]);
  for(let i=0;i<stars.length;i++){
    const s=stars[i];
    const tx0=max(0,(s.bx0-skyX)>>tileShift),tx1=min(cols-1,(s.bx1-skyX-1)>>tileShift);
    const ty0=max(0,(s.by0-skyY)>>tileShift),ty1=min(rows-1,(s.by1-skyY-1)>>tileShift);
    const list=[];
    for(let ty=ty0;ty<=ty1;ty++)for(let tx=tx0;tx<=tx1;tx++){
      const idx=ty*cols+tx;
      list.push(idx);
      tileStars[idx].push(s);
    }
    s.tiles=list;
  }
  const idleBg=fastLayer(skyW,skyH,()=>{
    pen.drawImage(sky,skyX,skyY,skyW,skyH,0,0,skyW,skyH);
    pen.translate(-skyX,-skyY);
    pen.lineCap='round';
    for(const s of stars)drawTrail(s,0);
  },false);
  plate={cy,sky,idleBg,skyX,skyY,skyW,skyH,skyMap,stars,principalIds,poleId,TILE,cols,numTiles,tileStars};
  idleSkyCache.set(key,plate);
  return plate;
}

if(warmOnly){
  mobile=poster.offsetHeight>poster.offsetWidth;
  W=mobile?1000:1800;H=mobile?1390:864;shore=H;
  center=[W*.734,H-173];
  paintGrain();
  getPolarPlate();
  return;
}

function exposure(){
  const plate=getPolarPlate();
  const {cy,sky,idleBg,skyX,skyY,skyW,skyH,skyMap:baseMap,stars:baseStars,principalIds,poleId,TILE,cols,numTiles,tileStars:baseTileStars}=plate;
  const front=fastLayer(W,H,()=>{
    launch();pen.drawImage(terrain,0,0);vignette();
  },true);
  // Cropped foreground overlapping only the interactive star field for 3-arg fast blit.
  const frontSky=fastLayer(skyW,skyH,()=>{
    pen.drawImage(front,skyX,skyY,skyW,skyH,0,0,skyW,skyH);
  },true);

  const skyMap=new Array(baseMap.length);
  const stars=new Array(baseStars.length);
  const starIdx=new Map();
  for(let i=0;i<baseMap.length;i++){
    const b=baseMap[i];
    const s={
      b,x:b.x,y:b.y,midX:b.midX,midY:b.midY,fade:b.fade,tiles:b.tiles,
      hit:-Infinity,start:0,depth:0,held:false,seen:0,prevSeen:-1,active:false,
    };
    skyMap[i]=s;
    starIdx.set(b,s);
  }
  for(let i=0;i<baseStars.length;i++)stars[i]=starIdx.get(baseStars[i]);
  const tileStars=baseTileStars.map(list=>list.map(b=>starIdx.get(b)));

  const principalStars=principalIds.map(id=>skyMap[id]);
  const light=studyLight?.create({skyMap,figures,mobile,activate});
  const links=figures.flatMap(row=>row.slice(1).map((id,i)=>{
    const a=skyMap[row[i]],b=skyMap[id];
    const u=8/hypot(b.x-a.x,b.y-a.y);
    return {
      a,b,
      x1:mix(a.x,b.x,u),y1:mix(a.y,b.y,u),
      x2:mix(b.x,a.x,u),y2:mix(b.y,a.y,u),
      baseAlpha:(mobile?.91:.77)*min(a.fade,b.fade),
      alpha:0,prevAlpha:0,
    };
  }));
  const dubhe=skyMap[figures[1][1]],merak=skyMap[figures[1][2]],north=skyMap[poleId];
  const cueDots=[];
  for(let j=1;j<25;j++){
    const f=j/25;
    cueDots.push({
      f,x:mix(dubhe.x,north.x,f),y:mix(dubhe.y,north.y,f),
      r:j%5===0?(mobile?3.5:2.68):(mobile?1.87:1.33),
    });
  }

  const background=fastLayer(skyW,skyH,()=>{pen.drawImage(idleBg,0,0)},false);
  const still=background.getContext('2d',{alpha:false});
  const tileActive=new Uint16Array(numTiles);
  const tileDirty=new Uint8Array(numTiles);
  let anyTileDirty=false;

  const activeList=[];
  let until=0,pointed=-Infinity;
  let fullRedraw=true;
  let prevCue=0,prevTravel=-1;

  function drawActiveStars(){
    pen.lineCap='round';
    for(const s of activeList){
      s.prevSeen=s.seen;
      drawTrail(s.b,s.seen);
    }
  }

  function activate(s){
    if(s.active)return;
    s.active=true;
    activeList.push(s);
    const tiles=s.tiles;
    for(let i=0;i<tiles.length;i++){
      const t=tiles[i];
      tileActive[t]++;
      tileDirty[t]=1;
    }
    anyTileDirty=true;
  }
  function deactivate(s){
    if(!s.active)return;
    s.active=false;
    s.seen=0;
    s.prevSeen=-1;
    const tiles=s.tiles;
    for(let i=0;i<tiles.length;i++){
      const t=tiles[i];
      tileActive[t]--;
      tileDirty[t]=1;
    }
    anyTileDirty=true;
  }
  function release(now){
    for(let i=0;i<activeList.length;i++){
      const s=activeList[i];
      if(s.held){
        s.held=false;
        s.hit=max(s.hit,now-265);
        until=max(until,now+6650);
      }
    }
  }
  function amount(s,now){
    const t=s.held?min(265,now-s.hit):now-s.hit;
    if(t<265)return mix(s.start,s.depth,1-(1-clamp(t/265))**3);
    return s.depth*(1-ease(760,6600,t));
  }
  function touch(a,b,now,tap){
    release(now);
    const radius=(mobile?191:198)*(tap?1.26:1);
    // Let a thumb on the ridge catch the part of the sky just above it.
    if(mobile&&tap&&b.y>cy+169)a=b={x:b.x,y:cy+169};
    if(light){
      light.touch(b,now,tap);
      until=max(until,now+3500);
    }
    const minX=min(a.x,b.x)-radius,maxX=max(a.x,b.x)+radius;
    const minY=min(a.y,b.y)-radius,maxY=max(a.y,b.y)+radius;
    const dx=b.x-a.x,dy=b.y-a.y,invLenSq=1/(dx*dx+dy*dy||1);
    const radSq=radius*radius;
    for(let i=0;i<stars.length;i++){
      const s=stars[i];
      if((s.x<minX||s.x>maxX||s.y<minY||s.y>maxY)&&(s.midX<minX||s.midX>maxX||s.midY<minY||s.midY>maxY))continue;
      let ux=s.x-a.x,uy=s.y-a.y,u=clamp((ux*dx+uy*dy)*invLenSq);
      let ex=ux-u*dx,ey=uy-u*dy,d1Sq=ex*ex+ey*ey;
      ux=s.midX-a.x;uy=s.midY-a.y;u=clamp((ux*dx+uy*dy)*invLenSq);
      ex=ux-u*dx;ey=uy-u*dy;
      const dSq=min(d1Sq,ex*ex+ey*ey);
      if(dSq>radSq)continue;
      const d=Math.sqrt(dSq);
      const depth=1-ease(radius*.43,radius,d);
      const old=amount(s,now);
      if(depth<old||depth<s.depth&&now-s.hit<270)continue;
      s.start=old;s.depth=depth;s.hit=now;
      const h1=(s.x-b.x)*(s.x-b.x)+(s.y-b.y)*(s.y-b.y);
      const h2=(s.midX-b.x)*(s.midX-b.x)+(s.midY-b.y)*(s.midY-b.y);
      s.held=min(h1,h2)<radSq;
      activate(s);
      until=max(until,now+(s.held?1730:6650));
    }
  }
  function flushDirtyTiles(){
    if(!anyTileDirty)return;
    const prev=pen;pen=still;
    pen.globalAlpha=1;pen.lineCap='round';
    for(let t=0;t<numTiles;t++){
      if(!tileDirty[t])continue;
      tileDirty[t]=0;
      const tx=(t%cols)*TILE,ty=((t/cols)|0)*TILE;
      const tw=min(TILE,skyW-tx),th=min(TILE,skyH-ty);
      if(tileActive[t]===0){
        pen.drawImage(idleBg,tx,ty,tw,th,tx,ty,tw,th);
      }else{
        pen.save();
        pen.beginPath();pen.rect(tx,ty,tw,th);pen.clip();
        pen.drawImage(sky,skyX+tx,skyY+ty,tw,th,tx,ty,tw,th);
        pen.translate(-skyX,-skyY);
        const list=tileStars[t];
        for(let i=0;i<list.length;i++){
          const s=list[i];
          if(!s.active)drawTrail(s.b,0);
        }
        pen.restore();
      }
    }
    pen=prev;
    anyTileDirty=false;
  }
  function paint(now){
    let changed=fullRedraw||anyTileDirty;
    if(light?.advance(now))changed=true;
    let write=0;
    for(let i=0;i<activeList.length;i++){
      const s=activeList[i];
      if(!s.held&&now-s.hit>=6600&&!s.light){
        deactivate(s);
        changed=true;
        continue;
      }
      activeList[write++]=s;
      const seen=light?max(amount(s,now),s.light||0):amount(s,now);
      s.seen=seen;
      // During the long re-exposure a frame can move even the outermost
      // trail by less than a quarter pixel. Accumulate that movement,
      // but always draw the brush immediately and finish at the exact end.
      const delta=abs(seen-s.prevSeen);
      if(delta>.013 || delta*s.b.r*s.b.shutter>.25 || (delta && now-s.hit<300))changed=true;
    }
    activeList.length=write;

    // Merak and Dubhe point the way to Polaris. Let the eye follow the
    // alignment after the two outer stars of the bowl develop together.
    const cue=ease(.44,.94,min(dubhe.seen,merak.seen));
    let travel=0;
    if(cue>0){
      if(pointed===-Infinity)pointed=now;
      travel=clamp((now-pointed-170)/1050);
    }else pointed=-Infinity;
    if(abs(cue-prevCue)>1/255||abs(travel-prevTravel)>2e-4)changed=true;

    // A stroke over two neighbours develops the faint line between them.
    // These are actual pairs in the Dippers and Cassiopeia, never nearest neighbours.
    // Give the last part of the sky the visitor explored visual priority.
    let latest=-Infinity;
    for(let i=0;i<principalStars.length;i++){
      const h=principalStars[i].hit;
      if(h>latest)latest=h;
    }
    for(let i=0;i<links.length;i++){
      const l=links[i];
      const c=ease(.16,.88,min(l.a.seen,l.b.seen));
      let a=0;
      if(c>0){
        const recency=max(l.a.held||l.b.held?1:0,1-ease(180,940,latest-max(l.a.hit,l.b.hit)));
        a=l.baseAlpha*c*(.59+.41*recency);
      }
      l.alpha=a;
      if(abs(a-l.prevAlpha)>1/255)changed=true;
    }

    if(!changed)return now<until;
    flushDirtyTiles();

    pen.globalAlpha=1;
    if(fullRedraw){
      fullRedraw=false;
      pen.drawImage(sky,0,0);
      pen.drawImage(background,skyX,skyY);
      if(activeList.length>0||cue>0)drawOverlays(cue,travel);
      pen.drawImage(front,0,0);
    }else{
      pen.drawImage(background,skyX,skyY);
      if(activeList.length>0||cue>0)drawOverlays(cue,travel);
      pen.drawImage(frontSky,skyX,skyY);
    }
    prevCue=cue;prevTravel=travel;
    return now<until;
  }
  function drawOverlays(cue,travel){
    drawActiveStars();
    if(light){
      light.draw(pen);
      pen.globalAlpha=1;
      return;
    }
    pen.lineCap='round';
    pen.strokeStyle='#ffe2a3';
    pen.lineWidth=mobile?1.95:1.55;
    for(let i=0;i<links.length;i++){
      const l=links[i];
      l.prevAlpha=l.alpha;
      if(!l.alpha)continue;
      pen.globalAlpha=l.alpha;
      pen.beginPath();pen.moveTo(l.x1,l.y1);pen.lineTo(l.x2,l.y2);pen.stroke();
    }
    if(cue>0){
      pen.fillStyle='#ffe2a3';
      const baseA=mobile?.74:.58,pulseA=mobile?.26:.42;
      for(let j=0;j<cueDots.length;j++){
        const d=cueDots[j];
        const ef=ease(d.f-.06,d.f,travel);
        if(!ef)continue;
        pen.globalAlpha=cue*(baseA+pulseA*exp(-((travel-d.f)**2)*128))*ef;
        pen.beginPath();pen.arc(d.x,d.y,d.r,0,TAU);pen.fill();
      }
      const ea=ease(.8,1,travel);
      if(ea>0){
        pen.globalAlpha=cue*ea;
        fastStar(north.x,north.y,20,'#ffecbf');
      }
    }
    pen.globalAlpha=1;
  }
  return {paint,touch,release(now){
    if(light){light.leave(now);until=max(until,now+3500)}
    release(now);
  },clear(){
    light?.clear();
    until=0;pointed=-Infinity;
    for(let i=0;i<activeList.length;i++){
      const s=activeList[i];
      s.hit=-Infinity;s.held=false;s.active=false;s.seen=0;s.prevSeen=-1;
    }
    activeList.length=0;
    tileActive.fill(0);tileDirty.fill(0);anyTileDirty=false;
    still.globalAlpha=1;still.drawImage(idleBg,0,0);
    for(let i=0;i<links.length;i++)links[i].prevAlpha=0;
    prevCue=0;prevTravel=-1;
    fullRedraw=true;
  }};
}


/* VALLEY */


function build(){
  surface.width=W=mobile?1000:1800;
  surface.height=H=mobile?1390:864;
  shore=H;
  center=[W*.734,H-173];
  engine={x:W*.862,y:H-632,size:.181};
  const id='exposure-'+W;
  terrain=terrainCache.get(id);
  if(!terrain){
    terrain=northRange();
    terrainCache.set(id,terrain);
  }
  view=exposure();
  paintGrain();
  view.paint(performance.now());
}
function schedule(){
  if(visible&&!motion.matches&&!document.hidden&&!request)request=requestAnimationFrame(frame);
}
function frame(now){
  request=0;
  if(view.paint(now))schedule();
}
let previous,rect=null;
const invalidateRect=()=>{rect=null};
function leave(){
  if(previous){view.release?.(performance.now());previous=null;schedule()}
}
function react(e){
  if(!e.isPrimary||motion.matches||!visible)return;
  const r=rect||(rect=surface.getBoundingClientRect());
  const x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height;
  if(mobile?y<537:x<675){leave();return}
  const now=performance.now(),p={x,y,now},tap=e.type==='pointerdown';
  const from=!tap&&previous&&now-previous.now<125?previous:p;
  view.touch(from,p,now,tap);
  previous=p;schedule();
}
function resize(){
  rect=null;
  const portrait=poster.offsetHeight>poster.offsetWidth;
  if(mobile===portrait||!poster.offsetWidth)return;
  mobile=portrait;previous=null;build();
}
const sizeObserver=new ResizeObserver(resize);
const observer=new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  if(visible)schedule();
});
sizeObserver.observe(poster);observer.observe(poster);
listen(window,'scroll',invalidateRect);
listen(surface,'pointermove',react);listen(surface,'pointerdown',react);
for(const event of ['pointerleave','pointercancel'])listen(surface,event,leave);
listen(surface,'pointerup',e=>{if(e.pointerType!=='mouse')leave()});
listen(window,'blur',leave);
listen(document,'visibilitychange',schedule);
listen(motion,'change',()=>{
  cancelAnimationFrame(request);request=0;previous=null;
  view.clear();view.paint(performance.now());
});
resize();
return ()=>{sizeObserver.disconnect();observer.disconnect();controller.abort();cancelAnimationFrame(request)};
}
