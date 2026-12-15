let pen=screen;
const TAU=Math.PI*2;
let W,H,mobile,seed;
function rand(){return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296}
function clamp(x){return Math.max(0,Math.min(1,x))}
function mix(a,b,t){return a+(b-a)*t}
function stops(g,colors){
  colors.forEach((v,i)=>Array.isArray(v)?g.addColorStop(...v):g.addColorStop(i/(colors.length-1),v));
  return g;
}
function linear(x,y,X,Y,...colors){return stops(pen.createLinearGradient(x,y,X,Y),colors)}
function radial(x,y,r,...colors){return stops(pen.createRadialGradient(x,y,0,x,y,r),colors)}
function box(c,x=0,y=0,w=W,h=H){pen.fillStyle=c;pen.fillRect(x,y,w,h)}
function dot(c,x,y,r){
  pen.beginPath();pen.arc(x,y,r,0,TAU);pen.fillStyle=c;pen.fill();
}
function poly(c,...p){
  pen.beginPath();for(let i=0;i<p.length;i+=2)pen.lineTo(p[i],p[i+1]);
  pen.closePath();pen.fillStyle=c;pen.fill();
}
function path(c,d){pen.fillStyle=c;pen.fill(new Path2D(d))}
function ease(lo,hi,t){
  const u=clamp((t-lo)/(hi-lo));
  return u*u*(3-2*u);
}
function layer(width,height,paint){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const previous=pen;
  pen=canvas.getContext('2d',{willReadFrequently:true});
  paint();
  pen=previous;
  return canvas;
}
function starfield(count,tone='#fff0c8'){
  for(let i=0;i<count;i++){
    const x=rand()*W,y=rand()*H;
    const r=rand()**5*1.6+.45;
    pen.globalAlpha=(.2+rand()*.72)*((mobile?y<550:x<880) ? .53 : 1);
    dot(tone,x,y,r);
    if(rand()>.977){
      const size=r*4+.8;
      poly(tone,x,y-size,x+.7,y-.7,x+size*.7,y,x+.7,y+.7,x,y+size,x-.7,y+.7,x-size*.7,y,x-.7,y-.7);
    }
  }
  pen.globalAlpha=1;
}
// One cut-paper shape, seen at two distances. The tail sits at the origin.
function ship(x,y,angle,size){
  pen.save();
  pen.translate(x,y);
  pen.rotate(angle);
  pen.scale(size,size);
  path('#101c30','M-40 -113 Q75 -93 164 -30 L158 29 Q66 105 -40 113 L15 32 L15 -32Z');
  path('#ff4a26','M-40 -113 Q75 -93 164 -30 L53 -24Z');
  path('#ce3618','M-40 113 L83 26 L147 30 Q55 97 -40 113Z');
  path('#ffecb9','M0 -34 Q251 -107 500 0 Q269 110 0 34Z');
  path(linear(0,0,85,90,'#34445c','#0c1a31'),'M0 5 Q257 -43 500 0 Q269 110 0 34Z');
  path('#ff6627','M0 34 Q244 91 500 0 Q269 110 0 34Z');
  path('#c68950','M0 5 L-45 54 L147 -5Z');
  path('#ffe5a0','M0 5 L-45 54 L58 4 L147 -5Z');
  pen.restore();
}
function mountains(reverse=false,custom,softDivide=false){
  seed=391;for(let i=0;i<790*5;i++)rand();
  const layers=[];
  // A range is a chain of folded faces. The ridge makes a jagged skyline,
  // and a second chain of displaced points forms the foot of each buttress.
  function range(anchors,base,shade,rust,light,snow,depth=1){
    const top=H-Math.max(...anchors.map(a=>a[1]))-90;
    const image=layer(W,H-top,()=>{
    pen.translate(0,-top);
    const pts=[];
    anchors=anchors.map(([u,v])=>[u*W,H-v]);
    function fracture(x,y,u,v,a){
      if(u-x<2.1*depth){pts.push([x,y]);return}
      const m=(x+u)/2,n=(y+v)/2+(rand()-.5)*a;
      fracture(x,y,m,n,a*.6);fracture(m,n,u,v,a*.6);
    }
    for(let i=1;i<anchors.length;i++){
      const [x,y]=anchors[i-1],[u,v]=anchors[i];
      fracture(x,y,u,v,Math.min(105,(u-x)*.33));
    }
    pts.push(anchors.at(-1));
    pen.save();
    // Crop the finished engraving once. Clipping every brushstroke to the
    // thousand-point skyline makes a switch between studies noticeably lag.
    const outline=new Path2D();
    outline.moveTo(-2,H+5);
    for(const [x,y] of pts)outline.lineTo(x,y);
    outline.lineTo(W+2,H+5);outline.closePath();
    box(base,0,top,W,H-top);
    const lerp=(p,q,k)=>[mix(p[0],q[0],k),mix(p[1],q[1],k)];
    let prev,prevKnee;
    for(let i=0;i<pts.length;i++){
      const point=pts[i], [x,y]=point;
      const stretch=depth*(.4+Math.max(0,H-119-y)/420);
      const dir=reverse?(x<W*.695?-1:1):(x<W*.695?1:-1);
      const lean=(softDivide?Math.tanh((x/W-.695)*10):(x<W*.695?-1:1))*.73+Math.sin(x*.038)*.31;
      const leg=stretch*(96+rand()*181);
      const end=[x+lean*leg+stretch*(rand()-.5)*42,y+leg];
      const knee=[x+(end[0]-x)*.48+stretch*(rand()-.5)*22,y+leg*(.18+rand()*.36)];
      if(i){
        const left=pts[i-1];
        const diff=dir*(point[1]-left[1])/(point[0]-left[0]);
        const [lowX,lowY]=pts[Math.max(0,i-10)];
        const [highX,highY]=pts[Math.min(pts.length-1,i+10)];
        const exposure=dir*(highY-lowY)/(highX-lowX);
        const f=rand()*.8+exposure*.31+diff*.28;
        const color=f<0?base:f<.39?shade:f<.7?rust:f<1.17?light:snow;
        const flank=f<.42?base:f<.7?shade:f<1?rust:light;
        poly(flank,...left,...prevKnee,...prev,...knee,...point);
        poly(color,...left,...point,...knee,...lerp(left,prevKnee,.72));
        poly(rand()>.74?color:flank,...knee,...prevKnee,...end);
        const u=rand(),v=rand();
        if(f>.45)poly(f>.95?snow:light,...left,...lerp(left,point,u),...lerp(point,knee,v*.9));
        if(f<.65)poly(base,...point,...knee,...lerp(left,prevKnee,.85));
        // Fine tapered striations cut into the much larger facets.
        for(let j=0;j<8;j++){
          const a=lerp(left,point,rand());
          const b=lerp(knee,end,rand()*.63);
          const t=rand()*.68;
          const [px,py]=lerp(a,b,t);
          pen.globalAlpha=.22+rand()*.45;
          poly(rand()<.38?light:base,px,py,px+rand()*2.2,py,...lerp(a,b,t+rand()*.86));
        }
        pen.globalAlpha=1;
      }
      prev=end;prevKnee=knee;
    }
    pen.lineWidth=1.5;pen.beginPath();
    for(const [x,y] of pts)pen.lineTo(x,y);
    pen.strokeStyle=snow;pen.stroke();
    box(linear(0,0,W,0,[0,'#07101edb'],[.28,'#0b1725bc'],[.51,'#1b182a70'],[.79,'#2916180e'],[1,'#0a142116']),-4,0,W+8,H+2);
    pen.globalCompositeOperation='destination-in';
    pen.fillStyle='#fff';pen.fill(outline);
    pen.restore();
    });
    layers.push({image,top});
  }
  if(custom)custom(range);
  else {
  range([[-.01,139],[.03,119],[.1,132],[.16,87],[.23,118],[.29,100],[.37,144],[.417,132],[.48,181],[.544,247],[.585,230],[.615,285],[.675,268],[.727,367],[.77,329],[.83,401],[.91,358],[1.01,541]],
    '#35344a','#576178','#ba5140','#ff8540','#ffcf81',.64);
  range([[-.01,102],[.038,80],[.097,103],[.173,66],[.249,92],[.302,74],[.403,114],[.447,141],[.508,147],[.577,224],[.642,211],[.72,283],[.786,251],[.875,409],[.91,385],[.964,456],[1.01,433]],
    '#1e273d','#3e5265','#bf3823','#ff6120','#ffe2a1',1.18);
  range([[-.01,72],[.05,42],[.112,61],[.143,44],[.26,68],[.33,48],[.38,70],[.46,92],[.535,161],[.603,139],[.656,175],[.701,155],[.755,238],[.826,212],[.903,325],[.97,306],[1.01,360]],
    '#111d31','#27445a','#ae2b1d','#fd4918','#ffe0a2',1.58);
  range([[-.01,28],[.09,13],[.201,25],[.303,18],[.35,37],[.473,59],[.52,98],[.57,74],[.672,131],[.739,112],[.821,187],[.886,159],[.964,235],[1.01,215]],
    '#0e1729','#20374e','#82281d','#e44413','#ffac4f',1.8);
  range([[-.01,8],[.45,0],[.60,30],[.71,23],[.80,75],[.89,67],[1.01,144]],
    '#0a1221','#182d42','#4d2633','#982519','#f45320',1.3);

  }
  return layer(W,H,()=>{for(const {image,top} of layers)pen.drawImage(image,0,top)});
}

