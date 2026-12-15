function atmosphere(){
  seed=7123;
  box(linear(0,0,W,H,'#080e1a','#0d192e','#162e5a'));
  const [x,y]=center;
  const w=mobile?.8:1;
  const t=-.09;
  glow(x,y,1330*w,640,t,'#426dbf','#2847759e','#19254800');
  starfield(155);
  glow(x-100,y-280,819,550,-.12,'#185fa682','#23408932','#3256b200');
  glow(x+55,y,1010,370,t,'#5ff5ff99','#328fe984','#3761a700');
  const warmth=132;
  glow(x,y,914*w,warmth,t,[0,'#ffab52'],[.36,'#ff8b67aa'],[.74,'#b834462f'],[1,'#8e234500']);
  glow(x,y,801*w,warmth*.43,t,[0,'#fff9c8'],[.16,'#ffe689fc'],[.43,'#ff9b37c4'],[.79,'#ee513733'],[1,'#dd4d4900']);
  const warm=['#581d37','#a9342a','#fb5023','#ff9b43','#ffdb85','#ffefaf'];
  const cool=['#132149','#314880','#4076a3','#63b1d3','#a9dcf1'];
  seed=98561;
  cirrus(x+45,y-212,528,t-.095,36,47,cool,.47);
  cirrus(x-138,y-134,503,t,25,48,cool,.76);
  cirrus(x+256,y-126,422,t-.087,33,56,cool,.77);
  cirrus(x+38,y-65,690,t,44,40,warm,.86);
  cirrus(x-91,y-38,396,t-.014,20,19,warm,.72);
  cirrus(x+135,y-6,546,t-.12,-17,24,warm,.72);
  if(!mobile)box(linear(0,0,W*.64,0,'#080f1ba6','#080e1a56','#0c122000'));
}
function launch(){
  const size=engine.size;
  const [x,y]=curve(0),[u,v]=curve(.012);
  const angle=Math.atan2(y-v,x-u);
  const length=.79;
  const pts=[];
  for(let i=0;i<=nodes;i++){
    const t=i/nodes*length,[a,b]=curve(t),[c,d]=curve(t+.0001);
    const norm=hypot(c-a,d-b);
    const w=27*size+t**1.42*13;
    pts.push([a,b,(d-b)*w/norm,(a-c)*w/norm,t]);
  }
  function thread(colors,side,spread,extent=1,sweep=0){
    pen.beginPath();
    const end=round(nodes*extent);
    for(const sign of [-1,1])for(let n=0;n<=end;n++){
      const [a,b,nx,ny,t]=pts[sign<0?n:end-n];
      const k=(sign<0?n:end-n)/end;
      const taper=extent===1?1:1-ease(.63,1,k);
      const q=side+sign*spread*taper+sweep*sin(t*5.1)*min(1,2.4*t);
      pen.lineTo(a+nx*q,b+ny*q);
    }
    pen.closePath();
    pen.fillStyle=typeof colors==='string'?colors:linear(x,y,pts[end][0],pts[end][1],...colors);
    pen.fill();
  }
  glow(x,y,140*size+75,80*size+39,angle,'#fff1b7b0','#ff923643','#ff701500');
  const [a,b]=curve(.37);
  glow(a,b,465,79,angle,'#ffb42776','#ff582c27','#ff591600');
  thread(['#fffabc','#ff8a24','#f72c08','#a8171b','#74152400'],0,1.34);
  thread(['#fff9d6','#ffc047','#ff560e','#da2605','#a80d1000'],0,.95);
  thread(['#fffde4','#fff0ad','#ffb524','#fd5117','#e1220000'],-.1,.58);
  thread(['#ffffed','#fffad6','#ffce63','#ffa73500'],-.12,.26,.81);
  seed=718;
  for(let j=0;j<54;j++){
    const delta=rand()-.5;
    pen.globalAlpha=.1+.39*rand();
    thread(rand()<.4?'#fff5b4':rand()<.53?'#ffb651':'#b81617',delta*1.93,.004+rand()*.019,.38+.62*rand(),delta*.73);
  }
  pen.globalAlpha=1;
  ship(x,y,angle,size);
}
