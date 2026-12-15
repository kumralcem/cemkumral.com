// A slow brush resolves individual stars before the fine lines appear.
function illumination(threads){
  const smooth=(a,b,x)=>{
    const u=Math.max(0,Math.min(1,(x-a)/(b-a)));
    return u*u*(3-2*u);
  };
  const sprites=new Map();
  function star(g,x,y,r,tint,alpha) {
    if(alpha<.001)return;
    let sprite=sprites.get(tint);
    if(!sprite){
      sprite=document.createElement('canvas');
      const n=96;
      sprite.width=sprite.height=n*2;
      const p=sprite.getContext('2d');
      const halo=p.createRadialGradient(n,n,0,n,n,n);
      for(const [t,a] of [[0,'ff'],[.065,'fe'],[.12,'bf'],[.2,'62'],[.34,'2f'],[.6,'0e'],[1,'00']])
        halo.addColorStop(t,tint+a);
      p.fillStyle=halo;p.fillRect(0,0,n*2,n*2);
      p.translate(n,n);
      for(let j=0;j<4;j++){
        p.rotate(Math.PI/2);
        const length=j%2?54:84;
        const ray=p.createLinearGradient(0,0,length,0);
        ray.addColorStop(0,'#fffdec');ray.addColorStop(.3,tint+'ad');ray.addColorStop(1,tint+'00');
        p.fillStyle=ray;p.beginPath();p.moveTo(0,-5);
        p.quadraticCurveTo(10,-1,length,0);p.quadraticCurveTo(10,1,0,5);p.fill();
      }
      p.fillStyle='#fffcf0';p.beginPath();p.arc(0,0,7.7,0,Math.PI*2);p.fill();
      sprites.set(tint,sprite);
    }
    g.globalAlpha=alpha;g.drawImage(sprite,x-r,y-r,2*r,2*r);
  }
  function point(g,b,seen){
    if(b.pole)return false;
    const gather=smooth(0,.95,seen);
    g.globalAlpha=b.fade*(.17+b.brightness*.72)*(1-.24*gather);
    g.fillStyle=b.ink;
    g.beginPath();g.arc(b.x,b.y,b.width*(.82+.2*gather),0,2*Math.PI);g.fill();
    return true;
  }
  function create({skyMap,figures,mobile,activate}){
    const groups=figures.map(row=>{
      const path=row.map(i=>skyMap[i]);
      const members=[...new Set(path)];
      const edges=path.slice(1).map((b,i)=>({a:path[i],b}));
      return {members,edges,arrival:-Infinity,departure:-Infinity};
    });
    const mizar=skyMap[504],alcor=skyMap[505],pole=skyMap[158];
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    // Mizar and Alcor share a pixel at small sizes. Separate the highlights
    // along the catalogue bearing during inspection, like a detail in a print.
    const multiplier=(mobile?19:16)/distance(mizar,alcor);
    let held, split=0, north=0, peak=0;
    function leave(now){
      if(!held)return;
      held.departure=now;
      held=null;
    }
    function touch(pos,now,tap){
      let next,origin,best=(mobile?129:119)*(tap?1.23:1);
      for(const group of groups){
        for(const s of group.members){
          const d=distance(pos,s)-(held===group?22:0);
          if(d<best){best=d;next=group;origin=s}
        }
      }
      if(next===held){if(tap&&held)held.tapped=true;return}
      leave(now);
      if(!next)return;
      held=next;
      next.tapped=tap;
      next.arrival=now;
      next.departure=Infinity;
      for(const s of next.members){
        s.delay=distance(origin,s)*1.24;
        s.entry=s.light||0;
        activate(s);
      }
    }
    function advance(now){
      let changed=false;
      for(const group of groups){
        if(group.arrival===-Infinity)continue;
        const age=now-group.arrival;
        const off=now-group.departure;
        // A quick glance clears the shutter, but only a pause develops a figure.
        const attention=group.tapped?1:smooth(0,150,group.departure-group.arrival);
        for(const s of group.members){
          const t=age-s.delay;
          const amount=(s.entry+(1-s.entry)*smooth(0,330,t)*attention)*(1-smooth(500,3400,off));
          const flare=smooth(80,350,t)*(1-smooth(350,940,t))*amount;
          // A quick pass only develops the points. With a longer look, a
          // hairline grows from each end after the initial light has settled.
          const thread=threads?smooth(370,880,t)*amount*(1-smooth(group.tapped?1350:0,group.tapped?2350:1180,off)):0;
          if(amount!==s.light||flare!==s.flare||thread!==s.thread)changed=true;
          s.light=amount;s.flare=flare;s.thread=thread;
          if(amount>0)activate(s);
        }
        if(off>=3400)group.arrival=-Infinity;
      }
      const elapsed=now-groups[1].arrival;
      const developed=mizar.light||0;
      const detail=developed*smooth(730,1370,elapsed);
      const pointer=Math.min(skyMap[425].light||0,skyMap[424].light||0);
      const glint=pointer*smooth(570,1060,elapsed)*(1-smooth(1060,1630,elapsed));
      const newPeak=pointer*smooth(390,980,elapsed);
      changed||=detail!==split||north!==glint||peak!==newPeak;
      split=detail;north=glint;peak=newPeak;
      return changed;
    }
    function draw(g){
      g.save();
      g.globalCompositeOperation='screen';
      for(const group of groups){
        if(threads)for(const {a,b} of group.edges){
          const value=Math.min(a.thread||0,b.thread||0);
          if(value<=.04)continue;
          const w=(mobile?3:2.55)/distance(a,b);
          const x=b.x-a.x,y=b.y-a.y;
          // Two engraved cuts taper towards each other. Leave the centre open.
          g.globalAlpha=Math.sqrt(value)*(mobile?.84:.74)*Math.sqrt(Math.min(a.fade,b.fade));
          for(const [start,sign] of [[a,1],[b,-1]]){
            g.fillStyle=start.b.ink;
            g.beginPath();
            g.moveTo(start.x-y*w*.55,start.y+x*w*.55);
            g.lineTo(start.x+sign*x*.5*value,start.y+sign*y*.5*value);
            g.lineTo(start.x+y*w*.55,start.y-x*w*.55);
            g.fill();
          }
        }
        for(const s of group.members){
          if(!s.light||s===pole)continue;
          const r=(mobile?1.07:1)*(18+12*s.b.brightness+10*s.flare);
          star(g,s.x,s.y,r,s.b.ink,s.light*Math.sqrt(s.fade));
        }
      }
      if(split)star(g,mizar.x+(alcor.x-mizar.x)*multiplier*split,
        mizar.y+(alcor.y-mizar.y)*multiplier*split,17,alcor.b.ink,split);
      if(peak||pole.light)star(g,pole.x,pole.y,39+14*north,'#ffdea3',Math.max(peak*.76,pole.light||0));
      g.restore();
    }
    function clear(){
      held=null;split=0;north=0;peak=0;
      for(const group of groups){
        group.arrival=group.departure=-Infinity;
        for(const s of group.members)s.light=s.flare=s.thread=0;
      }
    }
    return {touch,leave,advance,draw,clear};
  }
  return {point,create};
}
