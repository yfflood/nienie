(() => {
  'use strict';
  const {sin,cos,abs,max,min,hypot,PI,random}=Math;
  const rand=(a,b)=>a+(b-a)*random(),sign=()=>random()<.5?-1:1;
  const clamp=(x,a,b)=>min(b,max(a,x));
  const SLOPE=.18;
  const rgb=hex=>Mochi.rgb(hex);
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function tone(color,light){
    const c=color.map((v,i)=>Math.round(255*clamp(v*min(light,1)+
      max(0,light-1)*(1-v)*1.9+[.018,.011,.02][i],0,1)));
    return 'rgb('+c.join(',')+')';
  }
  function pigment(q,item){
    const shell=q.tint??rgb(item.shell),wax=rgb(item.chip),core=rgb(item.core);
    const inner=mix(mix(shell,wax,.46),[1,.74,.64],.34);
    const last=mix(core,[1,.58,.45],.51);
    const face=[shell,inner,last][q.depth-1];
    const back=mix([inner,last,core][q.depth-1],[1,.91,.78],.32);
    return {face,back,edge:mix(face,back,.54)};
  }

  // Fit a short tangent to each crossing before simplifying. The fitted edge
  // can move by less than half a sample, keeping real chips in the outline.
  function simplify(loop){
    for(let pass=0;pass<2;pass++)loop=loop.map((p,i)=>{
      const a=loop[(i+loop.length-1)%loop.length],b=loop[(i+1)%loop.length];
      const dx=a.x+b.x-2*p.x,dy=a.y+b.y-2*p.y;
      const t=min(.235,.0022/(hypot(dx,dy)||1));
      return {x:p.x+t*dx,y:p.y+t*dy};
    });
    const out=[];
    function split(i,j){
      const a=loop[i],b=loop[j%loop.length],dx=b.x-a.x,dy=b.y-a.y;
      let score=.0064**2*(dx*dx+dy*dy),mid=-1;
      for(let k=i+1;k<j;k++){
        const d=((loop[k].x-a.x)*dy-(loop[k].y-a.y)*dx)**2;
        if(d>score){score=d;mid=k;}
      }
      if(mid<0){out.push(a);return;}
      split(i,mid);split(mid,j);
    }
    const n=loop.length>>1;
    split(0,n);split(n,loop.length);
    return out.length>=3?out:loop;
  }

  // Offset along both edges of each chip in its own local plane. Limit
  // the miter at concave nicks and very short edges to avoid long spikes.
  function bevel(p){
    const ring=p.ring,n=ring.length;
    for(let i=0;i<n;i++){
      const a=ring[i],b=ring[(i+1)%n];
      a.len=max(1e-6,hypot(a.u-b.u,a.w-b.w));
      a.nu=(b.w-a.w)/a.len;a.nw=(a.u-b.u)/a.len;
    }
    for(let i=0;i<n;i++){
      const a=ring[(i+n-1)%n],b=ring[i];
      const width=p.half*(.86+.19*sin(49*b.u+61*b.w)+.08*cos(123*b.w-38*b.u));
      const t=min(.32*min(a.len,b.len),width/max(.95,1+a.nu*b.nu+a.nw*b.nw));
      b.iu=b.u-t*(a.nu+b.nu);b.iw=b.w-t*(a.nw+b.nw);
    }
  }

  // Unit axes in world space, Y up. Pitch can settle to either flat face,
  // independent of the two remaining rotation angles.
  function axes(p){
    const c=cos(p.yaw),s=sin(p.yaw),u=cos(p.pitch),w=sin(p.pitch);
    const r=cos(p.roll),t=sin(p.roll);
    p.ux=c*r+s*w*t;p.uy=u*t;p.uz=-s*r+c*w*t;
    p.vx=-c*t+s*w*r;p.vy=u*r;p.vz=s*t+c*w*r;
    p.nx=s*u;p.ny=-w;p.nz=c*u;
  }
  function flake(list,loop,sx,sy,z,colors,x0,y0,reduced){
    let x=0,y=0;
    for(const v of loop){x+=v.x;y+=v.y;}
    x/=loop.length;y/=loop.length;
    const d=hypot(x-x0,y-y0),dir=d>.032?Math.atan2(y-y0,x-x0):rand(0,PI*2);
    const yaw=Math.atan2(-sx,1+SLOPE*sy),pitch=Math.atan2(sy,hypot(sx,1+SLOPE*sy));
    const p={x,y:y+SLOPE*z,z,colors,yaw,pitch,roll:0};
    axes(p);
    let radius=0;
    p.ring=loop.map(v=>{
      const dx=v.x-x,dy=v.y-y,dz=sx*dx+sy*dy;
      const u=p.ux*dx+p.uy*(dy+SLOPE*dz)+p.uz*dz;
      const w=p.vx*dx+p.vy*(dy+SLOPE*dz)+p.vz*dz;
      radius=max(radius,hypot(u,w));
      return {u,w};
    });
    if(radius<.013)return;
    // Curling wax tears at the thinnest points. Only part of a large
    // patch stays intact after it lifts off the surface.
    const shrunk=min(1,.124/radius)*rand(.68,.9);
    for(const v of p.ring){v.u*=shrunk;v.w*=shrunk;}
    radius*=shrunk;
    const speed=(reduced?.17:1)*rand(.61,1.52),spin=(reduced?.2:1)*rand(7,14);
    p.dx=cos(dir)*speed+.28*p.nx+rand(-.36,.36);
    p.dy=sin(dir)*speed*.64+rand(.47,1.47)*(reduced?.12:1);
    p.dz=rand(.08,.73);
    p.rx=sign()*spin;p.ry=sign()*spin*rand(.42,.85);p.rz=sign()*spin*.67;
    p.radius=radius;p.half=clamp(radius*rand(.071,.104),.002,.009);
    bevel(p);
    p.age=p.hits=p.rest=0;p.stay=reduced?.11:rand(.24,.58);
    p.alpha=1;
    list.push(p);
  }
  function update(p,dt,floor,limit,crowding){
    p.age+=dt;
    if(!p.hits&&p.age<.024){p.gap=p.y-floor;return;}
    if(p.hits>=2){
      // A long squeeze can shed over a hundred flakes. Speed up only the
      // settled ones' fade, preserving each launch and first two contacts.
      p.rest+=dt*crowding;
      p.pitch+=(p.target-p.pitch)*(1-Math.exp(-25*dt));
      p.dx*=Math.exp(-13*dt);p.dz*=Math.exp(-13*dt);
      p.rz*=Math.exp(-12*dt);
      p.alpha=clamp((p.stay+.34-p.rest)/.34,0,1);
    }else{
      p.pitch+=p.rx*dt;p.yaw+=p.ry*dt;
      p.dy-=9.1*dt;p.y+=p.dy*dt;
    }
    p.roll+=p.rz*dt;p.x+=p.dx*dt;p.z+=p.dz*dt;
    axes(p);
    let low=0;
    for(const pt of p.ring)low=min(low,pt.u*p.uy+pt.w*p.vy);
    p.gap=p.y+low-p.half*abs(p.ny)-floor;
    const edge=max(.28,limit*.926-p.radius*.66);
    if(abs(p.x)>edge&&p.x*p.dx>0){
      p.dx*=-.36;p.x=Math.sign(p.x)*edge;
    }
    // Sliding contact follows the elliptical outline of the foreshortened board.
    const front=.75*Math.sqrt(max(.01,1-(p.x/edge)**2));
    if(p.z>front){p.z=front;p.dz=-abs(p.dz)*.3;}
    if(p.gap<=0||p.hits>=2){
      p.y-=p.gap;p.gap=0;
      if(p.hits<2&&p.dy<=0){
        p.hits++;p.dy=-p.dy*.234;p.dx*=.61;p.dz*=.51;
        p.ry*=-.43;p.rx*=-.58;p.rz*=.57;
        if(p.dy<.37)p.hits=2;
        if(p.hits===2)p.target=(Math.round(p.pitch/PI-.5)+.5)*PI;
      }
    }
  }
  function shadow(ctx,p,floor){
    const h=max(0,p.gap||0);
    const alpha=p.alpha*.24/(1+12*h);
    ctx.fillStyle='#76330e';
    for(const k of [1.1,.76]){
      ctx.globalAlpha=alpha*(k>1?.36:.75);
      ctx.beginPath();
      ctx.ellipse(p.x+.08*h,floor-p.z*SLOPE-.003,p.radius*(.88+.61*h)*k,(.008+p.radius*.146+.018*h)*k,0,0,2*PI);
      ctx.fill();
    }
  }
  function draw(ctx,p){
    const {ux,uy,uz,vx,vy,vz,nx,ny,nz,half,ring,colors}=p;
    const y=p.y-p.z*SLOPE;
    const front=nz+SLOPE*ny,facing=front>=0?1:-1;
    const xh=nx*half*facing,yh=(ny-nz*SLOPE)*half*facing;
    const dx=.74*xh,dy=.74*yh,uy2=uy-uz*SLOPE,vy2=vy-vz*SLOPE;
    const key=facing*(-.47*nx+.65*ny+.59*nz);
    const reflect=facing*(-.28*nx+.42*ny+.86*nz);
    const face=facing===1?colors.face:colors.back;
    const light=.81+.23*key+.11*max(0,reflect)**9;
    for(const a of ring){
      a.x=p.x+ux*a.u+vx*a.w;
      a.y=y+uy2*a.u+vy2*a.w;
      a.ix=p.x+ux*a.iu+vx*a.iw+xh;
      a.iy=y+uy2*a.iu+vy2*a.iw+yh;
    }
    ctx.globalAlpha=p.alpha;
    // A solid backing seals hairline gaps between the cut facets.
    ctx.fillStyle=tone(colors.edge,.63);
    ctx.beginPath();
    for(const a of ring)ctx.lineTo(a.x-dx,a.y-dy);
    ctx.closePath();ctx.fill();
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      const X=ux*a.nu+vx*a.nw,Y=uy*a.nu+vy*a.nw,Z=uz*a.nu+vz*a.nw;
      a.key=-.47*X+.65*Y+.59*Z;
      a.reflect=-.28*X+.42*Y+.86*Z;
      a.front=Z+SLOPE*Y;
      if(a.front<0)continue;
      ctx.fillStyle=tone(colors.edge,.66+.33*a.key+.26*max(0,a.reflect)**12);
      ctx.beginPath();ctx.moveTo(a.x-dx,a.y-dy);ctx.lineTo(b.x-dx,b.y-dy);
      ctx.lineTo(b.x+dx,b.y+dy);ctx.lineTo(a.x+dx,a.y+dy);ctx.closePath();ctx.fill();
    }
    const r=p.radius;
    // As the slightly convex glaze turns, a strip of the light source
    // sweeps over it. The unglazed inner face has a broader, duller sheen.
    const glaze=ctx.createLinearGradient(p.x-r*.61,y+r*.71,p.x+r*.61,y-r*.71);
    const shift=clamp(.39+facing*(.51*ny-.39*nx),.18,.79);
    const strength=(facing>0?.29:.13)*max(0,reflect)**18;
    glaze.addColorStop(0,tone(face,light+.17));
    glaze.addColorStop(shift-.14,tone(face,light+.13-.23*shift));
    glaze.addColorStop(shift,tone(face,light+.105-.23*shift+strength));
    glaze.addColorStop(shift+.16,tone(face,light+.055-.23*shift));
    glaze.addColorStop(.97,tone(face,light-.16));
    glaze.addColorStop(1,tone(face,light-.06));
    ctx.fillStyle=glaze;ctx.beginPath();
    for(const a of ring)ctx.lineTo(a.x+dx,a.y+dy);
    ctx.closePath();ctx.fill();
    // The narrow bevel has its own outward normal, so only the edges
    // turned towards the light catch a flash as a flake tumbles.
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      if(.81*abs(front)+.586*a.front<=0)continue;
      const lit=.81*key+.586*a.key,glint=max(0,.81*reflect+.586*a.reflect)**24;
      ctx.fillStyle=tone(colors.edge,.89+.33*lit+.39*glint);
      ctx.beginPath();ctx.moveTo(a.x+dx,a.y+dy);ctx.lineTo(b.x+dx,b.y+dy);
      ctx.lineTo(b.ix,b.iy);ctx.lineTo(a.ix,a.iy);ctx.closePath();ctx.fill();
    }
  }

  window.WaxChips=class WaxChips {
    constructor(reduced=false){this.list=[];this.reduced=reduced;}
    get active(){return this.list.length>0;}
    emit(chunks,x,y,item,pose=[1,0,0,1,0,0],cy=.24,zoom=1){
      const [a,b,c,d,tx,ty]=pose;
      const point=p=>({x:a*p.x+c*(cy-p.y)+tx*2.68/zoom,
        y:cy-b*p.x-d*(cy-p.y)-ty*2.68/zoom});
      const anchor=point({x,y});
      let allowance=this.list.length>17?1:this.list.length>9?2:3;
      for(const q of chunks){
        if(!q.visible||!q.faces?.length)continue;
        const colors=pigment(q,item);
        for(const loop of q.faces){
          if(allowance--<=0)return;
          flake(this.list,simplify(loop).map(point),q.sx,q.sy,clamp(q.z,.02,.58),
            colors,anchor.x,anchor.y,this.reduced);
        }
        if(this.reduced)break;
      }
    }
    ball(b){
      const f=b.fracture;
      if(!f||f.nz<=0)return;
      const {x,y,z,nx,ny,nz,r}=f;
      const colors=pigment(b,{shell:b.color,chip:b.chip,core:b.core});
      const count=this.reduced?2:5;
      const offset=random()*2*PI;
      const edges=Array.from({length:count*2},(_,i)=>{
        const a=offset+PI*(i+.49*random())/count,t=r*rand(.72,1.1);
        const u=t*cos(a),v=t*sin(a),dot=(nx*u+ny*v)/(1+nz);
        return {x:x+u-nx*dot,y:y+v-ny*dot};
      });
      for(let i=0;i<count;i++){
        const loop=[{x,y},edges[i*2],edges[i*2+1],edges[(i*2+2)%edges.length]];
        flake(this.list,loop,-nx/max(.43,nz),-ny/max(.43,nz),clamp(z,.02,.52),colors,x,y,this.reduced);
      }
    }
    draw(ctx,dt,floor,limit,free=false){
      if(!this.active)return;
      const n=max(1,Math.ceil(dt/.012)),h=dt/n;
      const crowding=free?5:clamp(this.list.length/11,1,3.4);
      for(const p of this.list)for(let j=0;j<n;j++)update(p,h,floor,limit,crowding);
      this.list=this.list.filter(p=>p.alpha>0&&p.age<2.8);
      this.list.sort((a,b)=>a.z-b.z);
      ctx.save();ctx.lineJoin='round';
      for(const p of this.list)shadow(ctx,p,floor);
      for(const p of this.list)draw(ctx,p);
      ctx.restore();
    }
  };
})();
