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

  // Simplify the raster contour only after clipping it to visible material.
  // Corners and the notches where cracks met are retained.
  function simplify(loop){
    const out=[];
    function split(i,j){
      const a=loop[i],b=loop[j%loop.length],dx=b.x-a.x,dy=b.y-a.y;
      let score=.009**2*(dx*dx+dy*dy),mid=-1;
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
    const shrunk=min(1,.135/radius)*rand(.69,.92);
    for(const v of p.ring){v.u*=shrunk;v.w*=shrunk;}
    radius*=shrunk;
    const speed=(reduced?.17:1)*rand(.61,1.52),spin=(reduced?.2:1)*rand(7,14);
    p.dx=cos(dir)*speed+.28*p.nx+rand(-.36,.36);
    p.dy=sin(dir)*speed*.64+rand(.47,1.47)*(reduced?.12:1);
    p.dz=rand(.08,.73);
    p.rx=sign()*spin;p.ry=sign()*spin*rand(.42,.85);p.rz=sign()*spin*.67;
    p.radius=radius;p.half=clamp(radius*rand(.047,.093),.002,.008);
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
    ctx.globalAlpha=p.alpha*.28/(1+8*h);
    ctx.fillStyle='#76330e';
    ctx.beginPath();
    ctx.ellipse(p.x+.035*h,floor-p.z*SLOPE-.003,p.radius*(.82+.39*h),.012+p.radius*.146,0,0,2*PI);
    ctx.fill();
  }
  function draw(ctx,p){
    const {ux,uy,uz,vx,vy,vz,nx,ny,nz,half,ring,colors}=p;
    const y=p.y-p.z*SLOPE;
    const facing=nz+SLOPE*ny>=0?1:-1;
    const dx=nx*half*facing,dy=(ny-nz*SLOPE)*half*facing;
    const shine=facing*(-.47*nx+.65*ny+.59*nz);
    const spec=max(0,facing*(-.28*nx+.42*ny+.86*nz))**26;
    const face=facing===1?colors.face:colors.back;
    const light=.88+.27*shine+.34*spec;
    for(const a of ring){
      a.x=p.x+ux*a.u+vx*a.w;
      a.y=y+(uy-uz*SLOPE)*a.u+(vy-vz*SLOPE)*a.w;
    }
    ctx.globalAlpha=p.alpha;
    let highlight=-1,bright=-1;
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      const ex=b.w-a.w,ey=a.u-b.u;
      const X=ux*ex+vx*ey,Y=uy*ex+vy*ey,Z=uz*ex+vz*ey;
      if(Z+SLOPE*Y<0)continue;
      const dot=(-.47*X+.65*Y+.59*Z)/(hypot(ex,ey)||1);
      if(dot>bright){bright=dot;highlight=i;}
      ctx.fillStyle=tone(colors.edge,.66+.4*dot);
      ctx.beginPath();ctx.moveTo(a.x-dx,a.y-dy);ctx.lineTo(b.x-dx,b.y-dy);
      ctx.lineTo(b.x+dx,b.y+dy);ctx.lineTo(a.x+dx,a.y+dy);ctx.closePath();ctx.fill();
    }
    const r=p.radius;
    const glaze=ctx.createLinearGradient(p.x-r*.61,y+r*.71,p.x+r*.61,y-r*.71);
    glaze.addColorStop(0,tone(face,light+.18));
    glaze.addColorStop(.41,tone(face,light));
    glaze.addColorStop(1,tone(face,light-.11));
    ctx.fillStyle=glaze;ctx.beginPath();
    for(const a of ring)ctx.lineTo(a.x+dx,a.y+dy);
    ctx.closePath();ctx.fill();
    ctx.strokeStyle='#fff6dd8c';ctx.lineWidth=.0033;ctx.stroke();
    if(highlight>=0&&bright>.11){
      const a=ring[highlight],b=ring[(highlight+1)%ring.length];
      ctx.strokeStyle='#fffbea';ctx.lineWidth=.007;
      ctx.beginPath();ctx.moveTo(a.x+dx,a.y+dy);ctx.lineTo(b.x+dx,b.y+dy);ctx.stroke();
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