function glow(x,y,w,h,angle,...colors){
  pen.save();pen.translate(x,y);pen.rotate(angle);pen.scale(w,h);
  box(radial(0,0,1,...colors),-1,-1,2,2);
  pen.restore();
}

// Strands follow the tangent of a single bank of clouds. Individual strokes
// break around the same pockets of shadow, like a dry brush dragged through ink.
function cirrus(x,y,length,tilt,bow,height,palette,opacity){
  pen.save();pen.translate(x,y);pen.rotate(tilt);
  const curve=t=>bow*(t*t+.14*Math.sin(7*t+1)+.04*Math.sin(19*t));
  for(let i=0;i<370;i++){
    const t=2*rand()-1,v=rand(),u=t+rand()*.32+.012;
    const r=(.7+height*.075*rand()**3)*(1-t*t);
    const start=v*height*(1-t*t)+curve(t),end=curve(u)+v*height*(1-u*u);
    const mx=(u+t)*length*.5,my=(start+end)/2+Math.sin(t*16)*height*.055;
    pen.globalAlpha=opacity*(1-t*t)*(.11+rand()*.45);
    pen.fillStyle=palette[Math.floor(v*palette.length)];
    pen.beginPath();pen.moveTo(t*length,start);
    pen.quadraticCurveTo(mx,my-r*2,u*length,end);
    pen.quadraticCurveTo(mx,my+r*2,t*length,start);
    pen.fill();
  }
  pen.restore();
}
