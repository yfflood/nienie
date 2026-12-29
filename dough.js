'use strict';
// A material point keeps its colour and neighbours in 3D. Upper-case
// coordinates live in the room, lower-case coordinates are camera-space.
window.Dough=(()=>{
  const {sqrt,min,max,floor,cos,sin,exp,hypot}=Math;
  const clamp=(v,a,b)=>min(b,max(a,v));
  const gridIndex=(x,y)=>floor((1.6-y)*102.4)*256+floor((x+1.25)*102.4);
  const front=[1,0,0,0,1,0,0,0,1];
  // A wax lip grips the material underneath. Tension rises smoothly as
  // the finger moves away; the core must never be pulled out of its mould.
  const tether=d=>d>.00001?.35*Math.tanh(d/.35)/d:1;
  let skin;

  // Intersect three pairs of depth maps. This keeps an inner rim open,
  // and avoids bridging the empty space between a wing and the head.
  function hull(proj){
    if(!proj)return {volume:1.63,inside:(x,y,z)=>x*x+(y-.24)**2+z*z<.77**2};
    const saved=proj.view.slice();
    function map(m){
      proj.setView(m);
      return {near:proj.depth.slice(),far:proj.back.slice()};
    }
    const a=map(front),b=map([0,0,-1,0,1,0,1,0,0]),c=map([1,0,0,0,0,-1,0,1,0]);
    proj.setView(saved);
    let volume=0;
    for(let i=0;i<a.near.length;i++)volume+=max(0,a.near[i]-a.far[i]);
    return {volume:volume*.92**3/102.4**2,inside(x,y,z){
      x/=.92;y=.24+(y-.24)/.92;z/=.92;
      const i=gridIndex(x,y),j=gridIndex(z,y),k=gridIndex(x,z+.24);
      return z<=a.near[i]&&z>=a.far[i]&&-x<=b.near[j]&&-x>=b.far[j]&&
        .24-y<=c.near[k]&&.24-y>=c.far[k];
    }};
  }

  class Dough extends Slime{
    make(){
      this.beads=[];this.links=[];this.held=false;this.quiet=0;
      this.body=null;this.surfaceDirty=true;this.mould=null;
    }
    bindVolume(proj,m){
      const shape=hull(proj);
      const g=this.gap=clamp(Math.cbrt(shape.volume/(.707*1020)),.083,.146);
      this.view=proj?front:m;
      const n=Math.ceil(1.18/g);
      for(let k=-n*1.25|0;k<=n*1.25;k++){
        const z=k*g*.816497;
        for(let j=-n*1.18|0;j<=n*1.18;j++){
          const y=.24+g*.866025*(j+(k&1)/3);
          for(let i=-n;i<=n;i++){
            const x=g*(i+.5*((j+k)&1));
            if(!shape.inside(x,y,z))continue;
            const u=x+.11*sin(4*y+2*z),v=y-.24+.10*sin(5*x-z);
            const wave=cos(6*hypot(u,v)-1.8*Math.atan2(v,u)+2*v+2.5*z+this.swirl);
            const ink=this.rainbow?.5+.32*x-.59*(y-.24)+.16*z+.045*sin(5*x+3*y):
              .54+.45*wave+.095*sin(9*u-7*z+4*y);
            this.beads.push({x,y,z,X:x,Y:y,Z:z,seed:Math.random(),ink:clamp(ink,0,1),press:0});
          }
        }
      }
      this.heads=new Int32Array(48**3);
      this.next=new Int32Array(this.beads.length);
      if(proj)this.mould=this.beads.map(({X,Y,Z})=>[X,Y-.24,Z]);
      this.turn(m);this.link();
    }
    turn(m){
      const a=this.view;
      // Rotate the same points, including hidden layers of a fold, without
      // resampling a screen-space height field.
      const cx=this.body?.cx??0,cy=this.body?this.body.low+this.body.span*.5:.24,cz=this.body?.cz??0;
      let index=0;
      for(const p of this.beads){
        const i=p.X-cx,j=p.Y-cy,k=p.Z-cz;
        const home=!this.body&&this.mould?.[index++];
        const x=home?home[0]:i*a[0]+j*a[1]+k*a[2];
        const y=home?home[1]:i*a[3]+j*a[4]+k*a[5];
        const z=home?home[2]:i*a[6]+j*a[7]+k*a[8];
        p.X=cx+x*m[0]+y*m[3]+z*m[6];p.Y=cy+x*m[1]+y*m[4]+z*m[7];p.Z=cz+x*m[2]+y*m[5]+z*m[8];
        if(home){p.ox=p.X;p.oy=p.Y;p.oz=p.Z;}
        p.x=p.X;p.y=p.Y;p.z=p.Z;
      }
      this.view=m;this.held=false;this.quiet=0;this.surfaceDirty=true;
    }
    resize(xMax,yMax,cssSize,ratio,holes,overscan=1){
      this.baseHalf??=this.half;
      this.half=this.baseHalf*overscan;
      this.xx=min(xMax,this.half)-.065;this.yy=min(yMax,this.half)-.06;
      const width=Math.round(clamp(cssSize*ratio,308,640)*overscan);
      if(this.canvas.width!==width)this.surfaceDirty=true;
      if(this.canvas.width!==width||this.canvas.height!==width)this.canvas.width=this.canvas.height=width;
      this.draw(holes);
    }
    // Short-lived 3D links supply cohesion. Self-contact is evaluated
    // separately so that two flaps can meet and slide instead of intersecting.
    pairs(link,contact=null){
      const nodes=this.beads,heads=this.heads,next=this.next;
      const spacing=this.gap*.93;
      const step=this.gap*(link?1.39:contact?1.24:.93),r2=step*step;
      if(link)this.links.length=0;
      heads.fill(-1);
      for(let i=0;i<nodes.length;i++){
        const b=nodes[i];
        const key=floor(b.X/step)+48*floor((b.Y-.24)/step)+2304*floor(b.Z/step)+56472;
        for(let z=key-2304;z<=key+2304;z+=2304)for(let y=z-48;y<=z+48;y+=48)
          for(let x=y-1;x<=y+1;x++)for(let j=heads[x];j>=0;j=next[j]){
            const a=nodes[j],dx=b.X-a.X,dy=b.Y-a.Y,dz=b.Z-a.Z;
            const d2=dx*dx+dy*dy+dz*dz;
            if(d2>=r2)continue;
            const d=sqrt(d2+1e-10);
            if(link){this.links.push(i,j,max(d,this.gap*.88));continue;}
            if(contact)contact(i,j,d);
            if(d>=spacing)continue;
            const f=.335*(spacing/d-1);
            b.X+=f*dx;b.Y+=f*dy;b.Z+=f*dz;
            a.X-=f*dx;a.Y-=f*dy;a.Z-=f*dz;
          }
        next[i]=heads[key];heads[key]=i;
      }
    }
    link(){this.pairs(true);}
    solve(amount=.23,contact=null){
      const l=this.links,b=this.beads;
      for(let k=0;k<l.length;k+=3){
        const a=b[l[k]],p=b[l[k+1]],dx=p.X-a.X,dy=p.Y-a.Y,dz=p.Z-a.Z;
        const r=dx*dx+dy*dy+dz*dz,rest=l[k+2];
        if(r<rest*rest*1.03)continue;
        const f=amount*(1-rest/sqrt(r));
        a.X+=dx*f;a.Y+=dy*f;a.Z+=dz*f;p.X-=dx*f;p.Y-=dy*f;p.Z-=dz*f;
      }
      this.pairs(false,contact);
    }
    pick(x,y){
      const r=this.gap*1.4;
      let chosen,best=Infinity;
      for(const a of this.beads){
        const d=(x-a.x)**2+(y-a.y)**2;
        if(d>r*r)continue;
        // Intersect a rounded particle footprint at the touch ray, so a
        // thin flap over a mound wins over a closer 2D centre below it.
        const score=-a.z-sqrt(r*r-d)+d/r;
        if(score<best){chosen=a;best=score;}
      }
      return chosen;
    }
    hit(x,y){return !!this.pick(x,y);}
    snapshot(){
      for(const b of this.beads){b.ox=b.X;b.oy=b.Y;b.oz=b.Z;}
    }
    grab(p){
      // While any wax remains, use the original local attachment for
      // each stroke. Repeated short pulls cannot walk the gel out of it.
      if(!this.mould&&!this.held){this.snapshot();this.link();}
      this.held=true;
      const x=p.ox??p.x,y=p.oy??p.y,a=this.pick(x,y);
      p.clay={x,y,z:a?.oz??0};
    }
    release(){
      if(!this.held)return;
      this.held=false;this.quiet=.44;
      for(const a of this.beads){
        a.tx=a.ox;a.ty=a.oy;a.tz=a.oz;
      }
    }
    move(hands,dt){
      if(!hands.length&&this.quiet<=0)return false;
      for(const p of hands){
        if(!p.clay)this.grab(p);
        const h=p.clay,dx=p.x-(p.x0??h.x),dy=p.y-(p.y0??h.y);
        const len=hypot(dx,dy),k=tether(len);
        h.dx=dx*k;h.dy=dy*k;h.dz=min(.23,len*.6)-.1;
      }
      for(const a of this.beads){
        if(hands.length){
          let x=0,y=0,z=0,weight=0;
          for(const p of hands){
            const h=p.clay,dx=h.x-a.ox,dy=h.y-a.oy,dz=h.z-a.oz;
            const w=exp(-4.4*(dx*dx+dy*dy+dz*dz));
            weight+=w;x+=w*h.dx;y+=w*h.dy;z+=w*h.dz;
          }
          const f=1/max(1,weight);
          a.tx=a.ox+x*f;a.ty=a.oy+y*f;a.tz=a.oz+z*f;
        }
        const f=1-exp(-dt*(hands.length?47:14));
        a.X+=f*(a.tx-a.X);a.Y+=f*(a.ty-a.Y);a.Z+=f*(a.tz-a.Z);
      }
      const resting=!hands.length&&this.quiet<=dt;
      if(!resting)this.solve(.17);
      for(const a of this.beads){
        if(resting){a.X=a.ox;a.Y=a.oy;a.Z=a.oz;}
        a.x=a.X=clamp(a.X,-this.xx,this.xx);
        a.y=a.Y=clamp(a.Y,this.cy-this.yy,this.cy+this.yy);
        a.z=a.Z;
      }
      this.quiet-=dt;this.surfaceDirty=true;return true;
    }
    // Soft contact shadow of the actual footprint. The folded edge can
    // overhang this area, and the shadow gets wider and fainter in flight.
    cast(ctx,w){
      const body=this.body;
      if(!body||body.first)return;
      const n=128,h=64;
      if(!this.shadeMap){
        const c=document.createElement('canvas');
        c.width=n;c.height=h;
        this.shadeMap=c.getContext('2d');
        this.occlusion=new Float32Array(n*h);
        this.shadeImage=this.shadeMap.createImageData(n,h);
      }
      const map=this.occlusion,pixels=this.shadeImage.data;
      const s=n/(2*this.half),unit=w/(2*this.half);
      map.fill(0);
      for(const b of this.beads){
        if(b.above==null||b.above>1.29)continue;
        const y=b.above,x=n/2+(b.x+.088*y)*s,v=h/2+b.along*s*body.depth;
        const r=(.132+.24*y)*s,t=r*.62;
        const strength=.47/(1+y*10)**2;
        const l=max(0,Math.ceil(x-r)),right=min(n-1,x+r);
        for(let j=max(0,Math.ceil(v-t));j<=min(h-1,v+t);j++){
          const a=1-((v-j)/t)**2;
          for(let i=l;i<=right;i++){
            const q=a-((x-i)/r)**2;
            if(q>0)map[j*n+i]+=strength*q*q;
          }
        }
      }
      for(let k=0;k<map.length;k++){
        pixels[4*k]=91;pixels[4*k+1]=32;pixels[4*k+2]=18;
        pixels[4*k+3]=170*map[k]/(1+map[k]);
      }
      this.shadeMap.putImageData(this.shadeImage,0,0);
      ctx.save();
      const y=w/2+(this.cy-body.viewFloor)*unit;
      ctx.beginPath();ctx.ellipse(w/2,y,body.limit*.984*unit,body.depth*unit,0,0,Math.PI*2);ctx.clip();
      ctx.drawImage(this.shadeMap.canvas,0,y-w*.25,w,w*.5);ctx.restore();
    }
    draw(holes=null,grips=[],lip=null){
      const ctx=this.ctx,w=this.canvas.width;
      // Cracking another piece only changes the opening. Reuse the lit
      // volume in that case, especially on software-rendered phones.
      skin??=new GelSkin();
      let mesh;
      if(holes){
        const cache=this.cache??=document.createElement('canvas');
        if(this.surfaceDirty||cache.width!==w){
          cache.width=cache.height=w;
          cache.getContext('2d').drawImage(skin.render(w,this),0,0);
          this.surfaceDirty=false;
        }
        mesh=cache;
      }else mesh=skin.render(w,this);
      ctx.clearRect(0,0,w,w);
      this.cast(ctx,w);
      ctx.drawImage(mesh,0,0,w,w);
      window.Toppings?.draw(ctx,this);
      if(holes)this.uncover(holes,grips.map(([x,y,u,v])=>{
        const k=tether(hypot(u,v));
        return [x,y,u*k,v*k];
      }),w/(2*this.half),lip);
    }
  }
  return Dough;
})();
