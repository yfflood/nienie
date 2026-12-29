'use strict';
// Local, path-dependent manipulation of the exposed volume. A finger keeps
// the same material point until it lets go, even when another layer crosses it.
window.FoldSolver=(()=>{
  const {min,max,hypot,sqrt,exp,abs}=Math;
  const clamp=(v,lo,hi)=>min(hi,max(lo,v));
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const mix=(x,y,t)=>x+(y-x)*t;

  return class FoldSolver{
    constructor(body){
      this.body=body;
      const g=this.gel=body.gel;
      this.nodes=g.beads;
      this.grips=new Set();
      this.bonds=[];
      this.seams=new Set();
      this.degree=new Uint8Array(this.nodes.length);
      this.contact=(i,j,d)=>this.join(i,j,d);
      this.relaxing=0;
    }
    basis(){
      this.s=(this.body.depth-.19)*1.34;
      this.c=sqrt(1-this.s*this.s);
    }
    begin(){
      this.relaxing=0;
      this.elastic=false;
      this.oldBonds=this.bonds.length;
      this.pending=null;
      this.gel.link();
      this.basis();
      this.ceiling=-Infinity;
      for(const b of this.nodes){
        b.gripped=0;b.press=0;
        this.ceiling=max(this.ceiling,b.y);
      }
    }
    grab(a,anchor){
      if(!this.grips.size)this.begin();
      this.grips.add(a);
      a.contacts=this.seams.size;
      a.point=anchor;
      a.ax=a.gx=anchor.X;a.ay=a.gy=anchor.Y;a.az=a.gz=anchor.Z;
      a.cx=a.ox;a.cy=a.oy;a.walk=0;a.drift=0;
      a.weights=new Float32Array(this.nodes.length);
      a.core=[];
      const radius=clamp(this.gel.gap*2.15,.222,.268);
      for(let i=0;i<this.nodes.length;i++){
        const b=this.nodes[i];
        const dx=b.X-a.ax,dy=b.Y-a.ay,dz=b.Z-a.az;
        const d=sqrt(dx*dx+dy*dy+dz*dz);
        // The centre of the pinch travels with the finger. Material farther
        // out is pulled along by cohesion and is free to turn and stretch.
        const w=exp(-6.25*max(0,d-radius*.92)**2);
        if(w<.003)continue;
        a.weights[i]=w;
        b.gripped=max(b.gripped,w);
        if(d<radius*1.47)a.core.push({b,x:dx,y:dy,z:dz,w:smooth(1.12-d/(radius*1.35))});
      }
      // A second pinch on a seam must pick up both of its surfaces.
      for(let k=0;k<this.bonds.length;k+=3){
        const i=this.bonds[k],j=this.bonds[k+1];
        const w=max(a.weights[i],a.weights[j])*.92;
        a.weights[i]=max(a.weights[i],w);a.weights[j]=max(a.weights[j],w);
      }
    }
    join(i,j,d){
      const g=this.gel.gap;
      if(this.degree[i]>=3||this.degree[j]>=3)return;
      const a=this.nodes[i],b=this.nodes[j];
      // Only glue new contacts. Original neighbours already have bulk links.
      if(max(a.gripped,b.gripped)<.34||abs(a.gripped-b.gripped)<.22)return;
      if((a.ox-b.ox)**2+(a.oy-b.oy)**2+(a.oz-b.oz)**2<(g*2.4)**2)return;
      const key=i*this.nodes.length+j;
      if(this.seams.has(key))return;
      this.seams.add(key);this.degree[i]++;this.degree[j]++;
      this.bonds.push(i,j,clamp(d,.92*g,1.02*g));
    }
    stick(){
      // These constraints survive releases and remeshing. They allow a
      // little shear but stop the two contacting surfaces peeling apart.
      const links=this.bonds,v=this.nodes;
      for(let k=0;k<links.length;k+=3){
        const a=v[links[k]],b=v[links[k+1]],r=links[k+2];
        const x=b.X-a.X,y=b.Y-a.Y,z=b.Z-a.Z,dd=x*x+y*y+z*z;
        if(dd<=r*r)continue;
        const t=.46*(1-r/sqrt(dd));
        a.X+=x*t;a.Y+=y*t;a.Z+=z*t;b.X-=x*t;b.Y-=y*t;b.Z-=z*t;
      }
    }
    notifyContact(){
      const a=this.pending;
      if(!a||this.seams.size-a.contacts<5)return;
      this.pending=null;
      this.body.onJoin?.(a.x);
    }
    constrain(amount,adhere){
      const body=this.body;
      this.gel.solve(amount,adhere?this.contact:null);
      this.stick();
      for(const b of this.nodes){
        b.X=clamp(b.X,-body.edge,body.edge);
        b.Y=clamp(b.Y,body.ground,body.ceiling-.055);
        b.Z=clamp(b.Z,-1.06,1.11);
      }
    }
    // Depth of the receiving surface at the moving fingertip. Exclude the
    // patch being carried so its own thickness cannot lift it indefinitely.
    support(a,x,y){
      const r=this.gel.gap*1.91,{s,c}=this;
      let top=-Infinity;
      for(let i=0;i<this.nodes.length;i++){
        const b=this.nodes[i];
        if(b.gripped>.32)continue;
        const u=b.X-x,v=(b.Y-a.ay)*c-(b.Z-a.az)*s-y;
        if(u*u+v*v<r*r)top=max(top,(b.Y-a.ay)*s+(b.Z-a.az)*c-.62*(u*u+v*v)/r);
      }
      return top;
    }
    target(a,t,dt){
      const {s,c,body}=this;
      const x=mix(a.cx,a.x,t),y=mix(a.cy,a.y,t);
      a.walk+=hypot(x-a.cx,y-a.cy);
      a.cx=x;a.cy=y;
      const dx=x-a.ox-(body.slide-a.slide),dy=y-a.oy-c*(body.h-a.lift);
      const travel=smooth(a.walk/.31);
      const wx=clamp(a.ax+dx,-body.edge,body.edge);
      const under=this.support(a,wx,dy);
      const reach=.23+.32*min(a.walk,1);
      const height=max(reach,min(1.03,under+this.gel.gap*4));
      // A stationary press dimples the surface. A drag raises it towards
      // the viewer enough to pass over the receiving layer along any path.
      a.drift=mix(a.drift,mix(a.light?0:-.085,height,travel),1-exp(-dt*32));
      let wz=clamp(a.az-s*dy+c*a.drift,-1.04,1.07);
      const wy=clamp(a.ay+(dy+s*(wz-a.az))/c+.056*travel,body.ground,body.ceiling-.1);
      if(wy===body.ground)wz=clamp(wz+max(0,(body.ground-a.ay)*c-(wz-a.az)*s-dy),-1.04,1.07);
      a.dx=wx-a.gx;a.dy=wy-a.gy;a.dz=wz-a.gz;
      a.px=a.point.X;a.py=a.point.Y;a.pz=a.point.Z;
      a.gx=wx;a.gy=wy;a.gz=wz;
    }
    advect(){
      const {s,c}=this;
      for(let i=0;i<this.nodes.length;i++){
        const b=this.nodes[i];
        let x=0,y=0,z=0,total=0,press=0;
        for(const a of this.grips){
          const w=a.weights[i];
          if(!w)continue;
          // Transport the local cross section along each stroke segment.
          // The velocity gradient rolls the lifted underside around its tip.
          const u=b.X-a.px,v=b.Y-a.py,r=b.Z-a.pz;
          const back=v*s+r*c,spin=1.12*w;
          const dot=u*a.dx+v*a.dy+r*a.dz;
          x+=w*(a.dx+spin*back*a.dx);
          y+=w*(a.dy+spin*(back*a.dy-dot*s));
          // Tangential tension travels further than the lift normal to
          // the surface, especially on a broad flat piece of dough.
          z+=w*(w*a.dz+spin*(back*a.dz-dot*c));
          press+=max(0,-a.drift)*w*w;
          total+=w;
        }
        const f=1/max(1,total);
        b.X+=x*f;b.Y+=y*f;b.Z+=z*f;b.press=min(1,press*10);
        b.tx+=x*f;b.ty+=y*f;b.tz+=z*f;
      }
    }
    pin(strength){
      for(const a of this.grips)for(const p of a.core){
        const {b,w}=p,k=strength*w;
        b.X=clamp(b.X+k*(a.gx+p.x-b.X),-this.body.edge,this.body.edge);
        b.Y=clamp(b.Y+k*(a.gy+p.y-b.Y),this.body.ground,this.body.ceiling-.05);
        b.Z=clamp(b.Z+k*(a.gz+p.z-b.Z),-1.06,1.11);
      }
    }
    resist(){
      // Friction keeps the base in place. The local rest pose travels with
      // the stroke, rather than stretching the old links back into a ball.
      const floor=this.body.ground;
      for(const b of this.nodes){
        const base=1-smooth((b.oy-floor)/.27);
        const f=.112+.23*base*(1-b.gripped);
        b.X=mix(b.X,b.tx,f);b.Y=mix(b.Y,b.ty,f);b.Z=mix(b.Z,b.tz,f);
      }
    }
    ground(){
      const floor=this.body.ground;
      let low=Infinity;
      for(const b of this.nodes)low=min(low,b.Y);
      const drop=max(0,low-floor);
      if(drop>0)for(const b of this.nodes)b.Y-=drop;
    }
    move(dt){
      let length=0;
      for(const a of this.grips)length=max(length,hypot(a.x-a.cx,a.y-a.cy));
      const steps=clamp(Math.ceil(length/.079),1,10);
      for(let k=steps;k>0;k--){
        let changed=false;
        for(const a of this.grips){
          this.target(a,1/k,dt/steps);
          changed||=abs(a.dx)+abs(a.dy)+abs(a.dz)>.0001;
        }
        if(changed)this.advect();
        this.resist();
        this.pin(.85);
        this.constrain(.108,k===1);
      }
      this.pin(.74);
      this.constrain(.086,true);
      this.pin(.66);
      this.ground();
    }
    release(a,cancel){
      const {s,c}=this;
      this.grips.delete(a);
      if(!this.grips.size&&window.Mix?.elastic){
        // Undo only the new seams created by this stretch. The original
        // folded layers remain bonded and can be stretched together again.
        for(let k=this.oldBonds;k<this.bonds.length;k+=3){
          const i=this.bonds[k],j=this.bonds[k+1];
          this.seams.delete(i*this.nodes.length+j);
          this.degree[i]--;this.degree[j]--;
        }
        this.bonds.length=this.oldBonds;
        this.pending=null;this.elastic=true;this.relaxing=1;
        for(const b of this.nodes){
          b.tx=b.X;b.ty=b.Y;b.tz=b.Z;b.press=0;
        }
        return;
      }
      const dy=c*(a.gy-a.ay)-s*(a.gz-a.az),z=s*(a.gy-a.ay)+c*(a.gz-a.az);
      const support=this.support(a,a.gx,dy);
      const laying=!cancel&&a.walk>.14&&Number.isFinite(support);
      const sag=min(.095,.067*a.walk);
      const dz=laying?clamp(support+2.57*this.gel.gap-z,-.41,.05):-a.drift*.37;
      // Often the layers meet a few frames after the finger lets go.
      // Signal contact only once the solver actually created bonds.
      if(laying){
        this.pending={x:a.x,contacts:a.contacts};
        this.notifyContact();
      }
      // Drop just this tongue on the surface underneath it. The contact
      // solver forms bonds as the gap closes. Other fingertips remain pinned.
      for(let i=0;i<this.nodes.length;i++){
        const b=this.nodes[i],w=a.weights[i];
        if(this.grips.size){
          if(w>.18){b.Y+=w*(s*dz-sag)*.38;b.Z+=w*c*dz*.38;}
          continue;
        }
        const recoil=cancel?.34:laying?.068:.19;
        const amount=recoil*(this.degree[i]?.34:1);
        b.tx=b.X+(b.ox-b.X)*amount;
        b.ty=b.Y+(b.oy-b.Y)*amount+w*(s*dz-sag);
        b.tz=b.Z+(b.oz-b.Z)*amount+w*c*dz;
        b.press=0;
      }
      if(this.grips.size){this.constrain(.19,true);return;}
      this.gel.link();
      this.relaxing=.53;
    }
    settle(dt){
      if(this.elastic){
        this.relaxing=max(0,this.relaxing-dt);
        const f=Slime.recoil(1-this.relaxing,this.body.slow);
        for(const b of this.nodes){
          b.X=mix(b.ox,b.tx,f);
          b.Y=max(this.body.ground,mix(b.oy,b.ty,f));
          b.Z=mix(b.oz,b.tz,f);
        }
        if(!this.relaxing){this.body.measure();this.gel.link();}
        return;
      }
      const f=1-exp(-dt*14);
      for(const b of this.nodes){
        b.X=mix(b.X,b.tx,f);b.Y=mix(b.Y,b.ty,f);b.Z=mix(b.Z,b.tz,f);
      }
      this.constrain(.16,true);this.constrain(.14,false);
      this.ground();
      this.notifyContact();
      this.relaxing-=dt;
      if(this.relaxing<=0){
        this.body.measure();
        this.gel.link();
      }
    }
  };
})();
