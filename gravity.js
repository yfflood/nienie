'use strict';
// Y is height above the board, Z is depth along the board towards the player.
// The camera only affects the final projection, never the contact constraints.
window.GelBody=(()=>{
  const {min,max,abs,cos,sin,hypot,exp,sqrt,PI}=Math;
  const clamp=(v,a,b)=>min(b,max(a,v));
  const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const follow=(v,target,k,t)=>mix(v,target,1-exp(-k*t));
  return class GelBody{
    constructor(gel,floor,limit,impact,slow){
      this.gel=gel;gel.body=this;this.impact=impact;this.slow=slow;
      this.floor=floor;this.limit=limit;
      this.age=this.h=this.vy=this.vx=this.slide=this.launch=0;
      this.roll=this.omega=this.spread=this.peak=this.squash=0;
      this.sx=this.sy=this.sz=1;
      this.lastHit=-Infinity;this.active=1.4;this.first=true;
      this.depth=.19;this.viewFloor=floor;this.clearance=0;
      this.pad=gel.gap*.71;
      this.volume=gel.beads.length*gel.gap**3*.7071;
      this.measure();
      this.initial=true;
      this.snapshot();
      // Gradual sag when the shell no longer supports the contents. The
      // first frame still has exactly the surface that showed in the holes.
      const sx=clamp(min(.73,this.edge*.76)/this.halfW,.595,1.13);
      const sz=clamp(.655/this.halfD,.6,1.33);
      const sy=clamp(1.16/this.span,.6,.93);
      for(const b of gel.beads){
        const t=(b.Y-this.low)/this.span;
        const foot=.1*smooth((.43-t)/.43);
        b.tx=(b.X-this.cx)*sx*(1+foot)+this.cx*.34;
        b.ty=this.ground+max(0,(t-.065)*this.span*sy);
        b.tz=(b.Z-this.cz)*sz*(1+foot);
      }
    }
    measure(){
      let l=Infinity,r=-Infinity,lo=Infinity,hi=-Infinity,back=Infinity,front=-Infinity;
      for(const b of this.gel.beads){
        l=min(l,b.X);r=max(r,b.X);lo=min(lo,b.Y);hi=max(hi,b.Y);
        front=max(front,b.Z);back=min(back,b.Z);
      }
      this.ground=this.floor+this.pad;
      this.cx=(l+r)/2;this.halfW=max(.12,(r-l)/2);
      this.cz=(front+back)/2;this.halfD=max(.12,(front-back)/2);
      this.low=lo;this.span=max(.22,hi-lo);
      this.edge=min(this.limit-this.pad-.035,this.gel.xx-.03);
      this.ceiling=this.gel.cy+this.gel.yy-.045;
      this.maxLift=clamp(this.ceiling-this.ground-.73*this.span-.32,.44,1.25);
    }
    resize(floor,limit){
      const dy=floor-this.floor;
      for(const b of this.gel.beads){
        b.Y+=dy;b.oy+=dy;b.ty+=dy;
      }
      this.floor=floor;this.limit=limit;this.measure();this.active=max(.5,this.active);
    }
    snapshot(){
      this.gel.snapshot();
      for(const b of this.gel.beads){
        b.tx=b.X;b.ty=b.Y;b.tz=b.Z;b.press=0;
      }
    }
    reorient(){
      this.measure();
      const dx=clamp(-this.cx,-.26,.26),dz=-this.cz,dy=this.ground-this.low;
      for(const b of this.gel.beads){b.Y+=dy;b.X+=dx;b.Z+=dz;}
      this.stopShape();this.measure();this.active=.44;
      this.project(0);
    }
    // A catch, another throw, or a turn starts from the deformed pose.
    stopShape(){
      this.initial=false;this.settling=null;this.peak=this.spread=this.squash=0;
      this.first=false;this.measure();this.snapshot();
    }
    hit(x,y){return this.gel.hit(x,y);}
    grab(p,now,existing=false){
      const g=this.gel;
      this.stopShape();g.link();
      const b=g.pick(p.x,p.y)??g.beads.reduce((near,a)=>
        (a.x-p.x)**2+(a.y-p.y)**2<(near.x-p.x)**2+(near.y-p.y)**2?a:near);
      const offset=(p.x-this.slide-this.cx)/this.halfW;
      const mode=this.h>.13?'carry':abs(offset)>.47?'edge':'touch';
      p.soft=true;
      p.handle={mode,x:p.x,y:p.y,ox:p.x,oy:p.y,side:offset>=0?1:-1,
        ax:b.X,ay:b.Y,az:b.Z,lift:this.h,slide:this.slide,t:now,
        down:0,vx:0,vy:0,lifted:0,fold:0,light:existing};
      this.launch=0;this.active=.65;
    }
    track(p,now){
      const a=p.handle;
      if(!a)return;
      const dt=max(.006,(now-a.t)/1000),dx=p.x-a.x,dy=p.y-a.y;
      if(abs(dx)+abs(dy)<.0003)return;
      a.vx=follow(a.vx,clamp(dx/dt,-11,11),24,dt);
      a.vy=follow(a.vy,clamp(dy/dt,-14,14),24,dt);
      a.down=dy>.014?0:max(a.down*exp(-dt*8),clamp(-dy/dt,0,11));
      a.t=now;a.x=p.x;a.y=p.y;
      a.lifted=max(a.lifted,p.y-a.oy);
      if(a.mode==='touch'&&p.y-a.oy>.065&&p.y-a.oy>.55*abs(p.x-a.ox))a.mode='carry';
      this.active=1.1;
    }
    // Bend a flap around an axis through the mass. The stretch across the
    // hinge distributes rotation continuously, including through its thickness.
    fold(a,f,lift){
      const R=this.halfW,H=this.span,s=a.side,q=smooth(f);
      const thinning=1-.36*q;
      const h=H*thinning;
      const arc=PI*f;
      for(const b of this.gel.beads){
        const u=s*(b.ox-this.cx),y=(b.oy-this.low)*thinning;
        const z=b.oz-this.cz;
        const lane=clamp(1-.25*((b.oz-a.az)/max(.75,2*this.halfD))**2,.72,1);
        const fold=smooth((u/R+.38+.075*z)/.86);
        const theta=arc*fold*lane;
        const pivot=h*(.7+.24*q)+.042;
        const reach=u*cos(theta)+(pivot-y)*sin(theta);
        const rise=pivot+(y-pivot)*cos(theta)+u*sin(theta);
        const shift=R*.29*q;
        b.tx=this.cx+s*(reach+shift);
        b.ty=this.ground+max(0,rise)+fold*(.26*lift+.04*q);
        b.tz=this.cz+z*(1+.16*q)+fold*q*(.13+.095*z);
      }
    }
    sculpt(held){
      const a=held[0].handle,dx=a.x-a.ox,dy=a.y-a.oy;
      if(held.length>1)for(const p of held)p.handle.mode='shape';
      if(a.mode==='edge'){
        const inward=-a.side*dx/max(.38,this.halfW*1.27);
        const lift=clamp(dy/.7,0,1);
        a.fold=clamp(max(0,inward)+lift*.33*(1-clamp(inward,0,1)),0,1);
        this.fold(a,a.fold,lift);
        if(a.fold>.035)return;
      }
      const carry=a.mode==='carry';
      for(const b of this.gel.beads){
        let x=0,y=0,z=0,pressure=0,weight=0;
        for(const p of held){
          const h=p.handle,u=h.x-h.ox,v=h.y-h.oy;
          const rx=b.ox-h.ax,ry=b.oy-h.ay,rz=b.oz-h.az;
          const w=exp(-3.9*(rx*rx+ry*ry+rz*rz));
          const push=h.light?0:.13*w*w*max(0,1-hypot(u,v)*2.9);
          const drag=carry?.18:1;
          weight+=w;pressure+=push;
          x+=u*w*drag+push*rx;
          y+=v*w*drag-push*.53;
          z+=w*min(.21,hypot(u,v)*.18)-push;
        }
        const k=1/max(1,weight);
        b.tx=b.ox+x*k;b.ty=b.oy+y*k;b.tz=b.oz+z*k;
        b.press=clamp(pressure*6,0,1);
      }
    }
    constrain(steps){
      const g=this.gel;
      for(let j=0;j<steps;j++)g.solve(.18);
      for(const b of g.beads){
        b.X=clamp(b.X,-this.edge,this.edge);
        b.Y=clamp(b.Y,this.ground,this.ceiling-.09);
        b.Z=clamp(b.Z,-.96,.96);
      }
    }
    followPose(f,steps){
      for(const b of this.gel.beads){
        b.X=mix(b.X,b.tx,f);b.Y=mix(b.Y,b.ty,f);b.Z=mix(b.Z,b.tz,f);
      }
      this.constrain(steps);
    }
    end(p,held,cancel,now){
      const a=p.handle;
      if(!a)return;
      if(!cancel){this.sculpt(held);this.followPose(.64,3);}
      if(held.length!==1){
        this.snapshot();
        for(const other of held)if(other!==p){
          const b=other.handle;b.ox=b.x;b.oy=b.y;b.mode='shape';
        }
        return;
      }
      const keep=cancel?0:clamp(1-(now-a.t-38)/112,0,1);
      if(a.mode==='carry'){
        this.h=clamp(max(this.h,(a.lift+p.y-a.oy)*.58),0,this.maxLift);
        this.vy=clamp((a.down>1.4?-max(-a.vy,a.down)*1.65:a.vy*.9)*keep,-10,5.4);
        this.vx=clamp(a.vx*keep*.39,-3,3);
        this.omega=clamp(this.vx*.5,-1.65,1.65);
      }else if(a.mode==='edge'&&a.lifted>.3&&a.fold<.35&&a.down*keep>1.65){
        this.h=max(this.h,min(this.maxLift,a.lifted*.35));
        this.vy=-min(9,a.down*keep*1.48);
      }else if(p.y-a.oy<-.12&&a.down*keep>1.55){
        this.vy=-min(9,a.down*keep*1.45);
      }
      // Once the flap has passed vertical its own weight completes the fold.
      // Otherwise the edge stays partially curled instead of snapping flat.
      if(a.mode==='edge'&&a.fold>.08&&!cancel){
        this.fold(a,a.fold>.53?.985:a.fold*.62,0);
      }else{
        for(const b of this.gel.beads){
          const recoil=a.mode==='carry'?.81:.29;
          b.tx=mix(b.X,b.ox,recoil);b.ty=mix(b.Y,b.oy,recoil);b.tz=mix(b.Z,b.oz,recoil);
        }
      }
      this.settling={left:.57};this.active=1.65;
    }
    slam(){
      this.stopShape();
      this.launch=.23;this.active=2.8;this.vy=5.15;this.vx=-this.slide*2.7;
      this.omega=this.cx<0?1:-1;
    }
    land(speed){
      if(speed<.74||this.age-this.lastHit<.22)return;
      this.stopShape();
      this.lastHit=this.age;
      this.peak=clamp(speed/7,.12,1);
      this.omega+=this.vx*.46;
      this.active=2.88;
      // Incompressible bulk flows out along BOTH board axes. Use the local
      // footprint to distribute excess thickness towards the nearest rim.
      const rx=min(this.edge*.904,this.halfW*1.52+.18);
      const rz=min(.91,this.halfD*1.64+.19);
      const thick=clamp(this.volume/(PI*rx*rz)*.82,.18,min(.57,this.span*.74));
      const skew=clamp(.075*this.vx,-.14,.14);
      this.rx=rx;this.rz=rz;this.flatH=thick;
      this.retained=.17+.18*this.peak;
      for(const b of this.gel.beads){
        const x=(b.X-this.cx)/this.halfW,z=(b.Z-this.cz)/this.halfD;
        const t=b.level=clamp((b.Y-this.low)/this.span,0,1);
        const r=hypot(x,z),theta=Math.atan2(z,x);
        const ripple=1+.04*sin(3*theta+.6)+.023*cos(5*theta-.7);
        const distance=min(.994,r*(1.26-.27*min(1,r*r))+.067*r*(1-t))*ripple;
        const reach=distance/max(.0001,r);
        b.tx=clamp(rx*x*reach+skew*(1-r*r),-this.edge,this.edge);
        b.tz=clamp(rz*z*reach+.07*x*(1-t),-1,1);
        b.ty=this.ground+thick*clamp(1.21*t-.15,0,1)*(1-.2*distance*distance);
        // The layer touching the board stops first. The crown arrives later.
        b.delay=.072*t+.026*min(r,1);
      }
      this.impact(this.peak,this.cx+this.slide);
    }
    flatten(){
      const time=this.age-this.lastHit;
      const t=clamp((time-.29-.095*this.peak)/(1.41+.7*this.peak),0,1);
      // A short dwell, then slow viscoelastic recovery to a new rest shape.
      const release=smooth(t)+(this.slow?0:.35*t**4*(1-t));
      const flow=this.peak*(1-(1-this.retained)*release);
      this.spread=this.squash=flow*smooth((time-.045)/.117);
      this.sx=mix(1,this.rx/this.halfW,this.spread);
      this.sz=mix(1,this.rz/this.halfD,this.spread);
      this.sy=mix(1,this.flatH/this.span,this.spread);
      for(const b of this.gel.beads){
        const f=flow*smooth((time-b.delay)/.115);
        b.X=mix(b.ox,b.tx,f);
        b.Y=mix(b.oy,b.ty,f);
        b.Z=mix(b.oz,b.tz,f);
      }
      if(t===1){
        this.peak=this.spread=this.squash=0;
        this.gel.pairs(false);this.measure();this.snapshot();
      }
    }
    integrate(dt,grip){
      const n=Math.ceil(dt/.007),h=dt/n;
      for(let j=0;j<n;j++){
        this.age+=h;
        if(this.launch>0){
          this.launch-=h;
          if(this.launch<=0){this.vy=-7.7;this.omega*=-1;}
        }
        if(grip){
          const lift=clamp(grip.lift+(grip.y-grip.oy)*.94,0,this.maxLift);
          const tx=grip.slide+.78*(grip.x-grip.ox);
          this.vy+=((lift-this.h)*920-this.vy*49)*h;
          this.vx+=((tx-this.slide)*720-this.vx*45)*h;
        }else{
          this.vy-=14.8*h;
          this.vx*=exp(-h*(this.h>.02?.97:11));
        }
        this.slide+=this.vx*h;
        this.h+=this.vy*h;
        if(this.h>this.maxLift){this.h=this.maxLift;this.vy=min(0,this.vy);}
        if(this.h<=0&&this.vy<0){
          const speed=grip&&grip.down>1.45&&grip.y<grip.oy?
            max(-this.vy,1.55*grip.down):-this.vy;
          this.h=0;this.land(speed);this.vy=0;
          if(grip)grip.down=0;
        }
        this.omega+=((-this.roll-(grip?.055*this.vx:0))*96-this.omega*12)*h;
        this.roll=clamp(this.roll+h*this.omega,-.18,.18);
      }
    }
    project(dt,grip){
      const g=this.gel,fade=smooth(this.age/.66);
      const impact=this.peak?smooth((this.age-this.lastHit)/.19)*this.peak*
        (1-smooth((this.age-this.lastHit-.52)/1.84)):0;
      const target=.19+fade*(.169+.15*impact);
      this.depth=follow(this.depth,target,impact>.02?18:10,dt);
      this.viewFloor=this.floor+this.depth-.19;
      const s=(this.depth-.19)*1.34,c=sqrt(1-s*s);
      const st=sin(this.roll),ct=cos(this.roll);
      const margin=max(0,this.edge-this.halfW);
      const center=clamp(this.cx+this.slide,-margin,margin);
      this.slide=center-this.cx;
      let l=Infinity,r=-Infinity,low=Infinity,high=-Infinity;
      const lift=this.h,fall=clamp(lift*2.6,0,1);
      const scale=min(1,(this.ceiling-this.viewFloor-lift-.13*s)/max(.25,this.span*c));
      for(const b of g.beads){
        const dx=b.X-this.cx,dh=b.Y-this.ground,dz=b.Z;
        const lag=grip?.09*fall*(1-clamp(dh/this.span,0,1)):0;
        const X=clamp(center+ct*dx-st*(dh-.48*this.span),-this.edge,this.edge);
        const Y=max(this.pad,lift+this.pad+(dh*ct+st*dx-lag)*scale);
        const Z=dz+.027*this.vy*(dh-.45)+.085*dx*this.omega;
        b.x=X;b.y=this.viewFloor+c*Y-s*Z;b.z=s*Y+c*Z;
        b.above=Y-this.pad;b.along=Z;
        high=max(high,b.y);
        l=min(l,X);r=max(r,X);low=min(low,Y);
      }
      // Leave headroom for a raised fold, even under the buttons on a
      // short screen. Reduce its projected lift before it reaches the HUD.
      const dy=max(0,high+this.pad-this.ceiling);
      if(dy)for(const b of g.beads)b.y-=dy*clamp((b.y-this.viewFloor)/max(.1,high-this.viewFloor),0,1);
      this.shadowX=.5*(l+r);this.shadowWidth=.5*(r-l)+this.pad;
      this.clearance=max(0,low-this.pad);
    }
    step(held,dt){
      if(this.first){this.first=false;return true;}
      if(held.length)this.active=max(.68,this.active);
      if(this.active<=0&&!this.peak)return false;
      this.active-=dt;
      const a=held.length===1?held[0].handle:null;
      const grip=a?.mode==='carry'?a:null;
      this.integrate(dt,grip);
      if(this.initial){
        const f=smooth(this.age/.81);
        for(const b of this.gel.beads){
          b.X=mix(b.ox,b.tx,f);b.Y=mix(b.oy,b.ty,f);b.Z=mix(b.oz,b.tz,f);
        }
        this.measure();
        if(f===1){this.initial=false;this.gel.pairs(false);this.measure();}
      }else if(this.peak){
        this.flatten();
      }else if(held.length){
        this.sculpt(held);this.followPose(1-exp(-dt*44),2);
      }else if(this.settling){
        this.followPose(1-exp(-dt*12),2);
        this.settling.left-=dt;
        if(this.settling.left<=0){this.settling=null;this.measure();}
      }
      this.project(dt,grip);
      return true;
    }
  };
})();
